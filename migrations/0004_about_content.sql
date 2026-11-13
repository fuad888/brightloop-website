-- About/Founder copy, editable in /admin/about. Single row (id = 1).
-- Seeded with the texts that were in src/content/about.ts and about-meta.ts; those files stay as the
-- fallback the site uses while this table is missing or empty.

CREATE TABLE IF NOT EXISTS about_content (
  id          INTEGER PRIMARY KEY CHECK (id = 1),
  eyebrow_en TEXT NOT NULL DEFAULT '',
  eyebrow_de TEXT NOT NULL DEFAULT '',
  eyebrow_az TEXT NOT NULL DEFAULT '',
  headline_en TEXT NOT NULL DEFAULT '',
  headline_de TEXT NOT NULL DEFAULT '',
  headline_az TEXT NOT NULL DEFAULT '',
  bio_en TEXT NOT NULL DEFAULT '',
  bio_de TEXT NOT NULL DEFAULT '',
  bio_az TEXT NOT NULL DEFAULT '',
  chips_en TEXT NOT NULL DEFAULT '',
  chips_de TEXT NOT NULL DEFAULT '',
  chips_az TEXT NOT NULL DEFAULT '',
  teaser_cta_en TEXT NOT NULL DEFAULT '',
  teaser_cta_de TEXT NOT NULL DEFAULT '',
  teaser_cta_az TEXT NOT NULL DEFAULT '',
  h1_en TEXT NOT NULL DEFAULT '',
  h1_de TEXT NOT NULL DEFAULT '',
  h1_az TEXT NOT NULL DEFAULT '',
  intro_en TEXT NOT NULL DEFAULT '',
  intro_de TEXT NOT NULL DEFAULT '',
  intro_az TEXT NOT NULL DEFAULT '',
  how_title_en TEXT NOT NULL DEFAULT '',
  how_title_de TEXT NOT NULL DEFAULT '',
  how_title_az TEXT NOT NULL DEFAULT '',
  how_en TEXT NOT NULL DEFAULT '',
  how_de TEXT NOT NULL DEFAULT '',
  how_az TEXT NOT NULL DEFAULT '',
  built_title_en TEXT NOT NULL DEFAULT '',
  built_title_de TEXT NOT NULL DEFAULT '',
  built_title_az TEXT NOT NULL DEFAULT '',
  built_intro_en TEXT NOT NULL DEFAULT '',
  built_intro_de TEXT NOT NULL DEFAULT '',
  built_intro_az TEXT NOT NULL DEFAULT '',
  client_name_en TEXT NOT NULL DEFAULT '',
  client_name_de TEXT NOT NULL DEFAULT '',
  client_name_az TEXT NOT NULL DEFAULT '',
  client_text_en TEXT NOT NULL DEFAULT '',
  client_text_de TEXT NOT NULL DEFAULT '',
  client_text_az TEXT NOT NULL DEFAULT '',
  client_link_en TEXT NOT NULL DEFAULT '',
  client_link_de TEXT NOT NULL DEFAULT '',
  client_link_az TEXT NOT NULL DEFAULT '',
  page_cta_en TEXT NOT NULL DEFAULT '',
  page_cta_de TEXT NOT NULL DEFAULT '',
  page_cta_az TEXT NOT NULL DEFAULT '',
  meta_description_en TEXT NOT NULL DEFAULT '',
  meta_description_de TEXT NOT NULL DEFAULT '',
  meta_description_az TEXT NOT NULL DEFAULT '',
  updated_at  INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO about_content (id, eyebrow_en, eyebrow_de, eyebrow_az, headline_en, headline_de, headline_az, bio_en, bio_de, bio_az, chips_en, chips_de, chips_az, teaser_cta_en, teaser_cta_de, teaser_cta_az, h1_en, h1_de, h1_az, intro_en, intro_de, intro_az, how_title_en, how_title_de, how_title_az, how_en, how_de, how_az, built_title_en, built_title_de, built_title_az, built_intro_en, built_intro_de, built_intro_az, client_name_en, client_name_de, client_name_az, client_text_en, client_text_de, client_text_az, client_link_en, client_link_de, client_link_az, page_cta_en, page_cta_de, page_cta_az, meta_description_en, meta_description_de, meta_description_az, updated_at) VALUES (1, 'ABOUT', 'ÜBER MICH', 'HAQQIMDA', 'One person builds it. One person answers you.', 'Eine Person baut es. Eine Person antwortet Ihnen.', 'Onu bir nəfər qurur. Sizə də bir nəfər cavab verir.', 'I''m Fuad Tanirverdiyev, the person behind BrightLoop. You talk to me, not an account manager, and the same person who quotes your project builds it. No wall of famous logos yet, so here''s what I''ve actually built.', 'Ich bin Fuad Tanirverdiyev, die Person hinter BrightLoop. Sie sprechen mit mir, nicht mit einem Account-Manager, und wer Ihr Angebot schreibt, baut auch Ihr Projekt. Große Kundenlogos gibt es noch nicht — dafür das, was ich tatsächlich gebaut habe.', 'Mən Fuad Tanirverdiyev, BrightLoop-un arxasındakı insanam. Siz akkaunt menecerlə yox, mənimlə danışırsınız, qiyməti verən də, layihəni quran da eyni adamdır. Hələ məşhur loqolardan ibarət portfel yoxdur, amma həqiqətən qurduğum real işlər var.', 'Warehouse_system
saas-reservations
as-artgroup', 'Warehouse_system
saas-reservations
as-artgroup', 'Warehouse_system
saas-reservations
as-artgroup', 'See what I''ve built', 'Meine Projekte ansehen', 'Nə qurduğuma baxın', 'Meet the person who''ll build your site or bot', 'Lernen Sie die Person kennen, die Ihre Website oder Ihren Bot baut', 'Saytınızı və ya botunuzu quran insanla tanış olun', 'I''m Fuad Tanirverdiyev, founder of BrightLoop. I''m a Python/Django developer, and I build websites, chatbots and automation, from custom admin panels to Telegram bots and n8n workflows. I started BrightLoop to build websites, chatbots and automation for small businesses that don''t have a tech team and don''t want a six-month agency project.', 'Ich bin Fuad Tanirverdiyev, Gründer von BrightLoop. Ich bin Python-/Django-Entwickler und baue Websites, Chatbots und Automatisierungen, von individuellen Admin-Oberflächen bis zu Telegram-Bots und n8n-Workflows. Ich habe BrightLoop gegründet, um Websites, Chatbots und Automatisierung für kleine Unternehmen zu bauen, die kein Technikteam haben und kein sechsmonatiges Agenturprojekt wollen.', 'Mən Fuad Tanirverdiyev, BrightLoop-un qurucusuyam. Mən Python/Django developerəm, sayt, çatbot və avtomatlaşdırma qururam: fərdi admin panellərdən Telegram botlarına və n8n workflow-larına qədər. BrightLoop-u texniki komandası olmayan və altı aylıq agentlik layihəsi istəməyən kiçik bizneslər üçün sayt, çatbot və avtomatlaşdırma qurmaq üçün yaratdım.', 'How I work', 'So arbeite ich', 'Necə işləyirəm', 'You get a fixed quote before any work starts. No hourly surprises.
Websites take 1–2 weeks. Chatbots and automation take 1–3 weeks.
You deal with me directly, start to finish.
Plain language, no jargon. If something can''t be done well, I''ll say so.', 'Sie erhalten vor Projektbeginn ein Festpreis-Angebot. Keine Überraschungen nach Stunden.
Websites dauern 1–2 Wochen, Chatbots und Automatisierung 1–3 Wochen.
Sie sprechen direkt mit mir, vom Start bis zur Übergabe.
Klare Sprache, kein Fachjargon. Wenn etwas nicht sinnvoll machbar ist, sage ich es.', 'İş başlamazdan əvvəl sabit qiymət təklifi alırsınız. Saatlıq sürprizlər yoxdur.
Saytlar 1–2 həftə, çatbot və avtomatlaşdırma 1–3 həftə çəkir.
Əvvəldən sona birbaşa mənimlə işləyirsiniz.
Sadə dil, jarqonsuz. Nəsə yaxşı alınmayacaqsa, deyirəm.', 'What I''ve built', 'Was ich gebaut habe', 'Nə qurmuşam', 'BrightLoop is new, so I won''t dress it up with vague claims. These are real projects I built myself:', 'BrightLoop ist neu, deshalb gibt es hier keine vagen Versprechen. Das sind echte Projekte, die ich selbst gebaut habe:', 'BrightLoop yenidir, ona görə qeyri-müəyyən iddialar yoxdur. Bunlar özümün qurduğum real layihələrdir:', 'as-artgroup', 'as-artgroup', 'as-artgroup', 'A website in Azerbaijani and Russian that I built for a client, AS-ART Group, an events and concert organiser, with an admin panel for managing and translating content, SEO-friendly URLs and a REST API. Built with Django, PostgreSQL, Redis and Docker. Status: finished.', 'Eine Website auf Aserbaidschanisch und Russisch, die ich für einen Kunden, AS-ART Group, einen Veranstalter von Events und Konzerten, gebaut habe, mit Admin-Bereich zum Verwalten und Übersetzen der Inhalte, SEO-freundlichen URLs und REST-API. Gebaut mit Django, PostgreSQL, Redis und Docker. Status: abgeschlossen.', 'Müştəri olan AS-ART Group (tədbir və konsert təşkilatçısı) üçün qurduğum, Azərbaycan və rus dillərində sayt: məzmunu idarə və tərcümə etmək üçün admin panel, SEO dostu URL-lər və REST API. Django, PostgreSQL, Redis və Docker ilə qurulub. Status: tamamlanıb.', 'https://github.com/fuad888/as-artgroup', 'https://github.com/fuad888/as-artgroup', 'https://github.com/fuad888/as-artgroup', 'Tell me what you need via the contact form or the WhatsApp button, and I''ll reply with a fixed quote.', 'Schreiben Sie mir über das Kontaktformular oder den WhatsApp-Button, ich melde mich mit einem Festpreis-Angebot.', 'Nəyə ehtiyacınız olduğunu əlaqə formu və ya WhatsApp düyməsi ilə yazın, sabit qiymət təklifi ilə cavab verəcəyəm.', 'Meet Fuad Tanirverdiyev, BrightLoop''s founder: a Python/Django developer building websites, chatbots and automation for small businesses without a tech team.', 'Lernen Sie Fuad Tanirverdiyev kennen, Gründer von BrightLoop: Python/Django-Entwickler für Websites, Chatbots und Automatisierung für kleine Unternehmen.', 'BrightLoop-un təsisçisi Fuad Tanirverdiyev: texniki komandası olmayan kiçik bizneslər üçün sayt, chatbot və avtomatlaşdırma quran Python/Django developer.', 0);
