# Personal project card + details modal — design spec

From Design Research, 2026-11-13. Moda mockup: `cvs_0EZNGAEHZ38EBB3A8QC52K92FG`. This spec changes colors and styling only; all text comes from the project data and page copy.

## Card (About/Founder page, personal projects)
- Background `#111827`, border 1px `#1E293B`, radius 16px, padding 20px.
- Image on top: radius 10px, background `#0B1120`, border 1px `#1E293B`, aspect ratio 400:190.
- Below the image: the project name in Space Grotesk 700, 28px, `#F8FAFC`.
- Below the name: a "Details" pill button. Radius full, 44px high, 1.5px border `#22D3EE`, text `#22D3EE`.
- Hover:
  - card border becomes 2px `#22D3EE`;
  - the Details button gets a solid `#22D3EE` fill with `#0B1120` text, and `#06B6D4` on hover.

## Modal
- Overlay `rgba(0,0,0,0.6)`.
- Modal: max-width 920px, background `#111827`, border 2px `#22D3EE`, radius 20px, max-height about 90vh.
- Fixed header:
  - title in Space Grotesk 700, 34px;
  - round X button (44px, border `#22D3EE`);
  - a 1px `#1E293B` divider below it.
- Content area (image + text): Inter 20px, `#94A3B8`, line-height 1.6.
  - It scrolls INSIDE the modal with `overflow-y: auto`; the page itself does not scroll.
  - Scrollbar: track `#1E293B`, thumb `#22D3EE`, 8px wide, radius full.
- Closing: X button, Esc key, or a click on the overlay. Focus ring `#22D3EE`.
- At 375px width: the modal is full width with a 16px side margin.
- Accessibility:
  - `role="dialog"` with `aria-modal` and a label;
  - focus trap while open;
  - focus returns to the Details button on close;
  - body scroll is locked while open.
- CSP: no inline JS; the script lives in `public/assets`.
