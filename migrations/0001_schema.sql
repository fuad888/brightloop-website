-- BrightLoop schema. Timestamps are Unix epoch milliseconds unless noted.
-- Every user-facing text field exists in three languages: _en, _de, _az.

CREATE TABLE users (
  id               INTEGER PRIMARY KEY,
  username         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name     TEXT NOT NULL,
  role             TEXT NOT NULL CHECK (role IN ('superadmin', 'editor')),
  password_hash    TEXT NOT NULL,
  password_salt    TEXT NOT NULL,
  password_iter    INTEGER NOT NULL,
  active           INTEGER NOT NULL DEFAULT 1,
  failed_attempts  INTEGER NOT NULL DEFAULT 0,
  locked_until     INTEGER,
  totp_secret      TEXT,
  totp_pending     TEXT,
  totp_enabled     INTEGER NOT NULL DEFAULT 0,
  totp_last_step   INTEGER,
  created_at       INTEGER NOT NULL,
  updated_at       INTEGER NOT NULL,
  last_login_at    INTEGER
);

-- id is the SHA-256 (hex) of the cookie token; the token itself is never stored.
CREATE TABLE sessions (
  id          TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf        TEXT NOT NULL,
  stage       TEXT NOT NULL CHECK (stage IN ('mfa', 'full')),
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

-- Fixed-window counters (chat rate limit, lead form, login and setup throttling).
-- key = "<bucket>:<sha256 of CF-Connecting-IP>"; raw IPs are not stored.
CREATE TABLE rate_limits (
  key           TEXT PRIMARY KEY,
  window_start  INTEGER NOT NULL,
  count         INTEGER NOT NULL
);

-- Replies to a conversation's first question (see src/models/chat.ts).
CREATE TABLE chat_cache (
  key         TEXT PRIMARY KEY,
  reply       TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);
CREATE INDEX chat_cache_created ON chat_cache(created_at);

CREATE TABLE audit_log (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER,
  username    TEXT,
  action      TEXT NOT NULL,
  entity      TEXT,
  entity_id   TEXT,
  detail      TEXT,
  created_at  INTEGER NOT NULL
);
CREATE INDEX audit_created ON audit_log(created_at);

CREATE TABLE services (
  id              INTEGER PRIMARY KEY,
  slug            TEXT NOT NULL UNIQUE,
  icon            TEXT NOT NULL DEFAULT '',
  sort            INTEGER NOT NULL DEFAULT 0,
  active          INTEGER NOT NULL DEFAULT 1,
  title_en        TEXT NOT NULL DEFAULT '', title_de        TEXT NOT NULL DEFAULT '', title_az        TEXT NOT NULL DEFAULT '',
  short_title_en  TEXT NOT NULL DEFAULT '', short_title_de  TEXT NOT NULL DEFAULT '', short_title_az  TEXT NOT NULL DEFAULT '',
  summary_en      TEXT NOT NULL DEFAULT '', summary_de      TEXT NOT NULL DEFAULT '', summary_az      TEXT NOT NULL DEFAULT '',
  features_en     TEXT NOT NULL DEFAULT '', features_de     TEXT NOT NULL DEFAULT '', features_az     TEXT NOT NULL DEFAULT '',
  body_en         TEXT NOT NULL DEFAULT '', body_de         TEXT NOT NULL DEFAULT '', body_az         TEXT NOT NULL DEFAULT '',
  updated_at      INTEGER NOT NULL DEFAULT 0
);

-- amount is whole US dollars; NULL means "custom quote" and price_label_* is shown instead.
CREATE TABLE prices (
  id              INTEGER PRIMARY KEY,
  slug            TEXT NOT NULL UNIQUE,
  sort            INTEGER NOT NULL DEFAULT 0,
  active          INTEGER NOT NULL DEFAULT 1,
  featured        INTEGER NOT NULL DEFAULT 0,
  amount          INTEGER CHECK (amount IS NULL OR amount >= 0),
  prompt_summary  TEXT NOT NULL DEFAULT '',
  name_en         TEXT NOT NULL DEFAULT '', name_de         TEXT NOT NULL DEFAULT '', name_az         TEXT NOT NULL DEFAULT '',
  price_label_en  TEXT NOT NULL DEFAULT '', price_label_de  TEXT NOT NULL DEFAULT '', price_label_az  TEXT NOT NULL DEFAULT '',
  note_en         TEXT NOT NULL DEFAULT '', note_de         TEXT NOT NULL DEFAULT '', note_az         TEXT NOT NULL DEFAULT '',
  features_en     TEXT NOT NULL DEFAULT '', features_de     TEXT NOT NULL DEFAULT '', features_az     TEXT NOT NULL DEFAULT '',
  cta_en          TEXT NOT NULL DEFAULT '', cta_de          TEXT NOT NULL DEFAULT '', cta_az          TEXT NOT NULL DEFAULT '',
  form_label_en   TEXT NOT NULL DEFAULT '', form_label_de   TEXT NOT NULL DEFAULT '', form_label_az   TEXT NOT NULL DEFAULT '',
  updated_at      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE faqs (
  id           INTEGER PRIMARY KEY,
  sort         INTEGER NOT NULL DEFAULT 0,
  active       INTEGER NOT NULL DEFAULT 1,
  question_en  TEXT NOT NULL DEFAULT '', question_de  TEXT NOT NULL DEFAULT '', question_az  TEXT NOT NULL DEFAULT '',
  answer_en    TEXT NOT NULL DEFAULT '', answer_de    TEXT NOT NULL DEFAULT '', answer_az    TEXT NOT NULL DEFAULT '',
  updated_at   INTEGER NOT NULL DEFAULT 0
);

-- Chat quick chips. Answers may contain {{price:<slug>}}, replaced with the current price.
CREATE TABLE quick_answers (
  id           INTEGER PRIMARY KEY,
  topic        TEXT NOT NULL UNIQUE,
  sort         INTEGER NOT NULL DEFAULT 0,
  active       INTEGER NOT NULL DEFAULT 1,
  question_en  TEXT NOT NULL DEFAULT '', question_de  TEXT NOT NULL DEFAULT '', question_az  TEXT NOT NULL DEFAULT '',
  answer_en    TEXT NOT NULL DEFAULT '', answer_de    TEXT NOT NULL DEFAULT '', answer_az    TEXT NOT NULL DEFAULT '',
  updated_at   INTEGER NOT NULL DEFAULT 0
);

-- Uploaded images; the file lives in R2 under `key`. Each row is used in exactly one place.
CREATE TABLE media (
  id            INTEGER PRIMARY KEY,
  key           TEXT NOT NULL UNIQUE,
  content_type  TEXT NOT NULL,
  size          INTEGER NOT NULL,
  alt_en        TEXT NOT NULL DEFAULT '', alt_de TEXT NOT NULL DEFAULT '', alt_az TEXT NOT NULL DEFAULT '',
  created_by    INTEGER,
  created_at    INTEGER NOT NULL
);

CREATE TABLE projects (
  id              INTEGER PRIMARY KEY,
  slug            TEXT NOT NULL UNIQUE,
  status          TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'done')),
  progress        INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  sort            INTEGER NOT NULL DEFAULT 0,
  published       INTEGER NOT NULL DEFAULT 0,
  cover_media_id  INTEGER REFERENCES media(id) ON DELETE SET NULL,
  title_en        TEXT NOT NULL DEFAULT '', title_de    TEXT NOT NULL DEFAULT '', title_az    TEXT NOT NULL DEFAULT '',
  summary_en      TEXT NOT NULL DEFAULT '', summary_de  TEXT NOT NULL DEFAULT '', summary_az  TEXT NOT NULL DEFAULT '',
  body_en         TEXT NOT NULL DEFAULT '', body_de     TEXT NOT NULL DEFAULT '', body_az     TEXT NOT NULL DEFAULT '',
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL
);

CREATE TABLE project_images (
  id          INTEGER PRIMARY KEY,
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  media_id    INTEGER NOT NULL REFERENCES media(id) ON DELETE CASCADE,
  sort        INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX project_images_project ON project_images(project_id);

-- News-style timeline. published_on is an ISO date (YYYY-MM-DD).
CREATE TABLE project_updates (
  id            INTEGER PRIMARY KEY,
  project_id    INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  published_on  TEXT NOT NULL,
  published     INTEGER NOT NULL DEFAULT 1,
  title_en      TEXT NOT NULL DEFAULT '', title_de TEXT NOT NULL DEFAULT '', title_az TEXT NOT NULL DEFAULT '',
  body_en       TEXT NOT NULL DEFAULT '', body_de  TEXT NOT NULL DEFAULT '', body_az  TEXT NOT NULL DEFAULT '',
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);
CREATE INDEX project_updates_project ON project_updates(project_id, published_on);

CREATE TABLE update_images (
  id         INTEGER PRIMARY KEY,
  update_id  INTEGER NOT NULL REFERENCES project_updates(id) ON DELETE CASCADE,
  media_id   INTEGER NOT NULL REFERENCES media(id) ON DELETE CASCADE,
  sort       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX update_images_update ON update_images(update_id);

CREATE TABLE leads (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  service     TEXT NOT NULL,
  message     TEXT NOT NULL,
  language    TEXT NOT NULL,
  handled     INTEGER NOT NULL DEFAULT 0,
  handled_at  INTEGER,
  handled_by  TEXT,
  created_at  INTEGER NOT NULL
);
CREATE INDEX leads_created ON leads(created_at);
