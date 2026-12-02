// Customer accounts, profiles, consents and the disposable-email blocklist.
// Every function that touches customer data takes the account id (or the account's own unique email).
import type { Env } from "../../env";
import type { Lang } from "../../i18n/strings";
import { hashPassword, pbkdf2, safeEqual, PBKDF2_ITERATIONS } from "../../lib/crypto";
import { now } from "../../models/db";
import { decryptField, encryptField } from "../security";

export const MAX_FAILED = 5;
export const LOCK_MS = 15 * 60_000;
/**
 * Account-wide failure threshold. With Turnstile configured, a locked account still accepts the right password
 * together with a fresh Turnstile pass, so the lock can stay at 5. Without Turnstile the 5-failure lock is applied per
 * (account, IP) pair instead (model/lockout.ts) and this global, all-IP lock only triggers at a much higher count.
 */
export const MAX_FAILED_GLOBAL_NO_CAPTCHA = 25;
export const globalMaxFailed = (captchaOn: boolean) => (captchaOn ? MAX_FAILED : MAX_FAILED_GLOBAL_NO_CAPTCHA);

export interface AccountRow {
  id: number;
  public_no: string;
  email: string;
  password_hash: string;
  password_salt: string;
  password_iter: number;
  account_type: "individual" | "company";
  lang: Lang;
  status: "active" | "deleted";
  email_verified_at: number | null;
  failed_attempts: number;
  first_failed_at: number | null;
  locked_until: number | null;
  last_login_at: number | null;
  password_changed_at: number | null;
  created_at: number;
}

export interface ProfileRow {
  account_id: number;
  full_name: string;
  company_name: string;
  contact_person: string;
  country: string;
  phone_enc: string;
  address_enc: string;
  tax_id_enc: string;
}

export const normalizeEmail = (s: string) => s.trim().toLowerCase();

export async function findByEmail(db: D1Database, email: string): Promise<AccountRow | null> {
  return db.prepare("SELECT * FROM customer_accounts WHERE email = ? AND status = 'active'").bind(normalizeEmail(email)).first<AccountRow>();
}

export async function findById(db: D1Database, id: number): Promise<AccountRow | null> {
  return db.prepare("SELECT * FROM customer_accounts WHERE id = ? AND status = 'active'").bind(id).first<AccountRow>();
}

export async function getProfile(db: D1Database, accountId: number): Promise<ProfileRow | null> {
  return db.prepare("SELECT * FROM customer_profiles WHERE account_id = ?").bind(accountId).first<ProfileRow>();
}

/** Name used in emails: full name (individual) or contact person (company). */
export function displayNameOf(a: Pick<AccountRow, "account_type" | "email">, p: Pick<ProfileRow, "full_name" | "contact_person"> | null): string {
  const n = a.account_type === "company" ? p?.contact_person || p?.full_name : p?.full_name || p?.contact_person;
  return n || a.email.split("@")[0];
}

// ---------- passwords ----------

/** Checks a password. For an unknown account a dummy PBKDF2 runs, so timing does not reveal which emails exist. */
export async function checkPassword(account: AccountRow | null, password: string): Promise<boolean> {
  if (!account || !account.password_hash) {
    await pbkdf2(password, "00112233445566778899aabbccddeeff", PBKDF2_ITERATIONS);
    return false;
  }
  return safeEqual(await pbkdf2(password, account.password_salt, account.password_iter), account.password_hash);
}

export async function setPassword(db: D1Database, accountId: number, password: string): Promise<void> {
  const { hash, salt, iter } = await hashPassword(password);
  const t = now();
  await db
    .prepare(
      `UPDATE customer_accounts SET password_hash = ?, password_salt = ?, password_iter = ?, password_changed_at = ?,
              failed_attempts = 0, first_failed_at = NULL, locked_until = NULL, updated_at = ? WHERE id = ?`,
    )
    .bind(hash, salt, iter, t, t, accountId)
    .run();
}

// ---------- lockout ----------

export function isLocked(a: Pick<AccountRow, "locked_until">): boolean {
  return a.locked_until != null && a.locked_until > now();
}

/**
 * Counts one password attempt BEFORE the password is compared (count-first, atomic), in a window that starts at the
 * first attempt and ends after LOCK_MS. The same semantics as the counter for emails without an account
 * (model/lockout.ts, bucket cl_fail). A correct login resets it (recordLogin); an attempt over the limit is refused
 * without being evaluated. accountId 0 is a no-op (used to keep unknown emails on the same code path).
 */
export async function reserveAttempt(db: D1Database, accountId: number): Promise<{ count: number; windowStart: number }> {
  const t = now();
  const fresh = "(first_failed_at IS NULL OR first_failed_at <= ?1)";
  const row = await db
    .prepare(
      `UPDATE customer_accounts SET
         failed_attempts = CASE WHEN ${fresh} THEN 1 ELSE failed_attempts + 1 END,
         first_failed_at = CASE WHEN ${fresh} THEN ?2 ELSE first_failed_at END
       WHERE id = ?3 RETURNING failed_attempts, first_failed_at`,
    )
    .bind(t - LOCK_MS, t, accountId)
    .first<{ failed_attempts: number; first_failed_at: number }>();
  return { count: row?.failed_attempts ?? 0, windowStart: row?.first_failed_at ?? t };
}

/** Gives back one reserved attempt after a CORRECT password that still has to pass 2FA (a legitimate step, not a guess). */
export async function refundAttempt(db: D1Database, accountId: number): Promise<void> {
  await db.prepare("UPDATE customer_accounts SET failed_attempts = MAX(failed_attempts - 1, 0) WHERE id = ?").bind(accountId).run();
}

/** Marks the account locked until `until` (shown on the lock screen; the counters themselves enforce the limit). */
export async function lockAccount(db: D1Database, accountId: number, until: number): Promise<void> {
  await db.prepare("UPDATE customer_accounts SET locked_until = ? WHERE id = ?").bind(until, accountId).run();
}

export async function recordLogin(db: D1Database, accountId: number): Promise<void> {
  await db.prepare("UPDATE customer_accounts SET failed_attempts = 0, first_failed_at = NULL, locked_until = NULL, last_login_at = ? WHERE id = ?").bind(now(), accountId).run();
}

// ---------- registration ----------

export interface NewAccountInput {
  publicNo: string;
  email: string;
  password: string;
  accountType: "individual" | "company";
  lang: Lang;
  fullName: string;
  companyName: string;
  contactPerson: string;
  country: string;
  taxId: string;
  consentVersion: string;
  ipHash: string;
  linkHash: string;
  codeHash: string;
  linkExpiresAt: number;
  codeExpiresAt: number;
}

/** Creates the account, profile, consents and both verification tokens in one atomic batch. Throws on a duplicate email. */
export async function createAccount(db: D1Database, env: Env, n: NewAccountInput): Promise<void> {
  const { hash, salt, iter } = await hashPassword(n.password);
  const t = now();
  const taxEnc = n.taxId ? await encryptField(env, "tax_id", n.publicNo, n.taxId) : "";
  const acct = "(SELECT id FROM customer_accounts WHERE public_no = ?)";
  await db.batch([
    db
      .prepare(
        `INSERT INTO customer_accounts (public_no, email, password_hash, password_salt, password_iter, password_changed_at, account_type, lang, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      )
      .bind(n.publicNo, normalizeEmail(n.email), hash, salt, iter, t, n.accountType, n.lang, t, t),
    db
      .prepare(
        `INSERT INTO customer_profiles (account_id, full_name, company_name, contact_person, country, tax_id_enc, updated_at)
         VALUES (${acct}, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(n.publicNo, n.fullName, n.companyName, n.contactPerson, n.country, taxEnc, t),
    db
      .prepare(`INSERT INTO consents (account_id, document, version, context, ip_hash, created_at) VALUES (${acct}, 'terms', ?, 'registration', ?, ?)`)
      .bind(n.publicNo, n.consentVersion, n.ipHash, t),
    db
      .prepare(`INSERT INTO consents (account_id, document, version, context, ip_hash, created_at) VALUES (${acct}, 'privacy', ?, 'registration', ?, ?)`)
      .bind(n.publicNo, n.consentVersion, n.ipHash, t),
    db
      .prepare(`INSERT INTO customer_tokens (account_id, purpose, token_hash, created_at, expires_at) VALUES (${acct}, 'verify_link', ?, ?, ?)`)
      .bind(n.publicNo, n.linkHash, t, n.linkExpiresAt),
    db
      .prepare(`INSERT INTO customer_tokens (account_id, purpose, token_hash, created_at, expires_at) VALUES (${acct}, 'verify_code', ?, ?, ?)`)
      .bind(n.publicNo, n.codeHash, t, n.codeExpiresAt),
  ]);
}

export function isDuplicateError(e: unknown): boolean {
  return e instanceof Error && /UNIQUE constraint failed/i.test(e.message);
}

export async function markVerified(db: D1Database, accountId: number): Promise<void> {
  const t = now();
  await db.batch([
    db.prepare("UPDATE customer_accounts SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?").bind(t, t, accountId),
    db.prepare("UPDATE customer_tokens SET used_at = ? WHERE account_id = ? AND purpose IN ('verify_link', 'verify_code') AND used_at IS NULL").bind(t, accountId),
  ]);
}

// ---------- profile ----------

export interface ProfileView {
  fullName: string;
  companyName: string;
  contactPerson: string;
  country: string;
  phone: string;
  taxId: string;
}

export async function readProfile(db: D1Database, env: Env, a: Pick<AccountRow, "id" | "public_no">): Promise<ProfileView> {
  const p = await getProfile(db, a.id);
  return {
    fullName: p?.full_name ?? "",
    companyName: p?.company_name ?? "",
    contactPerson: p?.contact_person ?? "",
    country: p?.country ?? "",
    phone: p?.phone_enc ? await decryptField(env, "phone", a.public_no, p.phone_enc) : "",
    taxId: p?.tax_id_enc ? await decryptField(env, "tax_id", a.public_no, p.tax_id_enc) : "",
  };
}

export async function saveProfile(db: D1Database, env: Env, a: Pick<AccountRow, "id" | "public_no">, v: ProfileView, lang: Lang): Promise<void> {
  const t = now();
  const phoneEnc = v.phone ? await encryptField(env, "phone", a.public_no, v.phone) : "";
  const taxEnc = v.taxId ? await encryptField(env, "tax_id", a.public_no, v.taxId) : "";
  await db.batch([
    db
      .prepare("UPDATE customer_profiles SET full_name = ?, company_name = ?, contact_person = ?, country = ?, phone_enc = ?, tax_id_enc = ?, updated_at = ? WHERE account_id = ?")
      .bind(v.fullName, v.companyName, v.contactPerson, v.country, phoneEnc, taxEnc, t, a.id),
    db.prepare("UPDATE customer_accounts SET lang = ?, updated_at = ? WHERE id = ?").bind(lang, t, a.id),
  ]);
}

export async function setLang(db: D1Database, accountId: number, lang: Lang): Promise<void> {
  await db.prepare("UPDATE customer_accounts SET lang = ?, updated_at = ? WHERE id = ?").bind(lang, now(), accountId).run();
}

// ---------- deletion ----------

/**
 * Deletes the account's personal data. The account row stays (anonymised) so financial records keep a valid
 * reference; consents are kept as legal evidence (they contain no contact data).
 */
export async function anonymizeAccount(db: D1Database, a: Pick<AccountRow, "id" | "public_no">): Promise<void> {
  const t = now();
  await db.batch([
    db.prepare("DELETE FROM customer_sessions WHERE account_id = ?").bind(a.id),
    db.prepare("DELETE FROM customer_tokens WHERE account_id = ?").bind(a.id),
    db.prepare("DELETE FROM customer_mfa WHERE account_id = ?").bind(a.id),
    db
      .prepare("UPDATE customer_profiles SET full_name = '', company_name = '', contact_person = '', country = '', phone_enc = '', address_enc = '', tax_id_enc = '', updated_at = ? WHERE account_id = ?")
      .bind(t, a.id),
    db
      .prepare(
        `UPDATE customer_accounts SET email = ?, password_hash = '', password_salt = '', password_iter = 0, status = 'deleted',
                email_verified_at = NULL, failed_attempts = 0, locked_until = NULL, deleted_at = ?, updated_at = ? WHERE id = ?`,
      )
      .bind(`deleted-${a.public_no}@deleted.invalid`, t, t, a.id),
  ]);
}

// ---------- disposable-email blocklist ----------

/** True when the domain, or any parent domain below the TLD (a.b.example.com -> b.example.com, example.com), is blocklisted. */
export async function isDisposableDomain(db: D1Database, domain: string): Promise<boolean> {
  const labels = domain.toLowerCase().split(".").filter(Boolean);
  const candidates: string[] = [];
  for (let i = 0; i < labels.length - 1; i++) candidates.push(labels.slice(i).join("."));
  if (candidates.length === 0) return false;
  const marks = candidates.map(() => "?").join(",");
  const row = await db.prepare(`SELECT 1 AS hit FROM email_domain_blocklist WHERE domain IN (${marks}) LIMIT 1`).bind(...candidates).first();
  return row != null;
}
