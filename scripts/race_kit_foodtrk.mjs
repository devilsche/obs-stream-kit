/* Race – Bausatz für den Food Truck (Chevrolet P30 Step Van): Serienhaube statt Kompressor, Stahlräder mit Zwillingsreifen, Lenkrad,
 * ausgekleidetes Fahrerhaus. cars.json: kit = diese Datei, parts = foodtrk. Maße in Autoachsen (+x links, +y oben, +z vorn), Meter. */
import * as B from './race_bus_parts.mjs';
import * as THREE from '../race/vendor/three.module.js';
import { steelWheel, drum, replace } from './race_kit_wheels.mjs';
const { Kit, V, box, cyl, tube, torus, ball, mirror, wheel, recoat, TAU } = B;
// Lenkrad mit eigenen Werkstoffen, damit cars.json (held: kit_lenk) genau diese Teile mitdreht
export function helm(K, c, a, R, o) { const add = K.add; K.add = function (m, ...r) { const k = 'lenk_' + m; this.mats[k] ??= this.mats[m]; return add.call(this, k, ...r); }; const w = wheel(K, c, a, R, o); K.add = add; return w; }
// Helligkeit des Bildes unter einem Dreieck
export async function tones(env, pick) { const M = new Map(); for (const g of env.body) if (pick(g) && !M.has(g.mat)) { const t = g.mat.getBaseColorTexture(); if (!t) { M.set(g.mat, null); continue; } const { data, info } = await env.sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }); M.set(g.mat, { d: data, w: info.width, h: info.height }); }
  return (g, i) => { const p = M.get(g.mat); if (!p) return 200; const f = (k) => { const x = (g.U[g.I[i] * 2 + k] + g.U[g.I[i + 1] * 2 + k] + g.U[g.I[i + 2] * 2 + k]) / 3; return x - Math.floor(x); }, o = (Math.min(p.h - 1, f(1) * p.h | 0) * p.w + Math.min(p.w - 1, f(0) * p.w | 0)) * 3; return (p.d[o] + p.d[o + 1] + p.d[o + 2]) / 3; }; }
// wie recoat, aber mit Zugriff auf das Dreieck (Bildfarbe); test liefert den Werkstoff oder null
export function coat(K, env, pick, test) {
  const out = {}; for (const g of env.body) { if (!pick(g)) continue; const J = []; for (let i = 0; i < g.I.length; i += 3) { const t = [g.I[i], g.I[i + 1], g.I[i + 2]], m3 = (A) => [0, 1, 2].map((k) => (A[t[0] * 3 + k] + A[t[1] * 3 + k] + A[t[2] * 3 + k]) / 3), c = m3(g.P), m = test(c[0], c[1] - env.ground, c[2] - env.mid, m3(g.Q), g, i); if (!m) { J.push(...t); continue; } const o = out[m] ??= [[], []]; for (const v of t) { o[0].push(g.P[v * 3], g.P[v * 3 + 1] - env.ground, g.P[v * 3 + 2] - env.mid); o[1].push(g.Q[v * 3], g.Q[v * 3 + 1], g.Q[v * 3 + 2]); } } g.I = Uint32Array.from(J); }
  for (const m in out) { console.log(K.name, m + ':', out[m][0].length / 9, 'Dreiecke'); K.add(m, B.raw(out[m][0], out[m][0].map((_, i) => i).slice(0, out[m][0].length / 3), out[m][1])); }
}
// Bild des Lacks bearbeiten: Schriftzug auf der Haube weg (dort sitzt jetzt die Hutze), Schriftzug auf der Seite kräftig rot
async function artwork(env) {
  const g = env.body.find((q) => /paintmain/.test(q.name)), t = g.mat.getBaseColorTexture(), { data: d, info: n } = await env.sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }), k = n.width / 1500, each = (x0, y0, x1, y1, f) => { for (let y = y0 * k | 0; y < y1 * k; y++) for (let x = x0 * k | 0; x < x1 * k; x++) { const o = (y * n.width + x) * 3, c = f(d[o], d[o + 1], d[o + 2]); if (c) for (let j = 0; j < 3; j++) d[o + j] = c[j]; } };
  each(163, 1000, 297, 1384, () => [253, 253, 252]); for (const r of [[938, 1118, 1346, 1218], [960, 285, 1255, 366]]) each(...r, (a, b, c) => { const s = (a - b) / 45; return a > 200 && b > 120 && b < 238 && s > 0.25 ? [Math.round(a + (176 - a) * Math.min(1, s)), Math.round(b + (22 - b) * Math.min(1, s)), Math.round(c + (34 - c) * Math.min(1, s))] : null; });
  t.setImage(await env.sharp(d, { raw: { width: n.width, height: n.height, channels: 3 } }).png().toBuffer()).setMimeType('image/png');
}
export async function build(name, env) {
  const K = new Kit(name), W = { R: 0.415, rim: 0.248, w: 0.235, dish: 0.045, holes: 10, nuts: 8, cap: 0.055, blocks: 46, hub: 0.1 };
  Object.assign(K.mats, { wand: ['plastic', '#cfc9b8'], himmel: ['perf', '#bdb7a6'], polster: ['leather', '#26262a'], kranz: ['leather', '#19191c'], lack: [null, '#fdfdfc', 0.2, 0.35], gitter: [null, '#0a0a0b', 0, 0.8], gruen: [null, '#1f7a46', 0, 0.45], messing: [null, '#c9a24a', 0.9, 0.3], tafel: ['leather', '#4b4640'], tunnel: ['leather', '#5a4a3a'], schwarz: ['plastic', '#141416'], gurt: ['wool', '#1c1c20'], blende: ['leather', '#8f8a7c'], holz: ['wood', '#7a4a26'] });
  for (const k of ['FL', 'FR', 'RL', 'RR']) replace(env, k, (A, H, { y, z, side }) => { const o = k[0] === 'R' ? { ...W, w: 0.215, dual: 1, dish: 0.03 } : W, x = side * (k[0] === 'R' ? 0.905 : 1.012); steelWheel(A, x, y, z, side, o); drum(H, x, y, z, side, o); });
  await artwork(env);
  // Hutze über der Öffnung des Kompressors, seitliche Schlitze mit Lamellen
  const s = 0.353, q = (x, y, z) => [x, 1.273 + y * Math.cos(s) - z * Math.sin(s), 2.56 + y * Math.sin(s) + z * Math.cos(s)]; K.add('lack', box(0.6, 0.05, 0.85, 0.02, [8, 6, 8]), q(0, 0.012, 0), [s, 0, 0], 'paint');
  for (const sd of [-1, 1]) for (let i = 0; i < 6; i++) { K.add('gitter', box(0.17, 0.004, 0.017, 0.0015, [2, 2, 2]), q(sd * 0.14, 0.0365, -0.17 + i * 0.055), [s, 0, 0]); K.add('lack', box(0.176, 0.008, 0.02, 0.0035, [4, 4, 4]), q(sd * 0.14, 0.0385, -0.187 + i * 0.055), [s - 0.25, 0, 0], 'paint'); }
  for (const sd of [-1, 1]) { const w = 0.446, p = (u, v) => [sd * 1.098, 1.223 - u * Math.sin(w) + v * Math.cos(w), 2.535 + u * Math.cos(w) + v * Math.sin(w)]; K.add('gitter', box(0.012, 0.088, 0.52, 0.003, [2, 2, 2]), p(0, 0), [w, 0, 0]); for (let i = 0; i < 9; i++) K.add('alu', box(0.026, 0.092, 0.006, 0.002, [2, 4, 2]), p(-0.22 + i * 0.055, 0), [w, sd * 0.6, 0]); }
  // Naben und Nadeln der gezeichneten Uhren weg (die Anzeigen zeichnet das Spiel)
  const D = [[0.6635, 1.51, 0.05], [0.4385, 1.51, 0.05], [0.5785, 1.538, 0.021], [0.525, 1.538, 0.021], [0.579, 1.484, 0.021], [0.525, 1.484, 0.021]]; let away = 0; for (const g of env.body) { if (!/^(generic|body\.9|interior)/.test(g.name)) continue; const J = []; for (let i = 0; i < g.I.length; i += 3) { const t = [g.I[i], g.I[i + 1], g.I[i + 2]], hit = t.every((v) => { const x = g.P[v * 3], y = g.P[v * 3 + 1] - env.ground, z = g.P[v * 3 + 2] - env.mid; return z > 1.6 && z < 1.67 && D.some(([a, b, r]) => Math.hypot(x - a, y - b) < r); }); if (hit) away++; else J.push(...t); } g.I = Uint32Array.from(J); } console.log(name, 'Nadeln weg:', away);
  // Fahrerhaus: helle Bleche innen in Creme, gelochter Himmel
  const pick = (g) => /^(generic\.00[12]|generictextured|genericnormal|generic)$/.test(g.name), lum = await tones(env, pick);
  coat(K, env, pick, (x, y, z, n, g, i) => { if (z < 0.36 || z > 2.12 || y < 0.62 || Math.abs(x) > 1.14) return null; if (n[1] < -0.55 && y > 2.5) return 'himmel'; if (lum(g, i) < 95) return D.some(([a, b, r]) => Math.hypot(x - a, y - b) < r * 1.35) && z < 1.68 ? null : g.name !== 'generic.001' || y > 1.72 || z < 1.52 ? null : Math.abs(x) < 0.42 && y < 1.185 ? 'tunnel' : 'tafel'; if (z > 1.55 && y < 1.62 && Math.abs(x) < 0.95) return null; if ((0 - x) * n[0] + (1.7 - y) * n[1] + (1.2 - z) * n[2] < 0.02) return null; return 'wand'; });
  K.add('himmel', box(2.12, 0.012, 1.27, 0.004, [4, 2, 4]), [0, 2.588, 1.1], [0.0175, 0, 0]); for (const z of [0.62, 1.05, 1.5]) K.add('wand', box(2.12, 0.022, 0.05, 0.008, [4, 4, 4]), [0, 2.588 - (z - 1.1) * 0.0175, z]);
  // Lenkrad, Säule, Warnblinkknopf
  const c = [0.5515, 1.55, 1.3135], a = [0, 0.72, -0.694], w = helm(K, c, a, 0.2, { rim: 'kranz', metal: 'schwarz', spokes: [[-0.32, 0.036], [Math.PI + 0.32, 0.036]], hub: 0.042, pad: [0.13, 0.085], horn: 'black', drop: 0.055 }), at = (d) => c.map((v, k) => v + [w.ax.x, w.ax.y, w.ax.z][k] * d);
  K.add('schwarz', tube([at(-0.065), at(-0.14), at(-0.23)], 0.03, 8, 24)); K.add('chrome', torus(0.031, 0.0025, 8, 32), 0, w.M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.085)));
  // Innenspiegel, Sonnenblenden, Innenleuchte
  mirror(K, [0, 2.03, 1.77], [0.24, -0.16, -0.95], 0.235, 0.07, 'black', 0.02, 0.024); K.add('chrome', tube([[0, 2.04, 1.79], [0, 2.13, 1.83], [0, 2.2, 1.84]], 0.006, 10, 10));
  for (const sd of [-1, 1]) { K.add('blende', box(0.56, 0.17, 0.022, 0.01, [10, 6, 4]), [sd * 0.44, 2.235, 1.73], [1.05, 0, 0]); K.add('chrome', tube([[sd * 0.75, 2.285, 1.79], [sd * 0.44, 2.29, 1.795], [sd * 0.13, 2.285, 1.79]], 0.0045, 12, 8)); }
  K.add('white', box(0.2, 0.026, 0.1, 0.01, [4, 4, 4]), [0, 2.572, 1.15]);
  // Rückwand: Sicken, Feuerlöscher, Verbandkasten, Haken; Gurte an den Türsäulen
  for (const x of [-0.98, -0.78, -0.58, 0.58, 0.78, 0.98]) K.add('wand', box(0.045, 1.1, 0.012, 0.005, [4, 4, 4]), [x, 1.93, 0.445]);
  K.add('alu', box(2.08, 0.05, 0.012, 0.004, [4, 4, 4]), [0, 1.3, 0.447]); for (let i = 0; i < 27; i++) K.add('zink2', ball(0.006, 8).scale(1, 1, 0.5), [-1.0 + i * 0.077, 1.3, 0.454]);
  { const x = -0.02, z = 0.53; K.add('red', cyl(0.06, 0.06, 0.34, 40), [x, 0.93, z]); K.add('red', ball(0.06, 32).scale(1, 0.6, 1), [x, 1.1, z]); K.add('red', ball(0.06, 32).scale(1, 0.35, 1), [x, 0.76, z]); K.add('messing', cyl(0.018, 0.022, 0.05, 20), [x, 1.15, z]); K.add('black', box(0.022, 0.02, 0.13, 0.006), [x, 1.185, z + 0.03], [-0.2, 0, 0]); K.add('black', tube([[x, 1.16, z + 0.02], [x + 0.075, 1.15, z + 0.03], [x + 0.085, 1.0, z + 0.03], [x + 0.07, 0.86, z + 0.03]], 0.009, 20, 10)); K.add('white', cyl(0.0608, 0.0608, 0.12, 40), [x, 0.94, z]); for (const y of [0.85, 1.05]) K.add('alu', cyl(0.0618, 0.0618, 0.018, 40), [x, y, z]); K.add('alu', box(0.05, 0.3, 0.03, 0.004), [x, 0.95, z - 0.07]); }
  K.add('white', box(0.3, 0.22, 0.09, 0.015, [6, 6, 6]), [-0.68, 1.95, 0.49]); for (const [p, h] of [[0.1, 0.03], [0.03, 0.1]]) K.add('gruen', box(p, h, 0.004, 0.001, [2, 2, 2]), [-0.68, 1.95, 0.5365]);
  for (const x of [0.36, 0.46, 0.56]) { K.add('messing', tube([[x, 2.02, 0.445], [x, 2.0, 0.475], [x, 1.985, 0.49], [x, 2.005, 0.505]], 0.005, 12, 8)); }
  K.add('holz', box(0.34, 0.07, 0.016, 0.005, [6, 4, 4]), [0.46, 2.03, 0.448]);
  // Motorabdeckung: Klemmbrett mit Bestellzetteln und Kaffeebecher
  K.add('holz', box(0.2, 0.006, 0.28, 0.002, [4, 2, 4]), [-0.13, 1.168, 1.83], [0, 0.25, 0]); K.add('white', box(0.18, 0.004, 0.24, 0.001, [4, 2, 4]), [-0.132, 1.1725, 1.822], [0, 0.25, 0]); K.add('chrome', box(0.09, 0.012, 0.025, 0.004, [4, 2, 4]), [-0.1, 1.176, 1.945], [0, 0.25, 0]);
  K.add('white', cyl(0.041, 0.03, 0.11, 32), [0.09, 1.22, 1.86]); K.add('rot', cyl(0.0395, 0.0345, 0.045, 32), [0.09, 1.215, 1.86]); K.add('schwarz', cyl(0.0425, 0.0435, 0.012, 32), [0.09, 1.279, 1.86]);
  K.mats.rot = [null, '#b01f22', 0, 0.5]; K.mats.zink2 = [null, '#a6aaae', 0.9, 0.34];
  return K.out(env);
}
