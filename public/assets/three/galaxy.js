// The galaxy: the loop's final shape. A wide, softly-curved band of stars sitting far behind
// everything else, dark and invisible until the very end — it fades in only as the page reaches the
// footer, as if the swarm's last reshape isn't a fifth geometric form but the sky itself.
import * as THREE from './vendor/three.module.min.js';

const galaxyDotTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

function makeGalaxyBand(n) {
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = Math.random();
    const bandX = (t - 0.5) * 38;
    const curve = Math.sin(t * Math.PI * 1.3) * 3.4;
    const thickness = 1.4 * (0.35 + 0.65 * Math.pow(Math.sin(t * Math.PI), 1.5));
    const bandY = curve + (Math.random() - 0.5) * 2 * thickness;
    const depth = -20 + (Math.random() - 0.5) * 7;
    pos[i * 3] = bandX; pos[i * 3 + 1] = bandY; pos[i * 3 + 2] = depth;
    const warmth = Math.random();
    const mag = 0.4 + Math.random() * 0.6;
    col[i * 3] = THREE.MathUtils.lerp(0.55, 1.0, warmth) * mag;
    col[i * 3 + 1] = THREE.MathUtils.lerp(0.72, 0.92, warmth) * mag;
    col[i * 3 + 2] = THREE.MathUtils.lerp(1.0, 0.82, warmth) * mag;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

export function createGalaxy(count) {
  const mat = new THREE.PointsMaterial({
    size: 0.16, sizeAttenuation: true, map: galaxyDotTex, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, vertexColors: true, opacity: 0,
  });
  const group = new THREE.Points(makeGalaxyBand(count), mat);
  group.rotation.z = 0.32;
  return { group, mat };
}

export function updateGalaxy(h, target, now) {
  h.mat.opacity += (target - h.mat.opacity) * 0.04;
  h.group.visible = h.mat.opacity > 0.002;
  h.group.rotation.y = now * 0.006;
}
