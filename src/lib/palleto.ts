// Palleto (BrightLoop's own warehouse-management product) — the one place that knows where it lives.
// Every Palleto link on the site (product card, footer, 3D planet, About) goes through here and is shown only
// when PRODUCTS_LIVE is "true" (see productsLive), so nothing links to palleto.guru before it is up.
import type { Lang } from "../i18n/strings";
import type { Env } from "../env";
import type { Content, Service } from "../models/content";

export const PALLETO_BASE = "https://palleto.guru";
export const PALLETO_EMAIL = "office@palleto.guru";

/** false until palleto.guru itself is up: every Palleto link then opens BrightLoop's own /<lang>/palleto
 * "coming soon" page (same tab) instead of the external site. Flip to true at launch. */
export const PALLETO_SITE_LIVE = false;

export const productsLive = (env: Pick<Env, "PRODUCTS_LIVE">) => env.PRODUCTS_LIVE === "true";

/** Palleto has az/en/ru; BrightLoop has en/de/az. German visitors land on the English Palleto. */
export const palletoHref = (lang: Lang, base: string = PALLETO_BASE) =>
  PALLETO_SITE_LIVE ? `${base.replace(/\/+$/, "")}/${lang === "az" ? "az" : "en"}` : palletoSoonPath(lang);

/** BrightLoop's own Palleto "coming soon" page. */
export const palletoSoonPath = (lang: Lang) => `/${lang}/palleto`;

/** Link attributes: the external site opens in a new tab, the coming-soon page in the same one. */
export const palletoTarget: { target?: string; rel?: string } = PALLETO_SITE_LIVE ? { target: "_blank", rel: "noopener" } : {};

/** Product rows to render: none unless PRODUCTS_LIVE. */
export const liveProducts = (env: Pick<Env, "PRODUCTS_LIVE">, content: Content): Service[] => (productsLive(env) ? content.products : []);

/** Where a product's own link points; falls back to Palleto's site if the row has none. */
export const productHref = (s: Service, lang: Lang) => palletoHref(lang, s.external_url || PALLETO_BASE);
