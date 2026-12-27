// New Year 2027: everything the owner may want to change lives in this file. The browser side is
// public/assets/newyear.js + newyear.css; the pages get it from src/newyear.ts.
// Shown only while NEW_YEAR_LIVE="true" (wrangler.jsonc) and before `endsAt`.
import type { Lang } from "../i18n/strings";

/*
 * ⚠ BEFORE THIS GOES LIVE
 * 1. The six prizes below are SAMPLES. The owner has to confirm every one that stays `on: true`;
 *    set `on: false` for anything that cannot really be given. The wheel only shows, and can only
 *    land on, prizes that are on.
 * 2. "interior" also needs Namina's agreement.
 * 3. When the list is final, set `samplePrizes: false` to remove the "sample prizes" label.
 * 4. Add a short terms page and put its path in `termsHref`.
 * Keep at least two prizes on: with fewer, the whole feature switches off.
 */
export const NEW_YEAR = {
  /** Off after 10 January 2027 (Baku time). */
  endsAt: Date.parse("2027-01-11T00:00:00+04:00"),
  samplePrizes: true,
  /** e.g. "/en/new-year-terms"; null hides the link. */
  termsHref: null as Record<Lang, string> | null,
};

export interface Prize {
  /** Stored in the visitor's browser after the spin, and picks the icon in newyear.js. */
  id: string;
  on: boolean;
  /** The two short lines on the wheel segment. */
  lines: Record<Lang, [string, string]>;
  /** Full name, in the result line and in the WhatsApp message. */
  name: Record<Lang, string>;
}

export const PRIZES: Prize[] = [
  {
    id: "domain",
    on: true,
    lines: { en: ["Free domain", "1 year"], de: ["Gratis-Domain", "1 Jahr"], az: ["Pulsuz domen", "1 illik"] },
    name: { en: "Free domain for 1 year", de: "Gratis-Domain für 1 Jahr", az: "1 illik pulsuz domen" },
  },
  {
    id: "chatbot-care",
    on: true,
    lines: { en: ["Chatbot care", "1 month free"], de: ["Bot-Betreuung", "1 Monat gratis"], az: ["Çatbot baxışı", "1 ay pulsuz"] },
    name: { en: "1 month of chatbot care free", de: "1 Monat Chatbot-Betreuung gratis", az: "1 ay pulsuz çatbot baxışı" },
  },
  {
    id: "homepage",
    on: true,
    lines: { en: ["Free homepage", "concept"], de: ["Startseiten-", "Entwurf gratis"], az: ["Ana səhifə", "konsepti"] },
    name: { en: "Free homepage concept", de: "Kostenloser Startseiten-Entwurf", az: "Pulsuz ana səhifə konsepti" },
  },
  {
    id: "interior", // needs Namina's agreement
    on: true,
    lines: { en: ["Interior design", "bonus"], de: ["Interior Design", "Bonus"], az: ["İnteryer dizayn", "bonusu"] },
    name: { en: "Interior design bonus", de: "Interior-Design-Bonus", az: "İnteryer dizayn bonusu" },
  },
  {
    id: "automation",
    on: true,
    lines: { en: ["Automation", "bonus"], de: ["Automation", "Bonus"], az: ["Avtomatlaşdırma", "bonusu"] },
    name: { en: "Automation bonus", de: "Automatisierungs-Bonus", az: "Avtomatlaşdırma bonusu" },
  },
  {
    id: "revision",
    on: true,
    lines: { en: ["Extra revision", "round"], de: ["Extra", "Korrekturrunde"], az: ["Əlavə düzəliş", "raundu"] },
    name: { en: "Extra revision round", de: "Zusätzliche Korrekturrunde", az: "Əlavə düzəliş raundu" },
  },
];

export const NEW_YEAR_TEXT: Record<Lang, Record<string, string>> = {
  en: {
    bubble: "Take your prize 🎁",
    openLabel: "Take your prize: open the gift wheel",
    dialog: "Gift wheel",
    ribbon: "HAPPY NEW YEAR 2027",
    title: "Spin your gift",
    note: "One spin per visitor",
    sample: "sample prizes",
    wheel: "Prize wheel",
    spin: "SPIN",
    won: "You won:",
    claim: "Claim on WhatsApp",
    message: "Hi BrightLoop, I spun the New Year wheel on your website and won: {prize}. I'd like to claim it.",
    close: "Close",
    hide: "Hide Santa and snow",
    show: "Show Santa and snow",
    terms: "Terms",
  },
  de: {
    bubble: "Geschenk abholen 🎁",
    openLabel: "Geschenk abholen: das Geschenkrad öffnen",
    dialog: "Geschenkrad",
    ribbon: "FROHES NEUES JAHR 2027",
    title: "Drehen Sie Ihr Geschenk",
    note: "Einmal drehen pro Besucher",
    sample: "Beispielpreise",
    wheel: "Gewinnrad",
    spin: "DREHEN",
    won: "Ihr Gewinn:",
    claim: "Per WhatsApp einlösen",
    message: "Hallo BrightLoop, ich habe auf Ihrer Website am Neujahrsrad gedreht und gewonnen: {prize}. Ich möchte den Gewinn einlösen.",
    close: "Schließen",
    hide: "Weihnachtsmann und Schnee ausblenden",
    show: "Weihnachtsmann und Schnee einblenden",
    terms: "Bedingungen",
  },
  az: {
    bubble: "Hədiyyəni götür 🎁",
    openLabel: "Hədiyyəni götür: hədiyyə çarxını aç",
    dialog: "Hədiyyə çarxı",
    ribbon: "YENİ İLİNİZ MÜBARƏK · 2027",
    title: "Hədiyyənizi fırladın",
    note: "Hər ziyarətçiyə bir fırlatma",
    sample: "nümunə hədiyyələr",
    wheel: "Hədiyyə çarxı",
    spin: "FIRLAT",
    won: "Qazandınız:",
    claim: "WhatsApp-da al",
    message: "Salam BrightLoop, saytınızda Yeni il çarxını fırlatdım və qazandım: {prize}. Hədiyyəni almaq istəyirəm.",
    close: "Bağla",
    hide: "Santa və qarı gizlət",
    show: "Santa və qarı göstər",
    terms: "Şərtlər",
  },
};
