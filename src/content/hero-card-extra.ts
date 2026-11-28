// Hand-tuned marketing copy for the homepage hero's decorative floating cards (see Hero() in
// views/sections.tsx), keyed by service slug (migrations/0002_seed.sql) — punchier than the
// service's own DB summary. A service without an entry here (e.g. a team member's own service)
// falls back to its own icon/title/summary in Hero(), so the hero stays generic: every active
// service gets a card at equal visual weight, not just BrightLoop's own three.
import type { Lang } from "../i18n/strings";

export const HERO_CARD_EXTRA: Record<string, { title: Record<Lang, string>; desc: Record<Lang, string> }> = {
  "web-development": {
    title: { en: "🌐 Web Development", de: "🌐 Webentwicklung", az: "🌐 Veb saytlar" },
    desc: {
      en: "Fast, SEO-ready sites built to convert",
      de: "Schnelle, SEO-fertige Websites, die verkaufen",
      az: "Sürətli, SEO-ya hazır, müştəri gətirən saytlar",
    },
  },
  "ai-chatbots": {
    title: { en: "🤖 AI Chatbots", de: "🤖 KI-Chatbots", az: "🤖 AI chatbotlar" },
    desc: {
      en: "24/7 support & sales, any language",
      de: "Support & Vertrieb rund um die Uhr, in jeder Sprache",
      az: "24/7 dəstək və satış, istənilən dildə",
    },
  },
  automation: {
    title: { en: "⚙️ Automation", de: "⚙️ Automatisierung", az: "⚙️ Avtomatlaşdırma" },
    desc: {
      en: "Workflows that run themselves",
      de: "Abläufe, die von selbst laufen",
      az: "Özü-özünə işləyən proseslər",
    },
  },
};
