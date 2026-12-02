/** @jsxImportSource hono/jsx */
// Registration, email verification, login, 2FA step, password reset (prototype: register, register-company,
// verify, login, login-2fa, login-limited, login-locked, session-expired).
import { LANG_NAMES, type Lang } from "../../i18n/strings";
import { ct, type CKey } from "../i18n";
import { AuthFrame, Shell } from "./layout";
import { Csrf, FieldError, LocalTime, Notice, PwRules, TurnstileBox, fill } from "./ui";

interface Base { lang: Lang; csrf: string; turnstile: string | null; path: string }

const LANG_ORDER: Lang[] = ["en", "az", "de"];
const COUNTRIES = ["AZ", "DE", "OTHER"] as const;

// ---------- register ----------
export interface RegisterValues {
  type: "individual" | "company";
  name: string;
  company: string;
  country: string;
  voen: string;
  contact: string;
  email: string;
  lang: Lang;
  agree: boolean;
}

export function RegisterPage({ lang, csrf, turnstile, path, values, errors, general, next }: Base & { values: RegisterValues; errors: Record<string, string>; general?: string; next: string }) {
  const err = (k: string) => errors[k];
  const bad = (k: string) => (err(k) ? "true" : undefined);
  const req = <span class="req" aria-hidden="true">*</span>;
  return (
    <Shell lang={lang} title={ct(lang, "reg.title")} turnstile={turnstile} path={path}>
      <AuthFrame>
        <form class="glass-card contact-form cp-form" method="post" action="/account/register" novalidate data-turnstile-form>
          <Csrf token={csrf} />
          <input type="hidden" name="next" value={next} />
          <div>
            <h1>{ct(lang, "reg.title")}</h1>
            <p class="lead">{ct(lang, "reg.lead")}</p>
          </div>
          {general ? <Notice kind="error">{<p>{general}</p>}</Notice> : null}
          <fieldset>
            <legend>{ct(lang, "reg.type")}</legend>
            <div class="type-pick">
              <label class="type-card">
                <input type="radio" name="type" id="type-individual" value="individual" checked={values.type === "individual"} />
                <span>{ct(lang, "reg.individual")}<small>{ct(lang, "reg.individualHint")}</small></span>
              </label>
              <label class="type-card">
                <input type="radio" name="type" id="type-company" value="company" checked={values.type === "company"} />
                <span>{ct(lang, "reg.company")}<small>{ct(lang, "reg.companyHint")}</small></span>
              </label>
            </div>
          </fieldset>
          <label class="only-individual">
            <span class="lbl">{ct(lang, "reg.fullName")} {req}</span>
            <input type="text" name="name" autocomplete="name" maxlength={100} value={values.name} aria-invalid={bad("name")} aria-describedby={err("name") ? "name-err" : undefined} />
            <FieldError id="name-err" msg={err("name")} />
          </label>
          <label class="only-company">
            <span class="lbl">{ct(lang, "reg.companyName")} {req}</span>
            <input type="text" name="company" autocomplete="organization" maxlength={150} value={values.company} aria-invalid={bad("company")} aria-describedby={err("company") ? "company-err" : undefined} />
            <FieldError id="company-err" msg={err("company")} />
          </label>
          <div class="only-company split">
            <label>
              {ct(lang, "reg.country")}
              <select name="country">
                {COUNTRIES.map((c) => <option value={c} selected={values.country === c}>{ct(lang, `country.${c}`)}</option>)}
              </select>
            </label>
            <label>
              {ct(lang, "reg.voen")}
              <input type="text" name="voen" inputmode="numeric" maxlength={30} value={values.voen} aria-invalid={bad("voen")} aria-describedby="voen-hint" />
              <span class="hint" id="voen-hint">{err("voen") ?? ct(lang, "reg.voenHint")}</span>
            </label>
          </div>
          <label class="only-company">
            <span class="lbl">{ct(lang, "reg.contact")} {req}</span>
            <input type="text" name="contact" autocomplete="name" maxlength={100} value={values.contact} aria-invalid={bad("contact")} aria-describedby={err("contact") ? "contact-err" : undefined} />
            <FieldError id="contact-err" msg={err("contact")} />
          </label>
          <label>
            <span class="lbl">{ct(lang, "reg.email")} {req}</span>
            <input type="email" name="email" id="email" autocomplete="email" required maxlength={150} value={values.email} aria-invalid={bad("email")} aria-describedby={err("email") ? "email-err" : undefined} />
            <FieldError id="email-err" msg={err("email")} />
          </label>
          <label>
            <span class="lbl">{ct(lang, "reg.password")} {req}</span>
            <input type="password" name="password" id="password" autocomplete="new-password" required maxlength={200} aria-invalid={bad("password")} aria-describedby={err("password") ? "pwRules password-err" : "pwRules"} />
            <FieldError id="password-err" msg={err("password")} />
          </label>
          <PwRules lang={lang} />
          <label>
            {ct(lang, "reg.language")}
            <select name="lang">
              {LANG_ORDER.map((l) => <option value={l} selected={values.lang === l}>{LANG_NAMES[l]}</option>)}
            </select>
            <span class="hint">{ct(lang, "reg.languageHint")}</span>
          </label>
          <label class="check">
            <input type="checkbox" name="agree" value="1" required checked={values.agree} aria-invalid={bad("agree")} />
            <span>
              {fill(ct(lang, "reg.agree"), {
                terms: <a href={`/${lang}/terms`} target="_blank" rel="noopener">{ct(lang, "reg.terms")}</a>,
                privacy: <a href={`/${lang}/privacy`} target="_blank" rel="noopener">{ct(lang, "reg.privacy")}</a>,
              })}
            </span>
          </label>
          <FieldError id="agree-err" msg={err("agree")} />
          <TurnstileBox siteKey={turnstile} action="customer_register" />
          <button type="submit" class="btn btn-primary btn-block">{ct(lang, "reg.submit")}</button>
          <p class="form-foot">{ct(lang, "reg.have")} <a href={`/account/login${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`}>{ct(lang, "login.title")}</a></p>
        </form>
      </AuthFrame>
    </Shell>
  );
}

// ---------- verify ----------
export function VerifyPage({ lang, csrf, turnstile, path, email, error, notice, cooldown, canChangeEmail, account }: Base & {
  email: string; error?: string; notice?: string; cooldown: number; canChangeEmail: boolean; account: boolean;
}) {
  return (
    <Shell lang={lang} title={ct(lang, "verify.title")} turnstile={turnstile} path={path} account={account ? { csrf } : null}>
      <AuthFrame>
        <div class="glass-card contact-form cp-form">
          <div>
            <h1>{ct(lang, "verify.title")}</h1>
            <p class="lead">{fill(ct(lang, "verify.lead"), { email: <strong>{email}</strong> })}</p>
          </div>
          {error ? <Notice kind="error"><p>{error}</p></Notice> : null}
          {notice ? <Notice kind="info"><p>{notice}</p></Notice> : null}
          <form class="cp-form-inner" method="post" action="/account/verify">
            <Csrf token={csrf} />
            <label for="code">
              {ct(lang, "verify.codeLabel")}
              <input class="code-input" id="code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength={6} pattern="[0-9]{6}" placeholder="••••••" required autofocus />
            </label>
            <p class="code-help">{ct(lang, "verify.help")}</p>
            <button type="submit" class="btn btn-primary btn-block">{ct(lang, "verify.submit")}</button>
          </form>
          <form class="btn-row btn-row--between" method="post" action="/account/verify/resend">
            <Csrf token={csrf} />
            <button type="submit" class="btn btn-glass btn-sm" id="resendBtn" disabled={cooldown > 0} aria-describedby="cool" data-cooldown={String(cooldown)}>{ct(lang, "verify.resend")}</button>
            <span class="code-help" id="cool" data-template={ct(lang, "verify.cooldown")}>{cooldown > 0 ? ct(lang, "verify.cooldown", { n: cooldown }) : ""}</span>
          </form>
          {canChangeEmail ? <p class="form-foot">{ct(lang, "verify.wrong")} <a href="/account/register">{ct(lang, "verify.change")}</a></p> : null}
        </div>
      </AuthFrame>
    </Shell>
  );
}

/** "Confirm my email" step behind the emailed link (the link itself changes nothing). */
export function ConfirmEmailPage({ lang, csrf, path, token }: Omit<Base, "turnstile"> & { token: string }) {
  return (
    <Shell lang={lang} title={ct(lang, "verify.confirmTitle")} path={path}>
      <AuthFrame>
        <form class="glass-card contact-form cp-form" method="post" action="/account/verify/confirm">
          <Csrf token={csrf} />
          <input type="hidden" name="token" value={token} />
          <div>
            <h1>{ct(lang, "verify.confirmTitle")}</h1>
            <p class="lead">{ct(lang, "verify.confirmLead")}</p>
          </div>
          <button type="submit" class="btn btn-primary btn-block">{ct(lang, "verify.confirmBtn")}</button>
        </form>
      </AuthFrame>
    </Shell>
  );
}

/** Used for an invalid/used verification or reset link. */
export function LinkInvalidPage({ lang, turnstile, path, kind }: Omit<Base, "csrf"> & { kind: "verify" | "reset" }) {
  const title = kind === "verify" ? ct(lang, "verify.linkBadTitle") : ct(lang, "reset.invalidTitle");
  return (
    <Shell lang={lang} title={title} turnstile={turnstile} path={path}>
      <AuthFrame>
        <div class="glass-card contact-form cp-form">
          <div>
            <h1>{title}</h1>
            <p class="lead">{kind === "verify" ? ct(lang, "verify.linkBad") : ct(lang, "reset.invalid")}</p>
          </div>
          <div class="btn-row">
            <a class="btn btn-primary" href={kind === "verify" ? "/account/verify" : "/account/forgot"}>{kind === "verify" ? ct(lang, "verify.requestNew") : ct(lang, "reset.requestNew")}</a>
            <a class="btn btn-glass" href="/account/login">{ct(lang, "login.title")}</a>
          </div>
        </div>
      </AuthFrame>
    </Shell>
  );
}

// ---------- login ----------
export type LoginMode = "normal" | "limited" | "locked" | "expired";

const FLASH: Record<string, CKey> = { verified: "login.verified", reset: "login.resetDone", deleted: "login.deleted" };
export const isFlash = (k: string | undefined): k is string => !!k && k in FLASH;

export function LoginPage({ lang, csrf, turnstile, path, mode, email, next, error, flash, lockedUntil }: Base & {
  mode: LoginMode; email: string; next: string; error?: string; flash?: string; lockedUntil?: number;
}) {
  const disabled = mode === "limited" || mode === "locked";
  const title = mode === "expired" ? ct(lang, "login.expiredTitle") : ct(lang, "login.title");
  return (
    <Shell lang={lang} title={title} turnstile={turnstile} path={path}>
      <AuthFrame>
        <form class="glass-card contact-form cp-form" method="post" action="/account/login" data-turnstile-form>
          <Csrf token={csrf} />
          <input type="hidden" name="next" value={next} />
          <div>
            <h1>{title}</h1>
            {mode === "normal" ? <p class="lead">{ct(lang, "login.lead")}</p> : null}
          </div>
          {mode === "expired" ? <Notice kind="info" role="status"><p>{ct(lang, "login.expired")}</p></Notice> : null}
          {mode === "limited" ? <Notice kind="error"><p>{ct(lang, "login.limited")}</p></Notice> : null}
          {mode === "locked" && lockedUntil ? (
            <Notice kind="error">
              <p>{fill(ct(lang, "login.locked"), { time: <LocalTime ms={lockedUntil} lang={lang} kind="time" suffix={ct(lang, "login.yourTime")} /> })}</p>
            </Notice>
          ) : null}
          {flash && isFlash(flash) ? <Notice kind="ok"><p>{ct(lang, FLASH[flash])}</p></Notice> : null}
          {error ? <Notice kind="error"><p>{error}</p></Notice> : null}
          <label>
            {ct(lang, "login.email")}
            <input type="email" name="email" autocomplete="username" required maxlength={150} value={email} disabled={disabled} />
          </label>
          <label>
            {ct(lang, "login.password")}
            <input type="password" name="password" autocomplete="current-password" required maxlength={200} disabled={disabled} />
          </label>
          {disabled ? null : <p class="form-foot form-foot--left"><a href="/account/forgot">{ct(lang, "login.forgot")}</a></p>}
          {disabled ? null : <TurnstileBox siteKey={turnstile} action="customer_login" />}
          <button type="submit" class="btn btn-primary btn-block" disabled={disabled}>{ct(lang, "login.submit")}</button>
          {disabled ? (
            <p class="form-foot"><a href="/account/forgot">{ct(lang, "login.reset")}</a></p>
          ) : mode === "expired" ? (
            <p class="form-foot"><a href="/account/forgot">{ct(lang, "login.reset")}</a></p>
          ) : (
            <p class="form-foot">{ct(lang, "login.new")} <a href={`/account/register${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`}>{ct(lang, "login.create")}</a></p>
          )}
        </form>
      </AuthFrame>
    </Shell>
  );
}

// ---------- 2FA step ----------
export function MfaPage({ lang, csrf, path, next, recovery, error, supportHref }: Omit<Base, "turnstile"> & { next: string; recovery: boolean; error?: string; supportHref: string }) {
  return (
    <Shell lang={lang} title={ct(lang, "mfa.title")} path={path}>
      <AuthFrame>
        <form class="glass-card contact-form cp-form" method="post" action="/account/login/2fa">
          <Csrf token={csrf} />
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="mode" value={recovery ? "recovery" : "totp"} />
          <div>
            <h1>{ct(lang, "mfa.title")}</h1>
            <p class="lead">{recovery ? ct(lang, "mfa.recoveryLead") : ct(lang, "mfa.lead")}</p>
          </div>
          {error ? <Notice kind="error"><p>{error}</p></Notice> : null}
          <label for="otp">
            {recovery ? ct(lang, "mfa.recoveryLabel") : ct(lang, "mfa.codeLabel")}
            {recovery ? (
              <input class="code-input code-input--recovery" id="otp" name="code" type="text" autocomplete="off" maxlength={12} placeholder="xxxx-xxxx" required autofocus />
            ) : (
              <input class="code-input" id="otp" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength={6} pattern="[0-9]{6}" placeholder="••••••" required autofocus />
            )}
          </label>
          <button type="submit" class="btn btn-primary btn-block">{ct(lang, "mfa.submit")}</button>
          <p class="form-foot"><a href={recovery ? "/account/login/2fa" : "/account/login/2fa?mode=recovery"}>{recovery ? ct(lang, "mfa.useApp") : ct(lang, "mfa.useRecovery")}</a></p>
          <p class="form-foot">{fill(ct(lang, "mfa.lost"), { link: <a href={supportHref}>{ct(lang, "mfa.lostLink")}</a> })}</p>
        </form>
      </AuthFrame>
    </Shell>
  );
}

// ---------- forgot / reset password ----------
export function ForgotPage({ lang, csrf, turnstile, path, sent, error }: Base & { sent: boolean; error?: string }) {
  return (
    <Shell lang={lang} title={ct(lang, "forgot.title")} turnstile={turnstile} path={path}>
      <AuthFrame>
        {sent ? (
          <div class="glass-card contact-form cp-form">
            <div>
              <h1>{ct(lang, "verify.title")}</h1>
              <p class="lead">{ct(lang, "forgot.sent")}</p>
            </div>
            <a class="btn btn-glass" href="/account/login">{ct(lang, "forgot.back")}</a>
          </div>
        ) : (
          <form class="glass-card contact-form cp-form" method="post" action="/account/forgot" data-turnstile-form>
            <Csrf token={csrf} />
            <div>
              <h1>{ct(lang, "forgot.title")}</h1>
              <p class="lead">{ct(lang, "forgot.lead")}</p>
            </div>
            {error ? <Notice kind="error"><p>{error}</p></Notice> : null}
            <label>
              {ct(lang, "login.email")}
              <input type="email" name="email" autocomplete="username" required maxlength={150} />
            </label>
            <TurnstileBox siteKey={turnstile} action="customer_reset" />
            <button type="submit" class="btn btn-primary btn-block">{ct(lang, "forgot.submit")}</button>
            <p class="form-foot"><a href="/account/login">{ct(lang, "forgot.back")}</a></p>
          </form>
        )}
      </AuthFrame>
    </Shell>
  );
}

export function ResetPage({ lang, csrf, path, error }: Omit<Base, "turnstile"> & { error?: string }) {
  return (
    <Shell lang={lang} title={ct(lang, "reset.title")} path={path}>
      <AuthFrame>
        <form class="glass-card contact-form cp-form" method="post" action="/account/reset">
          <Csrf token={csrf} />
          <div>
            <h1>{ct(lang, "reset.title")}</h1>
          </div>
          {error ? <Notice kind="error"><p>{error}</p></Notice> : null}
          <label>
            {ct(lang, "reset.new")}
            <input type="password" name="password" id="password" autocomplete="new-password" required maxlength={200} aria-describedby="pwRules" />
          </label>
          <PwRules lang={lang} />
          <label>
            {ct(lang, "reset.repeat")}
            <input type="password" name="password2" autocomplete="new-password" required maxlength={200} />
          </label>
          <button type="submit" class="btn btn-primary btn-block">{ct(lang, "reset.submit")}</button>
        </form>
      </AuthFrame>
    </Shell>
  );
}

