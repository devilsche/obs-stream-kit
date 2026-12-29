/* Race – hängt alles am Auto? Sucht Teile, die frei in der Luft schweben (Flügel ohne Stützen, abstehende Spiegel, Lampen, Auspuff):
 *   RACE_NPM=<Ordner mit node_modules> node scripts/check_race_attach.mjs [data/race] [Auto …] [--all]
 * Jedes zusammenhängende Teil (Ecken an gleicher Stelle) muss über höchstens GAP Luft mit der Karosserie verbunden sein, direkt oder über andere Teile.
 * Gruppen loser Teile werden mit Größe, Lage (x links, y hoch, z vorn, Meter) und Abstand gemeldet; Kleinkram unter MIN zählt nur mit --all.
 * Regel für neue Autos und Umbauten: Nach jedem Bau laufen lassen, ein gemeldetes Teil anbauen statt die Grenze zu lockern.
 * Teile, die mit Absicht frei stehen, kommen mit Grund in OK. */
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const req = createRequire((process.env.RACE_NPM || process.cwd()) + '/x.js'), load = (n) => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await load('@gltf-transform/core'), { ALL_EXTENSIONS } = await load('@gltf-transform/extensions'), { MeshoptDecoder } = await load('meshoptimizer'); await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const args = process.argv.slice(2), all = args.includes('--all'), pos = args.filter((a) => a[0] !== '-'), dir = pos[0] || new URL('../data/race', import.meta.url).pathname;
const { SPECS } = await import('../race/js/specs.js'), ids = pos.length > 1 ? pos.slice(1) : Object.keys(SPECS);
const GAP = 0.012, MIN = 0.12, STEP = 0.01;   // größte Luft, kleinste gemeldete Kantenlänge, Abtastung der Flächen
const OK = {};   // { auto: [[x, y, z, Grund], …] } = Mitte eines Teils, das frei stehen darf
const mul = (m, v) => [0, 1, 2].map((k) => m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k]);

async function parts(id) {
  const d = await io.read(`${dir}/${id}.glb`), P = [], tri = [], tag = [];
  for (const n of d.getRoot().listNodes()) {
    const m = n.getMesh(); if (!m) continue; let p = n; const path = []; while (p && !/^lod/.test(p.getName())) { path.push(p.getName()); p = p.getParentNode(); } if (p?.getName() !== 'lod0' || /^(hub)?[FR][LR]\d*$/.test(path.at(-1))) continue;   // Räder und Bremsen drehen und lenken für sich
    const M = n.getWorldMatrix(); for (const q of m.listPrimitives()) { const A = q.getAttribute('POSITION'), I = q.getIndices(), o = P.length, v = []; for (let i = 0; i < A.getCount(); i++) P.push(mul(M, A.getElement(i, v))); for (let i = 0; i < I.getCount(); i += 3) { tri.push([o + I.getScalar(i), o + I.getScalar(i + 1), o + I.getScalar(i + 2)]); tag.push(path.at(-1) + '/' + (q.getMaterial()?.getName() || '')); } }
  }
  const up = P.map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map();
  P.forEach((p, i) => { const k = p.map((x) => Math.round(x * 2000)).join(); if (at.has(k)) up[top(i)] = top(at.get(k)); else at.set(k, i); }); for (const [a, b, c] of tri) { up[top(a)] = top(b); up[top(c)] = top(b); }
  const by = new Map(); tri.forEach((t, k) => { const r = top(t[0]); if (!by.has(r)) by.set(r, { t: [], lo: [9, 9, 9], hi: [-9, -9, -9], tag: tag[k] }); const g = by.get(r); g.t.push(t); for (const v of t) for (let j = 0; j < 3; j++) { g.lo[j] = Math.min(g.lo[j], P[v][j]); g.hi[j] = Math.max(g.hi[j], P[v][j]); } });
  return { P, list: [...by.values()] };
}
/* Berührung über ein Raster mit Kantenlänge GAP: Flächen dicht abtasten, Teile in gleichen oder benachbarten Zellen gelten als verbunden (Luft bis gut GAP) */
function groups({ P, list }) {
  const up = list.map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, cell = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512) , S = GAP;
  const put = (i, x, y, z) => { const k = key(Math.floor(x / S), Math.floor(y / S), Math.floor(z / S)), l = cell.get(k); if (l === undefined) cell.set(k, i); else up[top(l)] = top(i); };
  list.forEach((g, i) => { for (const [a, b, c] of g.t) { const A = P[a], B = P[b], C = P[c], n = Math.max(1, Math.ceil(Math.max(Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), Math.hypot(A[0] - C[0], A[1] - C[1], A[2] - C[2]), Math.hypot(C[0] - B[0], C[1] - B[1], C[2] - B[2])) / STEP)); for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const f = u / n, h = v / n, e = 1 - f - h; put(i, A[0] * e + B[0] * f + C[0] * h, A[1] * e + B[1] * f + C[1] * h, A[2] * e + B[2] * f + C[2] * h); } } });
  for (const [k, i] of cell) for (const d of [1, 1024, 1023, 1025, 1048576, 1048575, 1048577, 1049600, 1047552, 1049599, 1049601, 1047551, 1047553]) { const j = cell.get(k + d); if (j !== undefined) up[top(j)] = top(i); }
  // Abstand einer Gruppe zum nächsten anderen Teil in cm (bis 15 cm)
  const gap = (r) => { const mine = []; for (const [k, i] of cell) if (top(i) === r) mine.push(k); let best = 13; for (let n = 0; n < mine.length; n += Math.max(1, Math.floor(mine.length / 300))) for (let x = -12; x <= 12; x++) for (let y = -12; y <= 12; y++) for (let z = -12; z <= 12; z++) { const d = Math.hypot(x, y, z); if (d >= best) continue; const j = cell.get(mine[n] + x * 1048576 + y * 1024 + z); if (j !== undefined && top(j) !== r) best = d; } return best < 13 ? (best * GAP * 100).toFixed(1) : 'über 15'; };
  const G = new Map(); list.forEach((g, i) => { const r = top(i); if (!G.has(r)) G.set(r, { gap: () => gap(r), n: 0, t: 0, lo: [9, 9, 9], hi: [-9, -9, -9], tags: new Set() }); const o = G.get(r); o.n++; o.t += g.t.length; o.tags.add(g.tag); for (let j = 0; j < 3; j++) { o.lo[j] = Math.min(o.lo[j], g.lo[j]); o.hi[j] = Math.max(o.hi[j], g.hi[j]); } }); return [...G.values()].sort((a, b) => b.t - a.t);
}
let bad = 0; for (const id of ids) {
  let G; try { G = groups(await parts(id)); } catch (e) { if (e.code === 'ENOENT') continue; throw e; } const body = G.shift(), loose = G.filter((g) => { const s = g.hi.map((h, k) => h - g.lo[k]), m = g.hi.map((h, k) => (h + g.lo[k]) / 2); return (all || Math.max(...s) >= MIN) && !(OK[id] || []).some((o) => Math.hypot(m[0] - o[0], m[1] - o[1], m[2] - o[2]) < 0.08); });
  if (!loose.length) { console.log(`ok     ${id}`); continue; } bad++; console.log(`FEHLER ${id}: ${loose.length} lose Gruppe${loose.length > 1 ? 'n' : ''}`);
  for (const g of loose.slice(0, 12)) console.log(`         ${g.hi.map((h, k) => Math.round((h - g.lo[k]) * 100)).join('×')} cm bei ${g.hi.map((h, k) => ((h + g.lo[k]) / 2).toFixed(2)).join(' ')}  Luft ${g.gap()} cm  ${[...g.tags].slice(0, 3).join(', ')}`);
}
if (bad) process.exitCode = 1; else console.log('Alles hängt am Auto');
