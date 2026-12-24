// UI strings. EN comes from the original index.html, AZ from the original assets/i18n.js,
// DE is a translation of the EN text. Content that the admin edits (services, prices, FAQ,
// chat quick answers, projects) lives in D1, not here.

export const LANGS = ["en", "de", "az"] as const;
export type Lang = (typeof LANGS)[number];

export function isLang(v: string | undefined): v is Lang {
  return v === "en" || v === "de" || v === "az";
}

export const LANG_NAMES: Record<Lang, string> = { en: "English", de: "Deutsch", az: "Azərbaycanca" };
export const OG_LOCALE: Record<Lang, string> = { en: "en_US", de: "de_DE", az: "az_AZ" };

type Dict = Record<string, string>;

const en: Dict = {
  "meta.title": "BrightLoop — Websites, AI Chatbots & Automation for Small Businesses",
  "meta.desc": "Custom websites, AI chatbots for WhatsApp/Telegram/Instagram, and business automation — built fast, fixed price, for small businesses worldwide.",
  "og.title": "BrightLoop — Websites, AI Chatbots & Automation for Small Businesses",
  "og.desc": "Custom websites, AI chatbots for WhatsApp/Telegram/Instagram, and business automation — built fast, fixed price, for small businesses worldwide.",
  "og.imageAlt": "BrightLoop logo with the slogan “Website. AI Chatbot. Automation.”",

  "nav.services": "Services",
  "nav.process": "Process",
  "nav.pricing": "Pricing",
  "nav.projects": "Projects",
  "nav.faq": "FAQ",
  "nav.about": "About",
  "nav.blog": "Blog",
  "nav.cta": "Get in touch",
  "nav.home": "BrightLoop home",
  "nav.menuOpen": "Open menu",
  "nav.menuClose": "Close menu",
  "nav.more": "More",
  "lang.switch": "Switch language",
  "compare.objections": "Common objections",

  "consent.message": "We use cookies to measure how visitors use this site and to show you relevant ads.",
  "consent.accept": "Accept",
  "consent.decline": "Decline",

  "hero.line1": "",
  "hero.line2": "AI Agents & Automation",
  "hero.line3": "That Grow Your Business.",
  "hero.sub": "Fast websites, AI agents and chatbots that talk to your customers, and business automation for the busywork.",
  "hero.cta1": "Start a Project",
  "hero.cta2": "See our services",
  "hero.or": "or",

  "band.label": "Built for local and international businesses",
  "band.i1": "Retail",
  "band.i2": "Hospitality",
  "band.i3": "Real Estate",
  "band.i4": "Clinics",
  "band.i5": "E-commerce",

  "metrics.title": "One partner. Three services. Zero agency overhead.",
  "metrics.l1": "Automated support & chatbots",
  "metrics.l2": "Markets served, local & global",
  "metrics.n3": "1–2 wk",
  "metrics.l3": "Typical time to launch",

  "services.title": "How we help your business grow",
  "services.h1": "Websites, AI Chatbots and Automation for Small Businesses",
  "services.intro": "Fixed-price websites, AI chatbots (AI agents that answer, collect leads and hand over to you) and workflow automation, built to work together.",
  "services.bot.try": "Try our demo bot →",
  "services.more": "Learn more →",
  "services.back": "← All services",
  "services.included": "What's included",
  "services.ownRates": "Rates",
  "services.seeAll": "See all services →",
  "product.badge": "Our product",
  "product.visit": "Visit Palleto ↗",
  "product.planet": "Palleto · coming soon",
  "footer.product": "Our product: Palleto",
  "about.products.title": "Our products",
  "about.products.text": "BrightLoop also builds its own software. Palleto is our warehouse management platform for receiving, storing and issuing goods. It is coming soon.",
  "services.seePricing": "See full pricing →",
  "services.seeFaq": "Common questions →",
  "services.seeCostGuide": "How we priced it →",
  "services.seeIntegrations": "What we connect to →",
  "industries.title": "Industries",
  "about.details": "Details",
  "about.close": "Close",

  "team.eyebrow": "ABOUT",
  "team.h1": "The people behind BrightLoop",
  "team.intro": "BrightLoop is a small team. We build websites, AI chatbots and business automation, and every project has a named person behind it, so you always know who you're talking to. Below you can see who we are and what each of us builds.",
  "team.viewProfile": "View profile",
  "team.comingSoon": "Profile coming soon.",
  "team.servicesHeading": "Services",
  "team.projectsHeading": "Projects",
  "team.contactHeading": "Contact",
  /** <title> tag only, deliberately different from team.h1 (the on-page heading) for search-snippet CTR. */
  "team.metaTitle": "Team: Website, AI Chatbot & Automation Devs",
  "team.cta": "Tell us what you need via the contact form or the WhatsApp button, and we'll reply with a fixed quote.",

  "why.title": "Built for businesses that want to move fast",
  "different.title": "How we're different",
  "why.1.t": "Fast delivery",
  "why.1.d": "Launch-ready in days, not months.",
  "why.2.t": "Modern stack",
  "why.2.d": "Clean, maintainable, scalable code.",
  "why.3.t": "Global-ready",
  "why.3.d": "Multilingual sites & bots from day one.",
  "why.4.t": "Ongoing support",
  "why.4.d": "We don't disappear after launch.",

  "process.title": "A simple, four-step process",
  "process.1.t": "Discover",
  "process.1.d": "We learn your goals, audience, and must-have features.",
  "process.2.t": "Design & Build",
  "process.2.d": "We design and build fast, polished, on-brand experiences.",
  "process.3.t": "Launch",
  "process.3.d": "We test, deploy, and go live, usually within days.",
  "process.4.t": "Grow & Support",
  "process.4.d": "We monitor, support, and keep improving after launch.",

  "pricing.title": "Simple, transparent pricing",
  "pricing.sub": "Fixed-price projects. No hidden fees.",
  "pricing.metaTitle": "Website, AI Chatbot & Automation Pricing",
  "pricing.metaDescription": "Fixed-price websites from $450, AI chatbot setup $230, and business automation. One-time prices quoted in writing, deposit of at least 50%, no hidden fees.",
  "pricing.once": "one-time project",
  "pricing.popular": "Most popular",
  "pricing.seeFull": "See full pricing →",
  "pricing.fullDetails": "Full details",
  "pricing.blogLink": "Want the full breakdown behind these numbers? Read our pricing guide →",

  "faq.title": "Questions, answered",
  "pricing.faqTitle": "Pricing questions",
  "faq.seeAll": "See all FAQs →",
  "faq.showAll": "Show all questions",

  "cta.title": "Ready to grow your business online?",
  "cta.sub": "Tell us what you need. We'll reply within 24 hours.",
  "cta.btn": "Let's talk",

  "contact.title": "Let's build something together",
  "contact.sub": "Share a few details about your project and we'll reply within 24 hours.",
  "form.name": "Name",
  "form.email": "Email",
  "form.phone": "Phone (optional)",
  "form.callback": "Call me back",
  "form.service": "What do you need?",
  "form.opt.website": "Website",
  "form.opt.chatbot": "AI Chatbot",
  "form.opt.automation": "Automation",
  "form.opt.other": "Not sure yet, or something else",
  "form.selectedPlan": "Selected plan:",
  "form.message": "Message",
  "form.submit": "Send message",
  "form.note.before": "Your message goes straight to our team. See our ",
  "form.note.link": "privacy policy",
  "form.note.after": ".",

  "footer.rights": "All rights reserved.",
  "footer.privacy": "Privacy",
  "footer.impressum": "Impressum",

  "chat.launcher": "Chat with our AI",
  "chat.title": "BrightLoop assistant",
  "chat.subtitle": "AI demo · replies in seconds",
  "chat.placeholder": "Type your question…",
  "chat.note": "AI can make mistakes. Our team confirms quotes and details.",
  "chat.close": "Close chat",
  "chat.send": "Send",
  "chat.message": "Message",

  "projects.title": "Projects",
  "projects.sub": "Websites, chatbots and automations we are building and have launched.",
  "projects.empty": "New projects will appear here soon.",
  "projects.back": "← All projects",
  "projects.progress": "Progress",
  "projects.gallery": "Gallery",
  "projects.updates": "Updates",
  "projects.view": "View project →",

  "blog.title": "Blog",
  "blog.sub": "Guides and pricing breakdowns for small businesses going online.",
  "blog.metaDescription": "Guides and pricing breakdowns for small businesses going online.",
  "blog.empty": "New articles will appear here soon.",
  "blog.readMore": "Read more →",
  "blog.back": "← All articles",

  "status.planned": "Planned",
  "status.in_progress": "In progress",
  "status.done": "Done",

  "notfound.title": "Page not found",
  "notfound.text": "The page you are looking for doesn't exist or has moved.",
  "notfound.btn": "Back to home",

  // Strings used only from JavaScript.
  "form.invalid": "Please fill in your name, a valid email, and a message.",
  "form.sending": "Sending…",
  "form.sent": "Thanks! Your message was sent. We'll reply within 24 hours.",
  "form.failed": "Couldn't send right now. Please message us on WhatsApp or by email.",
  "form.captcha": "The security check didn't work. Please try again, or message us on WhatsApp.",
  "chat.greeting": "Hi! I'm BrightLoop's AI assistant, a live example of the chatbots we build. Ask me about our services, prices, or timelines.",
  "chat.error": "Sorry, I can't answer right now. Message us on WhatsApp: +994 50 442 22 24.",
  "chat.busy": "You're sending messages quickly. Please wait a moment and try again.",
};

const az: Dict = {
  "meta.title": "BrightLoop — Kiçik bizneslər üçün saytlar, AI chatbotlar və avtomatlaşdırma",
  "meta.desc": "WhatsApp/Telegram/Instagram üçün fərdi saytlar, AI chatbotlar və biznes avtomatlaşdırması — sürətli, sabit qiymətlə, dünya üzrə kiçik bizneslər üçün.",
  "og.title": "BrightLoop — Kiçik bizneslər üçün saytlar, AI chatbotlar və avtomatlaşdırma",
  "og.desc": "WhatsApp/Telegram/Instagram üçün fərdi saytlar, AI chatbotlar və biznes avtomatlaşdırması — sürətli, sabit qiymətlə, dünya üzrə kiçik bizneslər üçün.",
  "og.imageAlt": "BrightLoop loqosu və “Sayt. AI Chatbot. Avtomatlaşdırma.” şüarı",

  "nav.services": "Xidmətlər",
  "nav.process": "Proses",
  "nav.pricing": "Qiymətlər",
  "nav.projects": "Layihələr",
  "nav.faq": "Suallar",
  "nav.about": "Haqqımda",
  "nav.blog": "Bloq",
  "nav.cta": "Əlaqə",
  "nav.home": "BrightLoop ana səhifə",
  "nav.menuOpen": "Menyunu aç",
  "nav.menuClose": "Menyunu bağla",
  "nav.more": "Daha çox",
  "compare.objections": "Tez-tez verilən etirazlar",
  "lang.switch": "Dili dəyiş",

  "consent.message": "Sayta necə baxıldığını ölçmək və sizə uyğun reklamlar göstərmək üçün kukilərdən istifadə edirik.",
  "consent.accept": "Qəbul et",
  "consent.decline": "Rədd et",

  "hero.line1": "Kiçik bizneslər üçün",
  "hero.line2": "sayt, AI agent və avtomatlaşdırma.",
  "hero.line3": "",
  "hero.sub": "Sürətli saytlar, müştərilərlə danışan AI agentlər və chatbotlar, təkrarlanan işlər üçün biznes avtomatlaşdırması.",
  "hero.cta1": "Layihəyə başla",
  "hero.cta2": "Xidmətlərə bax",
  "hero.or": "və ya",

  "band.label": "Yerli və beynəlxalq bizneslər üçün",
  "band.i1": "Pərakəndə",
  "band.i2": "Restoran və otel",
  "band.i3": "Daşınmaz əmlak",
  "band.i4": "Klinikalar",
  "band.i5": "E-ticarət",

  "metrics.title": "Bir tərəfdaş. Üç xidmət. Artıq agentlik xərci yoxdur.",
  "metrics.l1": "Avtomatik dəstək və chatbotlar",
  "metrics.l2": "Bazar: yerli və qlobal",
  "metrics.n3": "1–2 həftə",
  "metrics.l3": "Orta hesabla işə düşmə müddəti",

  "services.title": "Biznesinizə necə kömək edirik",
  "services.h1": "Kiçik bizneslər üçün saytlar, AI çatbotlar və avtomatlaşdırma",
  "services.intro": "Sabit qiymətli saytlar, AI çatbotlar (cavab verən, müraciət toplayan və sizə ötürən AI agentlər) və iş axını avtomatlaşdırması, birlikdə işləmək üçün qurulub.",
  "services.bot.try": "Demo botumuzu sınayın →",
  "services.more": "Ətraflı →",
  "services.back": "← Bütün xidmətlər",
  "services.included": "Nələr daxildir",
  "services.ownRates": "Qiymətlər",
  "services.seeAll": "Bütün xidmətlərə baxın →",
  "product.badge": "Bizim məhsul",
  "product.visit": "Palleto-ya keç ↗",
  "product.planet": "Palleto · tezliklə",
  "footer.product": "Məhsulumuz: Palleto",
  "about.products.title": "Məhsullarımız",
  "about.products.text": "BrightLoop həm də öz proqramlarını qurur. Palleto malın qəbulu, saxlanması və təhvili üçün anbar idarəetmə platformamızdır. Tezliklə istifadəyə veriləcək.",
  "services.seePricing": "Bütün qiymətlərə baxın →",
  "services.seeFaq": "Tez-tez verilən suallar →",
  "services.seeCostGuide": "Qiymətlər necə formalaşır →",
  "services.seeIntegrations": "Nəyə qoşuluruq →",
  "industries.title": "Sahələr",
  "about.details": "Ətraflı",
  "about.close": "Bağla",

  "team.eyebrow": "HAQQIMIZDA",
  "team.h1": "BrightLoop-un arxasındakı insanlar",
  "team.intro": "BrightLoop kiçik komandadır. Sayt, AI chatbot və biznes avtomatlaşdırması qururuq, hər layihənin arxasında adı olan bir nəfər dayanır, beləcə kiminlə danışdığınızı həmişə bilirsiniz. Aşağıda kim olduğumuzu və hər birimizin nə qurduğunu görə bilərsiniz.",
  "team.viewProfile": "Profilə bax",
  "team.comingSoon": "Profil tezliklə.",
  "team.servicesHeading": "Xidmətlər",
  "team.projectsHeading": "Layihələr",
  "team.contactHeading": "Əlaqə",
  "team.metaTitle": "Komanda: Sayt, AI Chatbot & Avtomatlaşdırma",
  "team.cta": "Nəyə ehtiyacınız olduğunu əlaqə formu və ya WhatsApp düyməsi ilə yazın, sabit qiymət təklifi ilə cavab verəcəyik.",

  "why.title": "Sürətlə irəliləmək istəyən bizneslər üçün",
  "different.title": "Necə fərqlənirik",
  "why.1.t": "Sürətli təhvil",
  "why.1.d": "Aylarla yox, günlərlə hazır.",
  "why.2.t": "Müasir texnologiya",
  "why.2.d": "Təmiz, dayanıqlı, genişlənə bilən kod.",
  "why.3.t": "Qlobala hazır",
  "why.3.d": "İlk gündən çoxdilli sayt və botlar.",
  "why.4.t": "Davamlı dəstək",
  "why.4.d": "İşə düşdükdən sonra yox olmuruq.",

  "process.title": "Sadə, dörd addımlı proses",
  "process.1.t": "Tanışlıq",
  "process.1.d": "Məqsədlərinizi, auditoriyanızı və vacib funksiyaları öyrənirik.",
  "process.2.t": "Dizayn və hazırlıq",
  "process.2.d": "Sürətli, səliqəli və brendinizə uyğun həll hazırlayırıq.",
  "process.3.t": "İşə salma",
  "process.3.d": "Test edir, yerləşdirir və adətən bir neçə gün ərzində canlıya çıxarırıq.",
  "process.4.t": "Böyümə və dəstək",
  "process.4.d": "İşə düşdükdən sonra izləyir, dəstək verir və təkmilləşdiririk.",

  "pricing.title": "Sadə və şəffaf qiymətlər",
  "pricing.sub": "Sabit qiymətli layihələr. Gizli ödəniş yoxdur.",
  "pricing.metaTitle": "Sayt, AI çatbot və avtomatlaşdırma qiymətləri",
  "pricing.metaDescription": "Sabit qiymətli saytlar $450-dan, AI çatbot qurulması $230 və biznes avtomatlaşdırması. Birdəfəlik qiymətlər yazılı təklifdə, ən azı 50% avans, gizli xərc yoxdur.",
  "pricing.once": "birdəfəlik layihə",
  "pricing.popular": "Ən populyar",
  "pricing.seeFull": "Tam qiymətlərə baxın →",
  "pricing.fullDetails": "Ətraflı",
  "pricing.blogLink": "Bu rəqəmlərin arxasında nə olduğunu bilmək istəyirsiniz? Qiymət bələdçimizi oxuyun →",

  "faq.title": "Suallar və cavablar",
  "pricing.faqTitle": "Qiymətlə bağlı suallar",
  "faq.showAll": "Bütün suallara bax",
  "faq.seeAll": "Bütün sualları görün →",

  "cta.title": "Biznesinizi onlayn böyütməyə hazırsınız?",
  "cta.sub": "Nəyə ehtiyacınız olduğunu yazın. 24 saat ərzində cavab veririk.",
  "cta.btn": "Danışaq",

  "contact.title": "Gəlin birlikdə yaradaq",
  "contact.sub": "Layihəniz haqqında bir neçə detal yazın, 24 saat ərzində cavab verək.",
  "form.name": "Adınız",
  "form.email": "Email",
  "form.phone": "Telefon (istəyə bağlı)",
  "form.callback": "Mənə zəng edin",
  "form.service": "Nəyə ehtiyacınız var?",
  "form.opt.website": "Veb sayt",
  "form.opt.chatbot": "AI chatbot",
  "form.opt.automation": "Avtomatlaşdırma",
  "form.opt.other": "Hələ əmin deyiləm, ya da başqa",
  "form.selectedPlan": "Seçilmiş paket:",
  "form.message": "Mesaj",
  "form.submit": "Mesajı göndər",
  "form.note.before": "Mesajınız birbaşa komandamıza çatır. ",
  "form.note.link": "Gizlilik siyasəti",
  "form.note.after": ".",

  "footer.rights": "Bütün hüquqlar qorunur.",
  "footer.privacy": "Gizlilik",
  "footer.impressum": "Hüquqi məlumat",

  "chat.launcher": "AI ilə danış",
  "chat.title": "BrightLoop köməkçisi",
  "chat.subtitle": "AI demo · saniyələr içində cavab",
  "chat.placeholder": "Sualınızı yazın…",
  "chat.note": "AI səhv edə bilər. Qiymət və detalları komandamız təsdiqləyir.",
  "chat.close": "Söhbəti bağla",
  "chat.send": "Göndər",
  "chat.message": "Mesaj",

  "projects.title": "Layihələr",
  "projects.sub": "Hazırladığımız və işə saldığımız saytlar, chatbotlar və avtomatlaşdırmalar.",
  "projects.empty": "Yeni layihələr tezliklə burada görünəcək.",
  "projects.back": "← Bütün layihələr",
  "projects.progress": "İrəliləyiş",
  "projects.gallery": "Qalereya",
  "projects.updates": "Yeniliklər",
  "projects.view": "Layihəyə bax →",

  "blog.title": "Bloq",
  "blog.sub": "Onlayn olmaq istəyən kiçik bizneslər üçün bələdçilər və qiymət bölgüləri.",
  "blog.metaDescription": "Onlayn olmaq istəyən kiçik bizneslər üçün bələdçilər və qiymət bölgüləri.",
  "blog.empty": "Yeni məqalələr tezliklə burada görünəcək.",
  "blog.readMore": "Daha çox oxu →",
  "blog.back": "← Bütün məqalələr",

  "status.planned": "Planlaşdırılıb",
  "status.in_progress": "Davam edir",
  "status.done": "Tamamlanıb",

  "notfound.title": "Səhifə tapılmadı",
  "notfound.text": "Axtardığınız səhifə mövcud deyil və ya köçürülüb.",
  "notfound.btn": "Ana səhifəyə qayıt",

  "form.invalid": "Zəhmət olmasa adınızı, düzgün email ünvanınızı və mesajınızı yazın.",
  "form.sending": "Göndərilir…",
  "form.sent": "Təşəkkürlər! Mesajınız göndərildi. 24 saat ərzində cavab verəcəyik.",
  "form.failed": "Hazırda göndərmək alınmadı. Zəhmət olmasa WhatsApp və ya email ilə yazın.",
  "form.captcha": "Təhlükəsizlik yoxlaması alınmadı. Yenidən cəhd edin və ya WhatsApp-da yazın.",
  "chat.greeting": "Salam! Mən BrightLoop-un AI köməkçisiyəm, qurduğumuz chatbotların canlı nümunəsi. Xidmətlərimiz, qiymətlər və ya müddətlər haqqında soruşun.",
  "chat.error": "Bağışlayın, hazırda cavab verə bilmirəm. WhatsApp-da yazın: +994 50 442 22 24.",
  "chat.busy": "Mesajları çox tez göndərirsiniz. Bir az gözləyib yenidən cəhd edin.",
};

const de: Dict = {
  "meta.title": "BrightLoop — Websites, KI-Chatbots & Automatisierung für kleine Unternehmen",
  "meta.desc": "Individuelle Websites, KI-Chatbots für WhatsApp/Telegram/Instagram und Geschäftsautomatisierung — schnell gebaut, zum Festpreis, für kleine Unternehmen weltweit.",
  "og.title": "BrightLoop — Websites, KI-Chatbots & Automatisierung für kleine Unternehmen",
  "og.desc": "Individuelle Websites, KI-Chatbots für WhatsApp/Telegram/Instagram und Geschäftsautomatisierung — schnell gebaut, zum Festpreis, für kleine Unternehmen weltweit.",
  "og.imageAlt": "BrightLoop-Logo mit dem Slogan „Website. KI-Chatbot. Automatisierung.“",

  "nav.services": "Leistungen",
  "nav.process": "Ablauf",
  "nav.pricing": "Preise",
  "nav.projects": "Projekte",
  "nav.faq": "FAQ",
  "nav.about": "Über mich",
  "nav.blog": "Blog",
  "nav.cta": "Kontakt aufnehmen",
  "nav.home": "BrightLoop Startseite",
  "nav.menuOpen": "Menü öffnen",
  "nav.menuClose": "Menü schließen",
  "nav.more": "Mehr",
  "compare.objections": "Häufige Einwände",
  "lang.switch": "Sprache wechseln",

  "consent.message": "Wir verwenden Cookies, um zu messen, wie Besucher diese Website nutzen, und um Ihnen relevante Werbung zu zeigen.",
  "consent.accept": "Akzeptieren",
  "consent.decline": "Ablehnen",

  "hero.line1": "Websites,",
  "hero.line2": "KI-Agenten & Automatisierung",
  "hero.line3": "für kleine Unternehmen.",
  "hero.sub": "Schnelle Websites, KI-Agenten und Chatbots für Ihre Kundengespräche und Prozessautomatisierung gegen Routinearbeit.",
  "hero.cta1": "Projekt starten",
  "hero.cta2": "Unsere Leistungen",
  "hero.or": "oder",

  "band.label": "Für lokale und internationale Unternehmen",
  "band.i1": "Einzelhandel",
  "band.i2": "Gastgewerbe",
  "band.i3": "Immobilien",
  "band.i4": "Kliniken",
  "band.i5": "E-Commerce",

  "metrics.title": "Ein Partner. Drei Leistungen. Kein Agentur-Overhead.",
  "metrics.l1": "Automatisierter Support & Chatbots",
  "metrics.l2": "Märkte: lokal & international",
  "metrics.n3": "1–2 Wo.",
  "metrics.l3": "Übliche Zeit bis zum Launch",

  "services.title": "So bringen wir Ihr Geschäft voran",
  "services.h1": "Websites, KI-Chatbots und Automatisierung für kleine Unternehmen",
  "services.intro": "Websites zum Festpreis, KI-Chatbots (KI-Agenten, die antworten, Leads erfassen und an Sie übergeben) und Workflow-Automatisierung, gebaut, um zusammenzuarbeiten.",
  "services.bot.try": "Unseren Demo-Bot testen →",
  "services.more": "Mehr erfahren →",
  "services.back": "← Alle Leistungen",
  "services.included": "Was enthalten ist",
  "services.ownRates": "Preise",
  "services.seeAll": "Alle Leistungen ansehen →",
  "product.badge": "Unser Produkt",
  "product.visit": "Palleto besuchen ↗",
  "product.planet": "Palleto · demnächst",
  "footer.product": "Unser Produkt: Palleto",
  "about.products.title": "Unsere Produkte",
  "about.products.text": "BrightLoop entwickelt auch eigene Software. Palleto ist unsere Lagerverwaltungsplattform zum Annehmen, Lagern und Ausgeben von Waren. Sie erscheint demnächst.",
  "services.seePricing": "Alle Preise ansehen →",
  "services.seeFaq": "Häufige Fragen →",
  "services.seeCostGuide": "Wie unsere Preise entstehen →",
  "services.seeIntegrations": "Womit wir uns verbinden →",
  "industries.title": "Branchen",
  "about.details": "Details",
  "about.close": "Schließen",

  "team.eyebrow": "ÜBER UNS",
  "team.h1": "Die Menschen hinter BrightLoop",
  "team.intro": "BrightLoop ist ein kleines Team. Wir bauen Websites, KI-Chatbots und Geschäftsautomatisierung, und hinter jedem Projekt steht eine namentlich genannte Person, damit Sie immer wissen, mit wem Sie sprechen. Hier sehen Sie, wer wir sind und was jeder von uns baut.",
  "team.viewProfile": "Profil ansehen",
  "team.comingSoon": "Profil folgt in Kürze.",
  "team.servicesHeading": "Leistungen",
  "team.projectsHeading": "Projekte",
  "team.contactHeading": "Kontakt",
  "team.metaTitle": "Team: Website, KI-Chatbot & Automatisierung",
  "team.cta": "Schreiben Sie uns über das Kontaktformular oder den WhatsApp-Button, was Sie brauchen, wir melden uns mit einem Festpreis-Angebot.",

  "why.title": "Für Unternehmen, die schnell vorankommen wollen",
  "different.title": "Was uns unterscheidet",
  "why.1.t": "Schnelle Umsetzung",
  "why.1.d": "Startklar in Tagen, nicht Monaten.",
  "why.2.t": "Moderne Technik",
  "why.2.d": "Sauberer, wartbarer, skalierbarer Code.",
  "why.3.t": "International bereit",
  "why.3.d": "Mehrsprachige Websites & Bots ab dem ersten Tag.",
  "why.4.t": "Laufende Betreuung",
  "why.4.d": "Nach dem Launch sind wir weiter für Sie da.",

  "process.title": "Ein einfacher Ablauf in vier Schritten",
  "process.1.t": "Kennenlernen",
  "process.1.d": "Wir lernen Ihre Ziele, Ihre Zielgruppe und die wichtigsten Funktionen kennen.",
  "process.2.t": "Design & Entwicklung",
  "process.2.d": "Wir gestalten und entwickeln schnelle, ausgefeilte Lösungen passend zu Ihrer Marke.",
  "process.3.t": "Launch",
  "process.3.d": "Wir testen, veröffentlichen und gehen live, meist innerhalb weniger Tage.",
  "process.4.t": "Wachstum & Betreuung",
  "process.4.d": "Nach dem Launch überwachen, betreuen und verbessern wir laufend.",

  "pricing.title": "Einfache, transparente Preise",
  "pricing.sub": "Projekte zum Festpreis. Keine versteckten Kosten.",
  "pricing.metaTitle": "Preise: Website, KI-Chatbot & Automatisierung",
  "pricing.metaDescription": "Websites zum Festpreis ab 450 $, KI-Chatbot-Einrichtung 230 $ und Prozessautomatisierung. Einmalpreise schriftlich vorab, mindestens 50 % Anzahlung, keine versteckten Kosten.",
  "pricing.once": "einmaliges Projekt",
  "pricing.popular": "Am beliebtesten",
  "pricing.seeFull": "Alle Preise ansehen →",
  "pricing.fullDetails": "Alle Details",
  "pricing.blogLink": "Was hinter diesen Zahlen steckt? Lesen Sie unseren Preis-Ratgeber →",

  "faq.title": "Fragen und Antworten",
  "pricing.faqTitle": "Fragen zu den Preisen",
  "faq.showAll": "Alle Fragen anzeigen",
  "faq.seeAll": "Alle FAQs ansehen →",

  "cta.title": "Bereit, Ihr Geschäft online wachsen zu lassen?",
  "cta.sub": "Sagen Sie uns, was Sie brauchen. Wir antworten innerhalb von 24 Stunden.",
  "cta.btn": "Lassen Sie uns sprechen",

  "contact.title": "Lassen Sie uns gemeinsam etwas aufbauen",
  "contact.sub": "Erzählen Sie uns kurz von Ihrem Projekt, wir antworten innerhalb von 24 Stunden.",
  "form.name": "Name",
  "form.email": "E-Mail",
  "form.phone": "Telefon (optional)",
  "form.callback": "Bitte rufen Sie mich zurück",
  "form.service": "Was brauchen Sie?",
  "form.opt.website": "Website",
  "form.opt.chatbot": "KI-Chatbot",
  "form.opt.automation": "Automatisierung",
  "form.opt.other": "Noch unsicher, oder etwas anderes",
  "form.selectedPlan": "Gewähltes Paket:",
  "form.message": "Nachricht",
  "form.submit": "Nachricht senden",
  "form.note.before": "Ihre Nachricht geht direkt an unser Team. Siehe unsere ",
  "form.note.link": "Datenschutzerklärung",
  "form.note.after": ".",

  "footer.rights": "Alle Rechte vorbehalten.",
  "footer.privacy": "Datenschutz",
  "footer.impressum": "Impressum",

  "chat.launcher": "Mit unserer KI chatten",
  "chat.title": "BrightLoop-Assistent",
  "chat.subtitle": "KI-Demo · Antwort in Sekunden",
  "chat.placeholder": "Ihre Frage eingeben…",
  "chat.note": "KI kann Fehler machen. Angebote und Details bestätigt unser Team.",
  "chat.close": "Chat schließen",
  "chat.send": "Senden",
  "chat.message": "Nachricht",

  "projects.title": "Projekte",
  "projects.sub": "Websites, Chatbots und Automatisierungen, die wir entwickeln und bereits gestartet haben.",
  "projects.empty": "Neue Projekte erscheinen hier in Kürze.",
  "projects.back": "← Alle Projekte",
  "projects.progress": "Fortschritt",
  "projects.gallery": "Galerie",
  "projects.updates": "Neuigkeiten",
  "projects.view": "Projekt ansehen →",

  "blog.title": "Blog",
  "blog.sub": "Leitfäden und Preisübersichten für kleine Unternehmen, die online gehen.",
  "blog.metaDescription": "Leitfäden und Preisübersichten für kleine Unternehmen, die online gehen.",
  "blog.empty": "Neue Artikel erscheinen hier in Kürze.",
  "blog.readMore": "Weiterlesen →",
  "blog.back": "← Alle Artikel",

  "status.planned": "Geplant",
  "status.in_progress": "In Arbeit",
  "status.done": "Abgeschlossen",

  "notfound.title": "Seite nicht gefunden",
  "notfound.text": "Die gesuchte Seite existiert nicht oder wurde verschoben.",
  "notfound.btn": "Zur Startseite",

  "form.invalid": "Bitte geben Sie Ihren Namen, eine gültige E-Mail-Adresse und eine Nachricht ein.",
  "form.sending": "Wird gesendet…",
  "form.sent": "Danke! Ihre Nachricht wurde gesendet. Wir antworten innerhalb von 24 Stunden.",
  "form.failed": "Senden ist gerade nicht möglich. Bitte schreiben Sie uns per WhatsApp oder E-Mail.",
  "form.captcha": "Die Sicherheitsprüfung hat nicht funktioniert. Bitte versuchen Sie es erneut oder schreiben Sie uns auf WhatsApp.",
  "chat.greeting": "Hallo! Ich bin der KI-Assistent von BrightLoop, ein Live-Beispiel für die Chatbots, die wir bauen. Fragen Sie mich zu unseren Leistungen, Preisen oder Zeitplänen.",
  "chat.error": "Entschuldigung, ich kann gerade nicht antworten. Schreiben Sie uns auf WhatsApp: +994 50 442 22 24.",
  "chat.busy": "Sie senden sehr schnell Nachrichten. Bitte warten Sie kurz und versuchen Sie es erneut.",
};

const DICTS: Record<Lang, Dict> = { en, de, az };

export function t(lang: Lang, key: string): string {
  return DICTS[lang][key] ?? en[key] ?? key;
}

/** "by {first name}" / "von {Vorname}" / "{Ad} tərəfindən" — word order differs in Azerbaijani, so this composes rather than using a flat prefix key. */
export function attributionLabel(lang: Lang, firstName: string): string {
  if (lang === "de") return `von ${firstName}`;
  if (lang === "az") return `${firstName} tərəfindən`;
  return `by ${firstName}`;
}

/** "Last updated: {date}" / "Zuletzt aktualisiert: {date}" / "Son yenilənmə: {date}" — the visible,
 * grep-able date on a /compare/* page, so a quarterly review pass can find stale ones. */
export function compareUpdatedLabel(lang: Lang, date: string): string {
  if (lang === "de") return `Zuletzt aktualisiert: ${date}`;
  if (lang === "az") return `Son yenilənmə: ${date}`;
  return `Last updated: ${date}`;
}

/** "from $499" / "ab 499 €"-style / "$499-dan" — the homepage pricing pill's price line. Composes per
 * language rather than a flat prefix key, since Azerbaijani suffixes the amount instead of prefixing it. */
export function fromPriceLabel(lang: Lang, price: string): string {
  if (lang === "de") return `ab ${price}`;
  if (lang === "az") return `${price}-dan`;
  return `from ${price}`;
}

/** "3 projects" / "3 Projekte" / "3 layihə" — the small chip on a Team member card. */
export function projectsCountLabel(lang: Lang, n: number): string {
  if (lang === "de") return `${n} Projekte`;
  if (lang === "az") return `${n} layihə`;
  return `${n} project${n === 1 ? "" : "s"}`;
}

/** Strings the browser scripts need (passed in the JSON data block). */
export const CLIENT_KEYS = [
  "form.invalid", "form.sending", "form.sent", "form.failed", "form.captcha",
  "chat.greeting", "chat.error", "chat.busy",
] as const;
