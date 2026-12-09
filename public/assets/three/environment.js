// Procedural sky used only as an IBL environment map (reflections on the torus), never rendered
// directly — a simple vertical gradient plus two faint colored bands.
import * as THREE from './vendor/three.module.min.js';

export function buildEnvironment(renderer) {
  const envScene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false,
    vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vPos;
      void main(){
        vec3 dir = normalize(vPos);
        float t = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 top = vec3(0.07, 0.10, 0.20);
        vec3 bottom = vec3(0.01, 0.02, 0.05);
        vec3 col = mix(bottom, top, t);
        float band1 = smoothstep(0.10, 0.0, abs(dir.y - 0.22));
        col += vec3(0.37, 0.69, 1.0) * band1 * 1.6;
        float band2 = smoothstep(0.12, 0.0, abs(dir.y + 0.35));
        col += vec3(0.55, 0.49, 1.0) * band2 * 1.2;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), mat);
  envScene.add(sphere);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0, 0.1, 40);
  pmrem.dispose();
  return rt.texture;
}
