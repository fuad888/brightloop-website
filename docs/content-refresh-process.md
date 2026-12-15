# Comparison-page content refresh (quarterly)

`/compare/*` pages make factual claims about a named competitor (pricing, where the bot runs,
who builds/maintains it). Those claims go stale as the competitor changes their product --
`src/content/compare.ts`'s `lastUpdated` field exists so staleness is checkable instead of just
assumed away.

## What to do, every ~3 months

1. Run `npm run check:compare-freshness`. It reads every `lastUpdated` date in
   `src/content/compare.ts` and flags any older than 90 days (`--max-age-days=N` to change the
   threshold). Exit code is non-zero if anything is stale, so it can gate a CI step later if
   wanted -- nothing currently calls it automatically.
2. For each flagged slug, open the competitor's own pricing/features page and re-check the claims
   in that language's `table` and `objections` entries against what's actually there today.
3. If something changed, update the copy (all 3 languages: en/de/az) and bump `lastUpdated` to
   today's date for that slug/language.
4. If nothing changed, still bump `lastUpdated` -- the date means "last verified," not "last
   edited," and a page that was checked and found still-accurate needs that recorded too.
5. Typecheck + browser-verify + code review + security review like any other content change (see
   the project's `CLAUDE.md` workflow section), then report to the owner before pushing.

## Why this isn't a cron job

This repo's `CLAUDE.md` workflow requires the owner's explicit say-so before anything pushes to
`main`, and a recurring automated run that edits competitor-facing claims without a human
re-checking the competitor's actual current pricing would defeat the entire point of this process
(the check is "did a human verify this is still true," not "is the date recent"). If a standing
reminder becomes worth having, set it up as an explicit ask, not something assumed from this file.
