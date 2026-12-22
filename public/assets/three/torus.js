// The loop (hero-only, solid): the torus, its thin halo ring, and the traveling light that orbits
// it. Dissolves into the particle swarm (see particles.js) the moment the camera flies through it.
import * as THREE from './vendor/three.module.min.js';
import { MAJOR_R, trailTex, proximityDim, clamp } from './shared.js';

export function createTorus(lite = false) {
  const loopGroup = new THREE.Group();

  const torusGeo = new THREE.TorusGeometry(MAJOR_R, 0.36, lite ? 24 : 48, lite ? 110 : 220);
  const torusMat = new THREE.MeshPhysicalMaterial({
    color: 0x18223d, metalness: 1, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.18,
    iridescence: 0.9, iridescenceIOR: 1.35, iridescenceThicknessRange: [120, 420], envMapIntensity: 1.3,
    transparent: true, opacity: 1, side: THREE.DoubleSide,
  });
  const torus = new THREE.Mesh(torusGeo, torusMat);
  loopGroup.add(torus);

  // double-sided: the camera flies straight through this ring mid-hero, and a front-face-only
  // material would otherwise go invisible the instant the camera passes its plane.
  const haloGeo = new THREE.TorusGeometry(MAJOR_R, 0.015, 16, 200);
  const haloMat = new THREE.MeshBasicMaterial({ color: 0x5eb1ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.scale.setScalar(0.88);
  loopGroup.add(halo);

  const travelLight = new THREE.PointLight(0xffffff, 9, 9, 2);
  loopGroup.add(travelLight);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 }));
  travelLight.add(bulb);
  const trail = new THREE.Sprite(new THREE.SpriteMaterial({ map: trailTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  trail.scale.set(1.1, 0.26, 1);
  travelLight.add(trail);

  return { loopGroup, torus, torusMat, halo, haloMat, travelLight, bulb, trail, haloBaseOpacity: 0.35 };
}

// Runs every frame (hero and past it): cursor hover on the ring, the dissolve fade keyed to the
// camera's own (smoothed, lagging) z position — not raw scroll fraction, which jumps instantly on
// each scroll event while the camera eases toward it over many frames — and halo proximity dimming,
// since the halo is a thin, fully-saturated, unlit ring that a close bloom pass can blow into a
// sustained whiteout.
export function updateTorusVisuals(h, state, raycaster, ndc) {
  const { camera, pf, heroFrac } = state;

  if (pf <= heroFrac) {
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObject(h.torus, false)[0];
    if (hit) {
      const local = h.loopGroup.worldToLocal(hit.point.clone());
      state.hoverTarget = Math.atan2(local.y, local.x);
    } else {
      state.hoverTarget = null;
    }
  } else {
    state.hoverTarget = null;
  }
  const hovering = state.hoverTarget !== null ? 1 : 0;
  h.bulb.scale.setScalar(THREE.MathUtils.lerp(h.bulb.scale.x, 1 + hovering * 0.9, 0.15));
  h.haloBaseOpacity += ((0.35 + hovering * 0.35) - h.haloBaseOpacity) * 0.1;

  const localCam = h.loopGroup.worldToLocal(camera.position.clone());
  const rhoCam = Math.sqrt(localCam.x * localCam.x + localCam.y * localCam.y);
  const haloRadius = MAJOR_R * 0.88;
  const distToHalo = Math.sqrt((rhoCam - haloRadius) ** 2 + localCam.z ** 2);
  const haloProxDim = THREE.MathUtils.lerp(0.03, 1, clamp(distToHalo / 1.6, 0, 1));
  h.haloMat.opacity = h.haloBaseOpacity * state.solidOpacity * haloProxDim;
  h.torusMat.opacity = state.solidOpacity;
  h.bulb.material.opacity = state.solidOpacity;
  h.trail.material.opacity = state.solidOpacity * 0.9;
  h.travelLight.intensity = 9 * state.solidOpacity;

  // once the ring has faded, stop it writing depth too — otherwise its invisible-but-still-solid
  // silhouette would occlude the particle swarm sitting right behind it.
  const solidVisible = state.solidOpacity > 0.01;
  h.torusMat.depthWrite = solidVisible;
  h.haloMat.depthWrite = solidVisible;
  h.loopGroup.visible = solidVisible;
}

// Hero-only: positions the traveling light on the ring at the current travel angle, dimmed by
// distance to camera so its bloom never blows out when the flythrough passes close to it.
export function updateTravelLight(h, state) {
  const lx = MAJOR_R * Math.cos(state.travelAngle), ly = MAJOR_R * Math.sin(state.travelAngle);
  h.travelLight.position.set(lx, ly, 0);
  h.trail.material.rotation = state.travelAngle + Math.PI / 2;
  const dim = proximityDim(state.camera, h.travelLight.getWorldPosition(new THREE.Vector3()));
  h.bulb.material.opacity = state.solidOpacity * dim;
  h.trail.material.opacity = state.solidOpacity * 0.9 * dim;
  h.travelLight.intensity = 9 * state.solidOpacity * dim;
}
