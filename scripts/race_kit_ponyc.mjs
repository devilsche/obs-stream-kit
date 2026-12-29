// Zusatzteile für den PUBG Pony Coupe: neue Front (schwarze Maske mit runden Doppelscheinwerfern, zurückspringender Keil, weiße Schürze), Haubenschlitze,
// geschlossene B-Säule, Glasdach, Heck ohne Gitterleuchten, Scheibenräder; dazu gewölbte Heckscheibe mit schwarzem Rand und geschlossene Ablage darunter – das Ausgangsmodell hat dort
// Lamellen und einen offenen Motorraum. cars.json: kit = diese Datei, parts = "ponyc". Maße in Autoachsen (+x links, +z vorn, Boden 0).
import * as B from './race_bus_parts.mjs';
import { cast } from './race_ao.mjs';
import { split, pieces } from './race_kit_split.mjs';
import { replace, steelWheel, drum } from './race_kit_wheels.mjs';
import { slash, bend, smooth, turned, letters, sheet as grid } from './race_kit_shape.mjs';
const { Kit, raw, box, ball, lerp, skinOf } = B;
// Kante der Öffnung: z, halbe Breite, Höhe am Rand, Wölbung zur Mitte
// Das Original ist über der Gürtellinie deutlich höher als das Ausgangsmodell: alles oberhalb wird gestreckt (Dach +16 cm); Sitze, Lenkrad, Instrumente und Spiegel bleiben stehen
const up = (y) => y + 0.16 * Math.max(0, y - 0.86) / 0.32;
const E = [[-0.936, 0.55, 1.134, 0.03], [-1.1, 0.556, 1.11, 0.027], [-1.28, 0.566, 1.077, 0.022], [-1.46, 0.58, 1.043, 0.017], [-1.64, 0.594, 1.006, 0.011], [-1.82, 0.612, 0.963, 0.005], [-1.925, 0.622, 0.934, 0.002]].map(([z, x, y, h]) => [z, x, up(y), h]);
const at = (z) => { let i = 0; while (i < E.length - 2 && z < E[i + 1][0]) i++; const a = E[i], b = E[i + 1], t = (z - a[0]) / (b[0] - a[0]); return a.map((v, k) => v + (b[k] - v) * t); };
// Fläche über u (−1 … 1 quer) und v (0 vorn … 1 hinten), lift nach oben
function sheet(u0, u1, v0, v1, nu, nv, lift) {
  const P = [], I = [], W = nu + 1; for (let j = 0; j <= nv; j++) { const z = E[0][0] + (E[6][0] - E[0][0]) * (v0 + (v1 - v0) * j / nv), [, x, y, h] = at(z); for (let i = 0; i <= nu; i++) { const u = u0 + (u1 - u0) * i / nu; P.push(u * x, y + h * (1 - u * u) + lift, z); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + W; I.push(a, a + 1, b, a + 1, b + 1, b); } return raw(P, I);
}
const Z = (x, y) => 2.102 - 0.06 * x * x - (y - 0.515) * 0.47;   // Fläche der Maske
const NOSE = [[0, 2.102], [0.176, 2.1], [0.332, 2.095], [0.46, 2.089], [0.575, 2.083], [0.683, 2.075], [0.743, 2.069], [0.775, 2.06], [0.789, 2.051], [0.801, 2.039], [0.809, 2.025], [0.816, 2.008], [0.821, 1.988], [0.828, 1.96], [0.835, 1.928], [0.841, 1.894], [0.845, 1.867]];   // Umriss der Nase bei y 0.515
const SIDE = [[0.36, 0.806], [0.369, 0.81], [0.385, 0.817], [0.404, 0.823], [0.424, 0.829], [0.461, 0.836], [0.497, 0.84], [0.527, 0.841]];   // Vorderkante des Kotflügels: y, x
const poly = (A, v) => { let i = 0; while (i < A.length - 2 && v > A[i + 1][0]) i++; const a = A[i], b = A[i + 1], t = Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t; };
const along = (A) => { const d = [0]; for (let i = 1; i < A.length; i++) d.push(d[i - 1] + Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1])); return (s) => { const q = s * d[d.length - 1]; let i = 0; while (i < A.length - 2 && q > d[i + 1]) i++; const t = (q - d[i]) / (d[i + 1] - d[i]); return [A[i][0] + (A[i + 1][0] - A[i][0]) * t, A[i][1] + (A[i + 1][1] - A[i][1]) * t]; }; };
const nose = along(NOSE), plan = along([...Array(41)].map((_, i) => { const a = i / 40 * Math.PI / 2; return [Math.sin(a) ** 0.62, Math.cos(a) ** 0.8]; }));   // Schürze von oben: 0 … 1 quer, 0 … 1 nach vorn
function front(K, env) {
  const top = (() => { const h = skinOf(env, (g) => g.role === 'paint'); return (x, z) => 2 - cast(h, x, 2, z, 1e-6, -1, 1e-6, 1.8); })();
  // B-Säule: glattes Blech über dem Lüftungsgitter
  { const h = skinOf(env, (g) => /phong4SG1/.test(g.full)), side = (d, y, z) => 3 - cast(h, d * 3, y, z, -d, 1e-6, 1e-6, 3); for (const d of [1, -1]) grid(K, 'lack', (u, v) => { const y = lerp(0.836, up(1.128), v), a = -0.793, b = lerp(-0.918, -0.892, v), e = 0.004; return [d * (lerp(side(d, y, a + e), side(d, y, b - e), u) + 0.0008), y, lerp(a, b, u)]; }, 8, 20, [d, 0.4, 0], 'paint'); }
  const black = /PlasticRoughBlack/, any = (r) => (g) => r.test(g.full);
  for (const g of env.body) if (/phong3SG1/.test(g.full)) slash(g, env, (x, y, z) => (z > 1.8 && y < 0.6 ? Math.abs(x) - 0.7375 : 1));
  split(K, env, any(/phong3SG1/), ({ c, lo, hi }) => (c[2] > 1.8 ? (c[1] < 0.5 || (c[1] < 0.6 && Math.abs(c[0]) < 0.7375) ? false : null) : c[2] < -1.9 && c[1] < 0.5 ? (hi[0] - lo[0] < 0.2 ? false : 'keil') : null));
  // Zierleisten, Blinker an der Seite, Lüftung in der B-Säule: in Wagenfarbe
  split(K, env, any(black), ({ c: [x, y, z], lo, hi }) => { const X = Math.abs(x); if (z > 1.6 && (y < 0.37 || z > 1.84)) return false; if (z < -2.1 && lo[0] > 0.2 && hi[1] < 0.63) return false; if (hi[2] - lo[2] > 1 && lo[1] < 0.2 && hi[1] < 0.32) return 'lack|paint'; if (Math.min(Math.abs(lo[0]), Math.abs(hi[0])) > 0.83 && lo[1] > 0.5 && hi[1] < 0.66) return 'lack|paint'; if (lo[2] > -0.92 && hi[2] < -0.79 && X > 0.57 && y > 0.84) return false; if (z < -2 && y > 0.7 && y < 0.885 && X < 0.75) return false; return null; });
  split(K, env, any(/PlasticSmoothBlack/), ({ lo, hi }) => (Math.min(Math.abs(lo[0]), Math.abs(hi[0])) > 0.923 && lo[1] > 0.55 && hi[1] < 0.62 ? 'lack|paint' : null));
  split(K, env, any(/AluminumRough|LBucket|LGlass|Badge/), ({ c: [x, y, z] }) => (Math.abs(x) > 0.85 && y > 0.5 && y < 0.65 && !/Badge/.test('') ? 'lack|paint' : z > 1.4 || z < -1.65 ? false : null)); const tray = (x, y, z) => Math.max(z - 1.86, Math.min(z - 1.585, 0.37 - y)); for (const g of env.body) if (/phong5SG1/.test(g.full)) slash(g, env, tray); split(K, env, any(/phong5SG1/), ({ c, lo, hi }) => (tray(...c) > 0 || (lo[1] > 0.79 && hi[1] < 0.85 && hi[2] < -1.97) ? false : null));

  /* Maske: schwarze Rückwand, je zwei runde Scheinwerfer im weißen Rahmen, Gitter dazwischen */
  const y0 = 0.503, y1 = 0.67, cy = (y0 + y1) / 2 + 0.002; grid(K, 'matt', (u, v) => { const x = lerp(-0.742, 0.742, u); return [x, lerp(y0, y1, v), Z(x, lerp(y0, y1, v)) - lerp(0.09, 0.052, v)]; }, 24, 3, [0, 0, 1]);
  for (const d of [1, -1]) {
    grid(K, 'matt', (u, v) => [d * 0.739, lerp(y0, 0.556, v), lerp(1.96, Z(0.739, y0) - 0.004, u)], 2, 2, [-d, 0, 0]);
    for (const [x, w] of [[0.447, 0.017]]) { const f = (u, v) => { const X = d * (x + (u - 0.5) * w); return [X, lerp(y0, y1, v), Z(X, lerp(y0, y1, v)) - 0.004]; }; grid(K, 'lack', f, 2, 3, [0, 0, 1], 'paint'); for (const e of [0, 1]) grid(K, e ? 'lack' : 'matt', (u, v) => { const p = f(e, v); return [p[0], p[1], p[2] - u * 0.06]; }, 2, 3, [e ? d : -d, 0, 0], e ? 'paint' : 'part'); }
    for (const x of [0.529, 0.664]) { const z = Z(x, cy) - 0.03, n = [0, 0.04, 1]; turned(K, 'ring', [[0.067, -0.04], [0.067, 0.006], [0.0645, 0.0105], [0.0605, 0.0095], [0.0585, 0.002], [0.058, -0.02]], [d * x, cy, z], n, 'part', 56, 45); B.lamp(K, [d * x, cy, z + 0.002], n, 0.058, 0.04, { glass: 0.22, ring: 0.002, rm: 'ring' }); }
  }
  for (let j = 0; j < 15; j++) { const y = lerp(y0 + 0.012, y1 - 0.008, j / 14); grid(K, 'gitter', (u, v) => { const x = lerp(-0.436, 0.436, u), t = v * 2 - 1; return [x, y + t * 0.0032, Z(x, y) - 0.017 - t * t * 0.007]; }, 20, 4, [0, 0, 1]); }
  letters(K, 'schrift', 'PONY', [0.31, 0.588, Z(0.31, 0.588) - 0.012], 0.032, [-0.44, 0.03, 0], 0.17);
  // Kante, zurückspringender schwarzer Keil, Schürze in Wagenfarbe
  const S = (u) => { const s = Math.abs(u), d = Math.sign(u) || 1, e = smooth(0.55, 1, s), [nx, nz] = nose(s), yb = lerp(0.412, 0.503, smooth(0.62, 1, s) ** 1.3), yl = lerp(0.285, 0.362, smooth(0.6, 1, s)), [px, pz] = plan(s), at = (y, o = 0) => { const xe = poly(SIDE, y); return [d * px * (xe + o * 0.2), y, 1.858 + (0.132 + o) * pz]; }; return { d, e, nx: d * nx, nz, yb, yl, at }; };
  const nu = 88, row = (f, m, rows, up, role) => grid(K, m, (u, v) => f(S(u * 2 - 1), v), nu, rows, up, role, 40);
  row(({ nx, nz }, v) => [nx * (1 + 0.002 * Math.sin(v * Math.PI)), lerp(0.4995, 0.5175, v), nz + 0.004 * Math.sin(v * Math.PI)], 'keil', 4, [0, 0, 1]);
  row(({ nx, nz }, v) => { const k = lerp(1, 0.93, v); return [nx * k, 0.5165, lerp(nz, 1.86 + (nz - 1.86) * 0.4, v)]; }, 'keil', 2, [0, 1, 0]);
  row(({ nx, nz, yb, at }, v) => { const b = at(yb), a = [nx, 0.5, nz]; return a.map((q, k) => lerp(q, b[k], v)); }, 'keil', 8, [0, -1, 1]);
  row(({ yb, yl, at, e }, v) => { const t = Math.min(1, v / 0.85), y = lerp(yb, yl, t), o = (0.016 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2) - 0.02 * smooth(0.75, 1, t)) * (1 - e); const p = at(y, o); if (v > 0.85) { const q = (v - 0.85) / 0.15; p[2] -= 0.05 * q * (1 - e); p[1] -= 0.002 * q; } return p; }, 'lack', 14, [0, 0, 1], 'paint');
  grid(K, 'matt', (u, v) => { const [x, y, z] = S(u * 2 - 1).at(0.345); return [x * 0.985, lerp(0.318, 0.338, v), lerp(z - 0.03, 1.6, v)]; }, 24, 2, [0, -1, 0]);
  for (const d of [1, -1]) K.add('orange', box(0.13, 0.02, 0.012, 0.004, [6, 6, 4]), [d * 0.55, 0.452, 2.032], [0.86, d * 0.07, 0], 'orange');

  /* Haube: zwei Schlitze vor der Scheibe, davor zwei Klappen mit umlaufender Fuge */
  const strip = (m, x0, z0, x1, z1, w, h) => { const l = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / l * w / 2, nz = -(x1 - x0) / l * w / 2; grid(K, m, (u, v) => { const x = lerp(x0, x1, u) + nx * (v * 2 - 1), z = lerp(z0, z1, u) + nz * (v * 2 - 1); return [x, top(x, z) + h, z]; }, 12, 2, [0, 1, 0]); };
  for (const d of [1, -1]) {
    strip('matt', d * 0.17, 0.965, d * 0.43, 0.945, 0.024, 0.0014); strip('keil', d * 0.165, 0.98, d * 0.435, 0.96, 0.005, 0.004);
    const a = d * 0.33, b = d * 0.57; strip('matt', a, 1.315, b, 1.29, 0.017, 0.0014); strip('matt', a, 1.315, a + d * 0.012, 1.19, 0.004, 0.0012); strip('matt', b, 1.29, b, 1.17, 0.004, 0.0012); grid(K, 'lack', (u, v) => { const x = lerp(a, b, u), z = lerp(1.309 - 0.025 * u, 1.19 - 0.02 * u, v); return [x, top(x, z) + 0.013 * (1 - v) + 0.0006, z]; }, 8, 6, [0, 1, 0], 'paint');
  }
}
function rear(K, env) {
  // Heck: ruhiges schwarzes Feld mit durchgehenden roten Leuchten, Stoßfänger oben in Wagenfarbe, darunter schwarzer Keil
  const P = (x, y) => -2.081 + 0.05 * x * x + (y - 0.707) * 0.4, pick = (g) => /PlasticRoughBlack/.test(g.full), low = (x, y, z) => (z < -1.9 ? y - lerp(0.545, 0.6, smooth(0.6, 0.85, Math.abs(x)) * smooth(-2.12, -1.96, z)) : 1);
  const h = skinOf(env, pick); for (const g of env.body) if (pick(g)) slash(g, env, low); split(K, env, pick, ({ c, lo, hi }) => (c[2] < -1.95 && lo[1] < 0.4 && hi[0] - lo[0] > 1.6 ? (low(...c) > 0 && c[1] < 0.66 ? 'lack|paint' : 'keil') : null));
  const f = (x0, x1, ya, yb, o, m, role, n = 10) => grid(K, m, (u, v) => { const x = lerp(x0, x1, u), y = lerp(ya, yb, v); return [x, y, P(x, y) - o]; }, n, 3, [0, 0, -1], role); grid(K, 'matt', (u, v) => { const y = lerp(0.7, 0.884, v), x = (u * 2 - 1) * lerp(0.75, 0.66, v); return [x, y, P(x, y) + 0.018]; }, 24, 3, [0, 0, -1]);
  for (const d of [1, -1]) for (const [a, b, m] of [[0.3, 0.415, 'rot'], [0.421, 0.536, 'rot'], [0.542, 0.645, 'rot']]) { K.add(m, box(b - a, 0.092, 0.02, 0.004, [6, 6, 4]), [d * (a + b) / 2, 0.79, P((a + b) / 2, 0.79) + 0.006], [0.38, -d * 0.05, 0], 'red'); } { const back = (x, y) => -3 + cast(h, x, y, -3, 1e-6, 1e-6, 1, 3); grid(K, 'lack', (u, v) => { const x = lerp(-0.765, 0.765, u), y = lerp(0.5485, 0.617, v); return [x, y, lerp(back(x, 0.549), back(x, 0.616), v) - 0.0006 - 0.004 * Math.sin(Math.PI * v) ** 0.6 * Math.min(1, u * 30, (1 - u) * 30)]; }, 60, 8, [0, 0, -1], 'paint'); } void f;
  K.add('schild', box(0.36, 0.1, 0.006, 0.003, [6, 6, 4]), [0, 0.79, P(0, 0.79) + 0.008], [0.38, 0, 0]); letters(K, 'zeichen', 'PC-7426', [0, 0.7915, P(0, 0.79) + 0.004], 0.06, [0.38, Math.PI, 0], 0.13);
}
function ponyc(K, env) {
  Object.assign(K.mats, { pane: [null, '#1b2226', 0, 0.06], rand: [null, '#0b0c0d', 0, 0.35], deck: ['carpet', '#24282a'], leiste: [null, '#141617', 0.05, 0.6],
    lack: [null, '#ffffff', 0.3, 0.4], keil: [null, '#131415', 0.05, 0.5], matt: [null, '#08090a', 0, 0.85], gitter: [null, '#1a1b1c', 0.3, 0.45], ring: [null, '#6d6f70', 0.8, 0.35], schrift: [null, '#c9c9c4', 0.3, 0.4], linse: [null, '#e6ecef', 0, 0.08], orange: [null, '#b8581a', 0, 0.3], rot: [null, '#8f1512', 0, 0.22], dach: [null, '#22364f', 0.1, 0.09], schild: [null, '#d3d1c8', 0, 0.5], zeichen: [null, '#17181a', 0, 0.6] });
  bend(env, (x, y, z) => (Math.abs(x) > 0.765 && z > 0.28 && z < 0.54 && y < 0.92 ? null : [0, up(y) - y, 0]), (g) => g.role !== 'mirror' && !/\|(seat|rad|haube|hebel|spiegel|dash)/.test(g.full) && !/phong(8|15)SG1.*\|(seat|dash)/.test(g.full));
  // Rahmen der kleinen Klappfenster (nur beim DeLorean) weg: die Seitenscheibe wirkt beim Pony wie aus einem Stück
  split(K, env, (g) => /phong7SG1/.test(g.full), ({ lo, hi }) => (Math.min(Math.abs(lo[0]), Math.abs(hi[0])) > 0.7 && hi[1] < 1.04 && lo[1] > 0.79 && lo[2] > -0.5 && hi[2] < 0.22 ? false : null));
  // die kleine Scheibe wächst bis an den Rand der großen, wo der Rahmen saß
  for (const g of env.body) if (/phong10SG1/.test(g.full)) for (const s of pieces(g, env)) if (Math.min(Math.abs(s.lo[0]), Math.abs(s.hi[0])) > 0.7 && s.hi[1] < 1.02 && s.lo[2] > -0.5 && s.hi[2] < 0.2) for (const v of new Set(s.I)) { const y = g.P[v * 3 + 1] - env.ground, z = g.P[v * 3 + 2] - env.mid, y2 = 0.795 + (y - s.lo[1]) / (s.hi[1] - s.lo[1]) * 0.236, z2 = -0.483 + (z - s.lo[2]) / (s.hi[2] - s.lo[2]) * 0.685; g.P[v * 3] -= Math.sign(g.P[v * 3]) * (y2 - y) * 0.52; g.P[v * 3 + 1] = y2 + env.ground; g.P[v * 3 + 2] = z2 + env.mid; }
  K.add('leiste', B.cyl(0.008, 0.008, 0.19, 16), [0.381, 0.6, 0.66], [0, 0, Math.PI / 2]); K.add('leiste', box(0.05, 0.05, 0.104, 0.006, [4, 4, 4]), [0.365, 0.6, 0.706]);   // Kupplung und Bremse: Welle mit Bock an der Spritzwand
  K.add('leiste', box(0.01, 0.115, 0.007, 0.003, [4, 4, 4]), [0.018, 1.112, 0.158], [0.12, 0, 0]);   // Halter des Innenspiegels bis zur höheren Scheibe
  front(K, env); rear(K, env); split(K, env, (g) => /phong4SG1/.test(g.full), ({ lo, hi }) => (lo[1] > up(1.13) && hi[0] < 0.49 && lo[0] > -0.49 ? 'dach' : null));
  for (const k of ['FL', 'FR', 'RL', 'RR']) replace(env, k, (T, H, { x, y, z, side: s }) => { Object.assign(T.mats, { felge: [null, '#8f9191', 0.75, 0.36], nabe: [null, '#6f7171', 0.8, 0.34], zink: [null, '#3c3d3e', 0.6, 0.45] }); const { w, r } = env.wheels[k], o = { R: r, rim: 0.186, w: w - 0.002, dish: 0.03, holes: 12, nuts: 6, cap: 0, hub: 0.085, blocks: 0, grooves: 4 };
    steelWheel(T, x, y, z, s, o); drum(H, x, y, z, s, o); turned(T, 'nabe', [[0.045, -0.02], [0.0445, 0.02], [0.038, 0.028], [0.0001, 0.031]], [x + s * (w / 2 * 0.8 - 0.03), y, z], [s, 0, 0], 'part', 48, 40); });
  K.add('pane', sheet(-1, 1, 0, 1, 16, 18, 0), undefined, undefined, 'glass');
  for (const [a, b, c, d, n, m] of [[-1, -0.94, 0, 1, 1, 18], [0.94, 1, 0, 1, 1, 18], [-0.94, 0.94, 0, 0.045, 16, 1], [-0.94, 0.94, 0.94, 1, 16, 1]]) K.add('rand', sheet(a, b, c, d, n, m, 0.002));
  // Ablage: Teppich zwischen den Rahmen, zwei Haltegurtschienen
  K.add('deck', box(1.12, 0.012, 0.86, 0.004, [4, 4, 4]), [0, up(0.9425), -1.5], [-0.0285, 0, 0]);
  for (const x of [-0.3, 0.3]) K.add('leiste', box(0.03, 0.008, 0.78, 0.003, [4, 4, 4]), [x, up(0.9515), -1.5], [-0.0285, 0, 0]);
}
const KITS = { ponyc };
export function build(name, env) { const K = new Kit(name); KITS[name](K, env); return K.out(env); }
