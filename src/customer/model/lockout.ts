// Counters for guessable secrets, all COUNT-FIRST: every attempt increments an atomic counter BEFORE the secret is
// compared, and an attempt whose number exceeds the limit is refused without being evaluated. Reading a counter and
// comparing afterwards would let parallel requests all see "below the limit" and test many guesses in one window.
// State lives in the shared rate_limits table (key = "<bucket>:<sha256(subject)>", fixed window from the first attempt).
//
//  - cl_fail  : attempts against an email WITHOUT an account. It must behave exactly like a real account
//               (customer_accounts.failed_attempts / first_failed_at, same limit and window), otherwise the lock screen
//               would reveal which emails are registered.
//  - cl_pair  : attempts per (email, IP) pair, used when Turnstile is not configured (local development only): an
//               attacker who hammers a victim's email only exhausts his own pair.
//  - mfa_fail : second-factor attempts per account. Never reset by the password step or a lock-lift; only a successful
//               second factor clears it (MFA_MAX_FAILURES wrong codes per window, regardless of Turnstile).
import { sha256Hex } from "../../lib/crypto";
import { now } from "../../models/db";
import { LOCK_MS } from "./accounts";

export const MFA_MAX_FAILURES = 5;

const keyOf = async (bucket: string, subject: string) => `${bucket}:${await sha256Hex(subject)}`;

/** Atomically counts one attempt in a fixed window; returns the new count and when the window started. */
export async function bump(db: D1Database, bucket: string, subject: string, windowMs = LOCK_MS): Promise<{ count: number; windowStart: number }> {
  const t = now();
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN rate_limits.window_start <= ?3 THEN 1 ELSE rate_limits.count + 1 END,
         window_start = CASE WHEN rate_limits.window_start <= ?3 THEN ?2 ELSE rate_limits.window_start END
       RETURNING count, window_start`,
    )
    .bind(await keyOf(bucket, subject), t, t - windowMs)
    .first<{ count: number; window_start: number }>();
  return { count: row?.count ?? 1, windowStart: row?.window_start ?? t };
}

export async function resetCounter(db: D1Database, bucket: string, subject: string): Promise<void> {
  await db.prepare("DELETE FROM rate_limits WHERE key = ?").bind(await keyOf(bucket, subject)).run();
}

/** Counts one second-factor attempt (call BEFORE comparing the code). */
export const mfaAttempt = (db: D1Database, accountId: number) => bump(db, "mfa_fail", String(accountId));

/** Read-only gate for the password step: true once MFA_MAX_FAILURES attempts were counted in the live window. */
export async function mfaState(db: D1Database, accountId: number): Promise<{ limited: boolean; until: number }> {
  const row = await db.prepare("SELECT count, window_start FROM rate_limits WHERE key = ?").bind(await keyOf("mfa_fail", String(accountId))).first<{ count: number; window_start: number }>();
  const live = !!row && row.window_start > now() - LOCK_MS;
  return { limited: live && row!.count >= MFA_MAX_FAILURES, until: live ? row!.window_start + LOCK_MS : 0 };
}

/** Called only after a successful second factor. */
export const mfaClear = (db: D1Database, accountId: number) => resetCounter(db, "mfa_fail", String(accountId));
