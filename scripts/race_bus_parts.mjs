/* Race – Bausatz für die Bullis: Cockpit, Sitze, Verkleidung und Anbauteile, die den Modellen fehlen. Wird von
 * scripts/build_race_cars.mjs aufgerufen (Regel parts), die Teile landen im Modell wie alle anderen (Lenkrad und Spiegel
 * werden dort herausgelöst, Fahrerprüfung und Schäden rechnen mit).
 *   build(name, { body, ground, mid, material }) → Teile wie aus gather(): { mat, name, full, key, role, inn, look, P, Q, U, I, lo, hi }
 * Alle Maße in Autoachsen: +x links, +y oben, +z vorn, Ursprung am Boden zwischen den Achsen, Meter. */
import * as THREE from '../race/vendor/three.module.js';
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;

/* ---------- Werkstoffe: [Oberfläche aus race/js/cabin.js oder null, Farbe, Metall, Rauheit] ---------- */
const MATS = {
  chrome: [null, '#dfe2e5', 1, 0.14], alu: [null, '#a9adb1', 0.85, 0.38], black: [null, '#0d0d0f', 0, 0.45], dark: ['plastic', '#1b1c1f'], rubber: ['plastic', '#242427'], ivory: [null, '#e9dfc4', 0, 0.3], glassblack: [null, '#050607', 0, 0.3], white: [null, '#ece6d6', 0, 0.35], red: [null, '#b3201a', 0, 0.35], lampwarm: [null, '#f1ead2', 0, 0.2], green: [null, '#3f7a3a', 0, 0.7], yellow: [null, '#f0b323', 0, 0.5]
};

/* ---------- Grundkörper ---------- */
// Normalen glätten, Kanten schärfer als der Winkel bleiben hart
function crease(g, deg = 35) {
  const s = g.index ? g.toNonIndexed() : g, p = s.attributes.position, n = p.count, F = [], at = new Map(), N = new Float32Array(n * 3), c = Math.cos(deg * Math.PI / 180), a = V(), b = V(), d = V(); for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); d.fromBufferAttribute(p, i + 2).sub(a); F.push(b.clone().cross(d)); }
  const key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e5)).join(); for (let i = 0; i < n; i++) { const k = key(i); if (!at.has(k)) at.set(k, []); at.get(k).push((i / 3) | 0); }
  const U = F.map((f) => f.clone().normalize()); for (let i = 0; i < n; i++) { const f = (i / 3) | 0; a.set(0, 0, 0); for (const j of at.get(key(i))) if (U[j].dot(U[f]) > c) a.add(F[j]); a.normalize().toArray(N, i * 3); } s.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return s;
}
// Quader mit runden Kanten; f(x, y, z) verformt ihn danach (Polster, Falten)
function box(w, h, d, r = 0.01, n = [6, 6, 6], f) {
  const g = new THREE.BoxGeometry(w, h, d, ...n), p = g.attributes.position, q = V(), c = V(), H = V(w / 2, h / 2, d / 2); r = Math.min(r, w / 2, h / 2, d / 2);
  // Unterteilung an die Rundung legen: äußerste Reihe zusammendrücken
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); [0, 1, 2].forEach((k) => { const h2 = H.getComponent(k), t = q.getComponent(k) / h2, m = n[k]; if (m > 3) { const j = Math.round((t + 1) / 2 * m), e = [0, r * 0.3 / h2, r / h2]; let v = j <= 2 ? -1 + e[j] : j >= m - 2 ? 1 - e[m - j] : lerp(-1 + e[2], 1 - e[2], (j - 2) / (m - 4)); q.setComponent(k, v * h2); } }); c.copy(q).clamp(V(-H.x + r, -H.y + r, -H.z + r), V(H.x - r, H.y - r, H.z - r)); q.sub(c); const l = q.length(); if (l > 1e-9) q.multiplyScalar(r / l); q.add(c); if (f) f(q); p.setXYZ(i, q.x, q.y, q.z); }
  return crease(g, 50);
}
const cyl = (r0, r1, h, n = 24, open = false) => crease(new THREE.CylinderGeometry(r0, r1, h, n, 1, open), 40), ball = (r, n = 18) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), torus = (R, r, a = 12, b = 64, arc = TAU) => new THREE.TorusGeometry(R, r, a, b, arc);
const tube = (pts, r, n = 40, m = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n, r, m);
// Leiste: Querschnitt [(y, z), …] entlang x gezogen, dz(x) biegt sie (Armaturenbrett folgt der Front)
function sweep(prof, x0, x1, n, dz = () => 0, deg = 30) {
  const P = [], I = [], m = prof.length; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); for (const [y, z] of prof) P.push(x, y, z + dz(x)); } for (let i = 0; i < n; i++) for (let j = 0; j + 1 < m; j++) { const a = i * m + j, b = a + m; I.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const e of [0, n]) { const c = P.length / 3; let y = 0, z = 0; for (const q of prof) { y += q[0] / m; z += q[1] / m; } const x = lerp(x0, x1, e / n); P.push(x, y, z + dz(x)); for (let j = 0; j + 1 < m; j++) { const a = e * m + j; e ? I.push(a, a + 1, c) : I.push(a, c, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return crease(g, deg);
}
// gerafftes Tuch zwischen zwei Höhen (Vorhang)
function curtain(z0, z1, y0, y1, x, side, folds = 7, tie = 0.35) {
  const n = folds * 8, m = 14, P = [], I = []; for (let j = 0; j <= m; j++) { const v = j / m, y = lerp(y1, y0, v), w = 1 - tie * Math.exp(-(((v - 0.62) / 0.22) ** 2)); for (let i = 0; i <= n; i++) { const u = i / n, zc = (z0 + z1) / 2, z = zc + (lerp(z0, z1, u) - zc) * w; P.push(x(y) - side * (0.02 + 0.011 * Math.sin(u * folds * TAU + v * 0.8) * (0.6 + 0.4 * v)), y, z); } }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const h = g.clone(); h.setIndex([...g.index.array].map((_, i, a) => a[i - i % 3 + 2 - i % 3])); h.attributes.normal.array.forEach((v, i, a) => { a[i] = -v; }); return [g, h];
}

class Kit {
  constructor(name) { this.name = name; this.parts = new Map(); this.mats = { ...MATS }; }
  // Geometrie g mit Lage [x, y, z], Drehung [rx, ry, rz] oder Quaternion/Matrix, Werkstoff m; role = Rolle in cars.js
  add(m, g, p = [0, 0, 0], r = [0, 0, 0], role = 'part') {
    if (Array.isArray(g)) { g.forEach((x) => this.add(m, x, p, r, role)); return this; }
    const M = r.isMatrix4 ? r.clone() : new THREE.Matrix4().makeRotationFromQuaternion(r.isQuaternion ? r : new THREE.Quaternion().setFromEuler(new THREE.Euler(...r))); if (!r.isMatrix4) M.setPosition(...p); const h = g.clone().applyMatrix4(M); if (!h.attributes.normal) h.computeVertexNormals();
    const k = m + '|' + role; if (!this.parts.has(k)) this.parts.set(k, []); this.parts.get(k).push(h); return this;
  }
  out({ ground, mid, material }) {
    const res = []; for (const [k, list] of this.parts) { const [m, role] = k.split('|'), [look, c, metal = 0, rough = 0.6] = this.mats[m]; const P = [], Q = [], I = []; for (const g of list) { const o = P.length / 3, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i) + ground, p.getZ(i) + mid); Q.push(n.getX(i), n.getY(i), n.getZ(i)); } if (g.index) for (const i of g.index.array) I.push(o + i); else for (let i = 0; i < p.count; i++) I.push(o + i); }
      const lo = [9, 9, 9], hi = [-9, -9, -9]; P.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); }); const name = 'kit_' + m, mt = material(name).setBaseColorFactor([...[1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2), 1]).setMetallicFactor(metal).setRoughnessFactor(rough);
      res.push({ mat: mt, name, full: `kit_${m}<kit<${this.name}|${name}`, key: name + '|' + role, role, inn: !!look, look: look ? ['', look, c] : null, P: Float32Array.from(P), Q: Float32Array.from(Q), U: new Float32Array(P.length / 3 * 2), I: Uint32Array.from(I), lo, hi, uv: false }); } return res;
  }
}

/* ---------- Verkleidung: Karosserie von innen, ein Stück nach innen versetzt ---------- */
// pick(Teil) wählt die Bleche, zone(x, y, z, n) den Werkstoff (oder null), cuts = Ebenen [Achse, Wert], an denen geschnitten wird
function liner(K, body, ground, mid, pick, cuts, zone, gap = 0.014) {
  const cut = (T, k, v) => { const O = []; for (const t of T) { const s = t.map((a) => a[k] > v), n = s.filter(Boolean).length; if (n === 0 || n === 3) { O.push(t); continue; } const o = s.indexOf(n === 1), a = t[o], b = t[(o + 1) % 3], c = t[(o + 2) % 3], mx = (p, q) => { const u = (v - p[k]) / (q[k] - p[k]); return p.map((x, i) => x + (q[i] - x) * u); }, d = mx(a, b), e = mx(a, c); O.push([a, d, e], [d, b, c], [d, c, e]); } return O; };
  // versetzt wird entlang gemittelter Normalen, sonst klaffen harte Kanten auf
  const at = new Map(), key = (a) => a.slice(0, 3).map((v) => Math.round(v * 2000)).join(); for (const g of body) if (pick(g)) for (let i = 0; i < g.P.length; i += 3) { const k = key([g.P[i], g.P[i + 1] - ground, g.P[i + 2] - mid]), n = at.get(k) || at.set(k, [0, 0, 0]).get(k); for (let j = 0; j < 3; j++) n[j] += g.Q[i + j]; }
  const by = {}; for (const g of body) { if (!pick(g)) continue; for (let i = 0; i < g.I.length; i += 3) { let T = [[g.I[i], g.I[i + 1], g.I[i + 2]].map((v) => [g.P[v * 3], g.P[v * 3 + 1] - ground, g.P[v * 3 + 2] - mid, g.Q[v * 3], g.Q[v * 3 + 1], g.Q[v * 3 + 2]])]; for (const [k, v] of cuts) T = cut(T, k, v); for (const t of T) { const p = t.map((a) => V(a[0], a[1], a[2])), f = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(), c = p[0].clone().add(p[1]).add(p[2]).divideScalar(3); if (f.dot(V(c.x, c.y - 1.1, c.z - clamp(c.z, -1.3, 1.2))) < 0) continue;
    const m = zone(c.x, c.y, c.z, f); if (!m) continue; const o = by[m] ??= [[], []]; [0, 2, 1].forEach((k) => { const n = V(t[k][3], t[k][4], t[k][5]).normalize(); if (n.dot(f) < 0.2) n.copy(f); const e = V(...(at.get(key(t[k])) || [0, 0, 0])); if (e.lengthSq() < 1e-6 || e.normalize().dot(f) < 0.2) e.copy(n); const q = p[k].clone().addScaledVector(e, -gap); o[0].push(q.x, q.y, q.z); o[1].push(-n.x, -n.y, -n.z); }); } } }
  for (const m in by) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(by[m][0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(by[m][1], 3)); K.add(m, g); }
}

/* ---------- Bauteile ---------- */
// Lenkrad: c = Mitte des Kranzes, a = Achse zum Fahrer, R = Radius; Speichen [Winkel, Breite]
function wheel(K, c, a, R, { rim = 'black', spokes = [[0, 0.03], [Math.PI, 0.03]], hub = 0.045, horn = 'chrome', pad, metal = 'black', drop = 0.045 }) {
  const ax = V(...a).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), ax), M = new THREE.Matrix4().compose(V(...c), q, V(1, 1, 1)), at = (g, x, y, z, rx = 0, rz = 0, m = metal) => K.add(m, g, 0, M.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz))));
  at(torus(R, 0.0135, 16, 96), 0, 0, 0, 0, 0, rim); for (let i = 0; i < 22; i++) { const w = (i + 0.5) / 22 * TAU; at(ball(0.0042, 8), Math.cos(w) * (R - 0.0115), Math.sin(w) * (R - 0.0115), -0.006, 0, 0, rim); }   // Fingermulden an der Unterseite
  for (const [w, b] of spokes) { const L = R - 0.006, n = 10, g = box(L, b, 0.007, 0.003, [n, 4, 4], (v) => { const t = clamp(v.x / L + 0.5, 0, 1); v.y *= lerp(1.25, 0.8, t); v.z += -drop * (1 - t) ** 1.6; v.x += L / 2; }); K.add(metal, g, 0, M.clone().multiply(new THREE.Matrix4().makeRotationZ(w))); }
  at(cyl(hub, hub * 1.12, 0.035, 40), 0, 0, -drop - 0.004, Math.PI / 2); if (pad) at(box(...pad, 0.03, 0.014, [10, 10, 6]), 0, 0, -drop + 0.02, 0, 0, metal); at(cyl(hub * 0.72, hub * 0.8, 0.01, 40), 0, 0, -drop + (pad ? 0.038 : 0.018), Math.PI / 2, 0, horn);
  if (horn !== 'black') { at(torus(hub * 0.52, 0.0016, 8, 40), 0, 0, -drop + (pad ? 0.0435 : 0.0235), 0, 0, 'black'); logo(K, hub * 0.5, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -drop + (pad ? 0.0435 : 0.0235))), 'black', 0.0012); }
  return { M, ax };
}
// VW-Zeichen: Ring, V über W; Ebene z = 0, Blick von +z
function logo(K, R, M, m = 'chrome', t = 0.012, ring = false) {
  const w = R * 0.15, bar = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), g = new THREE.BoxGeometry(d + w * 0.6, w, t); K.add(m, g, 0, M.clone().multiply(new THREE.Matrix4().makeTranslation((a[0] + b[0]) / 2 * R, (a[1] + b[1]) / 2 * R, 0)).multiply(new THREE.Matrix4().makeRotationZ(Math.atan2(b[1] - a[1], b[0] - a[0])))); }, bar2 = (a, b) => { const s = 1 / R, d = Math.hypot(b[0] - a[0], b[1] - a[1]) * R, g = new THREE.BoxGeometry(d + w * 0.55, w, t); K.add(m, g, 0, M.clone().multiply(new THREE.Matrix4().makeTranslation((a[0] + b[0]) / 2 * R, (a[1] + b[1]) / 2 * R, 0)).multiply(new THREE.Matrix4().makeRotationZ(Math.atan2(b[1] - a[1], b[0] - a[0])))); void s; };
  void bar; for (const s of [-1, 1]) { bar2([s * 0.37, 0.86], [0, 0.1]); bar2([s * 0.84, 0.36], [s * 0.4, -0.8]); bar2([s * 0.4, -0.8], [0, 0.0]); } if (ring) K.add(m, new THREE.TorusGeometry(R, w * 0.62, 10, 56).scale(1, 1, t / w), 0, M);
}
// Sitz: Kissen und Lehne mit Steppnähten; x = Mitte, w = Breite, y = Oberkante Kissen, z = Hinterkante Kissen, lean = Neigung
function seat(K, x, w, y, z, { m = 'seat', trim = 'seat2', deep = 0.5, back = 0.58, lean = 19, thick = 0.13, ribs = 7, head = 0, base = 0, slim = 9 }) {
  const ripple = (u) => 0.0045 * (1 - Math.abs(Math.sin(u * Math.PI * ribs)) ** 0.35), nx = Math.max(24, ribs * 6), edge = 0.05, plush = (a, b) => { const t = clamp((Math.abs(a) - b + edge) / edge, 0, 1); return t; };
  const cu = box(w, thick, deep, 0.045, [nx, 8, 16], (v) => { const u = v.x / w + 0.5; if (v.y > 0) { v.y -= 0.014 * Math.cos(clamp(v.x / w, -0.5, 0.5) * Math.PI) * Math.cos(clamp(v.z / deep, -0.5, 0.5) * Math.PI) + ripple(u) * (1 - plush(v.x, w / 2)); } v.y += 0.045 * (v.z / deep + 0.5) ** 2 * 0.6; }); K.add(m, cu, [x, y - thick / 2, z + deep / 2], [-0.06, 0, 0]);
  const a = -lean * Math.PI / 180, bk = box(w * 0.98, back, 0.11, 0.045, [nx, 20, 8], (v) => { const u = v.x / w + 0.5; if (v.z > 0) v.z -= 0.012 * Math.cos(clamp(v.x / w, -0.5, 0.5) * Math.PI) + ripple(u) * (1 - plush(v.x, w / 2)); v.z += 0.018 * Math.cos((v.y / back) * Math.PI) * (v.z > 0 ? 1 : 0.4); }), B = new THREE.Matrix4().makeTranslation(x, y - 0.05, z + 0.03).multiply(new THREE.Matrix4().makeRotationX(a)); K.add(m, bk, 0, B.clone().multiply(new THREE.Matrix4().makeTranslation(0, back / 2, -0.045)));
  // Keder an den Kanten
  const pipe = [[-w / 2 + 0.02, 0.04, 0.004], [-w / 2 + 0.012, back - 0.06, 0.004], [-w / 2 + 0.06, back - 0.012, 0], [w / 2 - 0.06, back - 0.012, 0], [w / 2 - 0.012, back - 0.06, 0.004], [w / 2 - 0.02, 0.04, 0.004]]; K.add(trim, tube(pipe, 0.0045, 90, 8), 0, B);
  if (head) for (const s of w > 0.7 ? [-w / 4, w / 4] : [0]) { K.add(m, box(0.27, 0.17, 0.08, 0.035, [10, 10, 8]), 0, B.clone().multiply(new THREE.Matrix4().makeTranslation(s, back + 0.075, -0.05))); for (const t of [-0.06, 0.06]) K.add('chrome', cyl(0.006, 0.006, 0.1, 12), 0, B.clone().multiply(new THREE.Matrix4().makeTranslation(s + t, back - 0.01, -0.05))); }
  if (base) K.add('seatbox', box(Math.min(w, slim * 2), base, deep * 0.94, 0.02, [6, 6, 6]), [x, y - thick - base / 2 + 0.02, z + deep * 0.5]);
}
// Rundinstrument in einem Topf: Mitte des Blatts, n = Blickrichtung des Blatts
function gauge(K, at, n, r, ring = 'chrome', deep = 0.035, shell = 'black') {
  const M = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...n).normalize()), V(1, 1, 1)), put = (m, g, z, rx = 0) => K.add(m, g, 0, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, z)).multiply(new THREE.Matrix4().makeRotationX(rx)));
  put('glassblack', new THREE.CircleGeometry(r * 1.05, 40), -0.003); put(shell, cyl(r * 1.13, r * 1.1, deep, 40, true), -deep / 2 + 0.006, Math.PI / 2); put(ring, torus(r * 1.09, r * 0.085, 10, 56), 0.005); put(shell, new THREE.CircleGeometry(r * 1.12, 40).rotateY(Math.PI), -deep + 0.008); return M;
}
// Spiegel: Gehäuse mit Glas; n = Blickrichtung des Glases
function mirror(K, at, n, w, h, shell = 'black', round = 0.02, deep = 0.03) {
  const f = V(...n).normalize(), r = V(f.z, 0, -f.x).normalize(), u = f.clone().cross(r), M = new THREE.Matrix4().makeBasis(r, u, f).setPosition(...at), s = new THREE.Shape(), x = w / 2, y = h / 2, c = Math.min(round, x, y); s.moveTo(-x + c, -y); s.lineTo(x - c, -y); s.absarc(x - c, -y + c, c, -TAU / 4, 0); s.lineTo(x, y - c); s.absarc(x - c, y - c, c, 0, TAU / 4); s.lineTo(-x + c, y); s.absarc(-x + c, y - c, c, TAU / 4, TAU / 2); s.lineTo(-x, -y + c); s.absarc(-x + c, -y + c, c, TAU / 2, TAU * 0.75);
  K.add('mirror', new THREE.ShapeGeometry(s, 10), 0, M, 'mirror'); if (shell) K.add(shell, box(w + 0.018, h + 0.018, deep, Math.min(round, deep / 2.05), [10, 8, 6], (v) => { if (v.z < 0) { v.x *= 1 + v.z * 5; v.y *= 1 + v.z * 5; } }), 0, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -deep / 2 - 0.002)));
}
MATS.mirror = [null, '#ffffff', 1, 0.04];
const slot = (K, m, x, y, z, w, h, rx = 0) => K.add(m, box(w, h, 0.006, 0.0025, [4, 4, 4]), [x, y, z], [rx, 0, 0]);
function lever(K, pts, r, knob, kr, m = 'chrome', nubs) { K.add(m, tube(pts, r, 30, 10)); K.add(knob, ball(kr, 20), pts[pts.length - 1]); void nubs; }
// Gänseblümchen
function daisy(K, at, r, tilt = 0.4, turn = 0) { const M = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, turn, 0)), V(1, 1, 1)); for (let i = 0; i < 9; i++) { const g = new THREE.SphereGeometry(1, 8, 6).scale(r * 0.5, r * 0.07, r * 0.2).translate(r * 0.6, 0, 0); K.add('white', g, 0, M.clone().multiply(new THREE.Matrix4().makeRotationY(i / 9 * TAU))); } K.add('yellow', new THREE.SphereGeometry(r * 0.3, 14, 10).scale(1, 0.55, 1), 0, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, r * 0.06, 0))); }

/* Gemeinsames Fahrerhaus. c: Maße des Fahrzeugs
 *   w(y) halbe Innenbreite, floor, seat {x, y, z}, wheel {c, a, R}, nose(y) vordere Innenwand, belt Fensterkante, rear hintere Innenwand */
function cab(K, c) {
  const { floor, seat: s, wheel: w } = c, wx = c.w(floor + 0.3), front = c.nose(floor + 0.1);
  // Boden: zwischen den Rädern schmal, vorn der Rundung der Front nach
  const [ai, at, a0, a1, b0, b1] = c.arch, plate = (m, y, pts) => { const h = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))); K.add(m, crease(new THREE.ExtrudeGeometry(h, { depth: 0.025, bevelEnabled: false }).rotateX(Math.PI / 2)), [0, y, 0]); }, half = (l) => [...l, ...l.slice().reverse().map(([x, z]) => [-x, z])];
  { const f = []; for (let i = 0; i <= 8; i++) { const x = (wx - 0.02) * (1 - i / 8); f.push([x, front - 0.07 - c.bow * 2.6 * x * x]); } plate('mat', floor, half([[ai, 0.55], [ai, a1], [wx - 0.02, a1], ...f])); plate('floor', c.floor2, half([[ai, c.rear], [ai, b1], [wx - 0.02, b1], [wx - 0.02, a0], [ai, a0], [ai, 0.55]])); }
  for (let i = 0; i < 9; i++) K.add('mat', box(0.012, 0.006, front - 1.62, 0.003, [4, 4, 4]), [-0.36 + i * 0.09, floor + 0.002, (front + 1.4) / 2]);   // Rippen der Gummimatte
  if (c.floor2 !== floor) K.add('panel', box(ai * 2, floor - c.floor2 + 0.02, 0.02, 0.005, [4, 4, 4]), [0, (floor + c.floor2) / 2 - 0.01, 0.55]);
  // Radkästen: Deckel und Innenwand
  for (const sd of [1, -1]) for (const [z0, z1, y, m] of [[a0, a1, floor, 'seatbox'], [Math.max(b0, c.rear), b1, c.floor2, 'floor']]) { K.add(m, box(wx - ai - 0.01, 0.02, z1 - z0, 0.008, [4, 4, 4]), [sd * (wx + ai - 0.01) / 2, at, (z0 + z1) / 2]); K.add(m, box(0.015, at - y + 0.02, z1 - z0, 0.005, [4, 4, 4]), [sd * ai, (at + y) / 2, (z0 + z1) / 2]); K.add(m, box(wx - ai - 0.01, at - y + 0.02, 0.015, 0.005, [4, 4, 4]), [sd * (wx + ai - 0.01) / 2, (at + y) / 2, z1]); }
  // Fußraum: schräges Blech bis unter das Armaturenbrett
  { const n = 14, pr = []; for (let i = 0; i <= n; i++) { const y = lerp(floor - 0.01, c.dashY - 0.1, i / n); pr.push([y, c.nose(y) - 0.075 - 0.2 * Math.max(0, 1 - i / 4) ** 1.5]); } K.add('panel', sweep(pr, -wx + 0.02, wx - 0.02, 16, (x) => -c.bow * x * x)); }
  // Seitenwände bis unter die Fenster, vorn bis an die Front
  if (c.sides) for (const sd of [1, -1]) { const P = [], I = [], n = 30, m = 10; for (let j = 0; j <= m; j++) { const y = lerp(c.floor2 - 0.01, c.belt - 0.005, j / m), x = c.w(y) + c.sides, e = c.nose(y) - c.bow * x * x - 0.02; for (let i = 0; i <= n; i++) P.push(sd * x, y, lerp(c.rear, e, i / n)); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; sd > 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const sgn = g.attributes.normal.getX(40) * sd; if (sgn > 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); } K.add('door', g); }
  // Sitzkasten über den Radkästen
  const bz = s.z - 0.04, bl = 0.6, top = s.y - 0.11; K.add('seatbox', box(ai * 2, top - floor + 0.02, bl, 0.012, [8, 6, 6]), [0, (top + floor) / 2, bz + bl / 2]); K.add('seatbox', box(wx * 2 - 0.03, Math.max(0.03, top - at), bl, 0.012, [8, 4, 6]), [0, (top + at) / 2, bz + bl / 2]); for (const x of [0.22, -0.22]) slot(K, 'chrome', x, (top + floor) / 2 + 0.03, bz + bl + 0.003, 0.09, 0.012);
  if (c.bench) { seat(K, s.x, s.w, s.y, s.z, { ...c.style }); seat(K, -wx + 0.04 + c.bench / 2, c.bench, s.y, s.z, { ...c.style, ribs: Math.round(c.style.ribs * c.bench / s.w) }); } else for (const sd of [1, -1]) seat(K, sd * s.x, s.w, s.y, s.z, c.style);
  // Lenksäule bis zum Boden, Lenkrad
  wheel(K, w.c, w.a, w.R, w); const ax = V(...w.a).normalize(), st = V(...w.c).addScaledVector(ax, -0.055), l = Math.min(1.1, (st.y - floor - 0.02) / ax.y), l2 = Math.min(l, (front - 0.03 - st.z) / -ax.z), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), ax); K.add(w.col || 'black', cyl(0.021, 0.021, l2, 24), st.clone().addScaledVector(ax, -l2 / 2).toArray(), q); K.add(w.col || 'black', cyl(0.032, 0.026, 0.13, 28), st.clone().addScaledVector(ax, -0.05).toArray(), q); K.add('rubber', cyl(0.024, 0.05, 0.03, 24), st.clone().addScaledVector(ax, -l2 + 0.02).toArray(), q);
  { const p = st.clone().addScaledVector(ax, -0.06), e = p.clone().add(V(0.16, 0.012, 0.012)); let r = [0, 0, 0];
    if (w.stalk) { const [a, l, d] = w.stalk, up = V(1, 0, 0).cross(ax); p.copy(V(...w.c)).addScaledVector(ax, -0.09); e.copy(V(...w.c)).addScaledVector(ax, -d).addScaledVector(V(1, 0, 0), Math.cos(a) * l).addScaledVector(up, Math.sin(a) * l); r = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), V(1, 0, 0).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a))); }   // Blinkerhebel dicht unter dem Kranz: [Winkel nach oben, Länge, Tiefe]
    K.add('chrome', tube([p.toArray(), p.clone().lerp(e, 0.6).add(V(0, 0.004, 0)).toArray(), e.toArray()], 0.0045, 20, 8)); K.add(w.rim === 'ivory' ? 'ivory' : 'black', box(0.035, 0.013, 0.013, 0.006), e.toArray(), r); }
  // Pedale, Handbremse, Schalthebel
  for (const [dx, big] of [[0.12, 0], [0.0, 0], [-0.11, 1]]) { const x = s.x + dx, pz = c.pedal[1] + 0.06; K.add('rubber', box(0.062, big ? 0.17 : 0.062, 0.016, 0.006, [6, 8, 4]), [x, c.pedal[0] + (big ? 0 : 0.02), pz], [0.55, 0, 0]); K.add('black', tube(big ? [[x, floor, pz - 0.02], [x, c.pedal[0] - 0.05, pz + 0.02], [x, c.pedal[0], pz + 0.012]] : [[x, floor, pz + 0.05], [x, c.pedal[0] - 0.06, pz + 0.05], [x, c.pedal[0] + 0.02, pz + 0.012]], 0.007, 16, 8)); }
  const g = c.gear; K.add('rubber', cyl(0.022, 0.055, 0.06, 24), [g.at[0], floor + 0.03, g.at[1]]); K.add('rubber', torus(0.052, 0.006, 8, 32), [g.at[0], floor + 0.006, g.at[1]], [Math.PI / 2, 0, 0]); lever(K, [[g.at[0], floor + 0.02, g.at[1]], [g.at[0], floor + g.h * 0.55, g.at[1] - 0.02], [g.at[0] + 0.01, floor + g.h, g.at[1] - g.back]], 0.0065, g.knob || 'black', 0.022, g.m || 'black');
  K.add('black', tube([[0.13, floor, 1.62], [0.13, floor + 0.3, 1.6], [0.13, floor + 0.36, 1.55]], 0.008, 20, 8)); K.add('black', box(0.022, 0.022, 0.1, 0.01), [0.13, floor + 0.37, 1.51], [0.35, 0, 0]);
  // Türen: Tasche, Kurbel, Griff
  for (const sd of [1, -1]) { const y = c.belt - 0.2, x = sd * (c.w(y) - 0.02), z = s.z + 0.62; K.add('chrome', cyl(0.018, 0.022, 0.012, 24), [x, y - 0.03, z], [0, 0, Math.PI / 2]); K.add('chrome', tube([[x - sd * 0.012, y - 0.03, z], [x - sd * 0.03, y - 0.045, z + 0.05], [x - sd * 0.032, y - 0.055, z + 0.1]], 0.0055, 16, 8)); K.add('black', ball(0.014, 14), [x - sd * 0.045, y - 0.055, z + 0.1]); K.add('chrome', box(0.012, 0.02, 0.11, 0.005), [x - sd * 0.02, y + 0.05, z - 0.18]); K.add('chrome', box(0.02, 0.035, 0.05, 0.008), [x - sd * 0.008, y + 0.05, z - 0.13]);
    K.add('door2', box(0.05, 0.05, 0.34, 0.022, [8, 8, 10]), [sd * (c.w(y - 0.12) - 0.035), y - 0.12, z - 0.12]); }
  for (const sd of [1, -1]) K.add('door2', box(0.016, 0.034, c.nose(c.belt) - 0.42 - c.rear, 0.007, [4, 4, 6]), [sd * (c.w(c.belt - 0.02) + 0.002), c.belt - 0.018, (c.nose(c.belt) - 0.26 + c.rear) / 2]);   // Zierleiste unter den Fenstern
  // Sonnenblenden, Innenspiegel
  for (const sd of [1, -1]) K.add('visor', box(0.42, 0.012, 0.15, 0.006, [8, 4, 8]), [sd * 0.33, c.visor[0], c.visor[1]], [c.visor[2], 0, 0]); if (c.mirror) { mirror(K, c.mirror.at, c.mirror.n, c.mirror.w || 0.2, c.mirror.h || 0.055, 'black', 0.02, 0.018); const m = c.mirror.at; K.add('chrome', tube([[m[0], m[1] + 0.01, m[2] + 0.02], [m[0], m[1] + 0.05, m[2] + 0.035], [m[0], c.mirror.top[0], c.mirror.top[1]]], 0.0055, 20, 8)); }
  // Bänke hinten
  for (const z of c.benches || []) seat(K, c.benchX || 0, c.benchW || (wx * 2 - 0.12), c.floor2 + 0.42, z, { ...c.style, lean: 12, ribs: Math.round(c.style.ribs * 2.6), base: 0.29, head: 0, slim: ai, back: c.benchBack || 0.5 });
  for (const [z0, z1] of c.curtains || []) for (const sd of [1, -1]) { K.add('curtain', curtain(z0, z1, c.belt + 0.02, c.winTop + 0.02, (y) => sd * (c.w(y) - 0.012), sd, Math.max(3, Math.round((z1 - z0) / 0.045)))); }
  if (c.curtains) for (const sd of [1, -1]) K.add('chrome', tube([[sd * (c.w(c.winTop) - 0.036), c.winTop + 0.025, c.curtains[0][1]], [sd * (c.w(c.winTop) - 0.036), c.winTop + 0.025, c.curtains[c.curtains.length - 1][0]]], 0.004, 8, 8));
}
// Tacho und Drehzahlmesser: Lage auch für DIALS in race/js/dash.js
const knob = (K, x, y, z, m = 'black', r = 0.011) => { K.add(m, cyl(r, r * 1.15, 0.018, 20), [x, y, z], [Math.PI / 2, 0, 0]); K.add('chrome', torus(r * 1.3, 0.0018, 6, 28), [x, y, z + 0.008]); };

/* ---------- VW T1 „Samba“: lackiertes Blech, ein großer Tacho, elfenbeinfarbenes Lenkrad ---------- */
function t1(K, env) {
  Object.assign(K.mats, { panel: ['plastic', '#d9cfb4'], seat: ['leather', '#8d2f23'], seat2: ['leather', '#e4dac0'], seatbox: ['plastic', '#cfc5aa'], mat: ['plastic', '#2b2a29'], floor: ['wood', '#7b5532'], door: ['leather', '#93392b'], door2: ['leather', '#e4dac0'], roof: ['wool', '#e6dfcd'], pillar: ['plastic', '#ddd4bc'], visor: ['leather', '#ddd5c0'], curtain: ['wool', '#d9822b'], dash: ['plastic', '#ddd3b8'] });
  const w = (y) => (y < 1.32 ? 0.785 : 0.785 - (y - 1.32) * 0.27), nose = (y) => (y < 0.7 ? 2.06 : 2.075 - (y - 0.7) * 0.16);
  liner(K, env.body, env.ground, env.mid, (g) => /Body_(Top|Bottom)/.test(g.full) && /White|Body_Bottom1/.test(g.name), [[1, 0.42], [1, 1.262], [1, 1.76], [2, 1.8]], (x, y, z) => (y > 1.76 ? 'roof' : y > 1.262 ? 'pillar' : z > 1.8 ? 'panel' : y > 0.42 && Math.abs(x) > 0.5 ? 'door' : y > 0.42 ? 'panel' : null));
  cab(K, { w, nose, bow: 0.12, floor: 0.5, floor2: 0.47, belt: 1.28, winTop: 1.72, rear: -1.86, dashY: 1.2, arch: [0.45, 0.725, 0.8, 1.6, -1.66, -0.78], seat: { x: 0.375, y: 0.8, z: 0.86, w: 0.56 }, bench: 0.88, style: { ribs: 7, deep: 0.5, back: 0.5, lean: 19 }, pedal: [0.66, 1.72],
    wheel: { c: [0.375, 1.15, 1.34], a: [0, 0.8, -0.6], R: 0.195, rim: 'ivory', metal: 'ivory', col: 'ivory', spokes: [[-0.12, 0.032], [Math.PI + 0.12, 0.032]], hub: 0.04, horn: 'chrome', drop: 0.05, stalk: [0.9, 0.245, 0.03] }, gear: { at: [0.02, 1.5], h: 0.5, back: 0.12, knob: 'ivory', m: 'ivory' }, visor: [1.765, 1.55, 0.12], mirror: { at: [0, 1.67, 1.6], n: [0.3, -0.12, -0.95], w: 0.19, h: 0.055, top: [1.79, 1.68] }, benches: [-0.22, -1.2], curtains: [[0.5, 0.62], [0.02, 0.14], [-0.5, -0.38], [-1.02, -0.9], [-1.72, -1.52]] });
  // Armaturenbrett: Blech mit weicher Oberkante, folgt der Front
  const dz = (x) => -0.13 * x * x, pr = [[1.285, 1.955], [1.284, 1.86], [1.274, 1.835], [1.255, 1.826], [1.1, 1.838], [1.086, 1.846], [1.082, 1.9]]; K.add('dash', sweep(pr.reverse(), -0.775, 0.775, 36, dz)); K.add('chrome', tube(Array.from({ length: 13 }, (_, i) => { const x = lerp(-0.76, 0.76, i / 12); return [x, 1.093, 1.838 + dz(x)]; }), 0.0045, 60, 8));
  const F = (x) => 1.822 + dz(x); gauge(K, [0.375, 1.186, F(0.375) - 0.024], [0, 0.3, -0.95], 0.062, 'chrome', 0.05, 'dash'); gauge(K, [0.2, 1.232, F(0.2) - 0.05], [0, 0.3, -0.95], 0.041, 'chrome', 0.05); K.add('black', box(0.02, 0.09, 0.016, 0.005), [0.2, 1.2, F(0.2) - 0.012], [-0.5, 0, 0]);
  for (const x of [0.49, 0.535]) knob(K, x, 1.15, F(x) - 0.008, 'ivory'); for (const x of [0.49, 0.535]) knob(K, x, 1.2, F(x) - 0.008, 'ivory'); knob(K, 0.6, 1.17, F(0.6) - 0.008, 'ivory', 0.014);
  // Radio, Lautsprecher, Aschenbecher, Handschuhfach mit Griff
  K.add('chrome', box(0.2, 0.066, 0.02, 0.006), [0.0, 1.18, F(0) + 0.002]); K.add('black', box(0.12, 0.034, 0.012, 0.003), [0, 1.19, F(0) - 0.006]); K.add('lampwarm', box(0.108, 0.022, 0.004, 0.0015), [0, 1.19, F(0) - 0.012]); for (const s of [-1, 1]) knob(K, s * 0.078, 1.187, F(0) - 0.012, 'ivory', 0.0125); for (let i = 0; i < 5; i++) K.add('ivory', box(0.02, 0.011, 0.012, 0.003), [-0.048 + i * 0.024, 1.159, F(0) - 0.01]);
  for (let i = 0; i < 7; i++) slot(K, 'black', -0.23, 1.14 + i * 0.013, F(0.23) + 0.0015, 0.13, 0.005); K.add('black', box(0.27, 0.115, 0.006, 0.0025, [4, 4, 4]), [-0.53, 1.18, F(0.53)], [0, -0.137, 0]); K.add('dash', box(0.264, 0.109, 0.012, 0.006), [-0.53, 1.18, F(0.53) - 0.004], [0, -0.137, 0]); K.add('chrome', box(0.05, 0.014, 0.016, 0.005), [-0.53, 1.215, F(0.53) - 0.012]); K.add('ivory', tube([[-0.36, 1.262, F(0.36) - 0.01], [-0.4, 1.266, F(0.4) - 0.045], [-0.64, 1.266, F(0.64) - 0.045], [-0.68, 1.262, F(0.68) - 0.01]], 0.008, 40, 10));
  for (const s of [1, -1]) mirror(K, [s * 0.931, 1.362, 1.774], [-s * 0.17, 0.07, -0.98], 0.118, 0.118, null, 0.059);   // Gläser der runden Außenspiegel
  // Blumenvase
  { const x = 0.12, z = F(0.12) - 0.02; K.add('white', cyl(0.018, 0.01, 0.075, 20), [x, 1.3, z]); for (const [dx, h, t] of [[-0.012, 0.1, 0.2], [0.014, 0.075, -0.5], [0.002, 0.125, 0.9]]) { K.add('green', tube([[x, 1.32, z], [x + dx * 0.6, 1.33 + h * 0.5, z], [x + dx * 1.8, 1.33 + h, z - 0.01]], 0.0016, 10, 6)); daisy(K, [x + dx * 1.8, 1.332 + h, z - 0.011], 0.022, -0.8, t); } }
  return K;
}

/* ---------- VW T2 „Bay Window“: schwarzes Polster, drei Uhren, große gewölbte Scheibe ---------- */
function t2(K, env) {
  Object.assign(K.mats, { panel: ['plastic', '#cfc6b0'], seat: ['check', '#a5672c'], seat2: ['leather', '#2a211b'], seatbox: ['plastic', '#2c2b2a'], mat: ['plastic', '#232324'], floor: ['wood', '#6b472a'], door: ['leather', '#3a2f27'], door2: ['leather', '#1c1a19'], roof: ['wool', '#e4dcc8'], visor: ['leather', '#d8cfba'], curtain: ['check', '#7f8f3a'], dash: ['leather', '#17171a'] });
  const w = (y) => (y < 1.32 ? 0.785 : 0.785 - (y - 1.32) * 0.2), nose = (y) => (y < 1.15 ? 2.2 : 2.2 - (y - 1.15) * 0.3);
  liner(K, env.body, env.ground, env.mid, (g) => g.role === 'livery' || (/1_Body/.test(g.full) && g.lo[1] > 0.5), [[1, 0.42], [1, 1.76], [2, 1.92]], (x, y, z) => (y > 1.76 ? 'roof' : y > 1.25 ? null : z > 1.92 ? 'panel' : y > 0.42 && Math.abs(x) > 0.5 ? 'door' : y > 0.42 ? 'panel' : null));
  cab(K, { w, nose, bow: 0.13, sides: 0.004, floor: 0.5, floor2: 0.47, belt: 1.25, winTop: 1.75, rear: -1.98, dashY: 1.17, arch: [0.44, 0.755, 0.8, 1.64, -1.66, -0.78], seat: { x: 0.375, y: 0.8, z: 0.97, w: 0.54 }, style: { ribs: 6, deep: 0.5, back: 0.54, lean: 19, head: 1 }, pedal: [0.66, 1.84],
    wheel: { c: [0.375, 1.14, 1.44], a: [0, 0.78, -0.63], R: 0.195, rim: 'black', metal: 'black', col: 'black', spokes: [[-0.1, 0.045], [Math.PI + 0.1, 0.045]], hub: 0.042, horn: 'black', pad: [0.17, 0.085], drop: 0.045 }, gear: { at: [0.02, 1.6], h: 0.5, back: 0.12 }, visor: [1.79, 1.72, 0.1], mirror: { at: [0, 1.69, 1.74], n: [0.31, -0.11, -0.94], w: 0.22, h: 0.06, top: [1.83, 1.8] }, benches: [-0.35, -1.35], curtains: [[0.66, 0.84], [-0.42, -0.22], [-0.72, -0.54], [-1.72, -1.5]] });
  const dz = (x) => -0.13 * x * x, pr = [[1.235, 2.2], [1.25, 2.13], [1.262, 2.05], [1.268, 1.98], [1.262, 1.945], [1.244, 1.925], [1.215, 1.918], [1.1, 1.935], [1.075, 1.95], [1.07, 2.02]]; K.add('dash', sweep(pr.reverse(), -0.77, 0.77, 40, dz)); const F = (x) => 1.93 + dz(x);
  // Instrumententafel mit Haube: Tank/Uhr, Tacho, Drehzahlmesser
  K.add('dash', box(0.5, 0.16, 0.08, 0.03, [14, 10, 8]), [0.375, 1.185, F(0.375) + 0.012], [0.12, 0.09, 0]); K.add('dash', box(0.52, 0.028, 0.13, 0.013, [14, 6, 8]), [0.375, 1.275, F(0.375) - 0.015], [0.06, 0.09, 0]);
  gauge(K, [0.375, 1.19, F(0.375) - 0.043], [0, 0.22, -0.97], 0.055, 'black', 0.03); gauge(K, [0.235, 1.19, F(0.235) - 0.055], [0, 0.22, -0.97], 0.055, 'black', 0.03); gauge(K, [0.515, 1.19, F(0.515) - 0.03], [0, 0.22, -0.97], 0.055, 'black', 0.03);
  K.add('white', box(0.05, 0.003, 0.002, 0.001), [0.515, 1.2, F(0.515) - 0.0345]); K.add('red', box(0.004, 0.034, 0.002, 0.001), [0.53, 1.205, F(0.515) - 0.036], [0, 0, -0.7]); K.add('white', box(0.004, 0.028, 0.002, 0.001), [0.5, 1.175, F(0.515) - 0.036], [0, 0, 0.4]);
  // Mitte: Lüftung, Radio, Regler; rechts Handschuhfach
  for (const s of [-1, 1]) { K.add('black', box(0.11, 0.05, 0.02, 0.008), [-0.03 + s * 0.06, 1.215, F(0.05) - 0.012]); for (let i = 0; i < 4; i++) K.add('dark', box(0.1, 0.004, 0.018, 0.0015), [-0.03 + s * 0.06, 1.2 + i * 0.01, F(0.05) - 0.018]); }
  K.add('chrome', box(0.19, 0.054, 0.018, 0.005), [-0.03, 1.145, F(0.03) - 0.006]); K.add('black', box(0.176, 0.042, 0.014, 0.004), [-0.03, 1.145, F(0.03) - 0.012]); K.add('lampwarm', box(0.09, 0.016, 0.004, 0.0015), [-0.03, 1.153, F(0.03) - 0.0195]); for (const s of [-1, 1]) knob(K, -0.03 + s * 0.071, 1.146, F(0.03) - 0.022, 'black', 0.0115); for (let i = 0; i < 5; i++) K.add('chrome', box(0.015, 0.008, 0.01, 0.003), [-0.066 + i * 0.018, 1.133, F(0.03) - 0.02]);
  K.add('black', box(0.3, 0.12, 0.006, 0.0025, [4, 4, 4]), [-0.42, 1.165, F(0.42) - 0.002], [0, -0.11, 0]); K.add('dash', box(0.292, 0.112, 0.014, 0.008, [10, 8, 4]), [-0.42, 1.165, F(0.42) - 0.006], [0, -0.11, 0]); K.add('chrome', box(0.045, 0.014, 0.016, 0.005), [-0.42, 1.2, F(0.42) - 0.016]); K.add('black', tube([[-0.3, 1.255, F(0.3) - 0.01], [-0.33, 1.262, F(0.33) - 0.045], [-0.55, 1.262, F(0.55) - 0.045], [-0.58, 1.255, F(0.58) - 0.01]], 0.009, 40, 10));
  // Zeichen vorn, Gläser der Außenspiegel, Gänseblümchen auf dem Brett
  logo(K, 0.13, new THREE.Matrix4().makeTranslation(0, 0.925, 2.288), 'white', 0.014, true); for (const s of [1, -1]) mirror(K, [s * 0.953, 1.435, 1.617], [0, 0.02, -1], 0.098, 0.12, null, 0.016);
  K.add('chrome', cyl(0.016, 0.011, 0.06, 20), [0.09, 1.29, 1.98]); for (const [dx, h, t] of [[-0.012, 0.09, 0.2], [0.014, 0.065, -0.5]]) { K.add('green', tube([[0.09, 1.3, 1.98], [0.09 + dx * 0.6, 1.31 + h * 0.5, 1.98], [0.09 + dx * 1.8, 1.31 + h, 1.97]], 0.0016, 10, 6)); daisy(K, [0.09 + dx * 1.8, 1.312 + h, 1.968], 0.022, -0.8, t); }
}

/* ---------- VW T3: kantiges Kunststoffbrett, Doppelscheinwerfer, Spiegel, Wischer ---------- */
function t3(K, env) {
  Object.assign(K.mats, { panel: ['plastic', '#3a3b3e'], seat: ['check', '#4d5a78'], seat2: ['leather', '#22252e'], seatbox: ['plastic', '#2b2c2f'], mat: ['plastic', '#1f2022'], floor: ['carpet', '#3f4148'], door: ['wool', '#4a5064'], door2: ['plastic', '#26272b'], roof: ['wool', '#d3d0c8'], pillar: ['plastic', '#b9b6ae'], visor: ['leather', '#c9c6bd'], curtain: ['wool', '#8b2f3c'], dash: ['plastic', '#25262a'] });
  const w = (y) => (y < 1.2 ? 0.885 : 0.885 - (y - 1.2) * 0.25), nose = (y) => (y < 1.15 ? 2.22 : 2.22 - (y - 1.15) * 0.7);
  liner(K, env.body, env.ground, env.mid, (g) => g.role === 'paint', [[1, 0.5], [1, 1.17], [1, 1.75], [2, 1.93]], (x, y, z) => (y > 1.75 ? 'roof' : y > 1.17 ? 'pillar' : z > 1.93 ? 'panel' : y > 0.5 && Math.abs(x) > 0.5 ? 'door' : y > 0.5 ? 'panel' : null), 0.02);
  cab(K, { w, nose, bow: 0.05, sides: 0.004, floor: 0.55, floor2: 0.54, belt: 1.19, winTop: 1.74, rear: -1.98, dashY: 1.1, arch: [0.52, 0.8, 0.8, 1.66, -1.68, -0.8], seat: { x: 0.42, y: 0.87, z: 0.92, w: 0.54 }, style: { ribs: 5, deep: 0.5, back: 0.56, lean: 19, head: 1 }, pedal: [0.71, 1.84],
    wheel: { c: [0.42, 1.15, 1.38], a: [0, 0.72, -0.69], R: 0.195, rim: 'black', metal: 'black', col: 'black', spokes: [[-0.2, 0.05], [Math.PI + 0.2, 0.05]], hub: 0.045, horn: 'black', pad: [0.2, 0.1], drop: 0.045 }, gear: { at: [0.02, 1.52], h: 0.48, back: 0.12 }, visor: [1.775, 1.55, 0.14], mirror: { at: [0, 1.69, 1.68], n: [0.33, -0.1, -0.94], w: 0.23, h: 0.06, top: [1.82, 1.72] }, benches: [-0.35, -1.35], curtains: [[0.36, 0.54], [-0.5, -0.32], [-0.86, -0.68], [-1.6, -1.42]] });
  const dz = (x) => -0.05 * x * x, pr = [[1.165, 2.16], [1.18, 2.02], [1.183, 1.9], [1.176, 1.862], [1.155, 1.848], [1.06, 1.852], [1.045, 1.87], [1.03, 1.93], [0.93, 1.96], [0.92, 2.04]]; K.add('dash', sweep(pr.reverse(), -0.865, 0.865, 30, dz, 25)); const F = (x) => 1.85 + dz(x);
  // Kombiinstrument unter eigener Haube
  K.add('dash', box(0.42, 0.2, 0.14, 0.018, [12, 8, 8]), [0.42, 1.165, F(0.42) - 0.005], [0.18, 0, 0]); K.add('dash', box(0.45, 0.022, 0.2, 0.01, [12, 6, 8]), [0.42, 1.275, F(0.42) - 0.03], [0.05, 0, 0]); for (const s of [-1, 1]) K.add('dash', box(0.018, 0.19, 0.12, 0.008, [4, 8, 8]), [0.42 + s * 0.216, 1.175, F(0.42) - 0.06], [0.18, 0, 0]);
  K.add('glassblack', box(0.39, 0.165, 0.006, 0.003), [0.42, 1.178, F(0.42) - 0.08], [0.18, 0, 0]); for (const s of [-1, 1]) gauge(K, [0.42 + s * 0.087, 1.182, F(0.42) - 0.089], [0, 0.18, -0.98], 0.062, 'dark', 0.012);
  for (const [i, c] of [[0, 'green'], [1, 'red'], [2, 'yellow'], [3, 'red']]) K.add(c, box(0.008, 0.008, 0.003, 0.001), [0.42, 1.145 + i * 0.022, F(0.42) - 0.088]);
  // Mitte: Lüfter, Schieber, Radio; Handschuhfach
  for (const x of [-0.06, 0.1, -0.76]) { K.add('black', box(0.13, 0.052, 0.02, 0.005), [x, 1.125, F(x) - 0.004]); for (let i = 0; i < 4; i++) K.add('dark', box(0.118, 0.0035, 0.016, 0.0015), [x, 1.108 + i * 0.011, F(x) - 0.012]); }
  K.add('dash', box(0.26, 0.2, 0.09, 0.015, [8, 8, 6]), [0.02, 0.965, 1.9], [0.1, 0, 0]); for (let i = 0; i < 3; i++) { K.add('black', box(0.2, 0.01, 0.006, 0.003), [0.02, 1.035 - i * 0.022, 1.851 + i * 0.001]); K.add('white', box(0.012, 0.017, 0.016, 0.003), [-0.04 + i * 0.045, 1.035 - i * 0.022, 1.845]); }
  K.add('black', box(0.185, 0.054, 0.02, 0.004), [0.02, 0.93, 1.858], [0.1, 0, 0]); K.add('green', box(0.075, 0.015, 0.004, 0.0015), [0.02, 0.94, 1.848], [0.1, 0, 0]); for (const s of [-1, 1]) knob(K, 0.02 + s * 0.075, 0.93, 1.846, 'black', 0.01); for (let i = 0; i < 6; i++) K.add('dark', box(0.013, 0.008, 0.008, 0.002), [-0.017 + i * 0.015, 0.916, 1.85]);
  K.add('dash', box(0.36, 0.09, 0.014, 0.008, [10, 8, 4]), [-0.45, 1.1, F(0.45) - 0.006]); K.add('black', box(0.06, 0.014, 0.014, 0.005), [-0.45, 1.128, F(0.45) - 0.015]); K.add('black', tube([[-0.32, 1.17, F(0.3) - 0.0], [-0.35, 1.19, F(0.33) - 0.04], [-0.6, 1.19, F(0.55) - 0.04], [-0.63, 1.17, F(0.58) - 0.0]], 0.009, 40, 10));
  // Außen: Scheinwerfer, Zeichen, Spiegel, Wischer
  for (const s of [1, -1]) { for (const [x, rad] of [[0.715, 0.069], [0.56, 0.062]]) { const at = [s * x, 0.928, 2.318 - (x - 0.56) * 0.12], bowl = new THREE.SphereGeometry(rad * 1.12, 32, 12, 0, TAU, 0, 1.1).rotateX(Math.PI / 2).scale(1, 1, 0.45); K.add('chrome', torus(rad, 0.007, 10, 48), at); K.add('alu', cyl(rad, rad, 0.04, 40, true), [at[0], at[1], at[2] - 0.02], [Math.PI / 2, 0, 0]); K.add('lens', bowl, [at[0], at[1], at[2] - rad * 0.235]); }
    const m = [s * 1.055, 1.34, 1.67]; mirror(K, m, [s * -0.12, 0.03, -0.99], 0.13, 0.19, 'black', 0.025, 0.075); K.add('black', tube([[s * 0.985, 1.3, 1.7], [s * 0.94, 1.27, 1.705], [s * 0.9, 1.255, 1.71]], 0.013, 16, 10)); K.add('black', tube([[s * 0.985, 1.25, 1.7], [s * 0.94, 1.235, 1.705], [s * 0.9, 1.225, 1.71]], 0.013, 16, 10)); K.add('black', box(0.03, 0.085, 0.09, 0.012), [s * 0.908, 1.24, 1.71]); }
  logo(K, 0.082, new THREE.Matrix4().makeTranslation(0, 0.93, 2.352), 'chrome', 0.012, true);
  const gz = (y) => 2.145 - (y - 1.19) * 0.71 + 0.03; for (const x of [0.52, -0.12]) { K.add('black', cyl(0.014, 0.018, 0.03, 16), [x, 1.19, gz(1.19)]); K.add('black', tube([[x, 1.195, gz(1.195)], [x - 0.18, 1.25, gz(1.25)], [x - 0.3, 1.28, gz(1.28)]], 0.006, 16, 8)); K.add('black', tube([[x - 0.02, 1.235, gz(1.235) - 0.008], [x - 0.3, 1.285, gz(1.285) - 0.008], [x - 0.56, 1.325, gz(1.325) - 0.012]], 0.005, 20, 6)); }
}
MATS.lens = [null, '#e7ecee', 0.35, 0.28];

/* ---------- Mercedes Sprinter: Cockpit und Sitze hat das Modell, dazu Lenkrad, Uhren, Bildschirm, Innenspiegel und Fahrgastraum ---------- */
function sprinter(K, env) {
  Object.assign(K.mats, { roof: ['wool', '#a9a8a2'], pillar: ['plastic', '#8f8e89'], door: ['plastic', '#4a4c50'], floor: ['wood', '#5d4a38'], seat: ['check', '#3b4660'], seat2: ['leather', '#1a1b1f'], seatbox: ['plastic', '#26272a'], bolt: ['plastic', '#222326'], screen: [null, '#0a1420', 0, 0.12], blue: [null, '#3f8fd0', 0, 0.5] });
  liner(K, env.body, env.ground, env.mid, (g) => g.role === 'paint', [[1, 0.72], [1, 1.36], [1, 2.3], [2, 0.48]], (x, y, z) => (z > 0.48 || y < 0.72 ? null : y > 2.3 ? 'roof' : y > 1.36 ? 'pillar' : 'door'), 0.02);
  K.add('floor', box(1.8, 0.03, 3.3, 0.008, [4, 4, 4]), [0, 0.745, -1.2]); for (const z of [-0.55, -1.45, -2.35]) seat(K, 0, 1.55, 1.2, z, { ribs: 14, deep: 0.48, back: 0.62, lean: 12, head: 0, base: 0.3 });
  wheel(K, [0.52, 1.47, 1.345], [0, 0.56, -0.83], 0.2, { rim: 'black', metal: 'black', spokes: [[0.12, 0.04], [Math.PI - 0.12, 0.04], [-Math.PI / 2 - 0.32, 0.035], [-Math.PI / 2 + 0.32, 0.035]], hub: 0.05, horn: 'black', pad: [0.15, 0.13], drop: 0.05 });
  { const a = V(0, 0.56, -0.83).normalize(), M = new THREE.Matrix4().compose(V(0.52, 1.47, 1.345).addScaledVector(a, -0.004), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), a), V(1, 1, 1)); K.add('chrome', torus(0.021, 0.0018, 8, 40), 0, M); for (let i = 0; i < 3; i++) K.add('chrome', new THREE.ConeGeometry(0.0032, 0.021, 4).translate(0, 0.0105, 0).rotateZ(i * TAU / 3), 0, M); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), a); K.add('black', cyl(0.036, 0.045, 0.2, 28), V(0.52, 1.47, 1.345).addScaledVector(a, -0.16).toArray(), q); for (const s of [-1, 1]) K.add('black', box(0.13, 0.014, 0.024, 0.006), V(0.52 + s * 0.095, 1.48, 1.345).addScaledVector(a, -0.085).toArray(), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.6, 0, s * 0.12))); }
  // Uhren in der Mulde unter der Haube
  const gz = (y) => 1.606 + (y - 1.5) * 0.49; for (const s of [-1, 1]) gauge(K, [0.52 + s * 0.082, 1.512, gz(1.512) - 0.012], [0, 0.44, -0.9], 0.06, 'dark', 0.01); K.add('glassblack', box(0.03, 0.08, 0.004, 0.001), [0.52, 1.512, gz(1.512) - 0.006], [0.455, 0, 0]);
  // Mittelkonsole: Bildschirm, Lüfter, Regler; Schalthebel
  const cz = (y) => 1.445 + (y - 1.436) * (y > 1.41 ? 1.0 : 0.64), rx = (y) => (y > 1.41 ? 0.79 : 0.57); K.add('black', box(0.2, 0.115, 0.014, 0.006), [-0.05, 1.455, cz(1.455)], [rx(1.455), 0, 0]); K.add('screen', box(0.18, 0.095, 0.004, 0.001), [-0.05, 1.459, cz(1.459) - 0.012], [rx(1.455), 0, 0]); for (let i = 0; i < 4; i++) K.add('blue', box(0.026, 0.026, 0.003, 0.001), [-0.107 + i * 0.038, 1.46, cz(1.46) - 0.0145], [rx(1.455), 0, 0]);
  for (const x of [-0.13, 0.03]) K.add('black', box(0.12, 0.05, 0.016, 0.005), [x, 1.52, 1.535], [0.9, 0, 0]);
  for (let i = 0; i < 3; i++) { K.add('black', cyl(0.021, 0.024, 0.022, 28), [-0.115 + i * 0.065, 1.35, cz(1.35) - 0.022], [0.57 - Math.PI / 2, 0, 0]); K.add('chrome', torus(0.0235, 0.0015, 6, 36), [-0.115 + i * 0.065, 1.35, cz(1.35) - 0.017], [0.57, 0, 0]); } for (let i = 0; i < 6; i++) K.add('dark', box(0.024, 0.014, 0.01, 0.003), [-0.125 + i * 0.03, 1.395, cz(1.395) - 0.012], [0.57, 0, 0]);
  K.add('rubber', cyl(0.035, 0.055, 0.07, 28), [0.09, 1.262, 1.31], [-0.9, 0, 0]); lever(K, [[0.09, 1.27, 1.3], [0.09, 1.31, 1.25], [0.09, 1.345, 1.225]], 0.007, 'black', 0.024);
  K.add('bolt', box(0.3, 0.34, 0.62, 0.03, [8, 8, 8]), [0, 0.8, 0.95]); for (const s of [-1, 1]) K.add('bolt', new THREE.CylinderGeometry(0.038, 0.038, 0.06, 24), [s * 0.07, 0.975, 1.1]);
  for (const [dx, big] of [[0.12, 0], [0, 0], [-0.11, 1]]) { const x = 0.52 + dx; K.add('rubber', box(0.062, big ? 0.17 : 0.062, 0.016, 0.006, [6, 8, 4]), [x, big ? 0.84 : 0.87, 1.72], [0.55, 0, 0]); K.add('black', tube([[x, 0.86, 1.735], [x, 0.98, 1.79], [x, 1.1, 1.8]], 0.007, 16, 8)); } K.add('bolt', box(1.7, 0.6, 0.02, 0.005, [4, 4, 4]), [0, 0.9, 1.86], [-0.14, 0, 0]);
  mirror(K, [0, 1.965, 1.36], [0.43, -0.1, -0.9], 0.23, 0.065, 'black', 0.02, 0.018); K.add('black', tube([[0, 1.98, 1.38], [0, 2.02, 1.4], [0, 2.06, 1.36]], 0.007, 16, 8)); for (const s of [1, -1]) K.add('roof', box(0.5, 0.014, 0.17, 0.006, [8, 4, 8]), [s * 0.42, 2.045, 1.27], [0.1, 0, 0]);
}
// Armaturenbrett, Bodenmatte und Wände dürfen vorn nicht durchs Blech stoßen: jeder Punkt vor der Sitzbank wird waagerecht
// auf der Linie zur Fahrzeugmitte so weit zurückgenommen, bis er hinter der Außenhaut liegt
const SKIN = { t1: (g) => /Body_(Top|Bottom)/.test(g.full) && /White|Body_Bottom1/.test(g.name), t2: (g) => g.role === 'livery' || (/1_Body/.test(g.full) && g.lo[1] > 0.5), t3: (g) => g.role === 'paint' };
function tuck(K, { body, ground, mid }, pick, z0 = 1.2, gap = 0.018) {
  const T = []; for (const g of body) if (pick(g)) for (let i = 0; i < g.I.length; i += 3) { const t = [0, 1, 2].map((k) => { const v = g.I[i + k] * 3; return [g.P[v], g.P[v + 1] - ground, g.P[v + 2] - mid]; }); if (Math.max(...t.map((q) => q[2])) > z0) T.push({ t, lo: Math.min(...t.map((q) => q[1])), hi: Math.max(...t.map((q) => q[1])) }); }
  const far = (y, dx, dz) => { let m = 0; for (const { t, lo, hi } of T) { if (y < lo || y > hi) continue; const s = []; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if (a[1] > y !== b[1] > y) { const u = (y - a[1]) / (b[1] - a[1]); s.push([a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u - z0]); } } if (s.length < 2) continue; const [a, b] = s, ex = b[0] - a[0], ez = b[1] - a[1], d = dx * ez - dz * ex; if (Math.abs(d) < 1e-9) continue; const r = (a[0] * ez - a[1] * ex) / d, u = (a[0] * dz - a[1] * dx) / d; if (u >= -0.001 && u <= 1.001 && r > m) m = r; } return m; };
  let n = 0; for (const [k, list] of K.parts) if (/^(dash|panel|mat|door2?)\|/.test(k)) for (const g of list) { const p = g.attributes.position; let hit = 0; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) - z0; if (z < 0.05) continue; const r = Math.hypot(x, z), m = far(p.getY(i), x / r, z / r) - gap; if (m > 0.3 && r > m) { p.setX(i, x * m / r); p.setZ(i, z * m / r + z0); hit++; } } n += hit; } console.log(K.name, 'hinter die Außenhaut genommen:', n, 'Punkte');
}
const KITS = { t1, t2, t3, sprinter };
export function build(name, env) { const K = new Kit(name); KITS[name](K, env); if (SKIN[name]) tuck(K, env, SKIN[name]); return K.out(env); }
