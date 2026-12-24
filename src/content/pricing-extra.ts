// Extra "what's included" detail and a pricing-specific FAQ for the full /pricing page — static
// copy, like src/content/compare.ts, keyed to the existing starter/growth/enterprise price slugs
// (see migrations/0002_seed.sql) rather than a new admin-editable field on the prices table.
import type { Lang } from "../i18n/strings";

export const PRICING_INTRO: Record<Lang, string> = {
  en: "Every price is a one-time project price, quoted in writing before any work starts. Here is exactly what each plan covers, and what it doesn't.",
  de: "Jeder Preis ist ein einmaliger Projektpreis und wird schriftlich genannt, bevor die Arbeit beginnt. Hier steht genau, was jedes Paket abdeckt und was nicht.",
  az: "Hər qiymət birdəfəlik layihə qiymətidir və iş başlamazdan əvvəl yazılı verilir. Hər paketə nələrin daxil olduğunu və olmadığını aşağıda dəqiq görürsünüz.",
};

/** Shown under the intro only while the customer panel is live (deposit model: min. 50% at order, the rest on delivery). */
export const PRICING_DEPOSIT: Record<Lang, string> = {
  en: "When you order, you pay a deposit of at least 50% (more if you like, up to the full price); the rest is due when the work is ready for delivery.",
  de: "Bei der Bestellung zahlen Sie eine Anzahlung von mindestens 50 % (gern auch mehr, bis zum vollen Preis); der Rest ist fällig, sobald die Arbeit zur Übergabe bereit ist.",
  az: "Sifariş zamanı ən azı 50% depozit ödəyirsiniz (istəsəniz daha çox, tam qiymətə qədər); qalan hissə iş təhvilə hazır olduqda ödənilir.",
};

export const PRICING_LABELS: Record<Lang, { included: string; notIncluded: string }> = {
  en: { included: "What's included:", notIncluded: "What's not included:" },
  de: { included: "Enthalten:", notIncluded: "Nicht enthalten:" },
  az: { included: "Daxildir:", notIncluded: "Daxil deyil:" },
};

/** Line under the package cards: the two jobs that have a starting price but no card of their own. */
export const PRICING_STARTING_PRICES: Record<Lang, string> = {
  en: "Online store with cart and checkout: from $1,350. Automation only, without a website: from $230.",
  de: "Onlineshop mit Warenkorb und Bezahlvorgang: ab 1.350 $. Nur Automatisierung, ohne Website: ab 230 $.",
  az: "Səbət və onlayn ödənişi olan internet-mağaza: $1,350-dan. Sayt olmadan yalnız avtomatlaşdırma: $230-dan.",
};

export type PriceSlug = "starter" | "growth" | "enterprise";

/** 3-4 word label for the pill-chip on the main price card (under the tier name) — not a tooltip,
 * always visible, so it has to be short enough to read in one glance. */
export const WHO_FOR_SHORT: Record<PriceSlug, Record<Lang, string>> = {
  starter: { en: "One landing page", de: "Eine Landingpage, schnell online", az: "Bir landing səhifə" },
  growth: { en: "Website, chatbot & automation", de: "Website, Chatbot und Automatisierung", az: "Sayt, chatbot və avtomatlaşdırma" },
  enterprise: { en: "Multiple sites or apps", de: "Mehrere Websites oder Apps", az: "Bir neçə sayt və ya tətbiq" },
};

export interface PricingDetail {
  included: string[];
  notIncluded?: string;
  footLabel: string;
  footText: string;
}

export const PRICING_DETAILS: Record<PriceSlug, Record<Lang, PricingDetail>> = {
  starter: {
    en: {
      included: [
        "1 landing page or site, up to 5 sections, built from scratch for your business, not a template.",
        "A contact form, Google Maps and a WhatsApp button.",
        "Basic SEO setup, so search engines can find and read the pages.",
        "Email support.",
        "Two rounds of revisions at each stage.",
        "Launch on your own domain. After the final payment, the site, code, domain and content are yours.",
      ],
      notIncluded: "online booking or ordering (quoted separately), a chatbot, automation workflows or a full multi-page site. The last three are in Growth.",
      footLabel: "Separate costs:",
      footText: "a domain (about $10–20 a year) and hosting, which is free or low-cost for most sites.",
    },
    de: {
      included: [
        "1 Landingpage oder Website, bis zu 5 Abschnitte, von Grund auf für Ihr Geschäft gebaut, keine Vorlage.",
        "Kontaktformular, Google Maps und WhatsApp-Button.",
        "Grundlegende SEO-Einrichtung, damit Suchmaschinen die Seiten finden und lesen können.",
        "E-Mail-Support.",
        "Zwei Korrekturrunden pro Phase.",
        "Launch auf Ihrer eigenen Domain. Nach der Schlusszahlung gehören Ihnen Website, Code, Domain und Inhalte.",
      ],
      notIncluded: "Online-Buchung oder -Bestellung (separates Angebot), Chatbot, Automatisierungs-Workflows oder eine vollständige mehrseitige Website. Die letzten drei sind in Growth.",
      footLabel: "Separate Kosten:",
      footText: "eine Domain (etwa 10–20 $ pro Jahr) und Hosting, das für die meisten Websites kostenlos oder günstig ist.",
    },
    az: {
      included: [
        "1 landing səhifə və ya sayt, 5 bölməyədək, şablon deyil, biznesiniz üçün sıfırdan qurulur.",
        "Əlaqə forması, Google Maps və WhatsApp düyməsi.",
        "Əsas SEO quraşdırması, axtarış sistemləri səhifələri tapıb oxuya bilsin.",
        "Email dəstəyi.",
        "Hər mərhələdə iki düzəliş raundu.",
        "Öz domeninizdə buraxılış. Son ödənişdən sonra sayt, kod, domen və məzmun sizin olur.",
      ],
      notIncluded: "onlayn rezervasiya və ya sifariş (ayrıca qiymətləndirilir), chatbot, avtomatlaşdırma prosesləri və ya tam çoxsəhifəli sayt. Son üçü Growth paketindədir.",
      footLabel: "Ayrıca xərclər:",
      footText: "domen (ildə təxminən $10–20) və hosting; əksər saytlar üçün hosting pulsuz və ya ucuzdur.",
    },
  },
  growth: {
    en: {
      included: [
        "A full multi-page website, built the same way as Starter, with more pages and structure.",
        "AI chatbot integration: the bot answers from your own prices, menu or FAQ, and hands over to you when a real person is needed.",
        "Core automation workflows, for example a new lead going straight into your CRM or Google Sheet with an instant alert.",
        "30 days of support after launch.",
        "Two rounds of revisions at each stage.",
      ],
      footLabel: "Separate costs:",
      footText: "domain and hosting as above. AI chatbots also have a usage fee based on how many messages they handle; we estimate it with you before we start.",
    },
    de: {
      included: [
        "Eine vollständige mehrseitige Website, gleich gebaut wie Starter, mit mehr Seiten und Struktur.",
        "KI-Chatbot-Integration: Der Bot antwortet aus Ihren eigenen Preisen, Ihrer Speisekarte oder FAQ und übergibt an Sie, wenn ein Mensch gebraucht wird.",
        "Zentrale Automatisierungs-Workflows, zum Beispiel ein neuer Lead, der direkt in Ihr CRM oder Google Sheet fällt, mit sofortiger Benachrichtigung.",
        "30 Tage Support nach dem Launch.",
        "Zwei Korrekturrunden pro Phase.",
      ],
      footLabel: "Separate Kosten:",
      footText: "Domain und Hosting wie oben. KI-Chatbots haben zusätzlich eine Nutzungsgebühr nach Zahl der bearbeiteten Nachrichten; wir schätzen sie vor dem Start gemeinsam mit Ihnen ab.",
    },
    az: {
      included: [
        "Tam çoxsəhifəli sayt, Starter kimi qurulur, daha çox səhifə və struktur ilə.",
        "AI chatbot inteqrasiyası: bot öz qiymət, menyu və ya FAQ-ınıza əsasən cavab verir, insan lazım olanda sizə ötürür.",
        "Əsas avtomatlaşdırma prosesləri, məsələn yeni müraciətin birbaşa CRM-ə və ya Google Sheets-ə düşməsi və dərhal bildiriş.",
        "Buraxılışdan sonra 30 gün dəstək.",
        "Hər mərhələdə iki düzəliş raundu.",
      ],
      footLabel: "Ayrıca xərclər:",
      footText: "domen və hosting yuxarıdakı kimi. AI chatbotların mesaj sayına görə istifadə haqqı da var; bunu başlamazdan əvvəl sizinlə birlikdə hesablayırıq.",
    },
  },
  enterprise: {
    en: {
      included: [
        "Multiple sites or apps.",
        "Advanced AI and automation.",
        "Dedicated integration work with the tools you already use, via API.",
        "Priority support.",
      ],
      footLabel: "How it works:",
      footText: "we talk through your setup first, then send a written, fixed quote.",
    },
    de: {
      included: [
        "Mehrere Websites oder Apps.",
        "Fortgeschrittene KI und Automatisierung.",
        "Individuelle Integrationsarbeit mit den Tools, die Sie bereits nutzen, per API.",
        "Priorisierter Support.",
      ],
      footLabel: "Ablauf:",
      footText: "Wir besprechen zuerst Ihr Setup und senden dann ein schriftliches Festpreis-Angebot.",
    },
    az: {
      included: [
        "Bir neçə sayt və ya tətbiq.",
        "Qabaqcıl AI və avtomatlaşdırma.",
        "İstifadə etdiyiniz alətlərlə API vasitəsilə xüsusi inteqrasiya işləri.",
        "Prioritet dəstək.",
      ],
      footLabel: "Necə işləyir:",
      footText: "əvvəlcə quruluşunuzu müzakirə edirik, sonra yazılı sabit qiymət təklifi göndəririk.",
    },
  },
};

export interface PricingFaqItem { q: string; a: string; }

export const PRICING_FAQ: Record<Lang, PricingFaqItem[]> = {
  en: [
    {
      q: "Is the price on the page what I'll actually pay?",
      a: "The price is for a one-time project and you get a fixed quote in writing before any work starts. The only separate costs are the ones above: a domain, hosting for sites that need it, and a usage fee for AI chatbots, which we estimate with you up front. Monthly care for a chatbot is optional, from $49/month. Bigger changes to the agreed scope are quoted separately.",
    },
    {
      q: "How do I know which plan fits me?",
      a: "If you need one page or a small site, start with Starter. If you want the website plus a chatbot and automation, that's Growth. If you're running several sites or apps, or need deeper integrations, that's Enterprise. Not sure? Tell us what you sell and what takes your time, and we'll tell you honestly which fits, or if you need less.",
    },
    {
      q: "Can I order just a chatbot or just an automation, without a website?",
      a: "Yes. Chatbots and automations can be scoped on their own. Tell us what you need, for example a Telegram bot for bookings or a workflow that moves new leads into your CRM, and we'll quote it as a fixed-price project.",
    },
  ],
  de: [
    {
      q: "Ist der Preis auf der Seite das, was ich tatsächlich zahle?",
      a: "Der Preis gilt für ein einmaliges Projekt, und Sie erhalten vor Arbeitsbeginn ein schriftliches Festpreis-Angebot. Separate Kosten sind nur die oben genannten: eine Domain, Hosting bei Websites, die es brauchen, und eine Nutzungsgebühr für KI-Chatbots, die wir vorab mit Ihnen abschätzen. Die monatliche Betreuung eines Chatbots ist optional und kostet ab 49 $ im Monat. Größere Änderungen am vereinbarten Umfang werden separat angeboten.",
    },
    {
      q: "Woher weiß ich, welches Paket zu mir passt?",
      a: "Brauchen Sie eine Seite oder eine kleine Website, starten Sie mit Starter. Wollen Sie Website plus Chatbot und Automatisierung, ist es Growth. Betreiben Sie mehrere Websites oder Apps oder brauchen tiefere Integrationen, ist es Enterprise. Unsicher? Sagen Sie uns, was Sie verkaufen und was Ihre Zeit frisst, und wir sagen Ihnen ehrlich, was passt, oder ob Sie weniger brauchen.",
    },
    {
      q: "Kann ich nur einen Chatbot oder nur eine Automatisierung bestellen, ohne Website?",
      a: "Ja. Chatbots und Automatisierungen lassen sich einzeln kalkulieren. Sagen Sie uns, was Sie brauchen, etwa einen Telegram-Bot für Buchungen oder einen Workflow, der neue Leads in Ihr CRM überträgt, und wir bieten es als Festpreis-Projekt an.",
    },
  ],
  az: [
    {
      q: "Səhifədəki qiymət həqiqətən ödəyəcəyim məbləğdir?",
      a: "Qiymət birdəfəlik layihə üçündür və iş başlamazdan əvvəl yazılı sabit təklif alırsınız. Ayrıca xərclər yalnız yuxarıda yazılanlardır: domen, ehtiyac olan saytlar üçün hosting və AI chatbotlar üçün istifadə haqqı; bunu əvvəlcədən sizinlə hesablayırıq. Chatbotun aylıq baxışı könüllüdür və $49/aydan başlayır. Razılaşdırılmış həcmi dəyişən böyük dəyişikliklər ayrıca qiymətləndirilir.",
    },
    {
      q: "Hansı paket mənə uyğundur?",
      a: "Bir səhifə və ya kiçik sayt lazımdırsa Starter ilə başlayın. Sayt üstəgəl chatbot və avtomatlaşdırma istəyirsinizsə, Growth. Bir neçə sayt və ya tətbiq, ya da daha dərin inteqrasiya lazımdırsa, Enterprise. Əmin deyilsiniz? Nə satdığınızı və vaxtınızı nəyin apardığını deyin, hansının uyğun olduğunu, ya da daha azının kifayət etdiyini açıq deyək.",
    },
    {
      q: "Saytsız yalnız chatbot və ya yalnız avtomatlaşdırma sifariş edə bilərəm?",
      a: "Bəli. Chatbot və avtomatlaşdırmalar ayrıca qiymətləndirilə bilər. Nə lazım olduğunu deyin, məsələn rezervasiya üçün Telegram bot və ya yeni müraciətləri CRM-ə köçürən proses, biz bunu sabit qiymətli layihə kimi təklif edək.",
    },
  ],
};
