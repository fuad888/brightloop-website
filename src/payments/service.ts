// Business logic that sits between api.ts (the only file customer code imports, owns every write to the payments
// tables and the registered PaymentEvents) and providers/paddle.ts (a thin REST client with no DB access).
// This file reads orders but never writes payments/payment_allocations/payment_events itself, so it stays
// one-directional (api.ts -> service.ts -> providers/paddle.ts) with no import cycle.
import type { PaidAllocation } from "./api";

export interface CheckoutAmount {
  currency: string;
  amountCents: number;
  allocations: PaidAllocation[];
}

interface OrderRow { id: number; intended_cents: number; paid_cents: number; currency: string }

/**
 * What a fresh checkout for these orders owes right now: each order's intended amount minus whatever it has already
 * paid (0 for brand-new orders; defensive otherwise), categorised as a deposit allocation. Only orders owned by this
 * account and still `pending_payment` are counted — a stale or tampered order id simply contributes nothing, which
 * makes the caller's own "every order id was found" check the thing that rejects it.
 */
export async function computeCheckoutAmount(db: D1Database, accountId: number, orderIds: number[]): Promise<CheckoutAmount | null> {
  if (orderIds.length === 0) return null;
  const rows = await db
    .prepare(`SELECT id, intended_cents, paid_cents, currency FROM orders WHERE account_id = ? AND status = 'pending_payment' AND id IN (${orderIds.map(() => "?").join(",")})`)
    .bind(accountId, ...orderIds)
    .all<OrderRow>();
  if (rows.results.length !== orderIds.length) return null;
  const allocations: PaidAllocation[] = [];
  for (const o of rows.results) {
    const due = o.intended_cents - o.paid_cents;
    if (due > 0) allocations.push({ orderId: o.id, amountCents: due, kind: "deposit" });
  }
  const amountCents = allocations.reduce((s, a) => s + a.amountCents, 0);
  if (amountCents <= 0) return null;
  return { currency: rows.results[0].currency, amountCents, allocations };
}

export interface CheckoutCustomData {
  bl_checkout_ref: string;
  bl_account_id: number;
  bl_order_ids: number[];
}

export function buildCustomData(checkoutRef: string, accountId: number, orderIds: number[]): Record<string, unknown> {
  return { bl_checkout_ref: checkoutRef, bl_account_id: accountId, bl_order_ids: orderIds } satisfies CheckoutCustomData;
}

/**
 * Reads back what buildCustomData wrote. confirmPayment uses bl_account_id/bl_order_ids from here to know WHICH
 * account and orders to recompute against — but never trusts amounts from this (or anywhere in txn) directly; the
 * actual amount is always recomputed fresh from our own orders table and checked against what was charged.
 */
export function parseCustomData(data: unknown): CheckoutCustomData | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (typeof d.bl_checkout_ref !== "string" || typeof d.bl_account_id !== "number" || !Array.isArray(d.bl_order_ids)) return null;
  if (!d.bl_order_ids.every((x) => typeof x === "number")) return null;
  return { bl_checkout_ref: d.bl_checkout_ref, bl_account_id: d.bl_account_id, bl_order_ids: d.bl_order_ids as number[] };
}

/** Paddle transaction statuses that mean the money has actually been collected. */
export function isPaidStatus(status: string): boolean {
  return status === "paid" || status === "completed";
}

/** Paddle transaction statuses that mean this checkout will never be paid and should stop blocking a retry. */
export function isDeadStatus(status: string): boolean {
  return status === "canceled";
}
