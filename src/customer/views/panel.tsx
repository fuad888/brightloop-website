/** @jsxImportSource hono/jsx */
// Panel pages of stage C: notification centre, placeholder sections (orders, messages, payments, support) and the
// log-out confirmation. Prototype: notifications, orders, messages, payments, support.
import type { Child } from "hono/jsx";
import type { Lang } from "../../i18n/strings";
import { ct, type CKey } from "../i18n";
import { FILTERS, type NotifFilter } from "../notifications/kinds";
import type { NotificationItem } from "../notifications/store";
import type { PanelState } from "../panel";
import { CenterFrame, PanelFrame, Shell, type PanelKey } from "./layout";
import { renderNotification } from "./notif";
import { Csrf, LocalTime } from "./ui";

interface Base { lang: Lang; csrf: string; path: string; panel: PanelState }

const FILTER_LABEL: Record<Exclude<NotifFilter, "unread">, CKey> = {
  all: "nt.f.all", payment: "nt.f.payment", support: "nt.f.support", order: "nt.f.order", account: "nt.f.account", news: "nt.f.news",
};
const CATEGORY_LABEL: Record<NotificationItem["category"], CKey> = {
  payment: "nt.f.payment", support: "nt.f.support", order: "nt.f.order", account: "nt.f.account", news: "nt.f.news", receipt: "nt.f.receipt",
};

export function NotificationsPage({ lang, csrf, path, panel, items, filter }: Base & { items: NotificationItem[]; filter: NotifFilter }) {
  return (
    <Shell lang={lang} title={ct(lang, "nt.title")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="notifications" csrf={csrf} path={path} panel={panel}>
        <div class="order-head">
          <div>
            <h1 class="acct-title">{ct(lang, "nt.title")}</h1>
            {panel.unread > 0 ? <p class="acct-lead mb-0">{ct(lang, "nav.unread", { n: panel.unread })}</p> : null}
          </div>
          {panel.unread > 0 ? (
            <form class="plain-form" method="post" action="/account/notifications/read-all">
              <Csrf token={csrf} />
              <button type="submit" class="btn btn-glass btn-sm">{ct(lang, "nt.markAll")}</button>
            </form>
          ) : null}
        </div>
        <p class="cp-explain mw-720">{ct(lang, "nt.explain")}</p>
        <nav class="btn-row mb-14" aria-label={ct(lang, "nt.filterAria")}>
          {FILTERS.map((f) => (
            <a
              class={`status-badge ${filter === f ? "status-badge--in_progress" : "status-badge--planned"}`}
              href={f === "all" ? "/account/notifications" : `/account/notifications?f=${f}`}
              aria-current={filter === f ? "true" : undefined}
            >
              {f === "unread" ? ct(lang, "nt.f.unread", { n: panel.unread }) : ct(lang, FILTER_LABEL[f])}
            </a>
          ))}
        </nav>
        <section class="glass-card cp-card">
          {items.length === 0 ? (
            <div class="cp-empty">{ct(lang, "ov.notEmpty")}</div>
          ) : (
            <ul class="cp-list">
              {items.map((n) => (
                <li class={n.read ? "cp-row notif" : "cp-row notif notif--unread"}>
                  <span>
                    {n.read ? null : (
                      <>
                        <span class="dot" aria-hidden="true"></span>
                        <span class="sr-only">{ct(lang, "nt.unreadSr")}</span>
                      </>
                    )}
                    <span class="status-badge status-badge--planned">{ct(lang, CATEGORY_LABEL[n.category])}</span> {renderNotification(lang, n)}
                    <small><LocalTime ms={n.createdAt} lang={lang} kind="datetime" /></small>
                  </span>
                  <span class="notif-actions">
                    {n.read ? (
                      n.link ? <a class="link" href={n.link}>{ct(lang, "del.open")}</a> : null
                    ) : (
                      <>
                        {n.link ? (
                          <form class="plain-form" method="post" action="/account/notifications/read">
                            <Csrf token={csrf} />
                            <input type="hidden" name="id" value={n.publicId} />
                            <input type="hidden" name="open" value="1" />
                            <button type="submit" class="link-btn">{ct(lang, "del.open")}</button>
                          </form>
                        ) : null}
                        <form class="plain-form" method="post" action="/account/notifications/read">
                          <Csrf token={csrf} />
                          <input type="hidden" name="id" value={n.publicId} />
                          <input type="hidden" name="filter" value={filter} />
                          <button type="submit" class="btn btn-glass btn-sm">{ct(lang, "nt.markOne")}</button>
                        </form>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </PanelFrame>
    </Shell>
  );
}

/** A section whose real pages arrive in a later stage: title, the prototype's lead text and an honest empty state. */
export function SectionPage({ lang, csrf, path, panel, active, title, lead, children }: Base & { active: PanelKey; title: string; lead?: string; children: Child }) {
  return (
    <Shell lang={lang} title={title} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active={active} csrf={csrf} path={path} panel={panel}>
        <h1 class="acct-title">{title}</h1>
        {lead ? <p class="acct-lead">{lead}</p> : null}
        <section class="glass-card cp-card">{children}</section>
      </PanelFrame>
    </Shell>
  );
}

/** Confirmation for the "Log out" links of the public header (a link must not change state, so logging out is a POST). */
export function LogoutPage({ lang, csrf }: { lang: Lang; csrf: string }) {
  return (
    <Shell lang={lang} title={ct(lang, "nav.logout")} account={{ csrf }} path="/account/logout">
      <CenterFrame>
        <div class="glass-card cp-center">
          <h1 class="acct-title">{ct(lang, "nav.logout")}</h1>
          <p class="cp-center-text">{ct(lang, "logout.text")}</p>
          <form class="cp-actions cp-actions--center plain-form" method="post" action="/account/logout">
            <Csrf token={csrf} />
            <a class="btn btn-glass" href="/account">{ct(lang, "logout.stay")}</a>
            <button type="submit" class="btn btn-primary">{ct(lang, "nav.logout")}</button>
          </form>
        </div>
      </CenterFrame>
    </Shell>
  );
}
