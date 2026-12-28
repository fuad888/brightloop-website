/** @jsxImportSource hono/jsx */
import { raw } from "hono/html";
import type { Child } from "hono/jsx";
import { LANGS, LANG_NAMES, OG_LOCALE, t, type Lang } from "../i18n/strings";
import { scriptJson } from "../lib/security";
import { PALLETO_EMAIL, palletoHref, palletoTarget } from "../lib/palleto";
import { INDUSTRY_SLUGS } from "../content/industries";
import { industryLabel } from "./sections";
import { CustomerFooterLink, CustomerHeaderIcons, NAV_CSS_V, NAV_JS_V } from "../customer/nav";

export type NavKey = "home" | "about" | "services" | "process" | "pricing" | "projects" | "blog" | "faq" | "contact" | "legal" | "none";

export interface PageMeta {
  lang: Lang;
  /** Path without the language prefix, e.g. "" for home or "/services". */
  path: string;
  title: string;
  description: string;
  siteUrl: string;
  nav: NavKey;
  /** true -> "noindex"; a string is used as the robots value (e.g. "noindex, follow"). */
  noindex?: boolean | string;
  /** Extra schema.org nodes for this page (Organization is always added). */
  jsonLd?: Record<string, unknown>[];
  /** Header starts solid (pages without a hero image area). */
  solidHeader?: boolean;
  /** Extra page scripts from /assets (no inline JS). */
  scripts?: string[];
  /** Extra page scripts loaded as ES modules (type="module"). */
  moduleScripts?: string[];
  /** Extra page stylesheets from /assets, beyond the shared style.css. */
  styles?: string[];
  /** Data for the browser scripts (strings, chat chips, flags). */
  data: Record<string, unknown>;
  /** Set to false for pages that only exist in one language (404). */
  alternates?: boolean;
  /** Show the About link in the header and footer (ABOUT_LIVE). */
  aboutLive?: boolean;
  /** Show the customer-panel header icons (user, cart), the mobile-menu links and the footer link (CUSTOMER_LIVE). The markup is identical for every visitor. */
  customerLive?: boolean;
  /** Show the Palleto footer link and email (PRODUCTS_LIVE). */
  productsLive?: boolean;
  /** Per-page og:image/twitter:image (absolute URL) — falls back to the generic site image. */
  image?: string;
  /** "article" for a blog post (adds article:published_time/modified_time); default "website". */
  ogType?: "article";
  /** ISO datetime; only meaningful with ogType "article". */
  publishedTime?: string;
  modifiedTime?: string;
}

const LOGO = "/assets/logo.svg";

export const orgId = (siteUrl: string) => `${siteUrl}/#organization`;

// Who the company is, for search engines: there are unrelated firms with near-identical names (SEO, 2026-12-28).
// sameAs lists only profiles that were opened and confirmed to be ours.
const ORG_DESCRIPTION: Record<Lang, string> = {
  en: "BrightLoop (brightloop.live) builds fixed-price websites, AI chatbots and automation for small businesses worldwide.",
  de: "BrightLoop (brightloop.live) baut Websites, KI-Chatbots und Automatisierungen zum Festpreis für kleine Unternehmen weltweit.",
  az: "BrightLoop (brightloop.live) dünya üzrə kiçik bizneslər üçün sabit qiymətə saytlar, AI chatbotlar və avtomatlaşdırma qurur.",
};

function organization(siteUrl: string, lang: Lang) {
  return {
    "@type": "Organization",
    "@id": orgId(siteUrl),
    name: "BrightLoop",
    alternateName: "Brightloop Digital",
    description: ORG_DESCRIPTION[lang],
    foundingDate: "2026",
    address: { "@type": "PostalAddress", addressLocality: "Baku", addressCountry: "AZ" },
    url: siteUrl,
    logo: `${siteUrl}${LOGO}`,
    email: "office@brightloop.live",
    telephone: "+994504422224",
    // Plain Person literal, not an @id reference to a Team-page personSchema() node (public.tsx) --
    // this Organization is emitted on every page, not just /about or /team, so a cross-reference
    // would point at a node that isn't in that page's own JSON-LD graph (SEO review, 2026-12-23).
    founder: { "@type": "Person", name: "Fuad Tanirverdiyev" },
    sameAs: [
      "https://instagram.com/brightloop.live",
      "https://www.facebook.com/people/Brightloop-Digital/61596584425203/",
      "https://www.goodfirms.co/company/brightloop",
      "https://clutch.co/profile/brightloop",
    ],
  };
}

function LangMenu({ lang, path }: { lang: Lang; path: string }) {
  return (
    <details class="lang-menu" id="langMenu">
      <summary class="lang-toggle" aria-label={t(lang, "lang.switch")}>{lang.toUpperCase()}</summary>
      <ul class="lang-list">
        {LANGS.map((l) => (
          <li>
            <a href={`/${l}${path}`} hreflang={l} lang={l} aria-current={l === lang ? "true" : undefined}>
              <span class="lang-code">{l.toUpperCase()}</span> {LANG_NAMES[l]}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Header links, shared with the customer panel shell. One <nav> with three looks (nav3d.css): the drawer
 * below 1024px, an open row with a "More" menu at 1024-1199px, the full open row from 1200px. Each link is in the
 * DOM once; outside the "More" range the wrapper around Process and FAQ has no box of its own. */
export function HeaderNav({ lang, current, aboutLive }: { lang: Lang; current?: NavKey; aboutLive?: boolean }) {
  const link = (key: NavKey) => (
    <a href={`/${lang}/${key}`} aria-current={current === key ? "page" : undefined}>{t(lang, `nav.${key}`)}</a>
  );
  const folded = current === "process" || current === "faq";
  return (
    <nav id="navPanel" aria-label="Main">
      {link("services")}
      {link("pricing")}
      {link("projects")}
      {link("blog")}
      <div class="nav-more" id="navMore">
        <button type="button" class={folded ? "nav-more-btn is-current" : "nav-more-btn"} id="navMoreBtn" aria-expanded="false" aria-controls="navMoreList">
          {t(lang, "nav.more")} <span class="nav-more-caret" aria-hidden="true">▾</span>
        </button>
        <ul class="nav-more-list" id="navMoreList" hidden>
          <li>{link("process")}</li>
          <li>{link("faq")}</li>
        </ul>
      </div>
      {aboutLive ? link("about") : null}
    </nav>
  );
}

export function Layout(props: PageMeta & { children: Child }) {
  const { lang, path, siteUrl, nav } = props;
  const L = (p: string) => `/${lang}${p}`;
  const canonical = `${siteUrl}/${lang}${path}`;
  const isHome = nav === "home";
  return (
    <html lang={lang}>
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="facebook-domain-verification" content="w4rbta3r2l6eb08ej5rfo90phat0vq" />
        <title>{props.title}</title>
        <meta name="description" content={props.description} />
        <meta name="theme-color" content="#0B1120" />
        {props.noindex ? <meta name="robots" content={typeof props.noindex === "string" ? props.noindex : "noindex"} /> : null}
        <link rel="canonical" href={canonical} />
        {props.alternates !== false
          ? [
              ...LANGS.map((l) => <link rel="alternate" hreflang={l} href={`${siteUrl}/${l}${path}`} />),
              // x-default for the home page is the bare "/", which redirects by the visitor's
              // language. Every other path only exists under a language prefix, so it falls back to /en.
              <link rel="alternate" hreflang="x-default" href={path === "" ? `${siteUrl}/` : `${siteUrl}/en${path}`} />,
            ]
          : null}
        <meta property="og:title" content={isHome ? t(lang, "og.title") : props.title} />
        <meta property="og:description" content={isHome ? t(lang, "og.desc") : props.description} />
        <meta property="og:type" content={props.ogType ?? "website"} />
        {props.ogType === "article" && props.publishedTime ? <meta property="article:published_time" content={props.publishedTime} /> : null}
        {props.ogType === "article" && props.modifiedTime ? <meta property="article:modified_time" content={props.modifiedTime} /> : null}
        <meta property="og:url" content={canonical} />
        <meta property="og:site_name" content="BrightLoop" />
        <meta property="og:locale" content={OG_LOCALE[lang]} />
        {LANGS.filter((l) => l !== lang).map((l) => <meta property="og:locale:alternate" content={OG_LOCALE[l]} />)}
        <meta property="og:image" content={props.image ?? `${siteUrl}/assets/og-image.png`} />
        {!props.image ? <><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /></> : null}
        <meta property="og:image:alt" content={t(lang, "og.imageAlt")} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content={props.image ?? `${siteUrl}/assets/og-image.png`} />
        <meta name="twitter:image:alt" content={t(lang, "og.imageAlt")} />
        <link rel="icon" type="image/svg+xml" href={LOGO} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
        {/* app.css merged into style.css 2026-12-04: one render-blocking request instead of two. */}
        <link rel="stylesheet" href="/assets/style.css?v=20261225" />
        <link rel="stylesheet" href="/assets/nav3d.css?v=4" />
        {props.customerLive ? <link rel="stylesheet" href={`/assets/customer-nav.css?v=${NAV_CSS_V}`} /> : null}
        {(props.styles ?? []).map((href) => <link rel="stylesheet" href={href} />)}
        {/* Without JS, .reveal (hidden by default in style.css) is never revealed by script.js — restore it. */}
        <noscript><link rel="stylesheet" href="/assets/no-js.css?v=20261204" /></noscript>
        <script type="application/json" id="bl-data">{raw(scriptJson(props.data))}</script>
        {/* Structured data: a data block, never executed, so the strict CSP is unaffected. scriptJson escapes "<" so DB text can't close the tag. */}
        <script type="application/ld+json">{raw(scriptJson({ "@context": "https://schema.org", "@graph": [organization(siteUrl, lang), ...(props.jsonLd ?? [])] }))}</script>
        {/* defer: style.css no longer needs .js to be set before paint (see no-js.css above), so this
            no longer has to block HTML parsing — it can download/run in parallel and still finishes
            well before script.js/chat.js/consent.js at the end of body need window.BL. */}
        <script src="/assets/i18n.js?v=20261113" defer></script>
      </head>
      <body>
        <header id="siteHeader">
          <button class="corner" id="navToggle" type="button" aria-label={t(lang, "nav.menuOpen")} data-label-open={t(lang, "nav.menuOpen")} data-label-close={t(lang, "nav.menuClose")} aria-expanded="false" aria-controls="navPanel">
            <span class="burger" aria-hidden="true"><span></span><span></span><span></span></span>
          </button>
          <a href={isHome ? "#top" : L("")} class="brand brand--corner" aria-label={t(lang, "nav.home")}>
            <span class="brand-word">Bright<span>Loop</span></span>
          </a>
          <HeaderNav lang={lang} current={nav} aboutLive={props.aboutLive} />
          <div class="nav-corner-right">
            {/* No /de or /az sibling exists for a page with alternates: false, so there is nothing
             * to switch to (SEO review, 2026-12-23 — /en/uk exposed this gap in LangMenu). */}
            {props.alternates !== false ? <LangMenu lang={lang} path={path} /> : null}
            {props.customerLive ? <CustomerHeaderIcons lang={lang} /> : null}
          </div>
        </header>

        {props.children}

        <footer class="site-footer" id="footer">
          <div class="container footer-inner">
            <a href={isHome ? "#top" : L("")} class="brand brand--small" aria-label={t(lang, "nav.home")}>
              <img src={LOGO} alt="" width="24" height="24" class="brand-mark" />
              <span class="brand-word">Bright<span>Loop</span></span>
            </a>
            <span class="footer-copy">© <span id="year">{new Date().getFullYear()}</span> BrightLoop. <span>{t(lang, "footer.rights")}</span></span>
            <div class="footer-links">
              {props.aboutLive ? <a href={L("/about")}>{t(lang, "nav.about")}</a> : null}
              <a href={L("/blog")}>{t(lang, "nav.blog")}</a>
              {lang === "en" ? <a href="/en/uk">For UK businesses</a> : null}
              {lang === "en" ? <a href="/en/usa">For US businesses</a> : null}
              {props.productsLive ? <a href={palletoHref(lang)} {...palletoTarget}>{t(lang, "footer.product")}</a> : null}
              {props.customerLive ? <CustomerFooterLink lang={lang} /> : null}
              <a href={L("/privacy")}>{t(lang, "footer.privacy")}</a>
              <a href={L("/impressum")}>{t(lang, "footer.impressum")}</a>
              <a href="https://instagram.com/brightloop.live" target="_blank" rel="noopener">Instagram</a>
              <a href="mailto:office@brightloop.live">Email</a>
              {props.productsLive ? <a href={`mailto:${PALLETO_EMAIL}`}>Palleto Email</a> : null}
            </div>
            <nav class="footer-explore" aria-label={t(lang, "industries.title")}>
              <a href={L("/integrations")}>{t(lang, "footer.integrations")}</a>
              {INDUSTRY_SLUGS.map((slug) => <a href={L(`/industries/${slug}`)}>{industryLabel(slug, lang)}</a>)}
            </nav>
          </div>
        </footer>

        <ChatWidget lang={lang} />
        <ConsentBanner lang={lang} path={path} />

        {/* defer, not plain: i18n.js (head) is now deferred too (see above), and deferred scripts
            run after every plain <script> in the document — these three (plus customer-nav.js) read
            window.BL, so they must stay deferred as well to keep running after it, in this same
            relative order. */}
        <script src="/assets/script.js?v=20261223" defer></script>
        <script src="/assets/nav3d.js?v=3" defer></script>
        <script src="/assets/chat.js?v=20261113" defer></script>
        <script src="/assets/consent.js?v=20261115" defer></script>
        {props.customerLive ? <script src={`/assets/customer-nav.js?v=${NAV_JS_V}`} defer></script> : null}
        {(props.scripts ?? []).map((src) => <script src={src} defer></script>)}
        {(props.moduleScripts ?? []).map((src) => <script type="module" src={src}></script>)}
      </body>
    </html>
  );
}

function ConsentBanner({ lang }: { lang: Lang; path: string }) {
  return (
    <div class="consent-banner" id="consentBanner" hidden role="dialog" aria-label={t(lang, "consent.message")}>
      <p>
        {t(lang, "consent.message")} <a href={`/${lang}/privacy`}>{t(lang, "footer.privacy")}</a>
      </p>
      <div class="consent-actions">
        <button type="button" id="consentDecline" class="btn btn-glass btn-sm">{t(lang, "consent.decline")}</button>
        <button type="button" id="consentAccept" class="btn btn-primary btn-sm">{t(lang, "consent.accept")}</button>
      </div>
    </div>
  );
}

function ChatWidget({ lang }: { lang: Lang }) {
  return (
    <div class="chat-widget" id="chatWidget" hidden>
      <button type="button" class="chat-launcher" id="chatLauncher" aria-expanded="false" aria-controls="chatPanel" aria-label={t(lang, "chat.launcher")}>
        <img src={LOGO} alt="" width="26" height="26" />
        <span>{t(lang, "chat.launcher")}</span>
      </button>
      <section class="chat-panel" id="chatPanel" role="dialog" aria-modal="false" aria-labelledby="chatTitle" hidden>
        <header class="chat-head">
          <img src={LOGO} alt="" width="30" height="30" />
          <div>
            <strong id="chatTitle">{t(lang, "chat.title")}</strong>
            <small>{t(lang, "chat.subtitle")}</small>
          </div>
          <button type="button" class="chat-close" id="chatClose" aria-label={t(lang, "chat.close")}>×</button>
        </header>
        <div class="chat-log" id="chatLog" aria-live="polite"></div>
        <div class="chat-quick" id="chatQuick"></div>
        <div class="turnstile-box turnstile-box--chat" id="chatTurnstile"></div>
        <form class="chat-form" id="chatForm">
          <input type="text" id="chatInput" maxlength={500} autocomplete="off" placeholder={t(lang, "chat.placeholder")} aria-label={t(lang, "chat.message")} />
          <button type="submit" class="chat-send" aria-label={t(lang, "chat.send")}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z" fill="currentColor" /></svg>
          </button>
        </form>
        <p class="chat-disclaimer">{t(lang, "chat.note")}</p>
      </section>
    </div>
  );
}
