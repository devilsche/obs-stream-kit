// PUBG Pickup (Blazer K5): zwei Aufgaben in einer Datei.
// 1. node scripts/race_kit_pubgpick.mjs <glb-ordner>: setzt den Innenraum des Suburban (44bdb831…, gleiche Kabine) in den Blazer (41952423…) und schreibt
//    <glb-ordner>/pubgpick.glb; damit baut build_race_cars.mjs wie mit jedem anderen Modell. RACE_NPM wie dort.
// 2. build(): Zusatzteile (cars.json: kit = diese Datei, parts = "pubgpick"). Maße in Autoachsen (+x links, +z vorn, Boden 0, z = 0 zwischen den Achsen).
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import * as B from './race_bus_parts.mjs';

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

// Frontbügel vor dem Grill mit Schutzstreben an den Scheinwerfern
function pubgpick(K) {
  Object.assign(K.mats, { rohr: [null, '#17181a', 0.35, 0.48], gummi: [null, '#0c0c0d', 0, 0.85] });
  const { box, ball, tube } = B, path = (p, r, n = 40) => { K.add('rohr', tube(p, r, n, 10)); for (const e of [p[0], p[p.length - 1]]) K.add('rohr', ball(r, 10), e); }, Z = 2.315;
  for (const s of [1, -1]) { path([[s * 0.42, 0.56, 2.1], [s * 0.42, 0.57, Z - 0.03], [s * 0.42, 0.62, Z], [s * 0.42, 1.08, Z - 0.02], [s * 0.4, 1.17, Z - 0.03], [s * 0.34, 1.2, Z - 0.035], [0, 1.2, Z - 0.035]], 0.027); K.add('gummi', box(0.03, 0.4, 0.014, 0.006, [4, 4, 4]), [s * 0.42, 0.86, Z + 0.025]);
    path([[s * 0.42, 1.09, Z - 0.02], [s * 0.7, 1.09, Z - 0.05], [s * 0.86, 1.07, Z - 0.09], [s * 0.905, 1.0, Z - 0.11], [s * 0.905, 0.86, Z - 0.1], [s * 0.86, 0.78, Z - 0.07], [s * 0.7, 0.765, Z - 0.03], [s * 0.42, 0.765, Z]], 0.019, 60); }
  for (const y of [0.765, 0.98]) path([[0.42, y, Z], [0, y, Z + 0.004], [-0.42, y, Z]], 0.019);
}
const KITS = { pubgpick };
export function build(name, env) { const K = new B.Kit(name); KITS[name](K, env); return K.out(env); }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await merge(process.argv[2]);
