/* Race – PUBG BRDM-2: das Modell ist innen eine leere Wanne. Hier entsteht der Fahrerraum nach dem Vorbild: heller Innenanstrich,
 * Gummiboden, zwei Sitze mit Kunstleder, Lenkrad auf langer Säule, Uhrentafel unter den Frontscheiben, Schalterreihe, Funkgerät,
 * Hebel, Pedale, Leitungen, Kopfpolster, Munitionskisten; außen Spiegelgläser und Lampengläser.
 * Außen wie im Spiel: kein Turm, Dach mit runder Luke, große Seitenfenster, Bügelantenne, Tarnanstrich im Bild der Lackflächen
 * (weiß = gewählte Farbe, braun und schwarz als Abtönung davon).
 * cars.json: kit = diese Datei, parts = "brdm". */
import { Kit, V, box, cyl, ball, tube, torus, sweep, wheel, seat, gauge, mirror, raw, opening, skinOf, frame as rahmenzug } from './race_bus_parts.mjs';
import { split, twinned } from './race_kit_split.mjs';
import { tighten, whip, mirrored, rund, lay, ext } from './race_kit_stollen.mjs';
import * as THREE from '../race/vendor/three.module.js';
export const N = [0, 0.407, -0.913], X = 0.3;   // Blickrichtung der Uhrentafel (DIALS in race/js/dash.js), Mitte des Fahrerplatzes
const tafel = (x, y, d = 0) => [x, y + N[1] * d, 2.153 + (y - 1.345) * 0.446 + N[2] * d];   // Punkt auf der Tafel, d vor dem Blech
const ROWS = [1.62, 1.66, 1.7, 1.74, 1.78, 1.82, 1.86, 1.9];
// Fenster je Seite: Ebene (Punkt, Normale), Ecken als [z, y] unten vorn, unten hinten, oben hinten, oben vorn
const FEN = [{ o: [0.83, 1.594, 1.873], n: [0.73, 0.57, 0.37], p: [[2.0, 1.62], [1.6, 1.62], [1.49, 1.86], [1.83, 1.86]] }, { o: [0.944, 1.741, 0.7], n: [0.864, 0.503, -0.007], p: [[1.03, 1.64], [0.6, 1.64], [0.6, 1.9], [0.93, 1.9]] }, { o: [0.944, 1.741, 0.7], n: [0.864, 0.503, -0.007], p: [[0.36, 1.62], [-0.16, 1.62], [-0.1, 1.9], [0.33, 1.9]], door: 1 }];
function aussen(K, env) {
  const b = (n) => (g) => new RegExp(n + '_shade$').test(g.full), weg = (s) => { const X = Math.abs(s.c[0]), { lo, hi } = s; return X < 0.75 && lo[1] > 2.05 && hi[1] > 2.15 && hi[2] < 1.9 || lo[0] > -1.13 && hi[0] < -1.02 && hi[1] > 2.05 && lo[2] > 0.7 || X > 0.76 && lo[1] > 1.68 && hi[1] < 2.07 && lo[2] > -0.05 && hi[2] < 0.9; };
  split(K, env, b('deco'), (s) => { const { lo, hi } = s, X = Math.abs(s.c[0]); if (weg(s)) return false; if (hi[0] - lo[0] > 1.5 && lo[2] > 2.5 && hi[1] < 1.13) return 'schwarzblech'; return X > 0.66 && X < 0.99 && lo[1] > 1.55 && hi[1] < 1.82 && hi[2] < -1.7 && lo[2] > -2.32 ? 'auspuff' : null; });
  split(K, env, b('glass'), (s) => (weg(s) || Math.abs(s.c[0]) > 0.6 && s.hi[1] < 1.97 ? false : null));
  // Ausschnitte: Zeilen zu 4 cm, die Treppe darin verdeckt der Rahmen
  const cuts = [], loch = []; for (const y of ROWS) for (const s of [1, -1]) cuts.push([1, y, s > 0 ? [0.5, 1.5, -1.1, 1.3, 2.1, 2.3] : [-1.3, 1.5, -1.1, -0.5, 2.1, 2.3]]);
  for (const f of FEN) for (let i = 0; i + 1 < ROWS.length; i++) { const m = (ROWS[i] + ROWS[i + 1]) / 2, [a, c, d, e] = f.p; if (ROWS[i] < a[1] - 0.03 || ROWS[i + 1] > d[1] + 0.03) continue; const t = (m - a[1]) / (d[1] - a[1]), z1 = a[0] + (e[0] - a[0]) * t + 0.006, z0 = c[0] + (d[0] - c[0]) * t - 0.006; loch.push([ROWS[i], ROWS[i + 1], z0, z1]); for (const z of [z0, z1]) for (const s of [1, -1]) cuts.push([2, z, [s > 0 ? 0.5 : -1.3, ROWS[i], -1.1, s > 0 ? 1.3 : -0.5, ROWS[i + 1], 2.3]]); }
  for (let z = -0.9; z < 2.2; z += 0.18) for (const s of [1, -1]) cuts.push([2, z, s > 0 ? [0.5, 1.5, -1.1, 1.3, 2.1, 2.3] : [-1.3, 1.5, -1.1, -0.5, 2.1, 2.3]]);   // gleichmäßiges Netz, sonst zieht die Verschattung Streifen
  split(K, env, b('body'), ({ c, n, lo, hi, t }) => { const X = Math.abs(c[0]), schief = (f) => Math.abs(n[0]) * f.n[0] + n[1] * f.n[1] + n[2] * f.n[2] < 0.97; if (X > 0.7 && c[1] > 1.87 && c[1] < 2.03 && c[2] > 0 && c[2] < 0.56 && schief(FEN[2]) && n[1] < 0.9 || X > 0.5 && c[1] > 1.84 && c[1] < 1.95 && c[2] > 1.69 && c[2] < 1.9 && schief(FEN[0])) return false; if (t < 60 && lo[1] > 1.84 && hi[1] < 1.95 && lo[2] > 1.7 && hi[2] < 1.9) return false; return X > 0.55 && loch.some(([a, d, e, f]) => c[1] > a && c[1] < d && c[2] > e && c[2] < f) ? false : null; }, cuts);
  for (const f of FEN) {
    const n = V(...f.n).normalize(), o = V(...f.o), r = V(0, 0, -1).addScaledVector(n, n.z).normalize(), u = n.clone().cross(r), M = lay(o, r, u), at = ([z, y]) => { const x = o.x - (n.y * (y - o.y) + n.z * (z - o.z)) / n.x, d = V(x, y, z).sub(o); return [d.dot(r), d.dot(u)]; }, L = f.p.map(at), m = L.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]), grow = (e) => L.map((p) => { const w = Math.abs(p[0] - m[0]), h = Math.abs(p[1] - m[1]); return [m[0] + (p[0] - m[0]) * (1 + e / w), m[1] + (p[1] - m[1]) * (1 + e / h)]; }), two = (k, g, role) => { K.add(k, g, [0, 0, 0], [0, 0, 0], role); K.add(k, mirrored(g), [0, 0, 0], [0, 0, 0], role); };
    const ring = (outer, ro, h, d) => { const s = rund(outer, ro); s.holes.push(rund(L, 0.045, THREE.Path)); return ext(s, d).translate(0, 0, h).applyMatrix4(M); };
    if (f.door) two('lack', ring([[0.545, 1.548], [-0.25, 1.548], [-0.19, 1.99], [0.535, 1.99]].map(at), [0.004, 0.004, 0.09, 0.05], 0.022, 0.02), 'paint'); two('rahmen', ring(grow(f.door ? 0.022 : 0.04), 0.06, f.door ? 0.03 : 0.018, 0.012));
    two('rahmen', ring(grow(0.045), 0.06, -0.012, 0.01)); two('dichtung', ring(grow(0.012), 0.055, 0.014, 0.03));   // Laibung vor den Schnittkanten
    const g = new THREE.ShapeGeometry(rund(grow(0.008), 0.045), 6).applyMatrix4(M); g.deleteAttribute('uv'); two('scheibe', g, 'glass');
    const c = new THREE.CatmullRomCurve3(rund(L, 0.045).getPoints(6).slice(0, -1).map((a) => V(a.x, a.y, f.door ? 0.031 : 0.019)), true, 'catmullrom', 0.2); two('dichtung', new THREE.TubeGeometry(c, 90, 0.007, 8, true).applyMatrix4(M));
    if (f === FEN[0]) two('lack', ext(rund([[1.93, 1.85], [1.69, 1.85], [1.67, 1.95], [1.9, 1.95]].map(at), 0.012), 0.016).translate(0, 0, 0.014).applyMatrix4(M), 'paint');   // Deckel auf dem alten Sehschlitz
    if (!f.door) for (const [i, t] of [[3, 0.3], [3, 0.7]]) { const a = grow(0.024)[i], e = grow(0.024)[2], p = V(a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t, 0.022).applyMatrix4(M); for (const s of [1, -1]) K.add('rahmen', box(0.05, 0.024, 0.024, 0.006, [4, 4, 4]).rotateY(Math.PI / 2), [s * p.x, p.y, p.z]); }
  }
  // Dach: runde Luke, wo sonst der Turm sitzt, dahinter zwei Klappen; Bügelantenne
  K.add('lack', cyl(0.47, 0.5, 0.035, 72), [0, 2.074, 0.1], [0, 0, 0], 'paint'); K.add('rahmen', torus(0.44, 0.008, 8, 72).rotateX(Math.PI / 2), [0, 2.093, 0.1]); K.add('lack', cyl(0.4, 0.425, 0.026, 72), [0, 2.103, 0.1], [0, 0, 0], 'paint'); K.add('rahmen', box(0.8, 0.012, 0.012, 0.004, [6, 4, 4]), [0, 2.115, 0.1]);
  for (const z of [-0.1, 0.3]) { K.add('rahmen', tube([[-0.09, 2.11, z], [-0.085, 2.145, z], [0.085, 2.145, z], [0.09, 2.11, z]], 0.009, 30, 10)); for (const x of [-0.27, 0.27]) K.add('rahmen', box(0.05, 0.03, 0.08, 0.008, [4, 4, 4]), [x, 2.115, z * 1.7 - 0.07]); }
  whip(K, [[-0.47, 2.08, 1.62], [-0.42, 2.42, 1.46], [-0.33, 2.7, 1.08], [-0.21, 2.82, 0.62], [-0.09, 2.73, 0.15], [0.02, 2.46, -0.26], [0.1, 2.06, -0.56]], 0.0048); K.add('schwarz', cyl(0.012, 0.018, 0.03, 20), [0.1, 2.06, -0.56]);
}
/* Tarnanstrich: jedes Dreieck der Lackflächen wird im Bild an seiner Stelle im Raum eingefärbt, Flecken laufen so über Kanten hinweg. */
async function tarn(env) {
  const hash = (x, y, z, s) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 53.3) * 43758.5453; return h - Math.floor(h); }, mix = (a, b, t) => a + (b - a) * t, sm = (t) => t * t * (3 - 2 * t);
  const noise = (x, y, z, s) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = sm(x - i), v = sm(y - j), w = sm(z - k), h = (a, b, c) => hash(i + a, j + b, k + c, s); return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), u), mix(h(0, 1, 0), h(1, 1, 0), u), v), mix(mix(h(0, 0, 1), h(1, 0, 1), u), mix(h(0, 1, 1), h(1, 1, 1), u), v), w); };
  const step = (a, b, v) => sm(Math.min(1, Math.max(0, (v - a) / (b - a)))), BRAUN = [245, 170, 152], SCHWARZ = [118, 113, 134], TUER = [226, 203, 204], farbe = (x, y, z) => { const wob = 0.16 * (noise(x * 3, y * 3, z * 3, 9) - 0.5), X = x * 1.3 + 7.3, Y = y * 0.95 + wob, Z = z * 2.15 + wob * 2 + 20.2, a = noise(X, Y, Z, 1) * 0.86 + noise(X * 2.3, Y * 2.3, Z * 2.3, 2) * 0.14, b = noise(X + 3.7, Y, Z + 0.5, 3) * 0.86 + noise(X * 2.3, Y * 2.3, Z * 2.3, 4) * 0.14, B = step(0.53, 0.545, a), S = step(0.555, 0.57, b); let c = [0, 1, 2].map((k) => mix(mix(255, BRAUN[k], B), SCHWARZ[k], S)); if (Math.abs(x) > 1.12 && y > 0.65 && y < 1.5 && z > -0.23 && z < 0.44) c = TUER; return c; };
  const by = new Map(); for (const g of env.body) if (/(body|deco)_shade$/.test(g.full)) { const t = g.mat.getBaseColorTexture(); if (t) by.set(t, [...(by.get(t) || []), g]); }
  for (const [t, G] of by) {
    const { data: d, info } = await env.sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height, lage = new Float32Array(W * H * 3), voll = new Uint8Array(W * H);
    for (const rand of [0, 3]) for (const g of G) for (let i = 0; i < g.I.length; i += 3) {
      const v = [g.I[i], g.I[i + 1], g.I[i + 2]], p = v.map((q) => [g.U[q * 2] * W, g.U[q * 2 + 1] * H]), D = (p[1][1] - p[2][1]) * (p[0][0] - p[2][0]) + (p[2][0] - p[1][0]) * (p[0][1] - p[2][1]); if (Math.abs(D) < 1e-6) continue; const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), len = [0, 1, 2].map((k) => { const a = p[(k + 1) % 3], b = p[(k + 2) % 3]; return Math.hypot(a[0] - b[0], a[1] - b[1]) * rand / Math.abs(D); });
      for (let y = Math.floor(Math.min(...ys)) - rand; y <= Math.max(...ys) + rand; y++) for (let x = Math.floor(Math.min(...xs)) - rand; x <= Math.max(...xs) + rand; x++) { const o = ((y % H) + H) % H * W + ((x % W) + W) % W; if (rand && voll[o]) continue; const X = x + 0.5, Y = y + 0.5, a = ((p[1][1] - p[2][1]) * (X - p[2][0]) + (p[2][0] - p[1][0]) * (Y - p[2][1])) / D, b = ((p[2][1] - p[0][1]) * (X - p[2][0]) + (p[0][0] - p[2][0]) * (Y - p[2][1])) / D, c = 1 - a - b; if (a < -len[0] || b < -len[1] || c < -len[2]) continue; voll[o] = 1; for (let k = 0; k < 3; k++) lage[o * 3 + k] = a * g.P[v[0] * 3 + k] + b * g.P[v[1] * 3 + k] + c * g.P[v[2] * 3 + k] - [0, env.ground, env.mid][k]; }
    }
    for (let o = 0; o < W * H; o++) { const i = o * 3, q = [lage[i], lage[i + 1], lage[i + 2]], zahl = Math.abs(q[0]) > 1.12 && q[1] > 1.26 && q[1] < 1.47 && q[2] > -0.17 && q[2] < 0.38, k = zahl ? 1 : Math.max(q[1] > 1.1 ? 0.55 : 0.35, Math.min(1, 2 - Math.hypot(d[i] - 100, d[i + 1] - 103, d[i + 2] - 85) / 44)), c = voll[o] ? farbe(...q) : [255, 255, 255]; for (let j = 0; j < 3; j++) d[i + j] = (d[i + j] + (255 - d[i + j]) * k) * c[j] / 255; }
    t.setImage(await env.sharp(d, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer()).setMimeType('image/png'); console.log('Tarnbild', W, H);
  }
}
async function brdm(K, env) {
  Object.assign(K.mats, {
    innen: ['plastic', '#eceddc'], wanne: ['plastic', '#b7bea4'], kasten: ['plastic', '#8f9880'], matte: ['plastic', '#2f3132'], tafel: ['plastic', '#a3ac92'], bakelit: [null, '#111113', 0, 0.36], stahl: [null, '#9a9d9f', 0.9, 0.42], schwarz: ['plastic', '#1a1b1c'],
    seat: ['leather', '#8f7650'], seat2: ['leather', '#2a2219'], seatbox: ['plastic', '#4a5247'], polster: ['leather', '#5b4128'], rot: [null, '#a31d16', 0.1, 0.36], gelb: [null, '#d9a21b', 0.1, 0.4], kupfer: [null, '#9a6a3c', 0.85, 0.4], oliv: ['plastic', '#5a6144'], holz: ['wood', '#8a6a42'], glas: [null, '#e8edf0', 0.1, 0.08], lack: [null, '#5d6646', 0.2, 0.6], rahmen: [null, '#2b2c27', 0.3, 0.6], dichtung: [null, '#141414', 0, 0.85], scheibe: [null, '#0b1012', 0.1, 0.05], schwarzblech: [null, '#1d1e1d', 0.3, 0.6], auspuff: [null, '#3a322b', 0.4, 0.7], antenne: [null, '#3a3b3a', 0.6, 0.5], licht: [null, '#b0140e', 0, 0.2], blink: [null, '#e08a1e', 0, 0.2]
  });
  twinned(env, (g) => /deco_shade$/.test(g.full), [0.7, 1.55, 2.0, 1.1, 2.02, 2.13]);   // das Modell hat nur links einen Spiegel
  aussen(K, env); await tarn(env); tighten(env);
  // Innenhaut: die Wanne gewendet, 7 mm nach innen; Boden, Radkästen und Wände je eigener Werkstoff. Die Laibungen der Frontscheiben bleiben weg (sie standen als helle Spitzen im Bild), ihren Rand deckt innen ein Rahmen
  const FN = [0, 0.785, 0.617], vorn = { P: [], Q: [], I: [] };
  for (const g of env.body) if (/body_shade$/.test(g.full)) { const out = {}; for (let i = 0; i < g.I.length; i += 3) {
    const t = [g.I[i], g.I[i + 2], g.I[i + 1]], c = [0, 1, 2].map((k) => t.reduce((a, v) => a + g.P[v * 3 + k], 0) / 3 - [0, env.ground, env.mid][k]), q = [0, 1, 2].map((k) => -t.reduce((a, v) => a + g.Q[v * 3 + k], 0) / 3), ax = Math.abs(c[0]); if (c[2] < -2.6 || c[2] > 3.1) continue;
    if (c[1] > 1.55 && c[1] < 2 && c[2] > 1.8 && c[2] < 2.4 && Math.abs(0.785 * (c[1] - 1.924) + 0.617 * (c[2] - 1.902)) < 0.09 && ax < 0.62) { const f = -(q[0] * FN[0] + q[1] * FN[1] + q[2] * FN[2]); if (f > 0.9) for (const v of t.slice().reverse()) { vorn.I.push(vorn.P.length / 3); for (let k = 0; k < 3; k++) { vorn.P.push(g.P[v * 3 + k]); vorn.Q.push(g.Q[v * 3 + k]); } } else if (f < 0.6) continue; }
    const m = q[1] > 0.75 && c[1] < 0.8 ? 'matte' : c[1] < 1.3 && ax < 1.13 && (c[1] < 0.95 || Math.abs(q[0]) < 0.9 || ax < 0.7) ? (q[1] > 0.6 ? 'kasten' : 'wanne') : 'innen', o = (out[m] ??= [[], []]);
    for (const v of t) { const n = [0, 1, 2].map((k) => -g.Q[v * 3 + k]); o[0].push(g.P[v * 3] + n[0] * 0.007, g.P[v * 3 + 1] - env.ground + n[1] * 0.007, g.P[v * 3 + 2] - env.mid + n[2] * 0.007); o[1].push(...n); } }
    for (const m in out) K.add(m, raw(out[m][0], out[m][0].map((_, i) => i).slice(0, out[m][0].length / 3), out[m][1])); }
  { const haut = skinOf({ ...env, body: [vorn] }, () => true), L = [0.275, -0.275].map((x) => opening({ c: V(x, 1.76, 2.11), A: V(...FN).normalize() }, haut));
    for (const p of L) { // in den oberen Ecken klafft das Blech: Ausreißer aus dem Rand nehmen und den Spalt innen schließen
      const d = p.list.map((e) => e.p.distanceTo(p.c)), n = d.length, weit = d.map((v, i) => { const w = Array.from({ length: 41 }, (_, k) => d[(i + k - 20 + n) % n]).sort((a, b) => a - b); return v > w[14] * 1.12; }), P = []; let zahl = 0;
      for (let i = 0; i < n; i++) if (weit[i] && !weit[(i + n - 1) % n]) { const a = p.list[(i + n - 1) % n].p, run = [a]; let k = i; while (weit[k % n] && k < i + n) run.push(p.list[k++ % n].p); run.push(p.list[k % n].p); for (let j = 1; j + 1 < run.length; j++) for (const q of [a, run[j + 1], run[j]]) P.push(q.x, q.y - FN[1] * 0.004, q.z - FN[2] * 0.004); zahl += run.length - 2; }
      K.add('innen', new THREE.BoxGeometry(0.075, 0.095, 0.003), [Math.sign(p.c.x) * 0.538, 1.967, 1.856], [-0.927, 0, 0]);   // Spalt zwischen Dachschräge und Seitenwand
      console.log('brdm Rand', p.c.x, n, 'Ausreißer', zahl); if (P.length) { const N = P.map((_, i) => -FN[i % 3]), I = P.slice(0, P.length / 3).map((_, i) => i); K.add('innen', raw(P, I, N)); K.add('innen', raw(P, I.map((_, i) => i - i % 3 + [0, 2, 1][i % 3]), N)); }
      p.list = p.list.filter((_, i) => !weit[i]); }
    for (const p of L) rahmenzug(K, { ...p, list: p.list.map((e) => ({ ...e, n: e.n.clone().negate() })) }, [[-0.014, -0.05], [-0.014, 0.014], [-0.008, 0.02], [0.024, 0.02], [0.03, 0.014], [0.03, -0.004]], 'schwarz'); }
  // Uhrentafel über die ganze Breite, darunter der Kabelkanal
  const knapp = (g) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const m = 0.83 - (0.57 * (P.getY(i) - 1.594) + 0.37 * (P.getZ(i) - 1.873)) / 0.73 - 0.022; if (Math.abs(P.getX(i)) > m) P.setX(i, Math.sign(P.getX(i)) * m); } return g; };   // bleibt innerhalb der schrägen Seitenwand
  K.add('tafel', knapp(sweep([[1.33, 2.36], [1.33, 2.16], [1.345, 2.153], [1.585, 2.26], [1.6, 2.272], [1.6, 2.29]], -0.66, 0.66, 24))); K.add('schwarz', knapp(box(1.32, 0.016, 0.02, 0.006, [12, 4, 4]).translate(0, 1.6, 2.268)));
  for (const x of [-0.64, -0.24, 0.03, 0.57, 0.64]) for (const y of [1.365, 1.57]) K.add('stahl', cyl(0.006, 0.006, 0.005, 12), tafel(x, y, 0.002), [Math.PI / 2 - Math.atan2(N[1], -N[2]), 0, 0]);
  for (const x of [X + 0.095, X - 0.095]) gauge(K, tafel(x, 1.5, 0.012), N, 0.056, 'stahl', 0.04);
  for (let i = 0; i < 4; i++) gauge(K, tafel(0.095 - i * 0.072, 1.515, 0.01), N, 0.027, 'stahl', 0.03);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...N));   // Achse aus der Tafel heraus
  for (let i = 0; i < 6; i++) { const x = 0.11 - i * 0.047; K.add('stahl', cyl(0.009, 0.01, 0.006, 20), tafel(x, 1.425, 0.003), q); K.add('stahl', cyl(0.0032, 0.0042, 0.026, 12), tafel(x, 1.425 + (i % 3 ? 0.006 : -0.006), 0.015), q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), i % 3 ? -0.4 : 0.4))); }
  for (const [x, m] of [[0.48, 'rot'], [0.525, 'gelb']]) { K.add('stahl', cyl(0.0125, 0.0125, 0.006, 24), tafel(x, 1.4, 0.003), q); K.add(m, ball(0.0095, 18), tafel(x, 1.4, 0.006)); }
  // Lenkrad: Kranz aus Bakelit, eine Speiche nach unten, lange Säule zum Lenkgetriebe
  const A = [0, 0.519, -0.855], C = [X, 1.385, 1.985], ab = (t, dx = 0, dy = 0) => [C[0] + dx, C[1] - A[1] * t + dy, C[2] - A[2] * t], lage = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...A));
  wheel(K, C, A, 0.19, { rim: 'bakelit', spokes: [[0.25, 0.024], [Math.PI - 0.25, 0.024], [Math.PI / 2, 0.026]], hub: 0.038, horn: 'black', metal: 'bakelit', drop: 0.04 });
  K.add('oliv', cyl(0.028, 0.032, 0.16, 36), ab(0.13), lage); K.add('stahl', cyl(0.018, 0.018, 0.62, 24), ab(0.42), lage); K.add('stahl', torus(0.032, 0.003, 8, 40), ab(0.19), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...A)));
  // Sitze: Fahrer und Kommandant auf Rohrgestell
  for (const s of [1, -1]) { seat(K, s * X, 0.46, 1.1, 1.4, { deep: 0.46, back: 0.5, lean: 12, thick: 0.13, ribs: 6 }); for (const d of [1, -1]) { K.add('schwarz', tube([[s * X + d * 0.13, 0.8, 1.72], [s * X + d * 0.15, 0.95, 1.7], [s * X + d * 0.17, 0.955, 1.43], [s * X + d * 0.215, 1.1, 1.35], [s * X + d * 0.205, 1.45, 1.28]], 0.012, 36, 10)); K.add('schwarz', tube([[s * X + d * 0.13, 0.8, 1.42], [s * X + d * 0.17, 0.955, 1.42]], 0.012, 8, 10)); } }
  // Mitteltunnel mit Schalthebel, Verteilergetriebe- und Seilwindenhebel; Pedale
  K.add('kasten', box(0.13, 0.3, 0.9, 0.03, [8, 8, 8]), [0, 0.93, 1.75]);
  for (const [x, z, h, m, lean] of [[0.01, 1.98, 0.36, 'bakelit', -0.05], [0.04, 1.8, 0.24, 'rot', 0.03], [-0.035, 1.8, 0.24, 'gelb', 0.03]]) { K.add('schwarz', cyl(0.018, 0.034, 0.05, 24), [x, 1.1, z]); K.add('stahl', tube([[x, 1.08, z], [x, 1.08 + h * 0.6, z + lean * 0.4], [x + 0.01, 1.08 + h, z + lean]], 0.0075, 20, 10)); K.add(m, ball(0.02, 20), [x + 0.01, 1.08 + h, z + lean]); }
  for (const [x, w] of [[0.41, 0.07], [0.3, 0.08], [0.18, 0.055]]) { K.add('matte', box(w, 0.09, 0.014, 0.005, [6, 6, 4]), [x, 1.0, 2.36], [-0.5, 0, 0]); K.add('stahl', tube([[x, 0.99, 2.37], [x, 0.93, 2.44], [x, 0.86, 2.46]], 0.009, 14, 10)); }
  // Funkgerät und Ablage vor dem Kommandanten
  const F = [-0.42, 1.24, 2.2]; K.add('oliv', box(0.36, 0.15, 0.2, 0.012, [8, 6, 6]), F); K.add('stahl', box(0.33, 0.12, 0.006, 0.003, [6, 6, 4]), [F[0], F[1], F[2] - 0.101]); for (const [x, y, r] of [[-0.12, 0.02, 0.022], [0.12, 0.02, 0.022], [-0.12, -0.036, 0.011], [-0.085, -0.036, 0.011], [0.085, -0.036, 0.011], [0.12, -0.036, 0.011]]) K.add('bakelit', cyl(r * 0.86, r, 0.022, 28), [F[0] + x, F[1] + y, F[2] - 0.113], [Math.PI / 2, 0, 0]);
  K.add('schwarz', tube([[-0.27, 1.2, 2.08], [-0.24, 1.08, 2.02], [-0.2, 1.1, 1.92], [-0.13, 1.13, 1.88]], 0.006, 40, 8));
  // Kopfpolster über den Scheiben, Haltegriffe, Leitungen an der Decke, Leuchte
  for (const d of [1, -1]) { K.add('polster', box(0.46, 0.055, 0.06, 0.024, [14, 8, 8]), [d * 0.29, 1.965, 1.745]); K.add('stahl', tube([[d * 0.6, 1.93, 1.72], [d * 0.6, 1.9, 1.7], [d * 0.62, 1.9, 1.5], [d * 0.62, 1.94, 1.48]], 0.0075, 24, 10)); K.add('kupfer', tube([[d * 0.1, 2.045, 1.8], [d * 0.1, 2.048, 1], [d * 0.1, 2.048, 0.7]], 0.006, 12, 8)); K.add('schwarz', tube([[d * 0.13, 2.045, 1.8], [d * 0.13, 2.048, 1], [d * 0.13, 2.048, 0.7]], 0.008, 12, 8)); }
  K.add('stahl', cyl(0.05, 0.055, 0.022, 32), [0, 2.044, 1.4]); K.add('glas', ball(0.042, 24).scale(1, 0.45, 1), [0, 2.032, 1.4]);
  // Kisten und Feldflasche hinten, Feuerlöscher
  for (const [x, z, m] of [[0.86, 0.2, 'oliv'], [-0.86, 0.2, 'oliv'], [-0.86, -0.25, 'holz']]) { K.add(m, box(0.3, 0.2, 0.42, 0.01, [6, 6, 6]), [x, 0.96, z]); for (const e of [-0.1, 0.1]) K.add('stahl', box(0.306, 0.206, 0.022, 0.004, [4, 4, 4]), [x, 0.96, z + e]); }
  const L = [-0.62, 1.42, 1.02]; K.add('rot', cyl(0.045, 0.045, 0.26, 32), L); K.add('rot', ball(0.045, 24), [L[0], L[1] + 0.13, L[2]]); K.add('schwarz', cyl(0.013, 0.013, 0.05, 16), [L[0], L[1] + 0.19, L[2]]); K.add('schwarz', box(0.018, 0.014, 0.1, 0.004, [4, 4, 4]), [L[0], L[1] + 0.22, L[2] + 0.02], [-0.25, 0, 0]);
  // Spiegel: außen Gläser vor die Gehäuse, innen einer am Steg zwischen den Scheiben
  for (const d of [1, -1]) mirror(K, [d * 0.9955, 1.857, 2.018], [-d * 0.1, 0, -0.995], 0.1, 0.235, null, 0.03);
  mirror(K, [0.0, 1.905, 1.83], [0.32, -0.14, -0.94], 0.17, 0.056, 'schwarz', 0.012); K.add('stahl', tube([[0, 1.93, 1.86], [0, 1.99, 1.9]], 0.006, 8, 10));
  // Lampengläser
  const linse = (m, r, x, y, z, s, role) => K.add(m, new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(s * Math.PI / 2).scale(1, 1, 0.3), [x, y, z], [0, 0, 0], role);
  for (const d of [1, -1]) { linse('glas', 0.068, d * 0.837, 1.541, 2.826, 1, 'lamp'); linse('glas', 0.064, d * 0.598, 1.579, 2.83, 1, 'lamp'); linse('blink', 0.04, d * 0.994, 1.487, 2.797, 1, 'orange'); linse('licht', 0.05, d * 0.964, 1.621, -2.54, -1, 'tail'); }
}
const KITS = { brdm };
export async function build(name, env) { const K = new Kit(name); await KITS[name](K, env); return K.out(env); }
