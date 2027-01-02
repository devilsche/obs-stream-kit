/* Race – Trabant 601 als Straßenrenner mit Augenzwinkern: himmelblau mit weißem Dach, kantige angeschraubte Backen, tiefe Schürze mit Gittern, Bürzel,
 * weiße Achtspeichenfelgen, dicke Zweitakt-Birne mit einem Endrohr – und oben der Dachträger mit Koffer und Reserverad, weil es nachher noch an den See geht.
 * Karosserie und Scheiben stammen vom Modell (die rostige Haut fällt weg, Radstand auf 2,02 m gestaucht); Räder, Anbauteile und Innenraum sind neu.
 * cars.json: kit = diese Datei, parts = "trabant". Maße in Autoachsen (+x links, +z vorn, Boden 0). */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as S from './race_kit_small.mjs';
import { cast } from './race_ao.mjs';
import { split } from './race_kit_split.mjs';
import { sheet, slash, smooth, turned, letters } from './race_kit_shape.mjs';
const { Kit, V, box, cyl, ball, torus, tube, lerp } = B;
const inside = (s, b) => [0, 1, 2].every((k) => s.lo[k] >= b[k] - 2e-3 && s.hi[k] <= b[k + 3] + 2e-3), of = (r) => (g) => r.test(g.full), OUT = of(/TrabantOutside/);
const D = 0.062, DACH = 1.215;   // Stauchung je Achse, Höhe der Farbgrenze am Dach

// Bild eines Werkstoffs als Tastfunktion (u, v) → [r, g, b]
async function pixel(env, g) { const { data, info } = await env.sharp(Buffer.from(g.mat.getBaseColorTexture().getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return (u, v) => { const x = Math.min(info.width - 1, Math.max(0, Math.floor(u * info.width))), y = Math.min(info.height - 1, Math.max(0, Math.floor(v * info.height))), i = (y * info.width + x) * 3; return [data[i], data[i + 1], data[i + 2]]; }; }
// Radstand: zwischen den Achsen stauchen, davor und dahinter verschieben
function radstand(env) { for (const g of new Set(env.body.map((q) => q.P))) for (let i = 2; i < g.length; i += 3) g[i] -= D * Math.min(1, Math.max(-1, (g[i] - env.mid) / 0.62)); for (const k in env.W) { const s = env.wheels[k].z > 0 ? -D : D; env.W[k].c[2] += s; env.wheels[k].z += s; } }

async function haut(K, env) {
  const px = await pixel(env, env.body.find(OUT)), weg = [[-0.76, 0.09, 1.29, 0.76, 0.28, 1.6], [-0.76, 0.23, -1.9, 0.76, 0.36, -1.6], [-0.29, 0.37, -1.83, 0.29, 0.56, -1.77], [0.45, -0.05, 0.67, 0.73, 0.3, 0.71], [-0.73, -0.05, 0.67, -0.45, 0.3, 0.71], [0.45, 0.04, -1.34, 0.73, 0.3, -1.3], [-0.73, 0.04, -1.34, -0.45, 0.3, -1.3], [0.16, 0.15, -1.9, 0.62, 0.41, -0.55], [0.08, 0.6, 0.49, 0.6, 0.87, 0.55], [0.57, 0.86, 0.35, 0.77, 0.99, 0.47], [-0.77, 0.86, 0.35, -0.57, 0.99, 0.47], [-0.04, 0.66, -1.87, 0.04, 0.75, -1.81]];
  split(K, env, OUT, (s) => {
    const [x, y, z] = s.c, a = Math.abs(x); if (weg.some((b) => inside(s, b))) return false;
    const [r, g, b] = px(...s.u), rot = r > 140 && g < 110, hell = r > 130 && g > 120 && b > 90 && r > b + 12, tief = Math.max(r, g, b) < 60, q = Math.hypot(a - 0.588, y - 0.657);
    if (z > 1.4 && s.hi[1] - s.lo[1] < 0.2 && s.lo[1] > 0.36 && s.hi[1] < 0.545 && s.hi[0] - s.lo[0] > 0.0 && a < 0.44) return 'chrome';   // Grill
    if (z > 1.4 && inside(s, [Math.sign(x) * 0.5875 - 0.065, 0.34, 1.4, Math.sign(x) * 0.5875 + 0.065, 0.435, 1.51])) return rot ? 'blink|orange' : 'gummi';
    if (z > 1.49 && q < 0.108 && !tief) return false;   // Scheinwerfer: eigene Gläser
    if (z > 1.46 && q < 0.125 && tief) return q > 0.1 ? 'gummi' : false;
    if (z < -1.79 && a > 0.6 && rot) return y < 0.468 && y > 0.4 ? 'blink2|orange' : 'bremsl|red'; if (inside(s, [Math.sign(x) * 0.658 - 0.06, 0.36, -1.82, Math.sign(x) * 0.658 + 0.06, 0.835, -1.76])) return 'chrome';
    if (s.hi[1] - s.lo[1] < 0.06 && a > 0.68 && y > 0.735 && y < 0.79 && z < -0.14 && z > -0.34) return 'chrome';   // Türgriffe
    if (inside(s, [Math.sign(x) * 0.555 - 0.02, 1.04, -1.1, Math.sign(x) * 0.555 + 0.02, 1.21, -0.9])) return 'gummi';   // Entlüftung in der C-Säule
    if (tief && s.t < 5000 && (y > 0.862 || (a > 0.59 && a < 0.67 && y > 0.765 && y < 0.856))) return 'gummi'; return null;
  });
  split(K, env, of(/TrabantInside/), (s) => (s.lo[1] > 0.85 && s.lo[2] > 0.3 ? 'gummi' : false));
}

function aussen(K, env) {
  const paint = (g) => g.role === 'paint'; S.arches(K, env, [0.31, 0.31]); const Q = T.sonde(env);
  for (const k in env.wheels) { const v = k[0] === 'F'; T.flare(K, 'lack', env, Q, k, { r: 0.034, h: 0.085, out: v ? 0.8 : 0.825, a: v ? [2, 14] : [14, 4], role: 'paint', bulge: 1, edge: 0.014, n: 60, bolts: 9 }); }
  // Frontschürze: untere und obere Leiste, dazwischen drei Gitter, außen geschlossen
  const FP = [[0.79, 1.325], [0.786, 1.37], [0.755, 1.45], [0.67, 1.515], [0.45, 1.556], [0.2, 1.57], [0, 1.572]], L = S.way(FP, 96), at = (x) => L.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b)), mid = L.filter((p) => Math.abs(p[0]) < 0.56), P = { role: 'paint', deg: 38 };
  T.trail(K, 'lack', L, [[-0.07, 0.108], [0, 0.106], [0.008, 0.112], [0.008, 0.138], [0, 0.144], [-0.07, 0.144]], P); T.trail(K, 'lack', L, [[-0.07, 0.212], [0, 0.212], [0.008, 0.218], [0.012, 0.262], [0.004, 0.292], [-0.016, 0.304], [-0.028, 0.303], [-0.07, 0.27]], P);
  for (const q of [L.filter((p) => p[0] > 0.54), L.filter((p) => p[0] < -0.54)]) T.trail(K, 'lack', q, [[-0.05, 0.13], [0.003, 0.13], [0.003, 0.225], [-0.05, 0.225]], P); for (const x of [-0.19, 0.19]) { const [px, pz] = at(x); K.add('lack', box(0.03, 0.1, 0.05, 0.004, [4, 4, 4]), [px, 0.178, pz - 0.022], [0, 0, 0], 'paint'); }
  T.trail(K, 'kern', mid, [[-0.06, 0.13], [-0.045, 0.13], [-0.045, 0.225], [-0.06, 0.225]]); for (let i = 0; i < 7; i++) K.add('gitter', tube(mid.map(([x, z]) => [x, 0.151 + i * 0.0095, z - 0.034]), 0.0016, 60, 6)); for (let x = -0.525; x < 0.53; x += 0.0175) { const p = at(x); K.add('gitter', cyl(0.0014, 0.0014, 0.075, 6), [x, 0.178, p[1] - 0.033]); }
  S.shelf(K, 'lack', L.filter((p) => Math.abs(p[0]) < 0.74), Q, { y: 0.3005, yb: 0.337, inn: 0.03, max: 0.66, role: 'paint', squeeze: 0.88 });
  T.trail(K, 'glanz', S.way(FP, 80), (t) => { const o = 0.018 + 0.026 * Math.sin(t * Math.PI); return [[-0.16, 0.093], [o, 0.0915], [o + 0.004, 0.097], [o - 0.002, 0.105], [-0.012, 0.112], [-0.16, 0.113]]; }, { deg: 40 });
  // Schweller
  for (const s of [1, -1]) { const w = [[0.712, -0.68], [0.715, -0.35], [0.716, 0], [0.715, 0.35], [0.711, 0.68]].map(([x, z]) => [s * x, z]), p = s > 0 ? w : w.slice().reverse(); T.trail(K, 'lack', p, [[-0.04, 0.112], [0.06, 0.114], [0.074, 0.124], [0.07, 0.2], [0.05, 0.222], [-0.004, 0.236], [-0.04, 0.238]], P); T.trail(K, 'glanz', p, [[-0.04, 0.093], [0.082, 0.0915], [0.09, 0.098], [0.084, 0.108], [0.06, 0.116], [-0.04, 0.116]], { deg: 40 }); }
  // Heckschürze, Kennzeichen, Bürzel zwischen den Flossen
  const R = S.way([[0.812, -1.325], [0.8, -1.42], [0.765, -1.62], [0.72, -1.76], [0.58, -1.835], [0.3, -1.862], [0, -1.866]].map(([x, z]) => [-x, z]), 96); T.trail(K, 'lack', R, [[-0.08, 0.2], [0, 0.198], [0.008, 0.206], [0.012, 0.262], [0.004, 0.318], [-0.016, 0.332], [-0.028, 0.331], [-0.08, 0.29]], P); S.shelf(K, 'lack', R, Q, { y: 0.3285, yb: 0.354, end: -1, inn: 0.03, max: 0.66, role: 'paint', squeeze: 0.88 });
  T.plate(K, [0, 0.47, (Q.rear(0, 0.47) ?? -1.8) - 0.007], 0.44, 0.1); const E = []; for (let i = 0; i <= 40; i++) { const x = lerp(-0.592, 0.592, i / 40); E.push([x, -1.795 + 0.02 * (x / 0.592) ** 2]); } T.trail(K, 'lack', E, (t) => { const k = smooth(0, 0.2, Math.min(t, 1 - t)), h = (y, y0) => lerp(y0, y, 0.12 + 0.88 * k); const x = lerp(-0.592, 0.592, t), d = (z, o) => (Q.top(x, z) ?? 0.77) + o, ym = d(-1.745, 0.007); return [[-0.115, d(-1.68, -0.006)], [-0.02, 0.75], [0.004, 0.756], [h(0.042, 0.006), h(0.8, 0.765)], [h(0.066, 0.008), h(0.832, 0.77)], [h(0.06, 0.004), h(0.839, 0.776)], [h(0.026, -0.01), h(0.834, 0.783)], [-0.05, lerp(ym, 0.829, 0.6 * k)], [-0.115, d(-1.68, 0.001)]]; }, P);
  // Scheinwerfer: Chromring, gewölbtes Glas mit Riffelung, dahinter Spiegel
  for (const s of [1, -1]) { const c = [s * 0.588, 0.657, 1.529], n = [0, 0.05, 1]; turned(K, 'chrome', [[0.111, -0.03], [0.11, -0.006], [0.104, 0.006], [0.096, 0.009], [0.088, 0.005], [0.086, -0.004]], c, n); turned(K, 'chrome', [[0.09, -0.004], [0.084, -0.03], [0.066, -0.052], [0.04, -0.064], [0.014, -0.068], [0.013, -0.04], [0.0004, -0.036]], c, n); const g = []; for (let i = 0; i <= 30; i++) { const q = 1 - i / 30; g.push([Math.max(0.0004, 0.087 * q), -0.002 + 0.02 * Math.sqrt(1 - (q * 0.97) ** 2) + (i > 6 && i % 3 === 0 ? 0.0009 : 0)]); } turned(K, 'klar', g, c, n, 'clear', 64, 60); }
  // Zweitakt-Birne: Kegel auf, Bauch, Kegel zu, ein dickes Endrohr rechts
  const X = -0.3, y = 0.158; turned(K, 'birne', [[0.03, -0.04], [0.036, -0.02], [0.062, 0.1], [0.062, 0.24], [0.03, 0.5], [0.024, 0.62]], [X, y, -1.66], [0, 0, 1]); for (const z of [-1.42, -1.56]) K.add('naht2', torus(0.0622, 0.0024, 8, 48), [X, y, z]); K.add('matt', box(0.03, 0.09, 0.012, 0.003, [4, 4, 4]), [X, 0.245, -1.5]); T.pipe(K, [X, 0.142, -1.7], [X, 0.133, -1.905], 0.04);
  // Lautsprechergitter oben auf dem Brett, Deckel über dem Aschenbecher (beides sitzt über Vertiefungen des Modells)
  { const yo = (z) => 1 - cast(Q.H, -0.1, 1, z, 1e-6, -1, 1e-6, 1), z0 = 0.505, z1 = 0.552, y0 = yo(z0), y1 = yo(z1), a = -Math.atan2(y1 - y0, z1 - z0); console.log('Brett oben', [0.5, 0.51, 0.52, 0.53, 0.54, 0.55].map((z) => yo(z).toFixed(3)).join()); K.add('gummi', box(0.13, 0.01, z1 - z0 + 0.012, 0.004, [6, 4, 6]), [-0.017, (y0 + y1) / 2 + 0.004, (z0 + z1) / 2], [a, 0, 0]); for (let i = 0; i < 5; i++) K.add('titan', box(0.105, 0.002, 0.004, 0.0008, [4, 4, 4]), [-0.017, lerp(y0, y1, (i + 0.5) / 5) + 0.0095, lerp(z0, z1, (i + 0.5) / 5)], [a, 0, 0]); } K.add('alublech', box(0.15, 0.085, 0.012, 0.005, [6, 6, 4]), [-0.318, 0.764, 0.505]); K.add('titan', ball(0.009, 14), [-0.318, 0.785, 0.497]);
  // Startnummer auf den Türen
  for (const s of [1, -1]) { T.drape(K, 'weiss', Q, (u, v) => [0.485 + Math.sin(u * Math.PI * 2) * v * 0.145, 0.04 + Math.cos(u * Math.PI * 2) * v * 0.145], 56, 5, 0.0025, { dir: 'side', side: s }); letters(K, 'zahl', '6OI', [s * ((Q.side(0.485, 0.04, s) ?? 0.71) + 0.0042), 0.485, 0.04], 0.125, [0, s * Math.PI / 2, 0], 0.17); }
  // Spiegel
  for (const s of [1, -1]) { B.mirror(K, [s * 0.735, 0.955, 0.385], [-s * 0.34, 0.06, -1], 0.13, 0.088, 'chrome', 0.03, 0.035); K.add('chrome', tube([[s * 0.735, 0.95, 0.42], [s * 0.69, 0.915, 0.44], [s * 0.6, 0.875, 0.44]], 0.006, 20, 10)); } B.mirror(K, [0, 1.165, 0.255], [0.16, -0.03, -1], 0.22, 0.056, 'black', 0.016, 0.02); K.add('black', tube([[0, 1.17, 0.27], [0, 1.215, 0.285], [0, 1.262, 0.295]], 0.006, 12, 8));
  sheet(K, 'kern', (u, v) => { const x = lerp(-0.424, 0.424, u), y = lerp(0.383, 0.528, v); return [x, y, (Q.front(x, y) ?? 1.47) + 0.0015]; }, 50, 8, [0, 0, 1], 'part', 60);   // dunkler Grund hinter dem Grill
  traeger(K, Q); B.wells(K, env, Q.H, [0.5, 0.5], 0.63, 0.45, [0.63, 0], 0.3);
  // Heckblech feiner teilen, damit die Verschattung unter Bürzel und über der Schürze keine Zacken bekommt
  const heck = [-0.74, 0.3, -1.95, 0.74, 0.87, -1.55], fein = [...[0.365, 0.4, 0.45, 0.68, 0.72, 0.75].map((y) => [1, y, heck]), ...[-1.7, -1.76].map((z) => [2, z, [-0.74, 0.7, -1.95, 0.74, 0.87, -1.55]]), ...Array.from({ length: 23 }, (_, i) => [0, (i - 11) * 0.055, heck])];
  // Haut: Dach weiß, Innenseiten als Teppich, Verkleidung und Himmel, Rest Wagenfarbe
  for (const g of env.body) if (paint(g)) slash(g, env, (x, y) => y - DACH);
  for (const g of env.body) if (paint(g)) slash(g, env, (x, y, z) => (z > 0.3 && z < 0.7 && y > 0.45 && Math.abs(x) < 0.66 ? y - 0.6 : 1)); for (const g of env.body) if (paint(g)) slash(g, env, (x, y, z) => (z > -1.35 && z < 0.66 && y > 0.6 && y < 0.95 ? y - 0.79 : 1));
  split(K, env, OUT, ({ c: [x, y, z], n, lo, hi, t }) => { const a = Math.abs(x), drin = z > -1.3 && z < 1 && a < 0.72 && y > 0.17 && n[0] * -x + n[1] * (0.6 - y) + n[2] * (-0.1 - z) > 0;
    if (drin && y > DACH) return 'himmel'; if (drin && t < 900 && a > 0.5 && y < 0.79 && hi[1] - lo[1] < 0.2) return 'chrome'; if (drin && y < 0.79 && !(z > 0.42 && z < 0.7 && y > 0.6 && a < 0.665)) return a > 0.5 && z < 0.44 && Math.abs(n[0]) > 0.5 ? 'tuerv' : 'teppich'; if (n[1] < -0.5 && y < 0.45 && a < 0.7 && Math.abs(z) < 1.75) return 'matt'; return y > DACH ? 'dach' : 'lack|paint'; }, fein);
}

// Dachträger: vier Füße in der Regenrinne, zwei Holme, Längsrohre, Holzlatten, Koffer mit Riemen und das Reserverad
function traeger(K, Q) {
  const Z = [0.02, -0.62], h = 1.372; for (const z of Z) { K.add('alu', tube([[-0.55, h, z], [-0.2, h + 0.004, z], [0.2, h + 0.004, z], [0.55, h, z]], 0.011, 30, 12)); for (const s of [1, -1]) { const x = s * 0.5, y = Q.top(x, z) ?? 1.27; K.add('alu', box(0.016, h - y + 0.006, 0.034, 0.004, [4, 4, 4]), [x, (h + y) / 2, z]); K.add('gummi', box(0.04, 0.012, 0.075, 0.005, [6, 4, 6]), [x, y + 0.004, z], [0, 0, -s * 0.18]); } }
  for (const s of [1, -1]) { K.add('alu', tube([[s * 0.545, h + 0.012, 0.13], [s * 0.548, h + 0.03, 0.02], [s * 0.548, h + 0.03, -0.3], [s * 0.548, h + 0.03, -0.62], [s * 0.545, h + 0.012, -0.73]], 0.009, 50, 10)); } for (const z of [0.13, -0.73]) K.add('alu', tube([[-0.545, h + 0.012, z], [0, h + 0.014, z], [0.545, h + 0.012, z]], 0.009, 30, 10));
  for (let i = 0; i < 6; i++) K.add('latte', box(0.062, 0.013, 0.86, 0.004, [4, 4, 4]), [-0.4 + i * 0.16, h + 0.0185, -0.3]);
  const y0 = h + 0.026, kx = 0.04, kz = -0.085, kw = 0.74, kh = 0.165, kd = 0.37; K.add('koffer', box(kw, kh, kd, 0.022, [8, 8, 8]), [kx, y0 + kh / 2, kz]); K.add('kante', box(kw + 0.004, 0.008, kd + 0.004, 0.003, [6, 4, 6]), [kx, y0 + kh * 0.62, kz]);
  for (const s of [1, -1]) for (const q of [1, -1]) for (const v of [1, 0]) K.add('messing', box(0.05, 0.05, 0.05, 0.02, [6, 6, 6]), [kx + s * (kw / 2 - 0.0225), y0 + (v ? kh - 0.0225 : 0.0225), kz + q * (kd / 2 - 0.0225)]);
  for (const s of [1, -1]) { const x = kx + s * 0.2, r = 0.004; K.add('riemen', box(0.034, kh + r * 2, kd + r * 2, 0.024, [4, 8, 8]), [x, y0 + kh / 2, kz]); K.add('messing', box(0.046, 0.034, 0.005, 0.002, [4, 4, 4]), [x, y0 + kh * 0.55, kz + kd / 2 + 0.006]); K.add('messing', box(0.05, 0.03, 0.008, 0.003, [4, 4, 4]), [kx + s * 0.1, y0 + kh * 0.62, kz + kd / 2 + 0.003]); } K.add('riemen', tube([[kx - 0.065, y0 + kh * 0.5, kz + kd / 2 + 0.002], [kx - 0.05, y0 + kh * 0.45, kz + kd / 2 + 0.028], [kx + 0.05, y0 + kh * 0.45, kz + kd / 2 + 0.028], [kx + 0.065, y0 + kh * 0.5, kz + kd / 2 + 0.002]], 0.0075, 24, 10));
  // Aufkleber vom Zeltplatz
  for (const [m, x, z, r] of [['auf1', -0.13, -0.02, 0.042], ['auf2', 0.33, -0.17, 0.036], ['auf3', 0.02, -0.19, 0.03]]) K.add(m, cyl(r, r, 0.0016, 36), [kx + x * 0.9, y0 + kh + 0.0006, kz + z + 0.06]);
  const w = [0, y0 + 0.058, -0.5]; turned(K, 'reifen2', [[0.235, 0.03], [0.225, 0.05], [0.2, 0.058], [0.165, 0.052], [0.15, 0.036], [0.15, -0.036], [0.165, -0.052], [0.2, -0.058], [0.225, -0.05], [0.235, -0.03], [0.238, 0], [0.235, 0.03]], w, [0, 1, 0]); turned(K, 'stahl', [[0.156, 0.042], [0.146, 0.042], [0.14, 0.02], [0.128, 0.004], [0.095, 0.014], [0.062, 0.02], [0.05, 0.008], [0.03, 0.008], [0.028, -0.01], [0.001, -0.01]], w, [0, 1, 0]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; K.add('titan', cyl(0.009, 0.009, 0.014, 6), [w[0] + Math.cos(a) * 0.078, w[1] + 0.02, w[2] + Math.sin(a) * 0.078]); }
  for (const s of [1, -1]) K.add('gurt', tube([[s * 0.4, h + 0.02, -0.3 - 0.2], [s * 0.24, y0 + 0.095, -0.5], [s * 0.15, y0 + 0.119, -0.5], [0, y0 + 0.121, -0.5]].map(([x, yy, z]) => [x, yy, z]), 0.006, 30, 8));
}

function innen(K, env) {
  // Alublech über dem Brett, zwei große Uhren mit Haube, drei Zusatzuhren
  const n = [0, 0.3, -0.954]; K.add('alublech', box(0.62, 0.13, 0.012, 0.004, [6, 6, 4]), [0.16, 0.765, 0.505]); for (const s of [1, -1]) for (const q of [1, -1]) K.add('titan', cyl(0.006, 0.006, 0.006, 10).rotateX(Math.PI / 2), [0.16 + s * 0.292, 0.765 + q * 0.05, 0.4985]);
  S.pod(K, [[0.344, 0.852, 0.452, 0.052], [0.227, 0.852, 0.452, 0.038]], { n, m: 'brett', deep: 0.05, hood: 0.028 }); K.add('brett', box(0.23, 0.06, 0.09, 0.014, [6, 6, 6]), [0.292, 0.782, 0.505]); S.pod(K, [0.06, -0.01, -0.08].map((x) => [x, 0.768, 0.4878, 0.0265]), { n: [0, 0.12, -0.993], deep: 0.016, hood: 0 });
  for (let i = 0; i < 3; i++) { K.add('titan', cyl(0.0035, 0.0035, 0.03, 10).rotateX(Math.PI / 2 - 0.5), [0.13 - i * 0.03 + 0.03, 0.722, 0.49]); }
  const c = [0.298, 0.815, 0.262], w = S.helm(K, c, [0, 0.4, -0.917], 0.168, { rim: 'leder', metal: 'alu', spokes: [[0, 0.03], [Math.PI, 0.03], [Math.PI / 2, 0.03]], hub: 0.042, horn: 'black', drop: 0.04 }); K.add('griff', tube([w.at(-0.055), w.at(-0.13), w.at(-0.26)], 0.027, 8, 20)); K.add('matt', tube([w.at(-0.2), w.at(-0.4), w.at(-0.6)], 0.014, 8, 14)); for (const s of [1, -1]) { const p = w.at(-0.1); K.add('griff', tube([p, [p[0] + s * 0.08, p[1] + 0.004, p[2] - 0.006], [p[0] + s * 0.145, p[1] + 0.014, p[2] - 0.022]], 0.0055, 16, 10)); }
  for (const s of [1, -1]) S.bucket(K, s * 0.298, 0.326, -0.335, { w: 0.46, lean: 17, tall: 0.76, deep: 0.45, piping: 'keder', belt: s < 0 ? 'gurt' : 'gurt' });
  for (const x of [0.482, 0.114, -0.114, -0.482]) K.add('matt', box(0.036, 0.036, 0.38, 0.005, [4, 4, 4]), [x, 0.221, -0.119]); K.add('matt', box(0.064, 0.036, 0.15, 0.005, [4, 4, 4]), [0.02, 0.222, -0.1]);   // Kufen unter den Laufschienen, Sockel der Handbremse
  S.feet(K, 0.298, 0.27, 0.66); S.stick(K, [0.02, 0.235, 0.12], 0.34, { knob: 'rotk' }); S.lever(K, [0.02, 0.235, -0.1], 0.24);
  for (const [a, b, r] of [[[[0.6, 0.22, -0.56], [0.6, 0.8, -0.56], [0.47, 1.19, -0.545], [0.3, 1.255, -0.54], [0, 1.268, -0.538], [-0.3, 1.255, -0.54], [-0.47, 1.19, -0.545], [-0.6, 0.8, -0.56], [-0.6, 0.22, -0.56]], 0, 0.02], [[[0.47, 1.17, -0.56], [0.52, 0.7, -0.95]], 0, 0.018], [[[-0.47, 1.17, -0.56], [-0.52, 0.7, -0.95]], 0, 0.018], [[[0.59, 0.76, -0.56], [-0.59, 0.76, -0.56]], 0, 0.018]]) { void b; K.add('kaefig', tube(a, r, a.length * 14, 12)); }
  // Kühltasche auf dem Platz der Rückbank, Feuerlöscher
  K.add('tasche', box(0.44, 0.24, 0.28, 0.03, [8, 8, 8]), [-0.18, 0.345, -0.8]); K.add('weiss', box(0.45, 0.05, 0.29, 0.02, [8, 6, 8]), [-0.18, 0.485, -0.8]); K.add('gurt', tube([[-0.36, 0.445, -0.655], [-0.33, 0.545, -0.7], [-0.03, 0.545, -0.7], [0, 0.445, -0.655]], 0.009, 24, 8));
  K.add('rotk', cyl(0.045, 0.045, 0.28, 28), [0.3, 0.39, -0.74]); K.add('rotk', ball(0.045, 24).scale(1, 0.6, 1), [0.3, 0.53, -0.74]); K.add('black', cyl(0.014, 0.018, 0.05, 14), [0.3, 0.575, -0.74]); K.add('alu', torus(0.047, 0.004, 8, 36).rotateX(Math.PI / 2), [0.3, 0.42, -0.74]); K.add('matt', cyl(0.052, 0.058, 0.055, 28), [0.3, 0.237, -0.74]);   // Standfuß bis zum Boden
}

export async function build(name, env) {
  const K = new Kit(name); radstand(env);
  T.looks(K, { titan: [null, '#b9bcbf', 0.95, 0.24], kern: [null, '#0c0d0e', 0.3, 0.7], gummi: [null, '#131315', 0, 0.62], klar: [null, '#dfe4e6', 0.1, 0.12], blink: [null, '#d9690f', 0, 0.25], blink2: [null, '#d9690f', 0, 0.25], bremsl: [null, '#a3100d', 0, 0.22], dach: [null, '#ece8dc', 0.1, 0.34], weiss: [null, '#ece8dc', 0.05, 0.4], zahl: [null, '#17181b', 0, 0.5], birne: [null, '#8b7a68', 0.9, 0.34], naht2: [null, '#5f5347', 0.8, 0.45], alublech: [null, '#b2b6ba', 0.85, 0.42],
    himmel: ['leather', '#d8d2c0'], teppich: ['carpet', '#33363b'], tuerv: ['leather', '#4a5a66'], brett: ['leather', '#1d1d20'], griff: ['plastic', '#151517'], leder: ['leather', '#19191b'], sitz: ['leather', '#3d6f8f'], wange: ['leather', '#1b1b1e'], schale: [null, '#ece8dc', 0.1, 0.3], keder: [null, '#e9e3d2', 0.05, 0.4], gurt: [null, '#b3221c', 0, 0.75], kaefig: [null, '#e6e2d6', 0.2, 0.4], rotk: [null, '#b3141a', 0.2, 0.32], tasche: ['carpet', '#2f6f8c'],
    latte: ['wood', '#a8743f'], koffer: ['leather', '#7a4a26'], kante: [null, '#3a2212', 0, 0.6], messing: [null, '#b9995a', 0.9, 0.32], riemen: ['leather', '#3d2415'], auf1: [null, '#d8b21f', 0, 0.5], auf2: [null, '#b3221c', 0, 0.5], auf3: [null, '#2f7a4a', 0, 0.5], reifen2: [null, '#17171a', 0, 0.85], stahl: [null, '#ece8dc', 0.2, 0.4] });
  await haut(K, env); innen(K, env); aussen(K, env);
  for (const k in env.W) { const v = k[0] === 'F'; T.alloy(env, k, { R: 0.275, rim: 0.182, w: v ? 0.195 : 0.215, x: v ? 0.69 : 0.705, dish: v ? 0.03 : 0.045, spokes: 8, wide: 0.032, bow: 0.006, hub: 0.05, cone: 0.006, cal: '#b3201a', colors: { face: '#ece8dc', metal: 0.15, rough: 0.35, lip: '#d9dcde', lipMetal: 1, lipRough: 0.15, bolt: '#c9ccce' } }); }
  return K.out(env);
}
