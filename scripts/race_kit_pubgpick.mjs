// PUBG Pickup (Blazer K5): zwei Aufgaben in einer Datei.
// 1. node scripts/race_kit_pubgpick.mjs <glb-ordner>: setzt den Innenraum des Suburban (44bdb831…, gleiche Kabine) in den Blazer (41952423…) und schreibt
//    <glb-ordner>/pubgpick.glb; damit baut build_race_cars.mjs wie mit jedem anderen Modell. RACE_NPM wie dort.
// 2. build(): Zusatzteile (cars.json: kit = diese Datei, parts = "pubgpick"). Maße in Autoachsen (+x links, +z vorn, Boden 0, z = 0 zwischen den Achsen).
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import * as B from './race_bus_parts.mjs';
import { split } from './race_kit_split.mjs';
import { replace } from './race_kit_wheels.mjs';
import { parts, clip, put } from './race_kit_paint.mjs';
import { RAD, mudWheel, mudDrum, axle, lifted, onto, tighten, whip } from './race_kit_stollen.mjs';

const CAR = { file: '419524234c7043679abbb9bf6eb0f869', len: 4.69, turn: 0 }, GIVE = { file: '44bdb8317f0840b3bc858e606f86db6b', len: 5.56, turn: 180 };
const SHIFT = [0, -0.012, -0.51], BENCH = [0, 0.004, 0.73]; // Spender → Blazer: vordere Kabine, Rückbank (dritte Reihe des Suburban)

const TINT = [0.62, 0.47, 0.32]; // graue Bezüge des Spenders in getragenes Braun

async function merge(dir) {
  const req = createRequire((process.env.RACE_NPM || process.cwd()) + '/x.js'), load = (n) => import(pathToFileURL(req.resolve(n)).href);
  const { NodeIO } = await load('@gltf-transform/core'), { ALL_EXTENSIONS } = await load('@gltf-transform/extensions'), io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  // Modell lesen, drehen, auf Länge bringen, einmitten; Inseln über gleiche Punkte
  const read = async ({ file, len, turn }) => {
    const doc = await io.read(`${dir}/${file}.glb`), a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), rot = (v) => [v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s], G = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const n of doc.getRoot().listNodes()) for (const p of n.getMesh()?.listPrimitives() || []) {
      const M = n.getWorldMatrix(), A = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), T = p.getAttribute('TEXCOORD_0'), P = [], Q = [], U = [], e = [];
      for (let i = 0; i < A.getCount(); i++) {
        A.getElement(i, e); const w = rot([0, 1, 2].map((k) => M[k] * e[0] + M[4 + k] * e[1] + M[8 + k] * e[2] + M[12 + k])); P.push(w); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], w[k]); hi[k] = Math.max(hi[k], w[k]); }
        if (N) { N.getElement(i, e); const v = rot([0, 1, 2].map((k) => M[k] * e[0] + M[4 + k] * e[1] + M[8 + k] * e[2])), l = Math.hypot(...v) || 1; Q.push(v.map((x) => x / l)); } if (T) { T.getElement(i, e); U.push([e[0], e[1]]); }
      }
      const I = p.getIndices() ? [...p.getIndices().getArray()] : P.map((_, i) => i), t = []; for (let i = 0; i < I.length; i += 3) t.push([I[i], I[i + 1], I[i + 2]]);
      G.push({ name: n.getName(), mat: p.getMaterial(), P, Q, U, t });
    }
    const k = len / (hi[2] - lo[2]), o = [-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2];
    for (const g of G) {
      g.P = g.P.map((v) => v.map((x, j) => (x + o[j]) * k)); const id = new Map(), up = [], find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, key = g.P.map((v) => { const s = v.map((x) => Math.round(x * 5000)).join(); if (!id.has(s)) { id.set(s, up.length); up.push(up.length); } return id.get(s); });
      for (const [a, b, d] of g.t) { up[find(key[a])] = find(key[b]); up[find(key[b])] = find(key[d]); }
      const box = new Map(); g.isl = g.t.map((f) => { const r = find(key[f[0]]); if (!box.has(r)) box.set(r, { n: 0, lo: [9, 9, 9], hi: [-9, -9, -9] }); const b = box.get(r); b.n++; for (const i of f) for (let j = 0; j < 3; j++) { b.lo[j] = Math.min(b.lo[j], g.P[i][j]); b.hi[j] = Math.max(b.hi[j], g.P[i][j]); } return b; });
      g.mid = g.t.map((f) => [0, 1, 2].map((j) => (g.P[f[0]][j] + g.P[f[1]][j] + g.P[f[2]][j]) / 3));
    }
    return { doc, G };
  };
  const car = await read(CAR), give = await read(GIVE), out = car.doc, buf = out.getRoot().listBuffers()[0], scene = out.getRoot().listScenes()[0];
  // Blazer: Armaturenbrett, Lenkrad, Sitze, Boden und Türtafeln der vorderen Kabine sowie die Rückbank weglassen
  const gone = (g, i) => { if (!/^Details$/.test(g.mat.getName())) return false; const [x, y, z] = g.mid[i], X = Math.abs(x), b = g.isl[i]; if (b.n === 60 && b.lo[1] > 1.1 && b.hi[1] < 1.4 || b.n === 34 && b.lo[2] > 2.2) return true; // Hebel am Lenkrad, Markenzeichen im Grill
    if (X < 0.7 && y > 0.86 && y < 1.5 && z > -1.29 && z < -0.45) return true; if (z < -0.45 || z > 0.8) return false; return y > 0.6 && (X < 0.76 && y < (z < 0.47 ? 1.66 : 1.4) || X < 0.88 && y < 1.3 && z < 0.56 || X < 0.83 && y < 1.41 && z > 0.55 && z < 0.7); };
  // Spender: Teile der vorderen Kabine (kleine Inseln ganz, große Schalen je Dreieck), ohne Originalnadeln, Dachhimmel, Außenteile
  const door = (x) => { const k = Math.min(1, Math.max(0, (Math.abs(x) - 0.775) / 0.05)); return k * k * (3 - 2 * k); };
  const take = (g, i) => {
    const m = g.mat.getName(), b = g.isl[i], [x, y, z] = g.mid[i], X = Math.abs(x), c = b.lo.map((v, k) => (v + b.hi[k]) / 2);
    if (!/inside1|interior1|gauges1|csteer1|gmc89steer1|panels1|14ref001chrome1|Mudflaps|4ref003blackdull|cpanels1|4ref004chrome1/.test(m)) return 0;
    if (/inside1/.test(m) && (b.n === 856 || b.n === 754) && b.hi[2] < -1.2) return 2;
    if (/inside1/.test(m) && b.n < 70 && Math.abs(c[0]) > 0.77) return 0; // Gurte
    if (/gauges1/.test(m) && (b.n === 13 || b.n === 40)) return 0;
    if (/4ref004chrome1/.test(m)) return b.n < 400 && b.hi[0] < 0.862 && b.lo[0] > -0.862 && b.lo[1] > 1.0 && b.hi[1] < 1.4 && b.lo[2] > 0.12 && b.hi[2] < 1.15 ? 1 : 0;
    if (/4ref003blackdull|Mudflaps/.test(m)) return b.hi[0] < 0.87 && b.lo[0] > -0.87 && b.lo[1] > 0.6 && b.hi[1] < 1.36 && b.lo[2] > 0.1 && b.hi[2] < 1.3 ? 1 : 0;
    if (b.n > 1500 && !/csteer/.test(m)) return z > 0.13 && z < 1.5 && y > 0.6 && y < 1.43 && X < 0.9 ? 1 : 0;
    return c[2] > 0.02 && c[2] < 1.48 && b.lo[1] < 1.42 && c[1] < 1.5 ? 1 : 0;
  };
  const put = (name, g, keep, f, mat) => { if (!keep.length) return; const id = new Map(), P = [], N = [], U = [], I = []; for (const i of keep) for (const v of g.t[i]) { if (!id.has(v)) { id.set(v, id.size); P.push(...f(g.P[v])); N.push(...(g.Q[v] || [0, 1, 0])); U.push(...(g.U[v] || [0, 0])); } I.push(id.get(v)); }
    const acc = (t, a) => out.createAccessor().setType(t).setArray(a).setBuffer(buf), pr = out.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', new Uint32Array(I))).setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(N))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(U))); scene.addChild(out.createNode(name).setMesh(out.createMesh(name).addPrimitive(pr))); return keep.length; };
  for (const n of out.getRoot().listNodes()) n.dispose();
  for (const g of car.G) put('K5_' + g.name.replace(/^LOD0_/, ''), g, g.t.map((_, i) => i).filter((i) => !gone(g, i)), (v) => v, g.mat);
  const mats = new Map(), mat = (m) => { if (mats.has(m)) return mats.get(m); const t = m.getBaseColorTexture(), i = m.getBaseColorTextureInfo(), n = out.createMaterial(m.getName().replace(/1Mtl$/, '').replace(/^.*(gmc89|sub89|chrome|blackdull)/, 'sub_$1')).setAlphaMode('OPAQUE').setDoubleSided(true).setBaseColorFactor(/inside1|interior1/.test(m.getName()) ? [...TINT, 1] : [...m.getBaseColorFactor().slice(0, 3), 1]).setMetallicFactor(/chrome/.test(m.getName()) ? 0.9 : 0).setRoughnessFactor(/chrome/.test(m.getName()) ? 0.3 : 0.75); if (t) { n.setBaseColorTexture(out.createTexture(n.getName()).setImage(t.getImage()).setMimeType(t.getMimeType())); n.getBaseColorTextureInfo().setWrapS(i.getWrapS()).setWrapT(i.getWrapT()); } mats.set(m, n); return n; };
  for (const g of give.G) { const T = g.t.map((_, i) => take(g, i)), all = (k) => T.flatMap((v, i) => v === k ? [i] : []), nm = 'Sub_' + (/csteer/.test(g.mat.getName()) ? 'wheel' : g.name);
    const a = put(nm, g, all(1), (v) => { const z = v[2] + (v[2] - 1.133) * 0.15 * door(v[0]) * (v[2] < 1.133 ? 1 : 0); return [v[0] + SHIFT[0], v[1] + SHIFT[1], z + SHIFT[2]]; }, mat(g.mat)), b = put(nm + '_bench', g, all(2), (v) => v.map((x, k) => x + BENCH[k]), mat(g.mat)); if (a || b) console.log(nm, g.mat.getName(), a || 0, b || 0); }
  const { prune } = await load('@gltf-transform/functions'); await out.transform(prune()); await io.write(`${dir}/pubgpick.glb`, out); console.log('geschrieben: pubgpick.glb');
}

/* Umbau zum Pickup aus dem Spiel. Alle Maße in den Autoachsen VOR dem Höherlegen, LIFT hebt sie an (größere Räder um 1,15, Achsen 8 cm tiefer).
 * Fällt weg: Chromgrill, eckige Lampen, Chromstoßstange, Zierleisten in Chrom, Schiebefenster hinten, alte Achsen, große Spiegel. */
export const LIFT = 0.1416;
const at = (g, x) => new RegExp(x).test(g.full), within = (s, b) => [0, 1, 2].every((k) => s.lo[k] >= b[k] - 0.004 && s.hi[k] <= b[k + 3] + 0.004), sym = (s, b) => within({ lo: [Math.min(Math.abs(s.lo[0]), Math.abs(s.hi[0])), s.lo[1], s.lo[2]], hi: [Math.max(Math.abs(s.lo[0]), Math.abs(s.hi[0])), s.hi[1], s.hi[2]] }, b);
function pubgpick(K0, env0) {
  Object.assign(K0.mats, RAD, { lack: [null, '#ffffff', 0.35, 0.38], creme: [null, '#776c5e', 0.05, 0.55], rohr: [null, '#141516', 0.35, 0.42], schwarz: [null, '#18191a', 0.1, 0.7], gitter: [null, '#2b2c2c', 0.25, 0.62], tiefe: [null, '#060607', 0, 0.95], dicht: [null, '#121213', 0, 0.8], chrom: [null, '#a9adae', 0.9, 0.34], bernst: [null, '#8f4f10', 0, 0.4], glas: [null, '#c9cfd2', 0.1, 0.1], reflex: [null, '#54585c', 0.8, 0.4], klar: [null, '#dfe6ea', 0, 0.05] });
  const { box, ball, tube, cyl, torus, mirror } = B, K = lifted(K0, LIFT), env = { ...env0, ground: env0.ground + LIFT }, skin = onto(env, (g) => at(g, 'CarPaint$')), Q = Math.PI / 2;
  // vordere untere Ecke des Radlaufs 4 cm nach vorn ziehen: Platz für den größeren Reifen beim Einschlagen
  for (const g of env0.body) for (let i = 0; i < g.P.length; i += 3) { const y = g.P[i + 1] - env0.ground, z = g.P[i + 2] - env0.mid, k = (v) => Math.min(1, Math.max(0, v)); if (Math.abs(g.P[i]) > 0.7 && z > 1.7 && z < 1.98) g.P[i + 2] += 0.04 * k((1.98 - z) / 0.18) * k((0.92 - y) / 0.15); }
  // Vorhandenes zerlegen
  split(K, env, (g) => at(g, 'phong8$|Det_2$|Lightg_Glass$') && !at(g, 'heck'), (s) => (s.c[2] > 1.8 ? false : null));
  split(K, env, (g) => at(g, 'material$'), (s) => (s.c[1] < 0.66 ? false : null));
  split(K, env, (g) => at(g, 'windows$'), (s) => (sym(s, [0.7, 1.4, -2, 0.95, 1.85, -0.55]) ? false : null));
  const DIV = [[2, -1.255, [-0.96, 1.4, -1.6, 0.96, 1.85, -0.8]], [2, -1.02, [-0.96, 1.4, -1.6, 0.96, 1.85, -0.8]], [1, 1.468, [-0.96, 1.4, -1.6, 0.96, 1.85, -0.8]], [1, 1.782, [-0.96, 1.4, -1.6, 0.96, 1.85, -0.8]]];
  split(K, env, (g) => at(g, 'CarPaint_2$'), (s) => (sym(s, [0.76, 1.42, -2, 0.94, 1.84, -0.57]) ? (s.c[2] > -1.255 && s.c[2] < -1.02 && s.c[1] > 1.468 && s.c[1] < 1.782 ? false : 'creme') : s.lo[1] > 1.3 && s.c[2] > -0.36 ? 'lack|paint' : 'creme'), [...DIV, [2, -0.36, [-1, 1.3, -0.9, 1, 2, 0.4]], ...Array.from({ length: 40 }, (_, i) => [2, -2.15 + i * 0.1035, [-1.1, 0.7, -2.4, 1.1, 1.12, 2]]), ...[0.8, 0.88, 0.96, 1.03].map((y) => [1, y, [-1.1, 0.7, -2.4, 1.1, 1.12, 2]])])   // fein geteilt, sonst zieht die Verschattung Schlieren vom Radlauf in die Fläche
 ;
  split(K, env, (g) => at(g, 'CarPaint$'), (s) => (s.c[2] > 1.955 && s.c[1] < 0.792 ? 'schwarz' : null), [[1, 0.792, [-1.1, 0.4, 1.8, 1.1, 1.1, 2.2]], [2, 1.955, [-1.1, 0.4, 1.7, 1.1, 0.792, 2.2]]]);
  split(K, env, (g) => at(g, 'Details(\\|.*)?$'), (s) => {
    const [x, y, z] = s.c, X = Math.abs(x), w = s.hi.map((v, k) => v - s.lo[k]);
    if (z > 1.9 && y > 0.735 && y < 1.2 && X < 0.93 && s.hi[2] > 2) return false;                         // Grill und Lampenrahmen
    if (sym(s, [0, 0.5, 1.95, 1.05, 0.76, 2.23]) && s.lo[2] > 1.95 || s.lo[2] > 2.1 && s.hi[1] < 0.8) return false;   // Stoßstange
    if (sym(s, [0.96, 0.78, 1.8, 0.99, 1.0, 1.87])) return false;                                             // Blinker im Kotflügel
    if (sym(s, [0.99, 1.24, 0.22, 1.2, 1.55, 0.34])) return false;                                            // Spiegelgehäuse
    if (s.hi[1] < 0.54 && (w[0] > 0.4 || w[2] < 0.12) && z > -1.6 || s.hi[1] < 0.54 && s.lo[1] > 0.35 && w[2] > 0.9 && w[0] < 0.12 || sym(s, [0.49, 0.33, -1.99, 0.6, 0.66, -0.68])) return false;   // Achsen und Federn
    if (sym(s, [0, 0.57, -2.48, 1.07, 0.79, -2.24]) && w[0] > 1.5) return 'schwarz';                           // Stoßstange hinten
    if (sym(s, [0.92, 1.43, -0.76, 0.96, 1.49, -0.69]) || sym(s, [0.79, 1.77, -0.76, 0.83, 1.83, -0.69])) return false;   // Riegel der Schiebefenster
    if (sym(s, [0.75, 1.39, -2.02, 0.95, 1.86, -0.55])) return 'dicht';
    if (w[2] > 3 && X > 0.86) return X > 0.958 || Math.abs(s.n[0]) > 0.75 && X > 0.95 ? 'creme' : 'schwarz';                                                                // Zierleisten am hellen Band
    if (X > 0.74 && X < 0.97 && y > 1.468 && y < 1.782 && z > -1.255 && z < -1.02) return false;                // Steg der Schiebefenster von innen
    return null;
  }, DIV);
  // Helles Band wie im Spiel: endet über dem Schweller, um die Radläufe bleibt ein Streifen in Lackfarbe
  { const all = parts(K0, 'creme|part'), low = (t) => t.p.every((p) => p[1] < 1.32), bogen = (z) => (y, zz) => (Math.abs((zz - z) / 0.56) ** 5 + Math.abs(Math.max(0, y - 0.5) / 0.665) ** 5) ** 0.2 - 1, [v, h] = [bogen(1.356), bogen(-1.356)], [band, rest] = clip(all.filter(low), (x, y, z) => Math.min((y - 0.925) * 1.6, v(y, z), h(y, z))); put(K0, 'creme', [...all.filter((t) => !low(t)), ...band]); put(K0, 'lack', rest, 'paint'); }
  // Scheibenrahmen und Dreiecksfenster außen: dunkles Gummi statt Beige
  const out = (s) => s.n[0] * Math.sign(s.c[0]) > 0.35 && Math.abs(s.c[0]) > 0.7;
  split(K, env, (g) => at(g, 'Details\\|holm$'), (s) => (s.c[2] > 0.02 && s.n[2] > 0.3 && s.n[1] > 0 || out(s) && s.c[2] > -0.45 ? 'dicht' : null));

  tighten(env);
  // Front: dunkles Streckgitter über die ganze Breite, erhabenes Mittelfeld mit Rippen, zwei Blinker, runde schwarze Lampen
  const Z = 2.052, y0 = 0.792, y1 = 1.122, hx = 0.9, fr = (w, h, d, x, y, z, r = 0.006) => K.add('gitter', box(w, h, d, r, [6, 6, 4]), [x, y, z]);
  K.add('tiefe', box(1.84, y1 - y0 + 0.02, 0.05, 0.004, [4, 4, 4]), [0, (y0 + y1) / 2, Z - 0.04]);
  { const P = [], d = 0.023, h = y1 - y0, add = (a, b) => { const n = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...n), u = n.map((v) => v / l * 0.0026); P.push([[a[0] - u[0], a[1] - u[1]], [a[0] + u[0], a[1] + u[1]], [b[0] + u[0], b[1] + u[1]], [b[0] - u[0], b[1] - u[1]]]); };
    for (let t = -hx - h; t < hx; t += d) for (const s of [1, -1]) { let a = [t, 0], b = [t + h * 1.0, h]; if (a[0] < -hx) a = [-hx, -hx - t]; if (b[0] > hx) b = [hx, hx - t]; if (b[0] - a[0] < 0.004) continue; add([s * a[0], y0 + a[1]], [s * b[0], y0 + b[1]]); }
    const V3 = [], N = [], I = []; for (const q of P) { const k = V3.length / 3, a = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]); for (const [x, y] of q) { V3.push(x, y, Z - 0.004); N.push(0, 0, 1); } I.push(...(a > 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2])); } K.add('gitter', B.raw(V3, I, N)); }
  fr(1.86, 0.02, 0.04, 0, y1, Z - 0.008); fr(1.86, 0.02, 0.04, 0, y0, Z - 0.008); for (const s of [1, -1]) fr(0.024, y1 - y0, 0.04, s * (hx + 0.016), (y0 + y1) / 2, Z - 0.008);
  const mx = 0.585, m0 = y0 + 0.034, m1 = y1 - 0.034; fr(mx * 2, 0.016, 0.034, 0, m1, Z + 0.012); fr(mx * 2, 0.016, 0.034, 0, m0, Z + 0.012); for (const s of [1, -1]) fr(0.016, m1 - m0, 0.034, s * mx, (m0 + m1) / 2, Z + 0.012);
  for (let i = 1; i < 5; i++) fr(mx * 2 - 0.02, 0.012, 0.022, 0, m0 + (m1 - m0) * i / 5, Z + 0.006, 0.004); K.add('schwarz', box(mx * 2 - 0.03, m1 - m0 - 0.02, 0.008, 0.003, [4, 4, 4]), [0, (m0 + m1) / 2, Z - 0.006]);
  for (const s of [1, -1]) { K.add('schwarz', box(0.15, 0.066, 0.02, 0.006, [6, 6, 4]), [s * 0.475, 1.01, Z + 0.018]); K.add('bernst', box(0.132, 0.05, 0.02, 0.006, [6, 6, 4]), [s * 0.475, 1.01, Z + 0.024]);
    const L = [s * 0.755, 0.958, Z + 0.006]; K.add('schwarz', cyl(0.122, 0.132, 0.03, 48).rotateX(Q), L); K.add('chrom', torus(0.103, 0.0055, 10, 56), [L[0], L[1], L[2] + 0.018]); K.add('tiefe', cyl(0.101, 0.101, 0.006, 48).rotateX(Q), [L[0], L[1], L[2] + 0.014]);
    for (let i = 0; i < 3; i++) K.add('reflex', box(0.19, 0.0045, 0.006, 0.002, [4, 4, 4]), [L[0], L[1], L[2] + 0.021], [0, 0, i * Math.PI / 3 + 0.26]); K.add('reflex', torus(0.058, 0.003, 8, 40), [L[0], L[1], L[2] + 0.02]); K.add('chrom', ball(0.024, 24).scale(1, 1, 0.5), [L[0], L[1], L[2] + 0.021]); }
  // Rammbügel: zwei flache Holme, Querrohr oben, Doppelrohr als Stoßstange; dunkler Querträger darunter
  const path = (m, p, r, n = 40) => { K.add(m, tube(p, r, n, 18)); for (const e of [p[0], p[p.length - 1]]) K.add(m, ball(r, 18), e); }, F = 2.265;
  for (const s of [1, -1]) {
    const prof = [], y = (t) => t; void y; const pts = [[0.36, F - 0.2], [0.44, F - 0.09], [0.55, F - 0.012], [0.66, F], [1.12, F - 0.012], [1.2, F - 0.022], [1.235, F - 0.045]], d = 0.052; for (const [a, b] of pts) prof.push([a, b + d]); for (const [a, b] of [...pts].reverse()) prof.push([a - (a < 0.5 ? 0.012 : 0), b - d]); prof.push(prof[0]);
    K.add('rohr', B.sweep(prof, s * 0.425 - 0.027, s * 0.425 + 0.027, 1, () => 0, 40)); const edge = [...pts.map(([a, b]) => [s * 0.425, a, b + d])]; for (const o of [-0.024, 0.024]) K.add('rohr', tube(edge.map(([a, b, c]) => [a + o, b, c - 0.004]), 0.007, 40, 10));
    K.add('rohr', box(0.05, 0.1, 0.42, 0.01, [4, 4, 4]), [s * 0.425, 0.43, 1.96]); for (const h of [0.66, 0.77]) for (const o of [-1, 1]) K.add('mutter', cyl(0.011, 0.011, 0.012, 6).rotateZ(Q), [s * 0.425 + o * 0.021, h - 0.04, F - 0.02]);
  }
  path('rohr', [[-0.42, 1.128, F + 0.004], [0, 1.128, F + 0.004], [0.42, 1.128, F + 0.004]], 0.024, 8);
  for (const y of [0.775, 0.665]) path('rohr', [[-1.02, y, F - 0.1], [-0.9, y, F - 0.05], [-0.7, y, F - 0.014], [-0.4, y, F], [0.4, y, F], [0.7, y, F - 0.014], [0.9, y, F - 0.05], [1.02, y, F - 0.1]], 0.037, 60);
  for (const s of [1, -1]) K.add('rohr', box(0.05, 0.13, 0.05, 0.008, [4, 4, 4]), [s * 0.8, 0.72, F - 0.075]);
  K.add('schwarz', box(1.5, 0.17, 0.1, 0.025, [10, 8, 8]), [0, 0.63, 2.03]); K.add('schwarz', box(0.62, 0.012, 0.36, 0.005, [6, 4, 6]), [0, 0.48, 1.95], [-0.42, 0, 0]);
  for (const s of [1, -1]) { K.add('rohr', torus(0.032, 0.009, 10, 28), [s * 0.6, 0.55, 2.09], [0, Q, 0]); K.add('schwarz', box(0.07, 0.11, 3.9, 0.012, [6, 6, 6]), [s * 0.43, 0.505, -0.1]); }
  // Blinker im hellen Band, Rückstrahler hinten
  for (const s of [1, -1]) { K.add('schwarz', box(0.018, 0.076, 0.142, 0.006, [4, 6, 6]), [s * 0.978, 0.944, 1.775]); K.add('bernst', box(0.018, 0.06, 0.126, 0.006, [4, 6, 6]), [s * 0.984, 0.944, 1.775]); K.add('schwarz', box(0.016, 0.15, 0.058, 0.006, [4, 6, 6]), [s * 0.996, 1.0, -2.12]); K.add('bernst', box(0.016, 0.136, 0.044, 0.006, [4, 6, 6]), [s * 1.002, 1.0, -2.12]); }
  // Lüftungsgitter vor der Scheibe, Antenne
  { const zz = 0.86, tilt = (skin(0.1, zz + 0.05) - skin(0.1, zz - 0.05)) / 0.1, a = -Math.atan(tilt), yy = (x) => skin(x, zz) + 0.004; for (const s of [1, -1]) { K.add('tiefe', box(0.44, 0.006, 0.09, 0.003, [8, 4, 4], (v) => { v.y += yy(s * 0.26 + v.x) - yy(s * 0.26); }), [s * 0.26, yy(s * 0.26), zz], [a, 0, 0]); for (let i = 0; i < 26; i++) { const x = s * (0.05 + i * 0.0165); K.add('gitter', box(0.005, 0.007, 0.086, 0.002, [4, 4, 4]), [x, yy(x) + 0.003, zz], [a, 0, 0]); } } }
  { const x = 0.905, z = 0.66, y = skin(x, z); whip(K, [[x, y, z], [x - 0.004, y + 0.4, z - 0.008], [x - 0.012, y + 0.86, z - 0.03]]); }
  // Innenspiegel: Gehäuse mit Rand um das Glas, Arm zum Fuß an der Scheibe
  mirror(K, [0, 1.8755 - LIFT, 0.277], [0.206, 0, -0.979], 0.286, 0.06, 'dicht', 0.02, 0.028); K.add('dicht', tube([[0, 1.885 - LIFT, 0.298], [0, 1.9 - LIFT, 0.33], [0, 1.916 - LIFT, 0.375]], 0.008, 14, 12)); K.add('dicht', ball(0.013, 20), [0, 1.885 - LIFT, 0.303]);
  // Spiegel: schmales Gehäuse mit runden Kanten am alten Halter
  for (const s of [1, -1]) { const n = [-s * 0.3, 0, -0.954], c = [s * 1.082, 1.4, 0.262]; mirror(K, c, n, 0.165, 0.262, null, 0.022); const M = Math.atan2(n[0], n[2]); K.add('chrom', box(0.185, 0.284, 0.05, 0.022, [10, 10, 8]), [c[0] - n[0] * 0.0285, c[1], c[2] - n[2] * 0.0285], [0, M, 0]); K.add('dicht', box(0.178, 0.276, 0.01, 0.0045, [8, 8, 4]), [c[0] - n[0] * 0.0062, c[1], c[2] - n[2] * 0.0062], [0, M, 0]); }
  // Fahrwerk: Starrachsen mit Blattfedern, Verteilergetriebe, Gelenkwellen
  const ay = 0.411 - 0.08; axle(K, { y: ay, z: 1.356, x: 0.74, diff: -0.2, spring: 0.43, frame: 0.47, top: 0.78, steer: 0.17, len: 0.55 }); axle(K, { y: ay, z: -1.356, x: 0.74, diff: 0, spring: 0.43, frame: 0.47, top: 0.76, len: 0.62 });
  K.add('achse', box(0.36, 0.2, 0.5, 0.04, [8, 8, 8]), [-0.06, 0.52, 0.05]); K.add('achse', tube([[-0.2, 0.46, 0.25], [-0.2, 0.41, 0.75], [-0.2, ay + 0.02, 1.22]], 0.03, 10, 20)); K.add('achse', tube([[0, 0.47, -0.2], [0, 0.41, -0.7], [0, ay + 0.02, -1.22]], 0.036, 10, 20));
  // Räder: grober Stollenreifen auf bronzebrauner Stahlfelge
  for (const k of ['FL', 'FR', 'RL', 'RR']) replace(env0, k, (R, H, p) => { for (const q of [R, H]) Object.assign(q.mats, RAD, { felge: [null, '#33271d', 0.45, 0.6] }); const o = { R: env0.wheels[k].r, rim: 0.268, w: 0.325, n: 26, dish: 0.075, holes: 8, nuts: 6, hub: 0.07, cap: 0.05 }; mudWheel(R, p.x, p.y, p.z, p.side, o); mudDrum(H, p.x, p.y, p.z, p.side, o); });
}
const KITS = { pubgpick };
export function build(name, env) { const K = new B.Kit(name); KITS[name](K, env); return K.out(env); }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await merge(process.argv[2]);
