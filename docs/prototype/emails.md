# Customer Panel — email drafts (EN, DE, AZ)

Stage 0 drafts, part of the binding spec. Short, friendly, same tone as the site. Sent through Resend in the customer's language (EN, DE, AZ). German uses the formal "Sie".

**Placeholders** are in curly braces: `{name}`, `{order_no}`, `{service}`, `{seller}`, `{amount}`, `{deposit}`, `{due_date}`, `{receipt_no}`, `{code}`, `{link}`, `{reason}`. Buttons are shown as `[Button text]`.

**Rules for every email**
- Prices shown to the customer always include VAT, and the customer pays exactly the listed price (no provider fee is ever mentioned).
- Chat and ticket emails never include the message text, only "you have a new message" plus a link.
- No attachments, no card or password data. Links open the customer panel and ask for login.
- Footer on every email. EN: "BrightLoop · You are receiving this email because you have an account on brightloop.live." DE: "BrightLoop · Sie erhalten diese E-Mail, weil Sie ein Konto auf brightloop.live haben." AZ: "BrightLoop · Bu e-poçt brightloop.live saytında hesabınız olduğuna görə göndərilib."
- Sender name: BrightLoop. Emails show dates only (no time zone issues).
- We never promise a fixed time for contact. Wording is "We will contact you soon" / "Wir melden uns in Kürze bei Ihnen" / "Tezliklə sizinlə əlaqə saxlayacağıq".
- The superadmin is told about "I have paid" reports inside the admin panel (notification), not by a customer-facing email.

---

## Part 1 — Customer emails

### 1. Welcome and how-to-use guide (sent at registration, together with the verify link and code)

**EN**
Subject: Welcome to BrightLoop, {name}. Please verify your email

Hi {name},

Welcome to BrightLoop! Your account is ready. Just one step left: verify your email.

[Verify my email]

Or enter this code on the site: **{code}** (valid for 10 minutes).

**How it works**
1. **Choose a service and order.** Pick a package on the Pricing page, add it to your cart and place the order.
2. **Pay at least 50% to start.** After you order, we contact you about the deposit (at least 50%; you can pay more). You get a receipt by email.
3. **Work together.** Fill in the forms your seller sends you, and use the order chat for questions, files and changes (2 revision rounds are free; extra revisions are agreed in the chat). Every order shows one simple status: Deposit due, Your input needed, In progress, Awaiting your review, Final payment due, Completed.
4. **Final payment and delivery.** When the work is ready, we ask for the remaining 50%. After it is paid, you get the final delivery and the work is fully yours.

Questions about your account or a payment? Open **Support** in your account. For questions about one order, use that order's chat.

Thank you for choosing us.
The BrightLoop team

**DE**
Betreff: Willkommen bei BrightLoop, {name}. Bitte bestätigen Sie Ihre E-Mail-Adresse

Guten Tag {name},

willkommen bei BrightLoop! Ihr Konto ist bereit. Es fehlt nur noch ein Schritt: Bitte bestätigen Sie Ihre E-Mail-Adresse.

[E-Mail bestätigen]

Oder geben Sie diesen Code auf der Website ein: **{code}** (10 Minuten gültig).

**So funktioniert es**
1. **Leistung wählen und bestellen.** Wählen Sie auf der Seite „Preise“ ein Paket, legen Sie es in den Warenkorb und geben Sie die Bestellung auf.
2. **Mit mindestens 50 % starten.** Nach Ihrer Bestellung melden wir uns wegen der Anzahlung (mindestens 50 %, Sie können auch mehr zahlen). Den Beleg erhalten Sie per E-Mail.
3. **Gemeinsam arbeiten.** Füllen Sie die Formulare aus, die Ihr Anbieter Ihnen schickt, und nutzen Sie den Bestell-Chat für Fragen, Dateien und Änderungen (2 Überarbeitungsrunden sind kostenlos, weitere werden im Chat vereinbart). Jede Bestellung zeigt einen einfachen Status: Anzahlung fällig, Ihre Angaben werden benötigt, In Bearbeitung, Wartet auf Ihre Prüfung, Schlusszahlung fällig, Abgeschlossen.
4. **Schlusszahlung und Lieferung.** Wenn die Arbeit fertig ist, bitten wir um die restlichen 50 %. Nach der Zahlung erhalten Sie die endgültige Lieferung, und die Arbeit gehört Ihnen vollständig.

Fragen zu Ihrem Konto oder zu einer Zahlung? Öffnen Sie in Ihrem Konto den **Support**. Für Fragen zu einer einzelnen Bestellung nutzen Sie den Chat dieser Bestellung.

Vielen Dank, dass Sie sich für uns entschieden haben.
Ihr BrightLoop-Team

**AZ**
Mövzu: BrightLoop-a xoş gəldiniz, {name}. Zəhmət olmasa e-poçtunuzu təsdiqləyin

Salam {name},

BrightLoop-a xoş gəldiniz! Hesabınız hazırdır. Bir addım qalıb: e-poçtunuzu təsdiqləyin.

[E-poçtumu təsdiqlə]

Və ya bu kodu saytda daxil edin: **{code}** (10 dəqiqə etibarlıdır).

**Necə işləyir**
1. **Xidmət seçin və sifariş verin.** Qiymətlər səhifəsindən paketi seçin, səbətə əlavə edin və sifariş verin.
2. **Başlamaq üçün ən azı 50% ödəyin.** Sifarişdən sonra depozit üçün (ən azı 50%, istəsəniz daha çox) sizinlə əlaqə saxlayırıq. Qaiməni e-poçtla alırsınız.
3. **Birlikdə işləyin.** Satıcının göndərdiyi formaları doldurun, sual, fayl və düzəlişlər üçün sifariş çatından istifadə edin (2 revizya turu pulsuzdur, əlavə revizyalar çatda razılaşdırılır). Hər sifarişin bir sadə statusu var: Depozit gözlənilir, Sizin cavabınız lazımdır, İş gedir, Baxışınızı gözləyir, Yekun ödəniş gözlənilir, Tamamlandı.
4. **Yekun ödəniş və təhvil.** İş hazır olanda qalan 50%-i istəyirik. Ödənişdən sonra yekun təhvili alırsınız və iş tam sizin olur.

Hesab və ya ödənişlə bağlı sualınız var? Hesabınızda **Dəstək** bölməsini açın. Konkret sifariş haqqında suallar üçün həmin sifarişin çatından istifadə edin.

Bizi seçdiyiniz üçün təşəkkür edirik.
BrightLoop komandası

---

### 2. Verification code (resend)

**EN**
Subject: Your BrightLoop verification code: {code}

Hi {name},

Here is your new code: **{code}**. It is valid for 10 minutes.

You can also click the button:
[Verify my email]

If you did not ask for this, you can ignore this email.

**DE**
Betreff: Ihr BrightLoop-Bestätigungscode: {code}

Guten Tag {name},

hier ist Ihr neuer Code: **{code}**. Er ist 10 Minuten gültig.

Sie können auch auf die Schaltfläche klicken:
[E-Mail bestätigen]

Wenn Sie das nicht angefordert haben, können Sie diese E-Mail ignorieren.

**AZ**
Mövzu: BrightLoop təsdiq kodunuz: {code}

Salam {name},

Yeni kodunuz: **{code}**. 10 dəqiqə etibarlıdır.

Düyməni də basa bilərsiniz:
[E-poçtumu təsdiqlə]

Bunu siz istəməmisinizsə, bu e-poçta məhəl qoymayın.

---

### 3. Password reset

**EN**
Subject: Reset your BrightLoop password

Hi {name},

We got a request to reset your password. Click the button to choose a new one. The link works once and expires in 1 hour.

[Reset password]

If you did not ask for this, ignore this email. Your password stays the same.

**DE**
Betreff: BrightLoop-Passwort zurücksetzen

Guten Tag {name},

wir haben eine Anfrage erhalten, Ihr Passwort zurückzusetzen. Klicken Sie auf die Schaltfläche, um ein neues zu wählen. Der Link funktioniert einmal und läuft nach 1 Stunde ab.

[Passwort zurücksetzen]

Wenn Sie das nicht angefordert haben, ignorieren Sie diese E-Mail. Ihr Passwort bleibt unverändert.

**AZ**
Mövzu: BrightLoop şifrənizi sıfırlayın

Salam {name},

Şifrənizin sıfırlanması üçün sorğu aldıq. Yeni şifrə seçmək üçün düyməni basın. Link bir dəfə işləyir və 1 saatdan sonra bitir.

[Şifrəni sıfırla]

Bunu siz istəməmisinizsə, e-poçta məhəl qoymayın. Şifrəniz dəyişmir.

---

### 4. You already have an account (sent when someone registers with an existing email)

**EN**
Subject: You already have a BrightLoop account

Hi,

Someone tried to create a BrightLoop account with this email address, but you already have one.

[Log in]  ·  [Reset my password]

If it was you, just log in. If it was not you, you can ignore this email. Nothing has changed on your account.

**DE**
Betreff: Sie haben bereits ein BrightLoop-Konto

Guten Tag,

jemand hat versucht, mit dieser E-Mail-Adresse ein BrightLoop-Konto zu erstellen, aber Sie haben bereits eines.

[Anmelden]  ·  [Passwort zurücksetzen]

Wenn Sie das waren, melden Sie sich einfach an. Wenn nicht, können Sie diese E-Mail ignorieren. An Ihrem Konto hat sich nichts geändert.

**AZ**
Mövzu: BrightLoop hesabınız artıq var

Salam,

Kimsə bu e-poçt ünvanı ilə BrightLoop hesabı yaratmağa çalışdı, amma sizin artıq hesabınız var.

[Daxil ol]  ·  [Şifrəmi sıfırla]

Bu, sizsinizsə, sadəcə daxil olun. Siz deyilsinizsə, e-poçta məhəl qoymayın. Hesabınızda heç nə dəyişməyib.

---

### 5. Password changed

**EN**
Subject: Your BrightLoop password was changed

Hi {name},

Your password was just changed, and we signed you out on all devices.

If this was you, no action is needed. If it was not you, reset your password now and contact Support.

[Reset password]  ·  [Contact Support]

**DE**
Betreff: Ihr BrightLoop-Passwort wurde geändert

Guten Tag {name},

Ihr Passwort wurde soeben geändert, und wir haben Sie auf allen Geräten abgemeldet.

Wenn Sie das waren, ist nichts weiter zu tun. Wenn nicht, setzen Sie Ihr Passwort jetzt zurück und kontaktieren Sie den Support.

[Passwort zurücksetzen]  ·  [Support kontaktieren]

**AZ**
Mövzu: BrightLoop şifrəniz dəyişdirildi

Salam {name},

Şifrəniz indicə dəyişdirildi və bütün cihazlardan çıxış etdik.

Bu, sizsinizsə, heç nə etmək lazım deyil. Siz deyilsinizsə, şifrənizi dərhal sıfırlayın və Dəstək-ə yazın.

[Şifrəni sıfırla]  ·  [Dəstək-ə yaz]

---

### 6. Two-step verification turned on / off

**EN — turned on**
Subject: Two-step verification is now on

Hi {name},

Two-step verification is now on for your BrightLoop account. From now on you enter a code from your authenticator app when you log in. Keep your recovery codes in a safe place.

If this was not you, reset your password and contact Support right away.

**EN — turned off**
Subject: Two-step verification was turned off

Hi {name},

Two-step verification was turned off for your BrightLoop account. Your account is now protected by your password only.

If this was not you, reset your password and contact Support right away.

[Security settings]

**DE — aktiviert**
Betreff: Die Zwei-Faktor-Authentifizierung ist jetzt aktiv

Guten Tag {name},

für Ihr BrightLoop-Konto ist jetzt die Zwei-Faktor-Authentifizierung aktiv. Ab sofort geben Sie bei der Anmeldung einen Code aus Ihrer Authenticator-App ein. Bewahren Sie Ihre Wiederherstellungscodes sicher auf.

Wenn Sie das nicht waren, setzen Sie Ihr Passwort zurück und kontaktieren Sie sofort den Support.

**DE — deaktiviert**
Betreff: Die Zwei-Faktor-Authentifizierung wurde deaktiviert

Guten Tag {name},

für Ihr BrightLoop-Konto wurde die Zwei-Faktor-Authentifizierung deaktiviert. Ihr Konto ist jetzt nur noch durch Ihr Passwort geschützt.

Wenn Sie das nicht waren, setzen Sie Ihr Passwort zurück und kontaktieren Sie sofort den Support.

[Sicherheitseinstellungen]

**AZ — aktiv edildi**
Mövzu: İkiaddımlı doğrulama aktiv edildi

Salam {name},

BrightLoop hesabınız üçün ikiaddımlı doğrulama aktiv edildi. İndi daxil olanda authenticator tətbiqindəki kodu daxil edəcəksiniz. Bərpa kodlarını təhlükəsiz yerdə saxlayın.

Bunu siz etməmisinizsə, şifrənizi sıfırlayın və dərhal Dəstək-ə yazın.

**AZ — söndürüldü**
Mövzu: İkiaddımlı doğrulama söndürüldü

Salam {name},

BrightLoop hesabınız üçün ikiaddımlı doğrulama söndürüldü. Hesabınız indi yalnız şifrə ilə qorunur.

Bunu siz etməmisinizsə, şifrənizi sıfırlayın və dərhal Dəstək-ə yazın.

[Təhlükəsizlik parametrləri]

---

### 7. Order received

**EN**
Subject: We received your order {order_no}

Hi {name},

Thank you! We received your order for **{service}** from {seller}.

- Order: {order_no}
- Total: {amount}
- Deposit (at least 50%): {deposit} (you can pay more)

**We will contact you soon about the deposit payment.** Work starts after we confirm it. If the deposit is not paid within 14 days, the order is cancelled automatically (we remind you 3 days before).

Already paid? Press "I have paid" on the order's payment page and tell us.

[View my order]

**DE**
Betreff: Wir haben Ihre Bestellung {order_no} erhalten

Guten Tag {name},

vielen Dank! Wir haben Ihre Bestellung für **{service}** von {seller} erhalten.

- Bestellung: {order_no}
- Gesamt: {amount}
- Anzahlung (mindestens 50 %): {deposit} (Sie können auch mehr zahlen)

**Wir melden uns in Kürze wegen der Anzahlung bei Ihnen.** Die Arbeit beginnt, sobald wir sie bestätigt haben. Wird die Anzahlung nicht innerhalb von 14 Tagen bezahlt, wird die Bestellung automatisch storniert (wir erinnern Sie 3 Tage vorher).

Schon bezahlt? Klicken Sie auf der Zahlungsseite der Bestellung auf „Ich habe bezahlt“ und sagen Sie uns Bescheid.

[Meine Bestellung ansehen]

**AZ**
Mövzu: {order_no} sifarişinizi qəbul etdik

Salam {name},

Təşəkkürlər! {seller} tərəfindən **{service}** üzrə sifarişinizi qəbul etdik.

- Sifariş: {order_no}
- Cəmi: {amount}
- Depozit (ən azı 50%): {deposit} (istəsəniz daha çox ödəyə bilərsiniz)

**Depozit ödənişi üçün tezliklə sizinlə əlaqə saxlayacağıq.** Təsdiqdən sonra iş başlayır. Depozit 14 gün ərzində ödənilməzsə, sifariş avtomatik ləğv olunur (3 gün əvvəl xatırladırıq).

Artıq ödəmisiniz? Sifarişin ödəniş səhifəsində “Ödəniş etdim” düyməsini basıb bizə bildirin.

[Sifarişimə bax]

---

### 8. Deposit due

**EN**
Subject: Deposit due for order {order_no}

Hi {name},

To start work on **{service}**, we need at least 50% to start: **{deposit}** (you can pay more).

We will send you the payment details. Once we confirm the payment you get a receipt by email and the work begins.

[View my order]

**DE**
Betreff: Anzahlung fällig für Bestellung {order_no}

Guten Tag {name},

um die Arbeit an **{service}** zu beginnen, benötigen wir mindestens 50 % zum Start: **{deposit}** (Sie können auch mehr zahlen).

Wir senden Ihnen die Zahlungsdetails. Sobald wir die Zahlung bestätigt haben, erhalten Sie einen Beleg per E-Mail und die Arbeit beginnt.

[Meine Bestellung ansehen]

**AZ**
Mövzu: {order_no} sifarişi üçün depozit gözlənilir

Salam {name},

**{service}** üzərində işə başlamaq üçün başlamaq üçün ən azı 50% lazımdır: **{deposit}** (istəsəniz daha çox ödəyə bilərsiniz).

Ödəniş təfərrüatlarını sizə göndərəcəyik. Ödənişi təsdiq etdikdən sonra e-poçtla qaimə alırsınız və iş başlayır.

[Sifarişimə bax]

---

### 9. Unpaid order reminder (3 days before the 14-day auto-cancel)

**EN**
Subject: Your order {order_no} will be cancelled in 3 days

Hi {name},

We have not received the deposit for **{service}** yet. If it is not paid by **{due_date}**, the order will be cancelled automatically.

Still want it? Write in the order chat and we will help right away.

[View my order]

**DE**
Betreff: Ihre Bestellung {order_no} wird in 3 Tagen storniert

Guten Tag {name},

die Anzahlung für **{service}** ist bei uns noch nicht eingegangen. Wird sie nicht bis zum **{due_date}** bezahlt, wird die Bestellung automatisch storniert.

Möchten Sie sie behalten? Schreiben Sie im Bestell-Chat, wir helfen Ihnen sofort.

[Meine Bestellung ansehen]

**AZ**
Mövzu: {order_no} sifarişiniz 3 gün sonra ləğv olunacaq

Salam {name},

**{service}** üçün depozit hələ bizə çatmayıb. **{due_date}** tarixinədək ödənilməzsə, sifariş avtomatik ləğv olunacaq.

Hələ də istəyirsiniz? Sifariş çatında yazın, dərhal kömək edək.

[Sifarişimə bax]

---

### 10. Order auto-cancelled (14 days unpaid)

**EN**
Subject: Order {order_no} was cancelled

Hi {name},

Your order for **{service}** was cancelled because the deposit was not paid within 14 days. Nothing was charged.

You can place the order again any time.

[See services]

**DE**
Betreff: Bestellung {order_no} wurde storniert

Guten Tag {name},

Ihre Bestellung für **{service}** wurde storniert, weil die Anzahlung nicht innerhalb von 14 Tagen bezahlt wurde. Es wurde nichts abgebucht.

Sie können die Bestellung jederzeit erneut aufgeben.

[Leistungen ansehen]

**AZ**
Mövzu: {order_no} sifarişi ləğv edildi

Salam {name},

**{service}** üzrə sifarişiniz depozit 14 gün ərzində ödənilmədiyi üçün ləğv edildi. Heç bir ödəniş tutulmayıb.

İstədiyiniz vaxt sifarişi yenidən verə bilərsiniz.

[Xidmətlərə bax]

---

### 11. Order cancelled by customer (with refund outcome)

Work counts as started once the deposit (at least 50%) is paid. Before the deposit the order is simply cancelled (nothing to refund). After the deposit the seller posts a "Refund proposal" (amount and short reason) in the order chat; the customer presses "I agree" (or discusses it); BrightLoop records the agreed proposal, and this email is sent after that.

**EN**
Subject: Order {order_no} was cancelled

Hi {name},

As you asked, we cancelled your order for **{service}**.

**Your refund:** {refund_outcome}

How it is worked out:
- Before your deposit was paid: the order is simply cancelled, there is nothing to refund.
- After your deposit was paid (work started): the seller proposes the refund in the order chat, based on the work already done; once you press "I agree", BrightLoop confirms and records it.
- After "ready for final payment": the deposit is not refunded and the final payment is not charged.

**We will contact you soon** about your refund. Questions? Write in the order chat or contact Support.

[View my order]

`{refund_outcome}` examples: "Nothing to refund (no deposit was paid)" / "$30.00 ($150.00 deposit minus $120.00 for the work done)" / "No refund (work was ready for final payment)".

**DE**
Betreff: Bestellung {order_no} wurde storniert

Guten Tag {name},

wie gewünscht haben wir Ihre Bestellung für **{service}** storniert.

**Ihre Erstattung:** {refund_outcome}

So wird sie berechnet:
- Bevor Ihre Anzahlung bezahlt war: Die Bestellung wird einfach storniert, es gibt nichts zu erstatten.
- Nachdem Ihre Anzahlung bezahlt war (Arbeit begonnen): Der Anbieter schlägt die Erstattung im Bestell-Chat anhand der bereits erbrachten Arbeit vor; sobald Sie „Ich stimme zu“ klicken, bestätigt und erfasst BrightLoop sie.
- Nach „bereit zur Schlusszahlung“: Die Anzahlung wird nicht erstattet und die Schlusszahlung nicht berechnet.

**Wir melden uns in Kürze bei Ihnen** zu Ihrer Erstattung. Fragen? Schreiben Sie im Bestell-Chat oder wenden Sie sich an den Support.

[Meine Bestellung ansehen]

`{refund_outcome}` Beispiele: „Nichts zu erstatten (es wurde keine Anzahlung bezahlt)“ / „30,00 $ (150,00 $ Anzahlung abzüglich 120,00 $ für die erbrachte Arbeit)“ / „Keine Erstattung (die Arbeit war bereit zur Schlusszahlung)“.

**AZ**
Mövzu: {order_no} sifarişi ləğv edildi

Salam {name},

Xahişinizə uyğun olaraq **{service}** üzrə sifarişinizi ləğv etdik.

**Geri ödənişiniz:** {refund_outcome}

Necə hesablanır:
- Depozit ödənilməmişdən əvvəl: sifariş sadəcə ləğv olunur, geri qaytarılacaq heç nə yoxdur.
- Depozit ödənildikdən sonra (iş başlayıb): satıcı görülmüş işə görə geri ödəməni sifariş çatında təklif edir; “Razıyam” düyməsini basdıqdan sonra BrightLoop onu təsdiq edir və qeyd edir.
- “Yekun ödənişə hazırdır” mərhələsindən sonra: depozit geri qaytarılmır, yekun ödəniş tutulmur.

**Geri ödəmə barədə tezliklə sizinlə əlaqə saxlayacağıq.** Sualınız var? Sifariş çatında yazın və ya Dəstək-ə müraciət edin.

[Sifarişimə bax]

`{refund_outcome}` nümunələri: “Geri qaytarılacaq heç nə yoxdur (depozit ödənilməyib)” / “$30.00 ($150.00 depozitdən görülmüş iş üçün $120.00 çıxılıb)” / “Geri ödəmə yoxdur (iş yekun ödənişə hazır idi)”.

---

### 12. Final payment due

**EN**
Subject: Your work is ready: final payment for {order_no}

Hi {name},

Good news: your work on **{service}** is ready!

The remaining 50% is due: **{amount}**. **Due by {due_date}** (14 days from today). You pay exactly this amount, with no extra fees. We will send you the payment details. After the payment is confirmed, you get the final delivery, and the work is fully yours.

Already paid? Press "I have paid" on the payment request.

[View payment request]

**DE**
Betreff: Ihre Arbeit ist fertig: Schlusszahlung für {order_no}

Guten Tag {name},

gute Nachrichten: Ihre Arbeit an **{service}** ist fertig!

Die restlichen 50 % sind fällig: **{amount}**. **Fällig bis {due_date}** (14 Tage ab heute). Sie zahlen genau diesen Betrag, ohne Zusatzgebühren. Wir senden Ihnen die Zahlungsdetails. Nach bestätigter Zahlung erhalten Sie die endgültige Lieferung, und die Arbeit gehört Ihnen vollständig.

Schon bezahlt? Klicken Sie bei der Zahlungsaufforderung auf „Ich habe bezahlt“.

[Zahlungsaufforderung ansehen]

**AZ**
Mövzu: İşiniz hazırdır: {order_no} üçün yekun ödəniş

Salam {name},

Xoş xəbər: **{service}** üzrə işiniz hazırdır!

Qalan 50% ödənilməlidir: **{amount}**. **Son tarix: {due_date}** (bu gündən 14 gün). Siz məhz bu məbləği ödəyirsiniz, əlavə haqq yoxdur. Sizə ödəniş təfərrüatlarını göndərəcəyik. Ödəniş təsdiqləndikdən sonra yekun təhvili alırsınız və iş tam sizin olur.

Artıq ödəmisiniz? Ödəniş tələbində “Ödəniş etdim” düyməsini basın.

[Ödəniş tələbinə bax]

---

### 13. Payment confirmation receipt (qaimə)

The seller line is always just "BrightLoop" (with BrightLoop's legal details in the footer of the receipt), also for a member's service.
`{company_line}` = ` — {company_name}, VÖEN {voen}` (company accounts only).

**EN**
Subject: Payment received. Receipt {receipt_no}

Hi {name},

Thank you! We received your payment.

- Receipt: **{receipt_no}**
- Seller: BrightLoop
- Customer: {customer_name}{company_line}
- Service: {service} ({order_no})
- Amount: **{amount} USD**
- Date: {date}

[View or print receipt]

This is a payment confirmation, not an official tax invoice (e-qaimə). If your company needs one, contact Support.

**DE**
Betreff: Zahlung erhalten. Beleg {receipt_no}

Guten Tag {name},

vielen Dank! Wir haben Ihre Zahlung erhalten.

- Beleg: **{receipt_no}**
- Verkäufer: BrightLoop
- Kunde: {customer_name}{company_line}
- Leistung: {service} ({order_no})
- Betrag: **{amount} USD**
- Datum: {date}

[Beleg ansehen oder drucken]

Dies ist eine Zahlungsbestätigung, keine offizielle Steuerrechnung (e-Qaimə). Wenn Ihr Unternehmen eine benötigt, wenden Sie sich an den Support.

**AZ**
Mövzu: Ödəniş alındı. Qaimə {receipt_no}

Salam {name},

Təşəkkürlər! Ödənişinizi aldıq.

- Qaimə: **{receipt_no}**
- Satıcı: BrightLoop
- Müştəri: {customer_name}{company_line}
- Xidmət: {service} ({order_no})
- Məbləğ: **{amount} USD**
- Tarix: {date}

[Qaiməyə bax və ya çap et]

Bu, ödəniş təsdiqi qaiməsidir, rəsmi vergi qaiməsi (e-qaimə) deyil. Şirkətinizə lazımdırsa, Dəstək-ə yazın.

---

### 14. New chat message (no message text)

**EN**
Subject: New message about order {order_no}

Hi {name},

You have a new message from {seller} about **{service}**.

[Open the chat]

**DE**
Betreff: Neue Nachricht zu Bestellung {order_no}

Guten Tag {name},

Sie haben eine neue Nachricht von {seller} zu **{service}**.

[Chat öffnen]

**AZ**
Mövzu: {order_no} sifarişi üzrə yeni mesaj

Salam {name},

**{service}** üzrə {seller} tərəfindən yeni mesajınız var.

[Çatı aç]

---

### 15. New form

**EN**
Subject: {seller} sent you a form: {form_title}

Hi {name},

{seller} needs a few answers to continue your order {order_no}. It takes a few minutes, and your answers are saved as you type, so you can come back later.

[Fill in the form]

**DE**
Betreff: {seller} hat Ihnen ein Formular geschickt: {form_title}

Guten Tag {name},

{seller} braucht ein paar Antworten, um Ihre Bestellung {order_no} fortzusetzen. Es dauert nur wenige Minuten, und Ihre Antworten werden beim Tippen gespeichert, sodass Sie später zurückkommen können.

[Formular ausfüllen]

**AZ**
Mövzu: {seller} sizə forma göndərdi: {form_title}

Salam {name},

{seller} {order_no} sifarişinizi davam etdirmək üçün bir neçə cavab istəyir. Bir neçə dəqiqə çəkir, cavablarınız yazdıqca saxlanılır, sonra qayıda bilərsiniz.

[Formanı doldur]

---

### 16. Status changed

**EN**
Subject: Order {order_no}: {new_status}

Hi {name},

The status of your order for **{service}** is now: **{new_status}**.

{next_step}

[View my order]

`{next_step}` examples: "Nothing to do on your side." / "Please check the work and tell us if you want changes." / "Please fill in the form we sent." / "The remaining 50% is due."

**DE**
Betreff: Bestellung {order_no}: {new_status}

Guten Tag {name},

der Status Ihrer Bestellung für **{service}** lautet jetzt: **{new_status}**.

{next_step}

[Meine Bestellung ansehen]

`{next_step}` Beispiele: „Auf Ihrer Seite ist nichts zu tun.“ / „Bitte prüfen Sie die Arbeit und sagen Sie uns, wenn Sie Änderungen wünschen.“ / „Bitte füllen Sie das Formular aus, das wir geschickt haben.“ / „Die restlichen 50 % sind fällig.“

**AZ**
Mövzu: {order_no} sifarişi: {new_status}

Salam {name},

**{service}** üzrə sifarişinizin statusu indi: **{new_status}**.

{next_step}

[Sifarişimə bax]

`{next_step}` nümunələri: "Sizdən heç nə tələb olunmur." / "Zəhmət olmasa işə baxın və düzəliş istəyirsinizsə bildirin." / "Zəhmət olmasa göndərdiyimiz formanı doldurun." / "Qalan 50% ödənilməlidir."

---

### 17. Support reply

**EN**
Subject: Support replied: {ticket_subject}

Hi {name},

Our team replied to your request **{ticket_subject}**.

[Open the conversation]

**DE**
Betreff: Der Support hat geantwortet: {ticket_subject}

Guten Tag {name},

unser Team hat auf Ihre Anfrage **{ticket_subject}** geantwortet.

[Unterhaltung öffnen]

**AZ**
Mövzu: Dəstək cavab verdi: {ticket_subject}

Salam {name},

Komandamız **{ticket_subject}** müraciətinizə cavab verdi.

[Yazışmanı aç]

---

### 18. Account deletion confirmed

**EN**
Subject: Your BrightLoop account was deleted

Hi {name},

As you asked, we deleted your BrightLoop account. Your personal data was erased or anonymised. We keep only the minimum payment records that the law requires.

Thank you for being with us. You are always welcome back.

**DE**
Betreff: Ihr BrightLoop-Konto wurde gelöscht

Guten Tag {name},

wie gewünscht haben wir Ihr BrightLoop-Konto gelöscht. Ihre personenbezogenen Daten wurden gelöscht oder anonymisiert. Wir behalten nur die Mindestaufzeichnungen zu Zahlungen, die das Gesetz verlangt.

Vielen Dank, dass Sie bei uns waren. Sie sind jederzeit wieder willkommen.

**AZ**
Mövzu: BrightLoop hesabınız silindi

Salam {name},

Xahişinizə uyğun olaraq BrightLoop hesabınızı sildik. Şəxsi məlumatlarınız silindi və ya anonimləşdirildi. Yalnız qanunun tələb etdiyi minimum ödəniş qeydlərini saxlayırıq.

Bizimlə olduğunuz üçün təşəkkür edirik. Hər zaman yenidən xoş gəlmisiniz.

---

## Part 2 — Member emails (sent to a team member who sells on the site)

Member emails are in English, German and Azerbaijani according to the member's own panel language. The admin panel itself is English only.

### 19. New order for you

**EN**
Subject: New order for you: {service} ({order_no})

Hi {member_name},

You have a new order: **{service}** from {customer_name}. The deposit is not paid yet; you are told when work can start.

[Open the order]

**DE**
Betreff: Neue Bestellung für Sie: {service} ({order_no})

Guten Tag {member_name},

Sie haben eine neue Bestellung: **{service}** von {customer_name}. Die Anzahlung ist noch nicht bezahlt; Sie erfahren, wann die Arbeit beginnen kann.

[Bestellung öffnen]

**AZ**
Mövzu: Sizin üçün yeni sifariş: {service} ({order_no})

Salam {member_name},

Yeni sifarişiniz var: {customer_name} tərəfindən **{service}**. Depozit hələ ödənilməyib; işə nə vaxt başlaya biləcəyiniz barədə sizə bildirilir.

[Sifarişi aç]

---

### 20. Customer message

**EN**
Subject: New message on order {order_no}

Hi {member_name},

{customer_name} wrote to you in the chat for **{service}**.

[Open the chat]

**DE**
Betreff: Neue Nachricht zu Bestellung {order_no}

Guten Tag {member_name},

{customer_name} hat Ihnen im Chat zu **{service}** geschrieben.

[Chat öffnen]

**AZ**
Mövzu: {order_no} sifarişində yeni mesaj

Salam {member_name},

{customer_name} **{service}** çatında sizə yazdı.

[Çatı aç]

---

### 21. Form submitted

**EN**
Subject: Form submitted on order {order_no}

Hi {member_name},

{customer_name} submitted the form **{form_title}**. Please review the answers. If something is missing, send it back with a comment.

[Review the answers]

**DE**
Betreff: Formular zu Bestellung {order_no} abgesendet

Guten Tag {member_name},

{customer_name} hat das Formular **{form_title}** abgesendet. Bitte prüfen Sie die Antworten. Wenn etwas fehlt, schicken Sie es mit einem Kommentar zurück.

[Antworten prüfen]

**AZ**
Mövzu: {order_no} sifarişində forma göndərildi

Salam {member_name},

{customer_name} **{form_title}** formasını göndərdi. Cavablara baxın. Nə isə çatışmırsa, şərhlə geri göndərin.

[Cavablara bax]

---

### 26. Project handover — create your admin account

Sent when the work is completed and fully paid. The seller creates the handover link manually (for example the site admin login or the chatbot panel) and adds it in the order; the system only tracks the steps. The link lets the customer choose their own admin username and password for the delivered product. After the customer confirms access, the superadmin deletes BrightLoop's managing user.

**EN**
Subject: Your project is ready — create your admin account

Hi {name},

Congratulations: **{service}** is complete and fully paid. The work is fully yours.

The last step is to take over the controls. Create your own admin username and password for your project:

[Create your admin account]

Then log in, check that everything works, and press **"Confirm I have access"** on your order page. After that, we remove BrightLoop's access from your project, so only you can manage it.

Questions? Write in the order chat.

**DE**
Betreff: Ihr Projekt ist fertig — erstellen Sie Ihr Admin-Konto

Guten Tag {name},

herzlichen Glückwunsch: **{service}** ist abgeschlossen und vollständig bezahlt. Die Arbeit gehört Ihnen vollständig.

Der letzte Schritt ist die Übernahme. Erstellen Sie Ihren eigenen Admin-Benutzernamen und Ihr Passwort für Ihr Projekt:

[Admin-Konto erstellen]

Melden Sie sich dann an, prüfen Sie, ob alles funktioniert, und klicken Sie auf Ihrer Bestellseite auf **„Ich bestätige, dass ich Zugang habe“**. Danach entfernen wir den Zugang von BrightLoop aus Ihrem Projekt, sodass nur Sie es verwalten können.

Fragen? Schreiben Sie im Bestell-Chat.

**AZ**
Mövzu: Layihəniz hazırdır — admin hesabınızı yaradın

Salam {name},

Təbrik edirik: **{service}** tamamlandı və tam ödənildi. İş tam sizindir.

Son addım idarəetməni təhvil almaqdır. Layihəniz üçün öz admin istifadəçi adınızı və şifrənizi yaradın:

[Admin hesabımı yarat]

Sonra daxil olun, hər şeyin işlədiyini yoxlayın və sifariş səhifəsində **“Çıxışım olduğunu təsdiqləyirəm”** düyməsini basın. Bundan sonra BrightLoop-un çıxışını layihənizdən silirik, yalnız siz idarə edə bilərsiniz.

Sualınız var? Sifariş çatında yazın.

---

### 27. Handover reminder (7 days after the link, if access is not confirmed)

**EN**
Subject: Reminder: create your admin account for {service}

Hi {name},

A week ago we sent you the link to take over **{service}**. You have not confirmed access yet.

Please create your own admin account and press **"Confirm I have access"** on your order page. Until then, BrightLoop's access stays on your project.

[Create your admin account]

Stuck? Write in the order chat and we will help.

**DE**
Betreff: Erinnerung: Admin-Konto für {service} erstellen

Guten Tag {name},

vor einer Woche haben wir Ihnen den Link zur Übernahme von **{service}** gesendet. Sie haben den Zugang noch nicht bestätigt.

Bitte erstellen Sie Ihr eigenes Admin-Konto und klicken Sie auf Ihrer Bestellseite auf **„Ich bestätige, dass ich Zugang habe“**. Bis dahin bleibt der Zugang von BrightLoop in Ihrem Projekt bestehen.

[Admin-Konto erstellen]

Hängen Sie fest? Schreiben Sie im Bestell-Chat, wir helfen Ihnen.

**AZ**
Mövzu: Xatırlatma: {service} üçün admin hesabınızı yaradın

Salam {name},

Bir həftə əvvəl **{service}** layihəsini təhvil almaq üçün sizə link göndərmişdik. Çıxışı hələ təsdiqləməmisiniz.

Zəhmət olmasa öz admin hesabınızı yaradın və sifariş səhifəsində **“Çıxışım olduğunu təsdiqləyirəm”** düyməsini basın. Bu vaxta qədər BrightLoop-un çıxışı layihənizdə qalır.

[Admin hesabımı yarat]

Çətinlik var? Sifariş çatında yazın, kömək edək.

---

## Part 3 — Release 2 drafts (not sent in Release 1)

### 22. Subscription payment reminder (7 days before the next payment)

**EN**
Subject: Your subscription payment is due on {due_date}

Hi {name},

A reminder: your subscription **{service}** renews on **{due_date}**. The amount is **{amount}**; you pay exactly this amount, with no extra fees.

Need to change or cancel it? Do it in your account before the renewal date.

[Manage subscription]

**DE**
Betreff: Ihre Abo-Zahlung ist am {due_date} fällig

Guten Tag {name},

zur Erinnerung: Ihr Abonnement **{service}** verlängert sich am **{due_date}**. Der Betrag beträgt **{amount}**; Sie zahlen genau diesen Betrag, ohne Zusatzgebühren.

Möchten Sie etwas ändern oder kündigen? Das geht in Ihrem Konto bis zum Verlängerungsdatum.

[Abonnement verwalten]

**AZ**
Mövzu: Abunəlik ödənişiniz {due_date} tarixində olacaq

Salam {name},

Xatırlatma: **{service}** abunəliyiniz **{due_date}** tarixində yenilənir. Məbləğ **{amount}**-dır; siz məhz bu məbləği ödəyirsiniz, əlavə haqq yoxdur.

Dəyişmək və ya ləğv etmək istəyirsiniz? Yenilənmə tarixindən əvvəl hesabınızda edin.

[Abunəliyi idarə et]

---

## Part 4 — Admin emails (English only, sent to the superadmin)

The admin panel and these emails are English only. Each email also appears in the admin notification bell. No customer message text is included.

### 23. New order

Subject: New order {order_no} from {customer_name}

{customer_name} placed an order: **{service}** ({seller}), total {amount}, deposit due {deposit}.

[Open the order]

### 24. Payment reported by a customer

Subject: Payment reported: {customer_name}, {amount}

{customer_name} ({company_name}) pressed "I have paid".

- When: {date_time}
- Order(s): {order_nos}
- Amount: {amount} USD
- Method: {method}
- Reference: {reference}
- Status: Reported (awaiting your confirmation)

The customer was told you confirm within 2 business days. Orders with a reported payment are excluded from the 14-day auto-cancel.

[Check and record the payment]

### 25. New support ticket

Subject: New support ticket: {ticket_subject}

{customer_name} opened a support ticket: **{ticket_subject}** (topic: {topic}{linked_order}).

[Open the ticket]

### 28. Payment reported, not confirmed after 2 business days (repeat reminder)

Subject: Reminder: payment from {customer_name} still unconfirmed

{customer_name} ({company_name}) reported a payment {date_time}, and it has not been confirmed after 2 business days.

- Order(s): {order_nos}
- Amount: {amount} USD
- Method: {method}
- Reference: {reference}

A reported payment is never cancelled automatically. The customer was told we confirm within 2 business days.

[Check and record the payment]
