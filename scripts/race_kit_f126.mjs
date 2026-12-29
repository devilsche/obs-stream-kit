/* Race – Fiat 126 als frecher Kleinwagen-Umbau im Stil der Rallye-Autos der 80er: kantige Backen in Wagenfarbe, tiefe Front mit Splitter,
 * Dachflügel, aufgestellte Motorhaube mit freiem Turbomotor, 13-Zoll-Tiefbettfelgen; innen komplett neu (das Modell hat nur eine schwarze Hülle).
 * cars.json: kit = diese Datei, parts = "f126". Maße in Autoachsen (+x links, +z vorn, Boden 0). */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as S from './race_kit_small.mjs';
import { split } from './race_kit_split.mjs';
import { slash, sheet, smooth } from './race_kit_shape.mjs';
const { Kit, V, box, cyl, ball, torus, tube, lerp } = B;
const inside = (s, b) => [0, 1, 2].every((k) => s.lo[k] >= b[k] && s.hi[k] <= b[k + 3]);

function aussen(K, env) {
  // Serienteile, die dem Umbau weichen: Blinker vorn, Schilderrahmen, alte Achsen und Auspuffkasten, Kühlergrill bleibt keiner
  split(K, env, (g) => /Metal$/.test(g.name), (s) => (Math.abs(s.lo[2] + s.hi[2]) > 2 || (s.lo[2] < -0.5 && s.hi[2] > -0.7 && s.lo[1] > 0.45 && s.hi[1] < 0.62) ? false : 'spiegel'));
  split(K, env, (g) => g.role !== 'paint' && !/Shadow|Windows|Mirror|Metal/.test(g.name), (s) => (s.lo[2] > 1.36 && s.hi[1] < 0.42) || inside(s, [-0.3, 0.1, 1.4, 0.3, 0.3, 1.6]) || inside(s, [-0.3, 0.38, -1.7, 0.3, 0.54, -1.58]) || inside(s, [0.6, 0.48, -0.66, 0.75, 0.6, -0.53]) ? false : null);
  // Blech: Radausschnitte, Schürzen vorn und hinten gerade abschneiden
  S.arches(K, env, [0.302, 0.302]); for (const g of env.body) if (g.role === 'paint') { slash(g, env, (x, y, z) => (z > 1.05 ? y - 0.33 : 1)); slash(g, env, (x, y, z) => (z < -1.05 ? y - 0.285 : 1)); }
  split(K, env, (g) => /Shadow$/.test(g.name), (s) => (Math.abs(s.lo[0] + s.hi[0]) > 1.1 && s.hi[1] < 0.3 && s.hi[2] < -0.9 && s.lo[2] > -1.1 ? false : null));   // Reste der alten Aufhängung
  split(K, env, (g) => g.role === 'paint', ({ c: [, y, z] }) => ((z > 1.05 && y < 0.33) || (z < -1.05 && y < 0.285) ? false : null));
  const Q = T.sonde(env);
  for (const k in env.wheels) { const v = k[0] === 'F'; T.flare(K, 'lack', env, Q, k, { r: v ? 0.034 : 0.034, h: v ? 0.12 : 0.112, out: v ? 0.868 : 0.885, a: v ? [16, 24] : [24, 16], role: 'paint', bulge: 0.9, edge: 0.014, n: 60 }); }
  // Front
  const L = S.way([[0.864, 1.29], [0.86, 1.335], [0.82, 1.41], [0.72, 1.478], [0.52, 1.528], [0.26, 1.553], [0, 1.56]], 80);
  T.trail(K, 'lack', L, [[-0.09, 0.262], [0, 0.262], [0.012, 0.274], [0.014, 0.34], [0.006, 0.408], [-0.012, 0.424], [-0.09, 0.43]], { role: 'paint', deg: 40 }); S.shelf(K, 'lack', L, Q, { y: 0.425, yb: 0.45, inn: 0.03, max: 0.6, role: 'paint' });
  T.trail(K, 'matt', L.slice(2, -2), [[-0.1, 0.15], [-0.06, 0.15], [-0.055, 0.27], [-0.1, 0.27]]); for (let i = 0; i < 3; i++) T.trail(K, 'gitter', L.slice(3, -3), [[-0.05, 0.182 + i * 0.026], [-0.036, 0.18 + i * 0.026], [-0.036, 0.186 + i * 0.026], [-0.05, 0.188 + i * 0.026]]);
  T.trail(K, 'carbon', L, [[-0.09, 0.106], [0.018, 0.102], [0.034, 0.112], [0.028, 0.14], [0.008, 0.168], [-0.07, 0.172]], { deg: 40 }); T.trail(K, 'glanz', S.way([[0.864, 1.29], [0.86, 1.335], [0.82, 1.41], [0.72, 1.478], [0.52, 1.528], [0.26, 1.553], [0, 1.56]], 66), (t) => { const o = 0.05 + 0.045 * Math.sin(t * Math.PI); return [[-0.2, 0.094], [o, 0.091], [o + 0.004, 0.096], [o, 0.102], [-0.2, 0.106]]; });
  const on = (x) => L.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b))[1]; for (const s of [1, -1]) for (const x of [0.27, 0.6]) K.add('lack', box(0.022, 0.12, 0.07, 0.007, [4, 6, 6]), [s * x, 0.215, on(x) - 0.034], [0, 0, 0], 'paint');
  for (const s of [1, -1]) { K.add('orange', box(0.11, 0.026, 0.012, 0.005, [6, 4, 4]), [s * 0.648, 0.35, on(0.64) + 0.021], [0, s * 0.42, 0], 'orange'); // Zusatzscheinwerfer in Töpfen
    const z = (Q.front(0.18, 0.53) ?? 1.45); T.eye(K, [s * 0.185, 0.53, z + 0.058], [s * 0.02, 0.02, 1], 0.068, { deep: 0.04, led: true }); K.add('glanz', cyl(0.075, 0.066, 0.075, 40, true).rotateX(Math.PI / 2), [s * 0.185, 0.53, z + 0.022]); K.add('glanz', cyl(0.066, 0.04, 0.03, 40).rotateX(-Math.PI / 2), [s * 0.185, 0.53, z - 0.018]);
    // Lichtring in den eckigen Scheinwerfern
    K.add('led', torus(0.046, 0.0042, 8, 44), [s * 0.4585, 0.545, 1.372], [0, s * 0.33, 0]); K.add('glanz', cyl(0.032, 0.034, 0.02, 28).rotateX(Math.PI / 2), [s * 0.4585, 0.545, 1.358], [0, s * 0.33, 0]); K.add('linse', ball(0.026, 22).scale(1, 1, 0.5), [s * 0.4585, 0.545, 1.368]);
    if (s > 0) { T.naca(K, Q, { x: 0, z: 1.08, w: 0.2, l: 0.32 }); T.pins(K, Q, [[0.38, 1.32]]); } }
  K.add('abschlepp', box(0.035, 0.012, 0.075, 0.004, [4, 4, 4]), [-0.42, 0.24, on(0.42) + 0.02]); T.plate(K, [0, 0.335, 1.58], 0.36, 0.085);
  // Schweller mit Kante, Tankdeckel bleibt
  for (const s of [1, -1]) { const w = [[0.68, -0.72], [0.682, -0.4], [0.682, 0], [0.682, 0.4], [0.68, 0.72]].map(([x, z]) => [s * x, z]); T.trail(K, 'lack', s > 0 ? w : w.slice().reverse(), [[-0.03, 0.128], [0.13, 0.13], [0.15, 0.142], [0.146, 0.178], [0.1, 0.222], [0.02, 0.236], [-0.03, 0.24]], { deg: 40, role: 'paint' }); T.trail(K, 'carbon', s > 0 ? w : w.slice().reverse(), [[-0.03, 0.098], [0.158, 0.095], [0.172, 0.104], [0.164, 0.122], [0.13, 0.132], [-0.03, 0.132]], { deg: 40 }); }
  // Heck: Stoßfänger, Diffusor, großes Endrohr
  const R = S.way([[-0.882, -1.275], [-0.876, -1.36], [-0.845, -1.47], [-0.74, -1.585], [-0.54, -1.655], [-0.27, -1.69], [0, -1.7]], 80);
  T.trail(K, 'lack', R, [[-0.09, 0.225], [0, 0.222], [0.012, 0.234], [0.014, 0.29], [0.004, 0.342], [-0.014, 0.356], [-0.09, 0.36]], { role: 'paint', deg: 40 }); S.shelf(K, 'lack', R, Q, { y: 0.357, yb: 0.375, end: -1, inn: 0.03, max: 0.6, role: 'paint' }); T.trail(K, 'matt', R.slice(3, -3), [[-0.1, 0.14], [-0.04, 0.14], [-0.02, 0.235], [-0.1, 0.235]]);
  T.diffuser(K, { w: 1.12, y: [0.1, 0.225], z: [-1.34, -1.77], fins: 6 }); for (const s of [1, -1]) K.add('carbon', box(0.012, 0.13, 0.2, 0.005, [4, 6, 8]), [s * 0.72, 0.17, -1.6], [0, -s * 0.5, 0]);
  T.pipe(K, [0.3, 0.235, -1.5], [0.3, 0.25, -1.79], 0.06); T.pipe(K, [0.165, 0.235, -1.5], [0.165, 0.25, -1.77], 0.045);
  // Dachflügel hinter der Heckscheibe, Lufthutze auf dem Dach
  T.wing(K, { w: 1.12, at: [1.33, -0.97], chord: 0.3, t: 0.11, ang: 7, drop: 0.03, sweep: 0.05, gurney: 0.014, ends: [0.035, 0.1], feet: [0.34, -0.34].map((x) => [x, Q.top(x, -0.93) - 0.002, -0.9]) });   // die Dachkante fällt ab z = −0,95 steil ab
  hutze(K, Q); klappe(K, env, Q);
}
// Dachhutze: Schaufel mit offener Vorderkante
function hutze(K, Q) { const w = 0.15, z0 = 0.13, z1 = -0.2, h = (v) => 0.062 * (1 - v) ** 0.8, y = (x, z) => (Q.top(x, z) ?? 1.29); const P = (u, v, d) => { const a = (u - 0.5) * 2, z = lerp(z0, z1, v), k = 1 - Math.abs(a) ** 4; return [a * w * lerp(1, 0.86, v), y(a * w * lerp(1, 0.86, v), z) - 0.003 + (h(v) + 0.004) * k - d * k, z]; }; sheet(K, 'carbon', (u, v) => P(u, v, 0), 28, 14, [0, 1, 0], 'part', 45); sheet(K, 'matt', (u, v) => P(u, v, 0.008), 28, 6, [0, -1, 0], 'part', 45); sheet(K, 'carbon', (u, v) => P(u, 0, v * 0.008), 28, 1, [0, 0, 1]); sheet(K, 'matt', (u, v) => { const p = P(u, 0.4, 0.008), q = y(p[0], p[2]); return [p[0], lerp(q, p[1], v), p[2]]; }, 28, 1, [0, 0, 1]); }

// Motorhaube ausschneiden und um ihre Oberkante aufstellen, dahinter Motorraum mit Turbomotor
function klappe(K, env, Q) {
  const X = 0.5, y0 = 0.372, y1 = 0.872, hy = 0.872, hz = (Q.rear(0, 0.868) ?? -1.44), rear = (x, y, z) => z < -1.3; K.mats.haube = K.mats.lack; K.mats.haube2 = K.mats.schacht;
  for (const g of env.body) if (g.role === 'paint') { slash(g, env, (x, y, z) => (z < -1.2 ? X - Math.abs(x) : 1)); slash(g, env, (x, y, z) => (z < -1.2 ? y - y0 : 1)); slash(g, env, (x, y, z) => (z < -1.2 ? y1 - y : 1)); }
  split(K, env, (g) => g.role === 'paint', ({ c }) => (rear(...c) && Math.abs(c[0]) < X && c[1] > y0 && c[1] < y1 ? 'haube|paint' : null)); split(K, env, (g) => /Plastic$/.test(g.name), (s) => (inside(s, [-0.1, 0.78, -1.55, 0.1, 0.89, -1.38]) ? 'griffh' : null)); split(K, env, (g) => /Shadow$/.test(g.name), (s) => (inside(s, [-0.45, 0.68, -1.6, 0.45, 0.84, -1.38]) ? false : null));
  // Innenseite: gleiche Fläche, nach innen gerückt und umgedreht
  const out = K.parts.get('haube|paint') || [], M = new THREE.Matrix4().makeTranslation(0, hy, hz).multiply(new THREE.Matrix4().makeRotationX(0.36)).multiply(new THREE.Matrix4().makeTranslation(0, -hy, -hz)); for (const g of out) { const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position, q = n.attributes.normal, P = [], N = [], I = []; for (let i = 0; i < p.count; i += 3) for (const j of [i, i + 2, i + 1]) { I.push(P.length / 3); P.push(p.getX(j) - q.getX(j) * 0.012, p.getY(j) - q.getY(j) * 0.012, p.getZ(j) - q.getZ(j) * 0.012); N.push(-q.getX(j), -q.getY(j), -q.getZ(j)); } K.add('haube2', B.raw(P, I, N)); }
  for (const k of ['haube|paint', 'haube2|part', 'griffh|part']) K.parts.set(k, (K.parts.get(k) || []).map((g) => g.clone().applyMatrix4(M)));
  // Stützen
  const tip = (x, y, z) => V(x, y, z).applyMatrix4(M).toArray(); for (const s of [1, -1]) { const a = [s * 0.455, 0.42, -1.55], b = tip(s * 0.455, 0.5, (Q.rear(0.45, 0.62) ?? -1.6) + 0.02); K.add('titan', tube([a, a.map((v, i) => (v + b[i]) / 2), b], 0.006, 8, 10)); K.add('alu', ball(0.011, 14), b); }
  // Motorraum
  sheet(K, 'schacht', (u, v) => [lerp(-0.56, 0.56, u), lerp(0.2, 0.9, v), -1.1], 4, 4, [0, 0, -1]); for (const s of [1, -1]) sheet(K, 'schacht', (u, v) => [s * 0.54, lerp(0.2, 0.86, v), lerp(-1.1, lerp(-1.57, -1.41, v), u)], 4, 4, [-s, 0, 0]); sheet(K, 'schacht', (u, v) => [lerp(-0.54, 0.54, u), 0.21, lerp(-1.1, -1.58, v)], 4, 4, [0, 1, 0]); sheet(K, 'schacht', (u, v) => [lerp(-0.54, 0.54, u), 0.858, lerp(-1.1, -1.4, v)], 4, 4, [0, -1, 0]);
  K.add('guss', box(0.42, 0.26, 0.24, 0.02, [8, 8, 8]), [-0.05, 0.38, -1.3]); K.add('deckel', box(0.4, 0.075, 0.13, 0.02, [8, 6, 6]), [-0.05, 0.545, -1.3]); for (let i = 0; i < 5; i++) K.add('alu', box(0.36, 0.005, 0.008, 0.002, [4, 4, 4]), [-0.05, 0.584, -1.345 + i * 0.022]); for (let i = 0; i < 4; i++) { const x = -0.2 + i * 0.1; K.add('alu', tube([[x, 0.5, -1.36], [x, 0.53, -1.42], [x, 0.56, -1.44]], 0.02, 12, 14)); K.add('titan', tube([[x, 0.42, -1.4], [x + 0.03, 0.38, -1.46], [0.14, 0.36, -1.47]], 0.016, 14, 12)); }
  K.add('alu', tube([[-0.24, 0.575, -1.45], [-0.05, 0.58, -1.455], [0.12, 0.575, -1.45]], 0.034, 20, 20)); const t = [0.235, 0.4, -1.47]; K.add('alu', torus(0.052, 0.026, 16, 40), [t[0], t[1], t[2]]); K.add('alu', cyl(0.03, 0.038, 0.05, 28).rotateX(-Math.PI / 2), [t[0], t[1], t[2] - 0.03]); K.add('schacht', cyl(0.027, 0.027, 0.004, 28).rotateX(Math.PI / 2), [t[0], t[1], t[2] - 0.056]); K.add('guss', torus(0.045, 0.024, 14, 36), [t[0], t[1], t[2] + 0.055]);
  K.add('schlauch', tube([[0.235, 0.455, -1.46], [0.33, 0.56, -1.44], [0.24, 0.63, -1.42], [0.1, 0.6, -1.44]], 0.026, 36, 16)); K.add('schlauch', tube([[-0.24, 0.575, -1.45], [-0.36, 0.56, -1.42], [-0.4, 0.45, -1.4], [-0.38, 0.3, -1.38]], 0.024, 30, 16)); K.add('kuehler', box(0.13, 0.26, 0.06, 0.01, [6, 6, 6]), [-0.42, 0.4, -1.48]); for (let i = 0; i < 9; i++) K.add('alu', box(0.118, 0.004, 0.064, 0.001, [4, 4, 4]), [-0.42, 0.3 + i * 0.025, -1.48]);
}

function innen(K, env) {
  for (const g of env.body) if (/Shadow$/.test(g.name)) slash(g, env, (x, y) => y - 0.795);
  // schwarze Hülle: Dach und Säulen behalten, der falsche Boden auf Fensterhöhe samt Sitzen und Lenkrad fällt weg
  split(K, env, (g) => /Shadow$/.test(g.name), (s) => { const { c, n, t } = s, big = t > 300; if (s.hi[1] < 0.55 && s.lo[1] < 0.2 && s.hi[0] - s.lo[0] > 1) return n[1] < -0.5 && c[1] < 0.2 && Math.abs(c[0]) < 0.72 ? 'unten' : false; if (s.lo[1] > 0.6 && s.hi[0] - s.lo[0] > 1) return c[1] < 0.795 ? false : c[1] > 1.17 && Math.abs(n[1]) > 0.5 ? 'himmel' : 'saeule'; void big; return Math.abs(c[0]) > 0.58 && c[2] < -1 ? null : false; });
  // Boden, Fußraum, Tunnel, Trennwand zum Motor, Türtafeln
  const fl = 0.135, xi = 0.66, xf = 0.43, z0 = -0.68, z1 = 0.62, z2 = 1.0; sheet(K, 'matte', (u, v) => [lerp(-xi, xi, u), fl, lerp(z0, z1, v)], 10, 12, [0, 1, 0]); sheet(K, 'matte', (u, v) => [lerp(-xf, xf, u), fl + 0.1 * smooth(0.45, 1, v), lerp(z1, z2, v)], 10, 8, [0, 1, 0]); sheet(K, 'blech', (u, v) => [lerp(-xf - 0.18, xf + 0.18, u), lerp(fl, 0.76, v), lerp(z2, 0.72, v)], 10, 8, [0, 0, -1]);
  for (const s of [1, -1]) { sheet(K, 'blech', (u, v) => [s * xf, lerp(fl, 0.76, v), lerp(z1 - 0.01, z2, u)], 6, 6, [-s, 0, 0]); sheet(K, 'blech', (u, v) => [s * lerp(xf, xi, u), lerp(fl, 0.78, v), z1], 4, 6, [0, 0, -1]);
    const X = (y) => 0.645 - 0.04 * smooth(0.6, 0.79, y) - 0.012 * (1 - smooth(0.13, 0.3, y)), rb = -0.7; sheet(K, 'tuer', (u, v) => { const y = lerp(fl, 0.79, v); return [s * X(y), y, lerp(rb, z1 + 0.02, u)]; }, 14, 12, [-s, 0, 0], 'part', 30); sheet(K, 'tuer2', (u, v) => { const y = lerp(0.4, 0.68, v), e = Math.min(u, 1 - u, v * 0.4, (1 - v) * 0.4); return [s * (X(y) - 0.012 * smooth(0, 0.05, e)), y, lerp(-0.3, 0.5, u)]; }, 24, 12, [-s, 0, 0], 'part', 40);
    sheet(K, 'saeule', (u, v) => [s * lerp(0.588, 0.618, v), lerp(0.772, 0.795, v), lerp(rb, 0.6, u)], 14, 2, [-s * 0.4, 1, 0]);
    K.add('schlaufe', tube([[s * 0.635, 0.6, 0.18], [s * 0.6, 0.585, 0.23], [s * 0.6, 0.585, 0.3], [s * 0.635, 0.6, 0.35]], 0.009, 24, 8)); K.add('alu', box(0.012, 0.022, 0.09, 0.005), [s * 0.625, 0.7, 0.33]); K.add('griff', cyl(0.016, 0.02, 0.014, 22), [s * 0.635, 0.47, 0.32], [0, 0, Math.PI / 2]); K.add('alu', tube([[s * 0.622, 0.47, 0.32], [s * 0.612, 0.455, 0.28], [s * 0.608, 0.45, 0.25]], 0.005, 14, 8)); K.add('griff', ball(0.013, 14), [s * 0.597, 0.45, 0.25]); }
  sheet(K, 'blech', (u, v) => [lerp(-1, 1, u) * lerp(0.63, 0.585, v), lerp(fl, 0.8, v), lerp(-0.66, -0.72, v)], 10, 8, [0, 0, 1]); sheet(K, 'matte', (u, v) => [lerp(-0.62, 0.62, u) * lerp(1, 0.9, v), lerp(0.79, 0.845, v), lerp(-0.71, -1.36, v)], 10, 8, [0, 1, 0]); for (const x of [-0.45, -0.15, 0.15, 0.45]) K.add('blech', box(0.03, 0.55, 0.012, 0.005, [4, 6, 4]), [x, 0.46, -0.683], [-0.12, 0, 0]);
  K.add('matte', box(0.17, 0.12, 1.3, 0.035, [8, 8, 10], (v) => { if (v.y > 0) v.x *= 0.8; }), [0, fl + 0.05, 0.05]); for (const s of [1, -1]) for (let i = 0; i < 7; i++) K.add('gummi2', box(0.3, 0.004, 0.012, 0.0015, [4, 4, 4]), [s * 0.27, fl + 0.003, 0.36 + i * 0.045]);
  // Armaturenbrett: Lederpolster oben, darunter Blech in dunkler Wagenoptik, Bogen folgt der Scheibe
  const dz = (x) => -0.3 * x * x; K.add('brett', B.sweep([[0.56, 0.6], [0.555, 0.545], [0.57, 0.505], [0.66, 0.492], [0.72, 0.482], [0.765, 0.478], [0.788, 0.492], [0.797, 0.53], [0.8, 0.62], [0.803, 0.74]], -0.605, 0.605, 40, dz)); K.add('alu', B.sweep([[0.596, 0.487], [0.599, 0.483], [0.75, 0.4705], [0.753, 0.474]], -0.57, 0.05, 24, dz, 20));
  const face = (x, y) => 0.4965 - (y - 0.597) * 0.083 - 0.0155 + dz(x);
  // Bildschirm des digitalen Kombiinstruments (Bild: race/js/dash-f126.js, SCREEN): Gehäuse, Blende, kleine Haube, Fuß auf dem Brett
  { const at = [0.2815, 0.819, 0.445], t = Math.atan2(0.32, 0.947), put = (m, g, x, y, z) => K.add(m, g, [at[0] + x, at[1] + y * Math.cos(t) - z * Math.sin(t), at[2] + y * Math.sin(t) + z * Math.cos(t)], [t, 0, 0]);
    put('griff', box(0.186, 0.124, 0.026, 0.01, [10, 8, 6]), 0, 0, 0.0155); for (const s of [1, -1]) { put('griff', box(0.186, 0.0085, 0.012, 0.003, [8, 4, 4]), 0, s * 0.0575, -0.002); put('griff', box(0.0085, 0.124, 0.012, 0.003, [4, 8, 4]), s * 0.0887, 0, -0.002); }
    put('brett', box(0.19, 0.005, 0.034, 0.0024, [8, 4, 6]), 0, 0.0635, -0.002); K.add('brett', box(0.15, 0.05, 0.07, 0.014, [6, 6, 6]), [0.2815, 0.785, 0.505]); }
  S.pod(K, [0.005, -0.062, -0.129].map((x) => [x, 0.69, face(0.06, 0.69) - 0.006, 0.0255]), { n: [0, 0.083, -0.9965], deep: 0.02, hood: 0 });
  for (let i = 0; i < 5; i++) { const x = 0.01 - i * 0.034, z = face(x, 0.628); K.add('griff', cyl(0.0085, 0.0095, 0.012, 14).rotateX(Math.PI / 2), [x, 0.628, z - 0.004]); K.add('alu', tube([[x, 0.628, z - 0.006], [x, 0.633, z - 0.018], [x, 0.639, z - 0.028]], 0.0032, 8, 8)); } K.add('rotk', cyl(0.013, 0.014, 0.012, 20).rotateX(Math.PI / 2), [-0.17, 0.63, face(0.17, 0.63) - 0.004]);
  K.add('griff', box(0.3, 0.1, 0.008, 0.004, [6, 6, 4]), [-0.36, 0.685, face(0.36, 0.685) - 0.003], [0.083, -0.21, 0]); K.add('schrift', box(0.09, 0.008, 0.004, 0.001, [4, 4, 4]), [-0.36, 0.7, face(0.36, 0.7) - 0.009], [0.083, -0.21, 0]); K.add('alu', box(0.05, 0.012, 0.014, 0.004), [-0.36, 0.652, face(0.36, 0.652) - 0.01], [0.083, -0.21, 0]);
  for (const x of [0.5, -0.535]) { K.add('griff', torus(0.03, 0.006, 10, 32), [x, 0.71, face(x, 0.71) - 0.0], [0, Math.sign(x) * 0.3, 0]); for (let i = 0; i < 3; i++) K.add('griff', box(0.05, 0.005, 0.012, 0.002, [4, 4, 4]), [x, 0.695 + i * 0.014, face(x, 0.71)], [0.3, Math.sign(x) * 0.3, 0]); }
  // Lenkrad, Säule, Hebel
  const c = [0.2815, 0.785, 0.29], w = S.helm(K, c, [0, 0.4, -0.917], 0.158, { rim: 'leder', metal: 'alu', spokes: [[0, 0.03], [Math.PI, 0.03], [Math.PI / 2, 0.032]], hub: 0.042, horn: 'black', drop: 0.045 }); K.add('griff', tube([w.at(-0.055), w.at(-0.13), w.at(-0.23)], 0.028, 8, 20)); K.add('matt', tube([w.at(-0.2), w.at(-0.45), w.at(-0.68)], 0.014, 8, 14)); for (const s of [1, -1]) { const p = w.at(-0.1); K.add('griff', tube([p, [p[0] + s * 0.08, p[1] + 0.004, p[2] - 0.006], [p[0] + s * 0.145, p[1] + 0.014, p[2] - 0.022]], 0.0055, 16, 10)); }
  // gelbe Marke oben am Kranz
  S.bucket(K, 0.2815, 0.3, -0.33, { w: 0.46, lean: 17, tall: 0.78, deep: 0.45, piping: 'keder' }); S.bucket(K, -0.2815, 0.3, -0.33, { w: 0.46, lean: 17, tall: 0.78, deep: 0.45, piping: 'keder', belt: 'gurt' });
  S.feet(K, 0.28, 0.3, 0.84); S.stick(K, [0.005, fl + 0.108, 0.2], 0.25, { knob: 'keder' }); S.lever(K, [-0.055, fl + 0.108, 0.02], 0.2);
  // Käfig, Domstrebe, Feuerlöscher
  T.cage(K, [[[0.56, 0.14, -0.6], [0.57, 0.6, -0.6], [0.555, 0.85, -0.6], [0.52, 1.1, -0.6], [0.42, 1.185, -0.6], [0, 1.205, -0.6], [-0.42, 1.185, -0.6], [-0.52, 1.1, -0.6], [-0.555, 0.85, -0.6], [-0.57, 0.6, -0.6], [-0.56, 0.14, -0.6]], [[0.42, 1.175, -0.61], [0.46, 1.0, -0.92], [0.5, 0.85, -1.18]], [[-0.42, 1.175, -0.61], [-0.46, 1.0, -0.92], [-0.5, 0.85, -1.18]], [[0.555, 0.82, -0.605], [0, 0.82, -0.605], [-0.555, 0.82, -0.605]]], 0.017, 'kaefig');
  K.add('rotk', cyl(0.045, 0.045, 0.24, 28).rotateZ(Math.PI / 2), [-0.02, 0.9, -0.95]); K.add('alu', cyl(0.018, 0.024, 0.04, 20).rotateZ(Math.PI / 2), [0.12, 0.9, -0.95]); for (const x of [-0.09, 0.05]) K.add('griff', torus(0.047, 0.004, 8, 32).rotateY(Math.PI / 2), [x, 0.9, -0.95]); for (const x of [-0.09, 0.05]) K.add('alu', box(0.018, 0.075, 0.05, 0.004, [4, 4, 4]), [x, 0.822, -0.95]);   // Böcke auf der Ablage
  // Innenspiegel, Sonnenblenden
  B.mirror(K, [0, 1.152, 0.215], [0.24, -0.06, -0.96], 0.17, 0.05, 'black', 0.02, 0.018); K.add('griff', tube([[0, 1.165, 0.228], [0, 1.2, 0.245], [0, 1.235, 0.25]], 0.005, 12, 8)); for (const s of [1, -1]) K.add('himmel', box(0.36, 0.012, 0.11, 0.005, [8, 4, 6]), [s * 0.27, 1.2, 0.17], [0.2, 0, 0]);
}

function f126(K, env) {
  T.looks(K, { schacht: [null, '#0b0b0c', 0.1, 0.8], guss: [null, '#5b5e61', 0.7, 0.5], deckel: [null, '#b0160f', 0.3, 0.4], schlauch: [null, '#1d56b8', 0.05, 0.4], kuehler: [null, '#23252a', 0.6, 0.5], spiegel: [null, '#0d0d0f', 0.2, 0.35], griffh: [null, '#0d0d0f', 0.1, 0.45], abschlepp: [null, '#c51a14', 0, 0.55], unten: [null, '#151516', 0, 0.92], orange: [null, '#d8650a', 0, 0.25],
    himmel: ['wool', '#b9b4a8'], saeule: ['plastic', '#2a2a2d'], matte: ['carpet', '#2c2b2e'], blech: ['plastic', '#46494e'], tuer: ['leather', '#232326'], tuer2: ['check', '#a4562a'], brett: ['leather', '#202023'], griff: ['plastic', '#151517'], gummi2: ['plastic', '#0f0f10'], leder: ['leather', '#19191b'], sitz: ['check', '#b05c2c'], wange: ['leather', '#1d1d20'], schale: [null, '#17181b', 0.3, 0.3], keder: [null, '#e06a12', 0.05, 0.4], gurt: [null, '#c4511a', 0, 0.75], schlaufe: [null, '#c4511a', 0, 0.75], kaefig: [null, '#d6d7d4', 0.2, 0.35], rotk: [null, '#c01a14', 0.1, 0.35] });
  innen(K, env); aussen(K, env); const skin = B.skinOf(env, (g) => g.role === 'paint');
  B.wells(K, env, skin, [0.44, 0.5], 0.64, 0.45, [0.64, 0], 0.3);
  for (const k in env.W) { const v = k[0] === 'F'; T.alloy(env, k, { R: 0.265, rim: 0.182, w: v ? 0.215 : 0.255, x: v ? 0.745 : 0.745, dish: v ? 0.045 : 0.075, spokes: 8, wide: 0.034, bolts: 24, hub: 0.05, cone: 0.008, cal: '#111214', colors: { face: '#e9e8e4', metal: 0.1, rough: 0.35, lip: '#d5d8da', lipMetal: 1, lipRough: 0.16, bolt: '#8f9398' } }); }
}
export function build(name, env) { const K = new Kit(name); f126(K, env); return K.out(env); }
