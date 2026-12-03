// Customer-module security helpers: cookies, CSRF, safe redirects, auth guards, field encryption.
// Admin and customer authentication stay completely separate (own tables, own cookies, own middleware).
import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Env, Vars } from "../env";
import { randomBytes, randomToken, safeEqual, toHex } from "../lib/crypto";
import { loadSession, touchSession, type CustomerAccount, type CustomerSession } from "./model/sessions";
import { errorPage } from "./views/errors";

/** Variables the customer router adds to the Hono context (admin variables stay untouched). */
export interface CVars {
  rid: string;
  cs: CustomerSession;
  acct: CustomerAccount;
  body: Record<string, string>;
}
export type CEnv = { Bindings: Env; Variables: Vars & CVars };
export type CCtx = Context<CEnv>;

// ---------- cookies ----------
export const SID = "bl_csid"; // sent as __Host-bl_csid
export const PRE = "bl_cpre"; // pre-login CSRF double-submit cookie
export const PEND = "bl_cpend"; // "check your email" state after registration
const SESSION_COOKIE_S = 30 * 86_400;

// SameSite=Lax (not Strict): a customer coming back from an email link or, later, from the payment provider must
// stay logged in on that GET navigation. All POSTs are protected by CSRF tokens and sameOrigin().
const cookieOpts = (maxAge: number) => ({ httpOnly: true, secure: true, sameSite: "Lax" as const, path: "/", maxAge, prefix: "host" as const });

export const LI = "bl_li"; // non-sensitive "a customer session exists" hint, read by public/assets/customer-nav.js
export const TFA_X = "bl_c2fa"; // sent as __Host-bl_c2fa: the session (public id) whose 2FA reminder was dismissed

export function setSessionCookie(c: CCtx, token: string, stage: "mfa" | "full"): void {
  setCookie(c, SID, token, cookieOpts(stage === "full" ? SESSION_COOKIE_S : 300));
  // The header hint is set only for a full session, with the same lifetime. It is NOT HttpOnly (the page script reads
  // it) and grants nothing: every /account request still needs the real session cookie.
  if (stage === "full") setCookie(c, LI, "1", { secure: true, sameSite: "Lax", path: "/", maxAge: SESSION_COOKIE_S });
}
export function clearSessionCookie(c: CCtx): void {
  deleteCookie(c, SID, { path: "/", secure: true, prefix: "host" });
  clearLoggedInHint(c);
}
export function clearLoggedInHint(c: CCtx): void {
  deleteCookie(c, LI, { path: "/", secure: true });
}

// ---------- request origin ----------
/** Origin to use in links inside emails: the request's own origin if it is one of our hosts, else SITE_URL. */
export function siteOrigin(c: CCtx): string {
  const u = new URL(c.req.url);
  const canonical = new URL(c.env.SITE_URL);
  const preview = (c.env.PREVIEW_HOST || "").trim();
  const known = u.host === canonical.host || (preview !== "" && u.host === preview) || u.hostname === "localhost" || u.hostname === "127.0.0.1";
  return known ? u.origin : canonical.origin;
}

// ---------- safe redirect ----------
/** Only same-site paths under /account or /cart are accepted; anything else falls back. */
export function safeNext(raw: unknown, fallback = "/account"): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 300) return fallback;
  if (!/^\/(?:account|cart)(?:[/?][A-Za-z0-9._~!$&'()*+,;=:@%/?-]*)?$/.test(raw)) return fallback;
  if (raw.includes("//") || raw.includes("..")) return fallback;
  return raw;
}

// ---------- form body ----------
/** Parsed form fields as strings (files and repeated fields are ignored/first value). Cached per request. */
export async function getBody(c: CCtx): Promise<Record<string, string>> {
  const cached = c.get("body");
  if (cached) return cached;
  const out: Record<string, string> = {};
  try {
    const raw = await c.req.parseBody();
    for (const [k, v] of Object.entries(raw)) {
      const s = Array.isArray(v) ? v[0] : v;
      if (typeof s === "string") out[k] = s;
    }
  } catch {
    // not a form body: treated as empty, every CSRF check then fails
  }
  c.set("body", out);
  return out;
}

// ---------- CSRF ----------
/** Pre-login CSRF token (double-submit cookie). Created on first use. */
export function preToken(c: CCtx): string {
  let tok = getCookie(c, PRE, "host");
  if (!tok || tok.length !== 43) {
    tok = randomToken(32);
    setCookie(c, PRE, tok, cookieOpts(3600));
  }
  return tok;
}

export async function preCsrfOk(c: CCtx): Promise<boolean> {
  const cookie = getCookie(c, PRE, "host");
  const sent = (await getBody(c))._csrf;
  return !!cookie && typeof sent === "string" && sent.length > 0 && (await safeEqual(cookie, sent));
}

export async function sessionCsrfOk(c: CCtx, csrf: string): Promise<boolean> {
  const sent = (await getBody(c))._csrf;
  return typeof sent === "string" && sent.length > 0 && (await safeEqual(sent, csrf));
}

// ---------- auth guards ----------
const here = (c: CCtx) => {
  const u = new URL(c.req.url);
  return u.pathname + u.search;
};

/** Requires a fully authenticated customer session. Checks the per-session CSRF token on every POST. */
export const requireCustomer: MiddlewareHandler<CEnv> = async (c, next) => {
  const token = getCookie(c, SID, "host");
  const found = await loadSession(c.env.DB, token);
  const isGet = c.req.method === "GET";
  if (found && found.session.stage === "mfa") return c.redirect("/account/login/2fa", 303);
  if (!found) {
    if (token) clearSessionCookie(c);
    const q = new URLSearchParams();
    if (token) q.set("m", "expired");
    if (isGet) {
      const next = safeNext(here(c), "");
      if (next) q.set("next", next);
    }
    return c.redirect(`/account/login${q.size ? `?${q}` : ""}`, 303);
  }
  c.set("cs", found.session);
  c.set("acct", found.account);
  c.set("lang", found.account.lang);
  if (!isGet && !(await sessionCsrfOk(c, found.session.csrf))) return errorPage(c, 403, "form");
  await touchSession(c.env.DB, found.session);
  await next();
};

/** Place after requireCustomer: ordering, uploads and messages need a verified email. */
export const requireVerified: MiddlewareHandler<CEnv> = async (c, next) => {
  if (!c.get("acct").verified) return c.redirect("/account/verify?needed=1", 303);
  await next();
};

// ---------- field encryption (AES-GCM) and keyed hashes ----------
const enc = new TextEncoder();
const dec = new TextDecoder();

interface Keys { enc: CryptoKey; mac: CryptoKey }
const keyCache = new Map<string, Promise<Keys>>();

function b64decode(s: string): Uint8Array {
  const bin = atob(s.trim().replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const b64url = (b: Uint8Array) => {
  let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export { dataKeyOk } from "./config";

function keysFor(env: Env): Promise<Keys> {
  const master = env.CUSTOMER_DATA_KEY || "";
  let p = keyCache.get(master);
  if (!p) {
    p = (async () => {
      const raw = b64decode(master);
      if (raw.length !== 32) throw new Error("CUSTOMER_DATA_KEY must be 32 bytes (base64)");
      const root = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const [e, m] = await Promise.all([crypto.subtle.sign("HMAC", root, enc.encode("bl-customer/enc/v1")), crypto.subtle.sign("HMAC", root, enc.encode("bl-customer/mac/v1"))]);
      return {
        enc: await crypto.subtle.importKey("raw", e, "AES-GCM", false, ["encrypt", "decrypt"]),
        mac: await crypto.subtle.importKey("raw", m, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]),
      };
    })();
    p.catch(() => keyCache.delete(master));
    keyCache.set(master, p);
  }
  return p;
}

/**
 * Encrypts a field. `purpose` and the account's public_no are bound as AAD, so a ciphertext cannot be moved to
 * another column or another account. Format: v1.<iv>.<ciphertext> (base64url).
 */
export async function encryptField(env: Env, purpose: string, publicNo: string, plain: string): Promise<string> {
  const k = await keysFor(env);
  const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(`${purpose}|${publicNo}`) }, k.enc, enc.encode(plain));
  return `v1.${b64url(iv)}.${b64url(new Uint8Array(ct))}`;
}

export async function decryptField(env: Env, purpose: string, publicNo: string, stored: string): Promise<string> {
  const m = /^v1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(stored);
  if (!m) throw new Error("Unrecognised encrypted field format");
  const k = await keysFor(env);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64decode(m[1]), additionalData: enc.encode(`${purpose}|${publicNo}`) }, k.enc, b64decode(m[2]));
  return dec.decode(pt);
}

/** HMAC-SHA256 (hex) keyed by CUSTOMER_DATA_KEY: for 6-digit codes, recovery codes and IP hashes. */
export async function keyedHash(env: Env, label: string, value: string): Promise<string> {
  const k = await keysFor(env);
  return toHex(await crypto.subtle.sign("HMAC", k.mac, enc.encode(`${label}:${value}`)));
}

// ---------- "check your email" state after registration ----------
const PEND_TTL_S = 3600;

/** Signed cookie carrying only the email address typed at registration (same for new and existing accounts). */
export async function setPending(c: CCtx, email: string): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + PEND_TTL_S;
  const body = `${b64url(enc.encode(email))}.${exp}`;
  setCookie(c, PEND, `${body}.${await keyedHash(c.env, "pend", body)}`, cookieOpts(PEND_TTL_S));
}

export async function readPending(c: CCtx): Promise<string | null> {
  const v = getCookie(c, PEND, "host");
  if (!v || v.length > 400) return null;
  const m = /^([A-Za-z0-9_-]+)\.(\d{10})\.([0-9a-f]{64})$/.exec(v);
  if (!m || Number(m[2]) < Date.now() / 1000) return null;
  if (!(await safeEqual(m[3], await keyedHash(c.env, "pend", `${m[1]}.${m[2]}`)))) return null;
  try {
    return dec.decode(b64decode(m[1]));
  } catch {
    return null;
  }
}

export function clearPending(c: CCtx): void {
  deleteCookie(c, PEND, { path: "/", secure: true, prefix: "host" });
}

// ---------- password-reset token cookie ----------
// The emailed reset link carries the token in the URL once; the server moves it into a 10-minute __Host- cookie and
// redirects to a clean URL, so the token does not stay in the address bar, history or Referer-less logs of later requests.
const RST = "bl_crst";
export const setResetCookie = (c: CCtx, token: string) => setCookie(c, RST, token, cookieOpts(600));
export const readResetCookie = (c: CCtx): string => {
  const v = getCookie(c, RST, "host");
  return v && /^[A-Za-z0-9_-]{43}$/.test(v) ? v : "";
};
export const clearResetCookie = (c: CCtx) => deleteCookie(c, RST, { path: "/", secure: true, prefix: "host" });

// ---------- email-verification link token cookie (same idea as the reset token) ----------
const VFY = "bl_cvfy";
export const setVerifyCookie = (c: CCtx, token: string) => setCookie(c, VFY, token, cookieOpts(600));
export const readVerifyCookie = (c: CCtx): string => {
  const v = getCookie(c, VFY, "host");
  return v && /^[A-Za-z0-9_-]{43}$/.test(v) ? v : "";
};
export const clearVerifyCookie = (c: CCtx) => deleteCookie(c, VFY, { path: "/", secure: true, prefix: "host" });

// ---------- 2FA reminder banner dismissal ----------
/** Hides the reminder for THIS session only: the cookie holds the session's public handle, so a new login shows it again. */
export function dismissTfaReminder(c: CCtx, sessionPublicId: string): void {
  setCookie(c, TFA_X, sessionPublicId, cookieOpts(SESSION_COOKIE_S));
}
export function tfaReminderDismissed(c: CCtx, sessionPublicId: string): boolean {
  return getCookie(c, TFA_X, "host") === sessionPublicId;
}

export function clearPre(c: CCtx): void {
  deleteCookie(c, PRE, { path: "/", secure: true, prefix: "host" });
}
