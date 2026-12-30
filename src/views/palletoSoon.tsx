// Palleto "coming soon": a standalone full-screen page (not the BrightLoop layout) that every Palleto link on
// the site opens while palleto.guru itself is not up (PALLETO_SITE_LIVE in lib/palleto.ts). The 3D scene
// (public/assets/palleto/soon.js) is a pallet-rack wall where one carton lifts out of its slot: the logo's
// "lifted o over an empty slot" idea. Without WebGL or JS the page is still complete (CSS backdrop).
import type { Lang } from "../i18n/strings";
import { PALLETO_EMAIL } from "../lib/palleto";

const COPY: Record<Lang, { title: string; eyebrow: string; h1: string; lead: string; test: string; back: string }> = {
  en: {
    title: "Palleto: coming soon",
    eyebrow: "Warehouse software by BrightLoop",
    h1: "Coming soon",
    lead: "Receiving, stock and reports in one place. We are putting the last boxes on the shelf.",
    test: "For testing, contact",
    back: "Back to BrightLoop",
  },
  de: {
    title: "Palleto: demnächst",
    eyebrow: "Lagersoftware von BrightLoop",
    h1: "Demnächst",
    lead: "Wareneingang, Bestand und Berichte an einem Ort. Wir räumen gerade die letzten Kisten ins Regal.",
    test: "Zum Testen schreiben Sie an",
    back: "Zurück zu BrightLoop",
  },
  az: {
    title: "Palleto: tezliklə",
    eyebrow: "BrightLoop-dan anbar proqramı",
    h1: "Tezliklə",
    lead: "Mal qəbulu, stok və hesabatlar bir yerdə. Son qutuları rəfə qoyuruq.",
    test: "Test üçün əlaqə:",
    back: "BrightLoop-a qayıt",
  },
};

export function PalletoSoonPage({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  return (
    <html lang={lang}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="robots" content="noindex" />
        <meta name="theme-color" content="#0A0F1C" />
        <title>{t.title}</title>
        <meta name="description" content={`${t.eyebrow}. ${t.lead}`} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;700&display=swap" />
        <link rel="stylesheet" href="/assets/palleto/soon.css?v=1" />
        <link rel="modulepreload" href="/assets/three/vendor/three.module.min.js" />
        <script type="module" src="/assets/palleto/soon.js?v=1"></script>
      </head>
      <body>
        <canvas id="scene" aria-hidden="true"></canvas>
        <div class="scrim" aria-hidden="true"></div>
        <header class="top">
          <img class="logo" src="/assets/palleto/logo-dark.svg" alt="Palleto" width="176" height="62" />
          <a class="back" href={`/${lang}`}>← {t.back}</a>
        </header>
        <main class="copy">
          <p class="eyebrow">{t.eyebrow.toUpperCase() /* not CSS uppercase: lang=az would turn "i" into "İ" */}</p>
          <h1>{t.h1}<span class="dot" aria-hidden="true">.</span></h1>
          <p class="lead">{t.lead}</p>
          <p class="test">
            {t.test} <a href={`mailto:${PALLETO_EMAIL}?subject=Palleto%20testing`}>{PALLETO_EMAIL}</a>
          </p>
        </main>
      </body>
    </html>
  );
}
