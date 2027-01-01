/* Race – wer am Steuer sitzt: Rennfahrer (Modell aus scripts/build_race_driver.mjs) oder Gummiente (js/rubber-duck.js, alle Outfits).
 *   loadHippie(), seatHippie(H, tpl, spec, T, tone)  Hippie der Bulli-Klasse (scripts/build_race_hippie.mjs), tone = Nummer: 0 eigener Fahrer, 1… Gegner
 *   loadDriver()                        Modell laden (einmal); loadDuck() Enten-Bausteine laden (einmal)
 *   seat(tpl, spec, { who, outfit, tone, duck }) → { root, lod(n), cockpit(an), pose(turn, car, dt), free }
 *   step = Schalten und Treten dieses Bildes (shifter.js), danach stellt cars.js die eigenen Pedale (pedals.js)
 *   sticker(outfit)                     Bild der Ente mit weißem Rand für die Motorhaube
 * Ursprung des Fahrermodells = zwischen den Augen, Ruhehaltung = Fahrhaltung. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bend, frame, grip } from './pose.js';
import { cabin } from './cabin.js';
import { KNOB, createShift } from './shifter.js';
import { manual, stance, tread } from './pedals.js';
import { shade } from './shade.js';
import { windowLight } from './cablight.js';
const V = (a) => new THREE.Vector3(...(a || [0, 0, 0])), Q = () => new THREE.Quaternion(), HEAD = /^(hood|helm|lining|visor|trim)/;
// Farben je Fahrer: Flächen am Overall, Streifen am Helm, Helmschale
export const TONES = [['#47205c', '#f2b705', '#131318'], ['#7c1014', '#e9e9ec', '#e4e4e8'], ['#123c78', '#e6b412', '#0f2747'], ['#14603c', '#f0f0f0', '#e8e8ea'], ['#b4540c', '#17171a', '#17171a'], ['#5b6068', '#c4161c', '#c9ccd1']];

const CHIN = 0.24;   // Kopf gegenüber der Ruhehaltung des Modells nach vorn geneigt: Blick auf die Strecke, nicht in den Himmel
// Hände gehen bis gut 50° fest mit, danach gleitet der Kranz durch die Finger
export const REACH = [];   // Prüfliste: Knauf weiter weg als der Arm reicht (Auto, fehlende Meter)
const hold = (t) => { const a = Math.abs(t); return Math.sign(t) * (a < 0.9 ? a : 0.9 + 0.4 * (1 - Math.exp(-(a - 0.9) / 0.4))); };

/* ---------- Rennfahrer ---------- */
const REST = { clutch: 0, gas: 0, brake: 0, swap: 0 };
let man, hip;
const rig = (url) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then((g) => {
  const { piv, can, wrist } = g.scene.userData, bones = [], mesh = [], M = new THREE.Matrix4(), v = V();
  g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isBone) bones.push(o); if (o.isSkinnedMesh) mesh.push(o); }); const names = mesh[0].skeleton.bones.map((b) => b.name), rest = mesh[0].skeleton.bones.map((b) => ({ p: b.position.clone(), q: b.quaternion.clone() })), inv = rest.map((r) => new THREE.Matrix4().compose(r.p, r.q, V([1, 1, 1])).invert());
  for (const o of mesh) { // verdichtete Koordinaten in Meter zurückrechnen, dann genügt ein Skelett für alle Netze
    M.compose(rest[0].p, rest[0].q, V([1, 1, 1])).multiply(o.skeleton.boneInverses[0]); const p = o.geometry.attributes.position, A = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(A, i * 3); o.geometry.setAttribute('position', new THREE.BufferAttribute(A, 3)); o.geometry.computeBoundingSphere(); }
  const parts = mesh.map((o) => { const [, n, l] = /^(\w+?)_(\d)/.exec(o.name); return { n, l: +l, geo: o.geometry, mat: o.material }; });
  return { names, rest, inv, parts, piv: Object.fromEntries(Object.entries(piv).map(([k, a]) => [k, V(a)])), can, wrist: V(wrist) };
});
export const loadDriver = () => (man ||= rig('models/driver.glb'));
// out = steht draußen (Siegerehrung), sonst gilt das Licht im Auto
export function look(n, m, tone, out) {
  let o; const [suit, stripe, shell] = tone.map((c) => new THREE.Color(c));
  if (n === 'helm') {
    o = new THREE.MeshPhysicalMaterial({ color: shell, roughness: 0.32, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04 });
    o.onBeforeCompile = (s) => { s.uniforms.hA = { value: stripe }; s.uniforms.hB = { value: suit }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 hP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nhP = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 hP; uniform vec3 hA, hB;').replace('#include <color_fragment>', `#include <color_fragment>
        { float x = abs(hP.x), w = fwidth(hP.x) + .0004, top = smoothstep(.015, .03, hP.y + max(0., -hP.z - .08) * .8); float c = (1. - smoothstep(.026 - w, .026 + w, x)) * top, e = (1. - smoothstep(.0035 - w, .0035 + w, abs(x - .033))) * top; diffuseColor.rgb = mix(mix(diffuseColor.rgb, hB, c), hA, e);
          float b = hP.y + .118 + hP.z * .12; diffuseColor.rgb = mix(diffuseColor.rgb, hA, 1. - smoothstep(.004 - w, .004 + w, abs(b))); }`); }; o.customProgramCacheKey = () => 'helm';
  } else if (n === 'visor') o = new THREE.MeshPhysicalMaterial({ color: 0x08090c, roughness: 0.05, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.4 });
  else { o = new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalness: 0, roughness: m.roughness, color: m.color, side: n === 'suit' ? THREE.DoubleSide : m.side }); if (/^glove/.test(n)) { o.normalScale.set(1.25, 1.25); o.color.set(0xd4d4d8); }
    if (n === 'suit') { // die violetten Flächen der Textur bekommen die Farbe des Fahrers
      o.onBeforeCompile = (s) => { s.uniforms.sA = { value: suit }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 sA;').replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 c = diffuseColor.rgb; float k = smoothstep(.25, .6, (min(c.r, c.b) - c.g) / max(.004, max(c.r, c.b))); diffuseColor.rgb = mix(c, sA * (c.b / .107), k); }'); }; o.customProgramCacheKey = () => 'suit'; o.userData.cabin = { s: 'suit' }; cabin(o, true); } }
  o.name = n; return shade(out ? o : windowLight(o, 0.45));
}
// Kranz des Lenkrads aus dem Netz: Radius der Mittellinie und Lage entlang der Achse
export function rimOf(tpl) {
  if (tpl.rim) return tpl.rim; if (tpl.steer.grips) return (tpl.rim = { r: Math.abs(tpl.steer.grips[0]), c: V(tpl.steer.c), ax: V(tpl.steer.axis).normalize(), h: 0 });   // Lenker (Dreirad)
  const ax = V(tpl.steer.axis).normalize(), v = V(), pts = []; let R = 0; tpl.scene.traverse((o) => { if (!o.isMesh) return; const lod = /^lod/.test(o.parent.name) ? o.parent : o.parent.parent, n = /^lod/.test(o.parent.name) ? o.name : o.parent.name; if (lod.name !== 'lod0' || !/^steer/.test(n)) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const h = v.dot(ax), r = v.addScaledVector(ax, -h).length(); if (r < Math.max(0.23, tpl.steer.r)) { pts.push([r, h]); R = Math.max(R, r); } } });
  const o = pts.filter((q) => q[0] > R - 0.012), h = o.reduce((a, q) => a + q[1], 0) / (o.length || 1); return (tpl.rim = { r: R - 0.0145, c: V(tpl.steer.c).addScaledVector(ax, h), ax, h });
}
export function seatMan(D, tpl, spec, tone = TONES[0]) {
  const root = new THREE.Group(), own = [], bones = D.names.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.copy(D.rest[i].p); b.quaternion.copy(D.rest[i].q); root.add(b); return b; }), B = Object.fromEntries(bones.map((b) => [b.name, b])), sk = new THREE.Skeleton(bones, D.inv), mats = {}, list = [];
  for (const p of D.parts) { const key = p.n.replace(/[LR]$/, ''), m = (mats[key] ||= (D.look || look)(key, p.mat, tone)), o = new THREE.SkinnedMesh(p.geo, m); o.bind(sk, new THREE.Matrix4()); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = false; root.add(o); list.push({ o, l: p.l, head: (D.head || HEAD).test(p.n), only: p.n === 'hood' || p.n === 'lining' }); }
  own.push(...Object.values(mats)); const [mz, my, ms] = spec.man || [0, 0, 1]; root.position.fromArray(spec.eye).add(V([0, my, mz + (D.fwd || 0)])); root.scale.setScalar(ms); // Rücken an der Lehne, Größe passend zum Innenraum
  const R = rimOf(tpl), P = D.piv, C = D.can, E = root.position, wheel = R.c.clone().sub(E).divideScalar(ms), rr = R.r / ms, qa = Q(), qb = Q(), pos = V(), qh = Q(), w = V(), el = V(), h = V(), a = V(), b = V(), pole = V(), set = (n, p, q) => { B[n].position.copy(p); B[n].quaternion.copy(q); }, twist = Q(), up = V(), fl = V(), side = (v, s) => v.clone().multiply(V([1, 1, s])), base = {};
  // Vergleich mit der Ruhehaltung: Drehung jedes Knochens gegenüber dem fertigen Modell
  for (const s of 'LR') { const ff = (A, X, Y) => { const u = X.clone().sub(A), f = Y.clone().sub(X), n = V().crossVectors(u, f); return [frame(u, n).invert(), frame(f, n).invert()]; }; base['a' + s] = ff(P['S' + s], P['E' + s], P['H' + s]); base['l' + s] = ff(P['T' + s], P['K' + s], P['F' + s]); base['ar' + s] = B['ha' + s].quaternion.clone(); }
  /* Füße: links Kupplung oder Fußstütze, rechts Gas oder Bremse; Stellung je Auto aus pedals.js (Sohle auf der Trittfläche, Ferse am Boden). */
  const car3 = (v) => v.clone().multiplyScalar(ms).add(E).toArray(), ST = stance(tpl.id, ms, car3(P.TL), car3(P.TR)), idle = !ST && Object.fromEntries(['L', 'R'].map((s) => { const F = V(car3(P['F' + s])); return [s, { x: F.x, y: Math.max(F.y, tpl.box.y0 + 0.2), z: F.z, a: 0 }]; })), XX = V([1, 0, 0]), last = { L: '', R: '' }, f1 = {}, f2 = {};
  function leg(s, sd, f) { const key = f.x + ',' + f.y + ',' + f.z + ',' + f.a; if (key === last[s]) return; last[s] = key; const T = P['T' + s], q = twist.setFromAxisAngle(XX, -f.a); w.set(f.x, f.y, f.z).sub(E).divideScalar(ms); const l1 = T.distanceTo(P['K' + s]), l2 = P['K' + s].distanceTo(P['F' + s]); bend(T, w, l1, l2, pole.set(sd * 0.32, 1, 0.1), el); h.crossVectors(a.subVectors(el, T), b.subVectors(w, el)); set('th' + s, T, frame(a, h).multiply(base['l' + s][0])); set('sh' + s, el, frame(b, h).multiply(base['l' + s][1])); set('fo' + s, w, q); }
  function feet(k) {
    if (!ST) { leg('L', 1, idle.L); leg('R', -1, idle.R); return; } leg('L', 1, tread(ST.c || ST.r, ST.c ? k.clutch : 1, f1));
    tread(ST.g, k.gas, f1); if (k.swap > 0) { tread(ST.b, k.brake, f2); for (const n of ['x', 'y', 'z', 'a']) f1[n] += (f2[n] - f1[n]) * k.swap; const up = Math.sin(k.swap * Math.PI); f1.y += up * 0.02; f1.z -= up * 0.04; } leg('R', -1, f1); }   // hinüber zur Bremse: Fuß kurz zurücknehmen
  /* Schalthand: Handteller auf dem Knauf, Finger nach vorn darüber; reicht der Arm nicht hin, geht die Schulter bis 18 cm mit vor (lean). */
  const kn = manual(tpl.id) && KNOB[tpl.id] && V(KNOB[tpl.id]).sub(E).divideScalar(ms), ks = kn && kn.x > 0 ? 'L' : 'R', kd = ks === 'L' ? 1 : -1, kq = Q(), kp = V(), lean = V(), SA = V(), gear = createShift(!!kn);
  if (kn) { a.set(-kd, 0, 0); b.set(kd * -0.12, 1, 0.42).normalize(); a.addScaledVector(b, -a.dot(b)).normalize(); kq.setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, h.crossVectors(a, b))); kn.y -= 0.018 / ms; w.copy(D.wrist); w.z *= kd; w.applyQuaternion(kq).add(kn); const A = P['S' + ks], reach = (A.distanceTo(P['E' + ks]) + P['E' + ks].distanceTo(P['H' + ks])) * 0.998, far = w.distanceTo(A) - reach; if (far > 0) lean.subVectors(w, A).setLength(Math.min(far + 0.01, 0.18)); far > 0.17 && REACH.push([tpl.id, +(far * ms).toFixed(3)]); }
  let on = false, lv = 0, ge = null, yaw = 0, roll = 0, nod = 0; const show = () => list.forEach((x) => { x.o.visible = (lv === 0 ? x.l === 0 : x.l === 1 || (x.only && x.l === 0)) && !(on && x.head); });
  const S = { root, list, lod(n) { root.visible = n < 2; const k = Math.min(1, n); if (k !== lv) { lv = k; show(); } }, cockpit(v) { on = v; show(); },
    pose(turn, car, dt) {
      const t = hold(turn), k = Math.min(1, dt * 5); qa.setFromAxisAngle(R.ax, t);
      if (car && lv === 0) { ge = S.step = gear(car, dt); feet(ge); } else if (!ge) feet(REST);
      for (const [s, sd] of [['L', 1], ['R', -1]]) {
        const G = tpl.steer.grips; if (G) grip(a.set(sd * G[0], G[1], G[2]).sub(E).divideScalar(ms), R.ax, 0, Math.PI / 2, sd, C.roll + (spec.wrist ?? 0.6), C.tilt, pos, qh); else grip(wheel, R.ax, rr, spec.hands ?? C.hand, sd, C.roll, C.tilt, pos, qh); pos.sub(wheel).applyQuaternion(qa).add(wheel); qh.premultiply(qa); if (ge && kn && s === ks && ge.hand > 0) { const u = ge.hand * ge.hand * (3 - 2 * ge.hand), o = Math.sin(u * Math.PI); kp.copy(kn); kp.z += ge.push * 0.016 / ms; pos.lerp(kp, u).addScaledVector(R.ax, o * 0.045).addScaledVector(up.set(0, 1, 0), o * 0.02); qh.slerp(kq, u); }
        w.copy(D.wrist); w.z *= sd; w.applyQuaternion(qh).add(pos);
        const A = SA.copy(P['S' + s]); if (ge && s === ks && ge.hand > 0) A.addScaledVector(lean, ge.hand * ge.hand * (3 - 2 * ge.hand)); bend(A, w, P['S' + s].distanceTo(P['E' + s]), P['E' + s].distanceTo(P['H' + s]), pole.set(sd * 0.55, -1, -0.15), el); h.crossVectors(a.subVectors(el, A), b.subVectors(w, el)); set('ua' + s, A, frame(a, h).multiply(base['a' + s][0])); const qf = frame(b, h).multiply(base['a' + s][1]); set('fa' + s, el, qf);
        // Unterarm dreht sich zur Hälfte mit der Hand mit
        b.normalize(); up.set(0, 1, 0).applyQuaternion(qh); fl.set(0, 1, 0).applyQuaternion(base['ar' + s]).applyQuaternion(qf); up.addScaledVector(b, -up.dot(b)).normalize(); fl.addScaledVector(b, -fl.dot(b)).normalize(); const an = Math.atan2(h.crossVectors(fl, up).dot(b), fl.dot(up)); set('ft' + s, el, twist.setFromAxisAngle(b, an * 0.5).multiply(qf)); set('ha' + s, pos, qh);
      }
      // Kopf: Blick in die Kurve, Fliehkraft
      const g = car ? THREE.MathUtils.clamp(-(car.v?.steer || 0) * (car.speed || 0) * 0.02, -0.3, 0.3) : 0; yaw += (THREE.MathUtils.clamp(turn * 0.22, -0.38, 0.38) - yaw) * k; roll += (g * 0.5 - roll) * k; nod += (((car?.brake || 0) > 0.3 && car.speed > 4 ? 0.09 : 0) - nod) * k; B.head.quaternion.setFromEuler(new THREE.Euler(CHIN + nod, yaw, roll, 'YXZ'));
    }, free() { root.removeFromParent(); own.forEach((m) => m.dispose()); sk.dispose(); } };
  show(); S.pose(0, null, 1); return S;
}

/* ---------- Hippie ---------- */
// Haar, Drehung der Batikfarben (Bogenmaß), Weste, Stirnband (Drehung), Gläser; der erste ist der eigene Fahrer
export const HIPPIES = [['#7a4a24', 0, '#ffffff', 0, '#b4641c'], ['#d9a860', 2.1, '#8f8a86', 2.4, '#4c6fa8'], ['#2a1d16', -1.5, '#e0b890', 4.1, '#a8385c'], ['#a8421a', 3.4, '#6d5a50', 1.2, '#3f7a4a'], ['#8d8a86', 4.4, '#c98a70', 3.2, '#6a4a9a'], ['#4a2f1c', 1.0, '#b8c0a0', 5.2, '#c0861c']];
const hue = (o, name, a) => { if (!a) return; o.onBeforeCompile = (s) => { s.uniforms.hT = { value: a }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float hT;').replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 k = vec3(.57735), c = diffuseColor.rgb; diffuseColor.rgb = max(vec3(0.), c * cos(hT) + cross(k, c) * sin(hT) + k * dot(k, c) * (1. - cos(hT))); }'); }; o.customProgramCacheKey = () => name; };
export function lookHippie(n, m, [hair, dye, vest, band, lens], out) {
  let o; if (n === 'lens') { o = new THREE.MeshPhysicalMaterial({ color: lens, roughness: 0.04, transparent: true, opacity: 0.5, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false }); o.name = n; return o; }
  o = new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, color: m.color, roughness: m.roughness, metalness: n === 'frame' ? 1 : 0, alphaTest: m.alphaTest, side: THREE.DoubleSide });
  if (n === 'hair' || n === 'beard' || n === 'brows') { o.color.set(hair); if (n !== 'hair') o.color.multiplyScalar(1.15); } else if (n === 'vest') o.color.set(vest); else if (n === 'shirt') hue(o, 'batik', dye); else if (n === 'band') hue(o, 'batik', band); else if (n === 'eyes') o.envMapIntensity = 0.6;
  o.name = n; return shade(out ? o : windowLight(o, 0.45));
}
export const loadHippie = () => (hip ||= rig('models/hippie.glb').then((H) => Object.assign(H, { look: lookHippie, fwd: 0.03, head: /^(face|eyes|beard|brows|hair|band|lens|frame)/ })).catch((e) => { hip = null; throw e; }));
export const seatHippie = (H, tpl, spec, T, tone = 0) => seatMan(H, tpl, spec, HIPPIES[tone % HIPPIES.length]);

/* ---------- Gummiente ---------- */
let duckJob, RD; const tag = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s); });
// Die Enten-Bausteine sind für three.js r128 geschrieben: Farbräume wie dort behandeln
const raw = (f) => { const C = THREE.ColorManagement, e = C.enabled; C.enabled = false; try { return f(); } finally { C.enabled = e; } };
export const loadDuck = () => (duckJob ||= (async () => {
  class CanvasTexture extends THREE.CanvasTexture { set encoding(v) { this.colorSpace = v ? THREE.SRGBColorSpace : THREE.NoColorSpace; } }
  window.THREE = { ...THREE, CanvasTexture, sRGBEncoding: 1 }; await tag('js/rubber-duck.js'); await tag('js/rubber-duck-outfits.js'); RD = window.RubberDuck; return RD;
})());
export const outfits = () => RD.OUTFITS;
export function buildDuck(outfit, seated) { const g = raw(() => RD.build({ outfit, seated, noProps: seated, noWings: seated })), seen = new Set(); g.traverse((o) => { if (!o.isMesh) return; o.receiveShadow = true; for (const m of [].concat(o.material)) if (!seen.has(m)) { seen.add(m); m.envMapIntensity = Math.max(0.5, m.envMapIntensity ?? 1); if (m.isMeshStandardMaterial) shade(m); } }); return [g, () => { g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); seen.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); }]; }
// Hand: x = vom Kranz nach außen, y = am Kranz entlang, z = zum Fahrer; Finger laufen von außen über die Vorderseite nach innen
function tube(pts, wid, thk, n = 12) {
  const c = new THREE.CatmullRomCurve3(pts), N = 18, P = [], U = [], I = [], a = V(), tg = V(), nr = V(), Y = V([0, 1, 0]); for (let i = 0; i <= N; i++) { const u = i / N, e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.72) / 0.28), 2))) * Math.sqrt(Math.min(1, 0.35 + u * 4)); c.getPoint(u, a); c.getTangent(u, tg); nr.crossVectors(tg, Y).normalize(); for (let j = 0; j <= n; j++) { const f = j / n * Math.PI * 2; P.push(a.x + nr.x * Math.sin(f) * thk * e, a.y + nr.y * Math.sin(f) * thk * e + Math.cos(f) * wid * e, a.z + nr.z * Math.sin(f) * thk * e); U.push(u, j / n); if (i && j) { const q = i * (n + 1) + j; I.push(q, q - 1, q - n - 1, q - 1, q - n - 2, q - n - 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function wing(mat, R) {
  const at = (deg, d, y) => { const a = deg * Math.PI / 180; return V([Math.cos(a) * d, y, Math.sin(a) * d]); }, fs = [-1, 0, 1].map((i) => tube([at(-8, 0.044, i * 0.017), at(35, 0.037, i * 0.021), at(80, 0.031, i * 0.025), at(130, 0.029, i * 0.026), at(178, 0.029, i * 0.025 )], 0.0155, 0.0105)); fs.push(new THREE.SphereGeometry(1, 24, 16).scale(0.024, 0.043, 0.024).translate(0.04, 0, 0.008));
  const hand = new THREE.Mesh(mergeGeometries(fs.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; })), mat), N = 26, n = 16, g = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * (n + 1) * 3), I = []; for (let i = 1; i <= N; i++) for (let j = 1; j <= n; j++) { const q = i * (n + 1) + j; I.push(q, q - 1, q - n - 1, q - 1, q - n - 2, q - n - 1); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((N + 1) * (n + 1) * 2), 2)); g.setIndex(I); const arm = new THREE.Mesh(g, mat); arm.frustumCulled = false; arm.receiveShadow = hand.receiveShadow = true;
  const c = V(), d = V(), w = V(), k = V(), dn = V([0, -1, 0]);
  return { hand, arm, bend(a, b, e, along, out) { for (let i = 0; i <= N; i++) { const u = i / N, v = 1 - u; c.set(0, 0, 0).addScaledVector(a, v * v).addScaledVector(b, 2 * u * v).addScaledVector(e, u * u); d.set(0, 0, 0).addScaledVector(a, -2 * v).addScaledVector(b, 2 * v - 2 * u).addScaledVector(e, 2 * u).normalize();
      // breite Seite hängt am Oberarm nach unten und dreht sich zum Kranz hin; hinten drei Federbögen
      w.copy(dn).lerp(k.copy(along).negate(), u * u).addScaledVector(d, 0); w.addScaledVector(d, -w.dot(d)).normalize(); k.crossVectors(d, w); const cap = Math.sqrt(Math.min(1, 0.05 + u * 7)), wd = (0.058 - 0.022 * u * u) * cap, th = (0.03 - 0.012 * u) * cap, fe = 0.026 * Math.sqrt(Math.abs(Math.sin(Math.min(1, u / 0.82) * Math.PI * 3))) * (1 - u * 0.75) * cap;
      for (let j = 0; j <= n; j++) { const f = j / n * Math.PI * 2, x = Math.cos(f), y = Math.sin(f), l = x * wd + (x > 0 ? x * x * fe : 0), q = (i * (n + 1) + j) * 3; pos[q] = c.x + w.x * l + k.x * y * th; pos[q + 1] = c.y + w.y * l + k.y * y * th; pos[q + 2] = c.z + w.z * l + k.z * y * th; } }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals(); } };
}
// Platz um den Fahrer aus dem Modell messen (Autoachsen, Meter): Dach, Tür (sd = Seite: 1 Linkslenker, −1 Rechtslenker), Sitzfläche und die Lehne je Höhe
const ROOM = new WeakMap(), mid = (a, f = 0.5) => { a.sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * f))] : null; };
function room(tpl, E) {
  if (ROOM.has(tpl)) return ROOM.get(tpl); const T = [], lod = tpl.scene.getObjectByName('lod0') || tpl.scene, a = V(), b = V(), c = V(), h = V(), ray = new THREE.Ray(), I0 = new THREE.Matrix4(), sd = E.x < 0 ? -1 : 1, near = new THREE.Box3(V([E.x - 0.5, E.y - 1, E.z - 0.7]), V([E.x + 0.5, E.y + 0.5, E.z + 0.4])), bb = new THREE.Box3(); tpl.scene.updateMatrixWorld(true);
  lod.traverse((o) => { if (!o.isMesh || !(/^body/.test(o.name) || /^body/.test(o.parent.name)) || /glass|clear/.test(o.material.userData.role || '')) return; const M = o.userData.flat ? I0 : o.matrixWorld, p = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : p.count, g = (v, i) => v.fromBufferAttribute(p, I ? I.getX(i) : i).applyMatrix4(M); for (let i = 0; i < n; i += 3) { g(a, i); g(b, i + 1); g(c, i + 2); bb.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c); if (bb.intersectsBox(near)) T.push([a.clone(), b.clone(), c.clone()]); } });
  const cast = (x, y, z, d) => { ray.origin.set(x, y, z); ray.direction.set(...d); let t = 9; for (const q of T) if (ray.intersectTriangle(q[0], q[1], q[2], false, h)) t = Math.min(t, h.distanceTo(ray.origin)); return t; };
  const grid = (xs, ys, zs, d, max) => xs.flatMap((x) => ys.flatMap((y) => zs.map((z) => cast(E.x + x, E.y + y, E.z + z, d)))).filter((t) => t < max), W = [-0.1, -0.03, 0.04, 0.11];
  const roof = E.y + Math.max(0.13, mid(grid(W, [0.02], [-0.16, -0.08, 0, 0.08], [0, 1, 0], 0.6), 0.2) ?? 0.3) + 0.02, seat = E.y - 0.3 - Math.max(0.24, mid(grid(W, [-0.3], [0, 0.08, 0.16], [0, -1, 0], 0.7)) ?? 0.42), door = Math.abs(E.x) + Math.max(0.2, mid(grid([0], [-0.45, -0.3, -0.15], [-0.15, 0, 0.12], [sd, 0, 0], 0.6), 0.25) ?? 0.35), back = [];
  for (let k = 0; k < 24; k++) { const y = 0.2 - k * 0.05; back.push(E.y + y > roof - 0.02 || E.y + y < seat + 0.06 ? null : mid(grid(W, [y], [0], [0, 0, -1], 0.7))); }
  // Lücken und Ausreißer glätten; oben ohne Kopfstütze bleibt frei
  const B = back.map((v, k) => mid([k - 1, k, k + 1].map((i) => back[i]).filter((x) => x != null))); let last = null; for (let k = 0; k < 24; k++) if (B[k] == null) B[k] = last ?? 0.7; else last = B[k] = Math.max(k < 8 ? 0.12 : 0.19, B[k]);   // Gurte und Lenksäule zählen nicht als Lehne
  const out = { roof, seat, door, sd, back: (y) => { const f = THREE.MathUtils.clamp((E.y + 0.2 - y) / 0.05, 0, 22.99), i = Math.floor(f); return E.z - (B[i] + (B[i + 1] - B[i]) * (f - i)); } }; ROOM.set(tpl, out); return out;
}
// Ente an den Platz drücken: was über eine Wand hinausragte, läuft weich an ihr aus, statt hindurchzustehen
function press(body, S) {
  const soft = (d, m) => (d < m ? m * Math.exp((d - m) / m) : d), inv = new THREE.Matrix4(), M = new THREE.Matrix4(), N = new THREE.Matrix4(), v = V(), o0 = body.position; body.updateMatrixWorld(true); inv.copy(body.matrixWorld).invert();
  body.traverse((o) => { if (!o.isMesh) return; const g = o.geometry.clone(), p = g.attributes.position; M.multiplyMatrices(inv, o.matrixWorld); N.copy(M).invert(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M).add(o0); v.y = S.roof - 0.012 - soft(S.roof - 0.012 - v.y, 0.03); v.y = S.seat + soft(v.y - S.seat, 0.05); const z = S.back(v.y) + 0.012; v.z = z + soft(v.z - z, 0.06); v.x = S.sd * (S.door - 0.015 - soft(S.door - 0.015 - S.sd * v.x, 0.04)); v.sub(o0).applyMatrix4(N); p.setXYZ(i, v.x, v.y, v.z); } o.geometry = g; g.boundingSphere = g.boundingBox = null; });
}
export function seatDuck(tpl, spec, outfit) {
  const root = new THREE.Group(), [duck, drop] = buildDuck(outfit, true), R = { ...rimOf(tpl) }, E = V(spec.eye), S0 = room(tpl, E), k = Math.min(0.3, Math.max(0.2, (S0.roof - E.y + 0.03) / 0.7)); // Kopf samt Helm unter das Dach, Kamm und Hut legen sich an; Schnabel zeigt im Bausatz nach +x, im Auto nach +z
  R.x = V([1, 0, 0]); R.x.addScaledVector(R.ax, -R.x.dot(R.ax)).normalize(); R.y = V().crossVectors(R.ax, R.x); if (R.y.y < 0) R.y.negate();
  const body = new THREE.Group(); duck.rotation.y = -Math.PI / 2; duck.scale.setScalar(k); duck.position.set(0, -1.12 * k, -0.4 * k); body.add(duck); const gap = E.z - Math.max(...[0.08, 0.03, -0.02, -0.07].map((d) => S0.back(E.y + d))); body.position.copy(E).add(V([0, -0.045, -0.1 + THREE.MathUtils.clamp(0.13 + 0.52 * k - gap, 0, 0.12)]));   // Kopf vor die Kopfstütze
  const D = V([0, spec.duck?.[1] || 0, spec.duck?.[0] || 0]); body.position.add(D); press(body, S0); root.add(body); // spec.duck = [vor, hoch]: niedrige Lehne ohne Kopfstütze (Tukshai)
  // Flügel am Lenkrad: ein durchgehendes Netz von der Schulter bis zum Kranz, vorn drei Federfinger, die ihn umgreifen
  const wm = duck.userData.wingMat, wings = [1, -1].map((sd) => { const w = wing(wm, R), g = new THREE.Group(); g.add(w.hand); root.add(w.arm, g); return { ...w, g, sd }; });
  let yaw = 0, on = false; const kn = manual(tpl.id) && KNOB[tpl.id] && V(KNOB[tpl.id]), gear = createShift(!!kn), kd = kn && kn.x > E.x ? 1 : -1, qa = Q(), p = V(), s0 = V(), el = V(), t = V(), o = V(), m = new THREE.Matrix4();
  const S = { root, lod(n) { root.visible = n < 2; }, cockpit(v) { on = v; body.visible = !on; },
    pose(turn, car, dt) { const sk = S.step = car && gear(car, dt); for (const h of wings) { const a = (h.sd > 0 ? 0.16 : Math.PI - 0.16); o.copy(R.x).multiplyScalar(Math.cos(a)).addScaledVector(R.y, Math.sin(a)).applyQuaternion(qa.setFromAxisAngle(R.ax, hold(turn))); if (tpl.steer.grips) { p.copy(o.copy(R.x).multiplyScalar(h.sd).applyQuaternion(qa)).multiplyScalar(R.r).add(R.c); o.copy(R.y).applyQuaternion(qa); } else p.copy(R.c).addScaledVector(o, R.r); if (sk && kn && h.sd === kd && sk.hand > 0) { const u = sk.hand * sk.hand * (3 - 2 * sk.hand); p.lerp(kn, u).addScaledVector(R.ax, Math.sin(u * Math.PI) * 0.05); p.z += sk.push * 0.016 * u; o.lerp(s0.set(0, 1, 0), u * 0.9).addScaledVector(R.ax, -o.dot(R.ax)).normalize(); } t.crossVectors(R.ax, o); h.g.position.copy(p); h.g.quaternion.setFromRotationMatrix(m.makeBasis(o, t, R.ax));
        s0.copy(E).add(D).add(el.set(h.sd * 0.2, -0.3, -0.1)); p.addScaledVector(o, 0.026).addScaledVector(R.ax, 0.012); el.copy(s0).lerp(p, 0.55); el.x += h.sd * 0.1; el.y -= 0.07; h.bend(s0, el, p, t, o); }
      yaw += (THREE.MathUtils.clamp(turn * 0.12, -0.12, 0.12) - yaw) * Math.min(1, dt * 5); body.rotation.y = yaw; }, free() { root.removeFromParent(); drop(); wings.forEach((h) => { h.arm.geometry.dispose(); h.hand.geometry.dispose(); }); } };
  S.pose(0, null, 1); return S;
}

/* ---------- Aufkleber ---------- */
const STICK = new Map();
export function sticker(R, outfit, env) {
  if (STICK.has(outfit)) return STICK.get(outfit); const N = 512, sc = new THREE.Scene(), [duck, drop] = buildDuck(outfit, false), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50), rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 }), px = new Uint8Array(N * N * 4), box = new THREE.Box3().setFromObject(duck), c = box.getCenter(V()), s = box.getSize(V()), r = Math.max(s.y, s.x * 0.95, s.z) * 0.62;
  sc.environment = env; sc.environmentIntensity = 0.7; sc.add(new THREE.HemisphereLight(0xffffff, 0x9a8f80, 1.6), duck); const l = new THREE.DirectionalLight(0xffffff, 2.2); l.position.set(4, 5, 5); sc.add(l); cam.position.set(0.62, 0.22, 0.76).normalize().multiplyScalar(r / Math.tan(Math.PI * 12 / 180)).add(c); cam.lookAt(c);
  const pt = R.getRenderTarget(), pc = R.getClearColor(new THREE.Color()), pa = R.getClearAlpha(), sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(sc, cam); R.readRenderTargetPixels(rt, 0, 0, N, N, px); R.setRenderTarget(pt); R.setClearColor(pc, pa); R.shadowMap.autoUpdate = sh; rt.dispose(); drop();
  // aus dem Rendern kommen lineare Werte: in Bildschirmfarben wandeln, Umriss weiß ausziehen
  const cv = document.createElement('canvas'), cut = document.createElement('canvas'); cv.width = cv.height = cut.width = cut.height = N; const x = cut.getContext('2d'), im = x.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = ((N - 1 - j) * N + i) * 4, b = (j * N + i) * 4, al = px[a + 3] / 255 || 1; for (let q = 0; q < 3; q++) im.data[b + q] = 255 * Math.pow(Math.min(1, px[a + q] / 255 / al), 1 / 2.2); im.data[b + 3] = px[a + 3]; } x.putImageData(im, 0, 0);
  const y = cv.getContext('2d'), W = 13; for (let i = 0; i < 40; i++) y.drawImage(cut, Math.cos(i / 40 * 6.283) * W, Math.sin(i / 40 * 6.283) * W); y.globalCompositeOperation = 'source-in'; y.fillStyle = '#f7f7f4'; y.fillRect(0, 0, N, N); y.globalCompositeOperation = 'source-over'; y.drawImage(cut, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; STICK.set(outfit, t); return t;
}
