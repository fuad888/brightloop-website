/** @jsxImportSource hono/jsx */
import { Hono } from "hono";
import type { AppEnv } from "./env";
import { LANGS, isLang } from "./i18n/strings";
import { applySecurityHeaders } from "./lib/security";
import { loadContent } from "./models/content";
import { admin } from "./routes/admin";
import { api } from "./routes/api";
import { mcp } from "./routes/mcp";
import { media } from "./routes/media";
import { edgeCache, misc, notFound, pickLang, site } from "./routes/public";

const app = new Hono<AppEnv>();

app.use("*", async (c, next) => {
  await next();
  applySecurityHeaders(c.res.headers);
  // Keep the workers.dev preview (and any other host) out of search engines.
  if (new URL(c.req.url).host !== new URL(c.env.SITE_URL).host) c.res.headers.set("X-Robots-Tag", "noindex, nofollow");
});

app.route("/api", api);
app.route("/media", media);
app.route("/mcp", mcp);
app.route("/admin", admin);
app.get("/admin/", (c) => c.redirect("/admin", 301));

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

export default app;
