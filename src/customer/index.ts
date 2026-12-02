// Customer module router, mounted at /account by public.ts.
// Every response is private (Cache-Control: private, no-store) and never lives under the edge-cached /{lang}/ paths.
import { Hono, type MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import { toHex, randomBytes } from "../lib/crypto";
import { sameOrigin } from "../lib/security";
import { pickLang } from "../routes/public";
import { accountRoutes } from "./account/routes";
import { authRoutes } from "./auth/routes";
import { moduleBlockReason } from "./config";
import type { CEnv } from "./security";
import { errorPage } from "./views/errors";

export const customer = new Hono<CEnv>();

let tablesOk = false;
let tablesCheckedMissingAt = 0;

/** False while migration 0009 has not been applied. A positive result is cached; a negative one is re-checked after 30 s. */
async function tablesReady(db: D1Database): Promise<boolean> {
  if (tablesOk) return true;
  if (Date.now() - tablesCheckedMissingAt < 30_000) return false;
  try {
    await db.prepare("SELECT 1 FROM customer_accounts LIMIT 1").first();
    tablesOk = true;
    return true;
  } catch (e) {
    if (e instanceof Error && /no such table/i.test(e.message)) {
      tablesCheckedMissingAt = Date.now();
      return false;
    }
    throw e;
  }
}

function harden(res: Response): void {
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  res.headers.set("Referrer-Policy", "no-referrer");
}

const gate: MiddlewareHandler<CEnv> = async (c, next) => {
  // Flag off: the module does not exist (same 404 as any unknown URL).
  if (c.env.CUSTOMER_LIVE !== "true") return c.notFound();

  const rid = toHex(randomBytes(3)).toUpperCase();
  c.set("rid", rid);
  // pickLang only reads cookies/headers; its Context type merely lacks the customer variables.
  c.set("lang", pickLang(c as unknown as Parameters<typeof pickLang>[0]));

  // Local-testing switches on a non-local host, missing data key, missing Turnstile keys (mandatory outside local
  // development, see config.ts): 503 instead of running in a weakened state. The public site keeps working.
  const blocked = moduleBlockReason(c.env, new URL(c.req.url).hostname);
  if (blocked) console.error("Customer module disabled by configuration:", blocked);

  // Migration missing: 503 as well.
  if (blocked || !(await tablesReady(c.env.DB))) {
    const res = errorPage(c, 503, "unavailable");
    harden(res);
    res.headers.set("X-Request-Id", rid);
    res.headers.set("Retry-After", "60");
    return res;
  }
  if (c.req.method !== "GET" && c.req.method !== "HEAD" && !sameOrigin(c.req.raw)) {
    const res = errorPage(c, 403, "form");
    harden(res);
    return res;
  }
  await next();
  harden(c.res);
  c.res.headers.set("X-Request-Id", rid);
};

customer.use("*", gate);
customer.use("*", bodyLimit({ maxSize: 32 * 1024, onError: (c) => c.text("Payload too large", 413) }));

customer.route("/", authRoutes);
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
