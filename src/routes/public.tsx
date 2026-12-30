/** @jsxImportSource hono/jsx */
import { Hono, type Context, type MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import type { AppEnv } from "../env";
import { CLIENT_KEYS, LANGS, isLang, t, type Lang } from "../i18n/strings";
import { loadContent, quickItems, type Content, type Price, type Service } from "../models/content";
import { turnstileSiteKey } from "../lib/turnstile";
import { submitIndexNow } from "../lib/indexnow";
import { registerBlog, blogSitePaths } from "../blog/routes";
import { listPublishedPosts } from "../blog/model";
import { INDUSTRIES, INDUSTRY_SLUGS, type IndustrySlug } from "../content/industries";
import { COMPARE, COMPARE_SLUGS, type CompareCopy, type CompareSlug } from "../content/compare";
import { INTEGRATIONS } from "../content/integrations";
import { UK_PAGE } from "../content/uk-page";
import { UkPage } from "../views/uk-page";
import { USA_PAGE } from "../content/usa-page";
import { UsaPage } from "../views/usa-page";
import { SERVICE_EN_HEADING, SERVICE_META_EXTRA } from "../content/service-meta-extra";
import { SEO_PAGES, type SeoPage } from "../content/seo-pages";
import type { IsLive } from "../views/seo-copy";
import { pickAboutField, resolveAbout } from "../models/about";
import { tr } from "../models/db";
import { loadShop } from "../customer/shop";
import { liveProducts, productHref, productsLive } from "../lib/palleto";
import { PalletoSoonPage } from "../views/palletoSoon";
import { getPublishedProject, listProjects, type Project } from "../models/projects";
import type { TeamMember } from "../models/team";
import { Layout, orgId, type PageMeta } from "../views/layout";
import { IMPRESSUM_DESC, IMPRESSUM_TITLE, PRIVACY_DESC, PRIVACY_TITLE, REFUND_DESC, REFUND_TITLE, SUBSCRIPTION_DESC, SUBSCRIPTION_TITLE, TERMS_DESC, TERMS_TITLE } from "../views/legal";
import {
  ContactPage, FaqPage, HomePage, LegalDocPage, LegalPage, NotFoundPage, PricingPage, ProcessPage, ProjectDetailPage,
  ProjectsPage, ServiceDetailPage, ServicesPage, IndustryPage, SeoIndustryPage, TeamPage, ComparePage, IntegrationsPage,
} from "../views/pages";
import type { Child } from "hono/jsx";

const EDGE_TTL = 60; // seconds public HTML stays in the edge cache
const CACHEABLE_PARAMS = new Set(["plan", "sent"]);

/** Caches public GET responses at the edge for a short time, so most page views cost no D1 reads or rendering. */
export const edgeCache: MiddlewareHandler<AppEnv> = async (c, next) => {
  const url = new URL(c.req.url);
  const cacheable = c.req.method === "GET" && [...url.searchParams.keys()].every((k) => CACHEABLE_PARAMS.has(k));
  if (!cacheable) return next();
  const cache = (caches as unknown as { default: Cache }).default;
  const key = new Request(url.toString(), { method: "GET" });
  const hit = await cache.match(key);
  if (hit) return new Response(hit.body, hit);
  await next();
  if (c.res.status === 200 && !c.res.headers.has("Set-Cookie")) {
    c.res.headers.set("Cache-Control", `public, max-age=${EDGE_TTL}`);
    c.executionCtx.waitUntil(cache.put(key, c.res.clone()));
  }
};

function pickLangByAcceptLanguage(c: Context<AppEnv>): Lang {
  const header = c.req.header("Accept-Language") || "";
  const ranked = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { lang: tag.split("-")[0], q: q ? Number(q.slice(2)) || 0 : 1 };
    })
    .filter((x) => x.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const r of ranked) if (isLang(r.lang)) return r.lang;
  return "en";
}

/**
 * Picks a language: the bl_lang cookie first (set by i18n.js; a manual language-menu choice sticks), then the
 * browser's Accept-Language, otherwise "en". The visitor's country is deliberately not used: a crawler or a
 * browser that names no language we have must land on /en, since the audience is international (SEO, 2026-12-28).
 */
export function pickLang(c: Context<AppEnv>): Lang {
  const cookie = getCookie(c, "bl_lang");
  if (isLang(cookie)) return cookie;
  return pickLangByAcceptLanguage(c);
}

function clientData(c: Context<AppEnv>, lang: Lang, content: Content) {
  const strings: Record<string, string> = {};
  for (const k of CLIENT_KEYS) strings[k] = t(lang, k);
  return { lang, strings, quick: quickItems(content, lang), chat: Boolean(c.env.ANTHROPIC_API_KEY), turnstile: turnstileSiteKey(c.env) };
}

type Meta = Omit<PageMeta, "lang" | "siteUrl" | "data">;

export async function render(c: Context<AppEnv>, lang: Lang, content: Content, meta: Meta, body: Child, status = 200) {
  const html = (
    <Layout {...meta} lang={lang} siteUrl={c.env.SITE_URL} aboutLive={c.env.ABOUT_LIVE === "true"} customerLive={c.env.CUSTOMER_LIVE === "true"} productsLive={productsLive(c.env)} data={clientData(c, lang, content)}>
      {body}
    </Layout>
  );
  return c.html("<!doctype html>" + html.toString(), status as 200);
}

const siteTitle = (lang: Lang, title: string) => `${title} — BrightLoop`;

// ---------- schema.org structured data (built from the same D1 rows the page shows) ----------

function faqSchema(content: Content, lang: Lang) {
  return {
    "@type": "FAQPage",
    inLanguage: lang,
    mainEntity: content.faqs.map((f) => ({
      "@type": "Question",
      name: tr(f, "question", lang),
      acceptedAnswer: { "@type": "Answer", text: tr(f, "answer", lang) },
    })),
  };
}

/** One per published, non-thin team member (per the SEO review: only when there's real bio content). */
function personSchema(c: Context<AppEnv>, m: TeamMember, lang: Lang) {
  const role = tr(m, "role", lang);
  return {
    "@type": "Person",
    "@id": `${c.env.SITE_URL}/#person-${m.username}`,
    name: m.display_name,
    ...(role ? { jobTitle: role } : {}),
    worksFor: { "@id": orgId(c.env.SITE_URL) },
  };
}

/** schema.org SoftwareApplication for the own product (no price/offers by owner decision). Only emitted while PRODUCTS_LIVE. */
function productSchema(c: Context<AppEnv>, s: Service, lang: Lang) {
  return {
    "@type": "SoftwareApplication",
    name: tr(s, "title", lang),
    description: tr(s, "summary", lang),
    url: new URL(productHref(s, lang), c.env.SITE_URL).href,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, Android, iOS (PWA)",
    inLanguage: ["az", "en", "ru"],
    provider: { "@id": orgId(c.env.SITE_URL) },
    brand: { "@id": orgId(c.env.SITE_URL) },
  };
}

function serviceSchema(c: Context<AppEnv>, s: Service, lang: Lang) {
  // A team member's own service (owner_user_id set) is provided by them, not by BrightLoop's
  // Organization — inlined in full since they may not have a published Team profile (and so no
  // Person node elsewhere on the site yet) for this @id to resolve against.
  const provider = s.owner_user_id != null && s.owner_username
    ? { "@type": "Person", "@id": `${c.env.SITE_URL}/#person-${s.owner_username}`, name: s.owner_name }
    : { "@id": orgId(c.env.SITE_URL) };
  return {
    "@type": "Service",
    name: tr(s, "title", lang),
    serviceType: tr(s, "short_title", lang) || tr(s, "title", lang),
    description: tr(s, "summary", lang),
    url: `${c.env.SITE_URL}/${lang}/services/${s.slug}`,
    inLanguage: lang,
    provider,
  };
}

export function notFound(c: Context<AppEnv>, lang: Lang, content: Content) {
  return render(
    c, lang, content,
    { path: "", title: siteTitle(lang, t(lang, "notfound.title")), description: t(lang, "notfound.text"), nav: "none", noindex: true, alternates: false },
    <NotFoundPage lang={lang} />,
    404,
  );
}

export const site = new Hono<AppEnv>();

// Workers has no deploy-time hook, so this approximates "ping once per deploy": every deploy gets
// fresh isolates, and this fires once per isolate's first real page request. An isolate occasionally
// spun up for other reasons (traffic scaling) can cause an extra fire, which is harmless — IndexNow
// de-dupes submissions of URLs it already has. Mounted on both site and misc (not index.tsx) so it
// fires regardless of whether the first request is a /:lang page or the bare "/" home route.
let indexNowPinged = false;
const pingIndexNowOnce: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!indexNowPinged) {
    indexNowPinged = true;
    c.executionCtx.waitUntil(
      sitePaths(c).then((paths) =>
        submitIndexNow(c.env.SITE_URL, [
          ...paths.flatMap((p) => LANGS.map((l) => `${c.env.SITE_URL}/${l}${p}`)),
          ...ENGLISH_ONLY_PATHS.map((p) => `${c.env.SITE_URL}/en${p}`),
        ]),
      ),
    );
  }
  await next();
};
site.use("*", pingIndexNowOnce);

/** Registers a GET route under /en, /de and /az. */
function page(path: string, h: (c: Context<AppEnv>, lang: Lang) => Response | Promise<Response>) {
  for (const l of LANGS) site.get(`/${l}${path}`, (c) => h(c, l));
}

async function renderHome(c: Context<AppEnv>, lang: Lang) {
  const [content, posts] = await Promise.all([loadContent(c.env.DB), listPublishedPosts(c.env.DB, 3)]);
  return render(c, lang, content, { path: "", title: t(lang, "meta.title"), description: t(lang, "meta.desc"), nav: "home", styles: ["/assets/hero3d.css?v=16"], scripts: ["/assets/home-interactive.js?v=2"], moduleScripts: ["/assets/three/loaderBootstrap.js?v=6"], jsonLd: [faqSchema(content, lang), ...content.services.filter((s) => s.owner_user_id == null).map((s) => serviceSchema(c, s, lang)), ...liveProducts(c.env, content).map((s) => productSchema(c, s, lang))] }, <HomePage lang={lang} c={content} posts={posts} about={aboutLive(c) ? resolveAbout(content.about, lang) : undefined} products={liveProducts(c.env, content)} palleto={productsLive(c.env) ? productHref(content.products[0] ?? ({} as Service), lang) : undefined} />);
}

page("", async (c, lang) => renderHome(c, lang));

// Palleto "coming soon" (standalone page, not the site layout). Every Palleto link points here while
// palleto.guru is not up; like every other Palleto surface it exists only while PRODUCTS_LIVE is on.
page("/palleto", async (c, lang) => {
  if (!productsLive(c.env)) return notFound(c, lang, await loadContent(c.env.DB));
  return c.html("<!doctype html>" + (<PalletoSoonPage lang={lang} />).toString());
});

// Blog: all model/view/route code is in src/blog/ — see that folder for anything blog-related.
registerBlog(site, { render, notFound });

page("/services", async (c, lang) => {
  const content = await loadContent(c.env.DB);
  return render(c, lang, content, { path: "/services", title: siteTitle(lang, t(lang, "services.metaTitle")), description: t(lang, "services.intro"), nav: "services", jsonLd: [...content.services.filter((s) => s.owner_user_id == null).map((s) => serviceSchema(c, s, lang)), ...liveProducts(c.env, content).map((s) => productSchema(c, s, lang))] }, <ServicesPage lang={lang} c={content} shop={await loadShop(c.env)} products={liveProducts(c.env, content)} />);
});

/** Which English paths exist right now, so page texts only link to pages that are live. */
async function liveEnPaths(c: Context<AppEnv>, content: Content): Promise<IsLive> {
  const known = new Set([
    "/pricing", "/uk", "/usa", "/integrations", "/contact",
    ...content.services.map((s) => `/services/${s.slug}`),
    ...INDUSTRY_SLUGS.map((s) => `/industries/${s}`),
    ...COMPARE_SLUGS.map((s) => `/compare/${s}`),
    ...(await blogSitePaths(c.env.DB)),
  ]);
  return (path) => known.has(path.replace(/^\/en/, ""));
}

/** An industry page whose English text comes from content/seo-pages.ts. */
async function renderSeoIndustry(c: Context<AppEnv>, content: Content, path: string, copy: SeoPage) {
  const faq = {
    "@type": "FAQPage",
    inLanguage: "en",
    mainEntity: copy.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return render(
    c, "en", content,
    { path, title: copy.title, description: copy.meta, nav: "services", jsonLd: [faq] },
    <SeoIndustryPage c={content} copy={copy} isLive={await liveEnPaths(c, content)} />,
  );
}

page("/services/:slug", async (c, lang) => {
  const content = await loadContent(c.env.DB);
  const s = content.services.find((x) => x.slug === (c.req.param("slug") ?? ""));
  if (!s) return notFound(c, lang, content);
  const meta = SERVICE_META_EXTRA[s.slug];
  // A team member's own service is theirs, not a BrightLoop offering — no "— BrightLoop" suffix.
  // English-only overrides of the generic title and text (SEO plan, 2026-12-30).
  const seo = lang === "en" ? SEO_PAGES[`/services/${s.slug}`] : undefined;
  const heading = lang === "en" ? SERVICE_EN_HEADING[s.slug] : undefined;
  const title = seo?.title ?? heading ?? (meta ? meta.title[lang] : s.owner_user_id != null && s.owner_name ? `${tr(s, "title", lang)} — ${s.owner_name}` : siteTitle(lang, tr(s, "title", lang)));
  const description = seo?.meta ?? (meta ? meta.description[lang] : tr(s, "summary", lang));
  return render(
    c, lang, content,
    { path: `/services/${s.slug}`, title, description, nav: "services", jsonLd: [serviceSchema(c, s, lang)] },
    <ServiceDetailPage lang={lang} c={content} s={s} shop={await loadShop(c.env)} seo={seo} heading={seo?.h1 ?? heading} isLive={seo ? await liveEnPaths(c, content) : undefined} />,
  );
});

page("/industries/:slug", async (c, lang) => {
  const content = await loadContent(c.env.DB);
  const slug = c.req.param("slug") ?? "";
  if (!(INDUSTRY_SLUGS as readonly string[]).includes(slug)) return notFound(c, lang, content);
  const seo = lang === "en" ? SEO_PAGES[`/industries/${slug}`] : undefined;
  if (seo) return renderSeoIndustry(c, content, `/industries/${slug}`, seo);
  const copy = INDUSTRIES[slug as IndustrySlug][lang];
  const faq = {
    "@type": "FAQPage",
    inLanguage: lang,
    mainEntity: copy.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return render(
    c, lang, content,
    { path: `/industries/${slug}`, title: copy.h1, description: copy.meta, nav: "services", jsonLd: [faq] },
    <IndustryPage lang={lang} c={content} slug={slug as IndustrySlug} />,
  );
});

page("/compare/:slug", async (c, lang) => {
  const content = await loadContent(c.env.DB);
  const slug = c.req.param("slug") ?? "";
  if (!(COMPARE_SLUGS as readonly string[]).includes(slug)) return notFound(c, lang, content);
  const copy = COMPARE[slug as CompareSlug][lang];
  const faq = copy.faq
    ? { "@type": "FAQPage", inLanguage: lang, mainEntity: copy.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }
    : undefined;
  const itemList = compareItemListSchema(c, copy, lang);
  // A comparison may link a blog post that is not published yet: such a link is left out.
  const blog = await blogSitePaths(c.env.DB);
  const links = copy.links.filter((l) => !l.path.startsWith("/blog/") || blog.includes(l.path));
  return render(
    c, lang, content,
    { path: `/compare/${slug}`, title: copy.title ?? copy.h1, description: copy.meta, nav: "services", jsonLd: [itemList, ...(faq ? [faq] : [])] },
    <ComparePage lang={lang} slug={slug as CompareSlug} aboutLive={aboutLive(c)} links={links} />,
  );
});

page("/integrations", async (c, lang) => {
  const content = await loadContent(c.env.DB);
  const copy = INTEGRATIONS[lang];
  const faq = { "@type": "FAQPage", inLanguage: lang, mainEntity: copy.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
  return render(c, lang, content, { path: "/integrations", title: copy.h1, description: copy.meta, nav: "services", jsonLd: [faq] }, <IntegrationsPage lang={lang} />);
});

// A market-targeting page, not a language variant: English only, no /de or /az alternates (hence
// registered directly instead of through page(), and alternates: false below) — see
// src/content/uk-page.ts.
site.get("/en/uk", async (c) => {
  const content = await loadContent(c.env.DB);
  const faq = {
    "@type": "FAQPage",
    inLanguage: "en",
    mainEntity: UK_PAGE.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return render(
    c, "en", content,
    { path: "/uk", title: siteTitle("en", UK_PAGE.metaTitle), description: UK_PAGE.metaDescription, nav: "none", alternates: false, jsonLd: [faq] },
    <UkPage />,
  );
});

// Same pattern as /en/uk above, for the US market (SEO Manager's GSC-data call, 2026-12-23: USA is
// the only non-AZ country with a real impression signal) -- see src/content/usa-page.ts.
site.get("/en/usa", async (c) => {
  const content = await loadContent(c.env.DB);
  const faq = {
    "@type": "FAQPage",
    inLanguage: "en",
    mainEntity: USA_PAGE.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return render(
    c, "en", content,
    { path: "/usa", title: siteTitle("en", USA_PAGE.metaTitle), description: USA_PAGE.metaDescription, nav: "none", alternates: false, jsonLd: [faq] },
    <UsaPage />,
  );
});

// Each /compare/* table column names one option being compared (2 columns for a head-to-head,
// 3 for web-agency-vs-freelancer's freelancer/agency/BrightLoop spread). "BrightLoop" is the one
// literal, unlocalized column name across every slug/language, so it's the only one that gets a
// url -- the page's own first services link, which is already the slug's relevant service
// (ai-chatbots for the two chatbot comparisons, web-development for web-agency-vs-freelancer).
// Deliberately no url/offers/rating for the other columns: those are a competitor or a generic
// category ("Freelancer", "Large agency"), not something this site can verify or link to.
function compareItemListSchema(c: Context<AppEnv>, copy: CompareCopy, lang: Lang) {
  const brightLoopUrl = copy.links[0]?.path.startsWith("/services/") ? `${c.env.SITE_URL}/${lang}${copy.links[0].path}` : undefined;
  return {
    "@type": "ItemList",
    inLanguage: lang,
    itemListElement: copy.table.columns.map((name, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: { "@type": "Service", name, ...(name === "BrightLoop" && brightLoopUrl ? { url: brightLoopUrl } : {}) },
    })),
  };
}

// About/Founder page: hidden (404) until the ABOUT_LIVE var is "true".
const aboutLive = (c: Context<AppEnv>) => c.env.ABOUT_LIVE === "true";

page("/about", async (c, lang) => {
  const [content, projects] = await Promise.all([loadContent(c.env.DB), aboutLive(c) ? listProjects(c.env.DB, true, "personal") : Promise.resolve([])]);
  if (!aboutLive(c)) return notFound(c, lang, content);
  const team = content.team;
  // Personal projects created before a member had an owner_user_id (or whose owner left the team)
  // are shown under the first/founder member rather than disappearing from the public site.
  const fallbackOwner = team[0]?.user_id;
  const projectsByMember = new Map<number, Project[]>();
  for (const m of team) projectsByMember.set(m.user_id, []);
  for (const p of projects) {
    const owner = p.owner_user_id != null && projectsByMember.has(p.owner_user_id) ? p.owner_user_id : fallbackOwner;
    if (owner == null) continue;
    projectsByMember.get(owner)!.push(p);
  }
  // Services are only attributed to a member when the admin explicitly set an owner — no
  // founder fallback here, unlike personal projects: an unowned service is a site-wide offering,
  // not "legacy data" that needs a home.
  const servicesByMember = new Map<number, Service[]>();
  for (const m of team) servicesByMember.set(m.user_id, []);
  for (const s of content.services) {
    if (s.owner_user_id != null && servicesByMember.has(s.owner_user_id)) servicesByMember.get(s.owner_user_id)!.push(s);
  }
  // Same owner_user_id scoping as services, so a member's own rates show as a price hint next to
  // their service link on this page (see MemberServices) rather than only on /pricing.
  const pricesByMember = new Map<number, Price[]>();
  for (const m of team) pricesByMember.set(m.user_id, []);
  for (const p of content.prices) {
    if (p.owner_user_id != null && pricesByMember.has(p.owner_user_id)) pricesByMember.get(p.owner_user_id)!.push(p);
  }
  // h1/intro/pageCta/metaDescription are editable again via /admin/about (update_about), falling
  // back to the current team.* i18n strings — NOT the old single-founder ABOUT[] copy, which
  // doesn't match this page's team-grid layout. The <title> tag deliberately stays on the separate,
  // SEO-authored team.metaTitle string regardless of what h1 is set to (see team.metaTitle).
  const h1 = pickAboutField(content.about, "h1", lang, t(lang, "team.h1"));
  const intro = pickAboutField(content.about, "intro", lang, t(lang, "team.intro"));
  const pageCta = pickAboutField(content.about, "page_cta", lang, t(lang, "team.cta"));
  const metaDescription = pickAboutField(content.about, "meta_description", lang, t(lang, "team.intro"));
  // Thin-content guard (SEO review): only a member with an actual bio gets a Person node.
  const jsonLd = team.filter((m) => tr(m, "bio", lang)).map((m) => personSchema(c, m, lang));
  return render(
    c, lang, content,
    { path: "/about", title: siteTitle(lang, t(lang, "team.metaTitle")), description: metaDescription, nav: "about", scripts: ["/assets/about.js?v=20261113b"], jsonLd },
    <TeamPage lang={lang} team={team} projectsByMember={projectsByMember} servicesByMember={servicesByMember} pricesByMember={pricesByMember} h1={h1} intro={intro} cta={pageCta} palleto={productsLive(c.env) ? productHref(content.products[0] ?? ({} as Service), lang) : undefined} />,
  );
});

page("/process", async (c, lang) => {
  const content = await loadContent(c.env.DB);
  return render(c, lang, content, { path: "/process", title: siteTitle(lang, t(lang, "nav.process")), description: t(lang, "process.metaDescription"), nav: "process" }, <ProcessPage lang={lang} />);
});

page("/pricing", async (c, lang) => {
  const content = await loadContent(c.env.DB);
  // PricingPage also renders the general FAQ block (collapsed after 5, still in the HTML — see
  // FaqSection), so it gets the same FAQPage schema as /faq and home (SEO review, 2026-11-30).
  const seo = lang === "en" ? SEO_PAGES["/pricing"] : undefined;
  return render(c, lang, content, { path: "/pricing", title: seo?.title ?? siteTitle(lang, t(lang, "pricing.metaTitle")), description: seo?.meta ?? t(lang, "pricing.metaDescription"), nav: "pricing", jsonLd: [faqSchema(content, lang)] }, <PricingPage lang={lang} c={content} shop={await loadShop(c.env)} seo={seo} isLive={seo ? await liveEnPaths(c, content) : undefined} />);
});

page("/faq", async (c, lang) => {
  const content = await loadContent(c.env.DB);
  return render(c, lang, content, { path: "/faq", title: siteTitle(lang, t(lang, "faq.title")), description: t(lang, "faq.metaDescription"), nav: "faq", jsonLd: [faqSchema(content, lang)] }, <FaqPage lang={lang} c={content} />);
});

page("/contact", async (c, lang) => {
  const content = await loadContent(c.env.DB);
  const planParam = c.req.query("plan");
  const plan = planParam && content.prices.some((p) => p.slug === planParam) ? planParam : undefined;
  return render(
    c, lang, content,
    { path: "/contact", title: siteTitle(lang, t(lang, "nav.cta")), description: t(lang, "contact.sub"), nav: "contact" },
    <ContactPage lang={lang} c={content} sent={c.req.query("sent") === "1"} plan={plan} />,
  );
});

page("/projects", async (c, lang) => {
  const [content, projects] = await Promise.all([loadContent(c.env.DB), listProjects(c.env.DB, true, "client")]);
  return render(c, lang, content, { path: "/projects", title: siteTitle(lang, t(lang, "projects.title")), description: t(lang, "projects.sub"), nav: "projects", noindex: projects.length ? undefined : "noindex, follow" }, <ProjectsPage lang={lang} projects={projects} showOwner={content.multiAuthor} />);
});

page("/projects/:slug", async (c, lang) => {
  const slug = c.req.param("slug") ?? "";
  const [content, d] = await Promise.all([loadContent(c.env.DB), getPublishedProject(c.env.DB, slug)]);
  // Search engines still have this unpublished project (SEO, 2026-12-25). Not cached, so the real
  // page takes over again if it is republished.
  if (!d && slug === "restauran") {
    c.header("Cache-Control", "private, no-store");
    return c.redirect(`/${lang}/projects`, 301);
  }
  if (!d) return notFound(c, lang, content);
  const p = d.project;
  return render(
    c, lang, content,
    {
      path: `/projects/${p.slug}`, title: siteTitle(lang, tr(p, "title", lang)), description: tr(p, "summary", lang) || t(lang, "projects.sub"),
      nav: "projects",
    },
    <ProjectDetailPage lang={lang} d={d} />,
  );
});

page("/privacy", async (c, lang) => {
  const content = await loadContent(c.env.DB);
  // The original privacy page was noindex; that is kept.
  return render(c, lang, content, { path: "/privacy", title: siteTitle(lang, PRIVACY_TITLE[lang]), description: PRIVACY_DESC[lang], nav: "legal", noindex: true, solidHeader: true }, <LegalPage lang={lang} kind="privacy" customerLive={c.env.CUSTOMER_LIVE === "true"} />);
});

// Terms of Service, Refund Policy and Subscription Terms belong to the customer panel: 404 (like any unknown page) until CUSTOMER_LIVE="true".
for (const [slug, kind, title, desc] of [
  ["/terms", "terms", TERMS_TITLE, TERMS_DESC],
  ["/refund-policy", "refund", REFUND_TITLE, REFUND_DESC],
  ["/subscription-terms", "subscription", SUBSCRIPTION_TITLE, SUBSCRIPTION_DESC],
] as const) {
  page(slug, async (c, lang) => {
    const content = await loadContent(c.env.DB);
    if (c.env.CUSTOMER_LIVE !== "true") return notFound(c, lang, content);
    // Boilerplate legal pages, same reasoning as /privacy above: noindex, no keyword value.
    return render(c, lang, content, { path: slug, title: siteTitle(lang, title[lang]), description: desc[lang], nav: "legal", noindex: true, solidHeader: true }, <LegalDocPage lang={lang} kind={kind} />);
  });
}

page("/impressum", async (c, lang) => {
  const content = await loadContent(c.env.DB);
  return render(c, lang, content, { path: "/impressum", title: siteTitle(lang, IMPRESSUM_TITLE[lang]), description: IMPRESSUM_DESC[lang], nav: "legal", solidHeader: true }, <LegalPage lang={lang} kind="impressum" />);
});

// ---------- Redirects, robots, sitemap ----------

export const misc = new Hono<AppEnv>();
misc.use("*", pingIndexNowOnce);

// "/" sends the visitor to the home page in the negotiated (cookie/Accept-Language, else en) language.
// It used to render that page itself, and Google treated "/" and /en as duplicates and picked "/"
// (SEO, 2026-12-25). 302, never cached: the target depends on the visitor. The query string is kept
// so campaign parameters (utm_*, gclid, fbclid) survive. "/" stays the home pages' x-default.
misc.get("/", (c) => {
  c.header("Vary", "Accept-Language, Cookie");
  c.header("Cache-Control", "private, no-store");
  return c.redirect(`/${pickLang(c)}${new URL(c.req.url).search}`, 302);
});

// Old static URLs keep working.
for (const [from, to] of [["/index.html", ""], ["/privacy", "/privacy"], ["/privacy.html", "/privacy"], ["/impressum", "/impressum"], ["/impressum.html", "/impressum"]] as const) {
  misc.get(from, (c) => {
    c.header("Cache-Control", "private, no-store");
    return c.redirect(`/${pickLang(c)}${to}`, 301);
  });
}

function isCanonicalHost(c: Context<AppEnv>) {
  return new URL(c.req.url).host === new URL(c.env.SITE_URL).host;
}

misc.get("/robots.txt", (c) => {
  const body = isCanonicalHost(c)
    ? `User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${c.env.SITE_URL}/sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n";
  c.header("Cache-Control", "public, max-age=3600");
  return c.text(body);
});

misc.get("/.well-known/security.txt", (c) => {
  const base = c.env.SITE_URL;
  const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
  const body =
    `Contact: mailto:office@brightloop.live\n` +
    `Expires: ${expires}\n` +
    `Canonical: ${base}/.well-known/security.txt\n` +
    `Preferred-Languages: en, de, az\n`;
  c.header("Cache-Control", "public, max-age=3600");
  return c.text(body);
});

/** Market-targeting pages that exist only under /en, with no /de or /az alternate — kept out of
 * sitePaths() so IndexNow and the sitemap's hreflang cluster never claim a /de or /az URL that
 * would 404. Added separately, as single, alternate-free entries, in both places below. */
const ENGLISH_ONLY_PATHS = ["/uk", "/usa"];

/** Every indexable path (without a language prefix) — the one source of truth for /sitemap.xml and
 * the IndexNow ping below, so the two can't quietly drift apart. */
async function sitePaths(c: Context<AppEnv>): Promise<string[]> {
  const [content, projects, blog] = await Promise.all([loadContent(c.env.DB), listProjects(c.env.DB, true, "client"), blogSitePaths(c.env.DB)]);
  return [
    "", "/services", ...content.services.map((s) => `/services/${s.slug}`), "/process", "/pricing",
    ...INDUSTRY_SLUGS.map((s) => `/industries/${s}`),
    ...COMPARE_SLUGS.map((s) => `/compare/${s}`),
    "/integrations",
    ...(aboutLive(c) ? ["/about"] : []),
    // The projects list is only listed once something is published (it is noindex while empty).
    ...(projects.length ? ["/projects"] : []), ...projects.map((p) => `/projects/${p.slug}`), "/faq", "/contact", "/impressum",
    ...blog,
  ];
}

misc.get("/sitemap.xml", async (c) => {
  const paths = await sitePaths(c);
  const base = c.env.SITE_URL;
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const urls = paths.flatMap((p) =>
    // x-default matches layout.tsx's Layout: "/" is a real, reachable URL only for the home path
    // (p === ""), so that's the x-default target there, consistent with the page's own <head>
    // hreflang tags; every other path only exists under a language prefix, so x-default stays /en.
    LANGS.map(
      (l) =>
        `  <url>\n    <loc>${esc(`${base}/${l}${p}`)}</loc>\n` +
        LANGS.map((a) => `    <xhtml:link rel="alternate" hreflang="${a}" href="${esc(`${base}/${a}${p}`)}"/>\n`).join("") +
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(p === "" ? `${base}/` : `${base}/en${p}`)}"/>\n  </url>`,
    ),
  );
  // English-only pages (see ENGLISH_ONLY_PATHS): no hreflang block, matching their alternates: false
  // on the page itself -- there's no /de or /az sibling to declare.
  const enOnlyUrls = ENGLISH_ONLY_PATHS.map((p) => `  <url>\n    <loc>${esc(`${base}/en${p}`)}</loc>\n  </url>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[...urls, ...enOnlyUrls].join("\n")}\n</urlset>\n`;
  c.header("Content-Type", "application/xml; charset=utf-8");
  c.header("Cache-Control", "public, max-age=3600");
  return c.body(xml);
});
