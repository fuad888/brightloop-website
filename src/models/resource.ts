// Generic, whitelisted CRUD for simple content tables (services, prices, FAQ, quick answers).
// Table and column names come only from the static definitions below, never from user input;
// all values are bound parameters.
import { LANGS } from "../i18n/strings";
import { bool, int, isSlug, str } from "../lib/validate";
import { now } from "./db";

export type FieldType = "text" | "textarea" | "number" | "checkbox" | "slug" | "email";

export interface Field {
  name: string;
  label: string;
  type: FieldType;
  i18n?: boolean;
  max?: number;
  min?: number;
  required?: boolean;
  nullable?: boolean; // number fields: empty input stores NULL
  help?: string;
  rows?: number;
  /** Text field limited to these values (validated server-side; MCP shows them as an enum). */
  options?: string[];
  /** Text field that must be empty or an https:// link. */
  https?: boolean;
}

export interface ResourceDef {
  key: string; // URL segment under /admin
  table: "services" | "prices" | "faqs" | "quick_answers";
  title: string;
  singular: string;
  fields: Field[];
  listTitle: (row: Record<string, unknown>) => string;
  /** Clears the chat reply cache when this content changes (it feeds the system prompt). */
  affectsChat?: boolean;
  /** This table has an owner_user_id column; the full admin form gets an "Owner" dropdown. */
  ownable?: boolean;
}

export const RESOURCES: ResourceDef[] = [
  {
    key: "services",
    table: "services",
    title: "Services",
    singular: "service",
    ownable: true,
    listTitle: (r) => `${r.icon} ${r.title_en}`,
    fields: [
      { name: "slug", label: "URL slug", type: "slug", required: true, help: "Used in /services/<slug>. Lowercase letters, digits and dashes." },
      { name: "icon", label: "Icon (emoji)", type: "text", max: 8 },
      { name: "sort", label: "Sort order", type: "number", min: 0, max: 9999 },
      { name: "active", label: "Visible on the site", type: "checkbox" },
      { name: "title", label: "Title", type: "text", i18n: true, max: 120, required: true },
      { name: "short_title", label: "Short name (contact form)", type: "text", i18n: true, max: 60 },
      { name: "summary", label: "Summary", type: "textarea", i18n: true, max: 600, rows: 3 },
      { name: "features", label: "Features (one per line)", type: "textarea", i18n: true, max: 2000, rows: 5 },
      { name: "body", label: "Detail page text (blank line = new paragraph)", type: "textarea", i18n: true, max: 10000, rows: 8 },
      { name: "kind", label: "Kind", type: "text", max: 10, options: ["service", "product"], help: "service = a client service (default). product = one of BrightLoop's own products (e.g. Palleto): shown as a separate card behind PRODUCTS_LIVE, not in /services/<slug>, chat or the contact form." },
      { name: "external_url", label: "Product link (https://…)", type: "text", max: 300, https: true, help: "Only for kind=product: where the card's Visit button goes." },
    ],
  },
  {
    key: "prices",
    table: "prices",
    title: "Prices",
    singular: "plan",
    affectsChat: true,
    ownable: true,
    listTitle: (r) => `${r.name_en} — ${r.amount == null ? r.price_label_en : "$" + r.amount}`,
    fields: [
      { name: "slug", label: "Key", type: "slug", required: true, help: "Used in chat answers as {{price:<key>}}." },
      { name: "sort", label: "Sort order", type: "number", min: 0, max: 9999 },
      { name: "active", label: "Visible on the site", type: "checkbox" },
      { name: "featured", label: "Highlight as most popular", type: "checkbox" },
      { name: "amount", label: "Price in USD (empty = custom quote)", type: "number", min: 0, max: 10_000_000, nullable: true },
      { name: "prompt_summary", label: "What's included, for the chat assistant (English, one line)", type: "text", max: 400 },
      { name: "name", label: "Plan name", type: "text", i18n: true, max: 60, required: true },
      { name: "price_label", label: "Price text when custom (e.g. Custom)", type: "text", i18n: true, max: 40 },
      { name: "note", label: "Note under the price", type: "text", i18n: true, max: 80 },
      { name: "features", label: "Features (one per line)", type: "textarea", i18n: true, max: 2000, rows: 5 },
      { name: "cta", label: "Button text", type: "text", i18n: true, max: 40 },
      { name: "form_label", label: "Name in the contact form", type: "text", i18n: true, max: 60 },
    ],
  },
  {
    key: "faq",
    table: "faqs",
    title: "FAQ",
    singular: "question",
    listTitle: (r) => String(r.question_en),
    fields: [
      { name: "sort", label: "Sort order", type: "number", min: 0, max: 9999 },
      { name: "active", label: "Visible on the site", type: "checkbox" },
      { name: "question", label: "Question", type: "text", i18n: true, max: 300, required: true },
      { name: "answer", label: "Answer", type: "textarea", i18n: true, max: 3000, rows: 4, required: true },
    ],
  },
  {
    key: "quick-answers",
    table: "quick_answers",
    title: "Chat quick answers",
    singular: "quick answer",
    affectsChat: true,
    listTitle: (r) => `${r.topic}: ${r.question_en}`,
    fields: [
      { name: "topic", label: "Key", type: "slug", required: true },
      { name: "sort", label: "Sort order", type: "number", min: 0, max: 9999 },
      { name: "active", label: "Shown as a chip", type: "checkbox" },
      { name: "question", label: "Chip text", type: "text", i18n: true, max: 80, required: true },
      {
        name: "answer", label: "Answer", type: "textarea", i18n: true, max: 2000, rows: 4, required: true,
        help: "{{price:starter}} is replaced with the current Starter price (works for any plan key).",
      },
    ],
  },
];

export function resourceByKey(key: string): ResourceDef | undefined {
  return RESOURCES.find((r) => r.key === key);
}

/** Column names for a definition (i18n fields expand to _en/_de/_az). */
export function columnsOf(def: ResourceDef): string[] {
  return def.fields.flatMap((f) => (f.i18n ? LANGS.map((l) => `${f.name}_${l}`) : [f.name]));
}

export interface ParseResult {
  values: Record<string, string | number | null>;
  errors: string[];
}

/** Validates submitted form data against the definition. */
export function parseForm(def: ResourceDef, form: FormData): ParseResult {
  const values: Record<string, string | number | null> = {};
  const errors: string[] = [];
  for (const f of def.fields) {
    const names = f.i18n ? LANGS.map((l) => `${f.name}_${l}`) : [f.name];
    for (const col of names) {
      const raw = form.get(col);
      switch (f.type) {
        case "checkbox":
          values[col] = bool(raw) ? 1 : 0;
          break;
        case "number": {
          const s = typeof raw === "string" ? raw.trim() : "";
          if (s === "" && f.nullable) values[col] = null;
          else if (s !== "" && !/^\d+$/.test(s)) errors.push(`${f.label}: whole number expected.`);
          else values[col] = int(s, f.min ?? 0, f.max ?? 1_000_000, f.min ?? 0);
          break;
        }
        case "slug": {
          const s = str(raw, 64).toLowerCase();
          if (!isSlug(s)) errors.push(`${f.label}: use lowercase letters, digits and dashes.`);
          values[col] = s;
          break;
        }
        default: {
          let s = f.type === "textarea" ? str(raw, f.max ?? 2000) : str(raw, f.max ?? 200).replace(/\n/g, " ");
          if (f.options && s === "") s = f.options[0];
          if (f.options && !f.options.includes(s)) errors.push(`${f.label}: must be one of ${f.options.join(", ")}.`);
          if (f.https && s !== "" && !/^https:\/\/[^\s<>"']+$/i.test(s)) errors.push(`${f.label}: must be an https:// link.`);
          values[col] = s;
        }
      }
    }
    if (f.required) {
      const req = f.i18n ? `${f.name}_en` : f.name;
      if (values[req] === "" || values[req] == null) errors.push(`${f.label}${f.i18n ? " (EN)" : ""} is required.`);
    }
  }
  return { values, errors };
}

/** ownerUserId, when given, restricts to that owner's own rows — used by the scoped /admin/my panel. */
export async function listRows(db: D1Database, def: ResourceDef, ownerUserId?: number): Promise<Record<string, unknown>[]> {
  const where = ownerUserId != null ? " WHERE owner_user_id = ?" : "";
  const stmt = db.prepare(`SELECT * FROM ${def.table}${where} ORDER BY sort, id`);
  const { results } = await (ownerUserId != null ? stmt.bind(ownerUserId) : stmt).all();
  return results;
}

export async function getRow(db: D1Database, def: ResourceDef, id: number, ownerUserId?: number): Promise<Record<string, unknown> | null> {
  if (ownerUserId != null) return db.prepare(`SELECT * FROM ${def.table} WHERE id = ? AND owner_user_id = ?`).bind(id, ownerUserId).first();
  return db.prepare(`SELECT * FROM ${def.table} WHERE id = ?`).bind(id).first();
}

/**
 * ownerUserId, when given, scopes AND stamps the write to that owner (the scoped /admin/my panel —
 * a member can only ever create/edit their own rows). setOwnerUserId, when given (a number, or
 * null to clear), stamps an explicit owner chosen by a full admin without any access scoping —
 * the two are never both given by the same caller.
 */
const missingOwnerCol = (e: unknown) => /no such column: owner_user_id/.test(String(e));

export async function insertRow(
  db: D1Database, def: ResourceDef, values: ParseResult["values"], ownerUserId?: number, setOwnerUserId?: number | null,
): Promise<number> {
  const cols = columnsOf(def);
  const insert = (stampOwner: boolean) => {
    const ownerValue = ownerUserId ?? setOwnerUserId ?? null;
    const extraCol = stampOwner ? ", owner_user_id" : "";
    const extraVal = stampOwner ? ", ?" : "";
    const sql = `INSERT INTO ${def.table} (${cols.join(", ")}, updated_at${extraCol}) VALUES (${cols.map(() => "?").join(", ")}, ?${extraVal}) RETURNING id`;
    const params = [...cols.map((c) => values[c] ?? null), now(), ...(stampOwner ? [ownerValue] : [])];
    return db.prepare(sql).bind(...params).first<{ id: number }>();
  };
  const stampOwner = ownerUserId != null || setOwnerUserId !== undefined;
  let row: { id: number } | null;
  try {
    row = await insert(stampOwner);
  } catch (e) {
    if (!stampOwner || !missingOwnerCol(e)) throw e;
    row = await insert(false); // migration 0005 not applied yet: no owner_user_id column to write to.
  }
  return row!.id;
}

/** See insertRow for the ownerUserId/setOwnerUserId split. ownerUserId also scopes the WHERE clause. */
export async function updateRow(
  db: D1Database, def: ResourceDef, id: number, values: ParseResult["values"], ownerUserId?: number, setOwnerUserId?: number | null,
): Promise<void> {
  const cols = columnsOf(def);
  const update = (stampOwner: boolean) => {
    const ownerValue = ownerUserId ?? setOwnerUserId ?? null;
    const setOwnerSql = stampOwner ? ", owner_user_id = ?" : "";
    const where = ownerUserId != null ? " AND owner_user_id = ?" : "";
    const sql = `UPDATE ${def.table} SET ${cols.map((c) => `${c} = ?`).join(", ")}, updated_at = ?${setOwnerSql} WHERE id = ?${where}`;
    const params = [...cols.map((c) => values[c] ?? null), now(), ...(stampOwner ? [ownerValue] : []), id, ...(ownerUserId != null ? [ownerUserId] : [])];
    return db.prepare(sql).bind(...params).run();
  };
  const stampOwner = ownerUserId != null || setOwnerUserId !== undefined;
  try {
    await update(stampOwner);
  } catch (e) {
    if (!stampOwner || !missingOwnerCol(e)) throw e;
    await update(false);
  }
}

export async function deleteRow(db: D1Database, def: ResourceDef, id: number): Promise<void> {
  await db.prepare(`DELETE FROM ${def.table} WHERE id = ?`).bind(id).run();
}
