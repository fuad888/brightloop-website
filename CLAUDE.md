@AGENTS.md

## Development workflow (owner-approved 2026-12-02)

1. **Branches (owner decision 2026-12-03):**
   - `plans/customer-and-payment-modules` — documentation only: both plans (customer panel + payments), prototype,
     legal drafts, audit. No code.
   - `feature/customer-panel` — all customer panel code (Release 1), stage by stage, one commit set per stage.
   - `feature/payments` — all payment module code (Release 2).
   - Plan/doc updates go to the plans branch first and are then merged into the feature branches.
2. **On the branch:** code → `/verify` → `security-reviewer` (+ code review) → report to the owner.
3. **Push the feature branch** only after the owner says "push" in the conversation. Never push to `main`.
4. **Migrations before merge** (Cloudflare Builds does not run them). Prepare the commands; the owner runs them:
   - staging: `npx wrangler d1 migrations apply brightloop-staging --env staging --remote`
   - production: `npx wrangler d1 migrations apply brightloop --remote`
   Migrations are additive, so applying them early never breaks the live site.
5. **Staging test:** the owner deploys with `npx wrangler deploy --env staging`; we test the stage there together.
6. **Pull Request** to `main` (from a feature branch, e.g. after a stage or a release is ready): created by Claude
   only when the owner asks; merged by the owner.
7. **Merge to `main` = automatic production deploy.** The module stays hidden behind its flag
   (`CUSTOMER_LIVE=false`, `PAYMENTS_LIVE=false`) until the whole release is ready; then the owner flips the flag.

## Project memory (read every session; update the Status sections after each stage)

@.claude/memory/customer-panel.md
@.claude/memory/payment-module.md
