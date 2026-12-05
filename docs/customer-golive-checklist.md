# Customer panel: go-live checklist (Release 1)

Release 1 = accounts, cart, orders, **manual** deposits and final payments recorded by the superadmin, order chat, forms,
files, Support, notifications, Terms / Refund Policy. Online card payments are Release 2 (`PAYMENTS_LIVE` stays `false`).

The owner runs every command below. Nothing here is run by the coding agent. Merging to `main` deploys the Worker, but the module
stays hidden until `CUSTOMER_LIVE` is `"true"`, and migrations are additive, so steps 1-4 can be done days before the launch.

## 0. Before anything: fill in the legal texts

- [ ] Read `/en/terms`, `/en/refund-policy` and the new Privacy section on staging. Every `[yellow marked]` item is a gap:
  publication date, 30-day notice period, USD/AZN wording, "statutory period" for financial records, the backup window, the
  team-member name wording. Edit `docs/legal/*.md`, run `node scripts/gen-legal.mjs`, commit the result.
- [ ] Have a lawyer read the English text (the AZ and DE texts follow it). The German copy is a translation, to be replaced by the
  copywriter's version when ready (edit `docs/legal/*.de.md`, re-run the script).
- [ ] When the final texts are published, change `TERMS_VERSION` (constant `"2026-12"` in `src/customer/auth/routes.tsx` and
  `src/customer/commerce/routes.tsx`) so new consents are stored against the new version.
- [ ] Privacy / Impressum fix: branch `release/customer-panel-launch` (`7687ca1`) is merged together with this release, not before.
- [ ] Check the Impressum and Terms contact data (address, VÖEN, phone, email).

## 1. Staging (own Worker, database, bucket, secrets)

One-time setup:

```bash
npx wrangler d1 create brightloop-staging
npx wrangler r2 bucket create brightloop-media-staging
```

Put the printed database id into `wrangler.jsonc` (`env.staging.d1_databases[0].database_id`, now `REPLACE_WITH_STAGING_D1_ID`).
After the first deploy, put the workers.dev address into `env.staging.vars.SITE_URL` (now a placeholder) and deploy again.

Secrets for staging (each command asks for the value; add the staging environment flag):

| Secret | Value |
| --- | --- |
| `CUSTOMER_DATA_KEY` | base64 of 32 random bytes: `openssl rand -base64 32`. **Keep a copy**; without it phone, tax ID and 2FA secrets cannot be read. Use a DIFFERENT key for staging and production. |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile widget that allows the staging host |
| `RESEND_API_KEY` | Resend API key (a test key is fine) |
| `EMAIL_FROM` | sender, e.g. `BrightLoop <noreply@brightloop.live>` (the domain must be verified in Resend) |
| `SETUP_TOKEN` | needed once for `/admin/setup` on the new staging database |
| `ANTHROPIC_API_KEY` | optional (chat assistant) |

Vars (already in the `env.staging` block): `CUSTOMER_LIVE=true`, `PAYMENTS_LIVE=false`, `ADMIN_NOTIFY_EMAIL` (set a test address).

```bash
npx wrangler d1 migrations apply brightloop-staging --env staging --remote      # 0001 ... 0014
npx wrangler deploy --env staging
```

- [ ] Open `/admin/setup`, create the superadmin, turn on 2FA (required for customer admin pages), delete `SETUP_TOKEN`.

### Staging scenario (walk through it once, in all three languages if possible)

1. **Register** a customer (individual) with a real mailbox; check the Welcome email and the verification code; log in; set up 2FA.
2. **Order**: add a package to the cart, check out (terms + refund boxes, deposit amount at least 50%). The order shows "Deposit due".
3. **Manual deposit**: as superadmin, record the payment on the order (Admin > Orders > the order > Record payment). The customer gets the
   receipt email; the order becomes "In progress"; the seller (a team member) can see the order but no payment data.
4. **Collaboration**: the customer writes in the order chat; the seller answers; the superadmin sees the chat. Build a form
   (Admin > Forms), send it to the order, fill it in as the customer (autosave, file upload), submit, request changes, resubmit, mark reviewed.
   Open a Support ticket with a file; reply as superadmin; check the notification and the email (no text in emails).
5. **Final payment**: the seller sets "Ready for final payment"; the customer gets the payment request; the superadmin records the second payment;
   the order becomes "Completed"; check the handover step if used.
6. **Edge cases**: customer cancels an unpaid order; "I have paid" report is rejected/confirmed by the superadmin; a refund proposal is agreed;
   delete the test account and check that files and messages are gone.
7. **Cron**: Admin > Payments > "Run unpaid-order sweep now" works; after the first 03:17 UTC run, `wrangler tail --env staging` shows
   `cron finished {...}` with counts only.
8. **Legal pages** `/{en,de,az}/terms`, `/refund-policy`, Privacy additions, footer links, Pricing deposit sentence.
9. **Security spot checks**: another customer's `/account/orders/ORD-...`, `/account/files/FIL-...` and `/account/support/SUP-...` give 404;
   `/media/c/...` is never served.

## 2. Production: migrations (additive, safe to run early)

Note a restore point first, then apply (the live site keeps working: nothing reads the new tables while the flag is off):

```bash
npx wrangler d1 time-travel info brightloop            # write down the bookmark (restore point)
npx wrangler d1 migrations apply brightloop --remote   # 0009 ... 0014
```

## 3. Production: secrets and vars

```bash
npx wrangler secret put CUSTOMER_DATA_KEY
npx wrangler secret put TURNSTILE_SITE_KEY
npx wrangler secret put TURNSTILE_SECRET_KEY
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put EMAIL_FROM
```

- [ ] `ADMIN_NOTIFY_EMAIL` = the mailbox that should receive new orders, reported payments and tickets (var in `wrangler.jsonc`, already `office@brightloop.live`).
- [ ] `PAYMENTS_LIVE` stays `"false"`.
- [ ] Resend: sending domain verified (SPF/DKIM), test email delivered to Gmail and Outlook inboxes (not spam).
- [ ] Turnstile widget allows `brightloop.live`.
- [ ] Never set `EMAIL_DEV_LOG` or `CUSTOMER_NET_CHECKS` in production (the module refuses to run if they are set on a real host).

## 4. Merge and verify while the module is still hidden

- [ ] `feature/customer-panel` is merged to `main` by pull request (the Worker deploys automatically with `CUSTOMER_LIVE="false"`).
- [ ] Check: the public site looks exactly as before; `/account` and `/en/terms` answer 404; the sitemap is unchanged; `/en/privacy` is unchanged.
- [ ] Cloudflare dashboard > Workers > brightloop > Triggers shows the cron `17 3 * * *`.

## 5. Launch

- [ ] Set `"CUSTOMER_LIVE": "true"` in `wrangler.jsonc` (main `vars`) and merge to `main` (or change it in the dashboard).
- [ ] Merge `release/customer-panel-launch` (Privacy / Impressum fix) if it was not merged with step 4.
- [ ] Purge the edge cache or wait about a minute: public pages are cached, so the footer links, the Pricing sentence and the Privacy text appear after that.
- [ ] Do the scenario once on production with a real small order that you cancel afterwards (or a test account you delete).
- [ ] Watch `npx wrangler tail` for `customer error` lines and 1102 (CPU) errors in the first days (Free plan limits).

## 6. Rollback plan

1. **Hide the module at once:** set `CUSTOMER_LIVE` back to `"false"` and deploy (or change the var in the dashboard). Every `/account` and `/cart`
   URL, the Terms / Refund pages and the Privacy additions disappear; nothing else changes. Data stays in D1. Emails already queued are kept.
2. **Previous Worker version:** Cloudflare dashboard > Workers > brightloop > Deployments > roll back to the earlier version. Migrations are
   additive, so the old code runs against the new tables.
3. **Data damage:** restore with D1 Time Travel to the bookmark noted in step 2 (`npx wrangler d1 time-travel restore brightloop --bookmark=<id>`).
   This rewinds the whole database, including content edits made after that moment: use it only as a last resort and export first.
4. If emails misbehave: remove `RESEND_API_KEY`; the module keeps working and the queue retries later.

## 7. After launch

- [ ] Confirm the first daily cron run in `wrangler tail` (counts only, no personal data).
- [ ] Decide the open items: accountant check of the 3-year retention, who bears the Payriff fee (Release 2), CSP report endpoint
  (`csp_reports` table exists; the endpoint is not wired), disposable-domain blocklist refresh source (the cron job is a no-op).
