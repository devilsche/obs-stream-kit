/* Race – Umbau des Bel Air von 1957 zum bewaffneten Straßenkreuzer (cars.json: kit = diese Datei, parts = "belair"): dunkler Rohrbügel vor dem Grill,
 * Tropfenhutze, Waffenplatte, verchromter Seitenauspuff, fünfspeichige Chromfelgen, hinten 30 cm breite Reifen. Gemeinsames in race_kit_nice.mjs. */
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as N from './race_kit_nice.mjs';
import { split } from './race_kit_split.mjs';
const { Kit } = B;
function belair(K, env) {
  N.finish(K);
  // Räder zuerst: tiefer gelegt säße der Reifen im Blech, also Radausschnitt vorn aufziehen, hinten bleibt die tiefe Schürze; Innenkotflügel neu
  const RF = 0.326, RR = 0.345; for (const k in env.W) { const v = k[0] === 'F', R = v ? RF : RR; N.setWheel(env, k, R); if (v) N.arch(env, k, R + 0.026); }
  split(K, env, (g) => /black$/.test(g.name) && !g.inn, ({ lo, hi }) => (hi[1] < 0.72 && hi[2] - lo[2] > 1 && hi[2] - lo[2] < 1.15 && hi[0] - lo[0] < 0.6 && hi[0] - lo[0] > 0.4 ? false : null));
  B.wells(K, env, B.skinOf(env, (g) => g.role === 'paint' || (!g.inn && /(chrome|frame)$/.test(g.name))), [0.46, 0.5], 0.76, 0.6, [0.76, 0], 0.3); const S = T.sonde(env);
  // Rammbügel: unten ein schweres Rohr um die Stoßstange, darüber ein Bügel vor dem Grill, zwei Pfosten, Flansche in der Stoßstange
  const low = 0.3; N.bar(K, [[0.83, 0.32, 2.1], [0.77, 0.31, 2.23], [0.62, low, 2.315], [0.4, low, 2.37], [0, low, 2.385], [-0.4, low, 2.37], [-0.62, low, 2.315], [-0.77, 0.31, 2.23], [-0.83, 0.32, 2.1]], 0.034);
  N.bar(K, [[0.5, low, 2.35], [0.5, 0.42, 2.36], [0.485, 0.56, 2.345], [0.42, 0.62, 2.335], [0.3, 0.63, 2.34], [0, 0.63, 2.345], [-0.3, 0.63, 2.34], [-0.42, 0.62, 2.335], [-0.485, 0.56, 2.345], [-0.5, 0.42, 2.36], [-0.5, low, 2.35]], 0.027);
  for (const s of [1, -1]) { N.rod(K, [s * 0.17, low, 2.38], [s * 0.17, 0.63, 2.343], 0.022); N.rod(K, [s * 0.17, low, 2.375], [s * 0.17, low, 2.0], 0.026); N.joint(K, [s * 0.17, low, 2.282], [0, 0, 1], 0.055); N.rod(K, [s * 0.485, 0.56, 2.345], [s * 0.485, 0.42, 2.12], 0.016); }
  N.mount(K, S, { z: 1.36, up: 0.042 });
  T.dome(K, S, { z: [2.02, 1.6], w: [0.34, 0.26], h: 0.075, offen: 'vorn', roof: 0.2 });
  const I = T.sonde(env, (g) => g.inn), fy = I.top(0.105, 0.47); console.log('Brett', fy, I.top(0.105, 0.44), I.top(0.105, 0.52)); N.tach(K, [0.105, 1.055, 0.44], [0, 0.14, -0.99], 0.042, [0.105, Math.min(fy, 1.02) - 0.004, 0.475]);
  for (const s of [1, -1]) N.sidepipe(K, S, s, { z: [0.86, -0.86], y: 0.215, x: 0.895, r: 0.042, n: 2 });
  for (const k in env.W) { const v = k[0] === 'F'; T.alloy(env, k, { R: v ? RF : RR, rim: 0.2, w: v ? 0.21 : 0.29, x: v ? 0.772 : 0.738, dish: v ? 0.045 : 0.095, spokes: 5, wide: 0.075, bow: 0.02, hub: 0.066, cone: v ? 0 : 0.01, cal: '#2a2b2e', colors: { face: '#c9ccd0', metal: 1, rough: 0.16, lip: '#d2d5d8', lipMetal: 1, lipRough: 0.12, cap: '#1c1d20' } }); }
}
export function build(name, env) { const K = new Kit(name); belair(K, env); return K.out(env); }
