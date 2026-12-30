// The ONLY file the customer module may import from src/payments/ (checked by /verify). src/payments never imports
// src/customer: the customer module REGISTERS the callbacks below (PaymentEvents) and reads results from the database.
//
// Release 1 ships with the `null` provider: no online payment, checkout answers { manual: true }, and the only way
// money is recorded is recordManualPayment(), which the superadmin's admin screen calls (audited, provider = 'manual').
// Release 2 (this module, gated by PAYMENTS_LIVE) adds Paddle as the online provider: startCheckout() creates a Paddle
// transaction and sends the customer to our own /pay/:token page (src/payments/index.ts); confirmPayment() is the ONLY
// place a payment is ever marked paid online, and it always re-reads the transaction from Paddle's API itself — a
// webhook or a browser redirect is just a signal to check, never trusted on its own. See providers/paddle.ts and
// service.ts for the pieces that are specific to Paddle.
import type { Env } from "../env";
import { randomBytes } from "../lib/crypto";
import { now } from "../models/db";
import { createRefund, createTransaction, getTransaction, PaddleApiError, type PaddleTransaction } from "./providers/paddle";
import { computeCheckoutAmount, buildCustomData, parseCustomData, isDeadStatus, isPaidStatus } from "./service";

export type PaymentProvider = "manual" | "paddle";
export const MANUAL_METHODS = ["bank_transfer", "payriff_link", "cash", "other"] as const;
export type ManualMethod = (typeof MANUAL_METHODS)[number];
export const isManualMethod = (m: unknown): m is ManualMethod => typeof m === "string" && (MANUAL_METHODS as readonly string[]).includes(m);

/** True once the owner has actually switched this on (PAYMENTS_LIVE="true") with Paddle configured as the provider. */
export function isOnlinePaymentEnabled(env: Pick<Env, "PAYMENTS_LIVE" | "PAYMENT_PROVIDER">): boolean {
  return env.PAYMENTS_LIVE === "true" && env.PAYMENT_PROVIDER === "paddle";
}

export type CheckoutResult = { manual: true } | { redirectUrl: string };

const PENDING_COLS = "id, public_no, account_id, amount_cents, currency, reference, status";
interface PendingRow { id: number; public_no: string; account_id: number; amount_cents: number; currency: string; reference: string; status: string }

/**
 * What happens after "Place order". Online disabled (or nothing left to charge): { manual: true }, same as Release 1.
 * Otherwise: create one Paddle transaction for the sum of what these orders owe right now and send the customer to
 * our own checkout page. Idempotent on `checkoutRef` (shared by every order from one checkout) — a retried or
 * duplicated call (see afterCheckout's fire-and-forget call in orders.ts) reuses the same pending payment/transaction
 * instead of creating a second one.
 */
export async function startCheckout(env: Env, input: { accountId: number; orderIds: number[]; lang: string; checkoutRef: string }): Promise<CheckoutResult> {
  if (!isOnlinePaymentEnabled(env)) return { manual: true };
  const db = env.DB;
  const idemKey = `paddle_checkout:${input.checkoutRef}`;
  const existing = await db.prepare(`SELECT ${PENDING_COLS} FROM payments WHERE idempotency_key = ?`).bind(idemKey).first<PendingRow>();
  if (existing) return existing.status === "pending" ? { redirectUrl: `/pay/${existing.reference}` } : { manual: true };

  const amount = await computeCheckoutAmount(db, input.accountId, input.orderIds);
  if (!amount) return { manual: true };

  let txn: PaddleTransaction;
  try {
    txn = await createTransaction(env, {
      amountCents: amount.amountCents, currency: amount.currency, description: `BrightLoop checkout ${input.checkoutRef}`,
      customData: buildCustomData(input.checkoutRef, input.accountId, input.orderIds),
    });
  } catch (e) {
    if (e instanceof PaddleApiError) {
      console.error("Paddle createTransaction failed", e.message.slice(0, 300));
      return { manual: true };
    }
    throw e;
  }

  const t = now();
  const no = randomNo("PAY");
  try {
    await db
      .prepare(
        `INSERT INTO payments (public_no, account_id, provider, method, status, amount_cents, currency, reference, received_at, idempotency_key, created_at)
         VALUES (?, ?, 'paddle', 'card', 'pending', ?, ?, ?, ?, ?, ?)`,
      )
      .bind(no, input.accountId, amount.amountCents, amount.currency, txn.id, t, idemKey, t)
      .run();
  } catch (e) {
    if (e instanceof Error && /UNIQUE constraint failed: payments\.idempotency_key/i.test(e.message)) {
      // Lost a race against an identical concurrent call (see afterCheckout): the Paddle transaction just created is
      // simply left unused on Paddle's side (never paid, no row of ours points at it) and the winner's row is reused.
      const again = await db.prepare(`SELECT ${PENDING_COLS} FROM payments WHERE idempotency_key = ?`).bind(idemKey).first<PendingRow>();
      if (again) return again.status === "pending" ? { redirectUrl: `/pay/${again.reference}` } : { manual: true };
    }
    throw e;
  }
  return { redirectUrl: `/pay/${txn.id}` };
}

export type ConfirmResult =
  | { ok: true; status: "paid"; event: PaidEvent }
  | { ok: true; status: "pending" | "failed" | "duplicate" }
  | { ok: false; error: "not_found" | "unavailable" | "conflict" };

/**
 * The only place a Paddle payment is ever marked paid. Called from both the webhook and the /pay/return bounce-back
 * — neither is trusted; this always re-reads the transaction from Paddle's own API first. Idempotent on
 * (provider, transaction id, status) via payment_events, so a retried webhook or a page reload never double-records.
 */
export async function confirmPayment(env: Env, transactionId: string, rt: Runtime): Promise<ConfirmResult> {
  const db = env.DB;
  let txn: PaddleTransaction;
  try {
    txn = await getTransaction(env, transactionId);
  } catch (e) {
    if (e instanceof PaddleApiError) return { ok: false, error: "unavailable" };
    throw e;
  }
  const row = await db.prepare(`SELECT ${PENDING_COLS} FROM payments WHERE provider = 'paddle' AND reference = ?`).bind(transactionId).first<PendingRow>();
  if (!row) return { ok: false, error: "not_found" };
  if (row.status !== "pending") {
    // A charge really did happen for "paid"/"refunded"/"partially_refunded" — report it the same way "paid" is
    // reported below (never "failed"), or a customer reloading /pay/return mid-refund sees "no charge was made"
    // for a payment that was, in fact, charged. "processing" is refund()'s transitional lock (see below): still
    // undecided, not a failure, so it gets the same "keep checking" treatment as a transaction Paddle hasn't
    // settled yet. Only a genuinely dead/cancelled row is "failed".
    if (row.status === "paid" || row.status === "refunded" || row.status === "partially_refunded") return { ok: true, status: "duplicate" };
    if (row.status === "processing") return { ok: true, status: "pending" };
    return { ok: true, status: "failed" };
  }

  if (isDeadStatus(txn.status)) {
    await db.prepare("UPDATE payments SET status = 'failed' WHERE id = ? AND status = 'pending'").bind(row.id).run();
    return { ok: true, status: "failed" };
  }
  if (!isPaidStatus(txn.status)) return { ok: true, status: "pending" };

  // custom_data (round-tripped through Paddle, never attacker-editable) only tells us WHICH account/orders this
  // transaction was for. The conflict check below — recomputing the amount fresh from our own orders table — runs
  // BEFORE the payment_events dedup insert, not after: a transient conflict must stay retryable (status still
  // 'pending', nothing recorded) rather than permanently reporting "duplicate" on every later retry because an
  // unrelated-but-doomed first attempt already claimed that (provider, transaction id, status) tuple.
  const custom = parseCustomData(txn.custom_data);
  const amount = custom ? await computeCheckoutAmount(db, custom.bl_account_id, custom.bl_order_ids) : null;
  if (!amount || amount.amountCents !== row.amount_cents || custom?.bl_account_id !== row.account_id) {
    // The orders this transaction was for no longer owe what they did when startCheckout created it (shouldn't
    // happen — nothing else can pay a brand-new order before this does). Fail safe rather than record a mismatch.
    return { ok: false, error: "conflict" };
  }

  // Atomically claim the row before doing anything else: the earlier `row.status !== "pending"` check above is a
  // plain SELECT, not synchronized with a concurrent call (the webhook racing the /pay/return bounce-back is the
  // documented case). Two such calls can both pass that check while Paddle's live txn.status differs between their
  // two reads, which means the payment_events UNIQUE key below (keyed on txn.status) would not catch the duplicate.
  // This UPDATE's WHERE clause is what D1 actually serializes, so only one caller can ever win it; the loser bails
  // out immediately instead of building and running the rest of this batch a second time.
  const claim = await db.prepare("UPDATE payments SET status = 'processing' WHERE id = ? AND status = 'pending'").bind(row.id).run();
  if (!claim.meta.changes) return { ok: true, status: "duplicate" };
  const release = () => db.prepare("UPDATE payments SET status = 'pending' WHERE id = ? AND status = 'processing'").bind(row.id).run();

  const t = now();
  const year = new Date(t).getUTCFullYear();
  const base: Omit<PaidEvent, "paymentId" | "receiptNo"> = {
    paymentNo: row.public_no, accountId: row.account_id, provider: "paddle", amountCents: row.amount_cents, currency: row.currency,
    receivedAt: t, allocations: amount.allocations, requestId: null, reportId: null,
  };
  const stmts: D1PreparedStatement[] = [
    // Retained as defense in depth for a retried delivery with the exact same (transaction, status) pair; the claim
    // above is what actually prevents two concurrent calls from both reaching this point for the same row.
    db.prepare("INSERT INTO payment_events (provider, provider_order_id, status, created_at) VALUES ('paddle', ?, ?, ?)").bind(transactionId, txn.status, t),
    db.prepare("INSERT INTO receipt_counters (year, last_no) VALUES (?1, 1) ON CONFLICT(year) DO UPDATE SET last_no = last_no + 1").bind(year),
    db
      .prepare(
        `UPDATE payments SET status = 'paid', received_at = ?1,
                receipt_no = 'BL-' || CAST(?2 AS INTEGER) || '-' || printf('%06d', (SELECT last_no FROM receipt_counters WHERE year = ?2))
          WHERE id = ?3 AND status = 'processing'`,
      )
      .bind(t, year, row.id),
  ];
  for (const a of amount.allocations) {
    stmts.push(
      // The LEFT JOIN yields order_id NULL if the order no longer qualifies (wrong account, cancelled/completed since
      // computeCheckoutAmount ran a moment ago): the NOT NULL constraint then rolls the whole batch back, rather than
      // silently inserting fewer allocations than the payment's amount_cents (see recordManualPayment, same pattern).
      db
        .prepare(
          `INSERT INTO payment_allocations (payment_id, order_id, amount_cents, kind, created_at)
           SELECT p.id, o.id, ?2, ?3, ?4 FROM payments p
             LEFT JOIN orders o ON o.id = ?5 AND o.account_id = p.account_id AND o.status NOT IN ('cancelled', 'completed')
            WHERE p.id = ?1`,
        )
        .bind(row.id, a.amountCents, a.kind, t, a.orderId),
    );
  }
  stmts.push(...(events.paidStatements?.(db, base) ?? []));
  stmts.push(
    db
      .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) VALUES (NULL, 'paddle', 'payment.paddle_recorded', 'payment', ?, ?, ?, 'system')")
      .bind(row.public_no, `card ${row.amount_cents} ${row.currency} ${transactionId}`.slice(0, 200), t),
  );

  try {
    await db.batch(stmts);
  } catch (e) {
    // The claim above must not be left stuck in 'processing' — release it back to 'pending' so a later retry
    // (webhook or bounce-back) can still complete the payment instead of finding it permanently wedged.
    await release();
    const msg = e instanceof Error ? e.message : "";
    // A retried delivery for the exact same (transaction, status) pair that already committed in an earlier,
    // now-released attempt — the winner already recorded this payment; nothing here was applied.
    if (/UNIQUE constraint failed: payment_events/i.test(msg)) return { ok: true, status: "duplicate" };
    if (/no such table/i.test(msg)) return { ok: false, error: "unavailable" };
    if (/constraint/i.test(msg)) return { ok: false, error: "conflict" };
    throw e;
  }
  const final = await db.prepare(`SELECT ${PAYMENT_COLS} FROM payments WHERE id = ?`).bind(row.id).first<PaymentRow>();
  if (!final) return { ok: false, error: "conflict" };
  const event = await eventFromRow(db, final);
  try {
    await events.onPaid?.(event, rt, env);
  } catch (e) {
    console.error("onPaid handler failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
  return { ok: true, status: "paid", event };
}

export type RefundInput = { paymentId: number; amountCents: number | null; reason: string; adminUserId: number; adminUsername: string };
export type RefundResult = { ok: true; refundId: number; providerRefundId: string } | { ok: false; error: "invalid" | "not_found" | "unavailable" | "provider_error" };

/** Superadmin only — the caller enforces the role, this function enforces the data rules (see recordManualPayment). */
export async function refund(env: Env, input: RefundInput): Promise<RefundResult> {
  const db = env.DB;
  const p = await db
    .prepare("SELECT id, provider, amount_cents, currency, reference, status FROM payments WHERE id = ?")
    .bind(input.paymentId)
    .first<{ id: number; provider: PaymentProvider; amount_cents: number; currency: string; reference: string; status: string }>();
  if (!p || p.provider !== "paddle" || p.status !== "paid") return { ok: false, error: "not_found" };
  const amt = input.amountCents ?? p.amount_cents;
  if (!Number.isSafeInteger(amt) || amt <= 0 || amt > p.amount_cents) return { ok: false, error: "invalid" };

  // Claim the payment before calling Paddle: 'processing' is otherwise unused, borrowed here as a transitional lock
  // so two concurrent refund() calls for the same payment can't both pass the status === 'paid' check above and
  // both call Paddle's createRefund — only the caller that flips this row wins the right to refund it. Any exit
  // below other than a successful refund MUST release the claim back to 'paid' so a retry is still possible.
  const claim = await db.prepare("UPDATE payments SET status = 'processing' WHERE id = ? AND status = 'paid'").bind(p.id).run();
  if (!claim.meta.changes) return { ok: false, error: "not_found" };
  const release = () => db.prepare("UPDATE payments SET status = 'paid' WHERE id = ? AND status = 'processing'").bind(p.id).run();

  let txn: PaddleTransaction;
  try {
    txn = await getTransaction(env, p.reference);
  } catch (e) {
    await release();
    if (e instanceof PaddleApiError) return { ok: false, error: "unavailable" };
    throw e;
  }
  const lineItem = txn.details?.line_items[0];
  if (!lineItem) {
    await release();
    return { ok: false, error: "unavailable" };
  }

  let adj: { id: string };
  try {
    adj = await createRefund(env, { transactionId: p.reference, lineItemId: lineItem.id, amountCents: amt === p.amount_cents ? null : amt, fullAmountCents: p.amount_cents, reason: input.reason });
  } catch (e) {
    await release();
    if (e instanceof PaddleApiError) return { ok: false, error: "provider_error" };
    throw e;
  }

  const t = now();
  const newStatus = amt === p.amount_cents ? "refunded" : "partially_refunded";
  await db.batch([
    db.prepare("UPDATE payments SET status = ? WHERE id = ?").bind(newStatus, p.id),
    db
      .prepare("INSERT INTO refunds (payment_id, amount_cents, currency, reason, provider_refund_id, status, requested_by, created_at) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)")
      .bind(p.id, amt, p.currency, input.reason.slice(0, 200), adj.id, input.adminUserId, t),
    db
      .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) VALUES (?, ?, 'payment.refund_requested', 'payment', ?, ?, ?, 'admin')")
      .bind(input.adminUserId, input.adminUsername, String(p.id), `${amt} ${p.currency} via Paddle adjustment ${adj.id}`.slice(0, 200), t),
  ]);
  const row = await db.prepare("SELECT id FROM refunds WHERE provider_refund_id = ?").bind(adj.id).first<{ id: number }>();
  return { ok: true, refundId: row?.id ?? 0, providerRefundId: adj.id };
}

// ---------- events ----------

export interface PaidAllocation {
  orderId: number;
  amountCents: number;
  kind: "deposit" | "final";
}

export interface PaidEvent {
  paymentId: number;
  paymentNo: string;
  accountId: number;
  provider: PaymentProvider;
  amountCents: number;
  currency: string;
  receiptNo: string;
  receivedAt: number;
  allocations: PaidAllocation[];
  requestId: number | null;
  reportId: number | null;
}

/** What after-commit work needs from the request: its URL and waitUntil (a Hono context satisfies it; cron builds one from SITE_URL). */
export interface Runtime {
  req: { url: string };
  executionCtx: { waitUntil(p: Promise<unknown>): void };
}

export interface PaymentEvents {
  /**
   * Statements that are written in the SAME db.batch() as the payment (order progress + status history), so a payment and
   * the order it pays can never disagree. Called before the batch with the event data (paymentId is not known yet).
   */
  paidStatements?(db: D1Database, ev: Omit<PaidEvent, "paymentId" | "receiptNo">): D1PreparedStatement[];
  /** After the batch committed: notifications, receipt email. Errors are logged, never thrown to the caller. */
  onPaid?(ev: PaidEvent, rt: Runtime, env: Env): Promise<void>;
}

let events: PaymentEvents = {};
/** The customer module registers its handlers once at start-up. */
export function registerPaymentEvents(h: PaymentEvents): void {
  events = h;
}

// ---------- manual payment (superadmin only; the caller enforces the role, this function enforces the data rules) ----------

export interface ManualPaymentInput {
  accountId: number;
  adminUserId: number;
  adminUsername: string;
  method: ManualMethod;
  amountCents: number;
  currency: string;
  reference: string;
  receivedAt: number;
  /** Computed by the caller (oldest order first). Empty only for a payment request without an order. */
  allocations: PaidAllocation[];
  requestId?: number | null;
  reportId?: number | null;
  /** From a hidden form field: the same submit twice records one payment. */
  idempotencyKey: string;
}

export type ManualPaymentResult = { ok: true; event: PaidEvent; duplicate: boolean } | { ok: false; error: "invalid" | "conflict" | "unavailable" };

const NO_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export function randomNo(prefix: string, len = 6): string {
  const b = randomBytes(len);
  let s = "";
  for (let i = 0; i < len; i++) s += NO_CHARS[b[i] % NO_CHARS.length];
  return `${prefix}-${s}`;
}

interface PaymentRow { id: number; public_no: string; account_id: number; provider: PaymentProvider; amount_cents: number; currency: string; receipt_no: string; received_at: number; payment_request_id: number | null; report_id: number | null }

async function eventFromRow(db: D1Database, p: PaymentRow): Promise<PaidEvent> {
  const al = await db.prepare("SELECT order_id, amount_cents, kind FROM payment_allocations WHERE payment_id = ? ORDER BY id").bind(p.id).all<{ order_id: number; amount_cents: number; kind: "deposit" | "final" }>();
  return {
    paymentId: p.id, paymentNo: p.public_no, accountId: p.account_id, provider: p.provider, amountCents: p.amount_cents, currency: p.currency,
    receiptNo: p.receipt_no, receivedAt: p.received_at, requestId: p.payment_request_id, reportId: p.report_id,
    allocations: al.results.map((a) => ({ orderId: a.order_id, amountCents: a.amount_cents, kind: a.kind })),
  };
}

const PAYMENT_COLS = "id, public_no, account_id, provider, amount_cents, currency, receipt_no, received_at, payment_request_id, report_id";

/**
 * Records money received outside the site. One db.batch(): receipt number, payment, allocations, order progress and status
 * history (from the registered events), payment request / report resolution and the audit entry. A CHECK constraint on
 * orders.paid_cents makes an over-payment roll the whole batch back.
 */
export async function recordManualPayment(env: Env, input: ManualPaymentInput, rt: Runtime): Promise<ManualPaymentResult> {
  const db = env.DB;
  const sum = input.allocations.reduce((s, a) => s + a.amountCents, 0);
  const orderPart = input.allocations.length > 0;
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0 || input.amountCents > 100_000_000) return { ok: false, error: "invalid" };
  if (orderPart && sum !== input.amountCents) return { ok: false, error: "invalid" };
  if (!orderPart && !input.requestId) return { ok: false, error: "invalid" };
  if (input.allocations.some((a) => !Number.isSafeInteger(a.amountCents) || a.amountCents <= 0)) return { ok: false, error: "invalid" };
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(input.idempotencyKey)) return { ok: false, error: "invalid" };

  // A request that is no longer open (paid, cancelled, expired) cannot take a payment. The unique index payments_one_per_request
  // is the race-proof guard behind this check.
  if (input.requestId) {
    const open = await db.prepare("SELECT 1 AS x FROM payment_requests WHERE id = ? AND account_id = ? AND status IN ('sent', 'viewed')").bind(input.requestId, input.accountId).first();
    if (!open && !(await paymentKeyUsed(db, input.accountId, input.idempotencyKey))) return { ok: false, error: "conflict" };
  }

  // Same key again: return the payment that was already recorded.
  const dup = await db.prepare(`SELECT ${PAYMENT_COLS} FROM payments WHERE idempotency_key = ? AND account_id = ?`).bind(input.idempotencyKey, input.accountId).first<PaymentRow>();
  if (dup) return { ok: true, event: await eventFromRow(db, dup), duplicate: true };

  const t = now();
  const year = new Date(t).getUTCFullYear();
  const no = randomNo("PAY");
  const base: Omit<PaidEvent, "paymentId" | "receiptNo"> = {
    paymentNo: no, accountId: input.accountId, provider: "manual", amountCents: input.amountCents, currency: input.currency,
    receivedAt: input.receivedAt, allocations: input.allocations, requestId: input.requestId ?? null, reportId: input.reportId ?? null,
  };
  const stmts: D1PreparedStatement[] = [
    db.prepare("INSERT INTO receipt_counters (year, last_no) VALUES (?1, 1) ON CONFLICT(year) DO UPDATE SET last_no = last_no + 1").bind(year),
    db
      .prepare(
        `INSERT INTO payments (public_no, account_id, provider, method, status, amount_cents, currency, reference, received_at, payment_request_id, report_id,
                               receipt_no, recorded_by_user_id, idempotency_key, created_at)
         VALUES (?1, ?2, 'manual', ?3, 'paid', ?4, ?5, ?6, ?7, ?8, ?9,
                 'BL-' || CAST(?10 AS INTEGER) || '-' || printf('%06d', (SELECT last_no FROM receipt_counters WHERE year = ?10)), ?11, ?12, ?13)`,
      )
      .bind(no, input.accountId, input.method, input.amountCents, input.currency, input.reference, input.receivedAt, input.requestId ?? null, input.reportId ?? null, year, input.adminUserId, input.idempotencyKey, t),
  ];
  for (const a of input.allocations) {
    stmts.push(
      // The LEFT JOIN yields order_id NULL when the order is not this customer's or is already closed, or when the report
      // being recorded is no longer waiting (two tabs submitted at once): the NOT NULL constraint then rolls the whole batch
      // back, so a payment can never be recorded against an order that cannot take it, or twice for one report.
      db
        .prepare(
          `INSERT INTO payment_allocations (payment_id, order_id, amount_cents, kind, created_at)
           SELECT p.id, o.id, ?2, ?3, ?4 FROM payments p
             LEFT JOIN orders o ON o.id = ?5 AND o.account_id = p.account_id AND o.status NOT IN ('cancelled', 'completed')
              AND (?6 IS NULL OR EXISTS (SELECT 1 FROM payment_reports r WHERE r.id = ?6 AND r.account_id = p.account_id AND r.status = 'reported'))
            WHERE p.public_no = ?1`,
        )
        .bind(no, a.amountCents, a.kind, t, a.orderId, input.reportId ?? null),
    );
  }
  stmts.push(...(events.paidStatements?.(db, base) ?? []));
  if (input.requestId) {
    stmts.push(db.prepare("UPDATE payment_requests SET status = 'paid', paid_at = ? WHERE id = ? AND account_id = ? AND status IN ('sent', 'viewed')").bind(t, input.requestId, input.accountId));
  }
  if (input.reportId) {
    stmts.push(
      db
        .prepare("UPDATE payment_reports SET status = 'confirmed', payment_id = (SELECT id FROM payments WHERE public_no = ?), resolved_at = ?, resolved_by = ? WHERE id = ? AND account_id = ? AND status = 'reported'")
        .bind(no, t, input.adminUserId, input.reportId, input.accountId),
    );
  }
  stmts.push(
    db
      .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) VALUES (?, ?, 'payment.manual_recorded', 'payment', ?, ?, ?, 'admin')")
      .bind(input.adminUserId, input.adminUsername, no, `${input.method} ${input.amountCents} ${input.currency}`.slice(0, 200), t),
  );

  try {
    await db.batch(stmts);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (/no such table/i.test(msg)) return { ok: false, error: "unavailable" };
    // CHECK (paid_cents <= total_cents), the idempotency key racing another submit, ...
    if (/UNIQUE constraint failed: payments\.idempotency_key/i.test(msg)) {
      const again = await db.prepare(`SELECT ${PAYMENT_COLS} FROM payments WHERE idempotency_key = ? AND account_id = ?`).bind(input.idempotencyKey, input.accountId).first<PaymentRow>();
      if (again) return { ok: true, event: await eventFromRow(db, again), duplicate: true };
    }
    if (/constraint/i.test(msg)) return { ok: false, error: "conflict" };
    throw e;
  }
  const row = await db.prepare(`SELECT ${PAYMENT_COLS} FROM payments WHERE public_no = ?`).bind(no).first<PaymentRow>();
  if (!row) return { ok: false, error: "conflict" };
  const event = await eventFromRow(db, row);
  try {
    await events.onPaid?.(event, rt, env);
  } catch (e) {
    console.error("onPaid handler failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
  return { ok: true, event, duplicate: false };
}

// ---------- reads ----------

/** True when this idempotency key already recorded a payment for the account (a repeated form submit). */
export async function paymentKeyUsed(db: D1Database, accountId: number, key: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(key)) return false;
  return !!(await db.prepare("SELECT 1 AS x FROM payments WHERE idempotency_key = ? AND account_id = ?").bind(key, accountId).first());
}

export interface PaymentSummary {
  paymentNo: string;
  provider: PaymentProvider;
  method: string;
  status: string;
  amountCents: number;
  currency: string;
  reference: string;
  receivedAt: number;
  receiptNo: string;
  allocations: { orderId: number; amountCents: number; kind: "deposit" | "final" }[];
}

/** The account's payments, newest first, with their allocations. Always scoped by the account id. */
export async function listPayments(db: D1Database, accountId: number, limit = 100): Promise<PaymentSummary[]> {
  const p = await db
    .prepare("SELECT id, public_no, provider, method, status, amount_cents, currency, reference, received_at, receipt_no FROM payments WHERE account_id = ? ORDER BY received_at DESC, id DESC LIMIT ?")
    .bind(accountId, limit)
    .all<{ id: number; public_no: string; provider: PaymentProvider; method: string; status: string; amount_cents: number; currency: string; reference: string; received_at: number; receipt_no: string }>();
  if (p.results.length === 0) return [];
  const a = await db
    .prepare("SELECT pa.payment_id, pa.order_id, pa.amount_cents, pa.kind FROM payment_allocations pa JOIN payments p ON p.id = pa.payment_id WHERE p.account_id = ? ORDER BY pa.id")
    .bind(accountId)
    .all<{ payment_id: number; order_id: number; amount_cents: number; kind: "deposit" | "final" }>();
  return p.results.map((r) => ({
    paymentNo: r.public_no, provider: r.provider, method: r.method, status: r.status, amountCents: r.amount_cents, currency: r.currency,
    reference: r.reference, receivedAt: r.received_at, receiptNo: r.receipt_no,
    allocations: a.results.filter((x) => x.payment_id === r.id).map((x) => ({ orderId: x.order_id, amountCents: x.amount_cents, kind: x.kind })),
  }));
}

