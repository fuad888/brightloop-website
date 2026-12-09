// Scroll -> scene "mood" at each real homepage section: camera distance/angle, bloom, fog, the
// swarm's orbit speed and which of the four shapes it has settled into, and (at the very end) how
// much the galaxy has opened up. One waypoint per section so the swarm's shape always reflects
// where you actually are on the page. computeTimeline() reads the DOM every frame (cheap — layout
// is already up to date by then) so it stays correct across resizes with no extra wiring.
import { clamp, easeInOut } from './shared.js';
import * as THREE from './vendor/three.module.min.js';

function sectionFrac(el, totalPx, floor) {
  if (!el) return floor;
  const centerPx = el.offsetTop + el.offsetHeight / 2 - innerHeight / 2;
  return clamp(centerPx / totalPx, floor, 1);
}

export function computeTimeline(sections, heroSection, basePos, THROUGH_Z) {
  const { bandEl, metricsEl, servicesEl, industriesEl, whyEl, processEl, pricingEl, differentEl, faqEl, contactEl, footerEl } = sections;
  const totalPx = Math.max(document.documentElement.scrollHeight - innerHeight, 1);
  const heroPx = Math.max(heroSection.offsetHeight - innerHeight, 1);
  const heroFrac = clamp(heroPx / totalPx, 0.05, 0.95);

  const raw = [
    { frac: heroFrac, pos: [0, basePos.y, THROUGH_Z], bloom: 0.95, exposure: 1.05, fog: 0.028, speed: 1, shape: 0, galaxy: 0 },
    { frac: sectionFrac(bandEl, totalPx, heroFrac), pos: [2.6, 1.8, 8], bloom: 0.55, exposure: 0.85, fog: 0.05, speed: 1.1, shape: 0.5, galaxy: 0 },
    { frac: sectionFrac(metricsEl, totalPx, heroFrac), pos: [-2.2, 0.4, 11], bloom: 0.45, exposure: 0.78, fog: 0.055, speed: 1, shape: 1.0, galaxy: 0 },
    { frac: sectionFrac(servicesEl, totalPx, heroFrac), pos: [2.0, -1.0, 15], bloom: 0.4, exposure: 0.7, fog: 0.06, speed: 1.3, shape: 1.8, galaxy: 0 },
    { frac: sectionFrac(industriesEl, totalPx, heroFrac), pos: [-2.4, 0.8, 18], bloom: 0.5, exposure: 0.75, fog: 0.06, speed: 1, shape: 2.1, galaxy: 0 },
    { frac: sectionFrac(whyEl, totalPx, heroFrac), pos: [1.8, -0.6, 20], bloom: 0.42, exposure: 0.72, fog: 0.065, speed: 1.1, shape: 2.4, galaxy: 0 },
    { frac: sectionFrac(processEl, totalPx, heroFrac), pos: [-1.6, 1.4, 22], bloom: 0.38, exposure: 0.68, fog: 0.065, speed: 1, shape: 2.6, galaxy: 0 },
    { frac: sectionFrac(pricingEl, totalPx, heroFrac), pos: [-2.6, 1.6, 25], bloom: 0.32, exposure: 0.58, fog: 0.075, speed: 1, shape: 3.0, galaxy: 0 },
    { frac: sectionFrac(differentEl, totalPx, heroFrac), pos: [2.2, -1.2, 21], bloom: 0.5, exposure: 0.8, fog: 0.06, speed: 1.4, shape: 3.4, galaxy: 0 },
    { frac: sectionFrac(faqEl, totalPx, heroFrac), pos: [-1.8, 0.6, 16], bloom: 0.45, exposure: 0.76, fog: 0.05, speed: 1, shape: 3.7, galaxy: 0 },
    // contact and footer both sit close enough to the bottom of the page that there isn't enough
    // scroll room left to ever center them in the viewport — sectionFrac saturates to 1 for both,
    // which would collide. Cap contact below 1 and reserve exactly 1 (scroll's own true end) for
    // the footer, the one waypoint that must always be reachable.
    { frac: Math.min(sectionFrac(contactEl, totalPx, heroFrac), 0.95), pos: [0, 0.9, 5.2], bloom: 1.1, exposure: 1.0, fog: 0.024, speed: 1.7, shape: 3.95, galaxy: 0 },
    // the finale: the swarm has closed the loop back into a torus, and the sky behind it opens up
    // into the galaxy it was always quietly becoming — camera eases back and the view calms down.
    { frac: 1, pos: [0, 1.3, 7.2], bloom: 0.6, exposure: 0.88, fog: 0.016, speed: 0.7, shape: 4, galaxy: 1 },
  ];
  for (let i = 1; i < raw.length - 1; i++) raw[i].frac = Math.max(raw[i].frac, raw[i - 1].frac + 0.001);
  raw[raw.length - 1].frac = Math.max(raw[raw.length - 1].frac, raw[raw.length - 2].frac + 0.001);
  return { heroFrac, points: raw };
}

export function blendTimeline(points, frac) {
  let i = 0;
  while (i < points.length - 1 && frac > points[i + 1].frac) i++;
  const a = points[i], b = points[Math.min(i + 1, points.length - 1)];
  const span = Math.max(b.frac - a.frac, 1e-4);
  const t = easeInOut(clamp((frac - a.frac) / span, 0, 1));
  const lerp = THREE.MathUtils.lerp;
  return {
    pos: [lerp(a.pos[0], b.pos[0], t), lerp(a.pos[1], b.pos[1], t), lerp(a.pos[2], b.pos[2], t)],
    bloomStrength: lerp(a.bloom, b.bloom, t),
    exposure: lerp(a.exposure, b.exposure, t),
    fog: lerp(a.fog, b.fog, t),
    speed: lerp(a.speed, b.speed, t),
    shape: lerp(a.shape, b.shape, t),
    galaxy: lerp(a.galaxy, b.galaxy, t),
  };
}
