/* Race – Zuschauer mit echten Bewegungen (race/assets/folk.glb, gebaut von scripts/build_race_folk.mjs).
 *   setFolk(glb)                 einmal nach dem Laden; ohne Datei zeichnet stand.js die einfachen Figuren
 *   folk(liste, fern) → Group    liste = [{ m: Matrix4, shirt, kind, post, act }], Blick −x; mit boundingSphere und castShadow wie ein Netz
 *   folkTime(t, kamera)          Zeit und Ort, an dem gerade gefahren wird: wer nah genug dran ist, jubelt oder klatscht
 * act = feste Auswahl an Bewegungen (Siegerehrung), post = Streckenposten im Overall.
 * Je Figur ein Netz mit Instanzen, die Haltung liest der Grafikchip aus einer Tabelle. kind: 0–2 sitzt, 3 jubelt, 4 telefoniert oder redet, 5 steht, 6 Arme verschränkt. */
import * as THREE from 'three';
import { shade } from './shade.js';
let G = null, near = null, far = null; const TIME = { value: 0 }, AT = { value: new THREE.Vector3(1e6, 0, 1e6) }, BONES = { value: null };
const CALM = [['sit', 'sittalk'], ['sittalk'], ['sit', 'sittalk'], ['cheer1', 'wave', 'greet'], ['phone', 'talk'], ['idle', 'calm', 'talk'], ['fold']], WILD = [['sitclap', 'sitcheer', 'sit'], ['sitclap'], ['sitclap', 'sitcheer'], ['cheer', 'fist', 'dance'], ['clap', 'cheer1'], ['clap', 'cheer', 'fist', 'calm'], ['fold', 'clap']];
const hash = (n) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
export const ready = () => !!G;
export const folkTime = (t, p) => { TIME.value = t; if (p) AT.value.copy(p); };

export function setFolk(g) {
  const A = g.scene.userData.anim, raw = Uint8Array.from(atob(A.data), (c) => c.charCodeAt(0)), tex = new THREE.DataTexture(new Uint16Array(raw.buffer), A.bones * 3, A.frames, THREE.RGBAFormat, THREE.HalfFloatType); tex.needsUpdate = true; BONES.value = tex; g.scene.updateMatrixWorld(true);
  const shape = (o) => { const s = o.geometry, q = new THREE.BufferGeometry(), full = (k) => { const a = s.attributes[k], v = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) v.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3); return new THREE.BufferAttribute(v, 3); }; q.setAttribute('position', full('position')); q.setAttribute('normal', full('normal')); q.applyMatrix4(o.matrixWorld); q.setAttribute('uv', s.attributes.uv); q.setAttribute('rig', s.attributes._rig); q.setAttribute('dye', s.attributes._dye); q.index = s.index; return q; };
  const get = (n) => { let m = null; g.scene.getObjectByName(n)?.traverse((o) => { if (o.isMesh) m = o; }); return m; }, L = []; let map = null; for (let i = 0; get('p' + i); i++) { map ??= get('p0').material.map; L.push([shape(get('p' + i)), shape(get('q' + i))]); }
  const head = (fine) => `attribute vec4 rig, iC; attribute vec3 iP; uniform highp sampler2D fb; uniform float ct; uniform vec3 ca;
    mat4x3 fB(float b, float f){ int x = int(b + .5) * 3, y = int(f + .5); return transpose(mat3x4(texelFetch(fb, ivec2(x, y), 0), texelFetch(fb, ivec2(x + 1, y), 0), texelFetch(fb, ivec2(x + 2, y), 0))); }
    mat4x3 fA(float f){ return fB(rig.x, f) * rig.z + fB(rig.y, f) * rig.w; }
    mat4x3 fC(vec2 c){ float t = mod(ct * ${A.fps.toFixed(1)} * iP.y + iP.x * c.y, c.y), a = floor(t); ${fine ? 'return fA(c.x + a) * (1. - t + a) + fA(c.x + a + 1.) * (t - a);' : 'return fA(c.x + a);'} }
    mat4x3 fM(){ float n = smoothstep(80., 40., distance(instanceMatrix[3].xz, ca.xz)), k = smoothstep(iP.z - .12, iP.z + .12, n); if (k < .01) return fC(iC.xy); if (k > .99) return fC(iC.zw); return fC(iC.xy) * (1. - k) + fC(iC.zw) * k; }\n`;
  const make = (fine) => { const uni = (s) => { s.uniforms.fb = BONES; s.uniforms.ct = TIME; s.uniforms.ca = AT; }, m = new THREE.MeshStandardMaterial({ map, roughness: 0.88 }), d = new THREE.MeshDepthMaterial();
    m.onBeforeCompile = (s) => { uni(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float dye; attribute vec4 cA; varying vec4 vDye;\n' + head(fine)).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nmat4x3 fm = fM(); objectNormal = normalize(fm * vec4(objectNormal, 0.)); vDye = vec4(cA.rgb, cA.a * dye);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = fm * vec4(transformed, 1.);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vDye;').replace('#include <map_fragment>', '#include <map_fragment>\nfloat fl = dot(diffuseColor.rgb, vec3(.3, .6, .1)); diffuseColor.rgb = mix(diffuseColor.rgb, vDye.rgb * min(1.35, .18 + fl * 1.9), vDye.a);'); };
    m.customProgramCacheKey = () => 'folk' + fine; d.onBeforeCompile = (s) => { uni(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + head(false)).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = fM() * vec4(transformed, 1.);'); }; d.customProgramCacheKey = () => 'folkd'; return { m: shade(m), d }; };
  near = make(true); far = make(false); G = { L, clips: A.clips, size: g.scene.userData.size };
}

export function folk(list, low = false) {
  const g = new THREE.Group(), n = G.L.length, by = Array.from({ length: n }, () => []), kinds = Math.min(n, Math.max(1, Math.ceil(list.length / 2))), M = new THREE.Matrix4(), S = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), c = new THREE.Color(), c0 = list[0].m.elements, first = Math.floor(hash(c0[12] + c0[14]) * n);
  let l0 = 0; list.forEach((p) => { const e = p.m.elements[12] * 1.7 + p.m.elements[14] * 3.1; let k = (first + Math.floor(hash(e) * kinds)) % n; if (p.act) k = [0, 1, 2, 4, 3][l0++ % 5]; else if (p.post) k = 2; else if (k === 5 && kinds > 1 && hash(e + 9) < 0.8) k = (first + (first === 5 ? 1 : 0)) % n; by[k].push(p); });   // der Kittel (5) bleibt selten, Streckenposten tragen Figur 2
  const box = new THREE.Box3();
  by.forEach((l, k) => {
    if (!l.length) return; const q = new THREE.BufferGeometry(), b = G.L[k][low ? 1 : 0]; for (const a in b.attributes) q.setAttribute(a, b.attributes[a]); q.index = b.index; const C = new Float32Array(l.length * 4), I = new Float32Array(l.length * 3), D = new Float32Array(l.length * 4), o = new THREE.InstancedMesh(q, (low ? far : near).m, l.length); o.customDepthMaterial = (low ? far : near).d;
    l.forEach((p, i) => { p.m.decompose(P, Q, S); box.expandByPoint(P); const e = P.x * 2.3 + P.z * 5.9, h = (x) => hash(e + x * 17.3), sit = p.kind < 3, A = p.act ? p.act : p.post ? ['calm', 'idle'] : CALM[p.kind], W = p.act ? p.act : p.post ? ['calm'] : WILD[p.kind], a = G.clips[A[Math.floor(h(1) * A.length)]], w = G.clips[W[Math.floor(h(2) * W.length)]], z = 0.95 * S.y * (sit ? 1 : 0.9 + 0.1 * G.size[k]);
      o.setMatrixAt(i, M.compose(P, Q, S.setScalar(z))); C.set([a.from, a.n, w.from, w.n], i * 4); I.set([h(3), 0.85 + 0.3 * h(4), 0.15 + 0.9 * h(5)], i * 3); c.setHex(p.shirt); D.set([c.r, c.g, c.b, p.post ? 0.95 : h(6) < 0.75 ? 0.85 : 0.1], i * 4); });
    q.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4)); q.setAttribute('iP', new THREE.InstancedBufferAttribute(I, 3)); q.setAttribute('cA', new THREE.InstancedBufferAttribute(D, 4)); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); o.boundingSphere.radius += 1.5; g.add(o);
  });
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 1; return g;
}
