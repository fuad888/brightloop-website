-- Customer module, stage D1: package-to-service links, cart, orders (with snapshots), payments, payment requests,
-- customer payment reports, admin notifications.
-- Additive only. services / prices / users / sessions are NOT changed and receive no foreign keys from the order data:
-- an order keeps its own snapshot, so later catalogue edits (or deletions) never alter it.
-- Money is stored in integer cents; every amount has an explicit currency ('USD' today, see plan section 6.6).
-- All timestamps are epoch milliseconds. Receipt numbers need migration 0012 (receipt_counters).

-- Packages belong to zero or more services (owner decision "variant b"): the service page lists them as chips with an
-- "add to cart" button. A package with no link is shown on the Pricing page only.
CREATE TABLE service_prices (
  service_id  INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  price_id    INTEGER NOT NULL REFERENCES prices(id) ON DELETE CASCADE,
  sort        INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (service_id, price_id)
);
CREATE INDEX service_prices_price ON service_prices(price_id);

-- A cart belongs either to an account or to an anonymous browser (cookie __Host-bl_cart; only its SHA-256 is stored).
-- One line per package (cart_items.UNIQUE): no quantities. price_id is a plain reference, re-read on every view.
CREATE TABLE carts (
  id          INTEGER PRIMARY KEY,
  account_id  INTEGER UNIQUE REFERENCES customer_accounts(id) ON DELETE CASCADE,
  token_hash  TEXT UNIQUE,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  CHECK ((account_id IS NOT NULL) <> (token_hash IS NOT NULL))
);
CREATE INDEX carts_updated ON carts(updated_at);

CREATE TABLE cart_items (
  id          INTEGER PRIMARY KEY,
  cart_id     INTEGER NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  price_id    INTEGER NOT NULL,
  created_at  INTEGER NOT NULL,
  UNIQUE (cart_id, price_id)
);

-- One order per seller and checkout. seller_user_id = the member (admin users.id) who sells the package; NULL = BrightLoop
-- itself. No foreign key on purpose (see top). paid_cents is maintained only by the payment code, inside the same batch
-- that writes the payment; the CHECK makes an over-payment impossible (the whole batch is rolled back).
CREATE TABLE orders (
  id                  INTEGER PRIMARY KEY,
  public_no           TEXT NOT NULL UNIQUE,                    -- ORD-XXXXXX, random: the only id used in URLs
  account_id          INTEGER NOT NULL REFERENCES customer_accounts(id),
  seller_user_id      INTEGER,
  seller_name         TEXT NOT NULL DEFAULT 'BrightLoop',      -- snapshot
  status              TEXT NOT NULL DEFAULT 'pending_payment'
                      CHECK (status IN ('pending_payment', 'information_required', 'confirmed', 'in_progress', 'revision', 'client_review', 'final_payment_due', 'completed', 'cancelled')),
  currency            TEXT NOT NULL DEFAULT 'USD',
  total_cents         INTEGER NOT NULL CHECK (total_cents > 0),
  deposit_cents       INTEGER NOT NULL CHECK (deposit_cents >= 0),   -- minimum due at order (50%, rounded down)
  balance_cents       INTEGER NOT NULL CHECK (balance_cents >= 0),   -- total - deposit
  paid_cents          INTEGER NOT NULL DEFAULT 0 CHECK (paid_cents >= 0 AND paid_cents <= total_cents),
  intended_cents      INTEGER NOT NULL DEFAULT 0,                    -- what the customer chose to pay up front (informational)
  start_now           INTEGER NOT NULL DEFAULT 0,                    -- optional "start immediately" consent given at checkout
  checkout_ref        TEXT NOT NULL,                                 -- shared by the orders of one checkout
  idempotency_key     TEXT NOT NULL UNIQUE,                          -- a double submit can never create a second order
  deposit_paid_at     INTEGER,
  final_requested_at  INTEGER,
  final_due_at        INTEGER,
  completed_at        INTEGER,
  cancelled_at        INTEGER,
  cancel_reason       TEXT NOT NULL DEFAULT '',                      -- 'unpaid_14_days' | 'customer' | 'admin'
  reminder_sent_at    INTEGER,                                       -- the "cancelled in 3 days" reminder (once)
  created_at          INTEGER NOT NULL,
  updated_at          INTEGER NOT NULL
);
CREATE INDEX orders_account ON orders(account_id, created_at);
CREATE INDEX orders_seller ON orders(seller_user_id, created_at);
CREATE INDEX orders_status ON orders(status, created_at);
CREATE INDEX orders_checkout ON orders(checkout_ref);

-- Snapshot of what was bought. Texts are kept in all three languages as JSON {"en","de","az"}.
CREATE TABLE order_items (
  id            INTEGER PRIMARY KEY,
  order_id      INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  price_id      INTEGER,                                   -- reference only, no foreign key
  service_id    INTEGER,
  svc_names     TEXT NOT NULL DEFAULT '{}',                -- service title (first linked service), may be empty
  pkg_names     TEXT NOT NULL DEFAULT '{}',                -- package name
  descs         TEXT NOT NULL DEFAULT '{}',                -- package description
  amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0),
  currency      TEXT NOT NULL DEFAULT 'USD',
  snapshot_at   INTEGER NOT NULL
);
CREATE INDEX order_items_order ON order_items(order_id);

CREATE TABLE order_status_history (
  id           INTEGER PRIMARY KEY,
  order_id     INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status       TEXT NOT NULL,
  actor_type   TEXT NOT NULL CHECK (actor_type IN ('customer', 'seller', 'admin', 'system')),
  actor_label  TEXT NOT NULL DEFAULT '',                   -- e.g. 'checkout', 'deposit recorded', never an email address
  created_at   INTEGER NOT NULL
);
CREATE INDEX order_status_history_order ON order_status_history(order_id, created_at);

-- One-off payment requests (superadmin only) and automatic final-payment requests.
CREATE TABLE payment_requests (
  id            INTEGER PRIMARY KEY,
  public_no     TEXT NOT NULL UNIQUE,                      -- REQ-XXXXXX
  account_id    INTEGER NOT NULL REFERENCES customer_accounts(id),
  order_id      INTEGER REFERENCES orders(id),
  kind          TEXT NOT NULL DEFAULT 'custom' CHECK (kind IN ('custom', 'final')),
  title         TEXT NOT NULL,
  note          TEXT NOT NULL DEFAULT '',
  amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0),
  currency      TEXT NOT NULL DEFAULT 'USD',
  due_at        INTEGER,
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'viewed', 'paid', 'failed', 'expired', 'cancelled')),
  created_by    INTEGER,                                   -- admin users.id (no FK)
  created_at    INTEGER NOT NULL,
  sent_at       INTEGER,
  viewed_at     INTEGER,
  paid_at       INTEGER
);
CREATE INDEX payment_requests_account ON payment_requests(account_id, created_at);
-- At most one open final-payment request per order: a double click on "Request final payment" cannot create two.
CREATE UNIQUE INDEX payment_requests_one_open_final ON payment_requests(order_id) WHERE kind = 'final' AND status IN ('sent', 'viewed');

-- Real money received. provider 'manual' = recorded by the superadmin (never by a member, never from a browser redirect);
-- 'payriff' arrives with the payments module. receipt_no comes from receipt_counters (migration 0012).
CREATE TABLE payments (
  id                    INTEGER PRIMARY KEY,
  public_no             TEXT NOT NULL UNIQUE,              -- PAY-XXXXXX
  account_id            INTEGER NOT NULL REFERENCES customer_accounts(id),
  provider              TEXT NOT NULL CHECK (provider IN ('manual', 'payriff')),
  method                TEXT NOT NULL DEFAULT '',          -- bank_transfer | payriff_link | cash | other
  status                TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('pending', 'processing', 'paid', 'failed', 'refunded', 'partially_refunded', 'cancelled')),
  amount_cents          INTEGER NOT NULL CHECK (amount_cents > 0),
  currency              TEXT NOT NULL DEFAULT 'USD',
  reference             TEXT NOT NULL DEFAULT '',
  received_at           INTEGER NOT NULL,
  payment_request_id    INTEGER REFERENCES payment_requests(id),
  report_id             INTEGER,                           -- the customer report this payment confirmed, if any
  receipt_no            TEXT UNIQUE,
  recorded_by_user_id   INTEGER,                           -- admin users.id (superadmin) for provider 'manual'
  idempotency_key       TEXT UNIQUE,                       -- a double-clicked "Record payment" form can never record twice
  created_at            INTEGER NOT NULL,
  CHECK (provider <> 'manual' OR recorded_by_user_id IS NOT NULL)
);
CREATE INDEX payments_account ON payments(account_id, received_at);
-- A payment request is paid by at most one (live) payment: recording it twice is impossible, even with two different form keys.
CREATE UNIQUE INDEX payments_one_per_request ON payments(payment_request_id) WHERE payment_request_id IS NOT NULL AND status NOT IN ('failed', 'cancelled');

-- How a payment is split over orders (oldest order first, each up to what it still owes).
CREATE TABLE payment_allocations (
  id            INTEGER PRIMARY KEY,
  payment_id    INTEGER NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  order_id      INTEGER NOT NULL REFERENCES orders(id),
  amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0),
  kind          TEXT NOT NULL CHECK (kind IN ('deposit', 'final')),
  created_at    INTEGER NOT NULL
);
CREATE INDEX payment_allocations_payment ON payment_allocations(payment_id);
CREATE INDEX payment_allocations_order ON payment_allocations(order_id);

-- "I have paid" pressed by the customer. This is only a SIGNAL for the superadmin: nothing is paid until the superadmin
-- records a payment. It is not money, so it lives apart from `payments`.
CREATE TABLE payment_reports (
  id                  INTEGER PRIMARY KEY,
  public_no           TEXT NOT NULL UNIQUE,                -- RPT-XXXXXX
  account_id          INTEGER NOT NULL REFERENCES customer_accounts(id),
  order_id            INTEGER REFERENCES orders(id),
  payment_request_id  INTEGER REFERENCES payment_requests(id),
  amount_cents        INTEGER NOT NULL CHECK (amount_cents > 0),
  currency            TEXT NOT NULL DEFAULT 'USD',
  reference           TEXT NOT NULL DEFAULT '',
  status              TEXT NOT NULL DEFAULT 'reported' CHECK (status IN ('reported', 'confirmed', 'rejected')),
  reject_reason       TEXT NOT NULL DEFAULT '',
  payment_id          INTEGER REFERENCES payments(id),
  reminded_at         INTEGER,                             -- the repeat reminder to the superadmin (once)
  created_at          INTEGER NOT NULL,
  resolved_at         INTEGER,
  resolved_by         INTEGER
);
CREATE INDEX payment_reports_account ON payment_reports(account_id, created_at);
CREATE INDEX payment_reports_open ON payment_reports(status, created_at);
-- One open report per order deposit and per payment request (a double submit cannot create two).
CREATE UNIQUE INDEX payment_reports_one_open_order ON payment_reports(order_id) WHERE status = 'reported' AND payment_request_id IS NULL;
CREATE UNIQUE INDEX payment_reports_one_open_request ON payment_reports(payment_request_id) WHERE status = 'reported' AND payment_request_id IS NOT NULL;

-- Bell + list for the superadmin (English only). `kind` selects the template, `params` is small JSON; no message text.
-- params carry the customer's account public_no (`acct`) and order numbers only: names / VÖEN are resolved when the list is
-- rendered, so deleting an account leaves no personal data here.
CREATE TABLE admin_notifications (
  id          INTEGER PRIMARY KEY,
  kind        TEXT NOT NULL,
  params      TEXT NOT NULL DEFAULT '{}',
  link        TEXT NOT NULL DEFAULT '',                    -- path under /admin
  dedupe_key  TEXT NOT NULL UNIQUE,
  read_at     INTEGER,
  created_at  INTEGER NOT NULL
);
CREATE INDEX admin_notifications_unread ON admin_notifications(read_at, created_at);
