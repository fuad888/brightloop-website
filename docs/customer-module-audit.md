# BrightLoop Customer Module — Mərhələ 0: Repository auditi və uyğunluq hesabatı

**Tarix:** 2026-12-02
**Əsas sənəd:** `brightloop_customer_module_final_plan.md` (Yekun Funksional və Texniki Plan)
**Yoxlanılan kod:** `main` əsasında (son commit `545a25a`), `npm run typecheck` — xətasız keçir.

Bu hesabat planın 21-ci bölməsindəki **Mərhələ 0** işlərini əhatə edir: mövcud kodun auditi, plan ilə
uyğunluq, risklər, toxunulacaq fayllar, ilkin ERD/migration və API təklifi. Heç bir kod dəyişdirilməyib.

---

## 1. Qısa nəticə (Executive summary)

| Sual | Cavab |
| --- | --- |
| Plan mövcud arxitekturaya uyğundurmu? | **Bəli.** Layihə artıq tək Worker + D1 + R2 + Hono üzərində *modular monolith*-dir; `src/blog/` modulu eyni yanaşmanın hazır nümunəsidir. |
| Mövcud kodu yenidən yazmaq lazımdırmı? | **Xeyr.** İnteqrasiya nöqtələri azdır (~8 fayl, əsasən bir-iki sətirlik qoşulmalar). |
| Blokeredici problem varmı? | **Texniki yox, biznes/hüquqi var:** ödəniş provayderi, e-poçt xidməti və “qiymətlər yazılı razılaşma ilə” modelinin “Add to Cart” ilə ziddiyyəti. |
| Ən böyük texniki risklər | (1) Edge cache şəxsi səhifələri başqasına göstərə bilər, (2) Free plan-ın 10 ms CPU limiti + PBKDF2, (3) `/media` ictimai və 1 il cache-lənir — müştəri faylları üçün yararsızdır, (4) CSP ödəniş provayderini bloklayır, (5) migration-lar deploy zamanı avtomatik tətbiq olunmur. |
| Həcm | Planın tam ilk buraxılışı (Mərhələ 1–13) mövcud kod bazasından (~8 800 sətir) **böyükdür** — təxminən 2–3 dəfə. Mərhələli buraxılış vacibdir. |

**Tövsiyə:** Mərhələ 1–4 (skelet, auth, dashboard, cart/sifariş — ödənişsiz) dərhal başlana bilər.
Mərhələ 5–7 (ödəniş, abunəlik) **provayder seçilmədən və hüquqi rəy alınmadan başlamamalıdır.**

---

## 2. Mövcud sistemin xəritəsi

### 2.1. Texnologiya

| Komponent | Faktiki vəziyyət |
| --- | --- |
| Runtime | Bir Cloudflare Worker (`brightloop`), `nodejs_compat`, **Free plan** (README) |
| Framework | Hono 4.13 + `hono/jsx` server-side render; SPA/React yoxdur |
| DB | D1 `brightloop`, 8 migration (`migrations/0001…0008`) |
| Fayllar | R2 `brightloop-media` (binding `MEDIA`), yalnız şəkillər |
| Statik | `public/` — Worker-siz verilir, `_headers` ilə |
| AI | `@anthropic-ai/sdk`, ictimai chat `/api/chat` |
| MCP | `/mcp` — AI agentlər üçün kontent idarəsi (Bearer token) |
| Deploy | Workers Builds: `main`-ə push → avtomatik deploy. **Migration-lar avtomatik tətbiq olunmur.** |
| Test | Yalnız `scripts/smoke.mjs` (E2E, lokal `wrangler dev`) və `scripts/mcp-smoke.mjs`. Unit test framework yoxdur. |
| Cron / Queue | **Yoxdur** (`wrangler.jsonc`-də `triggers` yoxdur) |
| E-poçt göndərmə | **Yoxdur.** Heç bir transactional e-poçt inteqrasiyası mövcud deyil. |

### 2.2. Route strukturu (`src/index.tsx`)

```
/api/*      → src/routes/api.ts        (chat, contact form)
/media/*    → src/routes/media.ts      (R2 şəkilləri, ictimai, 1 il cache)
/mcp        → src/routes/mcp.ts
/admin/*    → src/routes/admin/*       (+ src/blog/admin.tsx)
/{en,de,az}/* → src/routes/public.tsx  (edgeCache middleware ilə) + src/blog/routes.tsx
```

### 2.3. Admin autentifikasiyası (`src/routes/admin/auth.tsx`, `src/models/users.ts`)

- Cədvəllər: `users` (rol: `superadmin | editor | member`), `sessions` (`user_id → users.id`).
- Şifrə: PBKDF2-SHA256, 100 000 iterasiya, 16 bayt salt.
- Session: 256-bit token, `__Host-bl_sid` cookie (HttpOnly, Secure, SameSite=Strict), DB-də yalnız SHA-256.
- CSRF: session başına token + bütün POST-larda same-origin yoxlaması; login öncəsi double-submit cookie.
- Lockout: 5 səhv → 15 dəq; IP üzrə 20/15 dəq (`rate_limits`).
- TOTP 2FA (opsional).

**Nəticə:** Mexanizm keyfiyyətlidir və **nümunə kimi təkrar istifadə oluna bilər** (crypto helper-lər,
rate limit, CSRF pattern), lakin plan tələb etdiyi kimi **cədvəllər və cookie ayrı olmalıdır**
(`users`/`sessions` cədvəllərinə müştəri əlavə edilməməlidir — `sessions.user_id` FK-sı `users`-ə bağlıdır
və admin middleware rol yoxlamasını həmin cədvəldən edir).

### 2.4. Xidmət və qiymət kataloqu (`services`, `prices`)

| Fakt | Customer moduluna təsiri |
| --- | --- |
| `prices.amount` — **tam USD** (integer), `NULL` = “Custom quote” | Ödəniş üçün sent (cents) lazımdır → snapshot/payment cədvəllərində `amount_cents`. `NULL` olan plan (məs. `enterprise`) **səbətə əlavə oluna bilməz** — yalnız admin payment request ilə. |
| `prices` cədvəlində **`service_id` yoxdur** | Planda “xidmət + paket seçimi” deyilir, amma DB-də paket xidmətə bağlı deyil. Ya sifariş vahidi = `price` (paket) olmalı, ya da əlavə əlaqə lazımdır (additive migration). **Qərar tələb edir.** |
| `prices.owner_user_id` — komanda üzvünün **şəxsi** qiymətləri (məs. interyer dizayn) | Bu xidmətlər BrightLoop-un deyil. Online satılarsa, BrightLoop **üçüncü şəxs adından ödəniş qəbul edir** (planın 25.1 bəndi). İlk versiyada yalnız `owner_user_id IS NULL` olan paketlər satılmalıdır. |
| Qiymətlər admin və **MCP** (`update_price`) ilə dəyişdirilə bilər | Snapshot (planın 5.2) zəruridir — bu, artıq təsdiqlənmiş tələbdir. |
| `active = 0` ilə gizlədilir; admin-də **silmə var** (`deleteRow`) | `order_items`-də `price_id` FK olmamalı (və ya `ON DELETE SET NULL`), əks halda silmə uğursuz olar və ya tarixçə itər. |
| Pricing CTA hazırda `/{lang}/contact?plan=<slug>` linkidir (`src/views/sections.tsx:341`) | “Add to Cart / Order” düyməsi bu nöqtəyə əlavə olunmalıdır — əsas UI inteqrasiya nöqtəsi. |
| `PRICING_INTRO` mətni: *“Every price is a one-time project price, quoted in writing before any work starts.”* | Birbaşa “Add to Cart → Pay” axını ilə **məzmun ziddiyyəti**. Mətn və biznes modeli uyğunlaşdırılmalıdır. |

### 2.5. R2 / Media (`src/models/media.ts`, `src/routes/media.ts`)

- Yalnız şəkil (JPEG/PNG/WebP/GIF/AVIF), bayt-sniffing, 5 MB, SVG qadağan.
- `/media/:key` — **autentifikasiyasız**, `Cache-Control: public, max-age=31536000, immutable`, edge cache.
- Admin body limiti 6 MB.

**Nəticə:** Müştəri faylları (PDF, DOCX, MP4) üçün bu route **istifadə olunmamalıdır**. Ayrı:
`customer_files` cədvəli, R2-də ayrı prefix (məs. `private/…`), auth + sahiblik yoxlamalı route,
`Cache-Control: private, no-store`, `Content-Disposition: attachment`. Böyük video üçün Worker request
body limiti (Free plan: 100 MB) və CPU limitinə görə **R2 presigned URL və ya multipart upload** lazımdır.

### 2.6. Dil sistemi

- `src/i18n/strings.ts` — EN/DE/AZ lüğət, `t(lang, key)`. DB mətnləri `_en/_de/_az` sütunlarında, `tr()` EN fallback ilə.
- Dil: `bl_lang` cookie → GeoIP → Accept-Language.
- **Uyğundur.** Customer mətnləri üçün ayrı lüğət faylı (məs. `src/customer/i18n.ts`) tövsiyə olunur ki, 552 sətirlik ümumi fayl şişməsin.
  Profil dili (`customer_accounts.lang`) login olduqdan sonra `bl_lang`-dan üstün olmalıdır.

### 2.7. İctimai AI chatbot (`src/routes/api.ts`, `src/models/content.ts`)

- System prompt yalnız `services/prices/faqs/quick_answers`-dan qurulur; DB-yə tool çıxışı yoxdur.
  **Planın 17-ci bölməsinə artıq uyğundur** — müştəri məlumatlarına çıxışı yoxdur.
- Lakin `PROMPT_FACTS`: *“Payments: milestones, typically 50% upfront and 50% on delivery”* — yeni
  online ödəniş modeli ilə uyğunlaşdırılmalı və qeydiyyat/səbət/login barədə qayda əlavə edilməlidir
  (“şəxsi sifariş sualında login və Support-a yönləndir”).

### 2.8. MCP

`/mcp` leads və istifadəçi siyahısını oxuya bilir. **Tövsiyə:** ilk versiyada MCP-yə müştəri, sifariş,
ödəniş və fayl alətləri **əlavə edilməsin** (token sızması = bütün müştəri məlumatı).

---

## 3. Kritik texniki risklər və həll yolları

| # | Risk | Səbəb (kod) | Həll |
| --- | --- | --- | --- |
| R1 | **Şəxsi səhifənin edge cache-də başqasına göstərilməsi** | `edgeCache` (`src/routes/public.tsx:29`) `/{lang}/*` altında GET cavabını **yalnız URL-ə görə** cache-ləyir, cookie-ni nəzərə almır; yalnız `Set-Cookie` olanda keçir. Customer səhifəsi `/en/account` kimi qoyularsa, bir müştərinin dashboard-u 60 san. hamıya verilə bilər. | Customer route-larını `/{lang}/*` cache zonasından **kənarda** qoymaq (məs. `/account/*`, `/customer/*`), `Cache-Control: private, no-store` məcburi middleware. Cart/Checkout da daxil. |
| R2 | **CPU limiti (Free plan, 10 ms)** | README: admin login ~20 ms CPU (PBKDF2 100k). Müştəri login/qeydiyyatları adminlərdən çox olacaq → 1102 xətaları. | Workers **Paid** plan ($5/ay) tövsiyə olunur (həmçinin cron, böyük fayllar, D1 limitləri üçün). Alternativ: daha az iterasiya — tövsiyə edilmir. |
| R3 | **İctimai /media** | Yuxarıda 2.5. | Ayrı private fayl route-u. |
| R4 | **CSP ödənişi bloklayır** | `form-action 'self'` (yönləndirmə zəncirində provayder domeni bloklana bilər), `frame-src`/`script-src`-də provayder yoxdur, `Permissions-Policy: payment=()`. | Provayder seçildikdən sonra yalnız lazım olan domenləri CSP-yə əlavə etmək; hosted checkout-a keçid GET link/`303` ilə. `lib/security.ts` + `public/_headers`. |
| R5 | **Migration–deploy ardıcıllığı** | Workers Builds push-da deploy edir, migration-ları yox. Yeni cədvəli oxuyan kod migration-dan əvvəl canlıya çıxa bilər. | Mövcud pattern-i saxlamaq: (a) migration əvvəl `--remote` tətbiq olunur, (b) `CUSTOMER_LIVE` flag (`ABOUT_LIVE` kimi) — `false` olanda bütün customer route-ları 404. |
| R6 | **Abunəlik üçün planlaşdırıcı yoxdur** | `triggers.crons` yoxdur. | `wrangler.jsonc`-ə Cron Trigger + `scheduled()` handler. **`src/index.tsx` default export dəyişməlidir** (`export default { fetch: app.fetch, scheduled }`). Daha yaxşısı: recurring billing-i provayderin özünə (subscription API) həvalə etmək, cron yalnız uzlaşdırma üçün. |
| R7 | **E-poçt infrastrukturu yoxdur** | Qeydiyyat təsdiqi, şifrə bərpası planın Mərhələ 2-də var. | Mərhələ 2-dən **əvvəl** e-poçt provayderi seçilməlidir (açıq qərar #7). Bu, Mərhələ 2-ni bloklayır. |
| R8 | **Audit cədvəli admin-mərkəzlidir** | `audit_log.user_id/username` admin üçündür. | Additive: `actor_type TEXT` (`admin|customer|system|provider`) sütunu, və ya ayrı `customer_audit`. |
| R9 | **Admin rolları müştəri məlumatı üçün nəzərdə tutulmayıb** | `member` rolu yalnız `/admin/my` görür (yaxşıdır); `editor` hazırda bütün content-i idarə edir. | Müştəri/sifariş/ödəniş bölmələri ilk versiyada **yalnız `superadmin`** (və ya yeni `support` rolu — `users` cədvəlinin CHECK-i üçün yenidən qurma tələb edir, 0005-dəki kimi). |
| R10 | **Body limit** | Admin `bodyLimit` 6 MB. | Customer router-də ayrıca limit; böyük fayllar birbaşa R2-yə. |
| R11 | **Webhook-lar CSRF/same-origin middleware-dən keçməməli** | Admin-də hər POST same-origin yoxlanır. | `/webhooks/payments/:provider` ayrı router, yalnız imza yoxlaması + idempotency (`payment_events.provider_event_id UNIQUE`). |

---

## 4. Plan ilə uyğunluq — bölmə-bölmə

| Plan bölməsi | Vəziyyət | Qeyd |
| --- | --- | --- |
| 1. Modular monolith | ✅ Uyğun | `src/blog/` presedenti: `src/customer/` eyni şəkildə. |
| 3. Ayrı Customer auth | ✅ Mümkün | Crypto/ratelimit helper-ləri təkrar istifadə; ayrı cədvəl/cookie (`__Host-bl_csid`). |
| 4. Dashboard | ✅ | SSR (hono/jsx). Oxunmamış mesaj sayı üçün polling (WebSocket/Durable Objects lazım deyil). |
| 5. Pricing inteqrasiyası | ⚠️ Qərar lazımdır | `service_id` yoxdur, `amount NULL`, member qiymətləri, “quoted in writing” mətni. |
| 5.3 Səbətin login zamanı qorunması | ✅ | Anonim səbət: imzalı cookie (HMAC — `turnstile.ts`-dəki chat pass pattern-i) və ya `carts.anon_token`. Login sonrası merge. |
| 6. Admin payment request | ✅ | Admin panelinə yeni bölmə. |
| 7. Online ödəniş | ⛔ Provayder yoxdur | Adapter interfeysi provayderdən əvvəl yazıla bilər, amma test yalnız provayderin sandbox-u ilə. |
| 8. Abunəlik | ⛔ Provayder + cron | R6. |
| 9. Sifarişlər | ✅ | Mövcud `projects` cədvəli ilə **qarışdırılmamalı** (projects = portfolio). |
| 10. Order chat | ✅ | D1 + polling. Realtime tələb olunarsa — Durable Objects (sonrakı qərar). |
| 11. Dinamik formalar | ✅ | Form sxemi JSON (`fields_json`), `form_versions` immutable. |
| 12. Fayllar | ⚠️ | R3, R10; zərərli məzmun skanı Cloudflare-də daxili yoxdur — xarici servis və ya “yalnız icazəli tiplər + attachment kimi vermə”. |
| 13. Support | ✅ | Order chat ilə eyni mesaj komponenti, ayrı cədvəllər. |
| 14. Bildirişlər | ⚠️ | Daxili bildiriş ✅; e-poçt — R7. |
| 16. EN/DE/AZ | ✅ | Mövcud sistem. |
| 17. Chatbot sərhədi | ✅ artıq təmin olunub | Yalnız prompt mətni yenilənməlidir. |
| 20. Təhlükəsizlik | ✅ əsas hazırdır | CSRF, rate limit, hash, cookie pattern-ləri mövcuddur. |

---

## 5. Toxunulacaq mövcud fayllar (inteqrasiya nöqtələri)

| Fayl | Dəyişiklik | Həcm |
| --- | --- | --- |
| `src/index.tsx` | `app.route("/account", customer)`, `/webhooks`; abunəlik üçün `scheduled` export | bir neçə sətir |
| `src/env.ts` | Yeni binding/secret tipləri (`CUSTOMER_LIVE`, `PAYMENT_*`, `EMAIL_*`), customer `Vars` | kiçik |
| `wrangler.jsonc` | `CUSTOMER_LIVE` var, cron trigger | kiçik |
| `src/lib/security.ts`, `public/_headers` | Provayder domenləri CSP-yə | kiçik, provayderdən sonra |
| `src/views/sections.tsx` (`PriceCard`) | “Add to Cart/Order” düyməsi (flag arxasında) | kiçik |
| `src/views/layout.tsx` | Header-də “Login / My account” linki | kiçik |
| `src/routes/admin/index.ts` + `src/views/admin.tsx` | Admin menyuya Customers/Orders/Payments/Support | kiçik + yeni fayllar `src/customer/admin/` |
| `src/models/content.ts` | Chatbot `PROMPT_FACTS`/`PROMPT_RULES` mətni | mətn |
| `src/content/pricing-extra.ts` | `PRICING_INTRO` mətni (biznes qərarından sonra) | mətn |
| `src/models/audit.ts` | `actor_type` dəstəyi | kiçik |
| `scripts/smoke.mjs` | Customer ssenariləri əlavə | orta |
| `README.md`, yeni `AGENTS.md` | Sənədləşdirmə, AI agent qaydaları (plan §22) | yeni |

**Toxunulmayacaq:** `users`, `sessions`, `services`, `prices` cədvəllərinin strukturu, `/media` route, admin auth məntiqi.

---

## 6. Təklif olunan modul strukturu

`src/blog/` pattern-inə uyğun:

```
src/customer/
  index.ts            ← router (flag, no-store, body limit, CSRF, auth middleware)
  i18n.ts             ← EN/DE/AZ customer mətnləri
  auth/               ← register, verify, login, logout, reset, sessions
  account/            ← profile (individual/company)
  cart/  checkout/
  orders/             ← orders, items, status history
  payments/
    service.ts        ← provider-agnostic biznes məntiqi
    provider.ts       ← interface PaymentProvider
    providers/<name>.ts
    webhook.ts
  subscriptions/
  conversations/      ← order chat
  forms/
  files/              ← private R2
  support/
  notifications/      ← in-app + email adapter
  admin/              ← admin panelinə qoşulan bölmələr
  views/
```

`PaymentProvider` interfeysi (minimum): `createCheckoutSession`, `verifyWebhook`, `parseEvent`,
`chargeSavedMethod`, `refund`, `createSubscription?`, `cancelSubscription?`.

---

## 7. İlkin ERD (additive migration-lar)

Pul məbləğləri hamısı `amount_cents INTEGER` + `currency TEXT DEFAULT 'USD'`. Zaman — mövcud konvensiya
ilə epoch ms. Bütün müştəri cədvəlləri `customer_` / modul prefiksi ilə, mövcud cədvəllərlə FK yalnız
`users(id)` (admin müəllif) və heç vaxt `prices/services`-ə məcburi FK yox.

```
customer_accounts (id, email UNIQUE NOCASE, email_verified_at, password_hash/salt/iter,
                   account_type CHECK(individual|company), lang, status, failed_attempts,
                   locked_until, created_at, updated_at, closed_at)
customer_profiles (account_id PK→accounts, full_name, phone, country, address,
                   company_legal_name, company_reg_country, company_tax_id, contact_person)
customer_sessions (id=sha256, account_id, csrf, created_at, expires_at, last_seen_at, user_agent)
customer_tokens   (id=sha256, account_id, purpose CHECK(verify_email|reset_password), expires_at, used_at)

carts       (id, account_id NULL, anon_token_hash NULL, created_at, updated_at)
cart_items  (id, cart_id, price_id, qty, added_at)          -- price_id FK-sız, checkout-da yoxlanır

orders      (id, public_no UNIQUE, account_id, source CHECK(cart|payment_request|subscription|admin),
             status, payment_status, total_cents, currency, idempotency_key UNIQUE, created_at, updated_at)
order_items (id, order_id, price_slug, service_title, package_name, description_snapshot,
             amount_cents, currency)                        -- 5.2 snapshot
order_status_history (id, order_id, from_status, to_status, actor_type, actor_id, note, created_at)

payment_requests (id, account_id, order_id NULL, title, note, amount_cents, due_at, status, created_by, ...)
payments         (id, account_id, order_id NULL, payment_request_id NULL, subscription_id NULL,
                  provider, provider_payment_id UNIQUE, status, amount_cents, refunded_cents, created_at, ...)
payment_events   (id, provider, provider_event_id UNIQUE, type, payload_json, processed_at)  -- idempotency
payment_methods  (id, account_id, provider, provider_token, brand, last4, exp_month, exp_year,
                  is_default, consent_at, consent_text_version, removed_at)
refunds          (id, payment_id, amount_cents, provider_refund_id UNIQUE, reason, created_by, created_at)

subscription_offers (id, account_id, title, price_slug NULL, amount_cents, start_date, end_rule,
                     terms_text, order_id NULL, status, created_by, ...)
subscriptions       (id, offer_id, account_id, payment_method_id, status, current_period_start,
                     current_period_end, next_charge_at, retry_count, cancel_at_period_end,
                     provider_subscription_id NULL, consent_at, ...)
subscription_events (id, subscription_id, type, payment_id NULL, detail, created_at)

conversations (id, kind CHECK(order|support), order_id NULL, ticket_id NULL, ...)
messages      (id, conversation_id, sender_type CHECK(customer|admin|system), sender_id, body,
               kind CHECK(text|form|file|revision), ref_id NULL, created_at)
conversation_reads (conversation_id, reader_type, reader_id, last_read_message_id)

forms          (id, order_id, title, description, status, created_by, ...)
form_versions  (id, form_id, version, fields_json, created_at)      -- immutable
form_responses (id, form_version_id, account_id, answers_json, status, submitted_at)

customer_files (id, r2_key UNIQUE, account_id, order_id NULL, ticket_id NULL, message_id NULL,
                uploaded_by_type, uploaded_by_id, filename, content_type, size, created_at, deleted_at)

support_tickets (id, public_no UNIQUE, account_id, topic, order_id NULL, status, created_at, ...)
notifications   (id, account_id, type, payload_json, dedupe_key UNIQUE, read_at, emailed_at, created_at)
```

Migration ardıcıllığı (təklif): `0009_customer_auth`, `0010_customer_cart_orders`,
`0011_payments`, `0012_subscriptions`, `0013_conversations_forms_files`, `0014_support_notifications`,
`0015_audit_actor_type`. Hər biri yalnız `CREATE TABLE` / `ADD COLUMN` — mövcud cədvəllərin yenidən qurulması yoxdur.
D1 `batch()` atomikdir — ödəniş statusu + sifariş statusu + tarixçə bir batch-də yazılmalıdır.

---

## 8. API marşrutları — konvensiyaya uyğunlaşdırılmış təklif

Mövcud sayt SSR + `<form method="post">` + 303 redirect pattern-i ilə işləyir (admin kimi). Planın
`/customer/...` siyahısı bu konvensiyaya belə uyğunlaşdırılır:

| Plan | Təklif | Qeyd |
| --- | --- | --- |
| `/customer/auth` | `/account/login`, `/account/register`, `/account/verify`, `/account/reset`, `/account/logout` | SSR səhifələr, dil — profil/cookie |
| `/customer/profile` | `/account/profile`, `/account/security` (sessiyalar) | |
| `/customer/cart`, `/checkout` | `/account/cart`, `POST /account/checkout` | Anonim səbət `/cart` (no-store) |
| `/customer/orders/:id/contact` | `/account/orders/:no`, `/account/orders/:no/messages` | `public_no`, ardıcıl ID deyil |
| `/customer/files` | `GET /account/files/:id` | Sahiblik yoxlaması, `no-store`, attachment |
| `/customer/payments`, `/subscriptions`, `/support`, `/notifications` | `/account/...` | |
| Polling | `GET /account/api/unread` (JSON) | Dashboard badge-ləri |
| `/webhooks/payments/:provider` | eyni | CSRF yox, imza + idempotency |

`/{lang}/` prefiksi customer səhifələrinə **qoyulmamalıdır** (R1 — edge cache); dil profildən götürülür.

---

## 9. Açıq qərarlar — koda təsiri ilə

Planın §24 siyahısına audit nəticəsində əlavələr (⭐ — yeni):

1. **Ödəniş provayderi** — Mərhələ 5–7-ni bloklayır. Seçimdə yoxlanmalı: BrightLoop-un hüquqi şəxsinin
   qeydiyyat ölkəsində merchant hesabı açıla bilirmi (bəzi qlobal provayderlər Azərbaycanda merchant
   qəbul etmir), USD hesablaşma, tokenləşdirmə, MIT/recurring, webhook imzası, sandbox.
2. **E-poçt xidməti** ⭐ prioriteti artır — **Mərhələ 2-ni bloklayır** (təsdiq/şifrə bərpası).
3. ⭐ **Sifariş vahidi:** `price` (paket) = səbət elementi? `prices`-də `service_id` olmadığı üçün “xidmət + paket” cütü necə müəyyən olunur?
4. ⭐ **Custom quote (`amount NULL`) paketlər** — yalnız admin payment request ilə? (Tövsiyə: bəli.)
5. ⭐ **Komanda üzvlərinin şəxsi qiymətləri** online satılacaqmı? (Tövsiyə: ilk versiyada xeyr — §25.1.)
6. ⭐ **“50% əvvəl / 50% sonra” modeli** — chatbot və pricing mətnində yazılıb; online checkout tam məbləğmi, yoxsa ilkin ödənişmi tutur?
7. ⭐ **Cloudflare Paid plan** (R2-yə bax) — tövsiyə olunur.
8. ⭐ **Admin səlahiyyəti:** müştəri məlumatlarını kim görür — yalnız superadmin, yoxsa yeni rol?
9. ⭐ **MCP-nin customer modulundan kənarda qalması** təsdiqi.
10. Abunəlik müddəti, retry siyasəti, ləğv qaydası, vergi/invoice, fayl limitləri, hesab bağlanması — plan §24-dəki kimi açıqdır.

---

## 10. Yenilənmiş mərhələ ardıcıllığı (tövsiyə)

Plandakı ardıcıllıq əsasən doğrudur; auditə görə kiçik düzəlişlər:

| Mərhələ | Dəyişiklik | Səbəb |
| --- | --- | --- |
| 0 | ✅ Bu hesabat. Qalan: açıq qərarlar 2–9. | |
| 1 | + `CUSTOMER_LIVE` flag, `no-store` middleware, `AGENTS.md`, test infrastrukturu (smoke genişləndirilməsi; istəyə görə Vitest + Workers pool) | R1, R5 |
| 2 | **E-poçt provayderi seçildikdən sonra.** E-poçt olmadan login/logout/profil hissəsi əvvəl edilə bilər, təsdiq/bərpa sonra. | R7 |
| 3–4 | Dəyişiklik yoxdur. Mərhələ 4-də sifariş `Pending Payment`-də qalır. | |
| **8 → 5-dən əvvəl** | Orders + admin order view + status tarixçəsi ödənişdən **əvvəl** gəlsin. | Ödəniş testində sifarişin admin tərəfdən görünməsi lazımdır; həm də provayder gözlənilərkən dəyər verir. |
| 9–11 (chat, forms, files, support) | Provayder qərarından asılı deyil — **ödənişlə paralel** aparıla bilər. | Bloklanmanı azaldır |
| 5–7 | Provayder + hüquqi rəy + Paid plan (cron) sonrası. | §25, R6 |
| 12–13 | Dəyişiklik yoxdur. | |

**Minimum dəyərli buraxılış (MVP) təklifi:** Mərhələ 1–4 + 8 + 9 + 6 (payment request) + 5 (yalnız birdəfəlik ödəniş).
Abunəlik və saxlanılmış kartlar (7) ikinci buraxılışda.

---

## 11. Növbəti addımlar

1. Bu hesabatdakı açıq qərarlar (§9, xüsusilə 1, 2, 3, 6, 7) üzrə cavablar.
2. Cavablardan sonra: `AGENTS.md` + Mərhələ 1 (boş modul skeleti, flag, no-store middleware, smoke test).
3. Mərhələ 1 PR-ında mövcud smoke testin (`scripts/smoke.mjs`) dəyişmədən keçdiyinin təsdiqi.

*Bu hesabat texniki auditdir; hüquqi rəy deyil (planın §25-i qüvvədədir).*
