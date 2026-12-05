-- Customer module, stage D1: receipt numbering and the finance tables that later stages fill.
-- Additive only. Timestamps are epoch milliseconds, money is integer cents.

-- Gap-free receipt numbers BL-<year>-<6 digits>, one counter per calendar year. A payment takes its number in the SAME
-- db.batch() that inserts it (increment + read in one transaction), so numbers are sequential and never repeated.
CREATE TABLE receipt_counters (
  year     INTEGER PRIMARY KEY,
  last_no  INTEGER NOT NULL DEFAULT 0
);

-- Daily exchange rates for "show USD, charge AZN" (plan section 6.6, variant 2). Created now, used by the payments module.
CREATE TABLE fx_rates (
  id          INTEGER PRIMARY KEY,
  base        TEXT NOT NULL DEFAULT 'USD',
  quote       TEXT NOT NULL DEFAULT 'AZN',
  rate        REAL NOT NULL CHECK (rate > 0),
  rate_date   TEXT NOT NULL,                               -- YYYY-MM-DD (CBAR date)
  source      TEXT NOT NULL DEFAULT 'cbar',
  created_at  INTEGER NOT NULL,
  UNIQUE (base, quote, rate_date)
);

-- What BrightLoop pays out to a member for their orders (manual bank transfers, recorded with a reference). Commission is
-- 0% by owner decision; the report screens arrive in stage E.
CREATE TABLE member_payouts (
  id               INTEGER PRIMARY KEY,
  seller_user_id   INTEGER NOT NULL,                       -- admin users.id (no FK)
  amount_cents     INTEGER NOT NULL CHECK (amount_cents > 0),
  currency         TEXT NOT NULL DEFAULT 'USD',
  reference        TEXT NOT NULL DEFAULT '',
  paid_at          INTEGER NOT NULL,
  recorded_by      INTEGER NOT NULL,
  created_at       INTEGER NOT NULL
);
CREATE INDEX member_payouts_seller ON member_payouts(seller_user_id, paid_at);

-- Commission per seller (percent in basis points). Default 0 = no commission.
CREATE TABLE member_commission (
  seller_user_id  INTEGER PRIMARY KEY,
  basis_points    INTEGER NOT NULL DEFAULT 0 CHECK (basis_points >= 0 AND basis_points <= 10000),
  updated_at      INTEGER NOT NULL
);
