-- Customer module, stage E: order management (cancellation and refunds, handover, member payouts per order).
-- Additive only: two columns on orders, one on member_payouts, three new tables. Nothing existing is rebuilt.
-- All timestamps are epoch milliseconds, money is integer cents.

-- The customer asked to cancel after the deposit was paid: the order stays as it is until the superadmin records the agreed
-- refund (or rejects the request). cancel_request_reason is typed by the customer, so account deletion clears it.
ALTER TABLE orders ADD COLUMN cancel_requested_at INTEGER;
ALTER TABLE orders ADD COLUMN cancel_request_reason TEXT NOT NULL DEFAULT '';
-- When a member is deactivated their open orders move to the superadmin (seller_user_id becomes NULL). The member's payout
-- entitlement for money already collected stays with them through this column.
ALTER TABLE orders ADD COLUMN origin_seller_user_id INTEGER;
-- When that happened. Payments recorded after this moment belong to the new seller (the superadmin), not to the former member.
ALTER TABLE orders ADD COLUMN seller_changed_at INTEGER;

-- Refund proposals. Until the chat exists (stage G) the proposal is shown as a card on the order page; the chat will render the
-- same row as a message. "I agree" is stored as evidence (agreed_at + a keyed hash of the IP). The amount of an agreed
-- proposal can never be changed: a different amount needs a new proposal, which withdraws the old one.
CREATE TABLE order_refunds (
  id                   INTEGER PRIMARY KEY,
  order_id             INTEGER NOT NULL REFERENCES orders(id),
  proposed_by_user_id  INTEGER NOT NULL,                   -- admin users.id of the seller or the superadmin (no FK)
  amount_cents         INTEGER NOT NULL CHECK (amount_cents > 0),
  reason               TEXT NOT NULL DEFAULT '',           -- short text for the customer, written by the seller
  status               TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'discussing', 'agreed', 'recorded', 'withdrawn')),
  created_at           INTEGER NOT NULL,
  discussing_at        INTEGER,
  agreed_at            INTEGER,
  agreed_ip_hash       TEXT NOT NULL DEFAULT '',
  recorded_at          INTEGER,
  recorded_by          INTEGER,
  reference            TEXT NOT NULL DEFAULT '',           -- reference of the manual transfer back to the customer
  record_note          TEXT NOT NULL DEFAULT ''
);
CREATE INDEX order_refunds_order ON order_refunds(order_id, created_at);
-- One live proposal per order: a double click cannot post two, a new proposal must withdraw the old one in the same batch.
CREATE UNIQUE INDEX order_refunds_one_live ON order_refunds(order_id) WHERE status IN ('proposed', 'discussing', 'agreed');

-- Handover of the delivered work (full ownership after full payment). The seller adds a link by hand; the system tracks steps.
CREATE TABLE order_handover (
  order_id            INTEGER PRIMARY KEY REFERENCES orders(id),
  link                TEXT NOT NULL,                       -- https link entered by the seller (can carry a secret: never emailed through the retry queue)
  sent_at             INTEGER NOT NULL,                    -- first send
  last_sent_at        INTEGER NOT NULL,
  send_count          INTEGER NOT NULL DEFAULT 1,
  created_by_user_id  INTEGER NOT NULL,
  confirmed_at        INTEGER,                             -- customer pressed "Confirm I have access"
  confirmed_ip_hash   TEXT NOT NULL DEFAULT '',
  removed_at          INTEGER,                             -- superadmin deleted BrightLoop's managing user
  removed_by_user_id  INTEGER,
  reminder_sent_at    INTEGER,                             -- 7-day reminder to the customer (once)
  alerted_at          INTEGER                              -- 30-day notification to the superadmin (once)
);
CREATE INDEX order_handover_open ON order_handover(confirmed_at, sent_at);

-- Every send (first and re-sends) is logged.
CREATE TABLE order_handover_sends (
  id          INTEGER PRIMARY KEY,
  order_id    INTEGER NOT NULL REFERENCES orders(id),
  sent_at     INTEGER NOT NULL,
  by_user_id  INTEGER NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('first', 'resend', 'reminder'))
);
CREATE INDEX order_handover_sends_order ON order_handover_sends(order_id, sent_at);

-- A payout is recorded per order (the member report lists orders): the column is nullable so older rows stay valid.
ALTER TABLE member_payouts ADD COLUMN order_id INTEGER;
CREATE INDEX member_payouts_order ON member_payouts(order_id);
