/** @jsxImportSource hono/jsx */
// Pieces of the PUBLIC pages that belong to the customer module (pricing card buttons, package chips on service pages).
// The markup depends only on the language and the catalogue, never on the visitor: the pages stay edge-cacheable.
import type { Lang } from "../../i18n/strings";
import { ct, type CKey } from "../i18n";
import type { Shop } from "../shop";
import { money } from "./ui";

/** The labels the page script (customer-nav.js) needs for the toast, as data attributes on the page's forms. */
const labels = (lang: Lang) => ({
  "data-added": ct(lang, "cart.added"),
  "data-view": ct(lang, "cart.view"),
  "data-already": ct(lang, "cart.already"),
  "data-full": ct(lang, "cart.full"),
  "data-unavailable": ct(lang, "cart.unavailable"),
  "data-busy": ct(lang, "cart.busy"),
});

export function AddForm({ lang, priceId, name, next, label, cls = "btn btn-primary", short }: { lang: Lang; priceId: number; name: string; next: string; label?: CKey; cls?: string; short?: boolean }) {
  return (
    <form method="post" action="/cart/add" class="cart-add" data-cart-add="" data-done-label={ct(lang, short ? "cart.inCart" : "cart.addedBtn")} data-cart-href="/cart" {...labels(lang)}>
      <input type="hidden" name="price_id" value={priceId} />
      <input type="hidden" name="next" value={next} />
      <button type="submit" class={cls} aria-label={ct(lang, "cart.addAria", { name })}>{short ? "+" : ct(lang, label ?? "cart.add")}</button>
    </form>
  );
}

/** Pricing card footer for a package that can be bought: Add to cart (primary), Ask a question (secondary), the 50/50 note. */
export function PriceCardActions({ lang, priceId, name, ask }: { lang: Lang; priceId: number; name: string; ask: string }) {
  return (
    <>
      <p class="price-split">{ct(lang, "cart.split5050")}</p>
      <div class="btn-stack">
        <AddForm lang={lang} priceId={priceId} name={name} next={`/${lang}/pricing`} />
        <a href={ask} class="btn btn-glass">{ct(lang, "cart.ask")}</a>
      </div>
    </>
  );
}

export interface ChipPackage { id: number; slug: string; name: string; amount: number | null }

/** Variant B on the service page: one chip per linked package, or a link to the pricing page when none is linked. */
export function PackageChips({ lang, packages, shop, path }: { lang: Lang; packages: ChipPackage[]; shop: Shop; path: string }) {
  if (packages.length === 0) {
    return <p class="back-link"><a href={`/${lang}/pricing`} class="text-link">{ct(lang, "cart.seePackages")}</a></p>;
  }
  return (
    <section class="pkg-section">
      <h3>{ct(lang, "cart.packages")}</h3>
      <div class="pkg-pills">
        {packages.map((p) => {
          const cents = shop.sellable.get(p.id);
          if (cents == null) {
            return (
              <span class="pkg-pill pkg-pill--link">
                {p.name} <span class="p">{ct(lang, "cart.custom")}</span> <a class="text-link" href={`/${lang}/contact?plan=${encodeURIComponent(p.slug)}`}>{ct(lang, "cart.quote")}</a>
              </span>
            );
          }
          return (
            <span class="pkg-pill">
              {p.name} <span class="p">{money(lang, cents, "USD")}</span>
              <AddForm lang={lang} priceId={p.id} name={p.name} next={path} cls="add" short />
            </span>
          );
        })}
      </div>
    </section>
  );
}

/** "from $X" chip + "See packages" link on the services list card. */
export function ServiceFrom({ lang, ids, shop }: { lang: Lang; ids: number[]; shop: Shop }) {
  const cents = ids.map((i) => shop.sellable.get(i)).filter((n): n is number => n != null);
  return (
    <div class="card-meta-row">
      {cents.length ? <span class="from-chip">{ct(lang, "cart.fromPrice", { price: money(lang, Math.min(...cents), "USD") })}</span> : null}
      <a href={`/${lang}/pricing`} class="text-link">{ct(lang, "cart.seePackages")}</a>
    </div>
  );
}
