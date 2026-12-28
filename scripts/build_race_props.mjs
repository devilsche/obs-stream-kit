/* Race (Prototyp) – Felsen, Baumstumpf und liegender Stamm (Poly Haven, CC0) stark vereinfacht in eine Datei.
 *   RACE_NPM=<Ordner mit node_modules> node scripts/build_race_props.mjs <Ordner mit <name>/<name>.gltf> race/assets/props.glb
 * Knoten: rock0…rock3, stump, trunk – Ursprung unten in der Mitte, Meter. */
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { statSync } from 'node:fs';
const req = createRequire(join(resolve(process.env.RACE_NPM || '.'), 'x.js')), load = (n) => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await load('@gltf-transform/core'), { ALL_EXTENSIONS } = await load('@gltf-transform/extensions'), F = await load('@gltf-transform/functions');
const { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } = await load('meshoptimizer'), sharp = (await load('sharp')).default;
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
const [, , SRC, OUT] = process.argv, io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
// Zweite Fassung für die Küste: RACE_SET=coast … race/assets/coast/rocks.glb (Knoten boulder, slab, crag, reef)
const LIST = process.env.RACE_SET === 'coast' ? [['namaqualand_boulder_04', ['boulder'], 420], ['namaqualand_boulder_02', ['slab'], 620], ['namaqualand_cliff_02', ['crag'], 900], ['coast_rocks_05', ['reef'], 900]] : [['rock_moss_set_01', ['rock0', 'rock1', 'rock2', 'rock3'], 520], ['tree_stump_01', ['stump'], 900], ['dead_tree_trunk', ['trunk'], 700]];
let doc = null;
for (const [name, ids, tris] of LIST) {
  const d = await io.read(join(SRC, name, name + '.gltf')), scene = d.getRoot().listScenes()[0];
  scene.listChildren().forEach((n, i) => {
    if (!ids[i]) { n.dispose(); return; } n.setName(ids[i]); const m = n.getMesh(); F.clearNodeTransform(n); const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION'), e = []; for (let k = 0; k < a.getCount(); k++) { a.getElement(k, e); for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], e[c]); hi[c] = Math.max(hi[c], e[c]); } } }
    const o = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION'), e = []; for (let k = 0; k < a.getCount(); k++) { a.getElement(k, e); a.setElement(k, [e[0] - o[0], e[1] - o[1], e[2] - o[2]]); } p.setAttribute('TANGENT', null); }
  });
  await d.transform(F.prune(), F.weld()); for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) F.simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: tris / (p.getIndices().getCount() / 3), error: 0.05 });
  if (!doc) doc = d; else { F.mergeDocuments(doc, d); const [a, b] = doc.getRoot().listScenes(); b.listChildren().forEach((n) => a.addChild(n)); b.dispose(); }
}
await doc.transform(F.unpartition(), F.prune(), F.textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82, resize: process.env.RACE_SET === 'coast' ? [512, 512] : [1024, 1024] }), F.meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(OUT, doc); console.log(OUT, (statSync(OUT).size / 1024).toFixed(0) + ' KB', doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => n.getName() + ' ' + n.getMesh().listPrimitives().reduce((a, p) => a + p.getIndices().getCount() / 3, 0)).join(', '));
