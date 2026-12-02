/** @jsxImportSource hono/jsx */
// Customer-panel page shell. Same look as the public site (style.css/app.css) but WITHOUT the Meta Pixel / GTM / GA
// loaders, consent banner, chat widget and i18n.js: customer pages are private and must not load trackers.
import { raw } from "hono/html";
import type { Child } from "hono/jsx";
import { LANGS, LANG_NAMES, t, type Lang } from "../../i18n/strings";
import { scriptJson } from "../../lib/security";
import { ct } from "../i18n";
import { Csrf } from "./ui";

const LOGO = "/assets/logo.svg";
// Bump a ?v= value whenever the matching file in public/assets/ changes.
const CSS_V = "20261202";
const JS_V = "20261202";

export type PanelKey = "overview" | "profile" | "security";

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

const UserIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4.2 3.6-7 8-7s8 2.8 8 7" />
  </svg>
);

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
        <meta name="referrer" content="no-referrer" />
        <meta name="theme-color" content="#0B1120" />
        <title>{props.title} · BrightLoop</title>
        <link rel="icon" type="image/svg+xml" href={LOGO} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
        <link rel="stylesheet" href="/assets/style.css?v=20261128" />
        <link rel="stylesheet" href="/assets/app.css?v=20261124" />
        <link rel="stylesheet" href={`/assets/account.css?v=${CSS_V}`} />
        <script type="application/json" id="bl-data">{raw(scriptJson({ lang, turnstile: props.turnstile ?? null }))}</script>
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
              {props.account ? (
                <a href="/account" class="nav-mobile-only">{ct(lang, "nav.account")}</a>
              ) : (
                <a href="/account/login" class="nav-mobile-only">{ct(lang, "nav.login")}</a>
              )}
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
              <a
                href={props.account ? "/account" : "/account/login"}
                class={props.account ? "icon-btn icon-btn--login icon-btn--on" : "icon-btn icon-btn--login"}
                aria-label={props.account ? ct(lang, "nav.account") : ct(lang, "nav.login")}
              >
                <UserIcon />
                <span class="icon-btn__label">{props.account ? ct(lang, "nav.account") : ct(lang, "nav.login")}</span>
              </a>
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
              <a href={L("/privacy")}>{t(lang, "footer.privacy")}</a>
              <a href={L("/impressum")}>{t(lang, "footer.impressum")}</a>
              <a href="mailto:office@brightloop.live">Email</a>
            </div>
          </div>
        </footer>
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
export function PanelFrame({ lang, active, csrf, path, children }: { lang: Lang; active: PanelKey; csrf: string; path: string; children: Child }) {
  const item = (key: PanelKey, href: string, label: string) => (
    <a href={href} aria-current={active === key ? "page" : undefined}>{label}</a>
  );
  return (
    <main class="cp-main">
      <div class="container acct-shell">
        <nav class="acct-nav" aria-label={ct(lang, "nav.aria")}>
          {item("overview", "/account", ct(lang, "nav.overview"))}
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
        <div class="acct-content">{children}</div>
      </div>
    </main>
  );
}
