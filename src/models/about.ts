// About/Founder copy, editable in /admin/about (table about_content, one row with id = 1).
// While the table is missing (migration 0004 not applied) or a field is empty, the texts from
// src/content/about.ts and about-meta.ts are used, so the page renders exactly as before.
import { ABOUT, type AboutCopy } from "../content/about";
import { ABOUT_META } from "../content/about-meta";
import { LANGS, type Lang } from "../i18n/strings";
import type { Field } from "./resource";
import { now } from "./db";

export const ABOUT_FIELDS: Field[] = [
  { name: "eyebrow", label: "Teaser: eyebrow (small caps line)", type: "text", i18n: true, max: 60 },
  { name: "headline", label: "Teaser: headline", type: "text", i18n: true, max: 200 },
  { name: "bio", label: "Teaser: bio", type: "textarea", i18n: true, max: 1000, rows: 3 },
  { name: "chips", label: "Teaser: project chips (one per line)", type: "textarea", i18n: true, max: 500, rows: 3 },
  { name: "teaser_cta", label: "Teaser: button text", type: "text", i18n: true, max: 80 },
  { name: "h1", label: "Page: H1 (also the page title)", type: "text", i18n: true, max: 200 },
  { name: "intro", label: "Page: intro", type: "textarea", i18n: true, max: 2000, rows: 4 },
  { name: "how_title", label: "Page: “How I work” heading", type: "text", i18n: true, max: 100 },
  { name: "how", label: "Page: “How I work” points (one per line)", type: "textarea", i18n: true, max: 2000, rows: 4 },
  { name: "built_title", label: "Page: “What I've built” heading", type: "text", i18n: true, max: 100 },
  { name: "built_intro", label: "Page: “What I've built” intro", type: "textarea", i18n: true, max: 1000, rows: 2 },
  { name: "client_name", label: "Page: client project name", type: "text", i18n: true, max: 100 },
  { name: "client_text", label: "Page: client project text", type: "textarea", i18n: true, max: 2000, rows: 3 },
  { name: "client_link", label: "Page: client project link (https://…, or empty)", type: "text", i18n: true, max: 300 },
  { name: "page_cta", label: "Page: closing text", type: "textarea", i18n: true, max: 1000, rows: 2 },
  {
    name: "meta_description", label: "Page: meta description (search results)", type: "text", i18n: true, max: 200,
    help: "Aim for about 155 characters; at most 200.",
  },
];

export const ABOUT_COLUMNS = ABOUT_FIELDS.flatMap((f) => LANGS.map((l) => `${f.name}_${l}`));

export type AboutRow = Record<string, unknown>;

/** Returns the row, or null when the table doesn't exist yet or has no row. */
export async function readAboutRow(db: D1Database): Promise<AboutRow | null> {
  try {
    return await db.prepare("SELECT * FROM about_content WHERE id = 1").first<AboutRow>();
  } catch (e) {
    if (/no such table: about_content/.test(String(e))) return null;
    throw e;
  }
}

export async function saveAboutRow(db: D1Database, values: Record<string, string | number | null>): Promise<void> {
  const cols = ABOUT_COLUMNS;
  await db
    .prepare(
      `INSERT INTO about_content (id, ${cols.join(", ")}, updated_at) VALUES (1, ${cols.map(() => "?").join(", ")}, ?)
       ON CONFLICT(id) DO UPDATE SET ${cols.map((c) => `${c} = excluded.${c}`).join(", ")}, updated_at = excluded.updated_at`,
    )
    .bind(...cols.map((c) => values[c] ?? ""), now())
    .run();
}

/** Values for the admin form / MCP: the stored row, or the built-in texts when there is none. */
export function aboutFormValues(row: AboutRow | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of LANGS) {
    const a = ABOUT[l];
    const fallback: Record<string, string> = {
      eyebrow: a.teaser.eyebrow, headline: a.teaser.headline, bio: a.teaser.bio, chips: a.teaser.chips.join("\n"),
      teaser_cta: a.teaser.cta, h1: a.page.h1, intro: a.page.intro, how_title: a.page.howTitle, how: a.page.how.join("\n"),
      built_title: a.page.builtTitle, built_intro: a.page.builtIntro, client_name: a.page.client.name,
      client_text: a.page.client.text, client_link: a.page.client.link ?? "", page_cta: a.page.cta, meta_description: ABOUT_META[l],
    };
    for (const f of ABOUT_FIELDS) {
      const col = `${f.name}_${l}`;
      out[col] = row ? String(row[col] ?? "") : fallback[f.name];
    }
  }
  return out;
}

export interface AboutResolved extends AboutCopy {
  meta: string;
}

/**
 * Reads one about_content field for a language, DB value first then the EN column, falling back
 * to `fallback` only when both are empty. Unlike resolveAbout (whose own fallback is the old
 * single-founder ABOUT[] copy, used for the homepage teaser), callers on the Team page want their
 * OWN fallback — the current i18n team.* strings — since the old narrative text doesn't match the
 * page it would now show on.
 */
export function pickAboutField(row: AboutRow | null, field: string, lang: Lang, fallback: string): string {
  if (!row) return fallback;
  const v = row[`${field}_${lang}`];
  if (typeof v === "string" && v.trim() !== "") return v;
  const en = row[`${field}_en`];
  if (typeof en === "string" && en.trim() !== "") return en;
  return fallback;
}

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

/** Copy for one language. Empty fields fall back to English in the row, then to the built-in texts. */
export function resolveAbout(row: AboutRow | null, lang: Lang): AboutResolved {
  const base = ABOUT[lang];
  const pick = (field: string, fallback: string): string => {
    if (!row) return fallback;
    const v = row[`${field}_${lang}`];
    if (typeof v === "string" && v.trim() !== "") return v;
    const en = row[`${field}_en`];
    if (typeof en === "string" && en.trim() !== "") return en;
    return fallback;
  };
  const chips = pick("chips", base.teaser.chips.join("\n"));
  const how = pick("how", base.page.how.join("\n"));
  const link = row ? pick("client_link", "") : base.page.client.link ?? "";
  return {
    teaser: {
      eyebrow: pick("eyebrow", base.teaser.eyebrow),
      headline: pick("headline", base.teaser.headline),
      bio: pick("bio", base.teaser.bio),
      chips: lines(chips),
      cta: pick("teaser_cta", base.teaser.cta),
    },
    page: {
      h1: pick("h1", base.page.h1),
      intro: pick("intro", base.page.intro),
      howTitle: pick("how_title", base.page.howTitle),
      how: lines(how),
      builtTitle: pick("built_title", base.page.builtTitle),
      builtIntro: pick("built_intro", base.page.builtIntro),
      client: {
        name: pick("client_name", base.page.client.name),
        text: pick("client_text", base.page.client.text),
        link: link || null,
      },
      cta: pick("page_cta", base.page.cta),
    },
    meta: pick("meta_description", ABOUT_META[lang]),
  };
}

/** Link must be empty or an https URL (it is rendered as a link on the page). */
export function aboutLinkErrors(values: Record<string, unknown>): string[] {
  return LANGS.filter((l) => {
    const v = String(values[`client_link_${l}`] ?? "").trim();
    return v !== "" && !/^https:\/\/[^\s<>"']{3,290}$/.test(v);
  }).map((l) => `Client project link (${l.toUpperCase()}) must start with https:// or be empty.`);
}
