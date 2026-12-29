/* Race – Peugeot 205 GTI als Breitbau nach Art der 205er mit T16-Backen: hintere Backen bis zur Türkante mit Lamellen-Einlass, glatte tiefe Schürze
 * mit rotem Netz, vier gelbe Zusatzscheinwerfer, gelbe Hauptscheinwerfer, rote Schweller und Schmutzfänger, Bügelflügel von C-Säule zu C-Säule,
 * Dachhutze, mittiges Einzelrohr; innen Armaturenbrett und Türtafeln des Modells, dazu Schalensitze, Käfig, rote Teppiche und neue Uhren.
 * cars.json: kit = diese Datei, parts = "p205". Maße in Autoachsen (+x links, +z vorn, Boden 0). */
import * as THREE from '../race/vendor/three.module.js';
import { occluder, cast } from './race_ao.mjs';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as S from './race_kit_small.mjs';
import { split } from './race_kit_split.mjs';
import { slash, loft, smooth } from './race_kit_shape.mjs';
import { haunch, box4, lacquer, scoop } from './race_kit_corsa.mjs';
const { Kit, V, box, cyl, ball, torus, tube, lerp } = B;
const inside = (s, b) => [0, 1, 2].every((k) => s.lo[k] >= b[k] - 2e-3 && s.hi[k] <= b[k + 3] + 2e-3), within = (s, ...L) => L.some((b) => inside(s, b) || inside(s, [-b[3], b[1], b[2], -b[0], b[4], b[5]]));

function aussen(K, env) {
  const is = (r) => (g) => r.test(g.name), paint = (g) => g.role === 'paint';
  // Zeichen, Antenne, Heckwischer, Seitenleisten, alter Auspuff, doppelte Scheiben weg; Leuchtengläser bekommen eigene Rollen
  split(K, env, is(/Cromado$/), () => false);
  split(K, env, is(/(Plastico|Preto)$/), (s) => (inside(s, [-0.05, 0.44, 1.78, 0.05, 0.57, 1.87]) || s.hi[1] > 1.265 || inside(s, [0.27, 0.52, -1.79, 0.5, 0.57, -1.73]) || within(s, [0.75, 0.43, -0.91, 0.79, 0.48, 0.88]) || (s.hi[2] < -1.5 && s.lo[1] > 0.74 && s.hi[1] < 0.9 && s.hi[0] - s.lo[0] < 0.5) || (s.lo[0] > 0.24 && s.hi[0] < 0.52 && s.hi[1] < 0.345 && s.hi[2] < -0.9) || inside(s, [0.3, 0.09, -1.1, 0.43, 0.22, 1.1]) ? false : null));
  split(K, env, is(/(Vidro_\w+|Vidros_Vermelhos)$/), () => false);
  split(K, env, is(/Vidros$/), (s) => { if (s.t === 466 || s.t === 203) return false; if (s.hi[1] > 0.7) return null; if (s.t < 150) return false; if (s.lo[2] > 1.6) return Math.abs(s.c[0]) > 0.63 ? 'blinkv|orange' : 'klar|clear'; const [x, y] = [Math.abs(s.c[0]), s.c[1]]; return x > 0.587 && y < 0.548 ? 'blink|orange' : 'bremsl|red'; }, [[1, 0.548, [-1, 0.4, -2, 1, 0.7, -1.5]], [0, 0.587, [0, 0.4, -2, 1, 0.548, -1.5]], [0, -0.587, [-1, 0.4, -2, 0, 0.548, -1.5]]]);
  split(K, env, is(/Farol$/), () => 'gelbsp'); split(K, env, is(/Metal_Laranja$/), () => 'blinkv');
  // Blech: Radausschnitte, alles unterhalb der neuen Schürzen gerade abschneiden
  const cut = (g) => !/Interno/.test(g.name) && !/^(glass|clear|mirror)$/.test(g.role), f = (x, y, z) => (z > 1.44 ? y - 0.442 : 1), h = (x, y, z) => (z < -1.42 ? y - 0.482 : 1);
  S.arches(K, env, [0.327, 0.327], 0.62, (g) => paint(g) || /(Plastico|Preto)$/.test(g.name), 0.7); for (const g of env.body) if (cut(g)) { slash(g, env, f); slash(g, env, h); } split(K, env, cut, ({ c }) => (f(...c) < 0 || h(...c) < 0 ? false : null));
  const Q = T.sonde(env), A = T.sonde(env, (g) => !/Interno/.test(g.name) && g.role !== 'glass'), backe = [];
  for (const k in env.wheels) { const v = k[0] === 'F', g = haunch(K, env, Q, k, { out: v ? 0.935 : 0.965, O: v ? box4(0.42, 0.56, 0.4, 0.62, 2.8) : box4(0.735, 0.45, 0.432, 0.62, 4.2), low: v ? [0.12, 0.128] : [0.128, 0.234], rise: v ? 0.85 : 0.5, crown: 0.012 }); if (!v) backe.push(g); }
  S.arches(K, env, [0.375, 0.39], 0.62, (g) => paint(g) || /(Plastico|Preto)$/.test(g.name), 0.7);   // hinter den Backen darf vom alten Kotflügel nichts mehr zu sehen sein
  // Lamellen-Einlass in der vorderen Flanke der hinteren Backe
  const H = occluder(backe.map((g) => ({ P: Float32Array.from(g.attributes.position.array), I: Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i) }))), F = { side: (y, z, s) => { const t = cast(H, s * 1.6, y, z, -s, 1e-6, 1e-6, 1); return t < 1 ? 1.6 - t : null; } };
  for (const s of [1, -1]) { const a = (u, v) => [lerp(0.325, 0.635, v), lerp(-0.585, -0.775, u) - 0.05 * smooth(0.45, 1, v) * u], o = { dir: 'side', side: s }; T.drape(K, 'matt', F, a, 10, 16, 0.003, o); const inn = (u, v, d) => a(d + u * (1 - 2 * d), d * 0.7 + v * (1 - 1.4 * d));
    for (const [p, q] of [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]]) T.drape(K, 'glanz', F, (u, v) => inn(lerp(p[0], q[0], u), lerp(p[1], q[1], u), v * 0.07), 20, 5, (u, v) => 0.002 + 0.009 * Math.sin(v * Math.PI) ** 0.6, o); for (let i = 0; i < 6; i++) T.drape(K, 'lack', F, (u, v) => inn(0.07 + u * 0.86, 0.07 + (i + v * 0.72) / 6.6, 0), 10, 4, (u, v) => 0.004 + 0.02 * (1 - v) ** 1.4, { ...o, role: 'paint' }); }
  // Front
  const FP = [[0.9, 1.535], [0.897, 1.61], [0.866, 1.715], [0.785, 1.808], [0.6, 1.892], [0.3, 1.935], [0, 1.944]], L = S.way(FP, 96), on = (x) => L.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b))[1], mid = L.filter(([x]) => Math.abs(x) < 0.475);
  T.trail(K, 'lack', L, [[-0.09, 0.352], [0, 0.35], [0.01, 0.358], [0.012, 0.415], [-0.002, 0.442], [-0.02, 0.45], [-0.09, 0.453]], { deg: 34 }); S.shelf(K, 'lack', L, A, { y: 0.45, yb: 0.456, inn: 0.03, max: 0.74, squeeze: 0.84 });
  for (const s of [1, -1]) T.trail(K, 'lack', L.filter(([x]) => s * x > 0.452), [[-0.09, 0.19], [0.004, 0.19], [0.008, 0.2], [0.008, 0.345], [0, 0.355], [-0.09, 0.355]], { deg: 34 });
  T.trail(K, 'lack', mid, [[-0.07, 0.276], [0.002, 0.274], [0.008, 0.28], [0.006, 0.3], [-0.004, 0.306], [-0.07, 0.308]], { deg: 34 }); T.trail(K, 'lack', L, [[-0.09, 0.118], [0.014, 0.115], [0.032, 0.124], [0.034, 0.158], [0.014, 0.198], [-0.01, 0.206], [-0.09, 0.208]], { deg: 34 });
  T.trail(K, 'glanz', S.way(FP, 70), (t) => { const o = 0.05 + 0.035 * Math.sin(t * Math.PI); return [[-0.2, 0.098], [o, 0.094], [o + 0.004, 0.1], [o, 0.107], [-0.2, 0.122]]; }); T.trail(K, 'matt', L.slice(3, -3), [[-0.16, 0.13], [-0.12, 0.13], [-0.12, 0.37], [-0.16, 0.37]]);
  for (const y of [0.222, 0.238, 0.254, 0.27, 0.318, 0.334]) T.trail(K, 'rotnetz', mid, [[-0.045, y], [-0.036, y - 0.001], [-0.036, y + 0.004], [-0.045, y + 0.005]]); for (let i = -17; i <= 17; i++) K.add('rotnetz', box(0.005, 0.15, 0.007, 0.002, [4, 4, 4]), [i * 0.026, 0.277, on(i * 0.026) - 0.044]);
  for (const s of [1, -1]) { const x = s * 0.625, z = on(0.625), ry = s * 0.4; K.add('glanz', box(0.17, 0.09, 0.03, 0.012, [8, 6, 6]), [x, 0.278, z + 0.0], [0, ry, 0]); K.add('nebel', box(0.142, 0.064, 0.022, 0.01, [8, 6, 6]), [x + s * 0.002, 0.278, z + 0.01], [0, ry, 0]); for (let i = -3; i <= 3; i++) K.add('nebelr', box(0.003, 0.056, 0.004, 0.001, [4, 4, 4]), [x + s * 0.006 + i * 0.019 * Math.cos(ry), 0.278, z + 0.0205 - i * 0.019 * Math.sin(ry)], [0, ry, 0]); }
  T.plate(K, [0, 0.398, 1.962], 0.4, 0.078); for (const x of [0.4, -0.4]) K.add('abschlepp', tube([[x, 0.172, on(0.4) - 0.03], [x, 0.168, on(0.4) + 0.056], [x, 0.148, on(0.4) + 0.052], [x, 0.144, on(0.4) - 0.02]], 0.008, 20, 8));
  for (const s of [1, -1]) K.add('lack', box(0.07, 0.02, 0.09, 0.004, [4, 4, 4]), [s * 0.752, 0.443, 1.553], [0, 0, 0], 'paint');   // schließt die Lücke zwischen Kotflügel und Schürze
  // vier Zusatzscheinwerfer auf einem Rohr vor dem Grill
  K.add('glanz', tube([[-0.42, 0.45, 1.885], [-0.4, 0.478, 1.892], [-0.2, 0.482, 1.905], [0, 0.483, 1.908], [0.2, 0.482, 1.905], [0.4, 0.478, 1.892], [0.42, 0.45, 1.885]], 0.011, 60, 12)); for (const x of [0.092, 0.277, -0.092, -0.277]) { const z = 1.955 - Math.abs(x) * 0.09, n = [x * 0.12, 0.01, 1]; T.eye(K, [x, 0.556, z], n, 0.072, { deep: 0.05, led: false, ring: 'glanz', bowl: 'gelbsp', glass: 0.36 }); K.add('nebel', ball(0.0705, 30).scale(1, 1, 0.24), [x, 0.556, z - 0.015], [0, x * 0.12, 0]); K.add('glanz', cyl(0.078, 0.07, 0.05, 40, true).rotateX(Math.PI / 2), [x, 0.556, z - 0.022], [0, x * 0.12, 0]); K.add('glanz', cyl(0.07, 0.034, 0.03, 40).rotateX(-Math.PI / 2), [x, 0.556, z - 0.06], [0, x * 0.12, 0]); K.add('titan', cyl(0.009, 0.009, 0.03, 14), [x, 0.484, z - 0.04]); }
  // Haube: Querlamellen, Haubenhalter; Dachhutze
  T.vent(K, Q, { x: 0, z: 1.3, w: 0.62, l: 0.17, slats: 4, taper: 0.9 }); for (const s of [1, -1]) { const y = Q.top(s * 0.5, 1.6) ?? 0.66; K.add('titan', cyl(0.019, 0.021, 0.006, 24), [s * 0.5, y + 0.003, 1.6], [0.3, 0, 0]); K.add('titan', cyl(0.006, 0.006, 0.022, 12), [s * 0.5, y + 0.012, 1.602], [0.3, 0, 0]); } scoop(K, Q, { w: 0.34, z: [0.09, -0.32], h: 0.055 });
  // Schweller und Schmutzfänger rot
  for (const s of [1, -1]) { const w = [[0.772, -0.876], [0.776, -0.4], [0.777, 0], [0.777, 0.4], [0.775, 0.876]].map(([x, z]) => [s * x, z]), p = s > 0 ? w : w.slice().reverse(); T.trail(K, 'rot', p, (t) => { const z = s > 0 ? lerp(-0.876, 0.876, t) : lerp(0.876, -0.876, t), y = 0.225 + 0.05 * smooth(0.1, -0.6, z); return [[-0.03, 0.126], [0.115, 0.126], [0.134, 0.138], [0.128, 0.17], [0.09, y - 0.02], [0.014, y], [-0.03, y + 0.004]]; }, { deg: 34 }); T.trail(K, 'glanz', p, [[-0.03, 0.102], [0.136, 0.099], [0.147, 0.106], [0.14, 0.118], [0.115, 0.129], [-0.03, 0.129]], { deg: 40 });
    for (const [z, b, y0, x] of [[0.868, 0.2, 0.075, 0.822], [-1.548, 0.22, 0.09, 0.85]]) K.add('rotg', box(b, 0.26 - y0, 0.007, 0.003, [8, 8, 4], (v) => { v.z -= 0.03 * smooth(0, 1, 0.5 - v.y / (0.26 - y0)); }), [s * x, (0.26 + y0) / 2, z]); }
  // Heck
  const R = S.way([[-0.93, -1.535], [-0.926, -1.605], [-0.892, -1.7], [-0.79, -1.775], [-0.6, -1.832], [-0.3, -1.866], [0, -1.874]], 96);
  T.trail(K, 'lack', R, [[-0.09, 0.236], [0, 0.232], [0.014, 0.244], [0.02, 0.33], [0.012, 0.336], [0.012, 0.346], [0.02, 0.352], [0.014, 0.435], [-0.004, 0.46], [-0.02, 0.468], [-0.09, 0.471]], { deg: 32 }); S.shelf(K, 'lack', R, A, { y: 0.468, yb: 0.479, end: -1, inn: 0.03, max: 0.74, squeeze: 0.81 }); T.trail(K, 'matt', R.slice(3, -3), [[-0.1, 0.14], [-0.04, 0.14], [-0.02, 0.244], [-0.1, 0.244]]);
  T.diffuser(K, { w: 1.2, y: [0.108, 0.226], z: [-1.46, -1.92], fins: 4 }); T.pipe(K, [0, 0.222, -1.6], [0, 0.226, -1.95], 0.06); K.add('matt', box(0.34, 0.24, 0.01, 0.003, [4, 4, 4]), [0, 0.24, -1.592]); T.plate(K, [0, 0.398, -1.898], 0.44, 0.092); for (const s of [1, -1]) { let z = -1.8, b = 9; for (const p of R) if (Math.abs(p[0] - 0.62) < b) { b = Math.abs(p[0] - 0.62); z = p[1]; } K.add('bremsl', box(0.15, 0.034, 0.012, 0.005, [6, 4, 4]), [s * 0.62, 0.39, z - 0.019], [0, -s * 0.24, 0], 'red'); }
  // Bügelflügel: ein Profil von C-Säule über das Heck zur anderen C-Säule
  { const W = [], half = [[0.6, 0.9, -1.27], [0.655, 0.965, -1.275], [0.682, 1.06, -1.29], [0.672, 1.17, -1.305], [0.62, 1.275, -1.315], [0.52, 1.335, -1.32], [0.36, 1.356, -1.32], [0.18, 1.364, -1.32], [0, 1.366, -1.32]], C = new THREE.CatmullRomCurve3([...half, ...half.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])].map((p) => V(...p)), false, 'centripetal'), n = 90;
    const prof = [[0.135, 0.002], [0.12, 0.013], [0.05, 0.02], [-0.06, 0.017], [-0.13, 0.022], [-0.172, 0.05], [-0.178, 0.05], [-0.178, 0.043], [-0.135, 0.004], [-0.05, -0.013], [0.06, -0.013], [0.125, -0.008]];
    for (let i = 0; i <= n; i++) { const p = C.getPointAt(i / n), t = C.getTangentAt(i / n), nn = V(-t.y, t.x, 0).normalize(); if (nn.dot(V(p.x, p.y - 0.8, 0)) < 0) nn.negate(); W.push(prof.map(([a, b]) => [p.x + nn.x * b, p.y + nn.y * b, p.z + a])); } loft(K, 'lack', W, true, 34);
    for (const s of [1, -1]) { const y = (Q.top(s * 0.3, -1.03) ?? 1.24) - 0.004; K.add('glanz', box(0.012, 1.365 - y, 0.12, 0.005, [4, 6, 6], (v) => { v.z -= 0.17 * smooth(-0.06, 0.06, v.y); }), [s * 0.3, (1.352 + y) / 2, -1.06]); K.add('glanz', box(0.05, 0.008, 0.14, 0.003, [4, 4, 4]), [s * 0.3, y + 0.004, -1.06]); } K.add('bremsl', box(0.3, 0.014, 0.01, 0.004, [6, 4, 4]), [0, 1.41, -1.5], [0, 0, 0], 'red'); }
}

function innen(K, env) {
  // Vordersitze, Kopfstützen, Gurte, Lenkrad ersetzen; Brett, Teppich, Himmel und Rückbank nach Lage einfärben
  split(K, env, (g) => /Interno$/.test(g.name), (s) => { const { c, n } = s; if (within(s, [0.03, 0.25, -0.44, 0.6, 0.84, 0.345], [0.17, 0.82, -0.45, 0.46, 1.0, -0.31]) || inside(s, [0.12, 0.6, 0.31, 0.46, 0.87, 0.447])) return false; if (inside(s, [-0.66, 0.23, -1.2, 0.66, 0.96, -0.33]) && s.hi[1] - s.lo[1] > 0.35 && s.lo[1] > 0.23) return Math.abs(n[0]) > 0.75 ? 'wange' : 'bank'; if (Math.abs(c[0]) > 0.62 && c[1] < 0.72 && c[2] < 0.72) return c[1] < 0.38 ? 'teppich' : c[1] > 0.45 ? 'tuer2' : 'tuer'; return c[1] > 1.05 ? 'himmel' : c[1] < 0.42 && (n[1] > 0.5 || c[2] < 0.35) ? 'teppich' : 'brett'; });
  split(K, env, (g) => /Plastico$/.test(g.name), (s) => (inside(s, [0.12, 0.57, 0.29, 0.48, 0.9, 0.47]) ? false : null));
  // Uhren in die Löcher des Originals, Nebenuhren links und rechts
  const n = [0, 0.606, -0.795], vor = (x, y, z, d) => [x, y + n[1] * d, z + n[2] * d]; for (const x of [0.353, 0.233]) B.gauge(K, vor(x, 0.745, 0.6045, 0.007), n, 0.0405, 'chrome', 0.014, 'black');
  for (const x of [0.431, 0.155]) { K.add('brett2', box(0.052, 0.084, 0.01, 0.003, [6, 6, 4]), vor(x, 0.748, 0.606, 0.002), [0.65, 0, 0]); B.gauge(K, vor(x, 0.748, 0.606, 0.012), n, 0.0195, 'chrome', 0.01, 'black'); }
  const w = S.helm(K, [0.299, 0.742, 0.335], [0, 0.4, -0.917], 0.165, { rim: 'leder', metal: 'schwarz', spokes: [[0, 0.03], [Math.PI, 0.03], [Math.PI / 2, 0.032]], hub: 0.042, horn: 'black', drop: 0.055 }); K.add('griff', tube([w.at(-0.06), w.at(-0.12), w.at(-0.2)], 0.028, 8, 20));
  for (const s of [1, -1]) S.bucket(K, s * 0.312, 0.315, -0.275, { w: 0.48, lean: 18, tall: 0.78, deep: 0.47, piping: 'keder', belt: 'gurt' });
  // Sitzböcke: innen Füße bis zum Bodenblech, Querrohre zum Schweller; Mitteltunnel unter Konsole und Schalthebel
  for (const s of [1, -1]) for (const z of [-0.19, 0.09]) { K.add('matt', box(0.04, 0.1, 0.05, 0.005, [4, 4, 4]), [s * 0.12, 0.178, z]); K.add('matt', box(0.07, 0.01, 0.08, 0.003, [4, 4, 4]), [s * 0.12, 0.13, z]); K.add('matt', tube([[s * 0.12, 0.225, z], [s * 0.31, 0.225, z], [s * 0.504, 0.225, z]], 0.011, 8, 12)); }
  K.add('teppich2', box(0.128, 0.12, 1.07, 0.02, [6, 6, 8]), [0, 0.186, 0.335]);
  // Einstiegsleisten und Spritzwand schließen die offenen Stellen des Modells
  for (const s of [1, -1]) K.add('teppich2', box(0.17, 0.1, 1.42, 0.012, [6, 6, 8]), [s * 0.585, 0.262, 0.06]); K.add('teppich2', box(1.3, 0.5, 0.012, 0.004, [6, 6, 4]), [0, 0.45, 0.872]);
  T.cage(K, [[[0.6, 0.28, -0.6], [0.61, 0.6, -0.6], [0.6, 0.8, -0.6], [0.545, 1.06, -0.6], [0.45, 1.165, -0.6], [0, 1.19, -0.6], [-0.45, 1.165, -0.6], [-0.545, 1.06, -0.6], [-0.6, 0.8, -0.6], [-0.61, 0.6, -0.6], [-0.6, 0.28, -0.6]], [[0.45, 1.155, -0.61], [0.49, 1.0, -0.95], [0.53, 0.78, -1.3]], [[-0.45, 1.155, -0.61], [-0.49, 1.0, -0.95], [-0.53, 0.78, -1.3]], [[0.6, 0.82, -0.605], [0, 0.82, -0.605], [-0.6, 0.82, -0.605]], [[0.44, 1.155, -0.625], [0, 0.99, -0.95], [-0.51, 0.8, -1.27]], [[-0.44, 1.155, -0.625], [0, 0.955, -0.95], [0.51, 0.8, -1.27]]], 0.018, 'kaefig');
  K.add('rotk', cyl(0.045, 0.045, 0.26, 28).rotateX(Math.PI / 2), [-0.02, 0.36, 0.0]); for (const z of [-0.07, 0.07]) K.add('griff', torus(0.047, 0.004, 8, 32), [-0.02, 0.36, z]);
}

function p205(K, env) {
  T.looks(K, { klar: [null, '#dfe4e6', 0, 0.05], blinkv: [null, '#e06500', 0.2, 0.3], blink: [null, '#c84c00', 0.05, 0.3], bremsl: [null, '#8a0f0c', 0.1, 0.3], gelbsp: [null, '#e8c545', 0.75, 0.25], nebel: [null, '#f0b90c', 0.1, 0.14], nebelr: [null, '#a87c06', 0.1, 0.3], rot: [null, '#b5121b', 0.2, 0.3], rotnetz: [null, '#c4121a', 0.2, 0.4], rotg: [null, '#b5121b', 0, 0.6], abschlepp: [null, '#e2b10e', 0, 0.55], schwarz: [null, '#141416', 0.5, 0.35],
    himmel: ['wool', '#55575a'], teppich: ['carpet', '#7d161b'], teppich2: ['carpet', '#1d1d1f'], brett: ['plastic', '#222326'], brett2: ['plastic', '#17181a'], tuer: ['plastic', '#1f2022'], tuer2: ['check', '#4a4c50'], bank: ['check', '#3a3b3f'], griff: ['plastic', '#141416'], leder: ['leather', '#19191b'], sitz: ['wool', '#2a2b2e'], wange: ['leather', '#1a1a1c'], schale: [null, '#e3e1da', 0.1, 0.3], keder: [null, '#b5121b', 0.05, 0.4], gurt: [null, '#b5121b', 0, 0.75], kaefig: [null, '#b5121b', 0.2, 0.32], rotk: [null, '#c01a14', 0.1, 0.35] });
  innen(K, env); aussen(K, env); B.wells(K, env, B.skinOf(env, (g) => g.role === 'paint'), [0.5, 0.52], 0.62, 0.47, [0.62, 0], 0.32);
  for (const k in env.W) { const v = k[0] === 'F'; T.alloy(env, k, { R: 0.289, rim: 0.214, w: v ? 0.235 : 0.27, x: v ? 0.808 : 0.82, dish: v ? 0.04 : 0.07, spokes: 6, twin: 1, wide: 0.062, bow: 0.008, bolts: 30, hub: 0.055, cone: 0.01, cal: '#b5121b', colors: { face: '#24262a', metal: 0.5, rough: 0.32, lip: '#d9dcde', lipMetal: 1, lipRough: 0.13, bolt: '#c9ccce', cap: '#b5121b' } }); }
}
/* Das Modell hat an jeder Dreiecksecke eigene Normalen: fast gleiche an derselben Stelle zusammenlegen, sonst lässt sich nichts kürzen; Bildpunkte fallen weg (keine Bilder) */
function glatt(g, c = Math.cos(22 * Math.PI / 180)) {
  const n = g.P.length / 3, at = new Map(); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((j) => Math.round(g.P[i * 3 + j] * 1e4)).join(); (at.get(k) || at.set(k, []).get(k)).push(i); } const Q = Float32Array.from(g.Q), map = Uint32Array.from({ length: n }, (_, i) => i);
  for (const L of at.values()) { const G = []; for (const i of L) { const q = [g.Q[i * 3], g.Q[i * 3 + 1], g.Q[i * 3 + 2]], e = G.find((e) => { const l = Math.hypot(...e.s) || 1; return (e.s[0] * q[0] + e.s[1] * q[1] + e.s[2] * q[2]) / l > c; }); e ? (e.s.forEach((v, k) => { e.s[k] = v + q[k]; }), e.L.push(i)) : G.push({ s: q, L: [i] }); } for (const e of G) { const l = Math.hypot(...e.s) || 1; for (const i of e.L) { map[i] = e.L[0]; for (let k = 0; k < 3; k++) Q[i * 3 + k] = e.s[k] / l; } } }
  g.Q = Q; g.I = g.I.map((i) => map[i]); g.U = new Float32Array(g.U.length); g.uv = false; g.lo = [9, 9, 9]; g.hi = [-9, -9, -9]; for (const v of g.I) for (let k = 0; k < 3; k++) { g.lo[k] = Math.min(g.lo[k], g.P[v * 3 + k]); g.hi[k] = Math.max(g.hi[k], g.P[v * 3 + k]); }
}
export function build(name, env) { const K = lacquer(new Kit(name)); p205(K, env); for (const g of env.body) if (/Carro_(Pintura|Plastico|Metal|Interno|Vidros)/.test(g.name)) glatt(g); return K.out(env); }
