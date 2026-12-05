-- Customer module, stage C: in-app notifications, email retry queue, audit actor type.
-- Additive only. Timestamps are epoch milliseconds.

-- Who performed an audited action. Existing rows and every admin caller keep the default 'admin';
-- customer-side events use 'customer' (member / superadmin views of customer activity come in later stages).
ALTER TABLE audit_log ADD COLUMN actor_type TEXT NOT NULL DEFAULT 'admin';

-- In-app notification centre (system items only; order chats live in their own Messages area).
-- No free personal text is stored: `kind` selects a translated template (src/customer/notifications/kinds.ts)
-- and `params` is a small JSON object with the values it needs (order number, amount in cents, due date, ...).
-- The text is rendered in the customer's language at display time.
CREATE TABLE notifications (
  id          INTEGER PRIMARY KEY,
  public_id   TEXT NOT NULL UNIQUE,                -- random handle used in forms (never the sequential id)
  account_id  INTEGER NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL,                       -- e.g. 'account.password_changed'
  category    TEXT NOT NULL DEFAULT 'account' CHECK (category IN ('payment', 'support', 'order', 'account', 'news', 'receipt')),
  params      TEXT NOT NULL DEFAULT '{}',          -- JSON object
  link        TEXT NOT NULL DEFAULT '',            -- path under /account (or empty)
  dedupe_key  TEXT NOT NULL,                       -- the same event never creates two rows for one account
  read_at     INTEGER,
  created_at  INTEGER NOT NULL
);
CREATE UNIQUE INDEX notifications_dedupe ON notifications(account_id, dedupe_key);
CREATE INDEX notifications_account ON notifications(account_id, read_at, created_at);

-- Retry queue for NON-SECRET emails whose first send failed. Rows are deleted when the email is sent.
-- Emails that carry a secret (verification link/code, password-reset link) are NEVER queued: the secret would have to be
-- stored in plain text. If their single send fails, the customer uses "Resend" / "Forgot password" again.
-- After the last failed attempt the row is kept as status 'failed' with the address and parameters blanked.
CREATE TABLE email_outbox (
  id               INTEGER PRIMARY KEY,
  account_id       INTEGER,                        -- no foreign key on purpose; used to purge the queue on account deletion
  to_email         TEXT NOT NULL,
  template         TEXT NOT NULL,                  -- EmailKind (never a secret-bearing one)
  lang             TEXT NOT NULL CHECK (lang IN ('en', 'de', 'az')),
  origin           TEXT NOT NULL,                  -- site origin used to build links when the email is rendered
  params           TEXT NOT NULL DEFAULT '{}',     -- JSON: greeting name and flags only, never tokens or codes
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'failed')),
  attempts         INTEGER NOT NULL DEFAULT 0,
  next_attempt_at  INTEGER NOT NULL,
  last_error       TEXT NOT NULL DEFAULT '',       -- short code only: 'rejected' | 'network' | 'no_provider'
  dedupe_key       TEXT,
  created_at       INTEGER NOT NULL
);
CREATE INDEX email_outbox_due ON email_outbox(status, next_attempt_at);
CREATE INDEX email_outbox_account ON email_outbox(account_id);
CREATE UNIQUE INDEX email_outbox_dedupe ON email_outbox(dedupe_key) WHERE dedupe_key IS NOT NULL;
