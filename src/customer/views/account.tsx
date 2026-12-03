/** @jsxImportSource hono/jsx */
// Account area: overview, profile, security (2FA, password, sessions, deletion). Prototype: dashboard-new,
// profile, security, delete-blocked, delete-confirm.
import { LANG_NAMES, type Lang } from "../../i18n/strings";
import type { DeletionBlocker } from "../account/deletion";
import { ct, type CKey } from "../i18n";
import type { SessionListItem } from "../model/sessions";
import type { DashData } from "../dashboard";
import { STATUS_KEY } from "../dashboard";
import { renderNotification } from "./notif";
import type { PanelState } from "../panel";
import { makeQr, qrPath } from "../qr";
import { PanelFrame, Shell } from "./layout";
import { Csrf, FieldError, LocalTime, Notice, PwRules, fill, money } from "./ui";

interface Base { lang: Lang; csrf: string; path: string; panel: PanelState }

const LANG_ORDER: Lang[] = ["en", "az", "de"];
const COUNTRIES = ["AZ", "DE", "OTHER"] as const;

// ---------- overview ----------
export function OverviewPage({ lang, csrf, path, panel, name, company, email, verified, data }: Base & { name: string; company: string; email: string; verified: boolean; data: DashData }) {
  // First visit (nothing ordered or paid yet): the "Welcome" variant (prototype: dashboard-new); otherwise "Hello" (dashboard).
  const fresh = data.orders.length === 0 && data.payments.length === 0 && data.inputNeeded.length === 0;
  const tz = ct(lang, "ov.leadTz").split("{tz}");
  return (
    <Shell lang={lang} title={ct(lang, "nav.overview")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="overview" csrf={csrf} path={path} panel={panel}>
        <h1 class="acct-title">{ct(lang, fresh ? "ov.title" : "ov.hello", { name })}</h1>
        <p class="acct-lead">
          {fresh ? ct(lang, "ov.lead") : (
            <>
              {company ? `${company} · ` : ""}
              {tz[0]}
              <span data-tz>{ct(lang, "profile.tzFallback")}</span>
              {tz[1] ?? ""}
            </>
          )}
        </p>
        {verified ? null : (
          <Notice kind="warn" role="status">
            <p>
              <strong>{ct(lang, "ov.verifyTitle")}</strong> {ct(lang, "ov.verifyText", { email })}
            </p>
            <div class="cp-actions">
              <a class="btn btn-glass btn-sm" href="/account/verify">{ct(lang, "ov.enterCode")}</a>
              <form class="plain-form" method="post" action="/account/verify/resend">
                <Csrf token={csrf} />
                <button type="submit" class="btn btn-primary btn-sm">{ct(lang, "verify.resend")}</button>
              </form>
            </div>
          </Notice>
        )}
        <div class="cp-grid">
          <div class="cp-stack">
            {data.inputNeeded.length ? (
              <section class="glass-card glass-card--accent cp-card" aria-labelledby="h-input">
                <h2 id="h-input">{ct(lang, "ov.inputTitle")}</h2>
                <p class="card-hint">{ct(lang, "ov.inputHint")}</p>
                <ul class="cp-list">
                  {data.inputNeeded.map((i) => (
                    <li class="cp-row">
                      <span><strong>{i.title}</strong><small>{i.sub}</small></span>
                      <a class={i.action === "fill" ? "btn btn-primary btn-sm" : "btn btn-glass btn-sm"} href={i.href}>{ct(lang, i.action === "fill" ? "ov.fillIn" : "del.view")}</a>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <section class="glass-card cp-card" aria-labelledby="h-orders">
              <h2 id="h-orders">{ct(lang, "ov.ordersTitle")}</h2>
              {data.orders.length ? (
                <>
                  <ul class="cp-list">
                    {data.orders.map((o) => (
                      <li class="cp-row">
                        <span><strong>{o.title}</strong><small>{o.sub}</small></span>
                        <span class="cp-actions">
                          <span class={`status-badge status-badge--${o.status}`}>{ct(lang, STATUS_KEY[o.status])}</span>
                          <a class="link" href={o.href}>{ct(lang, "del.open")}</a>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p class="cp-link-row"><a class="link" href="/account/orders">{ct(lang, "ov.allOrders")}</a></p>
                </>
              ) : (
                <div class="cp-empty">
                  <span class="big" aria-hidden="true">📦</span>
                  {ct(lang, "ov.ordersEmpty")}
                  <br />
                  <a class="btn btn-primary btn-sm" href={`/${lang}/pricing`}>{ct(lang, "ov.seeServices")}</a>
                </div>
              )}
            </section>
            {fresh ? (
              <section class="glass-card cp-card" aria-labelledby="h-how">
                <h2 id="h-how">{ct(lang, "ov.howTitle")}</h2>
                <ol class="check-list cp-steps">
                  <li>{ct(lang, "ov.how1")}</li>
                  <li>{ct(lang, "ov.how2")}</li>
                  <li>{ct(lang, "ov.how3")}</li>
                  <li>{ct(lang, "ov.how4")}</li>
                </ol>
              </section>
            ) : null}
          </div>
          <div class="cp-stack">
            <section class="glass-card cp-card" aria-labelledby="h-msg">
              <h2 id="h-msg">{ct(lang, "ov.msgTitle")}</h2>
              {data.messages.length ? (
                <ul class="cp-list">
                  {data.messages.map((m) => (
                    <li class="cp-row">
                      <span><strong>{m.count === 1 ? ct(lang, "ov.msgOne") : ct(lang, "ov.msgMany", { n: m.count })}</strong><small>{m.sub}</small></span>
                      <a class="link" href={m.href}>{ct(lang, "ov.read")}</a>
                    </li>
                  ))}
                </ul>
              ) : (
                <div class="cp-empty">{ct(lang, "ov.msgEmpty")}</div>
              )}
            </section>
            <section class="glass-card cp-card" aria-labelledby="h-pay">
              <h2 id="h-pay">{ct(lang, "ov.payTitle")}</h2>
              {data.payments.length ? (
                <ul class="cp-list">
                  {data.payments.map((p) => (
                    <li class="cp-row">
                      <span>
                        <strong class="money">{money(lang, p.amountCents, p.currency)}</strong>
                        <small><LocalTime ms={p.paidAt} lang={lang} kind="date" /> · {p.receiptNo}</small>
                      </span>
                      <a class="link" href={p.href}>{ct(lang, "ov.receipt")}</a>
                    </li>
                  ))}
                </ul>
              ) : (
                <div class="cp-empty">{ct(lang, "ov.payEmpty")}</div>
              )}
            </section>
            <section class="glass-card cp-card" aria-labelledby="h-not">
              <h2 id="h-not">{ct(lang, "ov.notTitle")}</h2>
              {data.notifications.length ? (
                <>
                  <ul class="cp-list">
                    {data.notifications.map((n) => (
                      <li class="cp-row">
                        <span>
                          {renderNotification(lang, n)}
                          <small><LocalTime ms={n.createdAt} lang={lang} kind="datetime" /></small>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p class="cp-link-row"><a class="link" href="/account/notifications">{ct(lang, "ov.allNot")}</a></p>
                </>
              ) : (
                <div class="cp-empty">{ct(lang, "ov.notEmpty")}</div>
              )}
            </section>
          </div>
        </div>
      </PanelFrame>
    </Shell>
  );
}

// ---------- profile ----------
export interface ProfileForm {
  type: "individual" | "company";
  email: string;
  verified: boolean;
  fullName: string;
  companyName: string;
  contactPerson: string;
  country: string;
  voen: string;
  phone: string;
  lang: Lang;
}

export function ProfilePage({ lang, csrf, path, panel, v, errors, saved }: Base & { v: ProfileForm; errors: Record<string, string>; saved: boolean }) {
  const company = v.type === "company";
  const bad = (k: string) => (errors[k] ? "true" : undefined);
  const tzParts = ct(lang, "profile.tz").split("{tz}");
  return (
    <Shell lang={lang} title={ct(lang, "profile.title")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="profile" csrf={csrf} path={path} panel={panel}>
        <h1 class="acct-title">{ct(lang, "profile.title")}</h1>
        <p class="acct-lead">{company ? ct(lang, "profile.leadCompany") : ct(lang, "profile.leadIndividual")}</p>
        {saved ? <Notice kind="ok"><p>{ct(lang, "profile.saved")}</p></Notice> : null}
        {Object.keys(errors).length ? <Notice kind="error"><p>{ct(lang, "form.fixErrors")}</p></Notice> : null}
        <form class="glass-card contact-form cp-form cp-form--wide" method="post" action="/account/profile" novalidate>
          <Csrf token={csrf} />
          <div class="split">
            <label>
              {ct(lang, "profile.type")}
              <input type="text" value={company ? ct(lang, "reg.company") : ct(lang, "reg.individual")} readonly aria-describedby="type-h" />
              <span class="hint" id="type-h">{ct(lang, "profile.typeHint")}</span>
            </label>
            <label for="p-email">
              {ct(lang, "profile.email")}
              <input id="p-email" type="email" value={v.email} readonly />
              {v.verified ? <span class="field-ok">{ct(lang, "profile.verified")}</span> : <span class="field-error">{ct(lang, "profile.notVerified")}</span>}
            </label>
          </div>
          {company ? (
            <>
              <label for="p-co">
                {ct(lang, "reg.companyName")}
                <input id="p-co" name="company" type="text" maxlength={150} value={v.companyName} aria-invalid={bad("company")} />
                <FieldError id="co-err" msg={errors.company} />
              </label>
              <div class="split">
                <label for="p-cty">
                  {ct(lang, "reg.country")}
                  <select id="p-cty" name="country">
                    {COUNTRIES.map((c) => <option value={c} selected={v.country === c}>{ct(lang, `country.${c}`)}</option>)}
                  </select>
                </label>
                <label for="p-voen">
                  {ct(lang, "profile.voen")}
                  <input id="p-voen" name="voen" type="text" inputmode="numeric" maxlength={30} value={v.voen} aria-invalid={bad("voen")} />
                  <FieldError id="voen-err" msg={errors.voen} />
                </label>
              </div>
              <div class="split">
                <label for="p-cp">
                  {ct(lang, "reg.contact")}
                  <input id="p-cp" name="contact" type="text" maxlength={100} value={v.contactPerson} aria-invalid={bad("contact")} />
                  <FieldError id="cp-err" msg={errors.contact} />
                </label>
                <label for="p-ph">
                  {ct(lang, "profile.phone")}
                  <input id="p-ph" name="phone" type="tel" autocomplete="tel" maxlength={30} value={v.phone} aria-invalid={bad("phone")} />
                  <FieldError id="ph-err" msg={errors.phone} />
                </label>
              </div>
            </>
          ) : (
            <div class="split">
              <label for="p-name">
                {ct(lang, "reg.fullName")}
                <input id="p-name" name="name" type="text" autocomplete="name" maxlength={100} value={v.fullName} aria-invalid={bad("name")} />
                <FieldError id="name-err" msg={errors.name} />
              </label>
              <label for="p-ph">
                {ct(lang, "profile.phone")}
                <input id="p-ph" name="phone" type="tel" autocomplete="tel" maxlength={30} value={v.phone} aria-invalid={bad("phone")} />
                <FieldError id="ph-err" msg={errors.phone} />
              </label>
            </div>
          )}
          <label for="p-lang">
            {ct(lang, "reg.language")}
            <select id="p-lang" name="lang">
              {LANG_ORDER.map((l) => <option value={l} selected={v.lang === l}>{LANG_NAMES[l]}</option>)}
            </select>
          </label>
          <p class="form-note form-note--left">
            {tzParts[0]}
            <span data-tz>{ct(lang, "profile.tzFallback")}</span>
            {tzParts[1] ?? ""}
          </p>
          <button type="submit" class="btn btn-primary cp-self-start">{ct(lang, "profile.save")}</button>
        </form>
      </PanelFrame>
    </Shell>
  );
}

// ---------- security ----------
function Qr({ text, label }: { text: string; label: string }) {
  const m = makeQr(text);
  const q = 4; // quiet zone
  const n = m.size + q * 2;
  return (
    <svg class="qr" viewBox={`0 0 ${n} ${n}`} role="img" aria-label={label} shape-rendering="crispEdges">
      <rect width={n} height={n} fill="#ffffff" />
      <path d={qrPath(m)} fill="#0B1120" transform={`translate(${q} ${q})`} />
    </svg>
  );
}

export function blockerSummary(lang: Lang, blockers: DeletionBlocker[]): string {
  const orders = blockers.filter((b) => b.kind === "open_order").length;
  const unpaid = blockers.filter((b) => b.kind === "unpaid_balance").length;
  const parts: string[] = [];
  if (orders) parts.push(orders === 1 ? ct(lang, "del.orders1") : ct(lang, "del.ordersN", { n: orders }));
  if (unpaid) parts.push(unpaid === 1 ? ct(lang, "del.unpaid1") : ct(lang, "del.unpaidN", { n: unpaid }));
  return parts.join(` ${ct(lang, "del.and")} `);
}

const SEC_FLASH: Record<string, CKey> = { "2fa-off": "sec.tfaOffDone", revoked: "sec.revoked", pw: "sec.pwDone" };
export const isSecFlash = (k: string | undefined): k is string => !!k && k in SEC_FLASH;

export function SecurityPage({ lang, csrf, path, panel, mfaOn, recoveryCodes, sessions, blockers, flash, pwError, offError, exportError }: Base & {
  mfaOn: boolean;
  /** Plain recovery codes, shown exactly once right after 2FA was turned on. */
  recoveryCodes: string[] | null;
  sessions: SessionListItem[];
  blockers: DeletionBlocker[];
  flash?: string;
  pwError?: string;
  offError?: string;
  exportError?: string;
}) {
  return (
    <Shell lang={lang} title={ct(lang, "sec.title")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="security" csrf={csrf} path={path} panel={panel}>
        <h1 class="acct-title">{ct(lang, "sec.title")}</h1>
        <p class="acct-lead">{ct(lang, "sec.lead")}</p>
        {flash && isSecFlash(flash) ? <Notice kind="ok"><p>{ct(lang, SEC_FLASH[flash])}</p></Notice> : null}
        <div class="cp-stack cp-stack--narrow">
          {recoveryCodes ? (
            <section class="glass-card cp-card" aria-labelledby="rec-h">
              <Notice kind="ok"><p>{ct(lang, "sec.tfaDone")}</p></Notice>
              <h2 id="rec-h">{ct(lang, "sec.recoveryTitle")}</h2>
              <p class="card-hint">{ct(lang, "sec.recoveryHint")}</p>
              <ul class="codes" id="recoveryCodes">
                {recoveryCodes.map((c) => <li>{c}</li>)}
              </ul>
              <div class="cp-actions">
                <button class="btn btn-glass btn-sm" type="button" data-download="recoveryCodes" data-filename="brightloop-recovery-codes.txt">{ct(lang, "sec.download")}</button>
                <button class="btn btn-glass btn-sm" type="button" data-print>{ct(lang, "sec.print")}</button>
              </div>
            </section>
          ) : null}

          <section class="glass-card cp-card" aria-labelledby="tfa-h">
            <h2 id="tfa-h">{ct(lang, "sec.tfaTitle")}</h2>
            <p class="card-hint">{ct(lang, "sec.tfaHint")}</p>
            {mfaOn ? (
              <>
                <Notice kind="ok"><p><strong>{ct(lang, "sec.tfaOn")}</strong> {ct(lang, "sec.tfaOnHint")}</p></Notice>
                <p class="card-hint">{ct(lang, "sec.tfaOffHint")}</p>
                {offError ? <Notice kind="error"><p>{offError}</p></Notice> : null}
                <form class="contact-form plain-form form-inline" method="post" action="/account/security/2fa/disable">
                  <Csrf token={csrf} />
                  <label for="off-pw">{ct(lang, "login.password")}<input id="off-pw" name="password" type="password" autocomplete="current-password" required maxlength={200} /></label>
                  <label for="off-code">{ct(lang, "sec.tfaCode")}<input id="off-code" name="code" type="text" autocomplete="one-time-code" required maxlength={12} placeholder="••••••" /></label>
                  <button class="btn btn-danger btn-sm" type="submit">{ct(lang, "sec.tfaTurnOff")}</button>
                </form>
              </>
            ) : (
              <form class="plain-form" method="post" action="/account/security/2fa/start">
                <Csrf token={csrf} />
                <button class="btn btn-primary btn-sm" type="submit">{ct(lang, "sec.tfaStart")}</button>
              </form>
            )}
          </section>

          <section class="glass-card cp-card" aria-labelledby="pw-h">
            <h2 id="pw-h">{ct(lang, "sec.pwTitle")}</h2>
            <p class="card-hint">{ct(lang, "sec.pwHint")}</p>
            {pwError ? <Notice kind="error"><p>{pwError}</p></Notice> : null}
            <form class="contact-form plain-form" method="post" action="/account/security/password">
              <Csrf token={csrf} />
              <label for="cur-pw">{ct(lang, "sec.pwCurrent")}<input id="cur-pw" name="current" type="password" autocomplete="current-password" required maxlength={200} /></label>
              <label for="password">{ct(lang, "sec.pwNew")}<input id="password" name="password" type="password" autocomplete="new-password" required maxlength={200} aria-describedby="pwRules" /></label>
              <PwRules lang={lang} />
              <label for="pw2">{ct(lang, "reset.repeat")}<input id="pw2" name="password2" type="password" autocomplete="new-password" required maxlength={200} /></label>
              <button class="btn btn-primary btn-sm cp-self-start" type="submit">{ct(lang, "sec.pwSubmit")}</button>
            </form>
          </section>

          <section class="glass-card cp-card" aria-labelledby="ses-h">
            <h2 id="ses-h">{ct(lang, "sec.sessionsTitle")}</h2>
            <ul class="cp-list">
              {sessions.map((s) => (
                <li class="cp-row">
                  <span>
                    <strong>{s.ua || ct(lang, "sec.unknownDevice")}</strong>
                    <small>{s.current ? ct(lang, "sec.thisDevice") : fill(ct(lang, "sec.lastActive"), { when: <LocalTime ms={s.lastSeenAt} lang={lang} kind="datetime" /> })}</small>
                  </span>
                  {s.current ? (
                    <span class="status-badge status-badge--in_progress">{ct(lang, "sec.current")}</span>
                  ) : (
                    <form class="plain-form" method="post" action="/account/security/sessions/revoke">
                      <Csrf token={csrf} />
                      <input type="hidden" name="sid" value={s.publicId} />
                      <button type="submit" class="btn btn-glass btn-sm">{ct(lang, "sec.signOut")}</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            <form class="cp-actions cp-actions--top plain-form" method="post" action="/account/security/sessions/revoke-all">
              <Csrf token={csrf} />
              <button type="submit" class="btn btn-glass btn-sm">{ct(lang, "sec.signOutAll")}</button>
            </form>
          </section>

          <section class="glass-card cp-card" aria-labelledby="dl-h">
            <h2 id="dl-h">{ct(lang, "sec.exportTitle")}</h2>
            <p class="card-hint">{ct(lang, "sec.exportHint")}</p>
            {exportError ? <Notice kind="error"><p>{exportError}</p></Notice> : null}
            <form class="contact-form plain-form form-inline" method="post" action="/account/security/export">
              <Csrf token={csrf} />
              <label for="exp-pw">{ct(lang, "sec.exportPw")}<input id="exp-pw" name="password" type="password" autocomplete="current-password" required maxlength={200} /></label>
              <button class="btn btn-glass btn-sm" type="submit">{ct(lang, "sec.exportBtn")}</button>
            </form>
          </section>

          <section class="glass-card cp-card danger-zone" aria-labelledby="del-h">
            <h2 id="del-h">{ct(lang, "sec.deleteTitle")}</h2>
            {blockers.length ? (
              <Notice kind="warn">
                <p>
                  {fill(ct(lang, "sec.deleteBlockedNote"), { summary: <strong>{blockerSummary(lang, blockers)}</strong> })}{" "}
                  <a class="link" href="/account/security/delete">{ct(lang, "sec.seeDetails")}</a>
                </p>
              </Notice>
            ) : null}
            <p class="card-hint">{ct(lang, "sec.deleteHint")}</p>
            {blockers.length ? (
              <button class="btn btn-danger btn-sm" type="button" disabled>{ct(lang, "sec.deleteBtn")}</button>
            ) : (
              <a class="btn btn-danger btn-sm" href="/account/security/delete">{ct(lang, "sec.deleteBtn")}</a>
            )}
          </section>
        </div>
      </PanelFrame>
    </Shell>
  );
}

/** 2FA setup: QR code + key + confirmation code (prototype: security, first card). */
export function TfaSetupPage({ lang, csrf, path, panel, secret, uri, error }: Base & { secret: string; uri: string; error?: string }) {
  return (
    <Shell lang={lang} title={ct(lang, "sec.tfaTitle")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="security" csrf={csrf} path={path} panel={panel}>
        <a class="back-link-top" href="/account/security">{ct(lang, "del.back")}</a>
        <h1 class="acct-title">{ct(lang, "sec.tfaTitle")}</h1>
        <div class="cp-stack cp-stack--narrow">
          <section class="glass-card cp-card" aria-labelledby="tfa-h">
            <h2 id="tfa-h">{ct(lang, "sec.tfaStart")}</h2>
            <p class="card-hint">{ct(lang, "sec.tfaHint")}</p>
            <ol class="check-list cp-steps">
              <li>{ct(lang, "sec.tfaStep1")}</li>
              <li>{ct(lang, "sec.tfaStep2")}</li>
              <li>{ct(lang, "sec.tfaStep3")}</li>
            </ol>
            <div class="setup-grid">
              <Qr text={uri} label="QR" />
              <div>
                <p>{ct(lang, "sec.tfaCantScan")}</p>
                <p class="cp-key"><span class="key-box">{secret.replace(/(.{4})/g, "$1 ").trim()}</span></p>
                {error ? <Notice kind="error"><p>{error}</p></Notice> : null}
                <p class="card-hint">{ct(lang, "sec.tfaEnableHint")}</p>
                <form class="contact-form plain-form form-inline" method="post" action="/account/security/2fa/enable">
                  <Csrf token={csrf} />
                  <label for="tfa-pw">{ct(lang, "login.password")}<input id="tfa-pw" name="current" type="password" autocomplete="current-password" required maxlength={200} autofocus /></label>
                  <label for="tfa">{ct(lang, "sec.tfaCode")}<input id="tfa" name="code" type="text" inputmode="numeric" maxlength={6} pattern="[0-9]{6}" autocomplete="one-time-code" placeholder="••••••" required /></label>
                  <button class="btn btn-primary btn-sm" type="submit">{ct(lang, "sec.tfaTurnOn")}</button>
                </form>
              </div>
            </div>
            <form class="plain-form cp-actions--top" method="post" action="/account/security/2fa/cancel">
              <Csrf token={csrf} />
              <button class="btn btn-glass btn-sm" type="submit">{ct(lang, "sec.tfaCancel")}</button>
            </form>
          </section>
        </div>
      </PanelFrame>
    </Shell>
  );
}

// ---------- account deletion ----------
export function DeleteBlockedPage({ lang, csrf, path, panel, blockers }: Base & { blockers: DeletionBlocker[] }) {
  return (
    <Shell lang={lang} title={ct(lang, "del.title")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="security" csrf={csrf} path={path} panel={panel}>
        <a class="back-link-top" href="/account/security">{ct(lang, "del.back")}</a>
        <h1 class="acct-title">{ct(lang, "del.title")}</h1>
        <Notice kind="warn" role="status">
          <p><strong>{ct(lang, "del.blockedTitle")}</strong> {ct(lang, "del.blockedText", { summary: blockerSummary(lang, blockers) })}</p>
        </Notice>
        <section class="glass-card cp-card cp-card--narrow">
          <h2>{ct(lang, "del.settleFirst")}</h2>
          <ul class="cp-list">
            {blockers.map((b) => (
              <li class="cp-row">
                <span>
                  <strong>{b.kind === "open_order" ? ct(lang, "del.openOrder") : ct(lang, "del.unpaidBalance")}</strong>
                  <small>{b.ref} · {b.detail}</small>
                </span>
                <a class="link" href={b.href}>{b.kind === "open_order" ? ct(lang, "del.open") : ct(lang, "del.view")}</a>
              </li>
            ))}
          </ul>
          <p class="card-hint cp-note-top">{ct(lang, "del.cancelHint")}</p>
          <button type="button" class="btn btn-danger" disabled>{ct(lang, "sec.deleteBtn")}</button>
        </section>
      </PanelFrame>
    </Shell>
  );
}

export function DeleteConfirmPage({ lang, csrf, path, panel, error }: Base & { error?: string }) {
  return (
    <Shell lang={lang} title={ct(lang, "del.confirmTitle")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="security" csrf={csrf} path={path} panel={panel}>
        <a class="back-link-top" href="/account/security">{ct(lang, "del.back")}</a>
        <h1 class="acct-title">{ct(lang, "del.confirmTitle")}</h1>
        <form class="glass-card contact-form cp-form cp-form--wide danger-zone" method="post" action="/account/security/delete">
          <Csrf token={csrf} />
          <Notice kind="error"><p><strong>{ct(lang, "del.warn")}</strong> {ct(lang, "del.warnText")}</p></Notice>
          {error ? <Notice kind="error"><p>{error}</p></Notice> : null}
          <label for="dc-pw">{ct(lang, "del.password")}<input id="dc-pw" name="password" type="password" autocomplete="current-password" required maxlength={200} /></label>
          <label for="dc-t">{ct(lang, "del.typeLabel")}<input id="dc-t" name="confirm" type="text" autocomplete="off" placeholder={ct(lang, "del.word")} required maxlength={20} /></label>
          <div class="btn-row">
            <a class="btn btn-primary" href="/account/security">{ct(lang, "del.keep")}</a>
            <button class="btn btn-danger" type="submit">{ct(lang, "sec.deleteBtn")}</button>
          </div>
        </form>
      </PanelFrame>
    </Shell>
  );
}
