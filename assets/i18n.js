document.documentElement.classList.add("js");

(function () {
  var AZ = {
    "meta.title": "BrightLoop — Veb saytlar, AI chatbotlar və avtomatlaşdırma",

    "nav.services": "Xidmətlər",
    "nav.process": "Proses",
    "nav.pricing": "Qiymətlər",
    "nav.faq": "Suallar",
    "nav.cta": "Əlaqə",

    "hero.title": '<span class="line">Biznesinizi</span><span class="line line--accent">AI ilə</span><span class="line">böyüdürük.</span>',
    "hero.sub": "Yerli və beynəlxalq şirkətlər üçün müasir veb saytlar hazırlayır, ağıllı chatbotlar qurur və təkrarlanan işləri avtomatlaşdırırıq.",
    "hero.cta1": "Layihəyə başla",
    "hero.cta2": "Xidmətlərə bax",
    "hero.card1.t": "🌐 Veb saytlar",
    "hero.card1.d": "Sürətli, SEO-ya hazır, müştəri gətirən saytlar",
    "hero.card2.t": "🤖 AI chatbotlar",
    "hero.card2.d": "24/7 dəstək və satış, istənilən dildə",
    "hero.card3.t": "⚙️ Avtomatlaşdırma",
    "hero.card3.d": "Özü-özünə işləyən proseslər",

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

    "services.title": "Biznesinizi böyütməyin üç yolu",
    "services.web.t": "Veb saytların hazırlanması",
    "services.web.d": "Ziyarətçiləri ödəniş edən müştərilərə çevirmək üçün sürətli, SEO-ya hazır fərdi saytlar və landing səhifələr. Yerli və beynəlxalq auditoriya üçün.",
    "services.web.l1": "Responsiv, mobil-öncəlikli dizayn",
    "services.web.l2": "SEO və sürət optimallaşdırması",
    "services.web.l3": "E-ticarət və onlayn rezervasiyaya hazır",
    "services.web.l4": "Çoxdilli (AZ/EN) dəstək",
    "services.bot.t": "AI chatbotlar",
    "services.bot.d": "Saytınız, Instagram və WhatsApp üçün ağıllı chatbotlar: dəstək və satışı 24/7, istənilən dildə aparır.",
    "services.bot.l1": "Sayt vidceti, WhatsApp və Instagram DM",
    "services.bot.l2": "Qiymət, menyu və ya FAQ-ınıza əsasən cavab verir",
    "services.bot.l3": "Lazım olanda söhbəti əməkdaşa ötürür",
    "services.bot.l4": "Müraciət və rezervasiyaları toplayır",
    "services.bot.try": "Demo botumuzu sınayın →",
    "services.auto.t": "Biznes avtomatlaşdırması",
    "services.auto.d": "Alətlərinizi birləşdirir və təkrarlanan işləri avtomatlaşdırırıq: müraciətlərin toplanmasından hesabatlara qədər.",
    "services.auto.l1": "Yeni müraciət → CRM və ya Google Sheets + dərhal bildiriş",
    "services.auto.l2": "Avtomatik cavablar və xatırlatmalar",
    "services.auto.l3": "Planlı hesab-fakturalar, hesabatlar və bildirişlər",
    "services.auto.l4": "API ilə fərdi inteqrasiyalar",

    "why.title": "Sürətlə irəliləmək istəyən bizneslər üçün",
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
    "pricing.once": "birdəfəlik layihə",
    "pricing.popular": "Ən populyar",
    "pricing.p1.t": "Başlanğıc",
    "pricing.p1.l1": "1 landing səhifə və ya sayt",
    "pricing.p1.l2": "5 bölməyədək",
    "pricing.p1.l3": "Əsas SEO quraşdırması",
    "pricing.p1.l4": "Email dəstəyi",
    "pricing.p1.cta": "Başla",
    "pricing.p2.t": "Böyümə",
    "pricing.p2.l1": "Tam çoxsəhifəli sayt",
    "pricing.p2.l2": "AI chatbot inteqrasiyası",
    "pricing.p2.l3": "Əsas avtomatlaşdırma prosesləri",
    "pricing.p2.l4": "30 gün dəstək",
    "pricing.p2.cta": "Layihəyə başla",
    "pricing.p3.t": "Korporativ",
    "pricing.p3.price": "Fərdi",
    "pricing.p3.note": "miqyasınıza uyğun",
    "pricing.p3.l1": "Bir neçə sayt və ya tətbiq",
    "pricing.p3.l2": "Qabaqcıl AI və avtomatlaşdırma",
    "pricing.p3.l3": "Xüsusi inteqrasiya işləri",
    "pricing.p3.l4": "Prioritet dəstək",
    "pricing.p3.cta": "Bizimlə danışın",

    "faq.title": "Suallar və cavablar",
    "faq.1.q": "Adi layihə nə qədər çəkir?",
    "faq.1.a": "Əksər saytlar 1–2 həftəyə hazır olur; chatbot və avtomatlaşdırmalar mürəkkəblikdən asılı olaraq adətən 1–3 həftə çəkir.",
    "faq.2.q": "Sayt və kod kimə məxsus olur?",
    "faq.2.a": "Sizə. Son ödənişdən sonra sayt, onun kodu, domen və bütün məzmun sizin olur.",
    "faq.3.q": "İşə düşdükdən sonra əlavə xərclər olurmu?",
    "faq.3.a": "Adətən az olur: domen (ildə təxminən $10–20) və hosting; əksər saytlar üçün hosting pulsuz və ya ucuzdur. AI chatbotların isə mesaj sayına görə istifadə haqqı var; bunu başlamazdan əvvəl sizinlə birlikdə hesablayırıq.",
    "faq.4.q": "Başlamaq üçün məndən nə lazımdır?",
    "faq.4.a": "Loqonuz, biznesiniz haqqında əsas məlumatlar və varsa şəkillər. Mətn və ya şəkil hələ yoxdursa, mətnlərin yazılmasında və stok şəkillərdə kömək edirik.",
    "faq.5.q": "Neçə düzəliş daxildir?",
    "faq.5.a": "Hər mərhələdə iki düzəliş raundu. Layihənin həcmini dəyişən böyük dəyişikliklər ayrıca qiymətləndirilir.",
    "faq.6.q": "Beynəlxalq müştərilərlə işləyirsiniz?",
    "faq.6.a": "Bəli. Çoxdilli sayt və botlar hazırlayır, müxtəlif saat qurşaqlarındakı müştərilərlə işləyirik.",
    "faq.7.q": "İstifadə etdiyimiz alətlərlə inteqrasiya edə bilərsiniz?",
    "faq.7.a": "Əksər CRM, mesajlaşma platformaları və biznes alətlərinə API və ya hazır inteqrasiyalar vasitəsilə qoşuluruq.",
    "faq.8.q": "İşə düşdükdən sonra nə olur?",
    "faq.8.a": "Hər paketə dəstək müddəti daxildir, sonra isə davamlı texniki dəstək və təkmilləşdirmə planları təklif edirik.",
    "faq.9.q": "Ödəniş necə aparılır?",
    "faq.9.a": "Layihələr mərhələlərə bölünür: adətən 50% əvvəlcədən, 50% təhvildə.",

    "cta.title": "Biznesinizi onlayn böyütməyə hazırsınız?",
    "cta.sub": "Nəyə ehtiyacınız olduğunu yazın. 24 saat ərzində cavab veririk.",
    "cta.btn": "Danışaq",

    "contact.title": "Gəlin birlikdə yaradaq",
    "contact.sub": "Layihəniz haqqında bir neçə detal yazın, tezliklə sizinlə əlaqə saxlayaq.",
    "form.name": "Adınız",
    "form.email": "Email",
    "form.service": "Nəyə ehtiyacınız var?",
    "form.opt.web": "Veb sayt",
    "form.opt.bot": "AI chatbot",
    "form.opt.auto": "Avtomatlaşdırma",
    "form.opt.p1": "Başlanğıc paketi",
    "form.opt.p2": "Böyümə paketi",
    "form.opt.p3": "Korporativ paket",
    "form.opt.other": "Başqa bir şey",
    "form.message": "Mesaj",
    "form.submit": "Mesajı göndər",
    "form.note": 'Mesajınız birbaşa komandamıza çatır. <a href="/privacy">Gizlilik siyasəti</a>.',

    "footer.rights": "Bütün hüquqlar qorunur.",
    "footer.privacy": "Gizlilik",
    "footer.impressum": "Hüquqi məlumat",

    "chat.launcher": "AI ilə danış",
    "chat.title": "BrightLoop köməkçisi",
    "chat.subtitle": "AI demo · saniyələr içində cavab",
    "chat.placeholder": "Sualınızı yazın…",
    "chat.note": "AI səhv edə bilər. Qiymət və detalları komandamız təsdiqləyir."
  };

  // Strings used only from JavaScript (not present in the HTML).
  var MSG = {
    en: {
      "form.invalid": "Please fill in your name, a valid email, and a message.",
      "form.sending": "Sending…",
      "form.sent": "Thanks! Your message was sent. We'll reply within 24 hours.",
      "form.failed": "Couldn't send right now. Please message us on WhatsApp or by email.",
      "chat.greeting": "Hi! I'm BrightLoop's AI assistant, a live example of the chatbots we build. Ask me about our services, prices, or timelines.",
      "chat.error": "Sorry, I can't answer right now. Message us on WhatsApp: +994 50 442 22 24.",
      "chat.busy": "You're sending messages quickly. Please wait a moment and try again.",
      "chat.q.price": "Prices",
      "chat.a.price": "Fixed-price projects: Starter $450 (1 landing page or site, up to 5 sections, basic SEO), Growth $1,350 (multi-page site, AI chatbot, core automations, 30 days of support), and Enterprise with a custom quote. Tell me about your project and I'll suggest the right one.",
      "chat.q.time": "How long does it take?",
      "chat.a.time": "Most websites launch in 1–2 weeks. Chatbots and automations usually take 1–3 weeks, depending on complexity.",
      "chat.q.bot": "What can a chatbot do?",
      "chat.a.bot": "Our chatbots work on your website, WhatsApp, and Instagram DM. They answer from your prices, menu, or FAQ 24/7 in any language, collect leads and bookings, and hand the chat to a person when needed.",
      "chat.q.contact": "Talk to a person",
      "chat.a.contact": "Sure! Message us on WhatsApp at +994 50 442 22 24, email office@brightloop.live, or use the contact form on this page. We reply within 24 hours."
    },
    az: {
      "form.invalid": "Zəhmət olmasa adınızı, düzgün email ünvanınızı və mesajınızı yazın.",
      "form.sending": "Göndərilir…",
      "form.sent": "Təşəkkürlər! Mesajınız göndərildi. 24 saat ərzində cavab verəcəyik.",
      "form.failed": "Hazırda göndərmək alınmadı. Zəhmət olmasa WhatsApp və ya email ilə yazın.",
      "chat.greeting": "Salam! Mən BrightLoop-un AI köməkçisiyəm, qurduğumuz chatbotların canlı nümunəsi. Xidmətlərimiz, qiymətlər və ya müddətlər haqqında soruşun.",
      "chat.error": "Bağışlayın, hazırda cavab verə bilmirəm. WhatsApp-da yazın: +994 50 442 22 24.",
      "chat.busy": "Mesajları çox tez göndərirsiniz. Bir az gözləyib yenidən cəhd edin.",
      "chat.q.price": "Qiymətlər",
      "chat.a.price": "Sabit qiymətli layihələr: Başlanğıc $450 (1 landing səhifə və ya sayt, 5 bölməyədək, əsas SEO), Böyümə $1,350 (çoxsəhifəli sayt, AI chatbot, əsas avtomatlaşdırmalar, 30 gün dəstək), Korporativ isə fərdi qiymətlə. Layihənizdən danışın, sizə uyğun paketi deyim.",
      "chat.q.time": "Nə qədər vaxt çəkir?",
      "chat.a.time": "Əksər saytlar 1–2 həftəyə hazır olur. Chatbot və avtomatlaşdırmalar mürəkkəblikdən asılı olaraq adətən 1–3 həftə çəkir.",
      "chat.q.bot": "Chatbot nə edə bilər?",
      "chat.a.bot": "Chatbotlarımız saytınızda, WhatsApp və Instagram DM-də işləyir. Qiymət, menyu və ya FAQ-ınıza əsasən 24/7, istənilən dildə cavab verir, müraciət və rezervasiyaları toplayır, lazım olanda söhbəti əməkdaşa ötürür.",
      "chat.q.contact": "Əməkdaşla danış",
      "chat.a.contact": "Əlbəttə! WhatsApp-da +994 50 442 22 24 nömrəsinə, office@brightloop.live ünvanına yazın və ya bu səhifədəki əlaqə formundan istifadə edin. 24 saat ərzində cavab veririk."
    }
  };

  var EN = {};
  var current = "en";

  function readStoredLang() {
    try { return localStorage.getItem("bl-lang"); } catch (e) { return null; }
  }
  function storeLang(lang) {
    try { localStorage.setItem("bl-lang", lang); } catch (e) { /* storage unavailable */ }
  }

  function swap(selector, attr, read, write) {
    document.querySelectorAll(selector).forEach(function (el) {
      var key = el.getAttribute(attr);
      if (!(key in EN)) EN[key] = read(el);
      write(el, current === "az" && AZ[key] != null ? AZ[key] : EN[key]);
    });
  }

  function apply(lang) {
    current = lang === "az" ? "az" : "en";
    if (!("meta.title" in EN)) EN["meta.title"] = document.title;
    document.title = current === "az" ? AZ["meta.title"] : EN["meta.title"];
    document.documentElement.lang = current;

    swap("[data-i18n]", "data-i18n",
      function (el) { return el.textContent; },
      function (el, v) { el.textContent = v; });
    swap("[data-i18n-html]", "data-i18n-html",
      function (el) { return el.innerHTML; },
      function (el, v) { el.innerHTML = v; });
    swap("[data-i18n-placeholder]", "data-i18n-placeholder",
      function (el) { return el.getAttribute("placeholder"); },
      function (el, v) { el.setAttribute("placeholder", v); });

    var toggle = document.getElementById("langToggle");
    if (toggle) {
      toggle.textContent = current === "az" ? "EN" : "AZ";
      toggle.setAttribute("aria-label", current === "az" ? "Switch to English" : "Azərbaycan dilinə keç");
    }
    document.dispatchEvent(new CustomEvent("bl:langchange", { detail: { lang: current } }));
  }

  window.BL = {
    lang: function () { return current; },
    t: function (key) { return (MSG[current] && MSG[current][key]) || MSG.en[key] || key; },
    setLang: function (lang) { storeLang(lang); apply(lang); }
  };

  document.addEventListener("DOMContentLoaded", function () {
    var stored = readStoredLang();
    var browserAz = (navigator.language || "").toLowerCase().indexOf("az") === 0;
    apply(stored || (browserAz ? "az" : "en"));

    var toggle = document.getElementById("langToggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        window.BL.setLang(current === "az" ? "en" : "az");
      });
    }
  });
})();
