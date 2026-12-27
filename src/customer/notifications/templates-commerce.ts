// Email templates of stage D1 (orders and payments). Copy follows docs/prototype/emails.md:
//   customer: #7 orderReceived, #8 depositDue, #9 unpaidReminder, #10 autoCancelled, #12 finalPayment, #13 receipt,
//             stage E: #11 orderCancelled, #16 statusChanged, #26 handover, #27 handoverReminder (the last two carry the seller's link: never queued)
//   member:   #19 memberNewOrder
//   admin (English only): #23 adminNewOrder, #24 adminPaymentReported, #28 adminReportReminder
//   not in the prototype: paymentRequest (a superadmin's one-off request is "sent as an email" in Release 1)
// Money and dates in the variables are already formatted for the recipient. Chat/ticket text never appears in an email.
import type { Lang } from "../../i18n/strings";
import type { Block, Builder } from "./templates";

export type CommerceEmailKind =
  | "orderReceived" | "depositDue" | "unpaidReminder" | "autoCancelled" | "finalPayment" | "receipt" | "paymentRequest"
  | "orderCancelled" | "statusChanged" | "handover" | "handoverReminder" | "subscriptionPaused"
  | "memberNewOrder" | "adminNewOrder" | "adminPaymentReported" | "adminReportReminder";

export const ADMIN_KINDS = ["adminNewOrder", "adminPaymentReported", "adminReportReminder", "adminNewTicket", "adminGiftClaimed", "adminGiftUsed"] as const;
export const MEMBER_KINDS = ["memberNewOrder", "memberChat", "memberForm"] as const;

const p = (s: string): Block => ({ t: "p", s });
const btn = (label: string, url: string): Block => ({ t: "btns", items: [{ label, url }] });
const ul = (items: string[]): Block => ({ t: "ol", items });
const HI: Record<Lang, (n?: string) => string> = {
  en: (n) => (n ? `Hi ${n},` : "Hi,"),
  de: (n) => (n ? `Guten Tag ${n},` : "Guten Tag,"),
  az: (n) => (n ? `Salam ${n},` : "Salam,"),
};
const g = (s: string | undefined, fallback = ""): string => s || fallback;

/** Admin emails exist in English only: one builder serves every language value. */
const enOnly = (b: Builder): Record<Lang, Builder> => ({ en: b, de: b, az: b });

export const COMMERCE_T: Record<CommerceEmailKind, Record<Lang, Builder>> = {
  // #7 Order received
  orderReceived: {
    en: (v, u) => ({
      subject: `We received your order ${g(v.order)}`,
      blocks: [
        p(HI.en(v.name)),
        p(`Thank you! We received your order for **${g(v.service)}** from ${g(v.seller, "BrightLoop")}.`),
        ul([`Order: ${g(v.order)}`, `Total: ${g(v.amount)}`, `Deposit (at least 50%): ${g(v.deposit)} (you can pay more)`]),
        p("**We will contact you soon about the deposit payment.** Work starts after we confirm it. If the deposit is not paid within 14 days, the order is cancelled automatically (we remind you 3 days before)."),
        p('Already paid? Press "I have paid" on the order\'s payment page and tell us.'),
        btn("View my order", u.open),
      ],
    }),
    de: (v, u) => ({
      subject: `Wir haben Ihre Bestellung ${g(v.order)} erhalten`,
      blocks: [
        p(HI.de(v.name)),
        p(`vielen Dank! Wir haben Ihre Bestellung für **${g(v.service)}** von ${g(v.seller, "BrightLoop")} erhalten.`),
        ul([`Bestellung: ${g(v.order)}`, `Gesamt: ${g(v.amount)}`, `Anzahlung (mindestens 50 %): ${g(v.deposit)} (Sie können auch mehr zahlen)`]),
        p("**Wir melden uns in Kürze wegen der Anzahlung bei Ihnen.** Die Arbeit beginnt, sobald wir sie bestätigt haben. Wird die Anzahlung nicht innerhalb von 14 Tagen bezahlt, wird die Bestellung automatisch storniert (wir erinnern Sie 3 Tage vorher)."),
        p("Schon bezahlt? Klicken Sie auf der Zahlungsseite der Bestellung auf „Ich habe bezahlt“ und sagen Sie uns Bescheid."),
        btn("Meine Bestellung ansehen", u.open),
      ],
    }),
    az: (v, u) => ({
      subject: `${g(v.order)} sifarişinizi qəbul etdik`,
      blocks: [
        p(HI.az(v.name)),
        p(`Təşəkkürlər! ${g(v.seller, "BrightLoop")} tərəfindən **${g(v.service)}** üzrə sifarişinizi qəbul etdik.`),
        ul([`Sifariş: ${g(v.order)}`, `Cəmi: ${g(v.amount)}`, `Depozit (ən azı 50%): ${g(v.deposit)} (istəsəniz daha çox ödəyə bilərsiniz)`]),
        p("**Depozit ödənişi üçün tezliklə sizinlə əlaqə saxlayacağıq.** Təsdiqdən sonra iş başlayır. Depozit 14 gün ərzində ödənilməzsə, sifariş avtomatik ləğv olunur (3 gün əvvəl xatırladırıq)."),
        p("Artıq ödəmisiniz? Sifarişin ödəniş səhifəsində “Ödəniş etdim” düyməsini basıb bizə bildirin."),
        btn("Sifarişimə bax", u.open),
      ],
    }),
  },

  // #8 Deposit due
  depositDue: {
    en: (v, u) => ({
      subject: `Deposit due for order ${g(v.order)}`,
      blocks: [
        p(HI.en(v.name)),
        p(`To start work on **${g(v.service)}**, we need at least 50% to start: **${g(v.deposit)}** (you can pay more).`),
        p("We will send you the payment details. Once we confirm the payment you get a receipt by email and the work begins."),
        btn("View my order", u.open),
      ],
    }),
    de: (v, u) => ({
      subject: `Anzahlung fällig für Bestellung ${g(v.order)}`,
      blocks: [
        p(HI.de(v.name)),
        p(`um die Arbeit an **${g(v.service)}** zu beginnen, benötigen wir mindestens 50 % zum Start: **${g(v.deposit)}** (Sie können auch mehr zahlen).`),
        p("Wir senden Ihnen die Zahlungsdetails. Sobald wir die Zahlung bestätigt haben, erhalten Sie einen Beleg per E-Mail und die Arbeit beginnt."),
        btn("Meine Bestellung ansehen", u.open),
      ],
    }),
    az: (v, u) => ({
      subject: `${g(v.order)} sifarişi üçün depozit gözlənilir`,
      blocks: [
        p(HI.az(v.name)),
        p(`**${g(v.service)}** üzərində işə başlamaq üçün başlamaq üçün ən azı 50% lazımdır: **${g(v.deposit)}** (istəsəniz daha çox ödəyə bilərsiniz).`),
        p("Ödəniş təfərrüatlarını sizə göndərəcəyik. Ödənişi təsdiq etdikdən sonra e-poçtla qaimə alırsınız və iş başlayır."),
        btn("Sifarişimə bax", u.open),
      ],
    }),
  },

  // #9 Unpaid order reminder (3 days before the 14-day auto-cancel)
  unpaidReminder: {
    en: (v, u) => ({
      subject: `Your order ${g(v.order)} will be cancelled in 3 days`,
      blocks: [
        p(HI.en(v.name)),
        p(`We have not received the deposit for **${g(v.service)}** yet. If it is not paid by **${g(v.dueDate)}**, the order will be cancelled automatically.`),
        p("Still want it? Write in the order chat and we will help right away."),
        btn("View my order", u.open),
      ],
    }),
    de: (v, u) => ({
      subject: `Ihre Bestellung ${g(v.order)} wird in 3 Tagen storniert`,
      blocks: [
        p(HI.de(v.name)),
        p(`die Anzahlung für **${g(v.service)}** ist bei uns noch nicht eingegangen. Wird sie nicht bis zum **${g(v.dueDate)}** bezahlt, wird die Bestellung automatisch storniert.`),
        p("Möchten Sie sie behalten? Schreiben Sie im Bestell-Chat, wir helfen Ihnen sofort."),
        btn("Meine Bestellung ansehen", u.open),
      ],
    }),
    az: (v, u) => ({
      subject: `${g(v.order)} sifarişiniz 3 gün sonra ləğv olunacaq`,
      blocks: [
        p(HI.az(v.name)),
        p(`**${g(v.service)}** üçün depozit hələ bizə çatmayıb. **${g(v.dueDate)}** tarixinədək ödənilməzsə, sifariş avtomatik ləğv olunacaq.`),
        p("Hələ də istəyirsiniz? Sifariş çatında yazın, dərhal kömək edək."),
        btn("Sifarişimə bax", u.open),
      ],
    }),
  },

  // #10 Order auto-cancelled
  autoCancelled: {
    en: (v, u) => ({
      subject: `Order ${g(v.order)} was cancelled`,
      blocks: [
        p(HI.en(v.name)),
        p(`Your order for **${g(v.service)}** was cancelled because the deposit was not paid within 14 days. Nothing was charged.`),
        p("You can place the order again any time."),
        btn("See services", u.services),
      ],
    }),
    de: (v, u) => ({
      subject: `Bestellung ${g(v.order)} wurde storniert`,
      blocks: [
        p(HI.de(v.name)),
        p(`Ihre Bestellung für **${g(v.service)}** wurde storniert, weil die Anzahlung nicht innerhalb von 14 Tagen bezahlt wurde. Es wurde nichts abgebucht.`),
        p("Sie können die Bestellung jederzeit erneut aufgeben."),
        btn("Leistungen ansehen", u.services),
      ],
    }),
    az: (v, u) => ({
      subject: `${g(v.order)} sifarişi ləğv edildi`,
      blocks: [
        p(HI.az(v.name)),
        p(`**${g(v.service)}** üzrə sifarişiniz depozit 14 gün ərzində ödənilmədiyi üçün ləğv edildi. Heç bir ödəniş tutulmayıb.`),
        p("İstədiyiniz vaxt sifarişi yenidən verə bilərsiniz."),
        btn("Xidmətlərə bax", u.services),
      ],
    }),
  },

  // #12 Final payment due
  finalPayment: {
    en: (v, u) => ({
      subject: `Your work is ready: final payment for ${g(v.order)}`,
      blocks: [
        p(HI.en(v.name)),
        p(`Good news: your work on **${g(v.service)}** is ready!`),
        p(`The remaining 50% is due: **${g(v.amount)}**. **Due by ${g(v.dueDate)}** (14 days from today). You pay exactly this amount, with no extra fees. We will send you the payment details. After the payment is confirmed, you get the final delivery, and the work is fully yours.`),
        p('Already paid? Press "I have paid" on the payment request.'),
        btn("View payment request", u.open),
      ],
    }),
    de: (v, u) => ({
      subject: `Ihre Arbeit ist fertig: Schlusszahlung für ${g(v.order)}`,
      blocks: [
        p(HI.de(v.name)),
        p(`gute Nachrichten: Ihre Arbeit an **${g(v.service)}** ist fertig!`),
        p(`Die restlichen 50 % sind fällig: **${g(v.amount)}**. **Fällig bis ${g(v.dueDate)}** (14 Tage ab heute). Sie zahlen genau diesen Betrag, ohne Zusatzgebühren. Wir senden Ihnen die Zahlungsdetails. Nach bestätigter Zahlung erhalten Sie die endgültige Lieferung, und die Arbeit gehört Ihnen vollständig.`),
        p("Schon bezahlt? Klicken Sie bei der Zahlungsaufforderung auf „Ich habe bezahlt“."),
        btn("Zahlungsaufforderung ansehen", u.open),
      ],
    }),
    az: (v, u) => ({
      subject: `İşiniz hazırdır: ${g(v.order)} üçün yekun ödəniş`,
      blocks: [
        p(HI.az(v.name)),
        p(`Xoş xəbər: **${g(v.service)}** üzrə işiniz hazırdır!`),
        p(`Qalan 50% ödənilməlidir: **${g(v.amount)}**. **Son tarix: ${g(v.dueDate)}** (bu gündən 14 gün). Siz məhz bu məbləği ödəyirsiniz, əlavə haqq yoxdur. Sizə ödəniş təfərrüatlarını göndərəcəyik. Ödəniş təsdiqləndikdən sonra yekun təhvili alırsınız və iş tam sizin olur.`),
        p("Artıq ödəmisiniz? Ödəniş tələbində “Ödəniş etdim” düyməsini basın."),
        btn("Ödəniş tələbinə bax", u.open),
      ],
    }),
  },

  // #13 Payment confirmation receipt (qaimə). The seller line is always just "BrightLoop".
  receipt: {
    en: (v, u) => ({
      subject: `Payment received. Receipt ${g(v.receiptNo)}`,
      blocks: [
        p(HI.en(v.name)),
        p("Thank you! We received your payment."),
        ul([`Receipt: **${g(v.receiptNo)}**`, "Seller: BrightLoop", `Customer: ${g(v.customer)}${g(v.companyLine)}`, `Service: ${g(v.service)} (${g(v.order)})`, `Amount: **${g(v.amount)} USD**`, `Date: ${g(v.date)}`]),
        btn("View or print receipt", u.receipt),
        p("This is a payment confirmation, not an official tax invoice (e-qaimə). If your company needs one, contact Support."),
      ],
    }),
    de: (v, u) => ({
      subject: `Zahlung erhalten. Beleg ${g(v.receiptNo)}`,
      blocks: [
        p(HI.de(v.name)),
        p("vielen Dank! Wir haben Ihre Zahlung erhalten."),
        ul([`Beleg: **${g(v.receiptNo)}**`, "Verkäufer: BrightLoop", `Kunde: ${g(v.customer)}${g(v.companyLine)}`, `Leistung: ${g(v.service)} (${g(v.order)})`, `Betrag: **${g(v.amount)} USD**`, `Datum: ${g(v.date)}`]),
        btn("Beleg ansehen oder drucken", u.receipt),
        p("Dies ist eine Zahlungsbestätigung, keine offizielle Steuerrechnung (e-Qaimə). Wenn Ihr Unternehmen eine benötigt, wenden Sie sich an den Support."),
      ],
    }),
    az: (v, u) => ({
      subject: `Ödəniş alındı. Qaimə ${g(v.receiptNo)}`,
      blocks: [
        p(HI.az(v.name)),
        p("Təşəkkürlər! Ödənişinizi aldıq."),
        ul([`Qaimə: **${g(v.receiptNo)}**`, "Satıcı: BrightLoop", `Müştəri: ${g(v.customer)}${g(v.companyLine)}`, `Xidmət: ${g(v.service)} (${g(v.order)})`, `Məbləğ: **${g(v.amount)} USD**`, `Tarix: ${g(v.date)}`]),
        btn("Qaiməyə bax və ya çap et", u.receipt),
        p("Bu, ödəniş təsdiqi qaiməsidir, rəsmi vergi qaiməsi (e-qaimə) deyil. Şirkətinizə lazımdırsa, Dəstək-ə yazın."),
      ],
    }),
  },

  // Not in the prototype: a superadmin's one-off payment request (Release 1 sends it by email; payment is recorded manually).
  paymentRequest: {
    en: (v, u) => ({
      subject: `Payment request: ${g(v.title)}`,
      blocks: [
        p(HI.en(v.name)),
        p(`We sent you a payment request: **${g(v.title)}**, **${g(v.amount)}**${v.dueDate ? `, due by **${v.dueDate}**` : ""}.`),
        ...(v.note ? [p(v.note)] : []),
        p("We will send you the payment details. Already paid? Press \"I have paid\" on the payment request."),
        btn("View payment request", u.open),
      ],
    }),
    de: (v, u) => ({
      subject: `Zahlungsaufforderung: ${g(v.title)}`,
      blocks: [
        p(HI.de(v.name)),
        p(`wir haben Ihnen eine Zahlungsaufforderung geschickt: **${g(v.title)}**, **${g(v.amount)}**${v.dueDate ? `, fällig bis **${v.dueDate}**` : ""}.`),
        ...(v.note ? [p(v.note)] : []),
        p("Wir senden Ihnen die Zahlungsdetails. Schon bezahlt? Klicken Sie bei der Zahlungsaufforderung auf „Ich habe bezahlt“."),
        btn("Zahlungsaufforderung ansehen", u.open),
      ],
    }),
    az: (v, u) => ({
      subject: `Ödəniş tələbi: ${g(v.title)}`,
      blocks: [
        p(HI.az(v.name)),
        p(`Sizə ödəniş tələbi göndərdik: **${g(v.title)}**, **${g(v.amount)}**${v.dueDate ? `, son tarix **${v.dueDate}**` : ""}.`),
        ...(v.note ? [p(v.note)] : []),
        p("Sizə ödəniş təfərrüatlarını göndərəcəyik. Artıq ödəmisiniz? Ödəniş tələbində “Ödəniş etdim” düyməsini basın."),
        btn("Ödəniş tələbinə bax", u.open),
      ],
    }),
  },

  // Not in the prototype: a monthly subscription auto-paused after 3 unpaid reminders (design 2026-12-07).
  subscriptionPaused: {
    en: (v, u) => ({
      subject: "Your monthly support subscription was paused",
      blocks: [
        p(HI.en(v.name)),
        p("We paused your monthly technical-support subscription because the latest invoice stayed unpaid after 3 reminders."),
        p("No more monthly invoices will be sent until it is resumed. To resume, please contact Support."),
        btn("Contact Support", u.support),
      ],
    }),
    de: (v, u) => ({
      subject: "Ihr monatliches Support-Abonnement wurde pausiert",
      blocks: [
        p(HI.de(v.name)),
        p("wir haben Ihr monatliches Support-Abonnement pausiert, weil die letzte Rechnung auch nach 3 Erinnerungen unbezahlt blieb."),
        p("Es werden keine weiteren monatlichen Rechnungen gesendet, bis es fortgesetzt wird. Wenden Sie sich zur Fortsetzung bitte an den Support."),
        btn("Support kontaktieren", u.support),
      ],
    }),
    az: (v, u) => ({
      subject: "Aylıq dəstək abunəliyiniz dayandırıldı",
      blocks: [
        p(HI.az(v.name)),
        p("3 xatırlatmadan sonra da son qaimə ödənilmədiyi üçün aylıq texniki dəstək abunəliyinizi dayandırdıq."),
        p("Bərpa edilənə qədər yeni aylıq qaimə göndərilməyəcək. Bərpa üçün Dəstək ilə əlaqə saxlayın."),
        btn("Dəstəklə əlaqə", u.support),
      ],
    }),
  },

  // #11 Order cancelled (by the customer, after the refund outcome is known)
  orderCancelled: {
    en: (v, u) => ({
      subject: `Order ${g(v.order)} was cancelled`,
      blocks: [
        p(HI.en(v.name)),
        p(`As you asked, we cancelled your order for **${g(v.service)}**.`),
        p(`**Your refund:** ${g(v.refund)}`),
        ...(v.note ? [p(v.note)] : []),
        p("How it is worked out:"),
        ul([
          "Before your deposit was paid: the order is simply cancelled, there is nothing to refund.",
          'After your deposit was paid (work started): the seller proposes the refund in the order chat, based on the work already done; once you press "I agree", BrightLoop confirms and records it.',
          'After "ready for final payment": the deposit is not refunded and the final payment is not charged.',
        ]),
        p("**We will contact you soon** about your refund. Questions? Write in the order chat or contact Support."),
        btn("View my order", u.open),
      ],
    }),
    de: (v, u) => ({
      subject: `Bestellung ${g(v.order)} wurde storniert`,
      blocks: [
        p(HI.de(v.name)),
        p(`wie gewünscht haben wir Ihre Bestellung für **${g(v.service)}** storniert.`),
        p(`**Ihre Erstattung:** ${g(v.refund)}`),
        ...(v.note ? [p(v.note)] : []),
        p("So wird sie berechnet:"),
        ul([
          "Bevor Ihre Anzahlung bezahlt war: Die Bestellung wird einfach storniert, es gibt nichts zu erstatten.",
          "Nachdem Ihre Anzahlung bezahlt war (Arbeit begonnen): Der Anbieter schlägt die Erstattung im Bestell-Chat anhand der bereits erbrachten Arbeit vor; sobald Sie „Ich stimme zu“ klicken, bestätigt und erfasst BrightLoop sie.",
          "Nach „bereit zur Schlusszahlung“: Die Anzahlung wird nicht erstattet und die Schlusszahlung nicht berechnet.",
        ]),
        p("**Wir melden uns in Kürze bei Ihnen** zu Ihrer Erstattung. Fragen? Schreiben Sie im Bestell-Chat oder wenden Sie sich an den Support."),
        btn("Meine Bestellung ansehen", u.open),
      ],
    }),
    az: (v, u) => ({
      subject: `${g(v.order)} sifarişi ləğv edildi`,
      blocks: [
        p(HI.az(v.name)),
        p(`Xahişinizə uyğun olaraq **${g(v.service)}** üzrə sifarişinizi ləğv etdik.`),
        p(`**Geri ödənişiniz:** ${g(v.refund)}`),
        ...(v.note ? [p(v.note)] : []),
        p("Necə hesablanır:"),
        ul([
          "Depozit ödənilməmişdən əvvəl: sifariş sadəcə ləğv olunur, geri qaytarılacaq heç nə yoxdur.",
          "Depozit ödənildikdən sonra (iş başlayıb): satıcı görülmüş işə görə geri ödəməni sifariş çatında təklif edir; “Razıyam” düyməsini basdıqdan sonra BrightLoop onu təsdiq edir və qeyd edir.",
          "“Yekun ödənişə hazırdır” mərhələsindən sonra: depozit geri qaytarılmır, yekun ödəniş tutulmur.",
        ]),
        p("**Geri ödəmə barədə tezliklə sizinlə əlaqə saxlayacağıq.** Sualınız var? Sifariş çatında yazın və ya Dəstək-ə müraciət edin."),
        btn("Sifarişimə bax", u.open),
      ],
    }),
  },

  // #16 Status changed
  statusChanged: {
    en: (v, u) => ({
      subject: `Order ${g(v.order)}: ${g(v.status)}`,
      blocks: [p(HI.en(v.name)), p(`The status of your order for **${g(v.service)}** is now: **${g(v.status)}**.`), p(g(v.nextStep)), btn("View my order", u.open)],
    }),
    de: (v, u) => ({
      subject: `Bestellung ${g(v.order)}: ${g(v.status)}`,
      blocks: [p(HI.de(v.name)), p(`der Status Ihrer Bestellung für **${g(v.service)}** lautet jetzt: **${g(v.status)}**.`), p(g(v.nextStep)), btn("Meine Bestellung ansehen", u.open)],
    }),
    az: (v, u) => ({
      subject: `${g(v.order)} sifarişi: ${g(v.status)}`,
      blocks: [p(HI.az(v.name)), p(`**${g(v.service)}** üzrə sifarişinizin statusu indi: **${g(v.status)}**.`), p(g(v.nextStep)), btn("Sifarişimə bax", u.open)],
    }),
  },

  // #26 Project handover (carries the seller's link, so it is sent once and never queued)
  handover: {
    en: (v, u) => ({
      subject: "Your project is ready — create your admin account",
      blocks: [
        p(HI.en(v.name)),
        p(`Congratulations: **${g(v.service)}** is complete and fully paid. The work is fully yours.`),
        p("The last step is to take over the controls. Create your own admin username and password for your project:"),
        btn("Create your admin account", u.handover),
        p('Then log in, check that everything works, and press **"Confirm I have access"** on your order page. After that, we remove BrightLoop\'s access from your project, so only you can manage it.'),
        p("Questions? Write in the order chat."),
        btn("Open my order", u.open),
      ],
    }),
    de: (v, u) => ({
      subject: "Ihr Projekt ist fertig — erstellen Sie Ihr Admin-Konto",
      blocks: [
        p(HI.de(v.name)),
        p(`herzlichen Glückwunsch: **${g(v.service)}** ist abgeschlossen und vollständig bezahlt. Die Arbeit gehört Ihnen vollständig.`),
        p("Der letzte Schritt ist die Übernahme. Erstellen Sie Ihren eigenen Admin-Benutzernamen und Ihr Passwort für Ihr Projekt:"),
        btn("Admin-Konto erstellen", u.handover),
        p("Melden Sie sich dann an, prüfen Sie, ob alles funktioniert, und klicken Sie auf Ihrer Bestellseite auf **„Ich bestätige, dass ich Zugang habe“**. Danach entfernen wir den Zugang von BrightLoop aus Ihrem Projekt, sodass nur Sie es verwalten können."),
        p("Fragen? Schreiben Sie im Bestell-Chat."),
        btn("Meine Bestellung öffnen", u.open),
      ],
    }),
    az: (v, u) => ({
      subject: "Layihəniz hazırdır — admin hesabınızı yaradın",
      blocks: [
        p(HI.az(v.name)),
        p(`Təbrik edirik: **${g(v.service)}** tamamlandı və tam ödənildi. İş tam sizindir.`),
        p("Son addım idarəetməni təhvil almaqdır. Layihəniz üçün öz admin istifadəçi adınızı və şifrənizi yaradın:"),
        btn("Admin hesabımı yarat", u.handover),
        p("Sonra daxil olun, hər şeyin işlədiyini yoxlayın və sifariş səhifəsində **“Çıxışım olduğunu təsdiqləyirəm”** düyməsini basın. Bundan sonra BrightLoop-un çıxışını layihənizdən silirik, yalnız siz idarə edə bilərsiniz."),
        p("Sualınız var? Sifariş çatında yazın."),
        btn("Sifarişimi aç", u.open),
      ],
    }),
  },

  // #27 Handover reminder (7 days after the link)
  handoverReminder: {
    en: (v, u) => ({
      subject: `Reminder: create your admin account for ${g(v.service)}`,
      blocks: [
        p(HI.en(v.name)),
        p(`A week ago we sent you the link to take over **${g(v.service)}**. You have not confirmed access yet.`),
        p('Please create your own admin account and press **"Confirm I have access"** on your order page. Until then, BrightLoop\'s access stays on your project.'),
        btn("Create your admin account", u.handover),
        p("Stuck? Write in the order chat and we will help."),
        btn("Open my order", u.open),
      ],
    }),
    de: (v, u) => ({
      subject: `Erinnerung: Admin-Konto für ${g(v.service)} erstellen`,
      blocks: [
        p(HI.de(v.name)),
        p(`vor einer Woche haben wir Ihnen den Link zur Übernahme von **${g(v.service)}** gesendet. Sie haben den Zugang noch nicht bestätigt.`),
        p("Bitte erstellen Sie Ihr eigenes Admin-Konto und klicken Sie auf Ihrer Bestellseite auf **„Ich bestätige, dass ich Zugang habe“**. Bis dahin bleibt der Zugang von BrightLoop in Ihrem Projekt bestehen."),
        btn("Admin-Konto erstellen", u.handover),
        p("Hängen Sie fest? Schreiben Sie im Bestell-Chat, wir helfen Ihnen."),
        btn("Meine Bestellung öffnen", u.open),
      ],
    }),
    az: (v, u) => ({
      subject: `Xatırlatma: ${g(v.service)} üçün admin hesabınızı yaradın`,
      blocks: [
        p(HI.az(v.name)),
        p(`Bir həftə əvvəl **${g(v.service)}** layihəsini təhvil almaq üçün sizə link göndərmişdik. Çıxışı hələ təsdiqləməmisiniz.`),
        p("Zəhmət olmasa öz admin hesabınızı yaradın və sifariş səhifəsində **“Çıxışım olduğunu təsdiqləyirəm”** düyməsini basın. Bu vaxta qədər BrightLoop-un çıxışı layihənizdə qalır."),
        btn("Admin hesabımı yarat", u.handover),
        p("Çətinlik var? Sifariş çatında yazın, kömək edək."),
        btn("Sifarişimi aç", u.open),
      ],
    }),
  },

  // #19 New order for a member (seller)
  memberNewOrder: {
    en: (v, u) => ({
      subject: `New order for you: ${g(v.service)} (${g(v.order)})`,
      blocks: [
        p(HI.en(v.name)),
        p(`You have a new order: **${g(v.service)}** from ${g(v.customer)}. The deposit is not paid yet; you are told when work can start.`),
        btn("Open the order", u.myOrder),
      ],
    }),
    de: (v, u) => ({
      subject: `Neue Bestellung für Sie: ${g(v.service)} (${g(v.order)})`,
      blocks: [
        p(HI.de(v.name)),
        p(`Sie haben eine neue Bestellung: **${g(v.service)}** von ${g(v.customer)}. Die Anzahlung ist noch nicht bezahlt; Sie erfahren, wann die Arbeit beginnen kann.`),
        btn("Bestellung öffnen", u.myOrder),
      ],
    }),
    az: (v, u) => ({
      subject: `Sizin üçün yeni sifariş: ${g(v.service)} (${g(v.order)})`,
      blocks: [
        p(HI.az(v.name)),
        p(`Yeni sifarişiniz var: ${g(v.customer)} tərəfindən **${g(v.service)}**. Depozit hələ ödənilməyib; işə nə vaxt başlaya biləcəyiniz barədə sizə bildirilir.`),
        btn("Sifarişi aç", u.myOrder),
      ],
    }),
  },

  // #23 New order (admin, English only)
  adminNewOrder: enOnly((v, u) => ({
    subject: `New order ${g(v.order)} from ${g(v.customer)}`,
    blocks: [
      p(`${g(v.customer)} placed an order: **${g(v.service)}** (${g(v.seller)}), total ${g(v.amount)}, deposit due ${g(v.deposit)}.`),
      btn("Open the order", u.adminOrder),
    ],
  })),

  // #24 Payment reported by a customer (admin, English only)
  adminPaymentReported: enOnly((v, u) => ({
    subject: `Payment reported: ${g(v.customer)}, ${g(v.amount)}`,
    blocks: [
      p(`${g(v.customer)}${g(v.companyLine)} pressed "I have paid".`),
      ul([`When: ${g(v.date)}`, `Order(s): ${g(v.orders)}`, `Amount: ${g(v.amount)} USD`, `Method: ${g(v.method, "Bank transfer (manual)")}`, `Reference: ${g(v.reference, "—")}`, "Status: Reported (awaiting your confirmation)"]),
      p("The customer was told you confirm within 2 business days. Orders with a reported payment are excluded from the 14-day auto-cancel."),
      btn("Check and record the payment", v.order ? u.adminOrder : u.adminPayments),
    ],
  })),

  // #28 Repeat reminder (admin, English only)
  adminReportReminder: enOnly((v, u) => ({
    subject: `Reminder: payment from ${g(v.customer)} still unconfirmed`,
    blocks: [
      p(`${g(v.customer)}${g(v.companyLine)} reported a payment ${g(v.date)}, and it has not been confirmed after 2 business days.`),
      ul([`Order(s): ${g(v.orders)}`, `Amount: ${g(v.amount)} USD`, `Method: ${g(v.method, "Bank transfer (manual)")}`, `Reference: ${g(v.reference, "—")}`]),
      p("A reported payment is never cancelled automatically. The customer was told we confirm within 2 business days."),
      btn("Check and record the payment", v.order ? u.adminOrder : u.adminPayments),
    ],
  })),
};
