// New Year 2027: the wheel and every text on it live in this file (what each gift is: content/gifts.ts). The browser side is
// public/assets/newyear.js + newyear.css; the pages and the spin API are in src/newyear.ts.
// Shown only while NEW_YEAR_LIVE="true" (wrangler.jsonc) and before `endsAt`.
import type { Lang } from "../i18n/strings";

export const NEW_YEAR = {
  /** Stored with every code this wheel issues. */
  campaign: "newyear-2027",
  /** The wheel disappears after 10 January 2027 (Baku time). The codes it issued never expire. */
  endsAt: Date.parse("2027-01-11T00:00:00+04:00"),
  /**
   * Codes issued per 24 hours over all visitors. Every claim sends two emails (to the claimer and the office),
   * so this is also what keeps a script from using up the email allowance that account emails depend on.
   */
  claimsPerDay: 40,
  greeting: {
    en: "Happy New Year from BrightLoop",
    de: "Frohes neues Jahr von BrightLoop",
    az: "BrightLoop-dan yeni iliniz mübarək",
  } as Record<Lang, string>,
};

/** The wheel's segments, in order. `id` names the gift in content/gifts.ts and picks the icon in newyear.js. */
export interface Segment {
  id: string;
  /** The two short lines on the wheel segment. */
  lines: Record<Lang, [string, string]>;
}

// Approved by the owner on 2026-12-27. Every spin wins one of these with an equal chance, and the
// texts below say "five gifts, 1 in 5": change those too if this list ever changes.
export const SEGMENTS: Segment[] = [
  { id: "chatbot-setup", lines: { en: ["AI chatbot", "setup free"], de: ["KI-Chatbot", "Setup gratis"], az: ["AI çatbot", "pulsuz"] } },
  { id: "starter-100", lines: { en: ["$100 off", "a website"], de: ["100 $ Rabatt", "auf Website"], az: ["Sayta", "$100 endirim"] } },
  { id: "homepage", lines: { en: ["Free", "homepage"], de: ["Startseite", "gratis"], az: ["Pulsuz", "ana səhifə"] } },
  { id: "site-check", lines: { en: ["Free website", "check"], de: ["Website-Check", "gratis"], az: ["Pulsuz sayt", "yoxlaması"] } },
  { id: "care-2m", lines: { en: ["2 months", "bot care"], de: ["2 Monate", "Bot-Betreuung"], az: ["2 ay", "çatbot baxışı"] } },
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
    rules: "Every spin wins one of five gifts, each with an equal 1 in 5 chance. One gift per business. Spinning and getting a code is free; some gifts apply only with an order, as written on the gift. The wheel is open until 10 January 2027; your code has no expiry date. No cash alternative. Using a code needs a free account.",
    email: "Your email",
    business: "Business name",
    privacyNote: "We use these details to arrange your gift.",
    privacy: "Privacy",
    done: "Your gift is reserved. We have also emailed you the code.",
    yourCode: "Your code",
    howToUse: "Register with the same email address, then open My gifts to use it.",
    openGifts: "Open My gifts",
    deviceUsed: "A gift was already claimed on this device (one per business).",
    used: "This email already has a New Year gift. If that looks wrong, write to us.",
    invalid: "Please enter your business name and a valid email address.",
    limit: "Too many tries from this network. We can still help.",
    busy: "All of today's codes are taken. Your gift is kept: claim it tomorrow.",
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
    rules: "Jede Drehung gewinnt eines von fünf Geschenken, jedes mit der gleichen Chance von 1 zu 5. Ein Geschenk pro Unternehmen. Drehen und Code erhalten kostet nichts; manche Geschenke gelten nur zusammen mit einem Auftrag, wie beim Geschenk beschrieben. Das Rad läuft bis 10. Januar 2027; Ihr Code läuft nicht ab. Keine Barauszahlung. Zum Einlösen brauchen Sie ein kostenloses Konto.",
    email: "Ihre E-Mail-Adresse",
    business: "Name Ihres Unternehmens",
    privacyNote: "Wir nutzen diese Angaben, um Ihr Geschenk mit Ihnen zu vereinbaren.",
    privacy: "Datenschutz",
    done: "Ihr Geschenk ist reserviert. Den Code haben wir Ihnen auch per E-Mail geschickt.",
    yourCode: "Ihr Code",
    howToUse: "Registrieren Sie sich mit derselben E-Mail-Adresse und öffnen Sie „Meine Geschenke“, um ihn einzulösen.",
    openGifts: "Meine Geschenke öffnen",
    deviceUsed: "Auf diesem Gerät wurde bereits ein Geschenk angefordert (eines pro Unternehmen).",
    used: "Für diese E-Mail-Adresse gibt es schon ein Neujahrsgeschenk. Stimmt das nicht, schreiben Sie uns.",
    invalid: "Bitte geben Sie den Namen Ihres Unternehmens und eine gültige E-Mail-Adresse ein.",
    limit: "Zu viele Versuche aus diesem Netzwerk. Wir helfen Ihnen trotzdem gern.",
    busy: "Die Codes für heute sind vergeben. Ihr Geschenk bleibt erhalten: Fordern Sie es morgen an.",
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
    rules: "Hər fırlatma beş hədiyyədən birini qazandırır, hər birinin şansı bərabərdir: 5-də 1. Hər biznesə bir hədiyyə. Fırlatmaq və kod götürmək pulsuzdur; bəzi hədiyyələr yalnız sifarişlə birlikdə keçərlidir, hədiyyənin altında yazıldığı kimi. Çarx 10 yanvar 2027-dək açıqdır, kodunuzun son istifadə tarixi yoxdur. Nağd pulla əvəz olunmur. Koddan istifadə üçün pulsuz hesab lazımdır.",
    email: "E-poçtunuz",
    business: "Biznesinizin adı",
    privacyNote: "Bu məlumatlardan hədiyyənizi razılaşdırmaq üçün istifadə edirik.",
    privacy: "Məxfilik",
    done: "Hədiyyəniz qeydə alındı. Kodu e-poçtunuza da göndərdik.",
    yourCode: "Kodunuz",
    howToUse: "İstifadə üçün eyni e-poçtla qeydiyyatdan keçin və “Hədiyyələrim” bölməsini açın.",
    openGifts: "Hədiyyələrimi aç",
    deviceUsed: "Bu cihazdan artıq hədiyyə götürülüb (hər biznesə bir hədiyyə).",
    used: "Bu e-poçta artıq Yeni il hədiyyəsi verilib. Səhvdirsə, bizə yazın.",
    invalid: "Biznesinizin adını və düzgün e-poçt ünvanı yazın.",
    limit: "Bu şəbəkədən çox cəhd edilib. Yenə də kömək edə bilərik.",
    busy: "Bu günün kodları bitib. Hədiyyəniz saxlanılır: sabah götürün.",
    failed: "Alınmadı. Yenidən cəhd edin.",
    whatsapp: "WhatsApp-da yazın",
    message: "Salam BrightLoop, saytınızda Yeni il çarxını fırlatdım və qazandım: {prize}. Hədiyyəni almaq istəyirəm.",
    close: "Bağla",
    hide: "Santa və qarı gizlət",
    show: "Santa və qarı göstər",
  },
};
