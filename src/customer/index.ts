// Customer module router, mounted at /account by public.ts.
// Every response is private (Cache-Control: private, no-store) and never lives under the edge-cached /{lang}/ paths.
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { accountRoutes } from "./account/routes";
import { commerceAccountRoutes } from "./commerce/routes";
import { commerceOrderRoutes } from "./commerce/order-routes";
import { collabRoutes, collabUpload } from "./collab/routes";
import { registerCustomerPaymentEvents } from "./commerce/payments";
import { authRoutes } from "./auth/routes";
import { devCron } from "./dev-cron";
import { gate, harden } from "./gate";
import type { CEnv } from "./security";
import { errorPage } from "./views/errors";

export const customer = new Hono<CEnv>();

// The payments module reports money events through these handlers (it never imports the customer module).
registerCustomerPaymentEvents();

customer.use("*", gate);
// Multipart uploads (chat, forms, tickets) come BEFORE the 32 KB body limit; each route sets its own ~26 MB limit.
customer.route("/", collabUpload);
customer.use("*", bodyLimit({ maxSize: 32 * 1024, onError: (c) => c.text("Payload too large", 413) }));

customer.route("/", devCron);
customer.route("/", authRoutes);
// Orders, payments and receipts first: while migration 0011 is missing they fall through to the placeholder pages below.
customer.route("/", commerceOrderRoutes);
customer.route("/", collabRoutes);
customer.route("/", commerceAccountRoutes);
customer.route("/", accountRoutes);

// Anything else under /account: customer-styled 404 (never the edge-cacheable public 404 page).
customer.all("*", (c) => {
  const path = new URL(c.req.url).pathname;
  if (c.req.method === "GET" && path.length > 1 && path.endsWith("/")) return c.redirect(path.replace(/\/+$/, "") || "/account", 301);
  return errorPage(c, 404, "notfound");
});

customer.onError((err, c) => {
  const rid = c.get("rid") || "-";
  // Only the message is logged (no request data), and never a token, password or email address.
  console.error("customer error", rid, err instanceof Error ? err.message.slice(0, 200) : "unknown");
  if (!c.get("lang")) c.set("lang", "en");
  const missingTable = err instanceof Error && /no such table/i.test(err.message);
  const res = errorPage(c, missingTable ? 503 : 500, missingTable ? "unavailable" : "error");
  harden(res);
  res.headers.set("X-Request-Id", rid);
  return res;
});
