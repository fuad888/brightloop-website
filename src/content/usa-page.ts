// /en/usa — a market-targeting landing page, English only (no DE/AZ alternates: see the `alternates:
// false` on its route and the lack of a hreflang cluster in the sitemap). Same pattern as /en/uk
// (src/content/uk-page.ts), built per the SEO Manager's GSC-data recommendation (2026-12-23: USA is
// the only non-AZ country with a real impression signal). Facts only: no client claims, no invented
// numbers. Unlike the UK page, this one does NOT claim a working-day overlap — Azerbaijan is 9-12
// hours ahead of US time zones depending on DST, which is a real gap, not an overlap, so the "how we
// work" copy is framed around async communication instead.
export const USA_PAGE = {
  metaTitle: "Websites & AI Chatbots for US Small Businesses",
  metaDescription:
    "Fixed-price websites and AI chatbots for US small businesses. Written quote first, live in 1-2 weeks, you own the code and domain. Prices in USD.",
  hero: {
    h1: "Websites and AI chatbots for US small businesses",
    sub: "A fast website, a chatbot that answers your customers' questions around the clock, and automation for the repetitive work. One fixed price, quoted in writing before we start.",
    button: "Get a fixed quote",
    note: "Prices in US dollars. We reply within 24 hours.",
  },
  why: {
    title: "Why BrightLoop for US small businesses",
    items: [
      { lead: "A fixed price, in writing.", text: "Websites start from $450, a standalone AI chatbot is a $230 one-time setup, and a full multi-page site with a chatbot and core automations is $1,350. No hourly billing, no surprise invoices." },
      { lead: "Live in weeks, not months.", text: "Most websites launch in 1-2 weeks. Chatbots and automations usually take 1-3 weeks." },
      { lead: "You own it.", text: "After the final payment, the site, its code, the domain and all content belong to you." },
      { lead: "One person to talk to.", text: "You deal with the person building your project, not an account manager." },
      { lead: "A chatbot that answers from your own information.", text: "It uses your prices, menu or FAQ, collects enquiries and bookings, and hands over to you when a real person is needed." },
    ],
  },
  remote: {
    title: "How we work across the time difference",
    text: "We are a small remote team based in Azerbaijan, several hours ahead of US time zones. We work asynchronously by email and WhatsApp, keep every decision and update in writing, and schedule video calls at times that work for you. Every project is split into two payments: at least 50% to start and the rest on delivery.",
  },
  who: {
    title: "Who it suits",
    text: "Local shops, food businesses, trades and service businesses that want a clear website and fewer missed enquiries, without a six-month agency project.",
  },
  faq: [
    { q: "What currency do you charge in?", a: "US dollars. The price on your quote is the price you pay." },
    { q: "What about the time difference?", a: "We're several hours ahead of US time zones. We work asynchronously by email and WhatsApp, keep updates in writing, and schedule video calls at times that work for you." },
    { q: "Are there any extra costs?", a: "Usually small ones: a domain (about $10-20 a year) and hosting, which is free or low-cost for most sites. A chatbot also has a usage fee based on message volume, which we estimate with you before we start. Monthly care for it is optional, from $49/month." },
    { q: "Who owns the website?", a: "You do, after the final payment." },
    { q: "How do payments work?", a: "You pay at least 50% to start and the rest on delivery." },
  ],
  cta: {
    heading: "Tell us what you need",
    text: "Share a few details about your business and we will reply within 24 hours. You get a written fixed-price quote before work starts.",
    button: "Get a fixed quote",
  },
};
