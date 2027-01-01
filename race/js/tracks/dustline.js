/* Race – Strecke „Dustline“: eigene Wüstenstrecke. Hauptstraße einer staubigen Kleinstadt, Ebene mit Tankstelle und Schrottplatz, Schotterabschnitt,
 * Schlucht, Kuppe, alte Brücke über einen trockenen Fluss, zurück in die Stadt. Verlauf, Orte und Namen sind frei erfunden.
 * dirt = Schotterabschnitt in Metern ab Start [von, bis]; Übergang je 12 m. only = Klassen, für die die Strecke gedacht ist. */
import { HALF, KERB, noise, smooth } from '../track.js';
export const DIRT = [1010, 1760], TOWN = [-330, 330], GORGE = [1830, 2520], BRIDGE = 3244, FORD = 3602, BED = 11;
const inside = (s, [a, b], e = 40) => smooth(a - e, a, s) * (1 - smooth(b, b + e, s));
export const washX = (z) => -150 + 16 * Math.sin((z + 446) * 0.018);                                                  // Mitte des trockenen Flusses
export const wash = (x, z) => (1 - smooth(11, 27 + 5 * noise(z * 0.05, 4), Math.abs(x - washX(z)))) * (1 - smooth(-215, -165, z));   // 1 = Flussbett
export const high = (i, sd) => 17 + 10 * noise(i * 0.035, sd * 5 + 9);                                                // Höhe der Schluchtwand
export const gorge = (T, i) => inside(i * T.ds, GORGE, 45);
// Querschnitt der Schluchtwand [Abstand hinter der Schiene, Anteil der Höhe]; face = Punkt j davon am Streckenpunkt i + u: [x, y, z, Höhe über der Straße]
export const FACE = [[1.5, -1.5], [1.7, 0.03], [2.0, 0.12], [2.3, 0.24], [2.9, 0.33], [3.0, 0.42], [4.6, 0.45], [5.2, 0.52], [5.5, 0.64], [5.4, 0.74], [7.2, 0.77], [7.7, 0.84], [8.0, 0.94], [9.6, 1.0], [13, 1.0], [17, 0.96]];
export function face(T, gnd, k, u, sd, j) {
  const [d, h] = FACE[j], k1 = Math.min(T.N - 1, k + 1), s = (k + u) * T.ds, H = high(k + u, sd), g = gorge(T, k), rail = T.rail(k, sd) * (1 - u) + T.rail(k1, sd) * u, X = T.X[k] * (1 - u) + T.X[k1] * u, Y = T.Y[k] * (1 - u) + T.Y[k1] * u, Z = T.Z[k] * (1 - u) + T.Z[k1] * u;
  const bay = j < 1 ? 0 : 2.6 * (noise(s * 0.075, sd * 7 + 2) - 0.35) + 1.1 * (noise(s * 0.31, h * 7 + sd) - 0.5) + 0.5 * (noise(s * 0.9, h * 17) - 0.5), q = sd * (rail + Math.max(1.35, d + bay + (1 - g) * 4)), x = X - T.TZ[k] * q, z = Z + T.TX[k] * q;
  let y = j === 0 ? T.surf(k, sd * rail) - 1.5 : Y + h * H * g + (j > 1 && j < 13 ? 0.7 * (noise(s * 0.2, j * 3.1 + sd) - 0.5) * g : 0); if (j > 12) y = Math.min(y, gnd(x, z) + (j === 13 ? 0.5 : j === 14 ? 0.1 : -1.5)); return [x, y, z, y - Y];
}
const spans = [[BRIDGE - 48, BRIDGE + 48], [FORD - 44, FORD + 44]];
export default {
  id: 'dustline', name: 'Dustline', short: 'Dustline', about: 'Desert town, gravel and gorge', only: ['pubg'],
  pts: [
    [0, 0, 20], [0, 120, 20], [0, 240, 20], [2, 350, 20], [18, 450, 19.6], [58, 535, 19], [122, 590, 18.4], [205, 612, 18], [300, 612, 18], [400, 616, 18.4],
    [492, 640, 19.4], [566, 690, 21], [628, 742, 23], [706, 762, 25.5], [780, 738, 28], [824, 676, 30], [820, 600, 32], [772, 542, 34], [716, 490, 36.5], [704, 418, 39.5], [744, 352, 42.5], [770, 284, 45], [748, 214, 47],
    [688, 172, 48], [614, 160, 48], [548, 130, 47], [512, 72, 45], [522, 2, 43], [556, -62, 42], [548, -132, 42.5], [494, -178, 44], [424, -184, 47], [360, -206, 51.5], [312, -258, 54.6], [262, -306, 53], [196, -330, 46.5], [120, -352, 39.5],
    [44, -386, 33.5], [-28, -424, 28.5], [-92, -444, 25.6], [-150, -446, 24.6], [-208, -440, 24], [-262, -408, 23.2], [-282, -350, 22.4], [-256, -296, 21.8], [-196, -272, 21.3], [-128, -278, 20.8], [-66, -292, 20.4], [-20, -270, 20.1], [-2, -216, 20], [0, -120, 20]
  ],
  dirt: (T, i) => { const s = i * T.ds; return smooth(DIRT[0] - 6, DIRT[0] + 6, s) * (1 - smooth(DIRT[1] - 6, DIRT[1] + 6, s)); },
  edge: (T, i, side, k) => { const s = i * T.ds, t = s > T.length / 2 ? s - T.length : s, narrow = Math.max(inside(t, TOWN), inside(s, GORGE), ...spans.map((x) => inside(s, x, 24))); return HALF + KERB + 6.5 - 3.6 * narrow + 8.5 * (1 - 0.65 * narrow) * smooth(0.004, 0.016, k); },
  // 1 = Betonteile in der Stadt, Erdwall am Schotter, Geländer der Brücken; welches davon, sagt barrier()
  wall: (T, i) => (barrier(T, i) ? 1 : 0),
  solid: (T, i) => ({ truss: 'steel', stone: 'stone', berm: 'dirt', '': 'rail' })[barrier(T, i)] || 'stone',
  ground,
  lift: [[2862, 26, 1.7]],   // hier heben die Autos kurz ab
  sand: 1, stand: 1, pace: [1.127, 1.073],
  // Sandzungen, die vom Rand auf die Straße geweht sind: immer gegenüber der Ideallinie
  patches: { kind: 7, list: [[205, -5.2, 15, 2.6], [425, 4.9, 19, 3], [628, 5, 15, 2.8], [942, -4.9, 18, 3], [1250, 4.4, 15, 2.7], [1452, 4.6, 17, 2.8], [1664, -4.6, 11, 2.6], [1862, 4.9, 15, 2.7], [2004, 5, 14, 2.6], [2206, -5, 14, 2.7], [2446, 4.9, 16, 2.7], [2664, -4.9, 14, 2.7], [2972, -4.8, 18, 3], [3404, 4.9, 15, 2.8], [3762, -4.9, 14, 2.7], [3936, 5.1, 16, 2.7]] },
  over: [392],   // Schilderbrücke: darunter landet keine Kiste (zone.js)
  calm: [[BRIDGE - 60, BRIDGE + 60], [FORD - 55, FORD + 55], [2790, 2960]]   // Brücken und Sprungkuppe: hier fällt nichts auf die Straße (zone.js)
};
export function barrier(T, i) {
  const s = i * T.ds, t = s > T.length / 2 ? s - T.length : s; if (t > TOWN[0] + 20 && t < TOWN[1] - 10) return 'block'; if (s > DIRT[0] - 14 && s < DIRT[1] + 14) return 'berm';
  return Math.abs(s - BRIDGE) < 36 ? 'truss' : Math.abs(s - FORD) < 34 ? 'stone' : '';
}

// Landschaft ohne Straße: flache Ebene, die nach Osten ansteigt, wenige Dünen, dahinter Tafelberge; BUTTES = einzelne Felsen im Innenfeld [x, z, Halbmesser, Höhe]
export const BUTTES = [[330, 330, 62, 74], [210, 60, 40, 46], [430, 250, 26, 58], [80, -190, 30, 30], [-260, 330, 60, 66], [1010, 520, 90, 110]];
export function base(B) {
  const [x0, z0, x1, z1] = B; return (x, z) => {
    const o = Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0)), m = noise(x * 0.0019 + 3, z * 0.0019 + 9) * 0.8 + noise(x * 0.007, z * 0.007 + 4) * 0.2, k = smooth(110, 420, o);
    let y = 20 + 25 * smooth(230, 760, x) + 3.4 * (noise(x * 0.011, z * 0.011) - 0.5) + 0.9 * (noise(x * 0.05, z * 0.05) - 0.5) + k * (34 * smooth(0.40, 0.56, m) + 92 * smooth(0.55, 0.585, m) + 64 * smooth(0.67, 0.695, m) + 10 * (noise(x * 0.02, z * 0.02) - 0.5) * smooth(0.55, 0.6, m));
    for (const [a, b, r, h] of BUTTES) { const d = Math.hypot(x - a, z - b); if (d > r + 90) continue; const e = d + 16 * (noise(x * 0.05 + a, z * 0.05) - 0.5) + 7 * (noise(x * 0.14, z * 0.14) - 0.5); y += h * (0.30 * (1 - smooth(r * 0.9, r + 62, e)) + 0.45 * (1 - smooth(r * 0.78, r * 0.78 + 7, e)) + 0.25 * (1 - smooth(r * 0.55, r * 0.55 + 6, e))); }
    return y; };
}
function ground(T) {
  const { N, X, Y, Z, BANK } = T, M = Math.floor(N / 4), PX = new Float64Array(M), PY = new Float64Array(M), PZ = new Float64Array(M), OUT = [], L = {}; let land = null;
  for (let k = 0; k < M; k++) { PX[k] = X[k * 4]; PY[k] = Y[k * 4]; PZ[k] = Z[k * 4]; if (gorge(T, k * 4) <= 0) OUT.push(k); }
  return function (x, z) {
    land ||= base(T.bounds); T.locate(x, z, -1, L); const i = L.i, a = Math.abs(L.q), sd = L.q < 0 ? -1 : 1, d = Math.max(a, Math.hypot(x - X[i], z - Z[i])), e = T.rail(i, sd), near = Y[i] - Math.max(-9, Math.min(9, L.q)) * BANK[i] - (d < HALF + KERB - 0.4 ? 0.35 : 0.05) - 0.012 * Math.max(0, a - 9), v = wash(x, z); let y = near;
    if (d > e + 1) { let w = 0, h = 0; for (let k = 0; k < M; k++) { const p = PX[k] - x, q = PZ[k] - z, g = p * p + q * q + 60; if (g > 40000) continue; const u = 1 / (g * g); w += u; h += u * PY[k]; }
      const b = land(x, z), far = smooth(e + 2, e + 105, d), mix = w ? (h / w) * (1 - far) + b * far : b, g = gorge(T, i); y = near + (mix - near) * smooth(e + 1, e + 14, d); if (g > 0) { let f = 1; if (d - e > 14) { let o = 1e9; for (const k of OUT) o = Math.min(o, (PX[k] - x) ** 2 + (PZ[k] - z) ** 2); f = 1 - smooth(14, 45, d - e) * (1 - smooth(0, 70, Math.sqrt(o) - d)); }   // zur Nachbarstrecke hin auslaufen, sonst reißt der Hang an der Mittellinie
        y += f * g * high(i, sd) * smooth(4, 12, d - e) * (1 - smooth(58, 150, d - e)); } }
    return v > 0 ? y + (BED + 0.8 * noise(x * 0.12, z * 0.12) - y) * v : y;
  };
}
