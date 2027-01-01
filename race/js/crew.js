/* Race – die Fahrer bei der Siegerehrung: ausgestiegen, ohne Helm, vor ihrem Auto am Jubeln.
 *   warm()                         Figuren laden (data/race/crew.glb: build_race_hippie.mjs mit STAND=…, danach build_race_racer.mjs); ready() = da
 *   figure(cast, moves, seed) → { root, y, tick(dt), free }   cast = { who: man | woman | hippie | duck, outfit, tone, id, cls, paint } wie im Auto, moves = Bewegungen der Reihe nach
 * Rennfahrer und Rennfahrerin tragen denselben Anzug wie im Auto (suits.js), Gesicht nach der Nummer des Fahrers. Die Ente ist die ganze Figur mit
 * ihrem Outfit, sie hüpft, watschelt und schlägt mit den Flügeln.
 * Die Bewegungen gelten für alle Figuren: je Knochen die Drehung gegenüber der Ruhe des Vorbilds. Hier kommt die Ruhehaltung der Figur dazu (align),
 * die Gelenke ergeben sich von der Hüfte aus. Schlüsselbein der Rennfahrer: bleibt unten, solange der Arm hängt, und geht erst mit erhobenem Arm mit. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as DR from './driver.js';
import { shade } from './shade.js';
import { dress, ready as dressed } from './suits.js';
let kit = null, job = null; const DUCK = 1.25, TAU = Math.PI * 2;
export const ready = () => !!kit;
export const warm = () => (job ||= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('models/crew.glb').then((g) => { kit = g; }).catch((e) => { job = null; console.warn('Ohne Fahrer bei der Siegerehrung:', e.message); }));

const LIMB = ['L', 'R'].flatMap((s) => [['cl', 'torso'], ['ua', 'cl' + s], ['fa', 'ua' + s], ['ha', 'fa' + s], ['th', 'hip'], ['sh', 'th' + s], ['fo', 'sh' + s]].map(([a, b]) => [a + s, b])), CHAIN = [['hip'], ['sp1', 'hip'], ['sp2', 'sp1'], ['torso', 'sp2'], ['neck', 'torso'], ['head', 'neck'], ...LIMB], Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// Arm heben hebt ab etwa 50° auch das Schlüsselbein (bis 24° bei gestrecktem Arm nach oben), nach vorn greifen zieht die Schulter etwas vor
const LIFT = 24 * Math.PI / 180, REACH = 9 * Math.PI / 180;
function person({ who, tone = 0, id, cls, paint }, moves) {
  const hippie = who === 'hippie', sex = hippie ? 'h' : who === 'woman' ? 'f' : 'm', pre = hippie ? '' : sex + '_', fig = kit.scene.userData.figs[sex], head = hippie ? 0 : tone % kit.scene.userData.heads[sex], root = new THREE.Group(), by = {}, src = {}, own = [], skel = [], from = new THREE.Group(), V = (a) => new THREE.Vector3().fromArray(a);
  for (const b in fig.piv) { const c = (by[b] = new THREE.Bone()); c.name = pre + b; c.position.fromArray(fig.piv[b]); root.add(c); } for (const [b] of CHAIN) { const o = (src[b] = new THREE.Object3D()); o.name = b; from.add(o); }
  const tint = hippie && DR.HIPPIES[tone % DR.HIPPIES.length], suit = !hippie && dress({ id, cls, paint, tone });
  kit.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return; const n = (/^(\w+?)_0/.exec(o.name) || /^(\w+?)_0/.exec(o.parent.name) || [0, o.name])[1], r = /^([mf])_(suit|shoes|face|hair)(\d*)$/.exec(n); if (hippie ? r : !r || r[1] !== sex || (r[3] !== '' && +r[3] !== head)) return;
    let m; if (hippie) m = DR.lookHippie(n, o.material, tint, true); else if (r[3] === '') m = DR.look(r[2], o.material, suit, true); else { m = o.material.clone(); m.envMapIntensity = 0.7; if (r[2] === 'hair') m.side = THREE.DoubleSide; shade(m); }
    const k = new THREE.SkinnedMesh(o.geometry, m), s = new THREE.Skeleton(o.skeleton.bones.map((b) => by[b.name.slice(pre.length)]), o.skeleton.boneInverses); k.position.copy(o.position); k.quaternion.copy(o.quaternion); k.scale.copy(o.scale); k.bind(s, new THREE.Matrix4()); k.frustumCulled = false; k.castShadow = n !== 'lens'; k.receiveShadow = true; own.push(m); skel.push(s); root.add(k);
    if (suit && r[3] === '') dressed(suit).then(() => { m.map = suit.mask; });
  });
  const A = Object.fromEntries(CHAIN.map(([b]) => [b, new THREE.Quaternion().fromArray(fig.align[b])])), off = Object.fromEntries(CHAIN.filter((c) => c[1]).map(([b, u]) => [b, V(fig.piv[b]).sub(V(fig.piv[u]))])), down = Object.fromEntries(['L', 'R'].map((s) => [s, V(fig.piv['fa' + s]).sub(V(fig.piv['ua' + s])).normalize()])), axis = Object.fromEntries(['L', 'R'].map((s) => [s, V(fig.piv['ha' + s]).sub(V(fig.piv['fa' + s])).normalize()])), q = new THREE.Quaternion(), e = new THREE.Quaternion(), v = new THREE.Vector3(), I = new THREE.Quaternion();
  function set() {
    for (const [b, u] of CHAIN) {
      const o = by[b], s = b.slice(-1); o.quaternion.copy(src[b].quaternion); if (!hippie && b.startsWith('cl')) {
        const up = by.torso.quaternion, sd = s === 'L' ? 1 : -1; v.copy(down[s]).applyQuaternion(q.copy(src['ua' + s].quaternion).multiply(A['ua' + s])).applyQuaternion(e.copy(up).invert()); const high = Math.acos(Math.min(1, Math.max(-1, -v.y))), a = ease((high - 0.85) / 1.9) * LIFT, f = ease(v.z) * REACH * Math.sin(high);
        o.quaternion.premultiply(e).premultiply(q.setFromAxisAngle(Z, sd * a)).premultiply(q.setFromAxisAngle(Y, -sd * f)).premultiply(up);
      } else o.quaternion.multiply(A[b]);
      if (u) o.position.copy(off[b]).applyQuaternion(by[u].quaternion).add(by[u].position); else o.position.copy(src.hip.position).multiplyScalar(fig.piv.hip[1]);
    }
    for (const s of ['L', 'R']) { const fa = by['fa' + s], o = by['ft' + s], ax = axis[s]; e.copy(fa.quaternion).invert().multiply(by['ha' + s].quaternion); const a = ax.x * e.x + ax.y * e.y + ax.z * e.z; q.set(ax.x * a, ax.y * a, ax.z * a, e.w).normalize(); o.position.copy(fa.position); o.quaternion.copy(fa.quaternion).multiply(e.copy(I).slerp(q, 0.5)); }   // halbe Drehung der Hand schon im Unterarm
  }
  const mix = new THREE.AnimationMixer(from), acts = moves.map((n) => mix.clipAction(kit.animations.find((a) => a.name === n))); let i = 0, left = 0;
  const next = () => { const a = acts[i % acts.length], p = acts[(i + acts.length - 1) % acts.length]; a.reset().play(); if (i && p !== a) a.crossFadeFrom(p, 0.3); left = a.getClip().duration * Math.max(1, Math.round(2.6 / a.getClip().duration)); i++; }; next();
  return { root, y: -fig.sole, tick(dt) { left -= dt; if (left < 0) next(); mix.update(dt); set(); }, free() { mix.stopAllAction(); own.forEach((m) => m.dispose()); skel.forEach((s) => s.dispose()); } };
}

function duck({ outfit }, seed) {
  const root = new THREE.Group(), body = new THREE.Group(), [g, drop] = DR.buildDuck(DR.outfits().includes(outfit) ? outfit : 'none', false), box = new THREE.Box3().setFromObject(g), k = DUCK / (box.max.y - box.min.y), wings = []; g.scale.setScalar(k); g.position.set(0, -box.min.y * k, 0); g.rotation.y = -Math.PI / 2; body.add(g); root.add(body);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; if (o.name === 'Wing') wings.push({ o, q: o.quaternion.clone(), p: o.position.clone(), s: Math.sign(o.position.z + (o.parent?.parent?.position.z || 0)) || 1 }); });
  const q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), v = new THREE.Vector3(); let t = seed;
  return { root, y: 0, tick(dt) {
    // drei Hüpfer, dann eine Drehung im Sprung; beim Landen federt der Gummi nach
    t += dt; const T = 0.62, n = Math.floor(t / T), u = t / T - n, spin = n % 6 === 4, up = 4 * u * (1 - u), sq = Math.exp(-u * 9) * Math.cos(u * 26) * 0.16; body.position.y = up * (spin ? 0.42 : 0.24); body.scale.set(1 + sq * 0.6, 1 - sq + up * 0.05, 1 + sq * 0.6);
    body.rotation.set(0, spin ? TAU * u * u * (3 - 2 * u) : 0, (n % 2 ? 1 : -1) * 0.13 * Math.sin(Math.PI * u)); const a = 0.55 + 0.5 * Math.sin(t * 21);
    for (const w of wings) { q.setFromAxisAngle(X, -w.s * a); w.o.quaternion.copy(q).multiply(w.q); w.o.position.copy(w.p).add(v.set(0, 0.2, w.s * 0.12 * 0).applyAxisAngle(X, 0)).sub(v.set(0, 0.2, 0).applyAxisAngle(X, -w.s * a)); }   // Drehpunkt an der Schulter
  }, free: drop };
}

export const figure = (cast, moves, seed = 0) => (cast.who === 'duck' ? duck(cast, seed) : person(cast, moves));
