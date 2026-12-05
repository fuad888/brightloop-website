# Payment modulu — icra planı (Buraxılış 2)

**Qovluq:** `src/payments/` · **Flag:** `PAYMENTS_LIVE` · **Provayder:** Payriff
**Qərarlar mənbəyi:** `docs/customer-module-plan.md` (§6–§7, §6.6 valyuta, §6.7 payout) · Customer panel: `docs/plans/customer-panel-plan.md`
**Qayda:** heç bir mərhələ buraxılmır. Hər mərhələ: icra → `/verify` → `security-reviewer` + `code-reviewer` → hesabat → sahibin icazəsi → növbəti mərhələ.

---

## Əhatə

**Daxildir:**
- Payriff ilə online ödəniş (depozit, yekun ödəniş, payment request);
- bir checkout = bir ödəniş (`payment_allocations`);
- server-to-server status yoxlaması, refund;
- loqolu loading ekranı;
- kartların saxlanması və silinməsi;
- AutoPay ilə aylıq abunəlik, həftəlik retry, 3 ayda ləğv;
- valyuta (USD və ya AZN + CBAR məzənnəsi);
- ödəniş səhifələrinin qorunması (PCI 6.4.3/11.6.1), staging + sandbox.

**Daxil deyil:** müştəri paneli (Buraxılış 1). İkinci provayder (xarici kartlar dəstəklənmirsə — ayrıca qərar).

## Əlaqə sərhədləri
- **customer → payments:** yalnız `src/payments/api.ts`:
  - `startCheckout`, `getPaymentStatus`, `recordManualPayment`, `listPayments`, `refund`, `isOnlinePaymentEnabled`;
  - kartlar: `startCardSave`, `listCards`, `deleteCard`;
  - abunəlik: `createSubscription`, `cancelSubscription`.
- **payments → customer:** import yoxdur; `PaymentEvents` (`onPaid`, `onFailed`, `onRefunded`, `onSubscriptionChanged`).
- **Endpoint-lər:**
  - `/webhooks/payments/payriff` — siqnal, CSRF yoxdur, rate limit;
  - `/pay/return` — Payriff-dən qayıdış, loading + status yoxlaması.
- **Payriff API:** `Authorization: <PAYRIFF_SECRET_KEY>` (Bearer-siz), base URL `PAYRIFF_API_BASE`.
- Buraxılış 1-də `api.ts` `null` provayderlə işləyir (yalnız manual ödəniş). Bu modul o funksiyaları real provayderlə tamamlayır, customer koduna toxunmadan.

---

## Mərhələ P0 — Hazırlıq (kod yoxdur)
**Məqsəd:** Payriff-in cavabları və test mühiti hazır olsun.

**Payriff-dən cavab tələb olunur:**
1. USD aktivləşdirilə bilərmi? (bəli → §6.6 Variant 1; xeyr → Variant 2: AZN + CBAR)
2. Xarici Visa/Mastercard qəbul olunurmu? (xeyr → ikinci provayder qərarı)
3. Callback-lər imzalanırmı, hansı IP-lərdən gəlir?
4. Sandbox necə aktivləşir, ayrıca açar varmı?
5. Dəqiq API base URL-i və ödəniş səhifəsinin hostu (CSP üçün)
6. AutoPay üçün təkrar cəhd limitləri

**Sahibin addımları:**
- staging Worker, D1 və R2-ni yaratmaq (`env.staging`);
- staging-ə `PAYRIFF_SECRET_KEY` (sandbox) və `PAYRIFF_MERCHANT_ID` secret-lərini əlavə etmək;
- `brightloop-website` mühitinə Payriff API host-una şəbəkə icazəsi (test üçün).

**Qəbul meyarı:** 6 sualın cavabı yazılı alınıb və plana daxil edilib. Sandbox açarı staging-dədir.

---

## Mərhələ P1 — Payriff adapteri və ödəniş xidməti
**Məqsəd:** depozit, yekun ödəniş və payment request online ödənilir. Status yalnız Payriff-dən yoxlanmış məlumatla dəyişir.

**Migration:** `payment_events` (`provider`, `provider_order_id`, `status` — UNIQUE), `refunds`; `fx_rates` (Variant 2 olarsa).

**İşlər:**
- `providers/payriff.ts`:
  - `createOrder` (`PURCHASE`, `callbackUrl`, `language`, `currency`) və `getOrder`;
  - `refund`;
  - xəta və timeout idarəsi;
  - cavablardakı `cardHolderName`, `bcryptedCardPan`, `hmacPan` sahələri atılır;
- `providers/fake.ts` — yalnız lokal (smoke testlər üçün), `null.ts`;
- `service.ts`:
  - `startCheckout`: bir checkout üçün **bir** Payriff sifarişi (depozitlərin cəmi) + `payment_allocations`; idempotency (eyni sifarişlər üçün açıq ödəniş varsa təkrar istifadə olunur);
  - `confirmPayment`: `GET /api/v3/orders/{id}` → status `PAID`, məbləğ və valyuta snapshot ilə eyni olmalıdır → bir `db.batch()`-da: payments + allocations + `onPaid`;
  - refund (yalnız superadmin): tam/qismən, allocation üzrə, `refunds` qeydi, `onRefunded`;
- webhook `/webhooks/payments/payriff`:
  - `orderId` bizim DB-də yoxdursa rədd;
  - varsa `confirmPayment` çağırılır; payload-a etibar edilmir;
  - rate limit, ölçü limiti, idempotency;
- valyuta (§6.6):
  - Variant 1: USD;
  - Variant 2: CBAR məzənnəsi (cron, gündəlik; köhnəlmişsə checkout bloklanır), göstərilən və tutulan məbləğ ayrıca saxlanılır;
- cron: `pending/processing` ödənişlərin status polling-i (callback gəlməsə belə);
- `PAYMENTS_LIVE` false olduqda bütün route-lar 404, `api.ts` manual rejimdə qalır.

**Testlər (fake provayderlə + staging sandbox):**
- saxta callback (DB-də olmayan sifariş, `PAID` olmayan status, fərqli məbləğ) → status dəyişmir;
- eyni callback 2 dəfə → bir ödəniş;
- iki satıcı → bir ödəniş, düzgün allocations;
- refund həddi (ilkin məbləğdən çox ola bilməz);
- member/editor refund edə bilmir;
- `src/payments` `src/customer`-i import etmir.

**Qəbul meyarı:** staging-də sandbox kartı ilə depozit və yekun ödəniş uğurla keçir. Uğursuz ödəniş və təkrar callback ssenariləri düzgün işləyir.

---

## Mərhələ P2 — Ödəniş UX və ödəniş səhifəsinin qorunması
**Məqsəd:** müştəri üçün aydın və etibarlı ödəniş təcrübəsi.

**İşlər:**
- Pay düyməsi: depozit, yekun ödəniş və payment request ekranlarında; razılıq checkbox-ları (Terms + Refund); işarələnməyibsə aktiv olmur, server də yoxlayır;
- **loading ekranı** (`pay.js` + CSS):
  - arxa fon blur, ortada BrightLoop loqosu, **böyük dairənin üzərindəki ağ parlaq nöqtə dairə boyunca dövr edir**;
  - `prefers-reduced-motion` üçün sakit variant; `aria-live` mətni;
  - göstərilir: Pay basılandan Payriff-ə yönləndirilənə qədər və `/pay/return`-də status yoxlanarkən;
- `/pay/return`:
  - “Ödəniş yoxlanılır” → polling → nəticə ekranı (uğurlu / uğursuz + yenidən cəhd);
  - eyni sifariş üçün ikinci ödəniş bloklanır;
- Variant 2 olarsa checkout-da aydın göstərilir: “$450 → 765.00 AZN (CBAR, tarix)”;
- ödəniş təsdiqi qaiməsi (Buraxılış 1-dən) Payriff əməliyyat nömrəsi ilə;
- ödəniş səhifələrinin qorunması:
  - `/account/*`, `/cart/*`, `/pay/*`-da Pixel/GTM/GA/chat widget yoxdur;
  - sərt CSP: `script-src 'self'`, `form-action 'self'` + Payriff ödəniş hostu, `frame-src 'none'`;
  - SRI hash-lər, skript inventarı (`docs/payments/script-inventory.md`), `/verify`-da müqayisə;
  - CSP `report-to` → `/account/csp-report` → `csp_reports` → sahibə bildiriş; həftəlik hash yoxlaması (cron).

**Testlər:**
- ödəniş səhifələrində 3-cü tərəf skripti yoxdur;
- CSP header-ləri düzgündür;
- işarələnməmiş razılıq → server rəddi;
- ikinci ödəniş cəhdi bloklanır;
- Playwright: loading ekranı (3 dil, mobil).

**Qəbul meyarı:** müştəri Pay basır, loading ekranını görür, Payriff-də ödəyir, qayıdır və nəticəni aydın görür. Qaimə e-poçtla gəlir.

---

## Mərhələ P3 — Kartlar və aylıq abunəlik
**Məqsəd:** müştəri razılığı ilə kart saxlanır və aylıq ödəniş avtomatik tutulur.

**Migration:** `payment_methods` (`cardUuid`, brend, last4, razılıq vaxtı və mətn versiyası, `removed_at`), `subscription_offers`, `subscriptions`, `subscription_events`.

**İşlər:**
- kartlar:
  - ödəniş zamanı `cardSave: true` (ayrıca, işarələnməmiş razılıq ilə) və ya Card Save API (0.01 AZN yoxlama, kart yalnız `REVERSED` statusunda hazırdır);
  - siyahı, silmə (Payriff-də də silinir), aktiv abunəliyin yeganə kartı silinərkən xəbərdarlıq;
  - yalnız `cardUuid`, brend və last4 saxlanılır;
- abunəlik təklifi (superadmin): xidmət, aylıq məbləğ, başlanğıc, müddət, şərtlər;
- müştərinin qəbulu:
  - Subscription Terms razılığı + kart saxlama razılığı + avtomatik ödəniş razılığı (3 ayrı checkbox);
  - ilk ödəniş → `active`, növbəti ödəniş tarixi göstərilir;
- aylıq billing (cron, gündəlik yoxlama):
  - AutoPay (`cardUuid`); nəticə `payload.paymentStatus`-dan oxunur, `code`-dan yox;
  - hər tutulmadan sonra qaimə e-poçtu;
- uğursuz ödəniş:
  - `past_due`, **həftədə bir** retry, hər dəfə e-poçt + bildiriş + “kartı yenilə” linki;
  - **3 ay** sonra avtomatik ləğv və bildiriş;
  - `past_due` dövründə xidmət davam edir, superadmin dayandıra bilər;
- müştərinin ləğvi: cari ödənilmiş ayın sonunda qüvvəyə minir; ekranda və e-poçtda bitmə tarixi;
- qiymət dəyişikliyi: 30 gün əvvəl bildiriş;
- Subscription Terms səhifəsi (`/{lang}/subscription-terms`) açılır.

**Testlər (saxta saatla):**
- aylıq tutulma; retry cədvəli (həftəlik); 3 ayda ləğv;
- kart silinəndə gələcək tutulma uğursuz olur və bildiriş gedir;
- razılıqsız abunəlik/kart saxlama mümkün deyil;
- AutoPay `CANCELED` cavabı `paid` sayılmır;
- DB-də və loglarda `cvv`, `bcryptedCardPan`, `hmacPan`, `cardHolderName` yoxdur.

**Qəbul meyarı:** staging sandbox-da abunəlik aktivləşir, növbəti ay tutulur, uğursuz ssenaridə retry və ləğv düzgün işləyir.

---

## Mərhələ P4 — Yekun və canlıya çıxış (Buraxılış 2)
**Məqsəd:** online ödəniş canlıda açılır.

**İşlər:**
- tam təhlükəsizlik review (`security-reviewer`, `/security-review`), bütün smoke testlər;
- Privacy-yə Payriff bölməsi, Terms/Refund-da valyuta qeydi;
- member payouts hesabatına online ödənişlərin daxil edilməsi (komissiya 0%, Payriff haqqının kimdən çıxılması — sahibin qərarı);
- canlı yoxlama siyahısı:
  - canlı Payriff açarları (secret);
  - `PAYRIFF_API_BASE`;
  - CSP-də canlı ödəniş hostu;
  - migration-lar;
  - **real kartla kiçik məbləğli test ödənişi və refund**;
  - `PAYMENTS_LIVE=true`;
- rollback: `PAYMENTS_LIVE=false` → sistem dərhal manual rejimə qayıdır (Buraxılış 1 kimi), açıq ödənişlər cron polling ilə tamamlanır.

**Qəbul meyarı:** canlıda real test ödənişi uğurlu keçir və refund edilir. Sahib `PAYMENTS_LIVE=true`-nu təsdiqləyir.
