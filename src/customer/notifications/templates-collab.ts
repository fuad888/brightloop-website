// Email templates of stage G (chat, forms, Support). Copy follows docs/prototype/emails.md:
//   customer: #15 formNew, #17 supportReply, (not in the prototype: formChanges); the chat email #14 lives in templates.ts
//   member:   #20 memberChat, #21 memberForm
//   admin (English only): #25 adminNewTicket
// Message text, ticket text and form answers NEVER appear in an email: only who wrote and where to look.
import type { Lang } from "../../i18n/strings";
import type { Block, Builder } from "./templates";

export type CollabEmailKind = "formNew" | "formChanges" | "supportReply" | "memberChat" | "memberForm" | "adminNewTicket";

const p = (s: string): Block => ({ t: "p", s });
const btn = (label: string, url: string): Block => ({ t: "btns", items: [{ label, url }] });
const HI: Record<Lang, (n?: string) => string> = {
  en: (n) => (n ? `Hi ${n},` : "Hi,"),
  de: (n) => (n ? `Guten Tag ${n},` : "Guten Tag,"),
  az: (n) => (n ? `Salam ${n},` : "Salam,"),
};
const g = (s: string | undefined, fallback = ""): string => s || fallback;

export const COLLAB_T: Record<CollabEmailKind, Record<Lang, Builder>> = {
  // #15 New form
  formNew: {
    en: (v, u) => ({
      subject: `${g(v.seller, "BrightLoop")} sent you a form: ${g(v.title)}`,
      blocks: [
        p(HI.en(v.name)),
        p(`${g(v.seller, "BrightLoop")} needs a few answers to continue your order ${g(v.order)}. It takes a few minutes, and your answers are saved as you type, so you can come back later.`),
        btn("Fill in the form", u.open),
      ],
    }),
    de: (v, u) => ({
      subject: `${g(v.seller, "BrightLoop")} hat Ihnen ein Formular geschickt: ${g(v.title)}`,
      blocks: [
        p(HI.de(v.name)),
        p(`${g(v.seller, "BrightLoop")} braucht ein paar Antworten, um Ihre Bestellung ${g(v.order)} fortzusetzen. Es dauert nur wenige Minuten, und Ihre Antworten werden beim Tippen gespeichert, sodass Sie später zurückkommen können.`),
        btn("Formular ausfüllen", u.open),
      ],
    }),
    az: (v, u) => ({
      subject: `${g(v.seller, "BrightLoop")} sizə forma göndərdi: ${g(v.title)}`,
      blocks: [
        p(HI.az(v.name)),
        p(`${g(v.seller, "BrightLoop")} ${g(v.order)} sifarişinizi davam etdirmək üçün bir neçə cavab istəyir. Bir neçə dəqiqə çəkir, cavablarınız yazdıqca saxlanılır, sonra qayıda bilərsiniz.`),
        btn("Formanı doldur", u.open),
      ],
    }),
  },

  // Not in the prototype: the seller sent a form back (the comment itself is shown on the form, never in the email).
  formChanges: {
    en: (v, u) => ({
      subject: `Changes needed on your form: ${g(v.title)}`,
      blocks: [
        p(HI.en(v.name)),
        p(`${g(v.seller, "Your seller")} looked at your answers for order ${g(v.order)} and needs a change. The form is open again for you; the comment is on the form.`),
        btn("Open the form", u.open),
      ],
    }),
    de: (v, u) => ({
      subject: `Änderungen am Formular nötig: ${g(v.title)}`,
      blocks: [
        p(HI.de(v.name)),
        p(`${g(v.seller, "Ihr Anbieter")} hat Ihre Antworten zu Bestellung ${g(v.order)} geprüft und braucht eine Änderung. Das Formular ist wieder für Sie geöffnet; der Kommentar steht im Formular.`),
        btn("Formular öffnen", u.open),
      ],
    }),
    az: (v, u) => ({
      subject: `Formada dəyişiklik lazımdır: ${g(v.title)}`,
      blocks: [
        p(HI.az(v.name)),
        p(`${g(v.seller, "Satıcınız")} ${g(v.order)} sifarişi üzrə cavablarınıza baxdı və dəyişiklik istəyir. Forma yenidən sizin üçün açıqdır; şərh formanın üzərindədir.`),
        btn("Formanı aç", u.open),
      ],
    }),
  },

  // #17 Support reply
  supportReply: {
    en: (v, u) => ({
      subject: `Support replied: ${g(v.title)}`,
      blocks: [p(HI.en(v.name)), p(`Our team replied to your request **${g(v.title)}**.`), btn("Open the conversation", u.open)],
    }),
    de: (v, u) => ({
      subject: `Der Support hat geantwortet: ${g(v.title)}`,
      blocks: [p(HI.de(v.name)), p(`unser Team hat auf Ihre Anfrage **${g(v.title)}** geantwortet.`), btn("Unterhaltung öffnen", u.open)],
    }),
    az: (v, u) => ({
      subject: `Dəstək cavab verdi: ${g(v.title)}`,
      blocks: [p(HI.az(v.name)), p(`Komandamız **${g(v.title)}** müraciətinizə cavab verdi.`), btn("Yazışmanı aç", u.open)],
    }),
  },

  // #20 Customer message (member)
  memberChat: {
    en: (v, u) => ({
      subject: `New message on order ${g(v.order)}`,
      blocks: [p(HI.en(v.name)), p(`${g(v.customer, "A customer")} wrote to you in the chat for **${g(v.service)}**.`), btn("Open the chat", u.myOrder)],
    }),
    de: (v, u) => ({
      subject: `Neue Nachricht zu Bestellung ${g(v.order)}`,
      blocks: [p(HI.de(v.name)), p(`${g(v.customer, "Ein Kunde")} hat Ihnen im Chat zu **${g(v.service)}** geschrieben.`), btn("Chat öffnen", u.myOrder)],
    }),
    az: (v, u) => ({
      subject: `${g(v.order)} sifarişində yeni mesaj`,
      blocks: [p(HI.az(v.name)), p(`${g(v.customer, "Müştəri")} **${g(v.service)}** çatında sizə yazdı.`), btn("Çatı aç", u.myOrder)],
    }),
  },

  // #21 Form submitted (member)
  memberForm: {
    en: (v, u) => ({
      subject: `Form submitted on order ${g(v.order)}`,
      blocks: [p(HI.en(v.name)), p(`${g(v.customer, "A customer")} submitted the form **${g(v.title)}**. Please review the answers. If something is missing, send it back with a comment.`), btn("Review the answers", u.myOrder)],
    }),
    de: (v, u) => ({
      subject: `Formular zu Bestellung ${g(v.order)} abgesendet`,
      blocks: [p(HI.de(v.name)), p(`${g(v.customer, "Ein Kunde")} hat das Formular **${g(v.title)}** abgesendet. Bitte prüfen Sie die Antworten. Wenn etwas fehlt, schicken Sie es mit einem Kommentar zurück.`), btn("Antworten prüfen", u.myOrder)],
    }),
    az: (v, u) => ({
      subject: `${g(v.order)} sifarişində forma göndərildi`,
      blocks: [p(HI.az(v.name)), p(`${g(v.customer, "Müştəri")} **${g(v.title)}** formasını göndərdi. Cavablara baxın. Nə isə çatışmırsa, şərhlə geri göndərin.`), btn("Cavablara bax", u.myOrder)],
    }),
  },

  // #25 New support ticket (admin, English only)
  adminNewTicket: (() => {
    const b: Builder = (v, u) => ({
      subject: `New support ticket: ${g(v.title)}`,
      blocks: [
        p(`${g(v.customer, "A customer")} opened a support ticket: **${g(v.title)}** (topic: ${g(v.note, "other")}${v.reference ? `, order ${v.reference}` : ""}).`),
        btn("Open the ticket", u.adminLink),
      ],
    });
    return { en: b, de: b, az: b };
  })(),
};
