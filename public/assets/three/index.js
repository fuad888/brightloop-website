// BrightLoop homepage — 3D background layer. Orchestration only: renderer/scene/camera setup,
// lighting, post-processing, pointer and scroll wiring, and the frame loop that calls each scene
// object's own update() in order. Every object's own geometry, material and per-frame behavior
// lives in its own file alongside this one. Purely decorative: it sits behind the page's real
// content (hero copy, cards, CTAs) and never changes what that content says or does.
import * as THREE from './vendor/three.module.min.js';
import { EffectComposer } from './vendor/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/examples/jsm/postprocessing/OutputPass.js';

import { clamp, easeInOut, BASE_TILT_X, BASE_TILT_Z } from './shared.js';
import { buildEnvironment } from './environment.js';
import { createStarfield } from './starfield.js';
import { createTorus, updateTorusVisuals, updateTravelLight } from './torus.js';
import { createParticles, updateParticlesVisuals, updateCometLight } from './particles.js';
import { createGalaxy, updateGalaxy } from './galaxy.js';
import { createSatellites, updateSatellites } from './satellites.js';
import { createPricingPod, updatePricingPod } from './pricingPod.js';
import { createLaunchShip, updateLaunchShip } from './launchShip.js';
import { computeTimeline, blendTimeline } from './timeline.js';
import { createPalleto, bindPalletoClick, updatePalleto } from './palleto.js';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
// 'lite' = phones (see loaderBootstrap.js): same scene, a fraction of the load.
const LITE = window.__3dMode === 'lite';

const canvas = document.getElementById('gl');
if (!canvas) {
  // the home route didn't render the 3D markup (flag off, or this script loaded somewhere it
  // shouldn't have) — do nothing rather than throw.
  window.__ready = true;
} else {
  run();
}

function run() {
const heroSection = document.querySelector('.hero');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
let pixelRatio = LITE ? 1 : Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight, false);

const scene = new THREE.Scene();
scene.background = null;
scene.fog = new THREE.FogExp2(0x070b14, 0.028);
scene.environment = buildEnvironment(renderer);

const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 100);
const BASE_Z = 9.4, THROUGH_Z = -3.6;
const basePos = new THREE.Vector3(0, 0.9, BASE_Z);
camera.position.copy(basePos);
camera.lookAt(0, 0, 0);

// ---------------------------------------------------------------- lighting
scene.add(new THREE.AmbientLight(0x3a4668, 0.5));
const key = new THREE.DirectionalLight(0x9fc4ff, 1.1);
key.position.set(4, 5, 6);
scene.add(key);
const rim = new THREE.DirectionalLight(0x8b7cff, 0.6);
rim.position.set(-5, -2, -4);
scene.add(rim);

// ---------------------------------------------------------------- scene objects
const torusH = createTorus(LITE);
torusH.loopGroup.rotation.x = BASE_TILT_X;
torusH.loopGroup.rotation.z = BASE_TILT_Z;
scene.add(torusH.loopGroup);

const PARTICLE_COUNT = LITE ? 1500 : 4500;
const particlesH = createParticles(PARTICLE_COUNT, BASE_TILT_X, BASE_TILT_Z);
scene.add(particlesH.particleGroup);

scene.add(createStarfield(LITE ? 400 : 900, 30));

const galaxyH = createGalaxy(LITE ? 1200 : 3200);
scene.add(galaxyH.group);

const satellitesH = createSatellites(particlesH.particleGroup);
const podH = createPricingPod(particlesH.particleGroup);
const shipH = createLaunchShip(scene);
const palletoH = createPalleto(scene, LITE); // null unless PRODUCTS_LIVE rendered #palletoPlanet

// ---------------------------------------------------------------- post-processing
const size = renderer.getDrawingBufferSize(new THREE.Vector2());
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const BLOOM_SCALE = LITE ? 0.5 : 1;
const bloom = new UnrealBloomPass(new THREE.Vector2(size.x * BLOOM_SCALE, size.y * BLOOM_SCALE), 0.95, 0.45, 0.78);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function resize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setPixelRatio(pixelRatio); renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(pixelRatio); composer.setSize(innerWidth, innerHeight);
  bloom.setSize(innerWidth * BLOOM_SCALE, innerHeight * BLOOM_SCALE);
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- pointer (tracked everywhere, not just the hero)
const pointer = { x: 0, y: 0 };
addEventListener('pointermove', (e) => {
  pointer.x = clamp((e.clientX / innerWidth) * 2 - 1, -1, 1);
  pointer.y = clamp((e.clientY / innerHeight) * 2 - 1, -1, 1);
});

// ---------------------------------------------------------------- real interaction: the ring answers back
// (1) in the hero, the cursor pulls the traveling light to wherever it's pointing at the ring.
// (2) click-and-drag spins the ring by hand, with momentum, like a physical object.
// (3) past the hero, the cursor gently pushes the nearby light particles aside as it passes.
// The canvas only captures pointer events during the hero phase (see pf <= heroFrac below), and
// even then only where no real page content (hero copy, cards, buttons) sits above it — normal DOM
// stacking routes clicks to that content first.
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2(2, 2);
addEventListener('pointermove', (e) => {
  ndc.x = (e.clientX / innerWidth) * 2 - 1;
  ndc.y = -(e.clientY / innerHeight) * 2 + 1;
});

bindPalletoClick(palletoH, canvas, raycaster, camera);

let dragging = false, lastPX = 0, lastPY = 0, spinVelY = 0, spinVelX = 0;
let manualYaw = 0, manualPitch = 0;
canvas.addEventListener('pointerdown', (e) => {
  dragging = true; lastPX = e.clientX; lastPY = e.clientY; spinVelY = 0; spinVelX = 0;
  canvas.setPointerCapture(e.pointerId);
  canvas.style.cursor = 'grabbing';
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastPX, dy = e.clientY - lastPY;
  lastPX = e.clientX; lastPY = e.clientY;
  spinVelY = dx * 0.006; spinVelX = dy * 0.006;
  manualYaw += spinVelY; manualPitch += spinVelX;
});
addEventListener('pointerup', () => { dragging = false; canvas.style.cursor = 'grab'; });
canvas.style.cursor = 'grab';
canvas.style.touchAction = 'pan-y'; // vertical swipes scroll the page; only horizontal drags spin the ring
addEventListener('pointercancel', () => { dragging = false; });

// ---------------------------------------------------------------- scroll progress, hero + whole page
const sections = {
  bandEl: document.querySelector('.band'),
  metricsEl: document.querySelector('.metrics'),
  servicesEl: document.getElementById('services'),
  industriesEl: document.getElementById('industries'),
  whyEl: document.getElementById('why'),
  processEl: document.getElementById('process'),
  pricingEl: document.getElementById('pricing'),
  differentEl: document.getElementById('different-teaser'),
  faqEl: document.getElementById('faq'),
  contactEl: document.getElementById('contact'),
  footerEl: document.getElementById('footer'),
};

// ---------------------------------------------------------------- quality watchdog
let quality = 'high';
const perf = { sum: 0, n: 0, since: 0 };
let stopped = false, queued = false;
const schedule = () => { queued = true; requestAnimationFrame(frame); };
function watchFrameTime(dt, now) {
  if (dt > 0.25) return;
  perf.sum += dt; perf.n++;
  // lite on a phone: if the first ~3s average slower than 30fps, give up on 3D entirely (static page)
  if (LITE && !perf.liteChecked && perf.n >= 60) {
    perf.liteChecked = true;
    if (perf.sum / perf.n > 1 / 30) { shutDown3d(); return; }
  }
  if (now - perf.since > 3 && perf.n > 60) {
    if (perf.sum / perf.n > 1 / 40 && quality === 'high') { quality = 'fast'; pixelRatio = 1; resize(); }
    perf.sum = 0; perf.n = 0; perf.since = now;
  }
}
// Static fallback: drop back to the no-3D layout (is-mobile3d hides #gl and restores the solid sections;
// the #palletoPlanet link falls back to its in-flow position) and free the GPU.
function shutDown3d() {
  stopped = true;
  const home = document.querySelector('.home-3d');
  if (home) { home.classList.remove('is-lite3d'); home.classList.add('is-mobile3d'); }
  composer.dispose(); renderer.dispose();
  if (palletoH) palletoH.linkEl.style.transform = '';
}
// no rendering while the tab is hidden (battery); resume cleanly without a dt spike
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !stopped && !queued) { last = performance.now() / 1000; schedule(); }
});

// ---------------------------------------------------------------- frame loop
// A single mutable bag passed into every object's update() — dt/now/scroll progress, the resolved
// camera "mood" for this frame, and anything one object's update needs to leave for a later one
// (hoverTarget, travelAngle, solidOpacity/particleOpacity, blended).
const state = { camera, pointer, hoverTarget: null, travelAngle: 0, solidOpacity: 1, particleOpacity: 0, blended: null };
let last = performance.now() / 1000, frames = 0;
function frame() {
  queued = false;
  if (stopped || document.hidden) return;
  const now = performance.now() / 1000;
  const dt = Math.min(now - last, 0.05); last = now;
  state.now = now; state.dt = dt;
  if (frames === 0 && perf.since === 0) perf.since = now;

  const totalPx = Math.max(document.documentElement.scrollHeight - innerHeight, 1);
  const pf = clamp(scrollY / totalPx, 0, 1);

  const timeline = REDUCED ? null : computeTimeline(sections, heroSection, basePos, THROUGH_Z);
  const heroFrac = timeline ? timeline.heroFrac : 1;
  const e = REDUCED ? 0 : easeInOut(clamp(pf / heroFrac, 0, 1));
  state.pf = pf; state.heroFrac = heroFrac;

  canvas.style.pointerEvents = pf <= heroFrac ? 'auto' : 'none';

  if (!dragging) {
    manualYaw += spinVelY; manualPitch += spinVelX;
    spinVelY *= 0.94; spinVelX *= 0.94;
  }

  // the hand-off: the solid ring is hero-only — right as the camera passes through its plane it
  // dissolves into the particle swarm over a short, smooth span. This is keyed to the camera's own
  // (smoothed, lagging) z position, not to raw scroll fraction — scroll fraction jumps instantly on
  // each scroll event, but the camera eases toward it over many frames, so a fraction-based trigger
  // can fire while the camera visually hasn't caught up yet (or already has), landing the fade at
  // the wrong moment depending on how fast the page was scrolled. Reading the camera's actual
  // position instead keeps the dissolve glued to what's visually on screen regardless of scroll speed.
  const Z_DISSOLVE_START = 1.1, Z_DISSOLVE_END = -0.8;
  const solidT = pf > heroFrac ? 1 : clamp((Z_DISSOLVE_START - camera.position.z) / (Z_DISSOLVE_START - Z_DISSOLVE_END), 0, 1);
  state.solidOpacity = REDUCED ? 1 : 1 - easeInOut(solidT);
  state.particleOpacity = REDUCED ? 0 : Math.pow(easeInOut(solidT), 0.5);

  updateTorusVisuals(torusH, state, raycaster, ndc);
  updatePalleto(palletoH, state, raycaster, ndc);
  updateParticlesVisuals(particlesH, state, pointer);

  if (!REDUCED) {
    torusH.loopGroup.rotation.y = Math.sin(now * 0.11) * 0.22 + manualYaw;
    torusH.loopGroup.rotation.x = BASE_TILT_X + Math.sin(now * 0.07) * 0.05 + manualPitch;

    let speedMul = 1;
    if (pf <= heroFrac) {
      const tz = THREE.MathUtils.lerp(BASE_Z, THROUGH_Z, e);
      const tx = pointer.x * 0.7 * (1 - e * 0.6);
      const ty = basePos.y - pointer.y * 0.35;
      camera.position.x += (tx - camera.position.x) * 0.06;
      camera.position.y += (ty - camera.position.y) * 0.06;
      camera.position.z += (tz - camera.position.z) * 0.08;
      state.blended = null;
    } else {
      state.blended = blendTimeline(timeline.points, pf);
      camera.position.x += (state.blended.pos[0] - camera.position.x) * 0.05;
      camera.position.y += (state.blended.pos[1] - camera.position.y) * 0.05;
      camera.position.z += (state.blended.pos[2] - camera.position.z) * 0.05;
      bloom.strength += (state.blended.bloomStrength - bloom.strength) * 0.08;
      renderer.toneMappingExposure += (state.blended.exposure - renderer.toneMappingExposure) * 0.08;
      scene.fog.density += (state.blended.fog - scene.fog.density) * 0.08;
      speedMul = state.blended.speed;
      particlesH.particleMat.uniforms.uShape.value = state.blended.shape;
      particlesH.particleMat.uniforms.uBrightness.value = THREE.MathUtils.lerp(0.75, 1.2, clamp((state.blended.exposure - 0.55) / 0.7, 0, 1));
    }
    updateGalaxy(galaxyH, pf <= heroFrac ? 0 : state.blended.galaxy * 0.8, now);
    camera.lookAt(0, 0, 0);

    if (state.hoverTarget !== null) {
      let diff = state.hoverTarget - state.travelAngle;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      state.travelAngle += diff * 0.12;
    } else {
      state.travelAngle += dt * 0.7 * speedMul;
    }
  }

  if (pf <= heroFrac) {
    updateTravelLight(torusH, state);
  } else if (state.blended) {
    updateCometLight(particlesH, state);
    updateSatellites(satellitesH, state);
    updatePricingPod(podH, state);
    updateLaunchShip(shipH, state);
  }

  composer.render();
  watchFrameTime(dt, now);
  if (stopped) return;

  if (++frames === 3) { window.__ready = true; }
  schedule();
}
schedule();
}
