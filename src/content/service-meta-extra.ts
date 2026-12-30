// Per-service SEO title + meta description override for /services/:slug — static copy, like
// content/services-extra.ts, keyed by the service slug. Used when the generic
// "{title} — {owner name}" / raw summary isn't SEO-optimized enough on its own (built from the SEO
// manager's keyword research, written by the copywriter).
import type { Lang } from "../i18n/strings";

/** English H1 and <title> where they differ from the service's name in the admin panel (which stays in menus and cards). */
export const SERVICE_EN_HEADING: Record<string, string> = {
  "web-development": "Small Business Website Design, Built From Scratch",
};

export const SERVICE_META_EXTRA: Record<string, { title: Record<Lang, string>; description: Record<Lang, string> }> = {
  naminahuseynli: {
    title: {
      en: "Remote Interior Designer: Plans & 3D Visualization",
      // Neutral form, matching her own DE body text (which doesn't state a gender) rather than the
      // feminine "Interior Designerin" — confirm with Namina before switching either way.
      de: "Interior Design remote: Pläne & 3D-Visualisierung",
      az: "Məsafədən interyer dizayner: planlar və 3D vizuallaşdırma",
    },
    description: {
      en: "Remote interior design for homes and catering venues: plans, photorealistic 3D visualization, materials and colors. From $3 per m². By Namina Huseynli.",
      de: "Interior Design remote für Wohnräume und Gastronomiebetriebe: Pläne, fotorealistische 3D-Visualisierung, Materialien und Farben. Ab 3 $ pro m². Von Namina Huseynli.",
      az: "Yaşayış məkanları və iaşə obyektləri üçün məsafədən interyer dizayn: planlar, fotorealist 3D vizuallaşdırma, material və rənglər. 1 m² üçün $3-dan. Namina Huseynli.",
    },
  },
};
