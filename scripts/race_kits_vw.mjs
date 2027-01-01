// Zusatzteile für den VW T1 Samba (t1) und den tiefergelegten T1 (t1low): Lenkrad, Uhren, Spiegel, Scheinwerfer, Fugen, Radkästen.
// Gleiche Bausteine wie race_bus_parts.mjs; cars.json: kit = diese Datei, parts = Name. Maße in Autoachsen (+x links, +z vorn, Boden 0, z = 0 zwischen den Achsen).
import * as B from './race_bus_parts.mjs';
import * as THREE from '../race/vendor/three.module.js';
import * as T from './race_kit_tune.mjs';
import { split } from './race_kit_split.mjs';
import { slash } from './race_kit_shape.mjs';
const { Kit, V, ball, torus, box, slot, tube, skinOf, recoat, wells, seam, lamp, wheel, logo, gauge, mirror, knob } = B;
const BASE = gauge(new Kit('x'), [0, 0, 0], [0, 0, 1], 0.05).identity();   // leere Matrix, ohne Three.js ein zweites Mal zu laden
const KITS = { t1, t1low, moon };
// Lenkrad mit eigenen Werkstoffen, damit cars.json (held: kit_lenk) genau diese Teile mitdreht
function helm(K, c, a, R, o) { const add = K.add; K.add = function (m, ...r) { const k = 'lenk_' + m; this.mats[k] ??= this.mats[m]; return add.call(this, k, ...r); }; const w = wheel(K, c, a, R, o); K.add = add; return w; }

// Lage: z-Achse nach n, Ursprung at
const lay = (at, n) => { const f = n.clone().normalize(), r = V(0, 1, 0).cross(f).normalize(), u = f.clone().cross(r); return BASE.clone().makeBasis(r, u, f).setPosition(...at); };
// runder Außenspiegel: Glas, Chromring und gewölbter Rücken
function disc(K, at, n, r) { mirror(K, at, n, r * 2, r * 2, null, r); const f = V(...n).normalize(), M = lay(at, f); K.add('chrome', torus(r * 1.02, r * 0.07, 10, 48), 0, M); K.add('chrome', ball(r * 1.04, 36).scale(1, 1, 0.42), 0, M.clone().multiply(M.clone().makeTranslation(0, 0, -r * 0.44))); }

function t1(K, env) {
  Object.assign(K.mats, { dash: ['plastic', '#dcd8cd'], cream: [null, '#e4dfd0', 0, 0.28], visor: ['leather', '#b3a88c'] });
  // Lenkrad: elfenbein, zwei Speichen mit Riffelung, schwarzer Hupenknopf im Chromring
  const c = [0.305, 1.222, 1.665], a = [0, 0.93, -0.36], w = helm(K, c, a, 0.19, { rim: 'ivory', metal: 'ivory', spokes: [[-0.1, 0.03], [Math.PI + 0.1, 0.03]], hub: 0.042, horn: 'chrome', drop: 0.05 }), ax = w.ax, at = (d) => [c[0] + ax.x * d, c[1] + ax.y * d, c[2] + ax.z * d];
  K.add('cream', tube([at(-0.06), at(-0.45), at(-0.84)], 0.021, 20, 18)); K.add('cream', tube([at(-0.05), at(-0.1), at(-0.15)], 0.033, 8, 20)); K.add('black', tube([at(-0.83), at(-0.85), at(-0.87)], 0.04, 8, 18));
  K.add('ivory', tube([[c[0] + 0.02, at(-0.11)[1], at(-0.11)[2]], [c[0] + 0.12, at(-0.1)[1] + 0.005, at(-0.1)[2] - 0.01], [c[0] + 0.19, at(-0.08)[1] + 0.01, at(-0.08)[2] - 0.02]], 0.006, 24, 10)); K.add('ivory', ball(0.011, 16), [c[0] + 0.19, at(-0.08)[1] + 0.01, at(-0.08)[2] - 0.02]);
  // Uhren: großer Tacho im Höcker, kleiner Drehzahlmesser links daneben
  gauge(K, [0.306, 1.2345, 1.7355], [0, 0.64, -0.77], 0.056, 'chrome', 0.05, 'dash'); gauge(K, [0.492, 1.24, 1.784], [0, 0.3, -0.95], 0.036, 'chrome', 0.04, 'dash');
  for (const [x, y, z] of [[0.41, 1.2, 1.815], [0.19, 1.2, 1.79], [0.145, 1.2, 1.788]]) knob(K, x, y, z, 'ivory', 0.012);
  for (const s of [1, -1]) disc(K, [s * 0.882, 1.376, 1.812], [-s * 0.17, 0.07, -0.98], 0.061);
  mirror(K, [0, 1.65, 1.655], [0.2, -0.12, -0.95], 0.155, 0.05, 'chrome', 0.02, 0.02); K.add('chrome', tube([[0, 1.66, 1.672], [0.001, 1.7, 1.682], [0.004, 1.742, 1.688]], 0.006, 12, 10));
  // Lüftungsschlitze und Lautsprecher im Blech, Sonnenblenden, Zierleisten der Türen, Blütenkette am Spiegel
  for (let i = 0; i < 9; i++) slot(K, 'black', -0.17 - i * 0.012, 1.185, 1.787, 0.0045, 0.05, -0.35);
  for (const s of [1, -1]) { K.add('visor', box(0.42, 0.11, 0.018, 0.008, [10, 6, 4]), [s * 0.3, 1.77, 1.6], [0.9, 0, 0]); K.add('chrome', tube([[s * 0.52, 1.795, 1.63], [s * 0.3, 1.8, 1.635], [s * 0.06, 1.795, 1.63]], 0.004, 16, 8)); }
  const R = ['#e85d9c', '#f4a52a', '#58b8d8', '#f6e04a', '#a45fd0', '#f2f0ea']; R.forEach((c, i) => { K.mats['bl' + i] = [null, c, 0, 0.75]; }); for (let i = 0; i < 40; i++) { const t = i / 39, u = Math.sin(t * Math.PI), x = -0.03 + (t < 0.5 ? -1 : 1) * 0.024 * Math.min(1, u * 3), y = 1.635 - 0.25 * u, z = 1.69 + 0.008 * Math.sin(i * 2.1); for (let k = 0; k < 5; k++) { const w = k / 5 * 6.283 + i; K.add('bl' + (i * 5 % 6), ball(0.0085, 7).scale(1, 1, 0.4), [x + Math.cos(w) * 0.0095, y + Math.sin(w) * 0.0095, z], [0.5 * Math.sin(i), 0.6 * Math.cos(i * 1.7), 0]); } }
  // Außenhaut
  const pick = (g) => /Car_Paint/.test(g.name), skin = skinOf(env, pick); wells(K, env, skin, 0.5, 0.72, 0.5, [0.7, 0.9], 0.1); recoat(K, env, 'under', (g) => /lambert2/.test(g.name), (x, y, z) => y < 0.45 && z > -1.7 && z < 1.5 && Math.abs(x) < 0.7);
  for (const s of [1, -1]) { seam(K, skin, [s, 'x'], [[0.853, 1.7], [0.853, 0.74]]); lamp(K, [s * 0.548, 0.79, 2.048], [s * 0.3, 0.06, 1], 0.09, 0.05, { glass: 0.28, ring: 0.01 }); }
  for (const z of [0.205, 0.774, -0.369]) seam(K, skin, [-1, 'x'], [[z, 1.7], [z, 0.45]]); seam(K, skin, [-1, 'x'], [[0.774, 0.447], [-0.369, 0.447]]);
  const q = V(0, 0.27, 0.96).normalize(), M = w.M.clone().makeBasis(V(1, 0, 0), q.clone().cross(V(1, 0, 0)), q).setPosition(0, 1.006, 2.172); logo(K, 0.136, M, 'chrome', 0.014, true);
}

function t1low(K, env) {
  // Breitbau im Stil der kalifornischen Umbauten: alles 10 cm tiefer als beim Serienbus auf Luftfahrwerk, Verbreiterungen und Schürzen in Wagenfarbe, Oberteil schwarz
  T.looks(K, { leder: ['leather', '#1b1b1d'], schwarz: [null, '#0c0c0e', 0.2, 0.24] }); const D = 0.1, Q = T.sonde(env), snap = (g) => /snap/.test(g.name), skin = skinOf(env, snap), way = (P, n) => new THREE.CatmullRomCurve3([...P, ...P.slice(0, -1).reverse().map(([x, z]) => [-x, z])].map(([x, z]) => V(x, 0, z)), false, 'centripetal').getSpacedPoints(n).map((p) => [p.x, p.z]);
  for (const k in env.W) { const v = k[0] === 'F', w = v ? 0.235 : 0.3, x = v ? 0.818 : 0.815; T.alloy(env, k, { R: env.wheels[k].r, rim: 0.232, w, x, dish: v ? 0.045 : 0.09, cone: 0.015, spokes: 10, twin: 1, wide: 0.034, bow: 0.006, bolts: 30, cal: '#c8901c', colors: { face: '#121316', lip: '#c9ccd0', lipMetal: 1, lipRough: 0.15 } }); Object.assign(env.wheels[k], { x: Math.sign(env.wheels[k].x) * x, w }); }
  // Stoßstangen, Hörner, Zusatzlampen und altes Lenkrad weg, Lampenringe schwarz
  K.mats.chrome = [null, '#1c1d20', 0.9, 0.18]; split(K, env, (g) => !g.inn && g.role !== 'glass', ({ lo, hi, g }) => (!(g.role === 'paint' && lo[2] < 2.05 && lo[2] > -2.0) && hi[1] < 0.55 - D && (lo[2] > 1.55 || hi[2] < -1.63) && !(lo[2] < 1.2 && hi[2] > 1.2) && Math.max(hi[0] - lo[0], hi[1] - lo[1]) < 1.75 && (lo[2] > 1.85 || hi[2] < -1.84 || hi[1] < 0.5 - D) ? false : null));
  split(K, env, (g) => snap(g) && g.role === 'part', ({ lo, hi }) => (lo[2] > 1.9 && lo[1] > 0.5 - D && hi[1] < 0.84 - D && hi[0] - lo[0] < 0.3 ? 'glanz' : lo[1] > 0.93 && hi[1] < 1.02 && lo[2] > 1.6 && Math.abs(lo[0]) > 0.7 ? 'schwarz' : null)); split(K, env, (g) => /Color_007_2|\|material$|<material/.test(g.full) || g.name === 'material', ({ lo, hi }) => (lo[2] > 1.3 && lo[1] > 1.0 - D && hi[1] < 1.26 - D && hi[0] < 0.56 && lo[0] > 0.05 ? false : null));
  // Dachhimmel: das Dach ist jetzt Lack und von innen durchsichtig
  K.mats.himmel = ['wool', '#a09d98']; for (const g of env.body) if (/dach/.test(g.full)) { const P = Array.from(g.P, (v, i) => v - g.Q[i] * 0.014 - [0, env.ground, env.mid][i % 3]), I = [...g.I]; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; K.add('himmel', B.raw(P, I, Array.from(g.Q, (v) => -v))); }
  // Serienauspuff weg, er schaut sonst unter dem Diffusor heraus
  split(K, env, (g) => g.role === 'part', ({ lo, hi }) => (lo[2] < -1.9 && hi[2] > -1.2 && hi[2] < 0 && hi[1] < 0.26 ? false : null));
  // Radläufe rund ausschneiden
  const W = Object.values(env.wheels), arch = (y, z, x) => { let d = 9; for (const w of W) if (w.x * x > 0) d = Math.min(d, Math.hypot(y - w.y, z - w.z) - w.r - 0.05); return d; };
  // große Dreiecke des Modells vorher im Raster teilen, sonst fallen beim Ausschneiden ganze Flächen weg
  const area = [-2, -0.1, -2.2, 2, 1.25, 2.3], grid = [[0, 0.5, area], [0, -0.5, area]]; for (const z0 of [1.212, -1.215]) for (let i = -6; i <= 6; i++) grid.push([2, z0 + i * 0.07, area]); for (let z = -0.72; z < 0.75; z += 0.09) grid.push([2, z, area]); for (let y = 0.07; y < 0.75; y += 0.07) grid.push([1, y, area]); split(K, env, (g) => g.role !== 'glass', () => null, grid);
  for (const g of env.body) if (g.role !== 'glass') slash(g, env, (x, y, z) => (Math.abs(x) > 0.5 ? arch(y, z, x) : 1)); split(K, env, (g) => g.role !== 'glass', ({ c: [x, y, z] }) => (Math.abs(x) > 0.5 && arch(y, z, x) < 0 ? false : null));
  const S = { ...Q, side: (...a) => { const x = Q.side(...a); return x > 0.7 ? x : null; } }; for (const k in env.wheels) { const v = k[0] === 'F'; T.flare(K, 'lack', env, S, k, { r: 0.022, h: v ? 0.15 : 0.165, out: v ? 0.945 : 0.985, a: [18, 18], role: 'paint', bulge: 0.55, n: 60 }); }
  // Front: Schürze in Wagenfarbe, Lufteinlass, Splitter
  const F = way([[0.915, 1.6], [0.9, 1.71], [0.84, 1.83], [0.72, 1.945], [0.52, 2.05], [0.27, 2.115], [0, 2.135]], 80), full = 0.31;
  T.trail(K, 'lack', F, [[-0.12, full], [-0.012, full], [0.002, full - 0.008], [0.008, 0.25], [0.026, 0.175], [0.058, 0.13], [0.07, 0.12], [0.068, 0.108], [-0.12, 0.108]], { role: 'paint', deg: 44 });
  T.trail(K, 'carbon', F, (t) => { const o = 0.075 + 0.02 * Math.sin(t * Math.PI); return [[-0.3, 0.094], [o, 0.091], [o + 0.004, 0.098], [o, 0.106], [-0.3, 0.109]]; });
  const cut = F.filter(([x]) => Math.abs(x) < 0.4); T.trail(K, 'matt', cut, [[-0.02, 0.172], [0.032, 0.172], [0.014, 0.245], [-0.02, 0.245]]); for (let i = 0; i < 4; i++) T.trail(K, 'gitter', cut, [[0.0, 0.184 + i * 0.016], [0.034 - i * 0.004, 0.184 + i * 0.016], [0.034 - i * 0.004, 0.188 + i * 0.016], [0, 0.188 + i * 0.016]]);
  for (const s of [1, -1]) {
    disc(K, [s * 0.822, 1.305 - D, 1.67], [-s * 0.17, 0.07, -0.98], 0.062); T.eye(K, [s * 0.4895, 0.69 - D, 2.012], [s * 0.36, 0.1, 1], 0.106, { deep: 0.06 });
    // Schweller mit Trittkante
    const w = [[0.8, -0.72], [0.8, 0], [0.8, 0.72]].map(([x, z]) => [s * x, z]); T.trail(K, 'glanz', s > 0 ? w : w.reverse(), [[-0.08, 0.1], [0.125, 0.096], [0.136, 0.103], [0.13, 0.114], [0.05, 0.126], [0.036, 0.15], [0.03, 0.225], [0.012, 0.24], [-0.08, 0.242]], { deg: 40 });
    T.pipe(K, [s * 0.2, 0.19, -1.8], [s * 0.2, 0.2, -2.075], 0.046);
    // schwarze Streben des Dachflügels sitzen in wing(); Rückleuchten bekommen dunkle Rahmen
    K.add('glanz', slotRing(0.056, 0.105), [s * 0.605, 0.605 - D, -1.962]);
  }
  // Heck: Schürze, Diffusor, Bürzel unter der Scheibe, Dachflügel
  const R = way([[-0.945, -1.62], [-0.93, -1.76], [-0.87, -1.88], [-0.74, -1.96], [-0.45, -1.99], [0, -1.995]], 72);
  T.trail(K, 'lack', R, [[-0.12, 0.31], [-0.008, 0.31], [0.005, 0.302], [0.012, 0.26], [0.02, 0.21], [0.012, 0.196], [-0.12, 0.192]], { role: 'paint', deg: 44 }); T.trail(K, 'matt', R.slice(4, -4), [[-0.12, 0.13], [-0.05, 0.13], [-0.03, 0.2], [-0.12, 0.2]]);
  T.diffuser(K, { w: 1.3, y: [0.1, 0.2], z: [-1.62, -2.07], fins: 7 }); const back = way([[-0.79, -1.84], [-0.76, -1.9], [-0.7, -1.93], [-0.45, -1.935], [0, -1.935]], 64);
  T.trail(K, 'lack', back, (t) => { const u = Math.sin(t * Math.PI) ** 0.35, o = 0.03 + 0.085 * u; return [[-0.03, 0.88], [0.016, 0.905], [o * 0.75, 0.948], [o, 0.985], [o + 0.003, 0.992], [o * 0.9, 0.992], [0.02, 0.965], [-0.03, 0.96]]; }, { role: 'paint', deg: 40 });
  T.wing(K, { w: 1.24, at: [1.755, -1.62], chord: 0.27, t: 0.1, ang: 7, ends: [0.035, 0.07], drop: 0.05, gurney: 0.012, feet: [[0.42, 1.66, -1.66], [-0.42, 1.66, -1.66]] }); K.add('glanz', box(0.44, 0.24, 0.014, 0.006, [6, 6, 4]), [-0.005, 0.56 - D, -1.963]); T.plate(K, [-0.005, 0.56 - D, -1.972], 0.4, 0.1);
  mirror(K, [0, 1.557 - D, 1.585], [0.2, -0.1, -0.96], 0.15, 0.05, 'black', 0.02, 0.02);
  // Spiegelarm bis zum Scheibenrahmen, Schalthebel bis zum Boden mit Manschette, Gepäckstangen am Heckfenster von Wand zu Wand
  K.add('black', tube([[0, 1.462, 1.608], [0.008, 1.482, 1.65], [0.036, 1.503, 1.712]], 0.0065, 14, 10)); K.add('alu', tube([[0.0045, 0.41, 1.797], [0.0045, 0.34, 1.825], [0.0045, 0.262, 1.857]], 0.0085, 10, 12)); K.add('black', B.cyl(0.02, 0.045, 0.05, 28), [0.0045, 0.294, 1.845]);
  for (const [y, z, a, b] of [[1.217, -1.813, -0.747, 0.754], [1.266, -1.802, -0.733, 0.741]]) for (const [p, q] of [[a, -0.6], [0.6, b]]) K.add('alu', tube([[p, y, z], [(p + q) / 2, y, z], [q, y, z]], 0.0052, 6, 10));
  // Sportlenkrad, Drehzahlmesser oben auf dem Armaturenbrett
  const c = [0.3044, 1.15 - D, 1.55], h = helm(K, c, [0, 0.9, -0.436], 0.185, { rim: 'leder', metal: 'alu', spokes: [[0, 0.032], [Math.PI, 0.032], [Math.PI / 2, 0.036]], hub: 0.046, horn: 'black', drop: 0.05 }), at = (d) => [c[0], c[1] + h.ax.y * d, c[2] + h.ax.z * d]; K.add('black', tube([at(-0.05), at(-0.12), at(-0.2)], 0.032, 8, 20));
  gauge(K, [0.07, 1.27 - D, 1.72], [0.2, 0.3, -0.93], 0.042, 'black', 0.06, 'black'); K.add('black', tube([[0.063, 1.235 - D, 1.755], [0.06, 1.15 - D, 1.775]], 0.01, 6, 12));   // rechts neben der Hand am Lenkrad
  wells(K, env, skin, 0.46, 0.72, 0.52, [0.72, 0.9], 0.2);
  // Radkästen innen mit Teppich: der Radausschnitt nimmt auch eine Ecke der Sitzbank mit
  K.mats.teppich = ['carpet', '#232325']; for (const k of ['FL', 'FR']) { const w = env.wheels[k], r = w.r + 0.062, s = Math.sign(w.x), L = [[0.001, 0.452], [r - 0.03, 0.452], [r - 0.009, 0.461], [r, 0.482], [r, 0.79]].map(([a, b]) => new THREE.Vector2(a, b)); K.add('teppich', new THREE.LatheGeometry(L, 48, s > 0 ? Math.PI : 0, Math.PI).rotateZ(-s * Math.PI / 2), [0, w.y, w.z]); }
}
// Rahmen um die ovalen Rückleuchten
function slotRing(a, b) { const P = []; for (let i = 0; i <= 48; i++) { const t = i / 48 * Math.PI * 2, x = Math.cos(t), y = Math.sin(t); P.push(V(a * x, (b - a) * Math.sign(y) * Math.min(1, Math.abs(y) * 4) + a * y, 0)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.slice(0, -1), true), 80, 0.008, 10, true); }

// Käfer 1303: Sportlenkrad mit drei Speichen, Drehzahlmesser auf dem Armaturenbrett, Spiegelgläser, Scheinwerfer, Innenkotflügel
function moon(K, env) {
  Object.assign(K.mats, { leder: ['leather', '#1b1b1d'], rueck: [null, '#c01212', 0, 0.3], tunnel: ['carpet', '#2b2b2e'] }); const c = [0.313, 0.895, 0.45], w = helm(K, c, [0, 0.42, -0.91], 0.18, { rim: 'leder', metal: 'alu', spokes: [[0, 0.03], [Math.PI, 0.03], [Math.PI / 2, 0.034]], hub: 0.046, horn: 'black', drop: 0.05 }), at = (d) => [0, 1, 2].map((k) => c[k] + [w.ax.x, w.ax.y, w.ax.z][k] * d);
  K.add('black', tube([at(-0.06), at(-0.14), at(-0.24)], 0.03, 8, 20)); for (const s of [1, -1]) { K.add('black', tube([at(-0.12), [c[0] + s * 0.09, at(-0.12)[1], at(-0.12)[2] - 0.008], [c[0] + s * 0.16, at(-0.11)[1] + 0.012, at(-0.11)[2] - 0.03]], 0.006, 16, 10)); }
  gauge(K, [0.07, 1.035, 0.585], [0.33, 0.15, -0.93], 0.036, 'chrome', 0.032, 'black'); K.add('black', tube([[0.066, 1.003, 0.597], [0.062, 0.9, 0.615]], 0.009, 8, 12)); K.add('tunnel', box(0.116, 0.09, 1.47, 0.022, [8, 6, 8]), [0, 0.186, 0.295]);   // Mitteltunnel: Schalthebel und Handbremse stehen darauf
  // mittig auf dem Brett, hinter der Scheibe
  for (const s of [1, -1]) mirror(K, [s * 0.772, 0.951, 0.55], [-s * 0.198, 0, -0.98], 0.138, 0.086, null, 0.016);
  const pick = (g) => g.role === 'paint' || /jaune|black|Mat\.1_1|material/.test(g.name), skin = skinOf(env, pick), Q = T.sonde(env); T.looks(K);
  // Serien-Stoßstangen, Schilder, Blinker und Auspuff weg
  split(K, env, (g) => g.role !== 'paint' && !g.inn, ({ lo, hi, c }) => ((lo[2] > 1.5 && hi[1] < 0.47) || (hi[2] < -1.6 && hi[1] < 0.5) || (hi[2] < -1.76 && lo[1] > 0.38 && hi[1] < 0.72 && Math.abs(c[0]) < 0.3) || (lo[2] > 0.6 && lo[1] > 0.62 && Math.abs(c[0]) > 0.5 && hi[2] - lo[2] < 0.25) || (hi[2] < -1.55 && lo[1] > 0.4 && Math.abs(c[0]) > 0.55) ? false : null));
  split(K, env, (g) => /^(red|orange)$/.test(g.role), () => false);
  // kurzer Serienhebel weg, dafür ein hoher Rennschalthebel in Reichweite der Hand (Knauf steht auch in race/js/shifter.js)
  split(K, env, (g) => /^(NOIR|Mat\.5)$/.test(g.name), ({ lo, hi }) => (lo[0] > -0.06 && hi[0] < 0.06 && lo[2] > 0.56 && hi[2] < 0.7 && lo[1] > 0.1 && hi[1] < 0.6 ? false : null));
  K.add('black', new THREE.LatheGeometry([[0.05, 0], [0.047, 0.012], [0.04, 0.03], [0.034, 0.036], [0.034, 0.05], [0.026, 0.056], [0.025, 0.072], [0.013, 0.09], [0, 0.09]].map(([x, y]) => new THREE.Vector2(x, y)), 32), [0, 0.225, 0.6]); K.add('chrome', tube([[0, 0.3, 0.6], [0, 0.42, 0.59], [0, 0.55, 0.5], [0, 0.66, 0.42]], 0.0075, 24, 14)); K.add('black', ball(0.025, 24), [0, 0.68, 0.405]);
  // Blech hinter den neuen Stoßfängern kürzen, sonst schaut die Lackfarbe durch die Öffnungen
  for (const g of env.body) if (g.role === 'paint') { slash(g, env, (x, y, z) => (z > 1.5 ? y - 0.43 : z < -1.5 ? y - 0.3 : 1)); slash(g, env, (x, y, z) => (y < 0.45 ? 1.66 - z : 1)); slash(g, env, (x, y, z) => (y < 0.32 ? z + 1.64 : 1)); }
  split(K, env, (g) => g.role === 'paint', ({ c: [, y, z] }) => ((z > 1.66 && y < 0.43) || (z < -1.64 && y < 0.3) ? false : null));
  // Front: Carbon-Stoßfänger mit Luftöffnungen, Lippe und Splitter
  const P = [[0.955, 1.655], [0.95, 1.72], [0.925, 1.79], [0.86, 1.858], [0.74, 1.912], [0.56, 1.955], [0.3, 1.985], [0, 1.995]], W = [...P, ...P.slice(0, -1).reverse().map(([x, z]) => [-x, z])], way = (n) => { const c = new THREE.CatmullRomCurve3(W.map(([x, z]) => V(x, 0, z)), false, 'centripetal'); return c.getSpacedPoints(n).map((p) => [p.x, p.z]); }, L = way(72);
  T.trail(K, 'glanz', L, [[-0.09, 0.415], [0.012, 0.4], [0.026, 0.408], [0.03, 0.43], [0.024, 0.458], [0.004, 0.472], [-0.09, 0.478]], { deg: 40 }); T.trail(K, 'matt', L.slice(3, -3), [[-0.09, 0.19], [-0.055, 0.19], [-0.05, 0.41], [-0.09, 0.41]]);
  T.trail(K, 'carbon', L, [[-0.09, 0.128], [0.03, 0.124], [0.046, 0.134], [0.04, 0.165], [0.018, 0.206], [-0.06, 0.214]], { deg: 40 }); T.trail(K, 'glanz', way(60).slice(1, -1), (t) => { const o = 0.075 + 0.035 * Math.sin(t * Math.PI); return [[-0.2, 0.108], [o, 0.104], [o + 0.004, 0.11], [o, 0.117], [-0.2, 0.122]]; });
  for (let i = 0; i < 5; i++) T.trail(K, 'gitter', L.slice(4, -4), [[-0.05, 0.232 + i * 0.034], [-0.035, 0.23 + i * 0.034], [-0.035, 0.236 + i * 0.034], [-0.05, 0.238 + i * 0.034]]);
  const on = (x) => { let b = L[0]; for (const p of L) if (Math.abs(p[0] - x) < Math.abs(b[0] - x)) b = p; return b[1]; }; for (const s of [1, -1]) for (const [x, lean] of [[0.3, 0.32], [0.63, -0.3]]) K.add('carbon', box(0.02, 0.25, 0.085, 0.006, [4, 6, 6]), [s * x, 0.302, on(x) - 0.028], [0, 0, s * lean]);
  for (const s of [1, -1]) { K.add('carbon', box(0.012, 0.35, 0.13, 0.005, [4, 6, 6]), [s * 0.95, 0.295, 1.715]); }
  T.plate(K, [0, 0.35, 2.03], 0.4, 0.092, -0.06);
  // Haube, Flanken, Schweller, Spritzkanten vor den Hinterrädern
  for (const s of [1, -1]) {
    if (s > 0) { T.vent(K, Q, { x: 0, z: 1.2, w: 0.42, l: 0.3, slats: 4, taper: 0.66, blade: 'titan' }); } T.eye(K, [s * 0.757, 0.59, 1.79], [s * 0.1, 0.16, 1], 0.094, { deep: 0.055 });
    const w = [[0.705, -0.86], [0.7, -0.6], [0.7, 0], [0.7, 0.6], [0.705, 0.84]].map(([x, z]) => [s * x, z]); T.trail(K, 'carbon', s > 0 ? w : w.reverse(), [[-0.04, 0.128], [0.13, 0.122], [0.142, 0.132], [0.134, 0.147], [0.03, 0.168], [0.012, 0.215], [-0.03, 0.225]], { deg: 40 });
    T.drape(K, 'carbon', Q, (u, v) => [B.lerp(0.17, 0.4, v), B.lerp(-0.905 - v * 0.02, -0.775 - v * 0.075, u)], 6, 12, 0.007, { dir: 'side', side: s });
    // Rückleuchten: Gehäuse steht unten bündig auf dem schrägen Kotflügel und taucht oben in ihn ein, roter Leuchtring
    const at = [s * 0.735, 0.56, -1.74], nr = [s * 0.12, 0.42, -0.9], qr = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...nr).normalize()); K.add('glanz', B.cyl(0.085, 0.094, 0.12, 48, true).rotateX(Math.PI / 2).translate(0, 0, -0.058), at, qr); T.eye(K, at, nr, 0.078, { led: false, bowl: 'rauch', deep: 0.03, glass: 0.3 }); for (const r of [0.054, 0.03]) K.add('rueck', torus(r, 0.0075, 10, 40).applyQuaternion(qr), [at[0], at[1] + 0.002, at[2] - 0.004], [0, 0, 0], 'red');
  }
  // Heck: Schürze mit Diffusor, Endrohr, großer Flügel, Überrollbügel
  const R = [[-0.93, -1.62], [-0.915, -1.72], [-0.85, -1.83], [-0.7, -1.895], [-0.4, -1.945], [0, -1.955]], RW = new THREE.CatmullRomCurve3([...R, ...R.slice(0, -1).reverse().map(([x, z]) => [-x, z])].map(([x, z]) => V(x, 0, z)), false, 'centripetal').getSpacedPoints(64).map((p) => [p.x, p.z]);
  T.trail(K, 'glanz', RW, [[-0.1, 0.262], [0.01, 0.25], [0.028, 0.262], [0.03, 0.3], [0.016, 0.335], [-0.1, 0.345]], { deg: 40 }); T.trail(K, 'matt', RW.slice(3, -3), [[-0.1, 0.15], [-0.03, 0.15], [0.004, 0.26], [-0.1, 0.26]]);
  T.diffuser(K, { w: 1.24, y: [0.115, 0.25], z: [-1.66, -2.03], fins: 7 }); for (const s of [1, -1]) K.add('carbon', box(0.014, 0.21, 0.24, 0.005, [4, 6, 8]), [s * 0.86, 0.225, -1.8], [0, s * 0.35, 0]);
  T.pipe(K, [-0.42, 0.225, -1.8], [-0.42, 0.235, -2.065], 0.056); T.plate(K, [0, 0.545, -1.905], 0.4, 0.1, -0.2);
  T.wing(K, { w: 1.3, at: [0.965, -1.5], chord: 0.36, t: 0.11, ang: 11, drop: 0.1, sweep: 0.13, gurney: 0.014, feet: [[0.36, 0.8, -1.6], [-0.36, 0.8, -1.6]] });
  T.cage(K, [[[0.55, 0.3, -0.56], [0.56, 0.75, -0.57], [0.5, 1.13, -0.58], [0.36, 1.27, -0.585], [0, 1.3, -0.585], [-0.36, 1.27, -0.585], [-0.5, 1.13, -0.58], [-0.56, 0.75, -0.57], [-0.55, 0.3, -0.56]], [[0.38, 1.25, -0.59], [0.42, 0.85, -1.05], [0.44, 0.55, -1.3]], [[-0.38, 1.25, -0.59], [-0.42, 0.85, -1.05], [-0.44, 0.55, -1.3]], [[0.5, 1.1, -0.585], [0, 0.72, -0.575], [-0.5, 0.36, -0.565]]]);
  for (const k in env.W) { const v = k[0] === 'F'; T.alloy(env, k, { R: v ? 0.328 : 0.332, rim: v ? 0.236 : 0.238, w: v ? 0.265 : 0.33, x: v ? 0.8 : 0.772, dish: v ? 0.05 : 0.095, cone: 0.02, spokes: 5, wide: 0.058, bolts: 30, cal: '#9c1c16', colors: { face: '#0e0f11', lip: '#131417' } }); }
  wells(K, env, skin, 0.44, 0.67, 0.5, [0.67, 0.9], 0.2);
}

export function build(name, env) { const K = new Kit(name); KITS[name](K, env); return K.out(env); }
