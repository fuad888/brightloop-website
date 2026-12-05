// Customer sessions. Only the SHA-256 of the cookie token is stored. Absolute lifetime: 30 days.
import { randomBytes, randomToken, sha256Hex, toHex } from "../../lib/crypto";
import { now } from "../../models/db";
import type { Lang } from "../../i18n/strings";

export const SESSION_MS = 30 * 86_400_000;
export const MFA_SESSION_MS = 5 * 60_000;
/** last_seen_at is written at most this often, to keep D1 writes low. */
const TOUCH_EVERY_MS = 5 * 60_000;

export interface CustomerSession {
  id: string;
  publicId: string;
  csrf: string;
  stage: "mfa" | "full";
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
}

export interface CustomerAccount {
  id: number;
  publicNo: string;
  email: string;
  lang: Lang;
  accountType: "individual" | "company";
  verified: boolean;
  /** Name for greetings and emails: full name (individual) or contact person (company). */
  displayName: string;
}

/** Browser + OS summary for the sessions list. No raw user-agent is stored. */
export function summarizeUa(ua: string | undefined | null): string {
  const s = ua || "";
  let browser = "";
  if (/Edg(e|A|iOS)?\//.test(s)) browser = "Edge";
  else if (/OPR\/|Opera/.test(s)) browser = "Opera";
  else if (/Firefox\/|FxiOS\//.test(s)) browser = "Firefox";
  else if (/Chrome\/|CriOS\//.test(s)) browser = "Chrome";
  else if (/Safari\//.test(s)) browser = "Safari";
  let os = "";
  if (/iPhone/.test(s)) os = "iPhone";
  else if (/iPad/.test(s)) os = "iPad";
  else if (/Android/.test(s)) os = "Android";
  else if (/Windows/.test(s)) os = "Windows";
  else if (/Mac OS X|Macintosh/.test(s)) os = "macOS";
  else if (/Linux|X11/.test(s)) os = "Linux";
  return [browser, os].filter(Boolean).join(" · ");
}

/** Creates a session and returns the raw cookie token (shown to the browser once; only its hash is stored). */
export async function createSession(
  db: D1Database,
  accountId: number,
  stage: CustomerSession["stage"],
  ua: string | undefined | null,
): Promise<{ token: string; csrf: string; publicId: string }> {
  const token = randomToken(32);
  const csrf = toHex(randomBytes(32));
  const publicId = toHex(randomBytes(8));
  const t = now();
  await db
    .prepare(
      `INSERT INTO customer_sessions (id, public_id, account_id, csrf, stage, ua_summary, created_at, last_seen_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(await sha256Hex(token), publicId, accountId, csrf, stage, summarizeUa(ua).slice(0, 80), t, t, t + (stage === "mfa" ? MFA_SESSION_MS : SESSION_MS))
    .run();
  // Expired sessions are cleaned up opportunistically (a cron job takes over at launch, stage H1).
  if (Math.random() < 0.05) await db.prepare("DELETE FROM customer_sessions WHERE expires_at < ?").bind(t).run();
  return { token, csrf, publicId };
}

interface SessionJoin {
  s_id: string; public_id: string; csrf: string; stage: "mfa" | "full"; created_at: number; last_seen_at: number; expires_at: number;
  a_id: number; public_no: string; email: string; lang: Lang; account_type: "individual" | "company"; email_verified_at: number | null;
  full_name: string | null; contact_person: string | null;
}

export async function loadSession(db: D1Database, token: string | undefined): Promise<{ session: CustomerSession; account: CustomerAccount } | null> {
  if (!token || token.length > 100) return null;
  const r = await db
    .prepare(
      `SELECT s.id AS s_id, s.public_id, s.csrf, s.stage, s.created_at, s.last_seen_at, s.expires_at,
              a.id AS a_id, a.public_no, a.email, a.lang, a.account_type, a.email_verified_at,
              p.full_name, p.contact_person
         FROM customer_sessions s
         JOIN customer_accounts a ON a.id = s.account_id
         LEFT JOIN customer_profiles p ON p.account_id = a.id
        WHERE s.id = ? AND s.expires_at > ? AND a.status = 'active'`,
    )
    .bind(await sha256Hex(token), now())
    .first<SessionJoin>();
  if (!r) return null;
  const name = (r.account_type === "company" ? r.contact_person : r.full_name) || r.full_name || r.contact_person || r.email.split("@")[0];
  return {
    session: { id: r.s_id, publicId: r.public_id, csrf: r.csrf, stage: r.stage, createdAt: r.created_at, lastSeenAt: r.last_seen_at, expiresAt: r.expires_at },
    account: { id: r.a_id, publicNo: r.public_no, email: r.email, lang: r.lang, accountType: r.account_type, verified: r.email_verified_at != null, displayName: name },
  };
}

/** Updates last_seen_at at most every few minutes. */
export async function touchSession(db: D1Database, s: CustomerSession): Promise<void> {
  const t = now();
  if (t - s.lastSeenAt < TOUCH_EVERY_MS) return;
  await db.prepare("UPDATE customer_sessions SET last_seen_at = ? WHERE id = ?").bind(t, s.id).run();
}

export async function deleteSessionByToken(db: D1Database, token: string | undefined): Promise<void> {
  if (!token || token.length > 100) return;
  await db.prepare("DELETE FROM customer_sessions WHERE id = ?").bind(await sha256Hex(token)).run();
}

/** Signs an account out everywhere, optionally keeping one session. */
export async function deleteAccountSessions(db: D1Database, accountId: number, exceptId?: string): Promise<void> {
  if (exceptId) await db.prepare("DELETE FROM customer_sessions WHERE account_id = ? AND id != ?").bind(accountId, exceptId).run();
  else await db.prepare("DELETE FROM customer_sessions WHERE account_id = ?").bind(accountId).run();
}

export interface SessionListItem { publicId: string; ua: string; createdAt: number; lastSeenAt: number; current: boolean }

export async function listSessions(db: D1Database, accountId: number, currentId: string): Promise<SessionListItem[]> {
  const { results } = await db
    .prepare("SELECT id, public_id, ua_summary, created_at, last_seen_at FROM customer_sessions WHERE account_id = ? AND stage = 'full' AND expires_at > ? ORDER BY last_seen_at DESC")
    .bind(accountId, now())
    .all<{ id: string; public_id: string; ua_summary: string; created_at: number; last_seen_at: number }>();
  return results.map((r) => ({ publicId: r.public_id, ua: r.ua_summary, createdAt: r.created_at, lastSeenAt: r.last_seen_at, current: r.id === currentId }));
}

/** Revokes one of the account's own sessions by its public handle. Returns false when it is not this account's. */
export async function revokeSession(db: D1Database, accountId: number, publicId: string, exceptId: string): Promise<boolean> {
  const r = await db
    .prepare("DELETE FROM customer_sessions WHERE account_id = ? AND public_id = ? AND id != ?")
    .bind(accountId, publicId, exceptId)
    .run();
  return (r.meta.changes ?? 0) > 0;
}
