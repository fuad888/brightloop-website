// LOCAL TESTING ONLY: lets scripts/customer-smoke.mjs run the daily jobs with a chosen clock. It exists only when the Worker is
// served from a local host AND EMAIL_DEV_LOG is on AND a SETUP_TOKEN secret matches the request header; anywhere else it is
// the same 404 as any unknown /account URL. The real trigger is the Cron Trigger (`scheduled` in src/index.tsx).
import { Hono } from "hono";
import { safeEqual } from "../lib/crypto";
import { runCustomerCron } from "./cron";
import { isLocalHost } from "./notifications/email";
import type { CEnv } from "./security";

export const devCron = new Hono<CEnv>();

devCron.post("/_dev/cron", async (c, next) => {
  const token = c.env.SETUP_TOKEN || "";
  const sent = c.req.header("x-dev-token") || "";
  if (c.env.EMAIL_DEV_LOG !== "true" || !isLocalHost(new URL(c.req.url).hostname) || !token || !(await safeEqual(sent, token))) return next();
  const at = Number(c.req.query("at")) || Date.now();
  const report = await runCustomerCron(c.env, { req: c.req, executionCtx: c.executionCtx }, { at, isLocal: c.req.query("real") !== "1" });
  return c.json(report);
});
