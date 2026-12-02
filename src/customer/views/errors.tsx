/** @jsxImportSource hono/jsx */
// Error, not-found and "temporarily unavailable" pages of the customer panel (prototype: error, not-found).
import { turnstileSiteKey } from "../../lib/turnstile";
import { ct, type CKey } from "../i18n";
import type { CCtx } from "../security";
import { CenterFrame, Shell } from "./layout";

export type ErrorKind = "error" | "notfound" | "unavailable" | "form";

const SUPPORT = (lang: string) => `/${lang}/contact`; // becomes /account/support when the Support module ships

export function errorPage(c: CCtx, status: 403 | 404 | 500 | 503, kind: ErrorKind) {
  const lang = c.get("lang");
  const rid = c.get("rid") || "";
  const loggedIn = !!c.get("acct");
  const keys: Record<ErrorKind, { icon: string; title: CKey; text: CKey }> = {
    error: { icon: "⚠️", title: "err.title", text: "err.text" },
    notfound: { icon: "🔎", title: "nf.title", text: "nf.text" },
    unavailable: { icon: "🛠️", title: "unavailable.title", text: "unavailable.text" },
    form: { icon: "⏱️", title: "err.title", text: "form.expired" },
  };
  const k = keys[kind];
  const page = (
    <Shell lang={lang} title={ct(lang, k.title)} account={loggedIn ? { csrf: "" } : null} turnstile={turnstileSiteKey(c.env)}>
      <CenterFrame>
        <section class="glass-card cp-card cp-center">
          <span aria-hidden="true" class="cp-icon">{k.icon}</span>
          <h1 class="acct-title">{ct(lang, k.title)}</h1>
          <p class="cp-center-text">{ct(lang, k.text)}</p>
          {kind === "error" && rid ? (
            <p>
              <span class="key-box">{ct(lang, "err.ref", { ref: rid })}</span>
            </p>
          ) : null}
          <div class="cp-actions cp-actions--center">
            {kind === "notfound" || kind === "form" || c.req.method !== "GET" ? (
              <a class="btn btn-primary" href="/account">{ct(lang, "nf.go")}</a>
            ) : (
              <a class="btn btn-primary" href={new URL(c.req.url).pathname}>{ct(lang, "err.retry")}</a>
            )}
            <a class="btn btn-glass" href={SUPPORT(lang)}>{ct(lang, "err.support")}</a>
          </div>
        </section>
      </CenterFrame>
    </Shell>
  );
  return c.html("<!doctype html>" + page.toString(), status);
}
