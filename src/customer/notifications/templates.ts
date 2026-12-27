// Email templates for the account emails (stage B). Copy follows docs/prototype/emails.md (#1-#6, #18).
// Each email is a list of simple blocks rendered to plain text and to a small inline-styled HTML page.
// Chat/ticket emails (later stages) must never include message text.
import type { Lang } from "../../i18n/strings";
import type { EmailMessage } from "./email";

import { COMMERCE_T, ADMIN_KINDS, MEMBER_KINDS, type CommerceEmailKind } from "./templates-commerce";
import { COLLAB_T, type CollabEmailKind } from "./templates-collab";
import { GIFT_FOOTER, GIFT_T, type GiftEmailKind } from "./templates-gifts";

export type Block =
  | { t: "p"; s: string } // paragraph; **bold** is supported
  | { t: "h"; s: string }
  | { t: "ol"; items: string[] }
  | { t: "btns"; items: { label: string; url: string }[] }
  | { t: "code"; s: string }; // a code to type in, large and centred

export type BaseEmailKind = "welcome" | "code" | "reset" | "exists" | "pwChanged" | "mfaOn" | "mfaOff" | "mfaLocked" | "deleted" | "chat";
export type EmailKind = BaseEmailKind | CommerceEmailKind | CollabEmailKind | GiftEmailKind;

/**
 * Emails that carry a secret (a verification link/code or a reset link). They are sent once and NEVER stored in the retry
 * queue (that would keep the secret in the database); if the send fails the customer asks for a new one.
 */
export const SECRET_KINDS: readonly EmailKind[] = ["welcome", "code", "reset", "handover", "handoverReminder"];
export type QueueableKind = Exclude<EmailKind, "welcome" | "code" | "reset" | "handover" | "handoverReminder">;
export const isQueueable = (k: string): k is QueueableKind => k in T && !(SECRET_KINDS as readonly string[]).includes(k);

export interface EmailVars {
  lang: Lang;
  origin: string;
  /**
   * Greeting name. The name is user-supplied text, so it is passed ONLY for accounts whose email is verified; emails
   * to unverified addresses (welcome, code, reset, deleted) greet neutrally. It never appears in a subject.
   */
  name?: string;
  code?: string;
  verifyToken?: string;
  resetToken?: string;
  /** pwChanged: true when the user changed it while signed in (their current device stays signed in). */
  others?: boolean;
  /** chat: order number, seller and service names. The message text is NEVER part of an email. */
  order?: string;
  seller?: string;
  service?: string;
  /** Order / payment emails (stage D1). Money and dates arrive already formatted for the recipient's language. */
  amount?: string;
  deposit?: string;
  dueDate?: string;
  receiptNo?: string;
  /** Customer's name and, for companies, the ready-made line " — Company, VÖEN 123" (receipts and admin emails). */
  customer?: string;
  companyLine?: string;
  date?: string;
  method?: string;
  reference?: string;
  /** Several order numbers, comma separated. */
  orders?: string;
  title?: string;
  note?: string;
  /** Path under /account for the "open" button (validated in buildEmail). */
  link?: string;
  /** Status emails (#16): translated status name and the next-step sentence. */
  status?: string;
  nextStep?: string;
  /** Cancellation email (#11): the refund outcome sentence and an optional note from BrightLoop. */
  refund?: string;
  /** Handover emails (#26, #27): the seller's https link (checked in buildEmail). */
  handoverLink?: string;
  /** Gift emails: the redeem code and the gift's name (in the recipient's language). */
  giftCode?: string;
  gift?: string;
}

export interface Built { subject: string; blocks: Block[] }
export type Builder = (v: EmailVars, u: Urls) => Built;
export interface Urls {
  verify: string; reset: string; login: string; forgot: string; security: string; support: string; messages: string;
  register: string; gifts: string;
  /** Link given in vars.link (or the orders list), the payments page, the receipt page, the admin order / payments pages. */
  open: string; payments: string; receipt: string; adminOrder: string; adminPayments: string; services: string;
  /** Seller-entered https link of the handover emails (validated, else the order page) and the member panel order page. */
  handover: string;
  /** Superadmin pages (admin emails): a validated /admin path from vars.link, else the admin home. */
  adminLink: string; myOrder: string;
}

const btn = (label: string, url: string): Block => ({ t: "btns", items: [{ label, url }] });
const p = (s: string): Block => ({ t: "p", s });

const FOOTER: Record<Lang, string> = {
  en: "BrightLoop · You are receiving this email because you have an account on brightloop.live.",
  de: "BrightLoop · Sie erhalten diese E-Mail, weil Sie ein Konto auf brightloop.live haben.",
  az: "BrightLoop · Bu e-poçt brightloop.live saytında hesabınız olduğuna görə göndərilib.",
};

const HI: Record<Lang, (n?: string) => string> = {
  en: (n) => (n ? `Hi ${n},` : "Hi,"),
  de: (n) => (n ? `Guten Tag ${n},` : "Guten Tag,"),
  az: (n) => (n ? `Salam ${n},` : "Salam,"),
};

const TEAM: Record<Lang, string[]> = {
  en: ["Thank you for choosing us.", "The BrightLoop team"],
  de: ["Vielen Dank, dass Sie sich für uns entschieden haben.", "Ihr BrightLoop-Team"],
  az: ["Bizi seçdiyiniz üçün təşəkkür edirik.", "BrightLoop komandası"],
};

const BASE_T: Record<BaseEmailKind, Record<Lang, Builder>> = {
  // #1 Welcome + how-to-use guide, sent together with the verify link and code.
  welcome: {
    en: (v, u) => ({
      subject: "Welcome to BrightLoop. Please verify your email",
      blocks: [
        p(HI.en(v.name)),
        p("Welcome to BrightLoop! Your account is ready. Just one step left: verify your email."),
        btn("Verify my email", u.verify),
        p(`Or enter this code on the site: **${v.code}** (valid for 10 minutes).`),
        { t: "h", s: "How it works" },
        {
          t: "ol",
          items: [
            "**Choose a service and order.** Pick a package on the Pricing page, add it to your cart and place the order.",
            "**Pay at least 50% to start.** After you order, we contact you about the deposit (at least 50%; you can pay more). You get a receipt by email.",
            "**Work together.** Fill in the forms your seller sends you, and use the order chat for questions, files and changes (2 revision rounds are free; extra revisions are agreed in the chat). Every order shows one simple status: Deposit due, Your input needed, In progress, Awaiting your review, Final payment due, Completed.",
            "**Final payment and delivery.** When the work is ready, we ask for the remaining 50%. After it is paid, you get the final delivery and the work is fully yours.",
          ],
        },
        p("Questions about your account or a payment? Open **Support** in your account. For questions about one order, use that order's chat."),
        ...TEAM.en.map(p),
      ],
    }),
    de: (v, u) => ({
      subject: "Willkommen bei BrightLoop. Bitte bestätigen Sie Ihre E-Mail-Adresse",
      blocks: [
        p(HI.de(v.name)),
        p("willkommen bei BrightLoop! Ihr Konto ist bereit. Es fehlt nur noch ein Schritt: Bitte bestätigen Sie Ihre E-Mail-Adresse."),
        btn("E-Mail bestätigen", u.verify),
        p(`Oder geben Sie diesen Code auf der Website ein: **${v.code}** (10 Minuten gültig).`),
        { t: "h", s: "So funktioniert es" },
        {
          t: "ol",
          items: [
            "**Leistung wählen und bestellen.** Wählen Sie auf der Seite „Preise“ ein Paket, legen Sie es in den Warenkorb und geben Sie die Bestellung auf.",
            "**Mit mindestens 50 % starten.** Nach Ihrer Bestellung melden wir uns wegen der Anzahlung (mindestens 50 %, Sie können auch mehr zahlen). Den Beleg erhalten Sie per E-Mail.",
            "**Gemeinsam arbeiten.** Füllen Sie die Formulare aus, die Ihr Anbieter Ihnen schickt, und nutzen Sie den Bestell-Chat für Fragen, Dateien und Änderungen (2 Überarbeitungsrunden sind kostenlos, weitere werden im Chat vereinbart). Jede Bestellung zeigt einen einfachen Status: Anzahlung fällig, Ihre Angaben werden benötigt, In Bearbeitung, Wartet auf Ihre Prüfung, Schlusszahlung fällig, Abgeschlossen.",
            "**Schlusszahlung und Lieferung.** Wenn die Arbeit fertig ist, bitten wir um die restlichen 50 %. Nach der Zahlung erhalten Sie die endgültige Lieferung, und die Arbeit gehört Ihnen vollständig.",
          ],
        },
        p("Fragen zu Ihrem Konto oder zu einer Zahlung? Öffnen Sie in Ihrem Konto den **Support**. Für Fragen zu einer einzelnen Bestellung nutzen Sie den Chat dieser Bestellung."),
        ...TEAM.de.map(p),
      ],
    }),
    az: (v, u) => ({
      subject: "BrightLoop-a xoş gəldiniz. Zəhmət olmasa e-poçtunuzu təsdiqləyin",
      blocks: [
        p(HI.az(v.name)),
        p("BrightLoop-a xoş gəldiniz! Hesabınız hazırdır. Bir addım qalıb: e-poçtunuzu təsdiqləyin."),
        btn("E-poçtumu təsdiqlə", u.verify),
        p(`Və ya bu kodu saytda daxil edin: **${v.code}** (10 dəqiqə etibarlıdır).`),
        { t: "h", s: "Necə işləyir" },
        {
          t: "ol",
          items: [
            "**Xidmət seçin və sifariş verin.** Qiymətlər səhifəsindən paketi seçin, səbətə əlavə edin və sifariş verin.",
            "**Başlamaq üçün ən azı 50% ödəyin.** Sifarişdən sonra depozit üçün (ən azı 50%, istəsəniz daha çox) sizinlə əlaqə saxlayırıq. Qaiməni e-poçtla alırsınız.",
            "**Birlikdə işləyin.** Satıcının göndərdiyi formaları doldurun, sual, fayl və düzəlişlər üçün sifariş çatından istifadə edin (2 revizya turu pulsuzdur, əlavə revizyalar çatda razılaşdırılır). Hər sifarişin bir sadə statusu var: Depozit gözlənilir, Sizin cavabınız lazımdır, İş gedir, Baxışınızı gözləyir, Yekun ödəniş gözlənilir, Tamamlandı.",
            "**Yekun ödəniş və təhvil.** İş hazır olanda qalan 50%-i istəyirik. Ödənişdən sonra yekun təhvili alırsınız və iş tam sizin olur.",
          ],
        },
        p("Hesab və ya ödənişlə bağlı sualınız var? Hesabınızda **Dəstək** bölməsini açın. Konkret sifariş haqqında suallar üçün həmin sifarişin çatından istifadə edin."),
        ...TEAM.az.map(p),
      ],
    }),
  },

  // #2 Verification code (resend)
  code: {
    en: (v, u) => ({
      subject: `Your BrightLoop verification code: ${v.code}`,
      blocks: [
        p(HI.en(v.name)),
        p(`Here is your new code: **${v.code}**. It is valid for 10 minutes.`),
        p("You can also click the button:"),
        btn("Verify my email", u.verify),
        p("If you did not ask for this, you can ignore this email."),
      ],
    }),
    de: (v, u) => ({
      subject: `Ihr BrightLoop-Bestätigungscode: ${v.code}`,
      blocks: [
        p(HI.de(v.name)),
        p(`hier ist Ihr neuer Code: **${v.code}**. Er ist 10 Minuten gültig.`),
        p("Sie können auch auf die Schaltfläche klicken:"),
        btn("E-Mail bestätigen", u.verify),
        p("Wenn Sie das nicht angefordert haben, können Sie diese E-Mail ignorieren."),
      ],
    }),
    az: (v, u) => ({
      subject: `BrightLoop təsdiq kodunuz: ${v.code}`,
      blocks: [
        p(HI.az(v.name)),
        p(`Yeni kodunuz: **${v.code}**. 10 dəqiqə etibarlıdır.`),
        p("Düyməni də basa bilərsiniz:"),
        btn("E-poçtumu təsdiqlə", u.verify),
        p("Bunu siz istəməmisinizsə, bu e-poçta məhəl qoymayın."),
      ],
    }),
  },

  // #3 Password reset
  reset: {
    en: (v, u) => ({
      subject: "Reset your BrightLoop password",
      blocks: [
        p(HI.en(v.name)),
        p("We got a request to reset your password. Click the button to choose a new one. The link works once and expires in 1 hour."),
        btn("Reset password", u.reset),
        p("If you did not ask for this, ignore this email. Your password stays the same."),
      ],
    }),
    de: (v, u) => ({
      subject: "BrightLoop-Passwort zurücksetzen",
      blocks: [
        p(HI.de(v.name)),
        p("wir haben eine Anfrage erhalten, Ihr Passwort zurückzusetzen. Klicken Sie auf die Schaltfläche, um ein neues zu wählen. Der Link funktioniert einmal und läuft nach 1 Stunde ab."),
        btn("Passwort zurücksetzen", u.reset),
        p("Wenn Sie das nicht angefordert haben, ignorieren Sie diese E-Mail. Ihr Passwort bleibt unverändert."),
      ],
    }),
    az: (v, u) => ({
      subject: "BrightLoop şifrənizi sıfırlayın",
      blocks: [
        p(HI.az(v.name)),
        p("Şifrənizin sıfırlanması üçün sorğu aldıq. Yeni şifrə seçmək üçün düyməni basın. Link bir dəfə işləyir və 1 saatdan sonra bitir."),
        btn("Şifrəni sıfırla", u.reset),
        p("Bunu siz istəməmisinizsə, e-poçta məhəl qoymayın. Şifrəniz dəyişmir."),
      ],
    }),
  },

  // #4 Someone tried to register with an existing email (no name: the sender of the request must learn nothing)
  exists: {
    en: (_v, u) => ({
      subject: "You already have a BrightLoop account",
      blocks: [
        p(HI.en()),
        p("Someone tried to create a BrightLoop account with this email address, but you already have one."),
        { t: "btns", items: [{ label: "Log in", url: u.login }, { label: "Reset my password", url: u.forgot }] },
        p("If it was you, just log in. If it was not you, you can ignore this email. Nothing has changed on your account."),
      ],
    }),
    de: (_v, u) => ({
      subject: "Sie haben bereits ein BrightLoop-Konto",
      blocks: [
        p(HI.de()),
        p("jemand hat versucht, mit dieser E-Mail-Adresse ein BrightLoop-Konto zu erstellen, aber Sie haben bereits eines."),
        { t: "btns", items: [{ label: "Anmelden", url: u.login }, { label: "Passwort zurücksetzen", url: u.forgot }] },
        p("Wenn Sie das waren, melden Sie sich einfach an. Wenn nicht, können Sie diese E-Mail ignorieren. An Ihrem Konto hat sich nichts geändert."),
      ],
    }),
    az: (_v, u) => ({
      subject: "BrightLoop hesabınız artıq var",
      blocks: [
        p(HI.az()),
        p("Kimsə bu e-poçt ünvanı ilə BrightLoop hesabı yaratmağa çalışdı, amma sizin artıq hesabınız var."),
        { t: "btns", items: [{ label: "Daxil ol", url: u.login }, { label: "Şifrəmi sıfırla", url: u.forgot }] },
        p("Bu, sizsinizsə, sadəcə daxil olun. Siz deyilsinizsə, e-poçta məhəl qoymayın. Hesabınızda heç nə dəyişməyib."),
      ],
    }),
  },

  // #5 Password changed ("all devices" after a reset; "all your other devices" after a change while signed in)
  pwChanged: {
    en: (v, u) => ({
      subject: "Your BrightLoop password was changed",
      blocks: [
        p(HI.en(v.name)),
        p(v.others ? "Your password was just changed, and we signed you out on all your other devices." : "Your password was just changed, and we signed you out on all devices."),
        p("If this was you, no action is needed. If it was not you, reset your password now and contact Support."),
        { t: "btns", items: [{ label: "Reset password", url: u.forgot }, { label: "Contact Support", url: u.support }] },
      ],
    }),
    de: (v, u) => ({
      subject: "Ihr BrightLoop-Passwort wurde geändert",
      blocks: [
        p(HI.de(v.name)),
        p(v.others ? "Ihr Passwort wurde soeben geändert, und wir haben Sie auf allen Ihren anderen Geräten abgemeldet." : "Ihr Passwort wurde soeben geändert, und wir haben Sie auf allen Geräten abgemeldet."),
        p("Wenn Sie das waren, ist nichts weiter zu tun. Wenn nicht, setzen Sie Ihr Passwort jetzt zurück und kontaktieren Sie den Support."),
        { t: "btns", items: [{ label: "Passwort zurücksetzen", url: u.forgot }, { label: "Support kontaktieren", url: u.support }] },
      ],
    }),
    az: (v, u) => ({
      subject: "BrightLoop şifrəniz dəyişdirildi",
      blocks: [
        p(HI.az(v.name)),
        p(v.others ? "Şifrəniz indicə dəyişdirildi və digər bütün cihazlarınızdan çıxış etdik." : "Şifrəniz indicə dəyişdirildi və bütün cihazlardan çıxış etdik."),
        p("Bu, sizsinizsə, heç nə etmək lazım deyil. Siz deyilsinizsə, şifrənizi dərhal sıfırlayın və Dəstək-ə yazın."),
        { t: "btns", items: [{ label: "Şifrəni sıfırla", url: u.forgot }, { label: "Dəstək-ə yaz", url: u.support }] },
      ],
    }),
  },

  // #6 Two-step verification turned on
  mfaOn: {
    en: (v) => ({
      subject: "Two-step verification is now on",
      blocks: [
        p(HI.en(v.name)),
        p("Two-step verification is now on for your BrightLoop account. From now on you enter a code from your authenticator app when you log in. Keep your recovery codes in a safe place."),
        p("If this was not you, reset your password and contact Support right away."),
      ],
    }),
    de: (v) => ({
      subject: "Die Zwei-Faktor-Authentifizierung ist jetzt aktiv",
      blocks: [
        p(HI.de(v.name)),
        p("für Ihr BrightLoop-Konto ist jetzt die Zwei-Faktor-Authentifizierung aktiv. Ab sofort geben Sie bei der Anmeldung einen Code aus Ihrer Authenticator-App ein. Bewahren Sie Ihre Wiederherstellungscodes sicher auf."),
        p("Wenn Sie das nicht waren, setzen Sie Ihr Passwort zurück und kontaktieren Sie sofort den Support."),
      ],
    }),
    az: (v) => ({
      subject: "İkiaddımlı doğrulama aktiv edildi",
      blocks: [
        p(HI.az(v.name)),
        p("BrightLoop hesabınız üçün ikiaddımlı doğrulama aktiv edildi. İndi daxil olanda authenticator tətbiqindəki kodu daxil edəcəksiniz. Bərpa kodlarını təhlükəsiz yerdə saxlayın."),
        p("Bunu siz etməmisinizsə, şifrənizi sıfırlayın və dərhal Dəstək-ə yazın."),
      ],
    }),
  },

  // #6 Two-step verification turned off
  mfaOff: {
    en: (v, u) => ({
      subject: "Two-step verification was turned off",
      blocks: [
        p(HI.en(v.name)),
        p("Two-step verification was turned off for your BrightLoop account. Your account is now protected by your password only."),
        p("If this was not you, reset your password and contact Support right away."),
        btn("Security settings", u.security),
      ],
    }),
    de: (v, u) => ({
      subject: "Die Zwei-Faktor-Authentifizierung wurde deaktiviert",
      blocks: [
        p(HI.de(v.name)),
        p("für Ihr BrightLoop-Konto wurde die Zwei-Faktor-Authentifizierung deaktiviert. Ihr Konto ist jetzt nur noch durch Ihr Passwort geschützt."),
        p("Wenn Sie das nicht waren, setzen Sie Ihr Passwort zurück und kontaktieren Sie sofort den Support."),
        btn("Sicherheitseinstellungen", u.security),
      ],
    }),
    az: (v, u) => ({
      subject: "İkiaddımlı doğrulama söndürüldü",
      blocks: [
        p(HI.az(v.name)),
        p("BrightLoop hesabınız üçün ikiaddımlı doğrulama söndürüldü. Hesabınız indi yalnız şifrə ilə qorunur."),
        p("Bunu siz etməmisinizsə, şifrənizi sıfırlayın və dərhal Dəstək-ə yazın."),
        btn("Təhlükəsizlik parametrləri", u.security),
      ],
    }),
  },

  // Security notice: too many wrong two-step codes (neutral subject, no name in it)
  mfaLocked: {
    en: (v, u) => ({
      subject: "Several wrong verification codes were entered on your account",
      blocks: [
        p(HI.en(v.name)),
        p("Several wrong two-step verification codes were entered on your BrightLoop account. For your safety, further code attempts are blocked for 15 minutes."),
        p("If this was you, wait a little and try again. If it was not you, someone may know your password: reset it now and contact Support."),
        { t: "btns", items: [{ label: "Reset password", url: u.forgot }, { label: "Contact Support", url: u.support }] },
      ],
    }),
    de: (v, u) => ({
      subject: "Für Ihr Konto wurden mehrere falsche Bestätigungscodes eingegeben",
      blocks: [
        p(HI.de(v.name)),
        p("für Ihr BrightLoop-Konto wurden mehrere falsche Codes der Zwei-Faktor-Authentifizierung eingegeben. Zu Ihrer Sicherheit sind weitere Eingaben für 15 Minuten gesperrt."),
        p("Wenn Sie das waren, warten Sie kurz und versuchen Sie es erneut. Wenn nicht, kennt jemand möglicherweise Ihr Passwort: Setzen Sie es jetzt zurück und kontaktieren Sie den Support."),
        { t: "btns", items: [{ label: "Passwort zurücksetzen", url: u.forgot }, { label: "Support kontaktieren", url: u.support }] },
      ],
    }),
    az: (v, u) => ({
      subject: "Hesabınızda bir neçə yanlış təsdiq kodu daxil edildi",
      blocks: [
        p(HI.az(v.name)),
        p("BrightLoop hesabınızda ikiaddımlı doğrulamanın bir neçə yanlış kodu daxil edildi. Təhlükəsizliyiniz üçün sonrakı cəhdlər 15 dəqiqə bloklanıb."),
        p("Bu, sizsinizsə, bir az gözləyib yenidən cəhd edin. Siz deyilsinizsə, şifrənizi kimsə bilə bilər: dərhal sıfırlayın və Dəstək-ə yazın."),
        { t: "btns", items: [{ label: "Şifrəni sıfırla", url: u.forgot }, { label: "Dəstək-ə yaz", url: u.support }] },
      ],
    }),
  },

  // #18 Account deletion confirmed
  deleted: {
    en: (v) => ({
      subject: "Your BrightLoop account was deleted",
      blocks: [
        p(HI.en(v.name)),
        p("As you asked, we deleted your BrightLoop account. Your personal data was erased or anonymised. We keep only the minimum payment records that the law requires."),
        p("Thank you for being with us. You are always welcome back."),
      ],
    }),
    de: (v) => ({
      subject: "Ihr BrightLoop-Konto wurde gelöscht",
      blocks: [
        p(HI.de(v.name)),
        p("wie gewünscht haben wir Ihr BrightLoop-Konto gelöscht. Ihre personenbezogenen Daten wurden gelöscht oder anonymisiert. Wir behalten nur die Mindestaufzeichnungen zu Zahlungen, die das Gesetz verlangt."),
        p("Vielen Dank, dass Sie bei uns waren. Sie sind jederzeit wieder willkommen."),
      ],
    }),
    az: (v) => ({
      subject: "BrightLoop hesabınız silindi",
      blocks: [
        p(HI.az(v.name)),
        p("Xahişinizə uyğun olaraq BrightLoop hesabınızı sildik. Şəxsi məlumatlarınız silindi və ya anonimləşdirildi. Yalnız qanunun tələb etdiyi minimum ödəniş qeydlərini saxlayırıq."),
        p("Bizimlə olduğunuz üçün təşəkkür edirik. Hər zaman yenidən xoş gəlmisiniz."),
      ],
    }),
  },

  // #14 New chat message. Never contains the message text, only that there is one.
  chat: {
    en: (v, u) => ({
      subject: `New message about order ${v.order ?? ""}`.trim(),
      blocks: [
        p(HI.en(v.name)),
        p(`You have a new message from ${v.seller ?? "your seller"} about **${v.service ?? "your order"}**.`),
        btn("Open the chat", v.link ? u.open : u.messages),
      ],
    }),
    de: (v, u) => ({
      subject: `Neue Nachricht zu Bestellung ${v.order ?? ""}`.trim(),
      blocks: [
        p(HI.de(v.name)),
        p(`Sie haben eine neue Nachricht von ${v.seller ?? "Ihrem Anbieter"} zu **${v.service ?? "Ihrer Bestellung"}**.`),
        btn("Chat öffnen", v.link ? u.open : u.messages),
      ],
    }),
    az: (v, u) => ({
      subject: `${v.order ?? ""} sifarişi üzrə yeni mesaj`.trim(),
      blocks: [
        p(HI.az(v.name)),
        p(`**${v.service ?? "Sifarişiniz"}** üzrə ${v.seller ?? "satıcı"} tərəfindən yeni mesajınız var.`),
        btn("Çatı aç", v.link ? u.open : u.messages),
      ],
    }),
  },
};

const T: Record<EmailKind, Record<Lang, Builder>> = { ...BASE_T, ...COMMERCE_T, ...COLLAB_T, ...GIFT_T };

// ---------- rendering ----------

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** **bold** -> <strong>, everything else escaped. */
function inlineHtml(s: string): string {
  return s.split("**").map((part, i) => (i % 2 ? `<strong>${esc(part)}</strong>` : esc(part))).join("");
}
const inlineText = (s: string) => s.split("**").join("");

const FONT = "font-family:Arial,Helvetica,sans-serif";

function renderHtml(lang: Lang, blocks: Block[], footer: string): string {
  const body = blocks
    .map((b) => {
      switch (b.t) {
        case "p":
          return `<p style="margin:0 0 16px;font-size:15px;line-height:1.55;color:#1e293b">${inlineHtml(b.s)}</p>`;
        case "h":
          return `<h2 style="margin:24px 0 10px;font-size:17px;color:#0b1120">${esc(b.s)}</h2>`;
        case "ol":
          return `<ol style="margin:0 0 16px;padding-left:22px;font-size:15px;line-height:1.55;color:#1e293b">${b.items.map((i) => `<li style="margin-bottom:8px">${inlineHtml(i)}</li>`).join("")}</ol>`;
        case "btns":
          return `<p style="margin:0 0 20px">${b.items
            .map((i) => `<a href="${esc(i.url)}" style="display:inline-block;margin:0 10px 8px 0;padding:12px 22px;background:#22d3ee;color:#0b1120;font-weight:700;font-size:15px;border-radius:10px;text-decoration:none">${esc(i.label)}</a>`)
            .join("")}</p>`;
        case "code":
          return `<p style="margin:8px 0 24px;text-align:center"><span style="display:inline-block;padding:16px 26px;border:2px dashed #0e7490;border-radius:12px;font-family:'Courier New',monospace;font-size:26px;font-weight:700;letter-spacing:2px;color:#0b1120">${esc(b.s)}</span></p>`;
      }
    })
    .join("\n");
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;${FONT}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#0b1120;padding:18px 28px;font-size:22px;font-weight:700;color:#f8fafc;${FONT}">Bright<span style="color:#22d3ee">Loop</span></td></tr>
<tr><td style="padding:28px">
${body}
</td></tr>
<tr><td style="padding:16px 28px 24px;font-size:12px;line-height:1.5;color:#64748b;border-top:1px solid #e2e8f0;${FONT}">${esc(footer)}</td></tr>
</table></td></tr></table></body></html>`;
}

function renderText(footer: string, blocks: Block[]): string {
  const out: string[] = [];
  for (const b of blocks) {
    switch (b.t) {
      case "p": out.push(inlineText(b.s)); break;
      case "h": out.push(b.s.toUpperCase()); break;
      case "ol": out.push(b.items.map((s, i) => `${i + 1}. ${inlineText(s)}`).join("\n")); break;
      case "btns": out.push(b.items.map((i) => `${i.label}: ${i.url}`).join("\n")); break;
      case "code": out.push(`    ${b.s}`); break;
    }
  }
  out.push("--", footer);
  return out.join("\n\n").replace(/\n\n--\n\n/, "\n\n--\n");
}

const ADMIN_FOOTER = "BrightLoop admin notification. You get these emails because you are the BrightLoop superadmin.";
const MEMBER_FOOTER: Record<Lang, string> = {
  en: "BrightLoop · You are receiving this email because you sell services on brightloop.live.",
  de: "BrightLoop · Sie erhalten diese E-Mail, weil Sie auf brightloop.live Leistungen anbieten.",
  az: "BrightLoop · Bu e-poçt brightloop.live saytında xidmət satdığınıza görə göndərilib.",
};

/** Only paths inside the customer panel can be linked from an email. */
function safeLink(origin: string, path: string | undefined): string | null {
  if (!path || !/^\/account(?:\/[A-Za-z0-9._~!$&'()*+,;=:@%/-]*)?$/.test(path) || path.includes("//") || path.includes("..")) return null;
  return origin + path;
}

/** The handover link is entered by the seller: only a plain https URL without credentials may become an email button. */
export function safeHandoverLink(raw: string | undefined): string | null {
  if (!raw || raw.length > 300 || /[\s<>"'\\]/.test(raw)) return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && !u.username && !u.password && u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Builds a ready-to-send message. `to` is the recipient address. */
export function buildEmail(kind: EmailKind, to: string, v: EmailVars): EmailMessage {
  const o = v.origin.replace(/\/+$/, "");
  const urls: Urls = {
    verify: v.verifyToken ? `${o}/account/verify/confirm?token=${encodeURIComponent(v.verifyToken)}` : `${o}/account/verify`,
    reset: v.resetToken ? `${o}/account/reset?token=${encodeURIComponent(v.resetToken)}` : `${o}/account/forgot`,
    login: `${o}/account/login`,
    register: `${o}/account/register`,
    gifts: `${o}/account/gifts`,
    forgot: `${o}/account/forgot`,
    security: `${o}/account/security`,
    support: `${o}/account/support`,
    messages: `${o}/account/messages`,
    open: safeLink(o, v.link) ?? `${o}/account/orders`,
    payments: `${o}/account/payments`,
    receipt: `${o}/account/receipts/${encodeURIComponent(v.receiptNo ?? "")}`,
    adminOrder: `${o}/admin/orders/${encodeURIComponent(v.order ?? "")}`,
    adminPayments: `${o}/admin/payments`,
    services: `${o}/${v.lang}/services`,
    handover: safeHandoverLink(v.handoverLink) ?? safeLink(o, v.link) ?? `${o}/account/orders`,
    myOrder: `${o}/admin/my/orders/${encodeURIComponent(v.order ?? "")}`,
    adminLink: v.link && /^\/admin\/[A-Za-z0-9/_-]{1,60}$/.test(v.link) ? `${o}${v.link}` : `${o}/admin`,
  };
  const { subject, blocks } = T[kind][v.lang](v, urls);
  // A gift code goes to people who may not have an account yet, so it has its own footer.
  const footer = (ADMIN_KINDS as readonly string[]).includes(kind) ? ADMIN_FOOTER : (MEMBER_KINDS as readonly string[]).includes(kind) ? MEMBER_FOOTER[v.lang] : kind === "giftCode" ? GIFT_FOOTER[v.lang] : FOOTER[v.lang];
  return { to, subject, text: renderText(footer, blocks), html: renderHtml(v.lang, blocks, footer) };
}
