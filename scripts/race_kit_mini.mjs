/* Race – klassischer Mini Cooper als Breitbau: tiefe Schürze mit Splitter, runde Backen, dunkle Scheinwerfer mit Lichtring, Dachflügel, goldene
 * 13-Zoll-Felgen, helles Dach und Haubenstreifen; innen Holzbrett, Schalensitze, Käfig und neue Uhren (Schale und Türtafeln stammen vom Modell).
 * cars.json: kit = diese Datei, parts = "mini". Maße in Autoachsen (+x links, +z vorn, Boden 0). */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as S from './race_kit_small.mjs';
import { split } from './race_kit_split.mjs';
import { slash, sheet, smooth } from './race_kit_shape.mjs';
const { V, Kit, box, cyl, ball, torus, tube, lerp } = B;
const inside = (s, b) => [0, 1, 2].every((k) => s.lo[k] >= b[k] - 1e-3 && s.hi[k] <= b[k + 3] + 1e-3);
const near = (s, ...L) => L.some((b) => inside(s, b) || inside(s, [-b[3], b[1], b[2], -b[0], b[4], b[5]]));

function aussen(K, env) {
  const paint = (g) => g.role === 'paint', is = (r) => (g) => r.test(g.name);
  // Serienteile weg: Stoßstangen, Zierleisten an Schweller und Radlauf, Schildträger, Heckwischer, Scheinwerfergläser
  const low = (s) => s.hi[1] < 0.37 && Math.max(Math.abs(s.lo[2]), Math.abs(s.hi[2])) > 1.33 && s.lo[1] > 0.1;
  split(K, env, is(/chrome$/), (s) => (near(s, [0.55, 0.16, -1.33, 0.712, 0.478, 1.38], [-0.4, 0.14, 1.4, 0.4, 0.35, 1.54], [0.36, 0.2, 1.33, 0.66, 0.323, 1.51], [0.52, 0.2, -1.61, 0.73, 0.4, -1.37], [-0.54, 0.16, -1.61, 0.54, 0.312, -1.4], [-0.16, 0.38, -1.58, 0.16, 0.59, -1.53], [0.14, 0.69, -1.49, 0.2, 0.84, -1.35], [0.33, 0.14, 1.4, 0.4, 0.35, 1.54]) ? false : near(s, [0.4, 0.45, 1.42, 0.62, 0.67, 1.47]) ? 'ring' : 'zier'));
  split(K, env, is(/plastic$/), (s) => (low(s) && Math.abs(s.lo[0]) > 0.3 ? false : near(s, [-0.31, 0.38, -1.55, 0.31, 0.56, -1.5], [0.13, 0.67, -1.49, 0.2, 0.84, -1.35]) ? false : null));
  split(K, env, is(/glass_(light|N)$/), (s) => (near(s, [-0.06, 0.4, -1.57, 0.06, 0.44, -1.5]) || s.lo[1] > 0.45 ? false : null)); split(K, env, is(/Light_R$/), (s) => (s.lo[1] > 0.45 || Math.abs(s.lo[0]) < 0.06 ? false : null)); split(K, env, is(/chassis$/), (s) => (near(s, [0.41, 0.46, 1.37, 0.6, 0.66, 1.47]) ? false : null));
  // Scheiben liegen doppelt im Modell: innere Lage weg
  split(K, env, is(/windows$/), (s) => (s.hi[0] - s.lo[0] < 0.3 ? Math.max(s.hi[0], -s.lo[0]) < 0.5862 : s.hi[2] > 0 ? s.hi[2] < 0.7682 : s.lo[2] > -1.3605) ? false : null);
  S.arches(K, env, [0.302, 0.302], 0.4, (g) => paint(g) || /chassis$/.test(g.name)); const Q = T.sonde(env, (g) => /CarPaint/.test(g.name));
  for (const k in env.wheels) { const v = k[0] === 'F'; T.flare(K, 'lack', env, Q, k, { r: 0.034, h: 0.115, out: v ? 0.868 : 0.885, a: v ? [16, 22] : [22, 16], role: 'paint', bulge: 1, edge: 0.014, n: 60 }); }
  // Front: Schürze in Wagenfarbe mit Einlass, Splitter, Zuggurt
  const FP = [[0.862, 1.3], [0.857, 1.335], [0.82, 1.4], [0.72, 1.468], [0.52, 1.52], [0.26, 1.546], [0, 1.553]], L = S.way(FP, 80), on = (x) => L.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b))[1];
  T.trail(K, 'lack', L, [[-0.09, 0.205], [-0.004, 0.203], [0.01, 0.213], [0.013, 0.25], [0.004, 0.292], [-0.014, 0.306], [-0.09, 0.312]], { role: 'paint', deg: 40 }); S.shelf(K, 'lack', L, Q, { y: 0.308, yb: 0.34, inn: 0.03, max: 0.6, role: 'paint', squeeze: 0.8 });
  T.trail(K, 'matt', L.slice(2, -2), [[-0.1, 0.12], [-0.05, 0.12], [-0.045, 0.215], [-0.1, 0.215]]); for (let i = 0; i < 2; i++) T.trail(K, 'gitter', L.slice(3, -3), [[-0.042, 0.158 + i * 0.022], [-0.028, 0.156 + i * 0.022], [-0.028, 0.162 + i * 0.022], [-0.042, 0.164 + i * 0.022]]);
  T.trail(K, 'lack', L, [[-0.09, 0.108], [0.004, 0.106], [0.018, 0.113], [0.016, 0.132], [0, 0.146], [-0.09, 0.15]], { role: 'paint', deg: 40 }); T.trail(K, 'carbon', S.way(FP, 66), (t) => { const o = 0.045 + 0.045 * Math.sin(t * Math.PI); return [[-0.2, 0.094], [o, 0.092], [o + 0.004, 0.097], [o, 0.103], [-0.2, 0.108]]; });
  for (const s of [1, -1]) for (const x of [0.25, 0.58]) K.add('lack', box(0.02, 0.075, 0.06, 0.006, [4, 6, 6]), [s * x, 0.175, on(x) - 0.032], [0, 0, 0], 'paint');
  for (const s of [1, -1]) { T.eye(K, [s * 0.51, 0.561, 1.474], [s * 0.03, 0.02, 1], 0.081, { deep: 0.055, led: true }); K.add('ring', torus(0.09, 0.006, 10, 56), [s * 0.51, 0.561, 1.471]); T.louvres(K, Q, { x: s * 0.31, z: [1.2, 0.86], w: 0.17, n: 7, h: 0.01 }); }
  T.plate(K, [0, 0.257, 1.571], 0.34, 0.072); K.add('abschlepp', tube([[-0.4, 0.2, on(0.4) - 0.02], [-0.4, 0.185, on(0.4) + 0.035], [-0.4, 0.165, on(0.4) + 0.03], [-0.4, 0.16, on(0.4) - 0.02]], 0.007, 20, 8));
  // Haubenstreifen
  for (const s of [1, -1]) T.drape(K, 'streif', Q, (u, v) => [s * lerp(0.035, 0.115, u), lerp(1.405, 0.79, v)], 6, 70, (u, v) => 0.004 + 0.008 * (1 - v) ** 3);
  // Schweller
  for (const s of [1, -1]) { const w = [[0.68, -0.71], [0.684, -0.4], [0.684, 0], [0.684, 0.4], [0.68, 0.71]].map(([x, z]) => [s * x, z]), p = s > 0 ? w : w.slice().reverse(); T.trail(K, 'lack', p, [[-0.03, 0.118], [0.12, 0.12], [0.142, 0.132], [0.138, 0.165], [0.09, 0.21], [0.016, 0.228], [-0.03, 0.232]], { deg: 40, role: 'paint' }); T.trail(K, 'carbon', p, [[-0.03, 0.096], [0.15, 0.094], [0.162, 0.101], [0.155, 0.114], [0.12, 0.122], [-0.03, 0.122]], { deg: 40 }); }
  // Heck: Stoßfänger, Diffusor, mittlere Endrohre
  const R = S.way([[-0.88, -1.27], [-0.875, -1.33], [-0.835, -1.43], [-0.73, -1.52], [-0.52, -1.585], [-0.26, -1.612], [0, -1.62]], 80);
  T.trail(K, 'lack', R, [[-0.09, 0.2], [0, 0.198], [0.012, 0.21], [0.014, 0.26], [0.004, 0.31], [-0.014, 0.324], [-0.09, 0.328]], { role: 'paint', deg: 40 }); S.shelf(K, 'lack', R, Q, { y: 0.325, yb: 0.35, end: -1, inn: 0.03, max: 0.6, role: 'paint', squeeze: 0.8 }); T.trail(K, 'matt', R.slice(3, -3), [[-0.1, 0.125], [-0.04, 0.125], [-0.02, 0.21], [-0.1, 0.21]]);
  T.diffuser(K, { w: 1.1, y: [0.105, 0.2], z: [-1.3, -1.68], fins: 6 }); for (const x of [0.055, -0.055]) T.pipe(K, [x, 0.215, -1.45], [x, 0.225, -1.7], 0.046); T.plate(K, [0, 0.47, -1.545], 0.4, 0.1);
  T.wing(K, { w: 1.02, at: [1.285, -1.0], chord: 0.25, t: 0.1, ang: 8, drop: 0.025, sweep: 0.04, gurney: 0.012, ends: [0.035, 0.085], feet: [[0.32, 1.19, -1.03], [-0.32, 1.19, -1.03]] });
  // Außenspiegel: runde Chromspiegel wie am klassischen Cooper – Glas, Ring und gewölbtes Gehäuse auf einer Achse
  for (const s of [1, -1]) {
    const at = [s * 0.722, 0.845, 0.47], r = 0.05, n = V(-s * 0.2, 0.05, -0.975).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n), on = (d) => [at[0] + n.x * d, at[1] + n.y * d, at[2] + n.z * d];
    B.mirror(K, at, [n.x, n.y, n.z], r * 2, r * 2, null, r); K.add('chrome', torus(r * 1.03, r * 0.075, 12, 56), at, q); K.add('chrome', new THREE.SphereGeometry(r * 1.06, 40, 14, 0, B.TAU, Math.PI / 2, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.55), on(-0.001), q);
    K.add('chrome', tube([[s * 0.606, 0.757, 0.492], [s * 0.64, 0.782, 0.496], [s * 0.685, 0.812, 0.496], on(-0.022)], 0.0065, 18, 12)); K.add('chrome', cyl(0.018, 0.021, 0.01, 28), [s * 0.605, 0.757, 0.49], [0, 0, -s * 0.6]);
  }
}

function innen(K, env) {
  // Sitze, Gurte, Lenkrad mit Säule, Hebel, alte Uhren und Spiegel des Modells ersetzen
  split(K, env, (g) => /internal$/.test(g.name), (s) => (near(s, [0.01, 0.2, -0.4, 0.56, 0.99, 0.34], [-0.05, 0.2, -0.09, 0.05, 0.56, 0.38], [0.52, 0.94, -0.34, 0.56, 1, -0.28]) || inside(s, [0.07, 0.56, 0.27, 0.44, 0.86, 0.49]) || inside(s, [0.2, 0.25, 0.37, 0.3, 0.73, 0.89]) || inside(s, [0.16, 0.55, 0.63, 0.45, 0.765, 0.68]) || inside(s, [-0.16, 0.59, 0.68, 0.16, 0.765, 0.78]) || inside(s, [-0.09, 0.45, 0.6, 0.09, 0.59, 0.63]) || inside(s, [-0.09, 1.0, 0.45, 0.09, 1.17, 0.55]) ? false : null));
  split(K, env, (g) => /mirroir$/.test(g.name), () => false);
  // Holzbrett vor der alten Ablage, gebogen wie die Scheibe
  const dz = (x) => -0.1 * x * x, zf = (x, y) => 0.632 + dz(x) + (y - 0.66) * -0.12; K.add('holz', B.sweep([[0.578, 0.662], [0.578, 0.644], [0.584, 0.64], [0.735, 0.622], [0.742, 0.626], [0.742, 0.655]], -0.565, 0.565, 40, dz, 40)); K.add('brett', B.sweep([[0.735, 0.7], [0.733, 0.625], [0.74, 0.606], [0.752, 0.602], [0.764, 0.612], [0.772, 0.65], [0.776, 0.79]], -0.572, 0.572, 40, dz)); K.add('chrome', B.sweep([[0.5765, 0.64], [0.58, 0.6345], [0.5845, 0.638]], -0.565, 0.565, 30, dz));
  S.pod(K, [[0.306, 0.787, 0.572, 0.046], [0.202, 0.787, 0.572, 0.046]], { n: [0, 0.27, -0.963], m: 'brett', deep: 0.055, hood: 0.03 }); K.add('brett', box(0.22, 0.05, 0.1, 0.012, [6, 6, 6]), [0.254, 0.744, 0.625]);
  S.pod(K, [-0.035, -0.11, -0.185].map((x) => [x, 0.685, zf(0.05, 0.685) - 0.008, 0.0285]), { n: [0, 0.12, -0.993], deep: 0.022, hood: 0 });
  for (let i = 0; i < 5; i++) { const x = -0.03 - i * 0.04, z = zf(x, 0.615); K.add('griff', cyl(0.0085, 0.0095, 0.012, 14).rotateX(Math.PI / 2), [x, 0.615, z - 0.003]); K.add('alu', tube([[x, 0.615, z - 0.005], [x, 0.62, z - 0.017], [x, 0.626, z - 0.027]], 0.0032, 8, 8)); } K.add('rotk', cyl(0.013, 0.014, 0.012, 20).rotateX(Math.PI / 2), [0.1, 0.625, zf(0.1, 0.625) - 0.003]);
  K.add('holz2', box(0.27, 0.105, 0.008, 0.004, [6, 6, 4]), [-0.37, 0.66, zf(0.37, 0.66) - 0.003], [0.12, -0.074, 0]); K.add('alu', box(0.05, 0.012, 0.014, 0.004), [-0.37, 0.69, zf(0.37, 0.69) - 0.01], [0.12, -0.074, 0]);
  for (const x of [0.5, -0.545]) K.add('griff', torus(0.026, 0.006, 10, 32), [x, 0.7, zf(x, 0.7) - 0.002]);
  const c = [0.254, 0.736, 0.4], w = S.helm(K, c, [0, 0.42, -0.9075], 0.158, { rim: 'leder', metal: 'alu', spokes: [[0, 0.03], [Math.PI, 0.03], [Math.PI / 2, 0.032]], hub: 0.04, horn: 'black', drop: 0.045 }); K.add('griff', tube([w.at(-0.055), w.at(-0.13), w.at(-0.23)], 0.027, 8, 20)); K.add('matt', tube([w.at(-0.2), w.at(-0.4), w.at(-0.62)], 0.014, 8, 14)); for (const s of [1, -1]) { const p = w.at(-0.1); K.add('griff', tube([p, [p[0] + s * 0.08, p[1] + 0.004, p[2] - 0.006], [p[0] + s * 0.145, p[1] + 0.014, p[2] - 0.022]], 0.0055, 16, 10)); }
  S.bucket(K, 0.262, 0.275, -0.26, { w: 0.46, lean: 17, tall: 0.77, deep: 0.45, piping: 'keder' }); S.bucket(K, -0.262, 0.275, -0.26, { w: 0.46, lean: 17, tall: 0.77, deep: 0.45, piping: 'keder', belt: 'gurt' });
  for (const x of [0.446, 0.078, -0.078, -0.446]) K.add('matt', box(0.036, 0.036, 0.38, 0.005, [4, 4, 4]), [x, 0.165, -0.044]);   // Kufen: Laufschienen stehen auf dem Bodenblech
  S.feet(K, 0.262, 0.29, 0.92); S.stick(K, [0, 0.2, 0.2], 0.3, { knob: 'holz2' }); S.lever(K, [0, 0.2, 0.02], 0.2);
  // Türtafel mit Lederfeld, Zuzieher
  for (const s of [1, -1]) { sheet(K, 'tuer2', (u, v) => { const e = Math.min(u, 1 - u, v * 0.4, (1 - v) * 0.4); return [s * (0.588 - 0.014 * smooth(0, 0.05, e)), lerp(0.42, 0.67, v), lerp(-0.22, 0.5, u)]; }, 24, 12, [-s, 0, 0], 'part', 40); K.add('schlaufe', tube([[s * 0.58, 0.6, 0.12], [s * 0.548, 0.585, 0.17], [s * 0.548, 0.585, 0.24], [s * 0.58, 0.6, 0.29]], 0.009, 24, 8)); K.add('alu', box(0.012, 0.022, 0.09, 0.005), [s * 0.572, 0.64, 0.36]); }
  T.cage(K, [[[0.555, 0.14, -0.53], [0.565, 0.6, -0.53], [0.55, 0.8, -0.53], [0.505, 1.05, -0.53], [0.4, 1.135, -0.53], [0, 1.155, -0.53], [-0.4, 1.135, -0.53], [-0.505, 1.05, -0.53], [-0.55, 0.8, -0.53], [-0.565, 0.6, -0.53], [-0.555, 0.14, -0.53]], [[0.4, 1.125, -0.54], [0.43, 0.95, -0.8], [0.45, 0.76, -1.08]], [[-0.4, 1.125, -0.54], [-0.43, 0.95, -0.8], [-0.45, 0.76, -1.08]], [[0.55, 0.79, -0.535], [0, 0.79, -0.535], [-0.55, 0.79, -0.535]]], 0.017, 'kaefig');
  K.add('rotk', cyl(0.043, 0.043, 0.24, 28).rotateZ(Math.PI / 2), [0, 0.83, -0.95]); K.add('alu', cyl(0.018, 0.024, 0.04, 20).rotateZ(Math.PI / 2), [0.14, 0.83, -0.95]); for (const x of [-0.07, 0.07]) K.add('griff', torus(0.045, 0.004, 8, 32).rotateY(Math.PI / 2), [x, 0.83, -0.95]);
  B.mirror(K, [0, 1.06, 0.44], [0.24, -0.06, -0.96], 0.17, 0.05, 'black', 0.02, 0.018); K.add('griff', tube([[0, 1.07, 0.455], [0, 1.1, 0.468], [0, 1.135, 0.465]], 0.005, 12, 8));
}

function mini(K, env) {
  T.looks(K, { zier: [null, '#0d0e10', 0.3, 0.22], ring: [null, '#d9dcde', 1, 0.14], streif: [null, '#ece9df', 0.1, 0.35], abschlepp: [null, '#c51a14', 0, 0.55],
    holz: ['wood', '#8a5a33'], holz2: ['wood', '#6b3f20'], brett: ['leather', '#202023'], griff: ['plastic', '#151517'], leder: ['leather', '#3a2417'], sitz: ['leather', '#9a6238'], wange: ['leather', '#1d1d20'], schale: [null, '#17181b', 0.3, 0.3], keder: [null, '#e4ddc8', 0.05, 0.4], gurt: [null, '#b8261c', 0, 0.75], kaefig: [null, '#e2e0d8', 0.2, 0.35], rotk: [null, '#c01a14', 0.1, 0.35], schlaufe: [null, '#2a1a10', 0, 0.7], tuer2: ['leather', '#8d5933'] });
  innen(K, env); aussen(K, env); B.wells(K, env, B.skinOf(env, (g) => g.role === 'paint'), [0.44, 0.5], 0.62, 0.45, [0.62, 0], 0.3);
  for (const k in env.W) { const v = k[0] === 'F'; T.alloy(env, k, { R: 0.265, rim: 0.182, w: v ? 0.215 : 0.255, x: 0.745, dish: v ? 0.045 : 0.075, spokes: 8, wide: 0.03, bolts: 24, hub: 0.045, cone: 0.012, cal: '#b3201a', colors: { face: '#b48a3e', metal: 0.75, rough: 0.32, lip: '#d9dcde', lipMetal: 1, lipRough: 0.14, bolt: '#c9ccce' } }); }
  void slash; void ball;
}
export function build(name, env) { const K = new Kit(name); mini(K, env); return K.out(env); }
