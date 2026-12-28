/* Race (Prototyp) – macht aus einem schweren Automodell ein renntaugliches: Meter als Einheit, Ursprung auf dem Boden
 * zwischen den Achsen, Räder als eigene Teile, Netze je Material zusammengefasst, drei Detailstufen, Bilder als WebP.
 *
 *   node scripts/build_race_cars.mjs <race/cars.json> <Quellordner mit <uid>.glb> <Zielordner> [nur dieses Auto]
 *
 * Braucht (nicht im Repo): @gltf-transform/core|extensions|functions, meshoptimizer, sharp – NODE_PATH bzw. RACE_NPM =
 * Ordner mit node_modules. Aufbau der Ausgabe: Szene → lod0, lod1, lod2 → body, FL, FR, RL, RR, hubFL … (hub = Bremssattel,
 * dreht nicht mit). Material-extras.role: paint | glass | red | orange | lamp | tyre | dark | part | mirror.
 * Nur in lod0 zusätzlich: steer (Lenkrad, Ursprung in der Nabe) und mirL/mirC/mirR (Spiegelgläser, UV 0..1 aus Sicht des
 * Fahrers). Beides wird aus zusammenhängenden Teilen des Innenraums gelöst; cars.json: steer = Punkt in der Nabe,
 * mirrors = Punkte auf den Gläsern (Meter, Autoachsen).
 *
 * Regeln je Auto in cars.json (ohne Angabe gelten die Namen von M3 und SF90). Alle Muster laufen über „Knoten<Eltern|Material“:
 *   tyre    Reifen: legen die vier Räder fest; alles, was ganz in einem Rad liegt, gehört dazu
 *   wheel   Teile, die links und rechts in einem Netz haben (werden nach Seiten getrennt), hub = Bremssättel
 *   caliper Netze, in denen Scheibe und Sattel zusammenhängen: Teile neben der Achse werden zum Sattel
 *   roles   [[Muster, Rolle], …] erster Treffer gilt; livery = Lack behält sein Bild (Streifen), gain = Aufhellung davon
 *   inner   Innenraum (wird stärker gekürzt), drop = weglassen, ends = Netze, die vorn und hinten getrennt werden (…|front, …|rear)
 *   cabin   Innenraum-Oberflächen [[Muster, leather|plastic|check|wool|carpet|wood, Farbe], …] (race/js/cabin.js)
 *   layers  [Muster, [Name, y von, y bis, z von, z bis], …] ein Netz nach Lage schneiden, Rest heißt „rest“ (…|Name)
 *   glass   Innenspiegel dazubauen, wenn das Modell keinen hat: { at, n, w, h, rim, mirror } (rim/mirror = Muster der Materialien)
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

const [, , CARS, SRC, OUT, ONLY] = process.argv;
const cars = JSON.parse(readFileSync(CARS, 'utf8')).cars.filter((c) => !ONLY || c.id === ONLY);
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

function gather(doc, scale, car = {}) {
  const rx = (x) => x && new RegExp(x, 'i'), roles = (car.roles || []).map(([a, b]) => [rx(a), b]), inner = rx(car.inner), drop = rx(car.drop), ends = rx(car.ends), look = (car.cabin || []).map((e) => [rx(e[0]), e]), lay = car.layers && rx(car.layers[0]), seen = new Set();
  const out = [];
  for (const n of doc.getRoot().listNodes()) {
    const mesh = n.getMesh(); if (!mesh) continue; const path = []; for (let q = n; q && path.length < 3; q = q.getParentNode()) path.push(q.getName());
    const m = n.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const mat = p.getMaterial(), pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), uv = p.getAttribute('TEXCOORD_0');
      const idx = p.getIndices(), N = pos.getCount(), e = [];
      let P = new Float32Array(N * 3), Q = new Float32Array(N * 3), U = new Float32Array(N * 2);
      for (let i = 0; i < N; i++) {
        pos.getElement(i, e); const a = mul(m, e[0], e[1], e[2], 1); P[i * 3] = a[0] * scale; P[i * 3 + 1] = a[1] * scale; P[i * 3 + 2] = a[2] * scale;
        if (nor) { nor.getElement(i, e); const b = mul(m, e[0], e[1], e[2], 0), l = Math.hypot(...b) || 1; Q[i * 3] = b[0] / l; Q[i * 3 + 1] = b[1] / l; Q[i * 3 + 2] = b[2] / l; }
        if (uv) { uv.getElement(i, e); U[i * 2] = e[0]; U[i * 2 + 1] = e[1]; }
      }
      let I = idx ? Uint32Array.from(idx.getArray()) : Uint32Array.from({ length: N }, (_, i) => i);
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const v = P[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
      const name = mat ? mat.getName() : '', full = path.join('<') + '|' + name; if (drop && drop.test(full)) continue;
      if (lay && lay.test(full)) {   // ein Netz für alles: nach Lage in Teile schneiden
        for (const l of car.layers.slice(1)) [[1, l[1]], [1, l[2]], [2, l[3]], [2, l[4]]].forEach(([k, v]) => { if (Math.abs(v) < 9) ({ P, Q, U, I } = slice({ P, Q, U, I }, k, v)); });
        const s = {}; for (let i = 0; i < I.length; i += 3) { const y = (P[I[i] * 3 + 1] + P[I[i + 1] * 3 + 1] + P[I[i + 2] * 3 + 1]) / 3, z = (P[I[i] * 3 + 2] + P[I[i + 1] * 3 + 2] + P[I[i + 2] * 3 + 2]) / 3, l = car.layers.slice(1).find((e) => y >= e[1] && y < e[2] && z >= e[3] && z < e[4]); (s[l ? l[0] : 'rest'] ??= []).push(I[i], I[i + 1], I[i + 2]); }
        const g = { mat, name, P, Q, U, I, uv: !!uv, inn: true, role: 'part' }; for (const k in s) { const f = full + '|' + k, c = look.findIndex(([a]) => a.test(f)); out.push({ ...part(g, s[k]), key: name + '|part|i|c' + c, look: look[c]?.[1], full: f }); } continue;
      }
      const li = look.findIndex(([a]) => a.test(full));
      if (ends && ends.test(full)) { const g = { mat, name, P, Q, U, I, uv: !!uv }, s = [[], []]; for (let i = 0; i < I.length; i += 3) s[P[I[i] * 3 + 2] > 0 ? 0 : 1].push(I[i], I[i + 1], I[i + 2]); s.forEach((x, k) => { const f = full + (k ? '|rear' : '|front'), own = (roles.find(([a]) => a.test(f)) || [0, 'part'])[1]; if (x.length) out.push({ ...part(g, x), key: name + '|' + own, role: own, inn: false, full: f }); }); continue; }
      const own = car.tyre ? (roles.find(([a]) => a.test(full)) || [0, 'part'])[1] : role(name), inn = inner ? inner.test(full) : HIDE[0].test(name);
      if (own === 'glass') { const k = [...lo, ...hi, I.length].map((v) => v.toFixed(3)).join(); if (seen.has(k)) continue; seen.add(k); }   // doppelte Scheiben
      out.push({ mat, key: name + '|' + own + (inn ? '|i' : '') + (li < 0 ? '' : '|c' + li), look: look[li]?.[1], role: own, inn, full, name, P, Q, U, I, lo, hi, uv: !!uv });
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
// Dreiecke an der Ebene Achse k = v durchschneiden, damit die Grenze gerade wird
function slice(g, k, v) {
  const P = [...g.P], Q = [...g.Q], U = [...g.U], I = [], cut = (a, b) => { const t = (v - P[a * 3 + k]) / (P[b * 3 + k] - P[a * 3 + k]), n = P.length / 3; for (let j = 0; j < 3; j++) { P.push(P[a * 3 + j] + (P[b * 3 + j] - P[a * 3 + j]) * t); Q.push(Q[a * 3 + j] + (Q[b * 3 + j] - Q[a * 3 + j]) * t); } for (let j = 0; j < 2; j++) U.push(U[a * 2 + j] + (U[b * 2 + j] - U[a * 2 + j]) * t); return n; };
  for (let i = 0; i < g.I.length; i += 3) {
    let t = [g.I[i], g.I[i + 1], g.I[i + 2]]; const s = t.map((x) => P[x * 3 + k] > v), n = s.filter(Boolean).length; if (n === 0 || n === 3) { I.push(...t); continue; }
    const o = s.indexOf(n === 1); t = [t[o], t[(o + 1) % 3], t[(o + 2) % 3]]; const a = cut(t[0], t[1]), b = cut(t[0], t[2]); I.push(t[0], a, b, a, t[1], t[2], a, t[2], b);
  }
  return { P: Float32Array.from(P), Q: Float32Array.from(Q), U: Float32Array.from(U), I: Uint32Array.from(I) };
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
  let parts = gather(src, car.length / (z1 - z0), car);
  // Räder: Material „…Wheel…“, Sättel „…Callipers…“; Ecke nach Vorzeichen (vorn = +z, links = +x)
  const corner = (g) => (g.lo[2] + g.hi[2] > 0 ? 'F' : 'R') + (g.lo[0] + g.hi[0] > 0 ? 'L' : 'R');
  const W = {}, groups = { body: [] }, rx = (x) => (x ? new RegExp(x, 'i') : /$^/);
  if (car.tyre) {
    const two = new RegExp(car.tyre + (car.wheel ? '|' + car.wheel : '') + (car.hub ? '|' + car.hub : ''), 'i');
    // gemeinsame Netze beider Seiten trennen, Reifen vermessen, Auto seitlich ausmitten
    parts = parts.flatMap((g) => { if (!two.test(g.full) || g.lo[0] > 0 || g.hi[0] < 0) return [g]; const s = [[], []]; for (let i = 0; i < g.I.length; i += 3) s[g.P[g.I[i] * 3] + g.P[g.I[i + 1] * 3] + g.P[g.I[i + 2] * 3] > 0 ? 0 : 1].push(g.I[i], g.I[i + 1], g.I[i + 2]); return s.filter((x) => x.length).map((x) => part(g, x)); });
    const T = {}; for (const g of parts) if (rx(car.tyre).test(g.full)) { const k = corner(g), t = T[k] ??= { lo: [9, 9, 9], hi: [-9, -9, -9] }; for (let i = 0; i < 3; i++) { t.lo[i] = Math.min(t.lo[i], g.lo[i]); t.hi[i] = Math.max(t.hi[i], g.hi[i]); } }
    if (Object.keys(T).length !== 4) throw new Error(car.id + ': Reifen ' + Object.keys(T)); const dx = (T.FL.lo[0] + T.FL.hi[0] + T.FR.lo[0] + T.FR.hi[0]) / 4;
    for (const g of new Set(parts.map((q) => q.P))) for (let i = 0; i < g.length; i += 3) g[i] -= dx; for (const o of [...parts, ...Object.values(T)]) { o.lo = [o.lo[0] - dx, o.lo[1], o.lo[2]]; o.hi = [o.hi[0] - dx, o.hi[1], o.hi[2]]; }
    parts = parts.flatMap((g) => {
      const k = corner(g), t = T[k], inside = [0, 1, 2].every((i) => g.lo[i] > t.lo[i] - (i ? 0.012 : 0.05) && g.hi[i] < t.hi[i] + (i ? 0.012 : 0.05)); if (!inside) return [g];
      if (rx(car.hub).test(g.full)) { g.at = 'hub' + k; return [g]; } if (!rx(car.caliper).test(g.full)) { g.at = k; return [g]; }
      const cy = (t.lo[1] + t.hi[1]) / 2, cz = (t.lo[2] + t.hi[2]) / 2, a = [], b = []; for (const q of islands(g)) { const off = Math.hypot((q.lo[1] + q.hi[1]) / 2 - cy, (q.lo[2] + q.hi[2]) / 2 - cz); (off > 0.06 ? b : a).push(...q.I); } return [[a, k], [b, 'hub' + k]].filter(([x]) => x.length).map(([x, at]) => Object.assign(part(g, x), { at }));
    });
  }
  for (const g of parts) {
    const wheel = car.tyre ? g.at && !g.at.startsWith('hub') : /_3DWheel/.test(g.name), cal = car.tyre ? g.at && !wheel : /Callipers/.test(g.name);
    const k = wheel ? corner(g) : cal ? 'hub' + corner(g) : 'body';
    (groups[k] ??= []).push(g);
    if (wheel) { const w = W[k] ??= { lo: [9, 9, 9], hi: [-9, -9, -9] }; for (let i = 0; i < 3; i++) { w.lo[i] = Math.min(w.lo[i], g.lo[i]); w.hi[i] = Math.max(w.hi[i], g.hi[i]); } }
  }
  for (const k in W) { const w = W[k]; w.c = [0, 1, 2].map((i) => (w.lo[i] + w.hi[i]) / 2); w.r = (w.hi[1] - w.lo[1]) / 2; w.w = w.hi[0] - w.lo[0]; }
  const mid = (W.FL.c[2] + W.RL.c[2]) / 2, ground = Math.min(...Object.values(W).map((w) => w.lo[1]));
  // Lenkrad und Spiegelgläser aus der Karosserie lösen (Punkte aus cars.json auf Modellmaß zurückrechnen)
  const raw = (p) => [p[0], p[1] + ground, p[2] + mid], fine = {}, info = {};
  if (car.steer) {
    const p = raw(car.steer), all = groups.body.filter((g) => !/paint|engine|window|LightA/i.test(g.name + g.role)).map((g) => ({ g, parts: islands(g) }));
    let rim = null; for (const { parts } of all) for (const q of parts) { const w = q.hi[0] - q.lo[0]; if (w > 0.28 && w < 0.45 && q.hi[1] - q.lo[1] > 0.2 && [0, 1, 2].every((k) => p[k] > q.lo[k] - 0.05 && p[k] < q.hi[k] + 0.05) && (!rim || q.I.length > rim.I.length)) rim = q; }
    const ax = axis(rim.g, rim.I), c = car.tyre ? [0, 1, 2].map((k) => (rim.lo[k] + rim.hi[k]) / 2) : p, R = (rim.hi[0] - rim.lo[0]) / 2 + 0.02; fine.steer = [];
    for (const { g, parts } of all) { const take = [], stay = []; for (const q of parts) { let ok = true, far = -9, low = 9; if (q !== rim) for (const v of q.I) { const d = [0, 1, 2].map((k) => g.P[v * 3 + k] - c[k]), h = d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2], r = Math.sqrt(Math.max(0, d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - h * h)); far = Math.max(far, h); low = Math.min(low, h); if (r > R || h > 0.12) { ok = false; break; } }
      // hinter dem Kranz: Wippen und Hebel sitzen fest an der Lenksäule; was bis in die Speichen reicht, gehört zum Lenkrad
      // kleine Aufdrucke dahinter sind die Beschriftung der Hebel und bleiben mit ihnen stehen
      if (ok && q !== rim && far < -0.04 && q.I.length <= 24) ok = false;
      if (ok && q !== rim && low < (far > -0.03 ? -0.2 : -0.075)) ok = false;
       (ok ? take : stay).push(...q.I); } if (!take.length) continue; fine.steer.push(part(g, take)); const i = groups.body.indexOf(g); groups.body[i] = Object.assign(part(g, stay), { cut: part(g, take) }); }
    info.steer = { c: [c[0], c[1] - ground, c[2] - mid], axis: ax, r: R };
  }
  if (car.glass) {   // Innenspiegel: flacher Kasten mit Glas davor und Halter nach oben
    const { at, n, w, h } = car.glass, l = Math.hypot(...n), f = n.map((v) => v / l), rl = Math.hypot(f[2], f[0]), r = [-f[2] / rl, 0, f[0] / rl], u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]].map((v, k, a) => (a[1] < 0 ? -v : v)), o = raw(at);
    const box = (c, a, b, d, src, only) => { const P = [], Q = [], I = []; for (const [e, s] of only ? [[f, d]] : [[f, d], [f, -d], [r, a], [r, -a], [u, b], [u, -b]]) { const p1 = e === r ? u : r, p2 = e === f ? u : f, q1 = e === r ? b : a, q2 = e === f ? b : d, sg = Math.sign(s), k = P.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let m = 0; m < 3; m++) { P.push(c[m] + e[m] * s + p1[m] * q1 * i + p2[m] * q2 * j); Q.push(e[m] * sg); } const x = [p1[1] * p2[2] - p1[2] * p2[1], p1[2] * p2[0] - p1[0] * p2[2], p1[0] * p2[1] - p1[1] * p2[0]], ok = (x[0] * e[0] + x[1] * e[1] + x[2] * e[2]) * sg > 0; I.push(...(ok ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2])); }
      const g = parts.find((q) => new RegExp(src, 'i').test(q.full)); groups.body.push(part({ ...g, P: Float32Array.from(P), Q: Float32Array.from(Q), U: new Float32Array(P.length / 3 * 2), uv: false }, I)); };
    box(o.map((v, k) => v - f[k] * 0.012), w / 2 + 0.006, h / 2 + 0.006, 0.01, car.glass.rim); box(o, w / 2, h / 2, 0.001, car.glass.mirror, true); box(o.map((v, k) => v - f[k] * 0.026 + (k === 1 ? 0.045 : 0)), 0.007, 0.05, 0.006, car.glass.rim);
  }
  (car.mirrors || []).forEach((m, n) => {
    const p = raw(m); let best = null, bd = 9; if (m.length < 6) for (const g of groups.body) for (const q of islands(g)) { const sz = [0, 1, 2].map((k) => q.hi[k] - q.lo[k]); if (Math.max(...sz) > 0.4 || Math.max(...sz) < 0.09 || q.I.length > 900 || q.I.length < 6) continue; const d = Math.hypot(...[0, 1, 2].map((k) => (q.lo[k] + q.hi[k]) / 2 - p[k])); if (d < bd) { bd = d; best = q; } }
    // sechs Zahlen = Punkt und Blickrichtung des Glases: alle Dreiecke in dieser Ebene (Glas hängt am Rahmen); siebter Wert = Muster des Materials, flat = Dicke der Ebene
    else for (const g of groups.body) { if (m[6] && !new RegExp(m[6], 'i').test(g.full)) continue; const I = []; for (let i = 0; i < g.I.length; i += 3) { const t = [g.I[i], g.I[i + 1], g.I[i + 2]]; if (t.every((v) => { const e = [0, 1, 2].map((k) => g.P[v * 3 + k] - p[k]); return Math.hypot(...e) < 0.14 && Math.abs(e[0] * m[3] + e[1] * m[4] + e[2] * m[5]) < (car.flat || 0.004) && g.Q[v * 3] * m[3] + g.Q[v * 3 + 1] * m[4] + g.Q[v * 3 + 2] * m[5] > 0.9; })) I.push(...t); } if (I.length > (best ? best.I.length : 0)) { best = { I, g }; bd = 0; } }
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
  // ein Material je Verwendung: derselbe Atlas kann Lack und Kunststoff tragen
  const use = new Map(); for (const g of parts) if (!use.has(g.key)) { const m = mats.get(g.mat).clone(), liv = g.role === 'livery'; m.setExtras({ role: liv ? 'paint' : g.role, ...(g.inn ? { inner: true } : {}), ...(liv ? { livery: true } : {}), ...(g.look ? { cabin: { s: g.look[1], ...(g.look[2] ? { c: g.look[2] } : {}) } } : {}) }); if (car.tyre && !/^(part|livery|lamp)$/.test(g.role)) m.setBaseColorTexture(null).setMetallicRoughnessTexture(null).setNormalTexture(null).setEmissiveTexture(null); use.set(g.key, m);
    if (liv && car.gain) { const t = m.getBaseColorTexture(); t.setImage(await sharp(Buffer.from(t.getImage())).removeAlpha().linear(car.gain, 0).png().toBuffer()).setMimeType('image/png'); } }
  mats.forEach((m) => m.dispose());
  const report = [];
  LODS.forEach((L, li) => {
    const root = doc.createNode('lod' + li); scene.addChild(root); let tris = 0, prims = 0;
    // lod1/2 behalten Lenkrad und Spiegel im Rumpf
    const sets = li ? { ...groups, body: groups.body.flatMap((g) => [g, ...(g.cut ? [g.cut] : []), ...(g.cut2 || [])]) } : { ...groups, ...fine };
    for (const k in sets) {
      const key = k.replace('hub', ''), c = k === 'steer' ? raw(info.steer.c) : k === 'body' || k.startsWith('mir') ? [0, ground, mid] : [W[key].c[0], W[key].c[1], W[key].c[2]], own = k === 'body' || k.startsWith('mir');
      if (li === 2 && k.startsWith('hub')) continue;
      const by = new Map(); sets[k].forEach((g) => { if (!by.has(g.key)) by.set(g.key, []); by.get(g.key).push(g); });
      const mesh = doc.createMesh(k);
      for (const [key2, list] of by) {
        const hid = list[0].inn; if (li === 2 && hid) continue;
        const wheel = !own && k !== 'steer', keep = k === 'steer' ? 0.7 : k.startsWith('mir') ? 1 : L.keep * (hid ? (li ? HIDE[1] : 0.8) : wheel ? 1.4 : 1);
        let g = weld(merge(list, ...c)); if (!g.I.length) continue;
        g = keep >= 1 ? g : shrink(g, keep, L.err * (wheel ? 0.7 : k === 'steer' ? 0.3 : hid && !li ? 0.5 : 1)); if (!g.I.length) continue;
        const pr = doc.createPrimitive().setMaterial(use.get(key2)).setIndices(doc.createAccessor().setType('SCALAR').setArray(g.P.length / 3 < 65536 ? Uint16Array.from(g.I) : g.I))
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
