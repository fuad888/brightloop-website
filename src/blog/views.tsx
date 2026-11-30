/** @jsxImportSource hono/jsx */
// Blog pages. Reuses the existing project-grid/project-card/prose classes (no new CSS needed) so the
// blog looks like the rest of the site.
import { t, type Lang } from "../i18n/strings";
import { tr } from "../models/db";
import { Cta, PageHero, Paragraphs } from "../views/sections";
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
            <Paragraphs text={tr(post, "body", lang)} />
          </div>
          <p class="reveal"><a href={`/${lang}/blog`} class="text-link">{t(lang, "blog.back")}</a></p>
        </div>
      </section>
      <Cta lang={lang} contactHref={contactOf(lang)} />
    </main>
  );
}
