// Daily housekeeping of the customer module (Cloudflare Cron Trigger, see wrangler.jsonc and `scheduled` in src/index.tsx).
// Every job is idempotent (claims use conditional UPDATEs, reminders carry dedupe keys), bounded (LIMIT per run: Free plan CPU)
// and isolated (one failing job never stops the others). Logs hold job names and counts only: no addresses, no text.
import type { Env } from "../env";
import { commerceReady, financeReady, ordersExtReady, subscriptionsReady } from "./commerce/ready";
import { runUnpaidSweep } from "./commerce/orders";
import { runHandoverReminders } from "./commerce/handover";
import { runReportReminders } from "./commerce/payments";
import { runSubscriptionCycle } from "./commerce/subscriptions";
import { flushEmailOutbox } from "./notifications/outbox";
import type { MailCtx } from "./notifications/email";

const DAY = 86_400_000;
export type JobResult = Record<string, number | string>;
export type CronReport = Record<string, JobResult | { error: string }>;

/** Context for emails sent without a request: links use SITE_URL, the real provider is used (the dev-log sender refuses). */
export function cronContext(env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): MailCtx {
  return { req: { url: env.SITE_URL }, executionCtx: ctx };
}

/** Runs one job, never throws: a failure is reported by name only. */
async function job(report: CronReport, name: string, fn: () => Promise<JobResult>): Promise<void> {
  try {
    report[name] = await fn();
  } catch (e) {
    report[name] = { error: e instanceof Error && /no such table/i.test(e.message) ? "migration_pending" : "failed" };
    console.error(`cron job ${name} failed`, e instanceof Error ? e.message.slice(0, 120) : "error");
  }
}

/**
 * One-off ("custom") payment requests whose due date has passed stop being payable. Never touched: final-payment requests (the
 * due date is only a guide: the 14 days after "ready for final payment" must not block a real payment) and any request with an
 * open "I have paid" report (it waits for the superadmin).
 */
export async function expirePaymentRequests(db: D1Database, at: number): Promise<number> {
  const open = `kind <> 'final' AND status IN ('sent', 'viewed') AND NOT EXISTS (SELECT 1 FROM payment_reports r WHERE r.payment_request_id = payment_requests.id AND r.status = 'reported')`;
  const r = await db
    .prepare(
      `UPDATE payment_requests SET status = 'expired'
        WHERE id IN (SELECT id FROM payment_requests WHERE ${open} AND due_at IS NOT NULL AND due_at < ? ORDER BY due_at LIMIT 200)
          AND ${open}`,
    )
    .bind(at)
    .run();
  return r.meta.changes ?? 0;
}

/** Deletes expired sessions and tokens, stale rate-limit counters, old failed outbox rows and old CSP reports (bounded per run). */
export async function cleanup(db: D1Database, at: number): Promise<JobResult> {
  const out: JobResult = {};
  const del = async (name: string, sql: string, ...args: number[]) => {
    try {
      out[name] = (await db.prepare(sql).bind(...args).run()).meta.changes ?? 0;
    } catch (e) {
      if (!(e instanceof Error && /no such table/i.test(e.message))) throw e;
      out[name] = 0;
    }
  };
  await del("sessions", "DELETE FROM customer_sessions WHERE id IN (SELECT id FROM customer_sessions WHERE expires_at < ? LIMIT 500)", at);
  await del("tokens", "DELETE FROM customer_tokens WHERE id IN (SELECT id FROM customer_tokens WHERE expires_at < ? LIMIT 500)", at - DAY);
  await del("rateLimits", "DELETE FROM rate_limits WHERE key IN (SELECT key FROM rate_limits WHERE window_start < ? LIMIT 1000)", at - DAY);
  await del("failedEmails", "DELETE FROM email_outbox WHERE id IN (SELECT id FROM email_outbox WHERE status = 'failed' AND created_at < ? LIMIT 500)", at - 30 * DAY);
  await del("cspReports", "DELETE FROM csp_reports WHERE id IN (SELECT id FROM csp_reports WHERE created_at < ? LIMIT 500)", at - 30 * DAY);
  return out;
}

/**
 * All daily jobs. `isLocal` is only true for the local test route (it lets the dev-log sender work); the real cron passes false,
 * so with EMAIL_DEV_LOG the queued rows stay queued instead of being "sent" to a log.
 */
export async function runCustomerCron(env: Env, rt: MailCtx, o: { at?: number; isLocal?: boolean } = {}): Promise<CronReport> {
  const report: CronReport = {};
  if (env.CUSTOMER_LIVE !== "true") return { skipped: { reason: "flag_off" } };
  const at = o.at ?? Date.now();
  const db = env.DB;
  await job(report, "paymentRequests", async () => ({ expired: (await financeReady(db)) ? await expirePaymentRequests(db, at) : 0 }));
  await job(report, "unpaidOrders", async () => {
    if (!(await commerceReady(db)) || !(await financeReady(db))) return { reminded: 0, cancelled: 0 };
    return await runUnpaidSweep(env, rt, at);
  });
  await job(report, "reportReminders", async () => ({ reminded: (await financeReady(db)) ? await runReportReminders(env, rt, at) : 0 }));
  await job(report, "handover", async () => ((await ordersExtReady(db)) ? await runHandoverReminders(env, rt, at) : { reminded: 0, alerted: 0 }));
  await job(report, "subscriptions", async () => ((await subscriptionsReady(db)) ? await runSubscriptionCycle(env, rt, at) : { invoiced: 0, reminded: 0, paused: 0 }));
  // Disposable-domain blocklist: there is no trusted automatic source yet (the list is seeded by migration 0009); nothing to update.
  await job(report, "blocklist", async () => ({ updated: 0 }));
  await job(report, "cleanup", () => cleanup(db, at));
  await job(report, "outbox", async () => ({ sent: await flushEmailOutbox(env, { isLocal: o.isLocal === true, limit: 25 }) }));
  return report;
}
