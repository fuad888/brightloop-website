// Gift-code emails: the code to the person who claimed it (greeting from the promotion, code in the middle),
// and notes to the superadmin when a code is claimed and when it is used.
//   title = the promotion's greeting, gift = gift name, giftCode, note = the gift's terms (or admin flags).
// Nothing a visitor typed goes into the email sent to them: the address is not yet proven to be theirs.
import type { Lang } from "../../i18n/strings";
import type { Block, Builder } from "./templates";

export type GiftEmailKind = "giftCode" | "adminGiftClaimed" | "adminGiftUsed";

const p = (s: string): Block => ({ t: "p", s });
const g = (s: string | undefined, fallback = ""): string => s || fallback;

export const GIFT_FOOTER: Record<Lang, string> = {
  en: "BrightLoop · You are receiving this email because this address was used to claim a gift on brightloop.live. If that was not you, ignore it.",
  de: "BrightLoop · Sie erhalten diese E-Mail, weil mit dieser Adresse auf brightloop.live ein Geschenk angefordert wurde. Waren Sie das nicht, ignorieren Sie sie.",
  az: "BrightLoop · Bu e-poçt brightloop.live saytında bu ünvanla hədiyyə götürüldüyü üçün göndərilib. Siz deyilsinizsə, məhəl qoymayın.",
};

interface Copy { subject: string; heading: string; hi: string; won: string; yourCode: string; how: string; register: string; open: string; team: string }
const COPY: Record<Lang, Copy> = {
  en: {
    subject: "your gift code", heading: "A gift from BrightLoop", hi: "Hi,", won: "You won:", yourCode: "Your redeem code:",
    how: "**To use the code you need a BrightLoop account.** Register with this email address (or log in if you already have one), verify the email and open **My gifts**. Using the code is your choice, and it has no expiry date.",
    register: "Register", open: "Open My gifts", team: "The BrightLoop team",
  },
  de: {
    subject: "Ihr Geschenkcode", heading: "Ein Geschenk von BrightLoop", hi: "Guten Tag,", won: "Sie haben gewonnen:", yourCode: "Ihr Einlösecode:",
    how: "**Zum Einlösen brauchen Sie ein BrightLoop-Konto.** Registrieren Sie sich mit dieser E-Mail-Adresse (oder melden Sie sich an), bestätigen Sie die Adresse und öffnen Sie **Meine Geschenke**. Ob Sie den Code nutzen, entscheiden Sie. Er läuft nicht ab.",
    register: "Registrieren", open: "Meine Geschenke öffnen", team: "Ihr BrightLoop-Team",
  },
  az: {
    subject: "hədiyyə kodunuz", heading: "BrightLoop-dan hədiyyə", hi: "Salam,", won: "Qazandığınız hədiyyə:", yourCode: "İstifadə kodunuz:",
    how: "**Koddan istifadə etmək üçün BrightLoop hesabı lazımdır.** Bu e-poçt ünvanı ilə qeydiyyatdan keçin (hesabınız varsa daxil olun), e-poçtu təsdiqləyin və **Hədiyyələrim** bölməsini açın. Koddan istifadə məcburi deyil və kodun son istifadə tarixi yoxdur.",
    register: "Qeydiyyatdan keç", open: "Hədiyyələrimi aç", team: "BrightLoop komandası",
  },
};

const giftCode = (lang: Lang): Builder => (v, u) => {
  const c = COPY[lang];
  const greeting = g(v.title, c.heading);
  return {
    subject: `${greeting}: ${c.subject}`,
    blocks: [
      p(c.hi),
      { t: "h", s: greeting },
      p(`${c.won} **${g(v.gift)}**`),
      p(c.yourCode),
      { t: "code", s: g(v.giftCode) },
      p(c.how),
      { t: "btns", items: [{ label: c.register, url: u.register }, { label: c.open, url: u.gifts }] },
      ...(v.note ? [p(v.note)] : []),
      p(c.team),
    ],
  };
};

/** Admin emails exist in English only. */
const enOnly = (b: Builder): Record<Lang, Builder> => ({ en: b, de: b, az: b });

export const GIFT_T: Record<GiftEmailKind, Record<Lang, Builder>> = {
  giftCode: { en: giftCode("en"), de: giftCode("de"), az: giftCode("az") },
  adminGiftClaimed: enOnly((v, u) => ({
    subject: `Gift claimed: ${g(v.gift)}`,
    blocks: [
      p(`A gift code was issued (${g(v.title)}).`),
      { t: "ol", items: [`Gift: ${g(v.gift)}`, `Code: ${g(v.giftCode)}`, `Email: ${g(v.reference)}`, `Business: ${g(v.customer)}`, `Check: ${g(v.note, "nothing unusual")}`] },
      { t: "btns", items: [{ label: "Open the gift list", url: u.adminLink }] },
    ],
  })),
  adminGiftUsed: enOnly((v, u) => ({
    subject: `Gift used: ${g(v.title)}`,
    blocks: [
      p(`${g(v.customer, "A customer")} used a gift code.`),
      { t: "ol", items: [`Gift: ${g(v.title)}`, `Code: ${g(v.giftCode)}`, g(v.note)] },
      { t: "btns", items: [{ label: "Open in the admin", url: u.adminLink }] },
    ],
  })),
};
