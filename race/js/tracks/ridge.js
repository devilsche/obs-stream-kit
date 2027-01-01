/* Race – Strecke „Ridge pass“: Schotterstraße über einen Bergrücken. Start im Tal am See, Kehren am Hang hinauf, Grat mit freiem Blick, Tunnel durch den Felssporn,
 * Holzbrücke über eine Klamm, Kehren hinunter und in weitem Bogen zurück zum See. Verlauf, Orte und Namen sind frei erfunden.
 * DIRT = Schotterabschnitte in Metern ab Start [von, bis]; Asphalt liegt nur im Tal, auf dem Grat (Kuppe), im Tunnel und an der Brücke. */
import { HALF, KERB, hash, noise, smooth } from '../track.js';
export const TUBE = { x: -170, z: -262, r: 170, a0: Math.PI + 0.16, a1: Math.PI + 1.16 };      // der Tunnel ist ein Stück Kreis (Licht-Bausteine)
const arc = [0, 1, 2, 3, 4, 5, 6].map((k) => { const a = Math.PI + 0.04 + 1.24 * k / 6; return [TUBE.x + Math.cos(a) * TUBE.r, TUBE.z + Math.sin(a) * TUBE.r, 103.6 - k * 1.7]; });
export const LAKE = 5.2;                                                                          // Wasserspiegel
const inside = (s, [a, b], e = 30) => smooth(a - e, a, s) * (1 - smooth(b, b + e, s));
const PTS = [
  [0, 0, 10], [0, 130, 10], [0, 260, 11], [-6, 340, 13.4], [-34, 408, 17], [-88, 436, 21.4], [-142, 408, 26], [-164, 344, 30.8], [-166, 268, 36], [-166, 196, 41],
  [-176, 144, 44.4], [-202, 120, 46.6], [-230, 142, 48.8], [-236, 196, 52.4], [-234, 268, 57.4], [-238, 340, 62.4], [-240, 402, 66.6], [-252, 448, 69.6], [-280, 468, 71.6], [-308, 446, 73.8],
  [-314, 392, 77.6], [-312, 312, 83], [-322, 226, 88.6], [-346, 146, 93.6], [-358, 62, 98], [-342, -20, 101], [-330, -98, 103], [-337, -178, 104], ...arc,
  [-66, -466, 89], [-28, -494, 87], [-12, -540, 84], [-12, -604, 79.4], [-20, -676, 73.4], [-18, -744, 68], [-6, -794, 64.2], [22, -816, 62], [50, -792, 59.8], [56, -738, 56], [50, -668, 50.6], [52, -604, 45.6],
  [64, -558, 42], [92, -540, 39.8], [120, -562, 37.4], [126, -616, 33.4], [122, -690, 28.4], [130, -768, 23.6], [160, -838, 19.6], [216, -872, 16.8], [276, -850, 14.8], [306, -790, 13.4], [296, -716, 12.4],
  [252, -650, 11.6], [196, -590, 11], [146, -526, 10.6], [98, -458, 10.3], [48, -396, 10.1], [14, -326, 10], [1, -240, 10], [0, -120, 10]
];
export const DIRT = [[300, 1590], [1800, 1994], [2326, 4010]], GORGE = 2262;      // GORGE = Mitte der Holzbrücke
export const loose = (s) => Math.max(...DIRT.map(([a, b]) => smooth(a - 6, a + 6, s) * (1 - smooth(b - 6, b + 6, s))));
// Mitte der ausgefahrenen Spuren (gleiche Formel im Shader, ridge-world.js)
export const lane = (s) => 0.9 * Math.sin(s * 0.021) + 0.5 * Math.sin(s * 0.0537 + 1);
const FLAT = [[810, 900], [1190, 1240], [2650, 2800], [3010, 3100], [3430, 3530]];      // Bremszonen der schnellsten Kehren sind glatter gewalzt, sonst springen starke Autos geradeaus
/** Relief der Schotterfahrbahn in Metern: lange und kurze Wellen, eingefahrene Spuren, Schlaglöcher (die tiefen stehen voll Wasser), Wall aus losem Kies am Rand */
export function relief(s, q) {
  const a = Math.abs(q), sd = q < 0 ? 1 : 2, r = (Math.abs(q - lane(s)) - 0.82) / 0.42;
  let h = 0.095 * (noise(s * 0.10, q * 0.14 + 9) - 0.5) + 0.034 * (noise(s * 0.31, q * 0.36 + 30) - 0.5) - 0.022 * Math.exp(-r * r); h += 0.10 * smooth(4.9, 6.2, a) * (1 - smooth(6.6, 7.5, a)) * (0.25 + 1.1 * noise(s * 0.13, sd * 11));
  const ci = Math.floor(s / 6.5), cj = Math.floor((q + 6.5) / 2.6); for (let i = ci - 1; i <= ci + 1; i++) for (let j = Math.max(0, cj - 1); j <= Math.min(4, cj + 1); j++) {
    const p = noise(i, j + 50), area = noise(i * 0.09 + 5, 71); if (p > 0.27 + 0.48 * area) continue; const wet = noise(i, j + 90) < 0.42 * smooth(0.42, 0.62, noise(i * 0.045 + 2, 33)), z = noise(i, j + 130), x = (s - (i + 0.25 + 0.5 * noise(i, j + 170)) * 6.5) / ((wet ? 1.5 : 0.9) + 0.8 * z), y = (q + 6.5 - (j + 0.25 + 0.5 * noise(i, j + 210)) * 2.6) / ((wet ? 0.85 : 0.6) + 0.4 * z), d = x * x + y * y;
    if (d < 2.2) h -= (wet ? 0.076 : 0.034 + 0.030 * z) * (1 - smooth(0.15, 1, d)) - 0.010 * Math.exp(-(((d - 1.35) / 0.4) ** 2)); }
  return h * (1 - smooth(6.9, 7.6, a)) * (1 - 0.7 * Math.max(...FLAT.map((f) => inside(s, f, 30))));
}
/* Felsanschnitte an der Bergseite: [von, bis, Seite, Höhe]; + = rechts */
export const CUTS = [[560, 760, -1, 11], [890, 1090, 1, 13], [1270, 1440, -1, 10], [1650, 1780, 1, 8], [1890, 2010, -1, 13], [2520, 2680, -1, 10], [2810, 2960, 1, 11], [3130, 3290, -1, 9]];
export const cut = (T, i, sd) => { const s = i * T.ds; let m = 0; for (const [a, b, d, h] of CUTS) if (d === sd) m = Math.max(m, inside(s, [a, b], 34) * h * (0.72 + 0.56 * noise(i * 0.05, sd * 3 + 5))); return m; };
export default {
  id: 'ridge', name: 'Ridge pass', short: 'Ridge', about: 'Gravel mountain road, hairpins and long drops', pts: PTS, tube: TUBE,
  dirt: (T, i) => loose(i * T.ds), relief,
  // Matsch: immer auf der Seite gegenüber der Ideallinie, vorbei kommt man also überall
  patches: { kind: 6, list: [[640, -3.4, 13, 2.5], [962, -3.3, 12, 2.4], [1066, 3.2, 15, 2.6], [1424, 3.1, 16, 2.7], [2478, 3, 14, 2.5], [3004, 3.2, 13, 2.6], [3254, -3, 17, 2.7], [3644, -2.9, 15, 2.6], [3866, 3.1, 18, 2.7]] },
  // Bergstraße: Schienen und Mauern stehen nah, nur in den Kehren und im Tal ist etwas Auslauf
  edge: (T, i, side, k) => { const s = i * T.ds; if (T.under(i - 6) || T.under(i + 6)) return HALF + KERB + 1.5; if (Math.abs(s - GORGE) < 46) return HALF + KERB + 0.9; const low = Math.max(1 - smooth(260, 420, s), smooth(T.length - 900, T.length - 700, s)); return HALF + KERB + 1.9 + 3.2 * low + (4.5 + 4 * low) * smooth(0.006, 0.02, k); },
  wall: (T, i, sd) => (T.under(i) ? 2 : barrier(T, i, sd) === 'rail' ? 0 : 1),
  solid: (T, i, sd) => ({ rail: 'rail', timber: 'wood', logs: 'wood', rock: 'stone', stone: 'stone' })[barrier(T, i, sd)],
  ground, stand: 1, wild: 1, tyres: 0.03, pace: [1.120, 1.077], eager: 0.035, dust: [0.60, 0.55, 0.47],
  lift: [[1700, 24, 1.5], [3560, 26, 1.1]],     // Kuppen: hier heben die Autos kurz ab
  calm: [[660, 720], [1640, 1770], [2010, 2480], [2860, 2920], [3500, 3620]]    // Felsbögen, Kuppen, Tunnel, Brücke: hier fällt nichts auf die Straße (zone.js)
};
/** Was am Rand steht: rail = Leitplanke, timber = Brückengeländer, rock = Felsfuß, stone = Bruchsteinmauer (Außenseite der Kehren und Grat), logs = Holzgeländer */
export function barrier(T, i, sd) {
  i = ((i % T.N) + T.N) % T.N; const s = i * T.ds; if (Math.abs(s - GORGE) < 40) return 'timber'; if (T.under(i)) return 'rock'; if (s < 330 || s > T.length - 420) return 'rail'; if (cut(T, i, sd) > 2.5) return 'rock';
  let m = 0; for (let k = -10; k <= 10; k += 5) m = Math.max(m, -T.K[(i + k + T.N) % T.N] * sd); return m > 0.017 || (s > 1500 && s < 2020 && Math.floor(s / 60) % 3) ? 'stone' : 'logs';
}

/* Landschaft ohne Straße: See im Osten, nach Westen der Berghang bis zum Grat, dahinter fällt es ab; ringsum hohe Berge */
export const lake = (x, z) => { const a = (x - 225 - 24 * Math.sin(z * 0.012)) / 175, b = (z + 60) / 400; return 1 - Math.hypot(a, b) + 0.16 * (noise(x * 0.012, z * 0.012 + 7) - 0.5); };      // > 0 = Wasser
// Erosion: Rinnen und Grate in Fallrichtung (gx, gz = Neigung), drei Größen; die feineren rechnet ridge-relief.js nach demselben Muster weiter
function carve(x, z, gx, gz) {
  let h = 0, dx = 0, dz = 0, am = 24, fr = 1 / 270; for (let n = 0; n < 3; n++) {
    const tx = gx + dx * 0.9, tz = gz + dz * 0.9, l = 1.35 / (Math.hypot(tx, tz) + 0.3), ax = -tz * l, az = tx * l, px = x * fr, pz = z * fr, i = Math.floor(px), j = Math.floor(pz); let s = 0, t = 0, w = 0;
    for (let b = -1; b <= 2; b++) for (let a = -1; a <= 2; a++) { const u = px - i - a - 0.5 * (hash(i + a, j + b) - 0.5), v = pz - j - b - 0.5 * (hash(i + a + 57, j + b + 57) - 0.5), k = Math.exp(-2 * (u * u + v * v)), m = (u * ax + v * az) * 6.2831853; s += Math.cos(m) * k; t -= Math.sin(m) * k; w += k; }
    h += s / w * am; const c = t / w * am * fr * 1.0; dx += c * ax; dz += c * az; am *= 0.5; fr *= 1.95; }
  return h;
}
export function base(B) {
  const [x0, z0, x1, z1] = B, out = (x, z) => Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0)), form = (x, z) => {
    const o = Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0)), n = noise(x * 0.006 + 7, z * 0.006 + 3), m = noise(x * 0.021, z * 0.021), f = noise(x * 0.07, z * 0.07), g = 1 - Math.abs(noise(x * 0.0023 + 11, z * 0.0023 + 5) * 2 - 1), g2 = 1 - Math.abs(noise(x * 0.0071 + 3, z * 0.0071 + 8) * 2 - 1);
    const south = smooth(-330, -560, z), up = smooth(40 + 90 * south, -330 + 270 * south, x), over = smooth(-372, -600, x + 40 * (n - 0.5) + 330 * -south * 0.2);
    let y = 10 + 92 * up * (0.86 + 0.28 * n) - 74 * over + 9 * (m - 0.5) * (0.3 + up) + 1.8 * (f - 0.5);
    y += smooth(60, 760, o) * (70 + 330 * g * g + 95 * g2 * g2 * g + 20 * (m - 0.5)) + smooth(500, 1250, o) * 190 * g;
    const w = lake(x, z); return w > -0.25 ? y + (LAKE - 9 * smooth(0, 0.3, w) + 2.6 * smooth(0, -0.12, w) - y) * smooth(-0.25, -0.03, w) : y;
  };
  return (x, z) => { const y = form(x, z), k = smooth(110, 420, out(x, z)); if (k <= 0) return y; const e = 14, gx = (form(x + e, z) - y) / e, gz = (form(x, z + e) - y) / e; return y + carve(x, z, gx, gz) * k * smooth(0.12, 0.7, Math.hypot(gx, gz)); };
}
// Klamm unter der Holzbrücke: quer zur Straße, läuft nach beiden Seiten aus
// Oben endet sie an einer Felsstufe, über die der Bach stürzt: lip = Kante, foot = Aufschlag (Meter quer zur Straße, − = links), u(v) = Bachmitte
export const fall = { lip: -78, foot: -66, u: (v) => -9 * (noise(v * 0.03, 4) - 0.5) * smooth(8, 40, Math.abs(v)) };
export function gorge(T) {
  const i = Math.round(GORGE / T.ds), X = T.X[i], Z = T.Z[i], a = T.TX[i], b = T.TZ[i], Y = T.Y[i];
  return (x, z) => { const p = x - X, q = z - Z, u = p * a + q * b, v = -p * b + q * a, c = u + 9 * (noise(v * 0.03, 4) - 0.5) * smooth(8, 40, Math.abs(v)), w = (1 - smooth(9, 27 + 5 * noise(v * 0.06, 9), Math.abs(c))) * (v < 0 ? 1 - smooth(-fall.foot + 2, -fall.lip, -v) : 1 - smooth(70, 165, v)); return { w, y: Y - 27 - 0.05 * v + 2.4 * noise(x * 0.11, z * 0.11), v }; };
}
function ground(T) {
  const { N, X, Y, Z, BANK } = T, M = Math.floor(N / 4), PX = new Float64Array(M), PY = new Float64Array(M), PZ = new Float64Array(M), L = {}; let land = null, gg = null;
  for (let k = 0; k < M; k++) { PX[k] = X[k * 4]; PY[k] = Y[k * 4]; PZ[k] = Z[k * 4]; }
  return function (x, z) {
    land ||= base(T.bounds); gg ||= gorge(T); T.locate(x, z, -1, L); const i = L.i, a = Math.abs(L.q), sd = L.q < 0 ? -1 : 1, d = Math.max(a, Math.hypot(x - X[i], z - Z[i])), e = T.rail(i, sd), near = Y[i] - Math.max(-9, Math.min(9, L.q)) * BANK[i] - (d < HALF + KERB - 0.4 ? 0.35 : 0.05) - 0.012 * Math.max(0, a - 9);
    const tn = T.tunnel ? Math.min(i - T.tunnel.a, T.tunnel.b - i) * T.ds : -99, roof = tn > 0 ? smooth(1, 12, tn) * (1 - smooth(24, 70, d)) : 0; let y = near;
    if (d > e + 1 || roof) {
      // Höhen aller Straßenstücke in der Nähe, nach Abstand gewichtet: so entsteht zwischen zwei Kehren ein durchgehender Hang
      let w = 0, h = 0; for (let k = 0; k < M; k++) { const p = PX[k] - x, q = PZ[k] - z, g = p * p + q * q + 60; if (g > 40000) continue; const v = 1 / (g * g); w += v; h += v * PY[k]; }
      const b = land(x, z), far = smooth(e + 2, e + 95, d), mix = (w ? (h / w) * (1 - far) + b * far : b) + 5 * (noise(x * 0.045, z * 0.045) - 0.5) * smooth(e + 6, e + 30, d); y = near + (mix - near) * smooth(e + 1, e + 11, d);
      const c = cut(T, i, sd); if (c > 0) y += Math.max(0, Y[i] + c - y) * smooth(3, 8, d - e) * (1 - smooth(13, 27, d - e));
      if (roof) y += (Math.max(b, Y[i] + 13 + 7 * noise(x * 0.05, z * 0.05)) - y) * roof;
    }
    const v = gg(x, z); return v.w > 0 ? y + (Math.min(y, v.y) - y) * v.w : y;
  };
}
