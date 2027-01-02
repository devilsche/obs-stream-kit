/* Race – Fiat 500 (Nuova) als klassischer Abarth-Renner der 60er: aufgenietete Backen in Wagenfarbe, Ölkühler im Bug, Lederriemen auf der Haube,
 * Schachbrett auf dem Stoffdach, rote Flankenstreifen, unten angeschlagene Motorhaube steht offen, Topf mit zwei Endrohren, Fünfspeichenfelgen.
 * Karosserie, Motor und Innenraum stammen vom Modell; neu sind Schalensitze, Holzlenkrad und Uhren.
 * cars.json: kit = diese Datei, parts = "f500". Maße in Autoachsen (+x links, +z vorn, Boden 0). */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as S from './race_kit_small.mjs';
import { cast } from './race_ao.mjs';
import { split } from './race_kit_split.mjs';
import { slash, sheet, smooth } from './race_kit_shape.mjs';
const { Kit, V, box, cyl, ball, torus, tube, lerp } = B;
const inside = (s, b) => [0, 1, 2].every((k) => s.lo[k] >= b[k] - 1e-3 && s.hi[k] <= b[k + 3] + 1e-3), of = (r) => (g) => r.test(g.full);
const LID = { y: 0.325, z: -1.505, a: -0.3 };   // Scharnier und Öffnung der Motorhaube

// Netze als Ganzes bewegen (behalten Bild und Material)
function turn(env, pick, M) { const R = new THREE.Matrix3().getNormalMatrix(M), v = V(0, 0, 0); for (const g of env.body) { if (!pick(g)) continue; g.P = Float32Array.from(g.P); g.Q = Float32Array.from(g.Q); g.lo = [9, 9, 9]; g.hi = [-9, -9, -9]; for (let i = 0; i < g.P.length; i += 3) { v.set(g.P[i], g.P[i + 1] - env.ground, g.P[i + 2] - env.mid).applyMatrix4(M); [v.x, v.y + env.ground, v.z + env.mid].forEach((x, k) => { g.P[i + k] = x; g.lo[k] = Math.min(g.lo[k], x); g.hi[k] = Math.max(g.hi[k], x); }); v.set(g.Q[i], g.Q[i + 1], g.Q[i + 2]).applyMatrix3(R).normalize().toArray(g.Q, i); } } }
// Band auf beliebig gekrümmtem Blech: Punkte P(v) mit Blickrichtung D(v), Breite w entlang x
function strap(K, m, H, x, w, P, D, n, off) { sheet(K, m, (u, v) => { const o = P(v), d = D(v), l = Math.hypot(...d), e = d.map((q) => q / l), a = [x + (u - 0.5) * w, o[0], o[1]], t = cast(H, ...a, 1e-6, e[0], e[1], 3), k = Math.min(t, 2.9) - off * Math.min(1, Math.min(u, 1 - u) * 12 + 0.3); return [a[0], a[1] + e[0] * k, a[2] + e[1] * k]; }, 8, n, [0, 1, 0.6], 'part', 50); }

// Nieten und schwarzer Keder am Rand der Backen (gleiche Maße wie bei T.flare)
function niete(K, env, Q, k, { r, h, out, a }) {
  const w = env.wheels[k], s = Math.sign(w.x), D = Math.PI / 180, r0 = w.r + r, P = []; for (let i = 0; i <= 60; i++) { const t = lerp(-a[0] * D, Math.PI + a[1] * D, i / 60), e = Math.min(1, Math.min(i, 60 - i) / 60 * 7), k2 = e * e * (3 - 2 * e), hh = h * (0.55 + 0.45 * k2), at = (q) => [w.y + Math.sin(t) * q, w.z + Math.cos(t) * q], b = Q.side(...at(r0 + hh), s); if (b === null) continue; P.push([s * (b + 0.0015), ...at(r0 + hh + 0.001)]);
    if (i % 5 === 3) { const u = 0.13, x = Q.side(...at(r0 + hh * (1 - u)), s); if (x !== null) { const g = lerp(u, Math.sin(u * Math.PI / 2), 0.62), xo = lerp(b + 0.02, out, 0.35 + 0.65 * k2), n = V(s, Math.sin(t) * 1.1, Math.cos(t) * 1.1).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n); K.add('niet', ball(0.0068, 12).scale(1, 0.6, 1), 0, new THREE.Matrix4().compose(V(s * lerp(b, xo, g), ...at(r0 + hh * (1 - u))), q, V(1, 1, 1))); } } }
  let L = []; const flush = () => { if (L.length > 14) K.add('naht', tube(L, 0.0042, L.length * 3, 8)); L = []; }; for (const p of P) { if (L.length && Math.hypot(...p.map((v, i) => v - L[L.length - 1][i])) > 0.06) flush(); L.push(p); } flush();
}

function aussen(K, env) {
  // Serienteile weg: Stoßstangen mit Schrauben, Markenzeichen und Schriftzug
  split(K, env, of(/Bumper_F.*Exhaust1|Fender_B.*Exhaust1|Body_101.*Exhaust1/), (s) => (inside(s, [-0.61, 0.21, 1.2, 0.61, 0.31, 1.43]) || inside(s, [-0.61, 0.21, -1.6, 0.61, 0.31, -1.3]) || inside(s, [-0.06, 0.41, 1.335, 0.06, 0.51, 1.37]) ? false : null));
  split(K, env, of(/Trunk.*Exhaust1/), (s) => (inside(s, [0.2, 0.38, -1.46, 0.39, 0.51, -1.41]) ? false : null)); split(K, env, of(/Engine1/), ({ c }) => (c[2] > -0.86 ? false : null)); split(K, env, of(/SM_Engine.*002$/), ({ c }) => (c[2] > -0.86 && c[1] < 0.8 ? false : null));
  // Motorhaube um ihre Unterkante nach hinten geneigt
  const M = new THREE.Matrix4().makeTranslation(0, LID.y, LID.z).multiply(new THREE.Matrix4().makeRotationX(LID.a)).multiply(new THREE.Matrix4().makeTranslation(0, -LID.y, -LID.z)); turn(env, of(/SK_Trunk/), M); const lid = (x, y, z) => V(x, y, z).applyMatrix4(M).toArray();
  for (const s of [1, -1]) { const a = [s * 0.36, 0.7, -1.1], b = lid(s * 0.375, 0.69, -1.18); K.add('titan', tube([a, a.map((v, i) => (v + b[i]) / 2), b], 0.0055, 8, 10)); for (const p of [a, b]) K.add('alu', ball(0.01, 14), p); }
  { const p = [0, 0.446, -1.521], a = 0.05;   // liegt flach auf der geneigten Haube
     K.add('glanz', box(0.3, 0.075, 0.012, 0.005, [6, 6, 4]), p, [a, 0, 0]); K.add('schrift', box(0.27, 0.004, 0.002, 0.0008, [4, 4, 4]), [p[0], p[1] - 0.022, p[2] - 0.0066], [a, 0, 0]); }
  // zweiter Außenspiegel
  for (const g of env.body) if (/SideMirror_L/.test(g.full)) { const n = g.P.length / 3, P = [...g.P], Q = [...g.Q], U = [...g.U], I = [...g.I]; for (let i = 0; i < n; i++) { P.push(-g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2]); Q.push(-g.Q[i * 3], g.Q[i * 3 + 1], g.Q[i * 3 + 2]); U.push(g.U[i * 2], g.U[i * 2 + 1]); } for (let i = 0; i < g.I.length; i += 3) I.push(g.I[i] + n, g.I[i + 2] + n, g.I[i + 1] + n); g.P = Float32Array.from(P); g.Q = Float32Array.from(Q); g.U = Float32Array.from(U); g.I = Uint32Array.from(I); g.lo = [-g.hi[0], g.lo[1], g.lo[2]]; }
  // Radausschnitte, Schürzen gerade
  const paint = (g) => g.role === 'paint'; S.arches(K, env, [0.3, 0.3]); for (const g of env.body) if (paint(g)) { slash(g, env, (x, y, z) => (z > 1.0 ? y - 0.2 : 1)); slash(g, env, (x, y, z) => (z < -1.0 ? y - 0.215 : 1)); } split(K, env, paint, ({ c: [, y, z] }) => ((z > 1.0 && y < 0.2) || (z < -1.0 && y < 0.215) ? false : null));
  const Q = T.sonde(env);
  for (const k in env.wheels) { const v = k[0] === 'F'; T.flare(K, 'lack', env, Q, k, { r: 0.032, h: v ? 0.1 : 0.112, out: v ? 0.775 : 0.832, a: v ? [16, 20] : [20, 7], role: 'paint', bulge: 0.62, edge: 0.012, n: 60 }); niete(K, env, Q, k, { r: 0.032, h: v ? 0.1 : 0.112, out: v ? 0.775 : 0.832, a: v ? [16, 20] : [20, 7] }); }
  // Standlichter an der Seite verschwinden unter den Backen
  split(K, env, of(/Fender_F.*(Light1|Exhaust1|orange_glass)$/), (s) => (Math.abs(s.lo[0]) > 0.49 && s.lo[1] > 0.51 && s.lo[2] > 1.1 ? false : Math.abs(s.hi[0]) > 0.49 && s.lo[1] > 0.51 && s.lo[2] > 1.1 ? false : null));
  // Bug: Schürze, Lippe, Ölkühler mit Schläuchen
  const FP = [[0.77, 1.185], [0.765, 1.225], [0.73, 1.29], [0.64, 1.34], [0.46, 1.38], [0.22, 1.398], [0, 1.402]], L = S.way(FP, 80), on = (x) => L.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b))[1];
  T.trail(K, 'lack', L, [[-0.09, 0.135], [0, 0.133], [0.01, 0.143], [0.012, 0.19], [0.004, 0.232], [-0.014, 0.246], [-0.09, 0.25]], { role: 'paint', deg: 40 }); S.shelf(K, 'lack', L.filter((p) => Math.abs(p[0]) < 0.72), Q, { y: 0.247, yb: 0.275, inn: 0.03, max: 0.56, role: 'paint', squeeze: 0.76 });
  T.trail(K, 'glanz', S.way(FP, 66), (t) => { const o = 0.022 + 0.026 * Math.sin(t * Math.PI); return [[-0.16, 0.1], [o, 0.098], [o + 0.004, 0.104], [o - 0.002, 0.114], [-0.012, 0.136], [-0.16, 0.138]]; }, { deg: 40 });
  { const y = 0.207, z = on(0) + 0.034, w = 0.56, h = 0.115; K.add('kern', box(w - 0.03, h - 0.02, 0.03, 0.004, [4, 4, 4]), [0, y, z]); for (let i = 0; i < 9; i++) K.add('alu', box(w - 0.03, 0.0035, 0.004, 0.001, [4, 4, 4]), [0, y - 0.042 + i * 0.0105, z + 0.0165]); for (const s of [1, -1]) { K.add('alu', box(0.026, h + 0.012, 0.048, 0.007, [6, 6, 6]), [s * (w / 2 - 0.008), y, z]); K.add('alu', box(w, 0.011, 0.05, 0.004, [4, 4, 4]), [0, y + s * (h / 2 - 0.002), z]); K.add('blau', cyl(0.014, 0.014, 0.022, 6).rotateZ(Math.PI / 2), [s * (w / 2 + 0.015), y + 0.03, z]); K.add('rotk', cyl(0.011, 0.011, 0.014, 6).rotateZ(Math.PI / 2), [s * (w / 2 + 0.032), y + 0.03, z]); K.add('schlauch', tube([[s * (w / 2 + 0.036), y + 0.03, z], [s * (w / 2 + 0.075), y + 0.03, z - 0.004], [s * (w / 2 + 0.1), y + 0.025, z - 0.035], [s * (w / 2 + 0.105), y + 0.02, z - 0.08]], 0.0115, 24, 12)); K.add('matt', box(0.02, 0.05, 0.07, 0.004, [4, 4, 4]), [s * 0.17, y, z - 0.035]); } }
  // Lederriemen über der Haube, Schnallen
  for (const s of [1, -1]) { const x = s * 0.24; for (const [m, w, v0, v1, n, off] of [['riemen', 0.034, 0, 1, 60, 0.0055], ['chrome', 0.044, 0, 0.022, 6, 0.0075], ['chrome', 0.044, 0.975, 1, 6, 0.0075]]) strap(K, m, Q.H, x, w, (t) => { const v = lerp(v0, v1, t); return [lerp(1.6, 0.62, v), lerp(0.98, 2.4, v)]; }, (t) => { const v = lerp(v0, v1, t); return [lerp(-1, -0.06, smooth(0.2, 1, v)), lerp(-0.12, -1, v)]; }, n, off); const y = Q.top(x, 1.12); K.add('chrome', torus(0.021, 0.0032, 8, 4).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2), [x, y + 0.009, 1.12], [0.33, 0, 0]); K.add('chrome', box(0.004, 0.003, 0.034, 0.001, [4, 4, 4]), [x, y + 0.0105, 1.112], [0.33, 0, 0]); }
  // Kreuz aus Klebeband auf den Scheinwerfern
  const G = T.sonde(env, (g) => /SM_Light_F.*Glass_Light/.test(g.full)); for (const s of [1, -1]) for (const q of [1, -1]) { const cx = s * 0.4035, cy = 0.5005, r = 0.062, c = Math.SQRT1_2; sheet(K, 'band', (u, v) => { const a = (v - 0.5) * 2 * r, b = (u - 0.5) * 0.011, x = cx + (a - b * q) * c, y = cy + (a * q + b) * c, z = G.front(x, y); return [x, y, (z ?? G.front(cx + (x - cx) * 0.93, cy + (y - cy) * 0.93) ?? 1.3) + 0.0016]; }, 2, 24, [0, 0, 1], 'part', 60); }
  // Streifen: Flanke rot, Schachbrett auf dem Stoffdach
  for (const s of [1, -1]) for (const [y0, y1] of [[0.292, 0.342], [0.354, 0.364]]) T.drape(K, 'streif', Q, (u, v) => [lerp(y0, y1, v), lerp(-0.63, 0.63, u)], 60, 3, 0.0028, { dir: 'side', side: s });
  const D = T.sonde(env, (g) => /Roof_Cloth/.test(g.full)), a = 0.074; for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2 === 0) T.drape(K, 'feld', D, (u, v) => [(i - 4.5 + u) * a, 0.165 - (j + v) * a], 5, 5, 0.0026);
  // Schweller
  for (const s of [1, -1]) { const w = [[0.638, -0.66], [0.645, -0.35], [0.647, 0], [0.645, 0.35], [0.636, 0.64]].map(([x, z]) => [s * x, z]), p = s > 0 ? w : w.slice().reverse(); T.trail(K, 'lack', p, [[-0.03, 0.12], [0.1, 0.122], [0.118, 0.134], [0.112, 0.162], [0.07, 0.196], [0.012, 0.214], [-0.03, 0.218]], { deg: 40, role: 'paint' }); T.trail(K, 'glanz', p, [[-0.03, 0.099], [0.122, 0.097], [0.132, 0.104], [0.126, 0.116], [0.1, 0.124], [-0.03, 0.124]], { deg: 40 }); }
  // Heckschürze zwischen den Backen
  const R = S.way([[0.826, -1.2], [0.82, -1.265], [0.775, -1.35], [0.66, -1.43], [0.47, -1.49], [0.24, -1.518], [0, -1.523]].map(([x, z]) => [-x, z]), 80); T.trail(K, 'lack', R, [[-0.09, 0.205], [0, 0.203], [0.01, 0.213], [0.012, 0.25], [0.004, 0.284], [-0.014, 0.296], [-0.09, 0.3]], { role: 'paint', deg: 40 }); S.shelf(K, 'lack', R, Q, { y: 0.297, yb: 0.312, end: -1, inn: 0.03, max: 0.58, role: 'paint', squeeze: 0.76 });
  // Auspuff: quer liegender Topf unter dem Heck, zwei verchromte Endrohre
  K.add('topfm', cyl(0.058, 0.058, 0.5, 40).rotateZ(Math.PI / 2), [0.02, 0.16, -1.4]); for (const s of [1, -1]) { K.add('titan', torus(0.056, 0.005, 10, 40).rotateY(Math.PI / 2), [0.02 + s * 0.248, 0.16, -1.4]); K.add('topfm', cyl(0.05, 0.056, 0.012, 40).rotateZ(-s * Math.PI / 2), [0.02 + s * 0.255, 0.16, -1.4]); K.add('titan', torus(0.0595, 0.004, 8, 40).rotateY(Math.PI / 2), [0.02 + s * 0.15, 0.16, -1.4]); K.add('matt', box(0.022, 0.09, 0.01, 0.003, [4, 4, 4]), [0.02 + s * 0.15, 0.225, -1.375]); }
  for (const x of [0.112, 0.202]) T.pipe(K, [x, 0.145, -1.4595], [x, 0.142, -1.6], 0.031);   // 28 mm Luft bis zur Heckschürze
}

function innen(K, env) {
  // Serienlenkrad, Tacho mit Gehäuse und Vordersitze raus
  split(K, env, of(/Cabin1/), (s) => (inside(s, [0.07, 0.59, 0.16, 0.49, 0.98, 0.548]) || inside(s, [0.2, 0.64, 0.48, 0.35, 0.87, 0.65]) ? false : null)); split(K, env, of(/Dashboard1/), () => false); split(K, env, of(/002$/), (s) => (inside(s, [0.2, 0.64, 0.48, 0.35, 0.87, 0.65]) ? false : null)); split(K, env, of(/Body_101.*_012_/), () => false); split(K, env, of(/leather|Leather_A1/), (s) => (inside(s, [-0.51, 0.3, -0.41, 0.51, 0.76, 0.26]) ? false : null));
  const n = [0, 0.3, -0.954]; S.pod(K, [[0.3335, 0.812, 0.487, 0.042], [0.2175, 0.812, 0.487, 0.042]], { n, m: 'brett', deep: 0.05, hood: 0.026 }); K.add('brett', box(0.212, 0.1, 0.05, 0.02, [8, 8, 6]), [0.2755, 0.803, 0.533], [0.3, 0, 0]); K.add('brett', box(0.2, 0.06, 0.1, 0.014, [6, 6, 6]), [0.2755, 0.747, 0.556]);
  const H = B.skinOf(env, (g) => g.role === 'paint'), zf = (x, y) => { const t = cast(H, x, y, 0.3, 1e-6, 1e-6, 1, 0.5); return t < 0.5 ? 0.3 + t : null; }, zs = [-0.165, -0.232, -0.299].map((x) => zf(x, 0.752)); console.log('Zusatzuhren z', zs, 'Neigung', zf(-0.232, 0.765), zf(-0.232, 0.74)); const z0 = Math.min(...zs.filter(Boolean)) - 0.006; S.pod(K, [-0.165, -0.232, -0.299].map((x) => [x, 0.7568, z0 + 0.0122, 0.0255]), { n: [0, 0.6, -0.8], deep: 0.03, hood: 0 });
  const c = [0.2755, 0.772, 0.285], w = S.helm(K, c, [0, 0.4, -0.917], 0.162, { rim: 'holzr', metal: 'alu', spokes: [[0, 0.028], [Math.PI, 0.028], [Math.PI / 2, 0.028]], hub: 0.042, horn: 'black', drop: 0.045 }); K.add('griff', tube([w.at(-0.055), w.at(-0.13), w.at(-0.25)], 0.027, 8, 20)); K.add('matt', tube([w.at(-0.2), w.at(-0.4), w.at(-0.62)], 0.014, 8, 14)); for (const s of [1, -1]) { const p = w.at(-0.1); K.add('griff', tube([p, [p[0] + s * 0.08, p[1] + 0.004, p[2] - 0.006], [p[0] + s * 0.145, p[1] + 0.014, p[2] - 0.022]], 0.0055, 16, 10)); }
  for (const s of [1, -1]) S.bucket(K, s * 0.2755, 0.27, -0.33, { w: 0.43, lean: 17, tall: 0.74, deep: 0.45, piping: 'keder', belt: s < 0 ? 'gurt' : null });
}

function f500(K, env) {
  T.looks(K, { titan: [null, '#c3c6c9', 1, 0.2], niet: [null, '#c4c7ca', 0.8, 0.35], kern: [null, '#101113', 0.4, 0.6], blau: [null, '#1f55b5', 0.7, 0.3], rotk: [null, '#c01a14', 0.5, 0.35], schlauch: [null, '#26272a', 0.4, 0.55], riemen: ['leather', '#6b3d20'], band: [null, '#0c0c0d', 0, 0.7], streif: [null, '#b3141a', 0.05, 0.32], feld: [null, '#ebe6d8', 0, 0.75], topfm: [null, '#18191b', 0.4, 0.5],
    brett: ['leather', '#1d1d20'], griff: ['plastic', '#151517'], holzr: ['wood', '#7a4522'], leder: ['leather', '#19191b'], sitz: ['leather', '#8f1d1b'], wange: ['leather', '#1b1b1e'], schale: [null, '#17181b', 0.3, 0.3], keder: [null, '#e9e3d2', 0.05, 0.4], gurt: [null, '#22417e', 0, 0.75] });
  innen(K, env); aussen(K, env); B.wells(K, env, B.skinOf(env, (g) => g.role === 'paint'), [0.44, 0.5], 0.6, 0.45, [0.6, 0], 0.3);
  for (const k in env.W) { const v = k[0] === 'F'; T.alloy(env, k, { R: 0.26, rim: 0.166, w: v ? 0.195 : 0.23, x: v ? 0.666 : 0.704, dish: v ? 0.032 : 0.058, spokes: 5, wide: 0.052, bow: 0.004, hub: 0.052, cone: 0.004, cal: '#1b1c1e', colors: { face: '#c4c6c8', metal: 0.55, rough: 0.38, lip: '#d9dcde', lipMetal: 1, lipRough: 0.15, bolt: '#c9ccce' } }); }
}
export function build(name, env) { const K = new Kit(name); f500(K, env); return K.out(env); }
