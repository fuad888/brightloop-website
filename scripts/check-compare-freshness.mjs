// Quarterly content-refresh check for /compare/* pages (SEO content plan, item 4).
// Each entry in src/content/compare.ts carries a `lastUpdated` date -- the day its table/objections
// were last checked against the competitor it names. This script just greps those dates and flags
// any entry older than the threshold; it does not re-verify the claims themselves, a human has to
// actually look at the competitor's current pricing/features and bump the date.
// Usage: node scripts/check-compare-freshness.mjs [--max-age-days=90]
import { readFileSync } from "node:fs";

const maxAgeArg = process.argv.find((a) => a.startsWith("--max-age-days="));
const maxAgeDays = maxAgeArg ? Number(maxAgeArg.split("=")[1]) : 90;
if (Number.isNaN(maxAgeDays)) {
  console.error(`Invalid --max-age-days value: ${maxAgeArg}`);
  process.exit(1);
}

const src = readFileSync(new URL("../src/content/compare.ts", import.meta.url), "utf8");

// One `lastUpdated: "YYYY-MM-DD"` per language variant of each slug -- every occurrence is a
// real claim that was dated, so every occurrence gets checked, not just one per slug.
const matches = [...src.matchAll(/lastUpdated:\s*"(\d{4}-\d{2}-\d{2})"/g)];
if (matches.length === 0) {
  console.error("No `lastUpdated` fields found in src/content/compare.ts -- did the field get renamed?");
  process.exit(1);
}

const now = new Date();
let staleCount = 0;
for (const m of matches) {
  const date = m[1];
  const ageDays = Math.floor((now - new Date(date)) / (1000 * 60 * 60 * 24));
  if (ageDays > maxAgeDays) {
    staleCount++;
    console.log(`STALE  ${date}  (${ageDays} days old)  -- re-check this entry's competitor facts, then bump the date`);
  }
}

console.log(`\n${matches.length} dated entries checked, ${staleCount} older than ${maxAgeDays} days.`);
if (staleCount > 0) {
  console.log("Open src/content/compare.ts, find the entries printed above, verify the competitor's current pricing/features haven't changed, and update `lastUpdated`.");
  process.exit(1);
}
