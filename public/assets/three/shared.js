// Small shared constants, math helpers and the one texture reused by every traveling-light object
// (hero bulb, comet, satellites, pricing pod, launch ship) so they all read as the same visual idea.
import * as THREE from './vendor/three.module.min.js';

export const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
export const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

export const MAJOR_R = 2.6;
export const BASE_TILT_X = -0.36, BASE_TILT_Z = 0.06;
export const SPIRAL_TURNS = 3;
export const ORBIT_RINGS = [
  { r: 1.5, tiltX: 0, tiltZ: 0 },
  { r: 2.3, tiltX: Math.PI / 3, tiltZ: 0.2 },
  { r: 3.0, tiltX: -Math.PI / 3.2, tiltZ: -0.15 },
];

export function tiltPoint(x, y, z, tiltX, tiltZ) {
  const y2 = y * Math.cos(tiltX) - z * Math.sin(tiltX);
  const z2 = y * Math.sin(tiltX) + z * Math.cos(tiltX);
  const x3 = x * Math.cos(tiltZ) - y2 * Math.sin(tiltZ);
  const y3 = x * Math.sin(tiltZ) + y2 * Math.cos(tiltZ);
  return [x3, y3, z2];
}

export const trailTex = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, 'rgba(94,177,255,0)');
  grad.addColorStop(1, 'rgba(255,255,255,0.9)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 32);
  return new THREE.CanvasTexture(c);
})();

// the traveling light's own glow is bloomed in post — if its orbit ever carries it close to the
// camera's flight path, that bloom can blow out into a sustained full-screen whiteout. Dim it
// (not just its intensity, but its own emissive mesh) as the camera gets close, so it never
// crosses the bloom threshold at point-blank range.
export function proximityDim(camera, worldPos) {
  const d = camera.position.distanceTo(worldPos);
  return THREE.MathUtils.lerp(0.3, 1, clamp((d - 0.9) / 1.6, 0, 1));
}
