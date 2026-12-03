// Customer-panel UI strings (EN / DE / AZ). Texts come from the approved prototype (docs/prototype);
// screens that the prototype does not cover (forgot/reset password, password change, recovery-code login,
// validation messages) are marked "(not in prototype)" and need the owner's review.
// Email copy lives in notifications/templates.ts.
import type { Lang } from "../i18n/strings";

type Tri = readonly [en: string, de: string, az: string];

const S = {
  // ---------- shared ----------
  "nav.overview": ["Overview", "Übersicht", "İcmal"],
  "nav.profile": ["Profile", "Profil", "Profil"],
  "nav.security": ["Security", "Sicherheit", "Təhlükəsizlik"],
  "nav.logout": ["Log out", "Abmelden", "Çıxış"],
  "nav.login": ["Log in", "Anmelden", "Daxil ol"],
  "nav.account": ["My account", "Mein Konto", "Hesabım"],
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
} as const satisfies Record<string, Tri>;

export type CKey = keyof typeof S;

const IDX: Record<Lang, 0 | 1 | 2> = { en: 0, de: 1, az: 2 };

/** Translates a customer-panel string and fills `{placeholders}`. */
export function ct(lang: Lang, key: CKey, vars?: Record<string, string | number>): string {
  let out: string = S[key][IDX[lang]];
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}
