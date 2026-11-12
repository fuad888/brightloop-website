-- Seed content from the original static site (index.html, assets/i18n.js). DE is a translation of EN.

INSERT INTO services (slug, icon, sort, active, title_en, title_de, title_az, short_title_en, short_title_de, short_title_az, summary_en, summary_de, summary_az, features_en, features_de, features_az) VALUES ('web-development', '🌐', 1, 1, 'Web Development', 'Webentwicklung', 'Veb saytların hazırlanması', 'Website', 'Website', 'Veb sayt', 'Custom, fast, SEO-ready websites and landing pages built to turn visitors into paying customers, for local and international audiences.', 'Individuelle, schnelle, SEO-fertige Websites und Landingpages, die Besucher in zahlende Kunden verwandeln, für lokale und internationale Zielgruppen.', 'Ziyarətçiləri ödəniş edən müştərilərə çevirmək üçün sürətli, SEO-ya hazır fərdi saytlar və landing səhifələr. Yerli və beynəlxalq auditoriya üçün.', 'Responsive, mobile-first design
SEO & performance optimized
E-commerce & booking ready
Multilingual (EN/DE/AZ) support', 'Responsives Mobile-first-Design
SEO- & Performance-optimiert
Bereit für E-Commerce & Buchungen
Mehrsprachige Unterstützung (EN/DE/AZ)', 'Responsiv, mobil-öncəlikli dizayn
SEO və sürət optimallaşdırması
E-ticarət və onlayn rezervasiyaya hazır
Çoxdilli (AZ/EN/DE) dəstək');
INSERT INTO services (slug, icon, sort, active, title_en, title_de, title_az, short_title_en, short_title_de, short_title_az, summary_en, summary_de, summary_az, features_en, features_de, features_az) VALUES ('ai-chatbots', '🤖', 2, 1, 'AI Chatbots', 'KI-Chatbots', 'AI chatbotlar', 'AI Chatbot', 'KI-Chatbot', 'AI chatbot', 'Smart chatbots for your website, Instagram, and WhatsApp, handling support and sales 24/7 in any language.', 'Intelligente Chatbots für Ihre Website, Instagram und WhatsApp, die Support und Vertrieb rund um die Uhr in jeder Sprache übernehmen.', 'Saytınız, Instagram və WhatsApp üçün ağıllı chatbotlar: dəstək və satışı 24/7, istənilən dildə aparır.', 'Website widget, WhatsApp & Instagram DM
Answers from your prices, menu, or FAQ
Hands over to a human when needed
Captures leads and bookings', 'Website-Widget, WhatsApp & Instagram DM
Antwortet auf Basis Ihrer Preise, Speisekarte oder FAQ
Übergibt bei Bedarf an einen Menschen
Erfasst Leads und Buchungen', 'Sayt vidceti, WhatsApp və Instagram DM
Qiymət, menyu və ya FAQ-ınıza əsasən cavab verir
Lazım olanda söhbəti əməkdaşa ötürür
Müraciət və rezervasiyaları toplayır');
INSERT INTO services (slug, icon, sort, active, title_en, title_de, title_az, short_title_en, short_title_de, short_title_az, summary_en, summary_de, summary_az, features_en, features_de, features_az) VALUES ('automation', '⚙️', 3, 1, 'Business Automation', 'Geschäftsautomatisierung', 'Biznes avtomatlaşdırması', 'Automation', 'Automatisierung', 'Avtomatlaşdırma', 'We connect your tools and automate repetitive workflows, from lead capture to reporting.', 'Wir verbinden Ihre Tools und automatisieren wiederkehrende Abläufe, von der Lead-Erfassung bis zum Reporting.', 'Alətlərinizi birləşdirir və təkrarlanan işləri avtomatlaşdırırıq: müraciətlərin toplanmasından hesabatlara qədər.', 'New lead → CRM or Google Sheets + instant alert
Automatic replies and follow-ups
Scheduled invoices, reports, and reminders
Custom integrations via API', 'Neuer Lead → CRM oder Google Sheets + sofortige Benachrichtigung
Automatische Antworten und Follow-ups
Geplante Rechnungen, Berichte und Erinnerungen
Individuelle Integrationen per API', 'Yeni müraciət → CRM və ya Google Sheets + dərhal bildiriş
Avtomatik cavablar və xatırlatmalar
Planlı hesab-fakturalar, hesabatlar və bildirişlər
API ilə fərdi inteqrasiyalar');

INSERT INTO prices (slug, sort, active, featured, amount, prompt_summary, name_en, name_de, name_az, price_label_en, price_label_de, price_label_az, note_en, note_de, note_az, features_en, features_de, features_az, cta_en, cta_de, cta_az, form_label_en, form_label_de, form_label_az) VALUES ('starter', 1, 1, 0, 450, '1 landing page or site, up to 5 sections, basic SEO, email support', 'Starter', 'Starter', 'Başlanğıc', '', '', '', 'one-time project', 'einmaliges Projekt', 'birdəfəlik layihə', '1 landing page or site
Up to 5 sections
Basic SEO setup
Email support', '1 Landingpage oder Website
Bis zu 5 Abschnitte
Grundlegende SEO-Einrichtung
E-Mail-Support', '1 landing səhifə və ya sayt
5 bölməyədək
Əsas SEO quraşdırması
Email dəstəyi', 'Get Started', 'Jetzt starten', 'Başla', 'Starter plan', 'Starter-Paket', 'Başlanğıc paketi');
INSERT INTO prices (slug, sort, active, featured, amount, prompt_summary, name_en, name_de, name_az, price_label_en, price_label_de, price_label_az, note_en, note_de, note_az, features_en, features_de, features_az, cta_en, cta_de, cta_az, form_label_en, form_label_de, form_label_az) VALUES ('growth', 2, 1, 1, 1350, 'full multi-page website, AI chatbot integration, core automation workflows, 30 days of support', 'Growth', 'Growth', 'Böyümə', '', '', '', 'one-time project', 'einmaliges Projekt', 'birdəfəlik layihə', 'Full multi-page website
AI chatbot integration
Core automation workflows
30 days of support', 'Vollständige mehrseitige Website
KI-Chatbot-Integration
Zentrale Automatisierungs-Workflows
30 Tage Support', 'Tam çoxsəhifəli sayt
AI chatbot inteqrasiyası
Əsas avtomatlaşdırma prosesləri
30 gün dəstək', 'Start a Project', 'Projekt starten', 'Layihəyə başla', 'Growth plan', 'Growth-Paket', 'Böyümə paketi');
INSERT INTO prices (slug, sort, active, featured, amount, prompt_summary, name_en, name_de, name_az, price_label_en, price_label_de, price_label_az, note_en, note_de, note_az, features_en, features_de, features_az, cta_en, cta_de, cta_az, form_label_en, form_label_de, form_label_az) VALUES ('enterprise', 3, 1, 0, NULL, 'multiple sites or apps, advanced AI and automation, dedicated integration work, priority support', 'Enterprise', 'Enterprise', 'Korporativ', 'Custom', 'Individuell', 'Fərdi', 'tailored to your scale', 'auf Ihre Größe zugeschnitten', 'miqyasınıza uyğun', 'Multiple sites or apps
Advanced AI & automation
Dedicated integration work
Priority support', 'Mehrere Websites oder Apps
Fortgeschrittene KI & Automatisierung
Individuelle Integrationsarbeit
Priorisierter Support', 'Bir neçə sayt və ya tətbiq
Qabaqcıl AI və avtomatlaşdırma
Xüsusi inteqrasiya işləri
Prioritet dəstək', 'Talk to Us', 'Sprechen Sie mit uns', 'Bizimlə danışın', 'Enterprise plan', 'Enterprise-Paket', 'Korporativ paket');

INSERT INTO faqs (sort, active, question_en, question_de, question_az, answer_en, answer_de, answer_az) VALUES (1, 1, 'How long does a typical project take?', 'Wie lange dauert ein typisches Projekt?', 'Adi layihə nə qədər çəkir?', 'Most websites launch in 1–2 weeks; chatbots and automations usually take 1–3 weeks depending on complexity.', 'Die meisten Websites gehen in 1–2 Wochen live; Chatbots und Automatisierungen dauern je nach Komplexität meist 1–3 Wochen.', 'Əksər saytlar 1–2 həftəyə hazır olur; chatbot və avtomatlaşdırmalar mürəkkəblikdən asılı olaraq adətən 1–3 həftə çəkir.');
INSERT INTO faqs (sort, active, question_en, question_de, question_az, answer_en, answer_de, answer_az) VALUES (2, 1, 'Who owns the website and code?', 'Wem gehören die Website und der Code?', 'Sayt və kod kimə məxsus olur?', 'You do. After the final payment, the site, its code, the domain, and all content belong to you.', 'Ihnen. Nach der Schlusszahlung gehören Ihnen die Website, ihr Code, die Domain und alle Inhalte.', 'Sizə. Son ödənişdən sonra sayt, onun kodu, domen və bütün məzmun sizin olur.');
INSERT INTO faqs (sort, active, question_en, question_de, question_az, answer_en, answer_de, answer_az) VALUES (3, 1, 'Are there running costs after launch?', 'Gibt es nach dem Launch laufende Kosten?', 'İşə düşdükdən sonra əlavə xərclər olurmu?', 'Usually small: a domain (about $10–20 a year) and hosting, which is free or low-cost for most sites. AI chatbots also have a usage fee based on how many messages they handle; we estimate it with you before we start.', 'Meist geringe: eine Domain (etwa 10–20 $ pro Jahr) und Hosting, das für die meisten Websites kostenlos oder günstig ist. KI-Chatbots haben zusätzlich eine Nutzungsgebühr, die sich nach der Zahl der bearbeiteten Nachrichten richtet; wir schätzen sie vor dem Start gemeinsam mit Ihnen ab.', 'Adətən az olur: domen (ildə təxminən $10–20) və hosting; əksər saytlar üçün hosting pulsuz və ya ucuzdur. AI chatbotların isə mesaj sayına görə istifadə haqqı var; bunu başlamazdan əvvəl sizinlə birlikdə hesablayırıq.');
INSERT INTO faqs (sort, active, question_en, question_de, question_az, answer_en, answer_de, answer_az) VALUES (4, 1, 'What do you need from me to start?', 'Was brauchen Sie von mir für den Start?', 'Başlamaq üçün məndən nə lazımdır?', 'Your logo, the key information about your business, and photos if you have them. If you don''t have texts or images yet, we help with copywriting and stock photos.', 'Ihr Logo, die wichtigsten Informationen über Ihr Unternehmen und, falls vorhanden, Fotos. Wenn Sie noch keine Texte oder Bilder haben, helfen wir mit Texterstellung und Stockfotos.', 'Loqonuz, biznesiniz haqqında əsas məlumatlar və varsa şəkillər. Mətn və ya şəkil hələ yoxdursa, mətnlərin yazılmasında və stok şəkillərdə kömək edirik.');
INSERT INTO faqs (sort, active, question_en, question_de, question_az, answer_en, answer_de, answer_az) VALUES (5, 1, 'How many revisions are included?', 'Wie viele Korrekturrunden sind enthalten?', 'Neçə düzəliş daxildir?', 'Two rounds of revisions at each stage. Bigger changes to the scope are quoted separately.', 'Zwei Korrekturrunden pro Phase. Größere Änderungen am Umfang werden separat angeboten.', 'Hər mərhələdə iki düzəliş raundu. Layihənin həcmini dəyişən böyük dəyişikliklər ayrıca qiymətləndirilir.');
INSERT INTO faqs (sort, active, question_en, question_de, question_az, answer_en, answer_de, answer_az) VALUES (6, 1, 'Do you work with international clients?', 'Arbeiten Sie mit internationalen Kunden?', 'Beynəlxalq müştərilərlə işləyirsiniz?', 'Yes. We build multilingual sites and bots and work across time zones for clients worldwide.', 'Ja. Wir entwickeln mehrsprachige Websites und Bots und arbeiten zeitzonenübergreifend für Kunden weltweit.', 'Bəli. Çoxdilli sayt və botlar hazırlayır, müxtəlif saat qurşaqlarındakı müştərilərlə işləyirik.');
INSERT INTO faqs (sort, active, question_en, question_de, question_az, answer_en, answer_de, answer_az) VALUES (7, 1, 'Can you integrate with tools we already use?', 'Können Sie Tools anbinden, die wir bereits nutzen?', 'İstifadə etdiyimiz alətlərlə inteqrasiya edə bilərsiniz?', 'We connect to most CRMs, messaging platforms, and business tools via API or native integrations.', 'Wir verbinden die meisten CRMs, Messaging-Plattformen und Business-Tools per API oder über native Integrationen.', 'Əksər CRM, mesajlaşma platformaları və biznes alətlərinə API və ya hazır inteqrasiyalar vasitəsilə qoşuluruq.');
INSERT INTO faqs (sort, active, question_en, question_de, question_az, answer_en, answer_de, answer_az) VALUES (8, 1, 'What happens after launch?', 'Was passiert nach dem Launch?', 'İşə düşdükdən sonra nə olur?', 'Every plan includes a support window, and we offer ongoing maintenance and improvement plans after that.', 'Jedes Paket enthält einen Supportzeitraum, danach bieten wir laufende Wartungs- und Optimierungspakete an.', 'Hər paketə dəstək müddəti daxildir, sonra isə davamlı texniki dəstək və təkmilləşdirmə planları təklif edirik.');
INSERT INTO faqs (sort, active, question_en, question_de, question_az, answer_en, answer_de, answer_az) VALUES (9, 1, 'How do payments work?', 'Wie funktioniert die Bezahlung?', 'Ödəniş necə aparılır?', 'Projects are split into milestones, typically 50% upfront and 50% on delivery.', 'Projekte werden in Meilensteine aufgeteilt, typischerweise 50 % im Voraus und 50 % bei Übergabe.', 'Layihələr mərhələlərə bölünür: adətən 50% əvvəlcədən, 50% təhvildə.');

INSERT INTO quick_answers (topic, sort, active, question_en, question_de, question_az, answer_en, answer_de, answer_az) VALUES ('price', 1, 1, 'Prices', 'Preise', 'Qiymətlər', 'Fixed-price projects: Starter {{price:starter}} (1 landing page or site, up to 5 sections, basic SEO), Growth {{price:growth}} (multi-page site, AI chatbot, core automations, 30 days of support), and Enterprise with a custom quote. Tell me about your project and I''ll suggest the right one.', 'Projekte zum Festpreis: Starter {{price:starter}} (1 Landingpage oder Website, bis zu 5 Abschnitte, grundlegende SEO), Growth {{price:growth}} (mehrseitige Website, KI-Chatbot, zentrale Automatisierungen, 30 Tage Support) und Enterprise mit individuellem Angebot. Erzählen Sie mir von Ihrem Projekt, dann schlage ich das passende Paket vor.', 'Sabit qiymətli layihələr: Başlanğıc {{price:starter}} (1 landing səhifə və ya sayt, 5 bölməyədək, əsas SEO), Böyümə {{price:growth}} (çoxsəhifəli sayt, AI chatbot, əsas avtomatlaşdırmalar, 30 gün dəstək), Korporativ isə fərdi qiymətlə. Layihənizdən danışın, sizə uyğun paketi deyim.');
INSERT INTO quick_answers (topic, sort, active, question_en, question_de, question_az, answer_en, answer_de, answer_az) VALUES ('time', 2, 1, 'How long does it take?', 'Wie lange dauert es?', 'Nə qədər vaxt çəkir?', 'Most websites launch in 1–2 weeks. Chatbots and automations usually take 1–3 weeks, depending on complexity.', 'Die meisten Websites gehen in 1–2 Wochen live. Chatbots und Automatisierungen dauern je nach Komplexität meist 1–3 Wochen.', 'Əksər saytlar 1–2 həftəyə hazır olur. Chatbot və avtomatlaşdırmalar mürəkkəblikdən asılı olaraq adətən 1–3 həftə çəkir.');
INSERT INTO quick_answers (topic, sort, active, question_en, question_de, question_az, answer_en, answer_de, answer_az) VALUES ('bot', 3, 1, 'What can a chatbot do?', 'Was kann ein Chatbot?', 'Chatbot nə edə bilər?', 'Our chatbots work on your website, WhatsApp, and Instagram DM. They answer from your prices, menu, or FAQ 24/7 in any language, collect leads and bookings, and hand the chat to a person when needed.', 'Unsere Chatbots arbeiten auf Ihrer Website, in WhatsApp und in Instagram DM. Sie antworten rund um die Uhr in jeder Sprache auf Basis Ihrer Preise, Speisekarte oder FAQ, erfassen Leads und Buchungen und übergeben den Chat bei Bedarf an einen Menschen.', 'Chatbotlarımız saytınızda, WhatsApp və Instagram DM-də işləyir. Qiymət, menyu və ya FAQ-ınıza əsasən 24/7, istənilən dildə cavab verir, müraciət və rezervasiyaları toplayır, lazım olanda söhbəti əməkdaşa ötürür.');
INSERT INTO quick_answers (topic, sort, active, question_en, question_de, question_az, answer_en, answer_de, answer_az) VALUES ('contact', 4, 1, 'Talk to a person', 'Mit einem Menschen sprechen', 'Əməkdaşla danış', 'Sure! Message us on WhatsApp at +994 50 442 22 24, email office@brightloop.live, or use the contact form on this page. We reply within 24 hours.', 'Gern! Schreiben Sie uns auf WhatsApp unter +994 50 442 22 24, per E-Mail an office@brightloop.live oder über das Kontaktformular auf dieser Seite. Wir antworten innerhalb von 24 Stunden.', 'Əlbəttə! WhatsApp-da +994 50 442 22 24 nömrəsinə, office@brightloop.live ünvanına yazın və ya bu səhifədəki əlaqə formundan istifadə edin. 24 saat ərzində cavab veririk.');
