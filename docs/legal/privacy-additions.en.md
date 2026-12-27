<!--
DRAFT for legal review — additions to the existing Privacy Policy (src/views/legal.tsx).
The existing, legally checked text is NOT changed here; these sections are proposed additions, to be inserted
after "What we collect and why" once approved. Two existing sentences conflict with the customer module or the
current site and are flagged at the end. Placeholders: [ ... ].
-->

# Privacy Policy — proposed additions for customer accounts

## Customer accounts

If you open an account, we process:

- **Account data:** name, email, password (stored only as a one-way hash), account type (individual or company),
  language, and — for company accounts — company name, registration country, tax ID and contact person.
- **Contact and address data:** phone number and address. Tax ID, phone and address are stored encrypted.
- **Order data:** the services you order, prices, order status and history, messages in order chats and support
  tickets, forms you fill in, and files you upload.
- **Payment data:** payment amounts, dates, status, and (for bank transfers) the reference you or your bank
  provided. Once online card payments are added in a future release, this will also cover the payment provider's
  transaction ID and, if you save a card, the card brand, last four digits and expiry date; **we will never
  receive or store your full card number or security code**, which will be entered directly with that provider.
- **Security data:** login sessions, device/browser type, a hashed form of your IP address for rate limiting, and
  — if you enable it — your two-factor authentication settings.
- **Consents:** when and which version of our Terms, Refund Policy, Subscription Terms and this policy you accepted.

**Why (legal basis):** to create and run your account and perform your orders (contract), to keep the service
secure and prevent fraud (legitimate interest), and to keep accounting records (legal obligation).

## Gifts and promotional codes

If you claim a gift, with or without an account, we process your email address, business name, language, the gift
and its code, a random identifier for your device (kept in a cookie and in your browser's local storage) and a
hashed form of your IP address. We use them to send you the code, to link it to your account, to give it to you, and
to keep it to one gift per customer (contract and our legitimate interest in preventing abuse). We get an email
about each gift claimed and used.

Because gift codes have no expiry date, we keep the gift record until you ask us to delete your contact details. When
you delete your account, we delete the email address and business name from the record. We keep the code, its status
and the scrambled (hashed) identifiers, so that the same gift cannot be claimed a second time.

## Who else receives your data

- **Team members:** if you order a service offered by a BrightLoop team member, that team member sees your name,
  account type and everything in that order (chat, forms, files) — not your payment details or other orders.
- **Cloudflare** (hosting, database, file storage, bot protection).
- **Resend** (sending account and order emails).
- **Have I Been Pwned (Pwned Passwords):** when you set a password, we send only the first 5 characters of its
  hash to check whether it has appeared in known data breaches. Your password is never sent.
- **Cloudflare DNS:** we check that your email domain can receive email.

Deposits and final payments are currently paid by bank transfer and confirmed manually by a BrightLoop
administrator; no card-payment provider is involved yet. Once online card payments are added in a future
release, that provider will be added to this list.

Some of these providers process data outside your country, including in the United States, under appropriate
safeguards such as the EU Standard Contractual Clauses. Account and payment pages load **no** analytics or
advertising scripts.

## How long we keep account data

We keep your account data until you delete your account. You can do that in your account settings at any time.
When you delete it, we delete or anonymise your profile, messages, forms and files. We keep the minimum records
required by tax and accounting law (amounts, dates, invoice numbers, payment provider references) for
five years, or longer where the law requires it, and then delete them. Deleted data can remain in our database's backup/recovery window for
up to 30 days before it is permanently removed.

## Emails we send

We send emails needed for your account and orders (welcome and setup guide, verification, password reset, order,
payment and subscription messages, new chat messages). We do not send marketing emails without your consent.

## Your rights

You can access, correct, export or delete your data, object to processing, and withdraw consents at any time.
Write to office@brightloop.live or use Support in your account. You can also complain to your data protection
authority.

---

## Conflicts found in the current Privacy Policy / Impressum

_Items 1 and 3 were actually applied in `src/views/legal.tsx` on 2026-12-05 (EN/DE/AZ) — an earlier note here claimed they were done on 2026-12-02, but the live text still had the original wording until now. Item 2 is covered by the additions above._

1. Privacy, "What we don't do": "we don't use advertising trackers" — but the same policy says Meta Pixel and Google
   Analytics turn on after consent. This sentence should be corrected (for example "we don't use advertising
   trackers without your consent").
2. Privacy, "How long we keep it" covers only contact-form inquiries; it needs the account rules above.
3. Impressum, "Liability for content": "a project is agreed only in a written offer" — fixed-price packages can now
   be ordered directly from the cart. Suggested wording: "…a project is agreed in a written offer or by an order
   placed in your customer account under our Terms of Service."
