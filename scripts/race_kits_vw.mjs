// Zusatzteile für den VW T1 Samba (t1) und den tiefergelegten T1 (t1low): Lenkrad, Uhren, Spiegel, Scheinwerfer, Fugen, Radkästen.
// Gleiche Bausteine wie race_bus_parts.mjs; cars.json: kit = diese Datei, parts = Name. Maße in Autoachsen (+x links, +z vorn, Boden 0, z = 0 zwischen den Achsen).
import * as B from './race_bus_parts.mjs';
const { Kit, V, ball, torus, box, slot, tube, skinOf, recoat, wells, seam, lamp, wheel, logo, gauge, mirror, knob } = B;
const BASE = gauge(new Kit('x'), [0, 0, 0], [0, 0, 1], 0.05).identity();   // leere Matrix, ohne Three.js ein zweites Mal zu laden
const KITS = { t1, t1low, moon };
// Lenkrad mit eigenen Werkstoffen, damit cars.json (held: kit_lenk) genau diese Teile mitdreht
function helm(K, c, a, R, o) { const add = K.add; K.add = function (m, ...r) { const k = 'lenk_' + m; this.mats[k] ??= this.mats[m]; return add.call(this, k, ...r); }; const w = wheel(K, c, a, R, o); K.add = add; return w; }

// Lage: z-Achse nach n, Ursprung at
const lay = (at, n) => { const f = n.clone().normalize(), r = V(0, 1, 0).cross(f).normalize(), u = f.clone().cross(r); return BASE.clone().makeBasis(r, u, f).setPosition(...at); };
// runder Außenspiegel: Glas, Chromring und gewölbter Rücken
function disc(K, at, n, r) { mirror(K, at, n, r * 2, r * 2, null, r); const f = V(...n).normalize(), M = lay(at, f); K.add('chrome', torus(r * 1.02, r * 0.07, 10, 48), 0, M); K.add('chrome', ball(r * 1.04, 36).scale(1, 1, 0.42), 0, M.clone().multiply(M.clone().makeTranslation(0, 0, -r * 0.44))); }

function t1(K, env) {
  Object.assign(K.mats, { dash: ['plastic', '#dcd8cd'], cream: [null, '#e4dfd0', 0, 0.28], visor: ['leather', '#b3a88c'] });
  // Lenkrad: elfenbein, zwei Speichen mit Riffelung, schwarzer Hupenknopf im Chromring
  const c = [0.305, 1.222, 1.665], a = [0, 0.93, -0.36], w = helm(K, c, a, 0.19, { rim: 'ivory', metal: 'ivory', spokes: [[-0.1, 0.03], [Math.PI + 0.1, 0.03]], hub: 0.042, horn: 'chrome', drop: 0.05 }), ax = w.ax, at = (d) => [c[0] + ax.x * d, c[1] + ax.y * d, c[2] + ax.z * d];
  K.add('cream', tube([at(-0.06), at(-0.45), at(-0.84)], 0.021, 20, 18)); K.add('cream', tube([at(-0.05), at(-0.1), at(-0.15)], 0.033, 8, 20)); K.add('black', tube([at(-0.83), at(-0.85), at(-0.87)], 0.04, 8, 18));
  K.add('ivory', tube([[c[0] + 0.02, at(-0.11)[1], at(-0.11)[2]], [c[0] + 0.12, at(-0.1)[1] + 0.005, at(-0.1)[2] - 0.01], [c[0] + 0.19, at(-0.08)[1] + 0.01, at(-0.08)[2] - 0.02]], 0.006, 24, 10)); K.add('ivory', ball(0.011, 16), [c[0] + 0.19, at(-0.08)[1] + 0.01, at(-0.08)[2] - 0.02]);
  // Uhren: großer Tacho im Höcker, kleiner Drehzahlmesser links daneben
  gauge(K, [0.306, 1.2345, 1.7355], [0, 0.64, -0.77], 0.056, 'chrome', 0.05, 'dash'); gauge(K, [0.492, 1.24, 1.784], [0, 0.3, -0.95], 0.036, 'chrome', 0.04, 'dash');
  for (const [x, y, z] of [[0.41, 1.2, 1.815], [0.19, 1.2, 1.79], [0.145, 1.2, 1.788]]) knob(K, x, y, z, 'ivory', 0.012);
  for (const s of [1, -1]) disc(K, [s * 0.882, 1.376, 1.812], [-s * 0.17, 0.07, -0.98], 0.061);
  mirror(K, [0, 1.65, 1.655], [0.2, -0.12, -0.95], 0.155, 0.05, 'chrome', 0.02, 0.02);
  // Lüftungsschlitze und Lautsprecher im Blech, Sonnenblenden, Zierleisten der Türen, Blütenkette am Spiegel
  for (let i = 0; i < 9; i++) slot(K, 'black', -0.17 - i * 0.012, 1.185, 1.787, 0.0045, 0.05, -0.35);
  for (const s of [1, -1]) { K.add('visor', box(0.42, 0.11, 0.018, 0.008, [10, 6, 4]), [s * 0.3, 1.77, 1.6], [0.9, 0, 0]); K.add('chrome', tube([[s * 0.52, 1.795, 1.63], [s * 0.3, 1.8, 1.635], [s * 0.06, 1.795, 1.63]], 0.004, 16, 8)); }
  const R = ['#e85d9c', '#f4a52a', '#58b8d8', '#f6e04a', '#a45fd0', '#f2f0ea']; R.forEach((c, i) => { K.mats['bl' + i] = [null, c, 0, 0.75]; }); for (let i = 0; i < 40; i++) { const t = i / 39, u = Math.sin(t * Math.PI), x = -0.03 + (t < 0.5 ? -1 : 1) * 0.024 * Math.min(1, u * 3), y = 1.635 - 0.25 * u, z = 1.69 + 0.008 * Math.sin(i * 2.1); for (let k = 0; k < 5; k++) { const w = k / 5 * 6.283 + i; K.add('bl' + (i * 5 % 6), ball(0.0085, 7).scale(1, 1, 0.4), [x + Math.cos(w) * 0.0095, y + Math.sin(w) * 0.0095, z], [0.5 * Math.sin(i), 0.6 * Math.cos(i * 1.7), 0]); } }
  // Außenhaut
  const pick = (g) => /Car_Paint/.test(g.name), skin = skinOf(env, pick); wells(K, env, skin, 0.5, 0.72, 0.5, [0.7, 0.9], 0.1); recoat(K, env, 'under', (g) => /lambert2/.test(g.name), (x, y, z) => y < 0.45 && z > -1.7 && z < 1.5 && Math.abs(x) < 0.7);
  for (const s of [1, -1]) { seam(K, skin, [s, 'x'], [[0.853, 1.7], [0.853, 0.74]]); lamp(K, [s * 0.548, 0.79, 2.048], [s * 0.3, 0.06, 1], 0.09, 0.05, { glass: 0.28, ring: 0.01 }); }
  for (const z of [0.205, 0.774, -0.369]) seam(K, skin, [-1, 'x'], [[z, 1.7], [z, 0.45]]); seam(K, skin, [-1, 'x'], [[0.774, 0.447], [-0.369, 0.447]]);
  const q = V(0, 0.27, 0.96).normalize(), M = w.M.clone().makeBasis(V(1, 0, 0), q.clone().cross(V(1, 0, 0)), q).setPosition(0, 1.006, 2.172); logo(K, 0.136, M, 'chrome', 0.014, true);
}

function t1low(K, env) {
  for (const s of [1, -1]) { disc(K, [s * 0.822, 1.305, 1.67], [-s * 0.17, 0.07, -0.98], 0.062); lamp(K, [s * 0.4895, 0.69, 2.0], [s * 0.36, 0.1, 1], 0.108, 0.06, { glass: 0.28, ring: 0.011 }); }
  mirror(K, [0, 1.557, 1.585], [0.2, -0.1, -0.96], 0.15, 0.05, 'chrome', 0.02, 0.02);
  for (const [x, y, z, w, h] of [[-0.01, 0.56, -1.957, 0.31, 0.21], [0.02, 0.292, 2.238, 0.5, 0.108]]) { K.add('chrome', box(w, h, 0.012, 0.005, [4, 4, 4]), [x, y, z]); K.add('black', box(w - 0.02, h - 0.02, 0.014, 0.005, [4, 4, 4]), [x, y, z + Math.sign(z) * 0.002]); }
  // Drehzahlmesser nachgerüstet, wie bei Umbauten üblich oben auf dem Armaturenbrett
  gauge(K, [0.13, 1.235, 1.72], [0.12, 0.3, -0.95], 0.042, 'chrome', 0.06, 'black'); K.add('black', tube([[0.13, 1.2, 1.755], [0.13, 1.15, 1.77]], 0.01, 6, 12));
  const skin = skinOf(env, (g) => /snap/.test(g.name)); wells(K, env, skin, 0.46, 0.8, 0.5, [0.8, 0.9], 0.1);
}

// Käfer 1303: Sportlenkrad mit drei Speichen, Drehzahlmesser auf dem Armaturenbrett, Spiegelgläser, Scheinwerfer, Innenkotflügel
function moon(K, env) {
  K.mats.leder = ['leather', '#7c4a2a']; const c = [0.313, 0.895, 0.45], w = helm(K, c, [0, 0.42, -0.91], 0.18, { rim: 'leder', metal: 'alu', spokes: [[0, 0.03], [Math.PI, 0.03], [-Math.PI / 2, 0.034]], hub: 0.046, horn: 'black', drop: 0.05 }), at = (d) => [0, 1, 2].map((k) => c[k] + [w.ax.x, w.ax.y, w.ax.z][k] * d);
  K.add('black', tube([at(-0.06), at(-0.14), at(-0.24)], 0.03, 8, 20)); for (const s of [1, -1]) { K.add('black', tube([at(-0.12), [c[0] + s * 0.09, at(-0.12)[1], at(-0.12)[2] - 0.008], [c[0] + s * 0.16, at(-0.11)[1] + 0.012, at(-0.11)[2] - 0.03]], 0.006, 16, 10)); }
  gauge(K, [0.47, 1.05, 0.6], [-0.18, 0.2, -0.96], 0.038, 'chrome', 0.055, 'black'); K.add('black', tube([[0.47, 1.015, 0.625], [0.47, 0.975, 0.64]], 0.01, 6, 12));
  for (const s of [1, -1]) { mirror(K, [s * 0.772, 0.951, 0.55], [-s * 0.198, 0, -0.98], 0.138, 0.086, null, 0.016); lamp(K, [s * 0.757, 0.59, 1.79], [s * 0.1, 0.16, 1], 0.092, 0.05, { glass: 0.25, ring: 0.008 }); }
  mirror(K, [0, 1.327, 0.39], [0.2, -0.15, -0.96], 0.14, 0.045, 'black', 0.018, 0.02);
  const skin = skinOf(env, (g) => g.role === 'paint' || /jaune|black|Mat\.1_1|material/.test(g.name)); wells(K, env, skin, 0.44, 0.67, 0.5, [0.67, 0.9], 0.2);
}

export function build(name, env) { const K = new Kit(name); KITS[name](K, env); return K.out(env); }
