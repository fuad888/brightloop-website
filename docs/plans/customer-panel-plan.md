# Customer Panel modulu — icra planı (Buraxılış 1)

**Qovluq:** `src/customer/` · **Flag:** `CUSTOMER_LIVE` · **Ödənişdən asılılıq:** yoxdur (yalnız `src/payments/api.ts`, `null` provayderlə)
**Qərarlar mənbəyi:** `docs/customer-module-plan.md` (§1–§14, §17) · UX riskləri: `docs/customer-module-ux-risks.md`
**Prototip məcburi spesifikasiyadır:** `docs/prototype/` (EN/DE/AZ ekranlar + `emails.md`) sahib tərəfindən təsdiqləndikdən sonra hər mərhələnin qəbul meyarına daxildir — kodlanan ekran, mətn və e-poçt prototipə uyğun olmalıdır; fərq yalnız sahibin razılığı ilə. Prototip qovluğu PR ilə `main`-ə birləşdirilir.
**Qayda:** heç bir mərhələ buraxılmır. Hər mərhələ: icra → `/verify` → `security-reviewer` + `code-reviewer` → hesabat → sahibin icazəsi → növbəti mərhələ.

---

## Əhatə

**Daxildir:**
- qeydiyyat və giriş (fərdi/şirkət), e-poçt təsdiqi (link + 6 rəqəmli kod), 2FA;
- profil, sessiyalar, məlumat ixracı, hesabın silinməsi;
- dashboard, bildiriş mərkəzi, e-poçtlar (Resend);
- Pricing → səbət → satıcıya görə sifarişlər, 50/50 hesabı;
- manual ödəniş, qaimə e-poçtu, qəbz nömrələri, payment request (manual);
- sifariş statusları və tarixçə, satıcıya bağlı sifariş çatı;
- dinamik formalar (autosave), private fayllar (25 MB), Support;
- superadmin bölmələri, member `/admin/my/orders` və payouts hesabatı;
- hüquqi səhifələr, cron.

**Daxil deyil (Buraxılış 2-yə aiddir):** Pay düyməsi, Payriff, kartlar, AutoPay, abunəlik ödənişi, refund API, loading ekranı.

## Əlaqə sərhədləri
- **Əsas sayt → customer:** yalnız `src/customer/public.ts`.
- **customer → payments:** yalnız `src/payments/api.ts`.
- **payments → customer:** import yoxdur; `PaymentEvents` callback-ləri (`onPaid`, `onFailed`, `onRefunded`) customer tərəfindən qeydiyyatdan keçirilir.
- **URL-lər:** `/account/*`, `/cart/*` — `/{lang}/` altında deyil, hamısı `Cache-Control: private, no-store`.

---

## Mərhələ A — Alətlər ✅ (hazırdır, commit olunmayıb)
Hook-lar (push, deploy, `--remote` və köhnə migration-ların dəyişdirilməsi bloklanır; typecheck), `/verify`, `/create-migration`, `security-reviewer`, `customer-module-dev`, `AGENTS.md`, `CLAUDE.md`.
**Qəbul meyarı:** hook testləri 13/13 keçir. Köhnə smoke testin bazisi: 256 keçir, 5 əvvəldən mövcud xəta.

---

## Mərhələ 0 — Prototip (dizayn təsdiqi)
**Məqsəd:** kod yazmazdan əvvəl ekranların görünüşü və mətnləri sahib tərəfindən təsdiqlənsin.

**İşlər:**
- statik HTML prototip — saytın `style.css`/`app.css`, `glass-card`, `btn` class-ları ilə, EN və AZ;
- desktop və mobil;
- ekranlar:
  1. register (canlı şifrə checklist-i, razılıq, “Spam-ı yoxlayın” ekranı, 6 rəqəmli kod);
  2. login + 2FA;
  3. dashboard (banner, bloklar, boş vəziyyətlər);
  4. səbət (satıcıya görə qruplar, 50% izahı);
  5. checkout (razılıqlar, manual ödəniş mesajı);
  6. sifariş detalı + çat + fayllar;
  7. forma doldurma;
  8. ödənişlər və qaimə görünüşü;
  9. Support;
  10. profil və təhlükəsizlik (2FA, sessiyalar, ixrac, silmə);
  11. member-in sifariş görünüşü;
  12. superadmin sifariş görünüşü;
- header ikonları (istifadəçi + səbət) və Pricing kartında iki düymə;
- e-poçt şablonlarının mətn qaralamaları (EN və AZ): xoş gəldin + bələdçi, təsdiq kodu, şifrə bərpası, sifariş yaradıldı, depozit/yekun ödəniş tələbi, ödəniş təsdiqi qaiməsi, yeni mesaj, yeni forma, status dəyişikliyi, Support cavabı.

**Fayllar:** `docs/prototype/*.html` (saytın koduna toxunmur).
**Qəbul meyarı:** sahib bütün ekranları və e-poçt mətnlərini təsdiqləyir. Düzəlişlər bu mərhələdə edilir.

---

## Mərhələ B — Auth və hesab
**Məqsəd:** müştəri qeydiyyatdan keçir, təsdiqləyir, daxil olur və hesabını idarə edir. Admin auth-a toxunulmur.

**Migration `0009_customer_accounts.sql`:**
- `customer_accounts`: e-poçt (unikal, NOCASE), şifrə hash/salt/iter, `account_type`, dil, status, `email_verified_at`, səhv cəhdlər, kilid, vaxt sahələri;
- `customer_profiles`: ad, şirkət adı, əlaqə şəxsi, ölkə; telefon, ünvan və VÖEN **şifrələnmiş**;
- `customer_sessions`: sha256 id, account, csrf, `created/expires/last_seen`, user-agent xülasəsi;
- `customer_tokens`: sha256, məqsəd (`verify_link`, `verify_code`, `reset`), müddət, istifadə vaxtı, cəhd sayı;
- `customer_mfa`: TOTP secret (şifrələnmiş), aktiv, `last_step`, bərpa kodlarının hash-ləri;
- `email_domain_blocklist`: domen siyahısı.

**İşlər:**
- `src/customer/index.ts` router:
  - `CUSTOMER_LIVE` flag-ı; cədvəl yoxdursa 503;
  - `no-store`, `noindex`, `sameOrigin`, bodyLimit, request id;
- `src/customer/public.ts`, `src/index.tsx`-də qoşulma;
- `src/env.ts`: yeni var və secret tipləri;
- `security.ts`:
  - `__Host-bl_csid` (Lax), pre-login CSRF cookie;
  - `safeNext()`, `requireCustomer`, `requireVerified`;
  - AES-GCM sahə şifrələməsi (`CUSTOMER_DATA_KEY`);
- qeydiyyat:
  - Turnstile, IP limiti;
  - e-poçt yoxlaması: format → disposable blocklist → MX (DoH, 1 gün cache, DNS cavab verməsə keçir);
  - şifrə qaydası (≥10, kiçik + böyük hərf, xüsusi simvol) + HIBP;
  - Terms/Privacy razılığı (`consents` — `0010`-dan əvvəl lazımdırsa `0009`-a daxil edilir);
  - eyni cavab (enumeration yoxdur);
- e-poçt təsdiqi: link (24 saat) və 6 rəqəmli kod (10 dəq, 5 cəhd); “yenidən göndər” (rate limit);
- login: dummy PBKDF2, hesab kilidi (5 səhv → 15 dəq), IP limiti, yeni sessiya, 2FA mərhələsi;
- logout, “bütün cihazlardan çıx”, sessiya siyahısı;
- şifrə bərpası: link 1 saat, tək istifadə, bütün sessiyaları silir;
- 2FA (opsional): QR, təsdiq kodu, 10 bərpa kodu, söndürmə (şifrə + kod), TOTP replay bloku;
- profil redaktəsi: fərdi/şirkət sahələri, dil seçimi (profil dili `bl_lang`-dan üstündür);
- hesabın silinməsi:
  - şifrə ilə təsdiq;
  - açıq sifariş və ya balans varsa bloklanır və izah edilir;
  - şəxsi məlumat silinir/anonimləşdirilir, maliyyə qeydləri qalır;
- 2FA sıfırlanması (superadmin, Support vasitəsilə, audit).

**Testlər (`scripts/customer-smoke.mjs`):**
- flag bağlı → 404;
- qeydiyyat: disposable/MX rəddi, şifrə qaydası, sızmış şifrə, razılıq məcburiyyəti, enumeration-un olmaması;
- verify: link, kod, kodun təkrar istifadəsi, 5 səhv;
- login: kilid, 2FA axını, bərpa kodu;
- reset: tək istifadə, sessiyaların silinməsi;
- CSRF və yad Origin; `no-store` header-i;
- `next=//evil.com` rədd olunur;
- şifrələnmiş sahələr DB-də açıq mətndə deyil;
- admin login dəyişməyib (köhnə smoke testin bazisi).

**Qəbul meyarı:** müştəri qeydiyyatdan keçir, təsdiqləyir, daxil olur, profilini və təhlükəsizliyini idarə edir. Admin sistemi dəyişməyib.
**Sahibin addımları:** `0009`-u staging-ə (sonra canlıya) tətbiq etmək; `CUSTOMER_DATA_KEY` secret-i.

---

## Mərhələ C — Dashboard, bildirişlər, e-poçt
**Məqsəd:** müştəri öz panelini görür, bildiriş və e-poçtlar işləyir.

**Migration `0010_customer_notifications.sql`:** `audit_log.actor_type`, `notifications`, `email_outbox` (migration-lar mərhələ ardıcıllığı ilə nömrələnir).

**İşlər:**
- layout: saytın header/footer-i, Pixel/GA/chat widget yüklənmir, `account.js`;
- naviqasiya (sahibin qərarı):
  - header-də istifadəçi və səbət ikonları (`bl_cart_n` cookie);
  - login vəziyyəti şəxsi məlumatsız `bl_li=1` cookie-si ilə JS tərəfindən göstərilir (HTML cache-də hamı üçün eyni qalır): login olmayan — ikon + “Daxil ol” (desktop), mobil menyuda “Daxil ol / Qeydiyyat”; login olan — ikonda yaşıl nöqtə, ipucu “Hesabım”, mobil menyuda “Hesabım” və “Çıxış”; cookie logout-da silinir, yalnız göstəriş üçündür (giriş hüququ vermir);
  - mobil menyuda “Hesabım”, footer link;
  - `src/views/layout.tsx`-də `customerLive` prop-u;
- dashboard blokları: aktiv sifarişlər, “Sizin cavabınız lazımdır”, oxunmamış mesajlar, son ödənişlər, bildirişlər; boş vəziyyətlər; e-poçt təsdiqi banner-i;
- `notifications`: daxili bildiriş mərkəzi (oxundu/oxunmadı), `dedupe_key`;
- e-poçt:
  - `EmailSender` adapteri (Resend);
  - şablonlar (HTML + mətn, 3 dil, Mərhələ 0-da təsdiqlənmiş mətnlər);
  - növbə və cron ilə təkrar cəhd;
  - `EMAIL_DEV_LOG` yalnız lokalda;
  - çat bildirişində mesaj mətni yoxdur;
- xoş gəldin + bələdçi e-poçtu (qeydiyyat anında, təsdiq linki/kodu ilə birlikdə);
- məlumat ixracı (JSON);
- tarixlər müştərinin saat qurşağında (`account.js` ilə);
- `audit()`-a `actorType` (member/superadmin baxışları üçün).

**Testlər:**
- dashboard yalnız öz məlumatını göstərir;
- `notifications` dedupe;
- e-poçt növbəsi (dev log);
- ixrac yalnız öz məlumatını verir;
- ictimai səhifələrdə şəxsi məlumat yoxdur (cache təhlükəsizliyi).

**Qəbul meyarı:** müştəri hesabına daxil olanda öz panelini 3 dildə görür. Staging-dən test e-poçtu gəlir.
**Sahibin addımları:** `0010` migration-unu tətbiq etmək; `RESEND_API_KEY` (staging və canlı üçün ayrıca), `EMAIL_FROM`; Resend-də “Verified” statusu.

---

## Mərhələ D1 — Səbət, sifariş, manual ödəniş
**Məqsəd:** müştəri Pricing-dən sifariş verir, depozit manual qəbul olunur, qaimə avtomatik gedir.

**Migration `0011_customer_commerce.sql`** (yalnız Buraxılış 1 üçün lazım olan cədvəllər):
- `consents`, `carts`, `cart_items`;
- `orders`: `public_no`, `seller_user_id`, status, `payment_status`, `total/deposit/balance_cents`, göstərilən/tutulan valyuta, `idempotency_key`;
- `order_items` (snapshot), `order_status_history`, `payment_requests`;
- `payments` (`provider`: `manual` | `payriff`), `payment_allocations`.

**Migration `0012_customer_finance.sql`:** `receipt_counters`, `member_payouts` (`fx_rates` Buraxılış 2-də istifadə olunur, cədvəl əvvəlcədən yaradıla bilər).

**İşlər:**
- paketlərin xidmətlərə bağlanması (sahibin qərarı, variant b):
  - additive migration: `service_prices` (`service_id`, `price_id`, `sort`) — mövcud `services`/`prices` cədvəllərinə toxunulmur;
  - admin-də paketin formunda “Aid olduğu xidmət(lər)” sahəsi;
  - Services səhifəsində (`/{lang}/services` və xidmət detalı) həmin xidmətin paketləri “Səbətə əlavə et” düyməsi ilə; bağlı paket yoxdursa “Paketlərə bax” (Pricing) linki;
- “Səbətə əlavə et” davranışı (sahibin qərarı):
  - **yalnız səbətə əlavə edir, ödənişə və ya səbətə yönləndirmir**; səhifədə qısa təsdiq (“Səbətə əlavə olundu · Səbətə bax”) və header-də səbət sayı yenilənir;
  - JS ilə `fetch` POST (same-origin) → JSON; JS olmadan form POST → eyni səhifəyə 303 qayıdış;
  - müştəri səbətə özü keçir və sifarişi oradan verir;
- Pricing:
  - `PriceCard`-da “Səbətə əlavə et” (əsas) və “Sual ver” (ikinci dərəcəli);
  - Custom paketdə yalnız əlaqə düyməsi;
  - kartda “50% sifarişdə, 50% təhvildə” qeydi;
- səbət:
  - anonim (`__Host-bl_cart` + DB); **login və ya qeydiyyatdan sonra səbət sıfırlanmır** — anonim səbət hesabın səbəti ilə birləşdirilir (eyni paket təkrarlanmır); e-poçt təsdiqi gözlənilərkən də saxlanılır;
  - satıcıya görə qruplaşdırılır; təsdiq gözlənilərkən səbət saxlanılır;
- checkout:
  - qiymətlər serverdə yenidən oxunur (`loadContent`);
  - razılıqlar (Terms, Refund) qeyd olunur;
  - satıcıya görə sifarişlər yaranır (snapshot, depozit/qalıq), idempotency;
- ödəniş:
  - `payments/api.startCheckout()` → `{ manual: true }`;
  - müştəri “Sifarişiniz qəbul olundu — ödəniş üçün sizinlə əlaqə saxlayacağıq” görür;
  - sahibə bildiriş gedir;
- manual ödəniş:
  - superadmin formu (metod, məbləğ, referans), audit;
  - `payments/api.recordManualPayment()` → allocations → `onPaid` → sifariş `confirmed`;
- ödəniş təsdiqi qaiməsi: Resend ilə avtomatik, ardıcıl nömrə (`BL-2026-000123`), hesabda çap görünüşü;
- payment request (superadmin): yaratmaq/göndərmək; müştəri hesabında görür; ödəniş manual qeyd olunur;
- ödəniş tarixçəsi (müştəri və superadmin);
- 14 gün ödənilməyən sifarişin ləğvi və 3 gün əvvəl xatırlatma (cron, Mərhələ H1-də qoşulur, məntiq burada).

**Testlər:**
- qiymət manipulyasiyası;
- snapshot qiymət dəyişikliyindən sonra dəyişmir;
- satıcıya görə bölünmə;
- dublikat checkout → bir sifariş dəsti;
- manual ödəniş yalnız superadmin edir (member/editor → 403);
- qaimə nömrələri ardıcıldır;
- IDOR (2 müştəri);
- `src/customer` yalnız `payments/api`-ni import edir.

**Qəbul meyarı:** müştəri sifariş verir. Superadmin depoziti manual qeyd edir. Müştəri qaiməni e-poçtla alır və sifariş “İş gedir” olur.
**Sahibin addımları:** `0011` və `0012` migration-larını tətbiq etmək.

---

## Mərhələ E — Sifarişlərin idarəsi (müştəri, superadmin, member)
**Məqsəd:** sifarişin gedişi hər tərəfə düzgün görünür.

**İşlər:**
- müştəri:
  - sifariş siyahısı və detalı;
  - sadə status (6 vəziyyət) və tarixçə;
  - yekun ödəniş tələbi görünür;
- superadmin (`/admin/customers`, `/admin/orders`):
  - **məcburi 2FA**;
  - müştəri profili (VÖEN yalnız ehtiyac olduqda açılır, audit);
  - sifarişlər, status dəyişmə, ləğv;
  - e-poçtu əl ilə təsdiqləmək;
  - bütün çatları izləmək;
- member (`/admin/my/orders`):
  - yalnız `seller_user_id = öz id-si` olan sifarişlər;
  - iş statusları (`in_progress`, `client_review`, `revision`, “Yekun ödənişə hazırdır”);
  - ödəniş/kart detalı və müştərinin digər sifarişləri görünmür;
  - audit;
- “Yekun ödənişə hazırdır” → `final_payment_due` → qalıq üçün payment request avtomatik yaranır, müştəriyə e-poçt gedir;
- yekun ödəniş manual qeyd olunanda status avtomatik `completed` olur;
- member payouts hesabatı:
  - superadmin: hər member üçün ödənilməli pay, “ödənildi” qeydi (referans, audit), komissiya 0%;
  - member: yalnız öz hesabatı;
- member deaktiv ediləndə: sifarişləri superadmin-ə keçir, müştəriyə bildiriş gedir.

**Testlər:**
- member çarpaz giriş (2 member) → 404;
- member ödəniş detalı görmür;
- editor customer admin-ə girə bilmir;
- 2FA-sız superadmin customer bölməsinə buraxılmır;
- status tarixçəsi;
- `final_payment_due` → payment request yaranır.

**Qəbul meyarı:** müştəri sifarişin gedişini görür. Superadmin hər şeyi, member isə yalnız öz sifarişlərini idarə edir.

---

## Mərhələ G — Əməkdaşlıq: çat, formalar, fayllar, Support
**Məqsəd:** satıcı ilə müştəri sifariş üzrə yazışır, forma və fayl mübadiləsi aparır, ümumi suallar üçün Support var.

**Migration `0013_customer_collab.sql`:** `conversations`, `messages`, `conversation_reads`, `forms`, `form_versions`, `form_responses`, `customer_files`, `support_tickets`, `csp_reports` (`notifications` artıq `0010`-dadır).

**İşlər:**
- sifariş çatı:
  - satıcı (member və ya sahib) ilə müştəri yazışır, superadmin izləyir və yaza bilir;
  - oxunmamış mesaj sayı (polling); mesaj tarixçəsi; revizya tələbi tipi;
  - ekranda izah mətni;
- form builder (satıcı və superadmin):
  - sahələr: Short/Long Text, Email, Phone, URL, Single/Multi Select, Date, File;
  - məcburi sahələr; versiyalar dəyişməzdir;
- forma doldurma: **autosave qaralama**, göndərmə, statuslar (`draft` → `sent` → `in_progress` → `submitted` → `reviewed` / `needs_changes`);
- fayllar:
  - R2 `c/<hex>`, bayt allowlist (jpg/png/webp/gif/pdf/docx/xlsx/mp4/zip);
  - 25 MB limit, hesab kvotası;
  - endirmə yalnız sahib müştəri, satıcı və superadmin üçün; `attachment`, `nosniff`, sandbox CSP, `no-store`;
- Support:
  - ticket yaratmaq (mövzu, istəyə görə sifarişə istinad), mesajlar və fayllar, statuslar;
  - superadmin cavab verir;
- bildirişlər: yeni mesaj, yeni forma, düzəliş tələbi, Support cavabı (daxili + e-poçt).

**Testlər:**
- çat/fayl/forma/ticket IDOR (müştəri və member);
- yad fayl → 404; `.html` və saxta tip rədd olunur;
- 25 MB-dan böyük fayl → aydın xəta;
- forma versiyası dəyişəndə köhnə cavab saxlanılır;
- autosave;
- mesajda `<script>` escape olunur.

**Qəbul meyarı:** satıcı ilə müştəri sifariş üzrə iki tərəfli yazışır. Forma göndərilir və doldurulur, fayllar təhlükəsiz paylaşılır. Support işləyir.
**Sahibin addımları:** `0013` migration-unu tətbiq etmək.

---

## Mərhələ H1 — Yekun və canlıya çıxış (Buraxılış 1)
**Məqsəd:** modul canlıya hazırdır.

**İşlər:**
- cron (`wrangler.jsonc`, gündəlik):
  - vaxtı keçmiş payment request-lər;
  - 14 günlük ləğv və xatırlatma;
  - blocklist yenilənməsi;
  - e-poçt növbəsi;
  - köhnə sessiya və token-lərin təmizlənməsi;
- hüquqi səhifələr (`/{lang}/terms`, `/refund-policy`; `/subscription-terms` Buraxılış 2 ilə açılır):
  - `docs/legal/` mətnləri, `[...]` yerləri sahib doldurur;
  - DE tərcümə;
  - footer linkləri;
- Privacy əlavələri (`docs/legal/privacy-additions.en.md`) → `legal.tsx` (3 dil);
- Pricing intro və chatbot mətnləri (50/50, “şəxsi sifariş → login/Support”);
- README bölməsi; staging `env.staging` (D1/R2/secret-lər);
- a11y yoxlaması; Playwright screenshot-ları (3 dil, desktop və mobil);
- tam təhlükəsizlik review (`security-reviewer`, `/security-review`), bütün smoke testlər;
- canlıya çıxış yoxlama siyahısı: migration-lar, secret-lər, `CUSTOMER_LIVE=true`, `PAYMENTS_LIVE=false`, rollback planı (flag → əvvəlki versiya → Time Travel).

**Qəbul meyarı:**
- `customer-smoke.mjs` tam keçir;
- köhnə smoke testdə yeni xəta yoxdur;
- staging-də sahib əl ilə tam ssenarini keçir: qeydiyyat → sifariş → manual depozit → çat/forma/fayl → yekun ödəniş → tamamlandı;
- sahib canlıya çıxışı təsdiqləyir.
