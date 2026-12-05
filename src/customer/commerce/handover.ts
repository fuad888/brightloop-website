// Handover of the delivered work (full ownership after full payment): the seller adds a link by hand, the customer confirms
// access, the superadmin deletes BrightLoop's managing user. The system only tracks the steps. Reminders are plain functions
// (cron wiring is stage H1; the superadmin's "Run sweep now" button calls them too).
import type { Env } from "../../env";
import { now } from "../../models/db";
import { hit } from "../../models/ratelimit";
import type { MailCtx } from "../notifications/email";
import { safeHandoverLink } from "../notifications/templates";
import { notify } from "../notifications/store";
import { adminNotify } from "./admin-notify";
import { DAY_MS } from "./money";
import { loadPerson, mailCustomer, orderNames, type OrderView } from "./orders";
import { ordersExtReady } from "./ready";
import type { Actor } from "./workflow";

export const REMIND_AFTER_DAYS = 7;
export const ALERT_AFTER_DAYS = 30;

export interface HandoverView {
  orderId: number;
  link: string;
  sentAt: number;
  lastSentAt: number;
  sendCount: number;
  confirmedAt: number | null;
  removedAt: number | null;
  reminderSentAt: number | null;
  alertedAt: number | null;
}
interface Raw { order_id: number; link: string; sent_at: number; last_sent_at: number; send_count: number; confirmed_at: number | null; removed_at: number | null; reminder_sent_at: number | null; alerted_at: number | null }
const COLS = "order_id, link, sent_at, last_sent_at, send_count, confirmed_at, removed_at, reminder_sent_at, alerted_at";
const toView = (r: Raw): HandoverView => ({ orderId: r.order_id, link: r.link, sentAt: r.sent_at, lastSentAt: r.last_sent_at, sendCount: r.send_count, confirmedAt: r.confirmed_at, removedAt: r.removed_at, reminderSentAt: r.reminder_sent_at, alertedAt: r.alerted_at });

/** Completed and paid in full: only then does a handover exist. */
export const handoverEligible = (o: Pick<OrderView, "status" | "paidCents" | "totalCents">): boolean => o.status === "completed" && o.paidCents >= o.totalCents;

/** The handover row of an order the caller already proved access to (null before migration 0013). */
export async function getHandover(db: D1Database, orderId: number): Promise<HandoverView | null> {
  if (!(await ordersExtReady(db))) return null;
  const r = await db.prepare(`SELECT ${COLS} FROM order_handover WHERE order_id = ?`).bind(orderId).first<Raw>();
  return r ? toView(r) : null;
}

/** Seller adds the link (or re-sends it): the customer is emailed (#26) and notified; every send is logged. */
export async function sendHandover(rt: MailCtx, env: Env, order: OrderView, rawLink: string, actor: Actor): Promise<{ ok: true; resend: boolean } | { ok: false; error: "state" | "link" | "limit" }> {
  const db = env.DB;
  if (!handoverEligible(order) || !(await ordersExtReady(db))) return { ok: false, error: "state" };
  const link = safeHandoverLink(rawLink.trim());
  if (!link) return { ok: false, error: "link" };
  const before = await getHandover(db, order.id);
  if (before?.confirmedAt != null) return { ok: false, error: "state" }; // the customer already has access: nothing to send again
  // Count first: at most 5 sends per order per day (every click counts, also the refused ones).
  if ((await hit(db, "handover_send", order.publicNo, DAY_MS)) > 5) return { ok: false, error: "limit" };
  const t = now();
  const live = { sql: "EXISTS (SELECT 1 FROM order_handover WHERE order_id = ? AND last_sent_at = ?)", args: [order.id, t] };
  const res = await db.batch([
    db
      .prepare(
        `INSERT INTO order_handover (order_id, link, sent_at, last_sent_at, send_count, created_by_user_id) VALUES (?1, ?2, ?3, ?3, 1, ?4)
         ON CONFLICT(order_id) DO UPDATE SET link = ?2, last_sent_at = ?3, send_count = send_count + 1, reminder_sent_at = NULL
           WHERE confirmed_at IS NULL`,
      )
      .bind(order.id, link, t, actor.userId),
    db.prepare(`INSERT INTO order_handover_sends (order_id, sent_at, by_user_id, kind) SELECT ?, ?, ?, ? WHERE ${live.sql}`).bind(order.id, t, actor.userId, before ? "resend" : "first", ...live.args),
    db
      .prepare(`INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) SELECT ?, ?, 'order.handover_sent', 'order', ?, ?, ?, 'admin' WHERE ${live.sql}`)
      .bind(actor.userId, actor.username, order.publicNo, before ? "resend" : "first", t, ...live.args),
  ]);
  if ((res[1].meta.changes ?? 0) === 0) return { ok: false, error: "state" };
  try {
    const person = await loadPerson(db, env, order.accountId);
    await notify(env, order.accountId, "order.handover", { order: order.publicNo }, `handover-${order.publicNo}-${t}`, `/account/orders/${order.publicNo}/handover`);
    // The link can carry a secret: this email is never stored in the retry queue (see SECRET_KINDS).
    if (person) mailCustomer(rt, env, person, "handover", { order: order.publicNo, service: orderNames(order, person.lang), link: `/account/orders/${order.publicNo}/handover`, handoverLink: link });
  } catch (e) {
    console.error("handover notification failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
  return { ok: true, resend: !!before };
}

/** The customer confirms access ("Confirm I have access"). The superadmin is told so BrightLoop's user can be deleted. */
export async function confirmAccess(env: Env, order: OrderView, ipHash: string): Promise<boolean> {
  const db = env.DB;
  const t = now();
  const res = await db.prepare("UPDATE order_handover SET confirmed_at = ?, confirmed_ip_hash = ? WHERE order_id = ? AND confirmed_at IS NULL AND removed_at IS NULL").bind(t, ipHash, order.id).run();
  if ((res.meta.changes ?? 0) === 0) return false;
  const person = await loadPerson(db, env, order.accountId);
  await adminNotify(db, "handover.confirmed", { acct: person?.publicNo ?? "", orders: order.publicNo, when: t }, `/admin/orders/${order.publicNo}`, `handover-confirmed-${order.publicNo}`);
  return true;
}

/** Superadmin only (the route enforces it): BrightLoop's managing user was deleted from the delivered project. Needs the customer's confirmation first. */
export async function markUserRemoved(env: Env, order: OrderView, actor: Actor): Promise<boolean> {
  const db = env.DB;
  const t = now();
  const cond = "EXISTS (SELECT 1 FROM order_handover WHERE order_id = ? AND removed_at = ?)";
  const res = await db.batch([
    db.prepare("UPDATE order_handover SET removed_at = ?1, removed_by_user_id = ?2 WHERE order_id = ?3 AND confirmed_at IS NOT NULL AND removed_at IS NULL").bind(t, actor.userId, order.id),
    db
      .prepare(`INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) SELECT ?, ?, 'order.handover_user_removed', 'order', ?, '', ?, 'admin' WHERE ${cond}`)
      .bind(actor.userId, actor.username, order.publicNo, t, order.id, t),
  ]);
  if ((res[0].meta.changes ?? 0) === 0) return false;
  try {
    await notify(env, order.accountId, "order.handover_removed", { order: order.publicNo }, `handover-removed-${order.publicNo}`, `/account/orders/${order.publicNo}/handover`);
  } catch (e) {
    console.error("handover notification failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
  return true;
}

/**
 * Housekeeping with a clock argument (tests pass a different one; the cron job of stage H1 passes now):
 *  - 7 days after the (last) link without confirmation: ONE reminder email to the customer (#27);
 *  - 30 days after the first link without confirmation: ONE notification to the superadmin.
 */
export async function runHandoverReminders(env: Env, rt: MailCtx, at: number = now()): Promise<{ reminded: number; alerted: number }> {
  const db = env.DB;
  if (!(await ordersExtReady(db))) return { reminded: 0, alerted: 0 };
  let reminded = 0;
  let alerted = 0;
  const due = await db
    .prepare(
      `SELECT h.order_id, h.link, o.account_id, o.public_no FROM order_handover h JOIN orders o ON o.id = h.order_id
        WHERE h.confirmed_at IS NULL AND h.reminder_sent_at IS NULL AND h.last_sent_at <= ? AND h.link <> '' ORDER BY h.last_sent_at LIMIT 50`,
    )
    .bind(at - REMIND_AFTER_DAYS * DAY_MS)
    .all<{ order_id: number; link: string; account_id: number; public_no: string }>();
  for (const r of due.results) {
    const claim = await db.prepare("UPDATE order_handover SET reminder_sent_at = ? WHERE order_id = ? AND reminder_sent_at IS NULL AND confirmed_at IS NULL").bind(at, r.order_id).run();
    if ((claim.meta.changes ?? 0) === 0) continue;
    reminded++;
    await db.prepare("INSERT INTO order_handover_sends (order_id, sent_at, by_user_id, kind) VALUES (?, ?, 0, 'reminder')").bind(r.order_id, at).run();
    try {
      const person = await loadPerson(db, env, r.account_id);
      const row = await db.prepare("SELECT public_no FROM orders WHERE id = ? AND account_id = ?").bind(r.order_id, r.account_id).first<{ public_no: string }>();
      if (person && row) {
        const rows = await db.prepare("SELECT svc_names, pkg_names FROM order_items WHERE order_id = ? ORDER BY id LIMIT 1").bind(r.order_id).first<{ pkg_names: string }>();
        let service = "";
        try {
          const t = JSON.parse(rows?.pkg_names ?? "{}") as Record<string, string>;
          service = t[person.lang] || t.en || "";
        } catch {
          service = "";
        }
        await notify(env, r.account_id, "order.handover", { order: r.public_no }, `handover-remind-${r.public_no}`, `/account/orders/${r.public_no}/handover`);
        mailCustomer(rt, env, person, "handoverReminder", { order: r.public_no, service, link: `/account/orders/${r.public_no}/handover`, handoverLink: r.link });
      }
    } catch (e) {
      console.error("handover reminder failed", e instanceof Error ? e.message.slice(0, 200) : "error");
    }
  }
  const stalled = await db
    .prepare(
      `SELECT h.order_id, o.account_id, o.public_no FROM order_handover h JOIN orders o ON o.id = h.order_id
        WHERE h.confirmed_at IS NULL AND h.alerted_at IS NULL AND h.sent_at <= ? ORDER BY h.sent_at LIMIT 50`,
    )
    .bind(at - ALERT_AFTER_DAYS * DAY_MS)
    .all<{ order_id: number; account_id: number; public_no: string }>();
  for (const r of stalled.results) {
    const claim = await db.prepare("UPDATE order_handover SET alerted_at = ? WHERE order_id = ? AND alerted_at IS NULL AND confirmed_at IS NULL").bind(at, r.order_id).run();
    if ((claim.meta.changes ?? 0) === 0) continue;
    alerted++;
    const person = await loadPerson(db, env, r.account_id);
    await adminNotify(db, "handover.stalled", { acct: person?.publicNo ?? "", orders: r.public_no, when: at }, `/admin/orders/${r.public_no}`, `handover-stalled-${r.public_no}`);
  }
  return { reminded, alerted };
}
