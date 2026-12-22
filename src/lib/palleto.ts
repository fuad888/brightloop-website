// Palleto (BrightLoop's own warehouse-management product) — the one place that knows where it lives.
// Every Palleto link on the site (product card, footer, 3D planet, About) goes through here and is shown only
// when PRODUCTS_LIVE is "true" (see productsLive), so nothing links to palleto.guru before it is up.
import type { Lang } from "../i18n/strings";
import type { Env } from "../env";
import type { Content, Service } from "../models/content";

export const PALLETO_BASE = "https://palleto.guru";
export const PALLETO_EMAIL = "office@palleto.guru";

export const productsLive = (env: Pick<Env, "PRODUCTS_LIVE">) => env.PRODUCTS_LIVE === "true";

/** Palleto has az/en/ru; BrightLoop has en/de/az. German visitors land on the English Palleto. */
export const palletoHref = (lang: Lang, base: string = PALLETO_BASE) => `${base.replace(/\/+$/, "")}/${lang === "az" ? "az" : "en"}`;

/** Product rows to render: none unless PRODUCTS_LIVE. */
export const liveProducts = (env: Pick<Env, "PRODUCTS_LIVE">, content: Content): Service[] => (productsLive(env) ? content.products : []);

/** Where a product's own link points; falls back to Palleto's site if the row has none. */
export const productHref = (s: Service, lang: Lang) => palletoHref(lang, s.external_url || PALLETO_BASE);
