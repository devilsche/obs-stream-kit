/* Race – Ferrari LaFerrari (cars.json: kit = diese Datei, parts = "laferrari"): dichte Radkästen und schlankere Reifen mit eigenem Profil (die des
 * Quellmodells haben 45.000 Dreiecke je Stück); Felgen, Scheiben und Sättel bleiben.
 * Maße in Autoachsen: +x links, +y oben, +z vorn, Meter. */
import * as B from './race_bus_parts.mjs';
import { split } from './race_kit_split.mjs';
import { tyre, WHEEL_MATS } from './race_kit_wheels.mjs';
const { Kit } = B;
export function build(name, env) {
  const K = new Kit(name), { ground, mid, material } = env;
  // Innenkotflügel des Modells stehen im Weg des eingeschlagenen Reifens: weg, die neuen Radkästen decken die Stelle ab
  split(K, env, (g) => /\|(black|Under|under_carreage|Viper|wireframe_color_0xE056560)$/.test(g.full), ({ c }) => (Math.abs(c[0]) > 0.6 && Object.values(env.wheels).some((w) => Math.hypot(c[1] - w.y, c[2] - w.z) < w.r + 0.045) ? false : null));
  B.wells(K, env, B.skinOf(env, (g) => g.role === 'paint'), [0.62, 0.6], 0.74, 0.6, [0.72, 0], 0.3);
  for (const k in env.W) {
    const w = env.W[k], v = k[0] === 'F', P = new Kit('rad'), old = env.groups[k].filter((g) => /tread/.test(g.full)), R = (w.hi[1] - w.lo[1]) / 2; Object.assign(P.mats, WHEEL_MATS);
    tyre(P, w.c[0], w.c[1] - ground, w.c[2] - mid, { R, rim: v ? 0.262 : 0.278, w: v ? 0.29 : 0.312, blocks: 60, grooves: 4 });
    const neu = P.out({ ground, mid, material }); for (const g of neu) g.at = k; env.groups[k] = [...env.groups[k].filter((g) => !old.includes(g)), ...neu]; env.swap(old, neu);
  }
  return K.out(env);
}
