/** @jsxImportSource hono/jsx */
import { compareUpdatedLabel, fromPriceLabel, projectsCountLabel, t, type Lang } from "../i18n/strings";
import { tr } from "../models/db";
import { memberPricing, ownerNames, priceText, type Content, type Price, type Service } from "../models/content";
import type { Project, ProjectDetail, ImageRef } from "../models/projects";
import type { TeamMember } from "../models/team";
import type { Shop } from "../customer/shop";
import { PackageChips } from "../customer/views/shop";
import { focusTags } from "../models/team";
import { isEmail, linesOf } from "../lib/validate";
import { palletoTarget } from "../lib/palleto";
import { LatestPosts } from "../blog/views";
import type { Post } from "../blog/model";
import { AboutTeaser, Band, Contact, Cta, DifferentTeaser, FaqSection, Hero, Industries, Metrics, OwnerBadge, PageHero, Paragraphs, Pricing, PricingFaq, Process, Services, TeamAvatar, Why, comparisonsForService, compareLabel, industriesForService, industryLabel } from "./sections";
import { INDUSTRIES, type IndustrySlug } from "../content/industries";
import { COMPARE, type CompareSlug } from "../content/compare";
import { INTEGRATIONS } from "../content/integrations";
import { SERVICE_EXTRA } from "../content/services-extra";
import type { SeoPage } from "../content/seo-pages";
import { SeoAlso, SeoCopy, SeoProse, type IsLive } from "./seo-copy";
import { PRICING_DEPOSIT, PRICING_INTRO } from "../content/pricing-extra";
import { MEMBER_PRICING_EXTRA } from "../content/member-pricing-extra";
import type { AboutCopy } from "../content/about";
import type { Faq } from "../models/content";
import { ImpressumBody, PrivacyBody } from "./legal";
import { LEGAL_DOCS } from "./legal-docs";
import { LegalMarkdown } from "./legal-md";
import { azDate } from "../lib/az-date";

const LOADER: Record<Lang, { slogan: string; sub: string }> = {
  en: { slogan: "Closing the distance.", sub: "between idea and launch" },
  de: { slogan: "Wir verkürzen den Weg.", sub: "von der Idee zum Start" },
  az: { slogan: "Məsafəni qısaldırıq.", sub: "ideyadan işə salınmaya" },
};

export function HomePage({ lang, c, about, products = [], palleto, posts = [] }: { lang: Lang; c: Content; about?: AboutCopy; products?: Service[]; palleto?: string; posts?: Post[] }) {
  return (
    <main id="top" class="home-3d">
      <canvas id="gl" aria-hidden="true"></canvas>
      {palleto ? (
        <a id="palletoPlanet" class="palleto-planet-link" href={palleto} {...palletoTarget}>
          <span class="palleto-orb" aria-hidden="true"></span>
          <span>{t(lang, "product.planet")}</span>
        </a>
      ) : null}
      <div id="loader" role="status" aria-label="Loading BrightLoop">
        <canvas id="loaderCanvas"></canvas>
        <div id="loaderTop">
          <p id="loaderSlogan">{LOADER[lang].slogan}</p>
          <p id="loaderSub">{LOADER[lang].sub}</p>
        </div>
        <div id="loaderDistance">1,400,000,000 km</div>
      </div>
      <Hero lang={lang} contactHref="#contact" />
      <Band lang={lang} />
      <Metrics lang={lang} />
      <Services lang={lang} services={c.services} products={products} founder={founderName(c)} home />
      <Industries lang={lang} />
      <Why lang={lang} />
      <Process lang={lang} home />
      {about ? <AboutTeaser lang={lang} copy={about} /> : null}
      <Pricing lang={lang} prices={c.prices} onHome ownerNames={ownerNames(c)} />
      <DifferentTeaser lang={lang} />
      <LatestPosts lang={lang} posts={posts} />
      <FaqSection lang={lang} faqs={c.faqs} home />
      <Cta lang={lang} contactHref="#contact" />
      <Contact lang={lang} content={c} />
    </main>
  );
}

const contactOf = (lang: Lang) => `/${lang}/contact`;

/** The founder is the first account (user id 1); shown on the services nobody else owns. */
const founderName = (c: Content) => c.team.find((m) => m.user_id === 1)?.display_name;

export function ServicesPage({ lang, c, shop, products = [] }: { lang: Lang; c: Content; shop?: Shop | null; products?: Service[] }) {
  return (
    <main id="top">
      <PageHero title={t(lang, "services.h1")} sub={t(lang, "services.intro")} />
      <Services lang={lang} services={c.services} products={products} more withTitle={false} founder={founderName(c)} shop={shop} />
      <Why lang={lang} />
      <Cta lang={lang} contactHref={contactOf(lang)} />
    </main>
  );
}

export function ServiceDetailPage({ lang, c, s, shop, seo, heading, isLive }: { lang: Lang; c: Content; s: Service; shop?: Shop | null; seo?: SeoPage; heading?: string; isLive?: IsLive }) {
  const body = tr(s, "body", lang);
  const extra = (SERVICE_EXTRA as Record<string, Record<Lang, string>>)[s.slug]?.[lang];
  const hasProse = Boolean(seo || body || extra);
  const ownRates = s.owner_user_id != null ? c.prices.filter((p) => p.owner_user_id === s.owner_user_id) : [];
  return (
    <main id="top">
      <PageHero title={heading ?? tr(s, "title", lang)} sub={tr(s, "summary", lang)}>
        <div class="page-hero-icon icon-tile icon-tile--strong" aria-hidden="true">{s.icon}</div>
      </PageHero>
      <section class="service-detail">
        <div class={hasProse ? "container service-detail-inner" : "container service-detail-inner service-detail-inner--single"}>
          <article class="glass-card service-detail-card reveal">
            <h2>{t(lang, "services.included")}</h2>
            <ul class="check-list">
              {linesOf(tr(s, "features", lang)).map((f) => <li>{f}</li>)}
            </ul>
            {s.slug === "ai-chatbots" ? (
              <button type="button" class="text-link" data-open-chat>{t(lang, "services.bot.try")}</button>
            ) : null}
          </article>
          {hasProse ? (
            <div class="prose reveal">
              {seo && isLive ? <SeoProse page={seo} isLive={isLive} /> : (
                <>
                  {body ? <Paragraphs text={body} /> : null}
                  {extra ? <p>{extra}</p> : null}
                </>
              )}
            </div>
          ) : null}
        </div>
        <div class="container">
          {seo && isLive ? <SeoAlso page={seo} isLive={isLive} /> : null}
          {industriesForService(s.slug).length ? (
            <div class="related-links reveal">
              <h3>{t(lang, "industries.title")}</h3>
              <ul>
                {industriesForService(s.slug).map((slug) => (
                  <li><a href={`/${lang}/industries/${slug}`} class="text-link">{industryLabel(slug, lang)} →</a></li>
                ))}
              </ul>
            </div>
          ) : null}
          {comparisonsForService(s.slug).length ? (
            <div class="related-links reveal">
              <h3>{t(lang, "different.title")}</h3>
              <ul>
                {comparisonsForService(s.slug).map((slug) => (
                  <li><a href={`/${lang}/compare/${slug}`} class="text-link">{compareLabel(slug, lang)}</a></li>
                ))}
              </ul>
            </div>
          ) : null}
          {shop ? (
            <PackageChips
              lang={lang} shop={shop} path={`/${lang}/services/${s.slug}`}
              packages={(shop.byService.get(s.id) ?? []).map((id) => c.prices.find((p) => p.id === id)).filter((p): p is Price => !!p).map((p) => ({ id: p.id, slug: p.slug, name: tr(p, "name", lang), amount: p.amount }))}
            />
          ) : null}
          <div class="related-links reveal">
            <ul class="related-list">
              <li><a href={`/${lang}/pricing`} class="text-link">{t(lang, "services.seePricing")}</a></li>
              <li><a href={`/${lang}/faq`} class="text-link">{t(lang, "services.seeFaq")}</a></li>
              {s.slug === "ai-chatbots" || s.slug === "automation" ? (
                <li><a href={`/${lang}/integrations`} class="text-link">{t(lang, "services.seeIntegrations")}</a></li>
              ) : null}
              {/* The cost-guide post covers website/chatbot/automation pricing specifically --
                  BrightLoop's own core services, not a team member's personal service (SEO review,
                  2026-12-23). */}
              {s.owner_user_id == null ? (
                <li><a href={`/${lang}/blog/small-business-website-cost-2026`} class="text-link">{t(lang, "services.seeCostGuide")}</a></li>
              ) : null}
            </ul>
          </div>
          <p class="back-link"><a href={`/${lang}/services`} class="text-link">{t(lang, "services.back")}</a></p>
        </div>
      </section>
      {ownRates.length ? <Pricing lang={lang} prices={ownRates} onHome={false} id="owner-pricing" title={t(lang, "services.ownRates")} sub="" shop={shop} /> : null}
      <Process lang={lang} />
      <Pricing lang={lang} prices={c.prices.filter((p) => p.owner_user_id == null)} onHome={false} shop={shop} />
      <Cta lang={lang} contactHref={contactOf(lang)} />
    </main>
  );
}

export function ProcessPage({ lang }: { lang: Lang }) {
  return (
    <main id="top">
      <PageHero title={t(lang, "nav.process")} sub={t(lang, "process.title")} />
      <Process lang={lang} withTitle={false} full />
      <Why lang={lang} />
      <Cta lang={lang} contactHref={contactOf(lang)} />
    </main>
  );
}

export function PricingPage({ lang, c, shop, seo, isLive }: { lang: Lang; c: Content; shop?: Shop | null; seo?: SeoPage; isLive?: IsLive }) {
  return (
    <main id="top">
      <PageHero title={seo?.h1 ?? t(lang, "pricing.title")} sub={t(lang, "pricing.sub")}>
        <p class="hero-sub">{PRICING_INTRO[lang]}</p>
        {shop ? <p class="hero-sub">{PRICING_DEPOSIT[lang]}</p> : null}
      </PageHero>
      <Pricing lang={lang} prices={c.prices.filter((p) => p.owner_user_id == null)} onHome={false} withTitle={false} full shop={shop} />
      {seo && isLive ? <SeoCopy page={seo} isLive={isLive} /> : null}
      <div class="container">
        <p class="pricing-blog-link reveal"><a href={`/${lang}/blog/small-business-website-cost-2026`} class="text-link">{t(lang, "pricing.blogLink")}</a></p>
      </div>
      {/* Each team member's own pricing gets the same full-weight Pricing section as BrightLoop's
       * own plans above — same card style, same heading size — just under their own heading, not a
       * separately-styled "team" list (owner: every member's pricing at the same level). */}
      {memberPricing(c).map((g) => {
        const extra = MEMBER_PRICING_EXTRA[g.service.slug];
        const name = g.service.owner_name ?? "";
        return (
          <Pricing
            lang={lang}
            prices={g.prices}
            onHome={false}
            full
            id={`pricing-${g.service.owner_user_id}`}
            title={extra ? extra.heading[lang] : `${tr(g.service, "title", lang)} — ${name}`}
            sub={extra ? extra.intro[lang] : ""}
            shop={shop}
          />
        );
      })}
      <PricingFaq lang={lang} />
      <FaqSection lang={lang} faqs={c.faqs} collapseAfter={5} />
      <Cta lang={lang} contactHref={contactOf(lang)} />
    </main>
  );
}

export function FaqPage({ lang, c }: { lang: Lang; c: Content }) {
  return (
    <main id="top">
      <PageHero title={t(lang, "faq.title")} />
      <FaqSection lang={lang} faqs={c.faqs} withTitle={false} />
      <Cta lang={lang} contactHref={contactOf(lang)} />
    </main>
  );
}

export function ContactPage({ lang, c, sent, plan }: { lang: Lang; c: Content; sent: boolean; plan?: string }) {
  return (
    <main id="top">
      <PageHero title={t(lang, "contact.title")} sub={t(lang, "contact.sub")} />
      <Contact lang={lang} content={c} withTitle={false} sent={sent} plan={plan} />
    </main>
  );
}

function StatusBadge({ lang, status }: { lang: Lang; status: string }) {
  return <span class={`status-badge status-badge--${status}`}>{t(lang, `status.${status}`)}</span>;
}

function ProgressBar({ lang, value }: { lang: Lang; value: number }) {
  return (
    <div class="progress-row">
      <span class="progress-label">{t(lang, "projects.progress")}</span>
      <progress class="progress" max={100} value={value} aria-label={t(lang, "projects.progress")}>{value}%</progress>
      <span class="progress-num">{value}%</span>
    </div>
  );
}

function Img({ img, lang, cls }: { img: ImageRef | { key: string } & Record<string, unknown>; lang: Lang; cls?: string }) {
  return <img src={`/media/${img.key}`} alt={tr(img as Record<string, unknown>, "alt", lang)} loading="lazy" decoding="async" class={cls} />;
}

export function ProjectsPage({ lang, projects, showOwner = false }: { lang: Lang; projects: Project[]; showOwner?: boolean }) {
  return (
    <main id="top">
      <PageHero title={t(lang, "projects.title")} sub={t(lang, "projects.sub")} />
      <section class="projects">
        <div class="container">
          {projects.length === 0 ? (
            <p class="empty-note reveal">{t(lang, "projects.empty")}</p>
          ) : (
            <div class="project-grid">
              {projects.map((p) => (
                <a href={`/${lang}/projects/${p.slug}`} class="glass-card project-card reveal">
                  <div class="project-cover">
                    {p.cover_key ? (
                      <img src={`/media/${p.cover_key}`} alt={tr({ alt_en: p.cover_alt_en, alt_de: p.cover_alt_de, alt_az: p.cover_alt_az }, "alt", lang)} loading="lazy" decoding="async" />
                    ) : (
                      <span class="project-cover-empty" aria-hidden="true"></span>
                    )}
                  </div>
                  <div class="project-body">
                    <div class="card-meta-row">
                      <StatusBadge lang={lang} status={p.status} />
                      {showOwner ? <OwnerBadge name={p.owner_name} lang={lang} /> : null}
                    </div>
                    <h3>{tr(p, "title", lang)}</h3>
                    <p>{tr(p, "summary", lang)}</p>
                    <ProgressBar lang={lang} value={p.progress} />
                    <span class="text-link">{t(lang, "projects.view")}</span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      </section>
      <Cta lang={lang} contactHref={contactOf(lang)} />
    </main>
  );
}

function formatDate(iso: string, lang: Lang): string {
  const d = new Date(iso + "T00:00:00Z");
  const locale = lang === "de" ? "de-DE" : "en-GB";
  try {
    if (lang === "az") return azDate(d);
    return d.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  } catch {
    return iso;
  }
}

export function ProjectDetailPage({ lang, d }: { lang: Lang; d: ProjectDetail }) {
  const p = d.project;
  return (
    <main id="top">
      <PageHero title={tr(p, "title", lang)} sub={tr(p, "summary", lang)}>
        <div class="project-meta">
          <StatusBadge lang={lang} status={p.status} />
          <ProgressBar lang={lang} value={p.progress} />
        </div>
      </PageHero>
      <section class="project-detail">
        <div class="container project-detail-inner">
          {p.cover_key ? (
            <figure class="glass-card project-hero-img reveal">
              <img src={`/media/${p.cover_key}`} alt={tr({ alt_en: p.cover_alt_en, alt_de: p.cover_alt_de, alt_az: p.cover_alt_az }, "alt", lang)} decoding="async" />
            </figure>
          ) : null}
          {tr(p, "body", lang) ? <div class="prose reveal"><Paragraphs text={tr(p, "body", lang)} /></div> : null}

          {d.gallery.length ? (
            <>
              <h2 class="section-title section-title--left reveal">{t(lang, "projects.gallery")}</h2>
              <div class="gallery">
                {d.gallery.map((g) => (
                  <a href={`/media/${g.key}`} class="gallery-item reveal" target="_blank" rel="noopener">
                    <Img img={g} lang={lang} />
                  </a>
                ))}
              </div>
            </>
          ) : null}

          {d.updates.length ? (
            <>
              <h2 class="section-title section-title--left reveal">{t(lang, "projects.updates")}</h2>
              <ol class="timeline">
                {d.updates.map((u) => (
                  <li class="glass-card timeline-item reveal">
                    <time datetime={u.published_on}>{formatDate(u.published_on, lang)}</time>
                    <h3>{tr(u, "title", lang)}</h3>
                    <Paragraphs text={tr(u, "body", lang)} />
                    {u.images.length ? (
                      <div class="timeline-images">
                        {u.images.map((im) => (
                          <a href={`/media/${im.key}`} target="_blank" rel="noopener"><Img img={im} lang={lang} /></a>
                        ))}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ol>
            </>
          ) : null}

          <p class="back-link"><a href={`/${lang}/projects`} class="text-link">{t(lang, "projects.back")}</a></p>
        </div>
      </section>
      <Cta lang={lang} contactHref={contactOf(lang)} />
    </main>
  );
}

export function LegalPage({ lang, kind, customerLive = false }: { lang: Lang; kind: "privacy" | "impressum"; customerLive?: boolean }) {
  return (
    <main class="legal" id="top">
      <div class="container">
        {kind === "privacy" ? <PrivacyBody lang={lang} base="" /> : <ImpressumBody lang={lang} base="" />}
        {/* Customer-account additions: only while the customer panel is live, so the current Privacy page is unchanged until launch. */}
        {kind === "privacy" && customerLive ? <LegalMarkdown md={LEGAL_DOCS.privacy[lang]} lang={lang} /> : null}
      </div>
    </main>
  );
}

/** Terms of Service / Refund Policy (rendered from docs/legal/*.md through src/views/legal-docs.ts). */
export function LegalDocPage({ lang, kind }: { lang: Lang; kind: "terms" | "refund" | "subscription" }) {
  return (
    <main class="legal" id="top">
      <div class="container">
        <LegalMarkdown md={LEGAL_DOCS[kind][lang]} lang={lang} />
      </div>
    </main>
  );
}

export function NotFoundPage({ lang }: { lang: Lang }) {
  return (
    <main id="top">
      <PageHero title={t(lang, "notfound.title")} sub={t(lang, "notfound.text")}>
        <div class="hero-actions page-hero-actions">
          <a href={`/${lang}`} class="btn btn-primary">{t(lang, "notfound.btn")}</a>
        </div>
      </PageHero>
    </main>
  );
}

export function IndustryPage({ lang, c, slug }: { lang: Lang; c: Content; slug: IndustrySlug }) {
  const copy = INDUSTRIES[slug][lang];
  // FaqSection renders D1 FAQ rows; the industry FAQ is shaped the same way.
  const faqs = copy.faq.map((f, i) => ({ id: i, sort: i, active: 1, [`question_${lang}`]: f.q, [`answer_${lang}`]: f.a })) as unknown as Faq[];
  return (
    <main id="top">
      <PageHero title={copy.h1} />
      <section class="service-detail">
        <div class="container service-detail-inner">
          <div class="prose reveal">{copy.body.map((p) => <p>{p}</p>)}</div>
          <article class="glass-card service-detail-card reveal">
            <h2>{t(lang, "nav.services")}</h2>
            <ul class="related-list">
              {copy.links.map((l) => <li><a href={`/${lang}${l.path}`} class="text-link">{l.label} →</a></li>)}
            </ul>
          </article>
        </div>
      </section>
      <FaqSection lang={lang} faqs={faqs} />
      <Pricing lang={lang} prices={c.prices.filter((p) => p.owner_user_id == null)} onHome={false} />
      <Cta lang={lang} contactHref={`/${lang}/contact`} whatsapp />
    </main>
  );
}

/** An industry page with its own English text, from content/seo-pages.ts. */
export function SeoIndustryPage({ c, copy, isLive }: { c: Content; copy: SeoPage; isLive: IsLive }) {
  const faqs = copy.faq.map((f, i) => ({ id: i, sort: i, active: 1, question_en: f.q, answer_en: f.a })) as unknown as Faq[];
  return (
    <main id="top">
      <PageHero title={copy.h1} />
      <SeoCopy page={copy} isLive={isLive} />
      <FaqSection lang="en" faqs={faqs} title={copy.faqTitle} />
      <Pricing lang="en" prices={c.prices.filter((p) => p.owner_user_id == null)} onHome={false} />
      <Cta lang="en" contactHref="/en/contact" whatsapp />
    </main>
  );
}

export function ComparePage({ lang, slug, aboutLive, links: given }: { lang: Lang; slug: CompareSlug; aboutLive: boolean; links: { label: string; path: string }[] }) {
  const copy = COMPARE[slug][lang];
  const links = given.filter((l) => l.path !== "/about" || aboutLive);
  // Rendered from the same copy.faq the FAQPage JSON-LD is built from (routes/public.tsx), so the
  // visible text and the structured data match word for word by construction, not by discipline.
  const faqs = copy.faq?.map((f, i) => ({ id: i, sort: i, active: 1, [`question_${lang}`]: f.q, [`answer_${lang}`]: f.a })) as unknown as Faq[] | undefined;
  return (
    <main id="top">
      <PageHero title={copy.h1} />
      <section class="service-detail">
        <div class="container">
          <p class="compare-updated reveal">{compareUpdatedLabel(lang, copy.lastUpdated)}</p>
          <div class="compare-table-wrap reveal">
            <table class="compare-table">
              <thead>
                <tr><th></th>{copy.table.columns.map((c) => <th>{c}</th>)}</tr>
              </thead>
              <tbody>
                {copy.table.rows.map((r) => (
                  <tr><td>{r.label}</td>{r.values.map((v) => <td>{v}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div class="container service-detail-inner">
          <div class="prose reveal">
            {copy.sections.map((s) => (
              <>
                <p><strong>{s.lead}</strong>{s.text ? ` ${s.text}` : ""}</p>
                {s.list ? <ol class="compare-list">{s.list.map((item) => <li>{item}</li>)}</ol> : null}
              </>
            ))}
          </div>
          <article class="glass-card service-detail-card reveal">
            <p>{copy.cta}</p>
            <a href={`/${lang}/contact`} class="btn btn-primary">{t(lang, "nav.cta")}</a>
            <h2>{t(lang, "nav.services")}</h2>
            <ul class="related-list">
              {links.map((l) => <li><a href={`/${lang}${l.path}`} class="text-link">{l.label} →</a></li>)}
            </ul>
          </article>
        </div>
        <div class="container">
          <h2>{t(lang, "compare.objections")}</h2>
          <div class="compare-objections reveal">
            {copy.objections.map((o) => (
              <div class="compare-objection"><p>{o.q}</p><p>{o.a}</p></div>
            ))}
          </div>
          <p class="compare-footnote reveal">{copy.footerNote}</p>
        </div>
      </section>
      {faqs ? <FaqSection lang={lang} faqs={faqs} /> : null}
      <Cta lang={lang} contactHref={`/${lang}/contact`} whatsapp />
    </main>
  );
}

export function IntegrationsPage({ lang }: { lang: Lang }) {
  const copy = INTEGRATIONS[lang];
  const faqs = copy.faq.map((f, i) => ({ id: i, sort: i, active: 1, [`question_${lang}`]: f.q, [`answer_${lang}`]: f.a })) as unknown as Faq[];
  return (
    <main id="top">
      <PageHero title={copy.h1} sub={copy.intro} />
      <section class="service-detail">
        <div class="container">
          <ul class="compare-list reveal">
            {copy.items.map((it) => <li><strong>{it.name}.</strong> {it.description}</li>)}
          </ul>
          <article class="glass-card service-detail-card reveal">
            <p>{copy.cta}</p>
            <a href={`/${lang}/contact`} class="btn btn-primary">{t(lang, "nav.cta")}</a>
          </article>
        </div>
      </section>
      <FaqSection lang={lang} faqs={faqs} />
      <Cta lang={lang} contactHref={`/${lang}/contact`} whatsapp />
    </main>
  );
}

/** A member's project cards, shown inside their profile modal. The cards' own detail modals are
 * rendered separately by ProjectModals, as siblings of the member modals rather than nested inside
 * one — nesting them inside the member's .pmodal broke opening a project's modal from within an
 * already-open member modal, since about.js's hide() hides a modal's whole subtree before the new
 * modal is shown, so the nested project modal stayed hidden under its now-hidden parent. */
function MemberProjectCards({ lang, projects }: { lang: Lang; projects: Project[] }) {
  const coverAlt = (p: Project) => tr({ alt_en: p.cover_alt_en, alt_de: p.cover_alt_de, alt_az: p.cover_alt_az }, "alt", lang);
  if (!projects.length) return null;
  return (
    <div class="pcard-grid">
      {projects.map((p) => (
        <article class="pcard reveal">
          <div class="pcard-img">
            {p.cover_key ? <img src={`/media/${p.cover_key}`} alt={coverAlt(p)} loading="lazy" decoding="async" /> : null}
          </div>
          <div class="card-meta-row"><StatusBadge lang={lang} status={p.status} /></div>
          <h3>{tr(p, "title", lang)}</h3>
          <ProgressBar lang={lang} value={p.progress} />
          <button type="button" class="pcard-btn" data-modal={`pm-${p.id}`} aria-haspopup="dialog">{t(lang, "about.details")}</button>
        </article>
      ))}
    </div>
  );
}

/** The project detail modals themselves — see the note on MemberProjectCards for why these must
 * live outside any member .pmodal rather than nested inside it. */
function ProjectModals({ lang, projects }: { lang: Lang; projects: Project[] }) {
  const coverAlt = (p: Project) => tr({ alt_en: p.cover_alt_en, alt_de: p.cover_alt_de, alt_az: p.cover_alt_az }, "alt", lang);
  return (
    <>
      {projects.map((p) => (
        <div class="pmodal" id={`pm-${p.id}`} hidden>
          <div class="pmodal-overlay" data-close></div>
          <div class="pmodal-box" role="dialog" aria-modal="true" aria-labelledby={`pm-${p.id}-title`} tabindex={-1}>
            <header class="pmodal-head">
              <h2 id={`pm-${p.id}-title`}>{tr(p, "title", lang)}</h2>
              <button type="button" class="pmodal-x" data-close aria-label={t(lang, "about.close")}>×</button>
            </header>
            <div class="pmodal-body">
              <div class="project-meta">
                <StatusBadge lang={lang} status={p.status} />
                <ProgressBar lang={lang} value={p.progress} />
              </div>
              {p.cover_key ? <img src={`/media/${p.cover_key}`} alt={coverAlt(p)} loading="lazy" decoding="async" /> : null}
              {tr(p, "summary", lang) ? <p>{tr(p, "summary", lang)}</p> : null}
              <Paragraphs text={tr(p, "body", lang)} />
            </div>
          </div>
        </div>
      ))}
    </>
  );
}

/** A member's own services, as links to each service's detail page — shown inside their profile
 * modal. Also shows a starting-price hint next to the link when the member has active rates of
 * their own, in the same "from $X [unit]" style as the /pricing teamOffers card, so /about surfaces
 * the same price signal rather than a bare link. Attributing the cheapest overall rate to every one
 * of the member's links is the same one-service-per-member assumption as teamOffers() in content.ts. */
function MemberServices({ lang, services, prices }: { lang: Lang; services: Service[]; prices: Price[] }) {
  if (!services.length) return null;
  const withAmount = prices.filter((p) => p.amount != null);
  const cheapest = withAmount.length ? withAmount.reduce((a, b) => (b.amount! < a.amount! ? b : a)) : undefined;
  const note = cheapest ? tr(cheapest, "note", lang) : "";
  return (
    <ul class="member-services reveal">
      {services.map((s) => (
        <li>
          <a href={`/${lang}/services/${s.slug}`} class="text-link">{tr(s, "title", lang)}</a>
          {cheapest ? <span class="member-service-price">{fromPriceLabel(lang, priceText(cheapest, lang))}{note ? ` ${note}` : ""}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/**
 * The general About page: a Team Members grid. Every member (founder included) is one card,
 * no hero treatment — order follows the admin-set `sort`. A card whose member has a full profile
 * to show (bio, services they personally deliver, or projects) opens a modal for it (the same
 * data-modal/.pmodal mechanism as an individual project's "Details" button, already wired up by
 * about.js: hidden by default, no name/avatar repeated on the page until opened) — the card's own
 * bio teaser is CSS-clamped to 3 lines, so the modal is the only place the full bio is readable;
 * a member with nothing further to show gets a plain, non-interactive card.
 */
export function TeamPage(
  { lang, team, projectsByMember, servicesByMember, pricesByMember, h1, intro, cta, palleto }:
  {
    /** Palleto link; set only while PRODUCTS_LIVE, which also shows the "Our products" block. */
    palleto?: string;
    lang: Lang; team: TeamMember[]; projectsByMember: Map<number, Project[]>; servicesByMember: Map<number, Service[]>;
    pricesByMember: Map<number, Price[]>;
    /** Admin-editable (via /admin/about), already resolved with the team.* i18n strings as fallback. */
    h1: string; intro: string; cta: string;
  },
) {
  const few = team.length <= 2;
  const hasDetail = (m: TeamMember, n: number, svc: number) =>
    n > 0 || svc > 0 || !!tr(m, "bio", lang) || !!tr(m, "project_note", lang) || !!m.contact_email;
  return (
    <main id="top">
      <PageHero title={h1} sub={intro} />
      <section class="about-page">
        <div class="container about-inner">
          <div class={few ? "team-grid team-grid--few" : "team-grid"}>
            {team.map((m) => {
              const n = (projectsByMember.get(m.user_id) ?? []).length;
              const svc = (servicesByMember.get(m.user_id) ?? []).length;
              const tags = focusTags(m, lang);
              const role = tr(m, "role", lang);
              const bio = tr(m, "bio", lang);
              const detailed = hasDetail(m, n, svc);
              const CardTag = detailed ? "button" : "div";
              return (
                <CardTag
                  type={detailed ? "button" : undefined}
                  data-modal={detailed ? `member-${m.user_id}` : undefined}
                  aria-haspopup={detailed ? "dialog" : undefined}
                  class={detailed ? "team-card reveal" : "team-card team-card--static reveal"}
                  aria-label={role ? `${m.display_name}, ${role}` : m.display_name}
                >
                  <TeamAvatar m={m} />
                  <h3>{m.display_name}</h3>
                  {role ? <p class="team-role">{role}</p> : null}
                  {bio ? <p class="team-bio">{bio}</p> : !role ? <p class="team-bio team-bio--placeholder">{t(lang, "team.comingSoon")}</p> : null}
                  {tags.length ? <ul class="team-tags">{tags.map((tag) => <li>{tag}</li>)}</ul> : null}
                  {n > 0 ? <span class="team-projects-chip">{projectsCountLabel(lang, n)} →</span> : detailed ? <span class="team-projects-chip">{t(lang, "team.viewProfile")} →</span> : null}
                </CardTag>
              );
            })}
          </div>

          {team.map((m) => {
            const projects = projectsByMember.get(m.user_id) ?? [];
            const services = servicesByMember.get(m.user_id) ?? [];
            if (!hasDetail(m, projects.length, services.length)) return null;
            return (
              <div class="pmodal" id={`member-${m.user_id}`} hidden>
                <div class="pmodal-overlay" data-close></div>
                <div class="pmodal-box" role="dialog" aria-modal="true" aria-labelledby={`member-${m.user_id}-title`} tabindex={-1}>
                  <header class="pmodal-head">
                    <div class="team-section-head">
                      <TeamAvatar m={m} />
                      <div>
                        <h2 id={`member-${m.user_id}-title`}>{m.display_name}</h2>
                        {tr(m, "role", lang) ? <p class="team-role">{tr(m, "role", lang)}</p> : null}
                      </div>
                    </div>
                    <button type="button" class="pmodal-x" data-close aria-label={t(lang, "about.close")}>×</button>
                  </header>
                  <div class="pmodal-body">
                    {tr(m, "bio", lang) ? <p class="about-built-intro reveal">{tr(m, "bio", lang)}</p> : null}
                    {services.length ? <>
                      <p class="pmodal-subhead reveal">{t(lang, "team.servicesHeading")}</p>
                      <MemberServices lang={lang} services={services} prices={pricesByMember.get(m.user_id) ?? []} />
                    </> : null}
                    {tr(m, "project_note", lang) ? <p class="about-built-intro reveal">{tr(m, "project_note", lang)}</p> : null}
                    {projects.length ? <>
                      <p class="pmodal-subhead reveal">{t(lang, "team.projectsHeading")}</p>
                      <MemberProjectCards lang={lang} projects={projects} />
                    </> : null}
                    {m.contact_email && isEmail(m.contact_email) ? <>
                      <p class="pmodal-subhead reveal">{t(lang, "team.contactHeading")}</p>
                      <p class="reveal"><a href={`mailto:${m.contact_email}`} class="text-link">{m.contact_email}</a></p>
                    </> : null}
                  </div>
                </div>
              </div>
            );
          })}

          {team.map((m) => <ProjectModals lang={lang} projects={projectsByMember.get(m.user_id) ?? []} />)}

          {palleto ? (
            <div class="about-products reveal">
              <p class="pmodal-subhead">{t(lang, "about.products.title")}</p>
              <p class="about-built-intro">
                {t(lang, "about.products.text")}{" "}
                <a href={palleto} class="text-link" {...palletoTarget}>{t(lang, "product.visit")}</a>
              </p>
            </div>
          ) : null}

          <p class="about-cta reveal">{cta}</p>
          <p class="reveal"><a href={`/${lang}/contact`} class="btn btn-primary">{t(lang, "nav.cta")}</a></p>
        </div>
      </section>
    </main>
  );
}
