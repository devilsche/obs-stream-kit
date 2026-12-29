/* Race – Bausatz w201: Mercedes 190E 2.3-16 als Breitbau im DTM-Stil. Kotflügel um 13 cm ausgestellt, neue Stoßfänger, Splitter, Schweller, hoher Flügel,
 * Diffusor, Tiefbettfelgen, dunkle Scheinwerfer, Käfig und Sportlenkrad. Maße in Autoachsen: +x links, +y oben, +z vorn, Boden 0. */
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as W from './race_kit_wide.mjs';
import { split } from './race_kit_split.mjs';
import * as THREE from '../race/vendor/three.module.js';
const { Kit, V, box, tube, torus, wells, wheel, skinOf, lerp } = B;
const curve = (P, n) => { const Q = [...P, ...P.slice(0, -1).reverse().map(([x, z]) => [-x, z])]; return new THREE.CatmullRomCurve3(Q.map(([x, z]) => V(x, 0, z)), false, 'centripetal').getSpacedPoints(n).map((p) => [p.x, p.z]); };
function helm(K, c, a, R, o) { const add = K.add; K.add = function (m, ...r) { const k = 'lenk_' + m; this.mats[k] ??= this.mats[m]; return add.call(this, k, ...r); }; const w = wheel(K, c, a, R, o); K.add = add; return w; }

export function build(name, env) {
  const K = new Kit(name); T.looks(K, { leder: ['leather', '#1a1a1c'], marke: [null, '#c8201c', 0, 0.5], rueck: [null, '#c01212', 0, 0.3], kaefig: [null, '#b9bcc0', 0.4, 0.42], keder: [null, '#0c0c0d', 0, 0.7] });
  if (process.env.SHOW) W.blocks(env, () => true, JSON.parse(process.env.SHOW), 4);
  const out = (g) => !g.inn && g.role !== 'glass' && g.role !== 'mirror';
  // Serien-Stoßfänger, Auspuff, kleiner Heckspoiler, Wischer an den Scheinwerfern und Stern auf der Haube weg
  split(K, env, (g) => !g.inn, ({ lo, hi, g }) => ((lo[2] > 1.58 && hi[1] < 0.485) || (hi[2] < -1.58 && hi[1] < 0.475) || /Exhaust/.test(g.name) || (hi[2] < -2.04 && lo[1] > 0.83 && hi[1] < 0.95) || (lo[2] > 1.84 && lo[1] > 0.478 && hi[1] < 0.56 && /Plastic/.test(g.name) && hi[2] - lo[2] < 0.1) || (lo[2] > 1.88 && hi[1] < 0.6 && hi[2] - lo[2] < 0.03 && /Paint/.test(g.name)) || (lo[1] > 0.74 && lo[2] > 1.7 && /Chrome/.test(g.name)) ? false : null));
  // Breitbau: erst das Blech verfeinern, dann ziehen
  const f = W.arches({ top: [0.635, 0.785], cut: [0.6, 0.74], F: { z: 1.318, y: 0.316, r: 0.335, out: 0.128, open: 0.024, z0: [0.42, 1.02], z1: [1.6, 1.8] }, R: { z: -1.318, y: 0.323, r: 0.33, out: 0.142, open: 0.052, z0: [-2.12, -1.7], z1: [-1.03, -0.36] } });
  // Stützkanten dicht über der Türleiste und über dem neuen Heckstoßfänger
  for (const s of [1, -1]) split(K, env, (g) => g.role === 'paint', () => null, [[1, 0.482, s > 0 ? [0.7, 0.4, -1.5, 1, 0.7, 1.5] : [-1, 0.4, -1.5, -0.7, 0.7, 1.5]]]); split(K, env, (g) => g.role === 'paint', ({ c: [, y, z] }) => (z < -1.95 && y < 0.504 ? false : null), [[1, 0.504, [-1, 0.4, -2.4, 1, 0.75, -1.5]]]);
  W.dense(env, out, (x, y, z) => Math.abs(x) > 0.55 && y < 0.84 && ((z > 0.5 && z < 1.95) || (z < -0.5 && z > -2.0)), 0.045, 4); W.keep(env, (g) => g.role === 'paint', (x, y, z) => (Math.abs(y - 0.482) < 3e-4 && Math.abs(x) > 0.7 && Math.abs(z) < 1.5) || (Math.abs(y - 0.504) < 3e-4 && z < -1.5)); W.push(env, f, out);
  const S = T.sonde(env);
  // Front: Träger in Lack, darunter Gitter, Streben, Lippe und Splitter in Carbon
  const FP = [[0.966, 1.655], [0.955, 1.75], [0.918, 1.85], [0.83, 1.935], [0.66, 2.0], [0.4, 2.04], [0, 2.052]], L = curve(FP, 80), LI = L.slice(2, -2);
  T.trail(K, 'lack', L, (t) => { const e = Math.min(1, Math.min(t, 1 - t) * 14), d = lerp(0.03, 0.17, e); return [[-d, 0.488], [-0.022, 0.486], [-0.006, 0.48], [0.004, 0.462], [0.01, 0.43], [0.009, 0.4], [0.001, 0.378], [-0.012, 0.366], [-0.03, 0.362], [-d, 0.362]]; }, { role: 'paint', deg: 34 });
  T.trail(K, 'glanz', LI, [[0.0095, 0.436], [0.0125, 0.434], [0.0125, 0.427], [0.0095, 0.425]]);
  T.trail(K, 'matt', LI, [[-0.12, 0.13], [-0.085, 0.13], [-0.085, 0.37], [-0.12, 0.37]]); for (let i = 0; i < 6; i++) T.trail(K, 'gitter', LI, [[-0.075, 0.2 + i * 0.027], [-0.055, 0.197 + i * 0.027], [-0.055, 0.203 + i * 0.027], [-0.075, 0.206 + i * 0.027]]);
  T.trail(K, 'lack', L, [[-0.12, 0.128], [0.012, 0.126], [0.022, 0.134], [0.022, 0.15], [0.008, 0.178], [-0.012, 0.192], [-0.035, 0.195], [-0.12, 0.19]], { role: 'paint', deg: 34 });
  T.trail(K, 'carbon', curve(FP, 70), (t) => { const o = 0.018 + 0.087 * Math.sin(t * Math.PI) ** 0.9; return [[-0.22, 0.098], [o, 0.096], [o + 0.005, 0.102], [o + 0.004, 0.112], [o - 0.004, 0.115], [-0.2, 0.128]]; });
  const on = (x) => { let b = L[0]; for (const p of L) if (Math.abs(p[0] - x) < Math.abs(b[0] - x)) b = p; return b[1]; };
  for (const s of [1, -1]) {
    // Stützen neben der Mitte, Lackfläche außen mit senkrechtem Schlitz, Splitterstreben, Flügelchen
    for (const [x, w, y] of [[0.43, 0.05, 0.01]]) K.add('lack', box(w, 0.2, 0.09, 0.014, [6, 6, 6], (v) => { v.x += s * (v.y) * -0.35; }), [s * x, 0.28, on(x) - 0.052 + y], [0, 0, 0], 'paint');
    const tip = L.filter(([x, z]) => s * x > 0 && z < 1.905), P = s > 0 ? tip : tip; T.trail(K, 'lack', P, [[-0.05, 0.165], [0.004, 0.165], [0.006, 0.2], [0.004, 0.34], [0.002, 0.39], [-0.05, 0.39]], { role: 'paint', deg: 40 });
    for (const x of [0.2, 0.56]) { const z = on(x); K.add('titan', tube([[s * x, 0.108, z + 0.07], [s * x * 0.99, 0.2, z + 0.01]], 0.0045, 6, 8)); }
    for (const [y, l] of [[0.285, 0.16], [0.215, 0.19]]) { const q = [1.905, 1.86, 1.81, 1.76, 1.71].map((z) => { let b = L[0]; for (const p of L) if (s * p[0] > 0 && Math.abs(p[1] - z) < Math.abs(b[1] - z) || s * b[0] < 0) b = p; return b; }); const ps = q.map(([x, z], i) => [x, z, y + i * 0.011]); const P2 = [], I = []; ps.forEach(([x, z, h], i) => { const n = V(s * 0.9, 0, 0.42).normalize(), o = l * 0.24 * Math.sin((i + 0.6) / 4.6 * Math.PI * 0.85); for (const [a, b] of [[0, 0], [o, 0.006], [o + 0.002, 0.016], [0, 0.006]]) P2.push(x + n.x * a, h + b, z + n.z * a); }); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; s > 0 ? I.push(a, b, a + 4, b, b + 4, a + 4) : I.push(a, a + 4, b, b, a + 4, b + 4); } K.add('carbon', B.crease(B.raw(P2, I), 30)); }
    // Scheinwerfer: zwei dunkle Projektoren je Seite
    for (const [x, z, r] of [[0.452, 1.893, 0.054], [0.598, 1.868, 0.054]]) T.eye(K, [s * x, 0.6, z], [s * 0.12, 0.02, 1], r, { deep: 0.04, glass: 0.12 });
    // Schweller, an den Enden auslaufend
    const w = [[0.936, 0.968], [0.9, 0.84], [0.862, 0.66], [0.846, 0.35], [0.846, -0.3], [0.862, -0.56], [0.905, -0.78], [0.95, -0.97]], C = new THREE.CatmullRomCurve3(w.map(([x, z]) => V(s * x, 0, z)), false, 'centripetal').getSpacedPoints(36).map((p) => [p.x, p.z]);
    T.trail(K, 'carbon', s > 0 ? C : C.reverse(), (t) => { const e = Math.sqrt(Math.min(1, Math.min(t, 1 - t) * 7 + 0.02)); const d = -0.045 - 0.07 * e, h = 0.04 * (1 - e); return [[d, 0.1 + h], [0.028 * e, 0.098 + h], [0.04 * e, 0.104 + h], [0.034 * e, 0.115 + h], [-0.012 * e, 0.13 + h * 0.6], [-0.03, 0.16], [-0.034, 0.178], [d, 0.178]]; }, { deg: 36 });
    // Haube: je zwei Einlässe, Haubenhalter
    if (s > 0) { T.vent(K, S, { x: 0, z: 1.3, w: 0.66, l: 0.4, slats: 5, taper: 0.72, blade: 'lack' }); } const hy = S.top(s * 0.5, 1.72); K.add('titan', B.cyl(0.017, 0.019, 0.006, 24), [s * 0.5, hy + 0.003, 1.72], [0.15, 0, 0]); K.add('glanz', B.cyl(0.006, 0.006, 0.016, 12), [s * 0.5, hy + 0.007, 1.72], [0.15, 0, 0]);
  }
  T.plate(K, [0.02, 0.418, 2.068], 0.4, 0.088, 0);
  // Heck: Stoßfänger in Lack, Diffusor, zwei Endrohre, Flügel auf Schwanenhälsen
  const RP = [[-0.978, -1.655], [-0.965, -1.76], [-0.93, -1.9], [-0.86, -2.05], [-0.74, -2.18], [-0.52, -2.27], [-0.25, -2.305], [0, -2.31]], H = curve(RP, 76);
  T.trail(K, 'lack', H, (t) => { const e = Math.min(1, Math.min(t, 1 - t) * 14), d = lerp(0.03, 0.17, e); return [[-d, 0.512], [-0.03, 0.508], [-0.008, 0.496], [0.004, 0.47], [0.01, 0.43], [0.009, 0.38], [0.004, 0.33], [-0.006, 0.31], [-0.026, 0.3], [-d, 0.3]]; }, { role: 'paint', deg: 34 }); T.trail(K, 'glanz', H.slice(2, -2), [[0.0095, 0.408], [0.0125, 0.406], [0.0125, 0.399], [0.0095, 0.397]]);
  const HF = curve(RP, 260).slice(6, -6); T.trail(K, 'matt', HF, W.notch(HF, [[0.505, 0.243, 0.05], [0.385, 0.243, 0.05]], [[-0.16, 0.16], [-0.06, 0.17], [-0.03, 0.305], [-0.16, 0.305]], 0.305)); for (const s of [1, -1]) K.add('matt', box(0.27, 0.16, 0.01, 0.003, [4, 4, 4]), [s * 0.445, 0.24, -2.05]);
  for (const s of [1, -1]) { const tip = H.filter(([x, z]) => s * x > 0 && z > -2.16); T.trail(K, 'lack', tip, (t) => { const u = s > 0 ? 1 - t : t, y = lerp(0.17, 0.25, B.clamp(u * 1.05, 0, 1) ** 2); return [[-0.06, y], [-0.004, y], [0.002, y + 0.02], [0.004, 0.33], [-0.06, 0.33]]; }, { role: 'paint', deg: 40 }); T.pipe(K, [s * 0.5, 0.235, -2.02], [s * 0.505, 0.245, -2.33], 0.05); T.pipe(K, [s * 0.385, 0.235, -2.02], [s * 0.385, 0.245, -2.33], 0.05); }
  T.diffuser(K, { w: 0.62, y: [0.14, 0.295], z: [-1.76, -2.32], fins: 5 }); T.plate(K, [0, 0.43, -2.325], 0.42, 0.095, 0);
  T.wing(K, { w: 1.56, at: [1.2, -2.0], chord: 0.27, t: 0.11, ang: 9, ends: [0.07, 0.15], gurney: 0.012, feet: [[0.42, S.top(0.42, -2.08) - 0.004, -2.08], [-0.42, S.top(-0.42, -2.08) - 0.004, -2.08]] });
  // Räder
  for (const k in env.W) { const v = k[0] === 'F', R = v ? 0.316 : 0.323; W.stand(env, k, R, v ? 0.832 : 0.826); T.alloy(env, k, { R, rim: v ? 0.234 : 0.24, w: v ? 0.25 : 0.29, x: v ? 0.832 : 0.826, dish: v ? 0.055 : 0.09, cone: 0.012, spokes: 6, wide: 0.07, bow: 0.008, bolts: 30, cal: '#b01a16', colors: { face: '#8a6a3c', metal: 0.85, rough: 0.34, lip: '#dfe1e3', lipMetal: 1, lipRough: 0.12 } }); }
  const skin = skinOf(env, (g) => g.role === 'paint' || /kit_lack/.test(g.name)); wells(K, env, skin, 0.5, 0.7, 0.5, [0.7, 0.9], 0.2);
  // Fase rund um die Spiegelgläser spiegelt nicht mit
  split(K, env, (g) => /EXT_Mirror/.test(g.name), ({ c: [x], n }) => { const m = x > 0.3 ? [-0.205, 0.033, -0.978] : x < -0.3 ? [0.396, 0.05, -0.917] : [0.289, -0.033, -0.957]; return n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0.93 ? null : 'glanz'; });
  // Innen: Sportlenkrad, Käfig
  split(K, env, (g) => /^INT_/.test(g.name), ({ lo, hi }) => (lo[0] > 0.13 && hi[0] < 0.54 && lo[1] > 0.56 && hi[1] < 0.95 && lo[2] > 0.2 && hi[2] < 0.47 ? false : null));
  split(K, env, (g) => /INT_(Arrow|Pent\.)/.test(g.name), ({ lo }) => (lo[1] > 0.77 ? false : null));   // feste Zeiger des Modells
  const c = [0.3327, 0.742, 0.318], a = [0, 0.4226, -0.9063], w = helm(K, c, a, 0.178, { rim: 'leder', metal: 'glanz', spokes: [[0, 0.032], [Math.PI, 0.032], [Math.PI / 2, 0.036]], hub: 0.046, horn: 'black', drop: 0.05 }), at = (d) => [c[0], c[1] - 0.4226 * d, c[2] + 0.9063 * d];
  K.add('lenk_marke', torus(0.178, 0.0141, 12, 8, 0.15).rotateZ(-Math.PI / 2 - 0.075), 0, w.M); K.mats.lenk_marke = K.mats.marke; K.add('glanz', tube([at(0.06), at(0.12), at(0.2)], 0.034, 8, 20));
  for (const s of [1, -1]) K.add('black', tube([at(0.12), [c[0] + s * 0.1, at(0.12)[1] + 0.004, at(0.12)[2]], [c[0] + s * 0.175, at(0.12)[1] + 0.016, at(0.12)[2] - 0.02]], 0.0065, 16, 10));
  const hoop = [[0.66, 0.2], [0.672, 0.72], [0.615, 1.02], [0.53, 1.16], [0.36, 1.205], [0, 1.215]], Z = -0.6; T.cage(K, [[...hoop.map(([x, y]) => [x, y, Z]), ...hoop.slice(0, -1).reverse().map(([x, y]) => [-x, y, Z])], [[0.6, 1.05, Z], [0, 0.72, Z], [-0.66, 0.34, Z]], [[-0.66, 0.78, Z], [0, 0.79, Z], [0.66, 0.78, Z]], [[0.5, 1.17, Z - 0.01], [0.55, 0.95, -1.2], [0.57, 0.8, -1.5]], [[-0.5, 1.17, Z - 0.01], [-0.55, 0.95, -1.2], [-0.57, 0.8, -1.5]]], 0.02, 'kaefig');
  return K.out(env);
}
