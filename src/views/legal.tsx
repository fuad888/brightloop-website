/** @jsxImportSource hono/jsx */
// Privacy policy and Impressum. The EN and AZ texts are copied word for word from the
// original privacy.html / impressum.html (legally checked; do not edit them here without
// the owner's approval). DE is a translation of the EN text.
import type { Lang } from "../i18n/strings";

const Mail = () => <a href="mailto:office@brightloop.live">office@brightloop.live</a>;
const Tel = () => <a href="tel:+994504422224">+994 50 442 22 24</a>;

export const PRIVACY_TITLE: Record<Lang, string> = {
  en: "Privacy Policy",
  de: "Datenschutzerklärung",
  az: "Gizlilik siyasəti",
};
export const PRIVACY_DESC: Record<Lang, string> = {
  en: "How BrightLoop handles the information you share through this website.",
  de: "Wie BrightLoop mit den Informationen umgeht, die Sie über diese Website teilen.",
  az: "BrightLoop bu sayt vasitəsilə paylaşdığınız məlumatlarla necə davranır.",
};
export const TERMS_TITLE: Record<Lang, string> = { en: "Terms of Service", de: "Nutzungsbedingungen", az: "İstifadə şərtləri" };
export const TERMS_DESC: Record<Lang, string> = {
  en: "The terms that apply to your BrightLoop customer account and every order placed through it.",
  de: "Die Bedingungen für Ihr BrightLoop-Kundenkonto und jede darüber aufgegebene Bestellung.",
  az: "BrightLoop müştəri hesabınıza və onun vasitəsilə verilən hər sifarişə tətbiq olunan şərtlər.",
};
export const REFUND_TITLE: Record<Lang, string> = { en: "Refund Policy", de: "Rückerstattungsrichtlinie", az: "Geri qaytarma siyasəti" };
export const REFUND_DESC: Record<Lang, string> = {
  en: "When and how you get money back for orders in your BrightLoop account.",
  de: "Wann und wie Sie für Bestellungen in Ihrem BrightLoop-Konto Geld zurückerhalten.",
  az: "BrightLoop hesabınızdakı sifarişlər üçün pulun nə vaxt və necə geri qaytarılması.",
};
export const SUBSCRIPTION_TITLE: Record<Lang, string> = { en: "Subscription Terms", de: "Abonnementbedingungen", az: "Abunəlik şərtləri" };
export const SUBSCRIPTION_DESC: Record<Lang, string> = {
  en: "The extra terms that apply to monthly subscriptions in your BrightLoop account.",
  de: "Die zusätzlichen Bedingungen für monatliche Abonnements in Ihrem BrightLoop-Konto.",
  az: "BrightLoop hesabınızdakı aylıq abunəliklərə tətbiq olunan əlavə şərtlər.",
};
export const IMPRESSUM_TITLE: Record<Lang, string> = {
  en: "Impressum",
  de: "Impressum",
  az: "Hüquqi məlumat",
};
export const IMPRESSUM_DESC: Record<Lang, string> = {
  en: "Legal notice for BrightLoop: who runs this website and how to reach us.",
  de: "Impressum von BrightLoop: wer diese Website betreibt und wie Sie uns erreichen.",
  az: "BrightLoop üçün hüquqi məlumat: bu saytı kim idarə edir və bizimlə necə əlaqə saxlamaq olar.",
};

export function PrivacyBody({ lang, base }: { lang: Lang; base: string }) {
  if (lang === "az") {
    return (
      <>
        <h1>Gizlilik siyasəti</h1>
        <p class="updated">Son yenilənmə: 11 noyabr 2026</p>

        <h2>Biz kimik</h2>
        <p>BrightLoop veb saytlar, AI chatbotlar və biznes avtomatlaşdırması hazırlayır. Gizliliklə bağlı istənilən sual üçün <Mail /> ünvanına və ya WhatsApp-da +994 50 442 22 24 nömrəsinə yazın.</p>

        <h2>Hansı məlumatları və nə üçün toplayırıq</h2>
        <ul>
          <li><strong>Əlaqə formu:</strong> adınız, email ünvanınız, istəsəniz telefon nömrəniz, maraqlandığınız xidmət və mesajınız. Bunlardan yalnız sizə cavab vermək və layihənizi müzakirə etmək üçün istifadə edirik. Mesajınız Cloudflare-dəki verilənlər bazamızda (Cloudflare D1) saxlanılır və onu yalnız komandamız oxuya bilər.</li>
          <li><strong>AI chat köməkçisi:</strong> yazdığınız mesajlar cavab yaratmaq üçün Anthropic şirkətinin Claude API xidmətinə göndərilir. Zəhmət olmasa chatda həssas şəxsi məlumat paylaşmayın.</li>
          <li><strong>Hostinq:</strong> sayt Cloudflare Workers üzərində işləyir. Əlaqə formu mesajları Cloudflare D1-də, saytdakı şəkillər Cloudflare R2-də saxlanılır.</li>
          <li><strong>Analitika və reklam kukiləri:</strong> saytı birinci dəfə açanda kuki razılığı istəyirik. "Qəbul et" seçsəniz, Meta Pixel (Meta/Facebook) və Google Analytics (Google Tag Manager vasitəsilə) ziyarətinizi və əlaqə formu/WhatsApp/iMessage/email düymələrinə kliklərinizi ölçmək üçün aktivləşir; "Rədd et" seçsəniz, heç biri yüklənmir. Seçiminiz brauzerinizdə kuki olaraq saxlanılır və istədiyiniz vaxt brauzer parametrlərindən kukiləri silərək dəyişə bilərsiniz.</li>
          <li><strong>Şriftlər:</strong> Bu sayt Google Fonts-u (Inter, Space Grotesk) birbaşa Google-un serverlərindən yükləyir; şrift yüklənərkən Google sizin IP ünvanınızı alır. Google-un onunla nə etdiyinə nəzarət etmirik; Google-un öz gizlilik siyasətinə baxın.</li>
          <li><strong>Spam qorunması:</strong> əlaqə formu və AI chat insanları botlardan ayırmaq üçün Cloudflare Turnstile istifadə edir. O, brauzerinizin və cihazınızın texniki siqnallarını yoxlayır; bu məlumatları Cloudflare öz gizlilik siyasətinə uyğun emal edir.</li>
          <li><strong>WhatsApp, iMessage, email və Instagram linkləri</strong> həmin xidmətləri açır və onların öz gizlilik siyasətləri tətbiq olunur.</li>
        </ul>

        <h2>Nə etmirik</h2>
        <p>Məlumatlarınızı satmırıq, icazəniz olmadan reklam izləyicilərindən istifadə etmirik və icazəniz olmadan sizi poçt siyahılarına əlavə etmirik.</p>

        <h2>Nə qədər saxlayırıq</h2>
        <p>Müraciətləri sorğunuzu və ondan sonrakı layihəni icra etmək üçün lazım olduğu müddətdə saxlayırıq. İstənilən vaxt mesajlarınızın silinməsini istəyə bilərsiniz.</p>

        <h2>Hüquqlarınız</h2>
        <p>Haqqınızda hansı məlumatı saxladığımızı soruşa, onun düzəldilməsini və ya silinməsini istəyə bilərsiniz. <Mail /> ünvanına yazın.</p>
      </>
    );
  }
  if (lang === "de") {
    return (
      <>
        <h1>Datenschutzerklärung</h1>
        <p class="updated">Zuletzt aktualisiert: 11. November 2026</p>

        <h2>Wer wir sind</h2>
        <p>BrightLoop entwickelt Websites, KI-Chatbots und Geschäftsautomatisierung. Bei Fragen zum Datenschutz erreichen Sie uns unter <Mail /> oder per WhatsApp unter +994 50 442 22 24.</p>

        <h2>Was wir erheben und warum</h2>
        <ul>
          <li><strong>Kontaktformular:</strong> Ihr Name, Ihre E-Mail-Adresse, auf Wunsch Ihre Telefonnummer, die Leistung, für die Sie sich interessieren, und Ihre Nachricht. Wir verwenden diese Angaben nur, um Ihnen zu antworten und Ihr Projekt zu besprechen. Ihre Nachricht wird in unserer Datenbank bei Cloudflare (Cloudflare D1) gespeichert, auf die nur unser Team zugreifen kann.</li>
          <li><strong>KI-Chat-Assistent:</strong> Die Nachrichten, die Sie eingeben, werden an die Claude API von Anthropic gesendet, um Antworten zu erzeugen. Bitte teilen Sie im Chat keine sensiblen personenbezogenen Daten.</li>
          <li><strong>Hosting:</strong> Diese Website läuft auf Cloudflare Workers. Nachrichten aus dem Kontaktformular werden in Cloudflare D1 gespeichert, Bilder der Website in Cloudflare R2.</li>
          <li><strong>Analyse- und Werbe-Cookies:</strong> Beim ersten Besuch bitten wir um Ihre Cookie-Einwilligung. Wählen Sie "Akzeptieren", aktivieren sich Meta Pixel (Meta/Facebook) und Google Analytics (über Google Tag Manager), um Ihren Besuch sowie Klicks auf das Kontaktformular/WhatsApp/iMessage/E-Mail-Buttons zu messen; wählen Sie "Ablehnen", wird keines von beiden geladen. Ihre Wahl wird als Cookie in Ihrem Browser gespeichert und kann jederzeit durch Löschen der Cookies geändert werden.</li>
          <li><strong>Schriftarten:</strong> Diese Website lädt Google Fonts (Inter, Space Grotesk) direkt von den Servern von Google, die beim Laden der Schrift Ihre IP-Adresse erhalten. Wir haben keinen Einfluss darauf, was Google damit tut; siehe die eigene Datenschutzerklärung von Google.</li>
          <li><strong>Spamschutz:</strong> Das Kontaktformular und der KI-Chat nutzen Cloudflare Turnstile, um Menschen von Bots zu unterscheiden. Dabei werden technische Signale Ihres Browsers und Geräts geprüft; Cloudflare verarbeitet diese Daten nach seiner eigenen Datenschutzrichtlinie.</li>
          <li><strong>Links zu WhatsApp, iMessage, E-Mail und Instagram</strong> öffnen diese Dienste; dort gelten deren eigene Datenschutzrichtlinien.</li>
        </ul>

        <h2>Was wir nicht tun</h2>
        <p>Wir verkaufen Ihre Daten nicht, wir verwenden keine Werbe-Tracker ohne Ihre Einwilligung und wir nehmen Sie nicht ohne Ihre Zustimmung in Mailinglisten auf.</p>

        <h2>Wie lange wir Daten speichern</h2>
        <p>Wir bewahren Anfragen so lange auf, wie es für die Bearbeitung Ihrer Anfrage und eines sich daraus ergebenden Projekts nötig ist. Bitten Sie uns jederzeit, Ihre Nachrichten zu löschen, und wir tun es.</p>

        <h2>Ihre Rechte</h2>
        <p>Sie können erfragen, welche Informationen wir über Sie gespeichert haben, und deren Berichtigung oder Löschung verlangen. Schreiben Sie an <Mail />.</p>
      </>
    );
  }
  return (
    <>
      <h1>Privacy Policy</h1>
      <p class="updated">Last updated: 11 November 2026</p>

      <h2>Who we are</h2>
      <p>BrightLoop builds websites, AI chatbots, and business automation. For any privacy question, contact us at <Mail /> or on WhatsApp at +994 50 442 22 24.</p>

      <h2>What we collect and why</h2>
      <ul>
        <li><strong>Contact form:</strong> your name, email, your phone number if you give it, the service you're interested in, and your message. We use them only to reply to you and discuss your project. Your message is stored in our database on Cloudflare (Cloudflare D1), where only our team can read it.</li>
        <li><strong>AI chat assistant:</strong> the messages you type are sent to Anthropic's Claude API to generate replies. Please don't share sensitive personal information in the chat.</li>
        <li><strong>Hosting:</strong> this website runs on Cloudflare Workers. Contact form messages are stored in Cloudflare D1 and images on the site in Cloudflare R2.</li>
        <li><strong>Analytics and advertising cookies:</strong> on your first visit we ask for cookie consent. If you choose "Accept", Meta Pixel (Meta/Facebook) and Google Analytics (via Google Tag Manager) turn on to measure your visit and clicks on the contact form/WhatsApp/iMessage/email buttons; if you choose "Decline", neither one loads. Your choice is stored as a cookie in your browser and you can change it at any time by clearing your cookies.</li>
        <li><strong>Fonts:</strong> this site loads Google Fonts (Inter, Space Grotesk) directly from Google's servers, which receive your IP address when the font loads. We don't control what Google does with it; see Google's own privacy policy.</li>
        <li><strong>Spam protection:</strong> the contact form and the AI chat use Cloudflare Turnstile to tell people from bots. It checks technical signals from your browser and device; Cloudflare processes this data under its own privacy policy.</li>
        <li><strong>WhatsApp, iMessage, email, and Instagram links</strong> open those services, and their own privacy policies apply.</li>
      </ul>

      <h2>What we don't do</h2>
      <p>We don't sell your data, we don't use advertising trackers without your consent, and we don't add you to mailing lists without asking.</p>

      <h2>How long we keep it</h2>
      <p>We keep inquiries for as long as needed to handle your request and any project that follows. Ask us at any time to delete your messages and we will.</p>

      <h2>Your rights</h2>
      <p>You can ask what information we hold about you, ask us to correct it, or ask us to delete it. Write to <Mail />.</p>
    </>
  );
}

export function ImpressumBody({ lang, base }: { lang: Lang; base: string }) {
  const home = `${base}/${lang}`;
  const privacy = `${base}/${lang}/privacy`;
  if (lang === "az") {
    return (
      <>
        <h1>Hüquqi məlumat</h1>
        <p class="updated">Son yenilənmə: 11 noyabr 2026</p>

        <h2>Xidmət göstərən</h2>
        <p>BrightLoop<br />Veb saytlar, AI chatbotlar və biznes avtomatlaşdırması</p>
        <p>Fuad Tanırverdiyev<br />Azərbaycan, Bakı, Binəqədi rayonu, Varovski qəsəbəsi, Sad Park 60<br />VÖEN: 1605499562</p>

        <h2>Əlaqə</h2>
        <p>Email: <Mail /><br />Telefon / WhatsApp: <Tel /><br />Sayt: <a href={home}>brightloop.live</a></p>

        <h2>Məzmuna görə məsuliyyət</h2>
        <p>Saytın məzmununu diqqətlə hazırlayırıq, lakin onun tam, düzgün və aktual olacağına zəmanət vermirik. Saytdakı qiymətlər və xidmət təsvirləri ümumi məlumatdır; layihə yazılı təklif və ya İstifadə şərtlərimizə əsasən müştəri hesabınızdan verilən sifarişlə razılaşdırılır.</p>

        <h2>Linklərə görə məsuliyyət</h2>
        <p>Sayt WhatsApp və Instagram kimi kənar saytlara linklər verir. Onların məzmununa nəzarət etmirik və ona görə məsuliyyət daşımırıq.</p>

        <h2>Müəllif hüquqları</h2>
        <p>Bu saytdakı mətnlər, dizayn və BrightLoop loqosu BrightLoop-a məxsusdur. Onlardan istifadə etməzdən əvvəl bizdən icazə alın.</p>

        <h2>Gizlilik</h2>
        <p>Məlumatlarınızla necə davrandığımız <a href={privacy}>gizlilik siyasətimizdə</a> izah olunub.</p>
      </>
    );
  }
  if (lang === "de") {
    return (
      <>
        <h1>Impressum</h1>
        <p class="updated">Rechtliche Hinweise · Zuletzt aktualisiert: 11. November 2026</p>

        <h2>Anbieter</h2>
        <p>BrightLoop<br />Websites, KI-Chatbots und Geschäftsautomatisierung</p>
        <p>Fuad Tanırverdiyev<br />Azərbaycan, Bakı, Binəqədi rayonu, Varovski qəsəbəsi, Sad Park 60<br />Steuernummer (VÖEN): 1605499562</p>

        <h2>Kontakt</h2>
        <p>E-Mail: <Mail /><br />Telefon / WhatsApp: <Tel /><br />Website: <a href={home}>brightloop.live</a></p>

        <h2>Haftung für Inhalte</h2>
        <p>Wir erstellen die Inhalte dieser Website mit Sorgfalt, können aber nicht garantieren, dass sie vollständig, richtig und aktuell sind. Preise und Leistungsbeschreibungen auf dieser Website sind allgemeine Informationen; ein Projekt wird mit einem schriftlichen Angebot oder durch eine über Ihr Kundenkonto aufgegebene Bestellung gemäß unseren Nutzungsbedingungen vereinbart.</p>

        <h2>Haftung für Links</h2>
        <p>Diese Website verlinkt auf externe Seiten wie WhatsApp und Instagram. Auf deren Inhalte haben wir keinen Einfluss und sind dafür nicht verantwortlich.</p>

        <h2>Urheberrecht</h2>
        <p>Die Texte, das Design und das BrightLoop-Logo auf dieser Website gehören BrightLoop. Bitte fragen Sie uns, bevor Sie sie weiterverwenden.</p>

        <h2>Datenschutz</h2>
        <p>Wie wir mit Ihren Daten umgehen, beschreibt unsere <a href={privacy}>Datenschutzerklärung</a>.</p>
      </>
    );
  }
  return (
    <>
      <h1>Impressum</h1>
      <p class="updated">Legal notice · Last updated: 11 November 2026</p>

      <h2>Provider</h2>
      <p>BrightLoop<br />Websites, AI chatbots, and business automation</p>
      <p>Fuad Tanırverdiyev<br />Azərbaycan, Bakı, Binəqədi rayonu, Varovski qəsəbəsi, Sad Park 60<br />Tax ID (VÖEN): 1605499562</p>

      <h2>Contact</h2>
      <p>Email: <Mail /><br />Phone / WhatsApp: <Tel /><br />Website: <a href={home}>brightloop.live</a></p>

      <h2>Liability for content</h2>
      <p>We prepare the content of this website with care, but we can't guarantee that it is complete, correct, or up to date. Prices and service details on this site are general information; a project is agreed in a written offer or by an order placed in your customer account under our Terms of Service.</p>

      <h2>Liability for links</h2>
      <p>This website links to external sites such as WhatsApp and Instagram. We have no control over their content and are not responsible for it.</p>

      <h2>Copyright</h2>
      <p>The texts, design, and BrightLoop logo on this website belong to BrightLoop. Please ask us before reusing them.</p>

      <h2>Privacy</h2>
      <p>How we handle your data is described in our <a href={privacy}>privacy policy</a>.</p>
    </>
  );
}
