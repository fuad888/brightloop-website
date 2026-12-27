# Customer panel (Release 1) — status

Accounts, cart/checkout, order management, manual (bank-transfer) deposits and final payments recorded
by the superadmin, order chat, forms, private files, Support, notifications, Terms / Refund Policy pages.
Online card payments are Release 2 (`PAYMENTS_LIVE`), tracked in `payment-module.md`.

## Status: **Launched** (2026-12-05)

- Stages B, C, D1, E, G, H1 — all merged.
- `feature/customer-panel` -> `main` via PR #2 (https://github.com/fuad888/brightloop-website/pull/2), merge commit `60bad6a`.
- Migrations `0009`-`0014` applied to production D1 (`brightloop`) on 2026-12-05, ~10:28-10:30 UTC.
- Production secrets confirmed set: `CUSTOMER_DATA_KEY`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`.
- `CUSTOMER_LIVE` flipped `false` -> `true` via PR #3 (https://github.com/fuad888/brightloop-website/pull/3), merge commit `d69e2ef`. `PAYMENTS_LIVE` stays `"false"`.
- Rollback plan: `docs/customer-golive-checklist.md` section 6 (flip `CUSTOMER_LIVE` back to `"false"`, or Cloudflare dashboard deployment rollback, or D1 Time Travel to bookmark `2026-12-05T10:26:50Z` as a last resort).

## Gift codes and New Year wheel (2026-12-28)

- Released with `NEW_YEAR_LIVE="true"` (wheel closes itself after 10 January 2027); migrations 0018 and 0019.
- Codes: My gifts (`/account/gifts`), optional at checkout, superadmin `/admin/gifts`; no expiry. Gift definitions:
  `src/content/gifts.ts`; the logic: `src/customer/commerce/gifts.ts`.
- Spin count is not in the admin panel (D1: `ny_spins`). No Turnstile on the wheel; at most 40 claims a day.
- Not verified at release: real phone, delivery of the gift emails through Resend. Legal wording wants a lawyer's review.

## Deliberately deferred (owner decisions, not gaps)

- Staging environment (`docs/customer-golive-checklist.md` section 1) was not set up before launch - owner chose to launch Release 1 without it.

## Legal pages (updated 2026-12-23)

- Terms, Subscription Terms: payment is **bank transfer only** (no Paddle, no card wording); deposit is
  "at least 50%". Privacy additions: records kept five years (not confirmed against the official text, no
  automatic deletion in code — owner/lawyer to confirm), backups up to 30 days. `TERMS_VERSION` = 2026-12-23.
  Source: `docs/legal/*.md` -> `node scripts/gen-legal.mjs` -> `src/views/legal-docs.ts` (do not hand-edit).
- Known minor gap, not fixed: bare `/terms`, `/contact`, `/refund-policy` 404 without a locale prefix.

## Open / not yet verified

- End-to-end manual QA on production (register individual + company test accounts, full order -> deposit -> chat/forms -> final payment -> completed flow) is not done: blocked on the Cloudflare Turnstile widget on `/account/register`, which only a human in the browser can solve.
- Post-launch monitoring (`wrangler tail` for `customer error` / 1102 CPU-limit lines in the first few days) has not started.
- Section 7 open items from the checklist: accountant review of the 3-year retention period, who bears the Payriff/Creem fee (Release 2), CSP report endpoint (`csp_reports` table exists, endpoint not wired), disposable-domain blocklist refresh source (cron job is currently a no-op).
