// Pricing: a small pod climbing the helix while you scroll through it — ascending through the
// tiers, not just decoration.
import * as THREE from './vendor/three.module.min.js';
import { SPIRAL_TURNS, trailTex, clamp } from './shared.js';

function spiralClimbPoint(t) {
  const ang2 = t * SPIRAL_TURNS * Math.PI * 2;
  const rad = THREE.MathUtils.lerp(0.25, 3.1, t);
  return [rad * Math.cos(ang2), rad * Math.sin(ang2), (t - 0.5) * 2.6];
}

export function createPricingPod(particleGroup) {
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
  const trail = new THREE.Sprite(new THREE.SpriteMaterial({ map: trailTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  trail.scale.set(0.7, 0.16, 1);
  bulb.add(trail);
  particleGroup.add(bulb);
  return { bulb, trailMat: trail.material, mat: bulb.material };
}

// the pod climbs during the services->pricing transition (shape 2->3), holds at the top through
// pricing, and fades out as the swarm folds back into the torus toward contact.
export function updatePricingPod(pod, state) {
  const climbT = clamp(state.blended.shape - 2, 0, 1);
  const vis = clamp(1 - Math.abs(state.blended.shape - 3) / 1.1, 0, 1) * state.particleOpacity;
  const p = spiralClimbPoint(climbT);
  pod.bulb.position.set(p[0], p[1], p[2]);
  pod.trailMat.rotation = climbT * SPIRAL_TURNS * Math.PI * 2 + Math.PI / 2;
  pod.mat.opacity = vis;
  pod.trailMat.opacity = vis * 0.85;
}
