// Thin Paddle REST client. No DB access, no knowledge of orders/accounts — service.ts translates between the two.
// Card data never reaches this file or our server at all: Paddle Checkout collects it on Paddle's own page/iframe.
import type { Env } from "../../env";
import { safeEqual, toHex } from "../../lib/crypto";

type PaddleEnv = Pick<Env, "PADDLE_ENV" | "PADDLE_API_KEY">;

function apiBase(env: PaddleEnv): string {
  return env.PADDLE_ENV === "production" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
}

export class PaddleApiError extends Error {}

interface PaddleErrorBody { error?: { code?: string; detail?: string; errors?: { field?: string; message?: string }[] } }

async function call<T>(env: PaddleEnv, method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  if (!env.PADDLE_API_KEY) throw new PaddleApiError("PADDLE_API_KEY not configured");
  const res = await fetch(`${apiBase(env)}${path}`, {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${env.PADDLE_API_KEY}` },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => null)) as ({ data: T } & PaddleErrorBody) | null;
  if (!res.ok || !json) {
    const detail = json?.error?.detail ?? json?.error?.code ?? res.statusText;
    // Field-level validation messages (e.g. which item/price field failed) live here, not in `detail` — without them a
    // bad_request is near-impossible to diagnose from logs alone (see Dec 2026 non-catalog-item incident).
    const fields = (json?.error?.errors ?? []).map((e) => `${e.field}: ${e.message}`).join("; ");
    throw new PaddleApiError(`Paddle ${method} ${path} -> ${res.status}: ${detail}${fields ? ` [${fields}]` : ""}`);
  }
  return json.data;
}

export interface PaddleLineItem {
  id: string;
  price?: { unit_price?: { amount: string; currency_code: string } };
}

export interface PaddleTransaction {
  id: string;
  status: "draft" | "ready" | "billed" | "paid" | "completed" | "canceled" | "past_due";
  currency_code: string;
  custom_data: Record<string, unknown> | null;
  checkout: { url: string | null } | null;
  details: { totals: { grand_total: string; currency_code: string }; line_items: PaddleLineItem[] } | null;
}

const TXN_ID_RE = /^txn_[a-zA-Z0-9]+$/;

/** One non-catalog item for the full amount: our orders have per-checkout custom totals, never a fixed catalog price.
 * Paddle rejects a non-catalog price with neither `product_id` nor an inline `product` — it has no catalog product to
 * fall back to, so an inline `product` is required on every call (verified against the sandbox API). */
export async function createTransaction(env: PaddleEnv, input: { amountCents: number; currency: string; description: string; customData: Record<string, unknown> }): Promise<PaddleTransaction> {
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) throw new PaddleApiError("bad amount");
  return call<PaddleTransaction>(env, "POST", "/transactions", {
    currency_code: input.currency,
    collection_mode: "automatic",
    custom_data: input.customData,
    items: [{
      quantity: 1,
      price: {
        description: input.description.slice(0, 190),
        unit_price: { amount: String(input.amountCents), currency_code: input.currency },
        // "standard" is the category already approved on this Paddle account (its one catalog product uses it);
        // Paddle rejects an unapproved category on transactions.create with "Tax category not approved".
        product: { name: "BrightLoop order payment", tax_category: "standard" },
      },
    }],
  });
}

/** The source of truth for a transaction's status — webhooks are a signal to call this, never trusted on their own. */
export async function getTransaction(env: PaddleEnv, transactionId: string): Promise<PaddleTransaction> {
  if (!TXN_ID_RE.test(transactionId)) throw new PaddleApiError("bad transaction id");
  return call<PaddleTransaction>(env, "GET", `/transactions/${transactionId}`);
}

export interface PaddleAdjustment { id: string; status: string }

/**
 * Full or partial refund of a completed transaction. Paddle needs the transaction's own line-item id for a partial
 * refund, so the caller must pass the `details.line_items[0].id` it already has from getTransaction/createTransaction.
 */
export async function createRefund(env: PaddleEnv, input: { transactionId: string; lineItemId: string; amountCents: number | null; fullAmountCents: number; reason: string }): Promise<PaddleAdjustment> {
  if (!TXN_ID_RE.test(input.transactionId)) throw new PaddleApiError("bad transaction id");
  const full = input.amountCents == null || input.amountCents === input.fullAmountCents;
  return call<PaddleAdjustment>(env, "POST", "/adjustments", {
    action: "refund",
    transaction_id: input.transactionId,
    reason: input.reason.slice(0, 200) || "Refund",
    type: full ? "full" : "partial",
    ...(full ? {} : { items: [{ item_id: input.lineItemId, type: "partial", amount: String(input.amountCents) }] }),
  });
}

/**
 * Verifies the `Paddle-Signature` header (`ts=<unix seconds>;h1=<hex hmac>`) against the raw request body.
 * Signed payload is exactly `${ts}:${rawBody}`, HMAC-SHA256 with the notification destination's secret (used as its
 * raw UTF-8 bytes, never decoded), hex-encoded. See https://developer.paddle.com/webhooks/about/signature-verification.
 * A tampered request, a wrong/rotated secret, a stale timestamp and a malformed header are all treated the same way
 * (return false) — the caller responds with one non-2xx so Paddle retries; a rotated secret then recovers on its own
 * once the new one is deployed.
 */
export async function verifyPaddleSignature(secret: string, header: string | null, rawBody: string): Promise<boolean> {
  if (!secret || !header || !rawBody) return false;
  const parts = new Map(
    header
      .split(";")
      .map((p) => p.split("="))
      .filter((p): p is [string, string] => p.length === 2)
      .map(([k, v]) => [k, v] as [string, string]),
  );
  const ts = parts.get("ts");
  const h1 = parts.get("h1");
  if (!ts || !h1 || !/^\d+$/.test(ts) || !/^[0-9a-f]+$/i.test(h1)) return false;
  // 5 minutes: generous enough for normal delivery/retry latency while still rejecting a stale/replayed signature.
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${ts}:${rawBody}`));
  return safeEqual(toHex(mac), h1.toLowerCase());
}
