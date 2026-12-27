/** @jsxImportSource hono/jsx */
// "My gifts" in the customer panel.
import type { Lang } from "../../i18n/strings";
import type { GiftCodeView } from "../commerce/gifts";
import { ct, type CKey } from "../i18n";
import type { PanelState } from "../panel";
import { PanelFrame, Shell } from "./layout";
import { Csrf, Notice } from "./ui";

export type GiftNotice = "added" | "mine" | "invalid" | "one_only" | "sent" | "failed" | "limit";
export const GIFT_NOTICES: readonly GiftNotice[] = ["added", "mine", "invalid", "one_only", "sent", "failed", "limit"];

export function GiftsPage({ lang, csrf, path, panel, gifts, packageNames, verified, notice }: { lang: Lang; csrf: string; path: string; panel: PanelState; gifts: GiftCodeView[]; packageNames: Record<string, string>; verified: boolean; notice: GiftNotice | null }) {
  return (
    <Shell lang={lang} title={ct(lang, "gift.title")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="gifts" csrf={csrf} path={path} panel={panel}>
        <h1 class="acct-title">{ct(lang, "gift.title")}</h1>
        <p class="acct-lead">{ct(lang, "gift.lead")}</p>
        {notice ? <Notice kind={notice === "added" || notice === "sent" || notice === "mine" ? "ok" : "error"}>{ct(lang, `gift.m.${notice}` as CKey)}</Notice> : null}
        {!verified ? <Notice kind="info">{ct(lang, "gift.verify")} <a class="link" href="/account/verify">{ct(lang, "gift.verifyLink")}</a></Notice> : null}
        <div class="cp-stack">
          {gifts.length === 0 ? <section class="glass-card cp-card"><p class="muted">{ct(lang, "gift.empty")}</p></section> : null}
          {gifts.map((g) => {
            const rule = g.gift.rule;
            return (
              <section class="glass-card cp-card">
                <h2>{g.gift.name[lang]}</h2>
                <dl class="kv">
                  <dt>{ct(lang, "gift.code")}</dt><dd><strong>{g.code}</strong></dd>
                  <dt>{ct(lang, "gift.status")}</dt><dd>{ct(lang, `gift.state.${g.state}` as CKey)}</dd>
                </dl>
                <p class="card-hint">{g.gift.terms[lang]}</p>
                {g.orderNo ? <p><a class="link" href={`/account/orders/${g.orderNo}`}>{ct(lang, "gift.openOrder", { no: g.orderNo })}</a></p> : null}
                {g.ticketNo ? <p><a class="link" href={`/account/support/${g.ticketNo}`}>{ct(lang, "gift.openTicket", { no: g.ticketNo })}</a></p> : null}
                {g.state === "active" && rule.kind !== "service" ? (
                  <>
                    <p>{ct(lang, "gift.howOrder", { items: rule.requires.map((s) => packageNames[s] ?? s).join(" + ") })}</p>
                    <p><a class="btn btn-primary btn-sm" href={`/${lang}/pricing`}>{ct(lang, "gift.toPricing")}</a></p>
                  </>
                ) : null}
                {g.state === "active" && rule.kind === "service" && verified ? (
                  <form class="contact-form cp-form" method="post" action={`/account/gifts/${g.code}/use`}>
                    <Csrf token={csrf} />
                    <p class="card-hint">{ct(lang, "gift.howService")}</p>
                    <label>
                      {ct(lang, "gift.details")}
                      <textarea name="details" rows={3} maxlength={1000}></textarea>
                    </label>
                    <button type="submit" class="btn btn-primary btn-sm">{ct(lang, "gift.send")}</button>
                  </form>
                ) : null}
              </section>
            );
          })}
          {verified ? (
            <form class="glass-card contact-form cp-form" method="post" action="/account/gifts/add">
              <Csrf token={csrf} />
              <h2>{ct(lang, "gift.add.title")}</h2>
              <p class="card-hint">{ct(lang, "gift.add.hint")}</p>
              <label>
                {ct(lang, "gift.code")}
                <input type="text" name="code" placeholder="GIFT-XXXX-XXXX" maxlength={40} autocomplete="off" autocapitalize="characters" required />
              </label>
              <button type="submit" class="btn btn-glass btn-sm">{ct(lang, "gift.add.button")}</button>
            </form>
          ) : null}
        </div>
      </PanelFrame>
    </Shell>
  );
}
