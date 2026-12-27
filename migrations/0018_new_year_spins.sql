-- New Year 2027 gift wheel (src/newyear.ts): one row per spin. Additive; safe to drop after the season.
-- id is the SHA-256 (hex) of the visitor's cookie token; the token itself is never stored.
-- email / business / claimed_at are filled when the gift is claimed.
CREATE TABLE ny_spins (
  id          TEXT PRIMARY KEY,
  gift        TEXT NOT NULL,
  language    TEXT NOT NULL,
  email       TEXT,
  business    TEXT,
  created_at  INTEGER NOT NULL,
  claimed_at  INTEGER
);
-- One gift per email address (stored lower-cased).
CREATE UNIQUE INDEX ny_spins_email ON ny_spins(email) WHERE email IS NOT NULL;
