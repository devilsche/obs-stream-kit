/* Race – Strecke „Coast“: Küstenstraße in der Abendsonne. Hafen mit Promenade, schnelle Küstengerade, Serpentinen, Tunnel, Kuppe mit Meerblick, Abfahrt.
 * Das Meer liegt auf Höhe 0 und links der Zielgeraden (+x). Landseite: Hang, der mit den Fahrbahnhöhen verrechnet wird (zwischen zwei Kehren kein Sprung). */
import { HALF, KERB, noise, smooth } from '../track.js';
// Der Tunnel ist ein Stück Kreis: so genügt den Shadern eine einzige Abstandsrechnung
export const TUBE = { x: 210, z: 770, r: 600, a0: Math.PI * 1.0 - 0.205, a1: Math.PI * 1.0 + 0.215 };
const arc = [0, 1, 2, 3, 4, 5].map((k) => { const a = TUBE.a0 + (TUBE.a1 - TUBE.a0) * k / 5; return [TUBE.x + Math.cos(a) * TUBE.r, TUBE.z + Math.sin(a) * TUBE.r, 58.5 + k * 1.1]; });
export const shoreX = (z) => {   // Uferlinie: im Hafen gerade Kaimauer, draußen Buchten und Nasen
  const h = smooth(-420, -360, z) * (1 - smooth(330, 400, z)), k = smooth(330, 520, z) * (1 - smooth(860, 1010, z));
  return 27 * h + (1 - h) * (34 + 46 * k + 26 * (noise(z * 0.011 + 3, 5) - 0.5) + 13 * (noise(z * 0.035, 9) - 0.5) + 60 * smooth(950, 1150, z) - 40 * smooth(-620, -900, z));
};
export default {
  id: 'coast', name: 'Coast circuit', short: 'Coast', about: 'Seaside road, evening sun', over: [356, 3751],   // over = Schilderbrücken: darunter landet keine Kiste (zone.js)
  pts: [
    [0, 0, 2.6], [0, 150, 2.6], [0, 300, 2.7], [4, 380, 3.1], [30, 456, 4.2], [64, 532, 5.8], [76, 612, 7.4], [52, 688, 9.2], [26, 752, 11], [28, 818, 13],
    [16, 880, 15], [-20, 932, 17.4], [-72, 946, 19.8], [-112, 914, 22.2], [-122, 850, 25], [-120, 780, 29], [-118, 706, 33],
    [-138, 650, 36], [-184, 634, 38.5], [-226, 662, 41], [-238, 730, 44.5], [-232, 800, 48.5], [-236, 872, 52], [-258, 932, 54.5], [-304, 958, 56.5], [-350, 938, 57.8],
    ...arc, [-352, 590, 65.6], [-318, 540, 66], [-262, 506, 64.5], [-206, 462, 60], [-180, 392, 54], [-196, 316, 47.5], [-226, 250, 41], [-206, 180, 35], [-150, 140, 30], [-118, 82, 25.5], [-136, 14, 21],
    [-186, -40, 16.8], [-208, -112, 13], [-206, -186, 10.4], [-166, -236, 8.6], [-116, -262, 7.2], [-92, -316, 6], [-116, -374, 5], [-140, -438, 4], [-124, -512, 3.2], [-76, -556, 2.8], [-26, -540, 2.6], [-3, -480, 2.6], [0, -400, 2.6], [0, -300, 2.6], [0, -150, 2.6]
  ],
  tube: TUBE,
  // Schmaler als im Wald: am Hafen und am Fels steht die Mauer nah, in den Kehren bleibt Auslauf
  edge: (T, i, side, k) => (T.under(i - 6) || T.under(i + 6) ? HALF + KERB + 1.5 : HALF + KERB + (i < T.N * 0.09 || i > T.N * 0.9 ? 3 : 3.4 + 9.5 * smooth(0.005, 0.017, k))),
  // Mauern statt Leitplanken: Küstengerade zur See hin, Außenseiten der Kehren, Kuppe
  wall: (T, i, side) => (T.under(i) ? 2 : WALLS.some(([a, b, sd]) => sd === side && i * T.ds >= a && i * T.ds < b) ? 1 : 0),
  ground, stand: 1,
  sea: (x, z) => 1 / (1 + Math.max(0, shoreX(z) - x) / 45)      // Meeresrauschen: 1 am Ufer
};
const WALLS = [[392, 900, -1], [1236, 1470, 1], [2140, 2420, 1], [3190, 3330, 1]];

// Landschaft ohne Straße: d = Abstand vom Ufer landeinwärts
export function base(x, z) {
  const d = shoreX(z) - x, port = smooth(-430, -370, z) * (1 - smooth(340, 420, z)), n = noise(x * 0.006 + 7, z * 0.006 + 3), m = noise(x * 0.021, z * 0.021), f = noise(x * 0.07, z * 0.07);
  if (d < 0) return Math.max(-16, -1.2 - (0.22 + 1.6 * port) * -d + 2.2 * (m - 0.5) * (1 - port));
  const rg = 1 - Math.abs(noise(x * 0.0021 + 11, z * 0.0021 + 5) * 2 - 1), cliff = (1 - port) * (1.2 + 4.6 * noise(z * 0.014, 2)) * smooth(0, 9, d);
  return Math.max(6 * smooth(0, 6, d) - 4.6, 2.2 * smooth(0, 3, d) - 1.2 * (1 - smooth(0, 3, d)) + cliff + 58 * smooth(24 + 40 * port, 440, d) * (0.72 + 0.56 * n) + 9 * (m - 0.5) * smooth(20, 120, d) + 1.5 * (f - 0.5) + 210 * smooth(430, 1250, d) * (0.3 + 0.7 * rg * rg));
}
function ground(T) {
  const { N, X, Y, Z, BANK } = T, M = Math.floor(N / 4), PX = new Float64Array(M), PY = new Float64Array(M), PZ = new Float64Array(M), L = {};
  for (let k = 0; k < M; k++) { PX[k] = X[k * 4]; PY[k] = Y[k * 4]; PZ[k] = Z[k * 4]; }
  return function (x, z) {
    T.locate(x, z, -1, L); const i = L.i, a = Math.abs(L.q), sd = L.q < 0 ? -1 : 1, d = Math.max(a, Math.hypot(x - X[i], z - Z[i])), e = T.rail(i, sd), near = Y[i] - Math.max(-9, Math.min(9, L.q)) * BANK[i] - (d < HALF + KERB - 0.4 ? 0.35 : 0.05) - 0.012 * Math.max(0, a - 9);
    const tn = T.tunnel ? Math.min(i - T.tunnel.a, T.tunnel.b - i) * T.ds : -99, roof = tn > 0 ? smooth(1, 12, tn) * (1 - smooth(18, 66, d)) : 0; if (d <= e + 1 && !roof) return near;
    // Höhen aller Straßenstücke in der Nähe, nach Abstand gewichtet: so entsteht zwischen zwei Kehren ein durchgehender Hang
    let w = 0, h = 0; for (let k = 0; k < M; k++) { const p = PX[k] - x, q = PZ[k] - z, g = p * p + q * q + 60; if (g > 40000) continue; const v = 1 / (g * g); w += v; h += v * PY[k]; }
    const b = base(x, z), far = smooth(e + 2, b < 0 ? e + 16 : e + 78, d), mix = w ? (h / w) * (1 - far) + b * far : b; let y = near + (mix - near) * smooth(e + 1, e + 12, d);
    if (roof) y += (Math.max(b, Y[i] + 12 + 5 * noise(x * 0.05, z * 0.05)) - y) * roof; return y;
  };
}
