// What a promotion calls after it issued a code: the code goes to the claimer, a note goes to the superadmin.
import { giftById } from "../../content/gifts";
import type { Env } from "../../env";
import type { Lang } from "../../i18n/strings";
import type { MailCtx } from "../notifications/email";
import { sendMail } from "../notifications/outbox";
import { mailAdmin, originOf } from "./orders";

export interface IssuedGift {
  code: string; giftId: string; email: string; business: string; lang: Lang;
  /** The promotion's greeting in the claimer's language, and its English name for the admin note. */
  greeting: string; campaignName: string;
  /** Anything the superadmin should look at (same network, same business name, daily mail cap). */
  flags: string[];
}

export function announceGift(rt: MailCtx, env: Env, g: IssuedGift, mailClaimer: boolean): void {
  const gift = giftById(g.giftId);
  if (!gift) return;
  if (mailClaimer) sendMail(rt, env, "giftCode", g.email, { lang: g.lang, origin: originOf(rt, env), title: g.greeting, gift: gift.name[g.lang], giftCode: g.code, note: gift.terms[g.lang] }, { dedupeKey: `gift-${g.code}` });
  mailAdmin(rt, env, "adminGiftClaimed", { title: g.campaignName, gift: gift.name.en, giftCode: g.code, reference: g.email, customer: g.business, note: g.flags.join("; "), link: "/admin/gifts" }, `gift-claimed-${g.code}`);
}
