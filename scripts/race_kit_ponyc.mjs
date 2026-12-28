// Zusatzteile für den PUBG Pony Coupe: gewölbte Heckscheibe mit schwarzem Rand und geschlossene Ablage darunter – das Ausgangsmodell hat dort
// Lamellen und einen offenen Motorraum. cars.json: kit = diese Datei, parts = "ponyc". Maße in Autoachsen (+x links, +z vorn, Boden 0).
import * as B from './race_bus_parts.mjs';
const { Kit, raw, box } = B;
// Kante der Öffnung: z, halbe Breite, Höhe am Rand, Wölbung zur Mitte
const E = [[-0.936, 0.55, 1.134, 0.03], [-1.1, 0.556, 1.11, 0.027], [-1.28, 0.566, 1.077, 0.022], [-1.46, 0.58, 1.043, 0.017], [-1.64, 0.594, 1.006, 0.011], [-1.82, 0.612, 0.963, 0.005], [-1.925, 0.622, 0.934, 0.002]];
const at = (z) => { let i = 0; while (i < E.length - 2 && z < E[i + 1][0]) i++; const a = E[i], b = E[i + 1], t = (z - a[0]) / (b[0] - a[0]); return a.map((v, k) => v + (b[k] - v) * t); };
// Fläche über u (−1 … 1 quer) und v (0 vorn … 1 hinten), lift nach oben
function sheet(u0, u1, v0, v1, nu, nv, lift) {
  const P = [], I = [], W = nu + 1; for (let j = 0; j <= nv; j++) { const z = E[0][0] + (E[6][0] - E[0][0]) * (v0 + (v1 - v0) * j / nv), [, x, y, h] = at(z); for (let i = 0; i <= nu; i++) { const u = u0 + (u1 - u0) * i / nu; P.push(u * x, y + h * (1 - u * u) + lift, z); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + W; I.push(a, a + 1, b, a + 1, b + 1, b); } return raw(P, I);
}
function ponyc(K) {
  Object.assign(K.mats, { pane: [null, '#1b2226', 0, 0.06], rand: [null, '#0b0c0d', 0, 0.35], deck: ['carpet', '#24282a'], leiste: [null, '#141617', 0.05, 0.6] });
  K.add('pane', sheet(-1, 1, 0, 1, 16, 18, 0), undefined, undefined, 'glass');
  for (const [a, b, c, d, n, m] of [[-1, -0.94, 0, 1, 1, 18], [0.94, 1, 0, 1, 1, 18], [-0.94, 0.94, 0, 0.045, 16, 1], [-0.94, 0.94, 0.94, 1, 16, 1]]) K.add('rand', sheet(a, b, c, d, n, m, 0.002));
  // Ablage: Teppich zwischen den Rahmen, zwei Haltegurtschienen
  K.add('deck', box(1.12, 0.012, 0.86, 0.004, [4, 4, 4]), [0, 0.9425, -1.5], [-0.0285, 0, 0]);
  for (const x of [-0.3, 0.3]) K.add('leiste', box(0.03, 0.008, 0.78, 0.003, [4, 4, 4]), [x, 0.9515, -1.5], [-0.0285, 0, 0]);
}
const KITS = { ponyc };
export function build(name, env) { const K = new Kit(name); KITS[name](K, env); return K.out(env); }
