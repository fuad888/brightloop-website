# BrightLoop Customer Module — sayta əlavə etmə planı (yekun)

**Tarix:** 2026-12-02
**Status:** Sahib tərəfindən nəzərdən keçirilib. Qərarlar daxil edilib, icraya hazırdır.
**Əsas sənədlər:**
- `brightloop_customer_module_final_plan.md` — funksional spesifikasiya
- `docs/customer-module-audit.md` — repository auditi, risklər R1–R11

---

## 1. Məqsəd və əhatə

BrightLoop saytına müştəri hesabı modulu əlavə olunur. Modul eyni Worker, eyni D1 və eyni R2 üzərində işləyir, kodu ayrıca `src/customer/` qovluğunda saxlanılır.

Tərkibi:
- qeydiyyat və giriş (fərdi və şirkət hesabı);
- dashboard;
- Pricing → səbət → sifariş;
- 50/50 ödəniş modeli;
- admin-in göndərdiyi payment request-lər və aylıq abunəliklər;
- satıcıya bağlı sifariş çatı;
- dinamik formalar;
- private fayllar;
- Support;
- bildirişlər və e-poçtlar;
- hüquqi razılıqlar;
- komanda üzvlərinin öz sifarişlərinə çıxışı.

**Ödəniş provayderi hələ seçilməyib.** Ödəniş hissəsi provayder-agnostik adapter kimi yazılır və sonra API ilə qoşulur. Canlıda ödəniş funksiyaları flag ilə bağlı qalır.

**Prioritet:** müştəri təhlükəsizliyi və xətaların erkən aşkarlanması.

**İş qaydası:**
- `feature-dev` axını tətbiq olunur: hər mərhələdən sonra `/verify`, `security-reviewer` və `code-reviewer` işləyir, sonra sahibə hesabat verilir.
- Sahibin açıq icazəsi olmadan commit, push, deploy və `--remote` əmri yoxdur. Bunu `AGENTS.md` və hook-lar məcbur edir.

---

## 2. Mühitlər və flag-lar

| Mühit | Worker / D1 / R2 | `CUSTOMER_LIVE` | `PAYMENTS_LIVE` | Kim deploy edir |
| --- | --- | --- | --- | --- |
| Lokal (`wrangler dev`) | lokal | `true` | `true` (sandbox) | — |
| **Staging** | `brightloop-staging` / D1 `brightloop-staging` / R2 `brightloop-media-staging` | `true` | `true` (sandbox) | Sahib: `npx wrangler deploy --env staging` |
| **Canlı** (brightloop.live) | `brightloop` / `brightloop` / `brightloop-media` | `true` (hazır olanda) | **`false`** (ödəniş tam test olunana qədər) | Sahib: push → Workers Builds |

- **`CUSTOMER_LIVE`:** müştəri paneli, səbət, sifarişlər, çat, formalar, fayllar, Support. `"true"` deyilsə `/account`, `/cart` və `/webhooks` 404 qaytarır. Pricing düymələri və header ikonları görünmür.
- **`PAYMENTS_LIVE`:** Pay düymələri, saxlanmış kartlar, abunəlik ödənişi, webhook route-u. `"true"` deyilsə bunlar ümumiyyətlə render olunmur, route-lar 404 qaytarır.
- **Canlıda ödəniş bağlı olanda** müştəri “Sifariş ver — ödəniş üçün sizinlə əlaqə saxlayacağıq” görür. Bu dövrdə ödəniş sistemdən kənarda alınır (məs. bank köçürməsi). Superadmin onu **“manual ödəniş” qeydi** kimi daxil edir (bax §7.5).
- **Staging:**
  - real müştəri məlumatı yoxdur, `noindex`;
  - provayderin sandbox webhook-u staging URL-ə yönləndirilir;
  - öz secret-ləri var: `CUSTOMER_DATA_KEY`, provayder və e-poçt açarları.
- **Cədvəllər hələ yaradılmayıbsa** kod sınmır: migration tətbiq edilməyibsə customer route-ları 503/404 qaytarır, ictimai sayt əvvəlki kimi işləyir.

---

## 3. Arxitektura

### 3.1. Əsas qərarlar
- **Modul yeri:** `src/customer/`, `src/blog/` pattern-i ilə. `src/index.tsx`-də `app.route("/account")`, `app.route("/cart")`, `app.route("/webhooks")` qoşulur.
- **URL-lər `/{en,de,az}/` altında deyil.** Səbəb: `edgeCache` (`src/routes/public.tsx:29`) cavabı yalnız URL-ə görə cache-ləyir. Customer middleware hər cavaba `Cache-Control: private, no-store` və `X-Robots-Tag: noindex` qoyur.
- **Dil seçimi:** profil → `bl_lang` → `pickLang()`. Customer mətnləri `src/customer/i18n.ts`-dədir.
- **Auth admin-dən tam ayrıdır.**
  - Cədvəllər: `customer_accounts`, `customer_sessions`, `customer_tokens`.
  - Cookie: `__Host-bl_csid`, `SameSite=Lax`. Lax lazımdır, çünki ödəniş provayderindən geri qayıdan GET sorğusunda müştəri login qalmalıdır. POST-ları CSRF token və `sameOrigin()` qoruyur.
- **Admin koduna refactor edilmir.** `auth.tsx`-dəki export olunmayan `preToken`/`checkPre` customer modulunda ayrıca yazılır.
- **Kataloq kopyalanmır:** `prices`/`services` `loadContent()` ilə oxunur, sifarişdə snapshot saxlanılır. Bu cədvəllərə FK qoyulmur.
- **Custom paketlər** (`amount NULL`) səbətə əlavə oluna bilmir. Onlar əlaqə formuna və ya qiymət təklifi axınına gedir.

### 3.2. Təkrar istifadə olunan mövcud kod
- `src/lib/crypto.ts`: `hashPassword`, `pbkdf2`, `randomToken`, `sha256Hex`, `safeEqual`, `verifyTotp`, `newTotpSecret`
- `src/models/ratelimit.ts`: `hit`, `peek`, `clear`
- `src/lib/security.ts`: `sameOrigin`, `clientIp`, `scriptJson`
- `src/lib/validate.ts`: `str`, `oneLine`, `isEmail`, `int`, `bool`, `isDate`
- `src/lib/turnstile.ts`: `verifyTurnstile` (register, login, reset, support)
- `src/models/db.ts`: `tr`, `now`
- `src/models/content.ts`: `loadContent`, `priceText`
- `src/models/audit.ts`: `audit`

### 3.3. Modul strukturu — iki ayrı qovluq

Sahibin qərarı (2026-12-02): müştəri paneli və ödəniş iki ayrı qovluqda, bir-biri ilə və əsas saytla yalnız **müəyyən edilmiş interfeyslər və endpoint-lər** vasitəsilə əlaqəlidir — əsas saytın `src/blog/` modulu kimi.

```
src/customer/                 ← Buraxılış 1: müştəri paneli
  index.ts                    router (/account, /cart): flag, no-store, sameOrigin, bodyLimit, auth, CSRF, request id
  public.ts                   əsas sayt üçün yeganə giriş nöqtəsi (Pricing düyməsi, header ikonları, admin menyusu)
  i18n.ts  security.ts
  auth/  account/  dashboard/  cart/  orders/  conversations/  forms/  files/  support/
  notifications/              daxili bildirişlər, email.ts (Resend adapteri), templates/
  legal/  admin/  member/  scheduled.ts  views/

src/payments/                 ← Buraxılış 2: ödəniş modulu
  index.ts                    router (/webhooks/payments/:provider, /pay/return): flag PAYMENTS_LIVE
  api.ts                      customer modulu üçün yeganə giriş nöqtəsi (aşağıdakı müqavilə)
  service.ts                  ödəniş axını, allocations, refund, manual ödəniş
  providers/  payriff.ts  fake.ts (yalnız lokal)  null.ts
  cards.ts  subscriptions.ts  fx.ts  receipts.ts
  scheduled.ts                status polling, retry, abunəlik billing
  views/                      loading ekranı, ödəniş nəticəsi

public/assets/account.js  public/assets/pay.js   (inline script yoxdur — CSP qorunur)
```

**Əlaqə qaydaları**

| Kim | Kimə | Necə |
| --- | --- | --- |
| Əsas sayt (`src/index.tsx`, `views/`) | customer | yalnız `src/customer/public.ts` (route-ların qoşulması, Pricing düyməsi, header) |
| Əsas sayt | payments | yalnız `src/payments/index.ts` (route-ların və cron-un qoşulması) |
| customer | payments | yalnız `src/payments/api.ts` funksiyaları |
| payments | customer | **heç vaxt birbaşa import yox** — nəticə DB-də (`payments`, `payment_allocations`) və `PaymentEvents` callback interfeysi ilə qaytarılır (`onPaid(orderIds)`, `onFailed`, `onRefunded`), bu interfeysi customer qeydiyyatdan keçirir |
| Brauzer | hər ikisi | HTTP endpoint-lər: `/account/*`, `/cart/*` (customer); `/webhooks/payments/*`, `/pay/return` (payments) |
| Payriff | payments | yalnız `/webhooks/payments/payriff` (siqnal) və server-to-server API |

**`src/payments/api.ts` müqaviləsi** (Buraxılış 1-də `null` provayderlə işləyir):
`startCheckout({ accountId, orderIds, amounts, lang })` → `{ redirectUrl } | { manual: true }` ·
`getPaymentStatus(paymentId)` · `recordManualPayment({ orderId, amount, reference, adminId })` ·
`listPayments(accountId)` · `refund({ paymentId, orderId, amount, adminId })` ·
`isOnlinePaymentEnabled(env)`.

**Niyə HTTP yox, interfeys:** hər iki qovluq eyni Worker-dədir; Worker-in öz endpoint-inə HTTP sorğusu əlavə gecikmə, CPU və xəta nöqtəsi yaradır. Sərhəd isə eyni qədər sərtdir: `/verify` grep ilə yoxlayır ki, `src/customer` yalnız `src/payments/api.ts`-i, `src/payments` isə `src/customer`-i heç vaxt import etmir.

**Gələcək imkan:** lazım olarsa `src/payments` ayrıca Worker-ə çıxarıla bilər (Cloudflare Service Binding ilə). Onda Payriff açarı yalnız ödəniş Worker-ində olar. Müqavilə dəyişmədiyi üçün customer kodu toxunulmaz qalır.

### 3.4. Mövcud fayllara toxunuşlar (inteqrasiya nöqtələri)
| Fayl | Dəyişiklik |
| --- | --- |
| `src/index.tsx` | `src/customer` və `src/payments` route-larının qoşulması, `export default { fetch, scheduled }` (hər iki modulun cron-u) |
| `src/env.ts` | var-lar: `CUSTOMER_LIVE`, `PAYMENTS_LIVE`, `PAYMENT_PROVIDER` (`payriff`), `PAYRIFF_API_BASE`, `EMAIL_FROM`, `EMAIL_DEV_LOG`; secret-lər: `PAYRIFF_SECRET_KEY`, `PAYRIFF_MERCHANT_ID`, `RESEND_API_KEY`, `CUSTOMER_DATA_KEY` |
| `wrangler.jsonc` | var-lar, gündəlik cron, `env.staging` |
| `src/views/sections.tsx` (`PriceCard`) | “Səbətə əlavə et” (əsas düymə), əlaqə düyməsi ikinci dərəcəli |
| `src/views/layout.tsx` | header ikonları, mobil menyu linki, footer linkləri (Account, Terms, Refund, Subscription Terms) |
| `public/assets/script.js`, `style.css`/`app.css` | səbət sayı (`bl_cart_n` cookie), ikon üslubu; `?v=` yenilənir |
| `src/routes/admin/index.ts`, `src/views/admin.tsx` | customer admin router-i və menyu; member üçün “Orders” linki |
| `src/routes/public.tsx`, `src/views/legal.tsx` | yeni hüquqi səhifələr; Privacy-yə yeni bölmə (mövcud mətn dəyişmir) |
| `src/models/audit.ts` | optional `actorType` |
| `src/models/content.ts` | chatbot `PROMPT_FACTS` (50/50 modeli) və `PROMPT_RULES` (“şəxsi sifariş sualında login və Support-a yönləndir”) |
| `src/content/pricing-extra.ts` | `PRICING_INTRO` mətni 50/50 modelinə uyğun |

`src/routes/api.ts` (chatbot) və `src/routes/mcp.ts` customer koduna **toxunmur və onu import etmir.**

---

## 4. Rollar və çıxış hüquqları

| Rol | Kim | Görür / edir | Görmür / edə bilmir |
| --- | --- | --- | --- |
| **Superadmin** | sahib (yeganə admin) | bütün müştərilər, sifarişlər, çatlar (izləyir, istəsə yazır), ödənişlər, abunəliklər, Support; ləğv; manual ödəniş qeydi; e-poçtu əl ilə təsdiqləmək | ödənişi “Paid” etmək (yalnız provayder və ya manual qeyd); kart məlumatı |
| **Member** | komanda üzvləri | `/admin/my/orders`-da **yalnız özünə aid sifarişlər** (`seller_user_id`): çat, formalar, fayllar, iş statusu, sifarişin məbləği və ödəniş vəziyyəti (ödənilib/gözlənilir) | kart və provayder detalları, başqa sifarişlər, müştərinin profil detalları (yalnız ad və hesab növü), payment request və abunəlik yaratmaq, ləğv, refund |
| **Editor** | (kodda var, istifadəçi yoxdur) | — | customer bölmələrinə çıxış yoxdur |
| **Müştəri** | qeydiyyatdan keçən şəxs/şirkət | yalnız öz məlumatları | başqasının heç nəyi |

- Member və superadmin-in müştəri məlumatına hər baxışı və dəyişikliyi `audit_log`-a yazılır (`actor_type`).
- **2FA:**
  - **superadmin** üçün customer bölmələrində **məcburidir**;
  - **member** üçün opsionaldır, öz panelindən aktiv edir;
  - **müştəri** üçün opsionaldır, “Təhlükəsizlik” bölməsindən aktiv edir.
  - **Metod:** authenticator tətbiqi (TOTP — Google/Microsoft Authenticator). Ehtiyat olaraq 10 birdəfəlik bərpa kodu, e-poçt kodu isə opsional ehtiyat üsuldur. SMS istifadə olunmur. WhatsApp sonrakı versiyada opsional ola bilər.

---

## 5. Müştəri axını və UX

### 5.1. Qeydiyyat
- **Sahələr:** hesab növü (fərdi/şirkət), ad (şirkət üçün şirkət adı və əlaqə şəxsi), e-poçt, şifrə, dil.
- **Şifrə qaydası:**
  - minimum **10** simvol, ən azı bir kiçik hərf, bir böyük hərf və bir xüsusi simvol; maksimum 200;
  - formada canlı checklist;
  - sızmış şifrə yoxlaması (Have I Been Pwned, k-anonymity: yalnız SHA-1 hash-in ilk 5 simvolu göndərilir).
- **Saxta və müvəqqəti e-poçtlara qarşı:**
  1. disposable domen blocklist-i (`disposable-email-domains` açıq siyahısı, D1-də saxlanılır, cron ilə həftəlik yenilənir);
  2. domenin MX qeydinin yoxlanması (Cloudflare DNS-over-HTTPS; nəticə 1 gün cache-lənir; DNS cavab verməsə qeydiyyat bloklanmır, sonradan yoxlanılır);
  3. e-poçt təsdiqi olmadan checkout, fayl yükləmə və mesaj yazmaq mümkün deyil;
  4. Turnstile və IP rate limit.
  - Şirkət domenləri və adi provayderlər qəbul olunur. Rədd mesajı neytraldır: “Zəhmət olmasa daimi e-poçt ünvanı istifadə edin”.
- **Məcburi checkbox:** “Terms of Service və Privacy Policy ilə razıyam” (linklərlə).
- **E-poçt təsdiqi:** e-poçtda həm link, həm **6 rəqəmli kod** gəlir; kod saytda yazılaraq da təsdiq olunur (10 dəqiqə etibarlı, 5 səhv cəhddən sonra yeni kod). Təsdiqə qədər səbət saxlanılır. Qeydiyyatdan sonra saytda: “Sizə e-poçt göndərdik. Görmürsünüzsə, Spam qovluğunu yoxlayın.”
- **Hesab enumeration:** mövcud e-poçtla qeydiyyat cəhdi eyni cavabı alır, ünvan sahibinə isə “siz artıq qeydiyyatdasınız” e-poçtu gedir.
- **Xoş gəldin + bələdçi e-poçtu:** qeydiyyat anında bir e-poçt gedir (müştərinin dilində):
  1. e-poçtu təsdiqləmə düyməsi;
  2. xidmət seçmək və sifariş vermək;
  3. sifarişdən sonra: 50% depozit, formalar, sifariş çatı, statusların mənası, yekun ödəniş;
  4. Support-a müraciət.
  - Şablonlar `src/customer/notifications/templates/` qovluğundadır, mətnləri sahib təsdiq edir.

### 5.2. Naviqasiya (mövcud header-ə uyğun)
- **Desktop və planşet:** dil seçimi ilə “Get in touch” arasında dairəvi **istifadəçi ikonu**. Səbət boş deyilsə saylı **səbət ikonu**. Hər ikisinin `aria-label`-i var.
- **Mobil:** ikonlar hamburger yanında, menyunun içində “Hesabım / Daxil ol” linki.
- **Footer:** Hesabım, Terms, Refund Policy, Subscription Terms.
- **Cache-ə uyğunluq:** header hamı üçün eynidir. Səbət sayı yalnız rəqəm saxlayan `bl_cart_n` cookie-dən JS ilə oxunur.

### 5.3. Pricing və səbət
- **Sabit qiymətli paketdə iki düymə:** “Səbətə əlavə et” əsasdır (`btn-primary`), “Sual ver” (əlaqə formu) ikinci dərəcəlidir (`btn-glass`). Custom paketdə yalnız əlaqə və ya qiymət təklifi istəmək düyməsi var.
- **Kartda qeyd:** “Sifarişdə 50%, iş tamamlananda 50%”.
- **Login olmadan səbət:** `__Host-bl_cart` cookie + DB. Login və ya qeydiyyatdan sonra səbət **sıfırlanmır**, hesaba birləşdirilir.
- **“Səbətə əlavə et” yalnız əlavə edir** — ödənişə və ya səbətə yönləndirmir; qısa təsdiq mesajı və səbət sayı. Müştəri səbətə özü keçib sifariş verir.
- **Services səhifəsində də** xidmətin paketləri “Səbətə əlavə et” ilə göstərilir (paketlər `service_prices` cədvəli ilə xidmətlərə bağlanır).
- **Səbət səhifəsi:** paketlər satıcıya görə qruplaşdırılır (məs. “BrightLoop”, “Namina — Interior Design”) və izah olunur: “Hər satıcı üçün ayrıca sifariş yaranacaq”.

### 5.4. Dashboard
- **Bloklar:** aktiv sifarişlər, “Sizin cavabınız lazımdır” (formalar, yekun ödənişlər), oxunmamış mesajlar, aktiv abunəliklər və növbəti ödəniş tarixi, son ödənişlər, bildirişlər.
- **E-poçt təsdiqlənməyibsə:** üstdə aydın banner, “Linki yenidən göndər” düyməsi ilə.
- **Ödəniş loading ekranı:** “Pay” basılanda və Payriff-dən qayıdıb status yoxlanarkən arxa fon blur olur, ortada BrightLoop loqosu görünür — loqonun böyük dairəsi üzərindəki **ağ parlaq nöqtə dairə boyunca dövr edir** (loop). CSS animasiyası (`public/assets/`), `prefers-reduced-motion` olduqda sakit variant; ekran oxuyucu üçün “Ödəniş yoxlanılır” mətni.
- **Boş vəziyyətlər** izahlıdır, məsələn “Hələ sifarişiniz yoxdur → Xidmətlərə baxın”.

### 5.5. Müştəriyə göstərilən sadə status
DB-də sifariş və ödəniş statusları ayrıdır, müştəri isə tək status görür:

| Müştəri görür | Daxili vəziyyət |
| --- | --- |
| Depozit gözlənilir | `pending_payment` |
| Sizin cavabınız lazımdır | `information_required`, açıq forma |
| İş gedir | `confirmed`, `in_progress`, `revision` |
| Baxışınızı gözləyir | `client_review` |
| Yekun ödəniş gözlənilir | `final_payment_due` |
| Tamamlandı | `completed` |
| Ləğv edildi | `cancelled` |

### 5.6. Sifariş çatı və Support
- **Sifariş çatı:** hər sifarişin öz çatı var və o, **xidmətin sahibi ilə** başlayır. Member-in xidmətində müştəri member ilə, BrightLoop xidmətində sahiblə yazışır. Superadmin bütün çatları görür.
  - Ekranda izah: “Bu sifarişlə bağlı bütün suallar, fayllar və revizyalar burada”.
- **Support:** sifarişdən asılı olmayan ümumi suallar üçündür (hesab, texniki, ödəniş, digər).
  - Ekranda izah: “Konkret sifariş haqqında yazırsınızsa, sifarişin çatından istifadə edin”.

### 5.7. Prototip (kod yazılmazdan əvvəl)
Saytın öz CSS-i (`style.css`, `app.css`, `glass-card`, `btn`) ilə HTML prototipi hazırlanır və sahib təsdiq edir. Ekranlar:
- login və register;
- dashboard;
- səbət;
- checkout və razılıq;
- sifariş detalı + çat;
- forma doldurma;
- ödənişlər;
- kartlar;
- abunəlik;
- Support;
- 2FA quraşdırma;
- member-in sifariş görünüşü.

---

## 6. Sifariş və ödəniş modeli (50/50)

### 6.1. Sabit qiymətli paketlər
1. Müştəri səbətdən checkout edir. Səbət **satıcıya görə bölünür** və hər satıcı üçün ayrıca sifariş yaranır (snapshot: xidmət, paket, təsvir, `total_cents`, USD, `seller_user_id`).
2. Hər sifariş üçün `deposit_cents = total/2` (yuvarlaqlaşdırma: depozit aşağı, qalıq yuxarı), `balance_cents = total - deposit`.
   - **Bir checkout = bir ödəniş** (sahibin qərarı): səbətdə bir neçə satıcı olsa da müştəri kartı **bir dəfə** daxil edir. Payriff-də bütün depozitlərin cəmi üçün bir sifariş yaranır; `payment_allocations` cədvəli ödənişi daxildə hər satıcının sifarişinə bölür. Refund da sifariş üzrə bu bölgüyə görə edilir.
3. Müştəri depoziti ödəyir. Status provayder təsdiqindən sonra `confirmed` olur.
4. İş gedir. Satıcı (member və ya sahib) statusları dəyişir.
5. Müştəri işə baxır (`client_review`). Satıcı “Yekun ödənişə hazırdır” seçir, status `final_payment_due` olur. Bu anda **qalan 50% üçün payment request avtomatik yaranır.** Müştərinin Payments bölməsində görünür, e-poçt və bildiriş gedir.
6. Yekun ödəniş təsdiqləndikdə status avtomatik `completed` olur. Final təhvil (mənbə kodu, domen, fayllar) bundan sonra verilir: müştəri yekun ödənişdən sonra işin sahibidir.

### 6.2. Custom qiymətli işlər
Həcm müzakirə olunur. Superadmin və ya member qiymət təklifi göndərir, müştəri təsdiqləyir, sonra §6.1-dəki 3–6-cı addımlar eynidir.

### 6.3. Admin payment request
Sifarişdən kənar birdəfəlik ödənişlər üçündür (yalnız superadmin). Statuslar: `draft`, `sent`, `viewed`, `paid`, `failed`, `expired`, `cancelled`.

### 6.4. Aylıq abunəlik
- Superadmin təklif göndərir. Müştəri qəbul edir, kartı və avtomatik ödənişi ayrıca checkbox-larla təsdiqləyir, ilk ödənişi edir və abunəlik aktivləşir. 50/50 tətbiq olunmur.
- **Uğursuz ödəniş:**
  - status `past_due` olur;
  - **həftədə bir** yenidən cəhd olunur;
  - müştəriyə hər dəfə e-poçt və bildiriş gedir, “kartı yenilə” linki ilə;
  - **3 ay** ərzində ödəniş alınmasa, abunəlik avtomatik **ləğv edilir** və bildiriş gedir.
- **`past_due` dövründə xidmət:** default olaraq davam edir, superadmin istəsə dayandırır (`paused`).
- **Müştərinin ləğvi:** müştəri hesabından ləğv sorğusu verir. Ekranda ləğvin tarixi, cari dövrün sonuna qədər xidmətin davam edib-etməyəcəyi və növbəti ödənişin ləğv olunduğu aydın göstərilir.

### 6.5. Ödəniş statusları
Ödəniş statusları sifariş statusundan ayrıdır: `pending`, `processing`, `paid`, `failed`, `refunded`, `partially_refunded`, `cancelled`.
- Uğursuz ödənişdə sifariş və səbət itmir, müştəri yenidən cəhd edə bilir.
- Refund yalnız superadmin edir və ayrıca qeydə alınır.

### 6.6. Valyuta (⚠️ açıq qərar — Payriff-in cavabından asılıdır)
Payriff sənədlərinə görə dəstəklənən valyutalar **AZN, PKR, SAR, AED**-dir, USD siyahıda yoxdur.
- **Variant 1 (üstün tutulan):** Payriff hesabda USD-ni aktivləşdirir. Hər şey USD ilə qalır.
- **Variant 2 (ehtiyat):** qiymətlər USD ilə göstərilir, ödəniş **AZN** ilə tutulur.
  - Məzənnə: CBAR-ın günlük rəsmi məzənnəsi, cron ilə gündə bir dəfə yüklənir (`fx_rates` cədvəli). Yüklənə bilmədikdə checkout bloklanır, köhnə məzənnə istifadə edilmir.
  - Checkout-da aydın yazılır: “$450 → 765.00 AZN tutulacaq (CBAR, 02.12.2026)”.
  - Snapshot: `display_amount_cents` + `display_currency` (USD), `charge_amount_cents` + `charge_currency` (AZN), `fx_rate`, `fx_date`.
  - Refund AZN ilə, ilkin məbləğ üzrə.
  - Hüquqi sənədlərdə qeyd olunur: “bankınız konvertasiya haqqı tuta bilər”.
- Kod hər iki varianta hazır yazılır: məbləğ, valyuta və məzənnə həmişə ayrıca sütunlardadır.

### 6.7. Member-lərin payı (payout)
Payriff-in Split Payment funksiyası API deyil: köçürmə dashboard-dan, OTP ilə, əl ilə edilir.
- Member-in sifarişinin pulu BrightLoop-un Payriff hesabına düşür.
- Sistemdə **“Member payouts”** hesabatı olur: hər member üçün ödənilmiş sifarişlər və ödənilməli pay. **BrightLoop komissiya saxlamır** (sahibin qərarı, 2026-12-02: “biz komandayıq”). Payriff-in əməliyyat haqqını kimin daşıdığı açıq sualdır.
- Sahib Payriff dashboard-dan köçürməni edir, sonra sistemdə “ödənildi” qeyd edir (referans ilə, audit olunur). Member öz panelində yalnız öz pay hesabatını görür.
- Hüquqi model (satıcı kimdir) Terms-də açıq qalır.

### 6.8. Ödənilməmiş sifarişlər
- Depoziti **14 gün** ərzində ödənilməyən `pending_payment` sifarişləri cron ilə avtomatik `cancelled` olur. Bundan 3 gün əvvəl müştəriyə xatırlatma gedir.
- Vaxtı keçmiş payment request-lər `expired` olur.

### 6.9. Qəbz və invoice nömrələri
- Hər uğurlu ödəniş üçün ardıcıl qəbz nömrəsi yaradılır (`BL-2026-000123`), boşluqsuz və təkrarsız (`receipt_counters` cədvəli, batch ilə).
- **Ödəniş təsdiqi qaiməsi:** hər uğurlu ödənişdən sonra Resend ilə avtomatik e-poçtla göndərilir (satıcı, müştəri — şirkətdə ad və VÖEN, xidmət, məbləğ, valyuta, tarix, qəbz nömrəsi, Payriff əməliyyat nömrəsi); hesabda da açılır və çap edilir.
- **Rəsmi e-qaimə** (Vergilər Nazirliyi portalı) avtomatik deyil: şirkət müştərisi istəsə, Support vasitəsilə əl ilə həll olunur (sahibin qərarı).

---

## 7. Ödəniş təhlükəsizliyi və kartlar

### 7.1. Provayder adapteri (Payriff)
- **İnterfeys:** `PaymentProvider` — `createCheckout`, `getOrderStatus`, `startCardSave`, `getCardSaveStatus`, `chargeSaved`, `deletePaymentMethod`, `refund`.
- `getProvider(env)` `PAYMENT_PROVIDER` boş və ya `PAYMENTS_LIVE` false olduqda `null` qaytarır.
- **Payriff API xəritəsi** (docs.payriff.com, 2026-12-02 oxunub):

  | Bizim əməliyyat | Payriff |
  | --- | --- |
  | Ödəniş səhifəsi | `POST /api/v3/orders` (Create Order) → `paymentUrl`; `operation: PURCHASE`; `cardSave: true` (kart saxlansın deyə) |
  | Status | `GET /api/v3/orders/{orderId}` → `paymentStatus` |
  | Kartı ödənişsiz saxlamaq | Card Save API (`card-save/initiating`, `status`, `list`) — 0.01 AZN-lik yoxlama, avtomatik geri qaytarılır; kart yalnız `REVERSED` statusunda istifadəyə hazırdır |
  | Saxlanmış kartdan ödəniş (abunəlik, retry) | `POST /api/v3/autoPay` + `cardUuid` |
  | Kartı silmək | `card-save/delete` (`cardUuid`) |
  | Refund | Refund / Reverse API (tam və qismən; ilkin ödəniş `PAID` olmalıdır) |
  | Ödəniş linki (SMS/WhatsApp/e-poçt) | Invoices API — `PAYMENTS_LIVE=false` dövründə və yekun ödəniş üçün istifadə oluna bilər |
  | Auth | `Authorization: <secret key>` header-i (Bearer-siz); açar yalnız Worker secret-də |
- **Callback-ə etibar edilmir.** Payriff sənədləri callback üçün imza göstərmir. Ona görə:
  - `/webhooks/payments/payriff` yalnız **siqnaldır**: gələn `orderId` bizim DB-də olmalıdır, əks halda rədd olunur;
  - real status həmişə server-to-server `GET /api/v3/orders/{orderId}` ilə yoxlanılır; məbləğ və valyuta bizim snapshot-la tutuşdurulur;
  - callback gəlməsə belə, cron `pending/processing` ödənişləri yoxlayır (status polling).
- **AutoPay cavabı:** `code: "00000"` yalnız sorğunun qəbul edildiyini bildirir. Ödənişin nəticəsi `payload.paymentStatus`-dan oxunur.
- **Ödəniş statusu yalnız Payriff-dən yoxlanmış status ilə `paid` olur.** Brauzerdəki “success” səhifəsi heç nəyi dəyişmir, yalnız status yoxlamasını tetikləyir.
- **İdempotentlik:** `payment_events(provider, provider_order_id, status)` UNIQUE. Ödəniş, sifariş və tarixçə bir `db.batch()`-da yazılır.
- **Rate limit və ölçü limiti** webhook route-unda da tətbiq olunur.

### 7.2. Kartlar
- Kart sahələri yalnız **provayderin hosted səhifəsində və ya iframe-ində** olur, provayderin adı görünür. Mətn: “Kart məlumatlarınız bizim serverlərə gəlmir”.
- **PAN** bizim serverə və bazaya gəlmir. Yalnız Payriff-in `cardUuid`-i, brend və maskalanmış nömrənin son 4 rəqəmi saxlanılır. Payriff cavabındakı `cardHolderName`, `bcryptedCardPan`, `hmacPan` sahələri **saxlanılmır və loglanmır**.
- **CVV heç vaxt, heç bir formada** (şifrələnmiş və ya tokenləşmiş də olsa) saxlanılmır — PCI DSS.
- Recurring ödəniş CVV-siz, provayder tokeni ilə (merchant-initiated) aparılır.
- Kartı saxlamaq və avtomatik ödəniş üçün **ayrıca, əvvəlcədən işarələnməmiş** checkbox-lar var. Razılığın mətn versiyası və vaxtı saxlanılır.
- Kart bir kliklə silinir (provayderdə də). Aktiv abunəliyin yeganə kartı silinəndə xəbərdarlıq çıxır.
- 3-D Secure provayder tərəfindən icra olunur.
- Saxta təhlükəsizlik nişanı istifadə edilmir.

### 7.3. Ödəniş səhifəsinin qorunması (PCI DSS 6.4.3 / 11.6.1, SAQ A şərti)
- **Üçüncü tərəf skriptləri:** `/account`, `/cart` və ödəniş səhifələrində Meta Pixel, GTM/GA4 və chat widget **yüklənmir**.
- **Sərt CSP:** bu səhifələrin öz CSP-si var — `script-src 'self'` (Payriff skripti lazım deyil, ödəniş Payriff-in öz səhifəsinə yönləndirmə ilə gedir); `form-action 'self'` + Payriff ödəniş səhifəsinin hostu (yönləndirmə zəncirində bloklanmasın deyə; dəqiq host sandbox-da yoxlanılır); `frame-src 'none'`.
- **Skript inventarı:** hər skript üçün fayl, məqsəd və sahib qeyd olunur. Öz skriptlərimiz SRI hash ilə yüklənir, `/verify` inventarla müqayisə edir.
- **Dəyişiklik aşkarlanması:**
  - CSP `report-to` → `/account/csp-report` (rate-limitli) → icazəsiz skript cəhdi barədə sahibə bildiriş;
  - cron ödəniş səhifəsinin header və skript hash-lərini həftəlik yoxlayır.
- SAQ A şərtinin dəqiq şərhi seçilmiş provayder və ya auditorla təsdiqlənir.

### 7.4. Ödənişdən sonra
- Müştəriyə **e-poçtla təsdiq/qəbz** gedir: məbləğ, sifariş, tarix, kartın son 4 rəqəmi, provayder əməliyyat nömrəsi.
- Ödəniş tarixçəsində depozit və yekun ödəniş ayrıca görünür.

### 7.5. Manual ödəniş (canlıda `PAYMENTS_LIVE=false` dövrü üçün)
- Yalnız superadmin “manual ödəniş” qeydi yarada bilər: metod (bank köçürməsi və s.), məbləğ, referans, qeyd. Hər qeyd audit olunur.
- Bu qeyd `payments`-də `provider = 'manual'` kimi ayrıca işarələnir və heç vaxt provayder təsdiqi kimi göstərilmir. Sifarişin statusunu `confirmed` və ya `completed` edir.
- **Member manual ödəniş qeydi yarada bilməz.**
- `AGENTS.md`-dəki “admin ödənişi Paid edə bilməz” qaydası belə dəqiqləşdirilir: provayder ödənişini heç kim əl ilə dəyişə bilməz; manual ödəniş yalnız ayrıca, audit olunan qeyd kimi mövcuddur.

---

## 8. Hüquqi sənədlər və razılıqlar

- **Privacy Policy** (mövcud səhifə) customer məlumatları üçün yeni bölmələrlə genişləndirilir: hesab, sifariş, fayllar, ödəniş, e-poçt provayderi, saxlama, Time Travel, silinmə.
  - `src/views/legal.tsx` mətnləri hüquqi yoxlanılıb. Sahibin tapşırığı ilə 2026-12-02-də iki cümlə düzəldilib: Privacy-də reklam trekerləri barədə cümlə, Impressum-da “yazılı təklif və ya təsdiqlənmiş sifariş”. Qalan mətn dəyişdirilmir, yeni bölmələr sahibin və hüquqşünasın təsdiqi ilə əlavə olunur.
  - Qaralamalar: `docs/legal/` (Terms, Refund, Subscription Terms — EN və AZ; Privacy əlavələri — EN). DE tərcümə hüquqi təsdiqdən sonra.
- **Yeni səhifələr** (EN/DE/AZ):
  - `/{lang}/terms` — xidmət şərtləri, 50/50 modeli, mülkiyyət yekun ödənişdən sonra, revizyalar, satıcılar (BrightLoop və komanda üzvləri);
  - `/{lang}/refund-policy` — depozit, ləğv, natamam xidmət, mübahisələr;
  - `/{lang}/subscription-terms` — aylıq tutulma, həftəlik təkrar cəhd, 3 ayda ləğv, müştərinin ləğvi.
  - Mətnlər qaralama kimi hazırlanır və **hüquqi rəydən sonra** dərc olunur.
- **Kiçik linklər:**
  - qeydiyyat formasında;
  - checkout və ödəniş səhifəsində;
  - abunəlik təklifində;
  - kart saxlama razılığında;
  - footer-də.
- **Məcburi checkbox-lar:**
  - qeydiyyatda: Terms + Privacy;
  - **hər ödənişdə**: Terms + Refund Policy (abunəlikdə + Subscription Terms).
  - İşarələnməmiş halda düymə aktiv olmur, server də yoxlayır.
- **`consents` cədvəli:** hesab, sənəd, sənəd versiyası, kontekst (qeydiyyat, sifariş, abunəlik, kart), vaxt, IP hash.

---

## 9. Məlumatların qorunması

- **Giriş nəzarəti:**
  - hər sorğu sessiyadakı `account_id` ilə məhdudlaşdırılır, member üçün isə `seller_user_id` ilə;
  - URL-lərdə random `public_no` istifadə olunur;
  - başqasının resursu 404 qaytarır.
- **Sahə səviyyəsində şifrələmə:** VÖEN, telefon və ünvan AES-GCM ilə şifrələnir.
  - Açar `CUSTOMER_DATA_KEY` secret-dir, staging və canlıda fərqlidir.
  - E-poçt axtarış üçün şifrələnmir (unikal indeks).
- **Şifrələr:** PBKDF2-SHA256, 100 000 iterasiya. Bu, Workers-in limitidir; OWASP təxminən 600k tövsiyə edir — qəbul edilmiş risk. HIBP yoxlaması aparılır.
- **Sessiyalar və token-lər:**
  - yalnız SHA-256 saxlanılır;
  - login-də yeni sessiya;
  - şifrə dəyişəndə digər sessiyalar silinir;
  - “bütün cihazlardan çıx”;
  - sessiyanın maksimum müddəti 30 gün;
  - verify və reset token-ləri tək istifadəlikdir (24 saat / 1 saat).
- **Saxlama müddəti:** müştəri məlumatı **müştəri hesabını özü silənə qədər** saxlanılır. Silinəndə:
  - ad, telefon, ünvan, VÖEN, mesajlar, forma cavabları və fayllar (R2 daxil) silinir və ya anonimləşdirilir;
  - maliyyə qeydləri (məbləğ, tarix, invoice nömrəsi, provayder əməliyyat ID-si) qanunun tələb etdiyi müddət minimal formada qalır;
  - aktiv abunəlik və ya ödənilməmiş balans varsa, əvvəlcə onların həlli tələb olunur.
- **Time Travel:** D1 silinmiş məlumatı bərpa pəncərəsində saxlayır (Free plan-da 7 gün). Bu, Privacy Policy-də qeyd olunur.
- **Loglar:** token, şifrə, kart və şəxsi məlumat loglanmır. Dev e-poçt linkləri yalnız `EMAIL_DEV_LOG="true"` (lokal) olanda yazılır.
- **İzolyasiya:** chatbot (`api.ts`) və MCP (`mcp.ts`) customer məlumatına çıxış almır. `/verify` grep ilə yoxlayır.
- **Məlumatın ixracı:** müştəri “Təhlükəsizlik → Məlumatlarımı yüklə” ilə öz profilini, sifarişlərini, mesajlarını və ödəniş tarixçəsini JSON kimi endirə bilir (GDPR art. 15/20). Fayllar siyahı və endirmə linkləri ilə verilir.
- **Member komandadan çıxanda** (hesabı deaktiv edilir): onun açıq sifarişləri superadmin-ə keçir (`seller_user_id` saxlanılır, amma çıxış yalnız superadmin-də olur), müştəriyə bildiriş gedir. Member-in sessiyaları dərhal silinir.

---

## 10. Fayllar
- Private R2 key `c/<random hex>`. `/media` route-u istifadə olunmur.
- **Qəbul olunan tiplər** (bayt imzası ilə yoxlanır): jpg, png, webp, gif, pdf, docx, xlsx, mp4, zip.
- **Limitlər:** fayl başına 25 MB, hesab başına kvota.
- **Endirmə:** yalnız sahib müştəriyə, sifarişin satıcısına və superadmin-ə icazə verilir; `Content-Disposition: attachment`, `nosniff`, sandbox CSP, `no-store`.
- Fayl metadatası D1-də, faylın özü R2-də saxlanılır.

---

## 11. E-poçt və bildirişlər

- **Provayder: Resend** (sahib təsdiqləyib). Pulsuz plan ayda təxminən 3 000, gündə 100 e-poçt verir — dəqiq limitlər Resend-in rəsmi qiymət səhifəsində yoxlanmalıdır. `brightloop.live` üçün SPF/DKIM DNS qeydləri lazımdır.
  - Secret-lər: `RESEND_API_KEY`, `EMAIL_FROM`.
  - Kod `EmailSender` adapteri ilə yazılır, provayderi sonra dəyişmək mümkündür.
- **Göndərmə:** e-poçtlar `notifications` cədvəlində növbəyə yazılır (`dedupe_key` UNIQUE — dublikat yoxdur). Dərhal göndərilir, alınmasa cron yenidən cəhd edir.
- **Hadisələr:**
  - xoş gəldin + bələdçi (qeydiyyat);
  - e-poçt təsdiqi, şifrə bərpası, “artıq qeydiyyatdasınız”;
  - yeni sifariş, depozit, yekun ödəniş tələbi, ödəniş təsdiqi/qəbzi, uğursuz ödəniş;
  - payment request, abunəlik təklifi, aktivləşmə, növbəti ödəniş xəbərdarlığı, `past_due`, ləğv;
  - yeni çat mesajı, yeni forma, forma düzəlişi tələbi, status dəyişikliyi, Support cavabı;
  - satıcıya (member/sahib): yeni sifariş, müştəri mesajı, forma cavabı.
- Bütün e-poçtlar müştərinin dilindədir (EN/DE/AZ).
- Dashboard-da daxili bildiriş mərkəzi var.
- **Şablonlar:** sadə HTML + mətn versiyası, saytın loqosu və rəngləri, footer-də hüquqi məlumat (Impressum) və hesab linki. Çat mesajı bildirişlərində mesajın mətni **göndərilmir** (yalnız “yeni mesajınız var” + link) — şəxsi məzmun e-poçta düşmür.
- **Mətnlər:** hələ yazılmayıb. Prototip mərhələsində EN/AZ qaralama kimi hazırlanır, sahib təsdiq edir, sonra DE.

---

## 12. Migration-lar (yalnız additive)

| Fayl | Cədvəllər |
| --- | --- |
| `0009_customer_accounts.sql` | `customer_accounts`, `customer_profiles`, `customer_sessions`, `customer_tokens`, `customer_mfa` (TOTP, bərpa kodlarının hash-ləri), `email_domain_blocklist` |
| `0010_customer_notifications.sql` | `audit_log.actor_type`, `notifications`, `email_outbox` (Mərhələ C, hazırdır) |
| `0011_customer_commerce.sql` | `consents` (Stage B-də `0009`-dadır), `carts`, `cart_items`, `orders` (`seller_user_id`, `total/deposit/balance_cents`), `order_items`, `order_status_history`, `payment_requests`, `payments` (`provider` daxil `manual`), `payment_allocations`, `service_prices`; Buraxılış 2 cədvəlləri (`payment_events`, `payment_methods`, `refunds`, `subscription_*`) payments modulunun öz migration-unda |
| `0012_customer_finance.sql` | `fx_rates` (Variant 2 üçün), `receipt_counters`, `member_payouts`, `member_commission` |
| `0013_customer_orders.sql` | orders workflow, `order_refunds`, handover, payouts (Mərhələ E) |
| `0014_customer_collab.sql` | `conversations`, `messages`, `conversation_reads`, `forms`, `form_versions`, `form_responses`, `customer_files`, `support_tickets`, `csp_reports` |

- Ətraflı sütunlar audit hesabatının §7-dəki kimidir.
- Pul `amount_cents INTEGER` + `currency` sütunlarında saxlanılır; ödənişlərdə göstərilən və tutulan məbləğ/valyuta ayrıca saxlanılır (§6.6).
- UNIQUE idempotency açarları: `orders.idempotency_key`, `payment_events(provider, provider_order_id, status)`, `notifications.dedupe_key`.
- **Geri qaytarma (rollback) planı:** migration-lar yalnız əlavə etdiyi üçün köhnə kod onlarla işləməyə davam edir. Problem olduqda: (1) `CUSTOMER_LIVE=false` → modul dərhal bağlanır; (2) əvvəlki Worker versiyasına qayıdış (Cloudflare dashboard → Deployments → Rollback); (3) məlumat zədələnibsə D1 Time Travel ilə bərpa. Hər migration-dan əvvəl staging-də sınaq və canlıda `wrangler d1 time-travel info` ilə bərpa nöqtəsinin qeydi.
- Migration-lar staging-ə və canlıya **sahib tərəfindən** tətbiq olunur.

---

## 13. Təhdid modeli və tədbirlər

| Təhdid | Tədbir | Avtomatik test |
| --- | --- | --- |
| Başqa müştərinin və ya member-in məlumatı (IDOR) | model funksiyaları `accountId`/`sellerUserId`-ni məcburi alır; random `public_no`; 404 | 2 müştəri + 2 member çarpaz giriş → 404 |
| Edge cache sızması | `/{lang}`-dan kənar URL, `private, no-store` | bütün customer cavablarında header yoxlaması |
| CSRF / login CSRF | session CSRF + `sameOrigin`; pre-login double-submit cookie | token-siz və ya yad Origin-dən POST → 403 |
| Brute force | hesab üzrə 5 səhv → 15 dəq kilid; IP limiti; Turnstile; dummy PBKDF2 | kilid ssenarisi |
| Hesab enumeration | register və reset həmişə eyni cavabı verir | eyni status və mətn |
| Saxta/müvəqqəti e-poçt | blocklist + MX + təsdiq | disposable domen → rədd |
| Zəif və ya sızmış şifrə | qayda + HIBP | qayda pozuntusu və sızmış şifrə → rədd |
| Session oğurluğu/fixation | SHA-256, rotasiya, revokasiya, 30 gün, opsional 2FA | logout-dan sonra köhnə cookie → redirect |
| Verify/reset token-ləri | tək istifadə, müddət | təkrar istifadə → rədd |
| 2FA bypass | `mfa` mərhələsi tam sessiya vermir, TOTP replay bloku, bərpa kodları hash-lənir | 2FA-lı hesabda kod olmadan → rədd |
| Open redirect | `safeNext()` | `next=//evil.com` → rədd |
| XSS | `hono/jsx` escape, inline JS yoxdur | mesajda `<script>` escape olunur |
| Qiymət manipulyasiyası | yalnız `price_id`; server hesablayır | qiymət dəyişsə snapshot qalır |
| Dublikat sifariş/ödəniş | idempotency UNIQUE | 2 dəfə checkout → 1 sifariş dəsti |
| Saxta “Paid” / saxta callback | callback yalnız siqnal; status server-to-server `GET /orders/{id}` ilə, məbləğ/valyuta snapshot ilə tutuşdurulur; manual ödəniş ayrıca və audit olunur | saxta callback → status dəyişmir; provayder yoxdursa webhook 404; member manual qeyd yarada bilmir |
| Ödəniş səhifəsində skript (Magecart) | 3-cü tərəf skripti yoxdur, sərt CSP, SRI, inventar, CSP report | inventar müqayisəsi `/verify`-da |
| Kart məlumatı | PAN gəlmir, CVV saxlanılmır; Payriff cavabındakı `bcryptedCardPan`/`hmacPan`/`cardHolderName` saxlanılmır | grep: `cvv`, `card_number`, `bcrypted`, `hmacPan` DB/loglarda yoxdur |
| Fayl hücumları | bayt allowlist, limit, private R2, attachment | yad fayl → 404; `.html` → rədd |
| Admin/member sui-istifadəsi | rol yoxlaması, superadmin 2FA, audit | editor → 403; member yalnız öz sifarişləri |
| Chatbot/MCP sızması | import yoxdur | `/verify` grep |
| Log sızması | heç bir token/PII loglanmır | `/verify` grep |
| DB sızması | sahə şifrələməsi, hash-lər, kart yoxdur | şifrələnmiş sahələr DB-də açıq mətn deyil |
| CPU limiti (Free plan) | monitorinq (1102 xətaları) | — |
| Məzənnə manipulyasiyası (Variant 2) | məzənnə yalnız serverdə, CBAR-dan; köhnəlmişsə checkout bloklanır | köhnə məzənnə ilə checkout → rədd |
| Member payout səhvi | payout yalnız superadmin, referans + audit; member yalnız öz hesabatını görür | member başqasının payout-unu görə bilmir |

---

## 14. Xətaların aşkarlanması (quraşdırılıb — Mərhələ A)

- **Hook-lar** (`.claude/settings.json`, `.claude/hooks/`):
  - `git push`, `wrangler deploy/secret/rollback`, `--remote` və `npm run deploy` bloklanır;
  - commit olunmuş migration-ların dəyişdirilməsi bloklanır;
  - `.ts`/`.tsx` dəyişəndə `tsc --noEmit` işləyir.
- **`/verify`:**
  - typecheck;
  - təmiz lokal D1;
  - `wrangler dev`;
  - köhnə `scripts/smoke.mjs` — bazis: 256 keçir, 5 əvvəldən mövcud xəta; yeni xəta olmamalıdır;
  - yeni `scripts/customer-smoke.mjs`;
  - təhlükəsizlik grep-ləri.
- **`/create-migration`** — additive migration şablonu.
- **`security-reviewer` agenti** — 13 bəndlik checklist, hər mərhələdən sonra işləyir.
- **`AGENTS.md` / `CLAUDE.md`** — AI agent qaydaları.
- **Runtime:** request id; `console.error({ rid, route, code })` (PII-siz); müştəri ümumi mesaj və `rid` görür. Workers observability aktivdir.

---

## 15. İcra ardıcıllığı — iki ayrı buraxılış

Sahibin qərarı (2026-12-02): Payriff-in cavabını gözləməmək üçün iş iki müstəqil hissəyə bölünür. **Buraxılış 1** Payriff-dən asılı deyil və canlıya ayrıca çıxa bilər (`CUSTOMER_LIVE=true`, `PAYMENTS_LIVE=false`). **Buraxılış 2** Payriff-in cavabından sonra başlayır.

Hər mərhələdə: icra → `/verify` → `security-reviewer` + `code-reviewer` → hesabat → sahibin icazəsi.

### Buraxılış 1 — Customer panel (Payriff-siz)

| # | Mərhələ | Məzmun | Vəziyyət |
| --- | --- | --- | --- |
| A | Alətlər | hook-lar, skill-lər, `security-reviewer`, `AGENTS.md`, `CLAUDE.md` | ✅ hazırdır (commit olunmayıb) |
| 0 | Prototip | §5.7 ekranlarının HTML prototipi (ödəniş ekranları daxil, Payriff-siz) → sahibin təsdiqi | növbəti |
| B | Auth | `0009`, flag-lar, router, qeydiyyat (blocklist, MX, şifrə qaydası, HIBP, razılıq, link + 6 rəqəmli kod), xoş gəldin e-poçtu, login/logout, reset, 2FA, profil, sessiyalar, hesabın silinməsi | |
| C | Dashboard | layout, EN/DE/AZ, naviqasiya ikonları, bildiriş mərkəzi, Resend adapteri + şablonlar, `0012` audit, məlumat ixracı | |
| D1 | Sifariş | `0010`, `0013`, Pricing düymələri, səbət (+ merge), satıcıya görə sifarişlər, snapshot, depozit/qalıq hesabı, razılıq checkbox-ları, **manual ödəniş** (superadmin), ödəniş təsdiqi qaiməsi (Resend), qəbz nömrələri, ödəniş tarixçəsi, payment request (manual ödəniş ilə) | |
| E | Sifarişlərin idarəsi | müştəri sifarişləri, sadə status, tarixçə, yekun ödəniş tələbi; superadmin Customers/Orders (məcburi 2FA); member `/admin/my/orders`; member payouts hesabatı | |
| G | Əməkdaşlıq | `0011`, satıcıya bağlı sifariş çatı, oxunmamış mesajlar, form builder + versiyalar + autosave, private fayllar, Support | |
| H1 | Yekun 1 | cron (expiry, 14 günlük ləğv, blocklist, e-poçt növbəsi), sahə şifrələməsi, member çıxışı, hüquqi səhifələr, Privacy bölmələri, Pricing və chatbot mətnləri, README, a11y, təhlükəsizlik review | |

**Buraxılış 1-də ödəniş necə işləyir:** müştəri sifariş verir → sifariş “Depozit gözlənilir” → sahib (və ya member, sahib vasitəsilə) ödəniş linkini sistemdən kənarda göndərir (bank köçürməsi və ya Payriff dashboard-dan əl ilə yaradılmış link) → ödəniş gələndə superadmin **manual ödəniş** qeydi edir → sifariş “İş gedir” olur və müştəriyə qaimə e-poçtla avtomatik gedir. Pay düyməsi, kartlar, abunəlik avtomatik ödənişi və loading ekranı yoxdur.

### Buraxılış 2 — Online ödəniş (Payriff cavabından sonra)

| # | Mərhələ | Məzmun |
| --- | --- | --- |
| P1 | Payriff adapteri | Create Order, server-to-server status yoxlaması, callback-siqnal, bir ödəniş → `payment_allocations`, valyuta (§6.6 qərarına görə), refund; staging `env.staging` və Payriff sandbox |
| P2 | Ödəniş UX | Pay düyməsi, loqolu loading ekranı, “Ödəniş yoxlanılır” statusu və polling, ödəniş səhifələrinin sərt CSP-si, skript inventarı, CSP report |
| P3 | Kartlar və abunəlik | Card Save, kart siyahısı/silinməsi, AutoPay, abunəlik təklifi/qəbulu, həftəlik retry, 3 ayda ləğv, Payriff Invoices linkləri |
| P4 | Yekun 2 | cron (status polling, CBAR məzənnəsi — lazım olarsa), tam təhlükəsizlik review, `PAYMENTS_LIVE=true` üçün canlı yoxlama siyahısı |

Abunəliklər Buraxılış 2-yə aiddir, çünki avtomatik aylıq tutulma Payriff-siz mümkün deyil.

Gözlənilən həcm: Buraxılış 1 ≈ 6–7 min sətir, Buraxılış 2 ≈ 2 min sətir.

---

## 16. Yoxlama (end-to-end)

```bash
npm run typecheck
rm -rf .wrangler/state && npx wrangler d1 migrations apply brightloop --local
npx wrangler dev --port 8787
node scripts/smoke.mjs
node scripts/customer-smoke.mjs
```

`.dev.vars` faylında: `SETUP_TOKEN`, `CUSTOMER_LIVE=true`, `PAYMENTS_LIVE=true`, `EMAIL_DEV_LOG=true`, test `CUSTOMER_DATA_KEY`. Lokal testlərdə Payriff yerinə **saxta provayder** (`providers/fake.ts`, yalnız lokal) işləyir; real Payriff sandbox testi staging-də aparılır.

`customer-smoke.mjs` aşağıdakıları yoxlayır:
- flag-lar: `CUSTOMER_LIVE=false` → hər şey 404; `PAYMENTS_LIVE=false` → Pay, kartlar və webhook yoxdur;
- qeydiyyat: disposable/MX rəddi, şifrə qaydası, sızmış şifrə, razılıq məcburiyyəti, xoş gəldin e-poçtu (dev log), verify, login;
- 2FA: aktivləşdirmə, kodsuz giriş rəddi, bərpa kodu;
- IDOR: 2 müştəri və 2 member arasında çarpaz giriş → 404;
- cache header-ləri, CSRF, yad Origin, kilid, enumeration, open redirect;
- səbətin login-dən sonra qorunması; satıcıya görə bölünmə; dublikat checkout → 1 sifariş dəsti;
- qiymət dəyişəndə snapshot dəyişmir;
- 50/50: depozit hesablanması, `final_payment_due` → avtomatik payment request;
- manual ödəniş: yalnız superadmin, audit;
- abunəlik: həftəlik retry və 3 ayda ləğv (saxta saatla);
- member: yalnız öz sifarişləri, ödəniş detalları yox;
- ödəniş səhifələrində Pixel/GA skripti yoxdur, CSP header-i düzgündür;
- saxta callback (DB-də olmayan və ya `PAID` olmayan sifariş) statusu dəyişmir;
- 14 gündən sonra ödənilməmiş sifariş ləğv olunur; qəbz nömrələri ardıcıldır.

UI: Playwright ilə 3 dildə, desktop və mobil ölçüdə əsas ekranların screenshot-ları. Əlçatanlıq: formlarda `label`, klaviatura ilə naviqasiya, kontrast, `aria-live` xəta mesajları.

---

## 17. Açıq qalanlar (icranı bloklamır, canlıdan əvvəl həll olunmalıdır)

1. **Payriff-in cavabı** (sahib soruşub). Suallar:
   - **USD** aktivləşdirilə bilərmi? (§6.6 — Variant 1 və ya 2)
   - callback-lər **imzalanırmı**, hansı IP-lərdən gəlir?
   - **sandbox** necə aktivləşir, ayrıca açar varmı?
   - API-nin dəqiq **base URL**-i və ödəniş səhifəsinin hostu (CSP üçün)
   - AutoPay üçün **təkrar cəhd limitləri**
2. **Hüquqi sənədlər** (`docs/legal/`): sahib qaralamaları qəbul edib (2026-12-02). Dərcdən əvvəl `[...]` yerləri doldurulmalı və hüquqşünas baxışı tövsiyə olunur:
   - Terms, Refund, Subscription Terms və Privacy əlavələri;
   - komanda üzvlərinin xidmətlərinin satışı: satıcı kimdir, payout modeli (§6.7);
   - AZN ilə tutulma (Variant 2 seçilərsə) — sənədlərdə qeyd;
   - maliyyə qeydlərinin saxlanma müddəti, vergi və qəbz/invoice formatı.
3. **Resend:** DNS qeydləri (DKIM, SPF, MX, DMARC) yerindədir (2026-12-02 yoxlanılıb). Qalır: Resend-də “Verified” statusu; `RESEND_API_KEY` Mərhələ C-də staging-dən test e-poçtu ilə yoxlanılır.
4. **Mətnlər:** e-poçt şablonları və UI mətnləri prototip mərhələsində yazılır, sahib təsdiq edir.
5. **Sahibin təyin edəcəyi rəqəmlər:**
   - Payriff əməliyyat haqqı member satışlarında kimdən çıxılır (komissiya isə 0%-dir);
   - yekun ödəniş müddəti (qaralamada 14 gün), gecikmədə təhvilin dayandırılması (30 gün).
6. **Default kimi qəbul olunanlar** (sahib istəsə dəyişir):
   - yekun 50% tələbi “Yekun ödənişə hazırdır” addımında yaranır;
   - `past_due` dövründə xidmət davam edir;
   - fayl limiti 25 MB;
   - ödənilməmiş sifariş 14 gündən sonra ləğv olunur.
7. **Cloudflare Free plan riski** — CPU limiti; monitorinqlə izlənilir.
8. Köhnə `smoke.mjs`-dəki 5 köhnəlmiş test (ayrıca iş).
