-- Payment module (Release 2), stage P1: Paddle as the online provider (replaces the never-used
-- 'payriff' placeholder from migration 0011 — no code or data ever used that value).
-- SQLite can't ALTER a CHECK constraint in place, so payments is rebuilt: new table, copy, drop,
-- rename. defer_foreign_keys postpones the payment_allocations.payment_id / refunds.payment_id FK
-- checks to commit time, since they're briefly unsatisfied mid-rebuild.
PRAGMA defer_foreign_keys = TRUE;

CREATE TABLE payments_new (
  id                    INTEGER PRIMARY KEY,
  public_no             TEXT NOT NULL UNIQUE,
  account_id            INTEGER NOT NULL REFERENCES customer_accounts(id),
  provider              TEXT NOT NULL CHECK (provider IN ('manual', 'paddle')),
  method                TEXT NOT NULL DEFAULT '',
  status                TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('pending', 'processing', 'paid', 'failed', 'refunded', 'partially_refunded', 'cancelled')),
  amount_cents          INTEGER NOT NULL CHECK (amount_cents > 0),
  currency              TEXT NOT NULL DEFAULT 'USD',
  reference             TEXT NOT NULL DEFAULT '',
  received_at           INTEGER NOT NULL,
  payment_request_id    INTEGER REFERENCES payment_requests(id),
  report_id             INTEGER,
  receipt_no            TEXT UNIQUE,
  recorded_by_user_id   INTEGER,
  idempotency_key       TEXT UNIQUE,
  created_at            INTEGER NOT NULL,
  CHECK (provider <> 'manual' OR recorded_by_user_id IS NOT NULL)
);
INSERT INTO payments_new (
  id, public_no, account_id, provider, method, status, amount_cents, currency, reference, received_at,
  payment_request_id, report_id, receipt_no, recorded_by_user_id, idempotency_key, created_at
)
SELECT
  id, public_no, account_id, provider, method, status, amount_cents, currency, reference, received_at,
  payment_request_id, report_id, receipt_no, recorded_by_user_id, idempotency_key, created_at
FROM payments;
DROP TABLE payments;
ALTER TABLE payments_new RENAME TO payments;
CREATE INDEX payments_account ON payments(account_id, received_at);
CREATE UNIQUE INDEX payments_one_per_request ON payments(payment_request_id) WHERE payment_request_id IS NOT NULL AND status NOT IN ('failed', 'cancelled');

-- Webhook idempotency: the same (provider, provider_order_id, status) is acted on at most once, no matter how many
-- times Paddle retries or replays the notification (see payments/service.ts confirmPayment). payment_id is filled in
-- once the payment row exists; it stays NULL for a status that was seen but didn't result in a recorded payment
-- (e.g. a webhook for an unknown or not-yet-paid transaction).
CREATE TABLE payment_events (
  id                 INTEGER PRIMARY KEY,
  provider           TEXT NOT NULL,
  provider_order_id  TEXT NOT NULL,          -- Paddle transaction id (txn_...)
  status             TEXT NOT NULL,          -- provider status this event recorded (e.g. 'paid', 'completed')
  payment_id         INTEGER REFERENCES payments(id),
  created_at         INTEGER NOT NULL,
  UNIQUE (provider, provider_order_id, status)
);
CREATE INDEX payment_events_order ON payment_events(provider, provider_order_id);

-- Refund audit (superadmin only). One row per refund attempt; provider_refund_id is Paddle's adjustment id (adj_...).
CREATE TABLE refunds (
  id                   INTEGER PRIMARY KEY,
  payment_id           INTEGER NOT NULL REFERENCES payments(id),
  amount_cents         INTEGER NOT NULL CHECK (amount_cents > 0),
  currency             TEXT NOT NULL DEFAULT 'USD',
  reason               TEXT NOT NULL DEFAULT '',
  provider_refund_id   TEXT,
  status               TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_by         INTEGER NOT NULL,     -- admin users.id (superadmin), no FK
  created_at           INTEGER NOT NULL
);
CREATE INDEX refunds_payment ON refunds(payment_id);
