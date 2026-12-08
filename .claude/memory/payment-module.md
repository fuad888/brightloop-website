# Payment module (Release 2) — status

Online card payments. Module boundary: `src/payments/api.ts` is the only cross-module import surface;
`PaymentEvents` is the callback set for reverse communication into the customer panel.
`PAYMENT_PROVIDER`/`PADDLE_ENV` in `wrangler.jsonc` make the provider swappable in principle, but only
one provider (`src/payments/providers/paddle.ts`) is actually implemented.

## Status: **Built, merged, briefly live, now reverted — blocked on provider choice** (2026-12-08)

- Earlier plan history (now superseded, keep for context only): originally scoped against Payriff
  (`docs/plans/payment-module-plan.md` still describes that design and has not been rewritten), then the
  owner considered switching to Creem, then paused the whole module. **What actually got built and
  shipped was neither** — the owner resumed the task and it was implemented against **Paddle** as a
  non-catalog, inline-transaction Merchant of Record (Paddle Checkout overlay on `/pay/:token`, webhook
  at `/webhooks/payments/paddle`), not Payriff or Creem.
- `feature/payments` -> `main` via PR #5 (squash merge, commit `c18b987`). Includes subscriptions
  (monthly invoicing, manual pay-same-as-order, no saved card/auto-charge) and a manual-payment
  reconciliation hotfix (`db80d72`, PR #4).
- `PAYMENTS_LIVE` flipped `"true"` on 2026-12-08 (commit `b59cba4`) after live Paddle API
  key/webhook secret/client token were set as production secrets. Confirmed working at the flag level
  (webhook endpoint went 404 -> 401, i.e. module on, signature-gated).
- **Same day, Paddle rejected the account's "Get verified" review**: BrightLoop's business categories
  (IT/software development services, consulting/advisory services, marketing services) are outside
  Paddle's Acceptable Use Policy for a Merchant of Record. This is a categorical policy rejection, not a
  fixable settings/content issue — Paddle checkout cannot process real charges for this account no
  matter what's configured. An appeal form exists (https://paddlecom.typeform.com/to/JoZWDRnY) but has
  not been used.
- `PAYMENTS_LIVE` reverted to `"false"` the same day (commit `c16f50c`). `PAYMENT_PROVIDER`/`PADDLE_ENV`
  left as `"paddle"`/`"production"` in config — inert while `PAYMENTS_LIVE` is false, not yet worth
  changing until a replacement is chosen. Bank-transfer/manual payment (customer panel, Release 1) is
  completely unaffected and remains the only live way to pay.

## Why a generic Merchant-of-Record won't work here

Checked during the 2026-12-08 incident: MoR platforms built for digital-goods/SaaS (Paddle, and per
their own published policies also Dodo Payments, and likely FastSpring) structurally exclude
project-based agency work — "done-for-you consulting", "custom development", "freelancing" are called
out as unsupported in Dodo's policy, and Paddle's AUP groups IT/software-dev and consulting the same
way. Don't re-propose another global MoR without first checking its AUP against "IT services /
custom software development / consulting" explicitly — assume rejection until confirmed otherwise.

## Provider search — in progress, not decided

The structurally correct fit is a direct card-acquiring gateway (BrightLoop already does its own
invoicing/tax — it never needed a MoR), not another MoR:

- **Payriff** (docs.payriff.com) — AZ-licensed internet-acquiring provider (listed in CBAR's e-money
  institution registry), referenced repeatedly in old draft legal text as the original intended
  provider before the Paddle detour. Docs claim `currencyType: AZN/USD/EUR` support, **but the owner
  says Payriff does not actually accept USD** in practice (2026-12-08) — unclear if that's a
  merchant-account/settlement restriction vs. the documented API field; not yet resolved with Payriff
  directly.
- **Unibank** — owner is contacting them directly (as of 2026-12-08) to ask about terms (USD/foreign-card
  support, fees, onboarding requirements). **Wait for the owner to report back before doing anything
  payments-related.**
- Stripe is not a real option — no standalone Stripe Payments support for Azerbaijan-based merchants
  (only Connect/payout-related products list AZ).
- Bank-run gateways (Kapital Bank ePOS, ABB Bank e-ticarət) are a fallback if Unibank doesn't pan out.

## Do not resume implementation without the owner explicitly asking again

When a provider is chosen: write a new `src/payments/providers/<provider>.ts` alongside (or replacing)
`paddle.ts` behind the existing `PAYMENT_PROVIDER` switch, update `docs/plans/payment-module-plan.md`
(still describes the old Payriff-only design) to match, and keep `PAYMENTS_LIVE` `"false"` in production
until it's actually tested end-to-end with a real transaction on the new provider.
