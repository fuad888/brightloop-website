// Order workflow (stage E): work statuses set by the seller, cancellation requests, refund proposals ("I agree" evidence),
// recording an agreed refund, and moving a deactivated member's orders to the superadmin.
// Every state change is ONE db.batch() whose later statements only run when the first one really changed the order (they
// select from `orders` with the new state), so a double click or a parallel request cannot write a second history row.
import type { Env } from "../../env";
import { now } from "../../models/db";
import { STATUS_KEY } from "../dashboard";
import { ct, type CKey } from "../i18n";
import type { MailCtx } from "../notifications/email";
import { notify } from "../notifications/store";
import { money } from "../views/ui";
import { adminNotify } from "./admin-notify";
import { customerStatus, loadPerson, mailCustomer, orderNames, type DbStatus, type OrderView } from "./orders";

/** Who does it: a member who sells the order ("seller") or the superadmin ("admin"). Their id and username go to the audit log. */
export interface Actor {
  userId: number;
  username: string;
  type: "seller" | "admin";
}

export const WORK_STATUSES = ["in_progress", "client_review", "revision", "information_required"] as const;
export type WorkStatus = (typeof WORK_STATUSES)[number];
export const isWorkStatus = (s: unknown): s is WorkStatus => typeof s === "string" && (WORK_STATUSES as readonly string[]).includes(s);
/** States in which the seller may move the order between work statuses. */
export const WORKABLE: readonly DbStatus[] = ["confirmed", "in_progress", "revision", "client_review", "information_required"];
/** States in which a customer's cancellation after the deposit is possible (money was paid, nothing is finished). */
const CANCELLABLE_PAID: readonly DbStatus[] = ["pending_payment", "confirmed", "in_progress", "revision", "client_review", "information_required", "final_payment_due"];

const NEXT_STEP: Record<string, CKey> = { in_progress: "ns.in_progress", review: "ns.review", input: "ns.input", final: "ns.final", done: "ns.done", cancelled: "ns.cancelled", deposit: "ns.deposit" };

/** audit_log row that is written only when the order really is in the given state (see the header comment). */
function auditWhen(db: D1Database, a: Actor, action: string, orderNo: string, detail: string, t: number, cond: { sql: string; args: unknown[] }): D1PreparedStatement {
  return db
    .prepare(`INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) SELECT ?, ?, ?, 'order', ?, ?, ?, 'admin' WHERE ${cond.sql}`)
    .bind(a.userId, a.username, action, orderNo, detail.slice(0, 200), t, ...cond.args);
}

const histWhen = (db: D1Database, orderId: number, status: string, actorType: "customer" | "seller" | "admin" | "system", label: string, t: number, cond: { sql: string; args: unknown[] }) =>
  db
    .prepare(`INSERT INTO order_status_history (order_id, status, actor_type, actor_label, created_at) SELECT ?, ?, ?, ?, ? WHERE ${cond.sql}`)
    .bind(orderId, status, actorType, label, t, ...cond.args);

// ---------- work status ----------

export async function setWorkStatus(rt: MailCtx, env: Env, order: OrderView, to: WorkStatus, actor: Actor): Promise<"ok" | "state"> {
  const db = env.DB;
  if (!WORKABLE.includes(order.status) || order.status === to) return "state";
  const t = now();
  const cond = { sql: "EXISTS (SELECT 1 FROM orders WHERE id = ? AND status = ? AND updated_at = ?)", args: [order.id, to, t] };
  const res = await db.batch([
    db.prepare("UPDATE orders SET status = ?1, updated_at = ?2 WHERE id = ?3 AND status = ?4").bind(to, t, order.id, order.status),
    histWhen(db, order.id, to, actor.type, "work_status", t, cond),
    auditWhen(db, actor, "order.work_status", order.publicNo, `${order.status} -> ${to}`, t, cond),
  ]);
  if ((res[0].meta.changes ?? 0) === 0) return "state";
  // The customer sees one simple status: moves inside "In progress" (confirmed, revision, ...) do not need a message.
  const before = customerStatus(order.status);
  const after = customerStatus(to);
  if (before !== after) await tellStatus(rt, env, order, after, t);
  return "ok";
}

async function tellStatus(rt: MailCtx, env: Env, order: OrderView, st: ReturnType<typeof customerStatus>, t: number): Promise<void> {
  try {
    const person = await loadPerson(env.DB, env, order.accountId);
    await notify(env, order.accountId, "order.status_changed", { order: order.publicNo, status: st }, `status-${order.publicNo}-${st}-${t}`, `/account/orders/${order.publicNo}`);
    if (!person) return;
    mailCustomer(rt, env, person, "statusChanged", {
      order: order.publicNo, service: orderNames(order, person.lang), status: ct(person.lang, STATUS_KEY[st]), nextStep: ct(person.lang, NEXT_STEP[st] ?? "ns.in_progress"), link: `/account/orders/${order.publicNo}`,
    }, `status-${order.publicNo}-${st}-${t}`);
  } catch (e) {
    console.error("status notification failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
}

// ---------- refund proposals ----------

export interface RefundView {
  id: number;
  orderId: number;
  amountCents: number;
  reason: string;
  status: "proposed" | "discussing" | "agreed" | "recorded" | "withdrawn";
  createdAt: number;
  agreedAt: number | null;
  recordedAt: number | null;
  reference: string;
  proposedBy: number;
}
interface RawRefund { id: number; order_id: number; amount_cents: number; reason: string; status: RefundView["status"]; created_at: number; agreed_at: number | null; recorded_at: number | null; reference: string; proposed_by_user_id: number }
const RF_COLS = "id, order_id, amount_cents, reason, status, created_at, agreed_at, recorded_at, reference, proposed_by_user_id";
const toRefund = (r: RawRefund): RefundView => ({ id: r.id, orderId: r.order_id, amountCents: r.amount_cents, reason: r.reason, status: r.status, createdAt: r.created_at, agreedAt: r.agreed_at, recordedAt: r.recorded_at, reference: r.reference, proposedBy: r.proposed_by_user_id });

/** The proposal that is still open (proposed, under discussion or agreed) or the recorded one; withdrawn ones are history. Order access is proven by the caller. */
export async function currentRefund(db: D1Database, orderId: number): Promise<RefundView | null> {
  const r = await db.prepare(`SELECT ${RF_COLS} FROM order_refunds WHERE order_id = ? AND status <> 'withdrawn' ORDER BY id DESC LIMIT 1`).bind(orderId).first<RawRefund>();
  return r ? toRefund(r) : null;
}
export async function refundHistory(db: D1Database, orderId: number): Promise<RefundView[]> {
  const { results } = await db.prepare(`SELECT ${RF_COLS} FROM order_refunds WHERE order_id = ? ORDER BY id`).bind(orderId).all<RawRefund>();
  return results.map(toRefund);
}

export type Outcome<E extends string> = { ok: true } | { ok: false; error: E };

/** The seller (or the superadmin) proposes what is refunded, based on the work done. A new proposal withdraws the open one. */
export async function proposeRefund(rt: MailCtx, env: Env, order: OrderView, actor: Actor, amountCents: number, reason: string): Promise<Outcome<"state" | "amount" | "agreed">> {
  const db = env.DB;
  if (order.cancelRequestedAt == null || !CANCELLABLE_PAID.includes(order.status) || order.status === "final_payment_due") return { ok: false, error: "state" };
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0 || amountCents > order.paidCents) return { ok: false, error: "amount" };
  const cur = await currentRefund(db, order.id);
  if (cur?.status === "agreed") return { ok: false, error: "agreed" }; // an agreed amount is never replaced
  const t = now();
  const cond = { sql: "EXISTS (SELECT 1 FROM orders WHERE id = ? AND cancel_requested_at IS NOT NULL AND status NOT IN ('cancelled', 'completed'))", args: [order.id] };
  try {
    await db.batch([
      db.prepare("UPDATE order_refunds SET status = 'withdrawn' WHERE order_id = ? AND status IN ('proposed', 'discussing')").bind(order.id),
      db
        .prepare(`INSERT INTO order_refunds (order_id, proposed_by_user_id, amount_cents, reason, status, created_at) SELECT ?, ?, ?, ?, 'proposed', ? WHERE ${cond.sql}`)
        .bind(order.id, actor.userId, amountCents, reason.slice(0, 300), t, ...cond.args),
      auditWhen(db, actor, "order.refund_proposed", order.publicNo, `${amountCents}`, t, cond),
    ]);
  } catch (e) {
    if (e instanceof Error && /UNIQUE/i.test(e.message)) return { ok: false, error: "state" };
    throw e;
  }
  const proposal = await currentRefund(db, order.id);
  if (!proposal || proposal.createdAt !== t) return { ok: false, error: "state" };
  try {
    await notify(env, order.accountId, "order.refund_proposed", { order: order.publicNo, amountCents, currency: order.currency }, `refund-${order.publicNo}-${proposal.id}`, `/account/orders/${order.publicNo}`);
  } catch (e) {
    console.error("refund notification failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
  void rt;
  return { ok: true };
}

/** The customer presses "I agree" or "Discuss". "I agree" is stored as evidence: time + a keyed hash of the IP. */
export async function respondRefund(env: Env, order: OrderView, refundId: number, action: "agree" | "discuss", ipHash: string): Promise<Outcome<"state">> {
  const db = env.DB;
  const t = now();
  const sql =
    action === "agree"
      ? "UPDATE order_refunds SET status = 'agreed', agreed_at = ?1, agreed_ip_hash = ?2 WHERE id = ?3 AND order_id = ?4 AND status IN ('proposed', 'discussing')"
      : "UPDATE order_refunds SET status = 'discussing', discussing_at = ?1 WHERE id = ?2 AND order_id = ?3 AND status = 'proposed'";
  const stmt = action === "agree" ? db.prepare(sql).bind(t, ipHash, refundId, order.id) : db.prepare(sql).bind(t, refundId, order.id);
  const res = await stmt.run();
  if ((res.meta.changes ?? 0) === 0) return { ok: false, error: "state" };
  if (action === "agree") {
    const person = await loadPerson(db, env, order.accountId);
    await adminNotify(db, "refund.agreed", { acct: person?.publicNo ?? "", orders: order.publicNo, amountCents: (await currentRefund(db, order.id))?.amountCents ?? 0, when: t }, `/admin/orders/${order.publicNo}`, `refund-agreed-${order.publicNo}-${refundId}`);
  }
  return { ok: true };
}

// ---------- cancellation ----------

/** Text for the cancellation email and the admin page: what the customer gets back. */
export function refundOutcome(lang: Parameters<typeof ct>[0], kind: "none" | "final" | { refund: number; paid: number; currency: string }): string {
  if (kind === "none") return ct(lang, "rf.outcomeNone");
  if (kind === "final") return ct(lang, "rf.outcomeFinal");
  return ct(lang, "rf.outcome", { refund: money(lang, kind.refund, kind.currency), paid: money(lang, kind.paid, kind.currency), kept: money(lang, kind.paid - kind.refund, kind.currency) });
}

export type CancelMode = "cancelled" | "requested";

/**
 * The customer's "Yes, cancel order". Nothing paid and nothing reported: the order is simply cancelled. After the deposit
 * the request waits for the refund proposal and the superadmin (the order keeps its status until a refund is recorded).
 */
export async function customerCancel(rt: MailCtx, env: Env, order: OrderView, reason: string): Promise<{ ok: true; mode: CancelMode } | { ok: false; error: "state" | "already" }> {
  const db = env.DB;
  const t = now();
  const hasReport = !!(await db.prepare("SELECT 1 AS x FROM payment_reports WHERE order_id = ? AND status = 'reported'").bind(order.id).first());
  if (order.status === "pending_payment" && order.paidCents === 0 && !hasReport) {
    const cond = { sql: "EXISTS (SELECT 1 FROM orders WHERE id = ? AND status = 'cancelled' AND cancelled_at = ?)", args: [order.id, t] };
    const res = await db.batch([
      db.prepare("UPDATE orders SET status = 'cancelled', cancelled_at = ?1, cancel_reason = 'customer', cancel_request_reason = ?2, updated_at = ?1 WHERE id = ?3 AND status = 'pending_payment' AND paid_cents = 0 AND NOT EXISTS (SELECT 1 FROM payment_reports WHERE order_id = ?3 AND status = 'reported')").bind(t, reason, order.id),
      histWhen(db, order.id, "cancelled", "customer", "customer_cancelled", t, cond),
    ]);
    if ((res[0].meta.changes ?? 0) === 0) return { ok: false, error: "state" };
    await tellCancelled(rt, env, order, "none", "");
    return { ok: true, mode: "cancelled" };
  }
  if (!CANCELLABLE_PAID.includes(order.status)) return { ok: false, error: "state" };
  if (order.cancelRequestedAt != null) return { ok: false, error: "already" };
  const cond = { sql: "EXISTS (SELECT 1 FROM orders WHERE id = ? AND cancel_requested_at = ?)", args: [order.id, t] };
  const res = await db.batch([
    db.prepare("UPDATE orders SET cancel_requested_at = ?1, cancel_request_reason = ?2, updated_at = ?1 WHERE id = ?3 AND cancel_requested_at IS NULL AND status NOT IN ('cancelled', 'completed')").bind(t, reason, order.id),
    histWhen(db, order.id, order.status, "customer", "cancel_requested", t, cond),
  ]);
  if ((res[0].meta.changes ?? 0) === 0) return { ok: false, error: "already" };
  try {
    const person = await loadPerson(db, env, order.accountId);
    await notify(env, order.accountId, "order.cancel_requested", { order: order.publicNo }, `cancel-req-${order.publicNo}`, `/account/orders/${order.publicNo}`);
    await adminNotify(db, "order.cancel_requested", { acct: person?.publicNo ?? "", orders: order.publicNo }, `/admin/orders/${order.publicNo}`, `cancel-req-${order.publicNo}`);
  } catch (e) {
    console.error("cancel notification failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
  return { ok: true, mode: "requested" };
}

async function tellCancelled(rt: MailCtx, env: Env, order: OrderView, kind: Parameters<typeof refundOutcome>[1], note: string): Promise<void> {
  try {
    const person = await loadPerson(env.DB, env, order.accountId);
    await notify(env, order.accountId, "order.cancelled", { order: order.publicNo }, `cancel-${order.publicNo}`, `/account/orders/${order.publicNo}`);
    if (!person) return;
    mailCustomer(rt, env, person, "orderCancelled", {
      order: order.publicNo, service: orderNames(order, person.lang), refund: refundOutcome(person.lang, kind), note: note || undefined, link: `/account/orders/${order.publicNo}`,
    }, `cancel-${order.publicNo}`);
  } catch (e) {
    console.error("cancel email failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
}

/** Superadmin: an unpaid order with no open report is cancelled outright. */
export async function adminCancelUnpaid(rt: MailCtx, env: Env, order: OrderView, actor: Actor, reason: string): Promise<"ok" | "state"> {
  const db = env.DB;
  const t = now();
  const cond = { sql: "EXISTS (SELECT 1 FROM orders WHERE id = ? AND status = 'cancelled' AND cancelled_at = ?)", args: [order.id, t] };
  const res = await db.batch([
    db
      .prepare(
        `UPDATE orders SET status = 'cancelled', cancelled_at = ?1, cancel_reason = 'admin', updated_at = ?1 WHERE id = ?2 AND paid_cents = 0 AND status NOT IN ('cancelled', 'completed')
           AND NOT EXISTS (SELECT 1 FROM payment_reports WHERE order_id = ?2 AND status = 'reported')`,
      )
      .bind(t, order.id),
    histWhen(db, order.id, "cancelled", "admin", "admin_cancelled", t, cond),
    db.prepare("UPDATE payment_requests SET status = 'cancelled' WHERE order_id = ? AND kind = 'final' AND status IN ('sent', 'viewed') AND " + cond.sql).bind(order.id, ...cond.args),
    auditWhen(db, actor, "order.cancelled", order.publicNo, reason, t, cond),
  ]);
  if ((res[0].meta.changes ?? 0) === 0) return "state";
  try {
    await notify(env, order.accountId, "order.cancelled", { order: order.publicNo }, `cancel-${order.publicNo}`, `/account/orders/${order.publicNo}`);
  } catch (e) {
    console.error("cancel notification failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
  return "ok";
}

/** Superadmin: the customer asked by phone or email: open the same cancellation flow on their behalf (audited). */
export async function startCancellationFor(env: Env, order: OrderView, actor: Actor): Promise<"ok" | "state"> {
  const db = env.DB;
  const t = now();
  const cond = { sql: "EXISTS (SELECT 1 FROM orders WHERE id = ? AND cancel_requested_at = ?)", args: [order.id, t] };
  const res = await db.batch([
    db.prepare("UPDATE orders SET cancel_requested_at = ?1, cancel_request_reason = '', updated_at = ?1 WHERE id = ?2 AND cancel_requested_at IS NULL AND paid_cents > 0 AND status NOT IN ('cancelled', 'completed')").bind(t, order.id),
    histWhen(db, order.id, order.status, "admin", "cancel_requested", t, cond),
    auditWhen(db, actor, "order.cancel_started", order.publicNo, "on behalf of the customer", t, cond),
  ]);
  return (res[0].meta.changes ?? 0) > 0 ? "ok" : "state";
}

/**
 * Superadmin records the cancellation of a paid order. With an AGREED proposal the refund amount is the agreed one and cannot
 * be changed; in "final payment due" there is nothing to refund (the deposit stays, the final payment is not charged).
 * An order with nothing paid has nothing to refund and is cancelled as it is. An open "I have paid" report is NEVER rejected
 * here: the superadmin confirms or rejects it first (then the money is either refunded or there is none), so the call is
 * refused with "report" until then. Cancels the order and its open final-payment request in the same batch.
 */
export async function recordCancellation(rt: MailCtx, env: Env, order: OrderView, actor: Actor, i: { reference: string; note: string }): Promise<Outcome<"state" | "no_agreement" | "report">> {
  const db = env.DB;
  if (order.cancelRequestedAt == null || !CANCELLABLE_PAID.includes(order.status)) return { ok: false, error: "state" };
  if (await db.prepare("SELECT 1 AS x FROM payment_reports WHERE order_id = ? AND status = 'reported'").bind(order.id).first()) return { ok: false, error: "report" };
  const t = now();
  // No refund when nothing was paid, or when the final payment was requested BEFORE the customer asked to cancel (the work was done).
  const nothingPaid = order.paidCents === 0;
  const afterFinal = order.status === "final_payment_due" && order.finalRequestedAt != null && order.finalRequestedAt < order.cancelRequestedAt;
  const noRefund = nothingPaid || afterFinal;
  const cur = await currentRefund(db, order.id);
  if (!noRefund && cur?.status !== "agreed") return { ok: false, error: "no_agreement" };
  const refund = noRefund ? null : cur!;
  const cond = { sql: "EXISTS (SELECT 1 FROM orders WHERE id = ? AND status = 'cancelled' AND cancelled_at = ?)", args: [order.id, t] };
  const stmts: D1PreparedStatement[] = [];
  if (refund) {
    stmts.push(
      db
        .prepare("UPDATE order_refunds SET status = 'recorded', recorded_at = ?1, recorded_by = ?2, reference = ?3, record_note = ?4 WHERE id = ?5 AND order_id = ?6 AND status = 'agreed'")
        .bind(t, actor.userId, i.reference, i.note, refund.id, order.id),
    );
  }
  stmts.push(
    db
      .prepare(
        `UPDATE orders SET status = 'cancelled', cancelled_at = ?1, cancel_reason = 'customer', updated_at = ?1
          WHERE id = ?2 AND cancel_requested_at IS NOT NULL AND status NOT IN ('cancelled', 'completed')
            AND NOT EXISTS (SELECT 1 FROM payment_reports WHERE order_id = ?2 AND status = 'reported')
            AND (${refund ? "EXISTS (SELECT 1 FROM order_refunds WHERE id = ?3 AND status = 'recorded' AND recorded_at = ?1)" : "(paid_cents = 0 OR (status = 'final_payment_due' AND final_requested_at < cancel_requested_at))"})`,
      )
      .bind(...(refund ? [t, order.id, refund.id] : [t, order.id])),
    histWhen(db, order.id, "cancelled", "admin", noRefund ? "admin_cancelled" : "refund_recorded", t, cond),
    db.prepare("UPDATE payment_requests SET status = 'cancelled' WHERE order_id = ? AND kind = 'final' AND status IN ('sent', 'viewed') AND " + cond.sql).bind(order.id, ...cond.args),
    auditWhen(db, actor, "order.cancellation_recorded", order.publicNo, refund ? `refund ${refund.amountCents}` : "no refund", t, cond),
  );
  const res = await db.batch(stmts);
  const orderRes = res[refund ? 1 : 0];
  if ((orderRes.meta.changes ?? 0) === 0) return { ok: false, error: "state" };
  await tellCancelled(rt, env, order, refund ? { refund: refund.amountCents, paid: order.paidCents, currency: order.currency } : nothingPaid ? "none" : "final", i.note);
  return { ok: true };
}

/** Superadmin: "Reject cancellation". The order continues as before; the customer is told why. */
export async function rejectCancellation(env: Env, order: OrderView, actor: Actor, reason: string): Promise<"ok" | "state"> {
  const db = env.DB;
  const t = now();
  const cond = { sql: "EXISTS (SELECT 1 FROM orders WHERE id = ? AND cancel_requested_at IS NULL AND updated_at = ?)", args: [order.id, t] };
  const res = await db.batch([
    db.prepare("UPDATE orders SET cancel_requested_at = NULL, cancel_request_reason = '', updated_at = ?1 WHERE id = ?2 AND cancel_requested_at IS NOT NULL AND status NOT IN ('cancelled', 'completed')").bind(t, order.id),
    db.prepare("UPDATE order_refunds SET status = 'withdrawn' WHERE order_id = ? AND status IN ('proposed', 'discussing', 'agreed') AND " + cond.sql).bind(order.id, ...cond.args),
    histWhen(db, order.id, order.status, "admin", "cancel_rejected", t, cond),
    auditWhen(db, actor, "order.cancellation_rejected", order.publicNo, reason, t, cond),
  ]);
  if ((res[0].meta.changes ?? 0) === 0) return "state";
  try {
    await notify(env, order.accountId, "order.cancel_rejected", { order: order.publicNo, text: reason }, `cancel-rej-${order.publicNo}-${t}`, `/account/orders/${order.publicNo}`);
  } catch (e) {
    console.error("cancel notification failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
  return "ok";
}

// ---------- member deactivated: the orders move to the superadmin ----------

/**
 * Called when the superadmin deactivates a member. Open orders of that member get seller NULL ("BrightLoop"); the member keeps
 * the payout entitlement for money already collected (origin_seller_user_id). Each customer gets a notification. Never throws
 * (a deactivation must not fail because of this), and does nothing before migration 0013.
 */
export async function reassignMemberOrders(env: Env, userId: number): Promise<number> {
  const db = env.DB;
  try {
    const { results } = await db
      .prepare("SELECT id, account_id, public_no, status FROM orders WHERE seller_user_id = ? AND status NOT IN ('completed', 'cancelled') ORDER BY id LIMIT 200")
      .bind(userId)
      .all<{ id: number; account_id: number; public_no: string; status: string }>();
    const t = now();
    let moved = 0;
    for (const o of results) {
      const res = await db.batch([
        db.prepare("UPDATE orders SET origin_seller_user_id = COALESCE(origin_seller_user_id, seller_user_id), seller_user_id = NULL, seller_name = 'BrightLoop', seller_changed_at = ?1, updated_at = ?1 WHERE id = ?2 AND seller_user_id = ?3").bind(t, o.id, userId),
        db
          .prepare("INSERT INTO order_status_history (order_id, status, actor_type, actor_label, created_at) SELECT id, status, 'system', 'seller_changed', ?1 FROM orders WHERE id = ?2 AND seller_user_id IS NULL AND updated_at = ?1")
          .bind(t, o.id),
      ]);
      if ((res[0].meta.changes ?? 0) === 0) continue;
      moved++;
      await notify(env, o.account_id, "order.seller_changed", { order: o.public_no }, `seller-${o.public_no}-${t}`, `/account/orders/${o.public_no}`);
    }
    if (moved > 0) await adminNotify(db, "orders.reassigned", { orders: `${moved} order(s)`, acct: "" }, "/admin/orders", `reassign-${userId}-${t}`);
    return moved;
  } catch (e) {
    console.error("reassign member orders failed", e instanceof Error ? e.message.slice(0, 200) : "error");
    return 0;
  }
}

/** Account deletion: the text the customer typed when cancelling and the seller's handover link leave with the account. */
export async function purgeOrderPersonalData(db: D1Database, accountId: number): Promise<void> {
  try {
    await db.batch([
      db.prepare("UPDATE orders SET cancel_request_reason = '' WHERE account_id = ?").bind(accountId),
      db.prepare("UPDATE order_handover SET link = '' WHERE order_id IN (SELECT id FROM orders WHERE account_id = ?)").bind(accountId),
      db.prepare("UPDATE order_refunds SET reason = '', record_note = '' WHERE order_id IN (SELECT id FROM orders WHERE account_id = ?)").bind(accountId),
    ]);
  } catch (e) {
    if (!(e instanceof Error && /no such (table|column)/i.test(e.message))) throw e;
  }
}
