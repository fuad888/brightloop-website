// The Workers runtime has no Azerbaijani month names (it prints "2026 M11 30"), so they are spelled out here.
const LONG = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const SHORT = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avq", "sen", "okt", "noy", "dek"];

/** "30 noyabr 2026" (or "30 noy 2026" with `short`), in UTC. */
export function azDate(d: Date, short = false): string {
  return `${d.getUTCDate()} ${(short ? SHORT : LONG)[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
