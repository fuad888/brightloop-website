// Email delivery with a retry queue (table `email_outbox`, migration 0010).
//
//  - Secret-bearing emails (verification link/code, password reset) use sendLater() in email.ts: sent once, never queued.
//  - Everything else goes through deliverLater(): sent immediately after the response; if the provider fails, the email is
//    queued with only the whitelisted, non-secret parameters (see QUEUE_PARAMS) and retried by flushEmailOutbox().
//  - flushEmailOutbox(env) is called by the Cron trigger added in stage H1. Until then it also runs opportunistically after
//    a successful login (a few due rows at most), so the queue drains even without cron.
//  - Rows are deleted when the email was sent. After MAX_ATTEMPTS the row is kept as "failed" with address and params
//    blanked (diagnostics only) and removed after 7 days.
import type { Env } from "../../env";
import type { Lang } from "../../i18n/strings";
import { now } from "../../models/db";
import { emailConfigured, getEmailSender, isLocalHost, sendLater, type EmailSender, type MailCtx } from "./email";
import { orFallback, tableMissing } from "./store";
import { buildEmail, isQueueable, type EmailKind, type EmailVars, type QueueableKind } from "./templates";

const BACKOFF_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 3_600_000, 6 * 3_600_000];
export const MAX_ATTEMPTS = BACKOFF_MS.length + 1;
const CLAIM_LEASE_MS = 5 * 60_000;
const FAILED_KEEP_MS = 7 * 86_400_000;

/** The only parameters that are ever persisted. Tokens, codes and any other field are dropped. */
const QUEUE_TEXT = ["order", "seller", "service", "amount", "deposit", "dueDate", "receiptNo", "customer", "companyLine", "date", "method", "reference", "orders", "title", "note", "link", "status", "nextStep", "refund", "giftCode", "gift"] as const;

type QueueParams = Pick<EmailVars, "name" | "others" | (typeof QUEUE_TEXT)[number]>;

function pickParams(v: Partial<EmailVars>): QueueParams {
  const out: QueueParams = {};
  if (typeof v.name === "string") out.name = v.name.slice(0, 120);
  if (v.others === true) out.others = true;
  for (const k of QUEUE_TEXT) if (typeof v[k] === "string") out[k] = (v[k] as string).slice(0, k === "note" || k === "title" ? 300 : 160);
  return out;
}

export interface QueueOpts {
  accountId?: number;
  /** Optional: the same event is queued at most once. */
  dedupeKey?: string;
}

async function enqueue(db: D1Database, kind: QueueableKind, to: string, lang: Lang, origin: string, vars: Partial<EmailVars>, opts: QueueOpts): Promise<void> {
  const t = now();
  try {
    await db
      .prepare(
        `INSERT OR IGNORE INTO email_outbox (account_id, to_email, template, lang, origin, params, status, attempts, next_attempt_at, last_error, dedupe_key, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', 1, ?, 'send_failed', ?, ?)`,
      )
      .bind(opts.accountId ?? null, to, kind, lang, origin, JSON.stringify(pickParams(vars)), t + BACKOFF_MS[0], opts.dedupeKey?.slice(0, 120) ?? null, t)
      .run();
  } catch (e) {
    if (!tableMissing(e)) throw e; // migration 0010 pending: the email is simply not retried
  }
}

/**
 * Sends a non-secret email after the response is returned; on failure it is queued for a retry. Never throws.
 * `vars.origin` is stored so the retry renders the same links.
 */
export function deliverLater(c: MailCtx, env: Env, kind: QueueableKind, to: string, vars: EmailVars, opts: QueueOpts = {}): void {
  const sender = getEmailSender(env, isLocalHost(new URL(c.req.url).hostname));
  c.executionCtx.waitUntil(
    (async () => {
      let ok = false;
      try {
        ok = await sender.send(buildEmail(kind, to, vars));
      } catch (e) {
        console.error("Customer email not sent:", e instanceof Error ? e.message : "error");
      }
      // Without any provider a retry could never succeed, so nothing is queued.
      if (!ok && emailConfigured(env)) await enqueue(env.DB, kind, to, vars.lang, vars.origin, vars, opts);
    })().catch((e) => console.error("Customer email queue failed:", e instanceof Error ? e.message : "error")),
  );
}

interface OutboxRow {
  id: number;
  to_email: string;
  template: string;
  lang: Lang;
  origin: string;
  params: string;
  attempts: number;
}

/**
 * Retries due emails. `isLocal` must come from a request host when the caller has one (cron has none, so the dev-log
 * sender refuses and the rows stay queued). Returns how many emails were sent. Safe to run concurrently: a row is
 * claimed with a lease before it is sent.
 */
export async function flushEmailOutbox(env: Env, o: { isLocal?: boolean; limit?: number; sender?: EmailSender } = {}): Promise<number> {
  const db = env.DB;
  const t = now();
  let sent = 0;
  try {
    const due = await db
      .prepare("SELECT id FROM email_outbox WHERE status = 'pending' AND next_attempt_at <= ? ORDER BY next_attempt_at LIMIT ?")
      .bind(t, o.limit ?? 10)
      .all<{ id: number }>();
    const sender = o.sender ?? getEmailSender(env, o.isLocal === true);
    for (const { id } of due.results) {
      // Claim: bumps the attempt counter and pushes the due time out, so a parallel flush skips this row.
      const row = await db
        .prepare(
          `UPDATE email_outbox SET attempts = attempts + 1, next_attempt_at = ?
            WHERE id = ? AND status = 'pending' AND next_attempt_at <= ?
            RETURNING id, to_email, template, lang, origin, params, attempts`,
        )
        .bind(t + CLAIM_LEASE_MS, id, t)
        .first<OutboxRow>();
      if (!row) continue;

      // A secret-bearing (or unknown) template can never legitimately be in the queue: drop it without sending.
      if (!isQueueable(row.template)) {
        await db.prepare("UPDATE email_outbox SET status = 'failed', to_email = '', params = '{}', last_error = 'bad_template' WHERE id = ?").bind(row.id).run();
        continue;
      }

      let ok = false;
      let err = "send_failed";
      try {
        const vars: EmailVars = { ...(JSON.parse(row.params) as QueueParams), lang: row.lang, origin: row.origin };
        ok = await sender.send(buildEmail(row.template, row.to_email, vars));
      } catch (e) {
        err = e instanceof Error && /local-testing switch/.test(e.message) ? "guard" : "error";
      }

      if (ok) {
        await db.prepare("DELETE FROM email_outbox WHERE id = ?").bind(row.id).run();
        sent++;
      } else if (row.attempts >= MAX_ATTEMPTS) {
        await db.prepare("UPDATE email_outbox SET status = 'failed', to_email = '', params = '{}', last_error = ? WHERE id = ?").bind(err, row.id).run();
      } else {
        await db
          .prepare("UPDATE email_outbox SET next_attempt_at = ?, last_error = ? WHERE id = ?")
          .bind(now() + BACKOFF_MS[Math.min(row.attempts - 1, BACKOFF_MS.length - 1)], err, row.id)
          .run();
      }
    }
    await db.prepare("DELETE FROM email_outbox WHERE status = 'failed' AND created_at < ?").bind(t - FAILED_KEEP_MS).run();
  } catch (e) {
    if (!tableMissing(e)) throw e;
  }
  return sent;
}

/** Cheap check used before an opportunistic flush: is anything due? */
export async function outboxHasDue(db: D1Database): Promise<boolean> {
  return orFallback(
    db.prepare("SELECT 1 AS x FROM email_outbox WHERE status = 'pending' AND next_attempt_at <= ? LIMIT 1").bind(now()).first().then((r) => r != null),
    false,
  );
}

/**
 * The one entry point for account emails: secret-bearing kinds are sent once (never stored), the rest are sent and, if the
 * provider fails, queued for a retry.
 */
export function sendMail(c: MailCtx, env: Env, kind: EmailKind, to: string, vars: EmailVars, opts: QueueOpts = {}): void {
  if (isQueueable(kind)) deliverLater(c, env, kind, to, vars, opts);
  else sendLater(c, env, buildEmail(kind, to, vars));
}

/** Opportunistic retry after a successful login, until the cron trigger (stage H1) takes over. At most a few due rows. */
export function flushSoon(c: MailCtx, env: Env): void {
  const local = isLocalHost(new URL(c.req.url).hostname);
  c.executionCtx.waitUntil(
    outboxHasDue(env.DB)
      .then((due) => (due ? flushEmailOutbox(env, { isLocal: local, limit: 5 }) : 0))
      .then(() => undefined)
      .catch((e) => console.error("Email queue flush failed:", e instanceof Error ? e.message : "error")),
  );
}
