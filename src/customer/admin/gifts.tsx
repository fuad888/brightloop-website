/** @jsxImportSource hono/jsx */
// Superadmin: every gift code, who claimed it and what happened to it (/admin/gifts). English only.
import type { Hono, MiddlewareHandler } from "hono";
import { giftById } from "../../content/gifts";
import type { AppEnv } from "../../env";
import { audit } from "../../models/audit";
import { adminPage, back } from "../../routes/admin/auth";
import { Csrf } from "../../views/admin";
import { adminListGifts, eraseContact, freeCode, markFulfilled, setRevoked, type GiftState } from "../commerce/gifts";
import { giftsReady } from "../commerce/ready";
import { Msg, usd, when } from "./shared";

const STATE: Record<GiftState, string> = { active: "Not used", reserved: "On an unpaid order", used: "Used", done: "Delivered", revoked: "Revoked" };
const LIMIT = 500;

export function registerGiftAdmin(app: Hono<AppEnv>, guard: MiddlewareHandler<AppEnv>) {
  app.get("/gifts", guard, async (c) => {
    const rows = (await giftsReady(c.env.DB)) ? await adminListGifts(c.env.DB, LIMIT) : [];
    const csrf = c.get("session").csrf;
    const action = (id: number, to: string, label: string) => (
      <form method="post" action={`/admin/gifts/${id}/${to}`} class="inline-form">
        <Csrf token={csrf} />
        <button type="submit" class="ghost-btn">{label}</button>
      </form>
    );
    return adminPage(c, "Gift codes", "/admin/gifts", (
      <>
        <Msg msg={c.req.query("msg")} />
        <p class="admin-hint">Codes have no expiry date. "Check" marks another code of the same promotion from the same network or with the same business name; it is a hint, not proof.</p>
        {rows.length === 0 ? <p class="admin-hint">No gift codes yet.</p> : (
          <div class="table-scroll">
            <table class="admin-table">
              <thead><tr><th>Code</th><th>Gift</th><th>Claimed by</th><th>State</th><th>Check</th><th></th></tr></thead>
              <tbody>
                {rows.map((g) => (
                  <tr>
                    <td><strong>{g.code}</strong><br /><small>{when(g.createdAt)} · {g.campaign}</small></td>
                    <td>{giftById(g.gift)?.name.en ?? g.gift}</td>
                    <td>{g.business || "(erased)"}<br /><small>{g.email}{g.accountNo ? <> · <a href={`/admin/customers/${g.accountNo}`}>{g.accountNo}</a></> : " · no account yet"}</small></td>
                    <td>
                      {STATE[g.state]}
                      {g.orderNo ? <><br /><small><a href={`/admin/orders/${g.orderNo}`}>{g.orderNo}</a>{g.discountCents ? ` · −${usd(g.discountCents)}` : ""}</small></> : null}
                      {g.ticketNo ? <><br /><small><a href={`/admin/support/${g.ticketNo}`}>{g.ticketNo}</a></small></> : null}
                    </td>
                    <td><small>{[g.sameNetwork ? `same network ×${g.sameNetwork}` : "", g.sameBusiness ? `same business ×${g.sameBusiness}` : ""].filter(Boolean).join(", ") || "—"}</small></td>
                    <td class="row-actions">
                      {g.canDeliver ? action(g.id, "done", "Mark delivered") : null}
                      {g.canFree ? action(g.id, "free", "Make usable again") : null}
                      {g.email ? action(g.id, "erase", "Erase contact") : null}
                      {g.state === "revoked" ? action(g.id, "restore", "Restore") : g.state === "active" ? action(g.id, "revoke", "Revoke") : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </>
    ));
  });

  app.post("/gifts/:id/:action", guard, async (c) => {
    const id = Number(c.req.param("id"));
    const action = c.req.param("action");
    if (!Number.isInteger(id) || id < 1 || !["revoke", "restore", "done", "free", "erase"].includes(action) || !(await giftsReady(c.env.DB))) return c.notFound();
    const db = c.env.DB;
    const ok = action === "done" ? await markFulfilled(db, id) : action === "free" ? await freeCode(db, id) : action === "erase" ? await eraseContact(db, id) : await setRevoked(db, id, action === "revoke");
    if (ok) await audit(c.env.DB, c.get("user"), `gift.${action}`, "gift", String(id));
    return back(c, "/admin/gifts", ok ? "saved" : "state");
  });
}
