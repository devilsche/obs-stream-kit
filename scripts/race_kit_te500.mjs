/* Race – Bausatz te500: Mercedes 500 TE mit Coupé-Front als Breitbau-Kombi. Kotflügel um 12 cm ausgestellt, tiefer, Splitter, Schweller, Dachkantenflügel,
 * Diffusor mit vier Endrohren, Tiefbettfelgen, dunkle Leuchten, Sportlenkrad. Motorraum unter der geschlossenen Haube fällt weg. Maße in Autoachsen. */
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as W from './race_kit_wide.mjs';
import { split } from './race_kit_split.mjs';
import * as THREE from '../race/vendor/three.module.js';
const { Kit, V, box, tube, torus, wells, wheel, skinOf, lerp } = B;
const curve = (P, n) => { const Q = [...P, ...P.slice(0, -1).reverse().map(([x, z]) => [-x, z])]; return new THREE.CatmullRomCurve3(Q.map(([x, z]) => V(x, 0, z)), false, 'centripetal').getSpacedPoints(n).map((p) => [p.x, p.z]); };
function helm(K, c, a, R, o) { const add = K.add; K.add = function (m, ...r) { const k = 'lenk_' + m; this.mats[k] ??= this.mats[m]; return add.call(this, k, ...r); }; const w = wheel(K, c, a, R, o); K.add = add; return w; }

export function build(name, env) {
  const K = new Kit(name); T.looks(K, { leder: ['leather', '#1a1a1c'], marke: [null, '#c8a24a', 0, 0.5], rueck: [null, '#c01212', 0, 0.3] });
  const out = (g) => !g.inn && g.role !== 'mirror', far = (lo, hi) => Math.max(-lo[0], hi[0]);
  // Weg: Motor, Unterboden-Kleinteile, alte Felgen und Bremsen, Auspuff, Scheinwerferwischer, Emblem auf der Haube, Schriftzug
  split(K, env, (g) => g.role !== 'paint' && g.role !== 'mirror', ({ lo, hi, g }) => {
    if (lo[2] > 0.9 && hi[2] < 2.08 && far(lo, hi) < 0.76 && hi[1] < 0.83 && !/selight|mb126/.test(g.name)) return false;
    if (lo[2] > 1.94 && hi[2] < 2.115 && far(lo, hi) < 0.35) return false;
    if (Math.abs(Math.abs((lo[2] + hi[2]) / 2) - 1.478) < 0.33 && hi[1] < 0.66 && lo[2] * hi[2] > 0 && Math.min(Math.abs(lo[0]), Math.abs(hi[0])) > 0.5 && hi[2] - lo[2] < 0.7 && lo[0] * hi[0] > 0) return false;
    if (/bron|black_1/.test(g.name) && lo[0] > 0.25 && hi[0] < 0.55 && hi[1] < 0.5 && hi[2] < -1.8) return false;
    if (hi[1] < 0.3 && far(lo, hi) < 0.7 && !g.inn && lo[2] < 0.9) return false;
    if (lo[2] > 2.1 && lo[1] > 0.7 && hi[2] - lo[2] < 0.08 && far(lo, hi) < 0.06) return false;
    return null;
  });
  const f = W.arches({ top: [0.6, 0.8], cut: [0.58, 0.76], F: { z: 1.478, y: 0.325, r: 0.33, out: 0.115, open: 0.05, z0: [0.42, 1.1], z1: [1.72, 2.2] }, R: { z: -1.478, y: 0.33, r: 0.315, out: 0.125, open: 0.068, z0: [-2.44, -1.8], z1: [-1.12, -0.4] } });
  W.dense(env, out, (x, y, z) => Math.abs(x) > 0.5 && y < 0.86 && ((z > 0.4 && z < 2.25) || (z < -0.35 && z > -2.5)), 0.045, 4); W.push(env, f, out);
  if (process.env.SHOW) W.blocks(env, () => true, JSON.parse(process.env.SHOW), 4);
  const S = T.sonde(env);
  // Front: Splitter unter der Lippe
  const FP = curve([[0.95, 1.83], [0.932, 1.87], [0.87, 1.935], [0.8, 1.995], [0.7, 2.048], [0.4, 2.12], [0.2, 2.155], [0, 2.172]], 70);
  T.trail(K, 'carbon', FP, (t) => { const o = 0.03 + 0.05 * Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) ** 0.5; const d = -0.03 - 0.17 * Math.min(1, Math.min(t, 1 - t) * 7); return [[d, 0.094], [o, 0.092], [o + 0.005, 0.098], [o + 0.003, 0.107], [o - 0.004, 0.11], [-0.004, 0.116], [-0.022, 0.165], [d, 0.165]]; });
  for (const s of [1, -1]) {
    const C = []; for (let i = 0; i <= 40; i++) { const z = lerp(1.09, -1.09, i / 40); let x = null; for (const y of [0.17, 0.2, 0.23]) { const q = S.side(y, z, s); if (q !== null) x = Math.max(x ?? 0, q); } if (x !== null) C.push([s * x, z]); }
    T.trail(K, 'carbon', s > 0 ? C : C.reverse(), (t) => { const e = Math.sqrt(Math.min(1, Math.min(t, 1 - t) * 7 + 0.02)); const d = -0.03 - 0.06 * e, h = 0.045 * (1 - e); return [[d, 0.096 + h], [0.02 * e, 0.094 + h], [0.034 * e, 0.1 + h], [0.028 * e, 0.112 + h], [-0.004, 0.128 + h * 0.6], [-0.012, 0.17], [d, 0.17]]; }, { deg: 36 });
    T.vent(K, S, { x: s * 0.4, z: 1.42, w: 0.06, l: 0.6, rot: -s * 0.05, slats: 12, taper: 0.9 });
  }
  // Heck: Schürze, Diffusor, vier Endrohre, Flügel an der Dachkante
  const HP = curve([[-0.955, -1.9], [-0.92, -1.985], [-0.86, -2.12], [-0.8, -2.29], [-0.7, -2.43], [-0.4, -2.485], [0, -2.495]], 260); T.trail(K, 'carbon', HP, W.notch(HP, [[0.588, 0.196, 0.05], [0.474, 0.196, 0.05]], [[-0.14, 0.2], [-0.004, 0.196], [0.01, 0.205], [0.008, 0.222], [-0.008, 0.25], [-0.014, 0.3], [-0.14, 0.3]], 0.3), { deg: 36 }); for (const s of [1, -1]) K.add('matt', box(0.28, 0.16, 0.01, 0.003, [4, 4, 4]), [s * 0.531, 0.21, -2.2]);
  for (const s of [1, -1]) for (const x of [0.588, 0.474]) T.pipe(K, [s * x, 0.188, -2.1], [s * x, 0.196, -2.54], 0.05);
  T.plate(K, [0, 0.4, S.front(0, 0.4) + 0.008], 0.42, 0.095, 0); T.plate(K, [0, 0.555, S.rear(0, 0.555) - 0.007], 0.46, 0.1, 0);
  T.diffuser(K, { w: 0.8, y: [0.12, 0.25], z: [-1.95, -2.5], fins: 5 });
  W.lid(K, 'lack', S, { x: 0.57, z: -1.86, len: 0.2, up: 0.022, role: 'paint' });
  if (process.env.SHOW) for (const [n, h] of [['front', [0.11, 0.13, 0.16, 0.2]], ['rear', [0.22, 0.26, 0.3, 0.36]]]) for (const y of h) console.log('Taster', n, y, [0, 0.2, 0.4, 0.55, 0.7, 0.8, 0.86, 0.9, 0.93, 0.96].map((x) => S[n](x, y)?.toFixed(2) ?? '-').join(' '));
  // Räder
  for (const k in env.W) { const v = k[0] === 'F', R = v ? 0.325 : 0.33; W.stand(env, k, R, v ? 0.842 : 0.84); T.alloy(env, k, { R, rim: v ? 0.243 : 0.248, w: v ? 0.255 : 0.29, x: v ? 0.842 : 0.84, dish: v ? 0.055 : 0.09, cone: 0.012, spokes: 5, wide: 0.115, bow: 0.007, bolts: 30, hub: 0.07, cal: '#b08a2e', colors: { face: '#24262a', metal: 0.8, rough: 0.3, lip: '#e2e4e6', lipMetal: 1, lipRough: 0.1 } }); }
  const skin = skinOf(env, (g) => g.role === 'paint' || /kit_lack/.test(g.name)); wells(K, env, skin, 0.5, 0.7, 0.5, [0.7, 0.9], 0.2);
  // Innen: Airbag-Lenkrad gegen Sportlenkrad tauschen, Scheibe vor den Uhren weg
  split(K, env, (g) => g.role !== 'paint', ({ lo, hi, g }) => ((lo[0] > 0.13 && hi[0] < 0.58 && lo[1] > 0.58 && hi[1] < 1.02 && lo[2] > 0.3 && hi[2] < 0.585 && !/but2|white1/.test(g.name)) || /chrome2__env_2_/.test(g.name) || (lo[0] > 0.26 && hi[0] < 0.46 && lo[1] > 0.64 && hi[1] < 0.815 && lo[2] > 0.4 && hi[2] < 0.8) || (lo[2] > 0.638 && lo[0] > 0.2 && hi[0] < 0.51 && lo[1] > 0.812 && hi[1] < 0.92 && (t3(lo, hi) || /white2/.test(g.name))) ? false : null));
  const c = [0.357, 0.79, 0.43], a = [0, 0.4226, -0.9063], w = helm(K, c, a, 0.178, { rim: 'leder', metal: 'glanz', spokes: [[0, 0.032], [Math.PI, 0.032], [Math.PI / 2, 0.036]], hub: 0.046, horn: 'black', drop: 0.05 }), at = (d) => [c[0], c[1] - 0.4226 * d, c[2] + 0.9063 * d];
  K.add('lenk_marke', torus(0.178, 0.0141, 12, 8, 0.12).rotateZ(-Math.PI / 2 - 0.06), 0, w.M); K.mats.lenk_marke = K.mats.marke; K.add('glanz', tube([at(0.06), at(0.12), at(0.3)], 0.036, 8, 20));
  for (const s of [1, -1]) K.add('black', tube([at(0.12), [c[0] + s * 0.1, at(0.12)[1] + 0.004, at(0.12)[2]], [c[0] + s * 0.175, at(0.12)[1] + 0.016, at(0.12)[2] - 0.02]], 0.0065, 16, 10));
  return K.out(env);
}
// Zeiger und Nadelkappen: kleine Teile vor dem Zifferblatt
const t3 = (lo, hi) => Math.max(...[0, 1, 2].map((k) => hi[k] - lo[k])) < 0.05;
