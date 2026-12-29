/* Race – kleine Halter für Lastwagen, deren Sitze im Quellmodell in der Luft hängen (cars.json: kit = diese Datei, parts = xf95 | ural | scania | vnl | r35),
 * dazu lose Leisten (scania) und Radteile, die beim Fahren stillstanden (vnl, r35).
 *   feet(K, m, S, w, d, y, up, [[x, z], …])   Kästen w × d vom gemessenen Boden unter der Höhe y bis zur Höhe up (kurz über der Unterkante des Polsters, das unten offen ist)
 * Maße in Autoachsen: +x links, +y oben, +z vorn, Ursprung am Boden zwischen den Achsen, Meter. */
import * as B from './race_bus_parts.mjs';
import { cast } from './race_ao.mjs';
import { split, pieces } from './race_kit_split.mjs';
const { Kit, box } = B, E = 1e-6;
function feet(K, m, S, w, d, y, up, at) {
  for (const [x, z] of at) { const a = y - cast(S, x, y, z, E, -1, E, 1); if (y - a > 0.6) throw new Error(`${K.name}: kein Boden bei ${x} ${z}`); console.log(K.name, 'Fuß', x, z, 'ab', a.toFixed(3)); K.add(m, box(w, up - a + 0.01, d, 0.006, [4, 4, 4]), [x, (up + a - 0.01) / 2, z]); }
}
const KITS = {
  // Sockel und Schienen unter beiden Sitzen
  xf95(K, env) {
    K.mats.sockel = ['plastic', '#1f2023']; K.mats.schiene = [null, '#4a4d51', 0.8, 0.4]; const S = B.skinOf(env, (g) => g.inn);
    for (const x of [0.815, -0.815]) { feet(K, 'sockel', S, 0.36, 0.36, 1.68, 1.8, [[x, 2.6]]); for (const s of [0.2, -0.2]) K.add('schiene', box(0.035, 0.03, 0.56, 0.005, [4, 4, 4]), [x + s * 0.8, 1.526, 2.6]); }
  },
  // Winkelfüße unter Sitz und Beifahrerbank
  ural(K, env) { K.mats.fuss = ['plastic', '#1d1e1b']; feet(K, 'fuss', B.skinOf(env, (g) => g.inn), 0.05, 0.4, 1.34, 1.4, [[0.27, 1.2], [0.67, 1.2], [-0.72, 1.2], [-0.003, 1.2]]); },
  // zwei lose Leisten hinter dem Kühlergrill, von keiner Seite zu sehen
  scania(K, env) { split(K, env, (g) => /^Object_36</.test(g.full), ({ lo, hi }) => (lo[0] > -0.57 && hi[0] < -0.25 && lo[1] > 0.83 && hi[1] < 0.93 && lo[2] > 3.05 && hi[2] < 3.09 ? false : null)); },
  // Naben und Radmuttern vorn stehen weiter hinaus als der Reifen und blieben deshalb an der Karosserie: ans Rad hängen, Maße des Rades bleiben
  vnl(K, { body, groups }) {
    let n = 0; for (const g of [...body]) { if (!/<base rim.*\|axle_eje$/.test(g.full) || Math.min(Math.abs(g.lo[0]), Math.abs(g.hi[0])) < 1.1) continue; const k = g.lo[0] > 0 ? 'FL' : 'FR'; body.splice(body.indexOf(g), 1); g.at = k; groups[k].push(g); n++; } if (n !== 2) throw new Error('vnl: Naben vorn ' + n);
  },
  // Die Felge hinten links steckt im Quellmodell in einem Netz mit Teilen des Innenraums: herauslösen und ans Rad hängen
  r35(K, env) {
    const g = env.body.find((q) => /^Object_64<.*\|Metallic$/.test(q.full)), [rim] = pieces(g, env).filter((s) => s.lo[0] > 0.6 && s.hi[1] < 0.7 && s.hi[2] < -1); if (!rim || rim.t < 1000) throw new Error('r35: Felge hinten links fehlt');
    const own = new Set(); for (let i = 0; i < rim.I.length; i += 3) own.add(rim.I.slice(i, i + 3).join()); const rest = []; for (let i = 0; i < g.I.length; i += 3) { const t = [g.I[i], g.I[i + 1], g.I[i + 2]]; if (!own.has(t.join())) rest.push(...t); }
    const off = [0, env.ground, env.mid], at = (v) => v.map((x, k) => x + off[k]); env.groups.RL.push({ ...g, I: Uint32Array.from(rim.I), lo: at(rim.lo), hi: at(rim.hi), at: 'RL', full: g.full + '|felge' }); g.I = Uint32Array.from(rest);
  }
};
export function build(name, env) { const K = new Kit(name); KITS[name](K, env); return K.out(env); }
