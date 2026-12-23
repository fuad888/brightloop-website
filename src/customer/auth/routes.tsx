/** @jsxImportSource hono/jsx */
// Customer authentication: registration, email verification, login (+2FA step), logout, password reset, language.
// Separate from the admin login (own tables, own cookie, own middleware). No account enumeration: registration and
// reset answer the same way whether or not the email already has an account.
import { Hono } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { isLang, type Lang } from "../../i18n/strings";
import { hashPassword, randomBytes, sha256Hex } from "../../lib/crypto";
import { clientIp } from "../../lib/security";
import { turnstileSiteKey, verifyTurnstile } from "../../lib/turnstile";
import { isEmail, oneLine } from "../../lib/validate";
import { mergeAfterLogin } from "../commerce/cart";
import { commerceReady } from "../commerce/ready";
import { clear, hit } from "../../models/ratelimit";
import { HOUR_MS, newPasswordProblem, page, passwordRulesOk, plainName } from "../common";
import { ct } from "../i18n";
import {
  checkPassword, createAccount, displayNameOf, findByEmail, findById, getProfile, globalMaxFailed, isDisposableDomain, isDuplicateError, isLocked,
  LOCK_MS, MAX_FAILED, lockAccount, markVerified, normalizeEmail, recordLogin, refundAttempt, reserveAttempt, setPassword,
} from "../model/accounts";
import { MFA_MAX_FAILURES, bump, mfaAttempt, mfaClear, mfaState, resetCounter } from "../model/lockout";
import { checkSecondFactor, disableMfa, getMfa, mfaEnabled } from "../model/mfa";
import { createSession, deleteAccountSessions, deleteSessionByToken, loadSession } from "../model/sessions";
import { MAX_CODE_ATTEMPTS, VERIFY_CODE_MS, VERIFY_LINK_MS, checkVerifyCode, codeHash, consumeLink, issueReset, issueVerification, newCode, newLinkToken, peekLink } from "../model/tokens";
import { checkMx, isPwnedPassword } from "../netchecks";
import { customerAudit } from "../audit";
import { notify } from "../notifications/store";
import { flushSoon, sendMail } from "../notifications/outbox";
import type { EmailKind } from "../notifications/templates";
import {
  SID, clearLoggedInHint, clearPending, clearPre, clearResetCookie, clearSessionCookie, clearVerifyCookie, readResetCookie, readVerifyCookie, setResetCookie, setVerifyCookie, getBody, keyedHash, preCsrfOk, preToken, readPending, safeNext,
  sessionCsrfOk, setPending, setSessionCookie, siteOrigin, type CCtx, type CEnv,
} from "../security";
import { ConfirmEmailPage, ForgotPage, LinkInvalidPage, LoginPage, MfaPage, RegisterPage, ResetPage, VerifyPage, type RegisterValues } from "../views/auth";
import { errorPage } from "../views/errors";

export const authRoutes = new Hono<CEnv>();

/** Moves the browser's anonymous cart into the account cart. A cart problem (or migration 0011 not applied yet) never blocks a login. */
async function mergeCartSafely(c: CCtx, accountId: number): Promise<void> {
  try {
    if (await commerceReady(c.env.DB)) await mergeAfterLogin(c, accountId);
  } catch (e) {
    console.error("cart merge failed", e instanceof Error ? e.message.slice(0, 120) : "error");
  }
}

const TERMS_VERSION = "2026-12-23";
const NO_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const COUNTRIES = new Set(["AZ", "DE", "OTHER"]);
const LOGIN_IP_WINDOW_MS = 10 * 60_000;
const LOGIN_IP_LIMIT = 20;

function newPublicNo(): string {
  const b = randomBytes(10);
  let s = "";
  for (let i = 0; i < b.length; i++) s += NO_ALPHABET[b[i] % NO_ALPHABET.length];
  return `CU-${s}`;
}

const captchaOk = async (c: CCtx, body: Record<string, string>, action: string) => {
  if (!turnstileSiteKey(c.env)) return true;
  // CUSTOMER_NET_CHECKS=mock is the local-testing switch (the module refuses to run with it on a non-local host).
  if (c.env.CUSTOMER_NET_CHECKS === "mock") return body["cf-turnstile-response"] === "mock-pass";
  return verifyTurnstile(c.env, body["cf-turnstile-response"], clientIp(c.req.raw), action);
};

const sessionOf = async (c: CCtx) => loadSession(c.env.DB, getCookie(c, SID, "host"));

function sendAccountEmail(c: CCtx, kind: EmailKind, to: string, lang: Lang, vars: { name?: string; code?: string; verifyToken?: string; resetToken?: string; others?: boolean; accountId?: number } = {}) {
  const { accountId, ...rest } = vars;
  sendMail(c, c.env, kind, to, { lang, origin: siteOrigin(c), ...rest }, { accountId });
}

const pathOf = (c: CCtx) => new URL(c.req.url).pathname;

// ---------- register ----------

function emptyValues(lang: Lang): RegisterValues {
  return { type: "individual", name: "", company: "", country: "AZ", voen: "", contact: "", email: "", lang, agree: false };
}

authRoutes.get("/register", async (c) => {
  const s = await sessionOf(c);
  if (s?.session.stage === "full") return c.redirect("/account", 303);
  const lang = c.get("lang");
  return page(c, <RegisterPage lang={lang} csrf={preToken(c)} turnstile={turnstileSiteKey(c.env)} path={pathOf(c)} values={emptyValues(lang)} errors={{}} next={safeNext(c.req.query("next"))} />);
});

authRoutes.post("/register", async (c) => {
  const lang = c.get("lang");
  const body = await getBody(c);
  const next = safeNext(body.next);
  const csrf = preToken(c);
  const type: "individual" | "company" = body.type === "company" ? "company" : "individual";
  const values: RegisterValues = {
    type,
    name: oneLine(body.name, 100),
    company: oneLine(body.company, 150),
    country: COUNTRIES.has(body.country) ? body.country : "AZ",
    voen: oneLine(body.voen, 30),
    contact: oneLine(body.contact, 100),
    email: normalizeEmail(oneLine(body.email, 150)),
    lang: isLang(body.lang) ? body.lang : lang,
    agree: body.agree === "1",
  };
  const password = typeof body.password === "string" ? body.password : "";
  const turnstile = turnstileSiteKey(c.env);
  const fail = (errors: Record<string, string>, general?: string, status = 400) =>
    page(c, <RegisterPage lang={lang} csrf={csrf} turnstile={turnstile} path={pathOf(c)} values={values} errors={errors} general={general} next={next} />, status);

  if (!(await preCsrfOk(c))) return fail({}, ct(lang, "form.expired"), 403);
  const ip = clientIp(c.req.raw);
  if ((await hit(c.env.DB, "c_reg", ip, HOUR_MS)) > 30) return fail({}, ct(lang, "form.rate"), 429);
  if (!(await captchaOk(c, body, "customer_register"))) return fail({}, ct(lang, "form.captcha"));

  // Validation. Every message depends only on what was typed, never on whether the email is already registered.
  const errors: Record<string, string> = {};
  if (type === "individual") {
    if (!values.name) errors.name = ct(lang, "form.required");
    else if (!plainName(values.name)) errors.name = ct(lang, "err.nameChars");
  } else {
    if (!values.company) errors.company = ct(lang, "form.required");
    else if (!plainName(values.company)) errors.company = ct(lang, "err.nameChars");
    if (!values.contact) errors.contact = ct(lang, "form.required");
    else if (!plainName(values.contact)) errors.contact = ct(lang, "err.nameChars");
    if (values.voen && !voenOk(values.voen, values.country)) errors.voen = ct(lang, "err.voen");
  }
  // Email: format -> disposable blocklist -> MX (fails open when DNS is unreachable).
  if (!isEmail(values.email)) errors.email = ct(lang, "err.emailFormat");
  else {
    const domain = values.email.split("@")[1];
    if ((await isDisposableDomain(c.env.DB, domain)) || (await checkMx(c.env, domain)) === "bad") errors.email = ct(lang, "err.emailPermanent");
  }
  if (!passwordRulesOk(password)) errors.password = ct(lang, "err.pwRules");
  else if (await isPwnedPassword(c.env, password)) errors.password = ct(lang, "err.pwLeaked");
  if (!values.agree) errors.agree = ct(lang, "err.agree");
  if (Object.keys(errors).length) return fail(errors);

  const db = c.env.DB;
  // At most 5 emails per address and hour (mail-bombing protection). Counted for new and existing accounts alike.
  const mailAllowed = (await hit(db, "c_mail", values.email, HOUR_MS)) <= 5;

  const existing = async () => {
    // Same CPU work as a real registration, so timing does not reveal that the address is taken.
    await hashPassword(password);
    const acct = await findByEmail(db, values.email);
    if (acct && mailAllowed) sendAccountEmail(c, "exists", acct.email, acct.lang);
  };

  if (await findByEmail(db, values.email)) await existing();
  else {
    const publicNo = newPublicNo();
    const token = newLinkToken();
    const code = newCode();
    const t = Date.now();
    try {
      await createAccount(db, c.env, {
        publicNo, email: values.email, password, accountType: type, lang: values.lang, fullName: type === "individual" ? values.name : "",
        companyName: type === "company" ? values.company : "", contactPerson: type === "company" ? values.contact : "",
        country: type === "company" ? values.country : "", taxId: type === "company" ? values.voen : "",
        consentVersion: TERMS_VERSION, ipHash: await keyedHash(c.env, "ip", ip),
        linkHash: await sha256Hex(token), codeHash: await codeHash(c.env, publicNo, code), linkExpiresAt: t + VERIFY_LINK_MS, codeExpiresAt: t + VERIFY_CODE_MS,
      });
      // No name: the address is unverified, so the email greets neutrally (see EmailVars.name).
      if (mailAllowed) sendAccountEmail(c, "welcome", values.email, values.lang, { code, verifyToken: token });
    } catch (e) {
      if (!isDuplicateError(e)) throw e;
      await existing(); // lost a race with a parallel registration for the same address
    }
  }
  await setPending(c, values.email);
  return c.redirect("/account/verify?s=1", 303);
});

function voenOk(voen: string, country: string): boolean {
  return country === "AZ" ? /^\d{10}$/.test(voen) : /^[A-Za-z0-9 ./-]{3,30}$/.test(voen);
}

// ---------- verify email ----------

type VerifyCtx =
  | { mode: "session"; account: { id: number; public_no: string; email: string; lang: Lang; verified: boolean }; csrf: string }
  | { mode: "pending"; email: string; csrf: string };

async function verifyCtx(c: CCtx): Promise<VerifyCtx | null> {
  const s = await sessionOf(c);
  if (s?.session.stage === "full") {
    return { mode: "session", account: { id: s.account.id, public_no: s.account.publicNo, email: s.account.email, lang: s.account.lang, verified: s.account.verified }, csrf: s.session.csrf };
  }
  const email = await readPending(c);
  return email ? { mode: "pending", email, csrf: preToken(c) } : null;
}

async function verifyCsrfOk(c: CCtx, v: VerifyCtx) {
  return v.mode === "session" ? sessionCsrfOk(c, v.csrf) : preCsrfOk(c);
}

authRoutes.get("/verify", async (c) => {
  const v = await verifyCtx(c);
  if (!v) return c.redirect("/account/login", 303);
  if (v.mode === "session" && v.account.verified) return c.redirect("/account", 303);
  const lang = v.mode === "session" ? v.account.lang : c.get("lang");
  const q = c.req.query();
  return page(c, (
    <VerifyPage
      lang={lang} csrf={v.csrf} turnstile={null} path={pathOf(c)} email={v.mode === "session" ? v.account.email : v.email}
      notice={q.r === "1" ? ct(lang, "verify.resent") : q.needed === "1" ? ct(lang, "verify.needed") : undefined}
      cooldown={q.s === "1" || q.r === "1" ? 60 : 0} canChangeEmail={v.mode === "pending"} account={v.mode === "session"}
    />
  ));
});

authRoutes.post("/verify", async (c) => {
  const v = await verifyCtx(c);
  if (!v) return c.redirect("/account/login", 303);
  const lang = v.mode === "session" ? v.account.lang : c.get("lang");
  const email = v.mode === "session" ? v.account.email : v.email;
  const show = (error: string, status = 400) =>
    page(c, <VerifyPage lang={lang} csrf={v.csrf} turnstile={null} path={pathOf(c)} email={email} error={error} cooldown={0} canChangeEmail={v.mode === "pending"} account={v.mode === "session"} />, status);
  if (!(await verifyCsrfOk(c, v))) return errorPage(c, 403, "form");
  if ((await hit(c.env.DB, "c_vcode", clientIp(c.req.raw), 15 * 60_000)) > 30) return show(ct(lang, "form.rate"), 429);

  const code = oneLine((await getBody(c)).code, 20).replace(/\s/g, "");
  // The attempt limit is counted per EMAIL in rate_limits, whether or not an account or a code exists, so "too many
  // wrong codes" cannot be used to tell registered/unverified addresses from unknown ones. A new email (resend) resets it.
  const attempts = await hit(c.env.DB, "c_vcode_e", email, VERIFY_CODE_MS);
  if (attempts > MAX_CODE_ATTEMPTS) return show(ct(lang, "verify.tooMany"));
  const found = v.mode === "session" ? v.account : await findByEmail(c.env.DB, v.email);
  const ok = found ? (await checkVerifyCode(c.env.DB, c.env, { id: found.id, public_no: found.public_no }, code)) === "ok" : false;
  if (!ok || !found) return show(attempts >= MAX_CODE_ATTEMPTS ? ct(lang, "verify.tooMany") : ct(lang, "verify.badCode"));
  await markVerified(c.env.DB, found.id);
  clearPending(c);
  return c.redirect(v.mode === "session" ? "/account" : "/account/login?m=verified", 303);
});

authRoutes.post("/verify/resend", async (c) => {
  const v = await verifyCtx(c);
  if (!v) return c.redirect("/account/login", 303);
  if (!(await verifyCsrfOk(c, v))) return errorPage(c, 403, "form");
  if (v.mode === "session" && v.account.verified) return c.redirect("/account", 303);
  const email = v.mode === "session" ? v.account.email : v.email;
  const lang = v.mode === "session" ? v.account.lang : c.get("lang");
  const db = c.env.DB;
  // 1 per minute and 10 per hour per address; the answer is identical for unknown addresses.
  if ((await hit(db, "c_resend", email, 60_000)) > 1 || (await hit(db, "c_resend_h", email, HOUR_MS)) > 10) {
    return page(c, <VerifyPage lang={lang} csrf={v.csrf} turnstile={null} path="/account/verify" email={email} error={ct(lang, "verify.wait")} cooldown={30} canChangeEmail={v.mode === "pending"} account={v.mode === "session"} />, 429);
  }
  await clear(db, "c_vcode_e", email); // a new code starts a new attempt window (same for known and unknown addresses)
  const acct = await findByEmail(db, email);
  if (acct && acct.email_verified_at == null) {
    const { token, code } = await issueVerification(db, c.env, acct);
    // Unverified address: neutral greeting, no name.
    sendAccountEmail(c, "code", acct.email, acct.lang, { code, verifyToken: token });
  }
  return c.redirect("/account/verify?r=1", 303);
});

/**
 * Link from the email. Opening it only shows a "Confirm my email" button: some mail scanners and link previewers open
 * every link, and a GET must not consume the single-use token (or verify an address nobody confirmed).
 */
authRoutes.get("/verify/confirm", async (c) => {
  const lang = c.get("lang");
  const queryToken = c.req.query("token");
  if (queryToken !== undefined) {
    // Emailed link: the secret is parked in a short-lived __Host- cookie and the browser continues on a clean URL, so it never
    // sits in the address bar or in a Referer header of the confirmation page.
    if (!(await peekLink(c.env.DB, "verify_link", queryToken))) return page(c, <LinkInvalidPage lang={lang} turnstile={null} path={pathOf(c)} kind="verify" />, 400);
    setVerifyCookie(c, queryToken);
    return c.redirect("/account/verify/confirm", 303);
  }
  if (!(await peekLink(c.env.DB, "verify_link", readVerifyCookie(c)))) return page(c, <LinkInvalidPage lang={lang} turnstile={null} path={pathOf(c)} kind="verify" />, 400);
  return page(c, <ConfirmEmailPage lang={lang} csrf={preToken(c)} path="/account/verify/confirm" />);
});

authRoutes.post("/verify/confirm", async (c) => {
  const lang = c.get("lang");
  if (!(await preCsrfOk(c))) return errorPage(c, 403, "form");
  if ((await hit(c.env.DB, "c_confirm", clientIp(c.req.raw), 15 * 60_000)) > 30) return errorPage(c, 403, "form");
  const token = readVerifyCookie(c);
  const accountId = token ? await consumeLink(c.env.DB, "verify_link", token) : null;
  clearVerifyCookie(c);
  const acct = accountId ? await findById(c.env.DB, accountId) : null;
  if (!acct) return page(c, <LinkInvalidPage lang={lang} turnstile={null} path={pathOf(c)} kind="verify" />, 400);
  await markVerified(c.env.DB, acct.id);
  clearPending(c);
  const s = await sessionOf(c);
  return c.redirect(s?.session.stage === "full" && s.account.id === acct.id ? "/account" : "/account/login?m=verified", 303);
});

// ---------- login ----------

async function loginPage(c: CCtx, o: { mode: "normal" | "limited" | "locked" | "expired"; email?: string; next: string; error?: string; flash?: string; lockedUntil?: number; status?: number }) {
  const lang = c.get("lang");
  return page(c, <LoginPage lang={lang} csrf={preToken(c)} turnstile={turnstileSiteKey(c.env)} path={pathOf(c)} mode={o.mode} email={o.email ?? ""} next={o.next} error={o.error} flash={o.flash} lockedUntil={o.lockedUntil} />, o.status ?? 200);
}

authRoutes.get("/login", async (c) => {
  const s = await sessionOf(c);
  const next = safeNext(c.req.query("next"));
  if (s?.session.stage === "full") return c.redirect(next, 303);
  if (s?.session.stage === "mfa") return c.redirect("/account/login/2fa", 303);
  clearLoggedInHint(c); // no full session: a leftover header hint must not keep showing "My account"
  const m = c.req.query("m");
  return loginPage(c, { mode: m === "expired" ? "expired" : "normal", next, flash: m });
});

authRoutes.post("/login", async (c) => {
  const lang = c.get("lang");
  const body = await getBody(c);
  const next = safeNext(body.next);
  const email = normalizeEmail(oneLine(body.email, 150));
  const password = typeof body.password === "string" ? body.password.slice(0, 200) : "";
  const db = c.env.DB;
  const ip = clientIp(c.req.raw);

  if (!(await preCsrfOk(c))) return loginPage(c, { mode: "normal", email, next, error: ct(lang, "form.expired"), status: 403 });
  if (!(await captchaOk(c, body, "customer_login"))) return loginPage(c, { mode: "normal", email, next, error: ct(lang, "form.captcha"), status: 400 });
  // COUNT-FIRST everywhere below: each attempt is counted atomically before the password is compared, and an attempt
  // over the limit is refused without being evaluated, so parallel requests cannot test more guesses than the limit.
  if ((await bump(db, "c_login_ip", ip, LOGIN_IP_WINDOW_MS)).count > LOGIN_IP_LIMIT) return loginPage(c, { mode: "limited", email, next, status: 429 });

  // Lockout design:
  //  - Turnstile configured (mandatory on every non-local host, see config.ts): 5 attempts per window, then the account is
  //    locked, but a locked account still accepts the correct password together with a fresh Turnstile pass (checked
  //    above), so knowing someone's email cannot lock them out.
  //  - No Turnstile (local development only): the limit of 5 is per (email, IP) pair, so an attacker only exhausts his
  //    own pair; the account-wide limit is much higher (25).
  // Real and unknown emails go through the same steps and the same number of writes (no enumeration through the lock).
  const captchaOn = !!turnstileSiteKey(c.env);
  const maxGlobal = globalMaxFailed(captchaOn);
  const account = isEmail(email) ? await findByEmail(db, email) : null;
  const refuse = async (until: number) => {
    await checkPassword(null, password); // same CPU as an evaluated attempt
    return loginPage(c, { mode: "locked", email, next, lockedUntil: until, status: 429 });
  };

  let pairWindow = 0;
  let pairCount = 0;
  if (!captchaOn) {
    const pair = await bump(db, "cl_pair", `${email}|${ip}`);
    if (pair.count > MAX_FAILED) return refuse(pair.windowStart + LOCK_MS);
    pairWindow = pair.windowStart;
    pairCount = pair.count;
  }
  const g = account
    ? isLocked(account)
      ? { count: Number.MAX_SAFE_INTEGER, windowStart: (account.locked_until ?? Date.now()) - LOCK_MS }
      : await reserveAttempt(db, account.id)
    : await bump(db, "cl_fail", email);
  const globalUntil = account && isLocked(account) ? account.locked_until! : g.windowStart + LOCK_MS;
  const over = g.count > maxGlobal;

  let passwordOk: boolean;
  if (over) {
    // Only a captcha path may evaluate a password for a locked account: correct password + the Turnstile pass above.
    if (!(captchaOn && account)) return refuse(globalUntil);
    passwordOk = await checkPassword(account, password);
    if (!passwordOk) return loginPage(c, { mode: "locked", email, next, lockedUntil: globalUntil, status: 429 });
    // Not for an account whose 2FA limit is used up (the password alone must never buy more 2FA guesses); the 2FA
    // counter is never reset here.
    if (mfaEnabled(await getMfa(db, account.id)) && (await mfaState(db, account.id)).limited) {
      return loginPage(c, { mode: "locked", email, next, lockedUntil: globalUntil, status: 429 });
    }
    await recordLogin(db, account.id); // lift the password lock
  } else {
    passwordOk = await checkPassword(account, password);
  }

  if (!passwordOk || !account) {
    const globalHit = g.count >= maxGlobal;
    const pairHit = !captchaOn && pairCount >= MAX_FAILED;
    // Same number of writes for real and unknown emails.
    if (globalHit) await lockAccount(db, account ? account.id : 0, g.windowStart + LOCK_MS);
    if (globalHit || pairHit) {
      return loginPage(c, { mode: "locked", email, next, lockedUntil: Math.max(globalHit ? g.windowStart + LOCK_MS : 0, pairHit ? pairWindow + LOCK_MS : 0), status: 429 });
    }
    return loginPage(c, { mode: "normal", email, next, error: ct(lang, "login.bad"), status: 401 });
  }

  // Correct password: the guess counters of this (email, IP) are cleared.
  if (!captchaOn) await resetCounter(db, "cl_pair", `${email}|${ip}`);
  await resetCounter(db, "cl_fail", email);

  // New session on every login (session fixation): the previous cookie's session is dropped.
  await deleteSessionByToken(db, getCookie(c, SID, "host"));
  const ua = c.req.header("User-Agent");
  if (mfaEnabled(await getMfa(db, account.id))) {
    // Second-factor guesses have their own counter and window (model/lockout.ts): even with the right password (and a
    // Turnstile pass) an account gets at most 5 wrong codes per 15 minutes.
    const m = await mfaState(db, account.id);
    if (m.limited) return loginPage(c, { mode: "locked", email, next, lockedUntil: m.until, status: 429 });
    await refundAttempt(db, account.id); // a correct password on the way to 2FA is not a failed guess
    const { token } = await createSession(db, account.id, "mfa", ua);
    setSessionCookie(c, token, "mfa");
    return c.redirect(`/account/login/2fa${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`, 303);
  }
  await recordLogin(db, account.id);
  const { token } = await createSession(db, account.id, "full", ua);
  setSessionCookie(c, token, "full");
  clearPre(c);
  await mergeCartSafely(c, account.id);
  flushSoon(c, c.env);
  return c.redirect(next, 303);
});

// ---------- second factor at login ----------

authRoutes.get("/login/2fa", async (c) => {
  const s = await sessionOf(c);
  if (!s) return c.redirect("/account/login", 303);
  if (s.session.stage === "full") return c.redirect("/account", 303);
  const lang = s.account.lang;
  return page(c, <MfaPage lang={lang} csrf={s.session.csrf} path={pathOf(c)} next={safeNext(c.req.query("next"))} recovery={c.req.query("mode") === "recovery"} supportHref={`/${lang}/contact`} />);
});

authRoutes.post("/login/2fa", async (c) => {
  const token = getCookie(c, SID, "host");
  const s = await loadSession(c.env.DB, token);
  if (!s || s.session.stage !== "mfa") return c.redirect("/account/login", 303);
  if (!(await sessionCsrfOk(c, s.session.csrf))) return errorPage(c, 403, "form");
  const db = c.env.DB;
  const lang = s.account.lang;
  const body = await getBody(c);
  const next = safeNext(body.next);
  const recovery = body.mode === "recovery";
  const account = await findById(db, s.account.id);
  if (!account) {
    await deleteSessionByToken(db, token);
    return c.redirect("/account/login", 303);
  }
  if (isLocked(account)) {
    await deleteSessionByToken(db, token);
    return loginPage(c, { mode: "locked", email: account.email, next, lockedUntil: account.locked_until ?? Date.now(), status: 429 });
  }
  // COUNT-FIRST: the attempt is counted atomically before the code is compared; attempts over the limit are refused
  // without being evaluated, so parallel requests cannot test more than MFA_MAX_FAILURES codes per window.
  const attempt = await mfaAttempt(db, account.id);
  if (attempt.count > MFA_MAX_FAILURES) {
    await deleteSessionByToken(db, token);
    return loginPage(c, { mode: "locked", email: account.email, next, lockedUntil: attempt.windowStart + LOCK_MS, status: 429 });
  }
  const factor = await checkSecondFactor(db, c.env, { id: account.id, public_no: account.public_no }, oneLine(body.code, 20), recovery);
  if (!factor) {
    if (attempt.count >= MFA_MAX_FAILURES) {
      await deleteSessionByToken(db, token);
      // Tell the owner once, when the limit is hit.
      if (attempt.count === MFA_MAX_FAILURES) sendAccountEmail(c, "mfaLocked", account.email, account.lang, { name: displayNameOf(account, await getProfile(db, account.id)), accountId: account.id });
      return loginPage(c, { mode: "locked", email: account.email, next, lockedUntil: attempt.windowStart + LOCK_MS, status: 429 });
    }
    return page(c, <MfaPage lang={lang} csrf={s.session.csrf} path={pathOf(c)} next={next} recovery={recovery} error={ct(lang, "mfa.bad")} supportHref={`/${lang}/contact`} />, 401);
  }
  await mfaClear(db, account.id);
  await recordLogin(db, account.id);
  await deleteSessionByToken(db, token);
  const created = await createSession(db, account.id, "full", c.req.header("User-Agent"));
  setSessionCookie(c, created.token, "full");
  clearPre(c);
  await mergeCartSafely(c, account.id);
  flushSoon(c, c.env);
  return c.redirect(next, 303);
});

// ---------- logout ----------

authRoutes.post("/logout", async (c) => {
  const token = getCookie(c, SID, "host");
  const s = await loadSession(c.env.DB, token);
  if (s) {
    if (!(await sessionCsrfOk(c, s.session.csrf))) return errorPage(c, 403, "form");
    await deleteSessionByToken(c.env.DB, token);
  }
  clearSessionCookie(c);
  clearPending(c);
  return c.redirect("/account/login", 303);
});

// ---------- forgot / reset password ----------

authRoutes.get("/forgot", (c) => {
  const lang = c.get("lang");
  return page(c, <ForgotPage lang={lang} csrf={preToken(c)} turnstile={turnstileSiteKey(c.env)} path={pathOf(c)} sent={false} />);
});

authRoutes.post("/forgot", async (c) => {
  const lang = c.get("lang");
  const body = await getBody(c);
  const csrf = preToken(c);
  const turnstile = turnstileSiteKey(c.env);
  const again = (error: string, status: number) => page(c, <ForgotPage lang={lang} csrf={csrf} turnstile={turnstile} path={pathOf(c)} sent={false} error={error} />, status);
  if (!(await preCsrfOk(c))) return again(ct(lang, "form.expired"), 403);
  const db = c.env.DB;
  if ((await hit(db, "c_forgot", clientIp(c.req.raw), HOUR_MS)) > 10) return again(ct(lang, "form.rate"), 429);
  if (!(await captchaOk(c, body, "customer_reset"))) return again(ct(lang, "form.captcha"), 400);

  const email = normalizeEmail(oneLine(body.email, 150));
  if (isEmail(email) && (await hit(db, "c_forgot_e", email, HOUR_MS)) <= 3) {
    const acct = await findByEmail(db, email);
    if (acct) {
      const resetToken = await issueReset(db, acct.id);
      // Name only for verified addresses (it is user-supplied text).
      const name = acct.email_verified_at != null ? displayNameOf(acct, await getProfile(db, acct.id)) : undefined;
      sendAccountEmail(c, "reset", acct.email, acct.lang, { name, resetToken });
    }
  }
  // Identical answer for known, unknown and malformed addresses.
  return page(c, <ForgotPage lang={lang} csrf={csrf} turnstile={turnstile} path={pathOf(c)} sent={true} />);
});

authRoutes.get("/reset", async (c) => {
  const lang = c.get("lang");
  const queryToken = c.req.query("token");
  if (queryToken !== undefined) {
    // Emailed link: park the token in a short-lived cookie and continue on a clean URL.
    if (!(await peekLink(c.env.DB, "reset", queryToken))) return page(c, <LinkInvalidPage lang={lang} turnstile={null} path="/account/reset" kind="reset" />, 400);
    setResetCookie(c, queryToken);
    return c.redirect("/account/reset", 303);
  }
  if (!(await peekLink(c.env.DB, "reset", readResetCookie(c)))) return page(c, <LinkInvalidPage lang={lang} turnstile={null} path="/account/reset" kind="reset" />, 400);
  return page(c, <ResetPage lang={lang} csrf={preToken(c)} path="/account/reset" />);
});

authRoutes.post("/reset", async (c) => {
  const lang = c.get("lang");
  const body = await getBody(c);
  const token = readResetCookie(c);
  const again = (error: string, status = 400) => page(c, <ResetPage lang={lang} csrf={preToken(c)} path="/account/reset" error={error} />, status);
  if (!(await preCsrfOk(c))) return again(ct(lang, "form.expired"), 403);
  const db = c.env.DB;
  if ((await hit(db, "c_reset", clientIp(c.req.raw), HOUR_MS)) > 20) return again(ct(lang, "form.rate"), 429);
  if (!(await peekLink(db, "reset", token))) return page(c, <LinkInvalidPage lang={lang} turnstile={null} path="/account/reset" kind="reset" />, 400);

  const password = typeof body.password === "string" ? body.password : "";
  if (password !== body.password2) return again(ct(lang, "form.mismatch"));
  const problem = await newPasswordProblem(c.env, lang, password);
  if (problem) return again(problem);

  // Consuming the token is the single-use gate: only one of two parallel requests gets the account id.
  const accountId = await consumeLink(db, "reset", token);
  const acct = accountId ? await findById(db, accountId) : null;
  if (!acct) return page(c, <LinkInvalidPage lang={lang} turnstile={null} path="/account/reset" kind="reset" />, 400);

  const wasVerified = acct.email_verified_at != null;
  await setPassword(db, acct.id, password);
  await deleteAccountSessions(db, acct.id);
  // The reset link proves control of the mailbox, so it is what marks the address verified. If the address was NOT
  // verified before, whoever registered the account (and may have set up 2FA on it) is not known to be the owner:
  // any second factor on it is removed together with its recovery codes.
  if (!wasVerified) await disableMfa(db, acct.id);
  await markVerified(db, acct.id);
  // Greet by name only when the address was verified before (the name is user-supplied).
  sendAccountEmail(c, "pwChanged", acct.email, acct.lang, { ...(wasVerified ? { name: displayNameOf(acct, await getProfile(db, acct.id)) } : {}), accountId: acct.id });
  await notify(c.env, acct.id, "account.password_changed", {}, `pw-reset:${acct.id}:${Date.now()}`, "/account/security");
  await customerAudit(db, acct.public_no, "customer.password_reset");
  clearSessionCookie(c);
  clearResetCookie(c);
  clearPre(c);
  return c.redirect("/account/login?m=reset", 303);
});

// ---------- language ----------

const langCookie = (c: CCtx, l: Lang) => setCookie(c, "bl_lang", l, { path: "/", maxAge: 31_536_000, sameSite: "Lax", secure: true });

/** Logged-out language switch: remembers the choice in the same bl_lang cookie the public site uses. */
authRoutes.get("/lang", async (c) => {
  const l = c.req.query("l");
  if (isLang(l)) langCookie(c, l);
  return c.redirect(safeNext(c.req.query("next"), "/account/login"), 303);
});

