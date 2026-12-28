/* Race – Werkstattwagen, abgedecktes Auto und Regal für die Boxen (Poly Haven, CC0), stark vereinfacht in eine Datei.
 *   RACE_NPM=<Ordner mit node_modules> node scripts/build_race_scenery.mjs <Ordner mit <name>/m.gltf> race/assets/pit.glb
 * Knoten: car, cart, shelf – Ursprung unten in der Mitte, Meter. */
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { statSync } from 'node:fs';
const req = createRequire(join(resolve(process.env.RACE_NPM || '.'), 'x.js')), load = (n) => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await load('@gltf-transform/core'), { ALL_EXTENSIONS } = await load('@gltf-transform/extensions'), F = await load('@gltf-transform/functions');
const { MeshoptSimplifier, MeshoptEncoder } = await load('meshoptimizer'), sharp = (await load('sharp')).default; await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
const [, , SRC, OUT] = process.argv, io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const LIST = [['covered_car', 'car', 2600, 1], ['tool_cart', 'cart', 1500, 1], ['steel_frame_shelves_01', 'shelf', 420, 1]]; let doc = null;
for (const [name, id, tris] of LIST) {
  const d = await io.read(join(SRC, name, 'm.gltf')), root = d.getRoot(), all = root.listMaterials(), mat = all[0];
  for (const m of all) { m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setMetallicFactor(0).setRoughnessFactor(0.8); } root.listMeshes().forEach((m) => m.listPrimitives().forEach((p) => { p.setAttribute('TANGENT', null); p.setMaterial(mat); }));
  await d.transform(F.flatten(), F.join({ keepNamed: false }), F.prune(), F.weld()); for (const m of root.listMeshes()) for (const p of m.listPrimitives()) F.simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: Math.min(1, tris / (p.getIndices().getCount() / 3)), error: 0.03 });
  const n = root.listNodes().filter((x) => x.getMesh()); if (n.length !== 1) throw new Error(name + ': ' + n.length + ' Teile'); n[0].setName(id);
  if (!doc) doc = d; else { F.mergeDocuments(doc, d); const [a, b] = doc.getRoot().listScenes(); b.listChildren().forEach((x) => a.addChild(x)); b.dispose(); }
}
await doc.transform(F.unpartition(), F.prune(), F.textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 78, resize: [512, 512] }), F.meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(OUT, doc); console.log(OUT, (statSync(OUT).size / 1024).toFixed(0) + ' KB', doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => n.getName() + ' ' + n.getMesh().listPrimitives().reduce((a, p) => a + p.getIndices().getCount() / 3, 0) + ' ' + JSON.stringify(F.getBounds(n))).join(', '));
