/** @jsxImportSource hono/jsx */
import { Hono } from "hono";
import { cronContext, mountCustomer, runCustomerCron } from "./customer/public";
import type { AppEnv } from "./env";
import { LANGS, isLang } from "./i18n/strings";
import { applySecurityHeaders } from "./lib/security";
import { loadContent } from "./models/content";
import { admin } from "./routes/admin";
import { api } from "./routes/api";
import { mcp } from "./routes/mcp";
import { oauth } from "./routes/oauth";
import { media } from "./routes/media";
import { payments } from "./payments";
import { edgeCache, misc, notFound, pickLang, site } from "./routes/public";
import { newYear, newYearApi } from "./newyear";

const app = new Hono<AppEnv>();

app.use("*", async (c, next) => {
  const url = new URL(c.req.url);
  const canonical = new URL(c.env.SITE_URL);
  // www is a real host people/search engines reach directly, not just an obscure preview host —
  // redirect it to the apex instead of leaving it as a second crawlable copy of the whole site
  // (previously only robots.txt blocked it, which is what produced the GSC "indexed, though
  // blocked by robots.txt" warning: Google found www, was blocked from crawling it, and so never
  // got to read the page's own canonical tag pointing back at the apex).
  if (url.host === `www.${canonical.host}`) {
    url.host = canonical.host;
    url.protocol = canonical.protocol;
    return c.redirect(url.toString(), 301);
  }
  await next();
  applySecurityHeaders(c.res.headers);
  // Keep the workers.dev preview (and any other non-canonical host) out of search engines.
  if (url.host !== canonical.host) c.res.headers.set("X-Robots-Tag", "noindex, nofollow");
});

// Seasonal: adds Santa, snow and the gift wheel to page HTML (no-op unless NEW_YEAR_LIVE="true").
// Outside edgeCache, so the flag and end date apply to cached pages too.
app.use("*", newYear);

app.route("/api/new-year", newYearApi); // gift wheel spin and claim; 404 unless NEW_YEAR_LIVE="true"
app.route("/api", api);
app.route("/media", media);
app.route("/mcp", mcp);
app.route("/", oauth);
app.route("/", payments); // /pay/:token, /pay/return, /webhooks/payments/paddle — 404 unless PAYMENTS_LIVE="true"
app.route("/admin", admin);
app.get("/admin/", (c) => c.redirect("/admin", 301));
// Customer panel: /account/* (404 unless CUSTOMER_LIVE="true"). Deliberately NOT under /{lang}/, which is edge-cached.
mountCustomer(app);

for (const l of LANGS) {
  app.use(`/${l}`, edgeCache);
  app.use(`/${l}/*`, edgeCache);
}
app.route("/", site);
app.route("/", misc);

app.notFound(async (c) => {
  const path = new URL(c.req.url).pathname;
  if (path.length > 1 && path.endsWith("/") && c.req.method === "GET") return c.redirect(path.replace(/\/+$/, "") || "/", 301);
  if (path.startsWith("/api/") || path.startsWith("/media/") || path.startsWith("/admin")) return c.text("Not found", 404);
  const first = path.split("/")[1];
  const lang = isLang(first) ? first : pickLang(c);
  return notFound(c, lang, await loadContent(c.env.DB));
});

app.onError((err, c) => {
  console.error("Unhandled error", err);
  return c.text("Something went wrong. Please try again later.", 500);
});

export default {
  fetch: app.fetch,
  // Daily Cron Trigger (wrangler.jsonc): customer-module housekeeping. A no-op while CUSTOMER_LIVE is not "true".
  async scheduled(_event: ScheduledController, env: AppEnv["Bindings"], ctx: ExecutionContext): Promise<void> {
    const report = await runCustomerCron(env, cronContext(env, ctx));
    console.log("cron finished", JSON.stringify(report));
  },
};
