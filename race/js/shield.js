/* Race – Schild eines Autos (gifts.js): dünne, nur am Rand leuchtende Hülle um die Karosserie; zerspringt beim Treffer in einer kurzen Welle.
 *   createShields(scene) → { show(dt, cars), clear() }      fester Vorrat, je Auto ein Netz */
import * as THREE from 'three';
import { still } from './core.js';
const { max, min } = Math, MAX = 12;

export function createShields(scene) {
  // Kasten mit runden Kanten statt Kugel: liegt um das Auto wie eine zweite Haut
  const g = new THREE.SphereGeometry(1, 48, 28), p = g.attributes.position, e = 0.62; for (let i = 0; i < p.count; i++) { const f = (v) => Math.sign(v) * Math.abs(v) ** e; p.setXYZ(i, f(p.getX(i)), f(p.getY(i)), f(p.getZ(i))); } g.computeVertexNormals();
  const make = () => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { on: { value: 0 }, hit: { value: 0 }, clock: { value: 0 } },
    vertexShader: `uniform float hit; varying vec3 n, v, o; void main(){ o = position; vec4 w = modelViewMatrix * vec4(position * (1. + hit * .22), 1.); n = normalize(normalMatrix * normal); v = normalize(-w.xyz); gl_Position = projectionMatrix * w; }`,
    fragmentShader: `uniform float on, hit, clock; varying vec3 n, v, o; void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(v))), 3.4), b = smoothstep(.93, 1., sin(o.z * 5. - clock * 3.5)); gl_FragColor = vec4(vec3(.35, .95, 2.2) * (f * .6 + b * .07 + .006) * on + vec3(1.6, 2.4, 3.2) * hit * (1. - hit) * (f * 2.4 + .1), 1.); }` })); m.visible = false; m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m; };
  const pool = [], state = new WeakMap(); let clock = 0;
  function show(dt, cars) {
    clock = (clock + dt) % 1000; let n = 0;
    for (const c of cars) {
      if (!c.model) continue; let s = state.get(c); if (!s) { if (!c.shield) continue; state.set(c, s = { on: 0, hit: 1, was: false }); } if (s.was && !c.shield) s.hit = 0; s.was = !!c.shield;
      s.on = max(0, min(1, s.on + (c.shield ? dt * 3 : -dt * 5))); s.hit = min(1, s.hit + dt * 2.2); if ((s.on <= 0 && s.hit >= 1) || n >= MAX) continue;
      const m = pool[n] ||= make(), b = c.dims.box, u = m.material.uniforms; n++; m.visible = true; m.scale.set(b.x + 0.2, (b.y1 - b.y0) / 2 + 0.16, (b.z1 - b.z0) / 2 + 0.2); m.quaternion.copy(c.model.root.quaternion); m.position.set(0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2).applyQuaternion(m.quaternion).add(c.model.root.position); u.on.value = s.on; u.hit.value = still ? 1 : s.hit; u.clock.value = still ? 0 : clock;
    }
    for (let k = n; k < pool.length; k++) pool[k].visible = false;
  }
  return { show, clear() { for (const m of pool) m.visible = false; } };
}
