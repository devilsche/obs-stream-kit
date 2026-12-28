// Zusatzteile für den PUBG Blanc (cars.json: kit = diese Datei, parts = "blanc"). Das Vorbild hat Nieren und Auspuff, der Blanc fährt
// elektrisch: geschlossene Front mit Lichtband, neutrales Zeichen, Einsätze statt Endrohren, Lichtband hinten; innen Prallplatte ohne
// Zeichen, Pedale und Gummimatten. Maße in Autoachsen (+x links, +z vorn, Boden 0, z = 0 zwischen den Achsen).
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import { cast } from './race_ao.mjs';
const { Kit, V, TAU, box, cyl, torus, ball, tube, skinOf, raw, lerp, crease } = B;
const M4 = () => new THREE.Matrix4(), aim = (at, n) => M4().compose(V(...at), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...n).normalize()), V(1, 1, 1)), put = (K, m, g, M, x = 0, y = 0, z = 0, r = [0, 0, 0], role) => K.add(m, g, 0, M.clone().multiply(M4().makeTranslation(x, y, z)).multiply(M4().makeRotationFromEuler(new THREE.Euler(...r))), role);
const MATS = { front: [null, '#ffffff', 0, 0.3], band: [null, '#07080a', 0.1, 0.18], led: [null, '#eef4ff', 0, 0.25], lens: [null, '#a00a0a', 0, 0.15], grid: [null, '#17181a', 0.1, 0.5], trim: [null, '#5b6066', 0.8, 0.35], mat: ['plastic', '#222325'], steel: [null, '#9a9da1', 0.9, 0.4], lenk_pad: ['leather', '#1f2023'], lenk_ring: [null, '#8d9196', 0.85, 0.35] };

// Ruhige Fläche durch Stützpunkte (x, y → z): Vielfaches von x² und y nach kleinsten Quadraten, dadurch ohne Wellen und links wie rechts gleich
function plate(S) {
  const f = (x, y) => { const q = x * x * 4, v = (y - 0.78) * 5; return [1, q, q * q, v, v * v, q * v, v * v * v]; }, N = 7, A = Array.from({ length: N }, () => new Float64Array(N + 1)); for (const [x, y, z] of S) { const b = f(x, y); for (let i = 0; i < N; i++) { for (let j = 0; j < N; j++) A[i][j] += b[i] * b[j]; A[i][N] += b[i] * z; } }
  for (let c = 0; c < N; c++) { A[c][c] += 1e-6; for (let r = 0; r < N; r++) if (r !== c) { const q = A[r][c] / A[c][c]; for (let k = c; k <= N; k++) A[r][k] -= q * A[c][k]; } } const w = A.map((r, i) => r[N] / r[i]); return (x, y) => f(x, y).reduce((a, b, i) => a + b * w[i], 0);
}
// Gitter P(u, v) → Punkt, Vorderseite nach F
function sheet(K, m, P, nu, nv, F, role) { const p = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...P(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } let g = raw(p, I); if (V().fromBufferAttribute(g.attributes.normal, (nv >> 1) * (nu + 1) + (nu >> 1)).dot(V(...F)) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g = raw(p, I); } K.add(m, g, 0, 0, role); }

function blanc(K, env) {
  Object.assign(K.mats, MATS); const add = K.add.bind(K); K.add = (m, g, p = 0, r = 0, role) => add(m, g, p || [0, 0, 0], r || [0, 0, 0], role); const paint = skinOf(env, (g) => /CarPaint/.test(g.name)), far = 3, front = (x, y) => { const t = cast(paint, x, y, far, 1e-6, 1e-6, -1, 1.4); return t < 1.4 ? far - t : null; };
  // Front: Blech rund um die Öffnung abtasten, Abstand zum Rand der Öffnung halten, Fläche darüber legen
  const G = new Map(), st = 0.0125, NX = 46, Y0 = 0.6, NY = 29, k = (i, j) => i + '_' + j; for (let i = -NX; i <= NX; i++) for (let j = 0; j <= NY; j++) { const z = front(i * st, Y0 + j * st); if (z !== null && z > 1.95) G.set(k(i, j), z); }
  const S = []; for (let i = -NX; i <= NX; i++) for (let j = 0; j <= NY; j++) { let ok = G.has(k(i, j)) && !(Math.abs(i * st) < 0.33 && j > 3 && j < 27); for (let a = -2; a <= 2 && ok; a++) for (let b = -2; b <= 2 && ok; b++) if (Math.abs(i + a) <= NX && j + b >= 0 && j + b <= NY && !G.has(k(i + a, j + b))) ok = false; if (ok && (i + j) % 2 === 0) S.push([i * st, Y0 + j * st, G.get(k(i, j))]); }
  const zl = front(0, 0.64), zh = front(0, 0.93), bulge = [[0.64, zl], [0.93, zh], [0.78, (zl + zh) / 2 + 0.018]].flatMap(([y, z]) => Array.from({ length: 12 }, () => [0, y, z])), top = [-0.3, -0.2, 0.2, 0.3].flatMap((x) => { const z = front(x, 0.955); return z ? Array.from({ length: 6 }, () => [x, 0.955, z]) : []; }), F = plate([...S.filter(([x, y]) => Math.abs(x) < 0.54 && y < 0.93), ...bulge, ...top]), half = (y) => { const T = [[0.6, 0.38], [0.64, 0.415], [0.7, 0.452], [0.77, 0.49], [0.82, 0.487], [0.88, 0.478], [0.935, 0.462]]; for (let i = 1; i < T.length; i++) if (y <= T[i][0]) return lerp(T[i - 1][1], T[i][1], (y - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return 0.462; }, lo = 0.632, hi = 0.955, line = (x) => 0.912 - 0.03 * (x / 0.47) ** 2;
  console.log('blanc: Front aus', S.length, 'Punkten, Mitte z', F(0, 0.8).toFixed(3), 'Rand', F(0.47, 0.8).toFixed(3), 'Stützen', zl, zh, top.length, 'Abweichung mm', S.filter(([x, y]) => x > 0 && x < 0.54 && y < 0.93).map(([x, y, z]) => [x.toFixed(2), y.toFixed(2), ((z - F(x, y)) * 1000).toFixed(0)].join('/')).join(' '));
  const at = (u, v, o = 0) => { const y = lerp(lo, hi, v), x = (u * 2 - 1) * half(y), e = Math.min(1, Math.min(u, 1 - u) * 60, Math.min(v, 1 - v) * 34); return [x, y, F(x, y) + (y > line(x) ? -0.007 - Math.max(0, y - 0.925) * 0.6 : o) - 0.006 * (1 - e) ** 2]; };   // über dem Lichtband unter die Haube
  sheet(K, 'front', (u, v) => at(u, v, 0.003), 96, 60, [0, 0, 1], 'paint');
  // Lichtband: schwarzer Streifen von Scheinwerfer zu Scheinwerfer, darin die Leuchtlinie
  const strip = (m, h, o, w, role) => sheet(K, m, (u, v) => { const x = (u * 2 - 1) * w, y = line(x) + (v - 0.5) * h; return [x, y, F(x, y) + o - (v === 0 || v === 1 ? 0.004 : 0)]; }, 90, 6, [0, 0, 1], role);
  strip('band', 0.034, 0.0062, 0.476); strip('led', 0.006, 0.0082, 0.468, 'lamp');
  // Zeichen auf der Haube: schlichte Scheibe mit Ring
  { const y = 0.985, dn = cast(paint, 0, y, far, 1e-6, 1e-6, -1, 1.4), a = cast(paint, 0, y + 0.02, far, 1e-6, 1e-6, -1, 1.4), n = [0, (a - dn), 0.02], M = aim([0, y, far - dn], n); put(K, 'trim', cyl(0.03, 0.031, 0.005, 40), M, 0, 0, 0.001, [Math.PI / 2, 0, 0]); put(K, 'band', cyl(0.024, 0.024, 0.002, 36), M, 0, 0, 0.004, [Math.PI / 2, 0, 0]); put(K, 'trim', box(0.007, 0.03, 0.002, 0.0008, [4, 4, 4]), M, 0, 0, 0.0055); }
  // Heck: Lichtband zwischen den Leuchten, Einsätze mit Lamellen in den Auspuffblenden
  { const back = (x, y) => { const t = cast(paint, x, y, -far, 1e-6, 1e-6, 1, 1.4); return -far + Math.min(t, 1.4); }, bar = (m, h, o, role) => sheet(K, m, (u, v) => { const x = (u * 2 - 1) * 0.375, y = 1.105 + (v - 0.5) * h; return [x, y, back(x, y) - o + (v === 0 || v === 1 ? 0.004 : 0)]; }, 60, 4, [0, 0, -1], role); bar('band', 0.034, 0.003); bar('lens', 0.013, 0.0052, 'red'); }
  for (const s of [1, -1]) { K.add('grid', box(0.25, 0.115, 0.012, 0.004, [6, 6, 4]), [s * 0.672, 0.432, -2.355], [0, -s * 0.47, 0]); for (let i = 0; i < 4; i++) K.add('trim', box(0.215, 0.007, 0.024, 0.003, [6, 4, 4]), [s * 0.672, 0.396 + i * 0.024, -2.372], [0, -s * 0.47, 0]); }
  // Lenkrad: glatte Prallplatte über dem Markenzeichen, Blende auf der unteren Speiche (dreht mit, cars.json held)
  { const M = aim([0.3915, 1.142, 0.299], [0, 0.423, -0.906]), W = skinOf(env, (g) => /lenk$/.test(g.full) || /steering_wheel/.test(g.name)), z = (x, y) => { const o = V(x, y, 0.2).applyMatrix4(M), d = V(0, 0, -1).transformDirection(M), t = cast(W, o.x, o.y, o.z, d.x || 1e-6, d.y, d.z, 0.4); return t < 0.4 ? 0.2 - t : 0; }; put(K, 'lenk_pad', cyl(0.031, 0.033, 0.006, 40), M, 0, 0, z(0, 0) + 0.0015, [Math.PI / 2, 0, 0]); put(K, 'lenk_ring', torus(0.0305, 0.0016, 8, 48), M, 0, 0, z(0, 0) + 0.0045); put(K, 'lenk_ring', box(0.005, 0.03, 0.002, 0.0008, [4, 4, 4]), M, 0, 0, z(0, 0) + 0.005); const y = 0.16;   // örtliche Hochachse zeigt nach unten
     put(K, 'lenk_ring', box(0.034, 0.02, 0.003, 0.0012, [4, 4, 4]), M, 0, y, z(0, y) + 0.001); console.log('blanc: Lenkrad Prallplatte', z(0, 0).toFixed(3), 'Speiche', z(0, y).toFixed(3)); }
  // Pedale und Gummimatten
  const floor = skinOf(env, (g) => /Salon_black/.test(g.name)), low = (x, z) => 1.0 - Math.min(0.9, cast(floor, x, 1.0, z, 1e-6, -1, 1e-6, 0.9)); console.log('blanc: Boden', [0.1, 0.3, 0.5, 0.7, 0.85].map((z) => low(0.4, z).toFixed(3)).join(' '));
  for (const s of [1, -1]) { sheet(K, 'mat', (u, v) => { const x = s * 0.4 + (u - 0.5) * 0.36, z = lerp(0.22, 0.72, v); return [x, low(x, z) + 0.008 + (Math.abs(Math.sin(u * Math.PI * 18)) > 0.5 ? 0.004 : 0), z]; }, 72, 20, [0, 1, 0]); }
  for (const [x, w, h] of [[0.42, 0.075, 0.05], [0.31, 0.045, 0.11]]) { const M = aim([x, 0.66, 0.8], [0, 0.5, -0.87]); put(K, 'steel', box(w, h, 0.008, 0.003, [4, 4, 4]), M); for (let i = -1; i < 2; i++) put(K, 'mat', box(w * 0.85, 0.007, 0.004, 0.0015, [4, 4, 4]), M, 0, i * h * 0.27, 0.005); K.add('grid', tube([[x, 0.665, 0.81], [x, 0.74, 0.86], [x, 0.88, 0.9]], 0.007, 14, 8)); }
  void ball; void crease; void TAU;
}
export function build(name, env) { const K = new Kit(name); blanc(K, env); return K.out(env); }
