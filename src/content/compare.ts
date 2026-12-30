// "BrightLoop vs X" comparison pages, written once by the copywriter and rarely changed — static
// content, like src/content/industries.ts, rather than an admin/MCP-editable DB table.
import type { Lang } from "../i18n/strings";

export const COMPARE_SLUGS = ["chatbot-com", "manychat", "tidio", "web-agency-vs-freelancer"] as const;
export type CompareSlug = (typeof COMPARE_SLUGS)[number];

export interface CompareLink { label: string; path: string; }

/** Rendered as one paragraph: a bold lead-in phrase followed by the rest of the sentence, plus an
 * optional numbered list right after it (used once, for the "questions worth asking" list). */
export interface CompareSection { lead: string; text?: string; list?: string[]; }

export interface CompareFaqItem { q: string; a: string; }

/** A real comparison table, not prose — one row of labelled facts per `columns` entry, e.g.
 * columns ["ChatBot.com", "BrightLoop"] or a 3-way ["Freelancer", "Large agency", "BrightLoop"].
 * `values` must line up with `columns` 1:1. Required (not optional) on CompareCopy on purpose:
 * a comparison page without a table is exactly the thin-content failure mode this type exists to
 * structurally prevent (see the SEO backlink/content plan, item 1). */
export interface CompareTableRow { label: string; values: string[]; }
export interface CompareTable { columns: string[]; rows: CompareTableRow[]; }

/** A skeptical pushback framed in the reader's voice ("q"), answered honestly ("a") — distinct
 * from the FAQ block, which is neutral informational Q&A. Required for the same reason as `table`. */
export interface CompareObjection { q: string; a: string; }

export interface CompareCopy {
  h1: string;
  /** <title> tag text, when it should read differently from the on-page H1; falls back to h1. */
  title?: string;
  meta: string;
  sections: CompareSection[];
  table: CompareTable;
  objections: CompareObjection[];
  /** ISO date (YYYY-MM-DD) the facts in `table`/`objections` were last checked. Rendered visibly
   * on the page (not just metadata), so a quarterly review pass can `grep` for stale dates. */
  lastUpdated: string;
  /** Same words as the page's "questions worth asking" list + "our answers" paragraph, paired up
   * for FAQPage structured data — not new copy, just the existing content split into Q/A pairs. */
  faq?: CompareFaqItem[];
  cta: string;
  links: CompareLink[];
  footerNote: string;
}

const FOOTER_NOTE: Record<Lang, string> = {
  en: "Product names belong to their owners. Plans and features change, so check each provider's website for current details.",
  de: "Produktnamen gehören ihren jeweiligen Inhabern. Tarife und Funktionen ändern sich, bitte prüfen Sie die aktuellen Angaben auf der Website des jeweiligen Anbieters.",
  az: "Məhsul adları sahiblərinə məxsusdur. Tarif və funksiyalar dəyişir, güncəl məlumat üçün hər təminatçının saytına baxın.",
};

export const COMPARE: Record<CompareSlug, Record<Lang, CompareCopy>> = {
  "chatbot-com": {
    en: {
      h1: "BrightLoop vs ChatBot.com: a done-for-you chatbot or a self-serve platform?",
      meta: "ChatBot.com is a platform you set up yourself. BrightLoop builds and hands over your chatbot for a fixed price. See which fits your business.",
      sections: [
        { lead: "The short version.", text: "ChatBot.com is a self-serve chatbot platform: you sign up, build the bot's conversations yourself and keep maintaining it, usually on a recurring plan. BrightLoop is the opposite model: we build the bot for you, on your real prices, menu or FAQ, and hand it over as something you own, for a fixed price." },
        { lead: "Who builds and maintains the bot.", text: "On a platform, that's you. You decide the flows, write the answers, test them and fix them when something changes. That works well if you enjoy it and have the time. With BrightLoop, we write and test the answers against the real questions your customers would ask, connect the bot to your website, WhatsApp or Instagram, and switch it on. You can update what it knows afterwards, such as a new price or new hours, without touching code." },
        { lead: "How you pay.", text: "A platform is usually a subscription that continues as long as you use it. BrightLoop is a fixed-price project quoted in writing before we start. The bot also has a small usage cost based on how many messages it handles, which we estimate with you up front. Domain and hosting costs apply where relevant." },
        { lead: "What happens with complicated questions.", text: "Our bots answer from your information and, when someone asks something they can't handle (a complaint, a custom quote, anything sensitive), say so and hand over to a person instead of making something up." },
        { lead: "When ChatBot.com may be the better choice.", text: "If you want full control, enjoy configuring bots yourself, or need to test an idea cheaply before committing, a self-serve platform can be a good fit." },
        { lead: "When BrightLoop may be the better choice.", text: "If you'd rather not spend your own time building and maintaining the bot, want it set up around your real business information, and prefer a fixed price over a subscription." },
      ],
      table: {
        columns: ["ChatBot.com", "BrightLoop"],
        rows: [
          { label: "Who builds it", values: ["You, with their flow editor", "We build it for you"] },
          { label: "How you pay", values: ["Recurring subscription, for as long as you use it", "Fixed price, quoted in writing before we start"] },
          { label: "Keeping it current", values: ["Yours to maintain", "You can update it yourself, or ask us to"] },
          { label: "Hard or sensitive questions", values: ["Depends on how you built your own flows", "Hands over to a person, by design"] },
          { label: "Best for", values: ["Full control, enjoy configuring tools", "Want it handled, built on your real business info"] },
        ],
      },
      objections: [
        { q: "A subscription is cheaper month to month.", a: "Often, yes, at first. But it continues for as long as you use it, plus your own time writing and maintaining the flows. BrightLoop is one fixed price, quoted in writing before we start, with no ongoing platform fee from us. Domain and hosting costs apply where relevant either way." },
        { q: "What if I need to change something later?", a: "You can update what the bot knows yourself — a new price, new hours, a new FAQ answer — without touching code. If you'd rather not do it, ask us." },
      ],
      lastUpdated: "2026-12-15",
      faq: [
        { q: "What is the main difference between BrightLoop and ChatBot.com?", a: "ChatBot.com is a self-serve chatbot platform: you build and maintain the bot yourself. BrightLoop builds the bot for you, on your real prices, menu or FAQ, and hands it over for a fixed price." },
        { q: "Do I pay a subscription with BrightLoop?", a: "No subscription is required. BrightLoop is a fixed-price project, quoted in writing before we start. The bot has a small usage cost based on how many messages it handles, which we estimate with you up front. Monthly care is a separate, optional subscription from $49/month. Domain and hosting costs apply where relevant." },
        { q: "Who keeps the chatbot up to date?", a: "You can update what the bot knows, such as a new price or new opening hours, without touching code. If you would rather not do it, ask us." },
        { q: "What does the bot do when it cannot answer a question?", a: "It answers from your information. For a complaint, a custom quote or anything sensitive, it says so and hands the conversation to a person instead of making something up." },
        { q: "When is a self-serve platform the better choice?", a: "If you want full control, enjoy configuring bots yourself, or want to test an idea cheaply first. If you would rather not spend your own time building and maintaining it, BrightLoop may fit better." },
      ],
      cta: "Send us your prices and FAQ and we'll tell you what a bot would look like for you, with a fixed quote. Use the contact form or the WhatsApp button.",
      links: [{ label: "AI Chatbots", path: "/services/ai-chatbots" }, { label: "Pricing", path: "/pricing" }, { label: "FAQ", path: "/faq" }, { label: "BrightLoop vs ManyChat", path: "/compare/manychat" }, { label: "BrightLoop vs Tidio", path: "/compare/tidio" }],
      footerNote: FOOTER_NOTE.en,
    },
    de: {
      h1: "BrightLoop vs. ChatBot.com: fertig gebauter Chatbot oder Selbstbedienungs-Plattform?",
      meta: "ChatBot.com ist eine Plattform zum Selbermachen. BrightLoop baut und übergibt Ihren Chatbot zum Festpreis. Sehen Sie, was zu Ihnen passt.",
      sections: [
        { lead: "Kurzfassung.", text: "ChatBot.com ist eine Selbstbedienungs-Plattform: Sie melden sich an, bauen die Gespräche selbst und pflegen den Bot weiter, meist im laufenden Tarif. BrightLoop ist das Gegenmodell: Wir bauen den Bot für Sie, auf Ihren echten Preisen, Ihrer Speisekarte oder FAQ, und übergeben ihn als etwas, das Ihnen gehört, zum Festpreis." },
        { lead: "Wer den Bot baut und pflegt.", text: "Bei einer Plattform sind Sie das. Sie legen die Abläufe fest, schreiben die Antworten, testen sie und passen sie an, wenn sich etwas ändert. Das funktioniert gut, wenn Sie Spaß daran und Zeit haben. Bei BrightLoop schreiben und testen wir die Antworten an den echten Fragen Ihrer Kunden, verbinden den Bot mit Website, WhatsApp oder Instagram und schalten ihn scharf. Sein Wissen, etwa einen neuen Preis oder neue Öffnungszeiten, können Sie danach ohne Code ändern." },
        { lead: "Wie Sie bezahlen.", text: "Eine Plattform ist meist ein Abo, das läuft, solange Sie sie nutzen. BrightLoop ist ein Festpreis-Projekt, schriftlich angeboten vor dem Start. Dazu kommt eine kleine Nutzungsgebühr nach Nachrichtenmenge, die wir vorab mit Ihnen abschätzen. Domain- und Hostingkosten fallen an, wo relevant." },
        { lead: "Bei komplizierten Fragen.", text: "Unsere Bots antworten aus Ihren Informationen und sagen bei Beschwerden, individuellen Angeboten oder Heiklem, dass sie das nicht beantworten können, und übergeben an einen Menschen, statt etwas zu erfinden." },
        { lead: "Wann ChatBot.com besser passen kann.", text: "Wenn Sie volle Kontrolle wollen, gern selbst konfigurieren oder eine Idee günstig testen möchten, kann eine Selbstbedienungs-Plattform passen." },
        { lead: "Wann BrightLoop besser passen kann.", text: "Wenn Sie Ihre Zeit nicht in Bau und Pflege des Bots stecken wollen, ihn auf Ihren echten Geschäftsinformationen aufgebaut haben möchten und einen Festpreis dem Abo vorziehen." },
      ],
      table: {
        columns: ["ChatBot.com", "BrightLoop"],
        rows: [
          { label: "Wer es baut", values: ["Sie, mit deren Flow-Editor", "Wir bauen es für Sie"] },
          { label: "Wie Sie bezahlen", values: ["Laufendes Abo, solange Sie es nutzen", "Festpreis, schriftlich vor dem Start"] },
          { label: "Aktuell halten", values: ["Ihre Aufgabe", "Sie können es selbst ändern, oder wir übernehmen es"] },
          { label: "Schwierige oder heikle Fragen", values: ["Hängt von Ihren eigenen Abläufen ab", "Übergabe an einen Menschen, von Anfang an so gebaut"] },
          { label: "Am besten für", values: ["Volle Kontrolle, Freude am Konfigurieren", "Wer es einfach erledigt haben will, auf Basis echter Geschäftsdaten"] },
        ],
      },
      objections: [
        { q: "Ein Abo ist pro Monat günstiger.", a: "Anfangs oft schon. Aber es läuft, solange Sie es nutzen, dazu Ihre eigene Zeit für Abläufe und Pflege. Bei BrightLoop zahlen Sie einen Festpreis, der vor dem Start schriftlich feststeht, ohne laufende Plattformgebühr von uns. Domain- und Hostingkosten fallen in beiden Fällen an, wo relevant." },
        { q: "Was, wenn ich später etwas ändern muss?", a: "Sie können das Wissen des Bots selbst ändern — einen neuen Preis, neue Öffnungszeiten, eine neue FAQ-Antwort — ohne Code. Wenn Sie das lieber abgeben möchten, übernehmen wir es." },
      ],
      lastUpdated: "2026-12-15",
      faq: [
        { q: "Was ist der Hauptunterschied zwischen BrightLoop und ChatBot.com?", a: "ChatBot.com ist eine Self-Service-Chatbot-Plattform: Sie bauen und pflegen den Bot selbst. BrightLoop baut den Bot für Sie, auf Basis Ihrer echten Preise, Speisekarte oder FAQ, und übergibt ihn zum Festpreis." },
        { q: "Zahle ich bei BrightLoop ein Abo?", a: "Ein Abo ist nicht nötig. BrightLoop ist ein Festpreisprojekt, das wir vor Projektstart schriftlich anbieten. Für den Bot fällt eine geringe nutzungsabhängige Gebühr nach Nachrichtenmenge an, die wir vorab gemeinsam mit Ihnen schätzen. Die monatliche Betreuung ist ein separates, optionales Abonnement ab 49 $ im Monat. Domain- und Hosting-Kosten kommen hinzu, wo sie relevant sind." },
        { q: "Wer hält den Chatbot aktuell?", a: "Sie können das Wissen des Bots, etwa einen neuen Preis oder neue Öffnungszeiten, ohne Code selbst ändern. Wenn Sie das lieber abgeben möchten, übernehmen wir es auf Anfrage." },
        { q: "Was macht der Bot, wenn er eine Frage nicht beantworten kann?", a: "Er antwortet auf Basis Ihrer Informationen. Bei einer Beschwerde, einem individuellen Angebot oder allem Sensiblen sagt er das offen und übergibt an eine Person, statt etwas zu erfinden." },
        { q: "Wann ist eine Self-Service-Plattform die bessere Wahl?", a: "Wenn Sie volle Kontrolle möchten, gern selbst Bots konfigurieren oder eine Idee zunächst günstig testen wollen. Wenn Sie Ihre Zeit nicht in Aufbau und Pflege stecken möchten, passt BrightLoop womöglich besser." },
      ],
      cta: "Schicken Sie uns Ihre Preise und FAQ, und wir sagen Ihnen, wie ein Bot für Sie aussähe, mit Festpreis-Angebot. Über das Kontaktformular oder den WhatsApp-Button.",
      links: [{ label: "KI-Chatbots", path: "/services/ai-chatbots" }, { label: "Preise", path: "/pricing" }, { label: "FAQ", path: "/faq" }, { label: "BrightLoop vs. ManyChat", path: "/compare/manychat" }, { label: "BrightLoop vs. Tidio", path: "/compare/tidio" }],
      footerNote: FOOTER_NOTE.de,
    },
    az: {
      h1: "BrightLoop və ChatBot.com: sizin üçün qurulan chatbot, yoxsa özünüz qurduğunuz platforma?",
      meta: "ChatBot.com özünüz qurduğunuz platformadır. BrightLoop chatbotunuzu sabit qiymətlə qurub təhvil verir. Hansının uyğun olduğuna baxın.",
      sections: [
        { lead: "Qısa cavab.", text: "ChatBot.com özünəxidmət chatbot platformasıdır: qeydiyyatdan keçir, söhbətləri özünüz qurur və botu özünüz saxlayırsınız, adətən təkrarlanan tarif ilə. BrightLoop əks modeldir: botu sizin üçün real qiymət, menyu və ya FAQ-ınız əsasında qurub, sizə məxsus olacaq şəkildə, sabit qiymətlə təhvil veririk." },
        { lead: "Botu kim qurur və saxlayır.", text: "Platformada bu sizsiniz. Axınları siz müəyyənləşdirir, cavabları yazır, test edir və nəsə dəyişəndə düzəldirsiniz. Bu, bunu sevirsinizsə və vaxtınız varsa yaxşı işləyir. BrightLoop-da cavabları müştərilərinizin verə biləcəyi real suallar üzərində biz yazıb test edirik, botu saytınıza, WhatsApp və ya Instagram-a qoşub işə salırıq. Sonradan yeni qiymət və ya yeni iş saatı kimi biliyini kodsuz yeniləyə bilərsiniz." },
        { lead: "Necə ödəyirsiniz.", text: "Platforma adətən istifadə etdiyiniz müddətcə davam edən abunəlikdir. BrightLoop başlamazdan əvvəl yazılı qiymətləndirilən sabit qiymətli layihədir. Botun mesaj sayına görə kiçik istifadə haqqı da var, bunu əvvəlcədən sizinlə hesablayırıq. Domen və hosting xərcləri lazım olan yerdə tətbiq olunur." },
        { lead: "Mürəkkəb suallarda.", text: "Botlarımız sizin məlumatınızdan cavab verir; şikayət, fərdi təklif və ya həssas sual gələndə cavablaya bilmədiyini deyir və uydurmaq əvəzinə insana ötürür." },
        { lead: "ChatBot.com nə vaxt daha yaxşı seçim ola bilər.", text: "Tam nəzarət istəyirsinizsə, botları özünüz konfiqurasiya etməyi sevirsinizsə və ya ideyanı ucuz sınamaq istəyirsinizsə, özünəxidmət platforma uyğun ola bilər." },
        { lead: "BrightLoop nə vaxt daha yaxşı seçim ola bilər.", text: "Vaxtınızı botu qurmağa və saxlamağa sərf etmək istəmirsinizsə, onun real biznes məlumatınız əsasında qurulmasını və abunəlik yerinə sabit qiyməti üstün tutursunuzsa." },
      ],
      table: {
        columns: ["ChatBot.com", "BrightLoop"],
        rows: [
          { label: "Kim qurur", values: ["Siz, onların flow redaktoru ilə", "Sizin üçün biz qururuq"] },
          { label: "Necə ödəyirsiniz", values: ["İstifadə etdiyiniz müddətcə davam edən abunəlik", "Başlamazdan əvvəl yazılı sabit qiymət"] },
          { label: "Aktual saxlamaq", values: ["Sizin işiniz", "Özünüz dəyişə bilərsiniz, ya da biz edərik"] },
          { label: "Çətin və ya həssas suallar", values: ["Öz qurduğunuz axından asılıdır", "Əvvəlcədən belə qurulub: insana ötürülür"] },
          { label: "Kimə uyğundur", values: ["Tam nəzarət, alətləri özü qurmağı sevən", "Hazır istəyən, real biznes məlumatı əsasında"] },
        ],
      },
      objections: [
        { q: "Abunə aylıq daha ucuzdur.", a: "Əvvəlcə çox vaxt elədir. Amma istifadə etdiyiniz müddətcə davam edir, üstəlik öz vaxtınızı da axın qurmağa və saxlamağa sərf edirsiniz. BrightLoop bizdən davamlı platforma haqqı olmadan, başlamazdan əvvəl yazılı sabit qiymətdir. Domen və hosting xərcləri hər iki halda lazım olan yerdə tətbiq olunur." },
        { q: "Sonra nəyisə dəyişməli olsam?", a: "Botun biliyini — yeni qiymət, yeni iş saatı, yeni FAQ cavabı — kodsuz özünüz dəyişə bilərsiniz. İstəməsəniz, bunu bizdən xahiş edə bilərsiniz." },
      ],
      lastUpdated: "2026-12-15",
      faq: [
        { q: "BrightLoop ilə ChatBot.com arasında əsas fərq nədir?", a: "ChatBot.com özünəxidmət çatbot platformasıdır: botu özünüz qurur və idarə edirsiniz. BrightLoop botu sizin real qiymətləriniz, menyunuz və ya FAQ-nız əsasında sizin üçün qurur və sabit qiymətə təhvil verir." },
        { q: "BrightLoop-da abunə ödəyirəm?", a: "Abunə məcburi deyil. BrightLoop sabit qiymətli layihədir, başlamazdan əvvəl yazılı təklif verilir. Botun mesaj sayına görə kiçik istifadə xərci var, bunu əvvəlcədən sizinlə birlikdə qiymətləndiririk. Aylıq baxış $49/aydan başlayan ayrıca və könüllü abunəlikdir. Lazım olduqda domen və hosting xərcləri əlavə olunur." },
        { q: "Çatbotu kim aktual saxlayır?", a: "Botun biliklərini, məsələn yeni qiymət və ya yeni iş saatlarını, koda toxunmadan özünüz yeniləyə bilərsiniz. İstəməsəniz, bunu bizdən xahiş edə bilərsiniz." },
        { q: "Bot cavab verə bilmədikdə nə edir?", a: "Sizin məlumatınız əsasında cavab verir. Şikayət, fərdi təklif və ya həssas mövzuda bunu açıq deyir və uydurmaq əvəzinə söhbəti insana ötürür." },
        { q: "Özünəxidmət platforma nə vaxt daha yaxşı seçimdir?", a: "Tam nəzarət istəyirsinizsə, botları özünüz qurmağı sevirsinizsə və ya ideyanı əvvəlcə ucuz yoxlamaq istəyirsinizsə. Botun qurulmasına və idarəsinə vaxt ayırmaq istəmirsinizsə, BrightLoop daha uyğun ola bilər." },
      ],
      cta: "Qiymətlərinizi və FAQ-ınızı göndərin, sizin üçün botun necə görünəcəyini sabit qiymət təklifi ilə deyək. Əlaqə formu və ya WhatsApp düyməsi ilə.",
      links: [{ label: "AI chatbotlar", path: "/services/ai-chatbots" }, { label: "Qiymətlər", path: "/pricing" }, { label: "FAQ", path: "/faq" }, { label: "BrightLoop və ManyChat", path: "/compare/manychat" }, { label: "BrightLoop və Tidio", path: "/compare/tidio" }],
      footerNote: FOOTER_NOTE.az,
    },
  },
  manychat: {
    en: {
      h1: "BrightLoop vs ManyChat: built for you or built by you?",
      meta: "ManyChat is a tool for building chat automation yourself. BrightLoop builds your chatbot for you at a fixed price. Compare the two approaches.",
      sections: [
        { lead: "The short version.", text: "ManyChat is a self-serve tool for building chat automation, popular for social messaging. You build the flows and manage them yourself. BrightLoop builds the chatbot for you, trained on your real prices, menu or FAQ, and hands it over for a fixed price." },
        { lead: "Where the bot lives.", text: "Our chatbots run on your website, on WhatsApp and on Instagram DMs, all answering from the same source so a customer gets the same answer whichever way they reach you." },
        { lead: "Setup.", text: "With a self-serve tool you start from a blank canvas and templates. With BrightLoop, setup takes about a week for a typical bot: we take your actual prices, menu or service list, test the answers on real questions, connect your channels and switch it on." },
        { lead: "Handover and ownership.", text: "We hand the bot over as something you own, for a fixed price instead of a recurring subscription. A usage fee based on message volume applies to AI chatbots, estimated with you before we start." },
        { lead: "Leads and bookings.", text: "Every lead or booking the bot collects is logged, not left in a DM thread you'll scroll past." },
        { lead: "When ManyChat may be the better choice.", text: "If you want to build and tweak your own flows and have the time to maintain them, a self-serve tool gives you hands-on control." },
        { lead: "When BrightLoop may be the better choice.", text: "If you'd rather hand the building to someone else, want the bot grounded in your real business information, and want a fixed price." },
      ],
      table: {
        columns: ["ManyChat", "BrightLoop"],
        rows: [
          { label: "Who builds it", values: ["You, with their flow builder", "We build it for you"] },
          { label: "Where it runs", values: ["Mainly social messaging channels", "Website, WhatsApp and Instagram DMs, one source"] },
          { label: "Setup time", values: ["Starts from a blank canvas and templates", "About a week for a typical bot"] },
          { label: "How you pay", values: ["Recurring subscription", "Fixed price, plus a usage fee estimated up front"] },
          { label: "Leads and bookings", values: ["Depends on your own setup", "Logged, not left in a DM thread"] },
        ],
      },
      objections: [
        { q: "I already use ManyChat for social messaging.", a: "That's fine. You can keep ManyChat for social DMs and add a BrightLoop bot for your website. You would then keep your answers up to date in two places." },
        { q: "A self-serve tool lets me tweak things myself.", a: "Fair, if you have the time and enjoy it — that's a real reason to pick ManyChat. If you'd rather hand the building over and want a fixed price instead of a subscription, that's where we fit." },
      ],
      lastUpdated: "2026-12-15",
      faq: [
        { q: "What is the main difference between BrightLoop and ManyChat?", a: "ManyChat is a self-serve tool for building chat automation, popular for social messaging. You build and manage the flows yourself. BrightLoop builds the chatbot for you, trained on your real prices, menu or FAQ, and hands it over for a fixed price." },
        { q: "Where does the BrightLoop chatbot work?", a: "On your website, on WhatsApp and on Instagram DMs, all answering from the same source, so a customer gets the same answer whichever way they reach you." },
        { q: "How long does setup take?", a: "About a week for a typical bot. We take your actual prices, menu or service list, test the answers on real questions, connect your channels and switch it on." },
        { q: "Do I own the bot, and is there a subscription?", a: "We hand the bot over as something you own, for a fixed price instead of a recurring subscription. A usage fee based on message volume applies to AI chatbots, estimated with you before we start." },
        { q: "What happens to leads and bookings?", a: "Every lead or booking the bot collects is logged, instead of being left in a DM thread you will scroll past." },
        { q: "When is ManyChat the better choice?", a: "If you want to build and tweak your own flows and have time to maintain them, a self-serve tool gives you hands-on control. If you would rather hand the building to someone else and want a fixed price, BrightLoop may fit better." },
      ],
      cta: "Tell us where your customers message you most (website, WhatsApp or Instagram) and what they ask. We'll reply with a fixed quote.",
      links: [{ label: "AI Chatbots", path: "/services/ai-chatbots" }, { label: "Pricing", path: "/pricing" }, { label: "Business Automation", path: "/services/automation" }, { label: "BrightLoop vs ChatBot.com", path: "/compare/chatbot-com" }, { label: "BrightLoop vs Tidio", path: "/compare/tidio" }],
      footerNote: FOOTER_NOTE.en,
    },
    de: {
      title: "ManyChat Alternative auf Deutsch — BrightLoop",
      h1: "ManyChat-Alternative auf Deutsch: für Sie gebaut",
      meta: "Die ManyChat-Alternative für kleine Betriebe: Wir bauen den Chatbot für Sie, zum Einmalpreis von 230 $.",
      sections: [
        { lead: "Sie suchen eine ManyChat Alternative auf Deutsch, bei der Sie nichts selbst bauen müssen?", text: "BrightLoop richtet den Chatbot für Sie ein, auf Basis Ihrer Preise, Ihrer Speisekarte oder Ihrer FAQ. Die Einrichtung kostet einmalig 230 $; die Nutzungsgebühr kommt separat, und wir schätzen sie vor dem Start gemeinsam mit Ihnen." },
        { lead: "Kurzfassung.", text: "ManyChat ist ein Selbstbedienungs-Werkzeug für Chat-Automatisierung, beliebt für Social-Messaging. Sie bauen und verwalten die Abläufe selbst. BrightLoop baut den Chatbot für Sie, trainiert auf Ihren echten Preisen, Ihrer Speisekarte oder FAQ, und übergibt ihn zum Festpreis." },
        { lead: "Wo der Bot läuft.", text: "Unsere Chatbots laufen auf Ihrer Website, in WhatsApp und in Instagram-DMs, alle aus derselben Quelle, sodass Kunden auf jedem Weg dieselbe Antwort bekommen." },
        { lead: "Einrichtung.", text: "Bei einem Selbstbedienungs-Werkzeug starten Sie mit leerer Fläche und Vorlagen. Bei BrightLoop dauert die Einrichtung eines typischen Bots etwa eine Woche: Wir nehmen Ihre tatsächlichen Preise, Speisekarte oder Leistungsliste, testen die Antworten an echten Fragen, verbinden Ihre Kanäle und schalten ihn scharf." },
        { lead: "Übergabe und Eigentum.", text: "Wir übergeben den Bot als etwas, das Ihnen gehört, zum Festpreis statt im laufenden Abo. Für KI-Chatbots fällt eine Nutzungsgebühr nach Nachrichtenmenge an, die wir vor dem Start abschätzen." },
        { lead: "Leads und Buchungen.", text: "Jeder Lead und jede Buchung, die der Bot sammelt, wird protokolliert, statt in einem DM-Verlauf zu verschwinden." },
        { lead: "Wann ManyChat besser passen kann.", text: "Wenn Sie Abläufe selbst bauen und anpassen wollen und Zeit zur Pflege haben, gibt Ihnen ein Selbstbedienungs-Werkzeug direkte Kontrolle." },
        { lead: "Wann BrightLoop besser passen kann.", text: "Wenn Sie das Bauen abgeben möchten, den Bot auf Ihren echten Geschäftsinformationen aufbauen lassen wollen und einen Festpreis bevorzugen." },
      ],
      table: {
        columns: ["ManyChat", "BrightLoop"],
        rows: [
          { label: "Wer es baut", values: ["Sie, mit deren Flow-Builder", "Wir bauen es für Sie"] },
          { label: "Wo es läuft", values: ["Vor allem soziale Messaging-Kanäle", "Website, WhatsApp und Instagram-DMs, eine Quelle"] },
          { label: "Einrichtungszeit", values: ["Start mit leerer Fläche und Vorlagen", "Etwa eine Woche für einen typischen Bot"] },
          { label: "Wie Sie bezahlen", values: ["Laufendes Abo", "Festpreis, plus vorab geschätzte Nutzungsgebühr"] },
          { label: "Leads und Buchungen", values: ["Je nach Ihrer eigenen Einrichtung", "Protokolliert, nicht im DM-Verlauf verloren"] },
        ],
      },
      objections: [
        { q: "Ich nutze ManyChat bereits für Social-Messaging.", a: "Kein Problem: Sie können ManyChat für Social-DMs behalten und einen BrightLoop-Bot für die Website ergänzen. Dann pflegen Sie die Antworten allerdings an zwei Stellen." },
        { q: "Mit einem Selbstbedienungs-Werkzeug kann ich selbst anpassen.", a: "Fair, wenn Sie die Zeit und Lust dazu haben — das ist ein echter Grund für ManyChat. Wenn Sie das Bauen lieber abgeben und einen Festpreis statt Abo möchten, passt BrightLoop besser." },
      ],
      lastUpdated: "2026-12-15",
      faq: [
        { q: "Was ist der Hauptunterschied zwischen BrightLoop und ManyChat?", a: "ManyChat ist ein Self-Service-Tool zum Aufbau von Chat-Automatisierung, beliebt für Social-Media-Messaging. Sie bauen und verwalten die Abläufe selbst. BrightLoop baut den Chatbot für Sie, auf Basis Ihrer echten Preise, Speisekarte oder FAQ, und übergibt ihn zum Festpreis." },
        { q: "Wo funktioniert der BrightLoop-Chatbot?", a: "Auf Ihrer Website, über WhatsApp und in Instagram-DMs. Alle antworten aus derselben Quelle, Kunden erhalten also überall dieselbe Antwort." },
        { q: "Wie lange dauert die Einrichtung?", a: "Bei einem typischen Bot etwa eine Woche. Wir nehmen Ihre tatsächlichen Preise, Speisekarte oder Leistungsliste, testen die Antworten an echten Fragen, verbinden Ihre Kanäle und schalten den Bot frei." },
        { q: "Gehört mir der Bot, und gibt es ein Abo?", a: "Wir übergeben den Bot als etwas, das Ihnen gehört, zum Festpreis statt im wiederkehrenden Abo. Bei KI-Chatbots fällt eine nutzungsabhängige Gebühr nach Nachrichtenmenge an, die wir vor Projektstart mit Ihnen schätzen." },
        { q: "Was passiert mit Anfragen und Buchungen?", a: "Jede Anfrage und jede Buchung, die der Bot erfasst, wird protokolliert, statt in einem DM-Verlauf unterzugehen." },
        { q: "Wann ist ManyChat die bessere Wahl?", a: "Wenn Sie Ihre Abläufe selbst bauen und anpassen möchten und Zeit für die Pflege haben, bietet ein Self-Service-Tool direkte Kontrolle. Wenn Sie den Aufbau lieber abgeben und einen Festpreis möchten, passt BrightLoop womöglich besser." },
      ],
      cta: "Sagen Sie uns, wo Ihre Kunden Sie am häufigsten anschreiben (Website, WhatsApp oder Instagram) und was sie fragen. Wir melden uns mit einem Festpreis-Angebot.",
      links: [{ label: "KI-Chatbots", path: "/services/ai-chatbots" }, { label: "Preise", path: "/pricing" }, { label: "Geschäftsautomatisierung", path: "/services/automation" }, { label: "BrightLoop vs. ChatBot.com", path: "/compare/chatbot-com" }, { label: "BrightLoop vs. Tidio", path: "/compare/tidio" }],
      footerNote: FOOTER_NOTE.de,
    },
    az: {
      h1: "BrightLoop və ManyChat: sizin üçün qurulan, yoxsa sizin qurduğunuz?",
      meta: "ManyChat çat avtomatlaşdırmasını özünüz qurduğunuz alətdir. BrightLoop chatbotunuzu sizin üçün sabit qiymətlə qurur. İki yanaşmanı müqayisə edin.",
      sections: [
        { lead: "Qısa cavab.", text: "ManyChat çat avtomatlaşdırması qurmaq üçün özünəxidmət alətdir, sosial mesajlaşmada populyardır. Axınları özünüz qurur və idarə edirsiniz. BrightLoop chatbotu sizin üçün, real qiymət, menyu və ya FAQ-ınız əsasında qurur və sabit qiymətlə təhvil verir." },
        { lead: "Bot harada işləyir.", text: "Chatbotlarımız saytınızda, WhatsApp-da və Instagram DM-də işləyir, hamısı eyni mənbədən cavab verir, müştəri hansı kanaldan yazsa eyni cavabı alır." },
        { lead: "Qurulma.", text: "Özünəxidmət alətdə boş səhifə və şablonlarla başlayırsınız. BrightLoop-da tipik botun qurulması təxminən bir həftə çəkir: real qiymət, menyu və ya xidmət siyahınızı götürür, cavabları real suallarda test edir, kanallarınıza qoşur və işə salırıq." },
        { lead: "Təhvil və mülkiyyət.", text: "Botu sizə məxsus olacaq şəkildə, aylıq abunəlik yox, sabit qiymətlə təhvil veririk. AI chatbotlar üçün mesaj həcminə görə istifadə haqqı var, başlamazdan əvvəl sizinlə hesablayırıq." },
        { lead: "Müraciət və rezervasiyalar.", text: "Botun topladığı hər müraciət və ya rezervasiya qeydə alınır, baxmadığınız DM yazışmasında itmir." },
        { lead: "ManyChat nə vaxt daha yaxşı seçim ola bilər.", text: "Axınları özünüz qurub dəyişmək istəyirsinizsə və saxlamağa vaxtınız varsa, özünəxidmət alət sizə birbaşa nəzarət verir." },
        { lead: "BrightLoop nə vaxt daha yaxşı seçim ola bilər.", text: "Qurmağı başqasına verməyi, botun real biznes məlumatınıza əsaslanmasını və sabit qiyməti istəyirsinizsə." },
      ],
      table: {
        columns: ["ManyChat", "BrightLoop"],
        rows: [
          { label: "Kim qurur", values: ["Siz, onların flow builder-i ilə", "Sizin üçün biz qururuq"] },
          { label: "Harada işləyir", values: ["Əsasən sosial mesajlaşma kanalları", "Sayt, WhatsApp və Instagram DM, bir mənbədən"] },
          { label: "Qurulma müddəti", values: ["Boş səhifə və şablonlarla başlanır", "Tipik bot üçün təxminən bir həftə"] },
          { label: "Necə ödəyirsiniz", values: ["Davam edən abunəlik", "Sabit qiymət, üstəlik əvvəlcədən hesablanan istifadə haqqı"] },
          { label: "Müraciət və rezervasiyalar", values: ["Öz quraşdırmanızdan asılıdır", "Qeydə alınır, DM-də itmir"] },
        ],
      },
      objections: [
        { q: "Sosial mesajlaşma üçün artıq ManyChat istifadə edirəm.", a: "Problem deyil: sosial mesajlar üçün ManyChat-i saxlayıb sayt üçün BrightLoop botu əlavə edə bilərsiniz. Amma bu halda cavabları iki yerdə yeniləməli olacaqsınız." },
        { q: "Özünəxidmət alət özüm dəyişmək imkanı verir.", a: "Vaxtınız və həvəsiniz varsa haqlısınız — bu, ManyChat seçmək üçün real səbəbdir. Qurmağı həvalə etmək və abunəlik əvəzinə sabit qiymət istəyirsinizsə, burada uyğun gəlirik." },
      ],
      lastUpdated: "2026-12-15",
      faq: [
        { q: "BrightLoop ilə ManyChat arasında əsas fərq nədir?", a: "ManyChat söhbət avtomatlaşdırması qurmaq üçün özünəxidmət vasitədir, sosial şəbəkə mesajlaşmasında populyardır. Axınları özünüz qurur və idarə edirsiniz. BrightLoop çatbotu sizin real qiymətləriniz, menyunuz və ya FAQ-nız əsasında sizin üçün qurur və sabit qiymətə təhvil verir." },
        { q: "BrightLoop çatbotu harada işləyir?", a: "Saytınızda, WhatsApp-da və Instagram DM-lərində. Hamısı eyni mənbədən cavab verir, ona görə müştəri hansı yolla yazsa, eyni cavabı alır." },
        { q: "Qurulma nə qədər çəkir?", a: "Tipik bot üçün təxminən bir həftə. Real qiymətlərinizi, menyunuzu və ya xidmət siyahınızı götürür, cavabları real suallarla yoxlayır, kanalları qoşur və botu işə salırıq." },
        { q: "Bot mənim olur, abunə var?", a: "Botu sizin sahib olduğunuz məhsul kimi təhvil veririk, təkrarlanan abunə əvəzinə sabit qiymətə. Süni intellektli çatbotlara mesaj sayına görə istifadə haqqı tətbiq olunur, bunu başlamazdan əvvəl sizinlə birlikdə qiymətləndiririk." },
        { q: "Müraciətlər və rezervasiyalar necə olur?", a: "Bot topladığı hər müraciət və ya rezervasiya qeydə alınır, DM yazışmasında itib getmir." },
        { q: "ManyChat nə vaxt daha yaxşı seçimdir?", a: "Axınları özünüz qurub dəyişmək istəyirsinizsə və onları idarə etməyə vaxtınız varsa, özünəxidmət vasitə sizə birbaşa nəzarət verir. Qurulmanı kiməsə həvalə etmək və sabit qiymət istəyirsinizsə, BrightLoop daha uyğun ola bilər." },
      ],
      cta: "Müştərilərinizin sizə ən çox harada yazdığını (sayt, WhatsApp və ya Instagram) və nə soruşduqlarını deyin. Sabit qiymət təklifi ilə cavab verək.",
      links: [{ label: "AI chatbotlar", path: "/services/ai-chatbots" }, { label: "Qiymətlər", path: "/pricing" }, { label: "Biznes avtomatlaşdırması", path: "/services/automation" }, { label: "BrightLoop və ChatBot.com", path: "/compare/chatbot-com" }, { label: "BrightLoop və Tidio", path: "/compare/tidio" }],
      footerNote: FOOTER_NOTE.az,
    },
  },
  tidio: {
    en: {
      h1: "BrightLoop vs Tidio: a chatbot built for you, or one you build yourself?",
      meta: "Tidio is a self-serve platform. BrightLoop builds and hands over your chatbot for a fixed price. See which fits your business.",
      sections: [
        { lead: "The short version.", text: "Tidio is a self-serve platform: you subscribe, set up the chat widget, build the flows and keep the answers current yourself, and the price follows your conversation volume. BrightLoop builds the chatbot for you at a fixed price, trained on your own prices, hours and FAQ." },
        { lead: "What Tidio does well.", text: "A usable free plan and a 7-day trial on paid plans; live chat, a shared inbox and an AI agent in one product, with native Shopify actions on Growth; and templates, so you don't start from a blank page. If someone on your team will own the tool, it's a solid choice." },
        { lead: "Where costs can surprise you.", text: "Price follows volume, so plans are sized by monthly conversations and a busy month can push you up a tier. Add-ons add up (Flows, Help Center, Voice and removing Tidio branding are all separate). And your own time writing, testing and keeping answers current is real work. We have costs too: a usage fee based on messages handled, estimated with you before you commit, and optional monthly care from $49/month." },
        { lead: "What happens with complicated questions.", text: "In both cases the bot should hand over to a person. We design and test that path during the build." },
        { lead: "When Tidio may be the better choice.", list: ["You want to start today on a free plan and tune it yourself.", "You run a Shopify store and want native store actions.", "A shared team inbox is the main thing you need."] },
        { lead: "When BrightLoop may be the better choice.", list: ["You'd rather not learn or maintain a platform.", "You want a one-time setup price instead of volume-based billing.", "You want the bot trained on your own prices, menu or services and checked before launch."] },
      ],
      table: {
        columns: ["Tidio", "BrightLoop"],
        rows: [
          { label: "Who builds it", values: ["You, with templates and the Flows editor", "We build it for you"] },
          { label: "Price model", values: ["Subscription by conversation volume: Free; Starter $33/mo; Growth from $63/mo; Plus from $300/mo plus usage", "One-time setup: $230 for a standalone chatbot; Growth package $1,350 for a full site, chatbot and automations"] },
          { label: "Free option", values: ["Free plan: 50 human conversations/month, plus a one-time 50 AI conversations", "No free plan"] },
          { label: "Branding", values: ["\"No Tidio branding\" is a paid add-on ($20/mo)", "Your own branding, no BrightLoop badge"] },
          { label: "Best for", values: ["Configuring it yourself, Shopify stores, a low starting price", "Want it handled, built on your real business info"] },
        ],
      },
      objections: [
        { q: "Tidio is cheaper.", a: "Per month, usually yes, especially on the free or Starter plan. Compare the total: subscription plus add-ons plus the hours you spend on setup and upkeep. For a very small business with time to spare, Tidio's entry price is hard to beat." },
        { q: "What do I own if I leave?", a: "With BrightLoop the bot is handed over as something you own outright: your content, your flows and your accounts. On Tidio you rent a platform: if you stop paying, the setup stops with it." },
        { q: "What if the bot cannot answer?", a: "In both cases it should hand over to a person. We design and test that path during the build." },
        { q: "Do I need a custom bot at all?", a: "Maybe not. If you get only a few messages a week, a clear FAQ page may be enough." },
      ],
      lastUpdated: "2026-12-15",
      faq: [
        { q: "Is BrightLoop a Tidio competitor?", a: "Partly. Tidio is software you subscribe to; we build and set up the chatbot for you. The closer comparison is do-it-yourself vs. have-it-built." },
        { q: "How much does Tidio cost in 2026?", a: "Per its pricing page (checked 2026-12-15): Free; Starter $33/mo; Growth from $63/mo; Plus from $300/mo plus usage; Premium by quote. Annual billing gives two months free on Starter and Growth." },
        { q: "Does Tidio have a free plan?", a: "Yes: 50 human conversations a month and a one-time quota of 50 AI conversations." },
        { q: "Can Tidio answer with AI?", a: "Yes, through Lyro, counted in the plan's conversation quota." },
        { q: "How much does a BrightLoop chatbot cost?", a: "$230 one-time setup, plus a usage fee based on messages handled. A website with chatbot and automations is from $1,350." },
        { q: "Can I use both?", a: "Yes. You can combine a live-chat tool for your team with a purpose-built bot on your website." },
        { q: "What happens if I outgrow Tidio?", a: "Above 1,000 conversations a month you need the Plus plan, sold through Tidio's sales team." },
      ],
      cta: "Not sure which fits? Tell us your monthly message volume and we'll say honestly whether you need us.",
      links: [{ label: "AI Chatbots", path: "/services/ai-chatbots" }, { label: "Pricing", path: "/pricing" }, { label: "FAQ", path: "/faq" }, { label: "Chatbot ROI guide", path: "/blog/chatbot-roi-guide" }, { label: "BrightLoop vs ChatBot.com", path: "/compare/chatbot-com" }, { label: "BrightLoop vs ManyChat", path: "/compare/manychat" }],
      footerNote: FOOTER_NOTE.en,
    },
    de: {
      h1: "BrightLoop vs. Tidio: ein Chatbot für Sie gebaut oder selbst gebaut?",
      meta: "Tidio ist eine Selbstbedienungs-Plattform. BrightLoop baut und übergibt Ihren Chatbot zum Festpreis. Sehen Sie, was zu Ihnen passt.",
      sections: [
        { lead: "Kurzfassung.", text: "Tidio ist eine Selbstbedienungs-Plattform: Sie abonnieren, richten das Chat-Widget ein, bauen die Flows und halten die Antworten selbst aktuell, und der Preis folgt Ihrem Gesprächsvolumen. BrightLoop baut den Chatbot für Sie zum festen Preis, trainiert auf Ihre eigenen Preise, Öffnungszeiten und FAQ." },
        { lead: "Was Tidio gut kann.", text: "Ein brauchbarer Free-Plan und 7 Tage Testzeit bei bezahlten Plänen; Live-Chat, gemeinsamer Posteingang und KI-Agent in einem Produkt, mit nativen Shopify-Aktionen im Growth-Plan; und Vorlagen, damit Sie nicht bei null anfangen. Wenn jemand in Ihrem Team das Tool betreut, ist es eine solide Wahl." },
        { lead: "Wo Kosten überraschen können.", text: "Der Preis folgt dem Volumen, Pläne richten sich nach Gesprächen pro Monat, und ein starker Monat kann Sie in eine höhere Stufe drücken. Add-ons summieren sich (Flows, Help Center, Voice und „kein Tidio-Branding\" sind getrennte Posten). Und Ihre eigene Zeit für Antworten schreiben, testen und aktuell halten ist echte Arbeit. Auch bei uns fallen Kosten an: eine Nutzungsgebühr nach bearbeiteten Nachrichten, die wir vorab mit Ihnen schätzen, und optionale monatliche Betreuung ab 49 $ im Monat." },
        { lead: "Bei komplizierten Fragen.", text: "In beiden Fällen sollte der Bot an einen Menschen übergeben. Diesen Weg gestalten und testen wir beim Bau." },
        { lead: "Wann Tidio die bessere Wahl sein kann.", list: ["Sie wollen heute im Free-Plan starten und selbst feinjustieren.", "Sie betreiben einen Shopify-Shop und wollen native Shop-Aktionen.", "Ein gemeinsamer Team-Posteingang ist Ihnen am wichtigsten."] },
        { lead: "Wann BrightLoop die bessere Wahl sein kann.", list: ["Sie wollen keine Plattform lernen oder pflegen.", "Sie wollen einen einmaligen Einrichtungspreis statt volumenbasierter Abrechnung.", "Sie wollen den Bot auf Ihre Preise, Speisekarte oder Leistungen trainiert und vor dem Start geprüft."] },
      ],
      table: {
        columns: ["Tidio", "BrightLoop"],
        rows: [
          { label: "Wer es baut", values: ["Sie, mit Vorlagen und dem Flows-Editor", "Wir bauen ihn für Sie"] },
          { label: "Preismodell", values: ["Abo nach Gesprächsvolumen: Free; Starter 33 $/Monat; Growth ab 63 $/Monat; Plus ab 300 $/Monat plus Nutzung", "Einmalige Einrichtung: 230 $ für einen einzelnen Chatbot; Growth-Paket 1.350 $ mit vollständiger Website, Chatbot und Automatisierungen"] },
          { label: "Kostenlose Option", values: ["Free-Plan: 50 menschliche Gespräche/Monat plus einmalig 50 KI-Gespräche", "Kein Free-Plan"] },
          { label: "Branding", values: ["„Kein Tidio-Branding\" ist ein kostenpflichtiges Add-on (20 $/Monat)", "Ihr eigenes Branding, kein BrightLoop-Badge"] },
          { label: "Am besten für", values: ["Selbst konfigurieren, Shopify-Shops, niedriger Startpreis", "Will es erledigt haben, auf echten Geschäftsdaten"] },
        ],
      },
      objections: [
        { q: "Tidio ist günstiger.", a: "Pro Monat meist ja, besonders im Free- oder Starter-Plan. Vergleichen Sie die Gesamtkosten: Abo plus Add-ons plus die Stunden für Einrichtung und Pflege. Für ein sehr kleines Unternehmen mit Zeit ist der Einstiegspreis von Tidio schwer zu schlagen." },
        { q: "Was gehört mir, wenn ich wechsle?", a: "Bei BrightLoop wird der Bot als etwas übergeben, das Ihnen vollständig gehört: Ihre Inhalte, Ihre Flows, Ihre Konten. Bei Tidio mieten Sie eine Plattform: Wenn Sie nicht mehr zahlen, endet auch das Setup." },
        { q: "Und wenn der Bot nicht antworten kann?", a: "In beiden Fällen sollte er an einen Menschen übergeben. Diesen Weg gestalten und testen wir beim Bau." },
        { q: "Brauche ich überhaupt einen eigenen Bot?", a: "Vielleicht nicht. Bei nur wenigen Nachrichten pro Woche reicht oft eine klare FAQ-Seite." },
      ],
      lastUpdated: "2026-12-15",
      faq: [
        { q: "Ist BrightLoop ein Tidio-Konkurrent?", a: "Teilweise. Tidio ist Software im Abo; wir bauen und richten den Chatbot für Sie ein. Der passendere Vergleich ist selbst machen oder bauen lassen." },
        { q: "Was kostet Tidio 2026?", a: "Laut Preisseite (geprüft 15.12.2026): Free; Starter 33 $/Monat; Growth ab 63 $/Monat; Plus ab 300 $/Monat plus Nutzung; Premium auf Angebot. Bei Jahreszahlung gibt es zwei Monate gratis bei Starter und Growth." },
        { q: "Hat Tidio einen kostenlosen Plan?", a: "Ja: 50 menschliche Gespräche pro Monat und ein einmaliges Kontingent von 50 KI-Gesprächen." },
        { q: "Kann Tidio mit KI antworten?", a: "Ja, über Lyro, gezählt im Gesprächskontingent des Plans." },
        { q: "Was kostet ein BrightLoop-Chatbot?", a: "Einmalig 230 $ Einrichtung plus Nutzungsgebühr nach bearbeiteten Nachrichten. Eine Website mit Chatbot und Automatisierungen gibt es ab 1.350 $." },
        { q: "Kann ich beides nutzen?", a: "Ja. Sie können ein Live-Chat-Tool fürs Team und einen eigens gebauten Bot auf der Website kombinieren." },
        { q: "Was, wenn ich Tidio entwachse?", a: "Über 1.000 Gespräche pro Monat brauchen Sie den Plus-Plan, der über Tidios Vertrieb verkauft wird." },
      ],
      cta: "Unsicher, was passt? Nennen Sie uns Ihr monatliches Nachrichtenvolumen, und wir sagen ehrlich, ob Sie uns brauchen.",
      links: [{ label: "KI-Chatbots", path: "/services/ai-chatbots" }, { label: "Preise", path: "/pricing" }, { label: "FAQ", path: "/faq" }, { label: "Chatbot-ROI-Leitfaden", path: "/blog/chatbot-roi-guide" }, { label: "BrightLoop vs. ChatBot.com", path: "/compare/chatbot-com" }, { label: "BrightLoop vs. ManyChat", path: "/compare/manychat" }],
      footerNote: FOOTER_NOTE.de,
    },
    az: {
      h1: "BrightLoop və Tidio: sizin üçün qurulan chatbot, yoxsa özünüzün qurduğunuz?",
      meta: "Tidio özünəxidmət platformasıdır. BrightLoop chatbotunuzu sabit qiymətlə qurub təhvil verir. Hansının uyğun olduğuna baxın.",
      sections: [
        { lead: "Qısa cavab.", text: "Tidio özünəxidmət platformasıdır: abunə olursunuz, çat vidcetini özünüz qurursunuz, axınları (Flows) yaradırsınız, cavabları aktual saxlayırsınız, qiymət isə söhbət həcminizdən asılıdır. BrightLoop çatbotu sizin əvəzinizə sabit qiymətlə qurur, öz qiymətləriniz, iş saatlarınız və FAQ-nız əsasında." },
        { lead: "Tidio nəyi yaxşı edir.", text: "İşlək pulsuz plan və ödənişli planlarda 7 günlük sınaq; canlı çat, ümumi gələn qutusu və AI agent bir məhsulda, Growth planında Shopify ilə hazır əməliyyatlar; şablonlar, sıfırdan başlamırsınız. Komandanızda aləti idarə edəcək kimsə varsa, bu, yaxşı seçimdir." },
        { lead: "Xərclər harada təəccübləndirə bilər.", text: "Qiymət həcmi izləyir, planlar aylıq söhbət sayına görə bölünür, məşğul ay sizi növbəti pilləyə keçirə bilər. Əlavələr toplanır (Flows, Help Center, Voice və \"Tidio brendinqi olmasın\" hamısı ayrıdır). Sizin vaxtınız — cavabları yazmaq, test etmək və aktual saxlamaq — real işdir. Bizdə də xərc var: emal olunan mesaj sayına görə istifadə haqqı (başlamazdan əvvəl sizinlə hesablanır) və $49/aydan başlayan könüllü aylıq baxış." },
        { lead: "Mürəkkəb suallarda.", text: "Hər iki halda bot insana ötürülməlidir. Bu yolu qurulma zamanı layihələndirib test edirik." },
        { lead: "Tidio nə vaxt daha yaxşı seçim ola bilər.", list: ["Bu gün pulsuz planda başlayıb özünüz tənzimləmək istəyirsiniz.", "Shopify mağazanız var və hazır mağaza əməliyyatları istəyirsiniz.", "Sizə ən vacib olan ümumi komanda gələn qutusudur."] },
        { lead: "BrightLoop nə vaxt daha yaxşı seçim ola bilər.", list: ["Platformanı öyrənmək və saxlamaq istəmirsiniz.", "Həcmə görə hesablama əvəzinə birdəfəlik qurulma qiyməti istəyirsiniz.", "Botun öz qiymət, menyu və ya xidmətləriniz əsasında öyrədilməsini və işə düşməzdən əvvəl yoxlanmasını istəyirsiniz."] },
      ],
      table: {
        columns: ["Tidio", "BrightLoop"],
        rows: [
          { label: "Kim qurur", values: ["Siz, şablonlar və Flows redaktoru ilə", "Biz sizin üçün qururuq"] },
          { label: "Qiymət modeli", values: ["Söhbət həcminə görə abunə: Free; Starter $33/ay; Growth $63/aydan; Plus $300/aydan + istifadə", "Birdəfəlik qurulma: tək çatbot üçün $230; Growth paketi $1350, tam sayt, çatbot və avtomatlaşdırma"] },
          { label: "Pulsuz variant", values: ["Free plan: ayda 50 insan söhbəti + birdəfəlik 50 AI söhbəti", "Pulsuz plan yoxdur"] },
          { label: "Brendinq", values: ["\"Tidio brendinqi olmasın\" ayrıca ödənişli əlavədir ($20/ay)", "Öz brendinqiniz, BrightLoop nişanı yoxdur"] },
          { label: "Kimə uyğundur", values: ["Özü konfiqurasiya etmək, Shopify mağazaları, aşağı başlanğıc qiymət", "Hazır istəyən, real biznes məlumatı əsasında"] },
        ],
      },
      objections: [
        { q: "Tidio daha ucuzdur.", a: "Aylıq bəli, xüsusilə Free və ya Starter planda. Ümumi xərci müqayisə edin: abunə + əlavələr + qurulma və baxışa sərf etdiyiniz saatlar. Vaxtı olan çox kiçik biznes üçün Tidio-nun başlanğıc qiymətini keçmək çətindir." },
        { q: "Ayrılsam, nə mənə məxsus qalır?", a: "BrightLoop-da bot sizə tam məxsus olan şəkildə təhvil verilir: məzmununuz, axınlarınız və hesablarınız. Tidio-da platformanı icarəyə götürürsünüz: ödəməyi dayandırsanız, quruluş da dayanır." },
        { q: "Bot cavab verə bilməsə?", a: "Hər iki halda söhbəti insana ötürməlidir. Bu yolu qurulma zamanı layihələndirib test edirik." },
        { q: "Fərdi bot mənə ümumiyyətlə lazımdırmı?", a: "Bəlkə yox. Həftədə cəmi bir neçə mesaj alırsınızsa, aydın FAQ səhifəsi kifayət edə bilər." },
      ],
      lastUpdated: "2026-12-15",
      faq: [
        { q: "BrightLoop Tidio-nun rəqibidirmi?", a: "Qismən. Tidio abunə ilə işlədiyiniz proqramdır; biz çatbotu sizin üçün qurur və işə salırıq. Daha dəqiq müqayisə özün et, yoxsa qurdur sualıdır." },
        { q: "2026-da Tidio neçəyədir?", a: "Qiymət səhifəsinə görə (15.12.2026-da yoxlanıb): Free; Starter $33/ay; Growth $63/aydan; Plus $300/aydan + istifadə; Premium təklif əsasında. İllik ödənişdə Starter və Growth üçün iki ay pulsuzdur." },
        { q: "Tidio-nun pulsuz planı varmı?", a: "Bəli: ayda 50 insan söhbəti və birdəfəlik 50 AI söhbəti kvotası." },
        { q: "Tidio AI ilə cavab verə bilirmi?", a: "Bəli, Lyro vasitəsilə, planın söhbət kvotasına daxildir." },
        { q: "BrightLoop çatbotu neçəyədir?", a: "Birdəfəlik $230 qurulma + emal olunan mesaj sayına görə istifadə haqqı. Çatbot və avtomatlaşdırmalı sayt $1350-dan." },
        { q: "İkisini birlikdə işlədə bilərəmmi?", a: "Bəli. Komanda üçün canlı çat alətini saytınızda xüsusi qurulmuş botla birlikdə işlədə bilərsiniz." },
        { q: "Tidio-dan böyüsəm nə olur?", a: "Ayda 1000 söhbətdən çox üçün Plus plan lazımdır, onu Tidio-nun satış komandası satır." },
      ],
      cta: "Hansının uyğun olduğuna əmin deyilsiniz? Aylıq mesaj həcminizi yazın, sizə bizim lazım olub-olmadığını dürüst deyək.",
      links: [{ label: "AI chatbotlar", path: "/services/ai-chatbots" }, { label: "Qiymətlər", path: "/pricing" }, { label: "FAQ", path: "/faq" }, { label: "Chatbot ROI bələdçisi", path: "/blog/chatbot-roi-guide" }, { label: "BrightLoop və ChatBot.com", path: "/compare/chatbot-com" }, { label: "BrightLoop və ManyChat", path: "/compare/manychat" }],
      footerNote: FOOTER_NOTE.az,
    },
  },
  "web-agency-vs-freelancer": {
    en: {
      h1: "Web agency or freelancer? How to choose, and where BrightLoop fits",
      meta: "Agency or freelancer for your website? What to compare, plus how BrightLoop's small team with a named person per project works.",
      sections: [
        { lead: "There's no single right answer.", text: "Both can build you a good website. The difference is usually in who you deal with, how the work is organised and how predictable the price is." },
        { lead: "A freelancer", text: "is typically one person. You deal with them directly, which is simple and personal. The trade-off to check: what happens if they're ill, busy or unavailable, and whether they cover design, development, SEO and the chatbot or automation side, or only part of it." },
        { lead: "A large agency", text: "usually brings more people and defined processes. The trade-off to check: whether you talk to the person who actually builds your project or to an account manager, and whether the scope and price are fixed or billed by the hour." },
        { lead: "Where BrightLoop sits.", text: "We're a small team, and every project has a named person behind it, so you talk to the person building your project. You get a fixed quote in writing before any work starts, no hourly surprises. We cover websites, AI chatbots and business automation in one place, so they work together." },
        {
          lead: "Questions worth asking anyone you consider:",
          list: [
            "Who exactly will build my project, and can I talk to them directly?",
            "Is the price fixed, in writing, before work starts?",
            "Who owns the website, the code and the domain at the end?",
            "How many rounds of revisions are included?",
            "What happens after launch: is there a support window?",
            "What do you need from me, and how long will it take?",
          ],
        },
        { lead: "Our answers:", text: "a named person; fixed quote; you own it all after final payment; two rounds of revisions at each stage; a support window with every plan; your logo, business information and photos, and most websites launch in 1–2 weeks, chatbots and automations in 1–3." },
        { lead: "When a freelancer or a bigger agency may fit better.", text: "If you need a very large team for a big, ongoing programme, or you already have a trusted individual, that can be the right call." },
      ],
      table: {
        columns: ["Freelancer", "Large agency", "BrightLoop"],
        rows: [
          { label: "Who builds it", values: ["You deal with them directly", "Varies — sometimes an account manager, not the builder", "A named person, who actually builds it"] },
          { label: "Price", values: ["Varies by agreement", "Often billed by the hour", "Fixed quote in writing before work starts"] },
          { label: "Ownership at the end", values: ["Depends on the agreement", "Depends on the agreement", "You own it all after final payment"] },
          { label: "What's covered", values: ["Often one specialty", "Can cover everything, at a cost", "Websites, AI chatbots and automation together"] },
        ],
      },
      objections: [
        { q: "I already have a freelancer I trust.", a: "If you already have a trusted individual, or need a very large team for a big ongoing programme, that can be the right call — we're not the fit for everyone." },
        { q: "A big agency feels safer than a small team.", a: "Size alone isn't safety. Ask whether you'll talk to the person actually building your project or an account manager, and whether the price is fixed or billed hourly. We're small enough that you always talk to the person doing the work, with a fixed quote in writing." },
      ],
      lastUpdated: "2026-12-15",
      faq: [
        { q: "Who exactly will build my project, and can I talk to them directly?", a: "A named person." },
        { q: "Is the price fixed, in writing, before work starts?", a: "Fixed quote." },
        { q: "Who owns the website, the code and the domain at the end?", a: "You own it all after final payment." },
        { q: "How many rounds of revisions are included?", a: "Two rounds of revisions at each stage." },
        { q: "What happens after launch: is there a support window?", a: "A support window with every plan." },
        { q: "What do you need from me, and how long will it take?", a: "Your logo, business information and photos, and most websites launch in 1–2 weeks, chatbots and automations in 1–3." },
      ],
      cta: "Tell us what you need. We reply within 24 hours, and you get a written fixed-price quote before work starts.",
      links: [{ label: "Web Development", path: "/services/web-development" }, { label: "AI Chatbots", path: "/services/ai-chatbots" }, { label: "Business Automation", path: "/services/automation" }, { label: "Our process", path: "/process" }],
      footerNote: FOOTER_NOTE.en,
    },
    de: {
      h1: "Webagentur oder Freelancer für Ihre Website? So entscheiden Sie",
      title: "Webagentur oder Freelancer: Wer baut Ihre Website besser?",
      meta: "Freelancer oder Agentur für Ihre Website? Was Sie vergleichen sollten und wie ein kleines Team mit namentlich genannter Person pro Projekt arbeitet.",
      sections: [
        { lead: "Freelancer oder Agentur für Ihre Website:", text: "Es gibt keine einzige richtige Antwort. Beide können Ihnen eine gute Website bauen. Der Unterschied liegt meist darin, mit wem Sie sprechen, wie die Arbeit organisiert ist und wie planbar der Preis ist. Hier der direkte Vergleich, ehrlich, auch dort, wo ein Freelancer besser passt." },
        { lead: "Ein Freelancer", text: "ist in der Regel eine Person. Sie sprechen direkt mit ihr, das ist einfach und persönlich. Zu prüfen: Was passiert bei Krankheit oder wenn die Person ausgelastet ist, und deckt sie Design, Entwicklung, SEO sowie Chatbot und Automatisierung ab oder nur einen Teil?" },
        { lead: "Eine große Agentur", text: "bringt meist mehr Menschen und definierte Prozesse mit. Zu prüfen: Sprechen Sie mit der Person, die Ihr Projekt tatsächlich baut, oder mit einem Account-Manager, und ist der Umfang fest oder wird nach Stunden abgerechnet?" },
        { lead: "Wo BrightLoop steht.", text: "Wir sind ein kleines Team, und hinter jedem Projekt steht eine namentlich genannte Person, sodass Sie mit der Person sprechen, die Ihr Projekt baut. Sie erhalten vor Arbeitsbeginn ein schriftliches Festpreis-Angebot, keine Überraschungen nach Stunden. Wir decken Websites, KI-Chatbots und Geschäftsautomatisierung an einem Ort ab, damit sie zusammenarbeiten." },
        {
          lead: "Fragen, die Sie jedem stellen sollten:",
          list: [
            "Wer genau baut mein Projekt, und kann ich direkt mit der Person sprechen?",
            "Ist der Preis vor Arbeitsbeginn schriftlich festgelegt?",
            "Wem gehören Website, Code und Domain am Ende?",
            "Wie viele Korrekturrunden sind enthalten?",
            "Was passiert nach dem Launch: gibt es einen Supportzeitraum?",
            "Was brauchen Sie von mir, und wie lange dauert es?",
          ],
        },
        { lead: "Unsere Antworten:", text: "eine namentlich genannte Person; Festpreis-Angebot; Ihnen gehört alles nach der Schlusszahlung; zwei Korrekturrunden pro Phase; ein Supportzeitraum in jedem Paket; Ihr Logo, Geschäftsinformationen und Fotos, und die meisten Websites gehen in 1–2 Wochen live, Chatbots und Automatisierungen in 1–3." },
        { lead: "Wann ein Freelancer oder eine größere Agentur besser passen kann.", text: "Wenn Sie ein sehr großes Team für ein umfangreiches, laufendes Programm brauchen oder bereits eine vertraute Einzelperson haben, kann das die richtige Wahl sein." },
      ],
      table: {
        columns: ["Freelancer", "Große Agentur", "BrightLoop"],
        rows: [
          { label: "Wer es baut", values: ["Sie sprechen direkt mit der Person", "Oft ein Account-Manager, nicht die bauende Person", "Eine namentlich genannte Person, die tatsächlich baut"] },
          { label: "Preis", values: ["Je nach Vereinbarung", "Oft nach Stunden abgerechnet", "Schriftliches Festpreis-Angebot vor Arbeitsbeginn"] },
          { label: "Eigentum am Ende", values: ["Je nach Vereinbarung", "Je nach Vereinbarung", "Ihnen gehört alles nach der Schlusszahlung"] },
          { label: "Was abgedeckt ist", values: ["Oft eine Spezialisierung", "Kann alles abdecken, zu einem Preis", "Websites, KI-Chatbots und Automatisierung zusammen"] },
        ],
      },
      objections: [
        { q: "Ich habe bereits einen Freelancer, dem ich vertraue.", a: "Wenn Sie bereits eine vertraute Einzelperson haben oder ein sehr großes Team für ein umfangreiches, laufendes Programm brauchen, kann das die richtige Wahl sein — wir passen nicht für jeden." },
        { q: "Eine große Agentur fühlt sich sicherer an als ein kleines Team.", a: "Größe allein ist keine Sicherheit. Fragen Sie, ob Sie mit der Person sprechen, die Ihr Projekt tatsächlich baut, oder mit einem Account-Manager, und ob der Preis fest oder stündlich ist. Wir sind klein genug, dass Sie immer mit der bauenden Person sprechen, mit einem schriftlichen Festpreis." },
      ],
      lastUpdated: "2026-12-15",
      faq: [
        { q: "Wer genau baut mein Projekt, und kann ich direkt mit der Person sprechen?", a: "Eine namentlich genannte Person." },
        { q: "Ist der Preis vor Arbeitsbeginn schriftlich festgelegt?", a: "Festpreis-Angebot." },
        { q: "Wem gehören Website, Code und Domain am Ende?", a: "Ihnen gehört alles nach der Schlusszahlung." },
        { q: "Wie viele Korrekturrunden sind enthalten?", a: "Zwei Korrekturrunden pro Phase." },
        { q: "Was passiert nach dem Launch: gibt es einen Supportzeitraum?", a: "Ein Supportzeitraum in jedem Paket." },
        { q: "Was brauchen Sie von mir, und wie lange dauert es?", a: "Ihr Logo, Geschäftsinformationen und Fotos, und die meisten Websites gehen in 1–2 Wochen live, Chatbots und Automatisierungen in 1–3." },
      ],
      cta: "Sagen Sie uns, was Sie brauchen. Wir antworten innerhalb von 24 Stunden. Vor Arbeitsbeginn erhalten Sie ein schriftliches Festpreis-Angebot.",
      links: [{ label: "Webentwicklung", path: "/services/web-development" }, { label: "KI-Chatbots", path: "/services/ai-chatbots" }, { label: "Geschäftsautomatisierung", path: "/services/automation" }, { label: "Unser Ablauf", path: "/process" }],
      footerNote: FOOTER_NOTE.de,
    },
    az: {
      h1: "Veb agentlik, yoxsa freelancer? Necə seçmək və BrightLoop harada dayanır",
      meta: "Saytınız üçün agentlik, yoxsa freelancer? Nəyi müqayisə etməli və hər layihənin arxasında adı olan insan dayanan kiçik komanda necə işləyir.",
      sections: [
        { lead: "Tək düzgün cavab yoxdur.", text: "Hər ikisi yaxşı sayt qura bilər. Fərq adətən kiminlə danışdığınızda, işin necə təşkil olunduğunda və qiymətin nə qədər proqnozlaşdırıla bildiyindədir." },
        { lead: "Freelancer", text: "adətən bir nəfərdir. Onunla birbaşa danışırsınız, bu sadə və şəxsidir. Yoxlanmalı: xəstələnsə və ya məşğul olsa nə olur, dizayn, development, SEO və chatbot ya avtomatlaşdırmanı örtürmü, yoxsa yalnız bir hissəsini." },
        { lead: "Böyük agentlik", text: "adətən daha çox insan və müəyyən proseslər gətirir. Yoxlanmalı: layihənizi həqiqətən quran adamla, yoxsa akkaunt menecerlə danışırsınız, həcm və qiymət sabitdir, yoxsa saatla hesablanır." },
        { lead: "BrightLoop harada dayanır.", text: "Biz kiçik komandayıq, hər layihənin arxasında adı olan bir nəfər dayanır, yəni layihənizi quran insanla danışırsınız. İş başlamazdan əvvəl yazılı sabit qiymət təklifi alırsınız, saatlıq sürprizlər yoxdur. Saytı, AI chatbotu və biznes avtomatlaşdırmasını bir yerdə edirik ki, bir-biri ilə işləsin." },
        {
          lead: "Hər kəsdən soruşmağa dəyər suallar:",
          list: [
            "Layihəmi dəqiq kim quracaq və onunla birbaşa danışa bilərəm?",
            "Qiymət iş başlamazdan əvvəl yazılı sabitdir?",
            "Sonda sayt, kod və domen kimə məxsusdur?",
            "Neçə düzəliş raundu daxildir?",
            "Buraxılışdan sonra nə olur: dəstək müddəti varmı?",
            "Məndən nə lazımdır və nə qədər çəkir?",
          ],
        },
        { lead: "Bizim cavablarımız:", text: "adı olan bir nəfər; sabit qiymət təklifi; son ödənişdən sonra hər şey sizindir; hər mərhələdə iki düzəliş raundu; hər paketdə dəstək müddəti; loqonuz, biznes məlumatınız və şəkilləriniz, əksər saytlar 1–2 həftəyə, chatbot və avtomatlaşdırmalar 1–3 həftəyə hazır olur." },
        { lead: "Freelancer və ya böyük agentlik nə vaxt daha uyğun ola bilər.", text: "Böyük və davamlı proqram üçün çox böyük komanda lazımdırsa və ya artıq etibar etdiyiniz bir nəfər varsa, bu düzgün seçim ola bilər." },
      ],
      table: {
        columns: ["Freelancer", "Böyük agentlik", "BrightLoop"],
        rows: [
          { label: "Kim qurur", values: ["Birbaşa onunla danışırsınız", "Çox vaxt akkaunt meneceri, quran şəxs yox", "Adı olan, həqiqətən quran bir nəfər"] },
          { label: "Qiymət", values: ["Razılaşmadan asılı", "Çox vaxt saatla hesablanır", "İş başlamazdan əvvəl yazılı sabit qiymət"] },
          { label: "Sonda mülkiyyət", values: ["Razılaşmadan asılı", "Razılaşmadan asılı", "Son ödənişdən sonra hər şey sizindir"] },
          { label: "Nə daxildir", values: ["Çox vaxt bir ixtisas", "Hər şeyi əhatə edə bilər, müəyyən qiymətə", "Sayt, AI chatbot və avtomatlaşdırma birlikdə"] },
        ],
      },
      objections: [
        { q: "Artıq etibar etdiyim bir freelancer var.", a: "Artıq etibar etdiyiniz bir nəfər varsa, ya da böyük və davamlı proqram üçün çox böyük komanda lazımdırsa, bu düzgün seçim ola bilər — biz hər kəsə uyğun gəlmirik." },
        { q: "Böyük agentlik kiçik komandadan daha etibarlı görünür.", a: "Təkcə böyüklük etibarlılıq demək deyil. Soruşun: layihənizi həqiqətən quran şəxslə, yoxsa akkaunt menecerlə danışacaqsınız, qiymət sabitdir, yoxsa saatla? Biz o qədər kiçikik ki, həmişə işi görən şəxslə danışırsınız, yazılı sabit qiymətlə." },
      ],
      lastUpdated: "2026-12-15",
      faq: [
        { q: "Layihəmi dəqiq kim quracaq və onunla birbaşa danışa bilərəm?", a: "Adı olan bir nəfər." },
        { q: "Qiymət iş başlamazdan əvvəl yazılı sabitdir?", a: "Sabit qiymət təklifi." },
        { q: "Sonda sayt, kod və domen kimə məxsusdur?", a: "Son ödənişdən sonra hər şey sizindir." },
        { q: "Neçə düzəliş raundu daxildir?", a: "Hər mərhələdə iki düzəliş raundu." },
        { q: "Buraxılışdan sonra nə olur: dəstək müddəti varmı?", a: "Hər paketdə dəstək müddəti." },
        { q: "Məndən nə lazımdır və nə qədər çəkir?", a: "Loqonuz, biznes məlumatınız və şəkilləriniz, əksər saytlar 1–2 həftəyə, chatbot və avtomatlaşdırmalar 1–3 həftəyə hazır olur." },
      ],
      cta: "Nəyə ehtiyacınız olduğunu deyin. 24 saat ərzində cavab veririk. İşə başlamazdan əvvəl yazılı sabit qiymət təklifi alırsınız.",
      links: [{ label: "Veb saytların hazırlanması", path: "/services/web-development" }, { label: "AI chatbotlar", path: "/services/ai-chatbots" }, { label: "Biznes avtomatlaşdırması", path: "/services/automation" }, { label: "Prosesimiz", path: "/process" }],
      footerNote: FOOTER_NOTE.az,
    },
  },
};
