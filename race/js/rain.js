/* Race – fallender Regen: kurze Striche in einem Kasten um die Kamera, der mit ihr wandert; die Lage rechnet die Grafikkarte, es entsteht je Bild nichts Neues.
 *   createRain({ T, scene, rich, tone, snow }) → { update(dt, cam, inside) }      inside 0…1 = im Tunnel, dort fällt keiner
 * Die Striche zeigen in Fahrtrichtung, je schneller die Kamera fährt: gezeichnet wird der Weg in einer festen Belichtungszeit gegenüber der Kamera. Im Auto bleiben sie draußen (dustfree.js),
 * nur im offenen Auto (specs.js airy) fällt es auch zwischen Lenkrad und Augen: dort kommt ein zweiter, kleiner und dichter Kasten dazu. Hinter einer Frontscheibe (airy < 1) weht der Fahrtwind den Regen über die Köpfe. */
import * as THREE from 'three';
import { CAB, CABIN, OPEN } from './dustfree.js';
import { still } from './core.js';
export function createRain({ scene, rich, tone, snow = 0 }) {
  const NEAR = new THREE.Vector3(4.4, 2.6, 4.4), rel = { value: new THREE.Vector3(0, -9, 0) }, off = { value: new THREE.Vector3() }, eye = { value: new THREE.Vector3() };
  function field(N, B, close) {
    const g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seed[i] = Math.random();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
    const u = { ...CAB, off, cam: eye, rel, amt: { value: 1 }, air: OPEN, tone: { value: new THREE.Color(...tone) }, B: { value: B } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
      vertexShader: `attribute vec4 seed; uniform vec3 off, cam, rel, B; uniform float amt, air; varying float vA; varying vec2 vU; ${CABIN}
        void main(){ vec3 p = mod(seed.xyz * B + off * (.85 + .3 * seed.w) - cam, B) - .5 * B, c = p; vec3 w = rel * ${snow ? '.007' : '.016'}; float l = length(w); w *= min(l, ${snow ? '.5' : '.9'}) / max(l, 1e-4);${snow ? ' w.y -= .022 + .02 * seed.w; c.xz += .35 * vec2(sin(p.y * 1.7 + seed.w * 40.), cos(p.y * 1.3 + seed.w * 23.));' : ''} vec3 e = c + cam;
          vec3 v1 = (viewMatrix * vec4(e, 1.)).xyz, v2 = (viewMatrix * vec4(e + w, 1.)).xyz; vec3 s = cross(v2 - v1, v1); float sl = length(s); s = sl > 1e-5 ? s / sl : vec3(1., 0., 0.); float d = max(.2, -v1.z), wd = ${snow ? (close ? '.004 + .0006 * d' : '.010 + .0009 * d') : close ? '.0011 + .0006 * d' : '.0022 + .00055 * d'}; vec3 v = mix(v1, v2, position.y) + s * position.x * wd;
          vU = position.xy; vec3 q = abs(p) / (.5 * B); vA = amt * smoothstep(1., .72, max(q.x, max(q.y, q.z))) * ${close ? 'smoothstep(.22, .5, d)' : 'mix(smoothstep(.5, 2.2, d), smoothstep(.3, .9, d), step(.99, air))'} * (.55 + .45 * seed.w); gl_Position = projectionMatrix * vec4(${close ? 'v' : 'air > .99 ? v : outside(v)'}, 1.); }`,
      fragmentShader: snow ? `uniform vec3 tone; varying float vA; varying vec2 vU; void main(){ float r = length(vec2(vU.x, vU.y * 2. - 1.)), a = max(vA, 0.) * smoothstep(1., .25, r); gl_FragColor = vec4(tone * 1.45, a * .9); }` : 'uniform vec3 tone; varying float vA; varying vec2 vU; void main(){ float a = max(vA, 0.) * max(0., 1. - vU.x * vU.x) * smoothstep(0., .25, vU.y) * smoothstep(1., .6, vU.y); gl_FragColor = vec4(tone * 1.75, a * .42); }' }));
    m.name = 'rain'; m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return { m, u };
  }
  const main = field((snow ? [1400, 3200, 5600] : [900, 2000, 3600])[rich], new THREE.Vector3(30, 15, 30), false), inner = field([260, 420, 560][rich], NEAR, true), old = new THREE.Vector3(), wind = snow ? new THREE.Vector3(1.1, -1.7, 0.6) : new THREE.Vector3(1.6, -9.4, 0.9), now = new THREE.Vector3(); let k = 1, first = true;
  return { mesh: main.m, near: inner.m, update(dt, cam, inside = 0) {
    cam.getWorldPosition(now); let v = 0; if (dt > 0) { rel.value.copy(now).sub(old).divideScalar(Math.max(dt, 0.004)); if (first || rel.value.length() > 130) rel.value.set(0, 0, 0); v = rel.value.length(); rel.value.multiplyScalar(-1).add(wind); first = false; }   // Schnitt der Regie: kein Strich quer durchs Bild
    old.copy(now); eye.value.copy(now); if (!still) off.value.addScaledVector(wind, dt); off.value.set(off.value.x % 3000, off.value.y % 3000, off.value.z % 3000); k += ((inside > 0.3 ? 0 : 1) - k) * Math.min(1, dt * 6); main.u.amt.value = k; main.m.visible = k > 0.02;
    const o = OPEN.value, a = k * (o >= 0.99 ? 1 : o > 0 ? Math.max(0, 1 - v / 13) : 0); if (dt > 0 || !o) inner.u.amt.value = a; inner.m.visible = inner.u.amt.value > 0.02;
  } };
}
