// Writes migrations/0004_about_content.sql: the about_content table, seeded with the texts from
// src/content/about.ts and src/content/about-meta.ts (so the page stays byte-identical).
import { readFileSync, writeFileSync } from "node:fs";

const src = readFileSync(new URL("../src/content/about.ts", import.meta.url), "utf8");
const ABOUT = JSON.parse(src.slice(src.indexOf("= {") + 2, src.lastIndexOf("};") + 1));
const metaSrc = readFileSync(new URL("../src/content/about-meta.ts", import.meta.url), "utf8");
const META = {};
for (const m of metaSrc.matchAll(/^\s*(en|de|az): "((?:[^"\\]|\\.)*)",$/gm)) META[m[1]] = JSON.parse(`"${m[2]}"`);

const LANGS = ["en", "de", "az"];
const FIELDS = {
  eyebrow: (a) => a.teaser.eyebrow,
  headline: (a) => a.teaser.headline,
  bio: (a) => a.teaser.bio,
  chips: (a) => a.teaser.chips.join("\n"),
  teaser_cta: (a) => a.teaser.cta,
  h1: (a) => a.page.h1,
  intro: (a) => a.page.intro,
  how_title: (a) => a.page.howTitle,
  how: (a) => a.page.how.join("\n"),
  built_title: (a) => a.page.builtTitle,
  built_intro: (a) => a.page.builtIntro,
  client_name: (a) => a.page.client.name,
  client_text: (a) => a.page.client.text,
  client_link: (a) => a.page.client.link ?? "",
  page_cta: (a) => a.page.cta,
  meta_description: (_a, l) => META[l],
};
for (const l of LANGS) if (!META[l]) throw new Error(`meta ${l} missing`);

const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const cols = Object.keys(FIELDS).flatMap((f) => LANGS.map((l) => `${f}_${l}`));
const vals = Object.entries(FIELDS).flatMap(([, get]) => LANGS.map((l) => q(get(ABOUT[l], l))));

const sql = `-- About/Founder copy, editable in /admin/about. Single row (id = 1).
-- Seeded with the texts that were in src/content/about.ts and about-meta.ts; those files stay as the
-- fallback the site uses while this table is missing or empty.

CREATE TABLE IF NOT EXISTS about_content (
  id          INTEGER PRIMARY KEY CHECK (id = 1),
${cols.map((c) => `  ${c} TEXT NOT NULL DEFAULT '',`).join("\n")}
  updated_at  INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO about_content (id, ${cols.join(", ")}, updated_at) VALUES (1, ${vals.join(", ")}, 0);
`;
writeFileSync(new URL("../migrations/0004_about_content.sql", import.meta.url), sql);
console.log(`0004 written: ${cols.length} columns`);
