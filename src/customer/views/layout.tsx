/** @jsxImportSource hono/jsx */
// Customer-panel page shell. Same look as the public site (style.css) but WITHOUT the Meta Pixel / GTM / GA
// loaders, consent banner, chat widget and i18n.js: customer pages are private and must not load trackers.
import { raw } from "hono/html";
import type { Child } from "hono/jsx";
import { LANGS, LANG_NAMES, t, type Lang } from "../../i18n/strings";
import { scriptJson } from "../../lib/security";
import { ct } from "../i18n";
import { CustomerFooterLink, CustomerHeaderIcons, CustomerMobileLinks, NAV_CSS_V, NAV_JS_V } from "../nav";
import type { PanelState } from "../panel";
import { Csrf } from "./ui";

const LOGO = "/assets/logo.svg";
// Bump a ?v= value whenever the matching file in public/assets/ changes.
const CSS_V = "20261208";
const JS_V = "20261207";

export type PanelKey = "overview" | "orders" | "messages" | "notifications" | "payments" | "subscription" | "support" | "profile" | "security";

export interface ShellProps {
  lang: Lang;
  title: string;
  /** Logged-in customer (shows the account state in the header). */
  account?: { csrf: string } | null;
  /** Current path, used by the header language switch of logged-out pages. */
  path?: string;
  /** Turnstile site key, passed to account.js. */
  turnstile?: string | null;
  children: Child;
}

export function Shell(props: ShellProps) {
  const { lang } = props;
  const L = (p: string) => `/${lang}${p}`;
  const next = props.path ?? "/account";
  return (
    <html lang={lang}>
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="robots" content="noindex, nofollow" />
        <meta name="referrer" content="same-origin" />
        <meta name="theme-color" content="#0B1120" />
        <title>{props.title} · BrightLoop</title>
        <link rel="icon" type="image/svg+xml" href={LOGO} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
        {/* app.css merged into style.css 2026-12-04 (main): one render-blocking request instead of two. */}
        <link rel="stylesheet" href="/assets/style.css?v=20261204" />
        <link rel="stylesheet" href={`/assets/customer-nav.css?v=${NAV_CSS_V}`} />
        <link rel="stylesheet" href={`/assets/account.css?v=${CSS_V}`} />
        <script type="application/json" id="bl-data">{raw(scriptJson({ lang, turnstile: props.turnstile ?? null, pollMessages: !!props.account, fileTooBig: ct(lang, "file.err.toolarge"), unreadLabel: ct(lang, "nav.unread", { n: "{n}" }), autosave: { saving: ct(lang, "form.saving"), saved: ct(lang, "form.saved"), failed: ct(lang, "form.saveFailed") } }))}</script>
      </head>
      <body>
        <header class="site-header scrolled" id="siteHeader" data-solid="1">
          <div class="container nav">
            <a href={L("")} class="brand" aria-label={t(lang, "nav.home")}>
              <img src={LOGO} alt="" width="34" height="34" class="brand-mark" />
              <span class="brand-word">Bright<span>Loop</span></span>
            </a>
            <nav class="nav-links" id="navLinks" aria-label="Main">
              <a href={L("/services")}>{t(lang, "nav.services")}</a>
              <a href={L("/process")}>{t(lang, "nav.process")}</a>
              <a href={L("/pricing")}>{t(lang, "nav.pricing")}</a>
              <a href={L("/projects")}>{t(lang, "nav.projects")}</a>
              <a href={L("/blog")}>{t(lang, "nav.blog")}</a>
              <a href={L("/faq")}>{t(lang, "nav.faq")}</a>
              <CustomerMobileLinks lang={lang} loggedIn={!!props.account} />
              <a href={L("/contact")} class="btn btn-primary btn-sm nav-cta-mobile">{t(lang, "nav.cta")}</a>
            </nav>
            <div class="nav-actions">
              {props.account ? null : (
                <details class="lang-menu" id="langMenu">
                  <summary class="lang-toggle" aria-label={t(lang, "lang.switch")}>{lang.toUpperCase()}</summary>
                  <ul class="lang-list">
                    {LANGS.map((l) => (
                      <li>
                        <a href={`/account/lang?l=${l}&next=${encodeURIComponent(next)}`} hreflang={l} lang={l} aria-current={l === lang ? "true" : undefined}>
                          <span class="lang-code">{l.toUpperCase()}</span> {LANG_NAMES[l]}
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <CustomerHeaderIcons lang={lang} loggedIn={!!props.account} />
              <a href={L("/contact")} class="btn btn-primary btn-sm nav-cta">{t(lang, "nav.cta")}</a>
              <button class="menu-btn" id="menuBtn" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="navLinks">
                <span></span><span></span><span></span>
              </button>
            </div>
          </div>
        </header>

        {props.children}

        <footer class="site-footer">
          <div class="container footer-inner">
            <a href={L("")} class="brand brand--small" aria-label={t(lang, "nav.home")}>
              <img src={LOGO} alt="" width="24" height="24" class="brand-mark" />
              <span class="brand-word">Bright<span>Loop</span></span>
            </a>
            <span class="footer-copy">© {new Date().getFullYear()} BrightLoop. <span>{t(lang, "footer.rights")}</span></span>
            <div class="footer-links">
              <a href={L("/blog")}>{t(lang, "nav.blog")}</a>
              <CustomerFooterLink lang={lang} />
              <a href={L("/privacy")}>{t(lang, "footer.privacy")}</a>
              <a href={L("/impressum")}>{t(lang, "footer.impressum")}</a>
              <a href="mailto:office@brightloop.live">Email</a>
            </div>
          </div>
        </footer>
        <script src={`/assets/customer-nav.js?v=${NAV_JS_V}`}></script>
        <script src={`/assets/account.js?v=${JS_V}`}></script>
      </body>
    </html>
  );
}

/** Narrow centred card on the hero background: login, register, verify, reset. */
export function AuthFrame({ children }: { children: Child }) {
  return (
    <main class="hero cp-auth">
      <div class="hero-bg" aria-hidden="true"><span class="rod rod--1"></span><span class="rod rod--3"></span><span class="rod rod--5"></span></div>
      <div class="cp-narrow">{children}</div>
    </main>
  );
}

/** Full-width centred content: error and not-found cards. */
export function CenterFrame({ children }: { children: Child }) {
  return (
    <main class="cp-main">
      <div class="container">{children}</div>
    </main>
  );
}

/** Account area: side navigation + content. */
export function PanelFrame({ lang, active, csrf, path, panel, children }: { lang: Lang; active: PanelKey; csrf: string; path: string; panel: PanelState; children: Child }) {
  const item = (key: PanelKey, href: string, label: string, badge = 0) => (
    <a href={href} aria-current={active === key ? "page" : undefined}>
      {label}
      {badge > 0 ? <span class="nav-badge" role="img" aria-label={ct(lang, "nav.unread", { n: badge })}>{badge > 99 ? "99+" : badge}</span> : null}
    </a>
  );
  return (
    <main class="cp-main">
      <div class="container acct-shell">
        <nav class="acct-nav" aria-label={ct(lang, "nav.aria")}>
          {item("overview", "/account", ct(lang, "nav.overview"))}
          {item("orders", "/account/orders", ct(lang, "nav.orders"))}
          {item("messages", "/account/messages", ct(lang, "nav.messages"), panel.msgUnread)}
          {item("notifications", "/account/notifications", ct(lang, "nav.notifications"), panel.unread)}
          {item("payments", "/account/payments", ct(lang, "nav.payments"))}
          {item("subscription", "/account/subscription", ct(lang, "nav.subscription"))}
          {item("support", "/account/support", ct(lang, "nav.support"))}
          {item("profile", "/account/profile", ct(lang, "nav.profile"))}
          {item("security", "/account/security", ct(lang, "nav.security"))}
          <span class="nav-sep" role="presentation"></span>
          <form class="acct-lang" method="post" action="/account/lang" aria-label={ct(lang, "nav.language")}>
            <Csrf token={csrf} />
            <input type="hidden" name="next" value={path} />
            {LANGS.map((l) => (
              <button type="submit" name="l" value={l} lang={l} aria-current={l === lang ? "true" : undefined}>{l.toUpperCase()}</button>
            ))}
          </form>
          <form class="acct-logout" method="post" action="/account/logout">
            <Csrf token={csrf} />
            <button type="submit">{ct(lang, "nav.logout")}</button>
          </form>
        </nav>
        <div class="acct-content">
          {panel.tfaBanner && active !== "security" ? <TfaBanner lang={lang} csrf={csrf} path={path} /> : null}
          {children}
        </div>
      </div>
    </main>
  );
}

/**
 * 2FA reminder: slides down (CSS animation) after every login while 2FA is off. The x is a POST form (works without
 * JavaScript); account.js intercepts it to hide the banner at once. The server remembers the dismissal for this session only.
 */
function TfaBanner({ lang, csrf, path }: { lang: Lang; csrf: string; path: string }) {
  return (
    <div class="tfa-wrap" data-tfa-wrap="">
      <div class="tfa-banner" role="region" aria-label={ct(lang, "tfa.region")}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
        <strong>{ct(lang, "tfa.text")}</strong>
        <a class="btn btn-primary btn-sm" href="/account/security">{ct(lang, "tfa.turnOn")}</a>
        <form method="post" action="/account/tfa-reminder/dismiss" data-tfa-dismiss="">
          <Csrf token={csrf} />
          <input type="hidden" name="next" value={path} />
          <button type="submit" class="tfa-close" aria-label={ct(lang, "tfa.dismiss")}>×</button>
        </form>
      </div>
    </div>
  );
}
