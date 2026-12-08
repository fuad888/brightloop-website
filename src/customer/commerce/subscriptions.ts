// Monthly technical-support subscriptions (design: docs/superpowers/specs/2026-12-07-monthly-support-subscription-design.md).
// A subscription only tracks its own recurrence state (anchor day, pause, reminders); every actual invoice is just
// another payment_requests row (kind='monthly'), so it is paid and reconciled through the exact same path as
// Custom/Final invoices (createCustomRequest / recordManualPayment) — nothing here touches src/payments/.
import type { Env } from "../../env";
import { now } from "../../models/db";
import type { MailCtx } from "../notifications/email";
import { notify } from "../notifications/store";
import { money } from "../views/ui";
import { adminNotify } from "./admin-notify";
import { fmtDate, loadPerson, mailCustomer } from "./orders";
import { DAY_MS, newPublicNo } from "./money";
import { announceRequest } from "./payments";

export const REMINDER_INTERVAL_DAYS = 2;
export const MAX_REMINDERS = 3;

export interface SubscriptionView {
  id: number;
  publicNo: string;
  accountId: number;
  title: string;
  amountCents: number;
  currency: string;
  status: "active" | "paused";
  anchorDay: number;
  nextDueAt: number;
  reminderCount: number;
  createdAt: number;
  pausedAt: number | null;
}
interface RawSub {
  id: number; public_no: string; account_id: number; title: string; amount_cents: number; currency: string; status: SubscriptionView["status"];
  anchor_day: number; next_due_at: number; reminder_count: number; created_at: number; paused_at: number | null;
}
const SUB_COLS = "id, public_no, account_id, title, amount_cents, currency, status, anchor_day, next_due_at, reminder_count, created_at, paused_at";
const toSub = (r: RawSub): SubscriptionView => ({
  id: r.id, publicNo: r.public_no, accountId: r.account_id, title: r.title, amountCents: r.amount_cents, currency: r.currency, status: r.status,
  anchorDay: r.anchor_day, nextDueAt: r.next_due_at, reminderCount: r.reminder_count, createdAt: r.created_at, pausedAt: r.paused_at,
});

/** A customer has at most one subscription in this release; the newest one if several were ever created. */
export async function getSubscriptionByAccount(db: D1Database, accountId: number): Promise<SubscriptionView | null> {
  const r = await db.prepare(`SELECT ${SUB_COLS} FROM subscriptions WHERE account_id = ? ORDER BY created_at DESC, id DESC LIMIT 1`).bind(accountId).first<RawSub>();
  return r ? toSub(r) : null;
}
export async function getSubscriptionAdmin(db: D1Database, publicNo: string): Promise<SubscriptionView | null> {
  const r = await db.prepare(`SELECT ${SUB_COLS} FROM subscriptions WHERE public_no = ?`).bind(publicNo).first<RawSub>();
  return r ? toSub(r) : null;
}

/** Day of month clamped to the last day of the month containing `base` (anchor day 31 in a 30-day month -> the 30th). */
function clampToMonth(base: number, day: number): number {
  const d = new Date(base);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), Math.min(day, lastDay), 12, 0, 0);
}
/** The billing day in the month after `from`, anchor-day clamped. */
function nextCycle(from: number, anchorDay: number): number {
  const d = new Date(from);
  return clampToMonth(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1), anchorDay);
}

/**
 * Admin sends the first "Monthly" invoice: this creates the subscription (anchor day = today) AND the first
 * payment_requests row in one action, exactly as the design decided ("Sending it creates the first invoice and
 * starts the subscription in one action"). The invoice is paid/reported/reconciled exactly like a Custom request.
 */
export async function createSubscription(
  rt: MailCtx, env: Env,
  i: { accountId: number; title: string; note: string; amountCents: number; adminUserId: number; adminUsername: string },
): Promise<string> {
  const db = env.DB;
  const subNo = newPublicNo("SUB");
  const reqNo = newPublicNo("REQ");
  const t = now();
  const anchorDay = new Date(t).getUTCDate();
  const nextDue = nextCycle(t, anchorDay);
  const title = i.title.slice(0, 160);
  await db.batch([
    db
      .prepare("INSERT INTO subscriptions (public_no, account_id, title, amount_cents, currency, status, anchor_day, next_due_at, created_by, created_at) VALUES (?, ?, ?, ?, 'USD', 'active', ?, ?, ?, ?)")
      .bind(subNo, i.accountId, title, i.amountCents, anchorDay, nextDue, i.adminUserId, t),
    db
      .prepare(
        `INSERT INTO payment_requests (public_no, account_id, order_id, subscription_id, kind, title, note, amount_cents, currency, due_at, status, created_by, created_at, sent_at)
         SELECT ?, ?, NULL, s.id, 'monthly', ?, ?, ?, 'USD', ?, 'sent', ?, ?, ? FROM subscriptions s WHERE s.public_no = ?`,
      )
      .bind(reqNo, i.accountId, title, i.note, i.amountCents, t, i.adminUserId, t, t, subNo),
    db
      .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) VALUES (?, ?, 'subscription.created', 'subscription', ?, ?, ?, 'admin')")
      .bind(i.adminUserId, i.adminUsername, subNo, `${i.amountCents} USD, anchor day ${anchorDay}`.slice(0, 200), t),
  ]);
  await announceRequest(rt, env, i.accountId, reqNo);
  return subNo;
}

/** Self-service (customer) or admin pause: immediately stops future auto-invoices. The current open invoice, if any, is untouched. */
export async function pauseSubscription(env: Env, sub: SubscriptionView, actor: { type: "customer" | "admin"; adminUserId?: number; adminUsername?: string }): Promise<boolean> {
  const db = env.DB;
  const t = now();
  const res = await db.batch([
    db.prepare("UPDATE subscriptions SET status = 'paused', paused_at = ? WHERE id = ? AND status = 'active'").bind(t, sub.id),
    db
      .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) VALUES (?, ?, 'subscription.paused', 'subscription', ?, '', ?, ?)")
      .bind(actor.adminUserId ?? null, actor.adminUsername ?? null, sub.publicNo, t, actor.type),
  ]);
  return (res[0].meta.changes ?? 0) > 0;
}

/**
 * Admin-only resume (design: triggered by a support-ticket conversation, never self-service). Any still-open
 * monthly invoice from before the pause is cancelled: it was left unresolved for the duration of the pause, and the
 * one-open-invoice-per-subscription index would otherwise block every future cycle until someone deals with it by hand.
 */
export async function resumeSubscription(env: Env, sub: SubscriptionView, adminUserId: number, adminUsername: string): Promise<boolean> {
  const db = env.DB;
  const t = now();
  const nextDue = nextCycle(t, sub.anchorDay);
  const res = await db.batch([
    db.prepare("UPDATE subscriptions SET status = 'active', paused_at = NULL, reminder_count = 0, next_due_at = ? WHERE id = ? AND status = 'paused'").bind(nextDue, sub.id),
    db.prepare("UPDATE payment_requests SET status = 'cancelled' WHERE subscription_id = ? AND kind = 'monthly' AND status IN ('sent', 'viewed')").bind(sub.id),
    db
      .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) VALUES (?, ?, 'subscription.resumed', 'subscription', ?, '', ?, 'admin')")
      .bind(adminUserId, adminUsername, sub.publicNo, t),
  ]);
  return (res[0].meta.changes ?? 0) > 0;
}

/** New invoices for every subscription whose cycle is due. Idempotent: the unique index payment_requests_one_open_monthly
 *  is the race-proof guard, the NOT EXISTS below is just the cheap pre-check that avoids hitting it on every normal run. */
async function generateDueInvoices(env: Env, rt: MailCtx, at: number): Promise<number> {
  const db = env.DB;
  const { results } = await db
    .prepare(
      `SELECT ${SUB_COLS} FROM subscriptions WHERE status = 'active' AND next_due_at <= ?
         AND NOT EXISTS (SELECT 1 FROM payment_requests WHERE subscription_id = subscriptions.id AND kind = 'monthly' AND status IN ('sent', 'viewed'))
         ORDER BY next_due_at LIMIT 50`,
    )
    .bind(at)
    .all<RawSub>();
  let n = 0;
  for (const raw of results) {
    const sub = toSub(raw);
    const no = newPublicNo("REQ");
    const nextDue = nextCycle(sub.nextDueAt, sub.anchorDay);
    try {
      await db.batch([
        db
          .prepare(
            `INSERT INTO payment_requests (public_no, account_id, order_id, subscription_id, kind, title, note, amount_cents, currency, due_at, status, created_by, created_at, sent_at)
             VALUES (?, ?, NULL, ?, 'monthly', ?, '', ?, ?, ?, 'sent', NULL, ?, ?)`,
          )
          .bind(no, sub.accountId, sub.id, sub.title, sub.amountCents, sub.currency, sub.nextDueAt, at, at),
        db.prepare("UPDATE subscriptions SET next_due_at = ?, reminder_count = 0 WHERE id = ? AND status = 'active'").bind(nextDue, sub.id),
      ]);
    } catch (e) {
      if (e instanceof Error && /UNIQUE/i.test(e.message)) continue; // lost a race to a concurrent run of this same job
      throw e;
    }
    n++;
    await announceRequest(rt, env, sub.accountId, no);
  }
  return n;
}

interface DueRow {
  id: number; public_no: string; account_id: number; title: string; amount_cents: number; currency: string; due_at: number;
  sub_id: number; sub_no: string; reminder_count: number;
}

/**
 * Unpaid monthly invoices: a reminder every 2 days, up to 3 times (day 2, 4, 6 after due — design decision). After the
 * 3rd reminder is sent with the invoice still unpaid, the subscription auto-pauses (same state as a self-service pause).
 */
async function runReminders(env: Env, rt: MailCtx, at: number): Promise<{ reminded: number; paused: number }> {
  const db = env.DB;
  const { results } = await db
    .prepare(
      `SELECT r.id, r.public_no, r.account_id, r.title, r.amount_cents, r.currency, r.due_at, s.id AS sub_id, s.public_no AS sub_no, s.reminder_count
         FROM payment_requests r JOIN subscriptions s ON s.id = r.subscription_id
        WHERE r.kind = 'monthly' AND r.status IN ('sent', 'viewed') AND s.status = 'active' AND s.reminder_count < ?
          AND r.due_at IS NOT NULL AND r.due_at + (s.reminder_count + 1) * ? <= ?
        ORDER BY r.due_at LIMIT 50`,
    )
    .bind(MAX_REMINDERS, REMINDER_INTERVAL_DAYS * DAY_MS, at)
    .all<DueRow>();
  let reminded = 0;
  let paused = 0;
  for (const r of results) {
    // Conditional UPDATE: a concurrent run that already advanced this subscription's reminder_count loses the race here.
    const upd = await db.prepare("UPDATE subscriptions SET reminder_count = reminder_count + 1 WHERE id = ? AND reminder_count = ?").bind(r.sub_id, r.reminder_count).run();
    if ((upd.meta.changes ?? 0) === 0) continue;
    reminded++;
    const newCount = r.reminder_count + 1;
    const person = await loadPerson(db, env, r.account_id);
    if (person) {
      const dedupe = `sub-remind-${r.public_no}-${newCount}`;
      await notify(env, r.account_id, "payment.request", { subject: r.title, amountCents: r.amount_cents, currency: r.currency }, dedupe, `/account/payments/request/${r.public_no}`);
      mailCustomer(rt, env, person, "paymentRequest", {
        title: r.title, amount: money(person.lang, r.amount_cents, r.currency), dueDate: fmtDate(person.lang, r.due_at), link: `/account/payments/request/${r.public_no}`,
      }, dedupe);
    }
    if (newCount >= MAX_REMINDERS) {
      const t = now();
      const res = await db.batch([
        db.prepare("UPDATE subscriptions SET status = 'paused', paused_at = ? WHERE id = ? AND status = 'active'").bind(t, r.sub_id),
        db
          .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) VALUES (?, ?, 'subscription.auto_paused', 'subscription', ?, 'unpaid after 3 reminders', ?, 'admin')")
          .bind(null, "cron", r.sub_no, t),
      ]);
      if ((res[0].meta.changes ?? 0) > 0) {
        paused++;
        if (person) {
          await notify(env, r.account_id, "subscription.paused", {}, `sub-autopause-${r.sub_no}`, "/account/subscription");
          mailCustomer(rt, env, person, "subscriptionPaused", {}, `sub-autopause-${r.sub_no}`);
        }
        await adminNotify(db, "subscription.auto_paused", { acct: person?.publicNo ?? "", when: t }, `/admin/customers/${person?.publicNo ?? ""}`, `sub-autopause-admin-${r.sub_no}`);
      }
    }
  }
  return { reminded, paused };
}

export async function runSubscriptionCycle(env: Env, rt: MailCtx, at: number = now()): Promise<{ invoiced: number; reminded: number; paused: number }> {
  const invoiced = await generateDueInvoices(env, rt, at);
  const { reminded, paused } = await runReminders(env, rt, at);
  return { invoiced, reminded, paused };
}
