/* Race – die Waffen der Autos („Have a nice day“): Bauteile und Liste, welches Auto welche Waffe trägt. Alle schießen gleich, nur das Aussehen ist verschieden.
 *   GUNS[auto] = [Waffe, { paint, k, x, z }]   paint = Lack (gun-model.js, MATS), k = Größe, x = Platz quer (+ = Beifahrerseite, 0 = Mitte), on = 'hood' | 'roof', plus = Motoraufbau, bare = Motoraufbau nur ohne Waffen, rockets = Platz der Raketenrohre
 *   unit(name, paint, fern) → { fix, mov, load } Netze einer Waffe, einmal gebaut; mov dreht sich (spin) oder federt zurück, load = geladene Raketen
 * Maße in Metern, Rohr nach +z, Beifahrerseite +x, Ursprung = Unterkante des Rahmens. Wo sie sitzt und wie lang die Stützen werden, rechnet gun-seat.js. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { kit, lathe, can, pipe, plate, rect, block, hex, hose, lobes, coarse, gunModel, FEED, Y } from './gun-model.js';
const { PI, sin, cos, floor, sign } = Math, HP = PI / 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
const poly = (p, m = 1) => { const s = new THREE.Shape(); p.forEach(([x, y], i) => (i ? s.lineTo(x * m, y) : s.moveTo(x * m, y))); return s; };

/* ---------- Baugruppen ---------- */
// Lochmantel: gelochtes Blech, zum Rohr gebogen
function jacket(r, L, far) {
  if (far) return pipe(r + 0.002, r - 0.002, 0, L); const s = new THREE.Shape(), w = 2 * PI * r, n = 8, m = floor(L / 0.042); s.moveTo(0, 0); for (let i = 1; i <= 24; i++) s.lineTo(w * i / 24, 0); for (let i = 24; i >= 0; i--) s.lineTo(w * i / 24, L);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const o = new THREE.Path(); o.absellipse((i + (j % 2 ? 0.28 : 0.72)) * w / n, (j + 0.5) * L / m, w / n * 0.24, 0.013, 0, 2 * PI, true); s.holes.push(o); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.0025, bevelEnabled: false, curveSegments: 4 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / r, q = r + p.getZ(i); p.setXYZ(i, cos(a) * q, sin(a) * q, p.getY(i)); } return g;
}
// Gehäuse eines Maschinengewehrs, Laufachse bei (x, y), hinten bei z; s = Seite des Ladehebels, e = Seite des Hülsenauswurfs, f = [Seite, z] der Gurtöffnung
function receiver({ add: A }, x, y, z, k = 1, s = 1, e = 1, f = [-e, z + 0.19 * k]) {
  const q = z + 0.195 * k; A('steel', block(0.004, 0.04 * k, 0.084 * k, 0.005), [x + e * 0.035 * k, y + 0.014 * k, q]); A('rubber', block(0.004, 0.027 * k, 0.068 * k, 0.004), [x + e * 0.0365 * k, y + 0.014 * k, q]); A('steel', block(0.003, 0.03 * k, 0.07 * k, 0.003), [x + e * 0.045 * k, y - 0.004 * k, q], [0, 0, -e * 0.7]);
  const m = (w, h, d, a, b, c, t = 'steel') => A(t, block(w * k, h * k, d, 0.002), [x + f[0] * a * k, y + b * k, f[1] + c]); m(0.004, 0.03, 0.094, 0.0355, 0.025, 0, 'rubber'); m(0.026, 0.006, 0.106, 0.046, 0.043, 0); m(0.03, 0.006, 0.106, 0.048, 0.01, 0); for (const c of [-0.05, 0.053]) m(0.022, 0.034, 0.006, 0.044, 0.026, c, 'black');
  const b = (w, h, d, c = 0.005) => block(w * k, h * k, d * k, c * k); A('black', b(0.068, 0.105, 0.38, 0.006), [x, y - 0.012 * k, z + 0.19 * k]); A('steel', b(0.074, 0.012, 0.3, 0.003), [x, y + 0.047 * k, z + 0.17 * k]); A('black', b(0.05, 0.012, 0.2, 0.004), [x, y + 0.058 * k, z + 0.2 * k]);
  for (const d of [0.03, 0.1, 0.24, 0.34]) for (const e of [-1, 1]) for (const u of [0.015, -0.045]) A('zinc', hex(0.0055 * k, 0.006 * k), [x + e * 0.036 * k, y + u * k, z + d * k], [0, 0, -e * HP]);
  A('steel', can(0.007 * k, 0, 0.05 * k, 12), [x + s * 0.034 * k, y + 0.012 * k, z + 0.13 * k], [0, s * HP, 0]); A('rubber', can(0.012 * k, 0.04 * k, 0.066 * k, 14), [x + s * 0.034 * k, y + 0.012 * k, z + 0.13 * k], [0, s * HP, 0]);
  A('black', lathe([[0, -0.05 * k], [0.02 * k, -0.05 * k], [0.026 * k, -0.044 * k], [0.026 * k, 0], [0, 0]], 18), [x, y - 0.012 * k, z]); A('black', b(0.03, 0.05, 0.006, 0.002), [x, y + 0.08 * k, z + 0.05 * k]);
}
// Lauf im Lochmantel ab z (vorn am Gehäuse), L = Länge des Mantels; federt beim Schuss
function barrel({ add: A }, x, y, z, L, k, far) {
  const r = 0.031 * k; A('black', lathe([[0, -0.02], [0.03 * k, -0.02], [0.04 * k, 0], [0.042 * k, 0.003], [0.042 * k, 0.03 * k], [0.036 * k, 0.036 * k], [0, 0.036 * k]], 26), [x, y, z]); A('steel', jacket(r, L, far), [x, y, z + 0.03 * k]); for (const q of [L * 0.5, L]) A('black', pipe(0.036 * k, 0.027 * k, q - 0.008, q + 0.012, 24), [x, y, z + 0.03 * k]);
  A('steel', can(0.0155 * k, 0, L + 0.06 * k, 16), [x, y, z]); A('steel', lathe([[0.0155 * k, 0], [0.018 * k, 0.01], [0.027 * k, 0.085 * k], [0.027 * k, 0.092 * k], [0.022 * k, 0.092 * k], [0.009 * k, 0.03 * k], [0, 0.03 * k]], 22), [x, y, z + L + 0.05 * k]); A('black', block(0.012, 0.03, 0.016, 0.002), [x, y + 0.045 * k, z + L * 0.98]);
}
const tip = (z, L, k = 1) => z + L + 0.14 * k;   // Mündung zu barrel()
function crate({ add: A }, x, y, z, w = 0.12, h = 0.15, d = 0.25) {
  A('olive', block(w, h, d, 0.008), [x, y + h / 2, z]); A('olive', block(w + 0.012, 0.026, d + 0.012, 0.006), [x, y + h - 0.004, z]); for (const e of [-0.3, 0.3]) A('black', block(w + 0.008, h * 0.8, 0.012, 0.003), [x, y + h * 0.45, z + d * e]);
  A('zinc', block(0.03, 0.04, 0.008, 0.002), [x, y + h - 0.02, z + d / 2 + 0.008]); A('hazard', block(w * 0.7, 0.03, 0.004, 0.0005), [x, y + h * 0.4, z + d / 2 + 0.002]); A('steel', hose([[x, y + h + 0.004, z - 0.05], [x, y + h + 0.03, z - 0.04], [x, y + h + 0.03, z + 0.04], [x, y + h + 0.004, z + 0.05]], 0.004, 16, 7));
}
// Gurt der groben Fassung; aus der Nähe laufen die Patronen einzeln (belts, siehe guns-view.js)
function belt({ add: A }, pts, far) { if (far) A('brass', hose(pts, 0.018, 16, 5)); }
// Unterbau: Kompressor mit Querrippen, Riemen, zwei Riemenscheiben und kurzen Auspuffrohren
function huffer({ add: A }) {
  A('rubber', block(0.4, 0.27, 0.54, 0.04), [0, -0.12, 0]); A('chrome', block(0.25, 0.1, 0.44, 0.02), [0, 0.065, 0]); for (let i = 0; i < 4; i++) for (const e of [-1, 1]) A('chrome', can(0.047, -0.062, 0.062, 26), [e * 0.115, 0.06, -0.165 + i * 0.108], [0, HP, 0]); for (let i = 0; i < 9; i++) A('chrome', block(0.27, 0.075, 0.012, 0.012), [0, 0.13, -0.19 + i * 0.047]);
  A('black', block(0.27, 0.02, 0.43, 0.008), [0, 0.18, 0]); A('chrome', block(0.24, 0.024, 0.4, 0.008), [0, 0.2, 0]); for (const e of [-1, 1]) for (let i = 0; i < 8; i++) A('zinc', hex(0.007, 0.009), [e * 0.124, 0.194, -0.19 + i * 0.054]);
  A('chrome', lathe([[0, 0.2], [0.075, 0.2], [0.082, 0.206], [0.082, 0.225], [0.05, 0.25], [0.04, 0.29], [0, 0.295]], 36), [0.03, 0.1, 0]); for (const [x, y, q] of [[0.03, 0.1, 0.05], [-0.06, -0.01, 0.062]]) { A('steel', lathe([[0, 0.29], [q, 0.29], [q + 0.007, 0.294], [q, 0.3], [q, 0.336], [q + 0.007, 0.342], [q, 0.346], [0.02, 0.346], [0.018, 0.34], [0, 0.34]], 34), [x, y, 0]); for (let i = 0; i < 5; i++) { const a = i * PI * 0.4; A('black', can(0.008, 0.342, 0.3475, 12), [x + cos(a) * q * 0.62, y + sin(a) * q * 0.62, 0]); } } A('chrome', can(0.05, 0.2, 0.295, 24), [-0.06, -0.01, 0]);
  const L = [[-0.06, -0.01, 0.062, PI], [0.03, 0.1, 0.05, 0]], a0 = Math.atan2(0.11, 0.09), out = (d) => L.flatMap(([x, y, q, s]) => Array.from({ length: 11 }, (_, i) => { const a = a0 - HP + s + i / 10 * PI; return [x + cos(a) * (q + d), y + sin(a) * (q + d)]; })), s = poly(out(0.008)); s.holes.push(new THREE.Path(out(0.0005).map(([x, y]) => new THREE.Vector2(x, y)))); A('rubber', new THREE.ExtrudeGeometry(s, { depth: 0.034, bevelEnabled: false }), [0, 0, 0.301]);
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) A('chrome', hose([[e * 0.15, -0.02, -0.17 + i * 0.105], [e * 0.22, 0.01, -0.17 + i * 0.105], [e * 0.27, 0.05, -0.19 + i * 0.105], [e * 0.3, 0.12, -0.23 + i * 0.105]], 0.019, 20, 14));
}
const beam = ({ add: A }, x, y, z, w, h, d, m = 'black') => A(m, block(w, h, d, 0.006), [x, y, z]);
// Mündungen der kurzen Rohre: je Seite vier hintereinander, sie zeigen nach oben, außen und etwas nach hinten [x, y, z, Richtung]
const rows = (x, y, z, d, n = 4) => [-1, 1].flatMap((e) => Array.from({ length: n }, (_, i) => [e * x, y, z + i * d, e * 0.39, 0.78, -0.49]));
const cross = (xs, zs) => xs.flatMap((x) => zs.map((z) => [x, z]));

/* ---------- Waffen ----------
 * legs = Stützen [x, z] · free = [x0, x1, z0, z1, y]: darunter muss Luft sein (Unterkante y) · axis = Lage des bewegten Teils · tips = Mündungen
 * belts = Wege der Patronen von der Kiste ins Gehäuse, je Lauf einer · feed = Größe der Patrone · out = Hülsenauswurf je Lauf [x, y, z, Richtung x, Richtung y, Größe]
 * sink = Kasten, der so tief in die Haube reicht (statt Stützen) · rise = kleinste Höhe über dem Blech · on = wo sie hingehört */
// Wege der Patronen: aus der Kiste hoch, im Bogen durch die Gurtöffnung bis hinter das Gehäuseblech
const TWIN = [[0.25, 0.112, -0.04], [0.25, 0.165, -0.04], [0.218, 0.19, -0.04], [0.178, 0.164, -0.04], [0.15, 0.1455, -0.04], [0.118, 0.144, -0.04]], SOLO = [[-0.155, 0.11, -0.04], [-0.152, 0.165, -0.04], [-0.116, 0.188, -0.04], [-0.076, 0.162, -0.04], [-0.05, 0.1455, -0.04], [-0.018, 0.144, -0.04]];
const WALL = [[-0.21, 0.148, -0.05], [-0.206, 0.205, -0.05], [-0.155, 0.23, -0.05], [-0.092, 0.206, -0.05], [-0.056, 0.189, -0.05], [-0.018, 0.187, -0.05]], SIDE = [[0.135, 0.178, -0.08], [0.158, 0.178, -0.08], [0.172, 0.162, -0.08], [0.184, 0.142, -0.08], [0.2, 0.134, -0.08], [0.222, 0.134, -0.08]];
const drumFeed = (k, y0) => FEED.map(([x, y, z]) => [-x * k, y * k + y0, z * k]);
export const TYPES = {
  // sechs Läufe, Trommel, Drehkranz
  gatling: { spin: 1, axis: [[0, Y + 0.03, 0]], tips: [[0, Y + 0.03, 0.74]], legs: cross([-0.13, 0.13], [-0.17, 0.15]), rise: 0.03, free: [[-0.25, 0.25, -0.24, 0.17, 0], [-0.07, 0.07, 0.1, 0.74, 0.1]], top: 0.36, own: 1, belts: [drumFeed(1, 0.03)], feed: 0.86, out: [[-0.115, Y + 0.035, 0.046, -1, 0.75]],
    fix: (K) => { for (const x of [-0.1, 0.1]) beam(K, x, 0.015, -0.01, 0.034, 0.03, 0.4, 'steel'); for (const z of [-0.17, 0.15]) beam(K, 0, 0.015, z, 0.3, 0.026, 0.036); } },
  // zwei Maschinengewehre nebeneinander, Kisten außen
  twin: { tips: [[-0.1, 0.12, tip(0.15, 0.4)], [0.1, 0.12, tip(0.15, 0.4)]], legs: cross([-0.24, 0.24], [-0.13, 0.12]), rise: 0.03, free: [[-0.33, 0.33, -0.27, 0.17, 0], [-0.15, 0.15, 0.1, 0.69, 0.07]], top: 0.2, belts: [-1, 1].map((e) => TWIN.map(([x, y, z]) => [e * x, y, z])), out: [[-0.06, 0.135, -0.035, 0.12, 1], [0.06, 0.135, -0.035, -0.12, 1]],
    fix: (K, far) => { for (const x of [-0.1, 0.1]) { receiver(K, x, 0.12, -0.23, 1, 0, -sign(x)); belt(K, TWIN.map(([a, b, c]) => [sign(x) * a, b, c]), far); for (const z of [-0.13, 0.12]) K.add('olive', block(0.09, 0.05, 0.05, 0.006), [x, 0.05, z]); crate(K, x * 2.55, 0.028, -0.04, 0.11, 0.1, 0.2); } for (const z of [-0.13, 0.12]) beam(K, 0, 0.016, z, 0.6, 0.032, 0.05); K.add('steel', can(0.012, -0.1, 0.1, 14), [0, 0.12, 0.17], [0, HP, 0]); },
    mov: (K, far) => { for (const x of [-0.1, 0.1]) barrel(K, x, 0.12, 0.15, 0.4, 1, far); } },
  // Hutze, aus der zwei Läufe schauen
  scoop: { sink: 0.24, foot: [-0.2, 0.2, -0.3, 0.3], tips: [[-0.095, 0.075, 0.48], [0.095, 0.075, 0.48]], free: [[-0.14, 0.14, 0.3, 0.48, 0.035]], top: 0.17, rise: 0, out: [[-0.215, 0.055, -0.13, -1, 0.7], [0.215, 0.055, -0.13, 1, 0.7]],
    fix: (K, far) => {
      const { add: A } = K, roofy = [[-0.34, 0.0], [-0.24, 0.085], [-0.09, 0.14], [0.26, 0.15], [0.31, 0.145]], under = roofy.map(([z, y]) => [z, y - 0.016]).reverse(), side = (p) => poly(p, -1);
      A('olive', plate(side([...roofy, [0.31, 0.131], ...under]), 0.4, 0.002), [0, 0, 0], [0, HP, 0]); for (const x of [-0.2, 0.2]) A('olive', plate(side([...roofy, [0.27, -0.24], [-0.34, -0.24]]), 0.014, 0.003), [x, 0, 0], [0, HP, 0]);
      A('black', block(0.39, 0.38, 0.01, 0.004), [0, -0.055, 0.02]); A('hazard', block(0.402, 0.018, 0.01, 0.002), [0, 0.139, 0.314]); for (const x of [-0.095, 0.095]) { A('steel', jacket(0.036, 0.3, far), [x, 0.075, 0.02]); A('black', pipe(0.044, 0.03, 0.3, 0.33, 24), [x, 0.075, 0]); A('black', block(0.03, 0.2, 0.03, 0.004), [x, -0.055, 0.26]); }
      for (const x of [-0.15, 0, 0.15]) for (const z of [-0.04, 0.2]) A('zinc', hex(0.008, 0.008), [x, 0.152 - (0.2 - z) * 0.03, z]); for (const x of [-0.208, 0.208]) for (const z of [-0.2, -0.05, 0.1, 0.25]) A('zinc', hex(0.007, 0.008), [x, 0.05, z], [0, 0, -sign(x) * HP]);
      for (const e of [-1, 1]) { A('steel', block(0.006, 0.05, 0.1, 0.006), [e * 0.208, 0.05, -0.125]); A('rubber', block(0.004, 0.034, 0.08, 0.005), [e * 0.2105, 0.05, -0.125]); }
    },
    mov: (K) => { for (const x of [-0.095, 0.095]) { K.add('steel', can(0.018, 0.02, 0.4, 16), [x, 0.075, 0]); K.add('black', lathe([[0.018, 0], [0.031, 0.004], [0.031, 0.1], [0.027, 0.104], [0.012, 0.104], [0.01, 0.05], [0, 0.05]], 22), [x, 0.075, 0.375]); for (let i = 0; i < 6; i++) { const a = i * PI / 3; K.add('steel', block(0.008, 0.005, 0.06, 0.001), [x + cos(a) * 0.031, 0.075 + sin(a) * 0.031, 0.43], [0, 0, a + HP]); } } } },
  // Kompressor, der durch die Haube ragt; die Läufe kommen aus dem Luftfilter
  blower: { pipes: rows(0.31, 0.155, -0.19, 0.085), spin: 1, sink: 0.24, foot: [-0.18, 0.18, -0.24, 0.26], axis: [[0, 0.255, 0.05]], tips: [[0, 0.255, 0.75]], free: [[-0.33, 0.33, -0.25, 0.2, -0.02], [-0.07, 0.07, 0.2, 0.75, 0.18]], top: 0.34, rise: 0, scale: [[0.92, 0.92, 0.92]], out: [[-0.135, 0.265, -0.02, -1, 0.8]],
    fix: ({ add: A }, far) => {
      A('rubber', block(0.36, 0.27, 0.5, 0.03), [0, -0.115, 0.01]); A('chrome', block(0.26, 0.17, 0.36, 0.03), [0, 0.085, 0]); for (let i = 0; i < 9; i++) A('chrome', block(0.285, 0.13, 0.012, 0.02), [0, 0.085, -0.15 + i * 0.0375]); A('black', block(0.24, 0.02, 0.33, 0.01), [0, 0.175, 0]);
      for (const [x, y, r] of [[0.05, 0.12, 0.062], [-0.02, 0.0, 0.07]]) { A('steel', lathe([[0, 0], [r, 0], [r + 0.006, 0.004], [r, 0.01], [r, 0.05], [r + 0.006, 0.056], [r, 0.06], [0.03, 0.06], [0.026, 0.05], [0, 0.05]], 36), [x, y, 0.2]); A('zinc', hex(0.012, 0.014), [x, y, 0.258], [HP, 0, 0]); }
      const loop = (d) => { const o = [-0.02, 0, 0.07], q = [0.05, 0.12, 0.062], a0 = Math.atan2(q[1], q[0] - o[0]), n = far ? 5 : 20, l = []; for (const [c, a] of [[o, a0 + HP], [q, a0 - HP]]) for (let i = 0; i <= n; i++) { const b = a + i / n * PI; l.push([c[0] + cos(b) * (c[2] + d), c[1] + sin(b) * (c[2] + d)]); } return l; }, s = poly(loop(0.009)); s.holes.push(new THREE.Path(loop(0.001).map(([x, y]) => new THREE.Vector2(x, y)))); A('rubber', new THREE.ExtrudeGeometry(s, { depth: 0.042, bevelEnabled: false }), [0, 0, 0.21]);
      A('olive', block(0.25, 0.14, 0.3, 0.035), [0, 0.258, -0.01]); A('black', block(0.215, 0.105, 0.012, 0.03), [0, 0.258, 0.145]); A('red', block(0.255, 0.012, 0.305, 0.004), [0, 0.19, -0.01]); for (const x of [-0.09, 0.09]) for (const z of [-0.1, 0.08]) A('zinc', hex(0.008, 0.01), [x, 0.331, z]); A('black', pipe(0.075, 0.06, 0.14, 0.17, 30), [0, 0.255, 0]); A('steel', block(0.006, 0.05, 0.09, 0.006), [-0.126, 0.26, -0.02]); A('rubber', block(0.004, 0.034, 0.07, 0.005), [-0.1285, 0.26, -0.02]);
      for (const x of [-1, 1]) for (let i = 0; i < 4; i++) A('chrome', hose([[x * 0.12, 0.03, -0.13 + i * 0.085], [x * 0.2, 0.045, -0.13 + i * 0.085], [x * 0.27, 0.085, -0.15 + i * 0.085], [x * 0.31, 0.155, -0.19 + i * 0.085]], 0.0165, 20, 14));
    } },
  // ein Maschinengewehr mit Kiste daneben (einzeln oder je eins auf den Kotflügeln)
  mg: { tips: [[0, 0.12, tip(0.15, 0.36)]], legs: [[0, -0.15], [0, 0.12], [-0.16, -0.02]], rise: 0.025, free: [[-0.23, 0.06, -0.26, 0.17, 0], [-0.05, 0.05, 0.1, 0.65, 0.07]], top: 0.21, belts: [SOLO], out: [[0.045, 0.137, -0.035, 1, 0.8]],
    fix: (K, far) => { receiver(K, 0, 0.12, -0.23); beam(K, 0, 0.015, -0.02, 0.075, 0.03, 0.38); beam(K, -0.09, 0.012, -0.03, 0.24, 0.022, 0.2); for (const z of [-0.15, 0.1]) K.add('olive', block(0.06, 0.05, 0.05, 0.006), [0, 0.05, z]); crate(K, -0.155, 0.02, -0.04, 0.11, 0.11, 0.21); belt(K, SOLO, far); },
    mov: (K, far) => barrel(K, 0, 0.12, 0.15, 0.36, 1, far) },
  // Drehkranz mit zwei Schilden
  turret: { on: 'roof', spin: 1, axis: [[0, 0.055 + Y * 1.1, 0]], scale: [[1.1, 1.1, 1.1]], tips: [[0, 0.055 + Y * 1.1, 0.81]], legs: cross([-0.36, 0.36], [-0.3, 0.3]), rise: 0.03, free: [[-0.4, 0.4, -0.33, 0.35, 0], [-0.08, 0.08, 0.3, 0.8, 0.15]], top: 0.42, own: 1.1, ownY: 0.055, belts: [drumFeed(1.1, 0.055)], feed: 0.95, out: [[-0.126, 0.06 + Y * 1.1, 0.05, -1, 0.75]],
    fix: ({ add: A }) => {
      for (const z of [-0.3, 0.3]) A('steel', can(0.018, -0.42, 0.42, 16), [0, 0.02, z], [0, HP, 0]); for (const x of [-0.28, 0.28]) A('steel', can(0.018, -0.34, 0.34, 16), [x, 0.02, 0]); A('black', lathe([[0.2, 0], [0.32, 0], [0.325, 0.006], [0.325, 0.022], [0.31, 0.028], [0.2, 0.028]], 60), [0, 0.022, 0], [-HP, 0, 0]); for (let i = 0; i < 16; i++) { const a = i * PI / 8; A('zinc', hex(0.009, 0.01), [cos(a) * 0.285, 0.054, sin(a) * 0.285]); }
      A('olive', block(0.44, 0.02, 0.5, 0.006), [0, 0.05, 0], [0, 0, 0]); for (const e of [-1, 1]) { A('olive', plate(poly([[-0.13, 0], [0.13, 0], [0.13, 0.2], [0.08, 0.3], [-0.13, 0.3]], -e), 0.012, 0.002), [e * 0.24, 0.045, 0.24], [-0.12, e * 0.35, 0]); A('steel', can(0.011, 0, 0.27, 12), [e * 0.24, 0.05, 0.02], [-0.62, 0, 0]); for (const u of [0.05, 0.2]) A('zinc', hex(0.009, 0.01), [e * 0.24, 0.045 + u, 0.252 - u * 0.12], [HP, 0, 0]); }
    } },
  // ein dickes Rohr mit Mündungsbremse
  cannon: { tips: [[0, 0.16, 0.9]], legs: cross([-0.13, 0.13], [-0.15, 0.17]), rise: 0.03, free: [[-0.17, 0.28, -0.25, 0.22, 0], [-0.07, 0.07, 0.2, 0.9, 0.03]], top: 0.27, out: [[-0.1, 0.2, -0.06, -1, 0.9, 1.7]],
    fix: ({ add: A }) => {
      const y = 0.16; A('olive', block(0.17, 0.17, 0.34, 0.02), [0, y, 0]); A('black', block(0.12, 0.12, 0.06, 0.012), [0, y, -0.19]); A('steel', block(0.18, 0.05, 0.1, 0.006), [0, y + 0.02, -0.06]); A('olive', lathe([[0, 0], [0.075, 0], [0.078, 0.004], [0.078, 0.05], [0.062, 0.07], [0.062, 0.2], [0.05, 0.22], [0, 0.22]], 36), [0, y, 0.17]); A('hazard', pipe(0.0635, 0.061, 0.29, 0.33, 36, 0.0003), [0, y, 0]);
      for (const x of [-0.045, 0.045]) { A('steel', can(0.014, 0.1, 0.52, 16), [x, y - 0.1, 0]); A('black', can(0.024, 0, 0.34, 20), [x, y - 0.1, 0]); } A('black', block(0.13, 0.13, 0.03, 0.008), [0, y - 0.06, 0.5]);
      for (const e of [-1, 1]) { A('olive', plate(poly([[-0.16, -0.14], [0.16, -0.14], [0.05, 0.04], [-0.05, 0.04]]), 0.016, 0.002, [[0, -0.06, 0.03]]), [e * 0.1, y, 0.02], [0, HP, 0]); A('steel', can(0.026, -0.01, 0.012, 24), [e * 0.11, y, 0.02], [0, HP, 0]); } beam({ add: A }, 0, 0.012, 0.02, 0.34, 0.024, 0.4);
      A('olive', lathe([[0, -0.09], [0.085, -0.09], [0.09, -0.085], [0.09, 0.085], [0.085, 0.09], [0, 0.09]], 36), [0.19, y + 0.01, -0.02]); A('hazard', pipe(0.0915, 0.089, -0.035, -0.005, 36, 0.0003), [0.19, y + 0.01, 0]); A('black', block(0.08, 0.06, 0.12, 0.008), [0.11, y + 0.04, -0.02]);
    },
    mov: ({ add: A }) => { A('steel', lathe([[0, -0.06], [0.046, -0.06], [0.038, 0.2], [0.034, 0.36], [0, 0.36]], 28), [0, 0.16, 0.37]); A('black', lathe([[0.034, -0.01], [0.05, 0], [0.054, 0.01], [0.054, 0.17], [0.048, 0.18], [0.026, 0.18], [0.022, 0.1], [0, 0.1]], 30), [0, 0.16, 0.71]); for (const d of [0.04, 0.09, 0.14]) A('steel', pipe(0.063, 0.05, 0.71 + d - 0.012, 0.71 + d + 0.012, 30), [0, 0.16, 0]); } },
  // Maschinengewehr hinter einem dreiteiligen Schild
  shield: { tips: [[0, 0.16, tip(0.2, 0.42, 1.1)]], legs: cross([-0.24, 0.13], [-0.13, 0.13]), rise: 0.03, free: [[-0.3, 0.19, -0.26, 0.2, 0], [-0.4, 0.4, 0.13, 0.3, -0.01], [-0.05, 0.05, 0.2, 0.77, 0.1]], top: 0.36, belts: [WALL], feed: 1.08, out: [[0.05, 0.178, -0.005, 1, 0.9]],
    fix: (K, far) => {
      const { add: A } = K; receiver(K, 0, 0.16, -0.22, 1.1, 1, 1, [-1, -0.045]); crate(K, -0.215, 0.026, -0.04, 0.12, 0.14, 0.24); belt(K, WALL, far); beam(K, -0.055, 0.013, 0, 0.47, 0.026, 0.34); A('olive', block(0.05, 0.1, 0.1, 0.008), [0, 0.07, 0.02]);
      const P = (p, at, rot, h) => A('olive', plate(poly(p), 0.014, 0.003, h), at, rot); P([[-0.17, -0.16], [0.17, -0.16], [0.17, 0.13], [0.12, 0.2], [-0.12, 0.2], [-0.17, 0.13]], [0, 0.16, 0.24], [-0.28, 0, 0], [[0, 0, 0.047], [0.085, 0.11, 0.02]]); for (const e of [-1, 1]) P([[-0.13, -0.16], [0.13, -0.16], [0.13, e > 0 ? 0.05 : 0.13], [-0.13, e > 0 ? 0.13 : 0.05]], [e * 0.28, 0.16, 0.185], [-0.28, e * 0.5, 0]);
      for (const x of [-0.14, 0.14]) { for (const u of [-0.12, 0.1]) A('zinc', hex(0.009, 0.01), [x, 0.16 + u, 0.25 - u * 0.28], [HP - 0.28, 0, 0]); A('steel', can(0.012, 0, 0.25, 14), [x, 0.02, 0.02], [-0.45, 0, 0]); } A('hazard', block(0.33, 0.025, 0.006, 0.001), [0, 0.04, 0.283], [-0.28, 0, 0]);
    },
    mov: (K, far) => barrel(K, 0, 0.16, 0.2, 0.42, 1.1, far) },
  // Raketenkasten, daneben ein Maschinengewehr; der Kasten steht nur da, solange Raketen drin sind
  box: { tips: [[0.23, 0.11, tip(0.1, 0.32, 0.95)]], legs: [...cross([-0.15, 0.13], [-0.17, 0.17]), [0.25, -0.05]], rise: 0.03, free: [[-0.17, 0.3, -0.31, 0.31, 0], [0.19, 0.28, 0.1, 0.55, 0.06]], top: 0.36, loads: 1, belts: [SIDE], feed: 0.95, out: [[0.275, 0.127, -0.07, 1, 0.8]],
    fix: (K, far) => {
      const { add: A } = K;
      beam(K, 0, 0.015, 0, 0.36, 0.03, 0.44); beam(K, 0.22, 0.015, -0.03, 0.18, 0.024, 0.24); receiver(K, 0.23, 0.11, -0.26, 0.95); belt(K, SIDE, far); A('olive', block(0.05, 0.06, 0.1, 0.006), [0.23, 0.05, -0.04]);
    },
    mov: (K, far) => barrel(K, 0.23, 0.11, 0.1, 0.32, 0.95, far),
    load: (K) => {   // der ganze Kasten: er erscheint erst mit eingesammelten Raketen
      const { add: A } = K, y = 0.185, r = 0.062, H = [[-0.07, -0.07], [0.07, -0.07], [-0.07, 0.07], [0.07, 0.07]]; for (const [x, u] of H) { A('black', pipe(r, 0.054, -0.3, 0.3, 32), [x, y + u, 0]); A('black', can(0.054, -0.02, 0, 24), [x, y + u, -0.1]); }
      for (const [z, m, d] of [[-0.27, 'black', 0.05], [0, 'olive', 0.44], [0.27, 'black', 0.05]]) A(m, plate(rect(0.31, 0.31, 0.03), d, 0.003, H.map(([x, u]) => [x, u, 0.064])), [0, y, z]); A('hazard', block(0.312, 0.03, 0.06, 0.002), [0, y - 0.1, 0.1]); for (const e of [-1, 1]) for (const u of [-0.1, 0.1]) for (const d of [-0.18, 0.18]) A('zinc', hex(0.008, 0.009), [e * 0.157, y + u, d], [0, 0, -e * HP]);
      A('rubber', block(0.004, 0.05, 0.1, 0.004), [0.1555, 0.175, -0.08]); A('black', block(0.07, 0.04, 0.09, 0.006), [0, y + 0.172, 0.02]); A('red', can(0.014, 0.06, 0.07, 20), [0, y + 0.172, 0]);
      for (const [x, u] of cross([-0.07, 0.07], [-0.07, 0.07])) A('red', lathe([[0, 0], [0.045, 0], [0.045, 0.08], [0.036, 0.12], [0.018, 0.155], [0, 0.165]], 28), [x, 0.185 + u, 0.115]); } },
  // Vierling auf einer Säule
  flak: { tips: cross([-0.14, 0.14], [0.13, 0.27]).map(([x, y]) => [x, y, 0.8]), legs: cross([-0.17, 0.17], [-0.17, 0.17]), rise: 0.03, free: [[-0.22, 0.22, -0.22, 0.22, 0], [-0.19, 0.19, 0.2, 0.8, 0.08]], top: 0.36, out: cross([-0.14, 0.14], [0.13, 0.27]).map(([x, y]) => [x + sign(x) * 0.04, y + 0.03, -0.0, sign(x), 0.8]),
    fix: (K) => {
      const { add: A } = K; for (const a of [PI / 4, -PI / 4]) A('black', block(0.05, 0.026, 0.52, 0.006), [0, 0.014, 0], [0, a, 0]); A('steel', lathe([[0, 0], [0.1, 0], [0.104, 0.005], [0.104, 0.02], [0.06, 0.03], [0.05, 0.12], [0, 0.12]], 36), [0, 0.026, 0], [-HP, 0, 0]); A('olive', block(0.15, 0.2, 0.24, 0.02), [0, 0.2, -0.02]); for (const y of [0.13, 0.27]) { A('steel', can(0.02, -0.17, 0.17, 18), [0, y, 0.02], [0, HP, 0]); for (const x of [-0.14, 0.14]) { A('black', block(0.072, 0.09, 0.32, 0.008), [x, y, -0.04]); A('steel', block(0.078, 0.012, 0.24, 0.003), [x, y + 0.044, -0.03]); A('olive', can(0.05, -0.06, 0.06, 24), [x + sign(x) * 0.06, y, -0.08]); } }
      A('steel', new THREE.TorusGeometry(0.05, 0.004, 8, 30), [0, 0.35, 0.06]); A('steel', block(0.1, 0.003, 0.003, 0.001), [0, 0.35, 0.06]); A('steel', block(0.003, 0.1, 0.003, 0.001), [0, 0.345, 0.06]);
    },
    mov: ({ add: A }) => { for (const [x, y] of cross([-0.14, 0.14], [0.13, 0.27])) { A('black', can(0.026, 0.1, 0.3, 18), [x, y, 0]); A('steel', lathe([[0, 0.28], [0.016, 0.28], [0.012, 0.7], [0.012, 0.71], [0.028, 0.79], [0.028, 0.8], [0.022, 0.8], [0.006, 0.74], [0, 0.74]], 20), [x, y, 0]); for (let i = 0; i < 7; i++) A('steel', new THREE.TorusGeometry(0.018, 0.003, 6, 16), [x, y, 0.32 + i * 0.016]); } } },
  // Waffenbehälter wie am Flugzeug: glatt, flach, auf einem kurzen Sockel
  pod: { tips: [[0, 0.115, 0.6]], legs: [[0, -0.14], [0, 0.12]], rise: 0.012, free: [[-0.03, 0.03, -0.2, 0.18, 0], [-0.085, 0.085, -0.4, 0.4, 0.03], [-0.03, 0.03, 0.3, 0.6, 0.08]], top: 0.2, out: [[0.085, 0.115, 0.05, 1, 0.6]],
    fix: ({ add: A, ring }) => { A('olive', lathe([[0, -0.42], [0.02, -0.41], [0.05, -0.33], [0.074, -0.2], [0.08, -0.05], [0.08, 0.2], [0.072, 0.3], [0.058, 0.37], [0.05, 0.385], [0.04, 0.38], [0.036, 0.3], [0, 0.3]], 40), [0, 0.115, 0]); for (const z of [-0.16, 0.16]) A('black', pipe(0.0815, 0.079, z - 0.004, z + 0.004, 40, 0.0004), [0, 0.115, 0]); A('hazard', pipe(0.081, 0.079, 0.215, 0.235, 40, 0.0003), [0, 0.112, 0]); ring(8, 0.045, [0, 0.115, 0.384], 0.003, 0.004); A('olive', plate(poly([[-0.2, 0], [0.18, 0], [0.12, 0.06], [-0.14, 0.06]], -1), 0.035, 0.006), [0, 0, 0], [0, HP, 0]); for (const a of [0, 1, 2]) A('black', block(0.004, 0.07, 0.09, 0.001).translate(0, 0.075, -0.33), [0, 0.115, 0], [0, 0, a * PI * 2 / 3]); A('black', block(0.05, 0.004, 0.09, 0.002), [0, 0.194, -0.02]); A('steel', block(0.005, 0.034, 0.08, 0.005), [0.079, 0.115, 0.05]); A('rubber', block(0.004, 0.022, 0.064, 0.004), [0.0815, 0.115, 0.05]); },
    mov: ({ add: A }) => { for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + HP; A('steel', pipe(0.0125, 0.008, 0.28, 0.58, 14), [cos(a) * 0.018, 0.115 + sin(a) * 0.018, 0]); } A('black', pipe(0.036, 0.031, 0.5, 0.52, 24), [0, 0.115, 0]); A('black', can(0.031, 0.503, 0.517, 20), [0, 0.115, 0]); } },
  // Granatwerfer mit Revolvertrommel
  drum: { spin: 0.25, axis: [[0, 0.17, 0]], tips: [[0, 0.225, 0.5]], legs: cross([-0.12, 0.12], [-0.14, 0.14]), rise: 0.03, free: [[-0.16, 0.16, -0.24, 0.18, 0], [-0.06, 0.06, 0.15, 0.5, 0.16]], top: 0.31,
    fix: (K) => { const { add: A } = K; beam(K, 0, 0.014, 0, 0.3, 0.028, 0.36); for (const z of [-0.14, 0.14]) A('olive', plate(poly([[-0.13, -0.15], [0.13, -0.15], [0.09, 0.02], [0.05, 0.11], [-0.05, 0.11], [-0.09, 0.02]]), 0.016, 0.002), [0, 0.17, z]); A('black', block(0.05, 0.03, 0.3, 0.006), [0, 0.29, 0]); A('black', lathe([[0, 0.14], [0.052, 0.14], [0.054, 0.145], [0.054, 0.2], [0.046, 0.21], [0.046, 0.46], [0.056, 0.465], [0.056, 0.495], [0.05, 0.5], [0.036, 0.5], [0.034, 0.3], [0, 0.3]], 32), [0, 0.225, 0]); for (let i = 0; i < 5; i++) A('steel', pipe(0.051, 0.045, 0.25 + i * 0.036, 0.262 + i * 0.036, 28), [0, 0.225, 0]); A('olive', can(0.045, -0.23, -0.14, 26), [0, 0.17, 0]); A('rubber', hose([[0.03, 0.17, -0.22], [0.09, 0.14, -0.23], [0.12, 0.06, -0.2], [0.1, 0.03, -0.14]], 0.008)); A('black', block(0.04, 0.05, 0.06, 0.005), [-0.05, 0.31, 0.06]); A('red', can(0.012, 0.09, 0.098, 18), [-0.05, 0.31, 0]); },
    mov: ({ add: A }) => { A('steel', plate(lobes(6, 0.115, 0.35, 0.07), 0.24, 0.004), [0, 0, 0]); for (let i = 0; i < 6; i++) { const a = i * PI / 3; A('brass', lathe([[0, 0], [0.034, 0], [0.034, 0.006], [0.026, 0.01], [0.02, 0.01], [0, 0.008]], 20), [cos(a) * 0.072, sin(a) * 0.072, -0.13], [PI, 0, 0]); A('red', lathe([[0, 0], [0.03, 0], [0.024, 0.012], [0, 0.018]], 20), [cos(a) * 0.072, sin(a) * 0.072, 0.118]); } A('black', can(0.02, -0.135, 0.135, 16)); } },
  // Spulenkanone: zwei Schienen, Kupferspulen, Kondensatoren
  coil: { tips: [[0, 0.14, 0.76]], legs: cross([-0.12, 0.12], [-0.16, 0.15]), rise: 0.03, free: [[-0.17, 0.17, -0.27, 0.2, 0], [-0.07, 0.07, 0.15, 0.76, 0.06]], top: 0.26,
    fix: (K) => { const { add: A } = K, y = 0.14; beam(K, 0, 0.014, 0, 0.3, 0.028, 0.4); A('olive', block(0.15, 0.13, 0.36, 0.025), [0, y - 0.03, -0.06]); A('black', block(0.09, 0.1, 0.06, 0.015), [0, y - 0.02, -0.26]); for (const x of [-0.115, 0.115]) for (const z of [-0.17, -0.07, 0.03]) { A('navy', can(0.033, 0, 0.1, 24), [x, 0.03, z], [-HP, 0, 0]); A('zinc', can(0.028, 0.1, 0.104, 20), [x, 0.03, z], [-HP, 0, 0]); A('copper', hose([[x, 0.13, z], [x * 0.95, 0.17, z], [x * 0.6, 0.18, z]], 0.006, 12, 8)); } for (let i = 0; i < 6; i++) { A('copper', pipe(0.056, 0.034, -0.02, 0.02, 32, 0.006), [0, y, 0.17 + i * 0.075]); A('black', pipe(0.061, 0.034, -0.005, 0.005, 32), [0, y, 0.2075 + i * 0.075]); } A('hazard', block(0.152, 0.02, 0.05, 0.002), [0, y + 0.02, 0.06]); },
    mov: ({ add: A }) => { for (const e of [-1, 1]) A('steel', plate(poly([[-0.1, -0.012], [-0.72, -0.01], [-0.74, 0.006], [-0.1, 0.012]]), 0.034, 0.003), [0, 0.14 + e * 0.02, 0], [0, HP, 0]); A('black', block(0.05, 0.085, 0.05, 0.01), [0, 0.14, 0.7]); } },
  // Lauf in einer Halteplatte: steckt im Rammbügel (gun-seat.js, bar)
  stub: { tips: [[0, 0, tip(0.03, 0.16, 0.95)]], legs: [], free: [], rise: 0, top: 0.1, out: [[0.05, 0.02, -0.03, 1, 0.7]], fix: ({ add: A }) => { A('steel', plate(rect(0.13, 0.15, 0.02), 0.014, 0.002, [[0, 0, 0.034]]), [0, 0, 0]); for (const [x, y] of cross([-0.048, 0.048], [-0.055, 0.055])) A('zinc', hex(0.008, 0.01), [x, y, 0.01], [HP, 0, 0]); A('black', block(0.08, 0.1, 0.12, 0.008), [0, 0, -0.06]); }, mov: (K, far) => barrel(K, 0, 0, 0.03, 0.16, 0.95, far) },
  crates: { on: 'hood', tips: [], legs: cross([-0.18, 0.18], [-0.09, 0.09]), rise: 0.02, free: [[-0.2, 0.2, -0.15, 0.15, 0]], top: 0.16, fix: (K) => { beam(K, 0, 0.01, 0, 0.42, 0.02, 0.26); for (const x of [-0.1, 0.1]) crate(K, x, 0.018, 0, 0.16, 0.12, 0.24); } },
  /* ---- Motoraufbauten in Chrom (Armed cruisers), nur Schmuck ---- */
  // Kompressor mit Hutze und drei runden Einlässen
  huff: { pipes: rows(0.3, 0.12, -0.23, 0.105), sink: 0.24, foot: [-0.2, 0.2, -0.27, 0.27], tips: [], free: [[-0.31, 0.31, -0.29, 0.29, -0.02]], top: 0.36, rise: 0,
    fix: (K) => {
      const { add: A } = K; huffer(K); const n = 0.265, H = [-0.115, 0, 0.115];
      A('chrome', plate(poly([[-0.2, -0.055], [0.2, -0.055], [0.185, 0.06], [0.15, 0.075], [-0.15, 0.075], [-0.185, 0.06]]), 0.05, 0.004, H.map((x) => [x, 0.008, 0.045])), [0, n, 0.27]); for (const x of H) { A('black', can(0.0445, 0.26, 0.284, 30), [x, n + 0.008, 0]); A('rubber', can(0.03, 0.26, 0.2845, 26), [x, n + 0.008, 0]); A('chrome', pipe(0.05, 0.043, 0.26, 0.304, 36, 0.003), [x, n + 0.008, 0]); }
      A('chrome', plate(poly([[-0.24, n - 0.055], [-0.24, n + 0.07], [-0.08, n + 0.075], [0.28, n + 0.015], [0.28, n - 0.055]]), 0.3, 0.012), [0, 0, 0], [0, HP, 0]); for (const e of [-1, 1]) A('chrome', plate(poly([[-0.24, n - 0.055], [-0.24, n + 0.055], [-0.08, n + 0.055], [0.26, n + 0.002], [0.26, n - 0.055]]), 0.05, 0.012), [e * 0.165, 0, 0], [0, HP, 0])
    } },
  // zwei große Turbolader mit Rohren
  turbos: { pipes: [[0.31, 0.21, -0.18, 0.75, 0.6, -0.27], [-0.31, 0.21, -0.18, -0.75, 0.6, -0.27]], sink: 0.2, foot: [-0.26, 0.26, -0.2, 0.2], tips: [], free: [[-0.36, 0.36, -0.2, 0.24, -0.02]], top: 0.27, rise: 0,
    fix: ({ add: A }) => {
      A('rubber', block(0.54, 0.22, 0.38, 0.05), [0, -0.095, 0]); A('chrome', block(0.12, 0.07, 0.3, 0.02), [0, 0.05, -0.02]); for (let i = 0; i < 6; i++) A('chrome', block(0.13, 0.012, 0.03, 0.004), [0, 0.09, -0.14 + i * 0.048]);
      for (const e of [-1, 1]) {
        const x = e * 0.19, y = 0.13; for (let i = 0; i < 30; i++) { const a = i / 30 * PI * 1.9, q = 0.03 + 0.022 * i / 30, R = 0.072 + 0.018 * i / 30; A('chrome', new THREE.SphereGeometry(q, 14, 10), [x + e * cos(a + 0.6) * R, y + sin(a + 0.6) * R, 0.09]); }   // Schnecke
        A('chrome', lathe([[0.04, 0.05], [0.09, 0.05], [0.094, 0.06], [0.094, 0.12], [0.085, 0.135], [0.062, 0.14], [0.062, 0.17], [0.075, 0.195], [0.08, 0.2], [0.072, 0.2], [0.05, 0.165], [0.046, 0.12], [0, 0.12]], 44), [x, y, 0]); A('steel', lathe([[0, 0.12], [0.02, 0.12], [0.016, 0.16], [0.006, 0.172], [0, 0.172]], 20), [x, y, 0]); for (let i = 0; i < 9; i++) A('steel', block(0.026, 0.003, 0.03, 0.001).rotateX(0.5).translate(0.03, 0, 0.138), [x, y, 0], [0, 0, i * PI * 2 / 9]);
        A('black', lathe([[0, -0.03], [0.04, -0.03], [0.044, -0.02], [0.044, 0.05], [0, 0.05]], 28), [x, y, 0]); for (let i = 0; i < 8; i++) { const a = i * PI / 4; A('zinc', hex(0.005, 0.008), [x + cos(a) * 0.082, y + sin(a) * 0.082, 0.132], [HP, 0, 0]); }
        A('rust', lathe([[0, -0.13], [0.05, -0.13], [0.078, -0.115], [0.084, -0.08], [0.078, -0.045], [0.05, -0.03], [0, -0.03]], 36), [x, y, 0]); A('chrome', hose([[x, y - 0.05, -0.08], [x, 0.04, -0.085], [x, -0.1, -0.09]], 0.034, 14, 18)); A('chrome', hose([[x, y, -0.12], [x, y + 0.005, -0.15], [x + e * 0.05, y + 0.03, -0.17], [x + e * 0.12, y + 0.08, -0.18]], 0.032, 22, 18)); A('chrome', hose([[x - e * 0.05, y + 0.085, 0.09], [x - e * 0.11, y + 0.075, 0.08], [e * 0.03, 0.11, 0.05], [e * 0.02, 0.05, 0.03]], 0.026, 22, 16)); A('hazard', pipe(0.0287, 0.026, -0.008, 0.008, 20, 0.001), [x - e * 0.09, y + 0.083, 0.086], [0, HP, 0]);
      }
    } },
  // acht Ansaugtrichter in zwei Reihen
  stacks: { pipes: rows(0.285, 0.12, -0.2, 0.1), sink: 0.22, foot: [-0.19, 0.19, -0.24, 0.24], tips: [], free: [[-0.3, 0.3, -0.24, 0.24, -0.02]], top: 0.29, rise: 0,
    fix: ({ add: A }) => { A('rubber', block(0.38, 0.24, 0.48, 0.04), [0, -0.105, 0]); A('chrome', block(0.3, 0.05, 0.42, 0.012), [0, 0.035, 0]); for (const e of [-1, 1]) { for (let i = 0; i < 4; i++) { const z = -0.156 + i * 0.104; A('chrome', lathe([[0.026, 0], [0.033, 0], [0.031, 0.02], [0.028, 0.1], [0.032, 0.16], [0.046, 0.192], [0.049, 0.196], [0.047, 0.199], [0.043, 0.196], [0.028, 0.162], [0.024, 0.1], [0.024, 0.04], [0, 0.04]], 32).rotateX(-HP).rotateZ(-e * 0.3), [e * 0.075, 0.055, z]); A('black', pipe(0.0355, 0.028, 0, 0.016, 28).rotateX(-HP).rotateZ(-e * 0.3), [e * 0.085, 0.082, z]); } A('steel', can(0.006, -0.2, 0.2, 12), [e * 0.14, 0.075, 0]); for (let i = 0; i < 4; i++) A('chrome', hose([[e * 0.13, 0.0, -0.15 + i * 0.1], [e * 0.2, 0.03, -0.15 + i * 0.1], [e * 0.25, 0.06, -0.165 + i * 0.1], [e * 0.285, 0.12, -0.2 + i * 0.1]], 0.017, 18, 14)); } A('red', block(0.06, 0.012, 0.36, 0.004), [0, 0.066, 0]); } },
  // Kompressor mit einem breiten Einlass und drei Klappen
  ram: { pipes: rows(0.3, 0.12, -0.23, 0.105), sink: 0.24, foot: [-0.2, 0.2, -0.27, 0.27], tips: [], free: [[-0.31, 0.31, -0.29, 0.29, -0.02]], top: 0.38, rise: 0,
    fix: (K) => { const { add: A } = K, n = 0.27; huffer(K); A('chrome', plate(poly([[-0.05, n - 0.06], [-0.27, n - 0.05], [-0.28, n + 0.1], [-0.12, n + 0.1], [0.24, n - 0.01], [0.26, n - 0.06]]), 0.012, 0.003), [-0.195, 0, 0], [0, HP, 0]); A('chrome', plate(poly([[-0.05, n - 0.06], [-0.27, n - 0.05], [-0.28, n + 0.1], [-0.12, n + 0.1], [0.24, n - 0.01], [0.26, n - 0.06]]), 0.012, 0.003), [0.195, 0, 0], [0, HP, 0]);
      A('chrome', plate(poly([[-0.285, n + 0.09], [-0.12, n + 0.092], [0.24, n - 0.018], [0.26, n - 0.06], [0.262, n - 0.04], [0.244, n - 0.002], [-0.12, n + 0.106], [-0.285, n + 0.104]]), 0.39, 0.002), [0, 0, 0], [0, HP, 0]); A('chrome', block(0.39, 0.012, 0.52, 0.004), [0, n - 0.056, 0]); A('black', block(0.375, 0.12, 0.01, 0.004), [0, n + 0.0, 0.08]);
      for (const x of [-0.122, 0, 0.122]) { A('steel', plate(rect(0.112, 0.125, 0.008), 0.005, 0.001), [x, n + 0.02, 0.235], [-0.55, 0, 0]); A('zinc', hex(0.006, 0.006), [x - 0.03, n + 0.02, 0.24], [HP - 0.55, 0, 0]); A('zinc', hex(0.006, 0.006), [x + 0.03, n + 0.02, 0.24], [HP - 0.55, 0, 0]); } A('steel', can(0.006, -0.21, 0.21, 12), [0, n + 0.02, 0.233], [0, HP, 0]); A('red', can(0.014, 0.205, 0.215, 14), [0, n + 0.02, 0.233], [0, HP, 0]); } },
  // Raketenrohre der zweiten Waffe
  rockets: { on: 'roof', tips: [], legs: cross([-0.09, 0.09], [-0.13, 0.13]), rise: 0.012, free: [[-0.17, 0.17, -0.33, 0.33, 0.02]], top: 0.22 },
};

/* ---------- Auto → Waffe ---------- */
export const GUNS = {
  // Klassiker
  m3: ['scoop', { paint: 'snow' }], e190: ['mg', { x: 0.34, paint: 'navy' }], b2002: ['twin', { paint: 'chrome' }], s30: ['pods', { paint: 'snow' }], capri: ['blower', { paint: 'red' }], delta: ['drum', { x: 0.3, paint: 'snow' }], gtv6: ['fenders', { paint: 'rust' }],
  // Supersportwagen
  sf90: ['pods', { paint: 'red' }], p918: ['coil', { paint: 'snow', x: 0.22 }], f849: ['pods', { paint: 'chrome' }], one1: ['coil', { paint: 'black' }], revuelto: ['gatling', { paint: 'black', k: 0.85, x: 0.25 }], f40: ['cannon', { paint: 'red', k: 0.85 }], laferrari: ['drum', { paint: 'chrome', k: 0.85, x: 0.25 }],
  // Rennwagen
  gt3r: ['gatling', { paint: 'navy', k: 0.8, x: 0.3 }], a4dtm: ['shield', { paint: 'black', x: 0.15 }], f296: ['twin', { paint: 'snow', x: 0.2, k: 0.9 }], p917: ['mg', { paint: 'chrome', x: 0.2, k: 0.85 }],
  // Muscle
  stang: ['blower', { paint: 'black' }], vette: ['scoop', { paint: 'red' }], mach1: ['cannon', { paint: 'navy' }], firebird: ['blower', { paint: 'hazard' }], charger: ['blower', { paint: 'chrome' }], camaro: ['twin', { paint: 'black' }], cuda: ['shield', { paint: 'rust', x: 0.1 }],
  // Sportwagen
  e92: ['scoop', { paint: 'black' }], c911: ['pods', { paint: 'black' }], m2: ['mg', { paint: 'red', x: 0.36 }], g81: ['turret', { paint: 'black', k: 0.85 }], r35: ['coil', { paint: 'navy', x: 0.25 }], gt4: ['drum', { paint: 'snow', x: 0.28 }], nissanz: ['fenders', { paint: 'black' }], evo9: ['gatling', { paint: 'hazard', k: 0.85, x: 0.25 }],
  // Lkw
  fhr: ['turret', { paint: 'navy', k: 1.3 }], naftal: ['flak', { paint: 'snow', on: 'roof', k: 1.15 }], ct680: ['cannon', { paint: 'sand', on: 'roof', k: 1.35 }], ural: ['shield', { paint: 'olive', on: 'any', k: 1.15, z: [0.75, 1.75] }], xf95: ['bar', { paint: 'navy' }], scania: ['box', { paint: 'red', on: 'roof', k: 1.6 }], vnl: ['twin', { paint: 'chrome', k: 1.3 }],
  // Busse
  t1: ['turret', { paint: 'red', k: 1.1 }], t2: ['mg', { paint: 'snow', on: 'roof', x: 0.3, k: 1.35 }], t3: ['twin', { paint: 'sand', on: 'roof', k: 1.2 }], sprinter: ['drum', { paint: 'hazard', on: 'roof', k: 1.5 }], idbuzz: ['coil', { paint: 'snow', on: 'roof', k: 1.3, z: [-2.3, -1.35] }], daily: ['bar', { paint: 'red' }],
  // Tuning
  golf1: ['mg', { paint: 'red', x: 0.32 }], e36: ['twin', { paint: 'navy', x: 0.14 }], e30: ['blower', { paint: 'snow' }], e34: ['cannon', { paint: 'black', x: 0.2 }], civic: ['pods', { paint: 'hazard' }], s180: ['gatling', { paint: 'snow', k: 0.85, x: 0.28 }], t1low: ['flak', { paint: 'chrome', on: 'roof' }], moon: ['turret', { paint: 'chrome', k: 0.8 }], z350: ['coil', { paint: 'hazard' }], golf2: ['fenders', { paint: 'chrome' }], golf3: ['twin', { paint: 'olive', x: 0.14 }], w201: ['drum', { paint: 'black', x: 0.3 }], te500: ['scoop', { paint: 'chrome' }], rs2: ['shield', { paint: 'navy' }], passat: ['box', { paint: 'black', on: 'roof' }],
  // Kleinwagen
  f126: ['mg', { paint: 'olive', k: 0.8, x: 0.2 }], mini: ['pods', { paint: 'red', k: 0.85 }], ibiza: ['coil', { paint: 'red', k: 0.9 }], trabant: ['drum', { paint: 'sand', k: 0.9 }], f500: ['twin', { paint: 'red', k: 0.7 }], corsa: ['scoop', { paint: 'hazard', k: 0.9 }], p205: ['fenders', { paint: 'snow', k: 0.85 }],
  // PUBG
  zima: ['shield', { paint: 'snow' }], mirado: ['twin', { paint: 'rust', on: 'roof' }], pbuggy: ['mg', { paint: 'rust', deck: { x: 0.278, z: [-0.4, -0.03], r: 0.022, gap: 0.035 } }], rony: ['turret', { paint: 'rust', k: 0.9 }], dacia: ['fenders', { paint: 'sand' }], foodtrk: ['box', { paint: 'hazard', on: 'roof', k: 1.45 }], couperb: ['pods', { paint: 'olive' }], blanc: ['cannon', { paint: 'olive', x: 0.15 }], pubgpick: ['gatling', { paint: 'sand' }], uaz: ['shield', { paint: 'olive' }], ponyc: ['scoop', { paint: 'rust' }], porter: ['flak', { paint: 'olive', on: 'any', k: 1.1, z: [0.7, 1.9] }], brdm: ['turret', { paint: 'olive', on: 'roof', k: 1.1, z: [-1.75, -1.3] }], picobus: ['twin', { paint: 'rust', on: 'roof', k: 1.3 }], tukshai: ['mg', { paint: 'hazard', k: 0.8, hoops: { z: [-0.62, -0.2], low: 1.5, r: 0.014 } }],
  // Armed cruisers: dazu ein Motoraufbau in Chrom (plus)
  belair: ['fenders', { paint: 'chrome', plus: 'huff' }], bonneville: ['twin', { paint: 'red', x: 0.42, k: 0.9, plus: 'ram' }], hotrod: ['gatling', { paint: 'chrome', x: 0.3, k: 0.8 }], chevelle: ['blower', { paint: 'chrome', bare: 'huff' }], elcamino: ['flak', { paint: 'rust', on: 'roof', k: 0.95, plus: 'turbos', rockets: 'hood' }], impala: ['fenders', { paint: 'black', plus: 'stacks' }], eldorado: ['cannon', { paint: 'chrome', x: 0.42, k: 0.85, plus: 'ram' }],
};
// mehrere gleiche Teile je Auto: [Bauteil, x, gespiegelt]
export const SETS = { fenders: [['mg', 0.56, false], ['mg', -0.56, true]], pods: [['pod', 0.42, false], ['pod', -0.42, true]] };

const made = new Map();
export function unit(name, paint = 'olive', far = false) {
  const key = `${name} ${paint} ${far}`; let u = made.get(key); if (u) return u; const t = TYPES[name], M = gunModel(far); if (name === 'rockets') u = { fix: M.pod.clone().translate(0, 0, 0), mov: null };
  else { const run = (fn) => { const K = kit(paint); fn(K, far); return K.done(); }, go = (fn) => fn && (far ? coarse(() => run(fn)) : run(fn)); let fix = go(t.fix); if (t.own) fix = mergeGeometries([fix, M.stand.clone().scale(-t.own, t.own, t.own).translate(0, t.ownY ?? 0.03, 0)].map(flip)); u = { fix, mov: t.mov ? go(t.mov) : t.spin ? M.tubes : null, load: go(t.load) }; }
  made.set(key, u); return u;
}
// Spiegeln dreht die Dreiecke um: bei gespiegelten Netzen zwei Ecken tauschen
function flip(g, i) { if (!i) return g; for (const a of Object.values(g.attributes)) for (let k = 0; k < a.count; k += 3) for (let c = 0; c < a.itemSize; c++) { const j = a.getComponent(k + 1, c); a.setComponent(k + 1, c, a.getComponent(k + 2, c)); a.setComponent(k + 2, c, j); } return g; }
