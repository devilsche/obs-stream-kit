/* Zusatzteile für den PUBG Coupe RB (cars.json: kit = diese Datei, parts = "couperb"). Das Ausgangsmodell ist ein gepflegtes Chrom-Coupé; das
 * Fahrzeug im Spiel hat ein rotbraunes Stoffdach, einen breiten Gittergrill mit schmalem Rahmen, durchgehende dunkle Stoßfänger, runde orange
 * Blinker, eine Lufthutze und dunkle Stahlräder mit Chromring, dafür weder Zierleisten noch Seitenleuchten.
 * Maße in Autoachsen (+x links, +z vorn, Boden 0, z = 0 zwischen den Achsen). */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import { cast } from './race_ao.mjs';
import { split } from './race_kit_split.mjs';
import { replace, steelWheel, drum } from './race_kit_wheels.mjs';
import { slash, loop, shrink, band, fill, sheet, loft, turned, letters, smooth } from './race_kit_shape.mjs';
const { Kit, box, cyl, ball, lerp, skinOf } = B;
const F = (x, y) => 1.9375 + (y - 0.628) * 0.12 - 0.39 * x * x;   // Fläche der Grillöffnung
const G = [0.486, 0.503, 0.754, 0.078];   // Grill: halbe Breite, unten, oben, Eckradius
const inGrill = (x, y) => { const [w, a, b, r] = G, e = 0.007, dx = Math.abs(x) - (w - e - r), dy = Math.abs(y - (a + b) / 2) - ((b - a) / 2 - e - r); return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(0, Math.max(dx, dy)) - r; };   // < 0 innen
const cloth = (x, y, z) => Math.min(0.425 + 0.09 * Math.max(0, 1 - (x / 0.52) ** 2) - (y - 0.96) * 1.48 - z, y - 0.949 - Math.max(0, -1.25 - z) * 0.13);   // > 0 Stoffdach
const vent = (x, y, z) => (Math.abs(x) > 0.6 ? Math.min(-1.566 - z, z + 1.874, y - 0.771, 0.876 - y) : -1);   // Lüftungsgitter hinten: Blech wird geschlossen
const ROOF = (z) => 1.207 - 0.52 * Math.max(0, -0.68 - z) ** 1.6;   // Oberkante des überdeckten Seitenfensters
const pane = (x, y, z) => Math.min(Math.abs(x) - 0.42, z + 0.99, -0.6 - z, y - 0.949, ROOF(z) - 0.006 - y);   // > 0 im Bereich des Seitenfensters
function bumper(K, m, half, yb, yt, s, D = 0.05) {   // half = Verlauf [x, z] der linken Hälfte ab der Mitte, s = +1 vorn / −1 hinten
  const P = [...half.slice(1).map(([x, z]) => [-x, z]).reverse(), ...half], c = yt - yb; loft(K, m, P.map(([x, z], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...t), n = [-t[1] / l, t[0] / l], q = Math.min(1, 0.45 + Math.min(i, P.length - 1 - i) * 0.3), y0 = lerp((yb + yt) / 2, yb, 0.6 + 0.4 * q), h = c * (0.6 + 0.4 * q);
    return [[-0.014, 0.08], [0, 0], [0.032, 0.025], [0.044, 0.1], [0.05, 0.27], [0.05, 0.62], [0.047, 0.83], [0.034, 0.965], [0, 1], [-0.014, 0.92]].map(([o, v]) => { const d = o < 0 ? o : o * q * D / 0.05; return [x + n[0] * d, y0 + h * v, (z + n[1] * d) * s]; }); }), true, 42);
}
const curve = (z0, k, x1, R, end) => { const p = []; for (let i = 0; i <= 14; i++) { const x = x1 * i / 14; p.push([x, z0 - k * x * x]); } const a0 = Math.atan(2 * k * x1), [x, z] = p[14]; for (let i = 1; i <= 14; i++) { const a = lerp(a0, 1.47, i / 14); p.push([x + R * (Math.sin(a) - Math.sin(a0)), z - R * (Math.cos(a0) - Math.cos(a))]); } const e = p[p.length - 1]; p.push([e[0] + 0.004, e[1] - end / 2], [e[0] + 0.007, e[1] - end]); return p; };
function couperb(K, env) {
  Object.assign(K.mats, {
    lack: [null, '#ffffff', 0.3, 0.4], stoff: [null, '#3f2219', 0, 0.88], stoss: [null, '#1d1c1c', 0.55, 0.34], schwarz: [null, '#0e0e0f', 0.1, 0.46], matt: [null, '#0a0a0a', 0, 0.9], gitter: [null, '#24211f', 0.4, 0.5], rahmen: [null, '#8d8a86', 0.9, 0.36], ring: [null, '#4a4a4b', 0.9, 0.3], chrom: [null, '#a3a4a5', 0.95, 0.26],
    linse: [null, '#e6ecef', 0, 0.08], orange: [null, '#b8481a', 0, 0.3], schild: [null, '#b9b6ab', 0, 0.55], schrift: [null, '#17181a', 0, 0.6]
  });
  const ob = (...n) => { const r = new RegExp('^Object_(' + n.join('|') + ')<'); return (g) => r.test(g.full); };
  // Front, Zierleisten, Seitenleuchten, Schriftzüge und Lüftungsgitter des Ausgangsmodells weg
  split(K, env, (g) => g.role !== 'paint' && !/^Object_(648|654|1311|1314|14\d\d)</.test(g.full), ({ c }) => (c[2] > 1.6 && c[1] > 0.36 ? false : c[2] < -1.5 && c[1] > 0.77 && c[1] < 0.88 && Math.abs(c[0]) > 0.7 && c[2] > -1.87 ? false : null));
  split(K, env, ob(648), ({ c }) => (c[2] > 1.76 ? false : null));
  split(K, env, ob(522, 525, 675, 678, 681, 684, 690, 807, 810, 135, 138, 141, 147, 789, 792, 126, 657, 660, 162, 165, 168, 174), () => false); split(K, env, ob(171), ({ c }) => (c[1] < 0.494 ? false : null));
  split(K, env, ob(93, 108), ({ lo, hi }) => (hi[2] < -0.7 && lo[2] > -0.95 && hi[1] < 0.5 && Math.abs(lo[0]) > 0.6 ? 'lack|paint' : null));
  split(K, env, ob(90, 834, 1029), ({ lo, hi }) => (lo[2] > -0.96 && hi[2] < -0.6 && lo[1] > 0.9 && hi[1] < 1.2 ? false : null));
  split(K, env, ob(96), ({ c, lo, hi }) => (c[1] > 0.93 && c[2] < -0.655 && c[2] > -1 && hi[2] > 0 && Math.abs(c[0]) > 0.45 && hi[0] - lo[0] < 0.4 ? false : lo[2] > -1.05 && hi[2] < -0.55 && lo[1] > 0.9 && Math.min(Math.abs(lo[0]), Math.abs(hi[0])) > 0.45 ? false : hi[2] < -0.6 && lo[2] < -2 && hi[0] - lo[0] < 0.15 ? 'lack|paint' : hi[2] > 0.4 && hi[0] - lo[0] > 1 ? 'lack|paint' : lo[1] < 0.7 ? 'schwarz' : hi[0] - lo[0] < 0.25 ? 'ring' : 'schwarz'));
  split(K, env, ob(405, 408), ({ lo, hi }) => (hi[1] > 1.1 ? 'ring' : 'chrom')); split(K, env, ob(399, 402), () => 'schwarz'); split(K, env, ob(1320), () => 'chrom'); split(K, env, ob(621, 501), () => 'ring');
  const haut = skinOf(env, (g) => g.role === 'paint'), top = (x, z) => 2 - cast(haut, x, 2, z, 1e-6, -1, 1e-6, 1.8), side = (d, y, z) => 3 - cast(haut, d * 3, y, z, -d, 1e-6, 1e-6, 3);
  for (const g of env.body) { if (/^Object_630</.test(g.full)) slash(g, env, (x, y, z) => (z > 1.6 ? inGrill(x, y) : 1)); if (/^Object_87</.test(g.full)) { slash(g, env, cloth); slash(g, env, vent); slash(g, env, pane); } }
  split(K, env, ob(630), ({ c: [x, y, z] }) => (z > 1.6 && inGrill(x, y) < 0 ? false : null)); split(K, env, ob(87), ({ c, n }) => (pane(...c) > 0 ? false : cloth(...c) > 0 ? 'stoff' : vent(...c) > 0 && n[0] * Math.sign(c[0]) > 0.3 ? false : null));
  for (const d of [1, -1]) sheet(K, 'lack', (u, v) => { const z = lerp(-1.563, -1.877, u), y = lerp(0.768, 0.879, v), a = side(d, 0.766, z), b = side(d, 0.881, z); return [d * (lerp(a, b, v) + 0.0012 * Math.sin(v * Math.PI)), y, z]; }, 16, 10, [d, 0.2, 0], 'paint');

  // Seitenfenster hinten vom Verdeck überdeckt (innen dunkles Futter)
  for (const d of [1, -1]) { const hit = (y, z, up) => { for (let k = 0; k < 14; k++) { const x = side(d, y + up * k * 0.004, z); if (x > 0.35) return [x, y + up * k * 0.004]; } return [0.6, y]; }, col = (u) => { const zb = lerp(-0.632, -1.0, u), zt = lerp(-0.668, -1.0, u); return [zb, zt, hit(0.9485, zb, -1), hit(ROOF(zt), zt, 1)]; };
    const [, , [e0, y0], [e1, y1]] = col(1), bow = (v) => side(d, lerp(y0, y1, v), -1) - lerp(e0, e1, v), at = (u, v) => { const [zb, zt, [xb, yb], [xt, yt]] = col(u), h = (yt - yb) / (y1 - y0); return [d * (lerp(xb, xt, v) + bow(v) * h * h + 0.0014), lerp(yb, yt, v), lerp(zb, zt, v)]; };
    for (const o of [0, 1, 2]) sheet(K, 'ring', (u, v) => { const q = at(0, v), e = o === 0 ? [u * 0.016 - 0.012, 0.007] : o === 1 ? [0.004, 0.007 - u * 0.016] : [-0.012, 0.007 - u * 0.012]; return [q[0] + d * e[1], q[1], q[2] + e[0]]; }, 1, 20, o ? [0, 0, o === 1 ? 1 : -1] : [d, 0.4, 0]);
    sheet(K, 'stoff', at, 24, 24, [d, 0.4, 0]); sheet(K, 'matt', (u, v) => { const q = at(u, v); return [q[0] - d * 0.012, q[1], q[2]]; }, 12, 12, [-d, -0.4, 0]); }

  /* Front: Gittergrill mit schmalem Rahmen */
  const L = loop(-G[0], G[0], G[1], G[2], G[3], 12, 30); band(K, 'rahmen', L, F, [[0, -0.07], [0, 0.006], [0.003, 0.0115], [0.009, 0.0145], [0.017, 0.0125], [0.022, 0.006], [0.024, -0.004], [0.025, -0.05]], 'part', 50); fill(K, 'matt', shrink(L, 0.02), (x, y) => F(x, y) - 0.045);
  { const w = G[0] - 0.024, [, a, b, r] = G, cy = (a + b) / 2, hh = (b - a) / 2 - 0.022, end = (x) => { const o = Math.abs(x) - (w - r * 0.75), q = r * 0.75; return hh - (o > 0 ? q - Math.sqrt(Math.max(0, q * q - o * o)) : 0); };
    for (let i = -27; i <= 27; i++) { const x = i * 0.0168, h = end(x); sheet(K, 'gitter', (u, v) => [x + (u - 0.5) * 0.0042, cy + (v * 2 - 1) * h, F(x, cy + (v * 2 - 1) * h) - 0.018 + (u > 0.3 && u < 0.7 ? 0.002 : 0)], 2, 6, [0, 0, 1]); }
    for (let j = -6; j <= 6; j++) { const y = cy + j * 0.0168, o = Math.abs(j * 0.0168) - (hh - r * 0.75), W = w - (o > 0 ? r * 0.75 - Math.sqrt(Math.max(0, (r * 0.75) ** 2 - o * o)) : 0); sheet(K, 'gitter', (u, v) => [(u * 2 - 1) * W, y + (v - 0.5) * 0.0042, F((u * 2 - 1) * W, y) - 0.0165 + (v > 0.3 && v < 0.7 ? 0.002 : 0)], 30, 2, [0, 0, 1]); } }
  for (const d of [1, -1]) {
    // Scheinwerfer: dunkler, tiefer Ring, Streuscheibe zurückgesetzt; darunter runder Blinker in schwarzer Fassung
    const x = d * 0.6525, y = 0.7015, n = [d * 0.06, 0, 1]; turned(K, 'ring', [[0.1145, -0.05], [0.115, 0.008], [0.113, 0.024], [0.105, 0.033], [0.097, 0.034], [0.091, 0.026], [0.0875, 0.006], [0.087, -0.02]], [x, y, 1.797], n, 'part', 64, 50); B.lamp(K, [x, y, 1.799], n, 0.086, 0.055, { glass: 0.2, ring: 0.003, rm: 'schwarz' });
    turned(K, 'schwarz', [[0.054, -0.02], [0.0545, 0.008], [0.051, 0.014], [0.045, 0.014], [0.042, 0.008], [0.042, -0.01]], [d * 0.653, 0.499, 1.768], n, 'part', 48, 50); K.add('orange', ball(0.0425, 32).scale(1, 1, 0.42), [d * 0.653, 0.499, 1.775], [0, 0, 0], 'orange');
  }
  bumper(K, 'stoss', curve(1.955, 0.3, 0.6, 0.272, 0.05), 0.36, 0.456, 1); bumper(K, 'stoss', curve(2.268, 0.26, 0.5, 0.29, 0.04), 0.405, 0.488, -1);
  for (const d of [1, -1]) { K.add('schwarz', box(0.05, 0.036, 0.16, 0.006, [4, 4, 4]), [d * 0.36, 0.4, 1.86]); K.add('schwarz', box(0.05, 0.05, 0.12, 0.006, [4, 4, 4]), [d * 0.36, 0.445, -2.18]); }
  // Kennzeichen: hell, vorn unter dem Stoßfänger, hinten auf dem Blech
  const plate = (at, q) => { K.add('schrift', box(0.41, 0.108, 0.006, 0.003, [6, 6, 4]), at, q); const f = (o) => { const v = B.V(0, 0, o).applyEuler(new THREE.Euler(...q)); return [at[0] + v.x, at[1] + v.y, at[2] + v.z]; }; K.add('schild', box(0.4, 0.098, 0.006, 0.003, [6, 6, 4]), f(0.0025), q); letters(K, 'schrift', 'PB-4266', f(0.0062), 0.062, q, 0.13); };
  plate([0, 0.318, 1.98], [0.06, 0, 0]); plate([0, 0.565, -2.236], [-0.4, Math.PI, 0]);

  /* Haube: Lufthutze mit schwarzem Einlass */
  { const z0 = 1.4, l = 0.54, w = 0.15, H = 0.048, prof = (u) => smooth(0, 0.16, Math.min(u, 1 - u)) ** 0.8, W = (v) => w * (1 - 0.18 * v), ht = (u, v) => H * prof(u) * (1 - smooth(0.12, 1, v)); const P = (u, v) => { const x = (u * 2 - 1) * W(v), z = z0 - l * v; return [x, top(x, z) + ht(u, v) - (prof(u) < 0.01 || v === 1 ? 0.0015 : 0), z]; };
    sheet(K, 'lack', P, 44, 26, [0, 1, 0], 'paint'); sheet(K, 'lack', (u, v) => { const q = P(u, 0), h = ht(u, 0), k = Math.min(0.01, h * 0.4) * v; return [q[0] * (1 - 0.03 * v), q[1] - k, z0 + 0.004 * Math.sin(v * Math.PI)]; }, 44, 4, [0, 0, 1], 'paint');
    sheet(K, 'matt', (u, v) => { const x = (u * 2 - 1) * w * 0.965, h = ht(u, 0); return [x, top(x, z0) + 0.001 + Math.max(0, h - Math.min(0.009, h * 0.36)) * v, z0 - 0.012 * Math.sin(Math.min(1, h / H) * 1.5)]; }, 44, 3, [0, 0, 1]); for (const k of [0.35, 0.68]) sheet(K, 'gitter', (u, v) => { const t = lerp(0.12, 0.88, u), x = (t * 2 - 1) * w, h = ht(t, 0) - 0.008; return [x, top(x, z0) + h * k + (v - 0.5) * 0.004, z0 - 0.002]; }, 30, 1, [0, 0, 1]); }
  // Antenne hinten links
  { const x = 0.722, z = -1.62, y = Math.max(0.938, top(x, z)); K.add('schwarz', cyl(0.009, 0.014, 0.024, 20), [x, y + 0.008, z]); K.add('ring', cyl(0.002, 0.003, 0.5, 10), [x, y + 0.26, z], [-0.06, 0, 0]); }
  /* Räder: dunkle Stahlfelge mit kleinen Fenstern, schmaler Chromring */
  for (const k of ['FL', 'FR', 'RL', 'RR']) replace(env, k, (T, H, { x, y, z, side: s }) => { Object.assign(T.mats, { felge: [null, '#242322', 0.45, 0.42], chromring: [null, '#a9a7a2', 0.95, 0.28], kappe: [null, '#3a3938', 0.7, 0.4], zink: [null, '#4a4947', 0.7, 0.45] }); const { w, r } = env.wheels[k], o = { R: r, rim: 0.196, w: w - 0.002, dish: 0.03, holes: 12, nuts: 5, cap: 0, hub: 0.1, blocks: 0, grooves: 4 };
    steelWheel(T, x, y, z, s, o); drum(H, x, y, z, s, o); const f = x + s * (w / 2 * 0.8); turned(T, 'chromring', [[0.2115, -0.002], [0.2105, 0.0045], [0.204, 0.0065], [0.194, 0.003], [0.183, -0.006], [0.176, -0.022]], [f, y, z], [s, 0, 0], 'part', 80, 60); turned(T, 'kappe', [[0.05, -0.03], [0.049, -0.006], [0.042, 0.002], [0.02, 0.005], [0.0001, 0.0055]], [f, y, z], [s, 0, 0], 'part', 48, 40); });
}
export function build(name, env) { const K = new Kit(name); couperb(K, env); return K.out(env); }
