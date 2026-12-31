/* Race – Truppen für „Dustline“ aus models/war.glb: Panzer, Hubschrauber, Soldaten. Genutzt von dustline-battle.js (Panzerschlacht) und dustline-war.js (Gefechte am Rand).
 *   createArmy({ g, scene, gnd }) → { tanks(id, n), choppers(n), men(n), clips, play(m, Bewegung, dt, Tempo), seat(u), muzzle(u, out), up(Netz, Anzahl) }
 * Jede Sorte ist ein Netz mit Instanzen, Bewegung rechnet der Grafikchip:
 *   Panzer    iA = [Turm, Rohr, gefahrene Strecke, Rücklauf]     Hubschrauber iA = [Rotorwinkel, –, –, –]     Soldat iA = [Bild, nächstes Bild, Anteil, –] */
import * as THREE from 'three';
import { shade } from '../shade.js';
const { sin, cos, min, abs, random, floor, atan2 } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const OWN = [3.3, 2.7, 1.8], FOE = [1.7, 1.85, 1.3];   // Sandtarn und Oliv

export function createArmy({ g, scene, gnd }) {
  const EX = g.scene.userData, e = new THREE.Euler(0, 0, 0, 'YXZ'), q0 = new THREE.Quaternion(), M0 = new THREE.Matrix4(), P0 = V(), S0 = V(1, 1, 1), col = new THREE.Color(); g.scene.updateMatrixWorld(true);
  // gepackte Lage in echte Meter umrechnen
  function mesh(o, head, body, uv, n, uni) {
    const q = new THREE.BufferGeometry(), src = o.geometry, f = (k) => { const a = src.attributes[k], v = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) v.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3); return new THREE.BufferAttribute(v, 3); }; q.setAttribute('position', f('position')); q.setAttribute('normal', f('normal')); q.applyMatrix4(o.matrixWorld);
    q.setAttribute('uv', src.attributes.uv); q.setAttribute('rig', src.attributes._rig); q.index = src.index; const iA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); q.setAttribute('iA', iA);
    const patch = (s) => { Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 rig, iA;\n' + head).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ vec3 p0 = position; move(p0, objectNormal); }').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 n0 = vec3(0., 1., 0.); move(transformed, n0); }'); if (uv) s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n' + uv); };
    const m = o.material.clone(), key = body; m.onBeforeCompile = patch; m.customProgramCacheKey = () => key; m.envMapIntensity = 1.7; const M = new THREE.InstancedMesh(q, shade(m), n), d = new THREE.MeshDepthMaterial(); d.onBeforeCompile = patch; d.customProgramCacheKey = () => key + 'd'; M.customDepthMaterial = d; M.castShadow = M.receiveShadow = true; M.frustumCulled = false; M.count = 0; M.instanceMatrix.setUsage(THREE.DynamicDrawUsage); M.setColorAt(0, new THREE.Color(1, 1, 1)); M.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(M); return M;
  }
  const parts = (n) => { const l = []; g.scene.getObjectByName(n).traverse((o) => { if (o.isMesh) l.push(o); }); return l; }, v2 = (a) => `vec2(${a.map((x) => x.toFixed(4)).join(', ')})`, v3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(', ')})`;
  // wie weit das Kettenbild je Meter weiterläuft, an der flachen Unterseite gemessen
  function creep(o) { const p = o.geometry.attributes.position, n = o.geometry.attributes.normal, uv = o.geometry.attributes.uv, I = o.geometry.index, s = [0, 0], k = o.matrixWorld.elements[10]; let w = 0; for (let i = 0; i < I.count; i += 3) for (const [a, b] of [[0, 1], [1, 2]]) { const x = I.getX(i + a), y = I.getX(i + b), dz = (p.getZ(y) - p.getZ(x)) * k; if (n.getY(x) > -0.8 || n.getY(y) > -0.8 || abs(dz) < 0.1) continue; s[0] += (uv.getX(y) - uv.getX(x)) * Math.sign(dz); s[1] += (uv.getY(y) - uv.getY(x)) * Math.sign(dz); w += abs(dz); } return w ? s.map((x) => x / w) : [0, 0]; }
  function tanks(id, n) {
    const R = EX.rig[id], head = `void move(inout vec3 p, inout vec3 n){ float t = rig.x; if (t > 2.5 && t < 3.5) { float a = iA.z / rig.w, c = cos(a), s = sin(a); vec2 q = p.yz - rig.yz; p.yz = rig.yz + vec2(c * q.x - s * q.y, s * q.x + c * q.y); n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z); }
      if (t > .5 && t < 2.5) { if (t > 1.5) { float a = -iA.y, c = cos(a), s = sin(a); vec2 G = ${v2([R.gun[1], R.gun[2]])}; p.z -= iA.w; vec2 q = p.yz - G; p.yz = G + vec2(c * q.x - s * q.y, s * q.x + c * q.y); n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z); } float c = cos(iA.x), s = sin(iA.x), z0 = ${R.turret[2].toFixed(3)}; p.z -= z0; p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); p.z += z0; n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x); } }`;
    return Object.assign(parts(id).map((o) => mesh(o, head, 'war-' + id, /track/.test(o.material.name) ? `vMapUv += fract(${v2(creep(o))} * iA.z);` : '', n, {})), { R, max: n });
  }
  const AR = EX.rig.apache;
  const choppers = (n) => parts('apache').map((o) => mesh(o, `void move(inout vec3 p, inout vec3 n){ float a = iA.x, c = cos(a), s = sin(a); if (rig.x > 5.5) { a *= 4.7; c = cos(a); s = sin(a); vec2 h = ${v2([AR.tail[1], AR.tail[2]])}, q = p.yz - h; p.yz = h + vec2(c * q.x - s * q.y, s * q.x + c * q.y); n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z); } else if (rig.x > 4.5) { p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x); } }`, 'war-ap', '', n, {}));
  const A = EX.anim, raw = Uint8Array.from(atob(A.data), (c) => c.charCodeAt(0)), bones = new THREE.DataTexture(new Uint16Array(raw.buffer), A.bones * 3, A.frames, THREE.RGBAFormat, THREE.HalfFloatType); bones.needsUpdate = true;
  const troop = (n) => parts('soldier').map((o) => mesh(o, `uniform highp sampler2D bones; mat4x3 bone(float b, float f){ int x = int(b + .5) * 3, y = int(f + .5); return transpose(mat3x4(texelFetch(bones, ivec2(x, y), 0), texelFetch(bones, ivec2(x + 1, y), 0), texelFetch(bones, ivec2(x + 2, y), 0))); }
    void move(inout vec3 p, inout vec3 n){ mat4x3 m = (bone(rig.x, iA.x) * rig.z + bone(rig.y, iA.x) * rig.w) * (1. - iA.z) + (bone(rig.x, iA.y) * rig.z + bone(rig.y, iA.y) * rig.w) * iA.z; p = m * vec4(p, 1.); n = normalize(m * vec4(n, 0.)); }`, 'war-men', '', n, { bones: { value: bones } }));
  const clips = A.clips, CL = clips;
  function play(m, n, dt, speed = 1) { if (m.clip !== n) { m.clip = n; if (!CL[n].loop || m.a === undefined) m.a = 0; else m.a = random(); } m.a += dt * speed * A.fps / CL[n].n; if (m.a >= 1) { if (CL[n].loop) m.a %= 1; else { m.a = 1; return true; } } return false; }
  function seat(u) {   // Lage auf dem Boden, Nicken beim Anfahren und Schießen
    const s = sin(u.yaw), c = cos(u.yaw), f = 2.7, w = 1.5, yF = gnd(u.x + s * f, u.z + c * f), yB = gnd(u.x - s * f, u.z - c * f), yL = gnd(u.x + c * w, u.z - s * w), yR = gnd(u.x - c * w, u.z + s * w), side = sin(u.turn), fore = cos(u.turn), k = u.rock * 0.035; u.q ??= new THREE.Quaternion(); u.p ??= V(); u.q.setFromEuler(e.set(-atan2(yF - yB, 2 * f) - k * fore + (u.jolt || 0), u.yaw, atan2(yL - yR, 2 * w) + k * side)); u.p.set(u.x, (yF + yB + yL + yR) / 4 - 0.03, u.z);
  }
  // Mündung in Weltlage: Rohr heben, Turm drehen, mit dem Panzer kippen
  function muzzle(u, out) { const R = u.set.R, a = u.gun, l = R.muzzle[2] - R.gun[2], z = R.gun[2] + l * cos(a) - R.turret[2]; out.set(sin(u.turn) * z + R.gun[0] * cos(u.turn), R.gun[1] + l * sin(a), R.turret[2] + cos(u.turn) * z - R.gun[0] * sin(u.turn)); return out.applyQuaternion(u.q).add(u.p); }
  const up = (m, k) => { m.count = k; m.instanceMatrix.needsUpdate = m.geometry.attributes.iA.needsUpdate = m.instanceColor.needsUpdate = true; };
  // Trupp mit n Plätzen: put(Platz, m = { clip, a }, Lage, Blick, Größe, Farbe), danach done(Anzahl)
  function men(n) {
    const L = troop(n); L.max = n; L.put = (k, m, x, y, z, yaw, scale, tone) => { const c = clips[m.clip] || clips.idle, f = c.from + min(1, m.a || 0) * c.n, a = floor(f), b = min(c.from + c.n, a + 1); M0.compose(P0.set(x, y, z), q0.setFromEuler(e.set(0, yaw, 0)), S0.setScalar(scale)); for (const o of L) { o.setMatrixAt(k, M0); o.geometry.attributes.iA.setXYZW(k, a, b, f - a, 0); o.setColorAt(k, col.setRGB(...tone)); } };
    L.done = (k) => { for (const o of L) up(o, k); }; return L;
  }
  return { tanks, choppers, men, clips, play, seat, muzzle, up };
}
