/* Race – Bausatz für die Bullis: Cockpit, Sitze, Verkleidung und Anbauteile, die den Modellen fehlen. Wird von
 * scripts/build_race_cars.mjs aufgerufen (Regel parts), die Teile landen im Modell wie alle anderen (Lenkrad und Spiegel
 * werden dort herausgelöst, Fahrerprüfung und Schäden rechnen mit).
 *   build(name, { body, ground, mid, wheels, material }) → Teile wie aus gather(): { mat, name, full, key, role, inn, look, P, Q, U, I, lo, hi }
 * Alle Maße in Autoachsen: +x links, +y oben, +z vorn, Ursprung am Boden zwischen den Achsen, Meter. */
import * as THREE from '../race/vendor/three.module.js';
import { occluder, cast } from './race_ao.mjs';
import { cabinT2, cabinT3, lining } from './race_bus_cabins.mjs';   // Innenräume von T2b und T3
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

/* ---------- Tiefe an der Außenhaut: Radkästen, Fugen, Fensterdichtungen, Scheinwerfer, Unterboden ---------- */
Object.assign(MATS, { well: [null, '#131314', 0, 0.96], under: [null, '#19191b', 0, 0.92], seam: [null, '#050506', 0, 0.85], seal: [null, '#0c0c0e', 0, 0.5], band: [null, '#060708', 0, 0.22], glow: [null, '#f4efdd', 0, 0.25] });
// Suchbaum aus den gewählten Blechen, in Autoachsen
const skinOf = (env, pick) => occluder(env.body.filter(pick).map((g) => ({ P: g.P, I: g.I, o: [0, -env.ground, -env.mid] })));
const raw = (P, I, N) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); else g.computeVertexNormals(); return g; };
// Dreiecke der Karosserie, für die test(Mitte, Normale) gilt, bekommen einen anderen Werkstoff (Unterboden, Radkasten von innen)
function recoat(K, env, m, pick, test) {
  let n = 0; for (const g of env.body) { if (!pick(g)) continue; const J = [], P = [], N = []; for (let i = 0; i < g.I.length; i += 3) { const t = [g.I[i], g.I[i + 1], g.I[i + 2]], c = [0, 1, 2].map((k) => (g.P[t[0] * 3 + k] + g.P[t[1] * 3 + k] + g.P[t[2] * 3 + k]) / 3), q = [0, 1, 2].map((k) => (g.Q[t[0] * 3 + k] + g.Q[t[1] * 3 + k] + g.Q[t[2] * 3 + k]) / 3); if (!test(c[0], c[1] - env.ground, c[2] - env.mid, q)) { J.push(...t); continue; } n++; for (const v of t) { P.push(g.P[v * 3], g.P[v * 3 + 1] - env.ground, g.P[v * 3 + 2] - env.mid); N.push(g.Q[v * 3], g.Q[v * 3 + 1], g.Q[v * 3 + 2]); } } if (!P.length) continue; g.I = Uint32Array.from(J); K.add(m, raw(P, P.map((_, i) => i).slice(0, P.length / 3), N)); } console.log(K.name, m + ':', n, 'Dreiecke umgefärbt');
}
// Innenkotflügel: folgt dem Radausschnitt des Blechs, nach innen bis xin (eine Zahl oder [vorn, hinten]), oben höchstens top. Schließt den Blick auf Boden, Sitze und Wände
// seat = [Höhe, u]: vorn liegt der Kotflügel bis zum Anteil u der Breite tiefer, unter dem Sitzpolster; nur die Außenkante reicht bis ans Blech hinauf
function wells(K, env, skin, xin, top, big = 0.5, seat = [top, 0], low = 0.42) {
  const n = 40, a0 = -low, a1 = Math.PI + low; for (const k in env.wheels) {
    const w = env.wheels[k], xi = xin[w.z > 0 ? 0 : 1] ?? xin, sd = Math.sign(w.x), R = [], X = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), at = (q) => [w.y + Math.sin(a) * q, w.z + Math.cos(a) * q]; let q = w.r + 0.035, x = null; for (; q < big; q += 0.006) { const [y, z] = at(q), t = cast(skin, sd * (Math.abs(w.x) - 0.1), y, z, sd, 1e-6, 1e-6, 0.6); if (t < 0.6) { x = Math.abs(w.x) - 0.1 + t; break; } } R.push(x === null ? 0 : q + 0.016); X.push(x); }
    for (let i = 0; i <= n; i++) if (!R[i]) { let j = 1; while (!R[i] && j < n) { R[i] = R[i - j] || R[i + j] || 0; X[i] ??= X[i - j] ?? X[i + j] ?? null; j++; } } const S = R.map((_, i) => Math.max(...[-1, 0, 1].map((d) => R[clamp(i + d, 0, n)]))), P = [], I = [], C = [], J = []; C.push(sd * xi, w.y, w.z);
    for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), full = Math.max(0.28, w.y + Math.sin(a) * S[i]), y = Math.min(top, full), z = w.z + Math.cos(a) * S[i], [yo, zo] = [y, z], t = cast(skin, sd * (Math.abs(w.x) - 0.1), yo, zo, sd, 1e-6, 1e-6, 0.6), xo = (t < 0.6 ? Math.abs(w.x) - 0.1 + t : X[i]) - 0.006; for (const u of [0, 0.35, 0.62, 0.72, 0.9, 1]) P.push(sd * lerp(xi, xo, u), u === 1 ? full : w.z > 0 && u <= seat[1] ? Math.min(y, seat[0]) : y, z);
      C.push(sd * xi, y, z); if (i < n) { for (let u = 0; u < 5; u++) { const a = i * 6 + u, b = a + 6; sd > 0 ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); } sd > 0 ? J.push(0, i + 1, i + 2) : J.push(0, i + 2, i + 1); } }
    // Innenseite: beide Richtungen anlegen kostet wenig und lässt nirgends eine Lücke
    for (const [p, q] of [[P, I], [C, J]]) { const g = raw(p, q), c = V(w.x, w.y, w.z), m = Math.floor(q.length / 6) * 3, a = V().fromArray(p, q[m] * 3), nn = V().fromBufferAttribute(g.attributes.normal, q[m]); if (nn.dot(c.sub(a)) < 0) { for (let i = 0; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]]; K.add('well', raw(p, q)); } else K.add('well', g); }
  }
}
// Ecken eines Linienzugs [(a, b), …] runden
const round = (pts, r = 0.05) => pts.flatMap((p, i) => { if (!i || i === pts.length - 1) return [p]; const a = pts[i - 1], b = pts[i + 1], q = (o) => { const d = Math.hypot(o[0] - p[0], o[1] - p[1]), t = Math.min(0.5, r / d); return [p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t]; }, s = q(a), e = q(b); return [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => [0, 1].map((k) => (1 - t) ** 2 * s[k] + 2 * t * (1 - t) * p[k] + t * t * e[k])); });
// Fuge: dunkles Band auf dem Blech. side = [±1, 'x'] (Punkte z, y) oder [±1, 'z'] (Punkte x, y); wo das Blech springt, reißt sie ab
function seam(K, skin, [sd, ax], pts, w = 0.0055, m = 'seam') {
  const far = 3, hit = (a, y) => { const o = ax === 'x' ? [sd * far, y, a] : [a, y, sd * far], d = ax === 'x' ? [-sd, 1e-6, 1e-6] : [1e-6, 1e-6, -sd], t = cast(skin, ...o, ...d, far); return t < far - 0.05 ? V(o[0] + d[0] * t, o[1], o[2] + d[2] * t) : null; }, run = []; const flush = () => { if (run.length > 1) { const P = [], N = [], I = []; run.forEach(([p, n], i) => { const t = run[Math.min(run.length - 1, i + 1)][0].clone().sub(run[Math.max(0, i - 1)][0]).normalize(), b = t.clone().cross(n).normalize(); for (const u of [-1, 1]) { P.push(...p.clone().addScaledVector(b, u * w / 2).addScaledVector(n, 0.0024).toArray()); N.push(...n.toArray()); } if (i) { const a = i * 2 - 2, f = b.clone().cross(t).dot(n) > 0; f ? I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }); K.add(m, raw(P, I, N)); } run.length = 0; };
  for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.03)); for (let j = i ? 1 : 0; j <= n; j++) { const u = lerp(a[0], b[0], j / n), y = lerp(a[1], b[1], j / n), p = hit(u, y), e = 0.004, q = hit(u + e, y), r = hit(u, y + e); if (!p || !q || !r) { flush(); continue; } const nn = q.sub(p).cross(r.sub(p)).normalize(); if ((ax === 'x' ? nn.x : nn.z) * sd < 0) nn.negate(); if (Math.abs(ax === 'x' ? nn.x : nn.z) < 0.35) { flush(); continue; } if (run.length && run[run.length - 1][0].distanceTo(p) > 0.07) flush(); run.push([p, nn]); } } flush();
}
// Rand jeder Scheibe als geordneter Linienzug mit Normale nach außen: [{ p, n, b }, …], b zeigt in der Scheibenebene nach außen
function panes(env, pick, want = () => true) {
  const out = []; for (const g of env.body) { if (!pick(g)) continue; const id = new Map(), at = [], N = [], re = (v) => { const p = [g.P[v * 3], g.P[v * 3 + 1] - env.ground, g.P[v * 3 + 2] - env.mid], k = p.map((x) => Math.round(x * 2500)).join(); if (!id.has(k)) { id.set(k, at.length); at.push(V(...p)); N.push(V()); } const i = id.get(k); N[i].add(V(g.Q[v * 3], g.Q[v * 3 + 1], g.Q[v * 3 + 2])); return i; }, E = new Map(); for (let i = 0; i < g.I.length; i += 3) { const t = [re(g.I[i]), re(g.I[i + 1]), re(g.I[i + 2])]; for (let j = 0; j < 3; j++) { const a = t[j], b = t[(j + 1) % 3]; if (a === b) continue; const k = Math.min(a, b) + '_' + Math.max(a, b); E.set(k, E.has(k) ? null : [a, b]); } }
    const nx = new Map(); for (const e of E.values()) if (e) for (const [a, b] of [e, [e[1], e[0]]]) (nx.get(a) || nx.set(a, []).get(a)).push(b); const used = new Set();
    for (const s of nx.keys()) { if (used.has(s)) continue; const L = [s]; used.add(s); for (let c = s; ;) { const n = nx.get(c).find((q) => !used.has(q)); if (n === undefined) break; used.add(n); L.push(n); c = n; } const len = L.reduce((x, v, i) => x + at[v].distanceTo(at[L[(i + 1) % L.length]]), 0); if (len < 0.8 || L.length < 4) continue;
      const Q = []; for (const v of L) if (!Q.length || at[v].distanceTo(at[Q[Q.length - 1]]) > 0.012) Q.push(v); if (at[Q[0]].distanceTo(at[Q[Q.length - 1]]) < 0.012) Q.pop(); const c = V(); for (const v of Q) c.addScaledVector(at[v], 1 / Q.length); const A = V(); Q.forEach((v, i) => A.add(at[v].clone().sub(c).cross(at[Q[(i + 1) % Q.length]].clone().sub(c)))); A.normalize(); if (A.dot(V(c.x, 0, Math.abs(c.x) > 0.5 ? 0 : c.z)) < 0) { A.negate(); Q.reverse(); }
      if (!want(c, A, len)) continue; out.push({ c, A, len, list: Q.map((v, i) => { const p = at[v], a = at[Q[(i + Q.length - 1) % Q.length]], b = at[Q[(i + 1) % Q.length]], d0 = p.clone().sub(a).normalize(), d1 = b.clone().sub(p).normalize(), t = d0.clone().add(d1).normalize(), n = N[v].clone().normalize(); if (n.dot(A) < 0) n.negate(); if (n.dot(A) < 0.5) n.copy(A); const e = t.clone().cross(n).normalize(), k = 1 / Math.max(0.6, d0.clone().cross(n).normalize().dot(e)); return { p: p.clone(), n, b: e, k }; }) }); } } return out;
}
// Rand der sichtbaren Öffnung, wo die Scheibe hinter dem Blech liegt: von der Mitte aus in alle Richtungen bis zum Blech suchen
function opening(pane, skin) {
  const { c, A } = pane, u = V(0, 1, 0).cross(A).normalize(), v = A.clone().cross(u), at = (w, q) => { const o = c.clone().addScaledVector(u, Math.cos(w) * q).addScaledVector(v, Math.sin(w) * q).addScaledVector(A, 0.4); return [o, cast(skin, o.x, o.y, o.z, -A.x + 1e-6, -A.y + 1e-6, -A.z + 1e-6, 0.46)]; }, L = [], n = 220;
  for (let i = 0; i < n; i++) { const w = i / n * TAU; let a = 0.1, b = 0; for (let q = 0.12; q < 1.2; q += 0.012) if (at(w, q)[1] < 0.46) { b = q; break; } else a = q; if (!b) continue; for (let k = 0; k < 9; k++) { const m = (a + b) / 2; if (at(w, m)[1] < 0.46) b = m; else a = m; } const [o, t] = at(w, b); L.push(o.addScaledVector(A, -t)); }
  const Q = L.filter((p, i) => !i || p.distanceTo(L[i - 1]) > 0.004); return { ...pane, list: Q.map((p, i) => { const e = Q[(i + 1) % Q.length].clone().sub(Q[(i + Q.length - 1) % Q.length]).cross(A).normalize(); if (e.dot(p.clone().sub(c)) < 0) e.negate(); return { p, n: A, b: e, k: 1 }; }) };
}
// Profil [(b, n), …] um den Rand einer Scheibe ziehen
function frame(K, pane, prof, m = 'seal') {
  const P = [], I = [], n = pane.list.length, q = prof.length; for (const { p, n: nn, b, k } of pane.list) for (const [u, v] of prof) P.push(...p.clone().addScaledVector(b, u * k).addScaledVector(nn, v).toArray()); for (let i = 0; i < n; i++) for (let j = 0; j + 1 < q; j++) { const a = i * q + j, b = ((i + 1) % n) * q + j; I.push(a, a + 1, b, a + 1, b + 1, b); } let g = raw(P, I); const mj = Math.floor(q / 2), nv = V().fromBufferAttribute(g.attributes.normal, mj); if (nv.dot(pane.list[0].n) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g = raw(P, I); } K.add(m, crease(g, 50));
}
const RUBBER = [[-0.011, -0.03], [-0.0105, 0.001], [-0.007, 0.0055], [0, 0.0075], [0.007, 0.006], [0.0105, 0.001], [0.011, -0.006]];
// Scheinwerfer: Chromring, Hohlspiegel mit Birne, klares Glas davor; n = Blickrichtung
function lamp(K, at, n, R, deep, { glass = 0.3, ring = 0.008, rm = 'chrome' } = {}) {
  const M = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...n).normalize()), V(1, 1, 1)), put = (m, g, z = 0, role) => K.add(m, g, 0, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, z)), role), pr = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pr.push(new THREE.Vector2(Math.max(0.0001, u * R), deep * (u * u - 1))); } const b = new THREE.LatheGeometry(pr, R < 0.07 ? 30 : 44).rotateX(Math.PI / 2).scale(1, 1, 1), p = b.attributes.position, q = b.attributes.normal; // Hohlspiegel öffnet nach +z
  const I = [...b.index.array], v = V().fromBufferAttribute(q, 7 * 1); if (v.z < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; b.setIndex(I); for (let i = 0; i < q.count; i++) q.setXYZ(i, -q.getX(i), -q.getY(i), -q.getZ(i)); } void p; put('mirrorbowl', b); put(rm, torus(R + ring * 0.4, ring, 12, 56)); put('glow', ball(R * 0.13, 14), -deep * 0.5); put('chrome', cyl(R * 0.2, R * 0.2, R * 0.05, 24).rotateX(Math.PI / 2), -deep * 0.28);
  if (glass) { const g = new THREE.SphereGeometry(R, R < 0.07 ? 30 : 40, R < 0.07 ? 9 : 14, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, glass); put('lens', g, 0.001, 'clear'); }
}
MATS.mirrorbowl = [null, '#e4e8ea', 1, 0.12];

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
  K.add('mirror', new THREE.ShapeGeometry(s, 10), 0, M, 'mirror'); if (shell && c > deep / 2.05 + 0.002) K.add(shell, schale(w + 0.018, h + 0.018, c + 0.009, deep), 0, M); else if (shell) K.add(shell, box(w + 0.018, h + 0.018, deep, Math.min(round, deep / 2.05), [10, 8, 6], (v) => { if (v.z < 0) { v.x *= 1 + v.z * 5; v.y *= 1 + v.z * 5; } }), 0, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -deep / 2 - 0.002)));
}
// Gehäuse mit demselben Eckenradius wie das Glas: Ringe von der Vorderkante nach hinten, dort gewölbt geschlossen. k < 0 = fester Einzug in Metern: die Lippe greift gut 1 mm über das Glas, dahinter ist die Schale zu
function schale(w, h, r, deep) {
  const N = 14, P = [], I = [], in0 = 0.0105, L = [[-0.003, 0], [-0.0025, -in0], [0.0015, -in0 + 0.0015], [0.0015, -0.002], [-0.002, 1], [-deep * 0.35, 1], [-deep * 0.62, 0.95], [-deep * 0.84, 0.8], [-deep * 0.96, 0.52], [-deep, 0]], n = 4 * (N + 1);
  for (const [z, k] of L) for (let q = 0; q < 4; q++) for (let i = 0; i <= N; i++) { const a = (q + i / N) * TAU / 4, sx = q === 0 || q === 3 ? 1 : -1, sy = q < 2 ? 1 : -1; if (k < 0) P.push(sx * (w / 2 - r) + Math.max(0.001, r + k) * Math.cos(a), sy * (h / 2 - r) + Math.max(0.001, r + k) * Math.sin(a), z); else P.push((sx * (w / 2 - r) + r * Math.cos(a)) * k, (sy * (h / 2 - r) + r * Math.sin(a)) * k, z); }
  for (let j = 0; j + 1 < L.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; I.push(a, a + n, b, b, a + n, b + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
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
  if (c.sides) for (const sd of [1, -1]) { const P = [], I = [], cutZ = [Math.max(b0, c.rear), b1, a0, a1], Zs = [...Array.from({ length: 31 }, (_, i) => i / 30 * 9), ...cutZ.map(() => 9)].length - 1, n = Zs, Ys = [...Array.from({ length: 11 }, (_, j) => lerp(c.floor2 - 0.01, c.belt - 0.005, j / 10)), at].sort((p, q) => p - q), m = Ys.length - 1, F = [];
    for (let j = 0; j <= m; j++) { const y = Ys[j], x = c.w(y) + c.sides, e = c.nose(y) - c.bow * x * x - 0.02, z = [...Array.from({ length: 31 }, (_, i) => lerp(c.rear, e, i / 30)), ...cutZ].sort((p, q) => p - q); F.push(z); for (let i = 0; i <= n; i++) P.push(sd * x, y, z[i]); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const zm = (F[j][i] + F[j][i + 1]) / 2; if (Ys[j] < at - 1e-6 && ((zm > a0 && zm < a1) || (zm > cutZ[0] && zm < b1))) continue;   // Radausschnitt bleibt frei
      const a = j * (n + 1) + i, b = a + n + 1; sd > 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const sgn = g.attributes.normal.getX(40) * sd; if (sgn > 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); } K.add('door', g); }
  // Sitzkasten über den Radkästen
  const bz = s.z - 0.04, bl = 0.6, top = s.y - 0.11; K.add('seatbox', box(ai * 2, top - floor + 0.02, bl, 0.012, [8, 6, 6]), [0, (top + floor) / 2, bz + bl / 2]); K.add('seatbox', box(wx * 2 - 0.03, Math.max(0.03, top - at), bl, 0.012, [8, 4, 6]), [0, at + 0.003 + Math.max(0.03, top - at) / 2, bz + bl / 2]); for (const x of [0.22, -0.22]) slot(K, 'chrome', x, (top + floor) / 2 + 0.03, bz + bl + 0.003, 0.09, 0.012);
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
  // Außenhaut: Radkästen, Türfugen (Fahrertüren, Doppeltür links, Heck), Scheinwerfer mit Tiefe
  const pick = (g) => /Body_(Top|Bottom)/.test(g.full) && /White|Body_Bottom1/.test(g.name), skin = skinOf(env, pick), low = (g) => pick(g) || /Body.*tire/.test(g.full), near = (y, z) => Object.values(env.wheels).some((q) => Math.hypot(y - q.y, z - q.z) < q.r + 0.16);
  recoat(K, env, 'under', (g) => /tire/.test(g.name), (x, y) => y < 0.4); recoat(K, env, 'under', low, (x, y, z, n) => (n[1] < -0.55 && y < 0.62 && Math.abs(x) < 0.78 && z > -1.92 && z < 1.98) || (near(y, z) && Math.abs(x) < 0.76 && y < 0.75 && (Math.abs(n[0]) < 0.55 || n[0] * x < 0))); wells(K, env, skin, 0.465, 0.71, 0.5, [0.672, 0.9]);
  for (const s of [1, -1]) { seam(K, skin, [s, 'x'], round([[1.695, 1.25], [1.7, 0.33]], 0.03)); seam(K, skin, [s, 'x'], round([[1.8, 1.31], [1.545, 1.737], [0.772, 1.737], [0.772, 0.3]], 0.05)); }
  seam(K, skin, [1, 'x'], round([[0.735, 0.42], [0.735, 1.737], [-0.435, 1.737], [-0.435, 0.42], [0.735, 0.42]], 0.045)); seam(K, skin, [1, 'x'], [[0.175, 1.735], [0.175, 0.42]]); for (const y of [1.1, 0.6]) for (const z of [0.752, -0.452]) K.add('chrome', cyl(0.009, 0.009, 0.06, 14), [0.815, y, z]);
  seam(K, skin, [-1, 'x'], round([[-0.78, 0.98], [-0.62, 0.98], [-0.62, 0.8], [-0.78, 0.8], [-0.78, 0.98]], 0.03));
  seam(K, skin, [-1, 'z'], round([[0, 0.94], [0.63, 0.94], [0.6, 1.745], [-0.6, 1.745], [-0.63, 0.94], [0, 0.94]], 0.06)); seam(K, skin, [-1, 'z'], round([[-0.37, 0.44], [-0.37, 0.89], [0.37, 0.89], [0.37, 0.44]], 0.09));
  K.add('chrome', box(0.05, 0.035, 0.03, 0.01), [0, 0.97, -1.965]); K.add('chrome', box(0.04, 0.03, 0.03, 0.01), [0, 0.86, -1.975]);
  for (const s of [1, -1]) lamp(K, [s * 0.578, 0.735, 2.036], [s * 0.12, 0.02, 1], 0.098, 0.03, { glass: 0 });
  return K;
}

/* ---------- VW T2 „Bay Window“: schwarzes Polster, drei Uhren, große gewölbte Scheibe ---------- */
function t2(K, env) {
  cabinT2(K, { curtain });
  liner(K, env.body, env.ground, env.mid, (g) => g.role === 'livery' || (/1_Body/.test(g.full) && g.lo[1] > 0.5), [[1, 0.42], [1, 1.76], [2, 1.92]], (x, y, z) => (y > 1.76 ? 'roof' : y > 1.25 ? null : z > 1.92 ? 'panel' : y > 0.42 && Math.abs(x) > 0.5 ? 'door' : y > 0.42 ? 'panel' : null));
  mirror(K, [0, 1.69, 1.74], [0.31, -0.11, -0.94], 0.22, 0.06, 'black', 0.02, 0.018); K.add('chrome', tube([[0, 1.7, 1.76], [0, 1.74, 1.775], [0, 1.83, 1.8]], 0.0055, 20, 8));
  // Zeichen vorn, Gläser der Außenspiegel
  logo(K, 0.13, new THREE.Matrix4().makeTranslation(0, 0.925, 2.288), 'white', 0.014, true); for (const s of [1, -1]) mirror(K, [s * 0.953, 1.435, 1.617], [0, 0.02, -1], 0.098, 0.12, null, 0.016);
  // Radkästen geschlossen (sonst schaut der Sitzbezug durch), Scheinwerfer mit Hohlspiegel
  const skin = skinOf(env, (g) => g.role === 'livery' || (/1_Body/.test(g.full) && g.lo[1] > 0.5)); wells(K, env, skin, 0.455, 0.74, 0.5, [0.672, 0.62]); for (const s of [1, -1]) lamp(K, [s * 0.565, 0.85, 2.182], [s * 0.05, 0.1, 1], 0.074, 0.052, { glass: 0, ring: 0.011 });
}

/* ---------- VW T3: kantiges Kunststoffbrett, Doppelscheinwerfer, Spiegel, Wischer ---------- */
function t3(K, env) {
  cabinT3(K); K.add('black', box(0.05, 0.026, 0.02, 0.004, [4, 4, 4]), [0.305, 0.559, 1.784]);   // Scharnier des Gaspedals am Boden
  liner(K, env.body, env.ground, env.mid, (g) => g.role === 'paint', [[1, 0.5], [1, 1.17], [1, 1.75], [2, 1.93]], (x, y, z) => (y > 1.75 ? 'roof' : y > 1.17 ? 'pillar' : z > 1.93 ? 'panel' : y > 0.5 && Math.abs(x) > 0.5 ? 'door' : y > 0.5 ? 'panel' : null), 0.02);
  mirror(K, [0, 1.69, 1.68], [0.33, -0.1, -0.94], 0.23, 0.06, 'black', 0.02, 0.018); K.add('chrome', tube([[0, 1.7, 1.7], [0, 1.74, 1.715], [0, 1.82, 1.72]], 0.0055, 20, 8));
  // Außen: Scheinwerfer, Zeichen, Spiegel, Wischer
  for (const s of [1, -1]) { for (const [x, rad] of [[0.715, 0.069], [0.56, 0.062]]) { const at = [s * x, 0.928, 2.318 - (x - 0.56) * 0.12]; lamp(K, at, [0, 0, 1], rad, 0.05, { glass: 0.26 }); K.add('black', cyl(rad * 1.16, rad * 1.2, 0.05, 40, true), [at[0], at[1], at[2] - 0.026], [Math.PI / 2, 0, 0]); }
    const m = [s * 1.055, 1.34, 1.67]; mirror(K, m, [s * -0.12, 0.03, -0.99], 0.13, 0.19, 'black', 0.027, 0.05); K.add('black', tube([[s * 0.985, 1.3, 1.7], [s * 0.94, 1.27, 1.705], [s * 0.9, 1.255, 1.71]], 0.013, 16, 10)); K.add('black', tube([[s * 0.985, 1.25, 1.7], [s * 0.94, 1.235, 1.705], [s * 0.9, 1.225, 1.71]], 0.013, 16, 10)); K.add('black', box(0.03, 0.085, 0.09, 0.012), [s * 0.908, 1.24, 1.71]); }
  logo(K, 0.082, new THREE.Matrix4().makeTranslation(0, 0.93, 2.352), 'chrome', 0.012, true);
  const gz = (y) => 2.145 - (y - 1.19) * 0.71 + 0.03; for (const x of [0.52, -0.12]) { K.add('black', cyl(0.014, 0.018, 0.03, 16), [x, 1.19, gz(1.19)]); K.add('black', tube([[x, 1.195, gz(1.195)], [x - 0.18, 1.25, gz(1.25)], [x - 0.3, 1.28, gz(1.28)]], 0.006, 16, 8)); K.add('black', tube([[x - 0.02, 1.235, gz(1.235) - 0.008], [x - 0.3, 1.285, gz(1.285) - 0.008], [x - 0.56, 1.325, gz(1.325) - 0.012]], 0.005, 20, 6)); }
  // Außenhaut: Radkästen, Gummi um die Seitenscheiben, Fugen der Türen, der Schiebetür (rechts) samt Laufschiene, Heckklappe und Motorklappe
  const skin = skinOf(env, (g) => g.role === 'paint'); wells(K, env, skin, 0.54, 0.775, 0.5, [0.742, 0.62]); for (const p of panes(env, (g) => g.role === 'glass', (c) => Math.abs(c.x) > 0.6)) frame(K, opening(p, skin), RUBBER); for (const p of panes(env, (g) => g.role === 'glass', (c) => Math.abs(c.x) < 0.3)) lining(K, opening(p, skin));
  for (const s of [1, -1]) seam(K, skin, [s, 'x'], round([[2.012, 0.42], [2.012, 1.2], [1.66, 1.722], [1.6, 1.738], [0.765, 1.748], [0.765, 0.86], [0.86, 0.735], [1.02, 0.722]], 0.05));
  seam(K, skin, [-1, 'x'], round([[0.7, 0.35], [0.7, 1.775], [-0.53, 1.775], [-0.53, 0.35], [0.7, 0.35]], 0.05)); seam(K, skin, [-1, 'x'], [[-0.55, 1.105], [-1.93, 1.105]], 0.014); K.add('black', box(0.03, 0.026, 0.13, 0.01), [-0.945, 0.885 + 0.2, 0.61]);
  seam(K, skin, [-1, 'x'], round([[0.98, 0.98], [1.14, 0.98], [1.14, 0.84], [0.98, 0.84], [0.98, 0.98]], 0.03));
  seam(K, skin, [-1, 'z'], round([[0, 0.965], [0.765, 0.965], [0.745, 1.3], [0.665, 1.8], [-0.665, 1.8], [-0.745, 1.3], [-0.765, 0.965], [0, 0.965]], 0.05)); seam(K, skin, [-1, 'z'], round([[-0.5, 0.56], [-0.5, 0.94], [0.5, 0.94], [0.5, 0.56]], 0.04)); K.add('black', box(0.12, 0.03, 0.03, 0.01), [0, 1.03, -2.15]); K.add('under', box(0.05, 0.05, 0.75, 0.01), [-0.86, 0.33, -0.7]);
}
MATS.lens = [null, '#e7ecee', 0.35, 0.28];

/* ---------- Mercedes Sprinter: Cockpit und Sitze hat das Modell, dazu Lenkrad, Uhren, Bildschirm, Innenspiegel und Fahrgastraum ---------- */
function sprinter(K, env) {
  Object.assign(K.mats, { roof: ['wool', '#a9a8a2'], pillar: ['plastic', '#8f8e89'], door: ['plastic', '#4a4c50'], floor: ['wood', '#5d4a38'], seat: ['check', '#3b4660'], seat2: ['leather', '#1a1b1f'], seatbox: ['plastic', '#26272a'], bolt: ['plastic', '#222326'], screen: [null, '#0a1420', 0, 0.12], blue: [null, '#3f8fd0', 0, 0.5] });
  liner(K, env.body, env.ground, env.mid, (g) => g.role === 'paint', [[1, 0.72], [1, 1.36], [1, 2.3], [2, 0.48]], (x, y, z) => (z > 0.48 || y < 0.72 ? null : y > 2.3 ? 'roof' : y > 1.36 ? 'pillar' : 'door'), 0.02);
  K.add('floor', box(1.8, 0.03, 3.3, 0.008, [4, 4, 4]), [0, 0.745, -1.2]); for (const z of [-0.55, -1.45, -2.35]) seat(K, 0, 1.55, 1.2, z, { ribs: 14, deep: 0.48, back: 0.62, lean: 12, head: 0, base: 0.335 });
  wheel(K, [0.52, 1.47, 1.345], [0, 0.56, -0.83], 0.2, { rim: 'black', metal: 'black', spokes: [[0.12, 0.04], [Math.PI - 0.12, 0.04], [Math.PI / 2 - 0.32, 0.035], [Math.PI / 2 + 0.32, 0.035]], hub: 0.05, horn: 'black', drop: 0.05 });
  { const a = V(0, 0.56, -0.83).normalize(), Q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), a); K.add('black', ball(1, 40).scale(0.088, 0.074, 0.03), 0, new THREE.Matrix4().compose(V(0.52, 1.47, 1.345).addScaledVector(a, -0.037), Q, V(1, 1, 1)));   // gewölbter Pralltopf
    const M = new THREE.Matrix4().compose(V(0.52, 1.47, 1.345).addScaledVector(a, -0.0065), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), a), V(1, 1, 1)); K.add('chrome', torus(0.021, 0.0018, 8, 40), 0, M); for (let i = 0; i < 3; i++) K.add('chrome', new THREE.ConeGeometry(0.0032, 0.021, 4).translate(0, 0.0105, 0).rotateZ(i * TAU / 3), 0, M); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), a); K.add('black', cyl(0.036, 0.045, 0.2, 28), V(0.52, 1.47, 1.345).addScaledVector(a, -0.16).toArray(), q); for (const s of [-1, 1]) K.add('black', box(0.13, 0.014, 0.024, 0.006), V(0.52 + s * 0.095, 1.48, 1.345).addScaledVector(a, -0.085).toArray(), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.6, 0, s * 0.12))); }
  // Uhren in der Mulde unter der Haube
  const gz = (y) => 1.606 + (y - 1.5) * 0.49; for (const s of [-1, 1]) gauge(K, [0.52 + s * 0.082, 1.487, gz(1.487) - 0.012], [0, 0.44, -0.9], 0.052, 'dark', 0.01); K.add('glassblack', box(0.03, 0.08, 0.004, 0.001), [0.52, 1.487, gz(1.487) - 0.006], [0.455, 0, 0]);
  // Mittelkonsole: Bildschirm, Lüfter, Regler; Schalthebel
  const cz = (y) => 1.445 + (y - 1.436) * (y > 1.41 ? 1.0 : 0.64), rx = (y) => (y > 1.41 ? 0.79 : 0.57); K.add('black', box(0.2, 0.115, 0.014, 0.006), [-0.05, 1.455, cz(1.455)], [rx(1.455), 0, 0]); K.add('screen', box(0.18, 0.095, 0.004, 0.001), [-0.05, 1.459, cz(1.459) - 0.012], [rx(1.455), 0, 0]);   // Bild darauf: fitout-sprinter.js
  for (const x of [-0.13, 0.03]) K.add('black', box(0.12, 0.05, 0.016, 0.005), [x, 1.52, 1.535], [0.9, 0, 0]);
  for (let i = 0; i < 3; i++) { K.add('black', cyl(0.021, 0.024, 0.022, 28), [-0.115 + i * 0.065, 1.35, cz(1.35) - 0.022], [0.57 - Math.PI / 2, 0, 0]); K.add('chrome', torus(0.0235, 0.0015, 6, 36), [-0.115 + i * 0.065, 1.35, cz(1.35) - 0.017], [0.57, 0, 0]); } for (let i = 0; i < 6; i++) K.add('dark', box(0.024, 0.014, 0.01, 0.003), [-0.125 + i * 0.03, 1.395, cz(1.395) - 0.012], [0.57, 0, 0]);
  K.add('rubber', cyl(0.035, 0.055, 0.07, 28), [0.09, 1.262, 1.31], [-0.9, 0, 0]); lever(K, [[0.09, 1.27, 1.3], [0.09, 1.31, 1.25], [0.09, 1.345, 1.225]], 0.007, 'black', 0.024);
  K.add('bolt', box(0.3, 0.34, 0.62, 0.03, [8, 8, 8]), [0, 0.8, 0.95]); for (const s of [-1, 1]) K.add('bolt', new THREE.CylinderGeometry(0.038, 0.038, 0.06, 24), [s * 0.07, 0.975, 1.1]);
  for (const [dx, big] of [[0.12, 0], [0, 0], [-0.11, 1]]) { const x = 0.52 + dx; K.add('rubber', box(0.062, big ? 0.17 : 0.062, 0.016, 0.006, [6, 8, 4]), [x, big ? 0.84 : 0.87, 1.72], [0.55, 0, 0]); K.add('black', tube([[x, 0.86, 1.735], [x, 0.98, 1.79], [x, 1.1, 1.8]], 0.007, 16, 8)); } K.add('bolt', box(1.7, 0.6, 0.02, 0.005, [4, 4, 4]), [0, 0.9, 1.86], [-0.14, 0, 0]);
  mirror(K, [0, 1.965, 1.36], [0.43, -0.1, -0.9], 0.23, 0.065, 'black', 0.02, 0.018); K.add('black', tube([[0, 1.98, 1.38], [0, 2.025, 1.385], [0, 2.065, 1.355], [0, 2.1, 1.3]], 0.007, 20, 8)); K.add('black', box(0.05, 0.014, 0.06, 0.006, [4, 4, 4]), [0, 2.088, 1.3], [0.35, 0, 0]); for (const s of [1, -1]) K.add('roof', box(0.5, 0.014, 0.17, 0.006, [8, 4, 8]), [s * 0.42, 2.045, 1.27], [0.1, 0, 0]);
  // Außenhaut: Unterboden und Radkästen schwarz statt Wagenfarbe, geklebte Scheiben mit schwarzem Rand und Fuge
  const skin = skinOf(env, (g) => g.role === 'paint' || /Material_09/.test(g.name)), near = (y, z) => Object.values(env.wheels).some((q) => Math.hypot(y - q.y, z - q.z) < q.r + 0.16);
  recoat(K, env, 'under', (g) => g.role === 'paint', (x, y, z, n) => (n[1] < -0.6 && y < 0.62 && Math.abs(x) < 0.95) || (near(y, z) && Math.abs(x) < 0.93 && y < 0.95 && (Math.abs(n[0]) < 0.5 || n[0] * x < 0))); wells(K, env, skin, [0.71, 0.6], 0.86, 0.56);   // vorn weiter außen: dahinter stehen die Füße des Fahrers
  for (const p of panes(env, (g) => g.role === 'glass', (c, A) => c.z < 0.4 && Math.abs(A.y) < 0.5)) { frame(K, p, [[-0.038, 0.0006], [-0.036, 0.0026], [-0.004, 0.0026]], 'band'); frame(K, p, [[-0.005, -0.02], [-0.005, 0.0027], [-0.001, 0.0036], [0.004, 0.002], [0.0065, -0.004]], 'seal'); }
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
export { Kit, MATS, V, TAU, clamp, lerp, crease, box, cyl, ball, torus, tube, sweep, curtain, liner, skinOf, raw, recoat, wells, round, seam, panes, opening, frame, RUBBER, lamp, wheel, logo, seat, gauge, mirror, slot, lever, knob, tuck };   // für scripts/race_kits_vw.mjs
