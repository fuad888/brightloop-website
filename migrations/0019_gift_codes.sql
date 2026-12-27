-- Gift / voucher codes (src/customer/commerce/gifts.ts). Generic: `campaign` tells promotions apart.
-- Additive. Codes do not expire; they are kept so they can be matched whenever the customer uses them.
CREATE TABLE gift_codes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT NOT NULL UNIQUE,           -- GIFT-XXXX-XXXX
  gift        TEXT NOT NULL,                  -- id in src/content/gifts.ts
  campaign    TEXT NOT NULL,
  email       TEXT NOT NULL,
  email_key   TEXT NOT NULL,                  -- normalised form used to find a second claim
  business    TEXT NOT NULL DEFAULT '',
  language    TEXT NOT NULL,
  account_id  INTEGER REFERENCES customer_accounts(id),
  device_hash TEXT NOT NULL DEFAULT '',
  ip_hash     TEXT NOT NULL DEFAULT '',       -- only flags repeated claims, never blocks
  created_at  INTEGER NOT NULL,
  revoked_at  INTEGER
);
CREATE UNIQUE INDEX gift_codes_email ON gift_codes(campaign, email_key);
CREATE UNIQUE INDEX gift_codes_device ON gift_codes(campaign, device_hash) WHERE device_hash <> '';
CREATE UNIQUE INDEX gift_codes_account ON gift_codes(campaign, account_id) WHERE account_id IS NOT NULL;
CREATE INDEX gift_codes_owner ON gift_codes(account_id);
CREATE INDEX gift_codes_ip ON gift_codes(campaign, ip_hash);

-- One row per use of a code: an order (discount or benefit) or a support request (free service).
CREATE TABLE gift_uses (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  code_id        INTEGER NOT NULL REFERENCES gift_codes(id),
  order_id       INTEGER REFERENCES orders(id),
  ticket_no      TEXT NOT NULL DEFAULT '',
  discount_cents INTEGER NOT NULL DEFAULT 0 CHECK (discount_cents >= 0),
  created_at     INTEGER NOT NULL,
  released_at    INTEGER,                     -- the order was cancelled with nothing paid
  fulfilled_at   INTEGER                      -- marked done by the superadmin
);
CREATE UNIQUE INDEX gift_uses_live ON gift_uses(code_id) WHERE released_at IS NULL;
CREATE UNIQUE INDEX gift_uses_order ON gift_uses(order_id) WHERE order_id IS NOT NULL;
