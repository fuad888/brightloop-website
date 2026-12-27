<!--
QARALAMA — hüquqi baxış üçün. privacy-additions.en.md-nin Azərbaycan dilinə tərcüməsi (müştəri hesabları üçün Gizlilik siyasətinə
əlavələr). Fərq olduqda İngilis versiyası əsasdır. Boş yerlər: [ ... ].
-->

## Müştəri hesabları

Hesab açsanız, aşağıdakıları emal edirik:

- **Hesab məlumatları:** ad, e-poçt, parol (yalnız birtərəfli hash şəklində saxlanılır), hesab növü (fiziki şəxs və ya şirkət),
  dil və — şirkət hesabları üçün — şirkətin adı, qeydiyyat ölkəsi, VÖEN və əlaqə şəxsi.
- **Əlaqə və ünvan məlumatları:** telefon nömrəsi və ünvan. VÖEN, telefon və ünvan şifrələnmiş şəkildə saxlanılır.
- **Sifariş məlumatları:** sifariş etdiyiniz xidmətlər, qiymətlər, sifarişin statusu və tarixçəsi, sifariş çatlarındakı və dəstək müraciətlərindəki
  mesajlar, doldurduğunuz formalar və yüklədiyiniz fayllar.
- **Ödəniş məlumatları:** ödəniş məbləğləri, tarixlər, status və (bank köçürmələri üçün) sizin və ya bankınızın göstərdiyi istinad.
  Gələcək versiyada onlayn kart ödənişləri əlavə olunduqda, buna ödəniş provayderinin əməliyyat nömrəsi və — kartı yadda saxlasanız —
  kartın markası, son dörd rəqəmi və bitmə tarixi də daxil olacaq; **kartın tam nömrəsini və təhlükəsizlik kodunu heç vaxt
  almayacağıq və saxlamayacağıq**, onlar birbaşa həmin provayderdə daxil ediləcək.
- **Təhlükəsizlik məlumatları:** giriş sessiyaları, cihaz/brauzer növü, sorğu limitləri üçün IP ünvanınızın hash şəkli və —
  aktiv etsəniz — iki mərhələli doğrulama parametrləri.
- **Razılıqlar:** İstifadə Şərtlərinin, Geri Ödəniş Siyasətinin, Abunəlik Şərtlərinin və bu siyasətin hansı versiyasını nə vaxt qəbul etdiyiniz.

**Nə üçün (hüquqi əsas):** hesabınızı yaratmaq və idarə etmək, sifarişlərinizi yerinə yetirmək (müqavilə), xidmətin təhlükəsizliyini
qorumaq və fırıldaqçılığın qarşısını almaq (qanuni maraq), mühasibat uçotunu aparmaq (hüquqi öhdəlik).

## Hədiyyələr və promo kodlar

Hesabla və ya hesabsız hədiyyə götürdükdə e-poçt ünvanınızı, biznesinizin adını, dili, hədiyyəni və onun kodunu,
cihazınız üçün təsadüfi identifikatoru (kukidə və brauzerin lokal yaddaşında saxlanılır) və IP ünvanınızın heşlənmiş
formasını emal edirik. Bunlardan kodu sizə göndərmək, hesabınıza bağlamaq, hədiyyəni təqdim etmək və hər müştəriyə
bir hədiyyə qaydasını qorumaq üçün istifadə edirik (müqavilə və sui-istifadənin qarşısını almaqda qanuni
marağımız). Hər götürülən və istifadə olunan hədiyyə barədə bizə e-poçt gəlir.

Hədiyyə kodlarının son istifadə tarixi olmadığı üçün qeydi, siz əlaqə məlumatlarınızın silinməsini istəyənədək
saxlayırıq. Hesabınızı sildikdə e-poçt ünvanını və biznes adını qeyddən silirik. Eyni hədiyyənin ikinci dəfə
götürülməməsi üçün kodu, onun statusunu və heşlənmiş identifikatorları saxlayırıq.

## Məlumatlarınızı başqa kim alır

- **Komanda üzvləri:** BrightLoop komanda üzvünün təklif etdiyi xidməti sifariş etsəniz, həmin komanda üzvü adınızı, hesab növünüzü və
  həmin sifarişdəki hər şeyi (çat, formalar, fayllar) görür — ödəniş məlumatlarınızı və ya digər sifarişlərinizi görmür.
- **Cloudflare** (hostinq, verilənlər bazası, fayl saxlanması, bot qorunması).
- **Resend** (hesab və sifariş e-poçtlarının göndərilməsi).
- **Have I Been Pwned (Pwned Passwords):** parol təyin edəndə, onun məlum məlumat sızmalarında olub-olmadığını yoxlamaq üçün hash-in yalnız
  ilk 5 simvolunu göndəririk. Parolunuz heç vaxt göndərilmir.
- **Cloudflare DNS:** e-poçt domeninizin məktub qəbul edə bildiyini yoxlayırıq.

Depozit və yekun ödəniş hazırda bank köçürməsi ilə ödənilir və BrightLoop administratoru tərəfindən əl ilə
təsdiqlənir; hələ heç bir kart ödənişi provayderi iştirak etmir. Gələcək versiyada onlayn kart ödənişləri əlavə
olunduqda, həmin provayder bu siyahıya əlavə ediləcək.

Bu provayderlərin bəziləri məlumatları ölkənizdən kənarda, o cümlədən Birləşmiş Ştatlarda, AB Standart Müqavilə Bəndləri kimi müvafiq
təminatlarla emal edir. Hesab və ödəniş səhifələri **heç bir** analitika və ya reklam skripti yükləmir.

## Hesab məlumatlarını nə qədər saxlayırıq

Hesab məlumatlarınızı hesabınızı silənə qədər saxlayırıq. Bunu hesab parametrlərində istənilən vaxt edə bilərsiniz.
Sildikdə profilinizi, mesajlarınızı, formalarınızı və fayllarınızı silir və ya anonimləşdiririk. Vergi və mühasibat qanunvericiliyinin tələb etdiyi
minimum qeydləri (məbləğlər, tarixlər, qaimə nömrələri, ödəniş provayderinin istinadları) beş il (qanun tələb edərsə, daha uzun) saxlayır, sonra silirik.
Silinmiş məlumatlar bazanın ehtiyat/bərpa pəncərəsində qalıcı silinməzdən əvvəl 30 günə qədər qala bilər.

## Göndərdiyimiz e-poçtlar

Hesabınız və sifarişləriniz üçün lazım olan e-poçtlar göndəririk (xoş gəldiniz və istifadə təlimatı, təsdiq, parolun sıfırlanması, sifariş,
ödəniş və abunəlik mesajları, yeni çat mesajları). Razılığınız olmadan marketinq e-poçtları göndərmirik.

## Hüquqlarınız

Məlumatlarınıza baxa, onları düzəltdirə, ixrac edə və ya sildirə, emala etiraz edə və razılıqları istənilən vaxt geri götürə bilərsiniz.
office@brightloop.live ünvanına yazın və ya hesabınızdakı Dəstək bölməsindən istifadə edin. Məlumatların mühafizəsi orqanına da şikayət edə bilərsiniz.
