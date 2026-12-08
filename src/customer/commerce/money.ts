// Money helpers. Everything is integer cents; prices in the catalogue are whole US dollars.
import { randomBytes } from "../../lib/crypto";

export const CURRENCY = "USD";
export const DAY_MS = 86_400_000;
/** An unpaid deposit cancels the order after this long (reminder 3 days before). */
export const UNPAID_CANCEL_DAYS = 14;
export const REMINDER_BEFORE_DAYS = 3;
/** A requested final payment is due this long after the request. */
export const FINAL_DUE_DAYS = 14;

/** Minimum deposit = 50% rounded DOWN; the balance takes the rounding (plan section 6.1). */
export function splitDeposit(totalCents: number): { deposit: number; balance: number } {
  const deposit = Math.floor(totalCents / 2);
  return { deposit, balance: totalCents - deposit };
}

/**
 * Parses what a person types: "325", "325.5", "325,50", "1,200.00". Returns integer cents, or null when it is not a
 * positive amount with at most two decimals.
 */
export function parseMoney(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  let s = raw.trim().replace(/\s/g, "").replace(/^\$/, "");
  if (!s || s.length > 14) return null;
  // "1,200.00" (comma = thousands) vs "325,50" (comma = decimal separator)
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  else s = s.replace(",", ".");
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const cents = Number(m[1]) * 100 + (m[2] ? Number(m[2].padEnd(2, "0")) : 0);
  return cents > 0 ? cents : null;
}

/** "225.00" for form fields (no symbol, dot separator). */
export const plainAmount = (cents: number): string => (cents / 100).toFixed(2);

export interface OpenOrder {
  id: number;
  createdAt: number;
  status: string;
  totalCents: number;
  depositCents: number;
  paidCents: number;
}

/** What this order owes RIGHT NOW: the unpaid deposit while it waits for it, the unpaid rest once the final payment is requested. */
export function dueNow(o: Pick<OpenOrder, "status" | "totalCents" | "depositCents" | "paidCents">): { cents: number; kind: "deposit" | "final" } | null {
  if (o.status === "pending_payment") {
    const c = Math.max(0, o.depositCents - o.paidCents);
    return c > 0 ? { cents: c, kind: "deposit" } : null;
  }
  if (o.status === "final_payment_due") {
    const c = Math.max(0, o.totalCents - o.paidCents);
    return c > 0 ? { cents: c, kind: "final" } : null;
  }
  return null;
}

export interface AllocationLine {
  orderId: number;
  amountCents: number;
  kind: "deposit" | "final";
}

/**
 * One payment over several orders: the OLDEST open order is paid in full first (what it owes now), the remainder goes to the
 * next one. If every open order is covered and something is left, it prepays the oldest deposit-stage orders up to their
 * total (a customer may pay 100% up front). Anything beyond that is not allocatable: returns null (the caller rejects it).
 */
export function allocateOldestFirst(orders: OpenOrder[], amountCents: number): AllocationLine[] | null {
  const sorted = [...orders].sort((a, b) => a.createdAt - b.createdAt || a.id - b.id);
  let left = amountCents;
  const take = new Map<number, AllocationLine>();
  const add = (o: OpenOrder, kind: "deposit" | "final", c: number) => {
    const have = take.get(o.id);
    if (have) have.amountCents += c;
    else take.set(o.id, { orderId: o.id, amountCents: c, kind });
    left -= c;
  };
  for (const o of sorted) {
    const d = dueNow(o);
    if (!d || left <= 0) continue;
    add(o, d.kind, Math.min(left, d.cents));
  }
  // Second pass: prepay the rest of orders that are still in the deposit stage.
  for (const o of sorted) {
    if (left <= 0) break;
    if (o.status !== "pending_payment") continue;
    const already = (take.get(o.id)?.amountCents ?? 0) + o.paidCents;
    const room = o.totalCents - already;
    if (room > 0) add(o, "deposit", Math.min(left, room));
  }
  if (left !== 0) return null;
  return sorted.filter((o) => take.has(o.id)).map((o) => take.get(o.id)!);
}

// ---------- public numbers ----------

const NO_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 characters, no 0/O/1/I: 256 % 32 == 0, so no modulo bias
/** Random, non-sequential public number such as ORD-6HT5CB. Never derived from an internal id. */
export function newPublicNo(prefix: PublicPrefix): string {
  const b = randomBytes(6);
  let s = "";
  for (let i = 0; i < 6; i++) s += NO_CHARS[b[i] % 32];
  return `${prefix}-${s}`;
}
export type PublicPrefix = "ORD" | "REQ" | "RPT" | "FRM" | "FRP" | "FIL" | "SUP" | "SUB";
export const isPublicNo = (prefix: PublicPrefix, s: unknown): s is string => typeof s === "string" && new RegExp(`^${prefix}-[2-9A-HJ-NP-Z]{6}$`).test(s);

// ---------- business days ----------
/** `ms` plus `n` business days (Saturday/Sunday skipped, UTC). Used for the "we confirm within 2 business days" reminder. */
export function addBusinessDays(ms: number, n: number): number {
  let t = ms;
  let left = n;
  while (left > 0) {
    t += DAY_MS;
    const d = new Date(t).getUTCDay();
    if (d !== 0 && d !== 6) left--;
  }
  return t;
}
