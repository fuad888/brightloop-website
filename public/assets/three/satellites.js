// Services: four orbiting markers, one per service card — while the swarm itself becomes "orbit
// rings" these read as the services in orbit around the studio; every other time they're invisible,
// so they add meaning, not clutter.
import * as THREE from './vendor/three.module.min.js';
import { ORBIT_RINGS, tiltPoint, trailTex, clamp } from './shared.js';

const SAT_DEFS = [
  { ring: ORBIT_RINGS[0], color: 0x5eb1ff, phase: 0 },
  { ring: ORBIT_RINGS[1], color: 0x8b7cff, phase: 2.1 },
  { ring: ORBIT_RINGS[2], color: 0xffb86b, phase: 4.2 },
  { ring: ORBIT_RINGS[0], color: 0x5eb1ff, phase: 3.3 },
];

export function createSatellites(particleGroup) {
  return SAT_DEFS.map((def) => {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0 }));
    const trail = new THREE.Sprite(new THREE.SpriteMaterial({ map: trailTex, color: def.color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    trail.scale.set(0.5, 0.12, 1);
    bulb.add(trail);
    particleGroup.add(bulb);
    return { bulb, trailMat: trail.material, mat: bulb.material, ring: def.ring, phase: def.phase };
  });
}

// peaks while the swarm's shape value is near 2 (the orbit-rings waypoint); each one quietly orbits
// its own ring the rest of the time it's visible, for a living (not just posed) feel.
export function updateSatellites(satellites, state) {
  const focus = clamp(1 - Math.abs(state.blended.shape - 2) / 0.85, 0, 1);
  const vis = focus * state.particleOpacity;
  satellites.forEach((s) => {
    s.phase += state.dt * 0.35;
    const p = tiltPoint(s.ring.r * Math.cos(s.phase), s.ring.r * Math.sin(s.phase), 0, s.ring.tiltX, s.ring.tiltZ);
    s.bulb.position.set(p[0], p[1], p[2]);
    s.trailMat.rotation = s.phase + Math.PI / 2;
    s.mat.opacity = vis;
    s.trailMat.opacity = vis * 0.8;
  });
}
