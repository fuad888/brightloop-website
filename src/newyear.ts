// New Year season (flying Santa, snow, gift wheel). Added to the finished HTML here instead of in the
// three page shells (public, customer panel, Palleto), so removing the season means deleting this file,
// its line in index.tsx, content/new-year.ts and public/assets/newyear.*.
import type { MiddlewareHandler } from "hono";
import { NEW_YEAR, NEW_YEAR_TEXT, PRIZES } from "./content/new-year";
import type { AppEnv } from "./env";
import { isLang, type Lang } from "./i18n/strings";
import { scriptJson } from "./lib/security";
import { WHATSAPP_URL } from "./views/sections";

// Bump when public/assets/newyear.js or newyear.css changes.
const V = "20261227";

/** Public and customer pages only: not /admin, /pay (its own strict CSP), OAuth or the APIs. */
const PAGES = /^\/(en|de|az|account)(\/|$)/;

const livePrizes = () => PRIZES.filter((p) => p.on);

export const newYearOn = (env: Pick<AppEnv["Bindings"], "NEW_YEAR_LIVE">, now = Date.now()) =>
  env.NEW_YEAR_LIVE === "true" && now < NEW_YEAR.endsAt && livePrizes().length >= 2;

const data = (lang: Lang) => ({
  endsAt: NEW_YEAR.endsAt,
  sample: NEW_YEAR.samplePrizes,
  terms: NEW_YEAR.termsHref?.[lang] ?? null,
  wa: WHATSAPP_URL,
  prizes: livePrizes().map((p) => ({ id: p.id, lines: p.lines[lang], name: p.name[lang] })),
  t: NEW_YEAR_TEXT[lang],
});

export const newYear: MiddlewareHandler<AppEnv> = async (c, next) => {
  await next();
  if (!newYearOn(c.env) || !PAGES.test(new URL(c.req.url).pathname)) return;
  if (!c.res.headers.get("Content-Type")?.startsWith("text/html")) return;
  // <html lang> comes before <head> and <body>, so the language is known by the time they are reached.
  let lang: Lang = "en";
  c.res = new HTMLRewriter()
    .on("html", {
      element(el) {
        const l = el.getAttribute("lang") ?? "";
        if (isLang(l)) lang = l;
      },
    })
    .on("head", {
      element(el) {
        el.append(`<link rel="stylesheet" href="/assets/newyear.css?v=${V}">`, { html: true });
      },
    })
    .on("body", {
      element(el) {
        el.append(`<script type="application/json" id="ny-data">${scriptJson(data(lang))}</script><script src="/assets/newyear.js?v=${V}" defer></script>`, { html: true });
      },
    })
    .transform(c.res);
};
