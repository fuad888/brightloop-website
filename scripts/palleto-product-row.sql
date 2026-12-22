-- The Palleto product card (services.kind = 'product'). Needs migration 0017. Invisible while PRODUCTS_LIVE != "true".
-- Staging:    npx wrangler d1 execute brightloop-staging --env staging --remote --file scripts/palleto-product-row.sql
-- Production: create the same row from the admin (Services) or the brightloop MCP create_service instead of running this.
INSERT INTO services (slug, icon, sort, active, kind, external_url, title_en, title_de, title_az, short_title_en, short_title_de, short_title_az, summary_en, summary_de, summary_az, features_en, features_de, features_az)
VALUES ('palleto','📦',99,1,'product','https://palleto.guru','Palleto','Palleto','Palleto','Palleto','Palleto','Palleto',
'Cloud warehouse and inventory software by BrightLoop: goods receipts, real-time stock, barcode scanning and reports. Works in the browser and on the phone.',
'Cloud-Lager- und Bestandssoftware von BrightLoop: Wareneingang, Echtzeit-Bestand, Barcode-Scan und Berichte. Läuft im Browser und auf dem Handy.',
'BrightLoop-un bulud anbar və qalıq proqramı: mal qəbulu, real vaxtda qalıq, barkod skanı və hesabatlar. Brauzerdə və telefonda işləyir.',
'Goods receipts and invoices
Real-time stock per branch
Barcode / SKU scanning
Branch transfers and stock counts
Excel reports and audit log
14-day free trial, no card',
'Wareneingang und Lieferscheine
Echtzeit-Bestand pro Filiale
Barcode-/SKU-Scan
Filialtransfers und Inventur
Excel-Berichte und Audit-Log
14 Tage kostenlos testen, ohne Karte',
'Mal qəbulu və qaimələr
Filiallar üzrə real vaxtda qalıq
Barkod / SKU skanı
Filiallar arası transfer və inventarizasiya
Excel hesabat və audit jurnalı
14 gün pulsuz sınaq, kart tələb olunmur');
