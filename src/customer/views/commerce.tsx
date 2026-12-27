/** @jsxImportSource hono/jsx */
// Cart, checkout, orders, payments and receipts. Prototype: cart, cart-guest, checkout, checkout-unverified, checkout-done,
// orders, order, payments, payment-deposit, payment-reported, payment-request, receipt.
import type { Child } from "hono/jsx";
import type { Lang } from "../../i18n/strings";
import { pick } from "../commerce/catalog";
import type { CartLine, CartView, SellerGroup } from "../commerce/cart";
import type { CheckoutGifts, OrderGift } from "../commerce/gifts";
import { dueNow, plainAmount, splitDeposit } from "../commerce/money";
import { customerStatus, fmtDate, orderTitle, unpaidDeadline, type HistoryRow, type OrderView, type Person } from "../commerce/orders";
import { ChatSection, FilesSection, FormsSection, type ChatForm, type FileItem } from "./collab";
import type { MessageView } from "../collab/chat";
import type { ResponseView } from "../collab/forms";
import type { HistoryItem, ReceiptView, ReportView, RequestView } from "../commerce/payments";
import type { HandoverView } from "../commerce/handover";
import type { RefundView } from "../commerce/workflow";
import { STATUS_KEY } from "../dashboard";
import { ct, type CKey } from "../i18n";
import type { PanelState } from "../panel";
import { CenterFrame, PanelFrame, Shell } from "./layout";
import { Csrf, LocalTime, Notice, fill, money } from "./ui";

interface Base { lang: Lang; csrf: string; path: string; panel: PanelState }
const USD = "USD";
const $ = (lang: Lang, cents: number) => money(lang, cents, USD);

// ---------- cart ----------

export function CartPage({ lang, csrf, path, panel, loggedIn, view, error }: Omit<Base, "csrf" | "panel"> & { csrf: string; panel: PanelState | null; loggedIn: boolean; view: CartView; error?: string }) {
  const lines = view.lines;
  const sellers = new Map<string, CartLine[]>();
  for (const l of lines) {
    const k = String(l.pkg.sellerUserId ?? 0);
    sellers.set(k, [...(sellers.get(k) ?? []), l]);
  }
  const groups = [...sellers.values()];
  const total = lines.reduce((s, l) => s + l.pkg.amountCents, 0);
  const deposit = groups.reduce((s, g) => s + splitDeposit(g.reduce((x, l) => x + l.pkg.amountCents, 0)).deposit, 0);
  const body = (
    <>
      <h1 class="acct-title">{ct(lang, "cart.title")}</h1>
      <p class="acct-lead">{ct(lang, "cart.lead")}</p>
      {error ? <Notice kind="error">{error}</Notice> : null}
      {view.stale.length ? <Notice kind="warn">{ct(lang, "cart.stale")}</Notice> : null}
      {!loggedIn && lines.length ? (
        <Notice kind="info">
          <p>{ct(lang, "cart.guest")}</p>
          <div class="cp-actions">
            <a class="btn btn-primary btn-sm" href="/account/login?next=/cart">{ct(lang, "cart.logIn")}</a>
            <a class="btn btn-glass btn-sm" href="/account/register?next=/cart">{ct(lang, "cart.create")}</a>
          </div>
        </Notice>
      ) : null}
      {lines.length === 0 ? (
        <section class="glass-card cp-card">
          <div class="cp-empty">
            {ct(lang, "cart.empty")}
            <br />
            <a class="btn btn-primary btn-sm" href={`/${lang}/pricing`}>{ct(lang, "ov.seeServices")}</a>
          </div>
        </section>
      ) : (
        <div class="cp-grid">
          <div class="cp-stack">
            {groups.length > 1 ? (
              <div class="split-note">
                <span aria-hidden="true">ℹ️</span>
                <span>{fill(ct(lang, "cart.split"), { orders: <strong>{ct(lang, "cart.splitOrders", { n: groups.length })}</strong>, once: <strong>{ct(lang, "cart.splitOnce")}</strong> })}</span>
              </div>
            ) : null}
            {groups.map((g, i) => (
              <section class="glass-card cp-card" aria-labelledby={`s${i}`}>
                <div class="seller-head">
                  <h2 id={`s${i}`}>{g[0].pkg.sellerName}</h2>
                  {groups.length > 1 ? <span class="muted">{ct(lang, "cart.orderOf", { i: i + 1, n: groups.length })}</span> : null}
                </div>
                {g.map((l) => (
                  <div class="cart-item">
                    <div>
                      <h3>{pick(l.pkg.names, lang)}</h3>
                      <p>{ct(lang, "cart.package", { desc: pick(l.pkg.descs, lang).split("\n")[0] })}</p>
                    </div>
                    <span class="money">{$(lang, l.pkg.amountCents)}</span>
                    <div class="actions">
                      <span class="muted">{ct(lang, "cart.depositNow", { amount: $(lang, splitDeposit(l.pkg.amountCents).deposit) })}</span>
                      <form class="plain-form" method="post" action="/cart/remove">
                        {csrf ? <Csrf token={csrf} /> : null}
                        <input type="hidden" name="price_id" value={l.priceId} />
                        <button type="submit" class="link-btn" aria-label={ct(lang, "cart.removeAria", { name: pick(l.pkg.names, lang) })}>{ct(lang, "cart.remove")}</button>
                      </form>
                    </div>
                  </div>
                ))}
              </section>
            ))}
            <p class="muted">{ct(lang, "cart.once")}</p>
            <p class="muted">
              {ct(lang, "cart.bigger")} <a class="link" href={`/${lang}/contact`}>{ct(lang, "cart.quote")}</a> {ct(lang, "cart.quoteNote")}
            </p>
          </div>
          <aside class="glass-card cp-card sticky-card" aria-label={ct(lang, "cart.summary")}>
            <h2>{ct(lang, "cart.summary")}</h2>
            <div class="sum-row"><span>{ct(lang, "cart.items")}</span><span class="money">{$(lang, total)}</span></div>
            <div class="sum-row"><span>{ct(lang, "cart.dueToday")}</span><span class="money">{$(lang, deposit)}</span></div>
            <div class="sum-row"><span>{ct(lang, "cart.remaining")}<small>{ct(lang, "cart.remainingHint")}</small></span><span class="money">{$(lang, total - deposit)}</span></div>
            <div class="sum-row sum-row--total"><span>{ct(lang, "cart.total")}</span><span class="money">{$(lang, total)}</span></div>
            {groups.length > 1 ? <p class="muted is7">{ct(lang, groups.length === 2 ? "cart.onePay2" : "cart.onePayN")}</p> : null}
            <p class="muted is8">{ct(lang, "cart.vat")}</p>
            <a href={loggedIn ? "/cart/checkout" : "/account/login?next=/cart/checkout"} class="btn btn-primary btn-block">{ct(lang, loggedIn ? "cart.checkout" : "cart.loginToOrder")}</a>
          </aside>
        </div>
      )}
    </>
  );
  return (
    <Shell lang={lang} title={ct(lang, "cart.title")} account={loggedIn ? { csrf } : null} path={path}>
      {loggedIn && panel ? <PanelFrame lang={lang} active="orders" csrf={csrf} path={path} panel={panel}>{body}</PanelFrame> : <CenterFrame>{body}</CenterFrame>}
    </Shell>
  );
}

// ---------- checkout ----------

/** The customer's gifts against this cart. Everything is a plain link: choosing or removing one reloads the page. */
function CheckoutGiftCard({ lang, gifts, packageNames }: { lang: Lang; gifts: CheckoutGifts; packageNames: Record<string, string> }) {
  const { applied, usable, waiting } = gifts;
  if (!usable.length && !waiting.length) return null;
  const others = usable.filter((u) => u.code !== applied?.code);
  return (
    <section class="glass-card cp-card">
      <h2>{ct(lang, "gift.co.title")}</h2>
      {applied ? (
        <>
          <p><strong>{applied.gift.name[lang]}</strong> <span class="muted">({applied.code})</span></p>
          <p class="card-hint">{applied.discountCents ? ct(lang, "gift.co.off", { amount: $(lang, applied.discountCents) }) : ct(lang, "gift.co.benefit")}</p>
          <p><a class="link" href="/cart/checkout?gift=none">{ct(lang, "gift.co.remove")}</a></p>
        </>
      ) : usable.length ? <p class="card-hint">{ct(lang, "gift.co.none")}</p> : null}
      {others.map((u) => (
        <p><a class="link" href={`/cart/checkout?gift=${encodeURIComponent(u.code)}`}>{ct(lang, "gift.co.use", { name: u.gift.name[lang] })}</a></p>
      ))}
      {waiting.map((w) => (
        <p class="card-hint">{ct(lang, "gift.co.waiting", { name: w.gift.name[lang], items: w.missing.map((s) => packageNames[s] ?? s).join(", ") })}</p>
      ))}
    </section>
  );
}

export function CheckoutPage({ lang, csrf, path, panel, groups, gifts, packageNames, person, min, max, idemKey, cartHash, error, chosen, termsUrl, refundUrl }: Base & { groups: SellerGroup[]; gifts: CheckoutGifts; packageNames: Record<string, string>; person: Person; min: number; max: number; idemKey: string; cartHash: string; error?: string; chosen?: string; termsUrl: string; refundUrl: string }) {
  const total = max;
  const off = gifts.applied?.discountCents ?? 0;
  return (
    <Shell lang={lang} title={ct(lang, "co.title")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="orders" csrf={csrf} path={path} panel={panel}>
        <h1 class="acct-title">{ct(lang, "co.title")}</h1>
        <p class="acct-lead">{ct(lang, "co.lead")}</p>
        {error ? <Notice kind="error">{error}</Notice> : null}
        <div class="cp-grid">
          <div class="cp-stack">
            <section class="glass-card cp-card">
              <h2>{ct(lang, "co.orders")}</h2>
              <ul class="cp-list">
                {groups.map((g) => (
                  <li class="cp-row">
                    <span>
                      <strong>{g.lines.map((l) => pick(l.pkg.names, lang)).join(", ")}</strong>
                      <small>{ct(lang, "co.rowSub", { seller: g.sellerName, total: $(lang, g.totalCents), deposit: $(lang, g.depositCents) })}</small>
                    </span>
                    <span class="money">{$(lang, g.depositCents)}</span>
                  </li>
                ))}
              </ul>
            </section>
            <CheckoutGiftCard lang={lang} gifts={gifts} packageNames={packageNames} />
            <section class="glass-card cp-card">
              <h2>{ct(lang, "co.invoice")}</h2>
              <dl class="kv">
                {person.accountType === "company" ? (
                  <>
                    <dt>{ct(lang, "co.company")}</dt><dd>{person.companyName}</dd>
                    {person.voen ? <><dt>{ct(lang, "co.voen")}</dt><dd>{person.voen}</dd></> : null}
                    <dt>{ct(lang, "co.contact")}</dt><dd>{person.customer}</dd>
                  </>
                ) : (
                  <><dt>{ct(lang, "co.name")}</dt><dd>{person.customer}</dd></>
                )}
                <dt>{ct(lang, "co.email")}</dt><dd>{person.email} ✓</dd>
              </dl>
              <p class="is9"><a class="link" href="/account/profile">{ct(lang, "co.edit")}</a></p>
            </section>
            <form class="glass-card contact-form cp-form" method="post" action="/cart/checkout" data-gate="">
              <Csrf token={csrf} />
              <input type="hidden" name="key" value={idemKey} />
              <input type="hidden" name="cart_hash" value={cartHash} />
              <input type="hidden" name="gift" value={gifts.applied?.code ?? "none"} />
              <fieldset class="amount-pick">
                <legend><h2>{ct(lang, "co.howMuch")}</h2></legend>
                <p class="card-hint">{ct(lang, "co.howMuchHint")}</p>
                <div class="quick-btns">
                  <button type="button" class="ghost-btn ghost-btn--on" data-amount={plainAmount(min)}>{ct(lang, "co.pct", { p: 50, amount: $(lang, min) })}</button>
                  <button type="button" class="ghost-btn" data-amount={plainAmount(max)}>{ct(lang, "co.pct", { p: 100, amount: $(lang, max) })}</button>
                </div>
                <label class="amt-input">
                  {ct(lang, "co.amount")}
                  <input type="text" inputmode="decimal" name="amount" value={chosen ?? plainAmount(min)} autocomplete="off" required />
                  <span class="hint">{ct(lang, "co.min", { amount: $(lang, min) })}</span>
                </label>
              </fieldset>
              <h2>{ct(lang, "co.before")}</h2>
              <p class="card-hint">{ct(lang, "co.beforeHint")}</p>
              <label class="check"><input type="checkbox" name="terms" value="1" data-gate-req="" required /> <span>{fill(ct(lang, "co.agreeTerms"), { link: <a href={termsUrl} target="_blank" rel="noopener">{ct(lang, "co.terms")}</a> })} <span class="req" aria-hidden="true">*</span></span></label>
              <label class="check"><input type="checkbox" name="refund" value="1" data-gate-req="" required /> <span>{fill(ct(lang, "co.agreeRefund"), { link: <a href={refundUrl} target="_blank" rel="noopener">{ct(lang, "co.refund")}</a> })} <span class="req" aria-hidden="true">*</span></span></label>
              <label class="check"><input type="checkbox" name="start_now" value="1" /> <span>{ct(lang, "co.startNow")}</span></label>
              <button type="submit" class="btn btn-primary" data-gate-btn="">{ct(lang, "co.place")}</button>
              <p class="form-note is4">{ct(lang, "co.gateNote")}</p>
            </form>
          </div>
          <aside class="glass-card cp-card sticky-card" aria-label={ct(lang, "cart.summary")}>
            <h2>{ct(lang, "co.next")}</h2>
            <div class="sum-row"><span>{ct(lang, "cart.dueToday")}</span><span class="money">{$(lang, min)}</span></div>
            <div class="sum-row"><span>{ct(lang, "co.laterIfMin")}</span><span class="money">{$(lang, total - min)}</span></div>
            {off ? <div class="sum-row"><span>{ct(lang, "gift.row")}</span><span class="money">−{$(lang, off)}</span></div> : null}
            <div class="sum-row sum-row--total"><span>{ct(lang, "cart.total")}</span><span class="money">{$(lang, total)}</span></div>
            <p class="muted is10">{ct(lang, "cart.vat")}</p>
            <div class="notice notice--info is11"><p>{fill(ct(lang, "co.noCard"), { contact: <strong>{ct(lang, "co.noCardContact")}</strong> })}</p></div>
          </aside>
        </div>
      </PanelFrame>
    </Shell>
  );
}

export function CheckoutUnverifiedPage({ lang, csrf, path, panel, email, count, total, deposit }: Base & { email: string; count: number; total: number; deposit: number }) {
  return (
    <Shell lang={lang} title={ct(lang, "co.title")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="orders" csrf={csrf} path={path} panel={panel}>
        <h1 class="acct-title">{ct(lang, "co.title")}</h1>
        <Notice kind="warn" role="status">
          <p><strong>{ct(lang, "co.unverifiedTitle")}</strong> {ct(lang, "co.unverifiedText", { email })}</p>
          <div class="cp-actions">
            <a class="btn btn-primary btn-sm" href="/account/verify">{ct(lang, "co.enterCode")}</a>
            <form class="plain-form" method="post" action="/account/verify/resend">
              <Csrf token={csrf} />
              <button type="submit" class="btn btn-glass btn-sm">{ct(lang, "co.resend")}</button>
            </form>
          </div>
        </Notice>
        <section class="glass-card cp-card">
          <h2>{ct(lang, "co.cartWaiting", { n: count, total: $(lang, total) })}</h2>
          <p class="card-hint">{ct(lang, "co.cartWaitingHint", { deposit: $(lang, deposit) })}</p>
          <a class="btn btn-glass btn-sm" href="/cart">{ct(lang, "cart.view")}</a>
        </section>
      </PanelFrame>
    </Shell>
  );
}

export function CheckoutDonePage({ lang, csrf, path, panel, email, orders, minTotal }: Base & { email: string; orders: OrderView[]; minTotal: number }) {
  return (
    <Shell lang={lang} title={ct(lang, "done.title")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="orders" csrf={csrf} path={path} panel={panel}>
        <section class="glass-card glass-card--accent cp-card is12" role="status">
          <span aria-hidden="true" class="is13">✅</span>
          <h1 class="acct-title is9">{ct(lang, "done.title")}</h1>
          <p class="is14">{ct(lang, "done.lead")}</p>
          <p class="muted is15">{ct(lang, "done.sent", { email })}</p>
        </section>
        <div class="cp-grid cp-grid--even is16">
          <section class="glass-card cp-card">
            <h2>{orders.length > 1 ? ct(lang, "done.your", { n: orders.length }) : ct(lang, "done.your1")}</h2>
            <ul class="cp-list">
              {orders.map((o) => (
                <li class="cp-row">
                  <span><strong>{orderTitle(o, lang)}</strong><small>{o.sellerName} · {o.publicNo}</small></span>
                  <span class={`status-badge status-badge--${customerStatus(o.status)}`}>{ct(lang, STATUS_KEY[customerStatus(o.status)])}</span>
                </li>
              ))}
            </ul>
          </section>
          <section class="glass-card cp-card">
            <h2>{ct(lang, "co.next")}</h2>
            <ol class="check-list is5">
              <li>{ct(lang, "done.next1", { amount: $(lang, minTotal) })}</li>
              <li>{ct(lang, "done.next2")}</li>
              <li>{ct(lang, "done.next3")}</li>
            </ol>
          </section>
        </div>
        <div class="cp-actions is16">
          <a class="btn btn-primary" href="/account/orders">{ct(lang, "done.viewOrders")}</a>
          <a class="btn btn-glass" href={`/${lang}/services`}>{ct(lang, "done.backServices")}</a>
        </div>
      </PanelFrame>
    </Shell>
  );
}

// ---------- orders ----------

const STATUS_ORDER = ["deposit", "input", "in_progress", "review", "final", "done", "cancelled"] as const;
const GUIDE_KEY = { deposit: "ord.g.deposit", input: "ord.g.input", in_progress: "ord.g.in_progress", review: "ord.g.review", final: "ord.g.final", done: "ord.g.done", cancelled: "ord.g.cancelled" } as const satisfies Record<(typeof STATUS_ORDER)[number], CKey>;

export function StatusBadge({ lang, order }: { lang: Lang; order: Pick<OrderView, "status"> }) {
  const s = customerStatus(order.status);
  return <span class={`status-badge status-badge--${s}`}>{ct(lang, STATUS_KEY[s])}</span>;
}

export function OrdersPage({ lang, csrf, path, panel, orders }: Base & { orders: OrderView[] }) {
  return (
    <Shell lang={lang} title={ct(lang, "sec.ordersTitle")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="orders" csrf={csrf} path={path} panel={panel}>
        <h1 class="acct-title">{ct(lang, "sec.ordersTitle")}</h1>
        <p class="acct-lead">{ct(lang, "sec.ordersLead")}</p>
        {orders.length === 0 ? (
          <section class="glass-card cp-card">
            <div class="cp-empty">
              <span class="big" aria-hidden="true">📦</span>
              {ct(lang, "ov.ordersEmpty")}
              <br />
              <a class="btn btn-primary btn-sm" href={`/${lang}/pricing`}>{ct(lang, "ov.seeServices")}</a>
            </div>
          </section>
        ) : (
          <div class="table-scroll">
            <table class="cp-table">
              <thead><tr><th>{ct(lang, "ord.thOrder")}</th><th>{ct(lang, "ord.thSeller")}</th><th class="num">{ct(lang, "ord.thTotal")}</th><th>{ct(lang, "ord.thStatus")}</th><th>{ct(lang, "ord.thUpdated")}</th><th></th></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr>
                    <td><strong>{orderTitle(o, lang)}</strong><br /><small class="muted">{o.publicNo}</small></td>
                    <td>{o.sellerName}</td>
                    <td class="num money">{$(lang, o.totalCents)}</td>
                    <td><StatusBadge lang={lang} order={o} /></td>
                    <td><LocalTime ms={o.updatedAt} lang={lang} kind="date" /></td>
                    <td><a class="link" href={`/account/orders/${o.publicNo}`}>{ct(lang, "ord.open")}</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <section class="glass-card cp-card is16">
          <h2>{ct(lang, "ord.guide")}</h2>
          <ul class="cp-list">
            {STATUS_ORDER.map((s) => (
              <li class="cp-row">
                <span><span class={`status-badge status-badge--${s}`}>{ct(lang, STATUS_KEY[s])}</span></span>
                <span class="is17">{ct(lang, GUIDE_KEY[s])}</span>
              </li>
            ))}
          </ul>
        </section>
      </PanelFrame>
    </Shell>
  );
}

const STEPS = [
  { key: "ord.step.deposit", at: 0 }, { key: "ord.step.progress", at: 1 }, { key: "ord.step.review", at: 2 }, { key: "ord.step.final", at: 3 }, { key: "ord.step.done", at: 4 },
] as const satisfies readonly { key: CKey; at: number }[];
const STEP_OF: Record<ReturnType<typeof customerStatus>, number> = { deposit: 0, input: 1, in_progress: 1, review: 2, final: 3, done: 5, cancelled: -1 };

const HIST_KEY: Record<string, CKey> = {
  checkout: "ord.hist.checkout", deposit_recorded: "ord.hist.deposit_recorded", final_recorded: "ord.hist.final_recorded",
  final_requested: "ord.hist.final_requested", unpaid_14_days: "ord.hist.unpaid_14_days",
  customer_cancelled: "ord.hist.customer_cancelled", cancel_requested: "ord.hist.cancel_requested", cancel_rejected: "ord.hist.cancel_rejected",
  refund_recorded: "ord.hist.refund_recorded", seller_changed: "ord.hist.seller_changed", admin_cancelled: "ord.hist.admin_cancelled",
};
/** One line of the history: work-status changes show the (translated) status, everything else a fixed text per label. */
function histLine(lang: Lang, h: HistoryRow): string {
  if (h.actorLabel === "work_status") return ct(lang, "ord.hist.work_status", { status: ct(lang, STATUS_KEY[customerStatus(h.status as OrderView["status"])]) });
  return ct(lang, HIST_KEY[h.actorLabel] ?? "ord.hist.other");
}

/** The refund proposal as a card (stage G renders the same row as a chat message). */
function RefundCard({ lang, csrf, order, refund }: { lang: Lang; csrf: string; order: OrderView; refund: RefundView }) {
  const open = refund.status === "proposed" || refund.status === "discussing";
  return (
    <div class="refund-card" id="refund">
      <span class="rf-tag">{ct(lang, "rf.tag")}</span>
      <span class="money money--big">{$(lang, refund.amountCents)}</span>
      {refund.reason ? <p>{refund.reason}</p> : null}
      {open ? (
        <form method="post" action={`/account/orders/${order.publicNo}/refund`} class="cp-actions">
          <Csrf token={csrf} />
          <input type="hidden" name="refund" value={String(refund.id)} />
          <button type="submit" name="action" value="agree" class="btn btn-primary btn-sm">{ct(lang, "rf.agree")}</button>
          {refund.status === "proposed" ? <button type="submit" name="action" value="discuss" class="btn btn-glass btn-sm">{ct(lang, "rf.discuss")}</button> : null}
        </form>
      ) : null}
      {refund.status === "discussing" ? <p class="muted">{ct(lang, "rf.discussing")}</p> : null}
      {refund.status === "agreed" && refund.agreedAt ? <p class="muted">{ct(lang, "rf.agreed", { date: fmtDate(lang, refund.agreedAt) })}</p> : null}
      {refund.status === "recorded" ? <p class="muted">{ct(lang, "rf.recorded", { amount: $(lang, refund.amountCents), reference: refund.reference })}</p> : null}
    </div>
  );
}

export interface OrderCollab { messages: MessageView[]; refunds: RefundView[]; forms: ResponseView[]; files: FileItem[]; canPost: boolean; code: string | null }

export function OrderPage({ lang, csrf, path, panel, order, history, receipts, reported, rejected, refund, handover, notice, collab, gift }: Base & { gift: OrderGift | null; collab: OrderCollab | null; order: OrderView; history: HistoryRow[]; receipts: string[]; reported: boolean; rejected: ReportView | null; refund: RefundView | null; handover: HandoverView | null; notice: "cancelled" | "requested" | "agreed" | "discussing" | "confirmed" | null }) {
  const status = customerStatus(order.status);
  const step = STEP_OF[status];
  const due = dueNow(order);
  const first = order.items[0];
  return (
    <Shell lang={lang} title={orderTitle(order, lang)} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="orders" csrf={csrf} path={path} panel={panel}>
        <a class="back-link-top" href="/account/orders">{ct(lang, "ord.back")}</a>
        <div class="order-head">
          <div>
            <h1 class="acct-title">{orderTitle(order, lang)}</h1>
            <p class="order-meta">{ct(lang, "ord.meta", { order: order.publicNo, seller: order.sellerName, date: fmtDate(lang, order.createdAt) })}</p>
          </div>
          <span class="cp-actions">
            <StatusBadge lang={lang} order={order} />
            {reported ? <span class="status-badge status-badge--reported">{ct(lang, "pay.st.reported")}</span> : null}
            {status !== "done" && status !== "cancelled" && order.cancelRequestedAt == null ? <a class="btn btn-glass btn-sm" href={`/account/orders/${order.publicNo}/cancel`}>{ct(lang, "ord.cancelLink")}</a> : null}
            {handover || (status === "done" && order.paidCents >= order.totalCents) ? <a class="btn btn-glass btn-sm" href={`/account/orders/${order.publicNo}/handover`}>{ct(lang, "ho.openLink")}</a> : null}
          </span>
        </div>
        {notice ? <Notice kind={notice === "cancelled" ? "info" : "ok"} role="status">{ct(lang, `ord.n.${notice}` as CKey)}</Notice> : null}
        {order.cancelRequestedAt != null && status !== "cancelled" ? (
          <section class="glass-card cp-card">
            <p><strong>{ct(lang, "ord.cancelAsked", { date: fmtDate(lang, order.cancelRequestedAt) })}</strong></p>
            {refund ? <RefundCard lang={lang} csrf={csrf} order={order} refund={refund} /> : <p class="muted">{ct(lang, "ord.cancelWait")}</p>}
          </section>
        ) : refund?.status === "recorded" ? (
          <section class="glass-card cp-card"><RefundCard lang={lang} csrf={csrf} order={order} refund={refund} /></section>
        ) : null}
        <div class="cp-grid">
          <div class="cp-stack">
            <section class="glass-card cp-card">
              <h2>{ct(lang, "ord.history")}</h2>
              <ul class="cp-list">
                {history.map((h) => (
                  <li class="cp-row">
                    <span>{histLine(lang, h)}</span>
                    <small><LocalTime ms={h.createdAt} lang={lang} kind="datetime" /></small>
                  </li>
                ))}
              </ul>
            </section>
            {collab ? (
              <ChatSection
                lang={lang} csrf={csrf} order={order} messages={collab.messages} refunds={collab.refunds} canPost={collab.canPost} code={collab.code}
                forms={new Map<number, ChatForm>(collab.forms.map((f) => [f.id, { responseId: f.id, no: f.publicNo, title: f.version.title, questions: f.version.fields.length, status: f.status }]))}
              />
            ) : <Notice kind="info">{ct(lang, "ord.later")}</Notice>}
          </div>
          <div class="cp-stack">
            {step >= 0 ? (
              <section class="glass-card cp-card">
                <h2>{ct(lang, "ord.progress")}</h2>
                <ol class="stepper" aria-label={ct(lang, "ord.progress")}>
                  {STEPS.map((s) => (
                    <li class={s.at < step ? "done" : s.at === step ? "now" : undefined}>{ct(lang, s.key)}</li>
                  ))}
                </ol>
              </section>
            ) : null}
            {collab ? <FormsSection lang={lang} forms={collab.forms} /> : null}
            {collab ? <FilesSection lang={lang} files={collab.files} /> : null}
            <section class="glass-card cp-card">
              <h2>{ct(lang, "ord.payment")}</h2>
              <dl class="kv">
                <dt>{ct(lang, "ord.orderTotal")}</dt><dd class="big">{$(lang, order.totalCents)}</dd>
                {gift ? <><dt>{ct(lang, "gift.row")}</dt><dd>{gift.gift.name[lang]}{gift.discountCents ? ` · −${$(lang, gift.discountCents)}` : ""} ({gift.code})</dd></> : null}
                <dt>{ct(lang, "ord.depositRow")}</dt><dd>{$(lang, order.depositCents)}{order.depositPaidAt ? ` · ${ct(lang, "ord.paidMark")}` : ""}</dd>
                <dt>{ct(lang, "ord.paidSoFar")}</dt><dd>{$(lang, order.paidCents)}</dd>
                <dt>{ct(lang, "ord.remainingRow")}</dt><dd>{$(lang, order.balanceCents)} · {ct(lang, "ord.remainingNote")}</dd>
              </dl>
              {status === "deposit" ? <p class="muted">{ct(lang, "ord.unpaidNote", { date: fmtDate(lang, unpaidDeadline(order)) })}</p> : null}
              {rejected ? <Notice kind="warn">{ct(lang, "pay.rejectedNote", { reason: rejected.rejectReason })}</Notice> : null}
              {due && !reported ? <p><a class="btn btn-primary btn-sm" href={due.kind === "deposit" ? `/account/payments/order/${order.publicNo}` : "/account/payments"}>{ct(lang, "ord.payNow")}</a></p> : null}
              {receipts.map((r) => <p class="is9"><a class="link" href={`/account/receipts/${r}`}>{ct(lang, "ord.receipt", { no: r })}</a></p>)}
            </section>
            <section class="glass-card cp-card">
              <h2>{ct(lang, "ord.details")}</h2>
              <dl class="kv">
                {first && pick(first.svc, lang) ? <><dt>{ct(lang, "ord.service")}</dt><dd>{pick(first.svc, lang)}</dd></> : null}
                <dt>{ct(lang, "ord.package")}</dt><dd>{order.items.map((i) => pick(i.pkg, lang)).join(", ")}</dd>
                <dt>{ct(lang, "ord.thSeller")}</dt><dd>{order.sellerName}</dd>
                <dt>{ct(lang, "ord.priceAtOrder")}</dt><dd>{$(lang, order.totalCents)} {order.currency}</dd>
              </dl>
            </section>
          </div>
        </div>
      </PanelFrame>
    </Shell>
  );
}

// ---------- payments ----------

export interface ToPayRow { title: string; kind: "deposit" | "final" | "request"; orderNo: string; amountCents: number; dueAt: number | null; href: string; reported: boolean; minimum: boolean }

const ReceiptIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l3 3v15l-3-1.5L12 21l-3-1.5L6 21z" /><path d="M9 9h6M9 13h6" /></svg>
);

function histTitle(lang: Lang, h: HistoryItem): Child {
  return h.parts.map((p, i) => (
    <>
      {i ? ", " : ""}
      <strong>{p.kind === "refund" ? ct(lang, "pay.refundRow", { name: p.name }) : p.kind === "deposit" ? ct(lang, "pay.deposit", { name: p.name }) : p.kind === "final" ? ct(lang, "pay.final", { name: p.name }) : p.name}</strong>
    </>
  ));
}

export function PaymentsPage({ lang, csrf, path, panel, toPay, history }: Base & { toPay: ToPayRow[]; history: HistoryItem[] }) {
  return (
    <Shell lang={lang} title={ct(lang, "nav.payments")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="payments" csrf={csrf} path={path} panel={panel}>
        <h1 class="acct-title">{ct(lang, "nav.payments")}</h1>
        <p class="acct-lead">{ct(lang, "sec.paymentsLead")}</p>
        <section class="glass-card cp-card" aria-labelledby="to-pay">
          <h2 id="to-pay">{ct(lang, "pay.toPay")}</h2>
          {toPay.length === 0 ? (
            <div class="cp-empty">{ct(lang, "pay.nothing")}</div>
          ) : (
            <ul class="cp-list">
              {toPay.map((r) => (
                <li class="cp-row">
                  <span>
                    <strong>{r.kind === "deposit" ? ct(lang, "pay.deposit", { name: r.title }) : r.kind === "final" ? ct(lang, "pay.final", { name: r.title }) : r.title}</strong>
                    <small>{r.dueAt ? ct(lang, "pay.dueBy", { date: fmtDate(lang, r.dueAt) }) : ""}{r.orderNo ? `${r.dueAt ? " · " : ""}${r.orderNo}` : ""}</small>
                  </span>
                  <span class="cp-actions">
                    <span class="money">{$(lang, r.amountCents)}</span>
                    {r.reported ? <span class="status-badge status-badge--reported">{ct(lang, "pay.st.reported")}</span> : <a class="btn btn-primary btn-sm" href={r.href}>{ct(lang, "pay.iPaid")}</a>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <h2 class="acct-sub">{ct(lang, "pay.history")}</h2>
        {history.length === 0 ? (
          <section class="glass-card cp-card"><div class="cp-empty">{ct(lang, "pay.historyEmpty")}</div></section>
        ) : (
          <table class="cp-table pay-hist">
            <thead><tr><th>{ct(lang, "pay.thDate")}</th><th>{ct(lang, "pay.thService")}</th><th class="num">{ct(lang, "pay.thAmount")}</th><th>{ct(lang, "pay.thStatus")}</th><th>{ct(lang, "pay.thReceipt")}</th></tr></thead>
            <tbody>
              {history.map((h) => (
                <tr>
                  <td class="h-date"><LocalTime ms={h.at} lang={lang} kind="date" /></td>
                  <td class="h-svc">{histTitle(lang, h)}{h.orderNos ? <small class="muted">{h.orderNos}</small> : null}</td>
                  <td class="h-amt money">{h.amountCents < 0 ? `−${money(lang, -h.amountCents, h.currency)}` : money(lang, h.amountCents, h.currency)}</td>
                  <td class="h-st"><span class={`status-badge status-badge--${h.status === "paid" ? "done" : h.status === "reported" ? "reported" : "planned"}`}>{ct(lang, h.status === "paid" ? "pay.st.paid" : h.status === "reported" ? "pay.st.reported" : h.status === "refunded" ? "pay.st.refunded" : "pay.st.rejected")}</span></td>
                  <td class={h.receiptNo ? "h-rc" : "h-rc h-rc--none"}>
                    {h.receiptNo ? <a class="rc-ico" href={`/account/receipts/${h.receiptNo}`} aria-label={ct(lang, "ord.receipt", { no: h.receiptNo })} title={h.receiptNo}><ReceiptIcon /></a> : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p class="muted mt-14">{fill(ct(lang, "pay.eqaime"), { link: <a class="link" href="/account/support">{ct(lang, "pay.askSupport")}</a> })}</p>
      </PanelFrame>
    </Shell>
  );
}

export interface SubscriptionRow { publicNo: string; title: string; amountCents: number; currency: string; status: "active" | "paused"; nextDueAt: number; pausedAt: number | null }

/** Status of the customer's monthly support subscription, separate from the Payments list (its invoices show there). */
export function SubscriptionPage({ lang, csrf, path, panel, sub }: Base & { sub: SubscriptionRow | null }) {
  return (
    <Shell lang={lang} title={ct(lang, "nav.subscription")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="subscription" csrf={csrf} path={path} panel={panel}>
        <h1 class="acct-title">{ct(lang, "nav.subscription")}</h1>
        <p class="acct-lead">{ct(lang, "sec.subscriptionLead")}</p>
        <section class="glass-card cp-card" aria-labelledby="sub-status">
          {sub ? (
            <>
              <h2 id="sub-status">{sub.title} · <span class={`status-badge status-badge--${sub.status === "active" ? "done" : "planned"}`}>{ct(lang, sub.status === "active" ? "sub.status.active" : "sub.status.paused")}</span></h2>
              <dl class="kv">
                <dt>{ct(lang, "sub.amount")}</dt><dd class="money">{money(lang, sub.amountCents, sub.currency)}</dd>
                {sub.status === "active" ? (
                  <><dt>{ct(lang, "sub.nextDue")}</dt><dd><LocalTime ms={sub.nextDueAt} lang={lang} kind="date" /></dd></>
                ) : (
                  <><dt>{ct(lang, "sub.status.paused")}</dt><dd>{sub.pausedAt ? ct(lang, "sub.pausedOn", { date: fmtDate(lang, sub.pausedAt) }) : ""}</dd></>
                )}
              </dl>
              {sub.status === "active" ? (
                <>
                  <p class="muted mt-10">{ct(lang, "sub.pauseConfirm")}</p>
                  <form method="post" action="/account/subscription/pause" class="inline-form">
                    <Csrf token={csrf} />
                    <button type="submit" class="btn btn-glass btn-sm">{ct(lang, "sub.pauseBtn")}</button>
                  </form>
                </>
              ) : (
                <p class="muted mt-14">{ct(lang, "sub.paused")} {ct(lang, "sub.resumeNote")}</p>
              )}
            </>
          ) : (
            <div class="cp-empty">{ct(lang, "sub.none")}</div>
          )}
        </section>
      </PanelFrame>
    </Shell>
  );
}

/** "I have paid" form for a deposit (amount picker) or a request (fixed amount). */
export function PayPage({ lang, csrf, path, panel, title, orderNo, amountCents, minCents, maxCents, dueAt, kind, target, rejected, error }: Base & { title: string; orderNo: string; amountCents: number; minCents: number; maxCents: number; dueAt: number | null; kind: "deposit" | "final" | "request"; target: { order?: string; request?: string }; rejected: ReportView | null; error?: string }) {
  const range = kind === "deposit";
  return (
    <Shell lang={lang} title={title} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="payments" csrf={csrf} path={path} panel={panel}>
        <a class="back-link-top" href="/account/payments">{ct(lang, "pay.back")}</a>
        <h1 class="acct-title">{kind === "deposit" ? ct(lang, "pay.deposit", { name: title }) : kind === "final" ? ct(lang, "pay.final", { name: title }) : title}</h1>
        {error ? <Notice kind="error">{error}</Notice> : null}
        {rejected ? <Notice kind="warn">{ct(lang, "pay.rejectedNote", { reason: rejected.rejectReason })}</Notice> : null}
        <section class="glass-card cp-card pay-card">
          <div class="pay-amount"><span class="money money--big">{$(lang, amountCents)}</span>{range ? <small class="muted">{ct(lang, "pay.minimum")}</small> : null}</div>
          <p class="pay-meta">{dueAt ? ct(lang, "pay.dueRef", { date: fmtDate(lang, dueAt), order: orderNo }) : orderNo}</p>
          <p class="mt-14">{ct(lang, "pay.details")}</p>
          {kind === "final" ? <p class="muted mt-10">{ct(lang, "pay.afterFinal")}</p> : null}
          <form class="contact-form plain-form pay-form" method="post" action="/account/payments/report">
            <Csrf token={csrf} />
            {target.order ? <input type="hidden" name="order" value={target.order} /> : null}
            {target.request ? <input type="hidden" name="request" value={target.request} /> : null}
            {range ? (
              <>
                <div class="quick-btns">
                  <button type="button" class="ghost-btn ghost-btn--on" data-amount={plainAmount(minCents)}>{ct(lang, "co.pct", { p: 50, amount: $(lang, minCents) })}</button>
                  <button type="button" class="ghost-btn" data-amount={plainAmount(maxCents)}>{ct(lang, "co.pct", { p: 100, amount: $(lang, maxCents) })}</button>
                </div>
                <label class="amt-input">
                  {ct(lang, "pay.amountYouPay")}
                  <input type="text" inputmode="decimal" name="amount" value={plainAmount(minCents)} autocomplete="off" required />
                  <span class="hint">{ct(lang, "pay.minHint", { amount: $(lang, minCents) })}</span>
                </label>
              </>
            ) : null}
            <label for="pr-ref">{ct(lang, "pay.ref")}<input id="pr-ref" type="text" name="reference" maxlength={80} placeholder="REF-0000" autocomplete="off" /></label>
            <p class="muted">{ct(lang, "pay.fileLater")}</p>
            <button type="submit" class="btn btn-primary btn-block">{ct(lang, "pay.iPaid")}</button>
          </form>
        </section>
      </PanelFrame>
    </Shell>
  );
}

export function PayReportedPage({ lang, csrf, path, panel, title, orderNo, report, notice }: Base & { title: string; orderNo: string; report: ReportView; notice: "thanks" | "already" | null }) {
  return (
    <Shell lang={lang} title={title} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="payments" csrf={csrf} path={path} panel={panel}>
        <a class="back-link-top" href="/account/payments">{ct(lang, "pay.back")}</a>
        <h1 class="acct-title">{title}</h1>
        <section class="glass-card cp-card pay-card">
          <div class="pay-amount"><span class="money money--big">{money(lang, report.amountCents, report.currency)}</span></div>
          <p class="pay-meta">{ct(lang, "pay.reportedAt", { when: fmtDate(lang, report.createdAt), order: orderNo })}</p>
          <span class={report.status === "rejected" ? "status-badge status-badge--planned" : "status-badge status-badge--reported"}>{ct(lang, report.status === "rejected" ? "pay.st.rejected" : "pay.st.reported")}</span>
          {report.status === "rejected" ? (
            <p class="mt-14">{ct(lang, "pay.rejectedNote", { reason: report.rejectReason })}</p>
          ) : (
            <>
              <p class="mt-14">{ct(lang, notice === "already" ? "pay.already" : "pay.thanks")}</p>
              <p class="muted mt-10">{ct(lang, "pay.notCancelled")}</p>
            </>
          )}
        </section>
      </PanelFrame>
    </Shell>
  );
}

export function PayRequestPage(p: Base & { request: RequestView; orderNo: string; reported: boolean; rejected: ReportView | null; error?: string }) {
  const { lang, request: r } = p;
  if (r.status === "paid" || r.status === "cancelled" || r.status === "expired" || r.status === "failed") {
    return (
      <Shell lang={lang} title={r.title} account={{ csrf: p.csrf }} path={p.path}>
        <PanelFrame lang={lang} active="payments" csrf={p.csrf} path={p.path} panel={p.panel}>
          <a class="back-link-top" href="/account/payments">{ct(lang, "pay.back")}</a>
          <h1 class="acct-title">{r.title}</h1>
          <Notice kind="info">{ct(lang, "pay.notFinal")}</Notice>
        </PanelFrame>
      </Shell>
    );
  }
  return <PayPage {...p} title={r.title} orderNo={p.orderNo || r.publicNo} amountCents={r.amountCents} minCents={r.amountCents} maxCents={r.amountCents} dueAt={r.dueAt} kind={r.kind === "final" ? "final" : "request"} target={{ request: r.publicNo }} />;
}

// ---------- receipt ----------

export function ReceiptPage({ lang, csrf, path, panel, receipt }: Base & { receipt: ReceiptView }) {
  const p = receipt.person;
  const methodKey = (`m.${receipt.method}`) as CKey;
  const method = (["bank_transfer", "payriff_link", "cash", "other", "card"] as const).includes(receipt.method as never) ? ct(lang, methodKey) : receipt.method;
  const lineText = (l: ReceiptView["lines"][number]) =>
    l.kind === "deposit" ? ct(lang, l.amountCents * 2 >= l.orderTotalCents && l.amountCents * 2 <= l.orderTotalCents + 1 ? "rc.dep50" : "rc.dep", { name: l.name, total: $(lang, l.orderTotalCents) })
    : l.kind === "final" ? ct(lang, "rc.fin", { name: l.name, total: $(lang, l.orderTotalCents) })
    : ct(lang, "rc.request", { title: l.name });
  return (
    <Shell lang={lang} title={ct(lang, "rc.title")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="payments" csrf={csrf} path={path} panel={panel}>
        <a class="back-link-top no-print" href="/account/payments">{ct(lang, "rc.back")}</a>
        <article class="glass-card receipt" aria-labelledby="rc-h">
          <div class="receipt-head">
            <div><h1 id="rc-h">{ct(lang, "rc.title")}</h1><p class="receipt-no">{receipt.receiptNo}</p></div>
            <div class="ta-right"><strong>BrightLoop</strong><p><LocalTime ms={receipt.receivedAt} lang={lang} kind="datetime" /></p></div>
          </div>
          <div class="receipt-parties">
            <div><h2>{ct(lang, "rc.seller")}</h2><p><strong>BrightLoop</strong></p></div>
            <div>
              <h2>{ct(lang, "rc.customer")}</h2>
              <p>
                <strong>{p.accountType === "company" && p.companyName ? p.companyName : p.customer}</strong>
                {p.accountType === "company" && p.voen ? <><br />{ct(lang, "rc.voenLine", { voen: p.voen })}</> : null}
                {p.accountType === "company" ? <><br />{ct(lang, "rc.contactLine", { name: p.customer })}</> : null}
                <br />{p.email}
              </p>
            </div>
          </div>
          <table class="cp-table">
            <thead><tr><th>{ct(lang, "rc.thDesc")}</th><th>{ct(lang, "rc.thOrder")}</th><th class="num">{ct(lang, "rc.thAmount")}</th></tr></thead>
            <tbody>
              {receipt.lines.map((l) => <tr><td>{lineText(l)}</td><td>{l.orderNo}</td><td class="num money">{$(lang, l.amountCents)}</td></tr>)}
            </tbody>
          </table>
          <div class="receipt-total"><span>{ct(lang, "rc.totalPaid")}</span><span>{$(lang, receipt.amountCents)} USD</span></div>
          <p class="receipt-foot">
            {ct(lang, "rc.method", { method })}{receipt.reference ? ` · ${ct(lang, "rc.reference", { ref: receipt.reference })}` : ""}.
            <br />{ct(lang, "rc.note")}
          </p>
        </article>
        <div class="cp-actions no-print mt-18">
          <button type="button" class="btn btn-primary" data-print="">{ct(lang, "rc.print")}</button>
          <a class="btn btn-glass" href="/account/support">{ct(lang, "rc.askEq")}</a>
        </div>
      </PanelFrame>
    </Shell>
  );
}
