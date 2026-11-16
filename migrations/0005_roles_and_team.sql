-- Adds the "member" role (scoped: own services/projects/profile only), ownership columns on
-- services/projects, and a multi-row team_profiles table that replaces the single-founder
-- about_content as the source for the Team Members page.
--
-- SQLite can't ALTER a CHECK constraint in place, so users is rebuilt: new table, copy, drop,
-- rename. defer_foreign_keys postpones the sessions.user_id FK check to commit time, since it's
-- briefly unsatisfied (new table has no rows yet) mid-rebuild.
PRAGMA defer_foreign_keys = TRUE;

CREATE TABLE users_new (
  id               INTEGER PRIMARY KEY,
  username         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name     TEXT NOT NULL,
  role             TEXT NOT NULL CHECK (role IN ('superadmin', 'editor', 'member')),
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
INSERT INTO users_new SELECT
  id, username, display_name, role, password_hash, password_salt, password_iter, active,
  failed_attempts, locked_until, totp_secret, totp_pending, totp_enabled, totp_last_step,
  created_at, updated_at, last_login_at
FROM users;
DROP TABLE users;
ALTER TABLE users_new RENAME TO users;

-- NULL owner = unattributed (all existing rows), same as today: no "by {name}" badge is shown.
ALTER TABLE services ADD COLUMN owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE projects ADD COLUMN owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;

-- One row per team member. published starts at 0 for new members so an empty/half-filled
-- profile never appears on the public Team page; the member (or owner) sets it once ready.
CREATE TABLE team_profiles (
  id               INTEGER PRIMARY KEY,
  user_id          INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  published        INTEGER NOT NULL DEFAULT 0,
  sort             INTEGER NOT NULL DEFAULT 0,
  avatar_media_id  INTEGER REFERENCES media(id) ON DELETE SET NULL,
  role_en          TEXT NOT NULL DEFAULT '', role_de         TEXT NOT NULL DEFAULT '', role_az         TEXT NOT NULL DEFAULT '',
  bio_en           TEXT NOT NULL DEFAULT '', bio_de          TEXT NOT NULL DEFAULT '', bio_az          TEXT NOT NULL DEFAULT '',
  focus_en         TEXT NOT NULL DEFAULT '', focus_de        TEXT NOT NULL DEFAULT '', focus_az        TEXT NOT NULL DEFAULT '',
  project_note_en  TEXT NOT NULL DEFAULT '', project_note_de TEXT NOT NULL DEFAULT '', project_note_az TEXT NOT NULL DEFAULT '',
  created_at       INTEGER NOT NULL,
  updated_at       INTEGER NOT NULL
);
CREATE INDEX team_profiles_sort ON team_profiles(sort);

-- Seed the founder's profile from the existing singleton about_content row (if applied), so the
-- Team page keeps showing the founder exactly as before with no admin action needed.
INSERT INTO team_profiles (user_id, published, sort, bio_en, bio_de, bio_az, role_en, created_at, updated_at)
SELECT u.id, 1, 0, a.bio_en, a.bio_de, a.bio_az, 'Founder',
       (strftime('%s','now') * 1000), (strftime('%s','now') * 1000)
FROM about_content a, (SELECT id FROM users WHERE role = 'superadmin' ORDER BY id LIMIT 1) u
WHERE a.id = 1;
