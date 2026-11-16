// Admin users and sessions.
import { hashPassword, pbkdf2, randomToken, safeEqual, sha256Hex, toHex, randomBytes, PBKDF2_ITERATIONS } from "../lib/crypto";
import { now } from "./db";

export type Role = "superadmin" | "editor" | "member";

export interface UserRow {
  id: number;
  username: string;
  display_name: string;
  role: Role;
  password_hash: string;
  password_salt: string;
  password_iter: number;
  active: number;
  failed_attempts: number;
  locked_until: number | null;
  totp_secret: string | null;
  totp_pending: string | null;
  totp_enabled: number;
  totp_last_step: number | null;
  created_at: number;
  updated_at: number;
  last_login_at: number | null;
}

export type AdminUser = Pick<UserRow, "id" | "username" | "display_name" | "role" | "totp_enabled">;

export interface Session {
  id: string;
  user_id: number;
  csrf: string;
  stage: "mfa" | "full";
  expires_at: number;
}

export const MAX_FAILED = 5;
export const LOCK_MS = 15 * 60_000;
export const SESSION_MS = 8 * 3600_000;
export const MFA_SESSION_MS = 5 * 60_000;
export const MIN_PASSWORD = 12;
export const USERNAME_RE = /^[a-zA-Z0-9._-]{3,40}$/;

export function passwordProblem(pw: string): string | null {
  if (pw.length < MIN_PASSWORD) return `Password must be at least ${MIN_PASSWORD} characters.`;
  if (pw.length > 200) return "Password is too long.";
  return null;
}

export async function countUsers(db: D1Database): Promise<number> {
  const r = await db.prepare("SELECT COUNT(*) AS n FROM users").first<{ n: number }>();
  return r?.n ?? 0;
}

export async function findByUsername(db: D1Database, username: string) {
  return db.prepare("SELECT * FROM users WHERE username = ?").bind(username).first<UserRow>();
}

export async function findById(db: D1Database, id: number) {
  return db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first<UserRow>();
}

export async function listUsers(db: D1Database) {
  const { results } = await db.prepare("SELECT * FROM users ORDER BY role DESC, username").all<UserRow>();
  return results;
}

// A fixed dummy hash so a login for an unknown user costs the same time as a real one.
const DUMMY_SALT = "00112233445566778899aabbccddeeff";

export async function checkPassword(user: UserRow | null, password: string): Promise<boolean> {
  if (!user) {
    await pbkdf2(password, DUMMY_SALT, PBKDF2_ITERATIONS);
    return false;
  }
  const h = await pbkdf2(password, user.password_salt, user.password_iter);
  return safeEqual(h, user.password_hash);
}

export async function createUser(
  db: D1Database,
  u: { username: string; display_name: string; role: Role; password: string },
  onlyIfNoUsers = false,
): Promise<number | null> {
  const { hash, salt, iter } = await hashPassword(u.password);
  const t = now();
  const guard = onlyIfNoUsers ? " WHERE NOT EXISTS (SELECT 1 FROM users)" : "";
  const row = await db
    .prepare(
      `INSERT INTO users (username, display_name, role, password_hash, password_salt, password_iter, active, created_at, updated_at)
       SELECT ?, ?, ?, ?, ?, ?, 1, ?, ?${guard} RETURNING id`,
    )
    .bind(u.username, u.display_name, u.role, hash, salt, iter, t, t)
    .first<{ id: number }>();
  return row?.id ?? null;
}

export async function setPassword(db: D1Database, userId: number, password: string) {
  const { hash, salt, iter } = await hashPassword(password);
  await db.batch([
    db.prepare("UPDATE users SET password_hash = ?, password_salt = ?, password_iter = ?, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?")
      .bind(hash, salt, iter, now(), userId),
  ]);
}

export async function recordFailure(db: D1Database, user: UserRow) {
  const failed = user.failed_attempts + 1;
  const lock = failed >= MAX_FAILED ? now() + LOCK_MS : null;
  await db
    .prepare("UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?")
    .bind(lock ? 0 : failed, lock, user.id)
    .run();
}

export function isLocked(user: UserRow): boolean {
  return user.locked_until != null && user.locked_until > now();
}

export async function recordLogin(db: D1Database, userId: number) {
  await db.prepare("UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = ? WHERE id = ?").bind(now(), userId).run();
}

// ---------- Sessions ----------

/** Creates a session and returns the raw cookie token. Only its SHA-256 is stored. */
export async function createSession(db: D1Database, userId: number, stage: Session["stage"]): Promise<string> {
  const token = randomToken(32);
  const t = now();
  await db
    .prepare("INSERT INTO sessions (id, user_id, csrf, stage, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(await sha256Hex(token), userId, toHex(randomBytes(32)), stage, t, t + (stage === "mfa" ? MFA_SESSION_MS : SESSION_MS))
    .run();
  // Expired sessions are cleaned up on login rather than with a cron job.
  await db.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(t).run();
  return token;
}

export async function getSession(db: D1Database, token: string | undefined) {
  if (!token || token.length > 100) return null;
  const row = await db
    .prepare(
      `SELECT s.id, s.user_id, s.csrf, s.stage, s.expires_at, u.username, u.display_name, u.role, u.totp_enabled
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ? AND u.active = 1`,
    )
    .bind(await sha256Hex(token), now())
    .first<Session & AdminUser & { user_id: number }>();
  if (!row) return null;
  const session: Session = { id: row.id, user_id: row.user_id, csrf: row.csrf, stage: row.stage, expires_at: row.expires_at };
  const user: AdminUser = { id: row.user_id, username: row.username, display_name: row.display_name, role: row.role, totp_enabled: row.totp_enabled };
  return { session, user };
}

export async function deleteSessionByToken(db: D1Database, token: string | undefined) {
  if (!token || token.length > 100) return;
  await db.prepare("DELETE FROM sessions WHERE id = ?").bind(await sha256Hex(token)).run();
}

export async function deleteSessionById(db: D1Database, id: string) {
  await db.prepare("DELETE FROM sessions WHERE id = ?").bind(id).run();
}

export async function deleteUserSessions(db: D1Database, userId: number, exceptId?: string) {
  if (exceptId) await db.prepare("DELETE FROM sessions WHERE user_id = ? AND id != ?").bind(userId, exceptId).run();
  else await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId).run();
}

export async function activeSuperadmins(db: D1Database): Promise<number> {
  const r = await db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'superadmin' AND active = 1").first<{ n: number }>();
  return r?.n ?? 0;
}
