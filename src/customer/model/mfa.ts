// Optional TOTP second factor for customers. The secret is AES-GCM encrypted; recovery codes are keyed hashes.
import type { Env } from "../../env";
import { newTotpSecret, randomBytes, verifyTotp } from "../../lib/crypto";
import { now } from "../../models/db";
import { decryptField, encryptField, keyedHash } from "../security";

export interface MfaRow {
  account_id: number;
  secret_enc: string;
  pending_secret_enc: string;
  enabled: number;
  last_step: number | null;
  recovery_hashes: string;
}

export async function getMfa(db: D1Database, accountId: number): Promise<MfaRow | null> {
  return db.prepare("SELECT * FROM customer_mfa WHERE account_id = ?").bind(accountId).first<MfaRow>();
}

export const mfaEnabled = (m: MfaRow | null): m is MfaRow => !!m && m.enabled === 1 && !!m.secret_enc;

/** Alphabet without look-alike characters (no 0/o, 1/l/i). */
const REC_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function newRecoveryCodes(n = 10): string[] {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const b = randomBytes(8);
    let s = "";
    for (let j = 0; j < 8; j++) s += REC_ALPHABET[b[j] % REC_ALPHABET.length];
    out.push(`${s.slice(0, 4)}-${s.slice(4)}`);
  }
  return out;
}

const normRecovery = (c: string) => c.toLowerCase().replace(/[^a-z0-9]/g, "");
const recoveryHash = (env: Env, publicNo: string, code: string) => keyedHash(env, "rec", `${publicNo}:${normRecovery(code)}`);

/** Starts (or restarts) setup: stores a new pending secret and returns it. The active secret, if any, is untouched. */
export async function startSetup(db: D1Database, env: Env, a: { id: number; public_no: string }): Promise<string> {
  const secret = newTotpSecret();
  const enc = await encryptField(env, "totp", a.public_no, secret);
  await db
    .prepare(
      `INSERT INTO customer_mfa (account_id, pending_secret_enc, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(account_id) DO UPDATE SET pending_secret_enc = excluded.pending_secret_enc, updated_at = excluded.updated_at`,
    )
    .bind(a.id, enc, now())
    .run();
  return secret;
}

export async function pendingSecret(env: Env, a: { public_no: string }, m: MfaRow | null): Promise<string | null> {
  if (!m || !m.pending_secret_enc) return null;
  return decryptField(env, "totp", a.public_no, m.pending_secret_enc);
}

export async function cancelSetup(db: D1Database, accountId: number): Promise<void> {
  await db.prepare("UPDATE customer_mfa SET pending_secret_enc = '', updated_at = ? WHERE account_id = ? AND enabled = 0").bind(now(), accountId).run();
}

/**
 * Confirms the pending secret with a code and turns 2FA on. Returns the 10 recovery codes (shown once) or null
 * when the code is wrong.
 */
export async function enableMfa(db: D1Database, env: Env, a: { id: number; public_no: string }, code: string): Promise<string[] | null> {
  const m = await getMfa(db, a.id);
  const secret = await pendingSecret(env, a, m);
  if (!secret || mfaEnabled(m)) return null;
  const step = await verifyTotp(secret, code, null);
  if (step == null) return null;
  const codes = newRecoveryCodes();
  const hashes = await Promise.all(codes.map((c) => recoveryHash(env, a.public_no, c)));
  const t = now();
  const r = await db
    .prepare(
      `UPDATE customer_mfa SET secret_enc = pending_secret_enc, pending_secret_enc = '', enabled = 1, last_step = ?, recovery_hashes = ?, enabled_at = ?, updated_at = ?
       WHERE account_id = ? AND enabled = 0 AND pending_secret_enc <> ''`,
    )
    .bind(step, JSON.stringify(hashes), t, t, a.id)
    .run();
  return (r.meta.changes ?? 0) > 0 ? codes : null;
}

export type SecondFactor = "totp" | "recovery" | null;

/**
 * Verifies a login/disable second factor: a TOTP code (with replay protection through last_step) or, failing that,
 * a recovery code, which is consumed. Both writes are conditional, so concurrent requests cannot reuse a factor.
 */
export async function checkSecondFactor(db: D1Database, env: Env, a: { id: number; public_no: string }, input: string, allowRecovery: boolean): Promise<SecondFactor> {
  const m = await getMfa(db, a.id);
  if (!mfaEnabled(m)) return null;
  const compact = input.replace(/\s/g, "");
  if (/^\d{6}$/.test(compact)) {
    const secret = await decryptField(env, "totp", a.public_no, m.secret_enc);
    const step = await verifyTotp(secret, compact, m.last_step);
    if (step == null) return null;
    const r = await db
      .prepare("UPDATE customer_mfa SET last_step = ? WHERE account_id = ? AND (last_step IS NULL OR last_step < ?)")
      .bind(step, a.id, step)
      .run();
    return (r.meta.changes ?? 0) > 0 ? "totp" : null;
  }
  if (!allowRecovery || normRecovery(input).length !== 8) return null;
  let hashes: string[] = [];
  try {
    const parsed: unknown = JSON.parse(m.recovery_hashes);
    if (Array.isArray(parsed)) hashes = parsed.filter((h): h is string => typeof h === "string");
  } catch {
    return null;
  }
  const h = await recoveryHash(env, a.public_no, input);
  if (!hashes.includes(h)) return null;
  const left = JSON.stringify(hashes.filter((x) => x !== h));
  const r = await db
    .prepare("UPDATE customer_mfa SET recovery_hashes = ?, updated_at = ? WHERE account_id = ? AND recovery_hashes = ?")
    .bind(left, now(), a.id, m.recovery_hashes)
    .run();
  return (r.meta.changes ?? 0) > 0 ? "recovery" : null;
}

export async function disableMfa(db: D1Database, accountId: number): Promise<void> {
  await db.prepare("DELETE FROM customer_mfa WHERE account_id = ?").bind(accountId).run();
}

export function recoveryLeft(m: MfaRow | null): number {
  try {
    const p: unknown = m ? JSON.parse(m.recovery_hashes) : [];
    return Array.isArray(p) ? p.length : 0;
  } catch {
    return 0;
  }
}
