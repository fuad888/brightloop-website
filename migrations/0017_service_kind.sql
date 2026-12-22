-- Marks a services row as one of BrightLoop's own products (e.g. Palleto) instead of a client service.
-- kind: 'service' (default, every existing row) | 'product'. A product row is kept out of Content.services (so
-- chat, contact form, sitemap, shop and /services/<slug> never see it) and is rendered by the product card only,
-- behind the PRODUCTS_LIVE flag. external_url is where the card's "Visit" button goes.
-- Additive: applying it early never changes the live site.
ALTER TABLE services ADD COLUMN kind TEXT NOT NULL DEFAULT 'service';
ALTER TABLE services ADD COLUMN external_url TEXT NOT NULL DEFAULT '';
