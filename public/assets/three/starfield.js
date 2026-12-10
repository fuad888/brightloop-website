// Faint background starfield — unaffected by scroll, persists behind everything else on the page.
import * as THREE from './vendor/three.module.min.js';

export function createStarfield(n, radius) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = radius * (0.6 + Math.random() * 0.4);
    const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph);
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xaab6d8, size: 0.03, transparent: true, opacity: 0.5, sizeAttenuation: true }));
}
