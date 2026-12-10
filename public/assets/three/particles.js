// The swarm: what the loop becomes. Four point-cloud "forms" of the same brand loop, all built on
// the same particle indices so each one smoothly interpolates into the next as you scroll — never a
// cut, always a continuous reshape. 0 torus (matches the hero ring, for a seamless hand-off) -> 1
// Saturn-style dust disk -> 2 three tilted orbit rings -> 3 a rising helix -> back to 0 (the whole
// loop, closing the page's own loop). A single bright point (the cometLight) keeps traveling across
// whatever shape is current, continuing the hero's "traveling light" into the rest of the page.
import * as THREE from './vendor/three.module.min.js';
import { MAJOR_R, SPIRAL_TURNS, ORBIT_RINGS, tiltPoint, trailTex, proximityDim, clamp } from './shared.js';

function makeTorusShape(count, R, r) {
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * Math.PI * 2, v = Math.random() * Math.PI * 2;
    arr[i * 3] = (R + r * Math.cos(v)) * Math.cos(u);
    arr[i * 3 + 1] = (R + r * Math.cos(v)) * Math.sin(u);
    arr[i * 3 + 2] = r * Math.sin(v);
  }
  return arr;
}
function makeSaturnDiskShape(count) {
  const arr = new Float32Array(count * 3);
  const bands = [[1.6, 2.0], [2.15, 2.55], [2.7, 3.4]];
  for (let i = 0; i < count; i++) {
    const band = bands[i % bands.length];
    const rad = band[0] + Math.random() * (band[1] - band[0]);
    const a = Math.random() * Math.PI * 2;
    arr[i * 3] = rad * Math.cos(a);
    arr[i * 3 + 1] = rad * Math.sin(a);
    arr[i * 3 + 2] = (Math.random() - 0.5) * 0.08;
  }
  return arr;
}
function makeOrbitRingsShape(count) {
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const ring = ORBIT_RINGS[i % ORBIT_RINGS.length];
    const a = Math.random() * Math.PI * 2;
    const p = tiltPoint(ring.r * Math.cos(a), ring.r * Math.sin(a), 0, ring.tiltX, ring.tiltZ);
    arr[i * 3] = p[0]; arr[i * 3 + 1] = p[1]; arr[i * 3 + 2] = p[2];
  }
  return arr;
}
function makeSpiralShape(count) {
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const t = clamp(i / count + (Math.random() - 0.5) * (1.4 / count), 0, 1);
    const ang = t * SPIRAL_TURNS * Math.PI * 2;
    const rad = THREE.MathUtils.lerp(0.25, 3.1, t) + (Math.random() - 0.5) * 0.06;
    arr[i * 3] = rad * Math.cos(ang);
    arr[i * 3 + 1] = rad * Math.sin(ang);
    arr[i * 3 + 2] = (t - 0.5) * 2.6 + (Math.random() - 0.5) * 0.05;
  }
  return arr;
}

function torusPoint(a) { return [MAJOR_R * Math.cos(a), MAJOR_R * Math.sin(a), 0]; }
function saturnPoint(a) { const r = 2.35; return [r * Math.cos(a), r * Math.sin(a), 0]; }
function orbitPoint(a) { const ring = ORBIT_RINGS[1]; return tiltPoint(ring.r * Math.cos(a), ring.r * Math.sin(a), 0, ring.tiltX, ring.tiltZ); }
function spiralPoint(a) {
  const tOsc = 0.5 + 0.5 * Math.sin(a * 0.15);
  const ang2 = tOsc * SPIRAL_TURNS * Math.PI * 2;
  const rad = THREE.MathUtils.lerp(0.25, 3.1, tOsc);
  return [rad * Math.cos(ang2), rad * Math.sin(ang2), (tOsc - 0.5) * 2.6];
}
const SHAPE_FNS = [torusPoint, saturnPoint, orbitPoint, spiralPoint];
export function positionOnShape(shapeFloat, angle) {
  const seg = Math.min(Math.floor(shapeFloat), 3);
  const f = shapeFloat - Math.floor(shapeFloat);
  const a = SHAPE_FNS[seg](angle);
  const b = (seg >= 3 ? torusPoint : SHAPE_FNS[seg + 1])(angle);
  return [THREE.MathUtils.lerp(a[0], b[0], f), THREE.MathUtils.lerp(a[1], b[1], f), THREE.MathUtils.lerp(a[2], b[2], f)];
}

export function createParticles(count, BASE_TILT_X, BASE_TILT_Z) {
  const particleGroup = new THREE.Group();
  particleGroup.rotation.x = BASE_TILT_X;
  particleGroup.rotation.z = BASE_TILT_Z;

  const shape0 = makeTorusShape(count, MAJOR_R, 0.36);
  const shape1 = makeSaturnDiskShape(count);
  const shape2 = makeOrbitRingsShape(count);
  const shape3 = makeSpiralShape(count);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) seeds[i] = Math.random();

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(shape0, 3));
  particleGeo.setAttribute('aShape1', new THREE.BufferAttribute(shape1, 3));
  particleGeo.setAttribute('aShape2', new THREE.BufferAttribute(shape2, 3));
  particleGeo.setAttribute('aShape3', new THREE.BufferAttribute(shape3, 3));
  particleGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const particleMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uShape: { value: 0 }, uTime: { value: 0 }, uOpacity: { value: 0 },
      uCursor: { value: new THREE.Vector3(0, 0, 0) }, uPush: { value: 0 }, uBrightness: { value: 1 },
    },
    vertexShader: `
      attribute vec3 aShape1, aShape2, aShape3;
      attribute float aSeed;
      uniform float uShape, uTime, uPush;
      uniform vec3 uCursor;
      varying float vAlpha, vSeed;
      void main() {
        float seg = floor(uShape);
        float f = fract(uShape);
        vec3 base;
        if (seg < 0.5) base = mix(position, aShape1, f);
        else if (seg < 1.5) base = mix(aShape1, aShape2, f);
        else if (seg < 2.5) base = mix(aShape2, aShape3, f);
        else base = mix(aShape3, position, f);

        vec3 toP = base - uCursor;
        float d = length(toP);
        base += normalize(toP + 0.0001) * (uPush * smoothstep(1.8, 0.0, d));
        base += vec3(sin(uTime * 0.6 + aSeed * 6.283), cos(uTime * 0.5 + aSeed * 6.283), sin(uTime * 0.4 + aSeed * 6.283)) * 0.02;

        vec4 mvPosition = modelViewMatrix * vec4(base, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float camDist = max(-mvPosition.z, 0.0);
        gl_PointSize = clamp((1.8 + aSeed * 2.0) * (280.0 / max(camDist, 1.0)), 0.0, 17.0);
        // the camera's flight path skims close to the swarm as it flies through — without this,
        // the points it passes right next to stack up additively into a blown-out white wash.
        float closeDim = smoothstep(0.5, 2.2, camDist);
        vAlpha = (0.32 + 0.38 * aSeed) * closeDim;
        vSeed = aSeed;
      }`,
    fragmentShader: `
      uniform float uOpacity, uBrightness;
      varying float vAlpha, vSeed;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float falloff = smoothstep(0.5, 0.0, d);
        vec3 color = mix(vec3(0.37, 0.69, 1.0), vec3(1.0, 1.0, 1.0), vSeed) * uBrightness;
        gl_FragColor = vec4(color, falloff * vAlpha * uOpacity);
      }`,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  particleGroup.add(particles);

  // the same traveling light, continuing its journey across whatever shape the swarm currently takes
  const cometLight = new THREE.PointLight(0xffffff, 0, 7, 2);
  particleGroup.add(cometLight);
  const cometBulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
  cometLight.add(cometBulb);
  const cometTrail = new THREE.Sprite(new THREE.SpriteMaterial({ map: trailTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  cometTrail.scale.set(0.9, 0.22, 1);
  cometLight.add(cometTrail);

  return { particleGroup, particles, particleMat, cometLight, cometBulb, cometTrail };
}

// Runs every frame: swarm uniforms (opacity, cursor push, time), base comet-light opacity (only
// actually visible once blended past the hero), and the swarm's gentle idle sway. Never a full
// unbounded spin, which would eventually turn a flat shape (the disk, the rings) edge-on to one of
// the fixed per-section camera angles and vanish.
export function updateParticlesVisuals(h, state, pointer) {
  h.particleGroup.visible = state.particleOpacity > 0.001;
  h.particleMat.uniforms.uOpacity.value = state.particleOpacity;
  h.particleMat.uniforms.uTime.value = state.now;
  h.particleMat.uniforms.uPush.value = state.particleOpacity > 0.01 ? 0.3 : 0;
  const cursorWorld = new THREE.Vector3(pointer.x, -pointer.y, 0.55).unproject(state.camera);
  h.particleMat.uniforms.uCursor.value.copy(cursorWorld);
  h.cometBulb.material.opacity = state.particleOpacity;
  h.cometTrail.material.opacity = state.particleOpacity * 0.85;
  h.cometLight.intensity = 7 * state.particleOpacity;
  h.particleGroup.rotation.y = Math.sin(state.now * 0.05) * 0.22;
}

// Past the hero: positions the comet light on whatever shape the swarm currently is, dimmed by
// distance to camera for the same bloom-whiteout reason as the hero's own travel light.
export function updateCometLight(h, state) {
  const cp = positionOnShape(state.blended.shape, state.travelAngle);
  h.cometLight.position.set(cp[0], cp[1], cp[2]);
  h.cometTrail.material.rotation = state.travelAngle * 0.3 + Math.PI / 2;
  const dim = proximityDim(state.camera, h.cometLight.getWorldPosition(new THREE.Vector3()));
  h.cometBulb.material.opacity = state.particleOpacity * dim;
  h.cometTrail.material.opacity = state.particleOpacity * 0.85 * dim;
  h.cometLight.intensity = 7 * state.particleOpacity * dim;
}
