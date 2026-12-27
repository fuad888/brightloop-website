// Customer-panel UI strings (EN / DE / AZ). Texts come from the approved prototype (docs/prototype);
// screens that the prototype does not cover (forgot/reset password, password change, recovery-code login,
// validation messages) are marked "(not in prototype)" and need the owner's review.
// Email copy lives in notifications/templates.ts.
import type { Lang } from "../i18n/strings";

type Tri = readonly [en: string, de: string, az: string];

const S = {
  // ---------- shared ----------
  "nav.overview": ["Overview", "Übersicht", "İcmal"],
  // ---------- gift codes (not in prototype) ----------
  "nav.gifts": ["My gifts", "Meine Geschenke", "Hədiyyələrim"],
  "gift.title": ["My gifts", "Meine Geschenke", "Hədiyyələrim"],
  "gift.lead": [
    "Gift codes linked to your account. Using a code is your choice, and codes have no expiry date.",
    "Mit Ihrem Konto verknüpfte Geschenkcodes. Ob Sie einen Code nutzen, entscheiden Sie. Codes laufen nicht ab.",
    "Hesabınıza bağlı hədiyyə kodları. Koddan istifadə məcburi deyil, kodların son istifadə tarixi yoxdur.",
  ],
  "gift.empty": ["You have no gift codes yet.", "Sie haben noch keine Geschenkcodes.", "Hələ hədiyyə kodunuz yoxdur."],
  "gift.verify": [
    "Verify your email address to see the codes claimed with it.",
    "Bestätigen Sie Ihre E-Mail-Adresse, um die damit angeforderten Codes zu sehen.",
    "Bu ünvanla götürülən kodları görmək üçün e-poçtunuzu təsdiqləyin.",
  ],
  "gift.verifyLink": ["Verify my email", "E-Mail bestätigen", "E-poçtumu təsdiqlə"],
  "gift.code": ["Code", "Code", "Kod"],
  "gift.status": ["Status", "Status", "Status"],
  "gift.state.active": ["Ready to use", "Einlösbar", "İstifadəyə hazırdır"],
  "gift.state.reserved": ["On an order, waiting for the deposit", "In einer Bestellung, Anzahlung offen", "Sifarişdədir, depozit gözlənilir"],
  "gift.state.used": ["Used", "Eingelöst", "İstifadə olunub"],
  "gift.state.done": ["Delivered", "Erbracht", "Yerinə yetirilib"],
  "gift.state.revoked": ["No longer valid", "Nicht mehr gültig", "Artıq keçərli deyil"],
  "gift.howOrder": [
    "Add to your cart: {items}. The gift appears at checkout, where you can use it or keep it for later.",
    "Legen Sie in den Warenkorb: {items}. Das Geschenk erscheint an der Kasse, dort nutzen Sie es oder heben es auf.",
    "Səbətə əlavə edin: {items}. Hədiyyə sifarişin rəsmiləşdirilməsi səhifəsində görünəcək; orada istifadə edə və ya sonraya saxlaya bilərsiniz.",
  ],
  "gift.toPricing": ["See packages", "Pakete ansehen", "Paketlərə bax"],
  "gift.howService": [
    "This gift needs no order. Send us the request and we reply in Support.",
    "Für dieses Geschenk ist keine Bestellung nötig. Senden Sie uns die Anfrage, wir antworten im Support.",
    "Bu hədiyyə üçün sifariş lazım deyil. Sorğunu göndərin, cavabı Dəstək bölməsində yazacağıq.",
  ],
  "gift.details": ["Website address or details (optional)", "Website-Adresse oder Details (optional)", "Sayt ünvanı və ya əlavə məlumat (istəyə bağlı)"],
  "gift.send": ["Use this gift", "Geschenk einlösen", "Hədiyyədən istifadə et"],
  "gift.openOrder": ["Order {no}", "Bestellung {no}", "Sifariş {no}"],
  "gift.openTicket": ["Request {no}", "Anfrage {no}", "Sorğu {no}"],
  "gift.add.title": ["Add a code", "Code hinzufügen", "Kod əlavə et"],
  "gift.add.hint": [
    "Did you claim a gift with a different email address? Enter the code here.",
    "Haben Sie ein Geschenk mit einer anderen E-Mail-Adresse angefordert? Geben Sie den Code hier ein.",
    "Hədiyyəni başqa e-poçtla götürmüsünüz? Kodu bura yazın.",
  ],
  "gift.add.button": ["Add", "Hinzufügen", "Əlavə et"],
  "gift.m.added": ["The code was added to your account.", "Der Code wurde Ihrem Konto hinzugefügt.", "Kod hesabınıza əlavə olundu."],
  "gift.m.mine": ["This code is already in your account.", "Dieser Code ist bereits in Ihrem Konto.", "Bu kod artıq hesabınızdadır."],
  "gift.m.invalid": ["That code is not valid. Check it and try again.", "Dieser Code ist nicht gültig. Bitte prüfen Sie ihn.", "Kod düzgün deyil. Yoxlayıb yenidən yazın."],
  "gift.m.one_only": ["You already have a gift from this promotion (one per customer).", "Sie haben aus dieser Aktion bereits ein Geschenk (eines pro Kunde).", "Bu kampaniyadan artıq hədiyyəniz var (hər müştəriyə bir hədiyyə)."],
  "gift.m.sent": ["Your request was sent. We reply in Support.", "Ihre Anfrage wurde gesendet. Wir antworten im Support.", "Sorğunuz göndərildi. Cavabı Dəstək bölməsində yazacağıq."],
  "gift.m.failed": ["That did not work. Please try again.", "Das hat nicht geklappt. Bitte versuchen Sie es erneut.", "Alınmadı. Yenidən cəhd edin."],
  "gift.m.limit": ["Too many tries. Please wait a little.", "Zu viele Versuche. Bitte warten Sie kurz.", "Çox cəhd etdiniz. Bir az gözləyin."],
  "gift.row": ["Gift", "Geschenk", "Hədiyyə"],
  "gift.co.title": ["Your gift", "Ihr Geschenk", "Hədiyyəniz"],
  "gift.co.off": ["{amount} is taken off this order.", "{amount} werden von dieser Bestellung abgezogen.", "Bu sifarişdən {amount} çıxılır."],
  "gift.co.benefit": ["This gift is added to your order. The price does not change.", "Dieses Geschenk wird Ihrer Bestellung hinzugefügt. Der Preis bleibt gleich.", "Bu hədiyyə sifarişinizə əlavə olunur. Qiymət dəyişmir."],
  "gift.co.remove": ["Don't use it on this order", "Bei dieser Bestellung nicht einlösen", "Bu sifarişdə istifadə etmə"],
  "gift.co.none": ["No gift is used on this order. Your code stays in My gifts.", "Bei dieser Bestellung wird kein Geschenk eingelöst. Ihr Code bleibt unter „Meine Geschenke“.", "Bu sifarişdə hədiyyə istifadə olunmur. Kodunuz “Hədiyyələrim”də qalır."],
  "gift.co.use": ["Use: {name}", "Einlösen: {name}", "İstifadə et: {name}"],
  "gift.co.waiting": ["{name}: to use it, add {items} to your cart.", "{name}: zum Einlösen {items} in den Warenkorb legen.", "{name}: istifadə üçün səbətə {items} əlavə edin."],
  "nav.profile": ["Profile", "Profil", "Profil"],
  "nav.security": ["Security", "Sicherheit", "Təhlükəsizlik"],
  "nav.logout": ["Log out", "Abmelden", "Çıxış"],
  "nav.login": ["Log in", "Anmelden", "Daxil ol"],
  "nav.account": ["My account", "Mein Konto", "Hesabım"],
  "footer.terms": ["Terms", "Bedingungen", "Şərtlər"],
  "footer.refund": ["Refund policy", "Rückerstattung", "Geri qaytarma"],
  "footer.subscription": ["Subscription terms", "Abonnementbedingungen", "Abunəlik şərtləri"],
  "nav.aria": ["My account", "Mein Konto", "Hesabım"],
  "nav.language": ["Language", "Sprache", "Dil"],
  "common.required": ["required", "erforderlich", "məcburi"],
  "common.back": ["Back", "Zurück", "Geri"],

  // ---------- generic errors (not in prototype except 404/500 pages) ----------
  "err.title": ["Something went wrong", "Etwas ist schiefgelaufen", "Nəsə səhv getdi"],
  "err.text": [
    "It’s on our side, not yours. Please try again in a minute. If it keeps happening, contact Support and quote this reference.",
    "Der Fehler liegt bei uns, nicht bei Ihnen. Bitte versuchen Sie es in einer Minute erneut. Wenn es weiterhin passiert, wenden Sie sich an den Support und nennen Sie diese Referenz.",
    "Bu, bizim tərəfdəndir, sizin deyil. Bir dəqiqə sonra yenidən cəhd edin. Təkrarlanarsa, Support-a yazın və bu istinad nömrəsini göstərin.",
  ],
  "err.ref": ["Ref: {ref}", "Ref: {ref}", "Ref: {ref}"],
  "err.retry": ["Try again", "Erneut versuchen", "Yenidən cəhd et"],
  "err.support": ["Contact Support", "Support kontaktieren", "Support-a yaz"],
  "nf.title": ["We couldn’t find that page", "Diese Seite konnten wir nicht finden", "Bu səhifə tapılmadı"],
  "nf.text": [
    "It may have moved, or you may not have access to it. Check the link, or go back to your account.",
    "Sie wurde möglicherweise verschoben, oder Sie haben keinen Zugriff darauf. Prüfen Sie den Link oder kehren Sie zu Ihrem Konto zurück.",
    "Köçürülmüş ola bilər və ya ona çıxışınız yoxdur. Linki yoxlayın və ya hesabınıza qayıdın.",
  ],
  "nf.go": ["Go to my account", "Zu meinem Konto", "Hesabıma keç"],
  "unavailable.title": ["Temporarily unavailable", "Vorübergehend nicht verfügbar", "Müvəqqəti əlçatmazdır"],
  "unavailable.text": [
    "The customer area is not available right now. Please try again in a little while.",
    "Der Kundenbereich ist gerade nicht verfügbar. Bitte versuchen Sie es in Kürze erneut.",
    "Müştəri bölməsi hazırda əlçatmazdır. Bir az sonra yenidən cəhd edin.",
  ],
  "form.expired": [
    "The form expired. Please reload the page and try again.",
    "Das Formular ist abgelaufen. Bitte laden Sie die Seite neu und versuchen Sie es erneut.",
    "Formanın vaxtı bitib. Səhifəni yeniləyib yenidən cəhd edin.",
  ],
  "form.captcha": [
    "Please complete the security check and try again.",
    "Bitte schließen Sie die Sicherheitsprüfung ab und versuchen Sie es erneut.",
    "Təhlükəsizlik yoxlamasını tamamlayıb yenidən cəhd edin.",
  ],
  "form.rate": [
    "Too many attempts. Please wait a few minutes and try again.",
    "Zu viele Versuche. Bitte warten Sie einige Minuten und versuchen Sie es erneut.",
    "Çox cəhd edildi. Bir neçə dəqiqə gözləyib yenidən cəhd edin.",
  ],
  "form.required": ["This field is required.", "Dieses Feld ist erforderlich.", "Bu sahə mütləqdir."],
  "form.invalid": ["Please check this field.", "Bitte prüfen Sie dieses Feld.", "Zəhmət olmasa bu sahəni yoxlayın."],
  "form.fixErrors": ["Please fix the highlighted fields.", "Bitte korrigieren Sie die markierten Felder.", "Zəhmət olmasa qeyd olunan sahələri düzəldin."],
  "form.mismatch": ["The two passwords do not match.", "Die beiden Passwörter stimmen nicht überein.", "İki şifrə uyğun gəlmir."],

  // ---------- register ----------
  "reg.title": ["Create your account", "Erstellen Sie Ihr Konto", "Hesab yaradın"],
  "reg.lead": [
    "One account for your orders, messages, files and receipts.",
    "Ein Konto für Ihre Bestellungen, Nachrichten, Dateien und Belege.",
    "Sifarişləriniz, mesajlarınız, fayllarınız və qaimələriniz üçün bir hesab.",
  ],
  "reg.type": ["Account type", "Kontotyp", "Hesab növü"],
  "reg.individual": ["Individual", "Privatperson", "Fərdi"],
  "reg.individualHint": ["For yourself", "Für Sie persönlich", "Şəxsi istifadə üçün"],
  "reg.company": ["Company", "Unternehmen", "Şirkət"],
  "reg.companyHint": ["Receipts carry your company details", "Belege enthalten Ihre Firmendaten", "Qaimələrdə şirkət məlumatı olur"],
  "reg.fullName": ["Full name", "Vollständiger Name", "Ad və soyad"],
  "reg.companyName": ["Company legal name", "Offizieller Firmenname", "Şirkətin hüquqi adı"],
  "reg.country": ["Country of registration", "Land der Registrierung", "Qeydiyyat ölkəsi"],
  "country.AZ": ["Azerbaijan", "Aserbaidschan", "Azərbaycan"],
  "country.DE": ["Germany", "Deutschland", "Almaniya"],
  "country.OTHER": ["Other", "Anderes", "Digər"],
  "reg.voen": ["Tax ID (VÖEN)", "Steuernummer (VÖEN)", "VÖEN"],
  "reg.voenHint": ["Printed on your receipts.", "Wird auf Ihren Belegen angegeben.", "Qaimələrdə göstərilir."],
  "reg.contact": ["Contact person", "Ansprechperson", "Əlaqə şəxsi"],
  "reg.email": ["Email", "E-Mail", "E-poçt"],
  "reg.password": ["Password", "Passwort", "Şifrə"],
  "reg.language": ["Language", "Sprache", "Dil"],
  "reg.languageHint": ["Used for emails and your panel.", "Wird für E-Mails und Ihr Kundenkonto verwendet.", "E-poçtlar və panel bu dildə olacaq."],
  "reg.agree": [
    "I agree to the {terms} and {privacy}.",
    "Ich stimme den {terms} und der {privacy} zu.",
    "{terms} və {privacy} ilə razıyam.",
  ],
  "reg.terms": ["Terms of Service", "Nutzungsbedingungen", "İstifadə Şərtləri"],
  "reg.privacy": ["Privacy Policy", "Datenschutzerklärung", "Gizlilik Siyasəti"],
  "reg.submit": ["Create account", "Konto erstellen", "Hesab yarat"],
  "reg.have": ["Already have an account?", "Sie haben bereits ein Konto?", "Artıq hesabınız var?"],
  "pw.aria": ["Password requirements", "Passwortanforderungen", "Şifrə tələbləri"],
  "pw.len": ["At least 10 characters", "Mindestens 10 Zeichen", "Ən azı 10 simvol"],
  "pw.lower": ["A lowercase letter", "Ein Kleinbuchstabe", "Kiçik hərf"],
  "pw.upper": ["An uppercase letter", "Ein Großbuchstabe", "Böyük hərf"],
  "pw.special": ["A special character (for example ! ? # $)", "Ein Sonderzeichen (zum Beispiel ! ? # $)", "Xüsusi simvol (məsələn ! ? # $)"],
  "pw.met": ["met", "erfüllt", "ödənilib"],
  "pw.unmet": ["not met yet", "noch nicht erfüllt", "hələ ödənilməyib"],
  "pw.note": [
    "We also check that your password has not appeared in a known data leak.",
    "Wir prüfen außerdem, ob Ihr Passwort in einem bekannten Datenleck aufgetaucht ist.",
    "Şifrənin məlum məlumat sızmalarında olmadığını da yoxlayırıq.",
  ],
  "err.emailFormat": ["Please enter a valid email address.", "Bitte geben Sie eine gültige E-Mail-Adresse ein.", "Düzgün e-poçt ünvanı daxil edin."],
  "err.emailPermanent": [
    "Please use a permanent email address.",
    "Bitte verwenden Sie eine dauerhafte E-Mail-Adresse.",
    "Zəhmət olmasa daimi e-poçt ünvanı istifadə edin.",
  ],
  "err.pwRules": [
    "Your password does not meet all the requirements below.",
    "Ihr Passwort erfüllt nicht alle Anforderungen unten.",
    "Şifrəniz aşağıdakı tələblərin hamısına cavab vermir.",
  ],
  "err.pwLeaked": [
    "This password appeared in a known data leak. Please choose a different one.",
    "Dieses Passwort ist in einem bekannten Datenleck aufgetaucht. Bitte wählen Sie ein anderes.",
    "Bu şifrə məlum məlumat sızmasında görünüb. Zəhmət olmasa başqa şifrə seçin.",
  ],
  "err.agree": [
    "Please accept the Terms of Service and the Privacy Policy to continue.",
    "Bitte akzeptieren Sie die Nutzungsbedingungen und die Datenschutzerklärung, um fortzufahren.",
    "Davam etmək üçün İstifadə Şərtləri və Gizlilik Siyasətini qəbul edin.",
  ],
  "err.nameChars": [
    "Please use plain letters here: no links, addresses or the characters / : @.",
    "Bitte verwenden Sie hier nur normalen Text: keine Links, Adressen oder die Zeichen / : @.",
    "Burada yalnız adi mətn istifadə edin: link, ünvan və ya / : @ simvolları olmasın.",
  ],
  "err.voen": ["Please check the tax ID.", "Bitte prüfen Sie die Steuernummer.", "VÖEN-i yoxlayın."],
  "err.phone": ["Please enter a valid phone number.", "Bitte geben Sie eine gültige Telefonnummer ein.", "Düzgün telefon nömrəsi daxil edin."],

  // ---------- verify ----------
  "verify.title": ["Check your email", "Prüfen Sie Ihre E-Mails", "E-poçtunuzu yoxlayın"],
  "verify.lead": [
    "We sent you an email to {email}. If you don’t see it, check your Spam folder.",
    "Wir haben eine E-Mail an {email} gesendet. Wenn Sie sie nicht sehen, schauen Sie in Ihren Spam-Ordner.",
    "{email} ünvanına e-poçt göndərdik. Görmürsünüzsə, Spam qovluğunu yoxlayın.",
  ],
  "verify.codeLabel": [
    "Enter the 6-digit code from the email",
    "Geben Sie den 6-stelligen Code aus der E-Mail ein",
    "E-poçtdakı 6 rəqəmli kodu daxil edin",
  ],
  "verify.help": [
    "Or just click the button in the email. The code is valid for 10 minutes.",
    "Oder klicken Sie einfach auf die Schaltfläche in der E-Mail. Der Code ist 10 Minuten gültig.",
    "Və ya e-poçtdakı düyməni basın. Kod 10 dəqiqə etibarlıdır.",
  ],
  "verify.submit": ["Verify email", "E-Mail bestätigen", "E-poçtu təsdiqlə"],
  "verify.resend": ["Resend email", "E-Mail erneut senden", "Yenidən göndər"],
  "verify.cooldown": ["You can resend in {n} s", "Erneut senden in {n} s möglich", "{n} saniyə sonra yenidən göndərə bilərsiniz"],
  "verify.wrong": ["Wrong address?", "Falsche Adresse?", "Ünvan səhvdir?"],
  "verify.change": ["Change email", "E-Mail ändern", "E-poçtu dəyiş"],
  "verify.badCode": [
    "That code is not correct or has expired. Check the email, or request a new one.",
    "Dieser Code ist nicht korrekt oder abgelaufen. Prüfen Sie die E-Mail oder fordern Sie einen neuen an.",
    "Bu kod düzgün deyil və ya müddəti bitib. E-poçtu yoxlayın və ya yenisini istəyin.",
  ],
  "verify.tooMany": [
    "Too many wrong codes. Please request a new email.",
    "Zu viele falsche Codes. Bitte fordern Sie eine neue E-Mail an.",
    "Çox səhv kod daxil edildi. Yeni e-poçt istəyin.",
  ],
  "verify.resent": [
    "We sent a new email. Check your Spam folder too.",
    "Wir haben eine neue E-Mail gesendet. Schauen Sie auch im Spam-Ordner nach.",
    "Yeni e-poçt göndərdik. Spam qovluğuna da baxın.",
  ],
  "verify.wait": [
    "Please wait a minute before asking for another email.",
    "Bitte warten Sie eine Minute, bevor Sie eine weitere E-Mail anfordern.",
    "Başqa e-poçt istəməzdən əvvəl bir dəqiqə gözləyin.",
  ],
  "verify.needed": [
    "Please verify your email to continue.",
    "Bitte bestätigen Sie Ihre E-Mail-Adresse, um fortzufahren.",
    "Davam etmək üçün e-poçtunuzu təsdiqləyin.",
  ],
  "verify.already": ["Your email is already verified.", "Ihre E-Mail-Adresse ist bereits bestätigt.", "E-poçtunuz artıq təsdiqlənib."],
  "verify.linkBadTitle": ["This link is not valid", "Dieser Link ist ungültig", "Bu link etibarsızdır"],
  "verify.linkBad": [
    "It was already used or has expired. If you already verified your email, just log in. Otherwise request a new email.",
    "Er wurde bereits verwendet oder ist abgelaufen. Wenn Sie Ihre E-Mail-Adresse bereits bestätigt haben, melden Sie sich einfach an. Andernfalls fordern Sie eine neue E-Mail an.",
    "O, artıq istifadə olunub və ya müddəti bitib. E-poçtu artıq təsdiqləmisinizsə, sadəcə daxil olun. Əks halda yeni e-poçt istəyin.",
  ],
  "verify.confirmTitle": ["Confirm your email", "Bestätigen Sie Ihre E-Mail-Adresse", "E-poçtunuzu təsdiqləyin"],
  "verify.confirmLead": [
    "Press the button to confirm that this email address is yours.",
    "Klicken Sie auf die Schaltfläche, um zu bestätigen, dass diese E-Mail-Adresse Ihnen gehört.",
    "Bu e-poçt ünvanının sizə aid olduğunu təsdiqləmək üçün düyməni basın.",
  ],
  "verify.confirmBtn": ["Confirm my email", "E-Mail bestätigen", "E-poçtumu təsdiqlə"],
  "verify.requestNew": ["Request a new email", "Neue E-Mail anfordern", "Yeni e-poçt istə"],

  // ---------- login ----------
  "login.title": ["Log in", "Anmelden", "Daxil ol"],
  "login.lead": [
    "Welcome back. Your orders are waiting.",
    "Willkommen zurück. Ihre Bestellungen warten auf Sie.",
    "Yenidən xoş gəldiniz. Sifarişləriniz sizi gözləyir.",
  ],
  "login.email": ["Email", "E-Mail", "E-poçt"],
  "login.password": ["Password", "Passwort", "Şifrə"],
  "login.forgot": ["Forgot your password?", "Passwort vergessen?", "Şifrəni unutmusunuz?"],
  "login.submit": ["Log in", "Anmelden", "Daxil ol"],
  "login.new": ["New to BrightLoop?", "Neu bei BrightLoop?", "BrightLoop-da yenisiniz?"],
  "login.create": ["Create an account", "Konto erstellen", "Hesab yaradın"],
  "login.bad": ["The email or password is not correct.", "E-Mail oder Passwort ist nicht korrekt.", "E-poçt və ya şifrə düzgün deyil."],
  "login.limited": [
    "Too many attempts. Please wait 10 minutes and try again, or reset your password.",
    "Zu viele Versuche. Bitte warten Sie 10 Minuten und versuchen Sie es erneut oder setzen Sie Ihr Passwort zurück.",
    "Çox cəhd edildi. 10 dəqiqə gözləyib yenidən cəhd edin və ya şifrənizi sıfırlayın.",
  ],
  "login.locked": [
    "Your account is locked for 15 minutes after several wrong passwords. You can try again at {time}, or reset your password now.",
    "Ihr Konto ist nach mehreren falschen Passwörtern für 15 Minuten gesperrt. Sie können es um {time} erneut versuchen oder Ihr Passwort jetzt zurücksetzen.",
    "Bir neçə yanlış şifrədən sonra hesabınız 15 dəqiqəlik bloklanıb. {time} olduqda yenidən cəhd edə bilərsiniz və ya şifrənizi indi sıfırlaya bilərsiniz.",
  ],
  "login.yourTime": [" (your time)", " (Ihre Zeit)", " (sizin vaxtınızla)"],
  "login.reset": ["Reset your password", "Passwort zurücksetzen", "Şifrəni sıfırla"],
  "login.expiredTitle": ["Log in again", "Erneut anmelden", "Yenidən daxil olun"],
  "login.expired": [
    "Your session expired, so we signed you out to keep your account safe. Log in again and you will return to the page you were on.",
    "Ihre Sitzung ist abgelaufen, daher haben wir Sie zur Sicherheit Ihres Kontos abgemeldet. Melden Sie sich erneut an, und Sie kehren zur vorherigen Seite zurück.",
    "Sessiyanızın müddəti bitdi, hesabınızın təhlükəsizliyi üçün sizi çıxardıq. Yenidən daxil olun, olduğunuz səhifəyə qayıdacaqsınız.",
  ],
  "login.verified": [
    "Your email is verified. Log in to continue.",
    "Ihre E-Mail-Adresse ist bestätigt. Melden Sie sich an, um fortzufahren.",
    "E-poçtunuz təsdiqləndi. Davam etmək üçün daxil olun.",
  ],
  "login.resetDone": [
    "Your password was changed. Log in with your new password.",
    "Ihr Passwort wurde geändert. Melden Sie sich mit dem neuen Passwort an.",
    "Şifrəniz dəyişdirildi. Yeni şifrənizlə daxil olun.",
  ],
  "login.deleted": ["Your account was deleted.", "Ihr Konto wurde gelöscht.", "Hesabınız silindi."],

  // ---------- 2FA at login ----------
  "mfa.title": ["Two-step verification", "Zwei-Faktor-Authentifizierung", "İkiaddımlı doğrulama"],
  "mfa.lead": [
    "Open your authenticator app and enter the 6-digit code for BrightLoop.",
    "Öffnen Sie Ihre Authenticator-App und geben Sie den 6-stelligen Code für BrightLoop ein.",
    "Authenticator tətbiqini açın və BrightLoop üçün 6 rəqəmli kodu daxil edin.",
  ],
  "mfa.codeLabel": ["Authentication code", "Authentifizierungscode", "Doğrulama kodu"],
  "mfa.submit": ["Continue", "Weiter", "Davam et"],
  "mfa.useRecovery": ["Use a recovery code instead", "Stattdessen einen Wiederherstellungscode verwenden", "Bərpa kodundan istifadə et"],
  "mfa.useApp": ["Use the authenticator app instead", "Stattdessen die Authenticator-App verwenden", "Bunun əvəzinə authenticator tətbiqindən istifadə et"],
  "mfa.recoveryLead": [
    "Enter one of your recovery codes. Each code works only once.",
    "Geben Sie einen Ihrer Wiederherstellungscodes ein. Jeder Code funktioniert nur einmal.",
    "Bərpa kodlarınızdan birini daxil edin. Hər kod yalnız bir dəfə işləyir.",
  ],
  "mfa.recoveryLabel": ["Recovery code", "Wiederherstellungscode", "Bərpa kodu"],
  "mfa.lost": [
    "Lost your device and recovery codes? {link} — we will verify your identity.",
    "Gerät und Wiederherstellungscodes verloren? {link} — wir prüfen Ihre Identität.",
    "Cihazınızı və bərpa kodlarını itirmisiniz? {link} — şəxsiyyətinizi yoxlayacağıq.",
  ],
  "mfa.lostLink": ["Contact Support", "Kontaktieren Sie den Support", "Support-a yazın"],
  "mfa.bad": ["That code is not correct.", "Dieser Code ist nicht korrekt.", "Bu kod düzgün deyil."],

  // ---------- forgot / reset password (not in prototype) ----------
  "forgot.title": ["Reset your password", "Passwort zurücksetzen", "Şifrəni sıfırlayın"],
  "forgot.lead": [
    "Enter your email and we will send you a link to choose a new password.",
    "Geben Sie Ihre E-Mail-Adresse ein, und wir senden Ihnen einen Link zum Festlegen eines neuen Passworts.",
    "E-poçtunuzu daxil edin, yeni şifrə seçmək üçün sizə link göndərək.",
  ],
  "forgot.submit": ["Send reset link", "Link senden", "Sıfırlama linkini göndər"],
  "forgot.sent": [
    "If an account exists for that address, we sent a link to reset the password. It works once and expires in 1 hour. Check your Spam folder too.",
    "Falls für diese Adresse ein Konto existiert, haben wir einen Link zum Zurücksetzen des Passworts gesendet. Er funktioniert einmal und läuft nach 1 Stunde ab. Schauen Sie auch im Spam-Ordner nach.",
    "Bu ünvan üçün hesab varsa, şifrəni sıfırlamaq üçün link göndərdik. Link bir dəfə işləyir və 1 saatdan sonra bitir. Spam qovluğuna da baxın.",
  ],
  "forgot.back": ["Back to log in", "Zurück zur Anmeldung", "Daxil olmağa qayıt"],
  "reset.title": ["Choose a new password", "Neues Passwort wählen", "Yeni şifrə seçin"],
  "reset.new": ["New password", "Neues Passwort", "Yeni şifrə"],
  "reset.repeat": ["Repeat new password", "Neues Passwort wiederholen", "Yeni şifrəni təkrarlayın"],
  "reset.submit": ["Change password", "Passwort ändern", "Şifrəni dəyiş"],
  "reset.invalidTitle": ["This link is not valid", "Dieser Link ist ungültig", "Bu link etibarsızdır"],
  "reset.invalid": [
    "It was already used or has expired. Request a new link to reset your password.",
    "Er wurde bereits verwendet oder ist abgelaufen. Fordern Sie einen neuen Link zum Zurücksetzen Ihres Passworts an.",
    "O, artıq istifadə olunub və ya müddəti bitib. Şifrəni sıfırlamaq üçün yeni link istəyin.",
  ],
  "reset.requestNew": ["Request a new link", "Neuen Link anfordern", "Yeni link istə"],

  // ---------- overview ----------
  "ov.title": ["Welcome, {name}", "Willkommen, {name}", "Xoş gəldiniz, {name}"],
  "ov.lead": [
    "Everything about your orders will live here.",
    "Alles zu Ihren Bestellungen finden Sie hier.",
    "Sifarişlərinizlə bağlı hər şey burada olacaq.",
  ],
  "ov.verifyTitle": ["Please verify your email.", "Bitte bestätigen Sie Ihre E-Mail-Adresse.", "Zəhmət olmasa e-poçtunuzu təsdiqləyin."],
  "ov.verifyText": [
    "You need a verified email to place orders and send messages. We sent a link and a 6-digit code to {email} — check Spam too.",
    "Zum Bestellen und Schreiben von Nachrichten brauchen Sie eine bestätigte E-Mail-Adresse. Wir haben einen Link und einen 6-stelligen Code an {email} gesendet — schauen Sie auch im Spam-Ordner nach.",
    "Sifariş vermək və mesaj yazmaq üçün təsdiqlənmiş e-poçt lazımdır. {email} ünvanına link və 6 rəqəmli kod göndərdik — Spam qovluğuna da baxın.",
  ],
  "ov.enterCode": ["Enter code", "Code eingeben", "Kodu daxil et"],
  "ov.ordersTitle": ["Active orders", "Aktive Bestellungen", "Aktiv sifarişlər"],
  "ov.ordersEmpty": [
    "No orders yet. Pick a service and your first order will show up here.",
    "Noch keine Bestellungen. Wählen Sie eine Leistung, dann erscheint Ihre erste Bestellung hier.",
    "Hələ sifarişiniz yoxdur. Xidmət seçin, ilk sifarişiniz burada görünəcək.",
  ],
  "ov.seeServices": ["See services and pricing", "Leistungen und Preise ansehen", "Xidmətlərə və qiymətlərə bax"],
  "ov.howTitle": ["How ordering works", "So funktioniert das Bestellen", "Sifariş necə işləyir"],
  "ov.how1": [
    "Choose a service and add it to your cart.",
    "Wählen Sie eine Leistung und legen Sie sie in den Warenkorb.",
    "Xidmət seçin və səbətə əlavə edin.",
  ],
  "ov.how2": [
    "Place the order. We contact you about the 50% deposit.",
    "Geben Sie die Bestellung auf. Wir melden uns wegen der Anzahlung von 50 %.",
    "Sifariş verin. 50% depozit üçün sizinlə əlaqə saxlayırıq.",
  ],
  "ov.how3": [
    "Fill in forms and chat with the seller about your order.",
    "Füllen Sie Formulare aus und schreiben Sie mit dem Anbieter zu Ihrer Bestellung.",
    "Formaları doldurun, sifariş üzrə satıcı ilə yazışın.",
  ],
  "ov.how4": [
    "When the work is ready, pay the remaining 50% and get the final delivery.",
    "Ist die Arbeit fertig, zahlen Sie die restlichen 50 % und erhalten die endgültige Lieferung.",
    "İş hazır olanda qalan 50%-i ödəyin və yekun təhvil alın.",
  ],

  // ---------- profile ----------
  "profile.title": ["Profile", "Profil", "Profil"],
  "profile.leadCompany": [
    "Company details appear on your receipts.",
    "Die Firmendaten erscheinen auf Ihren Belegen.",
    "Şirkət məlumatları qaimələrdə göstərilir.",
  ],
  "profile.leadIndividual": [
    "Your details for orders and receipts.",
    "Ihre Angaben für Bestellungen und Belege.",
    "Sifarişlər və qaimələr üçün məlumatlarınız.",
  ],
  "profile.type": ["Account type", "Kontotyp", "Hesab növü"],
  "profile.typeHint": [
    "To change this, contact Support.",
    "Um dies zu ändern, wenden Sie sich an den Support.",
    "Dəyişmək üçün Support-a yazın.",
  ],
  "profile.email": ["Email", "E-Mail", "E-poçt"],
  "profile.verified": ["Verified ✓", "Bestätigt ✓", "Təsdiqlənib ✓"],
  "profile.notVerified": ["Not verified yet", "Noch nicht bestätigt", "Hələ təsdiqlənməyib"],
  "profile.phone": ["Phone", "Telefon", "Telefon"],
  "profile.voen": ["VÖEN", "VÖEN", "VÖEN"],
  "profile.tz": [
    "Dates and times are shown in your browser’s time zone: {tz}.",
    "Datum und Uhrzeit werden in der Zeitzone Ihres Browsers angezeigt: {tz}.",
    "Tarix və vaxtlar brauzerinizin saat qurşağında göstərilir: {tz}.",
  ],
  "profile.tzFallback": ["your browser’s time zone", "die Zeitzone Ihres Browsers", "brauzerinizin saat qurşağı"],
  "profile.save": ["Save changes", "Änderungen speichern", "Dəyişiklikləri saxla"],
  "profile.saved": ["Your changes were saved.", "Ihre Änderungen wurden gespeichert.", "Dəyişikliklər saxlanıldı."],

  // ---------- security ----------
  "sec.title": ["Security", "Sicherheit", "Təhlükəsizlik"],
  "sec.lead": [
    "Protect your account and manage your data.",
    "Schützen Sie Ihr Konto und verwalten Sie Ihre Daten.",
    "Hesabınızı qoruyun və məlumatlarınızı idarə edin.",
  ],
  "sec.tfaTitle": ["Two-step verification (optional)", "Zwei-Faktor-Authentifizierung (optional)", "İkiaddımlı doğrulama (istəyə görə)"],
  "sec.tfaHint": [
    "Use an authenticator app such as Google Authenticator or Microsoft Authenticator.",
    "Verwenden Sie eine Authenticator-App wie Google Authenticator oder Microsoft Authenticator.",
    "Google Authenticator və ya Microsoft Authenticator kimi tətbiqdən istifadə edin.",
  ],
  "sec.tfaStep1": ["Install an authenticator app.", "Installieren Sie eine Authenticator-App.", "Authenticator tətbiqini quraşdırın."],
  "sec.tfaStep2": [
    "Scan this QR code or type the key.",
    "Scannen Sie diesen QR-Code oder geben Sie den Schlüssel ein.",
    "Bu QR kodu skan edin və ya açarı yazın.",
  ],
  "sec.tfaStep3": [
    "Enter the 6-digit code to turn it on.",
    "Geben Sie den 6-stelligen Code ein, um sie zu aktivieren.",
    "Aktiv etmək üçün 6 rəqəmli kodu daxil edin.",
  ],
  "sec.tfaCantScan": ["Can’t scan? Enter this key:", "Scannen nicht möglich? Geben Sie diesen Schlüssel ein:", "Skan edə bilmirsiniz? Bu açarı daxil edin:"],
  "sec.tfaCode": ["6-digit code", "6-stelliger Code", "6 rəqəmli kod"],
  "sec.tfaTurnOn": ["Turn on", "Aktivieren", "Aktiv et"],
  "sec.tfaStart": ["Set up two-step verification", "Zwei-Faktor-Authentifizierung einrichten", "İkiaddımlı doğrulamanı qur"],
  "sec.tfaEnableHint": [
    "Confirm with your password and the code from your app.",
    "Bestätigen Sie mit Ihrem Passwort und dem Code aus Ihrer App.",
    "Şifrənizi və tətbiqinizdəki kodu daxil edərək təsdiqləyin.",
  ],
  "sec.tfaCancel": ["Cancel setup", "Einrichtung abbrechen", "Qurulmanı ləğv et"],
  "sec.tfaOn": ["Two-step verification is on.", "Die Zwei-Faktor-Authentifizierung ist aktiv.", "İkiaddımlı doğrulama aktivdir."],
  "sec.tfaOnHint": [
    "You enter a code from your authenticator app when you log in.",
    "Beim Anmelden geben Sie einen Code aus Ihrer Authenticator-App ein.",
    "Daxil olanda authenticator tətbiqindəki kodu daxil edirsiniz.",
  ],
  "sec.tfaOffHint": [
    "To turn it off, confirm with your password and a code from your app (or a recovery code).",
    "Zum Deaktivieren bestätigen Sie mit Ihrem Passwort und einem Code aus Ihrer App (oder einem Wiederherstellungscode).",
    "Söndürmək üçün şifrənizi və tətbiqinizdəki kodu (və ya bərpa kodunu) daxil edin.",
  ],
  "sec.tfaTurnOff": ["Turn off", "Deaktivieren", "Söndür"],
  "sec.tfaDone": [
    "Two-step verification is now on. Save your recovery codes now — they are shown only once.",
    "Die Zwei-Faktor-Authentifizierung ist jetzt aktiv. Speichern Sie Ihre Wiederherstellungscodes jetzt — sie werden nur einmal angezeigt.",
    "İkiaddımlı doğrulama aktiv edildi. Bərpa kodlarını indi saxlayın — yalnız bir dəfə göstərilir.",
  ],
  "sec.tfaOffDone": [
    "Two-step verification was turned off.",
    "Die Zwei-Faktor-Authentifizierung wurde deaktiviert.",
    "İkiaddımlı doğrulama söndürüldü.",
  ],
  "sec.tfaBad": ["That code is not correct. Try the newest code in your app.", "Dieser Code ist nicht korrekt. Versuchen Sie den neuesten Code in Ihrer App.", "Bu kod düzgün deyil. Tətbiqdəki ən son kodu yoxlayın."],
  "sec.tfaBadOff": [
    "The password or the code is not correct.",
    "Das Passwort oder der Code ist nicht korrekt.",
    "Şifrə və ya kod düzgün deyil.",
  ],
  "sec.recoveryTitle": ["Recovery codes", "Wiederherstellungscodes", "Bərpa kodları"],
  "sec.recoveryHint": [
    "Shown once, right after you turn on 2FA. Each code works one time. Store them safely.",
    "Werden nur einmal angezeigt, direkt nach dem Aktivieren der 2FA. Jeder Code funktioniert nur einmal. Bewahren Sie sie sicher auf.",
    "2FA aktiv edildikdən dərhal sonra yalnız bir dəfə göstərilir. Hər kod bir dəfə işləyir. Təhlükəsiz yerdə saxlayın.",
  ],
  "sec.download": ["Download", "Herunterladen", "Yüklə"],
  "sec.print": ["Print", "Drucken", "Çap et"],
  "sec.pwTitle": ["Change password", "Passwort ändern", "Şifrəni dəyiş"],
  "sec.pwHint": [
    "You stay signed in here; all your other devices are signed out.",
    "Sie bleiben hier angemeldet; alle Ihre anderen Geräte werden abgemeldet.",
    "Burada daxil qalırsınız; digər bütün cihazlardan çıxış edilir.",
  ],
  "sec.pwCurrent": ["Current password", "Aktuelles Passwort", "Cari şifrə"],
  "sec.pwNew": ["New password", "Neues Passwort", "Yeni şifrə"],
  "sec.pwSubmit": ["Change password", "Passwort ändern", "Şifrəni dəyiş"],
  "sec.pwWrong": ["The current password is not correct.", "Das aktuelle Passwort ist nicht korrekt.", "Cari şifrə düzgün deyil."],
  "sec.pwDone": [
    "Your password was changed. We signed you out on your other devices.",
    "Ihr Passwort wurde geändert. Wir haben Sie auf Ihren anderen Geräten abgemeldet.",
    "Şifrəniz dəyişdirildi. Digər cihazlarınızdan çıxış etdik.",
  ],
  "sec.sessionsTitle": ["Active sessions", "Aktive Sitzungen", "Aktiv sessiyalar"],
  "sec.thisDevice": ["This device · active now", "Dieses Gerät · gerade aktiv", "Bu cihaz · hazırda aktivdir"],
  "sec.current": ["Current", "Aktuell", "Cari"],
  "sec.lastActive": ["Last active {when}", "Zuletzt aktiv {when}", "Son aktivlik {when}"],
  "sec.signOut": ["Sign out", "Abmelden", "Çıx"],
  "sec.signOutAll": ["Sign out everywhere", "Überall abmelden", "Hər yerdən çıx"],
  "sec.unknownDevice": ["Unknown device", "Unbekanntes Gerät", "Naməlum cihaz"],
  "sec.revoked": ["That device was signed out.", "Dieses Gerät wurde abgemeldet.", "Həmin cihazdan çıxış edildi."],
  "sec.deleteTitle": ["Delete account", "Konto löschen", "Hesabı sil"],
  "sec.deleteHint": [
    "After deletion your personal data is erased or anonymised. We keep only the minimum payment records that the law requires.",
    "Nach der Löschung werden Ihre personenbezogenen Daten gelöscht oder anonymisiert. Wir behalten nur die Mindestaufzeichnungen zu Zahlungen, die das Gesetz vorschreibt.",
    "Silindikdən sonra şəxsi məlumatlarınız silinir və ya anonimləşdirilir. Yalnız qanunun tələb etdiyi minimum ödəniş qeydləri saxlanılır.",
  ],
  "sec.deleteBlockedNote": [
    "You can delete your account only when all orders are completed or cancelled and nothing is due. You currently have {summary} — please settle them first.",
    "Sie können Ihr Konto nur löschen, wenn alle Bestellungen abgeschlossen oder storniert sind und nichts offen ist. Aktuell haben Sie {summary} — bitte erledigen Sie diese zuerst.",
    "Hesabı yalnız bütün sifarişlər tamamlandıqda və ya ləğv edildikdə və ödəniləcək məbləğ qalmadıqda silə bilərsiniz. Hazırda {summary} var — əvvəlcə onları bağlayın.",
  ],
  "sec.seeDetails": ["See details", "Details ansehen", "Ətraflı"],
  "sec.deleteBtn": ["Delete my account", "Mein Konto löschen", "Hesabımı sil"],

  // ---------- delete account ----------
  "del.back": ["← Security", "← Sicherheit", "← Təhlükəsizlik"],
  "del.title": ["Delete account", "Konto löschen", "Hesabı sil"],
  "del.blockedTitle": ["You can’t delete your account yet.", "Sie können Ihr Konto noch nicht löschen.", "Hesabınızı hələ silə bilməzsiniz."],
  "del.blockedText": [
    "You have {summary}. Settle them first, then come back.",
    "Sie haben {summary}. Erledigen Sie diese zuerst und kommen Sie dann zurück.",
    "{summary} var. Əvvəlcə onları bağlayın, sonra qayıdın.",
  ],
  "del.orders1": ["1 open order", "1 offene Bestellung", "1 açıq sifarişiniz"],
  "del.ordersN": ["{n} open orders", "{n} offene Bestellungen", "{n} açıq sifarişiniz"],
  "del.unpaid1": ["1 unpaid balance", "1 offenen Betrag", "1 ödənilməmiş qalığınız"],
  "del.unpaidN": ["{n} unpaid balances", "{n} offene Beträge", "{n} ödənilməmiş qalığınız"],
  "del.and": ["and", "und", "və"],
  "del.settleFirst": ["To settle first", "Zuerst zu erledigen", "Əvvəlcə həll edin"],
  "del.openOrder": ["Open order", "Offene Bestellung", "Açıq sifariş"],
  "del.unpaidBalance": ["Unpaid balance", "Offener Betrag", "Ödənilməmiş qalıq"],
  "del.open": ["Open", "Öffnen", "Aç"],
  "del.view": ["View", "Ansehen", "Bax"],
  "del.cancelHint": [
    "Need to cancel instead? Open the order and choose “Cancel order”, or ask Support.",
    "Stattdessen stornieren? Öffnen Sie die Bestellung und wählen Sie „Bestellung stornieren“ oder fragen Sie den Support.",
    "Ləğv etmək istəyirsiniz? Sifarişi açıb “Sifarişi ləğv et” seçin və ya Support-a yazın.",
  ],
  "del.confirmTitle": ["Delete your account", "Konto löschen", "Hesabınızı silin"],
  "del.warn": ["This cannot be undone.", "Das lässt sich nicht rückgängig machen.", "Bu geri qaytarıla bilməz."],
  "del.warnText": [
    "Your profile, messages and files will be deleted or anonymised. We keep only the minimum payment records the law requires. You will get a confirmation email.",
    "Ihr Profil, Ihre Nachrichten und Dateien werden gelöscht oder anonymisiert. Wir behalten nur die Mindestaufzeichnungen zu Zahlungen, die das Gesetz verlangt. Sie erhalten eine Bestätigungs-E-Mail.",
    "Profiliniz, mesajlarınız və fayllarınız silinəcək və ya anonimləşdiriləcək. Yalnız qanunun tələb etdiyi minimum ödəniş qeydləri saxlanılacaq. Təsdiq e-poçtu alacaqsınız.",
  ],
  "del.password": ["Your password", "Ihr Passwort", "Şifrəniz"],
  "del.typeLabel": ["Type DELETE to confirm", "Zur Bestätigung LÖSCHEN eingeben", "Təsdiq üçün SİL yazın"],
  "del.word": ["DELETE", "LÖSCHEN", "SİL"],
  "del.keep": ["Keep my account", "Mein Konto behalten", "Hesabımı saxla"],
  "del.wrong": [
    "The password or the confirmation word is not correct.",
    "Das Passwort oder das Bestätigungswort ist nicht korrekt.",
    "Şifrə və ya təsdiq sözü düzgün deyil.",
  ],
  // ---------- stage C: panel navigation, overview blocks, notifications, header ----------
  "nav.orders": ["Orders", "Bestellungen", "Sifarişlər"],
  "nav.messages": ["Messages", "Nachrichten", "Mesajlar"],
  "nav.notifications": ["Notifications", "Benachrichtigungen", "Bildirişlər"],
  "nav.payments": ["Payments", "Zahlungen", "Ödənişlər"],
  "nav.subscription": ["Subscription", "Abonnement", "Abunəlik"],
  "nav.support": ["Support", "Support", "Dəstək"],
  "nav.unread": ["{n} unread", "{n} ungelesen", "{n} oxunmamış"],
  "nav.loginRegister": ["Log in / Register", "Anmelden / Registrieren", "Daxil ol / Qeydiyyat"],
  "nav.cart": ["Cart", "Warenkorb", "Səbət"],
  "nav.cartAria": ["Cart, {n} items", "Warenkorb, {n} Artikel", "Səbət, {n} məhsul"],
  "nav.openMenu": ["Open menu", "Menü öffnen", "Menyunu aç"],

  "ov.hello": ["Hello, {name}", "Hallo, {name}", "Salam, {name}"],
  "ov.leadTz": [
    "Times are shown in your time zone ({tz}).",
    "Zeiten werden in Ihrer Zeitzone angezeigt ({tz}).",
    "Vaxtlar sizin saat qurşağınızda göstərilir ({tz}).",
  ],
  "ov.inputTitle": ["Your input needed", "Ihre Angaben werden benötigt", "Sizin cavabınız lazımdır"],
  "ov.inputHint": [
    "These are waiting for you before work can continue.",
    "Darauf warten wir, damit die Arbeit weitergehen kann.",
    "İşin davam etməsi üçün bunlar sizi gözləyir.",
  ],
  "ov.fillIn": ["Fill in", "Ausfüllen", "Doldur"],
  "ov.allOrders": ["All orders →", "Alle Bestellungen →", "Bütün sifarişlər →"],
  "ov.msgTitle": ["Unread messages", "Ungelesene Nachrichten", "Oxunmamış mesajlar"],
  "ov.msgEmpty": ["No new messages.", "Keine neuen Nachrichten.", "Yeni mesaj yoxdur."],
  "ov.msgOne": ["1 new message", "1 neue Nachricht", "1 yeni mesaj"],
  "ov.msgMany": ["{n} new messages", "{n} neue Nachrichten", "{n} yeni mesaj"],
  "ov.read": ["Read", "Lesen", "Oxu"],
  "ov.payTitle": ["Recent payments", "Letzte Zahlungen", "Son ödənişlər"],
  "ov.payEmpty": [
    "No payments yet. Receipts will appear here.",
    "Noch keine Zahlungen. Belege erscheinen hier.",
    "Hələ ödəniş yoxdur. Qaimələr burada görünəcək.",
  ],
  "ov.receipt": ["Receipt", "Beleg", "Qaimə"],
  "ov.notTitle": ["Notifications", "Benachrichtigungen", "Bildirişlər"],
  "ov.notEmpty": ["You’re all caught up.", "Sie sind auf dem neuesten Stand.", "Hər şey qaydasındadır."],
  "ov.allNot": ["All notifications →", "Alle Benachrichtigungen →", "Bütün bildirişlər →"],

  "tfa.region": ["Two-step verification reminder", "Hinweis zur Zwei-Faktor-Authentifizierung", "İkiaddımlı doğrulama xatırlatması"],
  "tfa.text": [
    "Protect your account — turn on two-step verification",
    "Schützen Sie Ihr Konto — aktivieren Sie die Zwei-Faktor-Authentifizierung",
    "Hesabınızı qoruyun — ikiaddımlı doğrulamanı aktiv edin",
  ],
  "tfa.turnOn": ["Turn on 2FA", "2FA aktivieren", "2FA-nı aktiv et"],
  "tfa.dismiss": ["Dismiss", "Schließen", "Bağla"],

  // Sections whose pages arrive in later stages show a plain empty state until then.
  "sec.ordersTitle": ["My orders", "Meine Bestellungen", "Sifarişlərim"],
  "sec.ordersLead": [
    "Every order has one simple status. Open an order to chat with its seller, fill in forms and share files.",
    "Jede Bestellung hat einen einfachen Status. Öffnen Sie eine Bestellung, um mit dem Anbieter zu chatten, Formulare auszufüllen und Dateien zu teilen.",
    "Hər sifarişin bir sadə statusu var. Satıcı ilə yazışmaq, forma doldurmaq və fayl göndərmək üçün sifarişi açın.",
  ],
  "sec.messagesLead": [
    "Your order chats. Each order has its own chat with its seller. For general questions, use Support.",
    "Ihre Bestell-Chats. Jede Bestellung hat einen eigenen Chat mit ihrem Anbieter. Für allgemeine Fragen nutzen Sie den Support.",
    "Sifariş çatlarınız. Hər sifarişin satıcı ilə öz çatı var. Ümumi suallar üçün Support-dan istifadə edin.",
  ],
  "sec.paymentsLead": [
    "We confirm payments within 2 business days and email you a receipt.",
    "Wir bestätigen Zahlungen innerhalb von 2 Werktagen und senden Ihnen einen Beleg per E-Mail.",
    "Ödənişləri 2 iş günü ərzində təsdiq edir və qaiməni e-poçtla göndəririk.",
  ],
  "sec.subscriptionLead": [
    "Your monthly technical-support subscription. Invoices are listed on the Payments page; this is just the subscription's status.",
    "Ihr monatliches Support-Abonnement. Rechnungen stehen auf der Zahlungsseite; hier sehen Sie nur den Status des Abonnements.",
    "Aylıq texniki dəstək abunəliyiniz. Qaimələr Ödənişlər səhifəsindədir; burada yalnız abunəliyin statusu göstərilir.",
  ],
  "sec.supportLead": [
    "General questions not tied to a specific order. If you are asking about an order, use that order’s chat instead.",
    "Allgemeine Fragen, die sich nicht auf eine bestimmte Bestellung beziehen. Wenn Sie zu einer Bestellung schreiben, nutzen Sie stattdessen den Chat dieser Bestellung.",
    "Konkret sifarişlə bağlı olmayan ümumi suallar. Sifariş haqqında yazırsınızsa, sifarişin çatından istifadə edin.",
  ],
  // not in prototype
  "sec.supportEmpty": ["No support tickets yet.", "Noch keine Support-Anfragen.", "Hələ dəstək müraciəti yoxdur."],
  "sec.contactUs": ["Contact us", "Kontakt aufnehmen", "Bizimlə əlaqə"],

  "nt.title": ["Notifications", "Benachrichtigungen", "Bildirişlər"],
  "nt.explain": [
    "Updates from BrightLoop about your orders, payments and account. Conversations are in Messages.",
    "Neuigkeiten von BrightLoop zu Ihren Bestellungen, Zahlungen und Ihrem Konto. Gespräche finden Sie unter Nachrichten.",
    "Sifarişləriniz, ödənişləriniz və hesabınız barədə BrightLoop yenilikləri. Yazışmalar Mesajlar bölməsindədir.",
  ],
  "nt.markAll": ["Mark all as read", "Alle als gelesen markieren", "Hamısını oxunmuş et"],
  "nt.markOne": ["Mark as read", "Als gelesen markieren", "Oxunmuş et"], // not in prototype
  "nt.unreadSr": ["Unread:", "Ungelesen:", "Oxunmamış:"],
  "nt.f.all": ["All", "Alle", "Hamısı"],
  "nt.f.unread": ["Unread · {n}", "Ungelesen · {n}", "Oxunmamış · {n}"],
  "nt.f.payment": ["Payment", "Zahlung", "Ödəniş"],
  "nt.f.support": ["Support", "Support", "Dəstək"],
  "nt.f.order": ["Order status", "Bestellstatus", "Sifariş statusu"],
  "nt.f.account": ["Account", "Konto", "Hesab"],
  "nt.f.news": ["News", "Neuigkeiten", "Xəbər"],
  "nt.f.receipt": ["Receipt", "Beleg", "Qaimə"],
  "nt.filterAria": ["Filter notifications", "Benachrichtigungen filtern", "Bildirişləri süzgəclə"], // not in prototype
  "nt.generic": ["You have a new notification.", "Sie haben eine neue Benachrichtigung.", "Yeni bildirişiniz var."], // not in prototype

  // Notification texts (rendered from kind + params at display time).
  "n.account.password_changed": ["Your password was changed", "Ihr Passwort wurde geändert", "Şifrəniz dəyişdirildi"],
  "n.account.mfa_on": ["Two-step verification was turned on", "Die Zwei-Faktor-Authentifizierung wurde aktiviert", "İkiaddımlı doğrulama aktiv edildi"], // not in prototype (email subject)
  "n.account.mfa_off": ["Two-step verification was turned off", "Die Zwei-Faktor-Authentifizierung wurde deaktiviert", "İkiaddımlı doğrulama söndürüldü"], // not in prototype (email subject)
  "n.payment.final_requested": [
    "Final payment requested: {amount} for {order}. Due by {due}.",
    "Schlusszahlung angefordert: {amount} für {order}. Fällig bis {due}.",
    "Yekun ödəniş tələb olundu: {order} üçün {amount}. Son tarix {due}.",
  ],
  "n.payment.deposit_due": ["Deposit due for {order}: {amount}", "Anzahlung fällig für {order}: {amount}", "{order} üçün depozit gözlənilir: {amount}"],
  "n.receipt.payment_received": ["Payment received, receipt {receipt}", "Zahlung erhalten, Beleg {receipt}", "Ödəniş alındı, qaimə {receipt}"],
  "n.order.form_new": ["New form: {form} ({order})", "Neues Formular: {form} ({order})", "Yeni forma: {form} ({order})"],
  "n.order.form_changes": ["Changes needed on the form: {form} ({order})", "Änderungen am Formular nötig: {form} ({order})", "Formada dəyişiklik lazımdır: {form} ({order})"], // not in prototype
  "n.order.status_changed": ["Status changed: {status} ({order})", "Status geändert: {status} ({order})", "Status dəyişdi: {status} ({order})"],
  "n.support.replied": ["Support replied: {subject}", "Support hat geantwortet: {subject}", "Support cavab verdi: {subject}"],
  "n.news.post": ["BrightLoop news: {text}", "BrightLoop-Neuigkeit: {text}", "BrightLoop xəbəri: {text}"],

  // The seven simple order statuses (prototype). Used by the overview now and by the order pages later.
  "st.deposit": ["Deposit due", "Anzahlung fällig", "Depozit gözlənilir"],
  "st.input": ["Your input needed", "Ihre Angaben werden benötigt", "Sizin cavabınız lazımdır"],
  "st.in_progress": ["In progress", "In Bearbeitung", "İş gedir"],
  "st.review": ["Awaiting your review", "Wartet auf Ihre Prüfung", "Baxışınızı gözləyir"],
  "st.final": ["Final payment due", "Schlusszahlung fällig", "Yekun ödəniş gözlənilir"],
  "st.done": ["Completed", "Abgeschlossen", "Tamamlandı"],
  "st.cancelled": ["Cancelled", "Storniert", "Ləğv edildi"],

  // ---------- stage C: data export, log out ----------
  "sec.exportTitle": ["Your data", "Ihre Daten", "Məlumatlarınız"],
  "sec.exportHint": [
    "Download a copy of the personal data we hold about you (JSON).",
    "Laden Sie eine Kopie der personenbezogenen Daten herunter, die wir über Sie gespeichert haben (JSON).",
    "Haqqınızda saxladığımız şəxsi məlumatların surətini yükləyin (JSON).",
  ],
  "sec.exportBtn": ["Download my data", "Meine Daten herunterladen", "Məlumatlarımı yüklə"],
  "sec.exportPw": ["Confirm with your password", "Mit Ihrem Passwort bestätigen", "Şifrənizlə təsdiqləyin"],
  "logout.text": [
    "Do you want to log out of your BrightLoop account on this device?",
    "Möchten Sie sich auf diesem Gerät von Ihrem BrightLoop-Konto abmelden?",
    "Bu cihazda BrightLoop hesabınızdan çıxmaq istəyirsiniz?",
  ], // not in prototype
  "logout.stay": ["Stay logged in", "Angemeldet bleiben", "Daxil qal"], // not in prototype

  // ---------- stage D1: cart, checkout, orders, payments, receipts (texts from docs/prototype; "(not in prototype)" = needs the owner's review) ----------
  "cart.title": ["Your cart", "Ihr Warenkorb", "Səbətiniz"],
  "cart.lead": ["Prices in USD.", "Preise in USD.", "Qiymətlər ABŞ dolları ilə."],
  "cart.empty": ["Your cart is empty.", "Ihr Warenkorb ist leer.", "Səbətiniz boşdur."], // not in prototype
  "cart.guest": [
    "Log in or create an account to place your order — your cart will be kept.",
    "Melden Sie sich an oder erstellen Sie ein Konto, um Ihre Bestellung aufzugeben — Ihr Warenkorb bleibt erhalten.",
    "Sifariş vermək üçün daxil olun və ya hesab yaradın — səbətiniz saxlanılacaq.",
  ],
  "cart.logIn": ["Log in", "Anmelden", "Daxil ol"],
  "cart.create": ["Create account", "Konto erstellen", "Hesab yarat"],
  "cart.split": [
    "You will get {orders}, one for each seller, but you pay {once}.",
    "Sie erhalten {orders}, eine je Anbieter, zahlen aber {once}.",
    "Hər satıcı üçün {orders} yaranacaq, amma ödənişi {once} edirsiniz.",
  ],
  "cart.splitOrders": ["{n} separate orders", "{n} getrennte Bestellungen", "{n} ayrı sifariş"],
  "cart.splitOnce": ["once", "nur einmal", "bir dəfə"],
  "cart.orderOf": ["Order {i} of {n}", "Bestellung {i} von {n}", "Sifariş {i}/{n}"],
  "cart.package": ["Package — {desc}", "Paket — {desc}", "Paket — {desc}"],
  "cart.depositNow": ["Deposit {amount} now", "Anzahlung {amount} jetzt", "Depozit {amount} indi"],
  "cart.remove": ["Remove", "Entfernen", "Sil"],
  "cart.removeAria": ["Remove {name} from the cart", "{name} aus dem Warenkorb entfernen", "{name} paketini səbətdən sil"], // not in prototype
  "cart.once": [
    "Each package appears once in the cart, even if it belongs to several services. Adding it again shows “Already in cart”.",
    "Jedes Paket erscheint nur einmal im Warenkorb, auch wenn es zu mehreren Leistungen gehört. Wenn Sie es erneut hinzufügen, sehen Sie „Bereits im Warenkorb“.",
    "Hər paket səbətdə bir dəfə görünür, hətta bir neçə xidmətə aid olsa belə. Yenidən əlavə etsəniz “Artıq səbətdədir” göstərilir.",
  ],
  "cart.bigger": ["Need something bigger?", "Brauchen Sie etwas Größeres?", "Daha böyük layihə lazımdır?"],
  "cart.quote": ["Request a quote", "Angebot anfragen", "Qiymət təklifi istəyin"],
  "cart.quoteNote": ["— custom projects are not added to the cart.", "— individuelle Projekte werden nicht in den Warenkorb gelegt.", "— fərdi layihələr səbətə əlavə olunmur."],
  "cart.summary": ["Summary", "Zusammenfassung", "Xülasə"],
  "cart.items": ["Items total", "Summe der Artikel", "Məhsulların cəmi"],
  "cart.dueToday": ["Due today (minimum 50%)", "Heute fällig (mindestens 50 %)", "Bu gün ödənilən (minimum 50%)"],
  "cart.remaining": ["Remaining balance", "Restbetrag", "Qalan məbləğ"],
  "cart.remainingHint": [
    "Requested when your work is ready — final delivery after it is paid.",
    "Wird angefordert, wenn Ihre Arbeit fertig ist — die endgültige Lieferung erfolgt nach Zahlung.",
    "İş hazır olanda tələb olunur — yekun təhvil ödənişdən sonra.",
  ],
  "cart.total": ["Total", "Gesamt", "Cəmi"],
  "cart.onePay2": ["One payment for both orders.", "Eine Zahlung für beide Bestellungen.", "Hər iki sifariş üçün bir ödəniş."],
  "cart.onePayN": ["One payment for all orders.", "Eine Zahlung für alle Bestellungen.", "Bütün sifarişlər üçün bir ödəniş."], // not in prototype (3+ sellers)
  "cart.vat": [
    "Prices include VAT. You pay exactly the listed price, no extra fees.",
    "Preise inklusive MwSt. Sie zahlen genau den angegebenen Preis, ohne Zusatzgebühren.",
    "Qiymətlərə ƏDV daxildir. Siz məhz göstərilən qiyməti ödəyirsiniz, əlavə haqq yoxdur.",
  ],
  "cart.checkout": ["Continue to checkout", "Weiter zur Kasse", "Sifarişi rəsmiləşdirməyə keç"],
  "cart.loginToOrder": ["Log in to place order", "Zum Bestellen anmelden", "Sifariş üçün daxil ol"],
  "cart.stale": [
    "Some packages in your cart can no longer be ordered and were left out.",
    "Einige Pakete in Ihrem Warenkorb können nicht mehr bestellt werden und wurden weggelassen.",
    "Səbətinizdəki bəzi paketlər artıq sifariş edilə bilmir və kənarda qoyuldu.",
  ], // not in prototype
  "cart.added": ["Added to cart", "In den Warenkorb gelegt", "Səbətə əlavə edildi"],
  "cart.view": ["View cart", "Warenkorb ansehen", "Səbətə bax"],
  "cart.already": ["Already in cart", "Bereits im Warenkorb", "Artıq səbətdədir"],
  "cart.full": ["Your cart is full (20 packages).", "Ihr Warenkorb ist voll (20 Pakete).", "Səbətiniz doludur (20 paket)."], // not in prototype
  "cart.unavailable": ["This package cannot be added to the cart.", "Dieses Paket kann nicht in den Warenkorb gelegt werden.", "Bu paketi səbətə əlavə etmək olmur."], // not in prototype
  "cart.busy": ["Too many requests. Please try again in a minute.", "Zu viele Anfragen. Bitte versuchen Sie es in einer Minute erneut.", "Çox sorğu. Bir dəqiqə sonra yenidən cəhd edin."], // not in prototype
  "cart.add": ["Order this plan", "Dieses Paket bestellen", "Bu paketi sifariş et"],
  "cart.addedBtn": ["✓ Added · View cart", "✓ Hinzugefügt · Warenkorb ansehen", "✓ Əlavə edildi · Səbətə bax"],
  "cart.ask": ["Ask a question", "Frage stellen", "Sual ver"],
  "cart.split5050": ["At least 50% on order, the rest on delivery", "Mindestens 50 % bei Bestellung, der Rest bei Lieferung", "Sifarişdə ən azı 50%, qalanı təhvildə"],
  "cart.addAria": ["Order {name}", "{name} bestellen", "{name} sifariş et"],
  "cart.inCart": ["✓ In cart", "✓ Im Warenkorb", "✓ Səbətdə"],
  "cart.inCartAria": ["In cart. View cart", "Im Warenkorb. Warenkorb ansehen", "Səbətdə. Səbətə bax"],
  "cart.packages": ["Packages", "Pakete", "Paketlər"],
  "cart.custom": ["Custom", "Individuell", "Fərdi"],
  "cart.fromPrice": ["from {price}", "ab {price}", "başlayan {price}"],
  "cart.seePackages": ["See packages", "Pakete ansehen", "Paketlərə bax"],
  "cart.learnMore": ["Learn more →", "Mehr erfahren →", "Ətraflı →"],

  "co.title": ["Review and place order", "Bestellung prüfen und aufgeben", "Sifarişi yoxlayın və təsdiqləyin"],
  "co.lead": ["You will not be charged on this page.", "Auf dieser Seite wird nichts abgebucht.", "Bu səhifədə sizdən ödəniş tutulmur."],
  "co.orders": ["Your orders", "Ihre Bestellungen", "Sifarişləriniz"],
  "co.rowSub": ["{seller} · total {total} · deposit {deposit}", "{seller} · gesamt {total} · Anzahlung {deposit}", "{seller} · cəmi {total} · depozit {deposit}"],
  "co.invoice": ["Invoice details", "Rechnungsdaten", "Qaimə məlumatı"],
  "co.name": ["Name", "Name", "Ad"], // not in prototype (individual accounts)
  "co.company": ["Company", "Unternehmen", "Şirkət"],
  "co.voen": ["VÖEN", "VÖEN", "VÖEN"],
  "co.contact": ["Contact person", "Ansprechperson", "Əlaqə şəxsi"],
  "co.email": ["Email", "E-Mail", "E-poçt"],
  "co.edit": ["Edit details", "Daten ändern", "Məlumatı dəyiş"],
  "co.howMuch": ["How much do you want to pay now?", "Wie viel möchten Sie jetzt zahlen?", "İndi nə qədər ödəmək istəyirsiniz?"],
  "co.howMuchHint": [
    "Work starts once at least 50% is paid. The rest is due when the work is ready.",
    "Die Arbeit beginnt, sobald mindestens 50 % bezahlt sind. Der Rest ist fällig, wenn die Arbeit fertig ist.",
    "İş ən azı 50% ödənildikdən sonra başlayır. Qalanı iş hazır olanda ödənilir.",
  ],
  "co.pct": ["{p}% · {amount}", "{p}% · {amount}", "{p}% · {amount}"],
  "co.amount": ["Amount (USD)", "Betrag (USD)", "Məbləğ (USD)"],
  "co.min": ["Minimum {amount} (50%)", "Mindestens {amount} (50 %)", "Minimum {amount} (50%)"],
  "co.amountBad": ["Enter an amount between {min} and {max}.", "Geben Sie einen Betrag zwischen {min} und {max} ein.", "{min} ilə {max} arasında məbləğ daxil edin."], // not in prototype
  "co.before": ["Before you place the order", "Bevor Sie bestellen", "Sifarişdən əvvəl"],
  "co.beforeHint": [
    "Final 50% will be requested when the work is ready. Both boxes below are required.",
    "Die restlichen 50 % werden angefordert, wenn die Arbeit fertig ist. Beide Felder unten sind Pflicht.",
    "Qalan 50% iş hazır olanda tələb olunacaq. Aşağıdakı hər iki xana məcburidir.",
  ],
  "co.agreeTerms": ["I agree to the {link}.", "Ich stimme den {link} zu.", "{link} ilə razıyam."],
  "co.agreeRefund": ["I agree to the {link}.", "Ich stimme der {link} zu.", "{link} ilə razıyam."],
  "co.terms": ["Terms of Service", "Nutzungsbedingungen", "İstifadə Şərtləri"],
  "co.refund": ["Refund Policy", "Rückerstattungsrichtlinie", "Geri ödəmə siyasəti"],
  "co.startNow": [
    "Optional: Please start the work immediately. I understand that if I withdraw within 14 days, I then pay for the work already done.",
    "Optional: Bitte beginnen Sie sofort mit der Arbeit. Mir ist bewusst, dass ich bei einem Widerruf innerhalb von 14 Tagen die bereits erbrachte Arbeit bezahle.",
    "İstəyə görə: Zəhmət olmasa işə dərhal başlayın. 14 gün ərzində imtina etsəm, artıq görülmüş işin haqqını ödəyəcəyimi başa düşürəm.",
  ],
  "co.place": ["Place order", "Bestellung aufgeben", "Sifarişi təsdiqlə"],
  "co.gateNote": [
    "The button turns on when both required boxes are ticked.",
    "Die Schaltfläche wird aktiv, sobald beide Pflichtfelder angekreuzt sind.",
    "Düymə hər iki məcburi xana işarələnəndə aktiv olur.",
  ],
  "co.changed": ["The prices or your cart changed. Please review the order below and confirm again.", "Preise oder Warenkorb haben sich geändert. Bitte prüfen Sie die Bestellung unten und bestätigen Sie erneut.", "Qiymətlər və ya səbət dəyişib. Zəhmət olmasa sifarişi aşağıda yoxlayın və yenidən təsdiqləyin."], // not in prototype
  "co.consentMissing": ["Please tick both required boxes.", "Bitte kreuzen Sie beide Pflichtfelder an.", "Zəhmət olmasa hər iki məcburi xananı işarələyin."], // not in prototype
  "co.next": ["What happens next", "Wie es weitergeht", "Sonra nə baş verir"],
  "co.laterIfMin": ["Remaining later (if you pay the minimum)", "Rest später (bei Zahlung des Minimums)", "Sonra qalan (minimum ödəsəniz)"],
  "co.noCard": [
    "After you place the order, {contact}. There is no card form yet.",
    "Nach der Bestellung {contact}. Ein Kartenformular gibt es noch nicht.",
    "Sifarişi verdikdən sonra {contact}. Hələlik kart formu yoxdur.",
  ],
  "co.noCardContact": ["we will contact you for the deposit payment", "melden wir uns wegen der Anzahlung bei Ihnen", "depozit ödənişi üçün sizinlə əlaqə saxlayacağıq"],
  "co.unverifiedTitle": ["Please verify your email first.", "Bitte bestätigen Sie zuerst Ihre E-Mail-Adresse.", "Əvvəlcə e-poçtunuzu təsdiqləyin."],
  "co.unverifiedText": [
    "We need a verified email to place an order. Enter the 6-digit code we sent to {email}, or resend it. Your cart is saved — nothing is lost.",
    "Für eine Bestellung brauchen wir eine bestätigte E-Mail-Adresse. Geben Sie den 6-stelligen Code ein, den wir an {email} gesendet haben, oder senden Sie ihn erneut. Ihr Warenkorb ist gespeichert — nichts geht verloren.",
    "Sifariş üçün təsdiqlənmiş e-poçt lazımdır. {email} ünvanına göndərdiyimiz 6 rəqəmli kodu daxil edin və ya yenidən göndərin. Səbətiniz saxlanılıb — heç nə itmir.",
  ],
  "co.enterCode": ["Enter code", "Code eingeben", "Kodu daxil et"],
  "co.resend": ["Resend email", "E-Mail erneut senden", "Yenidən göndər"],
  "co.cartWaiting": ["Your cart ({n} items, {total})", "Ihr Warenkorb ({n} Artikel, {total})", "Səbətiniz ({n} məhsul, {total})"],
  "co.cartWaitingHint": [
    "Waiting for you. Deposit due after you place the order: {deposit}.",
    "Er wartet auf Sie. Nach der Bestellung fällige Anzahlung: {deposit}.",
    "Sizi gözləyir. Sifarişdən sonra ödənilən depozit: {deposit}.",
  ],
  "done.title": ["Your order is received", "Ihre Bestellung ist eingegangen", "Sifarişiniz qəbul olundu"],
  "done.lead": ["We will contact you for the deposit payment.", "Wir melden uns wegen der Anzahlung bei Ihnen.", "Depozit ödənişi üçün sizinlə əlaqə saxlayacağıq."],
  "done.sent": ["A confirmation was sent to {email}.", "Eine Bestätigung wurde an {email} gesendet.", "Təsdiq {email} ünvanına göndərildi."],
  "done.your": ["Your {n} orders", "Ihre {n} Bestellungen", "{n} sifarişiniz"],
  "done.your1": ["Your order", "Ihre Bestellung", "Sifarişiniz"], // not in prototype (single order)
  "done.next1": [
    "We email you the payment details (at least {amount} in total, more if you choose).",
    "Wir senden Ihnen die Zahlungsdetails per E-Mail (insgesamt mindestens {amount}, mehr nach Ihrer Wahl).",
    "Ödəniş təfərrüatlarını e-poçtla göndəririk (cəmi ən azı {amount}, istəsəniz daha çox).",
  ],
  "done.next2": [
    "When we confirm at least 50% of the total, you get a receipt by email and the work starts.",
    "Sobald wir mindestens 50 % der Gesamtsumme bestätigt haben, erhalten Sie einen Beleg per E-Mail und die Arbeit beginnt.",
    "Cəmin ən azı 50%-ni təsdiqlədikdə e-poçtla qaimə alırsınız və iş başlayır.",
  ],
  "done.next3": [
    "Orders without a deposit are cancelled automatically after 14 days — we remind you 3 days before.",
    "Bestellungen ohne Anzahlung werden nach 14 Tagen automatisch storniert — wir erinnern Sie 3 Tage vorher.",
    "Depozitsiz sifarişlər 14 gündən sonra avtomatik ləğv olunur — 3 gün əvvəl xatırladırıq.",
  ],
  "done.viewOrders": ["View my orders", "Meine Bestellungen ansehen", "Sifarişlərimə bax"],
  "done.backServices": ["Back to services", "Zurück zu den Leistungen", "Xidmətlərə qayıt"],

  "ord.thOrder": ["Order", "Bestellung", "Sifariş"],
  "ord.thSeller": ["Seller", "Anbieter", "Satıcı"],
  "ord.thTotal": ["Total", "Gesamt", "Cəmi"],
  "ord.thStatus": ["Status", "Status", "Status"],
  "ord.thUpdated": ["Updated", "Aktualisiert", "Yenilənib"],
  "ord.open": ["Open", "Öffnen", "Aç"],
  "ord.more": ["+{n} more", "+{n} weitere", "+{n} daha"], // not in prototype
  "ord.guide": ["What each status means", "Was jeder Status bedeutet", "Hər statusun mənası"],
  "ord.g.deposit": [
    "We are waiting for the 50% deposit. Unpaid orders are cancelled after 14 days.",
    "Wir warten auf die Anzahlung von 50 %. Unbezahlte Bestellungen werden nach 14 Tagen storniert.",
    "50% depozit gözlənilir. Ödənilməyən sifarişlər 14 gündən sonra ləğv olunur.",
  ],
  "ord.g.input": [
    "The seller needs something from you: a form to fill in or an answer in the chat.",
    "Der Anbieter braucht etwas von Ihnen: ein auszufüllendes Formular oder eine Antwort im Chat.",
    "Satıcıya sizdən nə isə lazımdır: doldurulacaq forma və ya çatda cavab.",
  ],
  "ord.g.in_progress": [
    "The seller is working on it. Nothing to do on your side.",
    "Der Anbieter arbeitet daran. Auf Ihrer Seite ist nichts zu tun.",
    "Satıcı üzərində işləyir. Sizdən heç nə tələb olunmur.",
  ],
  "ord.g.review": [
    "The work is ready for your look. Approve it or ask for changes in the order chat.",
    "Die Arbeit ist bereit für Ihre Prüfung. Geben Sie sie frei oder bitten Sie im Bestell-Chat um Änderungen.",
    "İş baxışınıza hazırdır. Təsdiqləyin və ya sifariş çatında düzəliş istəyin.",
  ],
  "ord.g.final": [
    "The work is ready. The remaining 50% is due, then you get the final delivery.",
    "Die Arbeit ist fertig. Die restlichen 50 % sind fällig, danach erhalten Sie die endgültige Lieferung.",
    "İş hazırdır. Qalan 50% ödənilməlidir, sonra yekun təhvil alırsınız.",
  ],
  "ord.g.done": ["Paid and delivered.", "Bezahlt und geliefert.", "Ödənilib və təhvil verilib."],
  "ord.g.cancelled": ["The order was cancelled.", "Die Bestellung wurde storniert.", "Sifariş ləğv edilib."],
  "ord.back": ["← All orders", "← Alle Bestellungen", "← Bütün sifarişlər"],
  "ord.meta": ["{order} · {seller} · ordered {date}", "{order} · {seller} · bestellt am {date}", "{order} · {seller} · sifariş tarixi {date}"],
  "ord.progress": ["Progress", "Fortschritt", "Gediş"],
  "ord.step.deposit": ["Deposit", "Anzahlung", "Depozit"],
  "ord.step.progress": ["In progress", "In Bearbeitung", "İş gedir"],
  "ord.step.review": ["Your review", "Ihre Prüfung", "Sizin baxışınız"],
  "ord.step.final": ["Final payment", "Schlusszahlung", "Yekun ödəniş"],
  "ord.step.done": ["Completed", "Abgeschlossen", "Tamamlandı"],
  "ord.payment": ["Payment", "Zahlung", "Ödəniş"],
  "ord.orderTotal": ["Order total", "Bestellsumme", "Sifarişin cəmi"],
  "ord.depositRow": ["Deposit (50%)", "Anzahlung (50 %)", "Depozit (50%)"],
  "ord.paidMark": ["paid ✓", "bezahlt ✓", "ödənilib ✓"],
  "ord.paidSoFar": ["Paid so far", "Bisher bezahlt", "İndiyədək ödənilib"],
  "ord.remainingRow": ["Remaining (50%)", "Rest (50 %)", "Qalan (50%)"],
  "ord.remainingNote": [
    "requested when work is ready; due within 14 days of the request",
    "wird angefordert, wenn die Arbeit fertig ist; fällig innerhalb von 14 Tagen nach der Anforderung",
    "iş hazır olanda tələb olunur; tələbdən sonra 14 gün ərzində ödənilməlidir",
  ],
  "ord.payNow": ["Pay or report a payment", "Zahlen oder Zahlung melden", "Ödə və ya ödənişi bildir"], // not in prototype
  "ord.receipt": ["Receipt {no}", "Beleg {no}", "Qaimə {no}"],
  "ord.details": ["Order details", "Bestelldetails", "Sifariş təfərrüatları"],
  "ord.service": ["Service", "Leistung", "Xidmət"],
  "ord.package": ["Package", "Paket", "Paket"],
  "ord.priceAtOrder": ["Price at order", "Preis bei Bestellung", "Sifariş zamanı qiymət"],
  "ord.history": ["Status history", "Statusverlauf", "Status tarixçəsi"], // not in prototype
  "ord.later": [
    "Chat, forms and files for this order arrive in a later update. Until then, write to us through Support.",
    "Chat, Formulare und Dateien für diese Bestellung folgen in einem späteren Update. Bis dahin schreiben Sie uns über den Support.",
    "Bu sifarişin çatı, formaları və faylları sonrakı yenilənmədə əlavə olunur. O vaxta qədər Support vasitəsilə yazın.",
  ], // not in prototype
  "ord.unpaidNote": [
    "Unpaid orders are cancelled automatically on {date}.",
    "Unbezahlte Bestellungen werden am {date} automatisch storniert.",
    "Ödənilməyən sifarişlər {date} tarixində avtomatik ləğv olunur.",
  ], // not in prototype
  "ord.hist.checkout": ["Order placed", "Bestellung aufgegeben", "Sifariş verildi"], // not in prototype
  "ord.hist.deposit_recorded": ["Deposit recorded", "Anzahlung erfasst", "Depozit qeyd olundu"], // not in prototype
  "ord.hist.final_recorded": ["Final payment recorded", "Schlusszahlung erfasst", "Yekun ödəniş qeyd olundu"], // not in prototype
  "ord.hist.final_requested": ["Final payment requested", "Schlusszahlung angefordert", "Yekun ödəniş tələb olundu"], // not in prototype
  "ord.hist.unpaid_14_days": ["Cancelled: deposit not paid in 14 days", "Storniert: Anzahlung nicht innerhalb von 14 Tagen bezahlt", "Ləğv edildi: depozit 14 gün ərzində ödənilmədi"], // not in prototype
  "ord.hist.other": ["Status updated", "Status aktualisiert", "Status yeniləndi"], // not in prototype

  "pay.toPay": ["To pay", "Zu zahlen", "Ödəniləcək"],
  "pay.nothing": ["Nothing to pay right now.", "Aktuell ist nichts zu zahlen.", "Hazırda ödəniləcək bir şey yoxdur."], // not in prototype
  "pay.deposit": ["{name} — deposit", "{name} — Anzahlung", "{name} — depozit"],
  "pay.final": ["{name} — final payment", "{name} — Schlusszahlung", "{name} — yekun ödəniş"],
  "pay.dueBy": ["Due by {date}", "Fällig bis {date}", "Son tarix {date}"],
  "pay.iPaid": ["I have paid", "Ich habe bezahlt", "Ödəniş etdim"],
  "pay.history": ["Payment history", "Zahlungsverlauf", "Ödəniş tarixçəsi"],
  "pay.thDate": ["Date", "Datum", "Tarix"],
  "pay.thService": ["Service", "Leistung", "Xidmət"],
  "pay.thAmount": ["Amount", "Betrag", "Məbləğ"],
  "pay.thStatus": ["Status", "Status", "Status"],
  "pay.thReceipt": ["Receipt", "Beleg", "Qaimə"],
  "pay.historyEmpty": ["No payments yet.", "Noch keine Zahlungen.", "Hələ ödəniş yoxdur."], // not in prototype
  "pay.st.reported": ["Awaiting confirmation", "Wartet auf Bestätigung", "Təsdiq gözlənilir"],
  "pay.st.paid": ["Paid", "Bezahlt", "Ödənilib"],
  "pay.st.refunded": ["Refunded", "Erstattet", "Geri qaytarılıb"],
  "pay.refundRow": ["Refund: {name}", "Erstattung: {name}", "Geri ödəmə: {name}"], // not in prototype
  "pay.st.rejected": ["Not confirmed", "Nicht bestätigt", "Təsdiqlənmədi"], // not in prototype
  "pay.eqaime": [
    "Need an official e-qaimə for your company? {link} and we will arrange it.",
    "Brauchen Sie für Ihr Unternehmen eine offizielle e-Qaimə? {link}, wir kümmern uns darum.",
    "Şirkətiniz üçün rəsmi e-qaimə lazımdır? {link}, həll edək.",
  ],
  "pay.askSupport": ["Ask Support", "Fragen Sie den Support", "Support-a yazın"],
  "pay.back": ["← All payments", "← Alle Zahlungen", "← Bütün ödənişlər"],
  "pay.minimum": ["minimum (50%)", "Minimum (50 %)", "minimum (50%)"],
  "pay.dueRef": ["Due by {date} · {order}", "Fällig bis {date} · {order}", "Son tarix {date} · {order}"],

  "sub.status.active": ["Active", "Aktiv", "Aktiv"],
  "sub.status.paused": ["Paused", "Pausiert", "Dayandırılıb"],
  "sub.amount": ["Monthly amount", "Monatlicher Betrag", "Aylıq məbləğ"],
  "sub.nextDue": ["Next invoice", "Nächste Rechnung", "Növbəti qaimə"],
  "sub.pausedOn": ["Paused on {date}", "Pausiert am {date}", "{date} tarixində dayandırılıb"],
  "sub.pauseBtn": ["Pause subscription", "Abonnement pausieren", "Abunəliyi dayandır"],
  "sub.pauseConfirm": [
    "Pause your monthly subscription? No new invoices will be sent until you contact Support to resume it.",
    "Ihr monatliches Abonnement pausieren? Es werden keine neuen Rechnungen gesendet, bis Sie es über den Support fortsetzen.",
    "Aylıq abunəliyi dayandırmaq istəyirsiniz? Dəstək vasitəsilə bərpa edənə qədər yeni qaimə göndərilməyəcək.",
  ],
  "sub.resumeNote": [
    "To resume, contact Support.",
    "Zum Fortsetzen wenden Sie sich an den Support.",
    "Bərpa üçün Dəstək ilə əlaqə saxlayın.",
  ],
  "sub.none": [
    "You don't have an active subscription.",
    "Sie haben kein aktives Abonnement.",
    "Aktiv abunəliyiniz yoxdur.",
  ],
  "sub.paused": [
    "Your subscription is paused. No new invoices are sent while it is paused.",
    "Ihr Abonnement ist pausiert. Solange es pausiert ist, werden keine neuen Rechnungen gesendet.",
    "Abunəliyiniz dayandırılıb. Dayandırılmış olduğu müddətdə yeni qaimə göndərilmir.",
  ],
  "pay.noDue": ["{order}", "{order}", "{order}"],
  "pay.details": [
    "We will send you the payment details. Already paid? Tell us below.",
    "Wir senden Ihnen die Zahlungsdetails. Schon bezahlt? Sagen Sie es uns unten.",
    "Ödəniş təfərrüatlarını sizə göndərəcəyik. Artıq ödəmisiniz? Aşağıda bildirin.",
  ],
  "pay.amountYouPay": ["Amount you pay (USD)", "Betrag, den Sie zahlen (USD)", "Ödədiyiniz məbləğ (USD)"],
  "pay.minHint": ["Minimum {amount} (50%)", "Mindestens {amount} (50 %)", "Minimum {amount} (50%)"],
  "pay.amountBad": ["Enter an amount between {min} and {max}.", "Geben Sie einen Betrag zwischen {min} und {max} ein.", "{min} ilə {max} arasında məbləğ daxil edin."], // not in prototype
  "pay.ref": ["Payment reference (optional)", "Zahlungsreferenz (optional)", "Ödəniş referansı (istəyə görə)"],
  "pay.fileLater": [
    "Attaching a receipt file will be possible in a later update. Put the reference above if you have one.",
    "Das Anhängen einer Beleg-Datei ist in einem späteren Update möglich. Tragen Sie oben die Referenz ein, falls vorhanden.",
    "Qəbz faylını əlavə etmək sonrakı yenilənmədə mümkün olacaq. Referansınız varsa, yuxarıda yazın.",
  ], // not in prototype (the file field needs the private file store of a later stage)
  "pay.afterFinal": ["After this payment the work is fully yours.", "Nach dieser Zahlung gehört Ihnen die Arbeit vollständig.", "Bu ödənişdən sonra iş tam sizindir."],
  "pay.reportedAt": ["Reported {when} · {order}", "Gemeldet {when} · {order}", "Bildirilib {when} · {order}"],
  "pay.thanks": [
    "Thank you. We confirm within 2 business days and email you a receipt.",
    "Vielen Dank. Wir bestätigen innerhalb von 2 Werktagen und senden Ihnen einen Beleg per E-Mail.",
    "Təşəkkürlər. 2 iş günü ərzində təsdiq edir və qaiməni e-poçtla göndəririk.",
  ],
  "pay.notCancelled": [
    "Your order is not cancelled while the payment is reported.",
    "Solange die Zahlung gemeldet ist, wird Ihre Bestellung nicht storniert.",
    "Ödəniş bildirilmiş olduqca sifariş ləğv olunmur.",
  ],
  "pay.already": [
    "You already told us about this payment. We confirm within 2 business days.",
    "Sie haben uns diese Zahlung bereits gemeldet. Wir bestätigen innerhalb von 2 Werktagen.",
    "Bu ödənişi artıq bildirmisiniz. 2 iş günü ərzində təsdiq edirik.",
  ], // not in prototype
  "pay.rejectedNote": ["We could not confirm your last report: {reason}", "Ihre letzte Meldung konnten wir nicht bestätigen: {reason}", "Son bildirişinizi təsdiq edə bilmədik: {reason}"], // not in prototype
  "pay.notFinal": ["This payment is not available.", "Diese Zahlung ist nicht verfügbar.", "Bu ödəniş mövcud deyil."], // not in prototype

  "rc.title": ["Payment confirmation", "Zahlungsbestätigung", "Ödəniş təsdiqi qaiməsi"],
  "rc.seller": ["Seller", "Anbieter", "Satıcı"],
  "rc.customer": ["Customer", "Kunde", "Müştəri"],
  "rc.contactLine": ["Contact: {name}", "Kontakt: {name}", "Əlaqə: {name}"],
  "rc.voenLine": ["VÖEN: {voen}", "VÖEN: {voen}", "VÖEN: {voen}"],
  "rc.thDesc": ["Description", "Beschreibung", "Təsvir"],
  "rc.thOrder": ["Order", "Bestellung", "Sifariş"],
  "rc.thAmount": ["Amount", "Betrag", "Məbləğ"],
  "rc.dep50": ["{name} — 50% deposit (of {total})", "{name} — 50 % Anzahlung (von {total})", "{name} — 50% depozit ({total}-dan)"],
  "rc.dep": ["{name} — deposit (of {total})", "{name} — Anzahlung (von {total})", "{name} — depozit ({total}-dan)"],
  "rc.fin": ["{name} — final payment (of {total})", "{name} — Schlusszahlung (von {total})", "{name} — yekun ödəniş ({total}-dan)"],
  "rc.request": ["{title}", "{title}", "{title}"],
  "rc.totalPaid": ["Total paid", "Gezahlt insgesamt", "Ödənilən cəmi"],
  "rc.method": ["Payment method: {method}, recorded by BrightLoop", "Zahlungsart: {method}, von BrightLoop erfasst", "Ödəniş üsulu: {method}, BrightLoop tərəfindən qeyd olunub"],
  "rc.reference": ["Reference: {ref}", "Referenz: {ref}", "Referans: {ref}"],
  "rc.note": [
    "This is a payment confirmation, not an official tax invoice (e-qaimə). If your company needs one, contact Support.",
    "Dies ist eine Zahlungsbestätigung, keine offizielle Steuerrechnung (e-Qaimə). Wenn Ihr Unternehmen eine benötigt, wenden Sie sich an den Support.",
    "Bu, ödəniş təsdiqi qaiməsidir, rəsmi vergi qaiməsi (e-qaimə) deyil. Şirkətinizə lazımdırsa, Support-a yazın.",
  ],
  "rc.print": ["Print receipt", "Beleg drucken", "Qaiməni çap et"],
  "rc.askEq": ["Ask for an e-qaimə", "e-Qaimə anfordern", "E-qaimə istə"],
  "rc.back": ["← Back to payments", "← Zurück zu Zahlungen", "← Ödənişlərə qayıt"],
  "m.bank_transfer": ["bank transfer", "Banküberweisung", "bank köçürməsi"],
  "m.payriff_link": ["Payriff link", "Payriff-Link", "Payriff linki"],
  "m.cash": ["cash", "Barzahlung", "nağd"],
  "m.other": ["other", "andere", "digər"],
  "m.card": ["card", "Karte", "kart"],

  "n.payment.reported": [
    "We received your payment report for {order}. We confirm within 2 business days.",
    "Wir haben Ihre Zahlungsmeldung für {order} erhalten. Wir bestätigen innerhalb von 2 Werktagen.",
    "{order} üçün ödəniş bildirişinizi aldıq. 2 iş günü ərzində təsdiq edirik.",
  ], // not in prototype
  "n.payment.rejected": [
    "We could not confirm your reported payment for {order}. {text}",
    "Ihre gemeldete Zahlung für {order} konnten wir nicht bestätigen. {text}",
    "{order} üçün bildirdiyiniz ödənişi təsdiq edə bilmədik. {text}",
  ], // not in prototype
  "n.payment.request": [
    "New payment request: {subject} ({amount})",
    "Neue Zahlungsaufforderung: {subject} ({amount})",
    "Yeni ödəniş tələbi: {subject} ({amount})",
  ], // not in prototype
  "n.subscription.paused": [
    "Your monthly support subscription was paused (unpaid after 3 reminders).",
    "Ihr monatliches Support-Abonnement wurde pausiert (unbezahlt nach 3 Erinnerungen).",
    "Aylıq dəstək abunəliyiniz dayandırıldı (3 xatırlatmadan sonra ödənilmədi).",
  ], // not in prototype
  "n.order.cancelled": ["Order {order} was cancelled", "Bestellung {order} wurde storniert", "{order} sifarişi ləğv edildi"], // not in prototype
  "n.order.reminder": [
    "Order {order} will be cancelled on {due} unless the deposit is paid.",
    "Bestellung {order} wird am {due} storniert, wenn die Anzahlung nicht bezahlt wird.",
    "Depozit ödənilməsə, {order} sifarişi {due} tarixində ləğv olunacaq.",
  ], // not in prototype
  // ---------- stage E: cancellation, refund proposal, handover (docs/prototype: order, order-cancel, order-handover*) ----------
  "ord.cancelLink": ["Cancel order", "Bestellung stornieren", "Sifarişi ləğv et"],
  "ord.cancelAsked": ["You asked to cancel this order · {date}", "Sie haben die Stornierung dieser Bestellung angefragt · {date}", "Siz bu sifarişin ləğvini istədiniz · {date}"],
  "ord.cancelWait": [
    "We are waiting for the seller's refund proposal. You will be notified here and by email.",
    "Wir warten auf den Erstattungsvorschlag des Anbieters. Sie werden hier und per E-Mail benachrichtigt.",
    "Satıcının geri ödəmə təklifini gözləyirik. Burada və e-poçtla məlumat veriləcək.",
  ], // not in prototype (the order chat arrives with stage G)
  "ord.n.cancelled": ["Your order was cancelled. Nothing was paid, so there is nothing to refund.", "Ihre Bestellung wurde storniert. Es wurde nichts bezahlt, daher gibt es nichts zu erstatten.", "Sifarişiniz ləğv edildi. Heç nə ödənilməyib, buna görə geri qaytarılacaq heç nə yoxdur."], // not in prototype
  "ord.n.requested": [
    "We received your cancellation request. The seller proposes the refund based on the work done; you accept it here with “I agree”.",
    "Wir haben Ihre Stornierungsanfrage erhalten. Der Anbieter schlägt die Erstattung anhand der erbrachten Arbeit vor; Sie nehmen sie hier mit „Ich stimme zu“ an.",
    "Ləğv sorğunuzu aldıq. Satıcı görülmüş işə görə geri ödəməni təklif edir; siz onu burada “Razıyam” ilə qəbul edirsiniz.",
  ], // not in prototype
  "ord.n.agreed": ["Thank you. You agreed to the refund. BrightLoop confirms and records it, and we email you the amount.", "Danke. Sie haben der Erstattung zugestimmt. BrightLoop bestätigt und erfasst sie, und wir mailen Ihnen den Betrag.", "Təşəkkürlər. Geri ödəməyə razılaşdınız. BrightLoop onu təsdiq edir və qeyd edir, məbləği e-poçtla göndəririk."], // not in prototype
  "ord.n.discussing": ["Noted. The seller will answer and may send a new proposal.", "Verstanden. Der Anbieter antwortet und kann einen neuen Vorschlag senden.", "Qeyd olundu. Satıcı cavab verəcək və yeni təklif göndərə bilər."], // not in prototype
  "ord.n.confirmed": ["Thank you. We will now remove BrightLoop's access from your project.", "Danke. Wir entfernen jetzt den Zugang von BrightLoop aus Ihrem Projekt.", "Təşəkkürlər. İndi BrightLoop-un çıxışını layihənizdən siləcəyik."], // not in prototype
  "ord.hist.work_status": ["Status: {status}", "Status: {status}", "Status: {status}"], // not in prototype
  "ord.hist.customer_cancelled": ["Order cancelled at your request", "Bestellung auf Ihren Wunsch storniert", "Sifariş xahişinizlə ləğv edildi"], // not in prototype
  "ord.hist.cancel_requested": ["You asked to cancel the order", "Sie haben die Stornierung angefragt", "Ləğv etməyi istədiniz"], // not in prototype
  "ord.hist.cancel_rejected": ["Cancellation request not accepted", "Stornierungsanfrage nicht angenommen", "Ləğv sorğusu qəbul edilmədi"], // not in prototype
  "ord.hist.refund_recorded": ["Cancelled, refund recorded", "Storniert, Erstattung erfasst", "Ləğv edildi, geri ödəmə qeyd olundu"], // not in prototype
  "ord.hist.seller_changed": ["BrightLoop now handles this order", "BrightLoop bearbeitet diese Bestellung jetzt selbst", "Bu sifarişi indi BrightLoop özü aparır"], // not in prototype
  "ord.hist.admin_cancelled": ["Cancelled by BrightLoop", "Von BrightLoop storniert", "BrightLoop tərəfindən ləğv edildi"], // not in prototype
  "rf.tag": ["Refund proposal", "Erstattungsvorschlag", "Geri ödəmə təklifi"],
  "rf.agree": ["I agree", "Ich stimme zu", "Razıyam"],
  "rf.discuss": ["Discuss", "Besprechen", "Müzakirə et"],
  "rf.agreed": ["You agreed on {date}. BrightLoop confirms and records the refund.", "Sie haben am {date} zugestimmt. BrightLoop bestätigt und erfasst die Erstattung.", "{date} tarixində razılaşdınız. BrightLoop geri ödəməni təsdiq edir və qeyd edir."], // not in prototype
  "rf.discussing": ["Under discussion. The seller can send a new proposal.", "In Klärung. Der Anbieter kann einen neuen Vorschlag senden.", "Müzakirə olunur. Satıcı yeni təklif göndərə bilər."], // not in prototype
  "rf.recorded": ["Refund recorded: {amount}. {reference}", "Erstattung erfasst: {amount}. {reference}", "Geri ödəmə qeyd olundu: {amount}. {reference}"], // not in prototype

  "cx.back": ["← Back to order {order}", "← Zurück zu Bestellung {order}", "← Sifariş {order}-a qayıt"],
  "cx.title": ["Cancel this order?", "Diese Bestellung stornieren?", "Bu sifariş ləğv edilsin?"],
  "cx.lead": [
    "What you get back depends on how far the order has come. Work counts as started once your deposit (at least 50%) is paid.",
    "Was Sie zurückerhalten, hängt vom Stand der Bestellung ab. Die Arbeit gilt als begonnen, sobald Ihre Anzahlung (mindestens 50 %) bezahlt ist.",
    "Nə qədər geri alacağınız sifarişin hansı mərhələdə olmasından asılıdır. İş depozit (ən azı 50%) ödənildikdən sonra başlamış sayılır.",
  ],
  "cx.r1h": ["Before your deposit is paid", "Bevor Ihre Anzahlung bezahlt ist", "Depozit ödənilməmişdən əvvəl"],
  "cx.r1": ["The order is simply cancelled. There is nothing to refund.", "Die Bestellung wird einfach storniert. Es gibt nichts zu erstatten.", "Sifariş sadəcə ləğv olunur. Geri qaytarılacaq heç nə yoxdur."],
  "cx.r2h": ["After your deposit is paid (work has started)", "Nachdem Ihre Anzahlung bezahlt ist (Arbeit hat begonnen)", "Depozit ödənildikdən sonra (iş başlayıb)"],
  "cx.here": ["this order is here", "Ihre Bestellung ist hier", "sifarişiniz buradadır"],
  "cx.r2": [
    "The seller proposes the refund in the order chat, based on the work done. You press “I agree” to accept it, or discuss it.",
    "Der Anbieter schlägt die Erstattung im Bestell-Chat vor, passend zur erbrachten Arbeit. Sie klicken auf „Ich stimme zu“ oder besprechen sie.",
    "Satıcı görülmüş işə görə geri ödəməni sifariş çatında təklif edir. Qəbul etmək üçün “Razıyam” düyməsini basırsınız və ya müzakirə edirsiniz.",
  ],
  "cx.r3h": ["After “ready for final payment”", "Nach „bereit zur Schlusszahlung“", "“Yekun ödənişə hazırdır” mərhələsindən sonra"],
  "cx.r3": ["The deposit is not refunded. The final payment is not charged.", "Die Anzahlung wird nicht erstattet. Die Schlusszahlung wird nicht berechnet.", "Depozit geri qaytarılmır. Yekun ödəniş tutulmur."],
  "cx.agreed": [
    "The refund amount is agreed with you in the order chat (“I agree”) and confirmed by BrightLoop. We email you the amount before anything is paid back.",
    "Der Erstattungsbetrag wird mit Ihnen im Bestell-Chat vereinbart („Ich stimme zu“) und von BrightLoop bestätigt. Wir mailen Ihnen den Betrag, bevor etwas zurückgezahlt wird.",
    "Geri ödəmə məbləği sizinlə sifariş çatında razılaşdırılır (“Razıyam”) və BrightLoop tərəfindən təsdiq olunur. Pul qaytarılmazdan əvvəl məbləği e-poçtla bildiririk.",
  ],
  "cx.reason": ["Reason (optional)", "Grund (optional)", "Səbəb (istəyə görə)"],
  "cx.keep": ["Keep order", "Bestellung behalten", "Sifarişi saxla"],
  "cx.yes": ["Yes, cancel order", "Ja, Bestellung stornieren", "Bəli, sifarişi ləğv et"],
  "cx.asked": ["You already asked to cancel this order. We are waiting for the refund proposal.", "Sie haben die Stornierung dieser Bestellung bereits angefragt. Wir warten auf den Erstattungsvorschlag.", "Bu sifarişin ləğvini artıq istəmisiniz. Geri ödəmə təklifini gözləyirik."], // not in prototype
  "cx.closed": ["This order can no longer be cancelled.", "Diese Bestellung kann nicht mehr storniert werden.", "Bu sifariş artıq ləğv edilə bilməz."], // not in prototype

  "ho.title": ["Your project is ready — handover", "Ihr Projekt ist fertig — Übergabe", "Layihəniz hazırdır — təhvil"],
  "ho.lead": [
    "The work is fully yours. Create your own admin account so only you can manage it.",
    "Die Arbeit gehört Ihnen vollständig. Erstellen Sie Ihr eigenes Admin-Konto, damit nur Sie sie verwalten können.",
    "İş tam sizindir. Yalnız sizin idarə edə bilməyiniz üçün öz admin hesabınızı yaradın.",
  ],
  "ho.s1": ["We sent you a handover link", "Wir haben Ihnen einen Übergabe-Link gesendet", "Sizə təhvil linki göndərdik"],
  "ho.s2": ["Create your admin account", "Erstellen Sie Ihr Admin-Konto", "Admin hesabınızı yaradın"],
  "ho.s2d": [
    "Choose your own admin username and password for your new website.",
    "Wählen Sie Ihren eigenen Admin-Benutzernamen und Ihr Passwort für Ihre neue Website.",
    "Yeni saytınız üçün öz admin istifadəçi adınızı və şifrənizi seçin.",
  ],
  "ho.s2b": ["Create your admin account", "Ihr Admin-Konto erstellen", "Admin hesabınızı yaradın"],
  "ho.done": ["Done", "Erledigt", "Hazırdır"],
  "ho.s3": ["Confirm you have access", "Bestätigen Sie Ihren Zugang", "Çıxışınız olduğunu təsdiqləyin"],
  "ho.s3d": [
    "Log in with your new account, then confirm here.",
    "Melden Sie sich mit Ihrem neuen Konto an und bestätigen Sie dann hier.",
    "Yeni hesabınızla daxil olun, sonra burada təsdiqləyin.",
  ],
  "ho.s3b": ["Confirm I have access", "Ich bestätige, dass ich Zugang habe", "Çıxışım olduğunu təsdiqləyirəm"],
  "ho.s3c": ["Confirmed · {date}", "Bestätigt · {date}", "Təsdiqlənib · {date}"],
  "ho.s4": ["BrightLoop’s access is removed", "Der Zugang von BrightLoop wird entfernt", "BrightLoop-un çıxışı silinir"],
  "ho.s4d": [
    "After you confirm, we delete BrightLoop’s managing user from your project.",
    "Nach Ihrer Bestätigung löschen wir den verwaltenden BrightLoop-Benutzer aus Ihrem Projekt.",
    "Təsdiq etdikdən sonra BrightLoop-un idarəedici istifadəçisini layihənizdən silirik.",
  ],
  "ho.s4done": [
    "BrightLoop’s access has been removed on {date}. Only you can manage your project now.",
    "Der Zugang von BrightLoop wurde am {date} entfernt. Nur Sie verwalten Ihr Projekt jetzt.",
    "BrightLoop-un çıxışı {date} tarixində silindi. İndi layihəni yalnız siz idarə edirsiniz.",
  ],
  "ho.pay": ["Payment", "Zahlung", "Ödəniş"],
  "ho.total": ["Order total", "Bestellsumme", "Sifarişin cəmi"],
  "ho.status": ["Status", "Status", "Status"],
  "ho.paidFull": ["Paid in full ✓", "Vollständig bezahlt ✓", "Tam ödənilib ✓"],
  "ho.receipts": ["Receipts", "Belege", "Qaimələr"],
  "ho.help": ["Need help?", "Brauchen Sie Hilfe?", "Köməyə ehtiyacınız var?"],
  "ho.helpText": ["Questions about the handover? Ask in the order chat.", "Fragen zur Übergabe? Fragen Sie im Bestell-Chat.", "Təhvillə bağlı sualınız var? Sifariş çatında soruşun."],
  "ho.helpLink": ["Open order chat", "Bestell-Chat öffnen", "Sifariş çatını aç"],
  "ho.completed": ["completed {date}", "abgeschlossen {date}", "tamamlandı {date}"], // not in prototype
  "ho.openLink": ["Handover", "Übergabe", "Təhvil"], // not in prototype

  "n.order.refund_proposed": [
    "Refund proposal for {order}: {amount}. Open the order to agree or discuss.",
    "Erstattungsvorschlag für {order}: {amount}. Öffnen Sie die Bestellung, um zuzustimmen oder zu besprechen.",
    "{order} üçün geri ödəmə təklifi: {amount}. Razılaşmaq və ya müzakirə etmək üçün sifarişi açın.",
  ], // not in prototype
  "n.order.cancel_requested": ["We received your cancellation request for {order}.", "Wir haben Ihre Stornierungsanfrage für {order} erhalten.", "{order} üçün ləğv sorğunuzu aldıq."], // not in prototype
  "n.order.cancel_rejected": ["Your cancellation request for {order} was not accepted. {text}", "Ihre Stornierungsanfrage für {order} wurde nicht angenommen. {text}", "{order} üçün ləğv sorğunuz qəbul edilmədi. {text}"], // not in prototype
  "n.order.handover": ["Your project {order} is ready: create your admin account.", "Ihr Projekt {order} ist fertig: Erstellen Sie Ihr Admin-Konto.", "{order} layihəniz hazırdır: admin hesabınızı yaradın."], // not in prototype
  "n.order.handover_removed": ["BrightLoop’s access to {order} was removed. Only you manage it now.", "Der Zugang von BrightLoop zu {order} wurde entfernt. Nur Sie verwalten es jetzt.", "BrightLoop-un {order} üzrə çıxışı silindi. İndi onu yalnız siz idarə edirsiniz."], // not in prototype
  "n.order.seller_changed": ["Your order {order} is now handled directly by BrightLoop.", "Ihre Bestellung {order} wird jetzt direkt von BrightLoop bearbeitet.", "{order} sifarişinizi indi birbaşa BrightLoop aparır."], // not in prototype
  "ns.deposit": ["The deposit is due.", "Die Anzahlung ist fällig.", "Depozit ödənilməlidir."], // not in prototype
  "ns.in_progress": ["Nothing to do on your side.", "Auf Ihrer Seite ist nichts zu tun.", "Sizdən heç nə tələb olunmur."],
  "ns.review": ["Please check the work and tell us if you want changes.", "Bitte prüfen Sie die Arbeit und sagen Sie uns, wenn Sie Änderungen wünschen.", "Zəhmət olmasa işə baxın və düzəliş istəyirsinizsə bildirin."],
  "ns.input": ["Please send us the information we asked for.", "Bitte senden Sie uns die angeforderten Angaben.", "Zəhmət olmasa istədiyimiz məlumatları göndərin."], // forms arrive with stage G; the prototype text mentions a form
  "ns.final": ["The remaining 50% is due.", "Die restlichen 50 % sind fällig.", "Qalan 50% ödənilməlidir."],
  "ns.done": ["Nothing to do on your side.", "Auf Ihrer Seite ist nichts zu tun.", "Sizdən heç nə tələb olunmur."],
  "ns.cancelled": ["The order was cancelled.", "Die Bestellung wurde storniert.", "Sifariş ləğv edilib."], // not in prototype
  "rf.outcomeNone": ["Nothing to refund (no deposit was paid)", "Nichts zu erstatten (es wurde keine Anzahlung bezahlt)", "Geri qaytarılacaq heç nə yoxdur (depozit ödənilməyib)"],
  "rf.outcomeFinal": ["No refund (work was ready for final payment)", "Keine Erstattung (die Arbeit war bereit zur Schlusszahlung)", "Geri ödəmə yoxdur (iş yekun ödənişə hazır idi)"],
  "rf.outcome": [
    "{refund} ({paid} paid minus {kept} for the work done)",
    "{refund} ({paid} bezahlt abzüglich {kept} für die erbrachte Arbeit)",
    "{refund} ({paid} ödənilmişdən görülmüş iş üçün {kept} çıxılıb)",
  ],
  "chat.title": ["Chat with {seller}", "Chat mit {seller}", "{seller} ilə çat"], // stage G; compare with the prototype
  "chat.sellerTag": ["{seller} · seller", "{seller} · Anbieter", "{seller} · satıcı"], // stage G; compare with the prototype
  "chat.explain": ["All questions, files and revision requests about this order go here.", "Alle Fragen, Dateien und Änderungswünsche zu dieser Bestellung gehören hierher.", "Bu sifarişlə bağlı bütün suallar, fayllar və revizyalar burada."], // stage G; compare with the prototype
  "chat.staffNote": ["BrightLoop staff can read order chats to help with your order and keep quality high.", "BrightLoop-Mitarbeitende können Bestell-Chats lesen, um Ihnen zu helfen und die Qualität zu sichern.", "BrightLoop əməkdaşları sifarişinizə kömək etmək və keyfiyyəti qorumaq üçün sifariş çatlarını oxuya bilər."], // stage G; compare with the prototype
  "chat.empty": ["No messages yet. Write the first one below.", "Noch keine Nachrichten. Schreiben Sie unten die erste.", "Hələ mesaj yoxdur. Aşağıda ilk mesajı yazın."], // stage G; compare with the prototype
  "chat.type": ["Message type", "Nachrichtentyp", "Mesaj növü"], // stage G; compare with the prototype
  "chat.typeMsg": ["Message", "Nachricht", "Mesaj"], // stage G; compare with the prototype
  "chat.typeRev": ["Revision request", "Änderungswunsch", "Revizya tələbi"], // stage G; compare with the prototype
  "chat.revTag": ["Revision request", "Änderungswunsch", "Revizya tələbi"], // stage G; compare with the prototype
  "chat.yourMsg": ["Your message", "Ihre Nachricht", "Mesajınız"], // stage G; compare with the prototype
  "chat.revNote": ["2 revision rounds are free; extra revisions are agreed in this chat.", "2 Überarbeitungsrunden sind kostenlos; weitere Überarbeitungen werden in diesem Chat vereinbart.", "2 revizya turu pulsuzdur; əlavə revizyalar bu çatda razılaşdırılır."], // stage G; compare with the prototype
  "chat.attach": ["Attach file", "Datei anhängen", "Fayl əlavə et"], // stage G; compare with the prototype
  "chat.send": ["Send", "Senden", "Göndər"], // stage G; compare with the prototype
  "chat.sent": ["Message sent.", "Nachricht gesendet.", "Mesaj göndərildi."], // stage G; compare with the prototype
  "chat.closed": ["This order is cancelled, so the chat is read-only.", "Diese Bestellung ist storniert, der Chat ist daher nur lesbar.", "Bu sifariş ləğv olunub, çat yalnız oxunur."], // stage G; compare with the prototype
  "chat.newForm": ["New form from {seller}", "Neues Formular von {seller}", "{seller}-dan yeni forma"], // stage G; compare with the prototype
  "chat.formQs": ["{n} questions", "{n} Fragen", "{n} sual"], // stage G; compare with the prototype
  "chat.fill": ["Fill in", "Ausfüllen", "Doldur"], // stage G; compare with the prototype
  "chat.refundTag": ["Refund proposal {amount}", "Erstattungsvorschlag {amount}", "Geri ödəmə təklifi {amount}"], // stage G; compare with the prototype
  "chat.err.empty": ["Write a message or attach a file.", "Schreiben Sie eine Nachricht oder hängen Sie eine Datei an.", "Mesaj yazın və ya fayl əlavə edin."], // stage G; compare with the prototype
  "chat.err.limit": ["You are sending messages very fast. Please wait a little.", "Sie senden sehr schnell Nachrichten. Bitte warten Sie kurz.", "Çox sürətlə mesaj göndərirsiniz. Bir az gözləyin."], // stage G; compare with the prototype
  "chat.err.closed": ["This order is cancelled, so you cannot write in its chat.", "Diese Bestellung ist storniert, im Chat kann nicht mehr geschrieben werden.", "Bu sifariş ləğv olunub, çata yazmaq olmur."], // stage G; compare with the prototype
  "file.limit": ["Max 25 MB per file. Allowed: JPG, PNG, WebP, GIF, PDF, DOCX, XLSX, MP4, ZIP.", "Max. 25 MB pro Datei. Erlaubt: JPG, PNG, WebP, GIF, PDF, DOCX, XLSX, MP4, ZIP.", "Fayl başına maks. 25 MB. İcazəli: JPG, PNG, WebP, GIF, PDF, DOCX, XLSX, MP4, ZIP."], // stage G; compare with the prototype
  "file.limitShort": ["Max 25 MB per file.", "Max. 25 MB pro Datei.", "Fayl başına maks. 25 MB."], // stage G; compare with the prototype
  "file.err.toolarge": ["This file is larger than 25 MB and cannot be uploaded. Please send a smaller file.", "Diese Datei ist größer als 25 MB und kann nicht hochgeladen werden. Bitte senden Sie eine kleinere Datei.", "Bu fayl 25 MB-dan böyükdür və yüklənə bilməz. Zəhmət olmasa daha kiçik fayl göndərin."], // stage G; compare with the prototype
  "file.err.type": ["This file type is not allowed. Allowed: JPG, PNG, WebP, GIF, PDF, DOCX, XLSX, MP4, ZIP.", "Dieser Dateityp ist nicht erlaubt. Erlaubt: JPG, PNG, WebP, GIF, PDF, DOCX, XLSX, MP4, ZIP.", "Bu fayl növünə icazə verilmir. İcazəli: JPG, PNG, WebP, GIF, PDF, DOCX, XLSX, MP4, ZIP."], // stage G; compare with the prototype
  "file.err.quota": ["Your file storage is full. Please contact Support.", "Ihr Dateispeicher ist voll. Bitte wenden Sie sich an den Support.", "Fayl yaddaşınız doludur. Zəhmət olmasa Support ilə əlaqə saxlayın."], // stage G; compare with the prototype
  "file.err.failed": ["The file could not be saved. Please try again.", "Die Datei konnte nicht gespeichert werden. Bitte versuchen Sie es erneut.", "Fayl saxlanıla bilmədi. Yenidən cəhd edin."], // stage G; compare with the prototype
  "file.err.empty": ["The file is empty.", "Die Datei ist leer.", "Fayl boşdur."], // stage G; compare with the prototype
  "file.title": ["Files", "Dateien", "Fayllar"], // stage G; compare with the prototype
  "file.empty": ["No files yet.", "Noch keine Dateien.", "Hələ fayl yoxdur."], // stage G; compare with the prototype
  "file.download": ["Download", "Herunterladen", "Yüklə"], // stage G; compare with the prototype
  "file.hint": ["Use “Attach file” in the chat to add one. Max 25 MB · JPG, PNG, WebP, GIF, PDF, DOCX, XLSX, MP4, ZIP", "Verwenden Sie im Chat „Datei anhängen“. Max. 25 MB · JPG, PNG, WebP, GIF, PDF, DOCX, XLSX, MP4, ZIP", "Əlavə etmək üçün çatda “Fayl əlavə et” düyməsini istifadə edin. Maks. 25 MB · JPG, PNG, WebP, GIF, PDF, DOCX, XLSX, MP4, ZIP"], // stage G; compare with the prototype
  "forms.title": ["Forms", "Formulare", "Formalar"], // stage G; compare with the prototype
  "forms.empty": ["No forms yet.", "Noch keine Formulare.", "Hələ forma yoxdur."], // stage G; compare with the prototype
  "forms.sent": ["New", "Neu", "Yeni"], // stage G; compare with the prototype
  "forms.progress": ["Draft saved · {a} of {b} answered", "Entwurf gespeichert · {a} von {b} beantwortet", "Qaralama saxlanıb · {b}-dan {a} cavab"], // stage G; compare with the prototype
  "forms.open": ["Fill in", "Ausfüllen", "Doldur"], // stage G; compare with the prototype
  "forms.continue": ["Continue", "Weiter", "Davam et"], // stage G; compare with the prototype
  "forms.view": ["View", "Ansehen", "Bax"], // stage G; compare with the prototype
  "form.back": ["← Back to order {order}", "← Zurück zu Bestellung {order}", "← Sifariş {order}-a qayıt"], // stage G; compare with the prototype
  "form.lead": ["From {seller}. Answer what you can; you can come back later. Fields marked * are required.", "Von {seller}. Beantworten Sie, was Sie können; Sie können später zurückkommen. Mit * markierte Felder sind Pflicht.", "{seller}-dan. Bildiklərinizi cavablayın, sonra qayıda bilərsiniz. * ilə işarələnmiş sahələr məcburidir."], // stage G; compare with the prototype
  "form.progress": ["Progress", "Fortschritt", "Gedişat"], // stage G; compare with the prototype
  "form.saving": ["Saving…", "Wird gespeichert…", "Saxlanılır…"], // stage G; compare with the prototype
  "form.saved": ["Draft saved automatically ·", "Entwurf automatisch gespeichert ·", "Qaralama avtomatik saxlanıldı ·"], // stage G; compare with the prototype
  "form.savedAt": ["Saved as draft · {time}", "Als Entwurf gespeichert · {time}", "Qaralama kimi saxlanıldı · {time}"], // stage G; compare with the prototype
  "form.saveFailed": ["Could not save. Check your connection.", "Speichern nicht möglich. Prüfen Sie Ihre Verbindung.", "Saxlamaq alınmadı. Bağlantınızı yoxlayın."], // stage G; compare with the prototype
  "form.noDraft": ["Nothing saved yet.", "Noch nichts gespeichert.", "Hələ heç nə saxlanmayıb."], // stage G; compare with the prototype
  "form.submit": ["Submit form", "Formular absenden", "Formanı göndər"], // stage G; compare with the prototype
  "form.submitAgain": ["Submit again", "Erneut absenden", "Yenidən göndər"], // stage G; compare with the prototype
  "form.leave": ["Save draft and leave", "Entwurf speichern und verlassen", "Qaralamanı saxla və çıx"], // stage G; compare with the prototype
  "form.after": ["After you submit, the seller is notified. If they need changes, the form reopens for you.", "Nach dem Absenden wird der Anbieter benachrichtigt. Wenn er Änderungen braucht, wird das Formular für Sie wieder geöffnet.", "Göndərdikdən sonra satıcıya bildiriş gedir. Dəyişiklik lazım olsa, forma sizin üçün yenidən açılır."], // stage G; compare with the prototype
  "form.optional": ["(optional)", "(optional)", "(istəyə görə)"], // stage G; compare with the prototype
  "form.needsChanges": ["Needs changes", "Änderungen nötig", "Düzəliş lazımdır"], // stage G; compare with the prototype
  "form.changesAsked": ["{seller} asked for a change: “{comment}”", "{seller} bittet um eine Änderung: “{comment}”", "{seller} düzəliş istəyib: “{comment}”"], // stage G; compare with the prototype
  "form.submittedOn": ["Submitted {date}", "Abgesendet {date}", "Göndərilib {date}"], // stage G; compare with the prototype
  "form.submitted": ["Submitted", "Abgesendet", "Göndərilib"], // stage G; compare with the prototype
  "form.reviewed": ["Reviewed", "Geprüft", "Yoxlanılıb"], // stage G; compare with the prototype
  "form.thanks": ["Thank you! {seller} has been notified and will review your answers. If something is missing, the form will reopen for you.", "Vielen Dank! {seller} wurde benachrichtigt und prüft Ihre Antworten. Wenn etwas fehlt, wird das Formular für Sie wieder geöffnet.", "Təşəkkürlər! {seller}-a bildiriş getdi, cavablarınızı yoxlayacaq. Nə isə çatışmırsa, forma sizin üçün yenidən açılacaq."], // stage G; compare with the prototype
  "form.answers": ["Your answers (read-only)", "Ihre Antworten (nur lesbar)", "Cavablarınız (yalnız oxunur)"], // stage G; compare with the prototype
  "form.unanswered": ["—", "—", "—"], // stage G; compare with the prototype
  "form.fixHint": ["Please check the marked fields.", "Bitte prüfen Sie die markierten Felder.", "Zəhmət olmasa işarələnmiş sahələri yoxlayın."], // stage G; compare with the prototype
  "form.err.required": ["This answer is required.", "Diese Angabe ist Pflicht.", "Bu cavab məcburidir."], // stage G; compare with the prototype
  "form.err.email": ["Please enter a valid email address.", "Bitte geben Sie eine gültige E-Mail-Adresse ein.", "Düzgün e-poçt ünvanı daxil edin."], // stage G; compare with the prototype
  "form.err.phone": ["Please enter a valid phone number, for example +994 50 123 45 67.", "Bitte geben Sie eine gültige Telefonnummer ein, zum Beispiel +994 50 123 45 67.", "Düzgün telefon nömrəsi daxil edin, məsələn +994 50 123 45 67."], // stage G; compare with the prototype
  "form.err.url": ["Please enter a full address starting with https://", "Bitte geben Sie eine vollständige Adresse ein, die mit https:// beginnt", "Zəhmət olmasa https:// ilə başlayan tam ünvan daxil edin"], // stage G; compare with the prototype
  "form.err.option": ["Please choose from the list.", "Bitte wählen Sie aus der Liste.", "Siyahıdan seçin."], // stage G; compare with the prototype
  "form.err.date": ["Please enter a valid date.", "Bitte geben Sie ein gültiges Datum ein.", "Düzgün tarix daxil edin."], // stage G; compare with the prototype
  "form.err.closed": ["This form can no longer be edited.", "Dieses Formular kann nicht mehr bearbeitet werden.", "Bu forma artıq redaktə oluna bilməz."], // stage G; compare with the prototype
  "form.fileHave": ["Uploaded: {name}", "Hochgeladen: {name}", "Yüklənib: {name}"], // stage G; compare with the prototype
  "sup.title": ["Support", "Support", "Support"], // stage G; compare with the prototype
  "sup.lead": ["General questions not tied to a specific order. If you are asking about an order, use that order’s chat instead.", "Allgemeine Fragen, die nicht zu einer bestimmten Bestellung gehören. Wenn es um eine Bestellung geht, nutzen Sie bitte den Chat dieser Bestellung.", "Konkret sifarişlə bağlı olmayan ümumi suallar. Sifarişlə bağlı sualınız varsa, həmin sifarişin çatından istifadə edin."], // stage G; compare with the prototype
  "sup.thSubject": ["Subject", "Betreff", "Mövzu"], // stage G; compare with the prototype
  "sup.thCategory": ["Category", "Kategorie", "Kateqoriya"], // stage G; compare with the prototype
  "sup.thStatus": ["Status", "Status", "Status"], // stage G; compare with the prototype
  "sup.thUpdated": ["Updated", "Aktualisiert", "Yenilənib"], // stage G; compare with the prototype
  "sup.open": ["Open", "Öffnen", "Aç"], // stage G; compare with the prototype
  "sup.empty": ["No support requests yet.", "Noch keine Support-Anfragen.", "Hələ dəstək müraciəti yoxdur."], // stage G; compare with the prototype
  "sup.new": ["New support request", "Neue Support-Anfrage", "Yeni Support müraciəti"], // stage G; compare with the prototype
  "sup.category": ["Category", "Kategorie", "Kateqoriya"], // stage G; compare with the prototype
  "sup.cat.account": ["Account", "Konto", "Hesab"], // stage G; compare with the prototype
  "sup.cat.technical": ["Technical", "Technisch", "Texniki"], // stage G; compare with the prototype
  "sup.cat.payment": ["Payment", "Zahlung", "Ödəniş"], // stage G; compare with the prototype
  "sup.cat.other": ["Other", "Anderes", "Digər"], // stage G; compare with the prototype
  "sup.order": ["Related order (optional)", "Zugehörige Bestellung (optional)", "Əlaqəli sifariş (istəyə görə)"], // stage G; compare with the prototype
  "sup.subject": ["Subject *", "Betreff *", "Mövzu *"], // stage G; compare with the prototype
  "sup.message": ["Message *", "Nachricht *", "Mesaj *"], // stage G; compare with the prototype
  "sup.attach": ["Attach a file (optional)", "Datei anhängen (optional)", "Fayl əlavə et (istəyə görə)"], // stage G; compare with the prototype
  "sup.send": ["Send to Support", "An den Support senden", "Support-a göndər"], // stage G; compare with the prototype
  "sup.st.open": ["Open", "Offen", "Açıq"], // stage G; compare with the prototype
  "sup.st.answered": ["Answered", "Beantwortet", "Cavablandırılıb"], // stage G; compare with the prototype
  "sup.st.closed": ["Closed", "Geschlossen", "Bağlı"], // stage G; compare with the prototype
  "sup.back": ["← All requests", "← Alle Anfragen", "← Bütün müraciətlər"], // stage G; compare with the prototype
  "sup.you": ["You", "Sie", "Siz"], // stage G; compare with the prototype
  "sup.team": ["BrightLoop Support", "BrightLoop Support", "BrightLoop Support"], // stage G; compare with the prototype
  "sup.reply": ["Your reply", "Ihre Antwort", "Cavabınız"], // stage G; compare with the prototype
  "sup.sendReply": ["Send", "Senden", "Göndər"], // stage G; compare with the prototype
  "sup.closedNote": ["This request is closed. A new reply opens it again.", "Diese Anfrage ist geschlossen. Eine neue Antwort öffnet sie wieder.", "Bu müraciət bağlıdır. Yeni cavab onu yenidən açır."], // stage G; compare with the prototype
  "sup.created": ["Your request was sent. We will answer in your Notifications.", "Ihre Anfrage wurde gesendet. Wir antworten in Ihren Benachrichtigungen.", "Müraciətiniz göndərildi. Cavabı Bildirişlərdə verəcəyik."], // stage G; compare with the prototype
  "sup.replySent": ["Your reply was sent.", "Ihre Antwort wurde gesendet.", "Cavabınız göndərildi."], // stage G; compare with the prototype
  "sup.err.subject": ["Please enter a subject (at least 3 characters).", "Bitte geben Sie einen Betreff ein (mindestens 3 Zeichen).", "Mövzu daxil edin (ən azı 3 simvol)."], // stage G; compare with the prototype
  "sup.err.message": ["Please write your message.", "Bitte schreiben Sie Ihre Nachricht.", "Mesajınızı yazın."], // stage G; compare with the prototype
  "sup.err.order": ["That order was not found in your account.", "Diese Bestellung wurde in Ihrem Konto nicht gefunden.", "Bu sifariş hesabınızda tapılmadı."], // stage G; compare with the prototype
  "sup.err.limit": ["You have sent many requests. Please wait a little.", "Sie haben viele Anfragen gesendet. Bitte warten Sie kurz.", "Çox müraciət göndərmisiniz. Bir az gözləyin."], // stage G; compare with the prototype
  "sup.publicForm": ["No account? Use the public contact form.", "Kein Konto? Nutzen Sie das öffentliche Kontaktformular.", "Hesabınız yoxdur? İctimai əlaqə formasından istifadə edin."], // stage G; compare with the prototype
  "msg.lead": ["Your order chats. Each order has its own chat with its seller. For general questions, use Support.", "Ihre Bestell-Chats. Jede Bestellung hat einen eigenen Chat mit dem Anbieter. Für allgemeine Fragen nutzen Sie den Support.", "Sifariş çatlarınız. Hər sifarişin satıcı ilə ayrı çatı var. Ümumi suallar üçün Support-dan istifadə edin."], // stage G; compare with the prototype
  "msg.openChat": ["Open chat", "Chat öffnen", "Çatı aç"], // stage G; compare with the prototype
  "msg.empty": ["No order chats yet. A chat opens with every order.", "Noch keine Bestell-Chats. Mit jeder Bestellung wird ein Chat eröffnet.", "Hələ sifariş çatı yoxdur. Hər sifarişlə çat açılır."], // stage G; compare with the prototype
  "msg.unread": ["{n} unread", "{n} ungelesen", "{n} oxunmamış"], // stage G; compare with the prototype
  "ov.formTo": ["Fill in the form", "Formular ausfüllen", "Formanı doldur"], // stage G; compare with the prototype
  "ov.formFix": ["Changes needed", "Änderungen nötig", "Düzəliş lazımdır"], // stage G; compare with the prototype
  "ov.chatSub": ["{seller} · {title}", "{seller} · {title}", "{seller} · {title}"], // stage G; compare with the prototype
} as const satisfies Record<string, Tri>;

export type CKey = keyof typeof S;

const IDX: Record<Lang, 0 | 1 | 2> = { en: 0, de: 1, az: 2 };

/** Translates a customer-panel string and fills `{placeholders}`. */
export function ct(lang: Lang, key: CKey, vars?: Record<string, string | number>): string {
  let out: string = S[key][IDX[lang]];
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}
