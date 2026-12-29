/* Race – Bausatz BMW E36 Breitbau: angeschraubte Verbreiterungen in Wagenfarbe, Frontlippe mit Splitter, Schweller, Heckflügel, Diffusor, Tiefbettfelgen.
 * Vorbild: japanische Umbauten mit sichtbaren Schrauben. Gemeinsame Helfer für die BMW-Umbauten (race_kit_e30.mjs, race_kit_e34.mjs):
 *   helm(K, c, a, R, o)            Lenkrad, dessen Werkstoffe „lenk_…“ heißen (cars.json: held = kit_lenk)
 *   blister(K, env, S, k, o)       breiter Kotflügel um Rad k, liegt mit Flansch und Schrauben auf dem Blech: { r: Luft über dem Reifen, out: |x| der Kante, top: Höhe des
 *                                  Flansches über der Radmitte, front, back: Breite unten vorn/hinten, low: Unterkante, bolts, m, role }
 *   arch(env, S?, wahl, k, r)      Blech im Radausschnitt bis zum Halbmesser r wegschneiden
 *   curve(P, n)                    halber Weg [[x, z], …] (außen → Mitte) gespiegelt und gerundet
 * Maße in Autoachsen: +x links, +y oben, +z vorn, Meter. */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import { split } from './race_kit_split.mjs';
import { slash, smooth, bend } from './race_kit_shape.mjs';
const { Kit, V, box, torus, tube, cyl, ball, skinOf, wells, wheel, raw, crease, lerp } = B;

export function helm(K, c, a, R, o) { const add = K.add; K.add = function (m, ...r) { const k = 'lenk_' + m; this.mats[k] ??= this.mats[m]; return add.call(this, k, ...r); }; const w = wheel(K, c, a, R, o), d = o.drop ?? 0.045, at = (m, g, x, y, z) => K.add(m, g, 0, w.M.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)));
  // Nabenschrauben, Ring um den Hupenknopf, Mittenmarke oben am Kranz
  for (let i = 0; i < 6; i++) { const q = (i + 0.5) / 6 * Math.PI * 2; at('alu', cyl(0.0032, 0.0032, 0.004, 12).rotateX(Math.PI / 2), Math.cos(q) * o.hub * 0.87, Math.sin(q) * o.hub * 0.87, -d + 0.0155); } at('alu', torus(o.hub * 0.74, 0.0014, 8, 48), 0, 0, -d + 0.0225);
  if (o.mark) { K.mats.marke = [null, o.mark, 0, 0.6]; at('marke', new THREE.TorusGeometry(R, 0.0139, 14, 6, 0.1).rotateZ(-Math.PI / 2 - 0.05), 0, 0, 0); } K.add = add; return w; }
export const curve = (P, n) => new THREE.CatmullRomCurve3([...P, ...P.slice(0, -1).reverse().map(([x, z]) => [-x, z])].map(([x, z]) => V(x, 0, z)), false, 'centripetal').getSpacedPoints(n).map((p) => [p.x, p.z]);
export function arch(K, env, pick, k, r, xi = 0.58) {
  const w = env.wheels[k], s = Math.sign(w.x), f = (x, y, z) => (x * s < xi ? 1 : Math.hypot(y - w.y, z - w.z) - r); for (const g of env.body) if (pick(g) && g.hi[0] * s > xi - 9) slash(g, env, (x, y, z) => Math.hypot(y - w.y, z - w.z) - r); split(K, env, pick, ({ c }) => (f(...c) < 0 ? false : null));
}
export function blister(K, env, S, k, { r = 0.026, out = 0.985, top = 0.42, front = 0.2, back = 0.24, low = 0.13, bolts = 0.095, m = 'lack', role = 'paint', n = 72, inn = 0.76, soft = 0.45, tuck = 0 }) {
  const w = env.wheels[k], s = Math.sign(w.x), r0 = w.r + r, D = Math.PI / 180, dip = Math.asin(Math.min(0.95, (w.y - low) / r0)), a0 = -dip, a1 = Math.PI + dip, at = (q, t) => [w.y + Math.sin(t) * q, w.z + Math.cos(t) * q], rows = 15, P = [], I = [], F = [];
  // Breite des Bogens: oben top, unten vorn/hinten breiter; Unterkante bleibt waagerecht, weil der äußere Winkel mitwandert
  const H = (t) => lerp(top - r0, t < Math.PI / 2 ? front : back, smooth(28, 118, Math.abs(t / D - 90))), pt = (q, t) => { const [y, z] = at(q, t), e = smooth(12, 0, Math.min(t - a0, a1 - t) / D); return [lerp(Math.max(low, y), low, e * smooth(w.y, low, y)), z]; };
  // Blech abtasten; Löcher und Ränder aus der Nachbarschaft füllen, dann glätten
  const G = []; for (let i = 0; i <= n; i++) { const t = lerp(a0, a1, i / n), h = H(t); G.push(Array.from({ length: rows }, (_, j) => { const [y, z] = pt(r0 + h * (1 - j / (rows - 1)), t); return S.side(Math.max(y, low + 0.09), z, s); })); }
  for (let i = 0; i <= n; i++) for (let j = 0; j < rows; j++) if (G[i][j] === null || G[i][j] < 0.6) G[i][j] = null; for (let i = 0; i <= n; i++) { let last = G[i].find((v) => v !== null) ?? null; for (let j = 0; j < rows; j++) { if (G[i][j] === null) G[i][j] = last; else last = G[i][j]; } }
  for (let i = 0; i <= n; i++) if (G[i][0] === null) G[i] = [...(G.slice(0, i).reverse().find((v) => v[0] !== null) || G.slice(i).find((v) => v[0] !== null))];
  for (let q = 0; q < 3; q++) for (let i = 1; i < n; i++) for (let j = 0; j < rows; j++) G[i][j] = Math.max(G[i][j], (G[i - 1][j] + 2 * G[i][j] + G[i + 1][j]) / 4);
  for (let i = 0; i <= n; i++) {
    const t = lerp(a0, a1, i / n), h = H(t), fl = 0.02 / h, sheet = (u) => { const v = Math.min(rows - 1, u * (rows - 1)), j = Math.min(rows - 2, v | 0); return lerp(G[i][j], G[i][j + 1], v - j); }, X = [], put = (u, x, dq = 0) => { const [y, z] = pt(r0 + h * (1 - u) + dq, t); P.push(s * x, y, z); X.push([x, y, z]); };
    put(0, sheet(0) - 0.012); put(0, sheet(0) + 0.0035); put(fl, sheet(fl) + 0.0045); const x0 = sheet(fl) + 0.0045, yk = at(r0, t)[0], edge = lerp(out, Math.min(out, sheet(1) + 0.014), tuck * smooth(w.y + 0.06, low + 0.03, yk)); for (let j = 1; j <= 12; j++) { const v = j / 12, u = lerp(fl, 1, v), e = lerp(v, v * v * (3 - 2 * v), soft) ** 0.9; put(u, Math.max(sheet(u) + 0.004, lerp(x0, edge, e))); }
    put(1, edge - 0.0035, -0.005); put(1, edge - 0.012, -0.0065); put(1, inn, 0.004); F.push(X);
  }
  const c = F[0].length; for (let i = 0; i < n; i++) for (let j = 0; j + 1 < c; j++) { const p = i * c + j, q = p + c; s > 0 ? I.push(p, p + 1, q, p + 1, q + 1, q) : I.push(p, q, p + 1, p + 1, q, q + 1); }
  let g = raw(P, I); const N = g.attributes.normal, q = (n >> 1) * c + 10; if (N.getX(q) * s < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g = raw(P, I); } K.add(m, crease(g, 38), undefined, undefined, role);
  // Unterseite an beiden Enden
  for (const e of [0, n]) { const p = [], J = []; for (const [x, y, z] of F[e].slice(1, c - 1)) p.push(s * x, y, z, s * inn, y, z); for (let j = 0; j + 2 < p.length / 3; j += 2) J.push(j, j + 1, j + 2, j + 1, j + 3, j + 2, j, j + 2, j + 1, j + 1, j + 2, j + 3); K.add('matt', raw(p, J)); }
  // Schrauben auf dem Flansch
  let run = bolts / 2; for (let i = 1; i < n; i++) { const a = F[i - 1][1], b = F[i][1]; run += Math.hypot(a[1] - b[1], a[2] - b[2]); if (run < bolts || b[1] < low + 0.03) continue; run = 0; const p = F[i][1], u = F[i][2], d = F[i + 1][1], A = V(u[0] - p[0], u[1] - p[1], u[2] - p[2]), nn = A.clone().cross(V(d[0] - p[0], d[1] - p[1], d[2] - p[2])).normalize(); if (nn.x < 0) nn.negate(); const o = V(p[0], p[1], p[2]).addScaledVector(A, 0.5), M = new THREE.Matrix4().compose(V(s * o.x, o.y, o.z), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(s * nn.x, nn.y, nn.z)), V(1, 1, 1)); K.add('titan', ball(0.0062, 12).scale(1, 1, 0.55), 0, M); K.add('matt', cyl(0.0085, 0.0085, 0.0016, 14).rotateX(Math.PI / 2), 0, M); }
  return F;
}
// Leuchtring auf dem Streuglas: Ebene aus den Glaspunkten am Ringradius, der Ring sitzt halb versenkt darin (vor dem Abdunkeln aufrufen)
export function halo(K, env, at, R, { pick = (g) => g.role === 'clear', r = 0.0034, off = 0.0005, wide = 0.012, deep = 0.09 } = {}) {
  const Q = []; bend(env, (x, y, z) => { if (z > 1.5 && Math.abs(Math.hypot(x - at[0], y - at[1]) - R) < wide) Q.push([x, y, z]); return null; }, pick); if (Q.length < 6) throw new Error('halo: kein Glas bei ' + at); const top = Math.max(...Q.map((p) => p[2])); let P = Q.filter((p) => p[2] > top - deep), c, n;
  for (let q = 0; q < 6; q++) { c = [0, 1, 2].map((k) => P.reduce((s, p) => s + p[k], 0) / P.length); let xx = 0, xy = 0, yy = 0, xz = 0, yz = 0; for (const p of P) { const [x, y, z] = p.map((v, k) => v - c[k]); xx += x * x; xy += x * y; yy += y * y; xz += x * z; yz += y * z; } const D = xx * yy - xy * xy || 1e-9; n = [(xz * yy - yz * xy) / D, (yz * xx - xz * xy) / D]; const e = (p) => p[2] - c[2] - n[0] * (p[0] - c[0]) - n[1] * (p[1] - c[1]), N = P.filter((p) => e(p) > -0.004); if (N.length < 6 || N.length === P.length) break; P = N; }   // Rückseiten und Gehäuse fallen dabei heraus
  const z = c[2] + n[0] * (at[0] - c[0]) + n[1] * (at[1] - c[1]), N = V(-n[0], -n[1], 1).normalize(); console.log('Leuchtring', at.join(), 'z', z.toFixed(3), 'Neigung', n.map((v) => v.toFixed(2)).join(), 'Punkte', P.length);
  K.add('led', torus(R, r, 8, 48), 0, new THREE.Matrix4().compose(V(at[0], at[1], z).addScaledVector(N, off), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), N), V(1, 1, 1)));
}
export const bolt = (K, at, n) => K.add('titan', ball(0.006, 12).scale(1, 1, 0.55), 0, new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...n).normalize()), V(1, 1, 1)));

function e36(K, env) {
  T.looks(K); Object.assign(K.mats, { leder: ['leather', '#1b1b1d'], alca: ['wool', '#1c1c1f'], schwarz: ['plastic', '#17181b'] });
  // Sportlenkrad mit flachem Topf statt des Serienlenkrads mit Prallkissen
  const c = [0.396, 0.8216, 0.2463], a = [0, 0.342, -0.94], w = helm(K, c, a, 0.178, { rim: 'alca', metal: 'black', spokes: [[0, 0.032], [Math.PI, 0.032], [Math.PI / 2, 0.036]], hub: 0.046, horn: 'black', drop: 0.045, mark: '#e0a800' }), at = (d) => [c[0] + w.ax.x * d, c[1] + w.ax.y * d, c[2] + w.ax.z * d]; K.add('schwarz', tube([at(-0.05), at(-0.09), at(-0.15)], 0.036, 8, 24));
  const paint = (g) => g.role === 'paint', hull = (g) => !g.inn && /paint|black/i.test(g.name) && g.role !== 'glass';
  // Seitenleisten, Serienspoiler, Nebelscheinwerfer und Endrohre weg; Blinker und Scheinwerfergehäuse dunkel
  split(K, env, (g) => !g.inn, ({ lo, hi, c: [x, y, z] }) => {
    if (Math.abs(x) > 0.855 && lo[1] > 0.39 && hi[1] < 0.515 && Math.abs(z) < 1.05 && hi[0] - lo[0] < 0.05) return false;
    if (lo[1] > 0.955 && hi[2] < -1.93 && hi[1] < 1.1) return false; if (lo[2] > 1.88 && hi[1] < 0.3 && lo[1] > 0.19 && Math.abs(x) > 0.5) return 'gitter';
    if (lo[0] > 0.43 && hi[0] < 0.62 && hi[1] < 0.33 && lo[2] < -2 && hi[2] < -2.01) return false; if (lo[0] > 0.38 && hi[0] < 0.67 && hi[1] < 0.39 && lo[2] < -1.55 && hi[2] < -1.55) return false;   // alter Endtopf
    return null;
  });
  for (const s of [1, -1]) for (const [x, R] of [[0.595, 0.042], [0.434, 0.045]]) halo(K, env, [s * x, 0.58], R, { pick: (g) => /chrom|foglight/.test(g.name) && !g.inn, wide: 0.008, off: 0.004 });
  split(K, env, (g) => /chrom/.test(g.name) && !g.inn, ({ c: [x, y, z] }) => (y < 0.46 && Math.abs(x) < 0.66 && z > -2.12 && z < 1.3 ? false : null));   // alter Auspuffstrang
  split(K, env, (g) => g.role === 'orange', () => 'rauch'); split(K, env, (g) => g.role === 'clear', ({ c }) => (c[1] < 0.35 ? false : 'rauch|glass')); split(K, env, (g) => /chrom|foglight/.test(g.name) && !g.inn, ({ lo, hi }) => (lo[2] > 1.76 && lo[1] > 0.5 && hi[1] < 0.66 && hi[0] - lo[0] < 0.2 ? 'rauch' : null));
  const S = T.sonde(env), O = { FL: [0.418, 0.21, 0.26], RL: [0.482, 0.24, 0.2] };
  for (const k in env.wheels) { const v = k[0] === 'F', [top, f, b] = O[k[0] + 'L']; T.alloy(env, k, { R: 0.324, rim: 0.238, w: v ? 0.262 : 0.3, x: v ? 0.836 : 0.819, dish: v ? 0.05 : 0.085, cone: 0.018, spokes: 10, wide: 0.026, bow: 0.01, bolts: 30, cal: '#e0a800', colors: { face: '#a78a4e', metal: 0.75, rough: 0.28, lip: '#d4d7da', lipMetal: 1, lipRough: 0.14, bolt: '#dcdfe2' } }); env.wheels[k].r = 0.324; void top; void f; void b; }
  for (const k in env.wheels) arch(K, env, hull, k, 0.324 + 0.034);
  for (const k in env.wheels) { const [top, f, b] = O[k[0] + 'L']; blister(K, env, S, k, { top, front: f, back: b, low: 0.125, out: 0.985 }); }
  // Front: angesetzte Lippe in Wagenfarbe, darunter der Splitter
  const P = [[0.972, 1.655], [0.95, 1.73], [0.9, 1.81], [0.83, 1.878], [0.72, 1.942], [0.58, 1.99], [0.4, 2.032], [0.2, 2.056], [0, 2.066]], L = curve(P, 80);
  T.trail(K, 'lack', L, [[-0.06, 0.112], [0.014, 0.112], [0.024, 0.122], [0.022, 0.14], [0.01, 0.17], [0.004, 0.182], [-0.06, 0.186]], { deg: 40, role: 'paint' }); T.trail(K, 'carbon', curve(P.map(([x, z], i) => (i ? [x, z] : [0.972, 1.66])), 72), (t) => { const o = 0.03 + 0.045 * Math.sin(t * Math.PI) ** 0.6; return [[-0.3, 0.098], [o, 0.096], [o + 0.004, 0.102], [o, 0.109], [-0.3, 0.113]]; });
  for (let i = 5; i < 76; i += 5) { const [x, z] = L[i], p = L[i - 1], q = L[i + 1], d = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(q[1] - p[1]) / d, 0.25, -(q[0] - p[0]) / d]; bolt(K, [x + n[0] * 0.012, 0.166, z + n[2] * 0.012], n); }
  for (const s of [1, -1]) {
    if (s > 0) { T.louvres(K, S, { x: 0, z: [1.62, 1.1], w: 0.52, n: 8, m: 'carbon', h: 0.015 }); T.pins(K, S, [[0.5, 1.72]]); }
    // Schweller: Verlängerung in Wagenfarbe und Carbon-Kante
    const w = [[0.9, -0.99], [0.9, -0.6], [0.9, 0], [0.9, 0.6], [0.9, 0.99]].map(([x, z]) => [s * x, z]), W = s > 0 ? w : w.reverse(); T.trail(K, 'carbon', W, (t) => { const o = 0.05 + 0.02 * Math.cos((t - 0.5) * 2 * Math.PI) * -1; return [[-0.1, 0.098], [o, 0.096], [o + 0.005, 0.103], [o, 0.11], [-0.02, 0.118], [-0.1, 0.16]]; });
  }
  // Heck: Diffusor, Doppelrohr, Kofferraumkante, großer Flügel
  T.diffuser(K, { w: 1.2, y: [0.15, 0.305], z: [-1.76, -2.25], fins: 7 }); for (const s of [1, -1]) K.add('carbon', box(0.014, 0.17, 0.4, 0.005, [4, 6, 8]), [s * 0.612, 0.222, -2.04], [0.12, 0, 0]); for (const x of [0.36, 0.49]) T.pipe(K, [x, 0.318, -2.08], [x, 0.322, -2.345], 0.046);
  T.wing(K, { w: 1.52, at: [1.265, -1.96], chord: 0.29, t: 0.1, ang: 9, ends: [0.05, 0.13], gurney: 0.014, feet: [[0.4, 0.985, -2.03], [-0.4, 0.985, -2.03]] });
  // Überrollbügel hinter den Sitzen
  T.cage(K, [[[0.6, 0.32, -0.66], [0.61, 0.78, -0.67], [0.55, 1.08, -0.68], [0.45, 1.225, -0.685], [0.3, 1.255, -0.685], [-0.3, 1.255, -0.685], [-0.45, 1.225, -0.685], [-0.55, 1.08, -0.68], [-0.61, 0.78, -0.67], [-0.6, 0.32, -0.66]], [[0.43, 1.22, -0.69], [0.5, 0.95, -1.2], [0.52, 0.86, -1.45]], [[-0.43, 1.22, -0.69], [-0.5, 0.95, -1.2], [-0.52, 0.86, -1.45]], [[0.56, 1.05, -0.68], [0, 0.72, -0.67], [-0.59, 0.4, -0.66]]]);
  wells(K, env, skinOf(env, paint), 0.5, 0.72, 0.5, [0.72, 0], 0.5);
}
export function build(name, env) { const K = new Kit(name); e36(K, env); return K.out(env); }
