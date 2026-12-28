/* Race (Prototyp) – macht aus einem schweren Automodell ein renntaugliches: Meter als Einheit, Ursprung auf dem Boden
 * zwischen den Achsen, Räder als eigene Teile, Netze je Material zusammengefasst, drei Detailstufen, Bilder als WebP.
 *
 *   node scripts/build_race_cars.mjs <race/cars.json> <Quellordner mit <uid>.glb> <Zielordner>
 *
 * Braucht (nicht im Repo): @gltf-transform/core|extensions|functions, meshoptimizer, sharp – NODE_PATH bzw. RACE_NPM =
 * Ordner mit node_modules. Aufbau der Ausgabe: Szene → lod0, lod1, lod2 → body, FL, FR, RL, RR, hubFL … (hub = Bremssattel,
 * dreht nicht mit). Material-extras.role: paint | glass | red | orange | lamp | tyre | dark | part | mirror.
 * Nur in lod0 zusätzlich: steer (Lenkrad, Ursprung in der Nabe) und mirL/mirC/mirR (Spiegelgläser, UV 0..1 aus Sicht des
 * Fahrers). Beides wird aus zusammenhängenden Teilen des Innenraums gelöst; cars.json: steer = Punkt in der Nabe,
 * mirrors = Punkte auf den Gläsern (Meter, Autoachsen).
 */
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const req = createRequire(join(resolve(process.env.RACE_NPM || '.'), 'x.js'));
const load = (n) => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO, Document } = await load('@gltf-transform/core');
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions');
const F = await load('@gltf-transform/functions');
const { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } = await load('meshoptimizer');
const sharp = (await load('sharp')).default;
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready, MeshoptDecoder.ready]);

const [, , CARS, SRC, OUT] = process.argv;
const cars = JSON.parse(readFileSync(CARS, 'utf8')).cars;
mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

// Anteil der Dreiecke und erlaubte Abweichung (in Metern) je Stufe; Innenraum und Motor stärker kürzen
const LODS = [{ keep: 0.42, err: 0.004 }, { keep: 0.09, err: 0.015 }, { keep: 0.02, err: 0.06 }];
const HIDE = [/engine|interior|seatbelt/i, 0.45];

function role(n) {
  if (/Paint_/i.test(n) || /^phong1$/.test(n)) return 'paint';
  if (/red_glass/i.test(n)) return 'red';
  if (/orange_glass/i.test(n)) return 'orange';
  if (/window|LightEmissive/i.test(n)) return 'glass';
  if (/LightA_/i.test(n)) return 'lamp';
  if (/MIRROR/.test(n)) return 'mirror';
  return 'part';
}
const mul = (m, x, y, z, w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];

function gather(doc, scale) {
  const out = [];
  for (const n of doc.getRoot().listNodes()) {
    const mesh = n.getMesh(); if (!mesh) continue;
    const m = n.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const mat = p.getMaterial(), pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), uv = p.getAttribute('TEXCOORD_0');
      const idx = p.getIndices(), N = pos.getCount(), e = [];
      const P = new Float32Array(N * 3), Q = new Float32Array(N * 3), U = new Float32Array(N * 2);
      for (let i = 0; i < N; i++) {
        pos.getElement(i, e); const a = mul(m, e[0], e[1], e[2], 1); P[i * 3] = a[0] * scale; P[i * 3 + 1] = a[1] * scale; P[i * 3 + 2] = a[2] * scale;
        if (nor) { nor.getElement(i, e); const b = mul(m, e[0], e[1], e[2], 0), l = Math.hypot(...b) || 1; Q[i * 3] = b[0] / l; Q[i * 3 + 1] = b[1] / l; Q[i * 3 + 2] = b[2] / l; }
        if (uv) { uv.getElement(i, e); U[i * 2] = e[0]; U[i * 2 + 1] = e[1]; }
      }
      const I = idx ? Uint32Array.from(idx.getArray()) : Uint32Array.from({ length: N }, (_, i) => i);
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const v = P[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
      out.push({ mat, name: mat ? mat.getName() : '', P, Q, U, I, lo, hi, uv: !!uv });
    }
  }
  return out;
}
function merge(list, ox, oy, oz) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.P.length / 3; ni += g.I.length; }
  const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni);
  let v = 0, t = 0;
  for (const g of list) {
    const n = g.P.length / 3;
    for (let i = 0; i < n; i++) { P[(v + i) * 3] = g.P[i * 3] - ox; P[(v + i) * 3 + 1] = g.P[i * 3 + 1] - oy; P[(v + i) * 3 + 2] = g.P[i * 3 + 2] - oz; }
    Q.set(g.Q, v * 3); U.set(g.U, v * 2);
    for (let i = 0; i < g.I.length; i++) I[t + i] = g.I[i] + v;
    v += n; t += g.I.length;
  }
  return { P, Q, U, I };
}
// zusammenhängende Teile einer Gruppe (Ecken an gleicher Stelle gelten als verbunden)
function islands(g) {
  const n = g.P.length / 3, map = new Map(), id = new Int32Array(n), par = [];
  for (let i = 0; i < n; i++) { const k = Math.round(g.P[i * 3] * 2000) + ',' + Math.round(g.P[i * 3 + 1] * 2000) + ',' + Math.round(g.P[i * 3 + 2] * 2000); let j = map.get(k); if (j === undefined) { j = par.length; map.set(k, j); par.push(j); } id[i] = j; }
  const find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let i = 0; i < g.I.length; i += 3) { const a = find(id[g.I[i]]); par[find(id[g.I[i + 1]])] = a; par[find(id[g.I[i + 2]])] = find(a); }
  const out = new Map(); for (let i = 0; i < g.I.length; i += 3) { const r = find(id[g.I[i]]); if (!out.has(r)) out.set(r, []); out.get(r).push(g.I[i], g.I[i + 1], g.I[i + 2]); }
  return [...out.values()].map((I) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const v of I) for (let k = 0; k < 3; k++) { const x = g.P[v * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; } return { I, lo, hi, g }; });
}
const part = (g, I) => { const J = Uint32Array.from(I), lo = [9, 9, 9], hi = [-9, -9, -9]; for (const v of J) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], g.P[v * 3 + k]); hi[k] = Math.max(hi[k], g.P[v * 3 + k]); } return { ...g, I: J, lo, hi }; };
// Hauptachse mit der kleinsten Streuung = Drehachse eines flachen Rings
function axis(g, I) {
  const m = [0, 0, 0], C = [0, 0, 0, 0, 0, 0], set = [...new Set(I)]; for (const v of set) for (let k = 0; k < 3; k++) m[k] += g.P[v * 3 + k] / set.length;
  for (const v of set) { const [x, y, z] = [0, 1, 2].map((k) => g.P[v * 3 + k] - m[k]); C[0] += x * x; C[1] += x * y; C[2] += x * z; C[3] += y * y; C[4] += y * z; C[5] += z * z; }
  let best = 1e9, a = null; for (let t = 0; t <= 80; t++) { const w = t * Math.PI / 180, y = Math.sin(w), z = -Math.cos(w), e = C[3] * y * y + 2 * C[4] * y * z + C[5] * z * z; if (e < best) { best = e; a = [0, y, z]; } } return a;
}
function weld(g) {
  const n = g.P.length / 3, map = new Map(), re = new Uint32Array(n), src = [];
  for (let i = 0; i < n; i++) {
    const k = Math.round(g.P[i * 3] * 2e4) + ',' + Math.round(g.P[i * 3 + 1] * 2e4) + ',' + Math.round(g.P[i * 3 + 2] * 2e4) + ',' +
      Math.round(g.Q[i * 3] * 60) + ',' + Math.round(g.Q[i * 3 + 1] * 60) + ',' + Math.round(g.Q[i * 3 + 2] * 60) + ',' + Math.round(g.U[i * 2] * 4096) + ',' + Math.round(g.U[i * 2 + 1] * 4096);
    let j = map.get(k); if (j === undefined) { j = src.length; map.set(k, j); src.push(i); } re[i] = j;
  }
  return pick(g, src, g.I.map((i) => re[i]));
}
function pick(g, src, I) {
  const P = new Float32Array(src.length * 3), Q = new Float32Array(src.length * 3), U = new Float32Array(src.length * 2);
  src.forEach((s, i) => { P.set(g.P.subarray(s * 3, s * 3 + 3), i * 3); Q.set(g.Q.subarray(s * 3, s * 3 + 3), i * 3); U.set(g.U.subarray(s * 2, s * 2 + 2), i * 2); });
  return { P, Q, U, I };
}
function shrink(g, keep, err) {
  const target = Math.max(3, Math.floor(g.I.length * keep / 3) * 3);
  const att = new Float32Array(g.P.length / 3 * 5);
  for (let i = 0; i < g.P.length / 3; i++) { att[i * 5] = g.Q[i * 3]; att[i * 5 + 1] = g.Q[i * 3 + 1]; att[i * 5 + 2] = g.Q[i * 3 + 2]; att[i * 5 + 3] = g.U[i * 2]; att[i * 5 + 4] = g.U[i * 2 + 1]; }
  let [I] = MeshoptSimplifier.simplifyWithAttributes(g.I, g.P, 3, att, 5, [0.35, 0.35, 0.35, 0.2, 0.2], null, target, err, ['ErrorAbsolute', 'Prune']);
  const used = new Map(), src = []; const J = new Uint32Array(I.length);
  for (let i = 0; i < I.length; i++) { let j = used.get(I[i]); if (j === undefined) { j = src.length; used.set(I[i], j); src.push(I[i]); } J[i] = j; }
  return pick(g, src, J);
}

for (const car of cars) {
  const src = await io.read(join(SRC, car.uid + '.glb'));
  const all0 = gather(src, 1);
  let z0 = 1e9, z1 = -1e9; all0.forEach((g) => { z0 = Math.min(z0, g.lo[2]); z1 = Math.max(z1, g.hi[2]); });
  const parts = gather(src, car.length / (z1 - z0));
  // Räder: Material „…Wheel…“, Sättel „…Callipers…“; Ecke nach Vorzeichen (vorn = +z, links = +x)
  const corner = (g) => (g.lo[2] + g.hi[2] > 0 ? 'F' : 'R') + (g.lo[0] + g.hi[0] > 0 ? 'L' : 'R');
  const W = {}, groups = { body: [] };
  for (const g of parts) {
    const wheel = /_3DWheel/.test(g.name), cal = /Callipers/.test(g.name);
    const k = wheel ? corner(g) : cal ? 'hub' + corner(g) : 'body';
    (groups[k] ??= []).push(g);
    if (wheel) { const w = W[k] ??= { lo: [9, 9, 9], hi: [-9, -9, -9] }; for (let i = 0; i < 3; i++) { w.lo[i] = Math.min(w.lo[i], g.lo[i]); w.hi[i] = Math.max(w.hi[i], g.hi[i]); } }
  }
  for (const k in W) { const w = W[k]; w.c = [0, 1, 2].map((i) => (w.lo[i] + w.hi[i]) / 2); w.r = (w.hi[1] - w.lo[1]) / 2; w.w = w.hi[0] - w.lo[0]; }
  const mid = (W.FL.c[2] + W.RL.c[2]) / 2, ground = Math.min(...Object.values(W).map((w) => w.lo[1]));
  // Lenkrad und Spiegelgläser aus der Karosserie lösen (Punkte aus cars.json auf Modellmaß zurückrechnen)
  const raw = (p) => [p[0], p[1] + ground, p[2] + mid], fine = {}, info = {};
  if (car.steer) {
    const p = raw(car.steer), all = groups.body.filter((g) => !/paint|engine|window|LightA/i.test(g.name)).map((g) => ({ g, parts: islands(g) }));
    let rim = null; for (const { parts } of all) for (const q of parts) { const w = q.hi[0] - q.lo[0]; if (w > 0.28 && w < 0.45 && q.hi[1] - q.lo[1] > 0.2 && [0, 1, 2].every((k) => p[k] > q.lo[k] - 0.05 && p[k] < q.hi[k] + 0.05) && (!rim || q.I.length > rim.I.length)) rim = q; }
    const ax = axis(rim.g, rim.I), c = p, R = (rim.hi[0] - rim.lo[0]) / 2 + 0.02; fine.steer = [];
    for (const { g, parts } of all) { const take = [], stay = []; for (const q of parts) { let ok = true; if (q !== rim) for (const v of q.I) { const d = [0, 1, 2].map((k) => g.P[v * 3 + k] - c[k]), h = d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2], r = Math.sqrt(Math.max(0, d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - h * h)); if (r > R || h > 0.12 || h < -0.075) { ok = false; break; } } (ok ? take : stay).push(...q.I); } if (!take.length) continue; fine.steer.push(part(g, take)); const i = groups.body.indexOf(g); groups.body[i] = Object.assign(part(g, stay), { cut: part(g, take) }); }
    info.steer = { c: [c[0], c[1] - ground, c[2] - mid], axis: ax, r: R };
  }
  (car.mirrors || []).forEach((m, n) => {
    const p = raw(m); let best = null, bd = 9; if (m.length < 6) for (const g of groups.body) for (const q of islands(g)) { const sz = [0, 1, 2].map((k) => q.hi[k] - q.lo[k]); if (Math.max(...sz) > 0.4 || Math.max(...sz) < 0.09 || q.I.length > 900 || q.I.length < 6) continue; const d = Math.hypot(...[0, 1, 2].map((k) => (q.lo[k] + q.hi[k]) / 2 - p[k])); if (d < bd) { bd = d; best = q; } }
    // sechs Zahlen = Punkt und Blickrichtung des Glases: alle Dreiecke in dieser Ebene (Glas hängt am Rahmen)
    else for (const g of groups.body) { const I = []; for (let i = 0; i < g.I.length; i += 3) { const t = [g.I[i], g.I[i + 1], g.I[i + 2]]; if (t.every((v) => { const e = [0, 1, 2].map((k) => g.P[v * 3 + k] - p[k]); return Math.hypot(...e) < 0.14 && Math.abs(e[0] * m[3] + e[1] * m[4] + e[2] * m[5]) < 0.004 && g.Q[v * 3] * m[3] + g.Q[v * 3 + 1] * m[4] + g.Q[v * 3 + 2] * m[5] > 0.9; })) I.push(...t); } if (I.length > (best ? best.I.length : 0)) { best = { I, g }; bd = 0; } }
    if (!best || bd > 0.06) throw new Error(car.id + ': Spiegel ' + n + ' nicht gefunden, ' + bd);
    const g = best.g, nn = [0, 0, 0]; for (const v of best.I) for (let k = 0; k < 3; k++) nn[k] += g.Q[v * 3 + k]; const l = Math.hypot(...nn); nn.forEach((v, k) => { nn[k] = v / l; });
    // aus Sicht des Fahrers: u nach rechts (−x), v nach oben
    const rt = [nn[2], 0, -nn[0]], rl = Math.hypot(...rt); rt.forEach((v, k) => { rt[k] = v / rl; }); if (rt[0] > 0) rt.forEach((v, k) => { rt[k] = -v; }); const up = [rt[1] * nn[2] - rt[2] * nn[1], rt[2] * nn[0] - rt[0] * nn[2], rt[0] * nn[1] - rt[1] * nn[0]]; if (up[1] < 0) up.forEach((v, k) => { up[k] = -v; });
    const t = part(g, best.I), U = new Float32Array(g.P.length / 3 * 2); let a = [9e9, 9e9], b = [-9e9, -9e9]; const pr = (v) => [rt, up].map((e) => e[0] * g.P[v * 3] + e[1] * g.P[v * 3 + 1] + e[2] * g.P[v * 3 + 2]); for (const v of best.I) pr(v).forEach((x, k) => { a[k] = Math.min(a[k], x); b[k] = Math.max(b[k], x); }); for (const v of best.I) pr(v).forEach((x, k) => { U[v * 2 + k] = (x - a[k]) / (b[k] - a[k]); });
    fine['mir' + 'LCR'[n]] = [{ ...t, U, uv: true, mirror: true }]; const i = groups.body.indexOf(g), gone = new Set(), rest = []; for (let i2 = 0; i2 < best.I.length; i2 += 3) gone.add(best.I[i2] + ',' + best.I[i2 + 1] + ',' + best.I[i2 + 2]); for (let i2 = 0; i2 < g.I.length; i2 += 3) if (!gone.has(g.I[i2] + ',' + g.I[i2 + 1] + ',' + g.I[i2 + 2])) rest.push(g.I[i2], g.I[i2 + 1], g.I[i2 + 2]); const old = groups.body[i].cut;
    groups.body[i] = Object.assign(part(g, rest), { cut2: [...(groups.body[i].cut2 || []), part(g, best.I)] }, old ? { cut: old } : {}); (info.mirrors ??= []).push({ c: t.lo.map((v, k) => (v + t.hi[k]) / 2 - [0, ground, mid][k]), n: nn, w: b[0] - a[0], h: b[1] - a[1] });
  });
  const doc = new Document(); doc.createBuffer(); const scene = doc.createScene('car'); const mats = new Map();
  const copy = F.createDefaultPropertyResolver ? F.createDefaultPropertyResolver(doc, src) : null;
  F.copyToDocument(doc, src, [...new Set(parts.map((p) => p.mat).filter(Boolean))], copy || undefined).forEach((dst, s) => { if (s.propertyType === 'Material') mats.set(s, dst); });
  mats.forEach((m) => { m.setExtras({ role: role(m.getName()) }); });
  const report = [];
  LODS.forEach((L, li) => {
    const root = doc.createNode('lod' + li); scene.addChild(root); let tris = 0, prims = 0;
    // lod1/2 behalten Lenkrad und Spiegel im Rumpf
    const sets = li ? { ...groups, body: groups.body.flatMap((g) => [g, ...(g.cut ? [g.cut] : []), ...(g.cut2 || [])]) } : { ...groups, ...fine };
    for (const k in sets) {
      const key = k.replace('hub', ''), c = k === 'steer' ? raw(info.steer.c) : k === 'body' || k.startsWith('mir') ? [0, ground, mid] : [W[key].c[0], W[key].c[1], W[key].c[2]], own = k === 'body' || k.startsWith('mir');
      if (li === 2 && k.startsWith('hub')) continue;
      const by = new Map(); sets[k].forEach((g) => { if (!by.has(g.mat)) by.set(g.mat, []); by.get(g.mat).push(g); });
      const mesh = doc.createMesh(k);
      for (const [mat, list] of by) {
        const hid = HIDE[0].test(mat.getName()); if (li === 2 && hid) continue;
        const wheel = !own && k !== 'steer', keep = k === 'steer' ? 0.7 : k.startsWith('mir') ? 1 : L.keep * (hid ? (li ? HIDE[1] : 0.8) : wheel ? 1.4 : 1);
        let g = weld(merge(list, ...c)); if (!g.I.length) continue;
        g = keep >= 1 ? g : shrink(g, keep, L.err * (wheel ? 0.7 : k === 'steer' ? 0.3 : hid && !li ? 0.5 : 1)); if (!g.I.length) continue;
        const pr = doc.createPrimitive().setMaterial(mats.get(mat)).setIndices(doc.createAccessor().setType('SCALAR').setArray(g.P.length / 3 < 65536 ? Uint16Array.from(g.I) : g.I))
          .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(g.P)).setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(g.Q));
        if (list.some((x) => x.uv)) pr.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(g.U));
        mesh.addPrimitive(pr); tris += g.I.length / 3; prims++;
      }
      if (mesh.listPrimitives().length) root.addChild(doc.createNode(k).setMesh(mesh).setTranslation(own ? [0, 0, 0] : [c[0], c[1] - ground, c[2] - mid]));
    }
    report.push(tris + '/' + prims);
  });
  const wh = {}; for (const k in W) wh[k] = { x: W[k].c[0], y: W[k].c[1] - ground, z: W[k].c[2] - mid, r: W[k].r, w: W[k].w };
  const B = groups.body.reduce((b, g) => { for (let i = 0; i < 3; i++) { b.lo[i] = Math.min(b.lo[i], g.lo[i]); b.hi[i] = Math.max(b.hi[i], g.hi[i]); } return b; }, { lo: [9, 9, 9], hi: [-9, -9, -9] });
  const box = { x: B.hi[0], y0: B.lo[1] - ground, y1: B.hi[1] - ground, z0: B.lo[2] - mid, z1: B.hi[2] - mid };
  scene.setExtras({ wheels: wh, box, ...info });
  await doc.transform(F.prune({ keepExtras: true, keepAttributes: true }), F.textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88 }), F.meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  const file = join(OUT, car.id + '.glb'); await io.write(file, doc);
  console.log(car.id, Math.round(statSync(file).size / 1024) + ' KB', 'tris/meshes', report.join('  '));
  console.log(JSON.stringify({ wheels: wh, box }, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v));
}
