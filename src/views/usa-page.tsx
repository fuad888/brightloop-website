/** @jsxImportSource hono/jsx */
// /en/usa — see src/content/usa-page.ts for the copy and why this page is English-only.
import { PageHero, FaqSection } from "./sections";
import type { Faq } from "../models/content";
import { USA_PAGE as copy } from "../content/usa-page";

export function UsaPage() {
  const faqs = copy.faq.map((f, i) => ({ id: i, sort: i, active: 1, question_en: f.q, answer_en: f.a })) as unknown as Faq[];
  return (
    <main id="top">
      <PageHero title={copy.hero.h1} sub={copy.hero.sub}>
        <div class="hero-actions page-hero-actions">
          <a href="/en/contact" class="btn btn-primary btn-lg">{copy.hero.button}</a>
        </div>
        <p class="hero-sub">{copy.hero.note}</p>
      </PageHero>
      <section class="service-detail">
        <div class="container">
          <article class="glass-card service-detail-card reveal">
            <h2>{copy.why.title}</h2>
            <ul class="check-list">
              {copy.why.items.map((it) => <li><strong>{it.lead}</strong> {it.text}</li>)}
            </ul>
          </article>
        </div>
      </section>
      <section class="service-detail">
        <div class="container service-detail-inner">
          <div class="prose reveal">
            <h2>{copy.remote.title}</h2>
            <p>{copy.remote.text}</p>
          </div>
          <div class="prose reveal">
            <h2>{copy.who.title}</h2>
            <p>{copy.who.text}</p>
          </div>
        </div>
      </section>
      <FaqSection lang="en" faqs={faqs} />
      <section class="cta">
        <div class="cta-rays" aria-hidden="true"></div>
        <div class="container cta-inner reveal">
          <h2>{copy.cta.heading}</h2>
          <p>{copy.cta.text}</p>
          <a href="/en/contact" class="btn btn-primary btn-lg">{copy.cta.button}</a>
        </div>
      </section>
    </main>
  );
}
