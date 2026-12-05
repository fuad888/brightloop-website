# Payment module (Release 2) - status

Online card payments, replacing the earlier Payriff-based plan with Creem as the provider
(per a later owner decision). Module boundary: `src/payments/api.ts` is the only cross-module
import surface; `PaymentEvents` is the callback set for reverse communication into the customer panel.

## Status: **Paused** (explicitly, by the owner)

- `feature/payments` branch exists but has zero commits ahead of `main` - no code written yet.
- `docs/plans/payment-module-plan.md` (on `plans/customer-and-payment-modules`) still describes the
  original Payriff-based plan; it has not been rewritten for Creem yet.
- Two earlier attempts to start a dedicated session for this (session name `payments-creem`) did not
  produce usable work: the first failed to start (0 messages, never ran), the second was started by the
  owner but deleted before finishing.
- The owner then explicitly said to set this aside until a separate task is given for it
  ("heleki payment modelini bir kenara qoyaq baska task verecem").

## Do not resume without the owner explicitly asking again

When resumed, the first step is rewriting `docs/plans/payment-module-plan.md` for Creem (replacing every
Payriff-specific section: webhook shape, `/pay/return` endpoint, CBAR/currency handling, API credentials),
then implementing `src/payments/` on `feature/payments` only. `PAYMENTS_LIVE` stays `"false"` in production
until this release is actually ready to launch.
