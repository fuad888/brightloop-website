/** @jsxImportSource hono/jsx */
// Blog pages. Reuses the existing project-grid/project-card/prose classes (no new CSS needed) so the
// blog looks like the rest of the site.
import type { Child } from "hono/jsx";
import { t, type Lang } from "../i18n/strings";
import { paragraphs } from "../lib/validate";
import { tr } from "../models/db";
import { Cta, PageHero } from "../views/sections";
import type { Post } from "./model";

const contactOf = (lang: Lang) => `/${lang}/contact`;

export function formatPostDate(iso: string, lang: Lang): string {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00Z");
  const locale = lang === "de" ? "de-DE" : lang === "az" ? "az-Latn-AZ" : "en-GB";
  try {
    return d.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  } catch {
    return iso;
  }
}

function coverAlt(p: Post, lang: Lang): string {
  return tr({ alt_en: p.cover_alt_en, alt_de: p.cover_alt_de, alt_az: p.cover_alt_az }, "alt", lang);
}

export function BlogIndexPage({ lang, posts }: { lang: Lang; posts: Post[] }) {
  return (
    <main id="top">
      <PageHero title={t(lang, "blog.title")} sub={t(lang, "blog.sub")} />
      <section class="projects">
        <div class="container">
          {posts.length === 0 ? (
            <p class="empty-note reveal">{t(lang, "blog.empty")}</p>
          ) : (
            <div class="project-grid">
              {posts.map((p) => (
                <a href={`/${lang}/blog/${p.slug}`} class="glass-card project-card reveal">
                  <div class="project-cover">
                    {p.cover_key ? <img src={`/media/${p.cover_key}`} alt={coverAlt(p, lang)} loading="lazy" decoding="async" /> : <span class="project-cover-empty" aria-hidden="true"></span>}
                  </div>
                  <div class="project-body">
                    <span class="lead-meta">{formatPostDate(p.published_at, lang)}</span>
                    <h3>{tr(p, "title", lang)}</h3>
                    <p>{tr(p, "excerpt", lang)}</p>
                    <span class="text-link">{t(lang, "blog.readMore")}</span>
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

const NUM_RE = /^\d+\.\s+/;

/** Blog-only body renderer: plain text, blank line = paragraph (same convention as the shared
 * Paragraphs() in views/sections.tsx), plus the richer markup blog posts actually use — "- " lines
 * as a bullet list, consecutive "N. " lines as a numbered list, and a short standalone line with no
 * sentence-ending punctuation as an H2. Deliberately NOT folded into the shared Paragraphs(), which
 * services/projects/project-updates also use: running this heuristic there would risk silently
 * reformatting unrelated one-line body text sitewide (SEO review, 2026-11-30). */
function BlogBody({ text }: { text: string }) {
  const blocks = paragraphs(text);
  const nodes: Child[] = [];
  let i = 0;
  while (i < blocks.length) {
    const b = blocks[i];
    if (b.startsWith("- ")) {
      const items: string[] = [];
      while (i < blocks.length && blocks[i].startsWith("- ")) {
        items.push(blocks[i].slice(2).trim());
        i++;
      }
      nodes.push(<ul>{items.map((it) => <li>{it}</li>)}</ul>);
      continue;
    }
    if (NUM_RE.test(b) && NUM_RE.test(blocks[i + 1] ?? "")) {
      const items: string[] = [];
      while (i < blocks.length && NUM_RE.test(blocks[i])) {
        items.push(blocks[i].replace(NUM_RE, "").trim());
        i++;
      }
      nodes.push(<ol>{items.map((it) => <li>{it}</li>)}</ol>);
      continue;
    }
    if (!b.includes("\n") && b.length <= 90 && !/[.:?!]$/.test(b)) {
      nodes.push(<h2>{b}</h2>);
      i++;
      continue;
    }
    nodes.push(<p>{b}</p>);
    i++;
  }
  return <>{nodes}</>;
}

export function BlogPostPage({ lang, post }: { lang: Lang; post: Post }) {
  return (
    <main id="top">
      <PageHero title={tr(post, "title", lang)} sub={formatPostDate(post.published_at, lang)} />
      <section class="project-detail">
        <div class="container project-detail-inner">
          {post.cover_key ? (
            <figure class="glass-card project-hero-img reveal">
              <img src={`/media/${post.cover_key}`} alt={coverAlt(post, lang)} decoding="async" />
            </figure>
          ) : null}
          <div class="prose reveal">
            <BlogBody text={tr(post, "body", lang)} />
          </div>
          <p class="reveal"><a href={`/${lang}/blog`} class="text-link">{t(lang, "blog.back")}</a></p>
        </div>
      </section>
      <Cta lang={lang} contactHref={contactOf(lang)} />
    </main>
  );
}
