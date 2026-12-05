-- Customer module, stage B: accounts, profiles, sessions, tokens, 2FA, consents, disposable-email blocklist.
-- Additive only. Nothing here touches users/sessions (admin) or the services/prices catalogue.
-- All timestamps are epoch milliseconds. The customer module lives under src/customer/.

-- One row per customer login (one login per account, individual or company). The row is kept after
-- "delete account" (personal data is blanked, email anonymised) so financial records keep a valid reference.
CREATE TABLE customer_accounts (
  id                  INTEGER PRIMARY KEY,
  public_no           TEXT NOT NULL UNIQUE,                       -- random id for URLs/support, never sequential
  email               TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash       TEXT NOT NULL DEFAULT '',
  password_salt       TEXT NOT NULL DEFAULT '',
  password_iter       INTEGER NOT NULL DEFAULT 0,
  account_type        TEXT NOT NULL DEFAULT 'individual' CHECK (account_type IN ('individual', 'company')),
  lang                TEXT NOT NULL DEFAULT 'en' CHECK (lang IN ('en', 'de', 'az')),
  status              TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deleted')),
  email_verified_at   INTEGER,
  failed_attempts     INTEGER NOT NULL DEFAULT 0,
  first_failed_at     INTEGER,                                    -- start of the current failure window (resets after 15 min)
  locked_until        INTEGER,
  last_login_at       INTEGER,
  password_changed_at INTEGER,
  deleted_at          INTEGER,
  created_at          INTEGER NOT NULL,
  updated_at          INTEGER NOT NULL
);
CREATE INDEX customer_accounts_status ON customer_accounts(status);

-- Profile data. phone_enc / address_enc / tax_id_enc are AES-GCM ciphertexts (key: CUSTOMER_DATA_KEY secret).
CREATE TABLE customer_profiles (
  account_id      INTEGER PRIMARY KEY REFERENCES customer_accounts(id) ON DELETE CASCADE,
  full_name       TEXT NOT NULL DEFAULT '',
  company_name    TEXT NOT NULL DEFAULT '',
  contact_person  TEXT NOT NULL DEFAULT '',
  country         TEXT NOT NULL DEFAULT '',                       -- AZ | DE | OTHER (company: country of registration)
  phone_enc       TEXT NOT NULL DEFAULT '',
  address_enc     TEXT NOT NULL DEFAULT '',
  tax_id_enc      TEXT NOT NULL DEFAULT '',                       -- VOEN
  updated_at      INTEGER NOT NULL
);

-- Login sessions. id = SHA-256 of the cookie token (the raw token is never stored).
-- stage 'mfa' = password accepted, second factor still pending (short-lived, grants nothing).
CREATE TABLE customer_sessions (
  id            TEXT PRIMARY KEY,
  public_id     TEXT NOT NULL UNIQUE,                             -- random handle shown in the sessions list ("sign out this device")
  account_id    INTEGER NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  csrf          TEXT NOT NULL,
  stage         TEXT NOT NULL DEFAULT 'full' CHECK (stage IN ('mfa', 'full')),
  ua_summary    TEXT NOT NULL DEFAULT '',                         -- e.g. "Chrome · Windows"
  created_at    INTEGER NOT NULL,
  last_seen_at  INTEGER NOT NULL,
  expires_at    INTEGER NOT NULL
);
CREATE INDEX customer_sessions_account ON customer_sessions(account_id);
CREATE INDEX customer_sessions_expires ON customer_sessions(expires_at);

-- Single-use tokens. token_hash is SHA-256 (links) or a keyed HMAC (6-digit codes); the raw value is never stored.
CREATE TABLE customer_tokens (
  id          INTEGER PRIMARY KEY,
  account_id  INTEGER NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  purpose     TEXT NOT NULL CHECK (purpose IN ('verify_link', 'verify_code', 'reset')),
  token_hash  TEXT NOT NULL,
  attempts    INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  used_at     INTEGER
);
CREATE INDEX customer_tokens_account ON customer_tokens(account_id, purpose);
CREATE INDEX customer_tokens_expires ON customer_tokens(expires_at);
CREATE UNIQUE INDEX customer_tokens_link_hash ON customer_tokens(token_hash) WHERE purpose <> 'verify_code';

-- Optional TOTP second factor. secret_enc / pending_secret_enc are AES-GCM ciphertexts.
-- recovery_hashes is a JSON array of keyed hashes; a used code is removed from it.
CREATE TABLE customer_mfa (
  account_id          INTEGER PRIMARY KEY REFERENCES customer_accounts(id) ON DELETE CASCADE,
  secret_enc          TEXT NOT NULL DEFAULT '',
  pending_secret_enc  TEXT NOT NULL DEFAULT '',
  enabled             INTEGER NOT NULL DEFAULT 0,
  last_step           INTEGER,
  recovery_hashes     TEXT NOT NULL DEFAULT '[]',
  enabled_at          INTEGER,
  updated_at          INTEGER NOT NULL
);

-- Evidence of accepted legal documents. ip_hash is a salted hash, never the raw IP.
-- Kept after account deletion (legal evidence); contains no contact data.
CREATE TABLE consents (
  id          INTEGER PRIMARY KEY,
  account_id  INTEGER NOT NULL REFERENCES customer_accounts(id),
  document    TEXT NOT NULL,                                      -- terms | privacy | refund | ...
  version     TEXT NOT NULL,
  context     TEXT NOT NULL DEFAULT '',                           -- registration | checkout | ...
  ip_hash     TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL
);
CREATE INDEX consents_account ON consents(account_id);

-- Disposable / throwaway email domains rejected at registration. A weekly refresh job is added at launch (stage H1).
CREATE TABLE email_domain_blocklist (
  domain    TEXT PRIMARY KEY,
  source    TEXT NOT NULL DEFAULT 'seed',
  added_at  INTEGER NOT NULL
);

INSERT OR IGNORE INTO email_domain_blocklist (domain, source, added_at) VALUES
  ('mailinator.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mailinator.net', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mailinator.org', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mailinator2.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('guerrillamail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('guerrillamail.net', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('guerrillamail.org', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('guerrillamail.biz', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('guerrillamail.de', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('guerrillamail.info', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('guerrillamailblock.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('sharklasers.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('grr.la', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('pokemail.net', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('spam4.me', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('10minutemail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('10minutemail.net', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('10minutemail.org', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('20minutemail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('10minemail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('my10minutemail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('minutemail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('temp-mail.org', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('temp-mail.io', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('temp-mail.ru', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000);

INSERT OR IGNORE INTO email_domain_blocklist (domain, source, added_at) VALUES
  ('tempmail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('tempmail.net', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('tempmail.dev', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('tempmail.email', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('tempmailo.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('tempmail.plus', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('tempail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('tempinbox.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('tempr.email', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('tmpmail.org', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('tmpmail.net', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('tmpeml.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('tmail.ws', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('throwawaymail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('throwam.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('trashmail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('trashmail.net', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('trashmail.de', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('trashmail.org', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('trash-mail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('trash-mail.de', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('trashmail.io', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('wegwerfmail.de', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('wegwerfmail.net', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('wegwerfmail.org', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000);

INSERT OR IGNORE INTO email_domain_blocklist (domain, source, added_at) VALUES
  ('wegwerfemail.de', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('einrot.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('rcpt.at', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('eyepaste.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('yopmail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('yopmail.fr', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('yopmail.net', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('cool.fr.nf', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('jetable.org', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('jetable.fr.nf', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('nospam.ze.tc', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('nomail.xl.cx', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mega.zik.dj', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('speed.1s.fr', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('courriel.fr.nf', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('moncourrier.fr.nf', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('monemail.fr.nf', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('monmail.fr.nf', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('dispostable.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('getairmail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('getnada.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('nada.email', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mailnesia.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('maildrop.cc', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mailcatch.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000);

INSERT OR IGNORE INTO email_domain_blocklist (domain, source, added_at) VALUES
  ('mailnull.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mailtemp.info', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mail-temp.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mailtothis.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mailforspam.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mintemail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mytemp.email', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mohmal.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('moakt.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mt2015.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('discard.email', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('discardmail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('discardmail.de', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('fakeinbox.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('fakemail.net', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('fakemailgenerator.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('email-fake.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('emailfake.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('emailondeck.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('emailtemporanea.net', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('burnermail.io', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('spamgourmet.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('spambox.us', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('spamex.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('spamfree24.org', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000);

INSERT OR IGNORE INTO email_domain_blocklist (domain, source, added_at) VALUES
  ('inboxkitten.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('harakirimail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('incognitomail.org', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('instant-email.org', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('luxusmail.org', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('anonbox.net', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('owlymail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('trbvm.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('tempm.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('emailnax.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('dropmail.me', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('fexbox.org', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('maildax.me', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mailpoof.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mailsac.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('mvrht.net', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('crazymailing.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('cuvox.de', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('dayrep.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('armyspy.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('gustr.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('jourrapide.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('rhyta.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('superrito.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('teleworm.us', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000);

INSERT OR IGNORE INTO email_domain_blocklist (domain, source, added_at) VALUES
  ('fleckens.hu', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('inbox.testmail.app', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('emltmp.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('internxt.cc', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('vomoto.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('zetmail.com', 'seed', CAST(strftime('%s', 'now') AS INTEGER) * 1000);
