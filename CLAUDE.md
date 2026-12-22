## Current state (updated 2026-12-08)

Both planned releases are built and merged into `main`. The branch/plan structure below (section
"Release history") is how they got built; for anything new, work directly off `main` in a disposable
worktree (see `superpowers:using-git-worktrees`) and follow the workflow rules in the next section.

- **Customer panel** (`/account/*`): `CUSTOMER_LIVE=true` in production. Accounts, cart/checkout, order
  management, manual (bank-transfer) deposits/final payments recorded by the superadmin, order chat,
  forms, private files, Support, notifications. Details: `.claude/memory/customer-panel.md`.
- **Online card payments** (Release 2): code is merged and live-wired for Paddle, but
  `PAYMENTS_LIVE=false` in production — **Paddle rejected the account** ("Get verified" review,
  2026-12-08): BrightLoop's business categories (IT/software development, consulting, marketing
  services) are outside Paddle's Acceptable Use Policy for a Merchant of Record, so Paddle checkout
  cannot process real charges regardless of the flag. Bank-transfer/manual payment (customer panel) is
  unaffected and is the only way customers can currently pay. A replacement provider is being evaluated
  — see `.claude/memory/payment-module.md` before touching anything payments-related.
- **Legal docs** (`docs/legal/*.md`, per language en/de/az: `terms-of-service`, `refund-policy`,
  `subscription-terms`, `privacy-additions`): source of truth is the markdown files; run
  `node scripts/gen-legal.mjs` after editing them to regenerate `src/views/legal-docs.ts`. **Never
  hand-edit `legal-docs.ts`.** Content must match actual app behavior (payment methods, reminder/pause
  timing in `src/customer/commerce/subscriptions.ts`, etc.) — check the code, don't assume the docs are
  still accurate when something changes.

- **Palleto integration** (2026-12-22, plan: `palleto-inteqrasiya.txt`): merged to `main`, **hidden behind
  `PRODUCTS_LIVE=false`** (card, footer link + email, 3D planets, SoftwareApplication JSON-LD). Migration
  `0017_service_kind` applied to production; the Palleto row (`services.slug='palleto'`, `kind='product'`) exists in
  production and is invisible until the flag is `true`. Products are kept out of `Content.services`
  (`Content.products`) so chat, contact form, sitemap and `/services/<slug>` never see them. To launch: make
  sure palleto.guru is up, set `PRODUCTS_LIVE` to `"true"` in `wrangler.jsonc`, push. Mobile now gets "3D-lite"
  (`loaderBootstrap.js` full/lite/off). About chips and the "Warehouse Management System" project (id 1) were
  renamed to Palleto in the DB. Known: staging DB is stuck before migration 0016 (FK error when applying it),
  so staging could not be used to QA this; local + production-with-flag-off were checked instead.

## Workflow (owner-approved 2026-12-02, in effect since both releases launched)

1. Use a disposable git worktree off `origin/main` for any change (the shared primary checkout tends to
   sit on a stale branch with lots of unrelated untracked files — never assume it's on `main`).
2. On the branch/worktree: code -> `/verify` -> `security-reviewer` (+ code review) -> report to the
   owner.
3. **Push to `main` only after the owner explicitly says so in the conversation** (e.g. "push", "elave
   push et"). A prior approval does not cover a later, unrelated change.
4. **Migrations before merge** (Cloudflare Builds does not run them). Prepare the commands; the owner
   runs them, or says to run them:
   - staging: `npx wrangler d1 migrations apply brightloop-staging --env staging --remote`
   - production: `npx wrangler d1 migrations apply brightloop --remote`
   Migrations are additive, so applying them early never breaks the live site.
5. **Merge/push to `main` triggers production deploy** (Cloudflare Workers Builds is wired to the repo).
   Run `npx wrangler deploy` yourself right after pushing if you need the deploy confirmed immediately
   rather than waiting on Builds. New features still ship behind a flag
   (`CUSTOMER_LIVE`, `PAYMENTS_LIVE`, ...) until the owner says to flip it.
6. Pull Requests are created by Claude only when the owner asks, and merged by the owner — unless the
   owner has explicitly said to skip the PR and push straight to `main` for a given change.

## Project memory (read every session; update the Status sections after each stage)

@.claude/memory/customer-panel.md
@.claude/memory/payment-module.md
