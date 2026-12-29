/* Race – Umbau des Eldorado Biarritz von 1959 zum bewaffneten Straßenkreuzer (cars.json: kit = diese Datei, parts = "eldorado"): keilförmiger
 * Rammpflug mit Chromrippen und Zähnen, verchromter Überrollbügel hinter den Vordersitzen, Waffenplatte, Doppelhutze, dreifacher Seitenauspuff,
 * Drahtspeichenräder mit Weißwandring; Heckflossen und Radabdeckungen bleiben. Gemeinsames in race_kit_nice.mjs. */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as N from './race_kit_nice.mjs';
import { split } from './race_kit_split.mjs';
import { replace, tyre, drum } from './race_kit_wheels.mjs';
const { Kit, box, cyl, torus, ball, crease, TAU } = B;
// Drahtspeichenrad: poliertes Bett, 48 Speichen in zwei gekreuzten Lagen, Nabe mit Flügelmutter; Achse = x
function wire(K, x, y, z, s, o) {
  const { R, rim, w, dish } = o, h = w / 2 * 0.8, f = h - dish; tyre(K, x, y, z, o); N.whitewall(K, x, y, z, s, o, 0.2, 0.56);
  const bed = [[rim + 0.013, -h], [rim + 0.012, -h + 0.007], [rim - 0.003, -h + 0.011], [rim - 0.012, -h * 0.4], [rim - 0.012, h * 0.4], [rim - 0.003, h - 0.011], [rim + 0.012, h - 0.007], [rim + 0.013, h], [rim + 0.004, h + 0.002], [rim - 0.013, h - 0.013], [rim - 0.02, h * 0.4], [rim - 0.02, -h * 0.4], [rim - 0.013, -h + 0.013], [rim + 0.004, -h - 0.002], [rim + 0.013, -h]];
  K.add('chrome', crease(new THREE.LatheGeometry(bed.map(([a, b]) => new THREE.Vector2(a, b)), 72).rotateZ(-Math.PI / 2), 30), [x, y, z]);
  const P = (r, a, q) => [x + s * q, y + Math.sin(a) * r, z + Math.cos(a) * r], ro = rim - 0.018, n = 24;
  for (let i = 0; i < n; i++) { const a = i / n * TAU, t = (i % 2 ? 1 : -1) * 0.34; N.rod(K, P(0.05, a + t, f + 0.03), P(ro, a, f - 0.012), 0.0026, 'chrome'); N.rod(K, P(0.056, a + TAU / n / 2 - t, f - 0.055), P(ro, a + TAU / n / 2, f - 0.03), 0.0026, 'chrome'); }
  const hub = [[0.0001, 0.05], [0.026, 0.049], [0.034, 0.042], [0.036, 0.034], [0.054, 0.031], [0.056, 0.026], [0.043, 0.018], [0.041, -0.044], [0.06, -0.052], [0.06, -0.06], [0.03, -0.064]].map(([r, q]) => new THREE.Vector2(r, f + q)).reverse(), g = new THREE.LatheGeometry(hub, 48).rotateZ(-Math.PI / 2); K.add('chrome', crease(g, 35), [x, y, z], s > 0 ? [0, 0, 0] : [0, Math.PI, 0]);
  for (const q of [0, 1, 2]) { const a = q / 3 * TAU; N.rod(K, P(0.018, a, f + 0.046), P(0.056, a, f + 0.052), 0.0075, 'chrome'); K.add('chrome', ball(0.0095, 12), P(0.056, a, f + 0.052)); }
  K.add('tief', cyl(0.004, 0.004, 0.03, 8).rotateX(Math.PI / 2), P(rim - 0.03, 0.13, f + 0.012));   // Ventil
}
function eldorado(K, env) {
  N.finish(K, { schild: [null, '#24262a', 0.6, 0.42] });
  const RF = 0.328, RR = 0.34; for (const k in env.W) { const v = k[0] === 'F', R = v ? RF : RR; N.setWheel(env, k, R); if (v) N.arch(env, k, R + 0.014, { fall: 0.09, from: 0.12, soft: 200 }); }
  split(K, env, (g) => /black$/.test(g.name) && !g.inn, ({ lo, hi }) => (hi[1] < 0.75 && hi[2] - lo[2] > 0.85 && hi[2] - lo[2] < 1.05 && hi[0] - lo[0] > 0.4 && hi[0] - lo[0] < 0.52 ? false : null));
  B.wells(K, env, B.skinOf(env, (g) => g.role === 'paint' || (!g.inn && /(chrome|frame)$/.test(g.name))), [0.52, 0.52], 0.76, 0.6, [0.76, 0], 0.3); const S = T.sonde(env);
  // Rammpflug: zwei Bleche treffen sich vorn in der Mitte, Rohre oben und unten, Rippen und Zähne aus Chrom, Träger in die Stoßstange
  const y0 = 0.19, y1 = 0.43, X = 0.64, za = 2.68, zb = 2.555, a = Math.atan((za - zb) / X), L = Math.hypot(X, za - zb), at = (t) => [t * X, za + (zb - za) * t], ya = 0.012;
  for (const s of [1, -1]) {
    K.add('schild', box(L, y1 - y0, 0.012, 0.004, [10, 8, 4]), [s * X / 2, (y0 + y1) / 2, (za + zb) / 2], [0, s * a, 0]);
    for (const [y, r] of [[y0, 0.02], [y1, 0.024]]) { N.rod(K, [0, y, za], [s * X, y, zb], r); K.add('gestell', ball(r, 16), [s * X, y, zb]); }
    N.rod(K, [s * X, y0, zb], [s * X, y1, zb], 0.018); N.bar(K, [[s * X, y0 + 0.02, zb], [s * 0.78, y0 + 0.02, zb - 0.03], [s * 0.9, y0 + 0.025, zb - 0.1], [s * 0.96, y0 + 0.035, zb - 0.24]], 0.022);
    for (let i = 0; i < 5; i++) { const [x, z] = at((i + 0.5) / 5); K.add('rohrchrom', box(0.022, y1 - y0 - 0.05, 0.016, 0.005, [6, 8, 6]), [s * x, (y0 + y1) / 2, z + ya], [0, s * a, 0]); const c = new THREE.CylinderGeometry(0.001, 0.02, 0.085, 20).translate(0, 0.0425, 0).rotateX(Math.PI / 2 + 0.28); K.add('rohrchrom', c, [s * x, y0, z + 0.012], [0, s * a, 0]); }
    const [x, z] = at(0.42); N.rod(K, [s * x, 0.33, z], [s * x, 0.33, 2.02], 0.026); N.joint(K, [s * x, 0.33, 2.47], [0, 0, 1], 0.052); N.rod(K, [s * x, y1, z], [s * x, 0.35, 2.3], 0.015);
  }
  for (const [y, r] of [[y0, 0.02], [y1, 0.024]]) K.add('gestell', ball(r * 1.15, 18), [0, y, za]); N.rod(K, [0, y0, za + 0.002], [0, y1, za + 0.002], 0.02, 'rohrchrom');
  N.mount(K, S, { z: 1.45, up: 0.045 }); for (const s of [1, -1]) T.dome(K, S, { x: s * 0.2, z: [2.12, 1.78], w: [0.22, 0.17], h: 0.055, offen: 'vorn', roof: 0.24 });
  // Überrollbügel hinter den Vordersitzen: Hauptbogen, Querrohr, Diagonale, Stützen in den Fond, Polster hinter dem Kopf
  const z = -0.63, top = 1.37, w = 0.6; N.bar(K, [[w, 0.27, z], [w, 0.8, z], [w, 1.16, z], [w - 0.03, 1.3, z], [w - 0.12, top, z], [0.25, top + 0.006, z], [-0.25, top + 0.006, z], [-w + 0.12, top, z], [-w + 0.03, 1.3, z], [-w, 1.16, z], [-w, 0.8, z], [-w, 0.27, z]], 0.024, 'rohrchrom');
  N.rod(K, [w, 0.86, z], [-w, 0.86, z], 0.019, 'rohrchrom'); N.rod(K, [-w + 0.02, 1.28, z], [w, 0.86, z], 0.019, 'rohrchrom');
  for (const s of [1, -1]) { N.rod(K, [s * (w - 0.05), 1.32, z], [s * 0.57, 0.38, -1.02], 0.019, 'rohrchrom'); N.joint(K, [s * w, 0.27, z], [0, 1, 0], 0.055, 6, 'gestell'); N.joint(K, [s * 0.57, 0.4, -1.01], [0, 1, 0], 0.045, 6, 'gestell'); K.add('gestell', cyl(0.036, 0.036, 0.3, 20).rotateZ(Math.PI / 2), [s * 0.36, top + 0.003, z]); }
  N.tach(K, [0.13, 1.066, 0.46], [0, 0.14, -0.99], 0.042, [0.13, 1.012, 0.495]);
  for (const s of [1, -1]) N.sidepipe(K, S, s, { z: [1.02, -1.02], y: 0.2, x: 0.945, r: 0.034, n: 3, gap: 0.074 });
  for (const k in env.W) { const v = k[0] === 'F', o = { R: v ? RF : RR, rim: 0.2, w: v ? 0.215 : 0.29, dish: v ? 0.045 : 0.09, blocks: 56, grooves: 4 }, q = env.W[k]; q.c[0] = Math.sign(q.c[0]) * (v ? 0.81 : 0.77); replace(env, k, (P, H, { x, y, z: c, side }) => { wire(P, x, y, c, side, o); drum(H, x, y, c, side, { ...o, dish: o.dish + 0.06 }); }); }
}
export function build(name, env) { const K = new Kit(name); eldorado(K, env); return K.out(env); }
