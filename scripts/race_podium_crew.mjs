/* Race – setzt Rennfahrer und Rennfahrerin stehend und ohne Helm zu Hippie und Jubelbewegungen in crew.glb (aufgerufen von build_race_racer.mjs).
 * Netze: m_suit, m_shoes, f_suit, f_shoes (ohne Farbe, das Spiel zieht sie aus suits.js an), m_face0 …, m_hair0 …, f_face0 …: Köpfe aus Microsoft
 * Rocketbox (MIT) auf dem Hals des Anzugs. Skelette m und f mit eigenen Gelenken, figs in den Extras wie in build_race_crew.mjs. */
import fs from 'node:fs'; import { aligned, fig } from './build_race_crew.mjs';
export async function crew(C) {
  const { THREE, sharp, io, tools, figure, corners, normals, tris, cavity, LOW, W, SN, SNB, shoeW, BONES, NB, BI, JM, HEADS, RB, fbx, HIP, OUT, webp, v3, at, sm } = C, doc = await io.read(HIP), root = doc.getRoot(), scene = root.listScenes()[0], ex = scene.getExtras(), T = tools(doc, root.listBuffers()[0], scene), bind = Object.fromEntries(Object.entries(ex.bind).map(([k, p]) => [k, { p: v3(p) }])); delete ex.bind;
  const tga = (f) => { const b = fs.readFileSync(f), w = b.readUInt16LE(12), h = b.readUInt16LE(14), c = b[16] / 8, o = 18 + b[0], top = b[17] & 32, d = Buffer.alloc(w * h * 4); if (b[2] !== 2) throw new Error('TGA gepackt: ' + f); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = o + ((top ? y : h - 1 - y) * w + x) * c, t = (y * w + x) * 4; d[t] = b[s + 2]; d[t + 1] = b[s + 1]; d[t + 2] = b[s]; d[t + 3] = c === 4 ? b[s + 3] : 255; } return sharp(d, { raw: { width: w, height: h, channels: 4 } }); };
  const skin = T.mat('racerskin', 0.55);
  for (const sex of ['m', 'f']) {
    const G = figure(sex), { J, K } = G.Z ? { J: G.J, K: G.Z.K } : G, PV = Object.fromEntries(BONES.map((b) => [b, J[b.replace('ft', 'fa')]])), names = BONES.map((b) => sex + '_' + b), sk = T.rig(names, Object.fromEntries(names.map((n, i) => [n, PV[BONES[i]]]))), id = BONES.map((_, i) => i), N = normals(G.suit, SN), dark = cavity(G.suit, N, SNB), rim = new Set();
    // Hals der Vorlage endet im Kragen, darüber kommt der Hals des Kopfs
    const edge = (p) => p.y - (1.548 + (0.08 - p.z) * 0.16), neck = (i) => edge(at(LOW.suit.P, i)) > 0; for (const f of tris(LOW.suit.T)) if (f.some(neck) && !f.every(neck)) for (const i of f) if (neck(i) && !rim.has(i)) rim.add(i); for (const i of rim) G.suit[i * 3 + 1] -= edge(at(LOW.suit.P, i)) * K;   // Rand gerade ziehen
    const mid = v3(); for (const i of rim) mid.add(at(G.suit, i)); mid.divideScalar(rim.size); const line = (p) => p.y - mid.y + (p.z - mid.z) * 0.16;   // Kragenrand im fertigen Körper: darunter wird der Hals des Kopfs schmaler
    const mt = T.mat('suit', 0.88); T.put(sex + '_suit_0', sk, id, mt, corners(LOW.suit, G.suit, N, W, dark, (f) => !f.every(neck)), 19500); const Ns = normals(G.shoes, tris(LOW.shoes.T)); T.put(sex + '_shoes_0', sk, id, T.mat('shoes', 0.7), corners(LOW.shoes, G.shoes, Ns, shoeW, new Float32Array(Ns.length / 3).fill(1)), 4200);
    for (const [k, a] of HEADS[sex].entries()) {
      const R = fbx(a), files = fs.readdirSync(`${RB}/${a}`), e = R.J.LEye.clone().add(R.J.REye).multiplyScalar(0.5), s = (sex === 'f' ? 1.69 / 1.72 : 1.77 / 1.8), U = R.G.attributes.uv, si = R.G.attributes.skinIndex, sw = R.G.attributes.skinWeight;
      for (const [kind, sheet] of [['face', 'head'], ['hair', 'opacity']]) {
        const mi = [].concat(R.o.material).findIndex((m) => m.name.endsWith(sheet)); if (mi < 0) continue; const g = { P: [], N: [], UV: [], W: [], I: [] }, map = new Map();
        for (const q of R.G.groups) if (q.materialIndex === mi) for (let i = q.start; i < q.start + q.count; i += 3) { const t = [i, i + 1, i + 2], P = t.map((j) => v3().fromBufferAttribute(R.P, j).multiplyScalar(0.01).sub(e).multiplyScalar(s).add(J.eye)); if (P.every((p) => line(p) < -0.02)) continue; for (const p of P) { const f = 1 - 0.2 * sm(0.012, -0.012, line(p)); p.x *= f; p.z = mid.z + (p.z - mid.z) * f; }   // im Anzug unsichtbar
          t.forEach((j, n) => { const key = [...P[n].toArray().map((x) => Math.round(x * 1e4)), Math.round(U.getX(j) * 8192), Math.round(U.getY(j) * 8192)].join(); if (!map.has(key)) { map.set(key, g.P.length / 3); g.P.push(...P[n].toArray()); g.N.push(R.N.getX(j), R.N.getY(j), R.N.getZ(j)); g.UV.push(U.getX(j), 1 - U.getY(j)); const w = new Float32Array(NB), h = sm(J.neck.y + 0.02, J.head.y + 0.012, P[n].y), lo = sm(J.neck.y + 0.03, J.neck.y - 0.02, P[n].y); w[BI.torso] = lo; w[BI.neck] = (1 - h) * (1 - lo); w[BI.head] = h * (1 - lo); g.W.push(...w); } g.I.push(map.get(key)); }); }
        if (!g.I.length) continue; g.W = Float32Array.from(g.W); const tf = (x) => `${RB}/${a}/${files.find((f) => f.endsWith(`${sheet}_${x}.tga`))}`, face = kind === 'face', m = T.mat(`${kind}_${sex}${k}`, face ? 0.58 : 0.5).setBaseColorTexture(T.texture(`${kind}_${sex}${k}`, await webp(await tga(tf('color')).png().toBuffer(), face ? 1024 : 512, face ? 82 : 86))); if (face) m.setNormalTexture(T.texture(`n_${sex}${k}`, await webp(await tga(tf('normal')).removeAlpha().png().toBuffer(), 512, 84))); else m.setAlphaMode('MASK').setAlphaCutoff(0.42); T.put(`${sex}_${kind}${k}_0`, sk, id, m, g, 9000);
      }
    }
    ex.figs[sex] = fig(PV, aligned(THREE, PV, bind), 0.001);
  }
  ex.heads = { m: HEADS.m.length, f: HEADS.f.length }; scene.setExtras(ex); await T.end(`${OUT}/crew.glb`);
}
