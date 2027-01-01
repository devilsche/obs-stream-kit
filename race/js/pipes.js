/* Race – Auspuffmündungen je Auto und die Flammen daraus (Boost, Powerups).
 *   PIPES[id] = { at: [[x, y, z], …], d: Richtung (Grundeinstellung nach hinten, x zeigt je Seite nach außen), r: Halbmesser, ev: Elektroauto }   Maße in Autoachsen, x + = links
 *   createFlames(scene) → { show(dt, cars, cam), clear() }      brennt, solange c.boost (orange) oder c.fleet (blau) gesetzt ist
 * Motoraufbauten auf der Haube (guns-view.js) melden ihre kurzen Rohre über c.zoom; dann schlagen die Flammen auch vorn heraus.
 * Eine Flamme ist eine Reihe weicher Scheiben entlang des Rohrs, alle in einem Zeichenaufruf: sie sieht von hinten wie von der Seite rund aus. Fester Vorrat. */
import * as THREE from 'three';
import { still } from './core.js';

export const PIPES = {
  m3: { at: [[0.47, 0.31, -2.26], [0.38, 0.31, -2.26]], r: 0.034 },
  sf90: { at: [[0.23, 0.62, -2.24], [-0.23, 0.62, -2.24]], r: 0.06 },
  e190: { at: [[0.41, 0.32, -2.36], [0.32, 0.32, -2.34]], r: 0.034 },
  b2002: { at: [[-0.45, 0.3, -2.25]] },
  s30: { at: [[0.55, 0.25, -1.97], [0.55, 0.17, -1.95]], r: 0.034 },
  delta: { at: [[0.62, 0.31, -1.84]] },
  gtv6: { at: [[0.57, 0.32, -2.13]] },
  mach1: { at: [[0.5, 0.32, -2.27], [0.44, 0.32, -2.29], [-0.43, 0.32, -2.29], [-0.49, 0.32, -2.28]], r: 0.034 },
  firebird: { at: [[0.66, 0.3, -2.29], [-0.65, 0.3, -2.27]] },
  charger: { at: [[0.46, 0.42, -2.7], [-0.46, 0.42, -2.7]] },
  camaro: { at: [[0.6, 0.35, -2.21], [-0.61, 0.35, -2.21]] },
  cuda: { at: [[0.4, 0.31, -2.14], [-0.4, 0.31, -2.14]] },
  e92: { at: [[0.34, 0.23, -2.38], [0.26, 0.23, -2.4], [-0.25, 0.23, -2.4], [-0.33, 0.23, -2.4]] },
  c911: { at: [[0.14, 0.25, -2.25], [-0.14, 0.25, -2.25]] },
  m2: { at: [[0.42, 0.29, -2.25], [0.33, 0.29, -2.27], [-0.33, 0.29, -2.27], [-0.42, 0.29, -2.24]] },
  g81: { at: [[0.39, 0.34, -2.48], [0.28, 0.34, -2.49], [-0.27, 0.34, -2.49], [-0.38, 0.34, -2.48]] },
  r35: { at: [[0.7, 0.34, -2.2], [0.57, 0.34, -2.25], [-0.57, 0.34, -2.25], [-0.71, 0.34, -2.2]] },
  gt4: { at: [[0.29, 0.24, -2.12], [-0.3, 0.24, -2.12]] },
  nissanz: { at: [[0.42, 0.29, -2.08], [-0.41, 0.29, -2.08]] },
  evo9: { at: [[-0.55, 0.27, -2.19]], r: 0.06 },
  p918: { at: [[0.32, 0.97, -1.09], [-0.31, 0.97, -1.09]], d: [0, 0.8, -0.6] },
  t1: { at: [[-0.48, 0.33, -2.11]] },
  t2: { at: [[-0.52, 0.31, -2.14]] },
  t3: { at: [[-0.44, 0.3, -2.17]] },
  sprinter: { at: [[0.58, 0.31, -3.0]] },
  daily: { at: [[0.59, 0.24, -2.79]] },
  f849: { at: [[0.25, 0.65, -2.19], [-0.25, 0.65, -2.19]], r: 0.06 },
  one1: { at: [[0, 0.3, -2.14]] },
  revuelto: { at: [[0.22, 0.75, -2.32], [0.12, 0.75, -2.32], [-0.13, 0.75, -2.32], [-0.22, 0.75, -2.32]], r: 0.06 },
  f40: { at: [[0.1, 0.32, -2.07], [0, 0.32, -2.08], [-0.1, 0.32, -2.07]] },
  laferrari: { at: [[0.74, 0.31, -2.04], [0.63, 0.31, -2.06], [-0.63, 0.31, -2.06], [-0.74, 0.31, -2.06]], r: 0.034 },
  gt3r: { at: [[0.06, 0.32, -2.3], [-0.05, 0.32, -2.3]] },
  f296: { at: [[0.26, 0.6, -2.13], [-0.26, 0.6, -2.13]] },
  p917: { at: [[0.25, 0.22, -1.56], [-0.25, 0.22, -1.56]] },
  golf1: { at: [[0.45, 0.19, -1.9], [0.36, 0.19, -1.9]], r: 0.034 },
  e36: { at: [[0.49, 0.32, -2.35], [0.36, 0.32, -2.34]] },
  e30: { at: [[0.44, 0.23, -2.29]], r: 0.06 },
  e34: { at: [[0.63, 0.27, -2.43], [0.54, 0.27, -2.43]] },
  civic: { at: [[-0.36, 0.22, -2.09]], r: 0.06 },
  s180: { at: [[0.5, 0.2, -2.23]], r: 0.06 },
  t1low: { at: [[0.2, 0.2, -2.08], [-0.2, 0.2, -2.07]] },
  moon: { at: [[-0.42, 0.24, -2.06]], r: 0.06 },
  z350: { at: [[0.39, 0.25, -2.15], [-0.39, 0.25, -2.15]] },
  golf2: { at: [[0.05, 0.27, -1.97], [-0.05, 0.27, -1.89]] },
  golf3: { at: [[0.43, 0.26, -2.04], [-0.43, 0.26, -2.04]] },
  w201: { at: [[0.51, 0.24, -2.33], [0.39, 0.24, -2.33], [-0.39, 0.24, -2.33], [-0.5, 0.24, -2.33]] },
  te500: { at: [[0.59, 0.2, -2.45], [0.47, 0.2, -2.45], [-0.47, 0.2, -2.45], [-0.59, 0.2, -2.45]] },
  rs2: { at: [[0.49, 0.15, -2.29], [0.38, 0.15, -2.29], [-0.37, 0.15, -2.29], [-0.48, 0.15, -2.29]] },
  passat: { at: [[0.52, 0.21, -2.32], [0.41, 0.21, -2.32], [-0.41, 0.21, -2.32], [-0.52, 0.21, -2.32]] },
  f126: { at: [[0.3, 0.25, -1.79], [0.17, 0.25, -1.77]] },
  mini: { at: [[0.06, 0.23, -1.64], [-0.05, 0.23, -1.7]] },
  ibiza: { at: [[0.44, 0.29, -1.96], [-0.44, 0.29, -1.96]], r: 0.06 },
  trabant: { at: [[-0.3, 0.14, -1.91]], r: 0.06 },
  f500: { at: [[0.2, 0.14, -1.5], [0.12, 0.14, -1.6]], r: 0.034 },
  corsa: { at: [[-0.33, 0.24, -1.87], [-0.43, 0.24, -1.87]] },
  p205: { at: [[0, 0.23, -1.95]], r: 0.06 },
  zima: { at: [[0.46, 0.38, -1.8]] },
  mirado: { at: [[0.46, 0.28, -2.37], [-0.46, 0.28, -2.37]] },
  pbuggy: { at: [[-0.178, 0.592, -2.01]], d: [-0.2, 0.2, -0.95], r: 0.024 },
  rony: { at: [[0.52, 0.53, -2.46], [0.42, 0.53, -2.46]] },
  dacia: { at: [[-0.467, 0.243, -2.14]], r: 0.03 },
  foodtrk: { at: [[0.45, 0.24, -3.61]] },
  couperb: { at: [[-0.57, 0.37, -2.29], [-0.64, 0.38, -2.29]], r: 0.034 },
  blanc: { at: [[0.67, 0.44, -2.45], [-0.67, 0.44, -2.45]] },
  uaz: { at: [[0.3, 0.5, -1.94]] },
  ponyc: { at: [[0.5, 0.39, -2.01], [-0.49, 0.39, -2.05]] },
  porter: { at: [[0.31, 0.37, -2.5]] },
  brdm: { at: [[0.47, 0.62, -2.57], [-0.49, 0.62, -2.57]] },
  tukshai: { at: [[0.34, 0.22, -1.41]] },
  belair: { at: [[0.93, 0.22, -0.9], [-0.93, 0.22, -0.9]] },
  chevelle: { at: [[0.9, 0.19, -0.89], [-0.9, 0.19, -0.89]], r: 0.06 },
  impala: { at: [[0.95, 0.17, -0.94], [-0.95, 0.17, -0.94]], r: 0.06 },
  eldorado: { at: [[0.98, 0.2, -1.03], [-0.98, 0.2, -1.03]], r: 0.034 },
  bonneville: { at: [[0.94, 0.2, -0.78], [-0.94, 0.2, -0.78]], r: 0.06 },
  stang: { at: [[0.9, 0.26, -0.76], [-0.9, 0.26, -0.76]], d: [0.85, 0, -0.53], r: 0.06 },
  vette: { at: [[0.84, 0.16, -0.8], [-0.84, 0.16, -0.8]], d: [0.2, 0, -0.98] },
  capri: { at: [[0.99, 0.1, -0.17]], d: [0.85, 0, -0.53] },
  a4dtm: { at: [[0.83, 0.2, -0.81], [-0.83, 0.2, -0.81]], d: [0.85, 0, -0.53] },
  ct680: { at: [[1.18, 3.5, 0.69], [-1.18, 3.5, 0.69]], d: [0, 0.75, -0.66], r: 0.06 },
  ural: { at: [[1.1, 0.57, 0.94]], d: [0.85, 0, -0.53] },
  xf95: { at: [[1.0, 0.38, 1.1]], d: [0.85, 0, -0.53] },
  vnl: { at: [[1.16, 0.45, -1.3], [-1.16, 0.45, -1.3]] },
  elcamino: { at: [[0.59, 1.44, -1.03], [-0.59, 1.44, -1.03]], d: [0, 0.3, -0.95], r: 0.06 },
  hotrod: { at: [[0.74, 0.64, 0.4], [-0.74, 0.64, 0.4]], d: [0.3, 0.05, -0.95], r: 0.06 },
  pubgpick: { at: [[0.97, 0.69, -2.03], [-0.97, 0.69, -2.03]], d: [0.85, 0, -0.53] },
  fhr: { at: [[-1.2, 0.55, -0.75]], d: [0.85, 0, -0.53], r: 0.06 },
  naftal: { at: [[-1.05, 0.4, -0.55]], d: [0.85, 0, -0.53], r: 0.06 },
  scania: { at: [[-1.05, 0.45, -0.45]], d: [0.85, 0, -0.53], r: 0.06 },
  idbuzz: { at: [[0.62, 0.42, -2.3], [-0.62, 0.42, -2.3]], ev: true }, picobus: { at: [[0.5, 0.42, -2.35], [-0.5, 0.42, -2.35]], ev: true },
};
const BACK = [0, 0.04, -1], MAX = 150, DISCS = 20, { min, max, random, sin } = Math;

/* Mündungen eines Autos als [x, y, z, dx, dy, dz, r]; hinter einem unbekannten Auto zwei Flammen unter dem Heck */
export function pipes(id, box) {
  const p = PIPES[id] || { at: [[0.45, 0.32, box.z0], [-0.45, 0.32, box.z0]] }, d = p.d || BACK, l = Math.hypot(...d); return p.at.map(([x, y, z]) => [x, y, z, d[0] * (x < 0 ? -1 : 1) / l, d[1] / l, d[2] / l, p.r || 0.045]);
}

export function createFlames(scene) {
  const g = new THREE.InstancedBufferGeometry(), pos = [], idx = []; for (let k = 0; k < DISCS; k++) { const t = k / (DISCS - 1), o = k * 4; pos.push(-1, -1, t, 1, -1, t, 1, 1, t, -1, 1, t); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const at = (n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }, P = at('p'), D = at('d'), A = at('a'); g.instanceCount = 0;
  // p = Mündung, Halbmesser · d = Richtung, Länge · a = Zufall, Stärke, blau, Uhr
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 p, d, a; varying vec2 u; varying float t; varying vec4 vA; void main(){ u = position.xy; t = position.z; vA = a; float r = p.w * (1.15 + 2.3 * sin(min(1., t * 1.5) * 2.2) * (1. - t * .55)) * (.75 + .25 * a.y);
      vec3 w = p.xyz + d.xyz * d.w * t; w += .05 * t * vec3(sin(a.w * 31. + a.x * 9. + t * 7.), cos(a.w * 27. + a.x * 5. + t * 6.), sin(a.w * 23. + a.x)) * d.w; vec4 v = viewMatrix * vec4(w, 1.); v.xy += position.xy * r; gl_Position = projectionMatrix * v; vA.y *= smoothstep(.25, .9, -v.z); }`,
    fragmentShader: `varying vec2 u; varying float t; varying vec4 vA; float h(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ float r = length(u); if (r > 1.) discard; float b = n(u * 2.3 + vec2(vA.x * 40., t * 5. - vA.w * 17.)), s = pow(1. - r, 1.7) * mix(1., .35 + 1.1 * b, smoothstep(.1, .7, t)) * pow(1. - t, .8);
        vec3 root = vec3(1.1, 2.4, 6.5), mid = mix(vec3(6.5, 3.2, .8), vec3(.7, 2.6, 7.), vA.z), end = mix(vec3(3.6, .75, .1), vec3(.25, .7, 3.6), vA.z); vec3 c = mix(mix(root, mid, smoothstep(0., .22, t)), end, smoothstep(.3, .9, t)); gl_FragColor = vec4(c * s * vA.y * .34, 1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; scene.add(mesh); const V = new THREE.Vector3(), N = new THREE.Vector3(), known = new WeakMap(); let clock = 0;
  function show(dt, cars, cam) {
    clock = (clock + dt) % 1000; let n = 0;
    for (const c of cars) {
      const want = c.model && (c.boost || c.fleet) ? 1 : 0, f = c.burn = max(0, min(1, (c.burn || 0) + (want ? dt * 9 : -dt * 4))); if (want) c.blue = c.boost ? 0 : 1; if (f < 0.02 || !c.model || n >= MAX) continue; const root = c.model.root; if (root.position.distanceToSquared(cam.position) > 62500) continue;
      let l = known.get(c); if (!l) known.set(c, l = pipes(c.kind, c.dims.box)); const ev = PIPES[c.kind]?.ev, all = c.zoom ? [...l, ...c.zoom] : l;
      for (const [k, q] of all.entries()) { if (n >= MAX) break; const o = n * 4, wob = still ? 1 : 0.82 + 0.18 * sin(clock * (37 + k * 5) + k * 2.1) + 0.12 * (random() - 0.5); V.set(q[0], q[1], q[2]).applyQuaternion(root.quaternion).add(root.position); N.set(q[3], q[4], q[5]).applyQuaternion(root.quaternion);
        P.array.set([V.x, V.y, V.z, q[6]], o); D.array.set([N.x, N.y, N.z, (q[7] || 0.55 + q[6] * 11) * f * wob], o); A.array.set([(k * 0.37 + (c.slot || 0) * 0.19) % 1, f * (ev ? 0.7 : 1), ev ? 1 : c.blue, still ? 0 : clock], o); n++; }
    }
    g.instanceCount = n; mesh.visible = n > 0; if (n) P.needsUpdate = D.needsUpdate = A.needsUpdate = true;
  }
  return { show, clear() { g.instanceCount = 0; mesh.visible = false; } };
}
