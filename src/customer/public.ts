// The ONLY entry point the main site uses to reach the customer module (like src/blog is wired in).
import type { Hono } from "hono";
import type { AppEnv } from "../env";
import { cartApp } from "./commerce/routes";
import { customer } from "./index";

/** Mounts the customer panel at /account. Without CUSTOMER_LIVE="true" every route answers 404. */
export function mountCustomer(app: Hono<AppEnv>): void {
  app.route("/account", customer);
  app.route("/cart", cartApp);
}

/** For the Cron trigger added in stage H1: retries queued customer emails (see notifications/outbox.ts). */
export { flushEmailOutbox } from "./notifications/outbox";

/** Daily Cron Trigger entry (see src/index.tsx `scheduled`). */
export { cronContext, runCustomerCron } from "./cron";
