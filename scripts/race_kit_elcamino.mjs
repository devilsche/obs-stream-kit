/* Race – Umbau des El Camino SS 454 von 1970 zum bewaffneten Pritschenwagen (cars.json: kit = diese Datei, parts = "elcamino"): Rammbalken mit Scheinwerfergittern,
 * Waffenplatte, zwei Auspuffrohre senkrecht hinter der Kabine, helle Stahlfelgen mit acht Speichen, hinten 30 cm breite Reifen. Die Abdeckung der Ladefläche
 * fehlt (cars.json drop), darauf verschraubt oder verzurrt: Munitionskisten, Patronenkästen, Kanister, Reserverad. Gemeinsames in race_kit_nice.mjs. */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as N from './race_kit_nice.mjs';
import { split } from './race_kit_split.mjs';
import { bend } from './race_kit_shape.mjs';
const { Kit, box, cyl, torus, crease } = B;
const FLOOR = 0.585;   // Boden der Ladefläche
const lathe = (pts, n = 72, deg = 35) => crease(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), deg);
// Spanngurt quer über eine Kiste: [halbe Breite, Höhe], Ösen am Boden
function strap(K, x, z, w, h, out = 0.07) {
  const y = FLOOR, P = [[x - w - out, y + 0.016], [x - w - 0.004, y + h - 0.012], [x - w + 0.012, y + h + 0.004], [x + w - 0.012, y + h + 0.004], [x + w + 0.004, y + h - 0.012], [x + w + out, y + 0.016]];
  for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); K.add('gurt', box(l + 0.003, 0.003, 0.038, 0.0012, [4, 4, 4]), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])]); }
  K.add('zink', box(0.075, 0.018, 0.05, 0.005, [6, 4, 6]), [x + w * 0.4, y + h + 0.012, z]); for (const s of [-1, 1]) { K.add('zink', torus(0.014, 0.004, 8, 20), [x + s * (w + out), y + 0.012, z], [0, Math.PI / 2, 0]); K.add('zink', cyl(0.024, 0.024, 0.006, 20), [x + s * (w + out), y + 0.002, z]); }
}
// Holzkiste mit Leisten und Seilgriffen
function crate(K, x, z, w, h, d) {
  const y = FLOOR; K.add('nut', box(w - 0.024, h - 0.01, d - 0.024, 0.003, [4, 4, 4]), [x, y + h / 2, z]); const n = 3, q = (h - 0.012) / n;
  for (let i = 0; i < n; i++) { const c = y + 0.004 + q * (i + 0.5); for (const s of [1, -1]) { K.add('kiste', box(w, q - 0.006, 0.014, 0.0025, [6, 4, 4]), [x, c, z + s * (d / 2 - 0.007)]); K.add('kiste', box(0.014, q - 0.006, d - 0.026, 0.0025, [4, 4, 6]), [x + s * (w / 2 - 0.007), c, z]); } }
  const m = 4, e = d / m; for (let i = 0; i < m; i++) K.add('kiste', box(w + 0.006, 0.014, e - 0.005, 0.0025, [6, 4, 4]), [x, y + h - 0.004, z - d / 2 + e * (i + 0.5)]);
  for (const a of [-1, 1]) { K.add('kiste2', box(0.04, h - 0.02, 0.012, 0.002, [4, 6, 4]), [x + a * w * 0.36, y + h / 2, z - d / 2 - 0.005]); K.add('gestell', box(0.05, 0.03, 0.006, 0.002, [4, 4, 4]), [x + a * w * 0.18, y + h - 0.022, z - d / 2 - 0.004]); }
  for (const s of [1, -1]) K.add('gurt', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.03, 0.055], [0.022, 0.012, 0.04], [0.028, 0, 0], [0.022, 0.012, -0.04], [0, 0.03, -0.055]].map(([a, b, c]) => new THREE.Vector3(x + s * (w / 2 - 0.004 + a), y + h * 0.55 + b, z + c))), 20, 0.006, 8));
}
// Patronenkasten aus Blech mit Deckel, Bügel und Verschluss
function ammo(K, x, z, w = 0.15, h = 0.19, d = 0.28) {
  const y = FLOOR; K.add('oliv', box(w, h - 0.03, d, 0.008, [6, 6, 6]), [x, y + (h - 0.03) / 2, z]); K.add('oliv', box(w + 0.01, 0.034, d + 0.012, 0.007, [6, 6, 6]), [x, y + h - 0.018, z]);
  for (const s of [1, -1]) K.add('oliv', box(0.004, h * 0.45, d * 0.72, 0.0015, [4, 6, 6]), [x + s * (w / 2 + 0.001), y + h * 0.4, z]); K.add('schrift', box(w * 0.6, 0.02, 0.002, 0.0008, [4, 4, 4]), [x, y + h * 0.5, z - d / 2 - 0.0005]);
  K.add('gestell', box(0.03, 0.05, 0.012, 0.003, [4, 4, 4]), [x, y + h - 0.035, z - d / 2 - 0.007]); K.add('gestell', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.004, 0.055], [0, 0.02, 0.05], [0, 0.024, 0], [0, 0.02, -0.05], [0, -0.004, -0.055]].map(([a, b, c]) => new THREE.Vector3(x + a, y + h + b, z + c))), 20, 0.0042, 8));
}
// Kanister mit Sicken und drei Griffen
function can(K, x, z) {
  const y = FLOOR, w = 0.165, h = 0.36, d = 0.29; K.add('rotlack', box(w, h, d, 0.03, [10, 10, 10]), [x, y + h / 2, z]); for (const s of [1, -1]) for (const a of [0.85, -0.85]) K.add('rotlack', box(0.008, 0.33, 0.022, 0.0035, [4, 6, 6]), [x + s * (w / 2), y + h / 2 - 0.01, z], [s * a * 0.8, 0, 0]);
  for (const q of [-0.045, 0, 0.045]) { K.add('rotlack', B.tube([[x + q, y + h - 0.004, z + 0.07], [x + q, y + h + 0.034, z + 0.055], [x + q, y + h + 0.036, z - 0.02], [x + q, y + h - 0.004, z - 0.035]], 0.008, 24, 10)); } K.add('gestell', cyl(0.024, 0.026, 0.04, 24), [x, y + h + 0.006, z - 0.095], [-0.3, 0, 0]);
}
// Winkelrahmen am Boden, hält die Ladung
function tray(K, x, z, w, d, h = 0.05) { const y = FLOOR + h / 2 - 0.002; for (const s of [1, -1]) { K.add('gestell', box(w + 0.016, h, 0.006, 0.0015, [6, 4, 4]), [x, y, z + s * (d / 2 + 0.005)]); K.add('gestell', box(0.006, h, d + 0.016, 0.0015, [4, 4, 6]), [x + s * (w / 2 + 0.005), y, z]); for (const t of [1, -1]) K.add('zink', cyl(0.007, 0.007, 0.012, 6), [x + s * w * 0.42, y, z + t * (d / 2 + 0.01)], [Math.PI / 2, 0, 0]); } }
function spare(K, x, z, R = 0.322, w = 0.2) {
  const y = FLOOR + w / 2 + 0.004, r = 0.2, h = w / 2, P = [[r + 0.006, -h * 0.8], [r + 0.02, -h * 0.97], [r + 0.06, -h], [R - 0.035, -h * 0.94], [R - 0.01, -h * 0.8]]; for (const a of [-0.45, -0.15, 0.15, 0.45]) P.push([R, h * (a * 1.6 - 0.05)], [R, h * (a * 1.6 + 0.2)], [R - 0.009, h * (a * 1.6 + 0.22)], [R - 0.009, h * (a * 1.6 + 0.4)]); P.push([R - 0.01, h * 0.84], [R - 0.035, h * 0.94], [r + 0.06, h], [r + 0.02, h * 0.97], [r + 0.006, h * 0.8]);
  K.add('reifen', lathe(P), [x, y, z]); K.add('felge', lathe([[r + 0.01, h * 0.78], [r + 0.006, h * 0.86], [r - 0.004, h * 0.84], [r - 0.012, h * 0.5], [r - 0.03, h * 0.3], [r - 0.06, h * 0.28], [0.1, h * 0.52], [0.075, h * 0.5], [0.07, h * 0.36], [0.0001, h * 0.36]]), [x, y, z]);
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; K.add('nut', cyl(0.015, 0.015, 0.004, 18), [x + Math.cos(a) * 0.127, y + h * 0.42, z + Math.sin(a) * 0.127]); }
  // Spannbock: Gewindestange vom Boden mit Teller und Flügelmutter
  N.rod(K, [x, FLOOR - 0.002, z], [x, y + h * 0.36 + 0.05, z], 0.009, 'zink'); K.add('gestell', cyl(0.06, 0.066, 0.012, 36), [x, y + h * 0.36 + 0.006, z]); K.add('zink', box(0.08, 0.02, 0.012, 0.004, [6, 4, 4]), [x, y + h * 0.36 + 0.026, z]);
}
// Rohr senkrecht durch den Ladeboden: Lochblech als Hitzeschutz, oben nach hinten gebogen, Schelle an der Bordwand
function stack(K, s) {
  const x = 0.605, z = -0.93, y = FLOOR; K.add('gestell', cyl(0.075, 0.075, 0.01, 40), [s * x, y + 0.003, z]); K.add('rohrchrom', B.tube([[s * x, y, z], [s * x, 0.9, z], [s * x, 1.2, z], [s * x, 1.36, z - 0.012], [s * x, 1.42, z - 0.045], [s * x, 1.445, z - 0.085]], 0.043, 60, 26));
  const d = new THREE.Vector3(0, 0.53, -0.85).normalize(), M = new THREE.Matrix4().compose(new THREE.Vector3(s * x, 1.4445, z - 0.0842), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d), new THREE.Vector3(1, 1, 1)); K.add('rohrchrom', torus(0.042, 0.0035, 8, 36), 0, M); K.add('russ', new THREE.CircleGeometry(0.0425, 30), 0, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.0012)));
  K.add('gestell', cyl(0.053, 0.053, 0.42, 40), [s * x, 0.955, z]); for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) { const a = (j + (i % 2) / 2) / 9 * Math.PI * 2; K.add('rohrchrom', cyl(0.0085, 0.0085, 0.002, 12).rotateX(Math.PI / 2).translate(0, 0, 0.0535).rotateY(a), [s * x, 0.79 + i * 0.066, z]); }
  for (const q of [0.742, 1.168]) K.add('zink', torus(0.052, 0.006, 8, 40), [s * x, q, z], [Math.PI / 2, 0, 0]); K.add('gestell', box(0.1, 0.03, 0.03, 0.004, [6, 4, 4]), [s * (x + 0.092), 0.89, z]);
}
function elcamino(K, env) {
  N.finish(K, { oliv: [null, '#4b5230', 0.1, 0.62], kiste: [null, '#8a6438', 0, 0.8], kiste2: [null, '#6b4a27', 0, 0.82], nut: [null, '#14110d', 0, 0.9], gurt: [null, '#c98a14', 0, 0.8], rotlack: [null, '#96180f', 0.15, 0.45], reifen: [null, '#17181a', 0, 0.88], felge: [null, '#e4e2da', 0.15, 0.36], gelb: [null, '#e0a90c', 0.1, 0.5] });
  const RF = 0.33, RR = 0.348; for (const k in env.W) { const R = k[0] === 'F' ? RF : RR; N.setWheel(env, k, R); N.arch(env, k, R + 0.042, { fall: 0.1 }); }
  // Rahmen vorn einziehen, sonst streift ihn der voll eingeschlagene Reifen
  bend(env, (x, y, z) => (Math.abs(x) > 0.485 && y < 0.42 && Math.abs(z - env.wheels.FL.z) < 0.4 ? [Math.sign(x) * 0.485 - x, 0, 0] : null), (g) => /undercarriage/.test(g.name));
  split(K, env, (g) => /black$/.test(g.name) && !g.inn, ({ lo, hi }) => (hi[1] < 0.76 && hi[2] - lo[2] > 0.75 && hi[2] - lo[2] < 1 && hi[0] - lo[0] < 0.6 && hi[0] - lo[0] > 0.3 ? false : null));
  B.wells(K, env, B.skinOf(env, (g) => g.role === 'paint'), [0.44, 0.56], 0.755, 0.6, [0.755, 0], 0.3); const S = T.sonde(env);
  // Rammbalken: Kastenprofil mit schrägen Enden, Warnstreifen, Rohrbögen mit Gittern vor den Scheinwerfern
  const y = 0.375; K.add('gestell', box(1.3, 0.13, 0.075, 0.01, [16, 6, 6]), [0, y, 2.475]); for (const s of [1, -1]) {
    K.add('gestell', box(0.27, 0.13, 0.075, 0.01, [8, 6, 6]), [s * 0.755, y, 2.405], [0, s * 0.56, 0]); K.add('platte', box(0.07, 0.17, 0.012, 0.003, [6, 6, 4]), [s * 0.3, y, 2.514]); K.add('platte', box(0.07, 0.17, 0.012, 0.003, [6, 6, 4]), [s * 0.6, y, 2.514]); for (const [a, b] of [[0.3, 0.06], [0.3, -0.06], [0.6, 0.06], [0.6, -0.06]]) K.add('zink', cyl(0.009, 0.009, 0.012, 6), [s * a, y + b, 2.523], [Math.PI / 2, 0, 0]);
    N.rod(K, [s * 0.3, y, 2.46], [s * 0.3, y, 2.0], 0.03); N.joint(K, [s * 0.3, y, 2.31], [0, 0, 1], 0.062);
    N.bar(K, [[s * 0.42, y + 0.05, 2.465], [s * 0.42, 0.58, 2.41], [s * 0.435, 0.7, 2.37], [s * 0.5, 0.745, 2.345], [s * 0.65, 0.75, 2.335], [s * 0.78, 0.745, 2.32], [s * 0.845, 0.7, 2.315], [s * 0.855, 0.58, 2.32], [s * 0.845, y + 0.05, 2.345]], 0.021);
    for (const [q, z0, z1] of [[0.585, 2.405, 2.32], [0.64, 2.388, 2.318], [0.695, 2.371, 2.316]]) N.rod(K, [s * 0.425, q, z0], [s * 0.85, q, z1], 0.0085); N.rod(K, [s * 0.44, 0.705, 2.368], [s * 0.44, 0.7, 2.18], 0.014);
  }
  for (let i = -3; i <= 3; i++) K.add('gelb', box(0.034, 0.128, 0.004, 0.0015, [4, 4, 4]), [i * 0.07, y, 2.5135], [0, 0, 0.5]);
  N.rod(K, [-0.435, 0.69, 2.373], [0.435, 0.69, 2.373], 0.019);
  K.gun = N.mount(K, S, { z: 1.38, up: 0.045 }); console.log('gun', K.gun);
  // Ladefläche
  for (const s of [1, -1]) { stack(K, s); crate(K, s * 0.262, -1.02, 0.46, 0.235, 0.3); strap(K, s * 0.262, -1.02, 0.236, 0.24, 0.0); } spare(K, 0.05, -1.56);
  tray(K, 0.42, -2.2, 0.49, 0.29); for (const q of [0.255, 0.42, 0.585]) ammo(K, q, -2.2); strap(K, 0.42, -2.2, 0.246, 0.196, 0.05); tray(K, -0.42, -2.2, 0.36, 0.3); for (const q of [-0.33, -0.51]) can(K, q, -2.2); strap(K, -0.42, -2.215, 0.18, 0.36, 0.06);
  for (const k in env.W) { const v = k[0] === 'F'; T.alloy(env, k, { R: v ? RF : RR, rim: 0.198, w: v ? 0.215 : 0.29, x: v ? 0.773 : 0.752, dish: v ? 0.045 : 0.09, spokes: 8, wide: 0.05, bow: 0.02, hub: 0.075, cone: -0.012, cal: '#2a2b2e', colors: { face: '#e4e2da', metal: 0.15, rough: 0.34, lip: '#e4e2da', lipMetal: 0.15, lipRough: 0.3, cap: '#c9ccd0' } }); }
}
export function build(name, env) { const K = new Kit(name); elcamino(K, env); return K.out(env); }
