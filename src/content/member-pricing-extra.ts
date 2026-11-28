// Per-member heading + intro line for their own pricing section on /pricing — static copy, like
// content/services-extra.ts and content/pricing-extra.ts, keyed by the member's service slug (not
// admin-editable). Add an entry here when a team member's own pricing section needs one; until
// then PricingPage falls back to a generic heading built from their service/owner name.
import type { Lang } from "../i18n/strings";

export const MEMBER_PRICING_EXTRA: Record<string, { heading: Record<Lang, string>; intro: Record<Lang, string> }> = {
  naminahuseynli: {
    heading: {
      en: "Interior design by Namina Huseynli",
      de: "Interior Design von Namina Huseynli",
      az: "Namina Huseynli-dən interyer dizayn",
    },
    intro: {
      en: "Priced per m² in USD. Contact Namina before ordering to talk through your project.",
      de: "Preis pro m² in USD. Sprechen Sie Ihr Projekt vor der Bestellung mit Namina durch.",
      az: "Qiymət 1 m² üçün, USD ilə. Sifarişdən əvvəl layihəniz barədə Namina ilə danışın.",
    },
  },
};
