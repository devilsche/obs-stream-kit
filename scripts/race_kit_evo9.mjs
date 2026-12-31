/* Race – Mitsubishi Lancer Evolution IX (cars.json: kit = diese Datei, parts = "evo9"): Das Quellmodell ist 9 cm zu breit; die Außenhaut rückt je Seite
 * nach innen (Mitte und Innenraum bleiben), die Räder gehen mit und stehen danach links wie rechts gleich weit außen. Maße in Autoachsen: +x links, +y oben, +z vorn, Meter. */
import * as B from './race_bus_parts.mjs';
import { bend, smooth } from './race_kit_shape.mjs';
export function build(name, env) {
  const K = new B.Kit(name), D = 0.044; bend(env, (x) => [-Math.sign(x) * D * smooth(0.35, 0.86, Math.abs(x)), 0, 0]);
  for (const k in env.W) { const w = env.W[k], d = Math.sign(w.c[0]) * 0.752 - w.c[0]; w.c[0] += d; w.lo[0] += d; w.hi[0] += d; for (const g of [...env.groups[k], ...(env.groups['hub' + k] || [])]) { g.P = Float32Array.from(g.P, (v, i) => (i % 3 ? v : v + d)); g.lo[0] += d; g.hi[0] += d; } env.wheels[k].x += d; }
  return K.out(env);
}
