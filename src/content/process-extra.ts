// Per-step detail for the full /process page (what happens, what you receive, what we need from
// you, and timing) — static copy, like content/pricing-extra.ts. The short step titles/one-liners
// used by the compact grid and the homepage stepper stay in i18n/strings.ts (process.N.t / process.N.d).
import type { Lang } from "../i18n/strings";

export const PROCESS_INTRO: Record<Lang, string> = {
  en: "Four steps, no surprises. Here is what happens in each one, what you receive, and what we need from you.",
  de: "Vier Schritte, keine Überraschungen. Hier steht, was in jedem Schritt passiert, was Sie erhalten und was wir von Ihnen brauchen.",
  az: "Dörd addım, sürprizsiz. Hər addımda nə baş verir, nə alırsınız və sizdən nə gözləyirik.",
};

export const PROCESS_LABELS: Record<Lang, { happens: string; receive: string; need: string; time: string }> = {
  en: { happens: "What happens:", receive: "What you receive:", need: "What we need from you:", time: "Time:" },
  de: { happens: "Was passiert:", receive: "Was Sie erhalten:", need: "Was wir von Ihnen brauchen:", time: "Zeit:" },
  az: { happens: "Nə baş verir:", receive: "Nə alırsınız:", need: "Sizdən nə lazımdır:", time: "Vaxt:" },
};

export interface ProcessStepDetail { happens: string; receive: string; need: string; time?: string; }

export const PROCESS_DETAILS: Record<Lang, [ProcessStepDetail, ProcessStepDetail, ProcessStepDetail, ProcessStepDetail]> = {
  en: [
    {
      happens: "we start with one call to understand your goals, your audience and the must-have features. We ask what the site or bot actually needs to do for you: take bookings, sell products, answer the same questions, or just make a good first impression.",
      receive: "a fixed quote in writing before any work starts.",
      need: "the key information about your business, your logo and photos if you have them. If you don't have texts or images yet, we help with copywriting and stock photos.",
      time: "we reply to your first message within 24 hours.",
    },
    {
      happens: "we design and build in stages you can see as we go, not one big reveal weeks later. Websites are built from scratch around your business; chatbots are written and tested against the real questions your customers would ask.",
      receive: "working versions at each stage to look at and react to. You get two rounds of revisions at each stage.",
      need: "your feedback at each stage and answers to questions that come up. Quick replies keep the schedule short.",
      time: "this is most of the project. Websites usually take 1–2 weeks overall, chatbots and automations 1–3 weeks, depending on complexity.",
    },
    {
      happens: "we test, deploy and go live on your own domain, usually within days of your sign-off. Automations are tested on real data before they run without anyone watching.",
      receive: "the finished site, bot or workflow, running live. After the final payment, the site, its code, the domain and all content belong to you.",
      need: "your final approval. Payment is split into milestones, typically 50% upfront and 50% on delivery.",
    },
    {
      happens: "we don't disappear after launch. Every plan includes a support window (30 days on Growth), and afterwards we offer ongoing maintenance and improvement plans.",
      receive: "help with fixes and questions during the support window. You can also update texts, prices and hours yourself without touching code.",
      need: "tell us what you'd like to improve once real customers are using it.",
    },
  ],
  de: [
    {
      happens: "Wir beginnen mit einem Gespräch, um Ihre Ziele, Ihre Zielgruppe und die wichtigsten Funktionen zu verstehen. Wir fragen, was die Website oder der Bot für Sie leisten muss: Buchungen annehmen, Produkte verkaufen, immer gleiche Fragen beantworten oder einfach einen guten ersten Eindruck machen.",
      receive: "ein schriftliches Festpreis-Angebot, bevor die Arbeit beginnt.",
      need: "die wichtigsten Informationen über Ihr Unternehmen, Ihr Logo und, falls vorhanden, Fotos. Haben Sie noch keine Texte oder Bilder, helfen wir mit Texterstellung und Stockfotos.",
      time: "Wir antworten auf Ihre erste Nachricht innerhalb von 24 Stunden.",
    },
    {
      happens: "Wir gestalten und bauen in Etappen, die Sie laufend sehen, nicht in einem großen Reveal nach Wochen. Websites werden von Grund auf um Ihr Geschäft herum gebaut; Chatbots werden geschrieben und an den echten Fragen Ihrer Kunden getestet.",
      receive: "lauffähige Zwischenstände zum Ansehen und Kommentieren. Sie haben zwei Korrekturrunden pro Phase.",
      need: "Ihr Feedback in jeder Phase und Antworten auf Rückfragen. Schnelle Antworten halten den Zeitplan kurz.",
      time: "Das ist der Großteil des Projekts. Websites dauern meist 1–2 Wochen insgesamt, Chatbots und Automatisierungen 1–3 Wochen, je nach Komplexität.",
    },
    {
      happens: "Wir testen, deployen und gehen auf Ihrer eigenen Domain live, meist innerhalb weniger Tage nach Ihrer Freigabe. Automatisierungen werden an echten Daten getestet, bevor sie unbeaufsichtigt laufen.",
      receive: "die fertige Website, den Bot oder Workflow, live. Nach der Schlusszahlung gehören Ihnen Website, Code, Domain und alle Inhalte.",
      need: "Ihre finale Freigabe. Die Zahlung wird in Meilensteine aufgeteilt, typischerweise 50 % im Voraus und 50 % bei Übergabe.",
    },
    {
      happens: "Wir verschwinden nach dem Launch nicht. Jedes Paket enthält einen Supportzeitraum (30 Tage bei Growth), danach bieten wir laufende Wartungs- und Optimierungspakete.",
      receive: "Hilfe bei Korrekturen und Fragen im Supportzeitraum. Texte, Preise und Öffnungszeiten können Sie auch selbst ändern, ohne Code anzufassen.",
      need: "Sagen Sie uns, was Sie verbessern möchten, sobald echte Kunden es nutzen.",
    },
  ],
  az: [
    {
      happens: "məqsədlərinizi, auditoriyanızı və vacib funksiyaları anlamaq üçün bir görüşlə başlayırıq. Sayt və ya bot sizin üçün real nə etməlidir: rezervasiya qəbul etməlidir, məhsul satmalıdır, eyni suallara cavab verməlidir, ya da sadəcə yaxşı ilk təəssürat yaratmalıdır, bunu soruşuruq.",
      receive: "iş başlamazdan əvvəl yazılı sabit qiymət təklifi.",
      need: "biznesiniz haqqında əsas məlumatlar, loqo və varsa şəkillər. Mətn və ya şəkil hələ yoxdursa, mətnlərin yazılmasında və stok şəkillərdə kömək edirik.",
      time: "ilk mesajınıza 24 saat ərzində cavab veririk.",
    },
    {
      happens: "üç həftə sonra bir dəfəlik təqdimat kimi yox, prosesi izləyə biləcəyiniz mərhələlərlə dizayn edir və qururuq. Saytlar biznesiniz ətrafında sıfırdan qurulur; chatbotların cavabları müştərilərinizin verə biləcəyi real suallar üzərində yazılıb test edilir.",
      receive: "hər mərhələdə baxıb rəy bildirə biləcəyiniz işləyən versiyalar. Hər mərhələdə iki düzəliş raundunuz var.",
      need: "hər mərhələdə rəyiniz və yaranan suallara cavab. Tez cavab cədvəli qısa saxlayır.",
      time: "layihənin əsas hissəsi budur. Saytlar adətən ümumilikdə 1–2 həftə, chatbot və avtomatlaşdırmalar mürəkkəblikdən asılı olaraq 1–3 həftə çəkir.",
    },
    {
      happens: "test edir, yerləşdirir və öz domeninizdə canlıya çıxarırıq, adətən təsdiqinizdən bir neçə gün sonra. Avtomatlaşdırmalar kimsə izləmədən işə düşməzdən əvvəl real data üzərində test olunur.",
      receive: "hazır sayt, bot və ya proses, canlı işləyir. Son ödənişdən sonra sayt, kod, domen və bütün məzmun sizin olur.",
      need: "son təsdiqiniz. Ödəniş mərhələlərə bölünür: adətən 50% əvvəlcədən, 50% təhvildə.",
    },
    {
      happens: "buraxılışdan sonra itmirik. Hər paketə dəstək müddəti daxildir (Growth-da 30 gün), sonra davamlı texniki dəstək və təkmilləşdirmə planları təklif edirik.",
      receive: "dəstək müddətində düzəliş və suallarda kömək. Mətn, qiymət və iş saatlarını özünüz də kod toxunmadan dəyişə bilərsiniz.",
      need: "real müştərilər istifadə etməyə başlayandan sonra nəyi təkmilləşdirmək istədiyinizi deyin.",
    },
  ],
};
