// Zusatzteile für den PUBG Rony (Hilux der 80er): flacher Dachträger, Relingrohre auf der Ladefläche, Kühlergrill,
// Spiegelrahmen, Stoffeinsätze und Zierleisten der Türen, Gummimatten.
// cars.json: kit = diese Datei, parts = "rony". Maße in Autoachsen (+x links, +z vorn, Boden 0, z = 0 zwischen den Achsen).
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
const { Kit, box, ball, tube } = B;
function rony(K) {
  Object.assign(K.mats, { rohr: [null, '#17181a', 0.35, 0.48], hell: [null, '#b9b7ae', 0.2, 0.45], schuh: [null, '#0c0c0d', 0, 0.8], rahmen: ['plastic', '#1a1b1d'], stoff: ['tweed', '#8d7c60'], wulst: ['leather', '#3d372f'], matte: ['plastic', '#232425'] });
  const rod = (a, b, r = 0.011, m = 'rohr') => K.add(m, tube([a, a.map((v, k) => (v + b[k]) / 2), b], r, 4, 10)), path = (p, r, m, n = 50) => { K.add(m, tube(p, r, n, 10)); for (const e of [p[0], p[p.length - 1]]) K.add(m, ball(r, 10), e); };
  // Dachträger: zwei Längsrohre mit hochgezogenen Enden, vier Querstreben
  const Y = 1.665, X = 0.49, z0 = -0.36, z1 = 0.2; for (const s of [1, -1]) { path([[s * (X + 0.03), Y - 0.075, z0 - 0.02], [s * (X + 0.005), Y - 0.012, z0], [s * X, Y, z0 + 0.06], [s * X, Y, z1 - 0.06], [s * (X + 0.005), Y - 0.012, z1], [s * (X + 0.03), Y - 0.075, z1 + 0.02]], 0.013, 'hell'); for (const z of [z0 - 0.02, z1 + 0.02]) K.add('schuh', box(0.05, 0.02, 0.06, 0.006, [4, 4, 4]), [s * (X + 0.034), Y - 0.079, z]); }
  for (let i = 0; i < 5; i++) rod([X, Y, z0 + 0.06 + i * (z1 - z0 - 0.12) / 4], [-X, Y, z0 + 0.06 + i * (z1 - z0 - 0.12) / 4], 0.0095, 'hell');
  // Reling auf den Bordwänden
  const R = 1.262, B0 = 1.195, a = -2.27, b = -0.72; for (const s of [1, -1]) { path([[s * 0.775, B0, b], [s * 0.77, R - 0.02, b - 0.015], [s * 0.77, R, b - 0.05], [s * 0.77, R, a + 0.05], [s * 0.77, R - 0.02, a + 0.015], [s * 0.775, B0, a]], 0.0125, 'rohr', 60); for (let i = 1; i < 6; i++) rod([s * 0.772, B0, a + (b - a) * i / 6], [s * 0.77, R, a + (b - a) * i / 6], 0.009); }
  // Kühlergrill: Rahmen und vier Lamellen vor dem Gitter des Modells
  const G = 2.036; for (const y of [0.762, 0.795, 0.828, 0.861]) K.add('hell', box(0.69, 0.011, 0.014, 0.004, [4, 4, 4]), [0, y, G]); K.add('hell', box(0.012, 0.12, 0.013, 0.004, [4, 4, 4]), [0, 0.812, G + 0.001]);
  // Rahmen um die Spiegelgläser (Glas reicht im Modell bis an die Kante)
  const ring = (at, n, w, h, r, c) => { const f = new THREE.Vector3(...n).normalize(), x = new THREE.Vector3(0, 1, 0).cross(f).normalize(), y = f.clone().cross(x), M = new THREE.Matrix4().makeBasis(x, y, f).setPosition(...at), P = []; for (const [i, j, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 6; k++) { const q = (a + k / 6) * Math.PI / 2; P.push(new THREE.Vector3(i * (w / 2 - c) + Math.cos(q) * c, j * (h / 2 - c) + Math.sin(q) * c, 0)); } K.add('rahmen', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, true, 'catmullrom', 0.2), 80, r, 8, true), 0, M); };
  for (const s of [1, -1]) ring([s * 0.9465, 1.2015, 0.664], [-s * 0.26, 0.02, -0.965], 0.15, 0.206, 0.0065, 0.022); ring([0.0015, 1.491, 0.438], [0, 0, -1], 0.218, 0.054, 0.0045, 0.014);
  // Türen: Stoffeinsatz über der Armlehne, Zierleiste, Kunstlederwulst an der Fensterkante; Matten mit Rippen
  for (const s of [1, -1]) { K.add('stoff', box(0.014, 0.135, 0.56, 0.006, [4, 6, 6]), [s * 0.706, 1.01, 0.09]); for (const y of [0.936, 1.084]) K.add('hell', box(0.012, 0.007, 0.57, 0.003, [4, 4, 4]), [s * 0.702, y, 0.09]); K.add('wulst', box(0.03, 0.03, 1.02, 0.012, [6, 6, 6]), [s * 0.702, 1.128, 0.22]);
    K.add('matte', box(0.36, 0.012, 0.44, 0.005, [4, 4, 4]), [s * 0.35, 0.527, 0.6]); for (let i = 0; i < 9; i++) K.add('matte', box(0.012, 0.008, 0.38, 0.003, [4, 4, 4]), [s * 0.35 + (i - 4) * 0.036, 0.536, 0.6]); }
}
const KITS = { rony };
export function build(name, env) { const K = new Kit(name); KITS[name](K, env); return K.out(env); }
