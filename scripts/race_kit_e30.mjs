/* Race – Bausatz BMW E30 Breitbau: der geschraubte Karosseriesatz des Modells wird breiter gezogen, dazu Splitter, Schwellerkante, Diffusor, dunkle Leuchten,
 * goldene Kreuzspeichen im polierten Tiefbett, Schalensitze, Überrollbügel, Sportlenkrad. Maße in Autoachsen: +x links, +y oben, +z vorn, Meter. */
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import { split } from './race_kit_split.mjs';
import { bend, smooth, slash } from './race_kit_shape.mjs';
import { helm, curve, arch, blister, halo } from './race_kit_e36.mjs';
import { bucket, feet } from './race_kit_small.mjs';
const { Kit, box, torus, tube, cyl, skinOf, wells } = B;

function e30(K, env) {
  T.looks(K); Object.assign(K.mats, { alca: ['wool', '#1c1c1f'], schwarz: ['plastic', '#17181b'], sitz: ['check', '#3a3b40'], wange: ['leather', '#17171a'], schale: ['plastic', '#1b1c1f'], gurt: ['wool', '#a01414'], keder: ['leather', '#e0a800'], himmel: ['wool', '#55555b'], teppich: ['carpet', '#1c1c20'], tuer: ['leather', '#2a2a2f'], saeule: ['plastic', '#34353a'], bank: ['leather', '#1b1b1e'], leder: ['leather', '#1b1b1d'] });
  const paint = (g) => g.role === 'paint', out = (g) => !g.inn;
  // Innenraum: Sitze und Lenkrad des Modells raus, Rest nach Lage in Teppich, Himmel, Türen und Säulen
  split(K, env, (g) => g.inn, ({ lo, hi, c: [x, y, z], n, t }) => {
    if (lo[2] > 0.1 && hi[2] < 0.36 && lo[0] > 0.1 && lo[1] > 0.5 && hi[1] < 0.92) return false; if (Math.abs(x) > 0.08 && lo[2] > -0.6 && hi[2] < 0.45 && Math.min(Math.abs(lo[0]), Math.abs(hi[0])) > 0.09 && Math.max(Math.abs(lo[0]), Math.abs(hi[0])) < 0.61 && hi[1] < 1.05) return false;
    if (lo[1] > 1.02) return hi[1] < 1.13 ? null : 'himmel'; if (t > 300 && lo[2] > 0.3) return null; if (t < 300 && hi[2] - lo[2] < 1.2 && Math.abs(x) < 0.2) return null;
    if (y > 1.02) return Math.abs(n[1]) > 0.45 ? 'himmel' : 'saeule'; if (y < 0.46 && Math.abs(x) < 0.62) return 'teppich'; if (z < -0.6 && Math.abs(x) < 0.6) return y > 0.8 ? 'teppich' : 'bank'; return y > 0.79 ? 'saeule' : 'tuer';
  });
  const c = [0.315, 0.747, 0.24], a = [0, 0.4, -0.917], w = helm(K, c, a, 0.175, { rim: 'alca', metal: 'black', spokes: [[0, 0.032], [Math.PI, 0.032], [Math.PI / 2, 0.036]], hub: 0.046, horn: 'black', drop: 0.05, mark: '#e0a800' }), at = (d) => [c[0] + w.ax.x * d, c[1] + w.ax.y * d, c[2] + w.ax.z * d]; K.add('schwarz', tube([at(-0.055), at(-0.14), at(-0.25)], 0.032, 8, 24));
  for (const s of [1, -1]) K.add('schwarz', tube([at(-0.12), [c[0] + s * 0.09, at(-0.12)[1], at(-0.12)[2] - 0.008], [c[0] + s * 0.155, at(-0.11)[1] + 0.01, at(-0.11)[2] - 0.025]], 0.006, 16, 10));
  for (const s of [1, -1]) bucket(K, s * 0.325, 0.28, -0.21, { w: 0.47, lean: 18, tall: 0.78, deep: 0.45, belt: 'gurt', piping: 'keder' }); feet(K, 0.32, 0.3, 0.66);
  T.cage(K, [[[0.57, 0.25, -0.62], [0.6, 0.74, -0.62], [0.545, 1.03, -0.62], [0.45, 1.155, -0.62], [0.3, 1.18, -0.62], [-0.3, 1.18, -0.62], [-0.45, 1.155, -0.62], [-0.545, 1.03, -0.62], [-0.6, 0.74, -0.62], [-0.57, 0.25, -0.62]], [[0.43, 1.15, -0.625], [0.49, 0.93, -1.1], [0.5, 0.84, -1.32]], [[-0.43, 1.15, -0.625], [-0.49, 0.93, -1.1], [-0.5, 0.84, -1.32]], [[0.55, 1.0, -0.62], [0, 0.66, -0.615], [-0.58, 0.36, -0.61]]]);
  // Karosserie an den Rädern breiter: läuft vorn in die Schürze, hinten in den Stoßfänger, an den Türen auf null
  bend(env, (x, y, z) => { const k = Math.abs(x), v = z > 0, q = v ? smooth(0.42, 0.86, z) * 0.062 : smooth(-0.36, -0.86, z) * 0.078 * (1 - 0.35 * smooth(-1.8, -2.25, z)); const d = q * smooth(0.5, 0.74, k) * (1 - smooth(0.6, 0.77, y)); return d ? [Math.sign(x) * d, 0, 0] : null; }, out);
  // Antenne, Endrohre weg; Leuchten dunkel
  split(K, env, out, ({ lo, hi, c: [, y, z] }) => { if (lo[1] > 1.2 && Math.abs(lo[0]) < 0.08 && hi[0] < 0.08) return false; if (hi[1] < 0.29 && lo[2] < -1.9 && hi[2] < -1.6 && lo[0] > 0.28) return false; void y; void z; return null; });
  K.add('matt', box(0.62, 0.18, 0.006, 0.002, [6, 4, 1]), [0, 0.522, 1.922]);   // Rückwand hinter dem Grill, sonst scheint der Lack durch
  split(K, env, (g) => g.role === 'paint', ({ c: [x, y, z], n }) => (Math.abs(x) < 0.34 && z > 1.88 && z < 2.02 && ((y > 0.585 && y < 0.622 && n[1] < (y < 0.611 ? -0.4 : -0.85)) || (y > 0.432 && y < 0.47 && Math.abs(n[2]) > 0.9) || (y > 0.45 && y < 0.605 && z < 1.95 && Math.abs(n[2]) > 0.9)) ? 'matt' : null), [[1, 0.432, [-0.34, 0.38, 1.92, 0.34, 0.5, 1.96]]]);   // Falze in der Grillöffnung
  split(K, env, (g) => /Engine/.test(g.name), ({ c: [x, y, z] }) => (Math.abs(x) < 0.7 && y > 0.4 && z > 1.78 ? 'matt' : null));   // Motorraumteile hinter dem Grill
  for (const s of [1, -1]) for (const [x, R] of [[0.399, 0.058], [0.588, 0.071]]) halo(K, env, [s * x, 0.517], R);
  split(K, env, (g) => g.role === 'orange', ({ c }) => (c[2] > 0 ? 'rauch' : 'rauch|glass')); split(K, env, (g) => g.role === 'clear', ({ c }) => (c[2] > 0 ? 'rauch|glass' : 'rauch')); split(K, env, (g) => /Chrome|Light_Max/.test(g.name) && g.role === 'part', ({ c, lo }) => (c[2] < -1.9 && lo[1] > 0.5 && lo[1] < 0.8 ? 'rauch' : null)); split(K, env, (g) => /Chrome/.test(g.name), ({ c }) => (c[2] > 1.8 ? 'glanz' : null));
  for (const s of [1, -1]) for (const y of [0.577, 0.612, 0.647]) K.add('glanz', box(0.27, 0.005, 0.006, 0.002, [4, 4, 4]), [s * 0.505, y, -2.222], [0, s * 0.03, 0]);
  const hull = (g) => !g.inn && /CarPaint|Black|Chassis/.test(g.name), AR = 0.35; for (const k in env.wheels) arch(K, env, hull, k, AR, 0.52); const S = T.sonde(env); for (const k in env.wheels) { const v = k[0] === 'F'; blister(K, env, S, k, { r: 0.024, top: 0.394, front: 0.06, back: v ? 0.12 : 0.06, low: 0.15, out: v ? 0.957 : 0.976, soft: 0.35, inn: 0.8 }); }   // aufgeschraubte Radlaufkante über dem Schnitt
  for (const g of env.body) if (out(g)) slash(g, env, (x, y, z) => (z > 1.35 ? y - 0.1 : 1)); split(K, env, out, ({ c: [, y, z] }) => (z > 1.35 && y < 0.1 ? false : null));   // Unterkante der Schürze sitzt auf dem Splitter
  // Splitter, Schwellerkante
  const P = [[0.93, 1.6], [0.915, 1.67], [0.86, 1.745], [0.775, 1.81], [0.66, 1.857], [0.5, 1.9], [0.3, 1.935], [0.15, 1.95], [0, 1.955]];
  T.trail(K, 'carbon', curve(P, 72), (t) => { const o = 0.02 + 0.055 * Math.sin(t * Math.PI) ** 0.6; return [[-0.3, 0.091], [o, 0.09], [o + 0.004, 0.096], [o, 0.103], [-0.3, 0.108]]; });
  for (const s of [1, -1]) {
    const L = [[0.74, -0.9], [0.735, -0.6], [0.735, 0], [0.735, 0.5], [0.745, 0.84]].map(([x, z]) => [s * x, z]); T.trail(K, 'carbon', s > 0 ? L : L.reverse(), (t) => { const o = 0.075 + 0.03 * (2 * t - 1) ** 2; return [[-0.1, 0.092], [o, 0.09], [o + 0.005, 0.097], [o, 0.104], [0, 0.11], [-0.1, 0.15]]; });
    for (const [y, z, l] of [[0.25, 1.735, 0.14], [0.19, 1.73, 0.16]]) K.add('carbon', box(0.075, 0.006, l, 0.003, [4, 4, 6]), [s * (0.86 + (0.25 - y) * 0.2), y, z + 0.015], [-0.22, -s * 0.45, 0]);
  }
  // Heck: Diffusor, großes Endrohr
  T.diffuser(K, { w: 1.1, y: [0.105, 0.205], z: [-1.68, -2.2], fins: 5 }); for (const s of [1, -1]) K.add('carbon', box(0.014, 0.14, 0.4, 0.005, [4, 6, 8]), [s * 0.562, 0.165, -1.99], [0.12, 0, 0]); T.pipe(K, [0.44, 0.215, -1.95], [0.44, 0.222, -2.29], 0.056);
  wells(K, env, skinOf(env, paint), 0.5, 0.66, 0.5, [0.66, 0], 0.5);
}
export function build(name, env) { const K = new Kit(name); e30(K, env); return K.out(env); }
