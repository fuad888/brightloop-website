# Customer Module — müştəri təcrübəsi riskləri

_2026-12-02 · `docs/customer-module-plan.md` əlavəsi_

| # | Prioritet | Problem | Həll | Sahibin qərarı |
| --- | --- | --- | --- | --- |
| 1 | 🔴 | İki satıcılı səbətdə iki ayrı ödəniş | Checkout-da bir ödəniş (depozitlərin cəmi), sistem daxildə satıcılara bölür | ✅ Bir ödəniş, daxildə bölünür |
| 2 | 🔴 | Xarici kartların qəbulu bilinmir; ödəniş səhifəsində DE dili yoxdur | Payriff-dən təsdiq; “yox” olarsa xarici kartlar üçün ikinci provayder | Payriff sualları dəqiqləşdirilir |
| 3 | 🔴 | Qiymət USD-də, ödəniş AZN-də — çaşqınlıq | Payriff-dən USD; olmasa checkout-da AZN məbləği və məzənnə aydın göstərilir | Payriff sualları dəqiqləşdirilir |
| 4 | 🔴 | Ödənişdən sonra status gecikir, təkrar ödəniş riski | “Ödəniş yoxlanılır” statusu, avtomatik yenilənmə, ikinci ödənişin bloku | ✅ + loading ekranı: arxa fon blur, loqonun ağ parlaq nöqtəsi dairə boyunca dövr edir |
| 5 | 🔴 | Şirkətlər üçün e-qaimə yoxdur | Şirkət adı və VÖEN ilə hesab-faktura; e-qaimə prosesi mühasiblə razılaşdırılır | ✅ Ödəniş təsdiqi qaiməsi Resend ilə avtomatik e-poçtla; rəsmi e-qaimə istəyə görə əl ilə |
| 6 | 🟠 | Qeydiyyat çox addımlıdır | Canlı şifrə checklist-i; səbət gözləyir; təsdiq üçün 6 rəqəmli kod alternativi | ✅ Səbət saxlanılır + 6 rəqəmli kod |
| 7 | 🟠 | Təsdiq e-poçtu spam-a düşür | “Spam-ı yoxlayın” mesajı, “yenidən göndər” düyməsi, ilk həftələrdə çatdırılmanın izlənməsi | ✅ “Spam-ı yoxlayın” saytdakı ekranda (e-poçtun içində yox) |
| 8 | 🟠 | 25 MB-dan böyük video göndərmək olmur | Forma və çatda link sahəsi (Drive, WeTransfer), aydın limit mesajı | ✅ 25 MB kifayətdir, link sahəsi yoxdur |
| 9 | 🟠 | Sessiya bitəndə forma cavabları itir | Formaların avtomatik qaralama kimi saxlanması | ✅ |
| 10 | 🟠 | Depozitdən əvvəl danışmaq istəyən müştəri | Pricing-də “Əvvəlcə pulsuz danışaq” seçimi (əlaqə formu / WhatsApp) | ✅ Dəyişiklik yoxdur: hesabsız — saytın əlaqə formu; hesabda — layihə çatı və Support ticket |
| 11 | 🟡 | 2FA cihazı və bərpa kodları itəndə hesaba giriş yoxdur | Support vasitəsilə şəxsiyyət yoxlaması ilə 2FA sıfırlanması (yalnız superadmin, audit) | ✅ |
| 12 | 🟡 | Şirkətdə bir login bir neçə nəfər arasında paylaşılır | İlk versiyada qəbul edilir; növbəti versiyada “komanda üzvü dəvət et” | ✅ Hələlik bir hesab = bir istifadəçi |
| 13 | 🟡 | Yeni mesajdan xəbərsiz qalma | E-poçt bildirişində WhatsApp linki; sonrakı versiyada WhatsApp bildirişi | ✅ WhatsApp yox; gələcəkdə tətbiq (PWA/app) ilə push bildiriş |
| 14 | 🟡 | Tarixlərin saat qurşağı fərqi | Tarixlər müştərinin brauzer saat qurşağında göstərilir | ✅ |

**Payriff-ə əlavə sual:** xarici Visa/Mastercard qəbul olunurmu (#2).
