// Small input validation helpers. Everything from the client is a string until proven otherwise.

export function str(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  // Strip control characters except tab/newline, normalise newlines, trim.
  return v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
}

export function oneLine(v: unknown, max: number): string {
  return str(v, max).replace(/\s*\n\s*/g, " ");
}

const EMAIL_RE = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,190}\.[A-Za-z]{2,24}$/;
export function isEmail(v: string): boolean {
  return v.length <= 150 && EMAIL_RE.test(v);
}

export function int(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function bool(v: unknown): boolean {
  return v === "1" || v === "on" || v === "true" || v === true;
}

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
export function isSlug(v: string): boolean {
  return SLUG_RE.test(v);
}

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function isDate(v: string): boolean {
  if (!DATE_RE.test(v)) return false;
  const d = new Date(v + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** Splits a textarea into non-empty lines (used for feature lists). */
export function linesOf(v: string): string[] {
  return v.split("\n").map((s) => s.trim()).filter(Boolean);
}

/** Splits text into paragraphs on blank lines. */
export function paragraphs(v: string): string[] {
  return v.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
}
