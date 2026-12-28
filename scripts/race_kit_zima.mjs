// Zusatzteile für den PUBG Zima (Lada Niva): Dachträger mit Lampenleiste und Frontbügel nach dem Vorbild im Spiel.
// cars.json: kit = diese Datei, parts = "zima". Maße in Autoachsen (+x links, +z vorn, Boden 0, z = 0 zwischen den Achsen).
import * as B from './race_bus_parts.mjs';
const { Kit, box, cyl, ball, tube, lamp } = B;
function zima(K) {
  Object.assign(K.mats, { rohr: [null, '#17181a', 0.35, 0.48], blech: [null, '#2a2c2f', 0.5, 0.5], schuh: [null, '#0c0c0d', 0, 0.8] });
  const rod = (a, b, r = 0.011, m = 'rohr') => K.add(m, tube([a, a.map((v, k) => (v + b[k]) / 2), b], r, 6, 12)), bend = (p, r = 0.013, n = 60) => { K.add('rohr', tube(p, r, n, 12)); K.add('rohr', ball(r, 12), p[0]); K.add('rohr', ball(r, 12), p[p.length - 1]); };
  // Dachträger: zwei umlaufende Rahmen, Querstreben, Lochblech in der Mitte, sechs Füße an der Regenrinne
  const X = 0.53, Z0 = -1.2, Z1 = 0.06, Y = 1.655, H = 0.085, ring = (y, x, z0, z1, r) => { const c = 0.07, P = []; for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const px = sx * x, pz = sz > 0 ? z1 : z0, A = [px - sx * c, y, pz], C = [px, y, pz - sz * c], q = sx * sz > 0 ? [A, C] : [C, A]; for (let i = 0; i <= 4; i++) { const t = i / 4, s = 1 - t; P.push([s * s * q[0][0] + 2 * s * t * px + t * t * q[1][0], y, s * s * q[0][2] + 2 * s * t * pz + t * t * q[1][2]]); } }
    for (let i = 0; i < P.length; i++) { rod(P[i], P[(i + 1) % P.length], r); K.add('rohr', ball(r, 12), P[i]); } };
  ring(Y, X, Z0, Z1, 0.012); ring(Y + H, X + 0.012, Z0 - 0.012, Z1 + 0.012, 0.012);
  for (let i = 0; i < 8; i++) { const z = Z0 + 0.08 + i * (Z1 - Z0 - 0.16) / 7; rod([X, Y, z], [-X, Y, z], 0.0085); for (const s of [1, -1]) rod([s * X, Y, z], [s * (X + 0.012), Y + H, z], 0.0075); }
  for (const x of [-0.32, 0, 0.32]) { rod([x, Y + 0.012, Z0], [x, Y + 0.012, Z1], 0.0075); for (const z of [Z0, Z1]) rod([x, Y, z], [x, Y + H, z + Math.sign(z + 0.5) * 0.012], 0.0075); }
  for (const s of [1, -1]) for (const z of [-1.02, -0.52, -0.04]) { K.add('blech', box(0.03, 0.11, 0.034, 0.005, [4, 4, 4]), [s * (X + 0.018), Y - 0.055, z], [0, 0, s * 0.42]); K.add('schuh', box(0.05, 0.022, 0.06, 0.006, [4, 4, 4]), [s * (X + 0.042), Y - 0.108, z]); }
  // Lampenleiste vorn auf dem Träger: fünf runde Fernscheinwerfer mit Gehäuse
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.225, at = [x, Y + 0.085, Z1 + 0.052]; lamp(K, at, [0, -0.04, 1], 0.062, 0.04, { glass: 0.22, ring: 0.006, rm: 'rohr' }); K.add('rohr', cyl(0.066, 0.046, 0.05, 32, false).rotateX(Math.PI / 2), [x, Y + 0.086, Z1 + 0.018]); rod([x, Y + 0.03, Z1 + 0.02], [x, Y, Z1], 0.008); }
  // Frontbügel: äußerer Bogen, zwei Holme, Querrohr und Schutzgitter vor den Lampen
  const Q = 1.775; bend([[0.36, 0.42, Q - 0.1], [0.355, 0.5, Q + 0.045], [0.35, 0.62, Q + 0.06], [0.345, 0.8, Q + 0.045], [0.3, 0.875, Q + 0.03], [0.15, 0.89, Q + 0.028], [-0.15, 0.89, Q + 0.028], [-0.3, 0.875, Q + 0.03], [-0.345, 0.8, Q + 0.045], [-0.35, 0.62, Q + 0.06], [-0.355, 0.5, Q + 0.045], [-0.36, 0.42, Q - 0.1]], 0.02, 110);
  for (const y of [0.64, 0.77]) rod([0.348, y, Q + 0.055], [-0.348, y, Q + 0.055], 0.012);
  for (const s of [1, -1]) { bend([[s * 0.35, 0.8, Q + 0.045], [s * 0.5, 0.835, Q + 0.03], [s * 0.66, 0.815, Q - 0.005], [s * 0.735, 0.73, Q - 0.04], [s * 0.735, 0.62, Q - 0.03], [s * 0.66, 0.565, Q + 0.005], [s * 0.5, 0.56, Q + 0.035], [s * 0.35, 0.575, Q + 0.055]], 0.0135, 60); for (const x of [0.16]) rod([s * x, 0.64, Q + 0.055], [s * x, 0.885, Q + 0.03], 0.011); rod([s * 0.35, 0.69, Q + 0.058], [s * 0.738, 0.68, Q - 0.036], 0.0065); }
}
const KITS = { zima };
export function build(name, env) { const K = new Kit(name); KITS[name](K, env); return K.out(env); }
