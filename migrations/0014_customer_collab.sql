-- Customer module, stage G: collaboration (order chat, forms, files, Support).
-- Additive only: nine new tables, nothing existing is rebuilt. Timestamps are epoch ms. Message text, form answers and file
-- names are written by users: they are always escaped when rendered and are purged when the account is deleted.

-- One conversation per order (kind 'order') or per support ticket (kind 'support'). Always belongs to ONE customer account.
CREATE TABLE conversations (
  id              INTEGER PRIMARY KEY,
  kind            TEXT NOT NULL CHECK (kind IN ('order', 'support')),
  account_id      INTEGER NOT NULL REFERENCES customer_accounts(id),
  order_id        INTEGER REFERENCES orders(id),
  created_at      INTEGER NOT NULL,
  last_message_at INTEGER NOT NULL DEFAULT 0
);
-- A double click or a race can never create two chats for one order.
CREATE UNIQUE INDEX conversations_one_per_order ON conversations(order_id) WHERE order_id IS NOT NULL;
CREATE INDEX conversations_account ON conversations(account_id, kind);

CREATE TABLE messages (
  id               INTEGER PRIMARY KEY,
  conversation_id  INTEGER NOT NULL REFERENCES conversations(id),
  sender_type      TEXT NOT NULL CHECK (sender_type IN ('customer', 'seller', 'admin')),
  sender_user_id   INTEGER,                                  -- admin users.id of the seller / superadmin (no FK: users can be removed)
  sender_label     TEXT NOT NULL DEFAULT '',                 -- display name at the time of sending (snapshot)
  kind             TEXT NOT NULL DEFAULT 'message' CHECK (kind IN ('message', 'revision', 'form')),
  body             TEXT NOT NULL DEFAULT '',
  form_response_id INTEGER,                                  -- kind 'form': the form that was sent in this chat
  created_at       INTEGER NOT NULL
);
CREATE INDEX messages_conversation ON messages(conversation_id, id);

-- How far each reader has read. reader = 'c' (the customer) or 'u<id>' (an admin user: seller or superadmin).
CREATE TABLE conversation_reads (
  conversation_id INTEGER NOT NULL REFERENCES conversations(id),
  reader          TEXT NOT NULL,
  last_read_id    INTEGER NOT NULL DEFAULT 0,
  updated_at      INTEGER NOT NULL,
  PRIMARY KEY (conversation_id, reader)
);

-- Forms. A form belongs to the user who built it (seller or superadmin). Versions are immutable once sent.
CREATE TABLE forms (
  id            INTEGER PRIMARY KEY,
  public_no     TEXT NOT NULL UNIQUE,                        -- FRM-XXXXXX
  owner_user_id INTEGER NOT NULL,
  title         TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);
CREATE INDEX forms_owner ON forms(owner_user_id);

CREATE TABLE form_versions (
  id          INTEGER PRIMARY KEY,
  form_id     INTEGER NOT NULL REFERENCES forms(id),
  version     INTEGER NOT NULL,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  fields_json TEXT NOT NULL,                                 -- [{key,label,type,required,options?}]
  frozen_at   INTEGER,                                       -- set when the version is first sent: it never changes afterwards
  created_at  INTEGER NOT NULL,
  UNIQUE (form_id, version)
);

-- A form sent to one order. Answers stay linked to the version that was answered.
CREATE TABLE form_responses (
  id               INTEGER PRIMARY KEY,
  public_no        TEXT NOT NULL UNIQUE,                     -- FRP-XXXXXX (used in URLs)
  form_version_id  INTEGER NOT NULL REFERENCES form_versions(id),
  order_id         INTEGER NOT NULL REFERENCES orders(id),
  account_id       INTEGER NOT NULL REFERENCES customer_accounts(id),
  status           TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('draft', 'sent', 'in_progress', 'submitted', 'reviewed', 'needs_changes')),
  answers_json     TEXT NOT NULL DEFAULT '{}',               -- {key: string | string[]}; file fields hold file public numbers
  reviewer_comment TEXT NOT NULL DEFAULT '',
  sent_by_user_id  INTEGER,
  sent_at          INTEGER NOT NULL,
  saved_at         INTEGER,
  submitted_at     INTEGER,
  reviewed_at      INTEGER,
  updated_at       INTEGER NOT NULL,
  UNIQUE (order_id, form_version_id)                         -- sending the same version to the same order twice is impossible
);
CREATE INDEX form_responses_account ON form_responses(account_id, status);
CREATE INDEX form_responses_order ON form_responses(order_id);

-- Private files (chat, forms, tickets). The bytes live in R2 under "c/<random hex>"; /media never serves that prefix.
CREATE TABLE customer_files (
  id                  INTEGER PRIMARY KEY,
  public_no           TEXT NOT NULL UNIQUE,                  -- FIL-XXXXXX (used in URLs)
  account_id          INTEGER NOT NULL REFERENCES customer_accounts(id),
  order_id            INTEGER REFERENCES orders(id),         -- set for order chat and form files (the seller of that order may read them)
  conversation_id     INTEGER REFERENCES conversations(id),
  message_id          INTEGER,
  response_id         INTEGER,
  field_key           TEXT NOT NULL DEFAULT '',
  uploaded_by         TEXT NOT NULL CHECK (uploaded_by IN ('customer', 'seller', 'admin')),
  uploaded_by_user_id INTEGER,
  r2_key              TEXT NOT NULL UNIQUE,
  name                TEXT NOT NULL,                         -- sanitised display name
  mime                TEXT NOT NULL,                         -- decided from the magic bytes, never from the browser
  size_bytes          INTEGER NOT NULL,
  created_at          INTEGER NOT NULL
);
CREATE INDEX customer_files_account ON customer_files(account_id);
CREATE INDEX customer_files_order ON customer_files(order_id);

-- Support tickets: general questions not tied to an order (an order may be referenced). Messages live in `messages`.
CREATE TABLE support_tickets (
  id              INTEGER PRIMARY KEY,
  public_no       TEXT NOT NULL UNIQUE,                      -- SUP-XXXXXX
  account_id      INTEGER NOT NULL REFERENCES customer_accounts(id),
  conversation_id INTEGER NOT NULL REFERENCES conversations(id),
  category        TEXT NOT NULL CHECK (category IN ('account', 'technical', 'payment', 'other')),
  subject         TEXT NOT NULL,
  order_id        INTEGER REFERENCES orders(id),
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered', 'closed')),
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  closed_at       INTEGER
);
CREATE INDEX support_tickets_account ON support_tickets(account_id, updated_at);
CREATE INDEX support_tickets_status ON support_tickets(status, updated_at);

-- Browser CSP violation reports (wired up in the launch stage). No query strings, no personal data.
CREATE TABLE csp_reports (
  id                 INTEGER PRIMARY KEY,
  created_at         INTEGER NOT NULL,
  document_path      TEXT NOT NULL DEFAULT '',
  violated_directive TEXT NOT NULL DEFAULT '',
  blocked_host       TEXT NOT NULL DEFAULT ''
);
CREATE INDEX csp_reports_created ON csp_reports(created_at);
