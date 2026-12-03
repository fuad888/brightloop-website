// The ONLY file the customer module may import from src/payments/ (checked by /verify). src/payments never imports
// src/customer: the customer module REGISTERS the callbacks below (PaymentEvents) and reads results from the database.
//
// Release 1 runs with the `null` provider: there is no online payment, checkout answers { manual: true }, and the only way
// money is recorded is recordManualPayment(), which the superadmin's admin screen calls (audited, provider = 'manual').
// A payment is NEVER marked paid from a browser redirect or from a customer action ("I have paid" only creates a report).
import type { Env } from "../env";
import { randomBytes } from "../lib/crypto";
import { now } from "../models/db";

export type PaymentProvider = "manual" | "payriff";
export const MANUAL_METHODS = ["bank_transfer", "payriff_link", "cash", "other"] as const;
export type ManualMethod = (typeof MANUAL_METHODS)[number];
export const isManualMethod = (m: unknown): m is ManualMethod => typeof m === "string" && (MANUAL_METHODS as readonly string[]).includes(m);

/** Release 1: no provider is connected, so the customer never sees a card form or a Pay button. */
export function isOnlinePaymentEnabled(_env: Pick<Env, "PAYMENTS_LIVE" | "PAYMENT_PROVIDER">): boolean {
  return false;
}

export type CheckoutResult = { manual: true } | { redirectUrl: string };

/** What happens after "Place order". With the null provider: nothing to start, the owner contacts the customer. */
export async function startCheckout(_env: Pick<Env, "PAYMENTS_LIVE" | "PAYMENT_PROVIDER">, _input: { accountId: number; orderIds: number[]; lang: string }): Promise<CheckoutResult> {
  return { manual: true };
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
      // The LEFT JOIN yields order_id NULL when the order is not this customer's or is already closed: the NOT NULL constraint
      // then rolls the whole batch back, so a payment can never be recorded against an order that cannot take it.
      db
        .prepare(
          `INSERT INTO payment_allocations (payment_id, order_id, amount_cents, kind, created_at)
           SELECT p.id, o.id, ?2, ?3, ?4 FROM payments p
             LEFT JOIN orders o ON o.id = ?5 AND o.account_id = p.account_id AND o.status NOT IN ('cancelled', 'completed')
            WHERE p.public_no = ?1`,
        )
        .bind(no, a.amountCents, a.kind, t, a.orderId),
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

