/* Race – Bausatz für den Honda Civic Type R: Breitbau im Stil der Rundenzeitjäger (Verbreiterungen in Wagenfarbe, Carbon-Haube, Splitter mit
 * Streben, Leitbleche, Schweller, Diffusor, hoher Heckflügel, Tiefbettfelgen, halber Käfig). Maße in Autoachsen: +x links, +y oben, +z vorn, Boden 0. */
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as THREE from '../race/vendor/three.module.js';
import { split } from './race_kit_split.mjs';
import { slash } from './race_kit_shape.mjs';
const { Kit, V, box, torus, tube, skinOf, wells, lerp } = B;
const curve = (P, n) => new THREE.CatmullRomCurve3(P.map(([x, z]) => V(x, 0, z)), false, 'centripetal').getSpacedPoints(n).map((p) => [p.x, p.z]);
const both = (P) => [...P, ...P.slice(0, -1).reverse().map(([x, z]) => [-x, z])];

export function build(name, env) {
  const K = new Kit(name); T.looks(K, { rot: [null, '#c01418', 0.1, 0.35], kuehler: [null, '#a4a8ac', 0.85, 0.42] }); const Q = T.sonde(env), paint = (g) => g.role === 'paint', skin = skinOf(env, paint);
  // Räder zuerst: Mitte und Breite brauchen die Verbreiterungen
  for (const k in env.W) { const v = k[0] === 'F', R = env.wheels[k].r, w = v ? 0.255 : 0.265, x = v ? 0.826 : 0.836; T.alloy(env, k, { R, rim: 0.222, w, x, dish: v ? 0.052 : 0.075, cone: 0.012, spokes: 6, wide: 0.05, bow: 0.01, bolts: 24, cal: '#c01418', colors: { face: '#8c6a36', metal: 0.75, rough: 0.34, lip: '#d3d6d9', lipMetal: 1, lipRough: 0.16, cap: '#17181a' } }); Object.assign(env.wheels[k], { x: Math.sign(env.wheels[k].x) * x, w }); }
  // Serienteile weg: Schilder, Auspuff, Schriftzüge
  split(K, env, (g) => /Body_MAT/.test(g.full) && g.role === 'part', () => false); split(K, env, (g) => /Silver_MAT/.test(g.full), ({ hi, lo, c }) => ((hi[1] < 0.42 && c[2] < -1.5) || (Math.abs(c[0]) > 0.8 && lo[1] > 0.3 && hi[1] < 0.48) || (c[2] < -1.8 && hi[1] > 0.6) ? false : null));
  split(K, env, (g) => /Black_MAT/.test(g.full), ({ lo, hi }) => ((lo[2] > 2.15 && lo[1] > 0.28) || (lo[2] > 1.98 && lo[1] < 0.22 && hi[1] < 0.35 && hi[0] - lo[0] > 0.8) ? false : null));
  // Radläufe kreisrund ausschneiden, Kante unter der Verbreiterung; Stoßfänger unten gerade
  const W = Object.values(env.wheels), arch = (y, z, x) => { let d = 9; for (const w of W) if (w.x * x > 0) d = Math.min(d, Math.hypot(y - w.y, z - w.z) - w.r - 0.045); return d; };
  for (const g of env.body) if (paint(g)) { slash(g, env, (x, y, z) => (Math.abs(x) > 0.55 ? arch(y, z, x) : 1)); slash(g, env, (x, y, z) => (z > 1.55 ? y - 0.142 : 1)); slash(g, env, (x, y, z) => (z < -1.6 ? Math.max(y - 0.225, Math.abs(x) - 0.62) : 1)); }
  split(K, env, paint, ({ c: [x, y, z], lo, hi }) => ((Math.abs(x) > 0.55 && arch(y, z, x) < 0) || (z > 1.55 && y < 0.142) || (z < -1.6 && y < 0.225 && Math.abs(x) < 0.62) ? false : lo[1] > 0.48 && lo[2] > 0.6 && hi[2] > 1.9 ? 'carbon' : Math.abs(x) < 0.68 && y > 0.48 && z > 0.98 && z < 1.62 ? false : null));
  // alte Radkästen und Federteller, die in den breiteren Reifen ragen
  for (const g of env.body) if (/Black_MAT/.test(g.full)) slash(g, env, (x, y, z) => (Math.abs(x) > 0.55 ? arch(y, z, x) + 0.012 : 1)); split(K, env, (g) => /Black_MAT/.test(g.full), ({ c: [x, y, z] }) => (Math.abs(x) > 0.6 && arch(y, z, x) + 0.012 < 0 ? false : null));
  for (const k in env.wheels) { const v = k[0] === 'F'; T.flare(K, 'lack', env, { side: (...a) => { const x = Q.side(...a); return x > 0.74 ? x : null; } }, k, { r: 0.024, h: v ? 0.09 : 0.105, out: v ? 0.962 : 0.978, a: v ? [16, 24] : [22, 16], bolts: 9, role: 'paint', bulge: 0.7 }); }
  // Front: Splitter mit Streben, Lippe, Endscheiben, Leitbleche, Ladeluftkühler im Einlass
  const P = both([[0.925, 1.63], [0.915, 1.72], [0.875, 1.84], [0.79, 1.96], [0.64, 2.06], [0.42, 2.12], [0.2, 2.135], [0, 2.14]]), L = curve(P, 72);
  T.trail(K, 'carbon', L, (t) => { const o = 0.05 + 0.04 * Math.sin(t * Math.PI); return [[-0.32, 0.094], [o, 0.091], [o + 0.005, 0.098], [o, 0.105], [-0.32, 0.108]]; });
  T.trail(K, 'glanz', L.slice(4, -4), [[-0.12, 0.104], [0.014, 0.104], [0.018, 0.115], [0.009, 0.15], [-0.02, 0.157], [-0.12, 0.157]]);
  for (const s of [1, -1]) {
    K.add('carbon', box(0.008, 0.17, 0.2, 0.004, [4, 6, 6]), [s * 0.955, 0.175, 1.72], [0, 0, 0]); K.add('titan', tube([[s * 0.36, 0.245, 2.105], [s * 0.36, 0.17, 2.15], [s * 0.36, 0.102, 2.19]], 0.006, 12, 10));
    for (const [y, l, w] of [[0.215, 1, 0.075], [0.33, 0.8, 0.06]]) { const c = curve([[0.832, 1.66], [0.81, 1.76], [0.765, 1.86], [0.7, 1.95 + 0.012]].map(([x, z], i) => [x + (Q.side(y, 1.66, 1) ? 0 : 0) - 0.008, z]), 26).slice(0, Math.round(26 * l) + 1), q = c.map(([x, z]) => [s * x, z]); T.trail(K, 'carbon', s > 0 ? q : q.reverse(), (t) => { const u = s > 0 ? 1 - t : t, h = y + 0.075 * (1 - u), o = w * Math.sin(Math.min(1, u * 2.2 + 0.12) * Math.PI / 2) * Math.min(1, (1 - u) * 5 + 0.25); return [[-0.05, h], [o, h + 0.008], [o, h + 0.014], [-0.05, h + 0.008]]; }); }
    T.vent(K, Q, { x: s * 0.29, z: 1.42, w: 0.24, l: 0.34, rot: -s * 0.12, slats: 5, taper: 0.8 });
    // Schweller mit Schwert
    const w = [[0.82, -0.9], [0.822, -0.4], [0.822, 0.4], [0.82, 0.9]].map(([x, z]) => [s * x, z]); T.trail(K, 'carbon', s > 0 ? w : w.reverse(), [[-0.06, 0.095], [0.125, 0.092], [0.132, 0.099], [0.125, 0.106], [0.04, 0.114], [0.03, 0.15], [0.012, 0.165], [-0.06, 0.168]], { deg: 40 });
    K.add('carbon', box(0.008, 0.075, 0.2, 0.004, [4, 6, 6]), [s * 0.948, 0.13, -0.78], [0.12, 0, 0]);
    // Heckschürze: Endscheiben
    K.add('carbon', box(0.01, 0.2, 0.3, 0.004, [4, 6, 8]), [s * 0.66, 0.2, -1.87]);
  }
  K.add('matt', box(1.14, 0.16, 0.02, 0.005), [0, 0.265, 1.96]); K.add('kuehler', box(0.92, 0.12, 0.03, 0.006), [0, 0.25, 2.0]); for (let i = 0; i < 30; i++) K.add('matt', box(0.003, 0.112, 0.006, 0.001, [4, 4, 4]), [-0.435 + i * 0.03, 0.25, 2.016]); for (let i = 0; i < 5; i++) K.add('titan', box(0.9, 0.005, 0.008, 0.001, [4, 4, 4]), [0, 0.206 + i * 0.022, 2.017]);
  K.add('rot', torus(0.026, 0.006, 10, 36), [-0.5, 0.165, (Q.front(-0.5, 0.165) ?? 2.1) + 0.012], [0, Math.PI / 2 - 0.5, 0]);
  // Heck: Diffusor, Endrohr, Flügel auf dem Dach der Heckklappe
  K.add('matt', box(1.24, 0.2, 0.02, 0.005), [0, 0.2, -1.66]); T.diffuser(K, { w: 1.26, y: [0.1, 0.24], z: [-1.6, -2.05], fins: 7 }); T.pipe(K, [-0.36, 0.2, -1.8], [-0.36, 0.212, -2.09], 0.055);
  T.plate(K, [0, 0.672, -1.905], 0.44, 0.15, 0);
  T.wing(K, { w: 1.56, at: [1.2, -1.76], chord: 0.27, t: 0.1, ang: 9, ends: [0.07, 0.13], gurney: 0.014, feet: [[0.4, 0.875, -1.87], [-0.4, 0.875, -1.87]] });
  // Scheinwerfer: dunkles Gehäuse hinter dem Glas, je zwei Linsen mit Lichtring
  for (const g of env.body) if (/lamp/.test(g.full)) { const P = [...g.P].map((v, i) => (i % 3 === 0 ? v * (1 - 0.012 / Math.abs(v)) : i % 3 === 1 ? v - env.ground - 0.006 : v - env.mid - 0.05)); K.add('matt', B.raw(P, [...g.I], [...g.Q])); }
  split(K, env, (g) => /Mirror_MAT/.test(g.full), ({ c }) => (c[2] > 1.4 ? 'rauch' : null));
  const glas = T.sonde(env, (g) => /lamp/.test(g.full)); for (const s of [1, -1]) for (const [x, r] of [[0.53, 0.038], [0.65, 0.041]]) {
    const y = 0.537, z = glas.front(s * x, y), e = 0.03, a = glas.front(s * (x + e), y), b = glas.front(s * (x - e), y), u = glas.front(s * x, y + e * 0.7), d = glas.front(s * x, y - e * 0.7); if ([z, a, b, u, d].includes(null)) continue; const n = V(-s * (a - b) / (2 * e) * 0.8, -(u - d) / (1.4 * e) * 0.6, 1).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n), at = (t) => [s * x, y - 0.004, z - t];
    K.add('linse', B.ball(r, 28).scale(1, 1, 0.45), at(0.042), q); K.add('glanz', torus(r * 1.08, 0.006, 10, 40), at(0.032), q); K.add('led', torus(r * 1.28, 0.0032, 8, 48), at(0.03), q);
  }
  // halber Käfig hinter den Sitzen
  T.cage(K, [[[0.64, 0.2, -0.62], [0.66, 0.72, -0.63], [0.59, 1.02, -0.64], [0.48, 1.185, -0.645], [0.3, 1.225, -0.645], [0, 1.235, -0.645], [-0.3, 1.225, -0.645], [-0.48, 1.185, -0.645], [-0.59, 1.02, -0.64], [-0.66, 0.72, -0.63], [-0.64, 0.2, -0.62]], [[0.52, 1.14, -0.65], [0.55, 0.85, -1.0], [0.56, 0.56, -1.32]], [[-0.52, 1.14, -0.65], [-0.55, 0.85, -1.0], [-0.56, 0.56, -1.32]], [[0.56, 1.08, -0.64], [0, 0.7, -0.63], [-0.62, 0.28, -0.62]], [[0.64, 0.62, -0.63], [0, 0.62, -0.63], [-0.64, 0.62, -0.63]]], 0.02, 'rot');
  for (const p of [[[0.386, 0.385, 0.822], [0.39, 0.408, 0.842], [0.396, 0.432, 0.872]], [[0.506, 0.375, 0.822], [0.514, 0.402, 0.843], [0.522, 0.43, 0.872]]]) K.add('matt', tube(p, 0.0065, 10, 10));   // Pedalarme bis zur Verkleidung
  // Innenspiegel: ein Gehäuse mit Glas statt des alten Kastens, Halter bleibt
  split(K, env, (g) => /mirc/.test(g.full), ({ lo, hi }) => (hi[0] - lo[0] > 0.1 ? false : null));
  B.mirror(K, [0, 1.113, 0.265], [0.3, -0.06, -0.95], 0.2, 0.052, 'black', 0.018, 0.026);
  wells(K, env, skin, 0.5, 0.62, 0.5, [0.62, 0.9], 0.2); void lerp;
  return K.out(env);
}
