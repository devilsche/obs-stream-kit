/* Race – fallender Regen: kurze Striche in einem Kasten um die Kamera, der mit ihr wandert; die Lage rechnet die Grafikkarte, es entsteht je Bild nichts Neues.
 *   createRain({ T, scene, rich, tone }) → { update(dt, cam, inside) }      inside 0…1 = im Tunnel, dort fällt keiner
 * Die Striche zeigen in Fahrtrichtung, je schneller die Kamera fährt: gezeichnet wird der Weg in einer festen Belichtungszeit gegenüber der Kamera. Im Auto bleiben sie draußen (dustfree.js). */
import * as THREE from 'three';
import { CAB, CABIN } from './dustfree.js';
import { still } from './core.js';
export function createRain({ scene, rich, tone }) {
  const N = [900, 2000, 3600][rich], B = new THREE.Vector3(30, 15, 30), g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seed[i] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
  const u = { ...CAB, off: { value: new THREE.Vector3() }, cam: { value: new THREE.Vector3() }, rel: { value: new THREE.Vector3(0, -9, 0) }, amt: { value: 1 }, tone: { value: new THREE.Color(...tone) }, B: { value: B } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 seed; uniform vec3 off, cam, rel, B; uniform float amt; varying float vA; varying vec2 vU; ${CABIN}
      void main(){ vec3 p = mod(seed.xyz * B + off * (.85 + .3 * seed.w) - cam, B) - .5 * B, c = p; vec3 w = rel * .016; float l = length(w); w *= min(l, .9) / max(l, 1e-4); vec3 e = c + cam;
        vec3 v1 = (viewMatrix * vec4(e, 1.)).xyz, v2 = (viewMatrix * vec4(e + w, 1.)).xyz; vec3 s = cross(v2 - v1, v1); float sl = length(s); s = sl > 1e-5 ? s / sl : vec3(1., 0., 0.); float d = max(.2, -v1.z), wd = .0022 + .00055 * d; vec3 v = mix(v1, v2, position.y) + s * position.x * wd;
        vU = position.xy; vec3 q = abs(p) / (.5 * B); vA = amt * smoothstep(1., .72, max(q.x, max(q.y, q.z))) * smoothstep(.5, 2.2, d) * (.55 + .45 * seed.w); gl_Position = projectionMatrix * vec4(outside(v), 1.); }`,
    fragmentShader: 'uniform vec3 tone; varying float vA; varying vec2 vU; void main(){ float a = max(vA, 0.) * max(0., 1. - vU.x * vU.x) * smoothstep(0., .25, vU.y) * smoothstep(1., .6, vU.y); gl_FragColor = vec4(tone * 1.75, a * .42); }' }));
  m.name = 'rain'; m.frustumCulled = false; m.renderOrder = 6; scene.add(m); const old = new THREE.Vector3(), wind = new THREE.Vector3(1.6, -9.4, 0.9), now = new THREE.Vector3(); let k = 1, first = true;
  return { mesh: m, update(dt, cam, inside = 0) {
    cam.getWorldPosition(now); if (dt > 0) { u.rel.value.copy(now).sub(old).divideScalar(Math.max(dt, 0.004)); if (first || u.rel.value.length() > 130) u.rel.value.set(0, 0, 0); u.rel.value.multiplyScalar(-1).add(wind); first = false; }   // Schnitt der Regie: kein Strich quer durchs Bild
    old.copy(now); u.cam.value.copy(now); if (!still) u.off.value.addScaledVector(wind, dt); u.off.value.set(u.off.value.x % 3000, u.off.value.y % 3000, u.off.value.z % 3000); k += ((inside > 0.3 ? 0 : 1) - k) * Math.min(1, dt * 6); u.amt.value = k; m.visible = k > 0.02;
  } };
}
