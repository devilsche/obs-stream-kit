/* Race – Umbau des Pontiac Bonneville von 1958 zum bewaffneten Straßenkreuzer (cars.json: kit = diese Datei, parts = "bonneville"): Rammbügel aus drei
 * Chromrohren an vier Stahlschwertern mit zwei Spitzkegeln, je ein dickes Seitenrohr mit Düse, hintere Radabdeckungen wie ab Werk,
 * polierte Räder mit gerippter Trommel und acht Bolzen, hinten 28 cm breit. Gemeinsames in race_kit_nice.mjs. */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as N from './race_kit_nice.mjs';
import { split } from './race_kit_split.mjs';
import { replace, tyre, drum } from './race_kit_wheels.mjs';
const { Kit, box, cyl, torus, ball, crease, TAU } = B, v2 = (p) => p.map(([a, b]) => new THREE.Vector2(a, b));
// Rad: poliertes Tiefbett, gerippte Leichtmetalltrommel, acht Bolzen, Nabenkappe; Achse = x, s = Außenseite
function wheel(K, x, y, z, s, o) {
  const { R, rim, w, dish } = o, h = w / 2 * 0.8, f = h - dish, P = (r, a, q) => [x + s * q, y + Math.sin(a) * r, z + Math.cos(a) * r]; tyre(K, x, y, z, o);
  const bed = [[rim + 0.013, -h], [rim + 0.012, -h + 0.007], [rim - 0.003, -h + 0.011], [rim - 0.012, -h * 0.4], [rim - 0.012, h * 0.4], [rim - 0.003, h - 0.011], [rim + 0.012, h - 0.007], [rim + 0.013, h], [rim + 0.004, h + 0.002], [rim - 0.013, h - 0.013], [rim - 0.02, h * 0.4], [rim - 0.02, -h * 0.4], [rim - 0.013, -h + 0.013], [rim + 0.004, -h - 0.002], [rim + 0.013, -h]];
  K.add('chrome', crease(new THREE.LatheGeometry(v2(bed), 72).rotateZ(-Math.PI / 2), 30), [x, y, z]);
  const lathe = (m, pts, deg = 30, n = 72) => K.add(m, crease(new THREE.LatheGeometry(v2(pts.map(([r, q]) => [r, f + q])).reverse(), n).rotateZ(-Math.PI / 2), deg), [x, y, z], s > 0 ? [0, 0, 0] : [0, Math.PI, 0]);
  lathe('tief', [[0.05, 0.004], [rim - 0.019, 0.004], [rim - 0.019, -0.012]]);                                                   // dunkler Grund zwischen den Rippen
  lathe('chrome', [[rim - 0.052, 0.004], [rim - 0.05, 0.016], [rim - 0.036, 0.02], [rim - 0.018, 0.012], [rim - 0.018, -0.004]]);   // Ring mit den Bolzen
  lathe('chrome', [[0.0001, 0.05], [0.026, 0.048], [0.044, 0.04], [0.05, 0.03], [0.053, 0.026], [0.066, 0.024], [0.07, 0.018], [0.07, 0.002]]);
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, l = rim - 0.05 - 0.068; K.add('rippe', box(0.02, 0.0052, l + 0.004, 0.0018, [4, 4, 4]).translate(0, 0, 0.068 + l / 2).rotateX(-a), [x + s * (f + 0.01), y, z]); }
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, p = P(rim - 0.035, a, f + 0.024); K.add('rippe', cyl(0.0095, 0.0115, 0.016, 6).rotateZ(-s * Math.PI / 2), p); K.add('rippe', ball(0.0072, 12), P(rim - 0.035, a, f + 0.032)); }
  K.add('rot', torus(0.04, 0.0022, 8, 48).rotateY(Math.PI / 2), [x + s * (f + 0.0425), y, z]); K.add('tief', cyl(0.004, 0.004, 0.026, 8).rotateX(Math.PI / 2), P(rim - 0.028, 0.196, f + 0.03));
}
function bonneville(K, env) {
  N.finish(K, { rippe: [null, '#b9bdc2', 0.95, 0.24], rot: [null, '#9c1017', 0.1, 0.35], schwert: [null, '#2a2c30', 0.7, 0.4] });
  const RF = 0.328, RR = 0.35; for (const k in env.W) { const v = k[0] === 'F', R = v ? RF : RR; N.setWheel(env, k, R); if (v) N.arch(env, k, R + 0.012, { fall: 0.08, from: 0.12, soft: 120 }); }   // hinten bleibt die tiefe Schürze
  // Bodenblech des Modells reicht in die breiten Hinterreifen: dort weg, neue Radkästen decken die Stelle ab
  split(K, env, (g) => /camarobottom|impala_body/.test(g.name), ({ c }) => (Math.abs(c[0]) > 0.5 && Math.hypot(c[1] - RR, c[2] - env.wheels.RL.z) < RR + 0.05 ? false : null));
  B.wells(K, env, B.skinOf(env, (g) => g.role === 'paint' || (!g.inn && /crome|bron|flanke/.test(g.full + g.name))), [0.5, 0.5], 0.78, 0.6, [0.76, 0], 0.3); const S = T.sonde(env);
  // Rammbügel: drei gebogene Chromrohre vor Grill und Stoßstange, vier senkrechte Schwerter, Kegel; Träger enden in der Stoßstange
  const zf = (x) => 2.505 - 0.24 * x * x, row = [[0.27, 0.8, 0.03], [0.42, 0.62, 0.024], [0.55, 0.6, 0.024]];
  for (const [y, X, r] of row) N.bar(K, Array.from({ length: 13 }, (_, i) => { const x = X * (1 - i / 6); return [x, y, zf(x)]; }), r, 'rohrchrom');
  for (const s of [1, -1]) {
    for (const x of [0.2, 0.52]) {
      const z = zf(x), a = s * Math.atan(0.48 * x), sh = new THREE.Shape(v2([[-0.035, 0.215], [0.05, 0.235], [0.062, 0.3], [0.05, 0.45], [0.036, 0.57], [0.008, 0.605], [-0.03, 0.6], [-0.05, 0.5], [-0.06, 0.32]])), g = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2 }).translate(0, 0, -0.006).rotateY(-Math.PI / 2); g.deleteAttribute('uv'); K.add('schwert', g, [s * x, 0, z], [0, a, 0]);
      N.rod(K, [s * x, 0.3, z - 0.03], [s * x, 0.3, 2.1], 0.024); N.joint(K, [s * x, 0.3, z - 0.075], [0, 0, 1], 0.05);
    }
    const X = 0.66, z = zf(X), c = new THREE.LatheGeometry(v2([[0.001, 0.16], [0.008, 0.155], [0.03, 0.09], [0.043, 0.035], [0.047, 0], [0.05, -0.012], [0.05, -0.024], [0.001, -0.024]]).reverse(), 40).rotateX(Math.PI / 2); K.add('rohrchrom', crease(c, 30), [s * X, 0.27, z + 0.028], [0, s * 0.3, 0]);
    N.bar(K, [[s * 0.8, 0.27, zf(0.8)], [s * 0.88, 0.275, 2.29], [s * 0.93, 0.29, 2.19], [s * 0.945, 0.31, 2.06]], 0.024, 'rohrchrom');
    N.sidepipe(K, S, s, { z: [0.92, -0.76], y: 0.2, x: 0.9, r: 0.05, n: 1 });
  }
  for (const k in env.W) { const v = k[0] === 'F', o = { R: v ? RF : RR, rim: 0.195, w: v ? 0.215 : 0.28, dish: v ? 0.045 : 0.095, blocks: 56, grooves: 4 }, q = env.W[k]; q.c[0] = Math.sign(q.c[0]) * (v ? 0.77 : 0.7); replace(env, k, (P, H, { x, y, z, side }) => { Object.assign(P.mats, { rippe: K.mats.rippe, rot: K.mats.rot }); wheel(P, x, y, z, side, o); drum(H, x, y, z, side, { ...o, dish: o.dish + 0.05 }); }); }
}
export function build(name, env) { const K = new Kit(name); bonneville(K, env); return K.out(env); }
