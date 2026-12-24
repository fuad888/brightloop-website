/** @jsxImportSource hono/jsx */
// Public blog routes: /{lang}/blog and /{lang}/blog/:slug, flat (no category/date in the URL — SEO
// review, 2026-11-30). render/notFound are injected from public.tsx rather than imported, so this
// file has no dependency on it (avoids a circular import; public.tsx depends on this file, not the
// reverse).
import type { Context, Hono } from "hono";
import type { Child } from "hono/jsx";
import type { AppEnv } from "../env";
import { LANGS, t, type Lang } from "../i18n/strings";
import { loadContent, type Content } from "../models/content";
import { tr } from "../models/db";
import { orgId, type PageMeta } from "../views/layout";
import { BlogIndexPage, BlogPostPage } from "./views";
import { getPublishedPostBySlug, listPublishedPosts, publishedSlugs, type Post } from "./model";

type Meta = Omit<PageMeta, "lang" | "siteUrl" | "data">;
type RenderFn = (c: Context<AppEnv>, lang: Lang, content: Content, meta: Meta, body: Child, status?: number) => Response | Promise<Response>;
type NotFoundFn = (c: Context<AppEnv>, lang: Lang, content: Content) => Response | Promise<Response>;

export interface BlogDeps {
  render: RenderFn;
  notFound: NotFoundFn;
}

// The brand suffix only where it fits: search results cut titles at about 60 characters.
const siteTitle = (lang: Lang, title: string) => (title.length + " — BrightLoop".length <= 60 ? `${title} — BrightLoop` : title);

function postSchema(c: Context<AppEnv>, post: Post, lang: Lang) {
  const url = `${c.env.SITE_URL}/${lang}/blog/${post.slug}`;
  const publishedIso = post.published_at ? `${post.published_at}T00:00:00Z` : new Date(post.created_at).toISOString();
  return {
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    headline: tr(post, "title", lang),
    description: tr(post, "meta_description", lang) || tr(post, "excerpt", lang),
    inLanguage: lang,
    url,
    datePublished: publishedIso,
    dateModified: new Date(post.updated_at).toISOString(),
    author: { "@id": orgId(c.env.SITE_URL) },
    publisher: { "@id": orgId(c.env.SITE_URL) },
    ...(post.cover_key ? { image: `${c.env.SITE_URL}/media/${post.cover_key}` } : {}),
  };
}

export function registerBlog(site: Hono<AppEnv>, deps: BlogDeps) {
  for (const l of LANGS) {
    site.get(`/${l}/blog`, async (c) => {
      const [content, posts] = await Promise.all([loadContent(c.env.DB), listPublishedPosts(c.env.DB)]);
      return deps.render(
        c, l, content,
        {
          path: "/blog", title: siteTitle(l, t(l, "blog.title")), description: t(l, "blog.metaDescription"), nav: "blog",
          // Same handling as the empty /projects list (SEO review, 2026-11-30): the page itself is
          // always reachable via nav, so sitemap omission alone doesn't stop it being crawled and
          // indexed — noindex it for real while there's no content.
          noindex: posts.length ? undefined : "noindex, follow",
        },
        <BlogIndexPage lang={l} posts={posts} />,
      );
    });

    site.get(`/${l}/blog/:slug`, async (c) => {
      const slug = c.req.param("slug") ?? "";
      const content = await loadContent(c.env.DB);
      const post = await getPublishedPostBySlug(c.env.DB, slug);
      if (!post) return deps.notFound(c, l, content);
      const description = tr(post, "meta_description", l) || tr(post, "excerpt", l);
      return deps.render(
        c, l, content,
        {
          path: `/blog/${slug}`, title: siteTitle(l, tr(post, "title", l)), description, nav: "blog",
          jsonLd: [postSchema(c, post, l)],
          image: post.cover_key ? `${c.env.SITE_URL}/media/${post.cover_key}` : undefined,
          ogType: "article",
          publishedTime: post.published_at ? `${post.published_at}T00:00:00Z` : undefined,
          modifiedTime: new Date(post.updated_at).toISOString(),
        },
        <BlogPostPage lang={l} post={post} />,
      );
    });
  }
}

/** Indexable blog paths (without a language prefix), for sitemap.xml/IndexNow — see sitePaths() in
 * public.tsx. Empty (no "/blog" entry either) until at least one post is published, same convention
 * as the /projects list. */
export async function blogSitePaths(db: D1Database): Promise<string[]> {
  const slugs = await publishedSlugs(db);
  return slugs.length ? ["/blog", ...slugs.map((s) => `/blog/${s}`)] : [];
}
