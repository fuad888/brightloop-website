// What the existing admin code imports from the customer module (kept to one small file).
import type { MiddlewareHandler } from "hono";
import type { AppEnv, Env } from "../../env";
import { adminUnreadCount } from "../commerce/admin-notify";

import { customerAdmin } from "./routes";
import "./customers"; // registers /customers on customerAdmin
import "./payouts"; // registers /payouts on customerAdmin
import { reassignMemberOrders } from "../commerce/workflow";

export { customerAdmin };
export { memberOrders } from "./member";

/** Called by the existing user management when a member is deactivated: their open orders move to the superadmin. */
export async function onMemberDeactivated(env: Env, userId: number): Promise<void> {
  if (env.CUSTOMER_LIVE === "true") await reassignMemberOrders(env, userId);
}

/** Fills Vars.adminBell for the superadmin so the admin layout can show the notification bell. No-op when the module is off. */
export const adminBellMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.env.CUSTOMER_LIVE === "true") {
    const role = c.get("user").role;
    // The superadmin gets the bell with its unread count; a member only needs to know the module is on (orders / payouts links).
    if (role === "superadmin" && c.req.method === "GET") c.set("adminBell", { unread: await adminUnreadCount(c.env.DB) });
    else if (role === "member") c.set("adminBell", { unread: 0 });
  }
  await next();
};
