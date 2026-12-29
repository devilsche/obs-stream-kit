/* Race – Opel Corsa A als Breitbau im Stil der 90er: kantige Kastenbacken, Schürze mit Lufteinlass und runden Zusatzleuchten, Doppelscheinwerfer
 * unter einer tief gezogenen Haubenkante, Hutze, zweistöckiger Heckspoiler in Wagenfarbe, Doppelrohr rechts, polierte Fünfstern-Tiefbettfelgen;
 * innen Schalensitze, neue Uhren, Radio, Hutablage mit Lautsprechern und eigene Werkstoffe (das Modell ist innen einfarbig).
 * cars.json: kit = diese Datei, parts = "corsa". Maße in Autoachsen (+x links, +z vorn, Boden 0).
 * Auch für andere Breitbauten: haunch (Backe mit freiem Umriss), box4 (runder Kastenumriss), lacquer (Werkstoff lack immer in Rolle paint), scoop (Hutze). */
import { cast } from './race_ao.mjs';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as S from './race_kit_small.mjs';
import { split } from './race_kit_split.mjs';
import { slash, sheet, loft, smooth } from './race_kit_shape.mjs';
const { Kit, V, box, cyl, ball, torus, tube, lerp, raw, crease } = B;
const inside = (s, b) => [0, 1, 2].every((k) => s.lo[k] >= b[k] - 2e-3 && s.hi[k] <= b[k + 3] + 2e-3), within = (s, ...L) => L.some((b) => inside(s, b) || inside(s, [-b[3], b[1], b[2], -b[0], b[4], b[5]]));

export function lacquer(K) { const add = K.add; K.add = function (m, g, p, r, role = 'part') { return add.call(this, m, g, p, r, m === 'lack' && role === 'part' ? 'paint' : role); }; return K; }
/* Umriss einer Backe um die Radmitte: vorn, hinten und oben eigene Weite, e = Kantigkeit (2 = Ellipse, 5 = Kasten) */
export const box4 = (v, h, o, u, e = 4) => (t) => { const c = Math.cos(t), s = Math.sin(t); return (Math.abs(c / (c > 0 ? v : h)) ** e + Math.abs(s / (s > 0 ? o : u)) ** e) ** (-1 / e); };
/* Backe: vom Umriss O(Winkel) mit steiler Flanke (Anteil rise des Weges) auf die Ebene out, innen runde Kante zum Radausschnitt.
 * low = [vorn, hinten] Unterkante über dem Boden (bis zum Schweller bzw. Stoßfänger); crown = Wölbung der Ebene in Metern */
export function haunch(K, env, Q, k, { r = 0.034, O, out, rise = 0.7, low = [0.19, 0.19], edge = 0.014, crown = 0.006, n = 76, rows = 16, m = 'lack' }) {
  const w = env.wheels[k], s = Math.sign(w.x), r0 = w.r + r, a0 = -Math.asin((w.y - low[0]) / r0), a1 = Math.PI + Math.asin((w.y - low[1]) / r0), at = (q, t) => [Math.max(low[Math.cos(t) > 0 ? 0 : 1], w.y + Math.sin(t) * q), w.z + Math.cos(t) * q], G = [];
  for (let i = 0; i <= n; i++) { const t = lerp(a0, a1, i / n), R = Math.max(O(t), r0 + 0.05), L = []; for (let j = 0; j <= rows; j++) L.push(Q.side(...at(lerp(R, r0, (j / rows) ** 1.2), t), s)); const f = L.find((v) => v !== null) ?? null; let last = f; G.push({ t, R, L: L.map((v) => (last = v ?? last)), f }); }
  for (let i = 0; i <= n; i++) if (G[i].f === null) { let d = 1; while (d < n && (G[i - d]?.f ?? null) === null && (G[i + d]?.f ?? null) === null) d++; const g = (G[i - d]?.f ?? null) !== null ? G[i - d] : G[i + d]; G[i].L = g.L.slice(); }
  for (let q = 0; q < 3; q++) for (let j = 1; j <= rows; j++) { const c = G.map((g) => g.L[j]); for (let i = 1; i < n; i++) G[i].L[j] = (c[i - 1] + 2 * c[i] + c[i + 1]) / 4; }
  const P = [], I = [], c = rows + 5; for (const { t, R, L } of G) {
    for (let j = 0; j <= rows; j++) { const u = (j / rows) ** 1.2, h = smooth(0, rise, u), x = lerp(L[j] - (j ? 0 : 0.006), out - crown * (1 - Math.sin(Math.min(1, u) * Math.PI / 2)), h); const [y, z] = at(lerp(R, r0, u), t); P.push(s * x, y, z); }
    for (const [dq, dx] of [[-edge * 0.35, -edge * 0.12], [-edge * 0.6, -edge * 0.5], [-edge * 0.6, -edge * 1.4], [0.004, -0.07]]) { const [y, z] = at(r0 + dq, t); P.push(s * (out + dx), y, z); } }
  for (let i = 0; i < n; i++) for (let j = 0; j + 1 < c; j++) { const p = i * c + j, q = p + c; s > 0 ? I.push(p, p + 1, q, p + 1, q + 1, q) : I.push(p, q, p + 1, p + 1, q, q + 1); }
  for (const e of [0, n]) for (let j = 1; j + 1 < c; j++) { const o = e * c, f = (e === 0) === (s > 0); f ? I.push(o, o + j + 1, o + j) : I.push(o, o + j, o + j + 1); }
  let g = raw(P, I); if (g.attributes.normal.getX((n >> 1) * c + rows - 2) * s < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g = raw(P, I); } g = crease(g, 38); K.add(m, g); return g;
}

/* Hutze auf Haube oder Dach (S = Taster): w = Breite, z = [Maul, Auslauf], h = Höhe des Mauls */
export function scoop(K, S, { x = 0, w, z: [z0, z1], h, m = 'lack', thick = 0.009 }) {
  const f = Math.sign(z0 - z1), H = (u, v) => h * (1 - smooth(0.25, 1, v)) * smooth(0, 0.16, Math.min(u, 1 - u)), P = (u, v, d = 0) => { const X = x + (u - 0.5) * w * lerp(1, 0.8, v), z = lerp(z0, z1, v); return [X, (S.top(X, z) ?? S.top(X * 0.97, z1) ?? 0.8) + H(u, v) + d, z]; };
  sheet(K, m, (u, v) => P(u, v, 0.003), 40, 40, [0, 1, 0], 'part', 40); sheet(K, m, (u, v) => { const a = P(u, 0, 0.003), t = a[1] - 0.003 - H(u, 0); return [x + (a[0] - x) * (1 - v * 0.02), lerp(a[1], Math.max(t, a[1] - thick), v), z0 + f * (0.001 - 0.004 * v)]; }, 40, 1, [0, 0, f], 'part', 40);
  sheet(K, 'matt', (u, v) => { const a = P(u, 0, -0.004), t = a[1] + 0.005 - H(u, 0); return [x + (a[0] - x) * 0.97, lerp(t, Math.max(t, a[1]), v), z0 - f * 0.012]; }, 40, 2, [0, 0, f]);
}

function aussen(K, env) {
  const is = (r) => (g) => r.test(g.name), paint = (g) => g.role === 'paint';
  // Schriftzüge, Zeichen, Zierleisten, Wischer hinten, Endrohr, Glühbirnen und Schlösser im Weg entfernen; Reflektoren dunkel
  split(K, env, is(/chrome$/), (s) => { const [w, h] = [s.hi[0] - s.lo[0], s.hi[1] - s.lo[1]]; if (inside(s, [-0.07, 0.49, 1.76, 0.07, 0.6, 1.82]) || (Math.abs(s.c[0]) > 0.74 && s.hi[1] < 0.28 && s.lo[2] > -1.27 && s.hi[2] < -1.08) || (s.lo[2] > 0 && s.hi[2] < 1.3) || (s.hi[2] < -1.68 && h < 0.03 && w < 0.04 && s.lo[0] > 0.44) || (s.hi[2] < -1.68 && h < 0.03 && s.hi[0] < -0.44) || (s.hi[2] < -1.685 && s.lo[1] > 0.68 && w < 0.07 && Math.abs(s.lo[0]) > 0.1) || (w < 0.022 && h < 0.022)) return false; return Math.abs(s.lo[2]) > 1.4 ? 'rauch' : null; });
  split(K, env, is(/black$/), (s) => (within(s, [0.76, 0.34, -0.92, 0.8, 0.44, 0.87], [0.51, 0.55, 1.6, 0.54, 0.58, 1.66], [0.55, 0.26, -1.69, 0.62, 0.28, -1.62], [0.43, 0.27, 1.69, 0.54, 0.33, 1.73], [-0.06, 0.46, -1.74, 0.06, 0.51, -1.7]) || (s.hi[2] < -1.5 && s.lo[1] > 0.75 && s.hi[1] < 0.91) ? false : null));
  split(K, env, is(/mattemetal$/), (s) => (s.hi[1] < 0.3 ? false : 'lack|paint')); split(K, env, (g) => g.role === 'clear', (s) => (s.lo[2] < -1.4 ? (s.lo[0] < 0 && s.c[1] < 0.552 ? 'rauch|red' : false) : s.hi[0] - s.lo[0] < 0.02 ? false : null), [[1, 0.552, [-1, 0.4, -2, 0, 0.8, -1.4]]]);
  // das Modell hat links unten ein anderes Glas als rechts: rechtes Feld gespiegelt nach links
  for (const g of [...(K.parts.get('rauch|red') || [])]) { const m = g.clone(), I = m.index.array; for (const k of ['position', 'normal']) { const a = m.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); } for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; K.add('rauch', m, [0, 0, 0], [0, 0, 0], 'red'); }
  // Spiegel: Seriengehäuse am Fensterdreieck abtrennen, dafür schmale Sportspiegel in Wagenfarbe
  split(K, env, (g) => g.role === 'mirror', () => false); for (const g of env.body) if (/black$/.test(g.name)) slash(g, env, (x, y, z) => (y > 0.77 && y < 0.92 && z > 0.3 && z < 0.6 ? 0.722 - Math.abs(x) : 1)); split(K, env, is(/black$/), ({ c: [x, y, z] }) => (Math.abs(x) > 0.722 && y > 0.77 && y < 0.92 && z > 0.3 && z < 0.6 ? false : null));
  for (const s of [1, -1]) { B.mirror(K, [s * 0.822, 0.862, 0.42], [-s * 0.17, 0.03, -0.985], 0.15, 0.078, 'lack', 0.034, 0.036); K.add('glanz', tube([[s * 0.7, 0.812, 0.46], [s * 0.735, 0.818, 0.458], [s * 0.778, 0.838, 0.45]], 0.011, 14, 12)); K.add('glanz', box(0.02, 0.05, 0.085, 0.008, [4, 6, 6]), [s * 0.706, 0.815, 0.46], [0, 0, s * 0.35]); }
  // Blech: Radausschnitte, unterhalb der neuen Schürzen gerade abschneiden
  const cut = (g) => !/interior/.test(g.name) && !/^(glass|clear|mirror|red|orange)$/.test(g.role), f = (x, y, z) => (z > 1.38 ? y - 0.468 : 1), h = (x, y, z) => (z < -1.38 ? y - 0.482 : 1);
  S.arches(K, env, [0.323, 0.323], 0.42, (g) => paint(g) || /black$/.test(g.name), 0.7); for (const g of env.body) if (cut(g)) { slash(g, env, f); slash(g, env, h); } split(K, env, cut, ({ c }) => (f(...c) < 0 || h(...c) < 0 ? false : null));
  const Q = T.sonde(env), A = T.sonde(env, (g) => !/interior/.test(g.name) && g.role !== 'glass'), C = T.sonde(env, (g) => g.role === 'clear');
  for (const k in env.wheels) { const v = k[0] === 'F'; haunch(K, env, Q, k, { out: v ? 0.912 : 0.922, O: v ? box4(0.385, 0.45, 0.392, 0.5, 5) : box4(0.45, 0.4, 0.392, 0.5, 5), low: v ? [0.121, 0.126] : [0.126, 0.238], rise: 0.62 }); }
  // Front: Oberteil, geschlossene Ecken mit runden Leuchten, breiter Einlass, Lippe und Schwert
  const FP = [[0.884, 1.5], [0.88, 1.56], [0.848, 1.66], [0.76, 1.755], [0.58, 1.825], [0.3, 1.866], [0, 1.876]], L = S.way(FP, 96), on = (x) => L.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b))[1], corner = (s) => L.filter(([x]) => s * x > 0.455);
  T.trail(K, 'lack', L, [[-0.09, 0.336], [0, 0.334], [0.01, 0.342], [0.012, 0.4], [0.02, 0.408], [0.02, 0.436], [0.01, 0.462], [-0.012, 0.474], [-0.09, 0.478]], { deg: 34 }); S.shelf(K, 'lack', L, A, { y: 0.475, yb: 0.484, inn: 0.03, max: 0.74, squeeze: 0.87 });
  for (const s of [1, -1]) T.trail(K, 'lack', corner(s), [[-0.09, 0.19], [0, 0.19], [0.006, 0.2], [0.006, 0.33], [0, 0.34], [-0.09, 0.34]], { deg: 34 });
  T.trail(K, 'lack', L, [[-0.09, 0.122], [0.012, 0.118], [0.03, 0.128], [0.03, 0.15], [0.012, 0.192], [-0.01, 0.2], [-0.09, 0.202]], { deg: 34 }); T.trail(K, 'glanz', S.way(FP, 70), (t) => { const o = 0.048 + 0.03 * Math.sin(t * Math.PI); return [[-0.2, 0.1], [o, 0.096], [o + 0.004, 0.102], [o, 0.109], [-0.2, 0.124]]; });
  T.trail(K, 'matt', L.slice(3, -3), [[-0.16, 0.13], [-0.12, 0.13], [-0.12, 0.35], [-0.16, 0.35]]); const mid = L.filter(([x]) => Math.abs(x) < 0.452); for (let i = 0; i < 4; i++) T.trail(K, 'gitter', mid, [[-0.045, 0.215 + i * 0.03], [-0.028, 0.213 + i * 0.03], [-0.028, 0.22 + i * 0.03], [-0.045, 0.222 + i * 0.03]]); for (let i = -8; i <= 8; i++) K.add('gitter', box(0.005, 0.128, 0.008, 0.002, [4, 4, 4]), [i * 0.055, 0.265, on(i * 0.055) - 0.042]);
  for (const s of [1, -1]) { const x = 0.63, n = [s * 0.36, 0, 1], z = on(x) + 0.004; T.eye(K, [s * x, 0.265, z + 0.004], n, 0.05, { deep: 0.035, led: false, ring: 'glanz', bowl: 'nebel', glass: 0.16 }); K.add('nebel', ball(0.0495, 32).scale(1, 1, 0.3), [s * x, 0.265, z + 0.006], [0, s * 0.35, 0]); K.add('orange', box(0.09, 0.026, 0.012, 0.005, [6, 4, 4]), [s * 0.735, 0.372, on(0.735) + 0.02], [0, s * 0.62, 0]); }
  T.plate(K, [0, 0.395, 1.893], 0.42, 0.09); K.add('abschlepp', tube([[-0.4, 0.17, on(0.4) - 0.03], [-0.4, 0.166, on(0.4) + 0.052], [-0.4, 0.146, on(0.4) + 0.048], [-0.4, 0.142, on(0.4) - 0.02]], 0.008, 20, 8));
  // Doppelscheinwerfer dicht hinter dem Streuglas, darüber die tief gezogene Haubenkante
  const glas = (x, y) => C.front(x, y) ?? 1.69; for (const s of [1, -1]) for (const [x, R] of [[0.578, 0.056], [0.45, 0.054]]) { const y = 0.556, e = 0.02, n = [-(glas(s * x + e, y) - glas(s * x - e, y)) / (2 * e), -(glas(s * x, y + e) - glas(s * x, y - e)) / (2 * e), 1]; T.eye(K, [s * x, y, glas(s * x, y) - 0.026], n, R, { deep: 0.045, glass: 0.12, led: x > 0.5 }); if (x < 0.5) K.add('linse', ball(R * 0.42, 26).scale(1, 1, 0.5), [s * x, y, glas(s * x, y) - 0.046]); }
  const N = 76, ring = [], yu = (a) => 0.638 - 0.022 * smooth(0.3, 0.42, a) + 0.03 * smooth(0.42, 0.66, a), roh = Array.from({ length: N + 1 }, (_, i) => { const x = lerp(-0.665, 0.665, i / N), yb = yu(Math.abs(x)); return Math.max(A.front(x, yb) ?? 0, C.front(x, yb) ?? 0, A.front(x, yb + 0.02) ?? 0, 1.5); }); let zz = roh.map((_, i) => Math.max(...roh.slice(Math.max(0, i - 4), i + 5))); for (let q = 0; q < 8; q++) zz = zz.map((v, i) => (zz[Math.max(0, i - 1)] + 2 * v + zz[Math.min(N, i + 1)]) / 4);
  for (let i = 0; i <= N; i++) { const x = lerp(-0.665, 0.665, i / N), a = Math.abs(x), zt = Q.front(x, 0.672) ?? 1.6, yb = yu(a), zb = Math.max(zz[i], roh[i]) + 0.01, zr = zb - 0.03; ring.push([[x, 0.69, (Q.front(x, 0.69) ?? zt) - 0.006], [x, 0.674, zt + 0.005], [x, yb + 0.006, zb], [x, yb, zb - 0.004], [x, yb + 0.004, zr], [x, 0.668, zt - 0.03]]); }
  loft(K, 'lack', ring, true, 34);
  // Hutze auf der Haube, Maul nach vorn
  scoop(K, Q, { w: 0.36, z: [1.3, 0.86], h: 0.05 });
  // Schweller mit Sicke
  for (const s of [1, -1]) { const w = [[0.76, -0.846], [0.763, -0.4], [0.764, 0], [0.764, 0.4], [0.762, 0.846]].map(([x, z]) => [s * x, z]), p = s > 0 ? w : w.slice().reverse(); T.trail(K, 'lack', p, [[-0.03, 0.124], [0.11, 0.126], [0.128, 0.138], [0.126, 0.168], [0.112, 0.176], [0.11, 0.184], [0.116, 0.194], [0.108, 0.226], [0.02, 0.262], [-0.03, 0.266]], { deg: 30 }); T.trail(K, 'glanz', p, [[-0.03, 0.1], [0.132, 0.097], [0.142, 0.104], [0.136, 0.116], [0.11, 0.128], [-0.03, 0.128]], { deg: 40 }); }
  // Heck
  const R = S.way([[-0.898, -1.5], [-0.893, -1.555], [-0.86, -1.64], [-0.76, -1.706], [-0.58, -1.755], [-0.3, -1.785], [0, -1.792]], 96), hinten = (x) => R.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b))[1];
  T.trail(K, 'lack', R, [[-0.09, 0.236], [0, 0.234], [0.012, 0.244], [0.014, 0.345], [0.004, 0.352], [0.004, 0.36], [0.016, 0.367], [0.016, 0.44], [0.006, 0.474], [-0.014, 0.488], [-0.09, 0.492]], { deg: 32 }); S.shelf(K, 'lack', R, A, { y: 0.488, yb: 0.497, end: -1, inn: 0.03, max: 0.72, squeeze: 0.83 }); T.trail(K, 'matt', R.slice(3, -3), [[-0.1, 0.14], [-0.04, 0.14], [-0.02, 0.246], [-0.1, 0.246]]);
  T.diffuser(K, { w: 1.16, y: [0.112, 0.228], z: [-1.42, -1.84], fins: 4 }); for (const x of [-0.435, -0.325]) T.pipe(K, [x, 0.23, -1.56], [x, 0.234, -1.872], 0.047); K.add('matt', box(0.42, 0.22, 0.01, 0.003, [4, 4, 4]), [-0.38, 0.25, -1.552]); for (const x of [0.6, -0.6]) K.add('rueck', box(0.12, 0.03, 0.012, 0.005, [6, 4, 4]), [x, 0.402, hinten(x) - 0.017], [0, -x * 0.3, 0], 'red');
  T.plate(K, [0, 0.6, (Q.rear(0, 0.6) ?? -1.69) - 0.014], 0.46, 0.1);
  // Heckspoiler: Dachkante und Lippe unter der Scheibe
  { const X = 0.565, M = 44, D = []; for (let i = 0; i <= M; i++) { const x = lerp(-X, X, i / M), a = Math.abs(x) / X, t = (z) => Q.top(Math.sign(x) * Math.min(Math.abs(x), 0.55), z) ?? 1.24, e = 0.5 + 0.5 * (1 - smooth(0.93, 1, a)), y = 1.322 - 0.028 * a * a, q = 0.05 * a * a; const zt = -1.5 + q; D.push([[x, t(-0.98) + 0.001, -0.98], [x, t(-1.08) + 0.012 * e, -1.08], [x, lerp(t(-1.15), y, 0.42) + 0.006, -1.24], [x, y - 0.012, -1.39], [x, y, zt], [x, y - 0.018, zt - 0.003], [x, y - 0.044 * e - 0.004, -1.39], [x, t(-1.2) - 0.006, -1.262], [x, t(-1.15) - 0.012, -1.16], [x, t(-0.98) - 0.01, -0.99]]); } loft(K, 'lack', D, true, 34); K.add('brems', box(0.3, 0.013, 0.01, 0.003, [6, 4, 4]), [0, 1.311, -1.5], [0, 0, 0], 'red');
    const W = T.nose(Q, { y: 0.765, x: 0.6, end: -1, n: 30 }); T.trail(K, 'lack', W, (t) => { const e = 0.35 + 0.65 * smooth(0, 0.12, Math.min(t, 1 - t)); return [[-0.03, 0.742], [0.001, 0.744], [0.03 * e, 0.766], [0.066 * e, 0.797], [0.066 * e, 0.804], [0.05 * e, 0.806], [-0.004, 0.79], [-0.03, 0.788]]; }, { deg: 34 }); }
}

function innen(K, env) {
  const H = B.skinOf(env, (g) => /interior$/.test(g.name)), wand = (y, z) => { const t = cast(H, 0.45, y, z, 1, 1e-6, 1e-6, 0.6); return t < 0.6 ? 0.45 + t : 0.69; };
  // Hülle nach Lage in Himmel, Boden, Türen trennen; Vordersitze, Lenkrad, Innenspiegel ersetzen, Rückbank bleibt
  for (const g of env.body) if (/interior$/.test(g.name)) { slash(g, env, (x, y) => y - 0.788); slash(g, env, (x, y) => y - 0.25); }
  split(K, env, (g) => /interior$/.test(g.name), (s) => { const { c, n } = s, w = s.hi[0] - s.lo[0]; if (w > 1.3 && s.lo[2] > 0) return 'brett'; if (w > 1.3) return c[1] < 0.25 || (n[1] > 0.6 && c[1] < 0.6) ? 'matte' : c[1] < 0.788 ? 'tuer' : 'himmel'; if (w > 1 && s.hi[2] < -0.3) return Math.abs(c[0]) > 0.52 || Math.abs(n[0]) > 0.75 || n[1] < -0.3 ? 'wange' : 'sitz'; return false; });
  for (const s of [1, -1]) for (let i = 0; i < 8; i++) K.add('gummi2', box(0.34, 0.004, 0.012, 0.0015, [4, 4, 4]), [s * 0.34, 0.235, 0.12 + i * 0.045]);
  // Türtafeln: Stofffeld, Armlehne, Griff, Lautsprecher, Kurbel
  for (const s of [1, -1]) { sheet(K, 'tuer2', (u, v) => { const e = Math.min(u, 1 - u, v * 0.4, (1 - v) * 0.4), y = lerp(0.4, 0.68, v), z = lerp(-0.34, 0.4, u); return [s * (wand(y, z) + 0.004 - 0.016 * smooth(0, 0.05, e)), y, z]; }, 24, 12, [-s, 0, 0], 'part', 40); const X = wand(0.6, 0) - 0.012; K.add('griff', box(0.055, 0.036, 0.36, 0.014, [6, 6, 8]), [s * (X - 0.022), 0.6, -0.02]); K.add('alu', box(0.014, 0.024, 0.1, 0.005), [s * (wand(0.715, 0.24) - 0.008), 0.715, 0.24]); const Y = wand(0.36, 0.5) - 0.004; K.add('griff', torus(0.062, 0.006, 10, 40).rotateY(Math.PI / 2), [s * Y, 0.38, 0.32]); K.add('gitter', cyl(0.058, 0.058, 0.008, 36).rotateZ(Math.PI / 2), [s * Y, 0.38, 0.32]); K.add('griff', cyl(0.022, 0.026, 0.02, 24).rotateZ(Math.PI / 2), [s * (X - 0.004), 0.5, 0.22]); K.add('alu', box(0.008, 0.012, 0.09, 0.004), [s * (X - 0.018), 0.5, 0.18]); K.add('griff', ball(0.013, 18), [s * (X - 0.028), 0.5, 0.14]); }
  // Uhren in der Mulde, drei Zusatzuhren oben in der Mitte
  K.add('brett2', box(0.29, 0.1, 0.012, 0.006, [8, 6, 4]), [0.319, 0.832, 0.492], [0.12, 0, 0]); S.pod(K, [[0.377, 0.836, 0.456, 0.045], [0.267, 0.836, 0.456, 0.045]], { n: [0, 0.2, -0.98], deep: 0.034, hood: 0 }); S.pod(K, [-0.02, -0.088, -0.156].map((x) => [x, 0.868, 0.425, 0.0275]), { n: [0, 0.22, -0.97], m: 'brett2', deep: 0.05, hood: 0.014 });
  K.add('brett2', box(0.22, 0.05, 0.075, 0.012, [6, 6, 6]), [-0.088, 0.823, 0.462]);
  // Mittelkonsole: Düsen, Radio, Regler, Schaltkulisse
  K.add('konsole2', box(0.23, 0.5, 0.14, 0.014, [6, 8, 6]), [-0.02, 0.52, 0.513], [0.1, 0, 0]); K.add('konsole2', box(0.22, 0.09, 0.62, 0.02, [6, 6, 10]), [0, 0.27, 0.24]); for (const x of [-0.072, 0.032]) { K.add('black', box(0.09, 0.05, 0.01, 0.004, [6, 6, 4]), [x, 0.735, 0.422], [0.1, 0, 0]); for (let i = 0; i < 4; i++) K.add('griff', box(0.082, 0.004, 0.012, 0.0015, [4, 4, 4]), [x, 0.7185 + i * 0.011, 0.417], [0.45, 0, 0]); }
  K.add('black', box(0.19, 0.056, 0.012, 0.004, [6, 6, 4]), [-0.02, 0.665, 0.428], [0.1, 0, 0]); K.add('anzeige', box(0.085, 0.018, 0.004, 0.001, [4, 4, 4]), [-0.03, 0.674, 0.4215], [0.1, 0, 0]); for (const x of [0.055, -0.097]) K.add('alu', cyl(0.0095, 0.011, 0.016, 18).rotateX(Math.PI / 2), [x, 0.664, 0.417]); for (let i = 0; i < 6; i++) K.add('griff', box(0.012, 0.007, 0.006, 0.001, [4, 4, 4]), [-0.065 + i * 0.016, 0.65, 0.421]);
  for (let i = 0; i < 3; i++) { const x = -0.02 + (i - 1) * 0.062; K.add('griff', cyl(0.02, 0.022, 0.018, 26).rotateX(Math.PI / 2), [x, 0.6, 0.43]); K.add('alu', box(0.0035, 0.018, 0.004, 0.001), [x, 0.604, 0.4195], [0.1, 0, i * 0.5 - 0.4]); }
  // Beifahrerseite: Handschuhfach, Düsen außen
  K.add('brett2', box(0.36, 0.085, 0.014, 0.006, [6, 6, 4]), [-0.4, 0.735, 0.437], [-0.2, 0, 0]); K.add('alu', box(0.06, 0.012, 0.014, 0.004), [-0.4, 0.758, 0.424], [-0.2, 0, 0]);
  // Lenkrad, Säule, Hebel
  const w = S.helm(K, [0.321, 0.8, 0.27], [0, 0.36, -0.933], 0.163, { rim: 'leder', metal: 'schwarz', spokes: [[0, 0.036], [Math.PI, 0.036], [Math.PI / 2, 0.036]], hub: 0.042, horn: 'black', drop: 0.05 }); K.add('griff', tube([w.at(-0.06), w.at(-0.13), w.at(-0.23)], 0.03, 8, 20)); for (const s of [1, -1]) { const p = w.at(-0.105); K.add('griff', tube([p, [p[0] + s * 0.08, p[1] + 0.004, p[2] - 0.006], [p[0] + s * 0.15, p[1] + 0.014, p[2] - 0.022]], 0.0055, 16, 10)); }
  for (const s of [1, -1]) S.bucket(K, s * 0.323, 0.315, -0.32, { w: 0.48, lean: 19, tall: 0.78, deep: 0.47, piping: 'keder', belt: s < 0 ? 'gurt' : null });
  S.feet(K, 0.325, 0.315, 0.62); S.stick(K, [0, 0.305, 0.2], 0.25, { knob: 'gelb' }); S.lever(K, [0, 0.31, -0.02], 0.17);
  // Innenspiegel, Hutablage mit Lautsprechern, Strebe hinter den Sitzen
  B.mirror(K, [0, 1.103, 0.262], [0.24, -0.06, -0.96], 0.19, 0.052, 'black', 0.02, 0.018); K.add('griff', tube([[0, 1.112, 0.276], [0, 1.14, 0.287], [0, 1.162, 0.29]], 0.006, 12, 8)); K.add('griff', box(0.036, 0.05, 0.01, 0.004, [6, 6, 4]), [0, 1.166, 0.29], [-0.93, 0, 0]);
  sheet(K, 'matte', (u, v) => { const z = lerp(-0.93, -1.56, v), X = 0.655; return [lerp(-X, X, u), 0.775 + 0.012 * Math.sin(v * 3), z]; }, 12, 10, [0, 1, 0]); sheet(K, 'matte', (u, v) => [lerp(-0.655, 0.655, u), lerp(0.7, 0.777, v), -0.93], 12, 2, [0, 0, 1]);
  for (const s of [1, -1]) { K.add('griff', torus(0.088, 0.008, 12, 44).rotateX(Math.PI / 2).scale(1.3, 1, 1), [s * 0.36, 0.79, -1.2]); K.add('gelb', cyl(0.085, 0.085, 0.004, 44).scale(1.3, 1, 1), [s * 0.36, 0.7885, -1.2]); K.add('black', B.crease(new Lathe([[0.08, 0], [0.05, -0.012], [0.03, -0.004], [0.0001, 0.006]]), 40).scale(1.3, 1, 1), [s * 0.36, 0.792, -1.2]); }
  T.cage(K, [[[0.655, 0.86, -0.55], [0.3, 0.86, -0.55], [-0.3, 0.86, -0.55], [-0.655, 0.86, -0.55]]], 0.017, 'gelb'); for (const s of [1, -1]) K.add('alu', box(0.012, 0.075, 0.075, 0.005, [4, 6, 6]), [s * 0.655, 0.86, -0.55]);
}
class Lathe { constructor(p) { return raw(...rot(p)); } }
function rot(p, n = 40) { const P = [], I = [], w = p.length; for (let i = 0; i <= n; i++) for (const [r, y] of p) P.push(Math.cos(i / n * Math.PI * 2) * r, y, Math.sin(i / n * Math.PI * 2) * r); for (let i = 0; i < n; i++) for (let j = 0; j + 1 < w; j++) { const a = i * w + j, b = a + w; I.push(a, a + 1, b, a + 1, b + 1, b); } return [P, I]; }

function corsa(K, env) {
  T.looks(K, { orange: [null, '#c84c00', 0.05, 0.3], nebel: [null, '#e9b51a', 0.4, 0.25], rueck: [null, '#8a0f0c', 0.1, 0.3], brems: [null, '#a3100c', 0.1, 0.3], abschlepp: [null, '#e9b51a', 0, 0.55], anzeige: [null, '#2fd06a', 0, 0.4], schwarz: [null, '#141416', 0.5, 0.35], gelb: [null, '#e2b10e', 0.05, 0.4],
    himmel: ['wool', '#8d8f8e'], matte: ['carpet', '#2a2b2e'], tuer: ['plastic', '#2e3034'], tuer2: ['check', '#2a767b'], brett: ['leather', '#27282b'], brett2: ['leather', '#1a1b1d'], konsole2: ['plastic', '#1f2023'], griff: ['plastic', '#141416'], gummi2: ['plastic', '#0f0f10'], leder: ['leather', '#19191b'], sitz: ['check', '#2a767b'], wange: ['leather', '#1d1d20'], schale: [null, '#17181b', 0.3, 0.3], keder: [null, '#e2b10e', 0.05, 0.4], gurt: [null, '#e2b10e', 0, 0.75] });
  innen(K, env); aussen(K, env); B.wells(K, env, B.skinOf(env, (g) => g.role === 'paint'), [0.46, 0.5], 0.64, 0.47, [0.64, 0], 0.32);
  for (const k in env.W) { const v = k[0] === 'F'; T.alloy(env, k, { R: 0.285, rim: 0.206, w: v ? 0.225 : 0.255, x: v ? 0.782 : 0.779, dish: v ? 0.055 : 0.085, spokes: 5, wide: 0.084, bow: 0.006, bolts: 0, hub: 0.066, cone: 0.006, cal: '#e2b10e', colors: { face: '#c9cccf', metal: 0.9, rough: 0.26, lip: '#e1e4e6', lipMetal: 1, lipRough: 0.1, bolt: '#8f9398', cap: '#101113' } }); }
}
export function build(name, env) { const K = lacquer(new Kit(name)); corsa(K, env); return K.out(env); }
void V;
