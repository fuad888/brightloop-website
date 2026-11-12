import { now } from "./db";

export interface Lead {
  id: number;
  name: string;
  email: string;
  service: string;
  message: string;
  language: string;
  handled: number;
  handled_at: number | null;
  handled_by: string | null;
  created_at: number;
}

export async function createLead(db: D1Database, l: Pick<Lead, "name" | "email" | "service" | "message" | "language">) {
  await db
    .prepare("INSERT INTO leads (name, email, service, message, language, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(l.name, l.email, l.service, l.message, l.language, now())
    .run();
}

export type LeadFilter = "open" | "handled" | "all";

export async function listLeads(db: D1Database, filter: LeadFilter, limit: number, offset: number) {
  const where = filter === "open" ? "WHERE handled = 0" : filter === "handled" ? "WHERE handled = 1" : "";
  const { results } = await db.prepare(`SELECT * FROM leads ${where} ORDER BY id DESC LIMIT ? OFFSET ?`).bind(limit, offset).all<Lead>();
  return results;
}

export async function allLeads(db: D1Database) {
  const { results } = await db.prepare("SELECT * FROM leads ORDER BY id DESC LIMIT 10000").all<Lead>();
  return results;
}

export async function openLeadCount(db: D1Database) {
  const r = await db.prepare("SELECT COUNT(*) AS n FROM leads WHERE handled = 0").first<{ n: number }>();
  return r?.n ?? 0;
}

export async function setHandled(db: D1Database, id: number, handled: boolean, by: string) {
  await db
    .prepare("UPDATE leads SET handled = ?, handled_at = ?, handled_by = ? WHERE id = ?")
    .bind(handled ? 1 : 0, handled ? now() : null, handled ? by : null, id)
    .run();
}

export async function deleteLead(db: D1Database, id: number) {
  await db.prepare("DELETE FROM leads WHERE id = ?").bind(id).run();
}

/** CSV with formula-injection protection (cells starting with = + - @ get a leading quote). */
export function leadsCsv(rows: Lead[]): string {
  const cell = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const head = ["id", "created_at", "name", "email", "service", "language", "message", "handled", "handled_at", "handled_by"];
  const lines = rows.map((r) =>
    [r.id, new Date(r.created_at).toISOString(), r.name, r.email, r.service, r.language, r.message, r.handled ? "yes" : "no",
      r.handled_at ? new Date(r.handled_at).toISOString() : "", r.handled_by ?? ""].map(cell).join(","),
  );
  return "﻿" + [head.join(","), ...lines].join("\r\n") + "\r\n";
}
