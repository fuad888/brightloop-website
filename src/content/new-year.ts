// New Year 2027: the gifts and every text live in this file. The browser side is
// public/assets/newyear.js + newyear.css; the pages and the spin API are in src/newyear.ts.
// Shown only while NEW_YEAR_LIVE="true" (wrangler.jsonc) and before `endsAt`.
import type { Lang } from "../i18n/strings";

export const NEW_YEAR = {
  /** The wheel disappears after 10 January 2027 (Baku time). The gifts stay valid until 31 January. */
  endsAt: Date.parse("2027-01-11T00:00:00+04:00"),
};

export interface Gift {
  /** Stored with each spin (table ny_spins) and picks the wheel icon in newyear.js. Do not reuse ids. */
  id: string;
  /** The two short lines on the wheel segment. */
  lines: Record<Lang, [string, string]>;
  name: Record<Lang, string>;
  /** Shown under the won gift, before the visitor claims it. */
  terms: Record<Lang, string>;
}

// Approved by the owner on 2026-12-27. Every spin wins one of these with an equal chance, and the
// texts below say "five gifts, 1 in 5": change those too if this list ever changes.
export const GIFTS: Gift[] = [
  {
    id: "chatbot-setup",
    lines: { en: ["AI chatbot", "setup free"], de: ["KI-Chatbot", "Setup gratis"], az: ["AI çatbot", "pulsuz"] },
    name: {
      en: "AI chatbot set up free ($230 value)",
      de: "KI-Chatbot gratis eingerichtet (Wert 230 $)",
      az: "AI çatbot pulsuz qurulur ($230 dəyərində)",
    },
    terms: {
      en: "With a Starter website ordered by 31 January. Free covers the one-time setup; the usage fee is separate and estimated with you first. Monthly care is optional, from $49/month.",
      de: "Bei Bestellung einer Starter-Website bis 31. Januar. Gratis ist die einmalige Einrichtung; die Nutzungsgebühr kommt separat und wird vorher mit Ihnen geschätzt. Die monatliche Betreuung ist freiwillig, ab 49 $/Monat.",
      az: "31 yanvaradək Starter sayt sifarişi ilə. Pulsuz olan birdəfəlik qurulmadır; istifadə haqqı ayrıdır və əvvəlcədən sizinlə hesablanır. Aylıq baxış istəyə bağlıdır, $49/aydan.",
    },
  },
  {
    id: "starter-100",
    lines: { en: ["$100 off", "a website"], de: ["100 $ Rabatt", "auf Website"], az: ["Sayta", "$100 endirim"] },
    name: {
      en: "$100 off a Starter website",
      de: "100 $ Rabatt auf eine Starter-Website",
      az: "Starter sayta $100 endirim",
    },
    terms: {
      en: "$350 instead of $450, when ordered by 31 January. One gift per business, not combinable.",
      de: "350 $ statt 450 $ bei Bestellung bis 31. Januar. Ein Geschenk pro Unternehmen, nicht kombinierbar.",
      az: "31 yanvaradək sifariş etdikdə $450 əvəzinə $350. Hər biznesə bir hədiyyə, başqa endirimlərlə birləşdirilmir.",
    },
  },
  {
    id: "homepage",
    lines: { en: ["Free", "homepage"], de: ["Startseite", "gratis"], az: ["Pulsuz", "ana səhifə"] },
    name: {
      en: "Your new homepage designed free",
      de: "Ihre neue Startseite gratis entworfen",
      az: "Yeni ana səhifənizin dizaynı pulsuz",
    },
    terms: {
      en: "The first version, no purchase needed. Request it by 31 January.",
      de: "Die erste Version, ohne Kaufpflicht. Anfrage bis 31. Januar.",
      az: "İlk versiya, alış şərti yoxdur. Müraciət 31 yanvaradək.",
    },
  },
  {
    id: "site-check",
    lines: { en: ["Free website", "check"], de: ["Website-Check", "gratis"], az: ["Pulsuz sayt", "yoxlaması"] },
    name: {
      en: "Free website check",
      de: "Kostenloser Website-Check",
      az: "Pulsuz sayt yoxlaması",
    },
    terms: {
      en: "Speed, mobile and Google visibility, with the 3 most important fixes. No purchase needed. Request it by 31 January.",
      de: "Tempo, Mobilansicht und Sichtbarkeit bei Google, mit den 3 wichtigsten Verbesserungen. Ohne Kaufpflicht. Anfrage bis 31. Januar.",
      az: "Sürət, mobil görünüş və Google-da görünmə, ən vacib 3 düzəlişlə. Alış şərti yoxdur. Müraciət 31 yanvaradək.",
    },
  },
  {
    id: "care-2m",
    lines: { en: ["2 months", "bot care"], de: ["2 Monate", "Bot-Betreuung"], az: ["2 ay", "çatbot baxışı"] },
    name: {
      en: "Two months of chatbot care free ($98 value)",
      de: "Zwei Monate Chatbot-Betreuung gratis (Wert 98 $)",
      az: "İki ay çatbot baxışı pulsuz ($98 dəyərində)",
    },
    terms: {
      en: "When you order a chatbot setup by 31 January. Setup ($230) and usage fee are paid as usual; care then continues from $49/month only if you want it.",
      de: "Bei Bestellung einer Chatbot-Einrichtung bis 31. Januar. Einrichtung (230 $) und Nutzungsgebühr wie üblich; danach läuft die Betreuung ab 49 $/Monat nur weiter, wenn Sie das möchten.",
      az: "31 yanvaradək çatbot qurulması sifariş etdikdə. Qurulma ($230) və istifadə haqqı adi qaydada ödənilir; sonra baxış yalnız siz istəsəniz $49/aydan davam edir.",
    },
  },
];

export const NEW_YEAR_TEXT: Record<Lang, Record<string, string>> = {
  en: {
    bubble: "Take your prize 🎁",
    openLabel: "Take your prize: open the gift wheel",
    dialog: "New Year gift wheel",
    ribbon: "From BrightLoop, for 2027",
    title: "Spin for your New Year gift",
    intro: "We wrapped five gifts for small businesses starting the year with a new website. Spin once and see which one is yours.",
    wheel: "Gift wheel",
    spin: "Spin the wheel",
    won: "You won",
    claim: "Claim your gift",
    rules: "Every spin wins one of five gifts, each with an equal 1 in 5 chance. One spin per business, no purchase needed. Valid until 31 January 2027, no cash alternative.",
    email: "Your email",
    business: "Business name",
    privacyNote: "We use these details to arrange your gift.",
    privacy: "Privacy",
    done: "Your gift is reserved. We'll write to you about it.",
    used: "This email already has a New Year gift. If that looks wrong, write to us.",
    invalid: "Please enter your business name and a valid email address.",
    limit: "Too many tries from this network. We can still help.",
    failed: "That didn't work. Please try again.",
    whatsapp: "Message us on WhatsApp",
    message: "Hi BrightLoop, I spun the New Year wheel on your website and won: {prize}. I'd like to claim it.",
    close: "Close",
    hide: "Hide Santa and snow",
    show: "Show Santa and snow",
  },
  de: {
    bubble: "Geschenk abholen 🎁",
    openLabel: "Geschenk abholen: das Geschenkrad öffnen",
    dialog: "Neujahrs-Geschenkrad",
    ribbon: "Von BrightLoop, für 2027",
    title: "Drehen Sie für Ihr Neujahrsgeschenk",
    intro: "Wir haben fünf Geschenke für kleine Unternehmen verpackt, die mit einer neuen Website ins Jahr starten. Drehen Sie einmal und sehen Sie, welches Ihres ist.",
    wheel: "Geschenkrad",
    spin: "Rad drehen",
    won: "Sie haben gewonnen",
    claim: "Geschenk einlösen",
    rules: "Jede Drehung gewinnt eines von fünf Geschenken, jedes mit der gleichen Chance von 1 zu 5. Eine Drehung pro Unternehmen, ohne Kaufpflicht. Gültig bis 31. Januar 2027, keine Barauszahlung.",
    email: "Ihre E-Mail-Adresse",
    business: "Name Ihres Unternehmens",
    privacyNote: "Wir nutzen diese Angaben, um Ihr Geschenk mit Ihnen zu vereinbaren.",
    privacy: "Datenschutz",
    done: "Ihr Geschenk ist reserviert. Wir melden uns bei Ihnen.",
    used: "Für diese E-Mail-Adresse gibt es schon ein Neujahrsgeschenk. Stimmt das nicht, schreiben Sie uns.",
    invalid: "Bitte geben Sie den Namen Ihres Unternehmens und eine gültige E-Mail-Adresse ein.",
    limit: "Zu viele Versuche aus diesem Netzwerk. Wir helfen Ihnen trotzdem gern.",
    failed: "Das hat nicht geklappt. Bitte versuchen Sie es erneut.",
    whatsapp: "Auf WhatsApp schreiben",
    message: "Hallo BrightLoop, ich habe auf Ihrer Website am Neujahrsrad gedreht und gewonnen: {prize}. Ich möchte das Geschenk einlösen.",
    close: "Schließen",
    hide: "Weihnachtsmann und Schnee ausblenden",
    show: "Weihnachtsmann und Schnee einblenden",
  },
  az: {
    bubble: "Hədiyyəni götür 🎁",
    openLabel: "Hədiyyəni götür: hədiyyə çarxını aç",
    dialog: "Yeni il hədiyyə çarxı",
    ribbon: "BrightLoop-dan, 2027 üçün",
    title: "Yeni il hədiyyəniz üçün çarxı fırladın",
    intro: "İlə yeni saytla başlayan kiçik bizneslər üçün beş hədiyyə bağlamışıq. Bir dəfə fırladın və hansının sizə çıxdığını görün.",
    wheel: "Hədiyyə çarxı",
    spin: "Çarxı fırlat",
    won: "Qazandınız",
    claim: "Hədiyyənizi götürün",
    rules: "Hər fırlatma beş hədiyyədən birini qazandırır, hər birinin şansı bərabərdir: 5-də 1. Hər biznesə bir fırlatma, alış şərti yoxdur. 31 yanvar 2027-dək keçərlidir, nağd pulla əvəz olunmur.",
    email: "E-poçtunuz",
    business: "Biznesinizin adı",
    privacyNote: "Bu məlumatlardan hədiyyənizi razılaşdırmaq üçün istifadə edirik.",
    privacy: "Məxfilik",
    done: "Hədiyyəniz qeydə alındı. Bu barədə sizə yazacağıq.",
    used: "Bu e-poçta artıq Yeni il hədiyyəsi verilib. Səhvdirsə, bizə yazın.",
    invalid: "Biznesinizin adını və düzgün e-poçt ünvanı yazın.",
    limit: "Bu şəbəkədən çox cəhd edilib. Yenə də kömək edə bilərik.",
    failed: "Alınmadı. Yenidən cəhd edin.",
    whatsapp: "WhatsApp-da yazın",
    message: "Salam BrightLoop, saytınızda Yeni il çarxını fırlatdım və qazandım: {prize}. Hədiyyəni almaq istəyirəm.",
    close: "Bağla",
    hide: "Santa və qarı gizlət",
    show: "Santa və qarı göstər",
  },
};
