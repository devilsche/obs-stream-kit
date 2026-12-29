/* Race – Umbau des Impala SS von 1964 zum bewaffneten Straßenkreuzer (cars.json: kit = diese Datei, parts = "impala"): Rammschild aus gelochtem
 * Stahlblech mit Gummileisten, Lüftungsgitter in der Haube, Waffenplatte, einzelner dicker Seitenauspuff, verchromte Stahlfelgen mit Radkappen
 * und schmalem Weißwandring, hinten 29 cm breit. Gemeinsames in race_kit_nice.mjs. */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as N from './race_kit_nice.mjs';
import { split } from './race_kit_split.mjs';
import { replace, steelWheel, drum } from './race_kit_wheels.mjs';
const { Kit, box, cyl, crease } = B;
// Blech mit runden Ecken und Löchern, steht quer zur Fahrtrichtung
function sheet(K, m, w, h, r, holes, at, tilt = 0, t = 0.012) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  for (const [a, b, q] of holes) { const p = new THREE.Path(); p.absarc(a, b, q, 0, Math.PI * 2, true); s.holes.push(p); } const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 2, curveSegments: 16 }).translate(0, 0, -t / 2); g.deleteAttribute('uv'); K.add(m, crease(g, 30), at, [tilt, 0, 0]);
}
function impala(K, env) {
  N.finish(K, { gummi2: [null, '#131315', 0, 0.85], weisswand: [null, '#e8e5dc', 0, 0.6], schild: [null, '#8d9296', 0.85, 0.38] });
  const RF = 0.316, RR = 0.33; for (const k in env.W) { const v = k[0] === 'F', R = v ? RF : RR; N.setWheel(env, k, R); if (v) N.arch(env, k, R + 0.012, { fall: 0.06, from: 0.12, soft: 120 }); }
  split(K, env, (g) => /black$/.test(g.name) && !g.inn, ({ lo, hi }) => (hi[1] < 0.76 && hi[2] - lo[2] > 0.85 && hi[2] - lo[2] < 1 && hi[0] - lo[0] > 0.4 && hi[0] - lo[0] < 0.6 ? false : null));
  B.wells(K, env, B.skinOf(env, (g) => g.role === 'paint' || (!g.inn && /(chrome|frame)$/.test(g.name))), [0.5, 0.52], 0.74, 0.6, [0.74, 0], 0.3); const S = T.sonde(env);
  // Rammschild: zwei Pfosten mit Gummileisten, dazwischen gelochte Bleche, Querrohr oben, Streben durch die Stoßstange an den Rahmen
  const z = 2.43; for (const s of [1, -1]) { K.add('gestell', box(0.05, 0.56, 0.05, 0.008, [6, 8, 6]), [s * 0.36, 0.46, z]); K.add('gummi2', box(0.036, 0.5, 0.022, 0.008, [6, 8, 6]), [s * 0.36, 0.45, z + 0.034]); for (let i = 0; i < 4; i++) K.add('zink', cyl(0.006, 0.006, 0.006, 6).rotateX(Math.PI / 2), [s * 0.36, 0.25 + i * 0.133, z + 0.046]);
    N.rod(K, [s * 0.36, 0.3, z], [s * 0.36, 0.3, 2.02], 0.026); N.joint(K, [s * 0.36, 0.3, 2.278], [0, 0, 1], 0.056); N.rod(K, [s * 0.36, 0.62, z], [s * 0.4, 0.4, 2.12], 0.016);
    N.bar(K, [[s * 0.36, 0.25, z], [s * 0.55, 0.25, z - 0.012], [s * 0.74, 0.255, z - 0.05], [s * 0.86, 0.265, z - 0.12], [s * 0.9, 0.275, z - 0.24]], 0.027); }
  sheet(K, 'schild', 0.68, 0.17, 0.02, [-0.24, -0.12, 0, 0.12, 0.24].map((x) => [x, 0, 0.036]), [0, 0.275, z]); N.bar(K, [[-0.36, 0.72, z], [0, 0.725, z + 0.004], [0.36, 0.72, z]], 0.025); N.rod(K, [-0.36, 0.52, z], [0.36, 0.52, z], 0.018);
  for (const s of [1, -1]) K.add('gestell', B.ball(0.03, 18), [s * 0.36, 0.735, z]);
  N.mount(K, S, { z: 1.4, up: 0.045 }); for (const s of [1, -1]) T.vent(K, S, { x: s * 0.43, z: 1.88, w: 0.26, l: 0.3, slats: 5, taper: 0.86, frame: 'gestell' });
  for (const s of [1, -1]) N.sidepipe(K, S, s, { z: [0.92, -0.9], y: 0.165, x: 0.925, r: 0.05, n: 1, out: 0.02 });
  for (const k in env.W) { const v = k[0] === 'F', X = v ? 0.795 : 0.775, o = { R: v ? RF : RR, rim: 0.193, w: v ? 0.215 : 0.29, dish: v ? 0.03 : 0.085, holes: 12, nuts: 5, cap: 0.082, paint: 'chrome', hub: 0.092, blocks: 56, grooves: 4 }, q = env.W[k]; q.c[0] = Math.sign(q.c[0]) * X; replace(env, k, (P, H, { x, y, z: c, side }) => { steelWheel(P, x, y, c, side, o); N.whitewall(P, x, y, c, side, o, 0.26, 0.4); drum(H, x, y, c, side, o); }); }
}
export function build(name, env) { const K = new Kit(name); impala(K, env); return K.out(env); }
