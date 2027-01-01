/* Race – Formwerkzeug für Bausätze, die ganze Blechpartien neu bauen (Fronten, Stoßfänger, Hutzen).
 *   slash(g, env, f)               Netz entlang der Fläche f(x, y, z) = 0 glatt durchschneiden (für split: danach liegt jedes Dreieck ganz auf einer Seite)
 *   bend(env, f, pick)             Punkte aller gewählten Netze verschieben: f(x, y, z) → [dx, dy, dz]
 *   loop(x0, x1, y0, y1, r, k, s)  Umriss eines Rechtecks mit runden Ecken: [[x, y], …], gegen den Uhrzeigersinn; gleiche k (Punkte je Ecke) und s (je Seite) passen aufeinander
 *   shrink(L, d)                   Umriss um d nach innen
 *   rim(K, m, A, B, F, rows)       Fläche zwischen den Umrissen A (außen) und B (innen), Tiefe z = F(x, y); Normalen aus F, dadurch ohne Kanten zum Nachbarn
 *   wall(K, m, L, F, deep, r)      Laibung einer Öffnung nach hinten, vorn mit Radius r gerundet; fill(K, m, L, F) = Boden einer Öffnung
 *   band(K, m, L, F, prof)         Profilleiste auf dem Umriss L: prof = [[nach innen, nach vorn], …], reihum im Uhrzeigersinn von außen nach innen
 *   turned(K, m, prof, at, n)      Drehteil: prof = [[Halbmesser, nach vorn], …] von außen nach innen, at = Mitte, n = Richtung
 *   letters(K, m, text, at, h, q)  flache Schrift aus Stäben (Kennzeichen), h = Höhe, q = Drehung [rx, ry, rz]
 *   sheet(K, m, P, nu, nv, up)     Gitterfläche P(u, v) → [x, y, z], Vorderseite in Richtung up
 *   loft(K, m, R, close, up)       Fläche durch Ringe R = [[[x, y, z], …], …]; close = Querschnitt geschlossen, Enden bekommen Deckel
 *   refine(g, L, where)            Netz so lange unterteilen, bis keine Kante in where(x, y, z) länger als L ist (Nachbarn gleich, keine Risse)
 *   tear(g, f)                     Dreiecke beiderseits von f(x, y, z) = 0 (vorher slash) bekommen eigene Punkte: danach darf dort eine harte Kante liegen; g.side = Seite je Punkt
 *   reshape(env, o)                Blechhaut in eine neue Form ziehen, siehe dort
 * Maße in Autoachsen: +x links, +y oben, +z vorn, Ursprung am Boden zwischen den Achsen, Meter. */
import * as THREE from '../race/vendor/three.module.js';
import { raw, crease } from './race_bus_parts.mjs';
import { occluder, cast } from './race_ao.mjs';
const V = (...a) => new THREE.Vector3(...a);
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function slash(g, env, f) {
  const P = [...g.P], Q = [...g.Q], U = [...g.U], I = [], d = []; const at = (i) => (d[i] ??= f(P[i * 3], P[i * 3 + 1] - env.ground, P[i * 3 + 2] - env.mid)), memo = new Map();
  const mid = (a, b) => { const k = a < b ? a + ',' + b : b + ',' + a; if (memo.has(k)) return memo.get(k); const t = at(a) / (at(a) - at(b)), n = P.length / 3; for (const [A, w] of [[P, 3], [Q, 3], [U, 2]]) for (let j = 0; j < w; j++) A.push(A[a * w + j] + (A[b * w + j] - A[a * w + j]) * t); d[n] = 0; memo.set(k, n); return n; };
  for (let i = 0; i < g.I.length; i += 3) { let t = [g.I[i], g.I[i + 1], g.I[i + 2]]; const s = t.map((v) => at(v) > 0), n = s.filter(Boolean).length; if (n === 0 || n === 3) { I.push(...t); continue; } const o = s.indexOf(n === 1); t = [t[o], t[(o + 1) % 3], t[(o + 2) % 3]]; const x = mid(t[0], t[1]), y = mid(t[0], t[2]); I.push(t[0], x, y, x, t[1], t[2], x, t[2], y); }
  g.P = Float32Array.from(P); g.Q = Float32Array.from(Q); g.U = Float32Array.from(U); g.I = Uint32Array.from(I);
}
export function bend(env, f, pick = () => true) {
  for (const g of env.body) { if (!pick(g)) continue; g.P = Float32Array.from(g.P); g.lo = [9, 9, 9]; g.hi = [-9, -9, -9]; for (let i = 0; i < g.P.length; i += 3) { const e = f(g.P[i], g.P[i + 1] - env.ground, g.P[i + 2] - env.mid); if (e) for (let k = 0; k < 3; k++) g.P[i + k] += e[k]; } for (const v of g.I) for (let k = 0; k < 3; k++) { g.lo[k] = Math.min(g.lo[k], g.P[v * 3 + k]); g.hi[k] = Math.max(g.hi[k], g.P[v * 3 + k]); } }
}
export function loop(x0, x1, y0, y1, r, k = 8, s = 24) {
  const L = [], c = [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3]]; c.forEach(([x, y, q], i) => { for (let j = 0; j <= k; j++) { const a = (q + j / k) * Math.PI / 2; L.push([x + r * Math.cos(a), y + r * Math.sin(a)]); } const e = L[L.length - 1], [nx, ny, nq] = c[(i + 1) % 4], a = nq * Math.PI / 2, f = [nx + r * Math.cos(a), ny + r * Math.sin(a)]; for (let j = 1; j < s; j++) L.push([e[0] + (f[0] - e[0]) * j / s, e[1] + (f[1] - e[1]) * j / s]); }); return L;
}
export function shrink(L, d) { const n = L.length; return L.map((p, i) => { let a = L[(i + n - 1) % n], b = L[(i + 1) % n]; const u = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...u) || 1; return [p[0] - u[1] / l * d, p[1] + u[0] / l * d]; }); }
const nrm = (F, x, y) => { const e = 0.002, n = V(-(F(x + e, y) - F(x - e, y)) / (2 * e), -(F(x, y + e) - F(x, y - e)) / (2 * e), 1).normalize(); return n; };
export function rim(K, m, A, B, F, rows = 6, role = 'part', bow = 0) {
  const n = A.length, P = [], N = [], I = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const a = A[i % n], b = B[i % n], t = j / rows, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; P.push(x, y, F(x, y) + bow); N.push(...nrm(F, x, y).toArray()); } for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } K.add(m, raw(P, I, N), undefined, undefined, role);
}
export function wall(K, m, L, F, deep, r = 0.004, role = 'part') {
  const n = L.length, R = []; for (let j = 0; j <= 4; j++) { const a = j / 4 * Math.PI / 2; R.push([r * (1 - Math.cos(a)) * 0 + r * Math.sin(a) * 0, 0, a]); } const rows = [...R.map(([, , a]) => [r * (Math.sin(a)), r * (1 - Math.cos(a)), a]), [r, deep, Math.PI / 2]], P = [], N = [], I = [];
  for (const [inn, back, a] of rows) { const q = shrink(L, inn); for (let i = 0; i <= n; i++) { const p = q[i % n], o = shrinkN(L, i % n); P.push(p[0], p[1], F(p[0], p[1]) - back); N.push(o[0] * Math.sin(a), o[1] * Math.sin(a), Math.cos(a)); } } const w = n + 1; for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const a = j * w + i, b = a + w; I.push(a, a + 1, b, a + 1, b + 1, b); } K.add(m, raw(P, I, N), undefined, undefined, role);
}
const shrinkN = (L, i) => { const n = L.length, a = L[(i + n - 1) % n], b = L[(i + 1) % n], u = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...u) || 1; return [-u[1] / l, u[0] / l]; };
export function fill(K, m, L, F, rows = 5, role = 'part') { const c = L.reduce((a, p) => [a[0] + p[0] / L.length, a[1] + p[1] / L.length], [0, 0]), line = (c1) => L.map(([x]) => [Math.min(Math.max(x, c1[0]), c1[1]), c[1]]), xs = L.map((p) => p[0]), ys = L.map((p) => p[1]), h = (Math.max(...ys) - Math.min(...ys)) / 2; rim(K, m, L, line([Math.min(...xs) + h * 0.9, Math.max(...xs) - h * 0.9]), F, rows, role); }
export function sheet(K, m, P, nu, nv, up, role = 'part', deg = 0) {
  const p = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...P(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } let g = raw(p, I); const c = (nv >> 1) * (nu + 1) + (nu >> 1); if (V().fromBufferAttribute(g.attributes.normal, c).dot(V(...up)) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g = raw(p, I); } K.add(m, deg ? crease(g, deg) : g, undefined, undefined, role);
}
export function loft(K, m, R, close = true, deg = 38, role = 'part') {
  const n = R.length, w = R[0].length, P = R.flat(2), I = []; for (let j = 0; j + 1 < n; j++) for (let i = 0; i < (close ? w : w - 1); i++) { const a = j * w + i, b = j * w + (i + 1) % w, c = a + w, d = b + w; I.push(a, b, c, b, d, c); }
  if (close) for (const e of [0, n - 1]) { const c = P.length / 3, q = R[e].reduce((s, p) => s.map((v, k) => v + p[k] / w), [0, 0, 0]); P.push(...q); for (let i = 0; i < w; i++) { const a = e * w + i, b = e * w + (i + 1) % w; e ? I.push(a, b, c) : I.push(a, c, b); } }
  let vol = 0; if (close) for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]].map((v) => V(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])); vol += a.dot(b.cross(c)); } if (vol < 0) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; K.add(m, crease(raw(P, I), deg), undefined, undefined, role);
}
export function band(K, m, L, F, prof, role = 'part', deg = 30) {
  const n = L.length, w = prof.length, P = [], I = [], Q = prof.map(([inn]) => shrink(L, inn)); for (let i = 0; i <= n; i++) prof.forEach(([, d], j) => { const [x, y] = Q[j][i % n]; P.push(x, y, F(x, y) + d); }); for (let i = 0; i < n; i++) for (let j = 0; j + 1 < w; j++) { const a = i * w + j, b = a + w; I.push(a, b, a + 1, a + 1, b, b + 1); } K.add(m, crease(raw(P, I), deg), undefined, undefined, role);
}
export function turned(K, m, prof, at, n = [0, 0, 1], role = 'part', seg = 56, deg = 30) {
  const M = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...n).normalize()), V(1, 1, 1)), w = prof.length, P = [], I = []; for (let i = 0; i <= seg; i++) for (const [r, d] of prof) P.push(Math.cos(i / seg * Math.PI * 2) * r, Math.sin(i / seg * Math.PI * 2) * r, d); for (let i = 0; i < seg; i++) for (let j = 0; j + 1 < w; j++) { const a = i * w + j, b = a + w; I.push(a, b, a + 1, a + 1, b, b + 1); } K.add(m, crease(raw(P, I), deg), undefined, M, role);
}
const GL = { T: '.45,0,.45,1 0,1,.9,1', A: '0,0,.45,1 .45,1,.9,0 .18,.36,.72,.36', B: '0,0,0,1 0,1,.6,1 .6,1,.75,.77 .75,.77,.6,.54 .6,.54,0,.54 .6,.54,.85,.27 .85,.27,.65,0 .65,0,0,0', C: '.85,.8,.65,1 .65,1,.2,1 .2,1,0,.75 0,.75,0,.25 0,.25,.2,0 .2,0,.65,0 .65,0,.85,.2', D: '0,0,0,1 0,1,.55,1 .55,1,.85,.7 .85,.7,.85,.3 .85,.3,.55,0 .55,0,0,0', E: '0,0,0,1 0,1,.8,1 0,.5,.65,.5 0,0,.8,0', I: '.5,0,.5,1', M: '0,0,0,1 0,1,.5,.4 .5,.4,1,1 1,1,1,0', N: '0,0,0,1 0,1,.85,0 .85,0,.85,1', O: '.2,0,0,.25 0,.25,0,.75 0,.75,.2,1 .2,1,.65,1 .65,1,.85,.75 .85,.75,.85,.25 .85,.25,.65,0 .65,0,.2,0', P: '0,0,0,1 0,1,.8,1 .8,1,.8,.48 .8,.48,0,.48', R: '0,0,0,1 0,1,.8,1 .8,1,.8,.5 .8,.5,0,.5 .35,.5,.9,0', Y: '0,1,.45,.5 .9,1,.45,.5 .45,.5,.45,0', '-': '.2,.5,.7,.5', 2: '0,.8,.2,1 .2,1,.65,1 .65,1,.85,.78 .85,.78,.85,.6 .85,.6,0,0 0,0,.85,0', 4: '.62,0,.62,1 .62,1,0,.32 0,.32,.9,.32', 6: '.8,.85,.6,1 .6,1,.2,1 .2,1,0,.75 0,.75,0,.22 0,.22,.2,0 .2,0,.65,0 .65,0,.85,.2 .85,.2,.85,.38 .85,.38,.65,.56 .65,.56,0,.5', 7: '0,1,.85,1 .85,1,.3,0' };
export function letters(K, m, text, at, h, q = [0, 0, 0], bold = 0.11) {
  const M = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...q)), V(1, 1, 1)), w = h * 0.5, st = w * 1.42, x0 = -(text.length * st - (st - w)) / 2; [...text].forEach((c, i) => { for (const e of (GL[c] || '').split(' ')) { if (!e) continue; const [a, b, p, r] = e.split(',').map(Number), dx = (p - a) * w, dy = (r - b) * h; K.add(m, new THREE.BoxGeometry(Math.hypot(dx, dy) + h * bold * 0.9, h * bold, 0.002).rotateZ(Math.atan2(dy, dx)).translate(x0 + i * st + (a + p) / 2 * w, ((b + r) / 2 - 0.5) * h, 0), undefined, M); } });
}
export function refine(g, env, L, where = () => true, max = 7) {
  const P = [...g.P], Q = [...g.Q], U = [...g.U]; let I = [...g.I]; const at = (v) => [P[v * 3], P[v * 3 + 1] - env.ground, P[v * 3 + 2] - env.mid];
  for (let r = 0; r < max; r++) {
    const memo = new Map(), J = []; let n = 0; const mid = (a, b) => { const k = a < b ? a + ',' + b : b + ',' + a; if (memo.has(k)) return memo.get(k); const p = at(a), q = at(b); let m = -1; if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > L && where((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2)) { m = P.length / 3; n++; for (const [A, w] of [[P, 3], [Q, 3], [U, 2]]) for (let j = 0; j < w; j++) A.push((A[a * w + j] + A[b * w + j]) / 2); } memo.set(k, m); return m; };
    for (let i = 0; i < I.length; i += 3) {
      const [a, b, c] = [I[i], I[i + 1], I[i + 2]], x = mid(a, b), y = mid(b, c), z = mid(c, a), k = (x >= 0) + (y >= 0) + (z >= 0); if (!k) { J.push(a, b, c); continue; } if (k === 3) { J.push(a, x, z, x, b, y, z, y, c, x, y, z); continue; }
      if (k === 1) { if (x >= 0) J.push(a, x, c, x, b, c); else if (y >= 0) J.push(b, y, a, y, c, a); else J.push(c, z, b, z, a, b); continue; }
      const [p, q, s, u, v] = x < 0 ? [c, a, b, z, y] : y < 0 ? [a, b, c, x, z] : [b, c, a, y, x]; J.push(p, u, v, u, q, s, u, s, v);   // p = Ecke zwischen den beiden geteilten Kanten
    } I = J; if (!n) break;
  }
  g.P = Float32Array.from(P); g.Q = Float32Array.from(Q); g.U = Float32Array.from(U); g.I = Uint32Array.from(I);
}
export function tear(g, env, f) {
  const P = [...g.P], Q = [...g.Q], U = [...g.U], I = [...g.I], S = new Int8Array(g.P.length), twin = new Map(); let n = g.P.length / 3; const side = Array(n).fill(0);
  for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i + 1], I[i + 2]], c = [0, 1, 2].map((k) => (P[t[0] * 3 + k] + P[t[1] * 3 + k] + P[t[2] * 3 + k]) / 3), s = f(c[0], c[1] - env.ground, c[2] - env.mid) > 0 ? 1 : -1; for (let j = 0; j < 3; j++) { const v = t[j]; if (!side[v]) side[v] = s; else if (side[v] !== s) { if (!twin.has(v)) { twin.set(v, n++); for (const [A, w] of [[P, 3], [Q, 3], [U, 2]]) for (let k = 0; k < w; k++) A.push(A[v * w + k]); side.push(s); } I[i + j] = twin.get(v); } } }
  void S; g.P = Float32Array.from(P); g.Q = Float32Array.from(Q); g.U = Float32Array.from(U); g.I = Uint32Array.from(I); g.side = side;
}
/* Blechhaut umformen: In jedem Querschnitt läuft ein Strahl von der Achse (0, oy) unter dem Winkel a nach außen; r0(a, s) ist der alte Abstand der Haut (gemessen), o.form(a, s, side) der
 * neue. Jeder Punkt behält Winkel und Längslage und rückt um (neu − alt) · o.weight(a, s) · Tiefe; Anbauteile an der Haut wandern mit, was tiefer als o.deep unter dem Blech liegt, bleibt stehen. Hinter s0 gilt der Querschnitt von s0.
 * fade(z, Haut?) = zusätzliches Gewicht über die echte Länge (am Heck muss alles wieder an Leuchten und Stoßfänger passen).
 * s = z + o.front(a): Längslage, gemessen ab der gepfeilten Nase. Kanten: nach tear() rechnet jede Seite (g.side) mit ihrer eigenen Hälfte der Form. */
export function reshape(env, { oy, a0, a1, s0, s1, front, form, weight, fade = () => 1, top = () => [90, 1], skin, pick, deep = [0.03, 0.12] }) {
  const D = Math.PI / 180, na = Math.round((a1 - a0) * 2) + 1, ns = Math.round((s1 - s0) * 100) + 1, tree = occluder(env.body.filter(skin).map((g) => ({ P: g.P, I: g.I, o: [0, -env.ground, -env.mid] }))), R = new Float64Array(na * ns).fill(NaN), FAR = 2.2;
  for (let i = 0; i < na; i++) { const a = (a0 + i / 2) * D, c = Math.cos(a), n = Math.sin(a), f = front(a / D); for (let j = 0; j < ns; j++) { const d = cast(tree, c * FAR, oy + n * FAR, s0 + j / 100 - f, -c, -n, 1e-6, FAR); if (d < FAR - 0.3) R[i * ns + j] = FAR - d; } }
  // Ausreißer (Fugen, Griffmulden, Radausschnitt) durch die Umgebung ersetzen, danach leicht glätten
  const get = (A, i, j) => A[Math.min(na - 1, Math.max(0, i)) * ns + Math.min(ns - 1, Math.max(0, j))], M = R.slice(); for (let i = 0; i < na; i++) for (let j = 0; j < ns; j++) { const w = []; for (let p = -3; p <= 3; p++) for (let q = -3; q <= 3; q++) { const v = get(R, i + p, j + q); if (v === v) w.push(v); } if (w.length < 8) { M[i * ns + j] = NaN; continue; } w.sort((x, y) => x - y); const m = w[w.length >> 1], v = R[i * ns + j]; M[i * ns + j] = v === v && Math.abs(v - m) < 0.012 ? v : m; }
  for (let j = 0; j < ns; j++) for (let i = na - 2; i >= 0; i--) if (M[i * ns + j] !== M[i * ns + j]) { const v = M[(i + 1) * ns + j]; if (v === v) M[i * ns + j] = v * Math.cos((a0 + (i + 1) / 2) * D) / Math.cos((a0 + i / 2) * D); }   // nach unten: gleiche Breite
  for (let i = 0; i < na; i++) { let l = NaN; for (let j = 0; j < ns; j++) { const k = i * ns + j; if (M[k] === M[k]) l = M[k]; else if (l === l) M[k] = l; } l = NaN; for (let j = ns - 1; j >= 0; j--) { const k = i * ns + j; if (M[k] === M[k]) l = M[k]; else if (l === l) M[k] = l; } }
  const G = M.slice(); for (let i = 0; i < na; i++) for (let j = 0; j < ns; j++) { let t = 0, n = 0; for (let p = -1; p <= 1; p++) for (let q = -2; q <= 2; q++) { const v = get(M, i + p, j + q); if (v === v) { t += v; n++; } } G[i * ns + j] = n ? t / n : 0.8; }
  const r0 = (a, s) => { const x = Math.min(na - 1.001, Math.max(0, (a - a0) * 2)), y = Math.min(ns - 1.001, Math.max(0, (s - s0) * 100)), i = x | 0, j = y | 0, u = x - i, v = y - j; return (G[i * ns + j] * (1 - v) + G[i * ns + j + 1] * v) * (1 - u) + (G[(i + 1) * ns + j] * (1 - v) + G[(i + 1) * ns + j + 1] * v) * u; };
  // Versatz; oberhalb von top(s) = [Winkel, t] läuft der Versatz dieses Winkels weiter (t = 0) oder es gilt die Form (t = 1)
  const delta = (a, s, k) => { const [b, t] = top(s); if (a <= b || t >= 1) return form(a, s, k) - r0(a, s); const d = form(b, s, 1) - r0(b, s); return t > 0 ? d + (form(a, s, k) - r0(a, s) - d) * t : d; };
  const neu = (a, s, k, z = 0) => { const w = weight(a, s) * fade(z, true), o = r0(a, s); return w > 0 ? o + delta(a, s, k) * w : o; };
  const normal = (f, a, s, k, z) => { const ea = 0.35, es = 0.006, p = (b, t) => { const r = f(b, t, k, z + t - s); return [r * Math.cos(b * D), r * Math.sin(b * D), t - front(b)]; }, b0 = k > 0 ? Math.max(a - ea, form.edge(s)) : a - ea, b1 = k < 0 ? Math.min(a + ea, form.edge(s)) : a + ea, A = p(b0, s), B = p(Math.max(b1, b0 + 1e-3), s), C = p(a, s - es), E = p(a, s + es), u = B.map((v, i) => v - A[i]), v = E.map((x, i) => x - C[i]), n = V(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]).normalize(); return n.x * Math.cos(a * D) + n.y * Math.sin(a * D) < 0 ? n.negate() : n; };
  const q = new THREE.Quaternion(), N = V(); for (const g of env.body) {
    if (!pick(g)) continue; g.P = Float32Array.from(g.P); g.Q = Float32Array.from(g.Q); const own = skin(g); g.lo = [9, 9, 9]; g.hi = [-9, -9, -9];
    for (let i = 0; i < g.P.length; i += 3) {
      const x = g.P[i], y = g.P[i + 1] - env.ground, z = g.P[i + 2] - env.mid, sg = x < 0 ? -1 : 1, r = Math.hypot(x, y - oy), a = Math.atan2(y - oy, Math.abs(x)) / D, s = Math.max(s0, z + front(a)), k = g.side?.[i / 3] || (a > form.edge(s) ? 1 : -1); if (a < a0 || a > a1 || s < s0 || s > s1 + 0.05) continue; const w = weight(a, s) * fade(z, own), o = r0(a, s), h = 1 - smooth(deep[0], deep[1], o - r); if (w <= 0 || h <= 0) continue;
      const f = own ? 1 - smooth(0.012, 0.02, Math.abs(o - r)) : 0, d = (delta(a, s, k) + (o - r) * f * (a <= top(s)[0] ? 1 : top(s)[1])) * w * h, r1 = r + d; g.P[i] = sg * r1 * Math.cos(a * D); g.P[i + 1] = r1 * Math.sin(a * D) + oy + env.ground;
      N.set(sg * g.Q[i], g.Q[i + 1], g.Q[i + 2]); const n1 = normal(neu, a, s, k, z), n0 = normal(r0, a, s, 0, z); if (own && f > 0.5 && N.dot(n0) > 0.6) { const e = smooth(0.5, 1, w); N.applyQuaternion(q.setFromUnitVectors(n0, n1)).lerp(n1, e).normalize(); } else if (Math.abs(N.dot(n0)) > 0.5 || !own) N.applyQuaternion(q.setFromUnitVectors(n0, n1)); g.Q[i] = sg * N.x; g.Q[i + 1] = N.y; g.Q[i + 2] = N.z;
    } for (const v of g.I) for (let k = 0; k < 3; k++) { g.lo[k] = Math.min(g.lo[k], g.P[v * 3 + k]); g.hi[k] = Math.max(g.hi[k], g.P[v * 3 + k]); }
  }
  return { r0, neu };
}
