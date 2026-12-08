// Mounted at "/" (see src/index.tsx), like oauth/media: two bare, standalone endpoints that belong to the payments
// module, not the customer panel — neither needs a customer session, both 404 while PAYMENTS_LIVE isn't "true".
import { Hono } from "hono";
import type { AppEnv } from "../env";
import { confirmPayment, isOnlinePaymentEnabled } from "./api";
import { randomBytes, toHex } from "../lib/crypto";
import { clientIp } from "../lib/security";
import { hit } from "../models/ratelimit";
import { verifyPaddleSignature } from "./providers/paddle";

export const payments = new Hono<AppEnv>();

const TXN_ID_RE = /^txn_[a-zA-Z0-9]+$/;

function shell(title: string, bodyHtml: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<meta name="robots" content="noindex, nofollow"><title>${title} — BrightLoop</title>` +
    `<style>body{font:16px/1.5 system-ui,sans-serif;background:#0b0b12;color:#eee;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px}` +
    `.card{max-width:420px;text-align:center}a{color:#8ab4ff}</style></head><body><div class="card">${bodyHtml}</div></body></html>`;
}

// ---------- /pay/return — bounce-back after Paddle Checkout; re-checks status itself, never trusts the redirect ----------
// Registered BEFORE /pay/:token: Hono matches routes in registration order, and "return" would otherwise satisfy
// the :token param on that later route (and then fail its txn_ format check, 404ing this path entirely).
payments.get("/pay/return", async (c) => {
  const env = c.env;
  if (!isOnlinePaymentEnabled(env)) return c.notFound();
  const txn = c.req.query("txn") ?? "";
  if (!TXN_ID_RE.test(txn)) return c.notFound();
  const result = await confirmPayment(env, txn, { req: c.req, executionCtx: c.executionCtx });
  // "duplicate" means a concurrent call (almost always the webhook, which commonly beats this bounce-back here in
  // sandbox) already recorded this same transaction as paid — confirmPayment() only ever returns it for an
  // already-paid row, never an already-failed one, so it belongs with "paid" here, not the generic pending/error
  // fallback below (which would otherwise auto-refresh this page forever for a payment that in fact succeeded).
  if (result.ok && (result.status === "paid" || result.status === "duplicate")) {
    return c.html(shell("Payment received", `<h1>Payment received</h1><p>Thank you — your payment has been recorded.</p><p><a href="/account/orders">View your orders</a></p>`));
  }
  if (result.ok && result.status === "failed") {
    return c.html(shell("Payment not completed", `<h1>Payment not completed</h1><p>This payment was cancelled or did not go through. No charge was made.</p><p><a href="/cart/checkout">Back to checkout</a></p>`));
  }
  // Still pending (Paddle hasn't settled the transaction yet) or a transient provider error: show a short wait and
  // re-check automatically, rather than tell the customer their money is lost.
  return c.html(shell("Checking payment…", `<meta http-equiv="refresh" content="3"><h1>Checking your payment…</h1><p>This usually takes a few seconds. Please don't close this page.</p><p><a href="/account/payments">View payments</a></p>`));
});

// ---------- /pay/:token — minimal standalone checkout page, no site chrome, no third-party scripts but Paddle's own ----------
payments.get("/pay/:token", async (c) => {
  const env = c.env;
  if (!isOnlinePaymentEnabled(env)) return c.notFound();
  const token = c.req.param("token");
  if (!TXN_ID_RE.test(token)) return c.notFound();
  if (!env.PADDLE_CLIENT_TOKEN) return c.text("Payments are temporarily unavailable.", 503);
  const nonce = toHex(randomBytes(12));
  const paddleEnv = env.PADDLE_ENV === "production" ? "production" : "sandbox";
  c.header(
    "Content-Security-Policy",
    // style-src needs Paddle's own CDN too: Paddle.js injects a <link> to its hosted checkout stylesheet, which
    // 'unsafe-inline' alone does not cover — without it the overlay's CSS 404s silently (CSP violation, not a network
    // error) and the checkout never gets past "Loading payment…".
    `default-src 'self'; script-src 'self' https://cdn.paddle.com 'nonce-${nonce}'; style-src 'self' 'unsafe-inline' https://*.paddle.com; ` +
      "img-src 'self' data: https://*.paddle.com; frame-src https://*.paddle.com; connect-src 'self' https://*.paddle.com; " +
      "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  );
  const body =
    `<p id="bl-msg">Loading payment…</p>` +
    `<div class="paddle-checkout-frame"></div>` +
    `<script src="https://cdn.paddle.com/paddle/v2/paddle.js"></script>` +
    `<script nonce="${nonce}">` +
    `Paddle.Environment.set(${JSON.stringify(paddleEnv)});` +
    `Paddle.Initialize({ token: ${JSON.stringify(env.PADDLE_CLIENT_TOKEN)}, eventCallback: function(e){ if(e.name==='checkout.error'){ document.getElementById('bl-msg').textContent='Something went wrong. Please go back and try again, or contact us.'; } } });` +
    // Paddle Checkout rejects a relative successUrl ("not valid, specify http(s)://example.com") and silently
    // stops initializing — it needs an absolute URL, same as SITE_URL is used for elsewhere in this codebase.
    `Paddle.Checkout.open({ transactionId: ${JSON.stringify(token)}, settings: { displayMode: 'overlay', successUrl: ${JSON.stringify(`${env.SITE_URL}/pay/return?txn=${token}`)} } });` +
    `</script>`;
  return c.html(shell("Payment", body));
});

// ---------- /webhooks/payments/paddle — signal only; always re-verified via confirmPayment, never trusted on its own ----------
payments.post("/webhooks/payments/paddle", async (c) => {
  const env = c.env;
  if (!isOnlinePaymentEnabled(env)) return c.notFound();
  if ((await hit(env.DB, "pay_webhook", clientIp(c.req.raw), 60_000)) > 120) return c.text("rate limited", 429);
  const raw = await c.req.text();
  if (raw.length > 262_144) return c.text("payload too large", 400);
  const ok = await verifyPaddleSignature(env.PADDLE_WEBHOOK_SECRET ?? "", c.req.header("paddle-signature") ?? null, raw);
  // Any non-2xx is retried by Paddle on the same budget; a single status for every verification failure (tampered
  // request, wrong/rotated secret, stale timestamp, malformed header) means a rotated secret still recovers once
  // the new one is deployed, instead of being indistinguishable from an attack and handled differently by mistake.
  if (!ok) return c.text("invalid signature", 401);
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return c.text("bad json", 400);
  }
  const txnId = (payload as { data?: { id?: unknown } } | null)?.data?.id;
  // Not a transaction-shaped event (e.g. a customer.* or subscription.* notification this module doesn't subscribe
  // to yet) — acknowledge so Paddle doesn't retry something we were never going to act on.
  if (typeof txnId !== "string" || !TXN_ID_RE.test(txnId)) return c.json({ received: true });
  const result = await confirmPayment(env, txnId, { req: c.req, executionCtx: c.executionCtx });
  if (!result.ok) {
    console.error("paddle webhook: confirmPayment failed", result.error, txnId);
    // "not_found"/"conflict" are permanent — nothing about retrying this exact notification can ever resolve them
    // (the row will never appear, or the amount mismatch will never un-happen), so ack it (2xx) rather than let
    // Paddle spend its whole 3-day retry budget on something that will never succeed. "unavailable" (our DB or
    // Paddle's API being transiently unreachable) is the one case a retry can actually fix.
    if (result.error === "unavailable") return c.text("error", 500);
    return c.json({ received: true });
  }
  return c.json({ received: true });
});
