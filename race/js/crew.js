/* Race – die Fahrer bei der Siegerehrung: ausgestiegen, ohne Helm, vor ihrem Auto am Jubeln.
 *   warm()                         Figuren laden (data/race/crew.glb, gebaut von scripts/build_race_hippie.mjs mit STAND=…); ready() = da
 *   figure(cast, place, moves) → { root, tick(dt), free }   cast = { who: man | hippie | duck, outfit, tone } wie im Auto, moves = Bewegungen der Reihe nach
 * Rennfahrer: Overall in der Farbe wie im Auto, Gesicht und Haar nach der Nummer des Fahrers (sechs Köpfe). Die Ente ist die ganze Figur mit
 * ihrem Outfit, sie hüpft, watschelt und schlägt mit den Flügeln. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as DR from './driver.js';
let kit = null, job = null; const HEADS = 6, DUCK = 1.25, TAU = Math.PI * 2;
export const ready = () => !!kit;
export const warm = () => (job ||= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('models/crew.glb').then((g) => { kit = g; }).catch((e) => { job = null; console.warn('Ohne Fahrer bei der Siegerehrung:', e.message); }));

function person({ who, tone }, moves) {
  const hippie = who === 'hippie', head = tone % HEADS, root = new THREE.Group(), by = new Map(), own = [], skel = []; let src = null;
  kit.scene.traverse((o) => { if (o.isSkinnedMesh) src ||= o; }); for (const b of src.skeleton.bones) { const c = new THREE.Bone(); c.name = b.name; c.position.copy(b.position); c.quaternion.copy(b.quaternion); root.add(c); by.set(b.name, c); }
  const tint = hippie ? DR.HIPPIES[tone % DR.HIPPIES.length] : DR.TONES[tone % DR.TONES.length];
  kit.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return; const n = (/^(\w+?)_0/.exec(o.name) || /^(\w+?)_0/.exec(o.parent.name) || [0, o.name])[1], r = /^r(suit|boots|gloves|eyes|brows|face|hair)(\d?)$/.exec(n);
    if (hippie ? r : !(r && (r[2] === '' || +r[2] === head)) && n !== 'eyes' && n !== 'brows') return;
    const key = hippie ? n : r ? r[1] : n, m = hippie ? DR.lookHippie(n, o.material, tint, true) : DR.look(key, o.material, tint, true); if (key === 'brows' && !hippie) m.color.copy(kit.hair[head]);
    const k = new THREE.SkinnedMesh(o.geometry, m), s = new THREE.Skeleton(o.skeleton.bones.map((b) => by.get(b.name)), o.skeleton.boneInverses); k.position.copy(o.position); k.quaternion.copy(o.quaternion); k.scale.copy(o.scale); k.bind(s, new THREE.Matrix4()); k.frustumCulled = false; k.castShadow = key !== 'lens'; k.receiveShadow = true; own.push(m); skel.push(s); root.add(k);
  });
  const mix = new THREE.AnimationMixer(root), acts = moves.map((n) => mix.clipAction(kit.animations.find((a) => a.name === n))); let i = 0, left = 0;
  const next = () => { const a = acts[i % acts.length], p = acts[(i + acts.length - 1) % acts.length]; a.reset().play(); if (i && p !== a) a.crossFadeFrom(p, 0.3); left = a.getClip().duration * Math.max(1, Math.round(2.6 / a.getClip().duration)); i++; }; next();
  return { root, y: -kit.sole, tick(dt) { left -= dt; if (left < 0) next(); mix.update(dt); }, free() { mix.stopAllAction(); own.forEach((m) => m.dispose()); skel.forEach((s) => s.dispose()); } };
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

export function figure(cast, moves, seed = 0) { if (kit && !kit.hair) { kit.hair = []; kit.sole = kit.scene.userData.sole || 0; kit.scene.traverse((o) => { const m = /^rhair(\d)/.exec(o.material?.name || ''); if (m) kit.hair[+m[1]] = o.material.color.clone().multiplyScalar(0.6); }); } return cast.who === 'duck' ? duck(cast, seed) : person(cast, moves); }
