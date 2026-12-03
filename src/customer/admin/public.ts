// What the existing admin code imports from the customer module (kept to one small file).
import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../../env";
import { adminUnreadCount } from "../commerce/admin-notify";

export { customerAdmin } from "./routes";

/** Fills Vars.adminBell for the superadmin so the admin layout can show the notification bell. No-op when the module is off. */
export const adminBellMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.env.CUSTOMER_LIVE === "true" && c.req.method === "GET" && c.get("user").role === "superadmin") {
    c.set("adminBell", { unread: await adminUnreadCount(c.env.DB) });
  }
  await next();
};
