/** @jsxImportSource hono/jsx */
// Header / footer pieces of the customer module for the PUBLIC site layout (src/views/layout.tsx) and the panel shell.
//
// CACHE SAFETY: public pages are cached at the edge by URL and served to everybody, so this markup is IDENTICAL for every
// visitor: it renders the logged-out state plus the hidden logged-in variants. public/assets/customer-nav.js switches them
// from two non-sensitive cookies the browser already holds: bl_li=1 (a customer session exists; it grants nothing) and
// bl_cart_n (number of cart lines). Nothing here may ever depend on the request.
//
// Imports are deliberately limited to the i18n table so the public layout can import this file without a cycle.
import type { Lang } from "../i18n/strings";
import { ct } from "./i18n";

/** Bump when public/assets/customer-nav.{css,js} change. */
export const NAV_CSS_V = "20261206";
export const NAV_JS_V = "20261204";

export function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.2 3.6-7 8-7s8 2.8 8 7" />
    </svg>
  );
}

export function CartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 4h2.5l2.2 11h10.1l2-8H6.4" />
      <circle cx="9" cy="19.5" r="1.4" />
      <circle cx="17" cy="19.5" r="1.4" />
    </svg>
  );
}

/** Extra links inside the mobile menu (<nav class="nav-links">). `loggedIn` is only used by the panel shell (private pages). */
export function CustomerMobileLinks({ lang, loggedIn }: { lang: Lang; loggedIn?: boolean }) {
  const cartLabel = ct(lang, "nav.cart") + " ({n})";
  return (
    <>
      {loggedIn === true ? null : (
        <a href="/account/login" class="nav-mobile-only" data-acct-out="">{ct(lang, "nav.loginRegister")}</a>
      )}
      {loggedIn === false ? null : (
        <>
          <a href="/account" class="nav-mobile-only" data-acct-in="" hidden={loggedIn === undefined}>{ct(lang, "nav.account")}</a>
          <a href="/account/logout" class="nav-mobile-only" data-acct-in="" hidden={loggedIn === undefined}>{ct(lang, "nav.logout")}</a>
        </>
      )}
      <a href="/cart" class="nav-mobile-only" data-cart-mobile="" data-label={cartLabel} hidden>{ct(lang, "nav.cart")}</a>
    </>
  );
}

/** User + cart icons for the right side of the header. `loggedIn` is only used by the panel shell (private pages). */
export function CustomerHeaderIcons({ lang, loggedIn }: { lang: Lang; loggedIn?: boolean }) {
  const on = loggedIn === true;
  return (
    <>
      <a
        href={on ? "/account" : "/account/login"}
        class={on ? "icon-btn icon-btn--on" : "icon-btn icon-btn--login"}
        aria-label={on ? ct(lang, "nav.account") : ct(lang, "nav.login")}
        title={on ? ct(lang, "nav.account") : undefined}
        data-acct-link={loggedIn === undefined ? "" : undefined}
        data-on-label={ct(lang, "nav.account")}
      >
        <UserIcon />
        {on ? <span class="icon-btn__dot" aria-hidden="true"></span> : <span class="icon-btn__label">{ct(lang, "nav.login")}</span>}
      </a>
      <a href="/cart" class="icon-btn" aria-label={ct(lang, "nav.cart")} data-cart-link="" data-label={ct(lang, "nav.cartAria")} hidden>
        <CartIcon />
        <span class="icon-btn__count" aria-hidden="true" data-cart-count=""></span>
      </a>
    </>
  );
}

export function CustomerFooterLink({ lang }: { lang: Lang }) {
  return (
    <>
      <a href="/account">{ct(lang, "nav.account")}</a>
      <a href={`/${lang}/terms`}>{ct(lang, "footer.terms")}</a>
      <a href={`/${lang}/refund-policy`}>{ct(lang, "footer.refund")}</a>
    </>
  );
}
