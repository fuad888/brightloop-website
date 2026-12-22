-- Monthly technical-support subscriptions (design: docs/superpowers/specs/2026-12-07-monthly-support-subscription-design.md).
-- Each billing cycle is just another payment_requests row (kind='monthly'), so it goes through the exact same
-- targeted-allocation reconciliation path as Custom/Final invoices (commit 7046346 / a0fbf70) — nothing in
-- src/payments/ or the allocation logic changes. SQLite can't ALTER a CHECK constraint in place, so payment_requests
-- is rebuilt to add 'monthly' and a subscription_id column (same rebuild pattern as migrations/0015_payments_paddle.sql).
PRAGMA defer_foreign_keys = TRUE;

CREATE TABLE subscriptions (
  id              INTEGER PRIMARY KEY,
  public_no       TEXT NOT NULL UNIQUE,                 -- SUB-XXXXXX
  account_id      INTEGER NOT NULL REFERENCES customer_accounts(id),
  title           TEXT NOT NULL DEFAULT '',              -- carried onto every auto-generated invoice
  amount_cents    INTEGER NOT NULL CHECK (amount_cents > 0),
  currency        TEXT NOT NULL DEFAULT 'USD',
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  anchor_day      INTEGER NOT NULL CHECK (anchor_day BETWEEN 1 AND 31),
  next_due_at     INTEGER NOT NULL,
  reminder_count  INTEGER NOT NULL DEFAULT 0,
  created_by      INTEGER,                               -- admin users.id (no FK)
  created_at      INTEGER NOT NULL,
  paused_at       INTEGER
);
CREATE INDEX subscriptions_account ON subscriptions(account_id, created_at);
-- The cron cycle job scans active subscriptions whose next invoice is due.
CREATE INDEX subscriptions_due ON subscriptions(status, next_due_at);

-- Copy the rows aside first, then recreate payment_requests under its own name and copy them back. Re-inserting
-- under the real name lets SQLite see that payments / payment_reports rows have their parents again; the older
-- create-new + rename pattern leaves a deferred FK violation whenever child rows exist (staging failed on it).
CREATE TABLE payment_requests_old AS SELECT id, public_no, account_id, order_id, kind, title, note, amount_cents, currency, due_at, status, created_by, created_at, sent_at, viewed_at, paid_at FROM payment_requests;
DROP TABLE payment_requests;
CREATE TABLE payment_requests (
  id              INTEGER PRIMARY KEY,
  public_no       TEXT NOT NULL UNIQUE,
  account_id      INTEGER NOT NULL REFERENCES customer_accounts(id),
  order_id        INTEGER REFERENCES orders(id),
  subscription_id INTEGER REFERENCES subscriptions(id),
  kind            TEXT NOT NULL DEFAULT 'custom' CHECK (kind IN ('custom', 'final', 'monthly')),
  title           TEXT NOT NULL,
  note            TEXT NOT NULL DEFAULT '',
  amount_cents    INTEGER NOT NULL CHECK (amount_cents > 0),
  currency        TEXT NOT NULL DEFAULT 'USD',
  due_at          INTEGER,
  status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'viewed', 'paid', 'failed', 'expired', 'cancelled')),
  created_by      INTEGER,
  created_at      INTEGER NOT NULL,
  sent_at         INTEGER,
  viewed_at       INTEGER,
  paid_at         INTEGER
);
INSERT INTO payment_requests (id, public_no, account_id, order_id, kind, title, note, amount_cents, currency, due_at, status, created_by, created_at, sent_at, viewed_at, paid_at)
SELECT id, public_no, account_id, order_id, kind, title, note, amount_cents, currency, due_at, status, created_by, created_at, sent_at, viewed_at, paid_at FROM payment_requests_old;
DROP TABLE payment_requests_old;
CREATE INDEX payment_requests_account ON payment_requests(account_id, created_at);
-- At most one open final-payment request per order: a double click on "Request final payment" cannot create two.
CREATE UNIQUE INDEX payment_requests_one_open_final ON payment_requests(order_id) WHERE kind = 'final' AND status IN ('sent', 'viewed');
-- At most one open monthly invoice per subscription: the cron cycle job can never double-send on retry.
CREATE UNIQUE INDEX payment_requests_one_open_monthly ON payment_requests(subscription_id) WHERE kind = 'monthly' AND status IN ('sent', 'viewed');
