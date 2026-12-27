-- New Year 2027 gift wheel (src/newyear.ts): one row per spin. Additive; safe to drop after the season.
-- id is the SHA-256 (hex) of the visitor's cookie token; the token itself is never stored.
-- claimed_at is set when the gift is claimed; who claimed it is in gift_codes (migration 0019).
CREATE TABLE ny_spins (
  id          TEXT PRIMARY KEY,
  gift        TEXT NOT NULL,
  language    TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  claimed_at  INTEGER
);
