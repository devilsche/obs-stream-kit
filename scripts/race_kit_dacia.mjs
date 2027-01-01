/* Race – PUBG Dacia (Dacia 1310 Break-Limousine): das Modell bringt Karosserie, Innenraum und Räder samt Bildern mit. Hier kommen echte
 * Scheinwerfer, Spiegelgläser, Sonnenstreifen mit eigener Schrift und Kennzeichen dazu; die Pedale des Modells weichen denen aus pedals.js.
 * Die Rallye-Folierung zeichnet race/js/livery.js (rally), fremde Schriftzüge im Bild deckt cars.json ab (blank).
 * cars.json: kit = diese Datei, parts = "dacia". Maße in Autoachsen (+x links, +z vorn, Boden 0, z = 0 zwischen den Achsen). */
import * as B from './race_bus_parts.mjs';
import { split } from './race_kit_split.mjs';
import { sheet } from './race_kit_paint.mjs';
import * as THREE from '../race/vendor/three.module.js';
const { Kit, V, box, cyl, ball, torus, tube, mirror } = B, is = (n) => (g) => new RegExp(n).test(g.full);
const front = (x, y) => 0.385 - 0.29 * x * x - 1.5 * (y - 1.3), rear = (x, y) => -1.306 + 0.35 * x * x + 1.4 * (y - 1.25);   // Scheiben, am Modell gemessen
function dacia(K, env) {
  Object.assign(K.mats, { blech: [null, '#d3d6d8', 0.95, 0.16], birne: [null, '#fff4d6', 0, 0.3], klar: [null, '#e6ecee', 0.05, 0.06], rille: [null, '#c4cccf', 0.2, 0.15], topf: [null, '#16171a', 0.2, 0.6], sonne: [null, '#4a88d0', 0, 0.5], rot: [null, '#a80b08', 0, 0.16], gelb: [null, '#c9650c', 0, 0.18], tafel: [null, '#e9e9e4', 0, 0.45] });
  split(K, env, is('material_4'), ({ c, lo, hi }) => (c[2] > 1.7 ? (lo[1] > 0.5 && lo[2] > 1.83 ? false : 'blech') : c[2] > 0 && hi[0] - lo[0] < 0.05 ? false : null));   // Lampengläser neu, Zeiger weg
  split(K, env, is('material_2'), ({ c, t, lo, hi }) => ([84, 18, 12].includes(t) && c[2] > 0.63 && hi[1] < 0.7 || t === 156 && c[1] > 1.2 ? false : null));   // Pedale samt Hebeln, Innenspiegel
  for (const s of [1, -1]) {
    const x = s * 0.557, y = 0.638; K.add('klar', box(0.204, 0.104, 0.01, 0.005, [16, 8, 4], (v) => { v.z += 0.016 * (1 - (v.x / 0.11) ** 2) * (1 - (v.y / 0.07) ** 2) - 0.13 * Math.max(0, v.x * s); }), [x, y, 1.872], [0, 0, 0], 'clear');
    for (let i = -4; i <= 4; i++) K.add('rille', box(0.0022, 0.09, 0.002, 0.0005, [2, 2, 2]), [x + i * 0.021, y, 1.868 - 0.13 * Math.max(0, i * 0.021 * s)]); K.add('blech', cyl(0.018, 0.022, 0.02, 20).rotateX(Math.PI / 2), [x, y, 1.835]); K.add('birne', ball(0.013, 14), [x, y, 1.848], [0, 0, 0], 'lamp');
    // Außenspiegelglas
    mirror(K, [s * 0.776, 0.974, 0.515], [-s * 0.5, 0.02, -1], 0.116, 0.086, 'topf', 0.006, 0.012);
  }
  K.add('topf', box(0.42, 0.1, 0.07, 0.006, [4, 4, 4]), [0, 0.375, 2.011]); K.add('topf', box(0.42, 0.1, 0.02, 0.004, [4, 4, 4]), [0, 0.6, -2.169]);   // Kennzeichenhalter
  mirror(K, [0.006, 1.258, 0.312], [0.16, -0.16, -1], 0.168, 0.05, 'topf', 0.016, 0.012);
  // Sonnenstreifen auf beiden Scheiben, von innen nicht zu sehen
  for (const [f, y0, y1, d, w] of [[front, 1.268, 1.345, 0.0035, 0.57], [rear, 1.225, 1.325, -0.0035, 0.55]]) { const P = [], I = [], n = 28, m = 6; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * j / m, x = (i / n * 2 - 1) * (w - 0.035 * j / m * 2); P.push(x, y, f(x, y) + d); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(...(d > 0 ? [a, a + 1, b + 1, a, b + 1, b] : [a, b + 1, a + 1, a, b, b + 1])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); K.add('sonne', g); }
}
async function schrift(env) {
  const T = (y, s, f, t, w = 700) => `<text x="512" y="${y}" font-family="Ubuntu" font-weight="${w}" font-size="${s}" text-anchor="middle" fill="${f}">${t}</text>`;
  const A = await sheet(env, 'dschrift', `${T(96, 92, '#f4f7fa', 'FOREST GP RALLY')}${T(224, 92, '#f4f7fa', 'LuCKoR Motorsport')}`, 1024, 256), C = await sheet(env, 'dschild', `<rect width="1024" height="220" rx="18" fill="#f1f1ec"/><rect x="8" y="8" width="1008" height="204" rx="14" fill="none" stroke="#17181a" stroke-width="8"/><rect x="12" y="12" width="96" height="196" fill="#5e2a79"/><text x="60" y="176" font-family="Ubuntu" font-weight="700" font-size="60" text-anchor="middle" fill="#f2b705">L</text><text x="566" y="172" font-family="Ubuntu" font-weight="500" font-size="176" text-anchor="middle" fill="#17181a">LU 35 KE</text>`, 1024, 220, { alpha: false });
  A.quad([0, 1.307, 0], [1, 0, 0], [0, 1, 0], 0.76, 0.056, [112, 0, 912, 128], ([x, y]) => [x, y, front(x, y) + 0.006], [24, 3]); A.quad([0, 1.275, 0], [-1, 0, 0], [0, 1, 0], 0.72, 0.07, [72, 128, 952, 256], ([x, y]) => [x, y, rear(x, y) - 0.006], [24, 3]);
  C.quad(SCHILD[0], [1, 0, 0], [0, 1, 0], 0.4, 0.086, [0, 0, 1024, 220]); C.quad(SCHILD[1], [-1, 0, 0], [0, 1, 0], 0.4, 0.086, [0, 0, 1024, 220]); return [A.out(), C.out()];
}
const SCHILD = [[0, 0.375, 2.0475], [0, 0.6, -2.181]];
export async function build(name, env) { const K = new Kit(name), S = await schrift(env); dacia(K, env); return [...K.out(env), ...S]; }
