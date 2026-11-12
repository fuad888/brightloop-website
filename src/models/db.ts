import type { Lang } from "../i18n/strings";

export const now = () => Date.now();

/** Reads the `<field>_<lang>` column of a row, falling back to English when empty. */
export function tr(row: Record<string, unknown>, field: string, lang: Lang): string {
  const v = row[`${field}_${lang}`];
  if (typeof v === "string" && v.trim() !== "") return v;
  const en = row[`${field}_en`];
  return typeof en === "string" ? en : "";
}

export type I18nRow = Record<string, unknown>;
