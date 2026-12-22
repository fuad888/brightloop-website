// Palleto "coming soon" scene (src/views/palletoSoon.tsx).
// A pallet-rack wall receding into a dark warehouse. One carton lifts out of its slot, hovers with an amber
// outline and settles back: the logo's "lifted o over an empty amber slot" (picking stock), told in 3D.
// Racks and cartons are InstancedMeshes, so the whole scene is a handful of draw calls. Respects
// prefers-reduced-motion (one still frame), pauses in a hidden tab, and leaves the CSS backdrop if WebGL fails.
import * as THREE from '../three/vendor/three.module.min.js';

const AMBER = 0xF5A300;
const INK = 0x0A0F1C;
const canvas = document.getElementById('scene');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 720px)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
} catch (e) {
  renderer = null;
}
if (renderer) init();

function rng(seed) { // tiny deterministic PRNG so the rack looks the same on every visit
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function cardboardTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(0, 58, 128, 12); // packing tape
  g.fillStyle = 'rgba(0,0,0,0.05)';
  for (let i = 0; i < 40; i++) g.fillRect(Math.random() * 128, Math.random() * 128, 1, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function palletTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#8B6A45'; g.fillRect(0, 0, 128, 64);
  g.fillStyle = 'rgba(30,18,6,0.65)';
  for (let x = 0; x < 128; x += 18) g.fillRect(x, 0, 4, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function init() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(INK);
  scene.fog = new THREE.Fog(INK, 11, 34);

  const camera = new THREE.PerspectiveCamera(small ? 50 : 38, innerWidth / innerHeight, 0.1, 80);

  // ---------- light ----------
  scene.add(new THREE.HemisphereLight(0xc4d2ff, 0x3a2810, 1.1));
  const key = new THREE.DirectionalLight(0xfff1dc, 2.2); key.position.set(6, 10, 8); scene.add(key);
  const rim = new THREE.DirectionalLight(0x6f8cff, 0.6); rim.position.set(-8, 4, -6); scene.add(rim);

  // ---------- rack wall ----------
  const BAYS = 12, LEVELS = 4, BAY_W = 2.1, LVL_H = 1.3, DEPTH = 1.1;
  const rack = new THREE.Group();
  rack.rotation.y = -0.55; // recede to the right, into the fog
  rack.position.set(-1.2, 0, 0);
  scene.add(rack);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
  const place = (mesh, i, x, y, z, sx = 1, sy = 1, sz = 1) => { mesh.setMatrixAt(i, m4.compose(p3.set(x, y, z), q, s3.set(sx, sy, sz))); };

  const steel = new THREE.MeshStandardMaterial({ color: 0x3E4C66, metalness: 0.6, roughness: 0.45 });
  const uprights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, LEVELS * LVL_H + 0.4, 0.09), steel, (BAYS + 1) * 2);
  let n = 0;
  for (let b = 0; b <= BAYS; b++) for (const z of [DEPTH / 2, -DEPTH / 2]) place(uprights, n++, b * BAY_W, (LEVELS * LVL_H + 0.4) / 2, z);
  rack.add(uprights);

  const beamMat = new THREE.MeshStandardMaterial({ color: 0xF29A08, metalness: 0.25, roughness: 0.5 });
  const beams = new THREE.InstancedMesh(new THREE.BoxGeometry(BAY_W - 0.09, 0.11, 0.07), beamMat, BAYS * LEVELS * 2);
  n = 0;
  for (let b = 0; b < BAYS; b++) for (let l = 0; l < LEVELS; l++) for (const z of [DEPTH / 2, -DEPTH / 2]) place(beams, n++, b * BAY_W + BAY_W / 2, 0.2 + l * LVL_H, z);
  rack.add(beams);

  // pallets + cartons; one slot (bay 1, level 1) is the "picked" one
  const PICK_B = 1, PICK_L = 1;
  const rand = rng(7);
  const pallets = new THREE.InstancedMesh(new THREE.BoxGeometry(1.75, 0.13, 0.95),
    new THREE.MeshStandardMaterial({ map: palletTexture(), roughness: 0.9 }), BAYS * LEVELS);
  const boxMat = new THREE.MeshStandardMaterial({ map: cardboardTexture(), roughness: 0.85 });
  const MAXBOX = BAYS * LEVELS * 6;
  const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), boxMat, MAXBOX);
  const tones = [0xC8945C, 0xB98551, 0xD6A673, 0xA9774A];
  const col = new THREE.Color();
  let np = 0, nb = 0;
  for (let b = 0; b < BAYS; b++) for (let l = 0; l < LEVELS; l++) {
    const cx = b * BAY_W + BAY_W / 2, y0 = 0.2 + l * LVL_H + 0.06;
    place(pallets, np++, cx, y0 + 0.065, 0);
    if (b === PICK_B && l === PICK_L) continue; // the empty slot
    if (rand() < 0.12) continue;                 // a few empty pallets, like a real rack
    const cols = rand() < 0.5 ? 2 : 3;
    const w = 1.66 / cols;
    for (let i = 0; i < cols; i++) {
      const h = 0.35 + rand() * 0.5;
      const bx = cx - 0.83 + w * (i + 0.5);
      place(boxes, nb, bx, y0 + 0.13 + h / 2, (rand() - 0.5) * 0.06, w - 0.05, h, 0.86);
      boxes.setColorAt(nb++, col.setHex(tones[(rand() * tones.length) | 0]));
      if (h < 0.55 && rand() < 0.6) { // a second, smaller carton on top
        const h2 = 0.22 + rand() * 0.2;
        place(boxes, nb, bx, y0 + 0.13 + h + h2 / 2, 0, w - 0.18, h2, 0.7);
        boxes.setColorAt(nb++, col.setHex(tones[(rand() * tones.length) | 0]));
      }
    }
  }
  boxes.count = nb;
  rack.add(pallets, boxes);

  // ---------- the picked carton + its amber slot ----------
  const slotX = PICK_B * BAY_W + BAY_W / 2, slotY = 0.2 + PICK_L * LVL_H + 0.19;
  const pickGeo = new THREE.BoxGeometry(1.1, 0.72, 0.8);
  const pickMat = new THREE.MeshStandardMaterial({ map: boxMat.map, color: 0xE0AE74, roughness: 0.7, emissive: AMBER, emissiveIntensity: 0 });
  const pick = new THREE.Mesh(pickGeo, pickMat);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(pickGeo), new THREE.LineBasicMaterial({ color: AMBER, transparent: true, opacity: 0 }));
  pick.add(edges);
  const pickHome = new THREE.Vector3(slotX, slotY + 0.36, 0);
  pick.position.copy(pickHome);
  rack.add(pick);

  // the logo's bracket: an amber "U" under the empty slot, front edge
  const bw = 1.25, bh = 0.16, bz = DEPTH / 2 + 0.06;
  const bracket = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(slotX - bw / 2, slotY + bh, bz), new THREE.Vector3(slotX - bw / 2, slotY, bz),
      new THREE.Vector3(slotX + bw / 2, slotY, bz), new THREE.Vector3(slotX + bw / 2, slotY + bh, bz),
    ]),
    new THREE.LineBasicMaterial({ color: AMBER, transparent: true, opacity: 0.35 }),
  );
  rack.add(bracket);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9),
    new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.set(slotX, slotY + 0.01, 0);
  rack.add(glow);
  const pickLight = new THREE.PointLight(AMBER, 0, 4.5, 1.6);
  rack.add(pickLight);

  // ---------- floor: concrete + amber safety lines along the rack ----------
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: 0x121a2b, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const DASHES = 40;
  const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.7, 0.07),
    new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.55 }), DASHES * 2);
  const qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  n = 0;
  for (let i = 0; i < DASHES; i++) for (const z of [DEPTH / 2 + 0.45]) {
    dash.setMatrixAt(n++, m4.compose(p3.set(-6 + i * 1.0, 0.005, z), qFlat, s3.set(1, 1, 1)));
  }
  const solid = new THREE.Mesh(new THREE.PlaneGeometry(BAYS * BAY_W + 12, 0.06), dash.material);
  solid.rotation.x = -Math.PI / 2; solid.position.set(BAYS * BAY_W / 2, 0.005, DEPTH / 2 + 0.2);
  dash.count = n;
  rack.add(dash, solid);

  // ---------- ceiling strip lights receding over the aisle ----------
  const strip = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.05, 0.14), new THREE.MeshBasicMaterial({ color: 0xdfe8ff }), BAYS);
  for (let i = 0; i < BAYS; i++) place(strip, i, i * BAY_W * 1.2, 6.6, DEPTH / 2 + 2.2);
  rack.add(strip);

  // ---------- dust in the light ----------
  const DUST = small ? 220 : 500;
  const dpos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) { dpos[i * 3] = -4 + Math.random() * 16; dpos[i * 3 + 1] = Math.random() * 6; dpos[i * 3 + 2] = -3 + Math.random() * 8; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffe2a8, size: 0.028, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // ---------- camera framing: the picked slot sits right of centre, copy lives on the left ----------
  rack.updateMatrixWorld(true);
  const target = rack.localToWorld(pickHome.clone()).add(new THREE.Vector3(0, 0.25, 0));
  const camBase = small ? new THREE.Vector3(target.x + 1.4, target.y + 1.4, target.z + 12.5) : new THREE.Vector3(target.x - 1.4, target.y + 1.0, target.z + 10.5);
  const lookAt = small ? target.clone().add(new THREE.Vector3(0.3, -1.6, 0)) : target.clone().add(new THREE.Vector3(-3.0, -0.35, 0));

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => { pointer.tx = e.clientX / innerWidth - 0.5; pointer.ty = e.clientY / innerHeight - 0.5; }, { passive: true });

  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const CYCLE = 9;
  function lift(t) { // 0 = home, 1 = fully picked
    const p = (t % CYCLE) / CYCLE;
    if (p < 0.12) return 0;
    if (p < 0.34) return ease((p - 0.12) / 0.22);
    if (p < 0.78) return 1;
    if (p < 0.96) return 1 - ease((p - 0.78) / 0.18);
    return 0;
  }

  function frame(t) {
    const k = reduce ? 1 : lift(t);
    const hover = reduce ? 0 : Math.sin(t * 2.1) * 0.04 * k;
    pick.position.set(pickHome.x, pickHome.y + k * 0.85 + hover, pickHome.z + k * 0.95);
    pick.rotation.set(k * 0.05, reduce ? -0.12 : -k * (0.14 + Math.sin(t * 0.9) * 0.05), 0);
    pickMat.emissiveIntensity = 0.3 * k;
    edges.material.opacity = k;
    bracket.material.opacity = 0.35 + 0.65 * k;
    glow.material.opacity = 0.35 * k;
    pickLight.position.set(pickHome.x, slotY + 0.6, DEPTH / 2 + 0.6);
    pickLight.intensity = 7 * k;

    if (!reduce) {
      const a = dust.geometry.attributes.position;
      for (let i = 0; i < DUST; i++) { let y = a.array[i * 3 + 1] + 0.0016; if (y > 6) y = 0; a.array[i * 3 + 1] = y; }
      a.needsUpdate = true;
    }
    pointer.x += (pointer.tx - pointer.x) * 0.04; pointer.y += (pointer.ty - pointer.y) * 0.04;
    const drift = reduce ? 0 : Math.sin(t * 0.12) * 0.35;
    camera.position.set(camBase.x + drift + pointer.x * 0.8, camBase.y - pointer.y * 0.4, camBase.z);
    camera.lookAt(lookAt);
    renderer.render(scene, camera);
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
    if (reduce) frame(0);
  }
  addEventListener('resize', resize);

  const clock = new THREE.Clock();
  if (reduce) frame(0);
  else {
    renderer.setAnimationLoop(() => frame(clock.getElapsedTime()));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { renderer.setAnimationLoop(null); clock.stop(); }
      else { clock.start(); renderer.setAnimationLoop(() => frame(clock.getElapsedTime())); }
    });
  }
  requestAnimationFrame(() => document.documentElement.classList.add('gl-ready'));
}
