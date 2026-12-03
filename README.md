# BrightLoop website (Cloudflare Workers)

The brightloop.live site as one Cloudflare Worker: server-rendered pages in EN/DE/AZ, a D1 database
for content and leads, R2 for images, the AI chat assistant, and an admin panel at `/admin`.
It fits the Cloudflare **free plan**.

| Part | Where |
| --- | --- |
| Router + pages (Hono, hono/jsx) | `src/index.tsx`, `src/routes/`, `src/views/` |
| Database models (typed, SQL only with bound parameters) | `src/models/` |
| Database schema and seed content | `migrations/` |
| Static files (design CSS/JS from the old site, unchanged `style.css`) | `public/assets/` |
| Security headers for static files | `public/_headers` |
| UI texts EN/DE/AZ | `src/i18n/strings.ts` |
| Privacy policy / Impressum texts | `src/views/legal.tsx` |
| End-to-end test | `scripts/smoke.mjs` |

## Qısa (Azərbaycanca)

1. Cloudflare-də D1 bazası və R2 bucket yaradılır (aşağıdakı 2-ci addım).
2. `wrangler.jsonc`-də `database_id` yazılır.
3. Miqrasiyalar tətbiq olunur, sirlər (`ANTHROPIC_API_KEY`, `SETUP_TOKEN`) özünüz daxil edirsiniz.
4. Repo Cloudflare Workers Builds-ə qoşulur — hər push avtomatik deploy olur.
5. `https://<worker>.workers.dev/admin/setup` açılır, `SETUP_TOKEN` ilə superadmin yaradılır, sonra token silinir.
6. Önizləmə bəyənildikdən sonra domen Cloudflare-ə köçürülür (DNS bu PR-da dəyişdirilmir).

Kompüterinizdə Node.js lazım deyil: aşağıdakı əmrləri Cloudflare dashboard-da və ya istənilən Node.js olan mühitdə (məsələn, bu cloud sessiyada) icra etmək olar.

## 1. Requirements

Node.js 20+ wherever you run the commands (a cloud session is fine; the owner's PC is not needed).
All tools are pinned in `package.json`:

```bash
npm ci
```

```bash
npx wrangler login
```

## 2. Create the database and the bucket (once)

```bash
npx wrangler d1 create brightloop
```

Copy the printed `database_id` into `wrangler.jsonc` (replace `00000000-0000-0000-0000-000000000000`) and commit it.
The id is not a secret.

```bash
npx wrangler r2 bucket create brightloop-media
```

## 3. Apply the migrations

`0001_schema.sql` creates the tables, `0002_seed.sql` fills in the current site content
(services, prices, FAQ, chat quick answers in EN/AZ from the old `assets/i18n.js`, plus DE).

```bash
npx wrangler d1 migrations apply brightloop --remote
```

New migrations go in `migrations/` as `0003_...sql` and are applied with the same command.

## 4. Secrets (entered by the owner, never committed)

```bash
npx wrangler secret put ANTHROPIC_API_KEY
```

```bash
npx wrangler secret put SETUP_TOKEN
```

`SETUP_TOKEN` is any long random string you choose. It is only used once (step 7).
Without `ANTHROPIC_API_KEY` the site works and the chat widget stays hidden.

Two plain settings in `wrangler.jsonc` → `vars`:

* `SITE_URL` – canonical address used in canonical/hreflang/OG links and the sitemap (`https://brightloop.live`).
* `PREVIEW_HOST` – the exact workers.dev host of the Worker (for example `brightloop.yourname.workers.dev`).
  It is added to the chat's origin allow-list so the assistant also works on the preview. Leave it empty after the move to brightloop.live if you like.

### Turnstile (CAPTCHA for the contact form and the chat)

Turnstile switches on only when **both** keys below exist. Until then the form and the chat work as before.

1. Cloudflare dashboard → **Turnstile** → **Add widget**.
   * Hostnames: `brightloop.fuad-888.workers.dev`, `brightloop.live`, `www.brightloop.live`
   * Widget mode: **Managed**
2. Copy the **Site key** and the **Secret key**.
3. Worker `brightloop` → **Settings → Variables and Secrets** → **Add**, type **Secret**, once for each:
   * `TURNSTILE_SITE_KEY` = the site key
   * `TURNSTILE_SECRET_KEY` = the secret key

   Use the type **Secret**, not Text: plain-text variables added in the dashboard are replaced by `wrangler.jsonc` on the next deploy, but secrets stay.

How it behaves:
* The Turnstile script is loaded only when it is needed (first form submit, first chat message), and the widget
  stays invisible unless Cloudflare wants the visitor to click.
* Contact form: every submission is verified on the server (action `contact`).
* Chat: the first message of a conversation is verified (action `chat`); the server then returns a signed pass
  (HMAC, valid 1 hour) so later messages are not checked again. The IP rate limit still applies.
* Verification fails closed: if Cloudflare can't be reached, the message is not accepted.
* CSP allows `https://challenges.cloudflare.com` for scripts and frames only.

## 5. Deploy

```bash
npx wrangler deploy
```

## 6. Connect the repository to Cloudflare Workers Builds (automatic deploys)

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Import a repository**
   (or, for an existing Worker named `brightloop`: Worker → **Settings** → **Builds** → **Connect**).
2. Choose GitHub, authorise the Cloudflare app for `fuad888/brightloop-website`, pick the repo.
3. Settings:
   * Production branch: `main`
   * Build command: `npm ci` (nothing else is needed; Wrangler bundles the TypeScript)
   * Deploy command: `npx wrangler deploy`
   * Root directory: `/`
4. Save. Every push to `main` now deploys. The Worker name comes from `wrangler.jsonc` (`brightloop`).
5. Secrets set with `wrangler secret put` (or in the dashboard under **Settings → Variables and Secrets**) stay in place across deploys.

Migrations are **not** run by the build; run step 3 whenever a new migration file is added.

## 7. First admin login

1. Open `https://<your workers.dev host>/admin/setup`.
2. Enter the `SETUP_TOKEN`, a username, and a password (12+ characters). This creates the **superadmin**.
3. The setup page disables itself as soon as one user exists. Then delete the token:

```bash
npx wrangler secret delete SETUP_TOKEN
```

4. Recommended: **My account → Set up 2FA** (any TOTP authenticator app).

Roles: `superadmin` manages users, leads, the audit log and all content; `editor` manages content only
(projects, services, prices, FAQ, chat quick answers).

## 8. Moving the domain (later, after the preview is approved)

Not part of this change. When ready: add `brightloop.live` to Cloudflare, change the nameservers at Namecheap,
then Worker → **Settings → Domains & Routes** → add `brightloop.live` and `www.brightloop.live` as custom domains.

## MCP (content management for AI agents)

AI agents (Claude Code, Claude Desktop, other MCP clients) can manage the site content with tool calls
instead of the `/admin` UI. Permissions: **create and update only**. There is no delete of any kind, no user
management, no access to secrets and no raw SQL.

**Endpoint:** `https://brightloop.fuad-888.workers.dev/mcp`

Use the workers.dev address. `brightloop.live/mcp` works too, but the brightloop.live zone has Bot Fight Mode on,
which usually blocks non-browser clients there. The workers.dev host is outside the zone.

Transport: MCP Streamable HTTP, stateless JSON responses (JSON-RPC 2.0: `initialize`, `ping`, `tools/list`, `tools/call`).

### Turn it on

The endpoint answers **404 until the `MCP_TOKEN` secret exists**.

1. Generate a long random token (at least 32 random bytes). For example:
   * a password manager's generator, 40+ characters, letters and digits;
   * or, where a terminal is available:

```bash
openssl rand -base64 32
```

2. Cloudflare dashboard → Worker `brightloop` → **Settings** → **Variables and Secrets**
   (the runtime section, **not** "Build variables and secrets") → **Add**:
   * Type: **Secret**
   * Name: `MCP_TOKEN`
   * Value: the token
3. Save and deploy. Keep the token only in your MCP client's configuration; never commit it or paste it into chats.

### Connect a client

Claude Code:

```bash
claude mcp add --transport http brightloop https://brightloop.fuad-888.workers.dev/mcp --header "Authorization: Bearer <token>"
```

JSON configuration (`mcpServers`, for clients that read one):

```json
{
  "mcpServers": {
    "brightloop": {
      "type": "http",
      "url": "https://brightloop.fuad-888.workers.dev/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

### Tools

| Area | Tools |
| --- | --- |
| Projects | `list_projects`, `get_project`, `create_project`, `update_project` (status, progress, published, sort, slug, texts, `owner_user_id` = the team member the project is attributed to) |
| Project timeline | `add_project_update`, `update_project_update` |
| Blog | `list_posts`, `get_post`, `create_post`, `update_post` (slug, published, published_at, title, excerpt, body, meta_description; `published_at` defaults to today on create), `upload_post_cover` (base64, same 5 MB limit; `replace=true` swaps an existing cover, the old image is kept), `update_post_cover_alt` |
| Team profiles | `get_team_profile`, `update_team_profile` (role, bio, focus, project note, contact email; members only), `set_team_profile_published` (show or hide on the Team page) |
| Images | `upload_project_image` (base64, max 5 MB, JPEG/PNG/WebP/GIF/AVIF, type checked from the bytes, no SVG; targets: gallery, timeline update, or cover; a cover that exists needs `replace=true`, the old image is kept in the media library, not deleted), `update_project_image_alt` (alt text of a cover, gallery or update image) |
| Services | `list_services`, `create_service`, `update_service` |
| Prices | `list_prices`, `create_price`, `update_price` (clears the chat reply cache) |
| FAQ | `list_faq`, `create_faq`, `update_faq` |
| Chat quick answers | `list_quick_answers`, `create_quick_answer`, `update_quick_answer` (clears the chat reply cache) |
| Leads | `list_leads(status)`, `mark_lead_handled` |
| Users | `list_users` (read-only, no hashes, salts or 2FA secrets) |
| Audit | `read_audit_log(limit)` |

Text fields come in `_en`, `_de`, `_az` variants and are validated with the same rules as the admin forms.
Updates change only the fields you pass. To hide something, set `active: false` (services, prices, FAQ, quick answers)
or `published: false` (projects, updates). Deleting is possible only in `/admin`.

### Security

* `Authorization: Bearer <token>`, compared in constant time with `MCP_TOKEN`. This is separate from the admin login.
  **Anyone with the token can change site content and read leads**, so treat it like a password.
* 60 requests per minute per IP (counted in D1, also for failed logins).
* Requests with a browser `Origin` from another site are refused; no CORS headers; responses are `no-store`.
* Every write is recorded in the audit log with the user name `mcp` (visible in Admin → Audit log).

### Revoke

Delete the `MCP_TOKEN` secret (Worker → Settings → Variables and Secrets) and deploy. `/mcp` returns 404 again.
To rotate, replace the secret's value with a new token and update your clients.

### Test locally

Put a test token in `.dev.vars` as `MCP_TOKEN=...`, start `npx wrangler dev`, run `node scripts/smoke.mjs`
on a fresh local database, then:

```bash
MCP_TOKEN=<the same local test token> node scripts/mcp-smoke.mjs
```

## About/Founder page (hidden until launch)

`/{az,en,de}/about` and the homepage teaser ("ABOUT / HAQQIMDA / ÜBER MICH", between Process and Pricing) are built
but **hidden**: while `ABOUT_LIVE` is `"false"`, `/about` returns 404, the teaser is not rendered and `/about` is not
in the sitemap. There is no nav/footer link.

* Copy: `content/about/copy-{az,en,de}.md` → `node scripts/gen-about.mjs` → `src/content/about.ts`
  (editor notes in *(italics)* and [brackets] are dropped; the only link is github.com/fuad888/as-artgroup).
* "What I've built" shows **published projects with type Personal** as cards with a "Details" modal
  (`public/assets/about.js`, spec in `docs/project-card-modal-spec.md`). The as-artgroup client project is shown as text from the copy.

### Project type (migration 0003)

`migrations/0003_project_kind.sql` adds `projects.kind` (`client` | `personal`, default `client`).
Apply it with `npx wrangler d1 migrations apply brightloop --remote`.
Client projects appear under `/projects` (list, detail pages, sitemap, automatic noindex); personal projects only on
the About page. Until the migration is applied the code keeps working as before (every project counts as client).
Set the type in Admin → Projects ("Project type"), or with the MCP tools (`kind` on `create_project` / `update_project`).

### Editing the texts (Admin → About page)

`/admin/about` (superadmin and editor) has one form with EN/DE/AZ fields for every About text: the homepage
teaser (eyebrow, headline, bio, chips, button), the page (H1, intro, "How I work", "What I've built", the client
project name/text/link, closing text) and the meta description (about 155 characters, max 200).
Chips and "How I work" take one item per line; an empty DE/AZ field falls back to EN. Saves are audited and show on
the site within about a minute. MCP: `get_about`, `update_about` (only the fields you pass change).

The texts live in the `about_content` table (migration `0004_about_content.sql`, seeded with the original copy;
`node scripts/gen-about-seed.mjs` regenerates it from `src/content/about.ts` + `about-meta.ts`). Until 0004 is
applied, the site and the admin form use those built-in texts, and saving shows a "apply migration 0004" message.

### Launch

1. Apply migration 0003 (above), if not done yet.
2. Set the personal projects: type **Personal**, **Published** on, title, summary, description and cover in EN/DE/AZ.
3. In `wrangler.jsonc`, change `"ABOUT_LIVE": "false"` to `"ABOUT_LIVE": "true"` and push (editing the file on github.com works).
   Do not set it in the dashboard: plain variables there are replaced by `wrangler.jsonc` on every deploy.
4. Public pages are cached for about a minute, so the page and teaser appear shortly after the deploy.

## Customer module (accounts, cart, orders, chat, forms, files, Support)

Code lives in `src/customer/`; the plan is `docs/customer-module-plan.md`, the step-by-step launch list is
`docs/customer-golive-checklist.md`. The module is **hidden** until the flag is switched on: every `/account/*`, `/cart/*`
URL, the Terms/Refund pages and the extra Privacy text answer 404 (or the old text) while `CUSTOMER_LIVE` is not `"true"`.

**Flags (vars in `wrangler.jsonc`)**

| Var | Meaning |
| --- | --- |
| `CUSTOMER_LIVE` | `"true"` opens the customer panel and its public pages. Production stays `"false"` until launch. |
| `PAYMENTS_LIVE` | Online payments (Release 2). Keep `"false"`: Release 1 has manual payments only (superadmin records them). |
| `ADMIN_NOTIFY_EMAIL` | Where new orders, reported payments and new tickets are emailed. Empty = the admin bell only. |

**Secrets** (set one by one with the wrangler secret command, add the staging environment flag for staging):
`CUSTOMER_DATA_KEY` (base64 of 32 random bytes; losing it makes encrypted phone/tax-ID/2FA data unreadable, so keep a copy),
`TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`. The module answers 503 instead of running
without them. `EMAIL_DEV_LOG`, `CUSTOMER_NET_CHECKS` and `SETUP_TOKEN`-guarded dev routes are for `.dev.vars` only, never production.

**Migrations 0009-0014** are additive (new tables and columns only), so applying them early never breaks the live site:
`0009` accounts/auth, `0010` notifications + email queue, `0011` cart/orders, `0012` payments/receipts/payouts,
`0013` cancel/refund/handover, `0014` chat/forms/files/Support. They are not applied by the Workers Build; run them yourself:

```bash
npx wrangler d1 migrations apply brightloop-staging --env staging --remote   # staging first
npx wrangler d1 migrations apply brightloop --remote                          # production
```

**Cron.** One daily trigger (`triggers.crons` in `wrangler.jsonc`, 03:17 UTC) runs `src/customer/cron.ts`: expires overdue
payment requests, sends the unpaid-deposit reminder (day 11) and cancels unpaid orders after 14 days (never an order with an
"I have paid" report or a partial payment), reminds the superadmin about reported payments after 2 business days, handover
reminders (7 days) and alerts (30 days), retries the email queue, and cleans expired sessions/tokens, old rate-limit rows,
failed queue rows and CSP reports. Every job is bounded, idempotent and isolated; it logs counts only. The superadmin can run the
same sweep by hand with the "Run unpaid-order sweep now" button on Admin → Payments.

**Staging.** `wrangler.jsonc` has an `env.staging` block (Worker `brightloop-staging`, D1 `brightloop-staging`, R2
`brightloop-media-staging`, own secrets). Create the database and bucket once, put the printed D1 id and the workers.dev URL into the
block (the two `REPLACE_WITH_...` values), set the secrets with the staging flag, apply the migrations, then deploy with the
staging environment flag. Test the whole journey there before touching production (see the checklist).

**Public pages.** `/{lang}/terms` and `/{lang}/refund-policy` render the drafts in `docs/legal/*.md` (EN/AZ as written, DE translation)
through `src/views/legal-docs.ts`, which `node scripts/gen-legal.mjs` generates; edit the markdown, then re-run the script.
Text in `[square brackets]` is a placeholder for you to fill in: it is highlighted on the page until you replace it. The
customer-account additions to the Privacy page come from `docs/legal/privacy-additions.*.md` the same way and only appear while
`CUSTOMER_LIVE` is on. When the final texts are published, bump `TERMS_VERSION` (two constants, in `src/customer/auth/routes.tsx` and
`src/customer/commerce/routes.tsx`), so new consents are recorded against the new version.

**Tests.** `node scripts/customer-smoke.mjs` (all stages) or `--stage=B|C|D1|E|G|H1`; run it after `node scripts/smoke.mjs` against a fresh
local database (see "Local development"). `.dev.vars` needs `CUSTOMER_LIVE=true`, `EMAIL_DEV_LOG=true`, `CUSTOMER_DATA_KEY`,
`CUSTOMER_NET_CHECKS=mock` and a `SETUP_TOKEN`.

## Local development

```bash
npx wrangler d1 migrations apply brightloop --local
```

Create `.dev.vars` (git-ignored) with test values, for example `SETUP_TOKEN=local-test-setup-token-123`, then:

```bash
npx wrangler dev
```

Type check and the end-to-end test (needs a fresh local database and `wrangler dev` running):

```bash
npm run typecheck
```

```bash
node scripts/smoke.mjs
```

## How it works

* **Languages:** every page exists under `/en`, `/de`, `/az`. `/` redirects using the `bl_lang` cookie
  (set when a page is viewed) and then `Accept-Language`. Each page has canonical and hreflang links.
  The language switcher is the same pill as before and opens a small menu with the three languages.
* **Single source of truth:** prices, plans, services, FAQ and chat quick answers live in D1.
  The chat system prompt's pricing line and its "ready answers" are built from the same rows, and quick
  answers can contain `{{price:<plan-key>}}`, which is replaced with the current price. Saving prices or quick
  answers in the admin clears the chat reply cache.
* **Strict CSP:** no inline scripts. Strings the browser needs are passed in a `<script type="application/json">` block.
* **Caching:** public HTML is cached at the edge for 60 seconds (Cache API), so admin edits show up within a minute.
  Content queries are also memoised for 30 seconds per isolate. Images under `/media/*` are cached for a year
  (keys are random and never reused). Static files are served without running the Worker.
  Note: the Cache API is only active on a custom domain, not on `*.workers.dev`.
* **Writes per request:** only chat (rate-limit counter + cached first answer), the contact form (rate limit + lead)
  and admin actions write to D1.
* **Images:** uploads up to 5 MB, type detected from the file's bytes (JPEG, PNG, WebP, GIF, AVIF; SVG is refused),
  stored in R2 under a random key, served with `nosniff` and a sandboxing CSP.

## Security notes

* Passwords: PBKDF2-SHA256, 100,000 iterations (the maximum the Workers runtime allows), 16-byte per-user salt.
  On the free plan's 10 ms CPU limit a login uses about 20 ms of CPU. Cloudflare allows occasional overruns
  per isolate, so infrequent logins are fine; if logins ever fail with error 1102, the paid plan removes the limit.
* Sessions: random 256-bit token in a `__Host-` cookie (HttpOnly, Secure, SameSite=Strict); only its SHA-256 is stored.
  A new session is issued on every login and after the 2FA step; 8-hour lifetime.
* CSRF: per-session token on every admin form, plus a same-origin check on every admin POST.
  Login and setup use a double-submit `__Host-` cookie.
* Lockout: 5 wrong passwords or 2FA codes lock an account for 15 minutes; 20 failures per IP per 15 minutes block that IP.
  Unknown usernames take the same time as real ones.
* 2FA: optional TOTP (RFC 6238, ±30 s, codes can't be reused). The TOTP secret is stored in D1.
* Rate limits are stored in D1 keyed by a SHA-256 of `CF-Connecting-IP` (raw IPs are not stored):
  chat 15 per 10 minutes, contact form 5 per hour.
* `/admin` responses are `no-store` and `noindex`. Hosts other than `SITE_URL` (the workers.dev preview) send
  `X-Robots-Tag: noindex` and a `Disallow: /` robots.txt.
* The Anthropic spend cap on the account is still the real limit on chat cost: the origin check stops other
  websites, not scripts.

## Cache busting

CSS/JS under `public/assets/` are cached by browsers for up to an hour. After changing any of them, bump the `?v=` value on their links in `src/views/layout.tsx` and `src/views/admin.tsx` (for example to today's date) so visitors get the new file immediately.

