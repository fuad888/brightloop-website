/** @jsxImportSource hono/jsx */
// Account area (all routes need a logged-in customer): overview, profile, language, security (password, 2FA,
// sessions) and account deletion. Every query is scoped by the session's account id; nothing here takes an account
// id from the request.
import { Hono } from "hono";
import { setCookie } from "hono/cookie";
import { isLang, type Lang } from "../../i18n/strings";
import { clientIp } from "../../lib/security";
import { oneLine } from "../../lib/validate";
import { hit } from "../../models/ratelimit";
import { HOUR_MS, newPasswordProblem, page, plainName } from "../common";
import { ct } from "../i18n";
import { anonymizeAccount, checkPassword, displayNameOf, findById, getProfile, readProfile, saveProfile, setLang, setPassword } from "../model/accounts";
import { cancelSetup, checkSecondFactor, disableMfa, enableMfa, getMfa, mfaEnabled, pendingSecret, startSetup } from "../model/mfa";
import { deleteAccountSessions, listSessions, revokeSession } from "../model/sessions";
import { sendLater } from "../notifications/email";
import { buildEmail, type EmailKind } from "../notifications/templates";
import { clearSessionCookie, getBody, requireCustomer, requireVerified, safeNext, siteOrigin, type CCtx, type CEnv } from "../security";
import { DeleteBlockedPage, DeleteConfirmPage, OverviewPage, ProfilePage, SecurityPage, TfaSetupPage, type ProfileForm } from "../views/account";
import { errorPage } from "../views/errors";
import { deletionBlockers } from "./deletion";

export const accountRoutes = new Hono<CEnv>();

const COUNTRIES = new Set(["AZ", "DE", "OTHER"]);
const pathOf = (c: CCtx) => new URL(c.req.url).pathname;

function mail(c: CCtx, kind: EmailKind, to: string, lang: Lang, vars: { name?: string; others?: boolean } = {}) {
  sendLater(c, c.env, buildEmail(kind, to, { lang, origin: siteOrigin(c), ...vars }));
}

// ---------- overview ----------

accountRoutes.get("/", requireCustomer, (c) => {
  const a = c.get("acct");
  return page(c, <OverviewPage lang={a.lang} csrf={c.get("cs").csrf} path="/account" name={a.displayName.split(/\s+/)[0]} email={a.email} verified={a.verified} />);
});

// ---------- language ----------

accountRoutes.post("/lang", requireCustomer, async (c) => {
  const body = await getBody(c);
  const l = body.l;
  if (isLang(l)) {
    await setLang(c.env.DB, c.get("acct").id, l);
    setCookie(c, "bl_lang", l, { path: "/", maxAge: 31_536_000, sameSite: "Lax", secure: true });
  }
  return c.redirect(safeNext(body.next), 303);
});

// ---------- profile ----------

async function profileForm(c: CCtx): Promise<ProfileForm> {
  const a = c.get("acct");
  const p = await readProfile(c.env.DB, c.env, { id: a.id, public_no: a.publicNo });
  return {
    type: a.accountType, email: a.email, verified: a.verified, fullName: p.fullName, companyName: p.companyName,
    contactPerson: p.contactPerson, country: p.country || "AZ", voen: p.taxId, phone: p.phone, lang: a.lang,
  };
}

accountRoutes.get("/profile", requireCustomer, async (c) => {
  const a = c.get("acct");
  return page(c, <ProfilePage lang={a.lang} csrf={c.get("cs").csrf} path="/account/profile" v={await profileForm(c)} errors={{}} saved={c.req.query("m") === "saved"} />);
});

accountRoutes.post("/profile", requireCustomer, async (c) => {
  const a = c.get("acct");
  const body = await getBody(c);
  const cur = await profileForm(c);
  const lang: Lang = isLang(body.lang) ? body.lang : a.lang;
  const company = a.accountType === "company";
  const v: ProfileForm = {
    ...cur,
    fullName: company ? cur.fullName : oneLine(body.name, 100),
    companyName: company ? oneLine(body.company, 150) : "",
    contactPerson: company ? oneLine(body.contact, 100) : "",
    country: company ? (COUNTRIES.has(body.country) ? body.country : "AZ") : "",
    voen: company ? oneLine(body.voen, 30) : "",
    phone: oneLine(body.phone, 30),
    lang,
  };
  const errors: Record<string, string> = {};
  if (company) {
    if (!v.companyName) errors.company = ct(lang, "form.required");
    else if (!plainName(v.companyName)) errors.company = ct(lang, "err.nameChars");
    if (!v.contactPerson) errors.contact = ct(lang, "form.required");
    else if (!plainName(v.contactPerson)) errors.contact = ct(lang, "err.nameChars");
    if (v.voen && !(v.country === "AZ" ? /^\d{10}$/.test(v.voen) : /^[A-Za-z0-9 ./-]{3,30}$/.test(v.voen))) errors.voen = ct(lang, "err.voen");
  } else if (!v.fullName) errors.name = ct(lang, "form.required");
  else if (!plainName(v.fullName)) errors.name = ct(lang, "err.nameChars");
  if (v.phone && !(/^[+0-9()\-.\s]{5,30}$/.test(v.phone) && (v.phone.match(/\d/g)?.length ?? 0) >= 5)) errors.phone = ct(lang, "err.phone");
  if (Object.keys(errors).length) {
    return page(c, <ProfilePage lang={a.lang} csrf={c.get("cs").csrf} path="/account/profile" v={v} errors={errors} saved={false} />, 400);
  }
  await saveProfile(c.env.DB, c.env, { id: a.id, public_no: a.publicNo }, {
    fullName: v.fullName, companyName: v.companyName, contactPerson: v.contactPerson, country: v.country, phone: v.phone, taxId: v.voen,
  }, lang);
  if (lang !== a.lang) setCookie(c, "bl_lang", lang, { path: "/", maxAge: 31_536_000, sameSite: "Lax", secure: true });
  return c.redirect("/account/profile?m=saved", 303);
});

// ---------- security ----------
// The sign-in-factor part of this section (password, 2FA) needs a verified email: an unverified account may have been
// registered by someone else, who must not be able to lock the real owner out with a 2FA device.

async function securityPage(c: CCtx, o: { recoveryCodes?: string[] | null; pwError?: string; offError?: string; status?: number } = {}) {
  const a = c.get("acct");
  const s = c.get("cs");
  const [mfa, sessions, blockers] = await Promise.all([getMfa(c.env.DB, a.id), listSessions(c.env.DB, a.id, s.id), deletionBlockers(c.env.DB, a.id)]);
  return page(c, (
    <SecurityPage
      lang={a.lang} csrf={s.csrf} path="/account/security" mfaOn={mfaEnabled(mfa)} recoveryCodes={o.recoveryCodes ?? null}
      sessions={sessions} blockers={blockers} flash={c.req.query("m")} pwError={o.pwError} offError={o.offError}
    />
  ), o.status ?? 200);
}

accountRoutes.get("/security", requireCustomer, requireVerified, (c) => securityPage(c));

accountRoutes.post("/security/password", requireCustomer, requireVerified, async (c) => {
  const a = c.get("acct");
  const lang = a.lang;
  const body = await getBody(c);
  const db = c.env.DB;
  if ((await hit(db, "c_pwchg", String(a.id), 15 * 60_000)) > 8) return securityPage(c, { pwError: ct(lang, "form.rate"), status: 429 });
  const row = await findById(db, a.id);
  const current = typeof body.current === "string" ? body.current.slice(0, 200) : "";
  if (!row || !(await checkPassword(row, current))) return securityPage(c, { pwError: ct(lang, "sec.pwWrong"), status: 400 });
  const password = typeof body.password === "string" ? body.password : "";
  if (password !== body.password2) return securityPage(c, { pwError: ct(lang, "form.mismatch"), status: 400 });
  const problem = await newPasswordProblem(c.env, lang, password);
  if (problem) return securityPage(c, { pwError: problem, status: 400 });

  await setPassword(db, a.id, password);
  await deleteAccountSessions(db, a.id, c.get("cs").id); // every other device is signed out
  mail(c, "pwChanged", a.email, lang, { name: a.displayName, others: true });
  return c.redirect("/account/security?m=pw", 303);
});

// --- two-step verification ---

accountRoutes.post("/security/2fa/start", requireCustomer, requireVerified, async (c) => {
  const a = c.get("acct");
  if (mfaEnabled(await getMfa(c.env.DB, a.id))) return c.redirect("/account/security", 303);
  await startSetup(c.env.DB, c.env, { id: a.id, public_no: a.publicNo });
  return c.redirect("/account/security/2fa", 303);
});

async function setupPage(c: CCtx, error?: string, status = 200) {
  const a = c.get("acct");
  const mfa = await getMfa(c.env.DB, a.id);
  if (mfaEnabled(mfa)) return c.redirect("/account/security", 303);
  const secret = await pendingSecret(c.env, { public_no: a.publicNo }, mfa);
  if (!secret) return c.redirect("/account/security", 303);
  // Label = issuer + short account ref (not the email): keeps the URI ~120 bytes, always within QR capacity.
  const uri = `otpauth://totp/BrightLoop:${a.publicNo}?secret=${secret}&issuer=BrightLoop&algorithm=SHA1&digits=6&period=30`;
  return page(c, <TfaSetupPage lang={a.lang} csrf={c.get("cs").csrf} path="/account/security/2fa" secret={secret} uri={uri} error={error} />, status);
}

accountRoutes.get("/security/2fa", requireCustomer, requireVerified, (c) => setupPage(c));

accountRoutes.post("/security/2fa/enable", requireCustomer, requireVerified, async (c) => {
  const a = c.get("acct");
  const db = c.env.DB;
  const body = await getBody(c);
  // Every attempt (wrong password or wrong code) counts toward the same limit.
  if ((await hit(db, "c_2fa_on", String(a.id), 15 * 60_000)) > 10) return setupPage(c, ct(a.lang, "form.rate"), 429);
  // Password first: a stolen session alone must not be able to attach someone else's authenticator.
  const row = await findById(db, a.id);
  if (!row || !(await checkPassword(row, typeof body.current === "string" ? body.current.slice(0, 200) : ""))) return setupPage(c, ct(a.lang, "sec.pwWrong"), 400);
  const code = oneLine(body.code, 10).replace(/\s/g, "");
  const codes = await enableMfa(db, c.env, { id: a.id, public_no: a.publicNo }, code);
  if (!codes) return setupPage(c, ct(a.lang, "sec.tfaBad"), 400);
  await deleteAccountSessions(db, a.id, c.get("cs").id); // every other device must sign in again with the second factor
  mail(c, "mfaOn", a.email, a.lang, { name: a.displayName });
  // The recovery codes exist in plain text only in this one response.
  return securityPage(c, { recoveryCodes: codes });
});

accountRoutes.post("/security/2fa/cancel", requireCustomer, requireVerified, async (c) => {
  await cancelSetup(c.env.DB, c.get("acct").id);
  return c.redirect("/account/security", 303);
});

accountRoutes.post("/security/2fa/disable", requireCustomer, requireVerified, async (c) => {
  const a = c.get("acct");
  const db = c.env.DB;
  const body = await getBody(c);
  if ((await hit(db, "c_2fa_off", String(a.id), 15 * 60_000)) > 8) return securityPage(c, { offError: ct(a.lang, "form.rate"), status: 429 });
  // Password FIRST. Only a correct password gets as far as the TOTP/recovery code, so a wrong password can never burn
  // (consume) a valid recovery code or TOTP step.
  const row = await findById(db, a.id);
  if (!row || !(await checkPassword(row, typeof body.password === "string" ? body.password.slice(0, 200) : ""))) {
    return securityPage(c, { offError: ct(a.lang, "sec.tfaBadOff"), status: 400 });
  }
  if (!(await checkSecondFactor(db, c.env, { id: a.id, public_no: a.publicNo }, oneLine(body.code, 20), true))) {
    return securityPage(c, { offError: ct(a.lang, "sec.tfaBadOff"), status: 400 });
  }
  await disableMfa(db, a.id);
  await deleteAccountSessions(db, a.id, c.get("cs").id);
  mail(c, "mfaOff", a.email, a.lang, { name: a.displayName });
  return c.redirect("/account/security?m=2fa-off", 303);
});

// --- sessions ---

accountRoutes.post("/security/sessions/revoke", requireCustomer, async (c) => {
  const a = c.get("acct");
  const sid = (await getBody(c)).sid;
  // Scoped by account id: another customer's session handle simply is not found.
  if (typeof sid !== "string" || !/^[0-9a-f]{16}$/.test(sid) || !(await revokeSession(c.env.DB, a.id, sid, c.get("cs").id))) return errorPage(c, 404, "notfound");
  return c.redirect("/account/security?m=revoked", 303);
});

accountRoutes.post("/security/sessions/revoke-all", requireCustomer, async (c) => {
  await deleteAccountSessions(c.env.DB, c.get("acct").id);
  clearSessionCookie(c);
  return c.redirect("/account/login", 303);
});

// ---------- delete account ----------

accountRoutes.get("/security/delete", requireCustomer, async (c) => {
  const a = c.get("acct");
  const blockers = await deletionBlockers(c.env.DB, a.id);
  const csrf = c.get("cs").csrf;
  return page(c, blockers.length
    ? <DeleteBlockedPage lang={a.lang} csrf={csrf} path={pathOf(c)} blockers={blockers} />
    : <DeleteConfirmPage lang={a.lang} csrf={csrf} path={pathOf(c)} />);
});

accountRoutes.post("/security/delete", requireCustomer, async (c) => {
  const a = c.get("acct");
  const db = c.env.DB;
  const csrf = c.get("cs").csrf;
  if ((await deletionBlockers(db, a.id)).length) return c.redirect("/account/security/delete", 303);
  const again = (error: string, status = 400) => page(c, <DeleteConfirmPage lang={a.lang} csrf={csrf} path={pathOf(c)} error={error} />, status);
  if ((await hit(db, "c_delete", String(a.id), HOUR_MS)) > 8 || (await hit(db, "c_delete_ip", clientIp(c.req.raw), HOUR_MS)) > 20) return again(ct(a.lang, "form.rate"), 429);

  const body = await getBody(c);
  const row = await findById(db, a.id);
  const lower = (s: string) => s.toLocaleLowerCase(a.lang);
  const typed = lower(oneLine(body.confirm, 20));
  const wordOk = typed === lower(ct(a.lang, "del.word")) || typed === "delete";
  const passwordOk = await checkPassword(row, typeof body.password === "string" ? body.password.slice(0, 200) : "");
  if (!row || !passwordOk || !wordOk) return again(ct(a.lang, "del.wrong"));

  const name = displayNameOf(row, await getProfile(db, a.id));
  const email = row.email;
  await anonymizeAccount(db, { id: a.id, public_no: a.publicNo });
  clearSessionCookie(c);
  mail(c, "deleted", email, a.lang, a.verified ? { name } : {});
  return c.redirect("/account/login?m=deleted", 303);
});
