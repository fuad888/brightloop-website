// Customer-side payment data: what is due, "I have paid" reports, payment requests, receipts, and the handlers the customer
// module registers with src/payments/api.ts. A report is only a SIGNAL: nothing here marks anything as paid.
import type { Env } from "../../env";
import type { Lang } from "../../i18n/strings";
import { listPayments, registerPaymentEvents, type PaidEvent } from "../../payments/api";
import { now } from "../../models/db";
import { notify } from "../notifications/store";
import type { MailCtx } from "../notifications/email";
import { money } from "../views/ui";
import { adminNotify } from "./admin-notify";
import { pick } from "./catalog";
import { DAY_MS, UNPAID_CANCEL_DAYS, addBusinessDays, dueNow, newPublicNo } from "./money";
import { fmtDate, getOrder, listOrders, loadPerson, mailAdmin, mailCustomer, orderNames, orderTitle, type OrderView, type Person } from "./orders";

// ---------- payment requests ----------

export interface RequestView {
  id: number;
  publicNo: string;
  accountId: number;
  orderId: number | null;
  kind: "custom" | "final" | "monthly";
  title: string;
  note: string;
  amountCents: number;
  currency: string;
  dueAt: number | null;
  status: "draft" | "sent" | "viewed" | "paid" | "failed" | "expired" | "cancelled";
  createdAt: number;
  sentAt: number | null;
  paidAt: number | null;
}
interface RawRequest { id: number; public_no: string; account_id: number; order_id: number | null; kind: "custom" | "final" | "monthly"; title: string; note: string; amount_cents: number; currency: string; due_at: number | null; status: RequestView["status"]; created_at: number; sent_at: number | null; paid_at: number | null }
const REQ_COLS = "id, public_no, account_id, order_id, kind, title, note, amount_cents, currency, due_at, status, created_at, sent_at, paid_at";
const toRequest = (r: RawRequest): RequestView => ({
  id: r.id, publicNo: r.public_no, accountId: r.account_id, orderId: r.order_id, kind: r.kind, title: r.title, note: r.note, amountCents: r.amount_cents, currency: r.currency,
  dueAt: r.due_at, status: r.status, createdAt: r.created_at, sentAt: r.sent_at, paidAt: r.paid_at,
});

/** A request the customer may see: never a draft. Scoped by account. */
export async function getRequest(db: D1Database, accountId: number, publicNo: string): Promise<RequestView | null> {
  const r = await db.prepare(`SELECT ${REQ_COLS} FROM payment_requests WHERE account_id = ? AND public_no = ? AND status <> 'draft'`).bind(accountId, publicNo).first<RawRequest>();
  return r ? toRequest(r) : null;
}
/** Open requests (sent or viewed) of the account. */
export async function listOpenRequests(db: D1Database, accountId: number): Promise<RequestView[]> {
  const { results } = await db.prepare(`SELECT ${REQ_COLS} FROM payment_requests WHERE account_id = ? AND status IN ('sent', 'viewed') ORDER BY created_at DESC, id DESC LIMIT 50`).bind(accountId).all<RawRequest>();
  return results.map(toRequest);
}
export async function markRequestViewed(db: D1Database, accountId: number, id: number): Promise<void> {
  await db.prepare("UPDATE payment_requests SET status = 'viewed', viewed_at = ? WHERE id = ? AND account_id = ? AND status = 'sent'").bind(now(), id, accountId).run();
}
/** Admin only: any request by public number. */
export async function getRequestAdmin(db: D1Database, publicNo: string): Promise<RequestView | null> {
  const r = await db.prepare(`SELECT ${REQ_COLS} FROM payment_requests WHERE public_no = ?`).bind(publicNo).first<RawRequest>();
  return r ? toRequest(r) : null;
}
export async function listRequestsAdmin(db: D1Database, limit = 100): Promise<(RequestView & { customer: string })[]> {
  const { results } = await db
    .prepare(
      `SELECT r.id, r.public_no, r.account_id, r.order_id, r.kind, r.title, r.note, r.amount_cents, r.currency, r.due_at, r.status, r.created_at, r.sent_at, r.paid_at, a.public_no AS acct_no
         FROM payment_requests r JOIN customer_accounts a ON a.id = r.account_id ORDER BY r.created_at DESC, r.id DESC LIMIT ?`,
    )
    .bind(limit)
    .all<RawRequest & { acct_no: string }>();
  return results.map((r) => ({ ...toRequest(r), customer: r.acct_no }));
}

/** Creates a one-off request (superadmin) and, unless it is a draft, tells the customer. */
export async function createCustomRequest(
  rt: MailCtx, env: Env,
  i: { accountId: number; title: string; note: string; amountCents: number; dueAt: number | null; orderId: number | null; send: boolean; adminUserId: number; adminUsername: string },
): Promise<string> {
  const db = env.DB;
  const no = newPublicNo("REQ");
  const t = now();
  await db.batch([
    db
      .prepare(
        `INSERT INTO payment_requests (public_no, account_id, order_id, kind, title, note, amount_cents, currency, due_at, status, created_by, created_at, sent_at)
         VALUES (?, ?, ?, 'custom', ?, ?, ?, 'USD', ?, ?, ?, ?, ?)`,
      )
      .bind(no, i.accountId, i.orderId, i.title, i.note, i.amountCents, i.dueAt, i.send ? "sent" : "draft", i.adminUserId, t, i.send ? t : null),
    db
      .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) VALUES (?, ?, 'payment_request.created', 'payment_request', ?, ?, ?, 'admin')")
      .bind(i.adminUserId, i.adminUsername, no, `${i.send ? "sent" : "draft"} ${i.amountCents} USD`, t),
  ]);
  if (i.send) await announceRequest(rt, env, i.accountId, no);
  return no;
}

/** Notification + email for a request that was just sent. */
export async function announceRequest(rt: MailCtx, env: Env, accountId: number, no: string): Promise<void> {
  const req = await getRequest(env.DB, accountId, no);
  const person = await loadPerson(env.DB, env, accountId);
  if (!req || !person) return;
  await notify(env, accountId, "payment.request", { subject: req.title, amountCents: req.amountCents, currency: req.currency }, `request-${no}`, `/account/payments/request/${no}`);
  mailCustomer(rt, env, person, "paymentRequest", {
    title: req.title, note: req.note, amount: money(person.lang, req.amountCents, req.currency), dueDate: req.dueAt ? fmtDate(person.lang, req.dueAt) : undefined, link: `/account/payments/request/${no}`,
  }, `request-${no}`);
}

// ---------- reports ("I have paid") ----------

export interface ReportView {
  id: number;
  publicNo: string;
  accountId: number;
  orderId: number | null;
  requestId: number | null;
  amountCents: number;
  currency: string;
  reference: string;
  status: "reported" | "confirmed" | "rejected";
  rejectReason: string;
  paymentId: number | null;
  createdAt: number;
  resolvedAt: number | null;
}
interface RawReport { id: number; public_no: string; account_id: number; order_id: number | null; payment_request_id: number | null; amount_cents: number; currency: string; reference: string; status: ReportView["status"]; reject_reason: string; payment_id: number | null; created_at: number; resolved_at: number | null }
const RPT_COLS = "id, public_no, account_id, order_id, payment_request_id, amount_cents, currency, reference, status, reject_reason, payment_id, created_at, resolved_at";
const toReport = (r: RawReport): ReportView => ({
  id: r.id, publicNo: r.public_no, accountId: r.account_id, orderId: r.order_id, requestId: r.payment_request_id, amountCents: r.amount_cents, currency: r.currency, reference: r.reference,
  status: r.status, rejectReason: r.reject_reason, paymentId: r.payment_id, createdAt: r.created_at, resolvedAt: r.resolved_at,
});

export async function listReports(db: D1Database, accountId: number): Promise<ReportView[]> {
  const { results } = await db.prepare(`SELECT ${RPT_COLS} FROM payment_reports WHERE account_id = ? AND status IN ('reported', 'rejected') ORDER BY created_at DESC, id DESC LIMIT 50`).bind(accountId).all<RawReport>();
  return results.map(toReport);
}
export async function getReport(db: D1Database, accountId: number, publicNo: string): Promise<ReportView | null> {
  const r = await db.prepare(`SELECT ${RPT_COLS} FROM payment_reports WHERE account_id = ? AND public_no = ?`).bind(accountId, publicNo).first<RawReport>();
  return r ? toReport(r) : null;
}
export async function openReportOf(db: D1Database, accountId: number, target: { orderId?: number; requestId?: number }): Promise<ReportView | null> {
  const r = target.orderId != null
    ? await db.prepare(`SELECT ${RPT_COLS} FROM payment_reports WHERE account_id = ? AND order_id = ? AND payment_request_id IS NULL AND status = 'reported' ORDER BY id DESC LIMIT 1`).bind(accountId, target.orderId).first<RawReport>()
    : await db.prepare(`SELECT ${RPT_COLS} FROM payment_reports WHERE account_id = ? AND payment_request_id = ? AND status = 'reported' ORDER BY id DESC LIMIT 1`).bind(accountId, target.requestId ?? 0).first<RawReport>();
  return r ? toReport(r) : null;
}
/** Latest rejected report of an order/request, shown as a hint on the payment page. */
export async function lastRejected(db: D1Database, accountId: number, target: { orderId?: number; requestId?: number }): Promise<ReportView | null> {
  const r = target.orderId != null
    ? await db.prepare(`SELECT ${RPT_COLS} FROM payment_reports WHERE account_id = ? AND order_id = ? AND payment_request_id IS NULL AND status = 'rejected' ORDER BY id DESC LIMIT 1`).bind(accountId, target.orderId).first<RawReport>()
    : await db.prepare(`SELECT ${RPT_COLS} FROM payment_reports WHERE account_id = ? AND payment_request_id = ? AND status = 'rejected' ORDER BY id DESC LIMIT 1`).bind(accountId, target.requestId ?? 0).first<RawReport>();
  return r ? toReport(r) : null;
}

export type ReportResult = { ok: true; report: ReportView } | { ok: false; error: "state" | "amount" | "already" };

/**
 * The customer says "I have paid". Records a REPORT (not a payment), tells the superadmin (bell + email #24) and the
 * customer (history row "Awaiting confirmation"). The amount is range-checked against what the order/request really owes.
 */
export async function createReport(
  rt: MailCtx, env: Env,
  i: { accountId: number; order?: OrderView; request?: RequestView; amountCents: number; reference: string },
): Promise<ReportResult> {
  const db = env.DB;
  const target = i.request ? { requestId: i.request.id } : { orderId: i.order!.id };
  let order = i.order ?? null;
  if (i.request) {
    if (!["sent", "viewed"].includes(i.request.status)) return { ok: false, error: "state" };
    if (i.amountCents !== i.request.amountCents) return { ok: false, error: "amount" };
    order = i.request.orderId != null ? await getOrder(db, i.accountId, (await orderNoById(db, i.accountId, i.request.orderId)) ?? "") : null;
  } else {
    const o = i.order!;
    const due = dueNow(o);
    if (o.status !== "pending_payment" || !due) return { ok: false, error: "state" };
    if (i.amountCents < due.cents || i.amountCents > o.totalCents - o.paidCents) return { ok: false, error: "amount" };
  }
  if (await openReportOf(db, i.accountId, target)) return { ok: false, error: "already" };

  const no = newPublicNo("RPT");
  const t = now();
  try {
    await db
      .prepare(
        `INSERT INTO payment_reports (public_no, account_id, order_id, payment_request_id, amount_cents, currency, reference, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'USD', ?, 'reported', ?)`,
      )
      .bind(no, i.accountId, order?.id ?? null, i.request?.id ?? null, i.amountCents, i.reference, t)
      .run();
  } catch (e) {
    if (e instanceof Error && /UNIQUE/i.test(e.message)) return { ok: false, error: "already" };
    throw e;
  }
  const report = (await getReport(db, i.accountId, no))!;
  try {
    const person = await loadPerson(db, env, i.accountId);
    const label = order?.publicNo ?? i.request?.publicNo ?? "";
    await notify(env, i.accountId, "payment.reported", { order: label }, `report-${no}`, `/account/payments/reported/${no}`);
    if (person) {
      const orderNos = order ? `${order.publicNo} (${i.request ? "final payment" : "deposit"})` : i.request ? `${i.request.publicNo} (${i.request.title})` : "";
      await adminNotify(
        db, "payment.reported",
        { acct: person.publicNo, when: t, orders: orderNos, amountCents: i.amountCents, method: "Bank transfer (manual)", reference: i.reference || "—" },
        order ? `/admin/orders/${order.publicNo}` : "/admin/payments", `report-${no}`,
      );
      mailAdmin(rt, env, "adminPaymentReported", {
        customer: person.customer, companyLine: person.companyLine ? ` (${person.companyName})` : "", date: new Date(t).toISOString().replace("T", " ").slice(0, 16) + " UTC",
        orders: orderNos, amount: money("en", i.amountCents, "USD"), method: "Bank transfer (manual)", reference: i.reference || "—", order: order?.publicNo,
      }, `admin-report-${no}`, i.accountId);
    }
  } catch (e) {
    console.error("report notifications failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
  return { ok: true, report };
}

async function orderNoById(db: D1Database, accountId: number, id: number): Promise<string | null> {
  const r = await db.prepare("SELECT public_no FROM orders WHERE id = ? AND account_id = ?").bind(id, accountId).first<{ public_no: string }>();
  return r?.public_no ?? null;
}

export interface AdminReportRow extends ReportView { customer: string; orderNo: string | null; requestNo: string | null }
/** Admin: reports waiting for a decision, oldest first. */
export async function listOpenReportsAdmin(db: D1Database, limit = 100): Promise<AdminReportRow[]> {
  const { results } = await db
    .prepare(
      `SELECT r.id, r.public_no, r.account_id, r.order_id, r.payment_request_id, r.amount_cents, r.currency, r.reference, r.status, r.reject_reason, r.payment_id, r.created_at, r.resolved_at,
              a.public_no AS acct_no, o.public_no AS order_no, q.public_no AS req_no
         FROM payment_reports r JOIN customer_accounts a ON a.id = r.account_id
         LEFT JOIN orders o ON o.id = r.order_id LEFT JOIN payment_requests q ON q.id = r.payment_request_id
        WHERE r.status = 'reported' ORDER BY r.created_at LIMIT ?`,
    )
    .bind(limit)
    .all<RawReport & { acct_no: string; order_no: string | null; req_no: string | null }>();
  return results.map((r) => ({ ...toReport(r), customer: r.acct_no, orderNo: r.order_no, requestNo: r.req_no }));
}
export async function getReportAdmin(db: D1Database, publicNo: string): Promise<ReportView | null> {
  const r = await db.prepare(`SELECT ${RPT_COLS} FROM payment_reports WHERE public_no = ?`).bind(publicNo).first<RawReport>();
  return r ? toReport(r) : null;
}
/** Open reports of one account (admin order page prefill). */
export async function openReportsOfAccountAdmin(db: D1Database, accountId: number): Promise<ReportView[]> {
  const { results } = await db.prepare(`SELECT ${RPT_COLS} FROM payment_reports WHERE account_id = ? AND status = 'reported' ORDER BY created_at`).bind(accountId).all<RawReport>();
  return results.map(toReport);
}

/** The superadmin could not confirm a report: the customer is told why and the order is "Deposit due" again. */
export async function rejectReport(env: Env, report: ReportView, reason: string, adminUserId: number, adminUsername: string): Promise<boolean> {
  const db = env.DB;
  const t = now();
  const res = await db.batch([
    db.prepare("UPDATE payment_reports SET status = 'rejected', reject_reason = ?, resolved_at = ?, resolved_by = ? WHERE id = ? AND status = 'reported'").bind(reason, t, adminUserId, report.id),
    db
      .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) VALUES (?, ?, 'payment_report.rejected', 'payment_report', ?, ?, ?, 'admin')")
      .bind(adminUserId, adminUsername, report.publicNo, reason.slice(0, 200), t),
  ]);
  if ((res[0].meta.changes ?? 0) === 0) return false;
  const orderNo = report.orderId != null ? await orderNoById(db, report.accountId, report.orderId) : null;
  await notify(env, report.accountId, "payment.rejected", { order: orderNo ?? "", text: reason }, `report-rejected-${report.publicNo}`, orderNo ? `/account/payments/order/${orderNo}` : "/account/payments");
  return true;
}

/**
 * "We confirm within 2 business days": a report that is still open after that gets ONE repeat reminder to the superadmin
 * (bell + email #28). It is never cancelled or hidden automatically.
 */
export async function runReportReminders(env: Env, rt: MailCtx, at: number = now()): Promise<number> {
  const db = env.DB;
  const { results } = await db.prepare(`SELECT ${RPT_COLS} FROM payment_reports WHERE status = 'reported' AND reminded_at IS NULL ORDER BY created_at LIMIT 50`).all<RawReport>();
  let n = 0;
  for (const r of results) {
    if (addBusinessDays(r.created_at, 2) > at) continue;
    const upd = await db.prepare("UPDATE payment_reports SET reminded_at = ? WHERE id = ? AND reminded_at IS NULL").bind(at, r.id).run();
    if ((upd.meta.changes ?? 0) === 0) continue;
    n++;
    const person = await loadPerson(db, env, r.account_id);
    const orderNo = r.order_id != null ? await orderNoById(db, r.account_id, r.order_id) : null;
    await adminNotify(db, "payment.reminder", { acct: person?.publicNo ?? "", when: at, orders: orderNo ?? "", amountCents: r.amount_cents, method: "Bank transfer (manual)", reference: r.reference || "—" }, orderNo ? `/admin/orders/${orderNo}` : "/admin/payments", `report-remind-${r.public_no}`);
    mailAdmin(rt, env, "adminReportReminder", {
      customer: person?.customer ?? "A customer", companyLine: person?.companyName ? ` (${person.companyName})` : "", date: new Date(r.created_at).toISOString().replace("T", " ").slice(0, 16) + " UTC",
      orders: orderNo ?? "", amount: money("en", r.amount_cents, r.currency), method: "Bank transfer (manual)", reference: r.reference || "—", order: orderNo ?? undefined,
    }, `admin-report-remind-${r.public_no}`, r.account_id);
  }
  return n;
}

// ---------- payment history (customer) ----------

export interface HistoryItem {
  key: string;
  at: number;
  /** What the money was for: one entry per order (package names + deposit/final) or the request title. */
  parts: { name: string; kind: "deposit" | "final" | "request" | "refund" }[];
  orderNos: string;
  amountCents: number;
  currency: string;
  status: "reported" | "paid" | "refunded" | "rejected";
  receiptNo: string | null;
}

/** Payments + open/rejected reports of the account, newest first (the 5-column history of the Payments page). */
export async function loadHistory(db: D1Database, accountId: number, lang: Lang): Promise<HistoryItem[]> {
  const [pays, reports, orders] = await Promise.all([listPayments(db, accountId, 100), listReports(db, accountId), listOrders(db, accountId, 200)]);
  const byId = new Map(orders.map((o) => [o.id, o]));
  const reqs = await db.prepare("SELECT id, title FROM payment_requests WHERE account_id = ?").bind(accountId).all<{ id: number; title: string }>();
  const reqTitle = new Map(reqs.results.map((r) => [r.id, r.title]));
  const out: HistoryItem[] = [];
  for (const p of pays) {
    const parts: HistoryItem["parts"] = [];
    const nos: string[] = [];
    for (const al of p.allocations) {
      const o = byId.get(al.orderId);
      if (o) { parts.push({ name: orderTitle(o, lang), kind: al.kind }); nos.push(o.publicNo); }
    }
    if (parts.length === 0) parts.push({ name: "", kind: "request" });
    out.push({
      key: p.paymentNo, at: p.receivedAt, parts, orderNos: nos.join(", "), amountCents: p.amountCents, currency: p.currency,
      status: p.status === "refunded" || p.status === "partially_refunded" ? "refunded" : "paid", receiptNo: p.receiptNo,
    });
  }
  for (const r of reports) {
    const o = r.orderId != null ? byId.get(r.orderId) : undefined;
    const parts: HistoryItem["parts"] = o
      ? [{ name: orderTitle(o, lang), kind: o.status === "final_payment_due" ? "final" : "deposit" }]
      : [{ name: reqTitle.get(r.requestId ?? 0) ?? "", kind: "request" }];
    out.push({ key: r.publicNo, at: r.createdAt, parts, orderNos: o?.publicNo ?? "", amountCents: r.amountCents, currency: r.currency, status: r.status === "rejected" ? "rejected" : "reported", receiptNo: null });
  }
  // Recorded refunds of this account's orders: their own rows (negative amount). The payment rows themselves stay unchanged.
  try {
    const { results } = await db
      .prepare("SELECT r.id, r.amount_cents, r.recorded_at, o.public_no FROM order_refunds r JOIN orders o ON o.id = r.order_id WHERE o.account_id = ? AND r.status = 'recorded' AND r.recorded_at IS NOT NULL ORDER BY r.recorded_at DESC LIMIT 50")
      .bind(accountId)
      .all<{ id: number; amount_cents: number; recorded_at: number; public_no: string }>();
    for (const r of results) {
      const o = orders.find((x) => x.publicNo === r.public_no);
      out.push({ key: `refund-${r.id}`, at: r.recorded_at, parts: [{ name: o ? orderTitle(o, lang) : "", kind: "refund" }], orderNos: r.public_no, amountCents: -r.amount_cents, currency: o?.currency ?? "USD", status: "refunded", receiptNo: null });
    }
  } catch (e) {
    if (!(e instanceof Error && /no such table/i.test(e.message))) throw e; // before migration 0013 there are no refunds
  }
  return out.sort((a, b) => b.at - a.at);
}

// ---------- receipts ----------

export interface ReceiptLine { orderNo: string; name: string; kind: "deposit" | "final" | "request"; amountCents: number; orderTotalCents: number }
export interface ReceiptView {
  paymentNo: string;
  receiptNo: string;
  receivedAt: number;
  method: string;
  reference: string;
  amountCents: number;
  currency: string;
  lines: ReceiptLine[];
  person: Person;
}

/** A receipt of THIS account (looked up by its number AND account id: someone else's number is "not found"). */
export async function getReceipt(env: Env, accountId: number, receiptNo: string, lang: Lang): Promise<ReceiptView | null> {
  const db = env.DB;
  const p = await db
    .prepare("SELECT id, public_no, method, amount_cents, currency, reference, received_at, receipt_no, payment_request_id FROM payments WHERE account_id = ? AND receipt_no = ?")
    .bind(accountId, receiptNo)
    .first<{ id: number; public_no: string; method: string; amount_cents: number; currency: string; reference: string; received_at: number; receipt_no: string; payment_request_id: number | null }>();
  if (!p) return null;
  const person = await loadPerson(db, env, accountId);
  if (!person) return null;
  const al = await db
    .prepare("SELECT order_id, amount_cents, kind FROM payment_allocations WHERE payment_id = ? ORDER BY id")
    .bind(p.id)
    .all<{ order_id: number; amount_cents: number; kind: "deposit" | "final" }>();
  const orders = new Map((await listOrders(db, accountId, 200)).map((o) => [o.id, o]));
  const lines: ReceiptLine[] = [];
  for (const a of al.results) {
    const o = orders.get(a.order_id);
    if (o) lines.push({ orderNo: o.publicNo, name: orderNames(o, lang), kind: a.kind, amountCents: a.amount_cents, orderTotalCents: o.totalCents });
  }
  if (lines.length === 0 && p.payment_request_id != null) {
    const q = await db.prepare("SELECT title FROM payment_requests WHERE id = ? AND account_id = ?").bind(p.payment_request_id, accountId).first<{ title: string }>();
    lines.push({ orderNo: "", name: q?.title ?? "", kind: "request", amountCents: p.amount_cents, orderTotalCents: p.amount_cents });
  }
  return { paymentNo: p.public_no, receiptNo: p.receipt_no, receivedAt: p.received_at, method: p.method, reference: p.reference, amountCents: p.amount_cents, currency: p.currency, lines, person };
}

// ---------- the handlers registered with src/payments/api.ts ----------

/** Order progress for one payment, in the SAME batch as the payment (see PaymentEvents.paidStatements). */
function paidStatements(db: D1Database, ev: Parameters<NonNullable<Parameters<typeof registerPaymentEvents>[0]["paidStatements"]>>[1]): D1PreparedStatement[] {
  const t = Date.now();
  const out: D1PreparedStatement[] = [];
  for (const a of ev.allocations) {
    // History first and the order update after it: both read the order as it was BEFORE this payment.
    out.push(
      db
        .prepare(`INSERT INTO order_status_history (order_id, status, actor_type, actor_label, created_at)
                  SELECT id, 'confirmed', 'system', 'deposit_recorded', ?1 FROM orders WHERE id = ?2 AND account_id = ?4 AND status = 'pending_payment' AND paid_cents + ?3 >= deposit_cents`)
        .bind(t, a.orderId, a.amountCents, ev.accountId),
      db
        .prepare(`INSERT INTO order_status_history (order_id, status, actor_type, actor_label, created_at)
                  SELECT id, 'completed', 'system', 'final_recorded', ?1 FROM orders WHERE id = ?2 AND account_id = ?4 AND status = 'final_payment_due' AND paid_cents + ?3 >= total_cents`)
        .bind(t, a.orderId, a.amountCents, ev.accountId),
      db
        .prepare(`UPDATE payment_requests SET status = 'paid', paid_at = ?1
                   WHERE order_id = ?2 AND account_id = ?4 AND kind = 'final' AND status IN ('sent', 'viewed')
                     AND (SELECT paid_cents + ?3 >= total_cents FROM orders WHERE id = ?2 AND account_id = ?4)`)
        .bind(t, a.orderId, a.amountCents, ev.accountId),
      db
        .prepare(`UPDATE orders SET
                    status = CASE WHEN status = 'pending_payment' AND paid_cents + ?3 >= deposit_cents THEN 'confirmed'
                                  WHEN status = 'final_payment_due' AND paid_cents + ?3 >= total_cents THEN 'completed' ELSE status END,
                    deposit_paid_at = CASE WHEN deposit_paid_at IS NULL AND paid_cents + ?3 >= deposit_cents THEN ?1 ELSE deposit_paid_at END,
                    completed_at = CASE WHEN status = 'final_payment_due' AND paid_cents + ?3 >= total_cents THEN ?1 ELSE completed_at END,
                    paid_cents = paid_cents + ?3, updated_at = ?1
                  WHERE id = ?2 AND account_id = ?4 AND status NOT IN ('cancelled', 'completed')`)
        .bind(t, a.orderId, a.amountCents, ev.accountId),
    );
  }
  return out;
}

/** After the payment committed: receipt notification + email #13, admin bell. Failures are logged by the caller. */
async function onPaid(ev: PaidEvent, rt: MailCtx, env: Env): Promise<void> {
  const db = env.DB;
  const person = await loadPerson(db, env, ev.accountId);
  if (!person) return;
  const L = person.lang;
  const names: string[] = [];
  const nos: string[] = [];
  for (const a of ev.allocations) {
    const row = await db.prepare("SELECT public_no FROM orders WHERE id = ? AND account_id = ?").bind(a.orderId, ev.accountId).first<{ public_no: string }>();
    if (!row) continue;
    const o = await getOrder(db, ev.accountId, row.public_no);
    if (!o) continue;
    names.push(orderNames(o, L));
    nos.push(o.publicNo);
    const before = o.paidCents - a.amountCents;
    if (a.kind === "deposit" && before < o.depositCents && o.paidCents >= o.depositCents) {
      await notify(env, ev.accountId, "order.status_changed", { order: o.publicNo, status: "in_progress" }, `status-${o.publicNo}-confirmed`, `/account/orders/${o.publicNo}`);
    }
    if (a.kind === "final" && o.status === "completed") {
      await notify(env, ev.accountId, "order.status_changed", { order: o.publicNo, status: "done" }, `status-${o.publicNo}-completed`, `/account/orders/${o.publicNo}`);
    }
  }
  let service = names.join(", ");
  if (!service && ev.requestId != null) {
    const q = await db.prepare("SELECT title FROM payment_requests WHERE id = ? AND account_id = ?").bind(ev.requestId, ev.accountId).first<{ title: string }>();
    service = q?.title ?? "";
  }
  await notify(env, ev.accountId, "receipt.payment_received", { receipt: ev.receiptNo }, `receipt-${ev.paymentNo}`, `/account/receipts/${ev.receiptNo}`);
  mailCustomer(rt, env, person, "receipt", {
    receiptNo: ev.receiptNo, customer: person.customer, companyLine: person.companyLine + (person.companyLine && person.voen ? `, VÖEN ${person.voen}` : ""), service, order: nos.join(", ") || "—", amount: money(L, ev.amountCents, ev.currency), date: fmtDate(L, ev.receivedAt),
  }, `receipt-${ev.paymentNo}`);
  const method = ev.provider === "paddle" ? "Card (Paddle)" : "Bank transfer (manual)";
  await adminNotify(db, "payment.confirmed", { acct: person.publicNo, when: ev.receivedAt, orders: nos.join(", "), amountCents: ev.amountCents, method, reference: ev.receiptNo }, nos[0] ? `/admin/orders/${nos[0]}` : "/admin/payments", `pay-${ev.paymentNo}`);
}

/** Called once from src/customer/index.ts. */
export function registerCustomerPaymentEvents(): void {
  registerPaymentEvents({ paidStatements, onPaid });
}

export { UNPAID_CANCEL_DAYS, DAY_MS, pick };
