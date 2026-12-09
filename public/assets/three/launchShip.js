// Footer: one ship departing the closed loop toward the galaxy right as the page ends — "let's
// talk" made literal, the journey starting. Lives directly in scene space (not the particle group)
// so its path reads as a clean launch, not a wobble riding the swarm's own idle rotation.
import * as THREE from './vendor/three.module.min.js';
import { MAJOR_R, trailTex } from './shared.js';

export function createLaunchShip(scene) {
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
  const trail = new THREE.Sprite(new THREE.SpriteMaterial({ map: trailTex, color: 0x9fd0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  trail.scale.set(0.85, 0.15, 1);
  trail.material.rotation = Math.PI / 5;
  bulb.add(trail);
  scene.add(bulb);
  return { bulb, trailMat: trail.material, mat: bulb.material };
}

// its own fade follows the galaxy's opacity target directly, so they arrive together.
export function updateLaunchShip(ship, state) {
  const t = state.blended.galaxy;
  ship.bulb.position.set(
    THREE.MathUtils.lerp(MAJOR_R, MAJOR_R * 1.3, t),
    THREE.MathUtils.lerp(0, 1.1, t),
    THREE.MathUtils.lerp(0, -13, t)
  );
  ship.mat.opacity = t * 0.9;
  ship.trailMat.opacity = t * 0.75;
}
