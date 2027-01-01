/* Race – sichtbare Schäden: Dellen und Falten im Vertex-Shader (keine Kopie der Netze, Reparatur = Zahlen auf null),
 * abgeplatzter Lack, gesprungene Scheiben, abgerissene Stoßstangen und Räder, Splitter.
 *   hurtable(mat, D, glass)   Material reagiert auf den Schadenssatz D = dents()
 *   createDebris(scene, T)    Teile, die herumfliegen und liegen bleiben: big(obj, …), shards(…), update(dt), clear() */
import * as THREE from 'three';
import { DRY, DROPS, TIME, WX } from './weather.js';
export const MAXD = 10, MAXH = 14;   // Dellen, Einschusslöcher
export function dents() { return { n: { value: 0 }, a: { value: Array.from({ length: MAXD }, () => new THREE.Vector4()) }, b: { value: Array.from({ length: MAXD }, () => new THREE.Vector4()) }, cut: { value: new THREE.Vector4(99, 0, -99, 0) }, off: { value: new THREE.Vector2() }, glass: { value: 0 }, hn: { value: 0 }, hp: { value: Array.from({ length: MAXH }, () => new THREE.Vector4()) }, hd: { value: Array.from({ length: MAXH }, () => new THREE.Vector3(0, 0, 1)) } }; }
const NOISE = 'float dh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float dn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(dh(i), dh(i+vec3(1,0,0)), f.x), mix(dh(i+vec3(0,1,0)), dh(i+vec3(1,1,0)), f.x), f.y), mix(mix(dh(i+vec3(0,0,1)), dh(i+vec3(1,0,1)), f.x), mix(dh(i+vec3(0,1,1)), dh(i+vec3(1,1,1)), f.x), f.y), f.z); }\n';
const NOWIPE = { wpO: { value: new THREE.Vector4() }, wpA: { value: [new THREE.Vector4(), new THREE.Vector4()] }, wpB: { value: [new THREE.Vector3(1, 0, 1), new THREE.Vector3(1, 0, 1)] }, wpT: { value: new THREE.Vector3() } };   // Auto ohne Wischer
// side = +1 Rumpf (abgerissene Teile fehlen), −1/−2 nur die vordere/hintere Stoßstange
export function hurtable(m, D, kind, side = 1) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { dtN: D.n, dtA: D.a, dtB: D.b, dtC: D.cut, dtO: D.off, dtG: D.glass, dhN: D.hn, dhP: D.hp, dhD: D.hd, dtS: { value: side } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform int dtN; uniform vec4 dtA[${MAXD}], dtB[${MAXD}]; varying float vDm; varying vec3 vOp; ${NOISE}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vOp = position; vDm = 0.; vec3 dsum = vec3(0.); for (int i = 0; i < ${MAXD}; i++) { if (i >= dtN) break; vec3 r = (position - dtA[i].xyz) / dtA[i].w; float q = dot(r, r); if (q < 1.) { float f = (1. - q) * (1. - q), wr = dn3(position * 7. + float(i)) + .6 * dn3(position * 17.) - .8; dsum += dtB[i].xyz * f * (1. + .9 * wr); vDm = max(vDm, f * dtB[i].w); } }
        float dl = length(dsum); transformed += dsum * min(1., .42 / max(dl, 1e-4));`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vDm; varying vec3 vOp; uniform vec4 dtC; uniform vec2 dtO; uniform float dtG, dtS; ${NOISE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        { float jag = (dn3(vOp * 14.) - .5) * .09; bool fr = vOp.z > dtC.x + jag && vOp.y < dtC.y + jag, re = vOp.z < dtC.z + jag && vOp.y < dtC.w + jag; if (dtS > 0. ? (fr && dtO.x > .5) || (re && dtO.y > .5) : dtS > -1.5 ? !fr : !re) discard; }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n if (vDm > .02) { vec3 fn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); normal = normalize(mix(normal, fn, min(.8, vDm * 1.4))); nonPerturbedNormal = normal; }');
    if (kind === 'paint') f = f.replace('#include <map_fragment>', '#include <map_fragment>\n float scr = vDm * (.55 + .9 * dn3(vec3(vOp.x * 9., vOp.y * 60., vOp.z * 9.))); float bareM = smoothstep(.42, .6, scr); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .09, .10) + .12 * dn3(vOp * 40.), bareM); diffuseColor.rgb *= 1. - .35 * vDm;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .75, bareM);').replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat *= 1. - bareM;\n#endif');
    // Rückleuchten: Streuscheibe mit feinen Rippen und dunklen Stegen, dahinter hellere Kerne statt einer gleichmäßig roten Fläche
    if (kind === 'lamp') f = f.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 lq = vOp.xy / vec2(.0085, .0125), lf = abs(fract(lq) - .5) * 2., lw = fwidth(lq) * 1.5; vec2 lr = mix(smoothstep(vec2(1.), vec2(.35), lf), vec2(.62), clamp(lw, 0., 1.)); float lb = abs(fract(vOp.y / .05 + .25) - .5) * 2., lk = .3 + .7 * lr.x * (.55 + .45 * lr.y); lk *= mix(.45, 1., smoothstep(1., .82, lb)); diffuseColor.rgb *= .45 + .75 * lk;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec2 c = (fract(vec2(abs(vOp.x) / .085, vOp.y / .05 + .75)) - .5) * vec2(1.7, 1.); totalEmissiveRadiance *= lk * (.3 + 1.25 * exp(-dot(c, c) * 7.)); totalEmissiveRadiance.g += totalEmissiveRadiance.r * .05; }`);
    // Einschusslöcher: Bohrung entlang der Flugbahn (dhP = Eintritt am Kasten, w = Halbmesser; dhD = Richtung), so sitzt das Loch auf jeder Form richtig. Rand blank, Lack drumherum abgeplatzt
    f = f.replace('uniform float dtG, dtS;', `uniform float dtG, dtS; uniform int dhN; uniform vec4 dhP[${MAXH}]; uniform vec3 dhD[${MAXH}];`).replace('#include <color_fragment>', `#include <color_fragment>
        for (int i = 0; i < ${MAXH}; i++) { if (i >= dhN) break; vec3 w = vOp - dhP[i].xyz; float a = dot(w, dhD[i]); if (a < -.25 || a > 1.) continue; vec3 c = w - a * dhD[i]; float r = length(c) / dhP[i].w; if (r > 5.) continue; float j = dn3(vOp * 90. + float(i)) - .5;
          ${kind === 'glass' ? 'float an = atan(c.y, c.x), ry = smoothstep(.75, .95, dn3(vec3(an * 5., r * .35, float(i)))), k = smoothstep(4.8, 1.2, r) * max(ry, smoothstep(2.4, 1.3, r + j)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82, .87, .88), k * .8); diffuseColor.a = max(diffuseColor.a, k * .8);' : 'float ch = smoothstep(2.7, 2.2, r + j * 1.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .30, .31) * (.7 + .6 * smoothstep(1.7, 1.1, r)), ch);'}
          float o = smoothstep(1.12, .9, r + j * .3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.004), o); diffuseColor.a = max(diffuseColor.a, o); }`);
    if (kind === 'glass') f = f.replace('#include <map_fragment>', `#include <map_fragment>
        if (dtG > .02) { vec3 g = (vOp + .05 * dn3(vOp * 11.)) * 13.; vec3 ci = floor(g), cf = fract(g); float c1 = 9., c2 = 9., id = 0.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) for (int c = -1; c < 2; c++) { vec3 o = vec3(a, b, c), h = vec3(dh(ci + o), dh(ci + o + 17.), dh(ci + o + 41.)); float d = length(o + h - cf); if (d < c1) { c2 = c1; c1 = d; id = h.x; } else c2 = min(c2, d); }
          float here = smoothstep(1. - dtG * 1.25, 1.05 - dtG * .9, dn3(vOp * 1.6) * .8 + .2), ln = (1. - smoothstep(.0, .022 + length(fwidth(g)) * .35, c2 - c1)) * here; if (dtG > .7 && id < (dtG - .7) * 2.6) discard; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .86, .88), ln * .6); diffuseColor.a = max(diffuseColor.a, ln * .6); }`);
    // Regentropfen, zuletzt: sie liegen auf der Scheibe
    if (kind === 'glass' && WX.wet) { s.uniforms.wxT = TIME; s.uniforms.wxD = DRY; Object.assign(s.uniforms, m.userData.wipe || NOWIPE); f = f.replace('void main() {', DROPS + '\nuniform float wxD;\nvoid main() {').replace('#include <opaque_fragment>', `{ vec3 dx = dFdx(vOp), dy = dFdy(vOp), gn = cross(dx, dy); float gl = length(gn), px = length(dx) + length(dy); if (wxD < .5 && gl > 0. && px < .03) { vec2 w = drops(vOp, gn / gl, wxT) * vec2(smoothstep(.03, .008, px), 1.); outgoingLight = mix(outgoingLight, vec3(.52, .56, .60) * clamp(w.y, .05, 1.), w.x * .8); diffuseColor.a = max(diffuseColor.a, w.x * .5); } }\n#include <opaque_fragment>`); }
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'dent' + kind + (WX.wet ? 'nass' : ''); return m;
}

const G = 9.81, V = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3();
export function createDebris(scene, T) {
  const N = 160, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.35, 0.5, 0.06, -0.2, 0.12, 0, 0.5, -0.5, 0.05, 0.3, 0, 0.12, 0], 3)); geo.setIndex([0, 4, 1, 1, 4, 2, 2, 4, 3, 3, 4, 0, 0, 1, 2, 0, 2, 3]); const g2 = geo.toNonIndexed(); g2.computeVertexNormals();
  const sh = new THREE.InstancedMesh(g2, new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide }), N); sh.frustumCulled = false; sh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const col = new THREE.Color(); for (let i = 0; i < N; i++) { sh.setMatrixAt(i, M.makeScale(0, 0, 0)); sh.setColorAt(i, col.set(0x222222)); } scene.add(sh);
  const P = Array.from({ length: N }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: 0, t: 0 })), B = []; let head = 0, live = 0; const loc = {};
  const floor = (o) => { T.locate(o.p.x, o.p.z, o.i ?? -1, loc); o.i = loc.i; return Math.abs(loc.q) < T.rail(loc.i, loc.q < 0 ? -1 : 1) + 2 ? T.surf(loc.i, loc.q) : T.ground(o.p.x, o.p.z); };
  const spin = (q, w, dt) => { const l = w.length(); if (l > 1e-3) q.premultiply(Q.setFromAxisAngle(V.copy(w).divideScalar(l), l * dt)); };
  function shards(x, y, z, vx, vy, vz, n, colors) { for (let k = 0; k < n; k++) { const i = head, o = P[i]; head = (head + 1) % N; o.on = true; o.i = -1; o.t = 14 + Math.random() * 6; o.p.set(x, y, z); o.v.set(vx * 0.65 + (Math.random() - 0.5) * 8, vy + 1 + Math.random() * 4.5, vz * 0.65 + (Math.random() - 0.5) * 8); o.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(30); o.q.random(); o.s = 0.05 + Math.pow(Math.random(), 3) * 0.24; sh.setColorAt(i, col.set(colors[Math.floor(Math.random() * colors.length)])); } sh.instanceColor.needsUpdate = true; live = 1; }
  // großes Teil: obj hängt schon richtig in der Welt; r = halbe Höhe überm Boden, roll = rollt als Rad
  function big(obj, vel, w, r, free, roll) { while (B.length > 7) drop(0); const o = { obj, p: obj.position, q: obj.quaternion, v: new THREE.Vector3(...vel), w: new THREE.Vector3(...w), r, free, roll, t: 25, i: -1 }; scene.add(obj); B.push(o); const m = obj.userData.mate; if (m) { obj.userData.mate = null; big(m, [vel[0] * 0.86, vel[1] * 0.75, vel[2] * 0.86], [w[0] * 0.7, -w[1], w[2]], r, null, roll); } }
  function drop(k) { const o = B.splice(k, 1)[0]; o.obj.removeFromParent(); if (o.free) o.free(); }
  function move(o, dt, r) { o.v.y -= G * dt; o.p.addScaledVector(o.v, dt); const y = floor(o) + r; if (o.p.y < y) { o.p.y = y; if (o.v.y < 0) o.v.y *= -0.32; if (Math.abs(o.v.y) < 0.5) o.v.y = 0; const f = Math.exp(-(o.roll ? 0.5 : 2.6) * dt); o.v.x *= f; o.v.z *= f; o.w.multiplyScalar(Math.exp(-(o.roll ? 0.4 : 3.5) * dt)); return true; } return false; }
  function update(dt) {
    if (live) { live = 0; for (let i = 0; i < N; i++) { const o = P[i]; if (!o.on) continue; live = 1; o.t -= dt; if (o.t <= 0) { o.on = false; sh.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; } if (o.v.lengthSq() > 0.02 || o.t > 12) { move(o, dt, 0.015); spin(o.q, o.w, dt); } const s = o.s * Math.min(1, o.t); sh.setMatrixAt(i, M.compose(o.p, o.q, S.set(s, s, s))); } sh.instanceMatrix.needsUpdate = true; }
    for (let k = B.length - 1; k >= 0; k--) { const o = B[k]; o.t -= dt; if (o.t <= 0) { drop(k); continue; } move(o, dt, o.r); spin(o.q, o.w, dt); if (o.roll) { const sp = Math.hypot(o.v.x, o.v.z); if (sp > 1) { const ax = V.set(o.v.z / sp, 0, -o.v.x / sp); o.w.lerp(ax.multiplyScalar(sp / o.r), Math.min(1, dt * 3)); } } }
  }
  const clear = () => { while (B.length) drop(0); P.forEach((o, i) => { o.on = false; sh.setMatrixAt(i, M.makeScale(0, 0, 0)); }); sh.instanceMatrix.needsUpdate = true; };
  return { shards, big, update, clear, count: () => B.length };
}
