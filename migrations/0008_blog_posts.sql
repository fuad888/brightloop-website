-- Blog posts: flat /{lang}/blog/:slug pages. All blog code lives under src/blog/.
-- category is reserved for a future filter UI (SEO review, 2026-11-30) — no admin field writes it yet.
CREATE TABLE posts (
  id                   INTEGER PRIMARY KEY,
  slug                 TEXT NOT NULL UNIQUE,
  category             TEXT,
  cover_media_id       INTEGER REFERENCES media(id) ON DELETE SET NULL,
  published            INTEGER NOT NULL DEFAULT 0,
  published_at         TEXT NOT NULL DEFAULT '', -- ISO date (YYYY-MM-DD)
  title_en             TEXT NOT NULL DEFAULT '', title_de             TEXT NOT NULL DEFAULT '', title_az             TEXT NOT NULL DEFAULT '',
  excerpt_en           TEXT NOT NULL DEFAULT '', excerpt_de           TEXT NOT NULL DEFAULT '', excerpt_az           TEXT NOT NULL DEFAULT '',
  body_en              TEXT NOT NULL DEFAULT '', body_de              TEXT NOT NULL DEFAULT '', body_az              TEXT NOT NULL DEFAULT '',
  meta_description_en  TEXT NOT NULL DEFAULT '', meta_description_de  TEXT NOT NULL DEFAULT '', meta_description_az  TEXT NOT NULL DEFAULT '',
  created_at           INTEGER NOT NULL,
  updated_at           INTEGER NOT NULL
);
CREATE INDEX posts_published ON posts(published, published_at);
