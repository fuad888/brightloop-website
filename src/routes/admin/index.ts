import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { AppEnv } from "../../env";
import { sameOrigin } from "../../lib/security";
import { auth, requireAuth } from "./auth";
import { content } from "./content";
import { manage } from "./manage";
import { my } from "./my";
import { blogAdmin } from "../../blog/admin";
import { customerAdmin, memberOrders, adminBellMiddleware } from "../../customer/admin/public";

export const admin = new Hono<AppEnv>();

admin.use("*", async (c, next) => {
  // Every admin POST must come from this origin (on top of SameSite=Strict cookies and CSRF tokens).
  if (c.req.method !== "GET" && c.req.method !== "HEAD" && !sameOrigin(c.req.raw)) return c.text("Cross-site request blocked.", 403);
  await next();
  c.header("Cache-Control", "no-store");
  c.header("X-Robots-Tag", "noindex, nofollow");
});

// Uploads are limited to 5 MB per image; the whole request may be slightly larger.
const smallLimit = bodyLimit({ maxSize: 6 * 1024 * 1024, onError: (c) => c.text("Request is too large (max 5 MB per image).", 413) });
// Customer module: chat messages and support replies may carry one file of up to 25 MB (checked again by the module).
const uploadLimit = bodyLimit({ maxSize: 27 * 1024 * 1024, onError: (c) => c.text("The upload is too large (max 25 MB per file).", 413) });
const CUSTOMER_UPLOAD = /^\/admin\/(?:my\/)?(?:orders\/ORD-[A-Z0-9]+\/messages|support\/SUP-[A-Z0-9]+\/reply)$/;
admin.use("*", (c, next) => (c.req.method === "POST" && CUSTOMER_UPLOAD.test(c.req.path) ? uploadLimit(c, next) : smallLimit(c, next)));

admin.route("/", auth);
admin.use("*", requireAuth);

// A "member" account only ever sees its own scoped panel (/admin/my/*) plus its own account page —
// never the full content/users admin, even by typing the URL directly.
admin.use("*", async (c, next) => {
  const p = c.req.path;
  if (c.get("user").role === "member" && !p.startsWith("/admin/my") && !p.startsWith("/admin/account") && p !== "/admin/logout") {
    return c.redirect("/admin/my", 303);
  }
  await next();
});

// Customer module (superadmin bell + order/payment pages). Everything behind CUSTOMER_LIVE; see src/customer/admin/.
admin.use("*", adminBellMiddleware);
admin.route("/", my);
admin.route("/", manage);
admin.route("/", content);
// All blog admin code lives in src/blog/ (model, public views/routes, and this admin CRUD).
admin.route("/", blogAdmin);
admin.route("/", customerAdmin);
admin.route("/", memberOrders);
