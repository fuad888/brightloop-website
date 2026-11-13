# BrightLoop — Site-wide single-accent color spec (owner-approved, 2026-11-13)

## Scope and hard rules
- **Owner decision:** roll out the single-accent-cyan direction across the ENTIRE site now (not just the pricing test), since the site has been live only 1 day with zero Instagram posts yet — cheapest possible moment to change.
- **NO text changes anywhere.** Every heading, label, feature line, CTA string, button text stays exactly as currently live. This is a color/styling-only change.
- **Logo mark stays untouched** — its purple→cyan gradient is a deliberate "signature" detail and is explicitly EXCLUDED from this change. Do not touch the logo file, favicon-if-derived-from-logo, or any logo lockup.
- Replace every OTHER use of the two-color purple→cyan gradient (buttons, borders, hero graphics, OG image, hover/focus states, dividers, icon accents, etc.) with the single dominant accent below.

## Base brand tokens (unchanged, from brand kit `bk_6WM0ZDD0R899X9CKY9XQHN7JA3`)
| Token | Hex | Usage |
|---|---|---|
| Background / Primary Dark | `#0B1120` | page background — unchanged |
| Text Light | `#F8FAFC` | primary text/headings — unchanged |
| Old Accent Purple (RETIRE from UI) | `#7C3AED` | previously one gradient stop — remove from all UI elements except the logo mark itself |
| Accent Cyan (NEW single accent) | `#22D3EE` | becomes the ONE accent color site-wide |

## New single-accent cyan scale (Tailwind cyan-matched, for states)
| Role | Hex | Notes |
|---|---|---|
| Base accent (default state: links, outlined buttons, borders, icons, badges) | `#22D3EE` | this is the brand kit's existing cyan — no new color introduced |
| Hover (solid filled buttons/CTAs darken on hover) | `#06B6D4` | ~1 step darker |
| Active / pressed | `#0891B2` | ~2 steps darker |
| Hover (text links / outline-button hover text, lighten) | `#67E8F9` | lighter tint, for hover on text-only links where darkening would reduce contrast on dark bg |
| Subtle tint (hover background wash on dark cards, e.g. nav item hover bg) | `#22D3EE` at 10–12% opacity (e.g. `rgba(34,211,238,0.12)`) | replaces any previous gradient-tint hover background |
| Disabled / muted accent | `#22D3EE` at 35% opacity | for disabled CTAs that previously used a muted gradient |
| Focus ring | `#22D3EE` solid, 2px, with standard offset | replaces any gradient or purple focus ring |

## Where to apply (replace gradient → solid cyan)
1. **Primary CTA buttons** (e.g. "Start a Project", "Get Started", "Talk to Us") — solid fill `#22D3EE`, text `#0B1120` (dark-on-cyan for contrast), hover `#06B6D4`.
2. **Outline/secondary CTA buttons** — border `#22D3EE`, text `#22D3EE`, hover fill `rgba(34,211,238,0.12)` background + text brightens to `#67E8F9` (or inverts to solid fill, website-builder's existing hover pattern — just swap the color, keep the interaction pattern).
3. **Pricing "Most Popular" / highlighted-plan border and badge** — solid `#22D3EE` border (already matches the approved pricing mockup).
4. **Links in body copy** — `#22D3EE` default, `#67E8F9` hover/visited-equivalent.
5. **Hero/section decorative gradients, dividers, underline accents, icon strokes** that currently use purple→cyan — replace with solid `#22D3EE` (or a very subtle single-hue cyan-to-transparent fade if a soft glow effect is needed — single hue only, no purple stop).
6. **Focus/active states, form input focus borders, checkbox/radio accents** — `#22D3EE`.
7. **OG image / social share image** — redesign to drop the two-color gradient background/accent treatment in favor of solid-cyan accent on the dark navy base (same visual language as the approved pricing/concept mockups). Logo mark inside the OG image keeps its own gradient as-is.
8. **Favicon** — leave untouched (it is the logo mark).
9. Any chart/graph accent colors, loading spinners, progress bars, badges/pills elsewhere in the app that currently pull from the purple accent — swap to the cyan scale above.

## Explicitly excluded (do not touch)
- The BrightLoop logo mark/lockup/wordmark gradient (purple→cyan) — stays exactly as-is everywhere it appears (nav, footer, favicon if logo-derived).
- All text content, copy, labels — zero changes.

## Reference mockups already approved by owner (visual direction proof)
- Instagram avatar redesign (clean single-accent treatment on the mark's ring)
- Single-accent concept post mockup
- Pricing-section mockup (`cvs_5ZQB8ACDJN9KC8TRP81PKR97QA`) — this is the closest real reference for how the cyan accent should look against the dark navy cards, now with correct real site copy.

## Handoff
This spec is for **website-builder** (`local_7daa9116-d8ce-4313-a3db-f5380c6840f5`) to implement across the live codebase (CSS variables / Tailwind config / component styles / OG image asset), applying the rules above to every current purple-cyan gradient instance except the logo.
