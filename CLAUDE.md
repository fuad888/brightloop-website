@AGENTS.md

## Development workflow (owner-approved 2026-12-02)

1. **One stage = one branch = one PR.** Branch from `main`: `feature/customer-<stage>` (e.g. `feature/customer-auth`)
   or `feature/payments-<stage>`. Tooling/docs: `chore/...`.
2. **On the branch:** code → `/verify` → `security-reviewer` (+ code review) → report to the owner.
3. **Push the feature branch** only after the owner says "push" in the conversation. Never push to `main`.
4. **Migrations before merge** (Cloudflare Builds does not run them). Prepare the commands; the owner runs them:
   - staging: `npx wrangler d1 migrations apply brightloop-staging --env staging --remote`
   - production: `npx wrangler d1 migrations apply brightloop --remote`
   Migrations are additive, so applying them early never breaks the live site.
5. **Staging test:** the owner deploys with `npx wrangler deploy --env staging`; we test the stage there together.
6. **Pull Request** to `main`: created by Claude only when the owner asks; merged by the owner.
7. **Merge to `main` = automatic production deploy.** The module stays hidden behind its flag
   (`CUSTOMER_LIVE=false`, `PAYMENTS_LIVE=false`) until the whole release is ready; then the owner flips the flag.

## Project memory (read every session; update the Status sections after each stage)

@.claude/memory/customer-panel.md
@.claude/memory/payment-module.md
