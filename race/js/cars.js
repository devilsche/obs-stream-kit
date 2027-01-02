/* Race – Automodelle: laden (einmal je Typ), Lack und Schäden je Auto, drei Detailstufen, Räder nach der Physik stellen.
 *   make(tpl, color) → { root, pose(v, car, cam, me), setColor, dent(treffer), heal(), bumper(vorn), wheel(n), cockpit(an, Spiegelbild), free } */
import { DRY, WX } from './weather.js';   // bei Regen brennt das Rücklicht
import { wear } from './wear.js';
import { patina, ready as metal } from './patina.js';
import { link, linked, rig } from './linkage.js';
import { SPECS } from './specs.js';
import * as THREE from 'three';
import { ease } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { shade, fill } from './shade.js';
import { ao } from './ao.js';
import { cabin, KIND, ready } from './cabin.js';
import { dents, hurtable, MAXD, MAXH } from './damage.js';
import { createDash, MIRUV } from './dash.js';
import { createMedia } from './media.js';
import { fit } from './fitout.js';
import { rimOf } from './driver.js';
import { pedals, trim } from './pedals.js';
import { deck, free } from './deck.js';
import { createWipers, strip } from './wipers.js';
const TPL = new Map(), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), IDS = ['FL', 'FR', 'RL', 'RR'];
const Q = new THREE.Quaternion(), QX = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

const EXT = new THREE.Vector3();
// Corvette: die hellen Startnummernkreise auf Türen und Haube sind eigene Blechstücke ohne Lack darunter. Sie bekommen den Lack des nächsten Nachbarblechs
function patch(scene) {
  const L = []; scene.traverse((o) => { if (o.isMesh && /_ext$/.test(o.material.name) && o.material.userData.role === 'part' && !o.geometry.attributes.uv) L.push(o); });
  for (const o of L) { const s = o.parent.children.find((c) => c.isMesh && c.material.userData.role === 'paint' && c.geometry.attributes.uv); if (!s) continue; const p = o.geometry.attributes.position, q = s.geometry.attributes.position, u = s.geometry.attributes.uv, uv = new Float32Array(p.count * 2), spot = new Map(), w = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { w.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const key = w.z > 0.9 ? 'hood' : w.x > 0 ? 'left' : 'right'; let at = spot.get(key); if (at === undefined) { let best = 1e9; for (let k = 0; k < q.count; k++) { const d = (q.getX(k) - p.getX(i)) ** 2 + (q.getY(k) - p.getY(i)) ** 2 + (q.getZ(k) - p.getZ(i)) ** 2; if (d < best) { best = d; at = k; } } spot.set(key, at); } uv.set([u.getX(at), u.getY(at)], i * 2); }
    o.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); o.material = s.material; }
}
export async function load(id) {
  if (TPL.has(id)) return TPL.get(id);
  const p = Promise.all([loader.loadAsync('models/' + id + '.glb'), ready(), SPECS[id]?.patina && metal()]).then(([g]) => {
    g.scene.updateMatrixWorld(true); const d = g.scene.userData, seen = new Map(); let silver = null;
    if (id === 'vette') patch(g.scene);
    g.scene.traverse((o) => {
      if (!o.isMesh) return; const m = o.material, glass = /^mir[LCRWX]/.test(part(o)), role = glass ? 'mirror' : m.name === 'phong1' ? 'accent' : m.userData.role || 'part'; o.userData.role = role; if (m.userData.away) o.userData.away = true;
      if (glass) { o.material = (silver ||= tune(m, role)); flat(o, null); return; }   // Spiegelglas trägt eigene Texturkoordinaten: mit dem Material des Modells läge dessen Farbtafel oder der Lack darauf
      if (!seen.has(m)) seen.set(m, role === 'paint' && SPECS[id]?.matt ? Object.assign(tune(m, role), { clearcoat: 0.12, clearcoatRoughness: 0.5, roughness: 0.66, metalness: 0.05 }) : tune(m, role)); o.material = seen.get(m);   // matter Lack (Armeelaster)
      if (/^(body|steer)/.test(part(o))) { flat(o, /^steer/.test(part(o)) ? d.steer.c : null); if (/^lod0/.test(o.parent.name) || /^lod0/.test(o.parent.parent.name)) trim(id, o.geometry); if (/^body/.test(part(o)) && !/^(glass|paint)$/.test(role)) strip(id, o); }
      else if (/^hub/.test(part(o))) { const [, k, b] = part(o).match(/^hub([FR][LR])(2?)/), w = d.wheels[k], t = d.twin?.[k]; flat(o, [w.vx ?? w.x, w.y, t ? t[b ? 1 : 0][1] : w.z]); }   // Bremssattel: Ursprung in der Radmitte
      // Außenteile ab etwa Handbreite werfen mit; einseitiges Blech zählt von beiden Seiten, sonst fehlen Dach und Haube in der Schattenkarte und die Sonne scheint durch
      o.geometry.boundingBox || o.geometry.computeBoundingBox(); const ext = o.geometry.boundingBox.getSize(EXT), outer = /^(part|accent|lamp|red|orange|clear)$/.test(role) && !m.userData.inner && !m.userData.away && Math.max(ext.x, ext.y, ext.z) > 0.5;
      const big = role === 'paint' || outer || /Base_|Carbon|3DWheel/.test(m.name) || /^(FL|FR|RL|RR)2?$/.test(part(o)) || (d.box.z1 - d.box.z0 > 5.2 && role === 'part' && !m.userData.inner); o.castShadow = big || role === 'glass' || (d.box.y1 > 1.7 && !!m.userData.inner); if (role === 'glass') o.customDepthMaterial = glassDepth(); else if (o.castShadow) o.material.shadowSide = THREE.DoubleSide; o.receiveShadow = role !== 'glass';
      if (/^(glass|red|orange|clear)$/.test(role)) o.renderOrder = 2;
    });
    rig(id, g.scene, part);
    return { id, scene: g.scene, wheels: d.wheels, box: d.box, steer: d.steer, twin: d.twin, mirrors: d.mirrors };
  }); TPL.set(id, p); return p;
}
// Modell samt Bildern aus dem Grafikspeicher nehmen; nur aufrufen, wenn kein Auto davon mehr steht (garage.js trim)
export async function unload(id) {
  const p = TPL.get(id); if (!p) return; TPL.delete(id); let t; try { t = await p; } catch { return; }
  t.scene.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [o.material].flat()) { for (const k in m) if (m[k] && m[k].isTexture && !m[k].userData.plain) m[k].dispose(); m.dispose(); } });
}
// Teil, zu dem ein Netz gehört (mehrere Materialien = eigene Netze unter dem Knoten)
const part = (o) => (/^lod/.test(o.parent.name) ? o.name : o.parent.name);
// verdichtete Koordinaten in Autoachsen umrechnen (Dellen rechnen in Metern); steer: Ursprung in der Nabe
function flat(o, c) {
  const g = o.geometry.clone(), p = o.geometry.attributes.position, A = new Float32Array(p.count * 3), v = new THREE.Vector3(), node = /^lod/.test(o.parent.name) ? o : o.parent; node.updateMatrix(); const M = o === node ? node.matrix : (o.updateMatrix(), new THREE.Matrix4().multiplyMatrices(node.matrix, o.matrix)); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); if (c) v.sub(o.userData.c0 || (o.userData.c0 = new THREE.Vector3(...c))); v.toArray(A, i * 3); }
  delete o.userData.c0; g.setAttribute('position', new THREE.BufferAttribute(A, 3)); g.boundingSphere = g.boundingBox = null; g.computeBoundingSphere(); o.geometry = g; o.userData.flat = true;
}
function tune(m, role) {
  let n;
  if (role === 'paint') { n = new THREE.MeshPhysicalMaterial({ map: m.userData.livery ? m.map : null, normalMap: m.userData.relief ? m.normalMap : null, color: 0xaa1111, metalness: 0.35, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 0.9 }); if (m.userData.seal && n.map) n.userData.seal = true; }
  else if (role === 'accent') n = new THREE.MeshPhysicalMaterial({ color: 0x0c0d10, metalness: 0.2, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 });
  else if (role === 'glass') n = new THREE.MeshStandardMaterial({ color: 0x0b1012, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.42, envMapIntensity: 1.35, depthWrite: false });
  else if (role === 'red') n = new THREE.MeshStandardMaterial({ color: 0x8a0505, roughness: 0.12, transparent: true, opacity: 0.72, emissive: 0xff0010, emissiveIntensity: 0.05 });
  else if (role === 'clear') n = new THREE.MeshStandardMaterial({ color: 0xdfe6ea, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.3, envMapIntensity: 1.3, depthWrite: false });
  else if (role === 'tail') n = new THREE.MeshStandardMaterial({ color: 0xa81410, map: m.map, emissiveMap: m.map, emissive: 0xff0010, emissiveIntensity: 0.05, metalness: 0.2, roughness: 0.2 });   // Rückleuchten mit eigenem Bild
  else if (role === 'orange') n = new THREE.MeshStandardMaterial({ color: 0xc25a06, roughness: 0.15, transparent: true, opacity: 0.6 });
  else if (role === 'mirror') n = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.04 });
  else {
    n = new THREE.MeshStandardMaterial({ name: m.name, map: m.map, normalMap: m.normalMap, normalScale: m.normalScale, metalnessMap: m.metalnessMap, roughnessMap: m.roughnessMap, metalness: m.metalness, roughness: Math.max(0.25, m.roughness), color: m.color, alphaTest: m.transparent ? 0.4 : 0, side: m.side });
    if (/Grille|Interior|SeatBelt|Engine/i.test(m.name) || m.userData.inner) n.metalness = Math.min(n.metalness, 0.35);
    if (m.userData.inner) n.roughness = Math.max(0.55, n.roughness);
    if (/Wheel/.test(m.name)) { n.metalness = Math.min(n.metalness, 0.75); n.roughness = Math.max(0.38, m.roughness); }
  }
  // glatter Kunststoff ohne eigenes Relief bekommt eine feine Narbung; Glas, Anzeigen, Schrift und Metall nicht
  const inside = n.isMeshStandardMaterial && (m.userData.inner || /Interior/i.test(m.name)) && !/^(glass|clear|red|orange|mirror|tail|paint)$/.test(role), cb = m.userData.cabin || (inside && !m.normalMap && m.metalness < 0.5 && m.roughness > 0.3 && !m.transparent && !/glass|screen|display|gauge|instr|dial|logo|badge|emblem|label|text|decal|chrome|metal|light|led|mirror|belt|seat/i.test(m.name) ? { s: 'grain', c: 'keep', auto: true } : null); if (cb) { if (cb.c !== 'keep') { n.map = n.normalMap = n.metalnessMap = n.roughnessMap = null; if (cb.c) n.color.set(cb.c); } n.metalness = 0; n.roughness = cb.auto ? Math.max(0.5, n.roughness) : KIND[cb.s][3]; n.userData.cabin = cb; }
  if (role === 'paint' || role === 'accent') fill(n, false); else if (n.isMeshStandardMaterial && !/^(glass|clear|red|orange|mirror|tail)$/.test(role)) fill(n);
  n.name = m.name; n.userData.role = role; n.userData.inner = m.userData.inner || /Interior|SeatBelt|Engine/i.test(m.name); return n;
}
// hohe, schmale Außenspiegel (Lastwagen) zeigen einen schmalen Streifen neben dem Aufbau, damit nichts gestaucht wird
function glassUV(tpl, k) { const m = tpl.mirrors?.['LCRWX'.indexOf(k[3])], [a, b, y0, y1] = MIRUV[k]; if (!m || /mir[CWX]/.test(k) || m.h < m.w * 1.05) return MIRUV[k]; const d = (y1 - y0) * m.w / m.h / 4; return k === 'mirL' ? [0.425 - d, 0.425, y0, y1] : [0.575, 0.575 + d, y0, y1]; }
// Einfedern im Bild: läuft weich gegen den Platz im Radkasten (spec.room), damit kein Rad durchs Blech kommt
const squash = (c, r) => { const k = r * 0.6; return !r || c <= k ? c : k + (r - k) * (1 - Math.exp(-(c - k) / (r - k))); };
const clampY = (x) => Math.max(-0.1, Math.min(0.1, x));   // Federweg der zweiten Hinterachse gegenüber der Mitte
// Bodenschatten: weicher Fleck unter dem Auto und je Rad ein dunkler Aufstand; liegt auf der Fahrbahn und verblasst, wenn Rad oder Auto abheben
const AZ = new THREE.Vector3(0, 0, 1), GQ = new THREE.Quaternion(), GM = new THREE.Matrix4(), GN = new THREE.Vector3(), GF = new THREE.Vector3(), GR = new THREE.Vector3();
function ground(box, tpl) {
  const q = [[0, (box.z0 + box.z1) / 2, box.x * 1.18, (box.z1 - box.z0) * 0.56]]; for (const k of IDS) { const w = tpl.wheels[k]; for (const z of tpl.twin?.[k]?.map((t) => t[1]) || [w.z]) q.push([w.x, z, w.w * 0.95, w.r * 0.95, IDS.indexOf(k)]); }
  const P = [], U = [], I = [], col = new Float32Array(q.length * 16).fill(1); q.forEach(([x, z, a, b], n) => { for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + i * a, n ? 0.004 : 0, z + j * b); U.push((i + 1) / 2, (j + 1) / 2); } const k = n * 4; I.push(k, k + 2, k + 1, k, k + 3, k + 2); });
  const g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(col, 4); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', at); g.setIndex(I);
  const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: blob(), color: 0x05060a, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); o.renderOrder = 1; o.frustumCulled = false;
  return { o, pose(v, car, dm, root) {
    if (v.gy === undefined) return; GN.set(-v.gx, 1, -v.gz).normalize(); GF.set(0, 0, 1).applyQuaternion(root.quaternion).addScaledVector(GN, -GF.dot(GN)); if (GF.lengthSq() < 1e-4) return; GF.normalize(); GR.crossVectors(GN, GF); GM.makeBasis(GR, GN, GF); GQ.copy(root.quaternion).invert();
    o.position.set(0, v.gy + 0.022 - v.y, 0).applyQuaternion(GQ); o.quaternion.setFromRotationMatrix(GM).premultiply(GQ);
    const lift = Math.max(0, v.y - v.gy); q.forEach((e, n) => { let a = 1 - Math.min(1, lift / 1.1); if (n) { const k = e[4], w = tpl.wheels[IDS[k]]; GR.set(w.x, car.attach[k] - v.susp[k] - w.r, w.z).applyQuaternion(root.quaternion); const h = GR.y + v.y - (v.gy + GR.x * v.gx + GR.z * v.gz); a = dm.lost[k] ? 0 : 0.85 * (1 - Math.min(1, Math.max(0, h - 0.015) / 0.16)); } for (let i = 0; i < 4; i++) col[(n * 4 + i) * 4 + 3] = a; }); at.needsUpdate = true;
  } };
}
let glassShade;   // Glas wirft halben Schatten: jeder zweite Punkt der Schattenkarte, die Weichzeichnung macht daraus einen gleichmäßigen Ton
const glassDepth = () => { if (!glassShade) { glassShade = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); glassShade.onBeforeCompile = (p) => { p.fragmentShader = p.fragmentShader.replace('void main() {', 'void main() {\n if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < .5) discard;'); }; } return glassShade; };
let blobTex;
function blob() { if (blobTex) return blobTex; const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), im = x.createImageData(64, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) { const u = Math.max(0, Math.abs(i / 31.5 - 1) - 0.42) / 0.58, v = Math.max(0, Math.abs(j / 63.5 - 1) - 0.55) / 0.45, d = Math.max(0, 1 - Math.hypot(u, v)); im.data[(j * 64 + i) * 4 + 3] = 215 * d * d * (3 - 2 * d); } x.putImageData(im, 0, 0); return (blobTex = new THREE.CanvasTexture(c)); }

const WIPER = shade(new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.55, metalness: 0.15, envMapIntensity: 0.7 }));
const HULL = (n) => /^(body|steer|mir|hub)/.test(n), core = shade(new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.85, metalness: 0.3 })), alu = shade(new THREE.MeshStandardMaterial({ color: 0x8b9095, roughness: 0.45, metalness: 0.9 }));
// Kasten um die lackierten Flächen: [z hinten, z vorn, y unten, y oben, halbe Breite]; mask = wo die Seite Blech hat (Bug links, oben zuerst)
const MW = 160, MH = 64;
function paintBox(tpl) {
  if (tpl.skin) return tpl.skin; const b = new THREE.Box3(), v = new THREE.Vector3(), lod = tpl.scene.getObjectByName('lod0'); tpl.scene.updateMatrixWorld(true);
  lod.traverse((o) => { if (!o.isMesh || o.userData.role !== 'paint' || !/^body/.test(part(o))) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i); if (!o.userData.flat) v.applyMatrix4(o.matrixWorld); b.expandByPoint(v); } });
  if (b.isEmpty()) return (tpl.skin = [tpl.box.z0, tpl.box.z1, 0.2, tpl.box.y1, tpl.box.x]);
  const s = [b.min.z, b.max.z, b.min.y, b.max.y, Math.max(b.max.x, -b.min.x)], M = new Uint8Array(MW * MH), far = new Float32Array(MW * MH).fill(-9), N = new THREE.Vector3(), E = new THREE.Vector3(), P = [0, 1, 2].map(() => new THREE.Vector3());
  lod.traverse((o) => { if (!o.isMesh || !/^body/.test(part(o))) return; const own = o.userData.role === 'paint', p = o.geometry.attributes.position, I = o.geometry.index; if (!I) return;   // auch Scheiben, Leisten und Gitter: was davorliegt, zählt nicht als Blech
    for (let i = 0; i < I.count; i += 3) { P.forEach((q, k) => { q.fromBufferAttribute(p, I.getX(i + k)); if (!o.userData.flat) q.applyMatrix4(o.matrixWorld); }); const [A, B, C] = P; if (A.x < 0.3 * s[4]) continue; N.subVectors(B, A).cross(E.subVectors(C, A)); const side = own && Math.abs(N.x) > 0.5 * N.length(), X = (A.x + B.x + C.x) / 3; const u = (q) => (s[1] - q.z) / (s[1] - s[0]) * MW, w = (q) => (s[3] - q.y) / (s[3] - s[2]) * MH, ax = u(A), ay = w(A), bx = u(B), by = w(B), cx = u(C), cy = w(C), D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-4) continue;
      for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(MH - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(MW - 1, Math.max(ax, bx, cx)); x++) { const px = x + 0.5 - ax, py = y + 0.5 - ay, e = (px * (cy - ay) - (cx - ax) * py) / D, f = ((bx - ax) * py - px * (by - ay)) / D; if (e >= -0.02 && f >= -0.02 && e + f <= 1.02) { const k = y * MW + x; if (X > far[k] + 0.012) { far[k] = X; M[k] = side ? 1 : 0; } else if (X > far[k] - 0.012 && side) M[k] = 1; } } } });
  s.mask = { w: MW, h: MH, m: M }; return (tpl.skin = s);
}
// Aufkleber im Lack statt als Fläche davor (nichts flackert, Dellen gehen mit): Haube von oben, Oberkante zur Scheibe; darunter die Folierung
function decal(m, U) {
  const f = m.onBeforeCompile, k = m.customProgramCacheKey.bind(m); m.onBeforeCompile = (s, r) => { f.call(m, s, r); s.uniforms.stT = U.t; s.uniforms.stR = U.r; s.uniforms.sdT = U.dt; s.uniforms.sdR = U.dr; s.uniforms.sdX = U.dx; s.uniforms.sdA = U.da; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D stT; uniform vec4 stR; uniform sampler2D sdT; uniform vec4 sdR; uniform float sdX, sdA; varying float vUp;').replace('#include <map_fragment>', '#include <map_fragment>\n vec2 stU = vec2(vOp.x - stR.x, stR.y - vOp.z) / stR.z + .5; vec4 stC = texture2D(stT, stU); if (stR.w > .5 && vUp > .45 && min(stU.x, stU.y) > 0. && max(stU.x, stU.y) < 1.) diffuseColor.rgb = mix(diffuseColor.rgb, stC.rgb, stC.a);\n if (sdA > .5) { float t = clamp((vOp.z - sdR.x) / (sdR.y - sdR.x), .002, .998), h = clamp((vOp.y - sdR.z) / (sdR.w - sdR.z), .004, .996), w = clamp(vOp.x / sdX * .5 + .5, .004, .996); vec4 sdS = vOp.x > 0. ? texture2D(sdT, vec2(1. - t, (h + 2.) / 3.)) : texture2D(sdT, vec2(t, (h + 1.) / 3.)), sdO = texture2D(sdT, vec2(1. - t, w / 3.)), sdC = mix(sdS, sdO, smoothstep(.62, .8, vUp)); diffuseColor.rgb = mix(diffuseColor.rgb, sdC.rgb, sdC.a' + (m.userData.seal ? ' * smoothstep(.12, .4, sampledDiffuseColor.g)' : '') + '); }'); }; m.customProgramCacheKey = () => 'decal' + (m.userData.seal ? 's' : '') + k(); return m;
}
let clearTex; const NOTEX = () => (clearTex ||= new THREE.DataTexture(new Uint8Array(4), 1, 1));
export function make(tpl, color, spec) {
  const hub = { value: new THREE.Vector4() }, root = new THREE.Group(), lods = [], own = [], D = dents(), { box } = tpl, paint = [], brake = [], hood = spec?.hood || [box.z1 - 0.75, 0.6], ST = { t: { value: NOTEX() }, r: { value: new THREE.Vector4(0, hood[0], hood[1], 0) }, dt: { value: NOTEX() }, dr: { value: new THREE.Vector4() }, dx: { value: 1 }, da: { value: 0 } }; let nd = 0, dash = null, media = null, mir = null, gone = [0, 0, 0, 0], out = [false, false];
  const cab = spec?.cls === 'truck' && tpl.steer && box.z1 - tpl.steer.c[2] < 1.6;   // Frontlenker: das Armaturenbrett sitzt direkt hinter dem Blech; die Einbauten davor gehen nicht mit, also bleibt der Innenraum stehen
  const cl = tpl.scene.clone(true), mats = new Map(), tint = (m, k) => { const c = m.clone(); c.userData = { role: k, inner: m.userData.inner, cabin: m.userData.cabin, rain: !!spec?.airy }; return c; };
  cl.traverse((o) => { if (!o.isMesh) return; const k = o.userData.role, n = part(o), hull = /^body/.test(n), key = o.material.uuid + hull + (n === 'steer'); if (!mats.has(key)) { let m = tint(o.material, k); if (hull && !(cab && m.userData.inner)) hurtable(m, D, k === 'paint' || k === 'accent' ? 'paint' : k === 'glass' ? 'glass' : k === 'red' || k === 'tail' ? 'lamp' : 'part'); if (hull && k === 'paint') decal(m, ST); cabin(m, n === 'steer'); ao(m, o.geometry, { wheel: /^(hub)?[FR][LR]2?$/.test(n), bus: spec?.cls === 'bus' || spec?.body === 'bus' }); if (spec?.wear) wear(m, spec.wear, { wheel: /^(hub)?[FR][LR]2?$/.test(n), rust: spec.rust, oxid: spec.oxid }); if (spec?.patina) patina(m, spec.patina); if (hull && linked(tpl.id)) link(m, hub); shade(m); if (k === 'paint') { m.color.set(color); paint.push(m); } if (k === 'red' || k === 'tail') brake.push(m); own.push(m); mats.set(key, m); } o.material = mats.get(key); });
  for (let l = 0; l < 3; l++) {
    const g = cl.getObjectByName('lod' + l); root.add(g); const parts = {}; [...g.children].forEach((c) => { c.name = c.name.replace(/_\d+$/, ''); parts[c.name] = c; if (HULL(c.name)) { c.position.set(0, 0, 0); c.quaternion.identity(); c.scale.set(1, 1, 1); c.traverse((o) => { if (o !== c) { o.position.set(0, 0, 0); o.scale.set(1, 1, 1); o.quaternion.identity(); } }); } });
    if (parts.steer) parts.steer.position.set(...tpl.steer.c); lods.push({ g, parts }); g.visible = l === 0;
  }
  // Scheibenwischer: je Auto ein Netz für die nahe und mittlere Stufe; die Tropfen auf dem Glas kennen ihre Lage
  const wm = hurtable(WIPER.clone(), D, 'part'), wipe = createWipers(tpl.id, wm); own.push(wm); if (wipe) { root.add(wipe.root); for (const m of own) if (m.userData.role === 'glass') m.userData.wipe = wipe.u; }
  const extra = fit(tpl.id, () => rimOf(tpl)); if (extra) { lods[0].g.add(extra.body); lods[0].parts.steer.add(extra.steer); } const ped = pedals(tpl.id); if (ped) lods[0].g.add(ped.root);
  // was hinter einer abgerissenen Stoßstange sichtbar wird: Kühler und Träger
  // Abreißhöhe: Anteil der Wagenhöhe, bei Bussen, Lkw und Kastenwagen gedeckelt (sonst fehlt die ganze Nase); der Kühler dahinter füllt die Öffnung
  const tall = box.y1 - box.y0, rip = [Math.min(tall * 0.36, 0.58), Math.min(tall * 0.42, 0.62)];
  const guts = [1, -1].map((sd, i) => {
    const g = new THREE.Group(), big = tall > 1.45, h = big ? rip[i] + 0.06 : 0.3, w = box.x * (big ? 1.44 : 1.2), z = sd > 0 ? box.z1 - (big ? 0.52 : 0.62) : box.z0 + (big ? 0.44 : 0.46), y = box.y0 + (big ? h / 2 + 0.04 : 0.24);
    const add = (mat, x, yy, zz, a, b, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), mat); m.position.set(x, yy, zz); g.add(m); own.push(m.geometry); };
    add(core, 0, y, z, w, h, 0.08); add(alu, 0, big ? box.y0 + 0.16 : box.y0 + 0.3, z + sd * 0.12, big ? w : box.x * 1.25, 0.09, 0.07);
    if (big) { add(alu, 0, box.y0 + h, z + sd * 0.06, w, 0.05, 0.06); for (const x of [-0.36, 0.36]) add(alu, x * w, y, z + sd * 0.06, 0.06, h, 0.05); }
    g.visible = false; root.add(g); return g;
  });
  D.cut.value.set(box.z1 - 0.4, box.y0 + rip[0], box.z0 + 0.32, box.y0 + rip[1]);
  const sh = ground(box, tpl); root.add(sh.o); own.push(sh.o.material, sh.o.geometry);
  const o = { root, lods, tpl, lod: 0, prev: new THREE.Matrix4(), now: new THREE.Matrix4(), D, spin: [] }, AX = tpl.steer ? new THREE.Vector3(...tpl.steer.axis).normalize() : null, hand = { x: 0, v: 0 };
  o.wipe = wipe;
  o.pose = (v, car, cam, me, dt = 0) => {
    o.prev.copy(o.now); root.position.set(v.x, v.y, v.z); root.quaternion.set(v.qx, v.qy, v.qz, v.qw); root.updateMatrix(); root.matrixWorld.copy(root.matrix); o.now.copy(root.matrix);
    const d = cam.position.distanceTo(root.position), l = me || d < 16 ? 0 : d < 70 ? 1 : 2; if (l !== o.lod) { lods[o.lod].g.visible = false; lods[l].g.visible = true; o.lod = l; if (o.driver) o.driver.lod(l); seat(); }
    const P = lods[l].parts, dm = car.dmg; let ns = 0, st = v.steer, turn = 0;
    // Lenkung: bei Tempo 1:7, zum Anschlag hin direkter (1:3), damit eine knappe halbe Umdrehung reicht; nie schneller, als Hände drehen. Die Räder hängen am Lenkrad: ihr Bild folgt seiner Stellung
    if (P.steer) { const a = Math.abs(v.steer), g = tpl.steer.grips; turn = ease(hand, g ? -v.steer : -v.steer * 7 / (1 + 0.93 * a), 20, dt, 7.5); st = g ? -turn : -turn / (7 - 0.93 * Math.abs(turn)); }
    // Lage und Drehung der Räder für die Bewegungsunschärfe (post.js): Mitte, Halbmesser, Achse, halbe Breite, Drehung seit dem letzten Bild
    const roll = (n, x, y, z, w) => { if (dm.lost[n] || Math.abs(x) < 0.05 && n % 2) return; const s = (o.spin[ns] ??= {}), f = n < 2 ? st : 0; let d = v.rot[n] - (s.rot ?? v.rot[n]); d += Math.PI * 2 * Math.round(((car.fwd || 0) / w.r * dt - d) / (Math.PI * 2)); s.rot = v.rot[n]; s.x = x; s.y = y; s.z = z; s.r = w.r; s.w = w.w / 2; s.ax = Math.cos(f); s.az = Math.sin(f); s.turn = d; ns++; };
    for (let n = 0; n < 4; n++) {
      const tw = n > 1 && tpl.twin, w = tpl.wheels[IDS[n]], y = w.y + squash(car.attach[n] - v.susp[n] - w.y, car.spec.room?.[n >> 1]), a = P[IDS[n]], h = P['hub' + IDS[n]], bent = (1 - dm.wheel[n]) * (n % 2 ? -0.7 : 0.7); if (gone[n] && !dm.lost[n]) gone[n] = 0; hub.value.setComponent(n, dm.lost[n] ? 0 : y - w.y);
      Q.setFromAxisAngle(Y, (n < 2 ? -st : 0) + bent * 0.35); if (bent) Q.multiply(QX.setFromAxisAngle(Z, -bent)); if (tw) { // Doppelachse: beide Räder folgen dem Boden, der durch Vorder- und Hinterrad bekannt ist
        const s = tw[IDS[n]], f = tpl.wheels[IDS[n - 2]], yf = car.attach[n - 2] - v.susp[n - 2] - f.r; if (s) { const k = (yf - y + w.r) / (f.z - w.z); QX.setFromAxisAngle(X, v.rot[n]); for (const [nm, z] of s) { const yy = y + clampY(k * (z - w.z)); roll(n, w.x, yy, z, w); const g = P[nm], hb = P['hub' + nm]; if (g) { g.visible = !dm.lost[n]; g.position.set(w.x, yy, z); g.quaternion.copy(Q).multiply(QX); } if (hb) { hb.position.set(w.x, yy, z); hb.quaternion.copy(Q); } } continue; } }
      if (w.cam) Q.multiply(QX.setFromAxisAngle(AZ, w.cam));   // Sturz außerhalb der Drehung, sonst eiert das Rad
      const wx = w.vx ?? w.x; roll(n, wx, y, w.z, w); if (a) { a.visible = !dm.lost[n] && !(n === 0 && w.vx !== undefined && dm.lost[1]); a.position.set(wx, y, w.z); a.quaternion.copy(Q).multiply(QX.setFromAxisAngle(X, v.rot[n])); } if (h) { h.position.set(wx, y, w.z); h.quaternion.copy(Q); }
    }
    o.spin.length = ns;
    if (P.steer) { P.steer.quaternion.setFromAxisAngle(AX, turn); if (o.driver) { o.driver.pose(turn, car, dt); if (ped && l === 0 && o.driver.step) ped.set(o.driver.step); } }
    if (dash) dash.draw(car, dt); if (media) media.draw(car, dt);
    if (wipe) o.turned = wipe.set(dt, car.speed || 0, WX.wet && !DRY.value && !dm.wreck, l < 2);
    sh.pose(v, car, dm, root); const on = dm.wreck ? 0 : car.brake > 0.1 ? 0.9 : WX.wet || WX.night ? 0.34 : 0.05; for (const m of brake) m.emissiveIntensity = on * (dm.zone[1] > 0.55 ? 0.12 : 1);
  };
  /* ---- Schäden ---- */
  const A = D.a.value, B = D.b.value, V = new THREE.Vector3();
  o.dent = (h) => {
    const s = Math.min(1, h.dv / 20), dep = 0.02 + 0.013 * h.dv + 0.12 * s * s, rad = 0.3 + 0.55 * s; let k = -1; for (let i = 0; i < nd; i++) if (V.set(A[i].x - h.x, A[i].y - h.y, A[i].z - h.z).length() < 0.4) k = i;
    if (k < 0) { if (nd < MAXD) k = nd++; else { let m = 9; for (let i = 0; i < MAXD; i++) if (B[i].w < m) { m = B[i].w; k = i; } } A[k].set(h.x, h.y, h.z, rad); B[k].set(0, 0, 0, 0); } D.n.value = nd;
    A[k].w = Math.max(A[k].w, rad); V.set(h.nx, h.ny * 0.4 - 0.1, h.nz).normalize().multiplyScalar(dep).add(B[k]); if (V.length() > 0.4) V.setLength(0.4); B[k].set(V.x, V.y, V.z, Math.min(1, B[k].w + 0.12 + s * 0.95));
    if (h.dv > 5) D.glass.value = Math.min(1, D.glass.value + (h.dv - 5) * 0.045);
  };
  // Einschuss: p = Eintritt, d = Richtung, beides in Autoachsen; die ältesten Löcher werden ersetzt
  let nh = 0; o.hole = (p, d) => { const i = nh++ % MAXH; D.hp.value[i].set(p.x, p.y, p.z, 0.013 + 0.007 * Math.random()); D.hd.value[i].copy(d); D.hn.value = Math.min(nh, MAXH); };
  o.heal = () => { nh = 0; D.hn.value = 0; nd = 0; D.n.value = 0; D.glass.value = 0; D.off.value.set(0, 0); out = [false, false]; guts[0].visible = guts[1].visible = false; };
  const loose = (src, side) => { const g = new THREE.Group(), mm = []; src.traverse((c) => { if (!c.isMesh || !/paint|accent|part/.test(c.userData.role) || c.material.userData.inner) return; const m = side ? hurtable(tint(c.material, c.userData.role), { ...D, n: { value: nd }, a: { value: A.map((x) => x.clone()) }, b: { value: B.map((x) => x.clone()) }, cut: { value: D.cut.value.clone() } }, c.userData.role === 'part' ? 'part' : 'paint', side) : c.material; if (side) { m.side = THREE.DoubleSide; shade(m); mm.push(m); } const n = new THREE.Mesh(c.geometry, m); n.castShadow = true; g.add(n); if (!side) { n.scale.copy(c === src ? c.scale : src.scale); } }); return [g, () => mm.forEach((m) => m.dispose())]; };
  // Ersatzteile zum Vorwärmen: abgerissene Stoßstangen haben eigene Shader; ohne diese unsichtbaren Muster entstünden sie erst beim Aufprall (Ruckler)
  let spares = null; o.spare = () => { if (spares) return; spares = [-1, -2].map((s) => loose(lods[1].parts.body, s)); for (const [g] of spares) { g.visible = false; root.add(g); } };
  // Stoßstange als eigenes Teil; der Drehpunkt liegt in ihrer Mitte
  o.bumper = (front) => { const i = front ? 0 : 1; if (out[i]) return null; out[i] = true; const [g, free] = loose(lods[1].parts.body, front ? -1 : -2), C = D.cut.value, z = front ? (box.z1 + C.x) / 2 : (box.z0 + C.z) / 2, y = box.y0 + 0.2, p = new THREE.Group(); g.children.forEach((c) => c.position.set(0, -y, -z)); p.add(g); p.position.set(0, y, z).applyQuaternion(root.quaternion).add(root.position); p.quaternion.copy(root.quaternion); D.off.value.setComponent(i, 1); guts[i].visible = true; return [p, free]; };
  o.wheel = (n) => { if (gone[n]) return null; gone[n] = 1; const w = tpl.wheels[IDS[n]], [g, free] = loose(lods[0].parts[IDS[n]], 0), tw = n > 1 && tpl.twin?.[IDS[n]], one = (g, z) => { const p = new THREE.Group(); p.add(g); p.position.set(w.x * 1.15, w.y + 0.1, z).applyQuaternion(root.quaternion).add(root.position); p.quaternion.copy(root.quaternion); return p; }, p = one(g, tw ? tw[0][1] : w.z);
    if (tw) p.userData.mate = one(loose(lods[0].parts[tw[1][0]], 0)[0], tw[1][1]);   // Doppelachse: das zweite Rad fliegt für sich (damage.js)
    return [p, free, w.r]; };
  /* ---- Cockpit ---- */
  // sucht sich eine freie Lackfläche; keep(liste) meldet, was Aufbauten verdecken
  let shut = []; const lay = () => { const s = free(deck(tpl, part), { z: hood[0], w: hood[1] }, shut); ST.r.value.set(s.x, s.z, s.w, 1); };
  o.sticker = (t) => { ST.t.value = t || NOTEX(); if (t) lay(); else ST.r.value.w = 0; }; o.keep = (l) => { shut = l; if (ST.r.value.w) lay(); };
  // Folierung (livery.js) über alle lackierten Flächen
  o.skin = paintBox(tpl); o.skin.lid ||= () => (tpl.lid ||= free(deck(tpl, part), { z: hood[0], w: hood[1] }, []));   // freie Fläche auf der Haube: { x, z, w }
  o.wrap = (t) => { const [z0, z1, y0, y1, x] = o.skin; ST.dt.value = t || NOTEX(); ST.dr.value.set(z0, z1, y0, y1); ST.dx.value = x; ST.da.value = t ? 1 : 0; };
  const seat = () => { if (o.driver && o.left) o.driver.root.visible = false; }; o.leave = (v) => { o.left = v; if (o.driver) { o.driver.lod(o.lod); seat(); } };   // ausgestiegen (Siegerehrung)
  // Fahrer: Ergebnis von seatMan/seatDuck (driver.js), sitzt in Autoachsen
  o.drive = (d) => { if (o.driver) o.driver.free(); o.driver = d; if (d) { root.add(d.root); d.lod(o.lod); } };
  // Außenblech hat nur eine Seite: wo innen keine Verkleidung davor liegt (Dach, Säulen, Türfugen), sähe man aus dem Cockpit ins Freie. Für die eigene Sicht bekommt es eine dunkle Rückseite
  let lining = null; const line = () => {
    const m = hurtable(new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 1, metalness: 0, side: THREE.BackSide }), D, 'part'), l = []; own.push(m);
    lods[0].g.traverse((c) => { if (c.isMesh && /^body/.test(part(c)) && /^(paint|accent|part)$/.test(c.userData.role) && !c.userData.away && !c.material.userData.inner && !c.material.transparent && !c.material.alphaTest && c.material.side === THREE.FrontSide) l.push(c); });
    return l.map((c) => { const b = new THREE.Mesh(c.geometry, m); b.castShadow = b.receiveShadow = false; c.add(b); return b; });
  };
  o.cockpit = (on, tex) => {
    if (on) lining ||= line(); if (lining) for (const b of lining) b.visible = on;
    if (o.driver) o.driver.cockpit(on); lods[0].g.traverse((c) => { if (c.userData.away) c.visible = !on; });   // Käfigrohre vor der Scheibe (Bauregel away)
    if (on && !dash && lods[0].parts.steer) { dash = createDash(tpl.id, o.spec || { rpm: [1000, 8000] }); lods[0].g.add(dash.group); } if (dash) dash.group.visible = on; if (on && extra) media ||= createMedia(extra.body); if (media) media.show(on);
    for (const k in MIRUV) { const m = lods[0].parts[k]; if (!m) continue; m.traverse((c) => { if (!c.isMesh) return; if (!c.userData.std) c.userData.std = c.material; if (on && tex) { if (!c.userData.glass) { const [a, b, y0, y1] = glassUV(tpl, k), g = c.geometry.clone(), u = g.attributes.uv, U = new Float32Array(u.count * 2); for (let i = 0; i < u.count; i++) { U[i * 2] = 1 - (a + (b - a) * u.getX(i)); U[i * 2 + 1] = y0 + (y1 - y0) * u.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); c.userData.glass = new THREE.MeshBasicMaterial({ map: tex, color: 0xd9dee2, fog: false }); c.geometry = g; own.push(g, c.userData.glass); } c.material = c.userData.glass; } else c.material = c.userData.std; }); }
  };
  o.setColor = (c) => paint.forEach((m) => m.color.set(c)); o.color = color; o.free = () => { if (wipe) wipe.free(); if (o.driver) o.driver.free(); root.removeFromParent(); own.forEach((m) => m.dispose()); if (dash) dash.free(); if (media) media.free(); if (ped) ped.free(); if (spares) spares.forEach(([g, free]) => { g.removeFromParent(); free(); }); };
  return o;
}
