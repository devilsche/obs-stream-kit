/* Race – Bausatz rs2: Audi RS2 Avant als Breitbau. Kotflügel um 14 cm ausgestellt, tiefer, Splitter mit Flügelchen, Schweller, Dachkantenflügel, Diffusor,
 * mattweiße Tiefbettfelgen, dunkle Leuchten, Haubeneinlässe, Sportlenkrad. Unterboden-Teile, Antenne und feste Zeiger fallen weg. Maße in Autoachsen. */
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as W from './race_kit_wide.mjs';
import { split } from './race_kit_split.mjs';
import * as THREE from '../race/vendor/three.module.js';
const { Kit, V, box, tube, torus, wells, wheel, skinOf, lerp } = B;
const curve = (P, n) => { const Q = [...P, ...P.slice(0, -1).reverse().map(([x, z]) => [-x, z])]; return new THREE.CatmullRomCurve3(Q.map(([x, z]) => V(x, 0, z)), false, 'centripetal').getSpacedPoints(n).map((p) => [p.x, p.z]); };
function helm(K, c, a, R, o) { const add = K.add; K.add = function (m, ...r) { const k = 'lenk_' + m; this.mats[k] ??= this.mats[m]; return add.call(this, k, ...r); }; const w = wheel(K, c, a, R, o); K.add = add; return w; }

export function build(name, env) {
  const K = new Kit(name); T.looks(K, { leder: ['leather', '#1a1a1c'], marke: [null, '#e8c21a', 0, 0.5], rueck: [null, '#c01212', 0, 0.3] });
  const out = (g) => !g.inn && g.role !== 'mirror', far = (lo, hi) => Math.max(-lo[0], hi[0]);
  split(K, env, (g) => g.role !== 'paint' && g.role !== 'mirror', ({ lo, hi, g }) => (hi[1] > 1.4 || (/undercarriage/.test(g.name) && lo[1] < 0.11) || (/^chrome/.test(g.name) && hi[1] < 0.35 && hi[2] < -1.5) || /gauge_needle/.test(g.name) ? false : null));
  const f = W.arches({ top: [0.56, 0.78], cut: [0.56, 0.73], F: { z: 1.299, y: 0.3, r: 0.31, out: 0.15, open: 0.07, z0: [0.3, 0.95], z1: [1.54, 2.1] }, R: { z: -1.299, y: 0.3, r: 0.31, out: 0.15, open: 0.07, z0: [-2.2, -1.58], z1: [-0.95, -0.25] } });
  W.dense(env, out, (x, y, z) => Math.abs(x) > 0.5 && y < 0.86 && ((z > 0.25 && z < 2.15) || (z < -0.2 && z > -2.25)), 0.045, 4); W.push(env, f, out);
  split(K, env, (g) => /textured_reflector|head_light/.test(g.name), ({ hi }) => (hi[2] > 1.5 ? 'rauch' : null));
  const S = T.sonde(env);
  // Front: Splitter mit Aufkante, zwei Haubeneinlässe; Seite: Schweller; Heck: Ansatz, Diffusor, vier Endrohre, Flügel an der Dachkante
  T.trail(K, 'carbon', curve([[0.915, 1.655], [0.87, 1.71], [0.8, 1.782], [0.7, 1.868], [0.55, 1.985], [0.4, 2.065], [0.2, 2.135], [0, 2.152]], 70), (t) => { const o = 0.03 + 0.05 * Math.sin(t * Math.PI) ** 0.5, d = -0.03 - 0.17 * Math.min(1, Math.min(t, 1 - t) * 7); return [[d, 0.094], [o, 0.092], [o + 0.005, 0.098], [o + 0.003, 0.107], [o - 0.004, 0.11], [0.004, 0.117], [-0.006, 0.15], [d, 0.15]]; });
  for (const s of [1, -1]) {
    const C = []; for (let i = 0; i <= 40; i++) { const z = lerp(0.93, -0.93, i / 40); let x = null; for (const y of [0.15, 0.18, 0.21]) { const q = S.side(y, z, s); if (q !== null) x = Math.max(x ?? 0, q); } if (x !== null) C.push([s * x, z]); }
    T.trail(K, 'carbon', s > 0 ? C : C.reverse(), (t) => { const e = Math.sqrt(Math.min(1, Math.min(t, 1 - t) * 7 + 0.02)), d = -0.03 - 0.06 * e, h = 0.035 * (1 - e); return [[d, 0.094 + h], [0.02 * e, 0.092 + h], [0.036 * e, 0.098 + h], [0.03 * e, 0.11 + h], [-0.002, 0.124 + h * 0.6], [-0.01, 0.155], [d, 0.155]]; }, { deg: 36 });
    if (s > 0) { T.vent(K, S, { x: 0, z: 1.56, w: 0.78, l: 0.12, slats: 2, taper: 0.94, blade: 'lack' }); T.pins(K, S, [[0.5, 1.72]]); }
    for (const x of [0.482, 0.372]) T.pipe(K, [s * x, 0.145, -1.85], [s * x, 0.15, -2.29], 0.048); K.add('matt', box(0.26, 0.12, 0.01, 0.003, [4, 4, 4]), [s * 0.427, 0.155, -1.95]);
  }
  const HP = curve([[-0.915, -1.68], [-0.86, -1.785], [-0.8, -1.88], [-0.7, -2.02], [-0.55, -2.13], [-0.4, -2.185], [-0.2, -2.215], [0, -2.218]], 260); T.trail(K, 'carbon', HP, W.notch(HP, [[0.482, 0.15, 0.048], [0.372, 0.15, 0.048]], [[-0.12, 0.13], [0.012, 0.126], [0.034, 0.136], [0.036, 0.2], [0.03, 0.238], [0.01, 0.244], [-0.12, 0.244]], 0.244), { deg: 36 });
  T.diffuser(K, { w: 0.6, y: [0.114, 0.23], z: [-1.68, -2.25], fins: 5 }); W.lid(K, 'lack', S, { x: 0.52, z: -1.58, len: 0.21, up: 0.03, role: 'paint' });
  T.plate(K, [0, 0.42, S.front(0.2, 0.42) + 0.012], 0.42, 0.095, 0); T.plate(K, [0, 0.4, S.rear(0, 0.4) - 0.007], 0.46, 0.1, 0);
  for (const k in env.W) { const v = k[0] === 'F', R = 0.306; W.stand(env, k, R, v ? 0.838 : 0.834); T.alloy(env, k, { R, rim: 0.232, w: v ? 0.25 : 0.27, x: v ? 0.838 : 0.834, dish: v ? 0.045 : 0.07, cone: 0.01, spokes: 7, twin: 1, wide: 0.062, bow: 0.006, bolts: 28, hub: 0.06, cal: '#c3161a', colors: { face: '#d9dbdd', metal: 0.3, rough: 0.35, lip: '#e2e4e6', lipMetal: 1, lipRough: 0.1 } }); }
  const skin = skinOf(env, (g) => g.role === 'paint' || /kit_lack/.test(g.name)); wells(K, env, skin, 0.46, 0.66, 0.5, [0.66, 0.9], 0.2);
  split(K, env, (g) => g.role !== 'paint', ({ lo, hi }) => (lo[0] > 0.12 && hi[0] < 0.49 && lo[1] > 0.6 && hi[1] < 1.0 && lo[2] > 0.29 && hi[2] < 0.52 ? false : null));
  const c = [0.305, 0.825, 0.4], a = [0, 0.4226, -0.9063], w = helm(K, c, a, 0.17, { rim: 'leder', metal: 'glanz', spokes: [[0, 0.032], [Math.PI, 0.032], [Math.PI / 2, 0.036]], hub: 0.046, horn: 'black', drop: 0.05 }), at = (d) => [c[0], c[1] - 0.4226 * d, c[2] + 0.9063 * d];
  K.add('lenk_marke', torus(0.17, 0.0141, 12, 8, 0.12).rotateZ(-Math.PI / 2 - 0.06), 0, w.M); K.mats.lenk_marke = K.mats.marke; K.add('glanz', tube([at(0.06), at(0.12), at(0.26)], 0.036, 8, 20));
  for (const s of [1, -1]) K.add('black', tube([at(0.12), [c[0] + s * 0.1, at(0.12)[1] + 0.004, at(0.12)[2]], [c[0] + s * 0.165, at(0.12)[1] + 0.016, at(0.12)[2] - 0.02]], 0.0065, 16, 10));
  return K.out(env);
}
