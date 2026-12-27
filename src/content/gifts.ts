// Every gift a promotion can give, and what each one does when it is used. A campaign (e.g. the New Year
// wheel) only picks ids from here. Ids are stored with each code: never reuse or rename one.
// Codes have no expiry date, so no text here names one.
import type { Lang } from "../i18n/strings";

export type GiftRule =
  /** Money off an order that contains `requires`. */
  | { kind: "amount"; requires: string[]; offCents: number }
  /** The package `free` costs nothing in an order that contains `requires` (which includes `free`). */
  | { kind: "free-item"; requires: string[]; free: string }
  /** No price change: the order with `requires` carries a benefit the owner applies by hand. */
  | { kind: "benefit"; requires: string[] }
  /** Not an order at all: using it sends a support request. */
  | { kind: "service" };

export interface Gift {
  id: string;
  /** `requires` / `free` are price slugs (admin: Prices, "Key"). */
  rule: GiftRule;
  name: Record<Lang, string>;
  terms: Record<Lang, string>;
}

export const GIFTS: Gift[] = [
  {
    id: "chatbot-setup",
    rule: { kind: "free-item", requires: ["starter", "chatbot-setup"], free: "chatbot-setup" },
    name: {
      en: "AI chatbot set up free ($230 value)",
      de: "KI-Chatbot gratis eingerichtet (Wert 230 $)",
      az: "AI çatbot pulsuz qurulur ($230 dəyərində)",
    },
    terms: {
      en: "With a Starter website order. Free covers the one-time setup; the usage fee is separate and estimated with you first. Monthly care is optional, from $49/month.",
      de: "Bei Bestellung einer Starter-Website. Gratis ist die einmalige Einrichtung; die Nutzungsgebühr kommt separat und wird vorher mit Ihnen geschätzt. Die monatliche Betreuung ist freiwillig, ab 49 $/Monat.",
      az: "Starter sayt sifarişi ilə. Pulsuz olan birdəfəlik qurulmadır; istifadə haqqı ayrıdır və əvvəlcədən sizinlə hesablanır. Aylıq baxış istəyə bağlıdır, $49/aydan.",
    },
  },
  {
    id: "starter-100",
    rule: { kind: "amount", requires: ["starter"], offCents: 10_000 },
    name: {
      en: "$100 off a Starter website",
      de: "100 $ Rabatt auf eine Starter-Website",
      az: "Starter sayta $100 endirim",
    },
    terms: {
      en: "$100 off the price of a Starter website order. One gift per business, not combinable.",
      de: "100 $ Rabatt auf den Preis einer Starter-Website. Ein Geschenk pro Unternehmen, nicht kombinierbar.",
      az: "Starter sayt sifarişinin qiymətindən $100 endirim. Hər biznesə bir hədiyyə, başqa endirimlərlə birləşdirilmir.",
    },
  },
  {
    id: "homepage",
    rule: { kind: "service" },
    name: {
      en: "Your new homepage designed free",
      de: "Ihre neue Startseite gratis entworfen",
      az: "Yeni ana səhifənizin dizaynı pulsuz",
    },
    terms: {
      en: "The first version, no purchase needed.",
      de: "Die erste Version, ohne Kaufpflicht.",
      az: "İlk versiya, alış şərti yoxdur.",
    },
  },
  {
    id: "site-check",
    rule: { kind: "service" },
    name: {
      en: "Free website check",
      de: "Kostenloser Website-Check",
      az: "Pulsuz sayt yoxlaması",
    },
    terms: {
      en: "Speed, mobile and Google visibility, with the 3 most important fixes. No purchase needed.",
      de: "Tempo, Mobilansicht und Sichtbarkeit bei Google, mit den 3 wichtigsten Verbesserungen. Ohne Kaufpflicht.",
      az: "Sürət, mobil görünüş və Google-da görünmə, ən vacib 3 düzəlişlə. Alış şərti yoxdur.",
    },
  },
  {
    id: "care-2m",
    rule: { kind: "benefit", requires: ["chatbot-setup"] },
    name: {
      en: "Two months of chatbot care free ($98 value)",
      de: "Zwei Monate Chatbot-Betreuung gratis (Wert 98 $)",
      az: "İki ay çatbot baxışı pulsuz ($98 dəyərində)",
    },
    terms: {
      en: "When you order a chatbot setup. Setup ($230) and usage fee are paid as usual; care then continues from $49/month only if you want it.",
      de: "Bei Bestellung einer Chatbot-Einrichtung. Einrichtung (230 $) und Nutzungsgebühr wie üblich; danach läuft die Betreuung ab 49 $/Monat nur weiter, wenn Sie das möchten.",
      az: "Çatbot qurulması sifariş etdikdə. Qurulma ($230) və istifadə haqqı adi qaydada ödənilir; sonra baxış yalnız siz istəsəniz $49/aydan davam edir.",
    },
  },
];

export const giftById = (id: string): Gift | undefined => GIFTS.find((g) => g.id === id);
