/* Race – Explosionen und Kugeleinschläge.
 *   createBlast({ T, scene, sun }) → { boom(x, y, z, k, { crater, dust }), trace(m, u, i), strike(at, u, hit, sparks), update(dt, cam), clear() }
 *   boom    k = Größe (1 = Rakete). Blitz, Druckwelle am Boden, Feuerball, der zu Rauch erkaltet, Staubring, Brocken, Brandfleck (crater: ohne Fleck, dort liegt schon ein Trichter; torn: nur feine Krümel, die Platten fliegen in crater-view.js)
 *   trace   Wohin fliegt eine Kugel, die ihr Ziel verfehlt? m = Mündung, u = Richtung, i = Streckenpunkt → { x, y, z, l, mat } | null
 *   strike  Einschlag: at = { x, y, z, mat }, mat = 'car' | 'dirt' | 'stone' | 'wood' | 'rail' | 'steel'; bei 'car' bekommt das Blech ein Loch (cars.js hole)
 * Feuer und Rauch sind Flächen, die zur Kamera zeigen, in einem Zeichenaufruf (Instanzen, von hinten nach vorn). Feste Vorräte, es wächst nichts.
 * Wer weniger Bewegung eingestellt hat, sieht weder Blitz noch Druckwelle. */
import * as THREE from 'three';
import { still } from './core.js';
import { shade } from './shade.js';
const { sin, cos, PI, random, min, max, hypot, exp } = Math, r2 = () => random() - 0.5;
const VN = 'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }';
const EARTH = [0.42, 0.36, 0.28], STONE = [0.55, 0.54, 0.52], WOOD = [0.50, 0.36, 0.20];

export function createBlast({ T, scene, sun }) {
  // Lage samt Schlaglöchern und Wellen der Schotterstrecken
  const locate = (x, z, i, o) => { T.locate(x, z, i, o); if (T.bump) o.y += T.bump(o.s, o.q); return o; };
  const S = sun ? new THREE.Vector3(sun.x, sun.y, sun.z) : new THREE.Vector3(0.4, 0.8, 0.3), dusty = T?.def.sand ? [0.66, 0.46, 0.29] : EARTH;
  /* ---------- Feuer, Rauch, Blitz ---------- */
  // p = Lage und Größe; a = Alter 0…1, Zufall, Hitze (0 = nur Rauch), Deckkraft; c = Rauchfarbe, w = 1: Blitz
  const N = 260, P = Array.from({ length: N }, () => ({ life: 0 })), g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(2, 2), at = (n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }; let head = 0;
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); const A = at('p'), B = at('a'), C = at('c'); g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { sun: { value: S } },
    vertexShader: `attribute vec4 p, a, c; varying vec2 vU; varying vec4 vA, vC; varying vec3 vL; uniform vec3 sun; void main(){ vU = position.xy; vA = a; vC = c; vL = normalize((viewMatrix * vec4(sun, 0.)).xyz);
      vec4 m = viewMatrix * vec4(p.xyz, 1.); vA.w *= smoothstep(.7, 3.2, -m.z); float far = length(m.xyz); m.xy += position.xy * p.w; m.xyz *= 1. - min(.85, p.w * (1. + 1.6 * c.w) / far); gl_Position = projectionMatrix * m; }`,   // für die Tiefe um den Halbmesser zur Kamera gerückt (gleiche Stelle im Bild), sonst schneidet der Boden die Wolke gerade ab
    fragmentShader: `varying vec2 vU; varying vec4 vA, vC; varying vec3 vL; ${VN} void main(){ float r = length(vU); if (r > 1.) discard;
      if (vC.w > .5) { float an = atan(vU.y, vU.x) + vA.y * 6.28, ray = .55 + .45 * n(vec2(an * 3.2, vA.y * 90.)), f = pow(max(0., 1. - r / ray), 2.2) + .6 * exp(-r * r * 26.); f *= 1. - r; gl_FragColor = vec4(vec3(8.5, 5.6, 2.6) * f * vA.w, 0.); return; }
      float s = sin(vA.y * 6.28 + vA.x * .7), k = cos(vA.y * 6.28 + vA.x * .7); vec2 u = mat2(k, s, -s, k) * vU, o = vec2(vA.y * 37., vA.y * 71.); float t = vA.x;
      vec2 q = u * 1.7 + o - u * t * .5; q += .55 * vec2(n(q * 1.6 + t * 1.3), n(q * 1.6 + 9. - t * 1.1)) - .27; float d = n(q * 1.5) * .5 + n(q * 3.4) * .3 + n(q * 7.6) * .2;
      float body = 1. - r * r, al = smoothstep(.0, .42, body * 1.05 + (d - .5) * 1.25 - .32 - .35 * t * t) * vA.w; if (al < .004) discard;
      // Glut: innen und in den dichten Fetzen am längsten, sie erkaltet von außen nach innen
      float he = vA.z * clamp(1.25 - t * 3.1 + (d - .5) * 1.7 + (body - .6) * .5, 0., 1.); vec3 fire = mix(vec3(.75, .07, .012), mix(vec3(4.2, 1.25, .16), vec3(5., 2.7, .8), smoothstep(.55, 1., he)), smoothstep(.08, .55, he));
      vec3 no = normalize(vec3(vU + (d - .5) * .9, sqrt(max(.04, 1. - r * r)))); float li = .46 + .62 * max(0., dot(no, vL)) + .22 * (d - .5); float on = smoothstep(.02, .32, he);
      gl_FragColor = vec4((vC.rgb * li * (1. - on) + fire * on) * al, al * (1. - .35 * on)); }` });
  const cloud = new THREE.Mesh(g, mat); cloud.frustumCulled = false; cloud.renderOrder = 6; scene.add(cloud);
  function add(x, y, z, vx, vy, vz, size, grow, life, heat, alpha, c, o) { const p = P[head]; head = (head + 1) % N; Object.assign(p, { x, y, z, vx, vy, vz, size, grow, life, max: life, heat, alpha, c, seed: random(), flash: 0, drag: 2.2, rise: 0, wait: 0 }, o); return p; }
  /* ---------- Druckwelle ---------- */
  const wave = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u; void main(){ u = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float t; uniform vec3 c; varying vec2 u; ${VN} void main(){ float r = length(u), w = .10 + .22 * t, d = n(vec2(atan(u.y, u.x) * 5., r * 6. - t * 4.)); float al = smoothstep(1. - w, 1. - w * .35, r) * smoothstep(1., 1. - w * .3, r) * (.5 + .7 * d) * pow(1. - t, 1.4); gl_FragColor = vec4(c, al * .75); }` });
  const rings = Array.from({ length: 5 }, () => { const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), wave.clone()); o.visible = false; o.renderOrder = 4; scene.add(o); return { o, t: 9, k: 1 }; }); let rh = 0;
  /* ---------- Brandflecken: liegen auf der Fahrbahn auf ---------- */
  const R = 4, K = 26, I = []; for (let r = 0; r < R; r++) for (let k = 0; k < K; k++) { const n = (k + 1) % K, a = r * K + k, b = r * K + n; I.push(a, b, a + K, b, b + K, a + K); }
  const soot = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide, uniforms: { al: { value: 1 } }, vertexShader: 'attribute vec3 e; varying vec3 v; void main(){ v = e; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float al; varying vec3 v; ${VN} void main(){ float r = length(v.xy), a = atan(v.y, v.x), s = n(vec2(a * 7. + v.z, r * 2.)) * .5 + n(v.xy * 5. + v.z) * .5; float d = smoothstep(1., .12, r + (s - .5) * .75) * smoothstep(1., .86, r); gl_FragColor = vec4(vec3(.012, .011, .010), d * .86 * al); }` });
  const marks = Array.from({ length: 12 }, () => { const n = (R + 1) * K, b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); b.setAttribute('e', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); b.setIndex(I); const o = new THREE.Mesh(b, soot.clone()); o.visible = o.frustumCulled = false; o.renderOrder = 1; scene.add(o); return { o, t: 0 }; }), L = {}; let mh = 0;
  function mark(x, z, i, k) {
    const m = marks[mh]; mh = (mh + 1) % marks.length; const p = m.o.geometry.attributes.position, e = m.o.geometry.attributes.e, s = random() * 40; for (let r = 0; r <= R; r++) for (let n = 0; n < K; n++) { const a = n / K * 2 * PI, f = r / R, X = x + cos(a) * f * k, Z = z + sin(a) * f * k; locate(X, Z, i, L); p.setXYZ(r * K + n, X, L.y + (T.bump ? 0.045 : 0.022), Z); e.setXYZ(r * K + n, cos(a) * f, sin(a) * f, s); }
    p.needsUpdate = e.needsUpdate = true; m.t = 45; m.o.visible = true;
  }
  /* ---------- Brocken: fliegen im Bogen, springen auf, bleiben kurz liegen ---------- */
  const CN = 110, D = Array.from({ length: CN }, () => ({ life: 0 })), NIL = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4(), PV = new THREE.Vector3(), SV = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), col = new THREE.Color(); let ch = 0, fly = false;
  const lumps = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), shade(new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true })), CN); lumps.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lumps.frustumCulled = false; lumps.castShadow = true; for (let i = 0; i < CN; i++) { lumps.setMatrixAt(i, NIL); lumps.setColorAt(i, col.set(0x333333)); } scene.add(lumps);
  function lump(x, y, z, vx, vy, vz, s, c, i, life = 4, smoke = 0) { const o = D[ch]; lumps.setColorAt(ch, col.setRGB(...c)); lumps.instanceColor.needsUpdate = true; ch = (ch + 1) % CN; Object.assign(o, { x, y, z, vx, vy, vz, s, i, life, smoke, puff: 0, r: random() * 6, w: 6 + random() * 16 }); }

  function boom(x, y, z, k = 1, o = {}) {
    locate(x, z, -1, L); const i = L.i, on = Math.abs(L.q) < T.rail(i, L.q < 0 ? -1 : 1), y0 = on ? L.y : y - 0.3, dirt = T.loose(i) > 0.5 || !on || T.def.sand, du = o.dust || (dirt ? dusty : [0.42, 0.41, 0.40]), q = Math.sqrt(k); y = max(y, y0 + 0.4);
    if (!still) { add(x, y + 0.6, z, 0, 0, 0, 7.5 * k, 26 * k, 0.11, 0, 1, du, { flash: 1 }); add(x, y + 0.6, z, 0, 0, 0, 3 * k, 5, 0.2, 0, 0.7, du, { flash: 1 });
      const w = rings[rh]; rh = (rh + 1) % rings.length; w.t = 0; w.k = 10.5 * k; w.o.position.set(x, y0 + 0.12, z); w.o.material.uniforms.c.value.setRGB(...du.map((v) => min(1.1, v * 1.7))); const e = 1.5, h = (a, b) => { locate(x + a, z + b, i, L); return on ? L.y : y0; }; w.o.quaternion.setFromUnitVectors(SV.set(0, 1, 0), PV.set(h(-e, 0) - h(e, 0), 2 * e, h(0, -e) - h(0, e)).normalize()); w.o.visible = true; }
    // Staubring flach nach außen, zuerst (liegt hinter dem Feuer), dann Feuerball, der zu dunklem Rauch erkaltet
    for (let n = 0; n < 11; n++) { const a = (n + random()) / 11 * 2 * PI, s = (9 + random() * 7) * q; add(x + cos(a) * 0.6, y0 + 0.35, z + sin(a) * 0.6, cos(a) * s, 0.5 + random(), sin(a) * s, 0.7 * k, 2.1 * k, 1.1 + random() * 0.9, 0, 0.5, du, { drag: 2.6 }); }
    for (let n = 0; n < 15; n++) { const a = random() * 2 * PI, e = 0.15 + random() * 1.25, s = (3 + random() * 9) * q, g2 = 0.055 + random() * 0.09; add(x + r2(), y + 0.3 + random() * 0.7, z + r2(), cos(a) * cos(e) * s, sin(e) * s * 1.15, sin(a) * cos(e) * s, (0.9 + random() * 0.7) * k, (1.9 + random()) * k, 1.3 + random() * 1.3, 0.85 + random() * 0.3, 0.92, [g2, g2 * 0.95, g2 * 0.9], { drag: 3, rise: 2.6 + random() * 1.6 }); }
    for (let n = 0; n < 7; n++) { const g2 = 0.10 + random() * 0.10; add(x + r2() * 1.6 * k, y + 0.8 + random() * k, z + r2() * 1.6 * k, r2() * 1.4, 2.5 + random() * 3, r2() * 1.4, 1.2 * k, 1.35 * k, 2.6 + random() * 1.8, 0.35 * random(), 0.6, [g2, g2 * 0.97, g2 * 0.93], { drag: 1.1, rise: 1.4, wait: 0.12 + 0.25 * random() }); }
    for (let n = 0; n < 24; n++) { const a = random() * 2 * PI, s = (3 + random() * 9) * q, f = 0.6 + 0.6 * random(), big = random() ** 3; lump(x, y0 + 0.2, z, cos(a) * s, (4 + random() * 9) * q, sin(a) * s, (0.035 + (o.torn ? 0.045 : 0.13) * big) * q, dirt ? du.map((v) => v * f * 0.7) : n % 3 ? [0.05 * f, 0.05 * f, 0.052 * f] : EARTH.map((v) => v * f * 0.6), i, 2.5 + random() * 4, n < 5 ? 0.9 : 0); }
    if (on && !o.crater) mark(x, z, i, 2.9 * k);
  }

  function trace(m, u, i) {
    let x = m.x, y = m.y, z = m.z, l = 0; for (let n = 0; n < 60 && l < 130; n++) {
      l += 2.2; x = m.x + u.x * l; y = m.y + u.y * l; z = m.z + u.z * l; locate(x, z, i, L); i = L.i; const sd = L.q < 0 ? -1 : 1, e = Math.abs(L.q) - T.rail(i, sd);
      if (e > 0) { const s = T.solid(i, sd), top = s === 'stone' ? 1.6 : s === 'dirt' ? 1.2 : 1.05; if (y > L.y + top) { if (e < 6) continue; return null; } l -= min(2, e / max(0.15, Math.abs(u.x * -T.TZ[i] + u.z * T.TX[i]))); x = m.x + u.x * l; y = m.y + u.y * l; z = m.z + u.z * l; return { x, y: max(y, L.y + 0.1), z, l, mat: s }; }
      if (y < L.y + 0.03) { l -= min(2.1, (L.y - y) / max(0.02, -u.y)); return { x: m.x + u.x * l, y: L.y + 0.04, z: m.z + u.z * l, l, mat: T.loose(i) > 0.5 || L.q * L.q > 64 ? 'dirt' : 'stone' }; } } return null;
  }

  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), qi = new THREE.Quaternion(), eye = new THREE.Vector3();
  // Ein- und Austritt des Strahls am Kasten des Autos; null = geht daneben
  function entry(b, p, d) { let t0 = -1e9, t1 = 1e9; for (const [a, lo, hi] of [['x', -b.x, b.x], ['y', b.y0, b.y1], ['z', b.z0, b.z1]]) { if (Math.abs(d[a]) < 1e-5) { if (p[a] < lo || p[a] > hi) return null; continue; } const m = (lo - p[a]) / d[a], n = (hi - p[a]) / d[a]; t0 = max(t0, min(m, n)); t1 = min(t1, max(m, n)); } return t0 < t1 ? t0 : null; }
  function strike(at2, u, hit, sparks) {
    let { x, y, z, mat: m } = at2, vx = 0, vz = 0; if (eye.distanceToSquared(v1.set(x, y, z)) > 19600) return; const flash = (s) => { if (!still) add(x, y, z, vx, 0, vz, s, 1, 0.045, 0, 0.22, STONE, { flash: 1, drag: 0 }); };
    if (hit?.model) {
      const root = hit.model.root; qi.copy(root.quaternion).invert(); v1.sub(root.position).applyQuaternion(qi); v2.set(u.x, u.y, u.z).applyQuaternion(qi); const t = entry(hit.dims.box, v1, v2); vx = hit.cur.vx; vz = hit.cur.vz; if (t !== null) { v1.addScaledVector(v2, t); hit.model.hole?.(v1, v2); v1.applyQuaternion(root.quaternion).add(root.position); x = v1.x; y = v1.y; z = v1.z; }
      sparks(x, y, z, vx - u.x * 4, 0, vz - u.z * 4, 5); flash(0.24); add(x, y, z, vx * 0.8 - u.x * 2, 0.7, vz * 0.8 - u.z * 2, 0.07, 0.8, 0.35, 0, 0.35, STONE); return;
    }
    if (m === 'rail' || m === 'steel') { sparks(x, y, z, -u.x * 5, 0, -u.z * 5, 6); flash(0.28); add(x, y, z, 0, 0.5, 0, 0.08, 0.7, 0.4, 0, 0.3, STONE); return; }
    const c = m === 'wood' ? WOOD : m === 'dirt' ? dusty : STONE, up = m === 'dirt' ? 1 : 0.6; for (let n = 0; n < 3; n++) add(x, y + 0.05, z, r2() * 0.9 - u.x * 0.8, (1.2 + n * 1.5) * up, r2() * 0.9 - u.z * 0.8, 0.09, (0.9 + random() * 0.5) * up, 0.5 + random() * 0.35, 0, 0.6, c, { drag: 3.4 });
    for (let n = m === 'wood' ? 4 : 2; n > 0; n--) lump(x, y + 0.04, z, r2() * 3 - u.x * 2, 1.5 + random() * 3, r2() * 3 - u.z * 2, 0.012 + 0.02 * random(), c.map((v) => v * 0.6), at2.i ?? -1, 1.2); if (m === 'stone' && random() < 0.5) sparks(x, y, z, -u.x * 3, 0, -u.z * 3, 2);
  }

  const order = []; let live = 0;
  function update(dt, cam) {
    eye.copy(cam.position); order.length = 0; for (const p of P) {
      if (p.life <= 0) continue; if (p.wait > 0) { p.wait -= dt; continue; } p.life -= dt; if (p.life <= 0) continue; const f = exp(-p.drag * dt); p.vx *= f; p.vz *= f; p.vy = p.vy * f + p.rise * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const age = 1 - p.life / p.max; p.size += p.grow * dt * (p.flash ? 1 : 1.5 - age); p.d = (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2; order.push(p);
    }
    order.sort((a, b) => b.d - a.d); order.forEach((p, i) => { const t = 1 - p.life / p.max; A.setXYZW(i, p.x, p.y, p.z, p.size); B.setXYZW(i, t, p.seed, p.heat, p.alpha * (p.flash ? (1 - t) : min(1, t * 14) * min(1, (1 - t) * 1.9))); C.setXYZW(i, p.c[0], p.c[1], p.c[2], p.flash); }); g.instanceCount = order.length; if (order.length || live) A.needsUpdate = B.needsUpdate = C.needsUpdate = true; live = order.length;
    for (const w of rings) { if (w.t > 1) continue; w.t += dt / 0.42; w.o.visible = w.t < 1; const e = 1 - (1 - min(1, w.t)) ** 2.4; w.o.scale.setScalar(max(0.01, e * w.k)); w.o.material.uniforms.t.value = min(1, w.t); }
    for (const m of marks) { if (m.t <= 0) continue; m.t -= dt; m.o.visible = m.t > 0; m.o.material.uniforms.al.value = min(1, m.t / 6); }
    let any = false; for (let i = 0; i < CN; i++) {
      const o = D[i]; if (o.life <= 0) continue; any = true; o.life -= dt; if (o.life <= 0) { lumps.setMatrixAt(i, NIL); continue; } o.vy -= 9.8 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.r += o.w * dt; locate(o.x, o.z, o.i, L); const fl = Math.abs(L.q) < T.rail(L.i, L.q < 0 ? -1 : 1) + 2 ? L.y : T.ground(o.x, o.z); o.i = L.i;
      if (o.y < fl + o.s * 0.5) { o.y = fl + o.s * 0.5; o.vy = o.vy < -1 ? -o.vy * 0.3 : 0; o.vx *= 0.55; o.vz *= 0.55; o.w *= o.vy ? 0.6 : 0; }
      if (o.smoke > 0 && (o.smoke -= dt) > 0 && (o.puff -= dt) < 0) { o.puff = 0.035; add(o.x, o.y, o.z, 0, 0.3, 0, 0.11, 0.55, 0.9, 0.42 * o.smoke, 0.4, [0.14, 0.13, 0.12]); }
      const s = o.s * min(1, o.life * 2); lumps.setMatrixAt(i, M.compose(PV.set(o.x, o.y, o.z), Q.setFromEuler(E.set(o.r, o.r * 0.6, 0)), SV.set(s * 1.3, s * 0.8, s)));
    } if (any || fly) lumps.instanceMatrix.needsUpdate = true; fly = any;
  }
  function clear() { for (const p of P) p.life = 0; g.instanceCount = 0; for (const w of rings) { w.t = 9; w.o.visible = false; } for (const m of marks) { m.t = 0; m.o.visible = false; } D.forEach((o, i) => { o.life = 0; lumps.setMatrixAt(i, NIL); }); lumps.instanceMatrix.needsUpdate = true; }
  return { boom, trace, strike, update, clear, get live() { return live; } };
}
