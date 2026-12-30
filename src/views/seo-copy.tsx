/** @jsxImportSource hono/jsx */
// Renders the English SEO page texts (content/seo-pages.ts).
import type { Child } from "hono/jsx";
import type { SeoPage } from "../content/seo-pages";

/** True when the path is a page that exists right now (routes/public.tsx builds it). */
export type IsLive = (path: string) => boolean;

const LINK_RE = /\[([^\]]+)\]\((\/en\/[a-z0-9/-]+)\)/g;

/** "[text](/en/...)" becomes a link; a target that is not live yet is shown as its text only. */
function inline(text: string, isLive: IsLive): Child[] {
  const nodes: Child[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK_RE)) {
    const [full, label, path] = m;
    nodes.push(text.slice(last, m.index), isLive(path) ? <a href={path}>{label}</a> : label);
    last = m.index + full.length;
  }
  nodes.push(text.slice(last));
  return nodes;
}

const sentenceCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Intro, H2 sections and closing call of one page. */
export function SeoProse({ page, isLive }: { page: SeoPage; isLive: IsLive }) {
  return (
    <>
      {page.intro.map((p) => <p>{inline(p, isLive)}</p>)}
      {page.sections.map((s) => (
        <>
          <h2>{s.h2}</h2>
          {s.paras.map((p) => <p>{inline(p, isLive)}</p>)}
        </>
      ))}
      {page.cta ? <p>{inline(page.cta, isLive)}</p> : null}
    </>
  );
}

/** The page's "also see" links; targets that are not live yet are left out. */
export function SeoAlso({ page, isLive }: { page: SeoPage; isLive: IsLive }) {
  const also = page.also.filter((l) => isLive(l.path));
  return also.length ? (
    <div class="related-links reveal">
      <ul class="related-list">
        {also.map((l) => <li><a href={l.path} class="text-link">{sentenceCase(l.label)} →</a></li>)}
      </ul>
    </div>
  ) : null;
}

export function SeoCopy({ page, isLive }: { page: SeoPage; isLive: IsLive }) {
  return (
    <section class="service-detail">
      <div class="container">
        <div class="prose reveal">
          <SeoProse page={page} isLive={isLive} />
        </div>
        <SeoAlso page={page} isLive={isLive} />
      </div>
    </section>
  );
}
