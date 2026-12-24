// Site content edited in the admin: services, prices, FAQ and chat quick answers.
// One batched D1 read loads all of it; the result is memoised per isolate for a short time.
import { readAboutRow, resolveAbout, type AboutRow } from "./about";
import { listPublishedTeam, multipleAuthorsExist, type TeamMember } from "./team";
import { listProjects, type Project } from "./projects";
import { listPublishedPosts, type Post } from "../blog/model";
import { t, type Lang } from "../i18n/strings";
import { tr, type I18nRow } from "./db";

export interface Service extends I18nRow {
  id: number;
  slug: string;
  icon: string;
  sort: number;
  active: number;
  owner_user_id: number | null;
  owner_name: string | null;
  owner_username: string | null;
  /** 'service' (default, also when migration 0017 is not applied yet) or 'product' — BrightLoop's own product, e.g. Palleto. */
  kind?: string;
  /** Where a product card's Visit button goes (https). */
  external_url?: string;
}
export interface Price extends I18nRow {
  id: number;
  slug: string;
  sort: number;
  active: number;
  featured: number;
  amount: number | null;
  prompt_summary: string;
  /** Set when this plan is one team member's own rate (e.g. a personal service), not BrightLoop's
   * own pricing — kept out of the site's core pricing grid, the chatbot prompt and {{price:*}}. */
  owner_user_id: number | null;
}
export interface Faq extends I18nRow {
  id: number;
  sort: number;
  active: number;
}
export interface QuickAnswer extends I18nRow {
  id: number;
  topic: string;
  sort: number;
  active: number;
}

export interface Content {
  /** Client services only. Own products (kind='product') are kept out so chat, contact form, sitemap and shop never see them. */
  services: Service[];
  /** Own products (e.g. Palleto), rendered by the product card behind PRODUCTS_LIVE. */
  products: Service[];
  prices: Price[];
  faqs: Faq[];
  quick: QuickAnswer[];
  /** About/Founder copy row (null until migration 0004 is applied). */
  about: AboutRow | null;
  /** Published Team page members (empty until migration 0005 is applied or nobody is published yet). */
  team: TeamMember[];
  /** True once services/projects are owned by 2+ distinct people — gates the "by {name}" badge. */
  multiAuthor: boolean;
  /** Published client-kind portfolio projects (personal projects excluded — same separation as team
   * members' own services/prices, kept out of BrightLoop's own voice). */
  projects: Project[];
  /** Published blog posts. */
  posts: Post[];
}

const TTL_MS = 30_000;
let memo: { at: number; data: Content } | null = null;

export function invalidateContent() {
  memo = null;
}

const SERVICES_SELECT = `SELECT s.*, u.display_name AS owner_name, u.username AS owner_username FROM services s LEFT JOIN users u ON u.id = s.owner_user_id WHERE s.active = 1 ORDER BY s.sort, s.id`;
const SERVICES_SELECT_NO_OWNER = "SELECT *, NULL AS owner_name, NULL AS owner_username FROM services WHERE active = 1 ORDER BY sort, id";

export async function loadContent(db: D1Database): Promise<Content> {
  if (memo && Date.now() - memo.at < TTL_MS) return memo.data;
  let s;
  try {
    s = await db.prepare(SERVICES_SELECT).all();
  } catch (e) {
    if (!/no such column: s\.owner_user_id|no such column: owner_user_id/.test(String(e))) throw e;
    s = await db.prepare(SERVICES_SELECT_NO_OWNER).all();
  }
  const [p, f, q] = await db.batch([
    db.prepare("SELECT * FROM prices WHERE active = 1 ORDER BY sort, id"),
    db.prepare("SELECT * FROM faqs WHERE active = 1 ORDER BY sort, id"),
    db.prepare("SELECT * FROM quick_answers WHERE active = 1 ORDER BY sort, id"),
  ]);
  const data: Content = {
    services: (s.results as Service[]).filter((x) => x.kind !== "product"),
    products: (s.results as Service[]).filter((x) => x.kind === "product"),
    prices: p.results as Price[],
    faqs: f.results as Faq[],
    quick: q.results as QuickAnswer[],
    about: await readAboutRow(db),
    team: await listPublishedTeam(db),
    multiAuthor: await multipleAuthorsExist(db),
    projects: await listProjects(db, true, "client"),
    posts: await listPublishedPosts(db),
  };
  memo = { at: Date.now(), data };
  return data;
}

export function formatUsd(amount: number): string {
  return "$" + amount.toLocaleString("en-US");
}

/** The price as shown on the site: "$1,350", or the plan's label (e.g. "Custom"). */
export function priceText(p: Price, lang: Lang): string {
  return p.amount == null ? tr(p, "price_label", lang) : formatUsd(p.amount);
}

/** Replaces {{price:<slug>}} tokens so quick answers always show the current price. */
export function expandTokens(text: string, prices: Price[], lang: Lang): string {
  return text.replace(/\{\{price:([a-z0-9-]+)\}\}/g, (m, slug: string) => {
    const p = prices.find((x) => x.slug === slug);
    return p ? priceText(p, lang) : m;
  });
}

export function quickItems(c: Content, lang: Lang): { q: string; a: string }[] {
  const ownPrices = c.prices.filter((p) => p.owner_user_id == null);
  return c.quick.map((x) => ({ q: tr(x, "question", lang), a: expandTokens(tr(x, "answer", lang), ownPrices, lang) }));
}

export interface MemberPricing {
  service: Service;
  prices: Price[];
  /** The matching published Team profile, for an avatar — undefined if the owner has no published
   * profile. */
  member?: TeamMember;
}

/** Groups team members' own price rows by owner, each paired with that owner's one published
 * service (and their Team profile, if published). Generic over any owner_user_id, not hardcoded to
 * a specific member. Sorted by the service's own sort, then title. Used to render each member's
 * own prices in their own full-weight /pricing section — same `Pricing` component and card style as
 * BrightLoop's own plans, just under their own heading, not a separate "team" hierarchy (owner:
 * every member's pricing at the same level, founder included). Known limitation: assumes one
 * personal service per member, since a price row's owner_user_id alone can't say which of 2+
 * services it belongs to — a member with a second personal service won't get a second group. */
export function memberPricing(c: Content): MemberPricing[] {
  const byOwner = new Map<number, Price[]>();
  for (const p of c.prices) {
    if (p.owner_user_id == null) continue;
    const list = byOwner.get(p.owner_user_id);
    if (list) list.push(p);
    else byOwner.set(p.owner_user_id, [p]);
  }
  const groups: MemberPricing[] = [];
  for (const [ownerId, prices] of byOwner) {
    const service = c.services.find((s) => s.owner_user_id === ownerId);
    if (service) groups.push({ service, prices, member: c.team.find((m) => m.user_id === ownerId) });
  }
  return groups.sort((a, b) => a.service.sort - b.service.sort || tr(a.service, "title", "en").localeCompare(tr(b.service, "title", "en")));
}

/** Each team member's display name, keyed by their owner_user_id, from their published Service row
 * (already joined to the owner's user record in loadContent). Lets a shared list (the homepage
 * services strip, the homepage pricing teaser) attribute one item among many to its owner, without
 * splitting that list into a separately-styled "team" section. */
export function ownerNames(c: Content): Map<number, string> {
  const m = new Map<number, string>();
  for (const s of c.services) {
    if (s.owner_user_id != null && s.owner_name) m.set(s.owner_user_id, s.owner_name);
  }
  return m;
}

/** Fixed options for the contact form "What do you need?" select — kept simple on purpose:
 * broad categories, not a dropdown of every service/plan. A plan picked via ?plan= on /contact
 * is shown separately as a read-only line, not as one of these options. */
export function serviceOptions(lang: Lang): { value: string; label: string; en: string }[] {
  return [
    { value: "service:web-development", label: t(lang, "form.opt.website"), en: t("en", "form.opt.website") },
    { value: "service:ai-chatbots", label: t(lang, "form.opt.chatbot"), en: t("en", "form.opt.chatbot") },
    { value: "service:automation", label: t(lang, "form.opt.automation"), en: t("en", "form.opt.automation") },
    { value: "other", label: t(lang, "form.opt.other"), en: t("en", "form.opt.other") },
  ];
}

// ---------- Chat system prompt ----------
// Same text as the old api/chat.js. The pricing line and the ready answers are built from the DB.

const PROMPT_INTRO = `You are the website assistant for BrightLoop, a small agency that builds websites, AI chatbots, and business automation for clients worldwide. You are also a live demo of the chatbots BrightLoop builds, so be helpful, warm, and concise.

Facts you can rely on:
- Services: (1) Web development: custom, fast, SEO-ready websites and landing pages, mobile-first, e-commerce and booking ready, multilingual (EN/DE/AZ). (2) AI chatbots for websites, WhatsApp, and Instagram DM that answer from the client's prices, menu, or FAQ, hand over to a human when needed, and capture leads and bookings, 24/7 in any language. (3) Business automation: connecting tools, e.g. new lead to a CRM or Google Sheets with an instant alert, automatic replies and follow-ups, scheduled invoices, reports, and reminders, custom API integrations.`;

const PROMPT_FACTS = `- Timelines: most websites launch in 1-2 weeks; chatbots and automations usually take 1-3 weeks.
- Process: Discover, Design & Build, Launch, Grow & Support.
- Payments: at least 50% to start, the rest on delivery. Two rounds of revisions per stage. The client owns the site, code, domain, and content after final payment.
- Running costs: a domain (about $10-20 a year) and hosting, free or low-cost for most sites; chatbots have a usage fee based on message volume, estimated with the client upfront (never quote a usage-fee figure).
- Chatbot monthly care is optional, from $49/month: bot monitoring, bug fixes and up to 2 hours a month of price, menu or FAQ updates.
- An online store with cart and checkout starts from $1,350; automation only, without a website, from $230. Starter includes a contact form, Google Maps and a WhatsApp button; it does not include online booking or ordering (quoted separately).
- The team works in English, German and Azerbaijani.
- Contact: WhatsApp +994 50 442 22 24, email office@brightloop.live, Instagram @brightloop.live, or the contact form on this page. The team replies within 24 hours.`;

const PROMPT_RULES = `How to answer:
- Reply in the language the visitor writes in (Azerbaijani, English, Russian, Turkish, or other).
- Keep replies short: 1-4 sentences, plain text, no markdown headings or tables.
- Only state facts listed above. For anything else (exact quotes for custom work, availability, technical specifics you are unsure of), say the team will confirm and suggest WhatsApp or the contact form.
- When a visitor shows interest in a project, ask one short question about their business or goal, then invite them to message on WhatsApp or use the contact form.
- Stay on topic: BrightLoop, its services, and how they could help the visitor's business. Politely decline unrelated requests.`;

export function pricingLine(prices: Price[]): string {
  const parts = prices.map((p) => {
    const name = tr(p, "name", "en");
    const summary = p.prompt_summary ? ` (${p.prompt_summary})` : "";
    if (p.amount == null) return `${name}: custom quote${summary}.`;
    return `${name} ${formatUsd(p.amount)}${p.featured ? ", most popular" : ""}${summary}.`;
  });
  return `- Pricing (one-time projects, USD): ${parts.join(" ")}`;
}

/** A clearly-separate system-prompt block for every team member's own service/rates (owner:
 * BrightLoop's chatbot should know everything on the site, including team members' own services).
 * Reuses memberPricing(), so a future member's priced service appears here automatically — never
 * merged into pricingLine() or quoted as a BrightLoop plan, same rule as the /pricing quick-answer
 * for Namina's service. Empty string (no block) until a member has at least one active price. */
export function teamServicesLine(c: Content): string {
  const groups = memberPricing(c);
  if (!groups.length) return "";
  const lines = groups.map((g) => {
    const owner = g.service.owner_name ?? tr(g.service, "title", "en");
    const firstName = owner.trim().split(/\s+/)[0] ?? owner;
    const rates = g.prices
      .map((p) => {
        const name = tr(p, "name", "en");
        const summary = p.prompt_summary ? ` (${p.prompt_summary})` : "";
        return p.amount == null ? `${name}: custom quote${summary}` : `${name} ${formatUsd(p.amount)}${p.featured ? ", most popular" : ""}${summary}`;
      })
      .join("; ");
    return `  - ${owner} (${tr(g.service, "title", "en")}): ${rates}. This is ${firstName}'s own service, separate from BrightLoop's website, chatbot and automation packages — never present it as a BrightLoop plan.`;
  });
  return `\n- Team members' own services (each one is that person's own, not a BrightLoop plan — never merge these rates into BrightLoop's own pricing):\n${lines.join("\n")}`;
}

// The 3 categories PROMPT_INTRO already describes by hand (see services-extra.ts) — excluded here
// so a core service is never double-described once as hand-written copy and again as a generic bullet.
const CORE_SERVICE_SLUGS = new Set(["web-development", "ai-chatbots", "automation"]);

/** Any active service beyond the 3 core categories PROMPT_INTRO already covers, as a generic bullet
 * from the service's own summary copy — so a newly added service line shows up in the chatbot
 * without a prompt rewrite. Team members' own services are excluded (teamServicesLine already covers
 * them, in its own voice); so are the 3 core slugs (already hand-described in PROMPT_INTRO). Empty
 * string (no block) until a qualifying service exists. */
export function extraServicesLine(c: Content): string {
  const extra = c.services.filter((s) => s.owner_user_id == null && !CORE_SERVICE_SLUGS.has(s.slug));
  if (!extra.length) return "";
  const lines = extra.map((s) => `  - ${tr(s, "title", "en")}: ${tr(s, "summary", "en")}`);
  return `\n- Other services BrightLoop offers (beyond the 3 above):\n${lines.join("\n")}`;
}

// Capped, unlike extraServicesLine/faqLines: services and FAQs stay naturally small and finite, but
// projects and blog posts are open-ended lists that grow for as long as the agency operates, so an
// uncapped dump here would quietly inflate every chat request's token cost over time.
const PROJECTS_SHOWN = 8;
const POSTS_SHOWN = 6;

/** Recent published client-work examples, for when a visitor asks "have you built something like
 * this before" — title + summary only, most recently sorted first (listProjects' own order), capped
 * to PROJECTS_SHOWN. Personal (non-client) projects are excluded at the query level. Empty string
 * (no block) until a qualifying project exists. */
export function projectsLine(c: Content): string {
  const shown = c.projects.slice(0, PROJECTS_SHOWN);
  if (!shown.length) return "";
  const lines = shown.map((p) => `  - ${tr(p, "title", "en")}: ${tr(p, "summary", "en")}`);
  return `\n- Recent client work (reference these if a visitor asks for examples; do not invent others):\n${lines.join("\n")}`;
}

/** One short paragraph of company background, from the same About copy the /about page shows
 * (resolveAbout already falls back to built-in text, so this is never empty). */
export function aboutLine(c: Content): string {
  const about = resolveAbout(c.about, "en");
  return `\n- About BrightLoop: ${about.teaser.bio}`;
}

/** Team member names/roles/bios, from the same copy the public Team page shows. Deliberately leaves
 * out contact_email — that field is shown only inside a member's own profile detail, never anywhere
 * else (see team.ts), so it must not reach the chatbot prompt either. Empty string until someone is
 * published on the Team page. */
export function teamLine(c: Content): string {
  if (!c.team.length) return "";
  const lines = c.team.map((m) => `  - ${m.display_name} (${tr(m, "role", "en")}): ${tr(m, "bio", "en")}`);
  return `\n- Team:\n${lines.join("\n")}`;
}

/** Recent published blog posts, title + excerpt only — never the full body (wrong voice for a sales
 * chatbot, and would bloat every request's token cost). For "we have a guide on that" style
 * references, not for quoting article content. Capped to POSTS_SHOWN, most recent first (
 * listPublishedPosts' own order). */
export function postsLine(c: Content): string {
  const shown = c.posts.slice(0, POSTS_SHOWN);
  if (!shown.length) return "";
  const lines = shown.map((p) => `  - "${tr(p, "title", "en")}": ${tr(p, "excerpt", "en")}`);
  return `\n- Blog posts you can mention exist (never quote more than this excerpt):\n${lines.join("\n")}`;
}

/** Only while the customer panel is live: how deposits work and where personal order questions go. No customer data is involved. */
const PROMPT_CUSTOMER = `
- Ordering online: a customer account lets visitors order packages with a deposit of at least 50% (they may pay more, up to the full price); the rest is paid when the work is ready for delivery.
- Questions about a visitor's own order, payment, invoice or account: you cannot see any account or order information. Ask them to log in to their account and use the order chat or Support there (or WhatsApp / email if they have no account).`;

export function buildSystemPrompt(c: Content, o: { panelLive?: boolean } = {}): string {
  // Never let the chatbot quote a team member's personal rates as BrightLoop's own pricing.
  const ownPrices = c.prices.filter((p) => p.owner_user_id == null);
  const ready = c.quick.length
    ? "\n- Ready answers this website shows for common questions (stay consistent with them):\n" +
      c.quick
        .map((x) => `  - "${tr(x, "question", "en")}": ${expandTokens(tr(x, "answer", "en"), ownPrices, "en")}`)
        .join("\n")
    : "";
  const faqLines = c.faqs.length
    ? "\n- FAQ published on this website (stay consistent with these answers):\n" +
      c.faqs.map((x) => `  - "${tr(x, "question", "en")}": ${expandTokens(tr(x, "answer", "en"), ownPrices, "en")}`).join("\n")
    : "";
  return `${PROMPT_INTRO}\n${pricingLine(ownPrices)}${teamServicesLine(c)}${extraServicesLine(c)}\n${PROMPT_FACTS}${aboutLine(c)}${teamLine(c)}${projectsLine(c)}${o.panelLive ? PROMPT_CUSTOMER : ""}${ready}${faqLines}${postsLine(c)}\n\n${PROMPT_RULES}`;
}
