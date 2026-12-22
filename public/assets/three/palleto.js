// Palleto, BrightLoop's own product, as two planets in the existing "space" story:
//  - hero: a small planet on its own tilted orbit around the loop; fades out with the solid ring when the
//    camera flies through it.
//  - footer: a bigger ringed planet that appears with the galaxy at the very end of the page.
// Each planet is a real link (click/tap -> palleto.guru), and one HTML <a> (#palletoPlanet, rendered by the
// server only while PRODUCTS_LIVE is on) is its label: it follows whichever planet is showing, is always a
// keyboard-focusable link, and doubles as the static fallback when 3D is off (CSS places it in the page flow).
// Without that element nothing here is created, so a site with PRODUCTS_LIVE off pays nothing.
import * as THREE from './vendor/three.module.min.js';
import { clamp } from './shared.js';

const AMBER = 0xF5A300; // Palleto's signature colour (owner-approved)

// Pallet-board look: horizontal slats with thin gaps, amber.
function palletTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#F5A300'; g.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 16) {
    g.fillStyle = 'rgba(120,70,0,0.55)'; g.fillRect(0, y, 256, 3);
    g.fillStyle = 'rgba(255,220,140,0.18)'; g.fillRect(0, y + 3, 256, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function planetMaterial(map) {
  return new THREE.MeshStandardMaterial({
    map, roughness: 0.6, metalness: 0.05, emissive: AMBER, emissiveIntensity: 0.14, transparent: true, opacity: 0,
  });
}

export function createPalleto(scene, lite) {
  const linkEl = document.getElementById('palletoPlanet');
  if (!linkEl) return null;
  const map = palletTexture();
  const seg = lite ? [28, 18] : [48, 32];

  // hero planet on a tilted orbit (radius ~0.3, orbit r ~3.75)
  const orbit = new THREE.Group();
  orbit.rotation.set(1.32, 0, 0.22);
  const pivot = new THREE.Group();
  orbit.add(pivot);
  const hero = new THREE.Mesh(new THREE.SphereGeometry(0.3, seg[0], seg[1]), planetMaterial(map));
  hero.position.x = 3.75;
  pivot.add(hero);
  orbit.visible = false;
  scene.add(orbit);

  // footer planet: bigger, with a ring
  const foot = new THREE.Group();
  foot.position.set(3.4, 0.5, -3);
  foot.rotation.z = 0.28;
  const footBody = new THREE.Mesh(new THREE.SphereGeometry(0.85, seg[0], seg[1]), planetMaterial(map));
  foot.add(footBody);
  const ringMat = new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.7, 64), ringMat);
  ring.rotation.x = Math.PI / 2.3;
  foot.add(ring);
  foot.visible = false;
  scene.add(foot);

  const h = { linkEl, href: linkEl.href, orbit, pivot, hero, foot, footBody, ringMat, angle: 0.6, heroScale: 1, hover: null, over: false, lite };
  linkEl.addEventListener('pointerenter', () => { h.over = true; });
  linkEl.addEventListener('pointerleave', () => { h.over = false; });
  return h;
}

// canvas click/tap -> open Palleto if the pointer is on a visible planet (drag-spins are ignored)
export function bindPalletoClick(h, canvas, raycaster, camera) {
  if (!h) return;
  let downX = 0, downY = 0;
  const p = new THREE.Vector2();
  canvas.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; });
  canvas.addEventListener('click', (e) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
    p.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(p, camera);
    if (pick(h, raycaster)) { if (h.linkEl.target === '_blank') window.open(h.href, '_blank', 'noopener'); else location.href = h.href; }
  });
}

function pick(h, raycaster) {
  const targets = [];
  if (h.orbit.visible && h.hero.material.opacity > 0.3) targets.push(h.hero);
  if (h.foot.visible && h.footBody.material.opacity > 0.3) targets.push(h.footBody);
  return raycaster.intersectObjects(targets, false)[0] || null;
}

const _v = new THREE.Vector3();

export function updatePalleto(h, state, raycaster, ndc) {
  if (!h) return;
  const { camera, pf, heroFrac, dt } = state;
  const inHero = pf <= heroFrac;

  // hover (pointer devices only; on touch the label is simply always visible)
  raycaster.setFromCamera(ndc, camera);
  const hit = pick(h, raycaster);
  const hoverHero = hit && hit.object === h.hero;
  const hoverFoot = hit && hit.object === h.footBody;

  // hero planet: fades with the solid ring, grows and slows on hover
  const heroA = state.solidOpacity;
  h.hero.material.opacity = heroA;
  h.orbit.visible = heroA > 0.01;
  h.heroScale += ((hoverHero ? 1.25 : 1) - h.heroScale) * 0.15;
  h.hero.scale.setScalar(h.heroScale);
  h.angle += dt * (hoverHero || h.over ? 0.05 : 0.22);
  h.pivot.rotation.z = h.angle;
  h.hero.rotation.y += dt * 0.4;

  // footer planet appears with the galaxy
  const galaxy = !inHero && state.blended ? state.blended.galaxy : 0;
  const footA = clamp((galaxy - 0.4) / 0.5, 0, 1);
  h.foot.position.x = Math.min(3.4, 2.0 * camera.aspect); // stay inside narrow (phone) frames
  h.foot.visible = footA > 0.01;
  h.footBody.material.opacity = footA;
  h.ringMat.opacity = footA * 0.85;
  h.footBody.rotation.y += dt * 0.15;

  // label: follows whichever planet is showing
  const useFoot = footA > 0.5;
  const active = useFoot ? h.footBody : heroA > 0.5 ? h.hero : null;
  if (active) {
    active.getWorldPosition(_v).project(camera);
    // keep the whole label on screen (it is centred on the planet, which can sit near an edge)
    const half = h.linkEl.offsetWidth / 2 + 8;
    const x = clamp((_v.x * 0.5 + 0.5) * innerWidth, half, Math.max(half, innerWidth - half));
    const y = (-_v.y * 0.5 + 0.5) * innerHeight + (useFoot ? 96 : 34);
    h.linkEl.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translateX(-50%)`;
  }
  const shown = Boolean(active) && (h.lite || hoverHero || hoverFoot || h.over || document.activeElement === h.linkEl);
  h.linkEl.classList.toggle('is-shown', shown);
}
