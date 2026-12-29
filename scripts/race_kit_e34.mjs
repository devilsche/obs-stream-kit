/* Race – Bausatz BMW E34 „Stance“: so tief wie es geht, glatt ausgezogene Kotflügel ohne Schrauben, breite Tiefbettfelgen, Splitter, Schwellerkante,
 * Abrisskante, Diffusor, dunkle Leuchten, Sportlenkrad, cognacfarbenes Leder. Maße in Autoachsen: +x links, +y oben, +z vorn, Meter. */
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import { split } from './race_kit_split.mjs';
import { bend, smooth } from './race_kit_shape.mjs';
import { helm, curve, arch, blister, halo } from './race_kit_e36.mjs';
const { Kit, box, torus, tube, skinOf, wells } = B;

function e34(K, env) {
  T.looks(K); Object.assign(K.mats, { leder: ['leather', '#1b1b1d'], schwarz: ['plastic', '#17181b'] });
  const paint = (g) => g.role === 'paint', out = (g) => !g.inn;
  // Sportlenkrad mit drei hellen Speichen statt des Airbag-Lenkrads, Rückwand hinter den Instrumenten
  const c = [0.374, 0.832, 0.285], a = [0, 0.415, -0.91], w = helm(K, c, a, 0.176, { rim: 'leder', metal: 'alu', spokes: [[0.12, 0.028], [Math.PI - 0.12, 0.028], [Math.PI / 2, 0.03]], hub: 0.046, horn: 'black', drop: 0.045 }), at = (d) => [c[0] + w.ax.x * d, c[1] + w.ax.y * d, c[2] + w.ax.z * d]; K.add('schwarz', tube([at(-0.05), at(-0.1), at(-0.16)], 0.034, 8, 24));
  K.add('matt', box(0.33, 0.13, 0.002, 0.001, [4, 4, 1]), [0.376, 0.867, 0.551], [0.393, 0, 0]);
  // Kotflügel rund um die Räder glatt nach außen ziehen, zur Fensterlinie hin auslaufend
  bend(env, (x, y, z) => { const k = Math.abs(x); if (k < 0.5) return null; let d = 0; for (const [q, m] of [['FL', 0.056], ['RL', 0.072]]) { const W = env.wheels[q]; d = Math.max(d, m * smooth(0.86, 0.36, Math.hypot((y - W.y) * 0.8, z - W.z))); } d *= smooth(0.5, 0.74, k) * (1 - smooth(0.6, 0.82, y)); return d ? [Math.sign(x) * d, 0, 0] : null; }, out);
  // Endrohre, Nebelscheinwerfer und Scheinwerferwaschdüsen weg; Leuchten dunkel
  split(K, env, out, ({ lo, hi, c: [x, y, z] }) => {
    if (lo[0] > 0.48 && hi[0] < 0.7 && hi[1] < 0.36 && lo[2] < -2 && hi[2] < -2.04) return false; if (z > 1.9 && lo[1] > 0.44 && hi[1] < 0.5 && Math.abs(x) > 0.3 && hi[0] - lo[0] < 0.09 && hi[2] - lo[2] < 0.09) return false; void y; return null;
  });
  for (const s of [1, -1]) for (const x of [0.405, 0.582]) halo(K, env, [s * x, 0.546], 0.0585);
  split(K, env, (g) => g.role === 'clear', ({ c }) => (c[1] < 0.35 ? 'rauch' : 'rauch|glass')); split(K, env, (g) => /reflector/.test(g.name) && !g.inn && g.role !== 'tail', ({ c }) => (c[2] > 0.5 ? 'rauch' : null)); split(K, env, (g) => /^(.*\|)?chrome$/.test(g.name) && !g.inn, ({ lo, c }) => (c[2] > 1.9 && Math.abs(lo[0]) < 0.26 ? 'glanz' : c[2] > 1.9 ? 'rauch' : null));
  for (const k in env.wheels) { const v = k[0] === 'F'; T.alloy(env, k, { R: 0.324, rim: 0.243, w: v ? 0.25 : 0.285, x: v ? 0.806 : 0.808, dish: v ? 0.05 : 0.09, cone: 0.02, spokes: 5, wide: 0.06, bow: 0.014, bolts: 30, cal: '#b8161c', colors: { face: '#c3c7cb', metal: 1, rough: 0.22, lip: '#d9dcdf', lipMetal: 1, lipRough: 0.1, bolt: '#e0c070' } }); env.wheels[k].r = 0.324; }
  const AR = 0.346, hull = (g) => !g.inn && g.role !== 'glass' && !/undercarriage/.test(g.name); for (const k in env.wheels) arch(K, env, hull, k, AR, 0.52);
  const S = T.sonde(env); for (const k in env.wheels) { const v = k[0] === 'F'; blister(K, env, S, k, { r: 0.02, top: 0.386, front: 0.05, back: v ? 0.1 : 0.06, low: v ? 0.145 : 0.195, out: v ? 0.937 : 0.954, soft: 0.3, inn: 0.78, bolts: 99, tuck: 0.9 }); }
  // Front: Splitter unter der Lippe des M5
  const P = [[0.915, 1.7], [0.885, 1.76], [0.84, 1.84], [0.77, 1.93], [0.67, 1.99], [0.5, 2.045], [0.3, 2.08], [0.15, 2.095], [0, 2.1]];
  T.trail(K, 'carbon', curve(P, 72), (t) => { const o = 0.022 + 0.045 * Math.sin(t * Math.PI) ** 0.6; return [[-0.3, 0.092], [o, 0.09], [o + 0.004, 0.096], [o, 0.103], [-0.3, 0.112]]; });
  for (const s of [1, -1]) {
    const L = [[0.8, -1.0], [0.8, -0.6], [0.8, 0], [0.8, 0.6], [0.8, 1.0]].map(([x, z]) => [s * x, z]); T.trail(K, 'carbon', s > 0 ? L : L.reverse(), (t) => { const o = 0.055 + 0.035 * (2 * t - 1) ** 2; return [[-0.1, 0.092], [o, 0.09], [o + 0.005, 0.097], [o, 0.104], [0, 0.112], [-0.1, 0.14]]; });
  }
  // Heck: Abrisskante in Wagenfarbe, Diffusor, zwei große Endrohre
  const H = [[0.665, -2.33], [0.62, -2.365], [0.5, -2.4], [0.3, -2.425], [0.15, -2.434], [0, -2.436]]; T.trail(K, 'lack', curve(H, 60).reverse(), (t) => { const h = Math.sin(t * Math.PI) ** 0.35, q = 0.93 + 0.022 * h; return [[-0.15, q - 0.03], [-0.09, q + 0.028 * h], [-0.03, q + 0.05 * h], [0.018 * h, q + 0.095 * h], [0.027 * h, q + 0.09 * h], [0.018 * h, q + 0.055 * h], [0.002, q], [0.001, q - 0.04]]; }, { deg: 40, role: 'paint' });
  T.diffuser(K, { w: 0.9, y: [0.115, 0.225], z: [-1.8, -2.36], fins: 7 }); for (const s of [1, -1]) K.add('carbon', box(0.014, 0.15, 0.42, 0.005, [4, 6, 8]), [s * 0.462, 0.175, -2.15], [0.12, 0, 0]);
  for (const x of [0.541, 0.628]) T.pipe(K, [x, 0.262, -2.08], [x, 0.268, -2.43], 0.04);
  wells(K, env, skinOf(env, paint), 0.5, 0.68, 0.5, [0.68, 0], 0.5);
}
export function build(name, env) { const K = new Kit(name); e34(K, env); return K.out(env); }
