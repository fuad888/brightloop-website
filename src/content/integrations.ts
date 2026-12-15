// "What BrightLoop connects to" — a single static resource page (like process.ts/industries.ts),
// not a DB table. Deliberately scoped to channels/tools already named elsewhere on the site
// (about.ts, industries.ts, pricing-extra.ts): no new integration claims, and no "partner" or
// "certified" wording, since no formal partnership with any of these providers is confirmed.
import type { Lang } from "../i18n/strings";

export interface IntegrationItem { name: string; description: string; }
export interface IntegrationsFaqItem { q: string; a: string; }

export interface IntegrationsCopy {
  h1: string;
  meta: string;
  intro: string;
  items: IntegrationItem[];
  faq: IntegrationsFaqItem[];
  cta: string;
}

export const INTEGRATIONS: Record<Lang, IntegrationsCopy> = {
  en: {
    h1: "What BrightLoop connects to",
    meta: "The channels and tools BrightLoop chatbots and automations actually connect to: WhatsApp, Instagram, Telegram, your website, CRMs, Google Sheets and n8n workflows.",
    intro: "A chatbot or automation is only useful where your customers and your own tools already are. Here's what we actually connect to today — tell us what you use and we'll confirm compatibility before you commit to anything.",
    items: [
      { name: "Your website", description: "A chat widget on your own site, answering from your real prices, menu or FAQ." },
      { name: "WhatsApp", description: "The same chatbot, answering your customers on WhatsApp from the same source of truth as your website." },
      { name: "Instagram DMs", description: "Orders and questions that come in through Instagram DMs can be answered by the same bot and tracked alongside your other channels." },
      { name: "Telegram", description: "Telegram bots, for example for bookings or order notifications." },
      { name: "CRM systems", description: "Integration with many CRMs is possible — tell us which one you use and we'll check compatibility together, case by case." },
      { name: "Google Sheets", description: "A simple automation target: a new lead or order can land directly in a spreadsheet with an instant alert." },
      { name: "n8n workflows", description: "Custom automation workflows for the steps between your tools, built with n8n." },
    ],
    faq: [
      { q: "Can you connect to our CRM?", a: "Integration with many CRMs is possible — tell us which one you use and we'll check compatibility together." },
      { q: "What if we use a tool that isn't listed here?", a: "Tell us what you use via the contact form or the WhatsApp button. We check compatibility case by case rather than promising support for every tool up front." },
      { q: "Is this an official partnership with WhatsApp, Instagram, Telegram or any CRM?", a: "No — these are the channels and tools our chatbots and automations connect to, not a formal partnership or certification with any of these providers." },
    ],
    cta: "Tell us which channels and tools you already use via the contact form or the WhatsApp button, and we'll tell you what connecting them would look like, with a fixed quote.",
  },
  de: {
    h1: "Womit BrightLoop sich verbindet",
    meta: "Die Kanäle und Tools, mit denen BrightLoop-Chatbots und -Automatisierungen tatsächlich verbunden werden: WhatsApp, Instagram, Telegram, Ihre Website, CRMs, Google Sheets und n8n-Workflows.",
    intro: "Ein Chatbot oder eine Automatisierung ist nur dort nützlich, wo Ihre Kunden und Ihre eigenen Tools bereits sind. Hier sehen Sie, womit wir uns heute tatsächlich verbinden — sagen Sie uns, was Sie nutzen, und wir prüfen die Kompatibilität, bevor Sie sich festlegen.",
    items: [
      { name: "Ihre Website", description: "Ein Chat-Widget auf Ihrer eigenen Seite, das aus Ihren echten Preisen, Ihrer Speisekarte oder FAQ antwortet." },
      { name: "WhatsApp", description: "Derselbe Chatbot beantwortet Ihre Kunden auf WhatsApp aus derselben Quelle wie Ihre Website." },
      { name: "Instagram-DMs", description: "Bestellungen und Fragen über Instagram-DMs kann derselbe Bot beantworten und zusammen mit Ihren anderen Kanälen verfolgen." },
      { name: "Telegram", description: "Telegram-Bots, zum Beispiel für Buchungen oder Bestellbenachrichtigungen." },
      { name: "CRM-Systeme", description: "Die Integration mit vielen CRM-Systemen ist möglich — sagen Sie uns, welches Sie nutzen, und wir prüfen die Kompatibilität gemeinsam, Fall für Fall." },
      { name: "Google Sheets", description: "Ein einfaches Automatisierungsziel: ein neuer Lead oder eine neue Bestellung landet direkt in einer Tabelle, mit sofortiger Benachrichtigung." },
      { name: "n8n-Workflows", description: "Individuelle Automatisierungs-Workflows für die Schritte zwischen Ihren Tools, gebaut mit n8n." },
    ],
    faq: [
      { q: "Können Sie sich mit unserem CRM verbinden?", a: "Die Integration mit vielen CRM-Systemen ist möglich — sagen Sie uns, welches Sie nutzen, und wir prüfen die Kompatibilität gemeinsam." },
      { q: "Was, wenn wir ein Tool nutzen, das hier nicht aufgeführt ist?", a: "Sagen Sie uns über das Kontaktformular oder den WhatsApp-Button, was Sie nutzen. Wir prüfen die Kompatibilität Fall für Fall, statt Unterstützung für jedes Tool von vornherein zu versprechen." },
      { q: "Ist das eine offizielle Partnerschaft mit WhatsApp, Instagram, Telegram oder einem CRM?", a: "Nein — das sind die Kanäle und Tools, mit denen sich unsere Chatbots und Automatisierungen verbinden, keine formelle Partnerschaft oder Zertifizierung mit einem dieser Anbieter." },
    ],
    cta: "Sagen Sie uns über das Kontaktformular oder den WhatsApp-Button, welche Kanäle und Tools Sie bereits nutzen, und wir sagen Ihnen, wie eine Anbindung aussähe, mit Festpreis-Angebot.",
  },
  az: {
    h1: "BrightLoop nəyə qoşulur",
    meta: "BrightLoop chatbot və avtomatlaşdırmalarının həqiqətən qoşulduğu kanallar və alətlər: WhatsApp, Instagram, Telegram, saytınız, CRM-lər, Google Sheets və n8n workflow-ları.",
    intro: "Chatbot və ya avtomatlaşdırma yalnız müştərilərinizin və öz alətlərinizin artıq olduğu yerdə faydalıdır. Budur bu gün həqiqətən qoşulduğumuz yerlər — nə istifadə etdiyinizi bizə deyin, hər hansı bir şeyə qərar verməzdən əvvəl uyğunluğu təsdiqləyək.",
    items: [
      { name: "Saytınız", description: "Öz saytınızda, real qiymətləriniz, menyunuz və ya FAQ-ınız əsasında cavab verən çat vidjeti." },
      { name: "WhatsApp", description: "Eyni chatbot saytınızla eyni mənbədən WhatsApp-da da müştərilərinizə cavab verir." },
      { name: "Instagram DM", description: "Instagram DM-lər vasitəsilə gələn sifariş və sualları eyni bot cavablandıra və digər kanallarınızla birlikdə izləyə bilər." },
      { name: "Telegram", description: "Telegram botları, məsələn rezervasiya və ya sifariş bildirişləri üçün." },
      { name: "CRM sistemləri", description: "Bir çox CRM sistemi ilə inteqrasiya mümkündür — hansı CRM-dən istifadə etdiyinizi bizə deyin, uyğunluğu hər halda ayrıca birlikdə yoxlayaq." },
      { name: "Google Sheets", description: "Sadə bir avtomatlaşdırma hədəfi: yeni müraciət və ya sifariş birbaşa cədvələ düşür, dərhal bildirişlə." },
      { name: "n8n workflow-ları", description: "Alətləriniz arasındakı addımlar üçün n8n ilə qurulan fərdi avtomatlaşdırma workflow-ları." },
    ],
    faq: [
      { q: "CRM-imiz varsa, ona bağlana bilərsinizmi?", a: "Bir çox CRM sistemi ilə inteqrasiya mümkündür — hansı CRM-dən istifadə etdiyinizi bizə deyin, uyğunluğu birlikdə yoxlayaq." },
      { q: "Burada olmayan bir alətdən istifadə ediriksə?", a: "Nə istifadə etdiyinizi əlaqə formu və ya WhatsApp düyməsi ilə bizə deyin. Hər alət üçün əvvəlcədən dəstək vəd etmək əvəzinə, uyğunluğu hər halda ayrıca yoxlayırıq." },
      { q: "Bu, WhatsApp, Instagram, Telegram və ya hər hansı CRM ilə rəsmi tərəfdaşlıqdırmı?", a: "Xeyr — bunlar chatbot və avtomatlaşdırmalarımızın qoşulduğu kanal və alətlərdir, bu provayderlərdən heç biri ilə rəsmi tərəfdaşlıq və ya sertifikatlaşma deyil." },
    ],
    cta: "Hansı kanal və alətlərdən artıq istifadə etdiyinizi əlaqə formu və ya WhatsApp düyməsi ilə bizə deyin, onların qoşulmasının necə görünəcəyini sabit qiymət təklifi ilə deyək.",
  },
};
