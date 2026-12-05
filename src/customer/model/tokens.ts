// Single-use tokens: email-verification link (24 h), 6-digit code (10 min, 5 attempts) and password reset (1 h).
// Links are random 256-bit values stored as SHA-256; codes are stored as a keyed HMAC (a plain hash of 6 digits
// could be brute-forced offline). The raw values only ever exist in the email.
import type { Env } from "../../env";
import { randomToken, safeEqual, sha256Hex } from "../../lib/crypto";
import { now } from "../../models/db";
import { keyedHash } from "../security";

export const VERIFY_LINK_MS = 24 * 3600_000;
export const VERIFY_CODE_MS = 10 * 60_000;
export const RESET_MS = 3600_000;
export const MAX_CODE_ATTEMPTS = 5;

/** Uniform 6-digit code (rejection sampling avoids modulo bias). */
export function newCode(): string {
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= 4_294_000_000);
  return String(buf[0] % 1_000_000).padStart(6, "0");
}

export const newLinkToken = () => randomToken(32);

export const codeHash = (env: Env, publicNo: string, code: string) => keyedHash(env, "vcode", `${publicNo}:${code}`);

/**
 * Replaces the account's verification tokens with a fresh link + code. Older ones stop working.
 * Returns the raw values for the email.
 */
export async function issueVerification(db: D1Database, env: Env, a: { id: number; public_no: string }): Promise<{ token: string; code: string }> {
  const token = newLinkToken();
  const code = newCode();
  const t = now();
  await db.batch([
    db.prepare("UPDATE customer_tokens SET used_at = ? WHERE account_id = ? AND purpose IN ('verify_link', 'verify_code') AND used_at IS NULL").bind(t, a.id),
    db
      .prepare("INSERT INTO customer_tokens (account_id, purpose, token_hash, created_at, expires_at) VALUES (?, 'verify_link', ?, ?, ?)")
      .bind(a.id, await sha256Hex(token), t, t + VERIFY_LINK_MS),
    db
      .prepare("INSERT INTO customer_tokens (account_id, purpose, token_hash, created_at, expires_at) VALUES (?, 'verify_code', ?, ?, ?)")
      .bind(a.id, await codeHash(env, a.public_no, code), t, t + VERIFY_CODE_MS),
  ]);
  return { token, code };
}

export async function issueReset(db: D1Database, accountId: number): Promise<string> {
  const token = newLinkToken();
  const t = now();
  await db.batch([
    db.prepare("UPDATE customer_tokens SET used_at = ? WHERE account_id = ? AND purpose = 'reset' AND used_at IS NULL").bind(t, accountId),
    db
      .prepare("INSERT INTO customer_tokens (account_id, purpose, token_hash, created_at, expires_at) VALUES (?, 'reset', ?, ?, ?)")
      .bind(accountId, await sha256Hex(token), t, t + RESET_MS),
  ]);
  return token;
}

/** Atomically consumes a link token (single use). Returns the account id, or null when invalid/expired/used. */
export async function consumeLink(db: D1Database, purpose: "verify_link" | "reset", token: string): Promise<number | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const t = now();
  const row = await db
    .prepare("UPDATE customer_tokens SET used_at = ?1 WHERE token_hash = ?2 AND purpose = ?3 AND used_at IS NULL AND expires_at > ?1 RETURNING account_id")
    .bind(t, await sha256Hex(token), purpose)
    .first<{ account_id: number }>();
  return row?.account_id ?? null;
}

/** Looks at a link token without consuming it (reset form, "confirm my email" page). */
export async function peekLink(db: D1Database, purpose: "reset" | "verify_link", token: string): Promise<number | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const row = await db
    .prepare("SELECT account_id FROM customer_tokens WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > ?")
    .bind(await sha256Hex(token), purpose, now())
    .first<{ account_id: number }>();
  return row?.account_id ?? null;
}

export type CodeResult = "ok" | "wrong" | "too_many" | "none";

/**
 * Checks a 6-digit code. The attempt counter is incremented atomically BEFORE comparing, so parallel guesses
 * cannot exceed MAX_CODE_ATTEMPTS. A correct code is consumed.
 */
export async function checkVerifyCode(db: D1Database, env: Env, a: { id: number; public_no: string }, code: string): Promise<CodeResult> {
  const t = now();
  const tok = await db
    .prepare("SELECT id, token_hash FROM customer_tokens WHERE account_id = ? AND purpose = 'verify_code' AND used_at IS NULL AND expires_at > ? ORDER BY id DESC LIMIT 1")
    .bind(a.id, t)
    .first<{ id: number; token_hash: string }>();
  if (!tok) return "none";
  const bumped = await db
    .prepare("UPDATE customer_tokens SET attempts = attempts + 1 WHERE id = ? AND used_at IS NULL RETURNING attempts")
    .bind(tok.id)
    .first<{ attempts: number }>();
  if (!bumped) return "none";
  if (bumped.attempts > MAX_CODE_ATTEMPTS) return "too_many";
  if (!/^\d{6}$/.test(code) || !(await safeEqual(await codeHash(env, a.public_no, code), tok.token_hash))) {
    return bumped.attempts >= MAX_CODE_ATTEMPTS ? "too_many" : "wrong";
  }
  const used = await db.prepare("UPDATE customer_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL").bind(t, tok.id).run();
  return (used.meta.changes ?? 0) > 0 ? "ok" : "none";
}
