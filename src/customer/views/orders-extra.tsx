/** @jsxImportSource hono/jsx */
// Customer pages of stage E: cancel confirmation and handover. Prototype: order-cancel, order-handover, order-handover-done.
import type { Lang } from "../../i18n/strings";
import type { HandoverView } from "../commerce/handover";
import { fmtDate, orderTitle, type OrderView } from "../commerce/orders";
import { ct } from "../i18n";
import type { PanelState } from "../panel";
import { PanelFrame, Shell } from "./layout";
import { Csrf, Notice, money } from "./ui";

interface Base { lang: Lang; csrf: string; path: string; panel: PanelState }

export function CancelPage({ lang, csrf, path, panel, order, paid }: Base & { order: OrderView; paid: boolean }) {
  const title = orderTitle(order, lang);
  const final = order.status === "final_payment_due";
  return (
    <Shell lang={lang} title={ct(lang, "cx.title")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="orders" csrf={csrf} path={path} panel={panel}>
        <a class="back-link-top" href={`/account/orders/${order.publicNo}`}>{ct(lang, "cx.back", { order: order.publicNo })}</a>
        <h1 class="acct-title">{ct(lang, "cx.title")}</h1>
        <p class="order-meta">{title} · {order.publicNo} · {order.sellerName}</p>
        <section class="glass-card cp-card">
          <p>{ct(lang, "cx.lead")}</p>
          <dl class="kv cx-rules">
            <dt class={!paid ? "cx-now" : undefined}>{ct(lang, "cx.r1h")}</dt><dd>{ct(lang, "cx.r1")}</dd>
            <dt class={paid && !final ? "cx-now" : undefined}>{ct(lang, "cx.r2h")}{paid && !final ? ` · ${ct(lang, "cx.here")}` : ""}</dt><dd>{ct(lang, "cx.r2")}</dd>
            <dt class={final ? "cx-now" : undefined}>{ct(lang, "cx.r3h")}{final ? ` · ${ct(lang, "cx.here")}` : ""}</dt><dd>{ct(lang, "cx.r3")}</dd>
          </dl>
          <p class="muted">{ct(lang, "cx.agreed")}</p>
          <form method="post" action={`/account/orders/${order.publicNo}/cancel`} class="cp-form">
            <Csrf token={csrf} />
            <label class="field">
              <span>{ct(lang, "cx.reason")}</span>
              <textarea name="reason" rows={3} maxlength={300} />
            </label>
            <div class="cp-actions">
              <a class="btn btn-glass" href={`/account/orders/${order.publicNo}`}>{ct(lang, "cx.keep")}</a>
              <button type="submit" class="btn btn-primary">{ct(lang, "cx.yes")}</button>
            </div>
          </form>
        </section>
      </PanelFrame>
    </Shell>
  );
}

export function CancelBlockedPage({ lang, csrf, path, panel, order, already }: Base & { order: OrderView; already: boolean }) {
  return (
    <Shell lang={lang} title={ct(lang, "cx.title")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="orders" csrf={csrf} path={path} panel={panel}>
        <a class="back-link-top" href={`/account/orders/${order.publicNo}`}>{ct(lang, "cx.back", { order: order.publicNo })}</a>
        <h1 class="acct-title">{ct(lang, "cx.title")}</h1>
        <Notice kind="info">{ct(lang, already ? "cx.asked" : "cx.closed")}</Notice>
      </PanelFrame>
    </Shell>
  );
}

function Step({ n, done, children }: { n: number; done: boolean; children: import("hono/jsx").Child }) {
  return (
    <li class={done ? "ho-step ho-step--done" : "ho-step"}>
      <span class="ho-n" aria-hidden="true">{done ? "✓" : n}</span>
      <div>{children}</div>
    </li>
  );
}

export function HandoverPage({ lang, csrf, path, panel, order, handover, email, link, notice }: Base & { order: OrderView; handover: HandoverView; email: string; link: string | null; notice: boolean }) {
  const confirmed = handover.confirmedAt != null;
  const removed = handover.removedAt != null;
  return (
    <Shell lang={lang} title={ct(lang, "ho.title")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="orders" csrf={csrf} path={path} panel={panel}>
        <a class="back-link-top" href="/account/orders">{ct(lang, "ord.back")}</a>
        <h1 class="acct-title">{orderTitle(order, lang)}</h1>
        <p class="order-meta">{order.publicNo} · {order.sellerName} · {ct(lang, "ho.completed", { date: fmtDate(lang, order.completedAt ?? order.updatedAt) })}</p>
        {notice ? <Notice kind="ok" role="status">{ct(lang, "ord.n.confirmed")}</Notice> : null}
        <section class="glass-card cp-card">
          <h2>{ct(lang, "ho.title")}</h2>
          <p>{ct(lang, "ho.lead")}</p>
          <ol class="ho-steps">
            <Step n={1} done>
              <strong>{ct(lang, "ho.s1")}</strong>
              <small>{fmtDate(lang, handover.lastSentAt)} · {email}</small>
            </Step>
            <Step n={2} done={confirmed}>
              <strong>{ct(lang, "ho.s2")}</strong>
              <small>{ct(lang, "ho.s2d")}</small>
              {confirmed ? <small>{ct(lang, "ho.done")}</small> : link ? <a class="btn btn-primary btn-sm" href={link} rel="noopener noreferrer" target="_blank">{ct(lang, "ho.s2b")}</a> : null}
            </Step>
            <Step n={3} done={confirmed}>
              <strong>{ct(lang, "ho.s3")}</strong>
              {confirmed ? (
                <small>{ct(lang, "ho.s3c", { date: fmtDate(lang, handover.confirmedAt!) })}</small>
              ) : (
                <>
                  <small>{ct(lang, "ho.s3d")}</small>
                  <form method="post" action={`/account/orders/${order.publicNo}/handover`}>
                    <Csrf token={csrf} />
                    <button type="submit" class="btn btn-primary btn-sm">{ct(lang, "ho.s3b")}</button>
                  </form>
                </>
              )}
            </Step>
            <Step n={4} done={removed}>
              <strong>{ct(lang, "ho.s4")}</strong>
              <small>{removed ? ct(lang, "ho.s4done", { date: fmtDate(lang, handover.removedAt!) }) : ct(lang, "ho.s4d")}</small>
            </Step>
          </ol>
        </section>
        <section class="glass-card cp-card">
          <h2>{ct(lang, "ho.pay")}</h2>
          <dl class="kv">
            <dt>{ct(lang, "ho.total")}</dt><dd class="big">{money(lang, order.totalCents, order.currency)}</dd>
            <dt>{ct(lang, "ho.status")}</dt><dd>{ct(lang, "ho.paidFull")}</dd>
          </dl>
          <p><a class="link" href="/account/payments">{ct(lang, "ho.receipts")}</a></p>
        </section>
        <section class="glass-card cp-card">
          <h2>{ct(lang, "ho.help")}</h2>
          <p>{ct(lang, "ho.helpText")} <a class="link" href={`/account/orders/${order.publicNo}`}>{ct(lang, "ho.helpLink")}</a></p>
        </section>
      </PanelFrame>
    </Shell>
  );
}
