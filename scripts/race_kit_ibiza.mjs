/* Race – Seat Ibiza der 90er als Breitbau: Schürzen mit großem Einlass und Ladeluftkühler, gelbe Nebelleuchten, dunkle Scheinwerfer mit
 * Lichtring, runde Backen, Schweller, Dachflügel, weiße 15-Zoll-Tiefbettfelgen; innen Schalensitze, Käfig, neue Uhren und eigene Werkstoffe
 * (das Modell ist innen einfarbig). cars.json: kit = diese Datei, parts = "ibiza". Maße in Autoachsen (+x links, +z vorn, Boden 0). */
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as S from './race_kit_small.mjs';
import { split } from './race_kit_split.mjs';
import { slash, sheet, smooth } from './race_kit_shape.mjs';
const { Kit, box, cyl, torus, tube, lerp } = B;
const inside = (s, b) => [0, 1, 2].every((k) => s.lo[k] >= b[k] - 2e-3 && s.hi[k] <= b[k + 3] + 2e-3);

function aussen(K, env) {
  const is = (r) => (g) => r.test(g.name), paint = (g) => g.role === 'paint';
  // Firmenzeichen, Antenne, Heckwischer, alte Endrohre und Bremsreste, Lamellen in den Rückleuchten weg
  split(K, env, is(/material$/), () => false);
  split(K, env, is(/black$/), (s) => (s.hi[1] > 1.4 || inside(s, [-0.06, 0.78, -1.72, 0.06, 0.9, -1.64]) || inside(s, [-0.42, 0.95, -1.67, 0.03, 1.02, -1.57]) || inside(s, [0.28, 0.12, -1.65, 0.48, 0.23, -1.34]) || inside(s, [-0.05, 0.52, 1.94, 0.05, 0.6, 2.01]) || (s.hi[1] < 0.37 && s.hi[0] - s.lo[0] < 0.06 && Math.abs(Math.abs(s.lo[2] + s.hi[2]) / 2 - 1.2) < 0.17) ? false : null));
  split(K, env, is(/redglass$/), (s) => (s.hi[1] - s.lo[1] < 0.009 ? false : null));
  split(K, env, is(/chrome$/), (s) => (s.hi[1] < 0.34 || inside(s, [-0.52, 0.6, -1.78, 0.52, 0.71, -1.62]) ? false : s.lo[2] > 1.6 && s.hi[1] < 0.66 ? 'rauch' : null));
  split(K, env, (g) => g.role === 'clear', (s) => (s.lo[2] > 1.6 && s.lo[1] > 0.45 ? 'lampglas|glass' : null));
  // Spiegelgläser neu: das Modell hat sie als dicke Kissen
  split(K, env, (g) => g.role === 'mirror', () => false); for (const s of [1, -1]) B.mirror(K, [s * 0.84, 0.927, 0.52], [-s * 0.17, 0.03, -0.985], 0.142, 0.098, 'black', 0.03, 0.02); B.mirror(K, [0, 1.2, 0.262], [0.24, -0.08, -0.96], 0.19, 0.052, 'black', 0.02, 0.018);
  // unterhalb der neuen Schürzen alles gerade abschneiden
  const cut = (g) => !/interior/.test(g.name) && !/^(glass|mirror)$/.test(g.role), f = (x, y, z) => (z > 1.44 ? y - 0.5 : 1), r = (x, y, z) => (z < -1.42 ? y - 0.47 : 1);
  S.arches(K, env, [0.342, 0.342], 0.42, (g) => paint(g) || /black$/.test(g.name), 0.75); for (const g of env.body) if (cut(g)) { slash(g, env, f); slash(g, env, r); }
  split(K, env, cut, ({ c }) => (f(...c) < 0 || r(...c) < 0 ? false : null));
  const Q = T.sonde(env); for (const k in env.wheels) { const v = k[0] === 'F'; T.flare(K, 'lack', env, Q, k, { r: 0.036, h: 0.12, out: v ? 0.945 : 0.955, a: v ? [16, 22] : [22, 16], role: 'paint', bulge: 1, edge: 0.014, n: 64 }); }
  // Front
  const FP = [[0.94, 1.48], [0.936, 1.55], [0.9, 1.69], [0.8, 1.84], [0.6, 1.965], [0.3, 2.045], [0, 2.062]], L = S.way(FP, 90), on = (x) => L.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b))[1];
  T.trail(K, 'lack', L, [[-0.09, 0.385], [-0.01, 0.38], [0.008, 0.392], [0.016, 0.43], [0.012, 0.49], [-0.006, 0.518], [-0.09, 0.524]], { role: 'paint', deg: 40 }); S.shelf(K, 'lack', L, Q, { y: 0.52, yb: 0.545, inn: 0.03, max: 0.74, role: 'paint', squeeze: 0.86 });
  T.trail(K, 'matt', L.slice(2, -2), [[-0.17, 0.13], [-0.13, 0.13], [-0.13, 0.4], [-0.17, 0.4]]); T.trail(K, 'lack', L, [[-0.09, 0.128], [0.004, 0.124], [0.02, 0.134], [0.02, 0.165], [0.004, 0.192], [-0.03, 0.2], [-0.09, 0.204]], { role: 'paint', deg: 40 });
  T.trail(K, 'carbon', S.way(FP, 70), (t) => { const o = 0.05 + 0.045 * Math.sin(t * Math.PI); return [[-0.2, 0.1], [o, 0.096], [o + 0.004, 0.102], [o, 0.109], [-0.2, 0.126]]; });
  for (const s of [1, -1]) { for (const x of [0.485]) K.add('lack', box(0.03, 0.2, 0.1, 0.009, [4, 8, 6]), [s * x, 0.29, on(x) - 0.052], [0, 0, -s * 0.12], 'paint'); const a = Math.atan2(0.19, 0.26) * 0.95, z = on(0.665); K.add('matt', box(0.25, 0.19, 0.02, 0.006, [6, 6, 4]), [s * 0.64, 0.292, z - 0.085], [0, s * a, 0]); K.add('glanz', cyl(0.074, 0.06, 0.07, 36, true).rotateX(Math.PI / 2), [s * 0.655, 0.292, z - 0.048], [0, s * 0.3, 0]); K.add('nebel', B.ball(0.066, 28).scale(1, 1, 0.35), [s * 0.655, 0.292, z - 0.024], [0, s * 0.3, 0]); K.add('glanz', torus(0.071, 0.008, 10, 44), [s * 0.655, 0.292, z - 0.014], [0, s * 0.3, 0]); }
  K.add('kuehler', box(0.84, 0.16, 0.035, 0.008, [10, 6, 6]), [0, 0.292, 1.93]); for (let i = 0; i < 9; i++) K.add('alu', box(0.83, 0.0045, 0.006, 0.001, [4, 4, 4]), [0, 0.225 + i * 0.0168, 1.949]); for (const s of [1, -1]) K.add('alu', box(0.055, 0.17, 0.05, 0.014, [6, 6, 6]), [s * 0.43, 0.292, 1.925]);
  T.trail(K, 'gitter', L.filter(([x]) => Math.abs(x) < 0.47), [[-0.04, 0.287], [-0.022, 0.285], [-0.022, 0.294], [-0.04, 0.296]]); T.plate(K, [0, 0.448, 2.083], 0.4, 0.09); K.add('abschlepp', tube([[-0.38, 0.215, on(0.38) - 0.05], [-0.38, 0.212, on(0.38) + 0.025], [-0.38, 0.19, on(0.38) + 0.02], [-0.38, 0.186, on(0.38) - 0.04]], 0.008, 20, 8));
  for (const s of [1, -1]) { K.add('led', torus(0.045, 0.0042, 8, 44), [s * 0.545, 0.574, 1.872], [-0.3, s * 0.42, 0]); K.add('led', torus(0.036, 0.0038, 8, 40), [s * 0.43, 0.573, 1.902], [-0.3, s * 0.25, 0]); K.add('linse', B.ball(0.03, 22).scale(1, 1, 0.5), [s * 0.545, 0.574, 1.86], [-0.3, s * 0.42, 0]); K.add('linse', B.ball(0.025, 22).scale(1, 1, 0.5), [s * 0.43, 0.573, 1.89], [-0.3, s * 0.25, 0]); if (s > 0) { T.dome(K, Q, { z: [1.46, 0.98], w: [0.46, 0.4], h: 0.052, offen: 'vorn', roof: 0.16 }); T.pins(K, Q, [[0.48, 1.6]]); } }
  // Schweller
  for (const s of [1, -1]) { const w = [[0.79, -0.82], [0.795, -0.4], [0.795, 0], [0.795, 0.4], [0.79, 0.82]].map(([x, z]) => [s * x, z]), p = s > 0 ? w : w.slice().reverse(); T.trail(K, 'lack', p, [[-0.03, 0.128], [0.1, 0.13], [0.118, 0.142], [0.114, 0.185], [0.076, 0.235], [0.014, 0.262], [-0.03, 0.266]], { deg: 40, role: 'paint' }); T.trail(K, 'carbon', p, [[-0.03, 0.1], [0.126, 0.097], [0.138, 0.105], [0.131, 0.12], [0.1, 0.132], [-0.03, 0.132]], { deg: 40 }); }
  // Heck
  const R = S.way([[-0.95, -1.49], [-0.945, -1.56], [-0.905, -1.68], [-0.8, -1.775], [-0.6, -1.838], [-0.3, -1.87], [0, -1.878]], 90);
  T.trail(K, 'lack', R, [[-0.09, 0.262], [0, 0.26], [0.014, 0.272], [0.018, 0.36], [0.01, 0.45], [-0.01, 0.485], [-0.09, 0.492]], { role: 'paint', deg: 40 }); S.shelf(K, 'lack', R, Q, { y: 0.487, yb: 0.53, end: -1, inn: 0.03, max: 0.74, role: 'paint', squeeze: 0.84 }); T.trail(K, 'matt', R.slice(3, -3), [[-0.1, 0.15], [-0.04, 0.15], [-0.02, 0.272], [-0.1, 0.272]]);
  T.diffuser(K, { w: 1.24, y: [0.115, 0.255], z: [-1.5, -1.94], fins: 6 }); T.pipe(K, [0.44, 0.29, -1.66], [0.44, 0.285, -1.96], 0.055); T.pipe(K, [-0.44, 0.29, -1.66], [-0.44, 0.285, -1.96], 0.055); T.plate(K, [0, 0.38, -1.902], 0.44, 0.095);
  T.wing(K, { w: 1.22, at: [1.4, -1.27], chord: 0.29, t: 0.1, ang: 8, drop: 0.025, sweep: 0.05, gurney: 0.013, ends: [0.04, 0.1], feet: [-0.36, 0.36].map((x) => [x, (Q.top(x, -1.34) ?? 1.3) - 0.004, -1.34]) });
}

function innen(K, env) {
  // Hülle nach Lage in Himmel, Boden, Türen trennen; Sitze, Bank, Lenkrad und Uhrenhaube ersetzen
  for (const g of env.body) if (/interior$/.test(g.name)) slash(g, env, (x, y) => y - 0.89);
  split(K, env, (g) => /interior$/.test(g.name), (s) => { const { c, n } = s, w = s.hi[0] - s.lo[0]; if (inside(s, [-0.1, 1.15, 0.24, 0.11, 1.26, 0.38])) return c[1] > 1.215 && c[2] > 0.27 ? 'griff' : false; if (w > 1.3 && s.hi[1] > 1.2) return c[1] < 0.4 && n[1] > 0.5 ? 'matte' : c[1] < 0.86 && Math.abs(n[0]) > 0.7 ? 'tuer' : c[1] > 0.89 ? 'himmel' : 'blech'; if (w > 1.2 && s.lo[1] > 0.6) return 'brett'; if (Math.abs(s.lo[0] + s.hi[0]) < 0.06 && s.hi[2] > 0.9) return 'konsole'; if (w > 1.3) return 'matte'; return false; });
  sheet(K, 'matte', (u, v) => [lerp(-0.66, 0.66, u), 0.296, lerp(-1.5, -0.12, v)], 8, 12, [0, 1, 0]); for (const s of [1, -1]) for (let i = 0; i < 7; i++) K.add('gummi2', box(0.32, 0.004, 0.012, 0.0015, [4, 4, 4]), [s * 0.36, 0.275, 0.4 + i * 0.045]);
  // Türtafeln
  for (const s of [1, -1]) { sheet(K, 'tuer2', (u, v) => { const e = Math.min(u, 1 - u, v * 0.4, (1 - v) * 0.4); return [s * (0.662 - 0.014 * smooth(0, 0.05, e)), lerp(0.46, 0.74, v), lerp(-0.35, 0.45, u)]; }, 24, 12, [-s, 0, 0], 'part', 40); K.add('griff', box(0.05, 0.035, 0.36, 0.014, [6, 6, 8]), [s * 0.638, 0.68, 0.02]); K.add('alu', box(0.012, 0.024, 0.1, 0.005), [s * 0.645, 0.79, 0.28]); K.add('griff', torus(0.062, 0.005, 10, 40).rotateY(Math.PI / 2), [s * 0.657, 0.5, 0.52]); K.add('gitter', cyl(0.058, 0.058, 0.008, 36).rotateZ(Math.PI / 2), [s * 0.657, 0.5, 0.52]); }
  // Uhren vor dem Fahrer, drei Zusatzuhren in der Mitte oben
  S.pod(K, [[0.395, 0.9, 0.462, 0.049], [0.263, 0.9, 0.462, 0.049]], { n: [0, 0.26, -0.966], m: 'brett2', deep: 0.075, hood: 0.03 }); K.add('brett2', box(0.266, 0.07, 0.12, 0.014, [6, 6, 6]), [0.329, 0.845, 0.53]);
  S.pod(K, [0.045, -0.025, -0.095].map((x) => [x, 0.842, 0.482, 0.0285]), { n: [0, 0.2, -0.98], m: 'brett2', deep: 0.03, hood: 0.014 });
  K.add('konsole2', box(0.215, 0.19, 0.03, 0.01, [6, 8, 4]), [-0.012, 0.7, 0.51], [0.12, 0, 0]); K.add('black', box(0.18, 0.052, 0.012, 0.004, [6, 6, 4]), [-0.012, 0.745, 0.487], [0.12, 0, 0]); K.add('anzeige', box(0.085, 0.017, 0.004, 0.001, [4, 4, 4]), [-0.02, 0.754, 0.4805], [0.12, 0, 0]); for (const x of [0.06, -0.084]) K.add('alu', cyl(0.009, 0.0105, 0.014, 18).rotateX(Math.PI / 2), [x, 0.744, 0.477]);
  for (let i = 0; i < 3; i++) { const x = -0.012 + (i - 1) * 0.062; K.add('griff', cyl(0.02, 0.022, 0.018, 26).rotateX(Math.PI / 2), [x, 0.665, 0.487]); K.add('alu', box(0.0035, 0.018, 0.004, 0.001), [x, 0.669, 0.4765], [0.12, 0, i * 0.5 - 0.4]); }
  K.add('brett2', box(0.36, 0.1, 0.012, 0.005, [6, 6, 4]), [-0.4, 0.735, 0.487], [0.07, 0, 0]); K.add('alu', box(0.055, 0.013, 0.014, 0.004), [-0.4, 0.768, 0.478]); for (const x of [0.555, -0.3, -0.555]) { K.add('griff', torus(0.032, 0.006, 10, 34), [x, 0.835, 0.484], [0.1, 0, 0]); K.add('black', cyl(0.031, 0.031, 0.006, 30).rotateX(Math.PI / 2), [x, 0.835, 0.4865], [0.1, 0, 0]); for (let i = 0; i < 3; i++) K.add('griff', box(0.056, 0.005, 0.01, 0.002, [4, 4, 4]), [x, 0.82 + i * 0.015, 0.482], [0.3, 0, 0]); }
  // Lenkrad, Säule, Hebel
  const w = S.helm(K, [0.329, 0.838, 0.29], [0, 0.36, -0.933], 0.163, { rim: 'leder', metal: 'alu', spokes: [[0, 0.03], [Math.PI, 0.03], [Math.PI / 2, 0.032]], hub: 0.042, horn: 'black', drop: 0.045 }); K.add('griff', tube([w.at(-0.055), w.at(-0.13), w.at(-0.25)], 0.029, 8, 20)); for (const s of [1, -1]) { const p = w.at(-0.1); K.add('griff', tube([p, [p[0] + s * 0.08, p[1] + 0.004, p[2] - 0.006], [p[0] + s * 0.15, p[1] + 0.014, p[2] - 0.022]], 0.0055, 16, 10)); }
  S.bucket(K, 0.329, 0.4, -0.31, { w: 0.5, lean: 18, tall: 0.8, piping: 'keder' }); S.bucket(K, -0.329, 0.4, -0.31, { w: 0.5, lean: 18, tall: 0.8, piping: 'keder', belt: 'gurt' });
  S.feet(K, 0.33, 0.4, 0.78); S.stick(K, [-0.012, 0.47, 0.22], 0.26, { knob: 'alu' }); S.lever(K, [-0.012, 0.44, -0.02], 0.2);
  K.add('griff', tube([[0, 1.212, 0.278], [0, 1.25, 0.288], [0, 1.285, 0.262]], 0.006, 12, 8));
  T.cage(K, [[[0.64, 0.3, -0.62], [0.645, 0.75, -0.62], [0.625, 0.95, -0.62], [0.57, 1.17, -0.62], [0.46, 1.25, -0.62], [0, 1.272, -0.62], [-0.46, 1.25, -0.62], [-0.57, 1.17, -0.62], [-0.625, 0.95, -0.62], [-0.645, 0.75, -0.62], [-0.64, 0.3, -0.62]], [[0.46, 1.24, -0.63], [0.5, 0.98, -0.95], [0.53, 0.78, -1.2]], [[-0.46, 1.24, -0.63], [-0.5, 0.98, -0.95], [-0.53, 0.78, -1.2]], [[0.64, 0.86, -0.625], [0, 0.86, -0.625], [-0.64, 0.86, -0.625]], [[0.55, 1.18, -0.63], [0, 0.79, -0.635], [-0.63, 0.36, -0.63]]], 0.019, 'kaefig');
  K.add('rotk', cyl(0.05, 0.05, 0.3, 30).rotateZ(Math.PI / 2), [0, 0.36, -0.85]); for (const x of [-0.08, 0.08]) K.add('griff', torus(0.052, 0.005, 8, 32).rotateY(Math.PI / 2), [x, 0.36, -0.85]);
}

function ibiza(K, env) {
  T.looks(K, { lampglas: [null, '#20242a', 0.1, 0.05], nebel: [null, '#f2b30a', 0.1, 0.12], kuehler: [null, '#55595d', 0.7, 0.45], abschlepp: [null, '#c51a14', 0, 0.55], anzeige: [null, '#e8641a', 0, 0.4],
    himmel: ['wool', '#84827c'], matte: ['carpet', '#29292c'], blech: ['plastic', '#3a3b3f'], tuer: ['plastic', '#303135'], tuer2: ['check', '#7d7440'], brett: ['leather', '#26272a'], brett2: ['leather', '#1b1b1e'], konsole: ['plastic', '#2b2c30'], konsole2: ['plastic', '#1d1e21'], griff: ['plastic', '#141416'], gummi2: ['plastic', '#0f0f10'], leder: ['leather', '#19191b'], sitz: ['check', '#a3914a'], wange: ['leather', '#1d1d20'], schale: [null, '#17181b', 0.3, 0.3], keder: [null, '#e8b90c', 0.05, 0.4], gurt: [null, '#b8261c', 0, 0.75], kaefig: [null, '#dcdcd8', 0.2, 0.35], rotk: [null, '#c01a14', 0.1, 0.35] });
  innen(K, env); aussen(K, env); B.wells(K, env, B.skinOf(env, (g) => g.role === 'paint'), [0.48, 0.52], 0.7, 0.48, [0.7, 0], 0.32);
  for (const k in env.W) { const v = k[0] === 'F'; T.alloy(env, k, { R: 0.302, rim: 0.216, w: v ? 0.235 : 0.26, x: v ? 0.805 : 0.8, dish: v ? 0.045 : 0.07, spokes: 10, wide: 0.026, bolts: 30, hub: 0.05, cone: 0.01, cal: '#b3201a', colors: { face: '#ecebe6', metal: 0.1, rough: 0.32, lip: '#d5d8da', lipMetal: 1, lipRough: 0.15, bolt: '#8f9398' } }); }
}
export function build(name, env) { const K = new Kit(name); ibiza(K, env); return K.out(env); }
