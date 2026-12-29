/* Race – Umbau für den PUBG Zima (Lada Niva) nach dem Bild im Spiel: schwarzer Kühlergrill und dunkle Scheinwerfer, breiter Rammbügel dicht
 * vor der Front, Schnorchel an der rechten A-Säule, grüner Sonnenstreifen, flacher Dachträger mit kleinen eckigen Lampen, doppelte schwarze
 * Zierlinie, grobe Reifen auf verschneiten Stahlfelgen.
 * cars.json: kit = diese Datei, parts = "zima". Maße in Autoachsen (+x links, +z vorn, Boden 0, z = 0 zwischen den Achsen). */
import * as B from './race_bus_parts.mjs';
import { split } from './race_kit_split.mjs';
import { replace } from './race_kit_wheels.mjs';
import { RAD, mudWheel, mudDrum, tighten } from './race_kit_stollen.mjs';
import { sheet } from './race_kit_paint.mjs';
import * as THREE from '../race/vendor/three.module.js';
const { Kit, V, box, cyl, ball, tube, torus } = B;
function zima(K, env) {
  Object.assign(K.mats, { rohr: [null, '#17181a', 0.35, 0.5], blech: [null, '#1f2123', 0.4, 0.55], schuh: [null, '#0c0c0d', 0, 0.8], grill: [null, '#141516', 0.15, 0.5], tiefe: [null, '#070707', 0, 0.95], zier: [null, '#121213', 0.1, 0.55], sonne: [null, '#0c2621', 0, 0.45], glas: [null, '#b9b9ae', 0.35, 0.3], antenne: [null, '#6d7070', 0.6, 0.5] });
  const m = (g, n) => new RegExp(n).test(g.full);
  // Front: Grill, Einfassung und Stoßstange schwarz, die gelben Blinker unter der Haube weichen einer schwarzen Leiste
  split(K, env, (g) => m(g, 'accessor|bodyshell'), ({ c, lo, hi }) => { const w = hi[0] - lo[0]; if (lo[2] > 1.55 && lo[1] > 0.82 && hi[1] < 0.94) return false; if (lo[2] > 1.6 && w > 0.8 && hi[1] < 0.83) return 'grill'; return c[2] > 1.5 && hi[1] < 0.62 && lo[2] > 1.4 ? 'blech' : null; });
  K.add('grill', box(1.43, 0.112, 0.02, 0.006, [16, 6, 4]), [0, 0.879, 1.662]); for (const y of [0.842, 0.866, 0.89, 0.914]) K.add('blech', box(1.42, 0.012, 0.012, 0.004, [16, 4, 4]), [0, y, 1.675]);
  K.add('tiefe', box(0.84, 0.2, 0.006, 0.002, [4, 4, 4]), [0, 0.695, 1.64]); for (let i = 0; i < 9; i++) K.add('grill', box(0.85, 0.009, 0.014, 0.003, [8, 4, 4]), [0, 0.605 + i * 0.0225, 1.682]); K.add('blech', torus(0.036, 0.006, 8, 40).scale(1.35, 1, 1), [0, 0.695, 1.69]);
  // Zierlinie: zwei schmale Bänder unter der Gürtelkante
  const L = [[0.914, 0.93], [0.938, 0.95]]; split(K, env, (g) => m(g, 'bodyshell'), ({ c, n }) => (Math.abs(c[0]) > 0.7 && Math.abs(n[0]) > 0.75 && c[2] < 1.6 && c[2] > -1.72 && L.some(([a, b]) => c[1] > a && c[1] < b) ? 'zier' : null), L.flat().map((y) => [1, y, [-1, 0.75, -1.9, 1, 1.12, 1.66]]));
  // Sonnenstreifen oben auf der Frontscheibe, nur von außen zu sehen – die Sicht des Fahrers bleibt frei
  split(K, env, (g) => m(g, 'niva_glass'), ({ c, n }) => (n[2] > 0 && c[2] > 0.1 && c[2] < 0.6 && Math.abs(c[0]) < 0.69 && c[1] > 1.4 ? 'sonne' : null), [[1, 1.4, [-0.69, 1, 0.1, 0.69, 1.6, 0.6]]]);
  const rod = (a, b, r = 0.011, k = 'rohr') => K.add(k, tube([a, a.map((v, i) => (v + b[i]) / 2), b], r, 2, 9)), bend = (p, r = 0.013, n = 60) => { K.add('rohr', tube(p, r, n, 14)); K.add('rohr', ball(r, 8), p[0]); K.add('rohr', ball(r, 8), p[p.length - 1]); };
  // Dachträger: zwei niedrige Rahmen auf kurzen Füßen
  const X = 0.5, Z0 = -1.24, Z1 = 0.0, Y = 1.628, H = 0.05, ring = (y, x, z0, z1, r) => { const c = 0.05, P = []; for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const px = sx * x, pz = sz > 0 ? z1 : z0, A = [px - sx * c, y, pz], C = [px, y, pz - sz * c], q = sx * sz > 0 ? [A, C] : [C, A]; for (let i = 0; i <= 4; i++) { const t = i / 4, s = 1 - t; P.push([s * s * q[0][0] + 2 * s * t * px + t * t * q[1][0], y, s * s * q[0][2] + 2 * s * t * pz + t * t * q[1][2]]); } } for (let i = 0; i < P.length; i++) { rod(P[i], P[(i + 1) % P.length], r); K.add('rohr', ball(r, 8), P[i]); } };
  ring(Y, X, Z0, Z1, 0.015); ring(Y + H, X, Z0, Z1, 0.013); for (let i = 0; i < 9; i++) { const z = Z0 + 0.06 + i * (Z1 - Z0 - 0.12) / 8; rod([X, Y, z], [-X, Y, z], 0.0095); } for (const z of [Z0 + 0.06, -0.62, Z1 - 0.06]) for (const s of [1, -1]) rod([s * X, Y, z], [s * X, Y + H, z], 0.009);
  for (const x of [-0.25, 0.25]) rod([x, Y + 0.012, Z0], [x, Y + 0.012, Z1], 0.008);
  for (const s of [1, -1]) for (const z of [-1.0, -0.12]) { K.add('blech', box(0.026, 0.105, 0.04, 0.005, [4, 4, 4]), [s * (X + 0.022), Y - 0.04, z], [0, 0, s * 0.45]); K.add('schuh', box(0.05, 0.022, 0.07, 0.006, [4, 4, 4]), [s * (X + 0.05), Y - 0.09, z]); }
  // kleine eckige Lampen: vier vorn, zwei hinten
  const strahler = (x, z, s) => { K.add('rohr', box(0.128, 0.078, 0.05, 0.012, [8, 6, 6]), [x, Y + H + 0.056, z]); K.add('glas', box(0.108, 0.058, 0.012, 0.006, [8, 6, 4]), [x, Y + H + 0.056, z + s * 0.022]); for (const d of [-0.018, 0.018]) K.add('blech', box(0.004, 0.06, 0.004, 0.001, [2, 2, 2]), [x + d * 1.6, Y + H + 0.056, z + s * 0.029]); K.add('blech', box(0.04, 0.03, 0.02, 0.005, [4, 4, 4]), [x, Y + H + 0.01, z]); };
  for (const x of [-0.42, -0.19, 0.13, 0.36]) strahler(x, Z1 + 0.012, 1); for (const z of [-0.5, -1.0]) { const x = 0.44; K.add('rohr', box(0.05, 0.07, 0.12, 0.012, [6, 6, 8]), [x, Y + H + 0.05, z]); K.add('glas', box(0.012, 0.05, 0.1, 0.005, [4, 6, 8]), [x + 0.021, Y + H + 0.05, z]); K.add('blech', box(0.02, 0.03, 0.04, 0.005, [4, 4, 4]), [x, Y + H + 0.008, z]); K.add('blech', box(0.07, 0.008, 0.032, 0.003, [4, 4, 4]), [x + 0.03, Y + H, z]); }
  // Rammbügel: breiter Bogen aus dickem Rohr dicht vor dem Grill, Schlaufen um die Scheinwerfer, zwei Querrohre
  const Q = 1.752, W = 0.42; bend([[W, 0.42, Q - 0.08], [W, 0.5, Q + 0.045], [W, 0.62, Q + 0.035], [W, 0.82, Q + 0.02], [W - 0.012, 0.885, Q + 0.014], [W - 0.05, 0.922, Q + 0.01], [W - 0.12, 0.932, Q + 0.008], [0, 0.934, Q + 0.008], [-W + 0.12, 0.932, Q + 0.008], [-W + 0.05, 0.922, Q + 0.01], [-W + 0.012, 0.885, Q + 0.014], [-W, 0.82, Q + 0.02], [-W, 0.62, Q + 0.035], [-W, 0.5, Q + 0.045], [-W, 0.42, Q - 0.08]], 0.025, 90);
  rod([W, 0.6, Q + 0.036], [-W, 0.6, Q + 0.036], 0.021); rod([W, 0.45, Q + 0.03], [-W, 0.45, Q + 0.03], 0.02);
  for (const s of [1, -1]) { bend([[s * W, 0.84, Q + 0.018], [s * 0.55, 0.85, Q + 0.016], [s * 0.68, 0.845, Q], [s * 0.755, 0.815, Q - 0.03], [s * 0.782, 0.74, Q - 0.05], [s * 0.782, 0.66, Q - 0.05], [s * 0.755, 0.59, Q - 0.03], [s * 0.68, 0.56, Q], [s * 0.55, 0.556, Q + 0.025], [s * W, 0.556, Q + 0.04]], 0.019, 50); for (const y of [0.5, 0.6]) K.add('blech', box(0.05, 0.05, 0.1, 0.01, [4, 4, 4]), [s * W, y, Q - 0.03]); }
  K.add('blech', box(0.51, 0.118, 0.012, 0.004, [6, 4, 4]), [-0.06, 0.525, 1.794]);
  // Schnorchel rechts: aus dem Kotflügel an der A-Säule anliegend hoch bis übers Dach, Ansaugkopf nach vorn
  const S = [[-0.735, 0.985, 0.78], [-0.738, 1.022, 0.69], [-0.722, 1.07, 0.585], [-0.706, 1.13, 0.5], [-0.694, 1.3, 0.35], [-0.678, 1.42, 0.243], [-0.676, 1.5, 0.178], [-0.678, 1.565, 0.145], [-0.68, 1.62, 0.135], [-0.68, 1.665, 0.135]]; K.add('blech', tube(S, 0.034, 40, 16)); K.add('blech', box(0.075, 0.09, 0.17, 0.02, [8, 8, 8]), [-0.742, 0.99, 0.79]); K.add('blech', box(0.105, 0.085, 0.13, 0.022, [8, 8, 8]), [-0.68, 1.7, 0.15]); K.add('tiefe', box(0.082, 0.06, 0.008, 0.003, [4, 4, 4]), [-0.68, 1.7, 0.215]); for (let i = 0; i < 4; i++) K.add('blech', box(0.084, 0.005, 0.008, 0.002, [4, 4, 4]), [-0.68, 1.678 + i * 0.015, 0.219]);
  // drei Schellen halten es an der Säule: Band ums Rohr, Fuß bis aufs Blech
  for (const i of [3, 4, 5]) { const p = S[i], a = S[i - 1], c = S[i + 1], d = V(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d); K.add('schuh', cyl(0.0385, 0.0385, 0.026, 28).rotateX(Math.PI / 2), p, q); K.add('schuh', box(0.05, 0.03, 0.05, 0.006, [4, 4, 4]), [p[0] + 0.012, p[1] - 0.022, p[2] - 0.026], [-0.86, 0, 0]); }
  // Drähte: Astabweiser rechts, lange Antenne links
  K.add('antenne', tube([[-0.6, 0.985, 1.5], [-0.58, 1.33, 0.78], [-0.5, Y + H, 0.03]], 0.0022, 20, 6)); K.add('schuh', cyl(0.01, 0.014, 0.024, 16), [-0.6, 0.98, 1.5]); K.add('schuh', cyl(0.01, 0.015, 0.03, 16), [0.735, 0.985, 0.76]); K.add('antenne', tube([[0.735, 0.99, 0.76], [0.73, 1.35, 0.5], [0.71, 1.75, 0.17], [0.69, 2.12, -0.17]], 0.003, 30, 8));
  for (const k of ['FL', 'FR', 'RL', 'RR']) replace(env, k, (R, T, p) => { for (const q of [R, T]) Object.assign(q.mats, RAD, { felge: [null, '#8c9091', 0.15, 0.8], stolle: [null, '#3b3d3e', 0, 0.95], gummi: [null, '#1f2021', 0, 0.94] }); const o = { R: env.wheels[k].r, rim: 0.222, w: 0.212, n: 20, art: 'stollen', dish: 0.045, holes: 10, nuts: 5, hub: 0.05, cap: 0.03, deep: 0.013, seg: 6, nabe: 'felge' }; mudWheel(R, p.x, p.y, p.z, p.side, o); mudDrum(T, p.x, p.y, p.z, p.side, o); });
  K.add('black', tube([[0.004, 1.445, 0.203], [0.004, 1.485, 0.203], [0.004, 1.515, 0.175], [0.004, 1.538, 0.12]], 0.0075, 24, 12)); K.add('black', box(0.05, 0.012, 0.055, 0.005, [6, 4, 6]), [0.004, 1.529, 0.122], [0.25, 0, 0]);   // Halter des Innenspiegels am Dach
  tighten(env);
}
const KITS = { zima };
// Kennzeichen unter dem Bügel
async function schild(env) { const A = await sheet(env, 'zimasch', '<rect width="512" height="112" fill="#191b1c"/><rect x="5" y="5" width="502" height="102" rx="10" fill="none" stroke="#8e9090" stroke-width="4"/><rect x="16" y="22" width="54" height="68" fill="#7d8284"/><text x="288" y="86" font-family="Ubuntu" font-weight="500" font-size="84" letter-spacing="5" text-anchor="middle" fill="#c3c5c3">C6282 IG</text>', 512, 112, { alpha: false }); A.quad([-0.06, 0.525, 1.8015], [1, 0, 0], [0, 1, 0], 0.5, 0.109, [0, 0, 512, 112]); return A.out(); }
export async function build(name, env) { const K = new Kit(name), S = await schild(env); KITS[name](K, env); return [...K.out(env), S]; }
