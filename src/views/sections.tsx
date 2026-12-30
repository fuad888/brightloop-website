/** @jsxImportSource hono/jsx */
// Page sections. Markup and class names follow the original index.html so style.css applies 1:1.
import type { Child } from "hono/jsx";
import { attributionLabel, fromPriceLabel, t, type Lang } from "../i18n/strings";
import { tr } from "../models/db";
import { priceText, serviceOptions, type Content, type Faq, type Price, type Service } from "../models/content";
import { linesOf, paragraphs } from "../lib/validate";
import { INDUSTRIES, INDUSTRY_SLUGS, type IndustrySlug } from "../content/industries";
import { COMPARE, COMPARE_SLUGS, type CompareSlug } from "../content/compare";
import type { AboutCopy } from "../content/about";
import { PRICING_DETAILS, PRICING_FAQ, PRICING_LABELS, PRICING_STARTING_PRICES, WHO_FOR_SHORT, type PriceSlug } from "../content/pricing-extra";
import { PROCESS_DETAILS, PROCESS_INTRO, PROCESS_LABELS } from "../content/process-extra";
import type { TeamMember } from "../models/team";
import type { Shop } from "../customer/shop";
import { PriceCardActions, ServiceFrom } from "../customer/views/shop";
import { PALLETO_EMAIL, palletoTarget, productHref } from "../lib/palleto";

// Short industry names reuse the approved band labels from the home page.
const INDUSTRY_LABEL: Record<IndustrySlug, string> = {
  hospitality: "band.i2",
  "real-estate": "band.i3",
  clinics: "band.i4",
  retail: "band.i1",
  "e-commerce": "band.i5",
};
export const industryLabel = (slug: IndustrySlug, lang: Lang) => t(lang, INDUSTRY_LABEL[slug]);

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? "").toUpperCase() + (parts.length > 1 ? (parts[parts.length - 1][0] ?? "").toUpperCase() : "");
}

/** A team member's profile photo, or initials on a muted circle with a cyan ring if they have none —
 * shared between /about's team grid/modals and the /pricing team-offers row list. */
export function TeamAvatar({ m }: { m: TeamMember }) {
  return (
    <div class="team-avatar">
      {m.avatar_key ? (
        <img src={`/media/${m.avatar_key}`} alt={m.display_name} loading="lazy" decoding="async" />
      ) : (
        <div class="team-avatar--initials"><span>{initials(m.display_name)}</span></div>
      )}
    </div>
  );
}

/**
 * Small, quiet "by {first name}" note on a service/project card. Only shown once 2+ distinct
 * people own content on the site (content.multiAuthor) — a single-author site would just be noise.
 * Never used on BrightLoop's own pricing cards (would wrongly imply one founder owns the pricing) —
 * but used on team-member offer cards (see TeamOfferRow below), where attribution is the point.
 */
export function OwnerBadge({ name, lang }: { name: string | null | undefined; lang: Lang }) {
  if (!name) return null;
  const firstName = name.trim().split(/\s+/)[0];
  if (!firstName) return null;
  return <span class="owner-badge">{attributionLabel(lang, firstName)}</span>;
}

/** Comparison pages whose approved copy links to the given service — same derivation as
 * industriesForService below, so the service page can link back without new content. */
export function comparisonsForService(serviceSlug: string): CompareSlug[] {
  return COMPARE_SLUGS.filter((s) => COMPARE[s].en.links.some((l) => l.path === `/services/${serviceSlug}`));
}
const TIDIO_LABEL: Record<Lang, string> = { en: "BrightLoop vs Tidio →", de: "BrightLoop vs. Tidio →", az: "BrightLoop və Tidio →" };
/** Short approved label for a compare-page link, reusing the homepage "How we're different" copy. */
export const compareLabel = (slug: CompareSlug, lang: Lang) =>
  DIFFERENT_LINKS[lang].find((l) => l.path === `/compare/${slug}`)?.label ?? (slug === "tidio" ? TIDIO_LABEL[lang] : slug);

/** Industries whose approved copy links to the given service. */
export function industriesForService(serviceSlug: string): IndustrySlug[] {
  return INDUSTRY_SLUGS.filter((s) => INDUSTRIES[s].en.links.some((l) => l.path === `/services/${serviceSlug}`));
}

export function Industries({ lang }: { lang: Lang }) {
  return (
    <section class="industries" id="industries">
      <div class="container">
        <h2 class="section-title reveal">{t(lang, "industries.title")}</h2>
        <div class="industry-grid">
          {INDUSTRY_SLUGS.map((slug) => (
            <a href={`/${lang}/industries/${slug}`} class="glass-card mini-card industry-card reveal">
              <h4>{industryLabel(slug, lang)}</h4>
              <p>{INDUSTRIES[slug][lang].h1}</p>
              <span class="text-link">{t(lang, "services.more")}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Rods() {
  return (
    <div class="hero-bg" aria-hidden="true">
      <span class="rod rod--1"></span><span class="rod rod--2"></span><span class="rod rod--3"></span>
      <span class="rod rod--4"></span><span class="rod rod--5"></span>
    </div>
  );
}

export function Hero({ lang, contactHref }: { lang: Lang; contactHref: string }) {
  return (
    <section class="hero">
      <Rods />
      <div class="container hero-inner">
        <div class="hero-copy">
          <h1 class="hero-title">
            <span class="line">{t(lang, "hero.line1")}</span>
            <span class="line line--accent">{t(lang, "hero.line2")}</span>
            <span class="line">{t(lang, "hero.line3")}</span>
          </h1>
          <p class="hero-sub">{t(lang, "hero.sub")}</p>
          <div class="hero-actions">
            <a href={contactHref} class="btn btn-primary btn-sm">{t(lang, "hero.cta1")}</a>
            <a href={`/${lang}/services`} class="btn btn-glass btn-sm">{t(lang, "hero.cta2")}</a>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Compact hero for inner pages: same background and rods, no floating cards. */
export function PageHero({ title, sub, children }: { title: string; sub?: string; children?: Child }) {
  return (
    <section class="hero page-hero">
      <Rods />
      <div class="container page-hero-inner">
        <h1 class="page-title">{title}</h1>
        {sub ? <p class="hero-sub">{sub}</p> : null}
        {children}
      </div>
    </section>
  );
}

export function Band({ lang }: { lang: Lang }) {
  return (
    <section class="band">
      <div class="container">
        <p class="band-label">{t(lang, "band.label")}</p>
        <ul class="band-list">
          {[1, 2, 3, 4, 5].map((i) => <li>{t(lang, `band.i${i}`)}</li>)}
        </ul>
      </div>
    </section>
  );
}

export function Metrics({ lang }: { lang: Lang }) {
  return (
    <section class="metrics reveal">
      <div class="container">
        <h2 class="section-title">{t(lang, "metrics.title")}</h2>
        <div class="metrics-grid">
          <div class="metric"><span class="metric-num metric-num--purple">24/7</span><span class="metric-label">{t(lang, "metrics.l1")}</span></div>
          <div class="metric"><span class="metric-num metric-num--cyan">2</span><span class="metric-label">{t(lang, "metrics.l2")}</span></div>
          <div class="metric"><span class="metric-num metric-num--white">{t(lang, "metrics.n3")}</span><span class="metric-label">{t(lang, "metrics.l3")}</span></div>
        </div>
      </div>
    </section>
  );
}

const CHATBOT_SLUG = "ai-chatbots";

function ServiceCard({ s, lang, more, owner, shop }: { s: Service; lang: Lang; more: boolean; owner?: string | null; shop?: Shop | null }) {
  return (
    <article class="glass-card tilt reveal">
      <div class="icon-tile icon-tile--cyan">{s.icon}</div>
      <h3>{tr(s, "title", lang)}</h3>
      <p>{tr(s, "summary", lang)}</p>
      <ul class="check-list check-list--compact">
        {linesOf(tr(s, "features", lang)).map((f) => <li>{f}</li>)}
      </ul>
      {s.slug === CHATBOT_SLUG ? (
        <button type="button" class="text-link" data-open-chat>{t(lang, "services.bot.try")}</button>
      ) : null}
      <div class="card-meta-row">
        {more ? (
          <a href={`/${lang}/services/${s.slug}`} class="text-link service-more">{t(lang, "services.more")}</a>
        ) : null}
        <OwnerBadge name={owner} lang={lang} />
      </div>
      {shop ? <ServiceFrom lang={lang} ids={shop.byService.get(s.id) ?? []} shop={shop} /> : null}
    </article>
  );
}

/** Own product (Palleto): amber-edged card with a "Our product" badge, no price, no cart — just a link out. */
function ProductCard({ s, lang }: { s: Service; lang: Lang }) {
  return (
    <article class="glass-card product-card bento-wide tilt reveal">
      <span class="product-badge">{t(lang, "product.badge")}</span>
      <div class="product-head">
        <span class="palleto-orb" aria-hidden="true"></span>
        <h3>{tr(s, "title", lang)}</h3>
      </div>
      <p>{tr(s, "summary", lang)}</p>
      <ul class="check-list check-list--compact">
        {linesOf(tr(s, "features", lang)).map((f) => <li>{f}</li>)}
      </ul>
      <div class="card-meta-row">
        <a href={productHref(s, lang)} class="btn btn-glass btn-sm btn--product" {...palletoTarget}>{t(lang, "product.visit")}</a>
        <a href={`mailto:${PALLETO_EMAIL}`} class="text-link product-mail">{PALLETO_EMAIL}</a>
      </div>
    </article>
  );
}

/** Homepage teaser: a borderless icon-strip (ring + icon, title, one line), not the boxed cards the
 * full /services page uses — the visual cue that this is a teaser, not a duplicate of the inner page.
 * Same tile for every service, BrightLoop's own and every team member's (owner: equal weight) —
 * `ownerOf` gives the small "by {name}" attribution, same as the /services grid. */
function ServicesStrip({ lang, services, products, ownerOf }: { lang: Lang; services: Service[]; products: Service[]; ownerOf: (s: Service) => string | null | undefined }) {
  return (
    <div class="services-strip reveal">
      {products.map((s) => (
        <a class="services-strip-tile product-tile" href={productHref(s, lang)} {...palletoTarget}>
          <div class="services-strip-ring palleto-ring" aria-hidden="true"><span class="palleto-orb"></span></div>
          <span class="product-badge">{t(lang, "product.badge")}</span>
          <h3>{tr(s, "title", lang)}</h3>
          <p>{tr(s, "summary", lang)}</p>
        </a>
      ))}
      {services.map((s) => (
        <div class="services-strip-tile">
          <div class="services-strip-ring" aria-hidden="true">{s.icon}</div>
          <h3>{tr(s, "title", lang)}</h3>
          <p>{tr(s, "summary", lang)}</p>
          <OwnerBadge name={ownerOf(s)} lang={lang} />
        </div>
      ))}
    </div>
  );
}

export function Services(
  { lang, services, products = [], more = false, withTitle = true, founder, home = false, shop }:
  { lang: Lang; services: Service[]; products?: Service[]; more?: boolean; withTitle?: boolean; founder?: string; home?: boolean; shop?: Shop | null },
) {
  // Once a team member has a service of their own, every service carries a person's name: its owner's,
  // or the founder's for the ones without one.
  const showOwner = services.some((s) => s.owner_user_id != null);
  const ownerOf = (s: Service) => (showOwner ? s.owner_name ?? (s.owner_user_id == null ? founder : null) : null);
  return (
    <section class="services" id="services">
      <div class="container">
        {withTitle ? <h2 class="section-title reveal">{t(lang, "services.title")}</h2> : null}
        {showOwner ? <p class="services-team-line reveal">{t(lang, "services.team")}</p> : null}
        {home ? (
          <>
            <ServicesStrip lang={lang} services={services} products={products} ownerOf={ownerOf} />
            <p class="section-teaser-link reveal"><a href={`/${lang}/services`} class="text-link">{t(lang, "services.seeAll")}</a></p>
          </>
        ) : (
          <div class="bento">
            {services.map((s) => <ServiceCard s={s} lang={lang} more={more} owner={ownerOf(s)} shop={shop} />)}
            {products.map((s) => <ProductCard s={s} lang={lang} />)}
          </div>
        )}
      </div>
    </section>
  );
}

export function Why({ lang }: { lang: Lang }) {
  const icons = ["⚡", "🧩", "🌍", "🤝"];
  return (
    <section class="why" id="why">
      <div class="container">
        <h2 class="section-title reveal">{t(lang, "why.title")}</h2>
        <div class="tilted-grid">
          {icons.map((ic, i) => (
            <div class="glass-card mini-card reveal">
              <span class="mini-icon">{ic}</span>
              <h4>{t(lang, `why.${i + 1}.t`)}</h4>
              <p>{t(lang, `why.${i + 1}.d`)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Homepage teaser: a connected dot stepper (circle + line + short label), not the boxed numbered
 * cards the full /process page uses. */
function ProcessStepper({ lang }: { lang: Lang }) {
  return (
    <ol class="process-stepper reveal">
      {[1, 2, 3, 4].map((i) => (
        <li class="process-step">
          <span class="process-step-dot">{i}</span>
          <span class="process-step-label">{t(lang, `process.${i}.t`)}</span>
        </li>
      ))}
    </ol>
  );
}

/** The detailed what-happens/receive/need/time breakdown below the compact step grid, shown only
 * on the full /process page (full=true). Static copy, see content/process-extra.ts. */
function ProcessDetails({ lang }: { lang: Lang }) {
  const labels = PROCESS_LABELS[lang];
  return (
    <div class="process-details">
      {PROCESS_DETAILS[lang].map((d, i) => (
        <article class="glass-card process-detail-card reveal">
          <h3>{t(lang, `process.${i + 1}.t`)}</h3>
          <p><strong>{labels.happens}</strong> {d.happens}</p>
          <p><strong>{labels.receive}</strong> {d.receive}</p>
          <p><strong>{labels.need}</strong> {d.need}</p>
          {d.time ? <p><strong>{labels.time}</strong> {d.time}</p> : null}
        </article>
      ))}
    </div>
  );
}

export function Process({ lang, withTitle = true, home = false, full = false }: { lang: Lang; withTitle?: boolean; home?: boolean; full?: boolean }) {
  return (
    <section class="process" id="process">
      <div class="container">
        {withTitle ? <h2 class="section-title reveal">{t(lang, "process.title")}</h2> : null}
        {full ? <p class="section-sub reveal">{PROCESS_INTRO[lang]}</p> : null}
        {home ? <ProcessStepper lang={lang} /> : (
          <ol class="tilted-grid steps">
            {[1, 2, 3, 4].map((i) => (
              <li class="glass-card mini-card reveal">
                <span class={`step-num step-num--${i % 2 ? "purple" : "cyan"}`}>0{i}</span>
                <h4>{t(lang, `process.${i}.t`)}</h4>
                <p>{t(lang, `process.${i}.d`)}</p>
              </li>
            ))}
          </ol>
        )}
        {full ? <ProcessDetails lang={lang} /> : null}
      </div>
    </section>
  );
}

// Always-visible pill-chip ("who it's for", 3-4 words) on the main price card — deliberately not a
// tooltip/hover affordance, since that doesn't work on mobile.
function WhoForChip({ slug, lang }: { slug: PriceSlug; lang: Lang }) {
  const text = WHO_FOR_SHORT[slug]?.[lang];
  if (!text) return null;
  return (
    <span class="who-for-chip">
      <svg viewBox="0 0 24 24" aria-hidden="true" class="who-for-chip-icon"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6" /><circle cx="12" cy="12" r="3.2" fill="currentColor" /></svg>
      {text}
    </span>
  );
}

// Only rendered on the full /pricing page now — the homepage teaser uses PricingPills instead, with
// no per-tier CTA (spec: no button-styled CTA inside the homepage teaser).
function PriceCard({ p, pos, lang, details, shop }: { p: Price; pos: "left" | "right" | "featured"; lang: Lang; details: boolean; shop?: Shop | null }) {
  const featured = pos === "featured";
  const cls = featured ? "glass-card glass-card--accent price-card price-card--featured reveal" : `glass-card price-card price-card--${pos} reveal`;
  const href = `/${lang}/contact?plan=${encodeURIComponent(p.slug)}`;
  // Full-detail copy only exists for BrightLoop's 3 core slugs (see content/pricing-extra.ts) — a
  // custom or team-member slug has no match, so `detail` is undefined and the disclosure just
  // doesn't render, same as the old standalone PricingDetails block it replaces.
  const detail = details ? PRICING_DETAILS[p.slug as PriceSlug]?.[lang] : undefined;
  const labels = PRICING_LABELS[lang];
  return (
    <article class={cls}>
      <h3>
        <span>{tr(p, "name", lang)}</span>
        {featured ? <> <span class="price-tag">{t(lang, "pricing.popular")}</span></> : null}
      </h3>
      <WhoForChip slug={p.slug as PriceSlug} lang={lang} />
      <p class="price">{priceText(p, lang)}</p>
      <p class="price-note">{tr(p, "note", lang)}</p>
      <ul class="check-list">
        {linesOf(tr(p, "features", lang)).map((f) => <li>{f}</li>)}
      </ul>
      {detail ? (
        <details class="plan-details">
          <summary>{t(lang, "pricing.fullDetails")}</summary>
          <div class="plan-details-body">
            <p>{labels.included}</p>
            <ul class="check-list">{detail.included.map((i) => <li>{i}</li>)}</ul>
            {detail.notIncluded ? <p><strong>{labels.notIncluded}</strong> {detail.notIncluded}</p> : null}
            <p><strong>{detail.footLabel}</strong> {detail.footText}</p>
          </div>
        </details>
      ) : null}
      {shop?.sellable.has(p.id) ? (
        <PriceCardActions lang={lang} priceId={p.id} name={tr(p, "name", lang)} ask={href} />
      ) : (
        <a href={href} class={featured ? "btn btn-primary" : "btn btn-glass"}>{tr(p, "cta", lang)}</a>
      )}
    </article>
  );
}

/** Homepage teaser: slim pill chips (name + starting price only), not the full feature-list cards
 * with CTA buttons the full /pricing page uses. One shared link replaces a CTA per tier. Shows
 * every active price, BrightLoop's own and every team member's, as the same pill — `ownerNames`
 * adds the small "by {name}" attribution to a team member's pill (owner: equal weight, no separate
 * "team" list on the homepage). */
function PricingPills({ lang, prices, ownerNames }: { lang: Lang; prices: Price[]; ownerNames: Map<number, string> }) {
  return (
    <>
      <div class="pricing-pills reveal">
        {prices.map((p) => (
          <span class="pricing-pill">
            <span class="pricing-pill-name">{tr(p, "name", lang)}</span>
            <span class="pricing-pill-price">{p.amount == null ? priceText(p, lang) : fromPriceLabel(lang, priceText(p, lang))}</span>
            {p.owner_user_id != null ? <OwnerBadge name={ownerNames.get(p.owner_user_id)} lang={lang} /> : null}
          </span>
        ))}
      </div>
      <p class="section-teaser-link reveal"><a href={`/${lang}/pricing`} class="text-link">{t(lang, "pricing.seeFull")}</a></p>
    </>
  );
}

export function Pricing(
  { lang, prices, onHome, withTitle = true, full = false, title, sub, id = "pricing", ownerNames = new Map(), shop }:
  { lang: Lang; prices: Price[]; onHome: boolean; withTitle?: boolean; full?: boolean; title?: string; sub?: string; id?: string; ownerNames?: Map<number, string>; shop?: Shop | null },
) {
  const fi = prices.findIndex((p) => p.featured);
  return (
    <section class="pricing" id={id}>
      <div class="container">
        {withTitle ? (
          <>
            <h2 class="section-title reveal">{title ?? t(lang, "pricing.title")}</h2>
            {(sub ?? t(lang, "pricing.sub")) ? <p class="section-sub reveal">{sub ?? t(lang, "pricing.sub")}</p> : null}
          </>
        ) : null}
        {onHome ? <PricingPills lang={lang} prices={prices} ownerNames={ownerNames} /> : (
          <div class={full ? "price-grid price-grid--details" : "price-grid"}>
            {prices.map((p, i) => (
              <PriceCard p={p} lang={lang} pos={i === fi ? "featured" : (fi < 0 ? i === 0 : i < fi) ? "left" : "right"} details={full} shop={shop} />
            ))}
          </div>
        )}
        {!onHome && prices.some((p) => p.owner_user_id == null) ? <p class="price-starting reveal">{PRICING_STARTING_PRICES[lang]}</p> : null}
      </div>
    </section>
  );
}

/** Homepage teaser: a flat, non-interactive list of the top 3 questions, each linking straight to
 * its matching entry on /faq — not the full accordion the full page uses. */
function FaqTeaserList({ lang, faqs }: { lang: Lang; faqs: Faq[] }) {
  return (
    <div class="faq-teaser-list reveal">
      {faqs.slice(0, 3).map((f) => (
        <a href={`/${lang}/faq#faq-${f.id}`} class="faq-teaser-row">
          <span>{tr(f, "question", lang)}</span>
          <span aria-hidden="true">→</span>
        </a>
      ))}
    </div>
  );
}

/** @param collapseAfter When set, only the first N items are visible and a "Show all questions"
 * button (plain JS in script.js, data-faq-show-all) reveals the rest in place. Every item still
 * renders (hidden, not omitted), so FAQ text stays in the HTML/crawlable either way — this only
 * affects what's visible by default. Used on /pricing for the 14-item general FAQ; /faq itself and
 * the industry pages' FAQs pass no limit and show everything, as before. */
export function FaqSection(
  { lang, faqs, withTitle = true, home = false, collapseAfter, title }:
  { lang: Lang; faqs: Faq[]; withTitle?: boolean; home?: boolean; collapseAfter?: number; title?: string },
) {
  return (
    <section class="faq" id="faq">
      <div class="container faq-inner">
        {withTitle ? <h2 class="section-title reveal">{title ?? t(lang, "faq.title")}</h2> : null}
        {home ? (
          <>
            <FaqTeaserList lang={lang} faqs={faqs} />
            <p class="section-teaser-link reveal"><a href={`/${lang}/faq`} class="text-link">{t(lang, "faq.seeAll")}</a></p>
          </>
        ) : (
          <div class="faq-list" data-faq-list>
            {faqs.map((f, i) => (
              <details class="glass-card faq-item reveal" id={`faq-${f.id}`} open={i === 0} hidden={collapseAfter != null && i >= collapseAfter}>
                <summary>{tr(f, "question", lang)}</summary>
                <p>{tr(f, "answer", lang)}</p>
              </details>
            ))}
          </div>
        )}
        {!home && collapseAfter != null && faqs.length > collapseAfter ? (
          <button type="button" class="btn btn-glass btn-sm faq-show-all" data-faq-show-all>{t(lang, "faq.showAll")}</button>
        ) : null}
      </div>
    </section>
  );
}

/** A small, separate FAQ for the full /pricing page — 3 pricing-specific questions, distinct from
 * the 13 general ones on /faq (static copy, see content/pricing-extra.ts). */
export function PricingFaq({ lang }: { lang: Lang }) {
  const items = PRICING_FAQ[lang];
  return (
    <section class="faq" id="pricing-faq">
      <div class="container faq-inner">
        <h2 class="section-title reveal">{t(lang, "pricing.faqTitle")}</h2>
        <div class="faq-list">
          {items.map((f) => (
            <details class="glass-card faq-item reveal">
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Cta({ lang, contactHref, whatsapp = false }: { lang: Lang; contactHref: string; whatsapp?: boolean }) {
  return (
    <section class="cta">
      <div class="cta-rays" aria-hidden="true"></div>
      <div class="container cta-inner reveal">
        <h2>{t(lang, "cta.title")}</h2>
        <p>{t(lang, "cta.sub")}</p>
        <a href={contactHref} class="btn btn-primary btn-lg">{t(lang, "cta.btn")}</a>
        {whatsapp ? <a href={waHref(lang)} target="_blank" rel="noopener" class="btn btn-glass btn-lg cta-wa">WhatsApp</a> : null}
      </div>
    </section>
  );
}

/** The message prefilled in WhatsApp, in the page's language. */
const WA_TEXT: Record<Lang, string> = {
  en: "Hi BrightLoop, I'd like to talk about a project.",
  de: "Hallo BrightLoop, ich möchte über ein Projekt sprechen.",
  az: "Salam BrightLoop, bir layihə barədə danışmaq istəyirəm.",
};
export const WHATSAPP_URL = "https://wa.me/994504422224";
const waHref = (lang: Lang) => `${WHATSAPP_URL}?text=${encodeURIComponent(WA_TEXT[lang])}`;

export function Contact({ lang, content, withTitle = true, sent = false, plan }: { lang: Lang; content: Content; withTitle?: boolean; sent?: boolean; plan?: string }) {
  const options = serviceOptions(lang);
  const planPrice = plan ? content.prices.find((p) => p.slug === plan) : undefined;
  // Team members' own rates have no option of their own, so they fall under "other".
  const planService = !planPrice ? undefined : planPrice.owner_user_id != null ? "other" : planPrice.slug === "chatbot-setup" ? "service:ai-chatbots" : "service:web-development";
  return (
    <section class={withTitle ? "contact" : "contact contact--page"} id="contact">
      <div class="container contact-inner">
        <div class="contact-text reveal">
          {withTitle ? (
            <>
              <h2 class="section-title section-title--left">{t(lang, "contact.title")}</h2>
              <p>{t(lang, "contact.sub")}</p>
            </>
          ) : null}
          <div class="chat-buttons">
            <a href={waHref(lang)} target="_blank" rel="noopener" class="chat-btn chat-btn--wa">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" /><path d="M9 8.5c.2 2.9 2.6 5.3 5.5 5.5l1-1.3-1.8-.9-.8.8a4 4 0 0 1-2.5-2.5l.8-.8-.9-1.8z" fill="currentColor" /></svg>
              <span><strong>WhatsApp</strong><small>+994 50 442 22 24</small></span>
            </a>
            <a href="sms:+994504422224" class="chat-btn chat-btn--im">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4c-5 0-9 3.3-9 7.4 0 2.4 1.3 4.5 3.4 5.8L5.6 20l3.6-1.9c.9.2 1.8.3 2.8.3 5 0 9-3.3 9-7.4S17 4 12 4z" fill="currentColor" /></svg>
              <span><strong>iMessage</strong><small>+994 50 442 22 24</small></span>
            </a>
          </div>
          <div class="contact-links">
            <a href="mailto:office@brightloop.live" class="contact-link">✉️ office@brightloop.live</a>
            <a href="https://instagram.com/brightloop.live" target="_blank" rel="noopener" class="contact-link">📷 @brightloop.live</a>
          </div>
          <p class="contact-languages">{t(lang, "team.languages")}</p>
        </div>

        <form class="glass-card contact-form reveal" id="contactForm" method="post" action="/api/contact" novalidate>
          <input type="hidden" name="language" value={lang} />
          {planPrice ? <input type="hidden" name="plan" value={planPrice.slug} /> : null}
          <label>
            <span>{t(lang, "form.name")}</span>
            <input type="text" name="name" autocomplete="name" maxlength={100} required />
          </label>
          <label>
            <span>{t(lang, "form.email")}</span>
            <input type="email" name="email" autocomplete="email" maxlength={150} required />
          </label>
          <label>
            <span>{t(lang, "form.phone")}</span>
            <input type="tel" name="phone" autocomplete="tel" maxlength={30} />
          </label>
          <label class="contact-check">
            <input type="checkbox" name="callback" value="1" />
            <span>{t(lang, "form.callback")}</span>
          </label>
          <label>
            <span>{t(lang, "form.service")}</span>
            <select name="service" id="serviceSelect">
              {options.map((o) => <option value={o.value} selected={o.value === planService}>{o.label}</option>)}
            </select>
          </label>
          {planPrice ? <p class="contact-plan-note">{t(lang, "form.selectedPlan")} {tr(planPrice, "form_label", lang) || tr(planPrice, "name", lang)}</p> : null}
          <label>
            <span>{t(lang, "form.message")}</span>
            <textarea name="message" rows={4} maxlength={3000} required></textarea>
          </label>
          <div class="turnstile-box" id="contactTurnstile"></div>
          <input type="text" name="_honey" class="hp" tabindex={-1} autocomplete="off" aria-hidden="true" />
          <button type="submit" class="btn btn-primary" id="formSubmit">{t(lang, "form.submit")}</button>
          <p class={sent ? "form-note success" : "form-note"} id="formNote" role="status">
            {sent ? t(lang, "form.sent") : (
              <>{t(lang, "form.note.before")}<a href={`/${lang}/privacy`}>{t(lang, "form.note.link")}</a>{t(lang, "form.note.after")}</>
            )}
          </p>
        </form>
      </div>
    </section>
  );
}

export function Paragraphs({ text }: { text: string }) {
  return <>{paragraphs(text).map((p) => <p>{p}</p>)}</>;
}

// Homepage A5 teaser: chatbot platforms vs. BrightLoop's done-for-you model, linking to the
// /compare/* pages. Static per-language copy, like the compare pages themselves.
const DIFFERENT_PARAGRAPH: Record<Lang, string> = {
  en: "Chatbot platforms give you a tool and a monthly bill, and you build and maintain the bot yourself. We build it for you, on your real prices, menu or FAQ, and hand it over as something you own, for a fixed price.",
  de: "Chatbot-Plattformen geben Ihnen ein Werkzeug und eine monatliche Rechnung, den Bot bauen und pflegen Sie selbst. Wir bauen ihn für Sie, auf Ihren echten Preisen, Ihrer Speisekarte oder FAQ, und übergeben ihn als etwas, das Ihnen gehört, zum Festpreis.",
  az: "Chatbot platformaları sizə alət və aylıq hesab verir, botu özünüz qurub saxlayırsınız. Biz botu sizin üçün real qiymət, menyu və ya FAQ-ınız əsasında qurub, sizə məxsus olacaq şəkildə, sabit qiymətlə təhvil veririk.",
};

const DIFFERENT_LINKS: Record<Lang, { label: string; path: string }[]> = {
  en: [
    { label: "BrightLoop vs ChatBot.com →", path: "/compare/chatbot-com" },
    { label: "BrightLoop vs ManyChat →", path: "/compare/manychat" },
    { label: "Web agency or freelancer? →", path: "/compare/web-agency-vs-freelancer" },
  ],
  de: [
    { label: "BrightLoop vs. ChatBot.com →", path: "/compare/chatbot-com" },
    { label: "BrightLoop vs. ManyChat →", path: "/compare/manychat" },
    { label: "Agentur oder Freelancer? →", path: "/compare/web-agency-vs-freelancer" },
  ],
  az: [
    { label: "BrightLoop və ChatBot.com →", path: "/compare/chatbot-com" },
    { label: "BrightLoop və ManyChat →", path: "/compare/manychat" },
    { label: "Veb agentlik, yoxsa freelancer? →", path: "/compare/web-agency-vs-freelancer" },
  ],
};

export function DifferentTeaser({ lang }: { lang: Lang }) {
  return (
    <section class="different-teaser" id="different-teaser">
      <div class="container">
        <h2 class="section-title reveal">{t(lang, "different.title")}</h2>
        <div class="glass-card different-card reveal">
          <p>{DIFFERENT_PARAGRAPH[lang]}</p>
          <ul class="related-list">
            {DIFFERENT_LINKS[lang].map((l) => <li><a href={`/${lang}${l.path}`} class="text-link">{l.label}</a></li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** Homepage teaser for the About page (rendered only when ABOUT_LIVE is "true"). */
export function AboutTeaser({ lang, copy }: { lang: Lang; copy: AboutCopy }) {
  const a = copy.teaser;
  return (
    <section class="about-teaser" id="about">
      <div class="container">
        <div class="glass-card about-teaser-card reveal">
          <p class="eyebrow">{a.eyebrow}</p>
          <h2>{a.headline}</h2>
          <p class="about-teaser-bio">{a.bio}</p>
          <ul class="about-chips">{a.chips.map((c) => <li>{c}</li>)}</ul>
          <a href={`/${lang}/about`} class="btn btn-glass">{a.cta}</a>
        </div>
      </div>
    </section>
  );
}
