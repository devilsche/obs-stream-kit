/* Race – Umbau der Chevelle SS 454 von 1970 zum bewaffneten Straßenkreuzer (cars.json: kit = diese Datei, parts = "chevelle"): Rammschutz aus zwei gelochten
 * Stahlplatten mit Rohren und Zusatzscheinwerfern, helle Rallyestreifen, Haubenhalter, Waffenplatte, je ein dickes Seitenrohr, dunkle Fünfspeichenfelgen mit
 * Chrombett, hinten 30 cm breite Reifen. Gemeinsames in race_kit_nice.mjs. */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as N from './race_kit_nice.mjs';
import { split } from './race_kit_split.mjs';
import { bend } from './race_kit_shape.mjs';
const { Kit, crease } = B;
function chevelle(K, env) {
  N.finish(K, { streif: [null, '#e9e6dc', 0.25, 0.38] });
  // Räder zuerst: Radausschnitte auf die neuen Reifen aufziehen, Radhäuser neu. Der Unterboden stand 6 cm über dem Teppich
  const RF = 0.328, RR = 0.348; for (const k in env.W) { const R = k[0] === 'F' ? RF : RR; N.setWheel(env, k, R); N.arch(env, k, R + 0.042); }
  bend(env, (x, y, z) => (Math.abs(x) < 0.62 && z > -0.5 && z < 0.95 && y > 0.235 && y < 0.36 ? [0, 0.235 - y, 0] : null), (g) => /undercarriage/.test(g.name));
  // Teppich und Verkleidung der Rückbank ragten in die hinteren Radhäuser
  bend(env, (x, y, z) => (Math.abs(x) > 0.57 && z < 0 && Math.hypot(y - RR, z - env.wheels.RL.z) < RR + 0.07 ? [Math.sign(x) * 0.57 - x, 0, 0] : null), (g) => g.inn);
  split(K, env, (g) => /black$/.test(g.name) && !g.inn, ({ lo, hi }) => (hi[1] < 0.76 && hi[2] - lo[2] > 0.75 && hi[2] - lo[2] < 1 && hi[0] - lo[0] < 0.6 && hi[0] - lo[0] > 0.3 ? false : null));
  B.wells(K, env, B.skinOf(env, (g) => g.role === 'paint'), [0.44, 0.48], 0.78, 0.6, [0.78, 0], 0.3); const S = T.sonde(env);
  // Rammschutz: zwei gelochte Platten, unten schweres Rohr um die Ecken, oben ein Querrohr, dahinter Streben durch die Stoßstange an den Rahmen
  const low = 0.33; N.bar(K, [[0.88, 0.37, 2.06], [0.84, 0.35, 2.2], [0.7, low, 2.335], [0.45, low, 2.42], [0, low, 2.445], [-0.45, low, 2.42], [-0.7, low, 2.335], [-0.84, 0.35, 2.2], [-0.88, 0.37, 2.06]], 0.036);
  N.bar(K, [[0.6, low, 2.372], [0.6, 0.5, 2.375], [0.585, 0.63, 2.355], [0.52, 0.69, 2.352], [0.4, 0.7, 2.37], [0, 0.7, 2.395], [-0.4, 0.7, 2.37], [-0.52, 0.69, 2.352], [-0.585, 0.63, 2.355], [-0.6, 0.5, 2.375], [-0.6, low, 2.372]], 0.024);
  for (const s of [1, -1]) {
    const g = new THREE.Shape(); [[2.33, 0.27], [2.47, 0.27], [2.5, 0.34], [2.45, 0.62], [2.43, 0.74], [2.37, 0.76], [2.345, 0.6]].forEach(([z, y], i) => (i ? g.lineTo(z, y) : g.moveTo(z, y))); g.closePath();
    for (const [z, y, r] of [[2.41, 0.4, 0.026], [2.408, 0.49, 0.023], [2.402, 0.57, 0.02], [2.398, 0.64, 0.017]]) { const o = new THREE.Path(); o.absarc(z, y, r, 0, Math.PI * 2, true); g.holes.push(o); }
    const p = new THREE.ExtrudeGeometry(g, { depth: 0.014, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 20 }).rotateY(-Math.PI / 2); p.deleteAttribute('uv'); K.add('gestell', crease(p, 30), [s * 0.215 + 0.007, 0, 0]);
    N.rod(K, [s * 0.215, low, 2.4], [s * 0.215, low, 1.95], 0.026); N.joint(K, [s * 0.215, 0.45, 2.352], [0, 0, 1], 0.055); N.rod(K, [s * 0.215, 0.45, 2.36], [s * 0.215, 0.45, 2.2], 0.022); N.rod(K, [s * 0.6, 0.5, 2.375], [s * 0.6, 0.45, 2.15], 0.016);
    // Zusatzscheinwerfer auf dem unteren Rohr
    N.rod(K, [s * 0.4, low, 2.42], [s * 0.4, 0.42, 2.415], 0.012); T.eye(K, [s * 0.4, 0.47, 2.44], [0, 0, 1], 0.068, { ring: 'rohrchrom', bowl: 'rohrchrom', deep: 0.055, led: false });
  }
  // Streifen auf Haube und Kofferdeckel, Haubenhalter vorn
  for (const s of [1, -1]) { T.drape(K, 'streif', S, (u, v) => [s * (0.13 + u * 0.17), 2.12 - v * 1.08], 10, 60, 0.0022); T.drape(K, 'streif', S, (u, v) => [s * (0.13 + u * 0.17), -2.08 - v * 0.44], 10, 26, 0.0022); }
  T.pins(K, S, [[0.5, 1.98]]);
  K.gun = N.mount(K, S, { z: 1.38, up: 0.045 }); console.log('gun', K.gun);
  for (const s of [1, -1]) N.sidepipe(K, S, s, { z: [1.0, -0.84], y: 0.192, x: 0.868, r: 0.052, n: 1 });
  for (const k in env.W) { const v = k[0] === 'F'; T.alloy(env, k, { R: v ? RF : RR, rim: 0.2, w: v ? 0.215 : 0.29, x: v ? 0.77 : 0.748, dish: v ? 0.05 : 0.1, spokes: 5, wide: 0.088, bow: 0.024, hub: 0.07, cone: 0, cal: '#8d1a16', colors: { face: '#3b3d41', metal: 0.85, rough: 0.34, lip: '#d2d5d8', lipMetal: 1, lipRough: 0.12, cap: '#c9ccd0' } }); }
}
export function build(name, env) { const K = new Kit(name); chevelle(K, env); return K.out(env); }
