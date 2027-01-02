/* Race – Bombentrichter fürs Bild: reißt die gezeigte Straße wirklich auf (Form und Schnitt: crater.js, Physik dazu: physics.js hole).
 *   createCraters({ T, scene, mat, flat, puff, tint }) → { prime(), ready(h), open(h, alt) → { free }, update(dt, cars), clear() }
 *   prime   Vorlagen anlegen, damit die Shader beim Laden übersetzt werden;  ready = alles rechnen, kurz bevor die Bombe trifft;  open = Loch auf (alt: die Platten liegen schon)
 * Fahrbahn, Randstein und Gelände verlieren im Umkreis ihre Dreiecke, der Rest kommt beschnitten in ein Flicknetz. Was herausgeschnitten wurde, fliegt als Platte davon: dieselben Dreiecke
 * mit demselben Belag samt Linien und Farbe, nur mit Dicke. Der Flug ist aus dem Ort der Bombe gerechnet, auf allen Rechnern also gleich; wer eine liegende Platte anfährt, stößt sie weg. */
import * as THREE from 'three';
import { cells, depth, dice, inside, lift, outside, skin } from './crater.js';
const { cos, sin, PI, max, min, hypot, sqrt, abs } = Math, G = 9.81, THICK = 0.17, Y = new THREE.Vector3(0, 1, 0);

export function createCraters({ T, scene, mat, flat, puff, tint }) {
  let bases = null; const open2 = new Set(), made = new Map(), L = {}, v = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), ax = new THREE.Vector3();
  // Erde: Farbe je Ecke, dazu Körnung und Steinchen aus der Lage in der Welt
  const soil = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); soil.onBeforeCompile = (h, R) => {
    mat.onBeforeCompile.call(mat, h, R); h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; varying vec3 vSoil;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoil = rest;');
    h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSoil; float sH(vec3 p){ return fract(sin(dot(p, vec3(41.3, 289.1, 97.7))) * 43758.5453); } float sN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(sH(i), sH(i+vec3(1,0,0)), f.x), mix(sH(i+vec3(0,1,0)), sH(i+vec3(1,1,0)), f.x), f.y), mix(mix(sH(i+vec3(0,0,1)), sH(i+vec3(1,0,1)), f.x), mix(sH(i+vec3(0,1,1)), sH(i+vec3(1,1,1)), f.x), f.y), f.z); }
      float sR(vec3 p){ return sN(p * 6.) * .5 + sN(p * 17.) * .32 + sN(p * 41.) * .18; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sD = length(vViewPosition), sK = smoothstep(34., 10., sD), s0 = sR(vSoil), s1 = smoothstep(.66, .78, sN(vSoil * 13. + 4.)); diffuseColor.rgb *= mix(1., .35 + 1.3 * s0, .4 + .6 * sK); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19, .175, .155) * (.6 + .8 * s0), s1 * .55);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (sK > 0.) { const float e = .02; vec3 g = vec3(sR(vSoil + vec3(e, 0., 0.)), sR(vSoil + vec3(0., e, 0.)), sR(vSoil + vec3(0., 0., e))) - s0; normal = normalize(normal - (viewMatrix * vec4(g, 0.)).xyz * 3.2 * sK); }`); };
  soil.customProgramCacheKey = () => 'erde' + mat.customProgramCacheKey();

  /* ---------- Netze der Landschaft ---------- */
  const isGround = (o) => o.isMesh && o.visible && o.material.userData?.torn && o.geometry.index && o.geometry.attributes.normal;
  function gather() {
    bases = []; scene.updateMatrixWorld(); scene.traverse((o) => { if (!isGround(o) || o.userData.patch) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const e = o.matrixWorld.elements; if (abs(e[0] - 1) + abs(e[12]) + abs(e[13]) + abs(e[14]) > 1e-6) return;   // nur Netze in Weltkoordinaten
      bases.push({ o, g, I: null, holes: new Map(), patch: null }); });
  }
  function corner(g, i) { const p = g.attributes.position, a = g.attributes.a, n = g.attributes.normal; return [p.getX(i), p.getY(i), p.getZ(i), a ? a.getX(i) : 0, a ? a.getY(i) : 0, a ? a.getZ(i) : 0, a && a.itemSize > 3 ? a.getW(i) : 0, n.getX(i), n.getY(i), n.getZ(i)]; }
  function hits(b, h, R) {   // Dreiecke im Umkreis, als Anfang im Index
    const B = b.g.boundingBox; if (B.min.x > h.x + R || B.max.x < h.x - R || B.min.z > h.z + R || B.max.z < h.z - R || B.min.y > h.y + 3 || B.max.y < h.y - 3) return null;
    const I = (b.I ||= b.g.index.array.slice()), P = b.g.attributes.position.array, out = []; for (let k = 0; k < I.length; k += 3) { const a = I[k] * 3, c = I[k + 1] * 3, d = I[k + 2] * 3; if (min(P[a], P[c], P[d]) > h.x + R || max(P[a], P[c], P[d]) < h.x - R || min(P[a + 2], P[c + 2], P[d + 2]) > h.z + R || max(P[a + 2], P[c + 2], P[d + 2]) < h.z - R || min(P[a + 1], P[c + 1], P[d + 1]) > h.y + 2.5 || max(P[a + 1], P[c + 1], P[d + 1]) < h.y - 2.5) continue; out.push(k); } return out.length ? out : null;
  }
  const fill = (list, g) => { const P = [], A = [], N = []; for (const p of list) for (let n = 1; n + 1 < p.length; n++) for (const c of [p[0], p[n], p[n + 1]]) { P.push(c[0], c[1], c[2]); A.push(c[3], c[4], c[5], c[6]); N.push(c[7], c[8], c[9]); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g; };
  function mend(b) {   // Grundnetz neu: betroffene Dreiecke weg, ihr Rest ins Flicknetz
    const idx = b.g.index, off = new Map(); for (const [h, l] of b.holes) for (const k of l) { if (!off.has(k)) off.set(k, []); off.get(k).push(h); }
    for (const k of b.was || []) if (!off.has(k)) { for (let n = 0; n < 3; n++) idx.array[k + n] = b.I[k + n]; idx.addUpdateRange(k, 3); } const rest = []; for (const [k, hs] of off) { if (!b.was?.has(k)) { idx.array[k + 1] = idx.array[k + 2] = idx.array[k]; idx.addUpdateRange(k, 3); } let l = [[0, 1, 2].map((n) => corner(b.g, b.I[k + n]))]; for (const h of hs) l = outside(l, h.hull); rest.push(...l); }
    idx.needsUpdate = true; b.was = new Set(off.keys()); if (b.patch) { scene.remove(b.patch); b.patch.geometry.dispose(); b.patch = null; }
    if (rest.length) { const m = b.patch = new THREE.Mesh(fill(rest, new THREE.BufferGeometry()), b.o.material); m.userData.patch = true; m.receiveShadow = b.o.receiveShadow; m.castShadow = b.o.castShadow; m.renderOrder = b.o.renderOrder; scene.add(m); }
  }

  /* ---------- Ein Trichter ---------- */
  function hull(h, rnd) { let p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [h.x + x * h.r * 3, 0, h.z + z * h.r * 3]); const n = 11; for (let k = 0; k < n; k++) { const a = (k + 0.9 * (rnd() - 0.5)) / n * 2 * PI, d = h.r * (1.2 + 0.3 * rnd()), c = cos(a), s = sin(a), far = h.r * 9, half = [[h.x + c * d - s * far, h.z + s * d + c * far], [h.x - c * far - s * far, h.z - s * far + c * far], [h.x - c * far + s * far, h.z - s * far - c * far], [h.x + c * d + s * far, h.z + s * d - c * far]]; p = inside(p, half) || p; } return p.map(([x, , z]) => [x, z]); }
  function build(h) {
    if (!bases) gather(); const rnd = dice({ x: h.x + 3, z: h.z - 7 }), r = h.r, loose = T.loose(h.i) > 0.5, top = (x, z) => skin(T, x, z, h.i), C = { h, pieces: [], groups: new Map(), cuts: [], meshes: [], live: false, hull: hull(h, rnd) }; h.hull = C.hull; const R = Math.max(...C.hull.map(([x, z]) => hypot(x - h.x, z - h.z))) + 0.05;
    const dark = loose ? tint(0.15, 0.115, 0.085) : [0.05, 0.049, 0.048], gravel = loose ? dark : [0.115, 0.1, 0.085], earth = tint(0.085, 0.056, 0.036), part = (m) => { let g = C.groups.get(m); if (!g) C.groups.set(m, g = { P: [], N: [], A: [], R: [], C: [] }); return g; };
    const tri = []; for (const b of bases) { const l = hits(b, h, R); if (!l) continue; C.cuts.push([b, l]); for (const k of l) { const t = [0, 1, 2].map((n) => corner(b.g, b.I[k + n])), x = (t[0][0] + t[1][0] + t[2][0]) / 3, z = (t[0][2] + t[1][2] + t[2][2]) / 3; if ((t[0][1] + t[1][1] + t[2][1]) / 3 > top(x, z) - 0.12) tri.push([t, b.o.material.userData.torn()]); } }   // das Gelände unter der Straße wird nur weggeschnitten
    const film = { P: [], C: [] }, mud = tint(0.21, 0.14, 0.088); const shape = cells(h), list = [...shape.in.map((c) => [c, 0]), ...shape.rim.map((c) => [c, 1])];
    for (const [c0, rim] of list) {
      let c = c0; if (rim) { const p = inside(c0.map(([x, z]) => [x, 0, z]), C.hull); if (!p) continue; c = p.map(([x, , z]) => [x, z]); } if (!rim && loose && rnd() < 0.55) continue;   // Schotter zerfällt zu Staub, nur wenige Schollen halten zusammen
      let cx = 0, cz = 0; for (const [x, z] of c) { cx += x / c.length; cz += z / c.length; } const o = { rim, at: [], r: Math.max(...c.map(([x, z]) => hypot(x - cx, z - cz))) }, th = THICK * (0.85 + 0.3 * rnd()) * (loose ? 0.7 : 1), cy = top(cx, cz) - (rim ? 0 : th / 2);
      const l = hypot(cx - h.x, cz - h.z) || 1, ux = (cx - h.x) / l, uz = (cz - h.z) / l, e = c.map(([x, z]) => (x - h.x) * ux + (z - h.z) * uz), e1 = Math.max(...e), e0 = Math.min(...e), up = rim ? lift(max(0.95, e0 / r), r) * (loose ? 0.9 : rnd() < 0.3 ? 0.15 : 0.6 + 0.9 * rnd()) : 0, sl = up / max(0.2, e1 - e0), high = (x, z) => rim ? sl * max(0, e1 - (x - h.x) * ux - (z - h.z) * uz) : 0;
      for (const [t, m] of tri) { const p = inside(t, c); if (!p) continue; const g = part(m), a = g.P.length / 3; for (let n = 1; n + 1 < p.length; n++) for (const k of [p[0], p[n], p[n + 1]]) { g.P.push(k[0] - cx, k[1] + high(k[0], k[2]) - cy, k[2] - cz); v.set(k[7] + ux * sl, k[8], k[9] + uz * sl).normalize(); g.N.push(v.x, v.y, v.z); g.A.push(k[3], k[4], k[5], k[6]); g.R.push(k[0], k[1], k[2]); if (rim) { const u = hypot(k[0] - h.x, k[2] - h.z) / r; film.P.push(k[0], k[1] + high(k[0], k[2]) + 0.006, k[2]); film.C.push(...mud, 0.16 + 0.46 * min(1, max(0, (u - 0.85) / 0.55))); } } o.at.push([g, a, g.P.length / 3 - a]); }
      // Bruchkante: oben Asphalt, darunter Tragschicht, unten ausgefranst
      const low = c.map(([x, z]) => { const k = 0.8 + 0.17 * rnd(); return [cx + (x - cx) * k, cz + (z - cz) * k]; }), put = (g, p, col) => { const f = 0.85 + 0.3 * rnd(); v.subVectors(new THREE.Vector3(...p[1]), new THREE.Vector3(...p[0])).cross(new THREE.Vector3(...p[2]).sub(new THREE.Vector3(...p[0]))).normalize(); for (const k of p) { g.P.push(k[0] - cx, k[1] - cy, k[2] - cz); g.N.push(v.x, v.y, v.z); g.C.push(...col.map((w) => w * f)); g.R.push(k[0] - h.x, k[1] - h.y, k[2] - h.z); } };
      const Yt = (x, z) => top(x, z) + high(x, z), ring = (pts, dy, src = c) => pts.map(([x, z], n) => [x, Yt(src[n][0], src[n][1]) - dy, z]), A = ring(c, 0), M = ring(c, th * 0.55), B = ring(low, th + 0.02), g = part(soil), a = g.P.length / 3; for (let n = 0; n < c.length; n++) { const m = (n + 1) % c.length; put(g, [A[n], A[m], M[m]], dark); put(g, [A[n], M[m], M[n]], dark); put(g, [M[n], M[m], B[m]], gravel); put(g, [M[n], B[m], B[n]], gravel); } for (let n = 1; n + 1 < c.length; n++) put(g, [B[0], B[n], B[n + 1]], gravel); o.at.push([g, a, g.P.length / 3 - a]);
      // Flug: im Bogen weg, um eine waagerechte Achse, halbe Drehungen, damit die Platte flach liegt (oft falsch herum)
      Object.assign(o, { x: cx, y: cy, z: cz, x0: cx, y0: cy, z0: cz, th, q: new THREE.Quaternion(), state: rim ? 'fest' : 'flug' }); if (!rim) {
        const ang = Math.atan2(cz - h.z, cx - h.x) + (rnd() - 0.5) * (l < 0.3 ? 6 : 1.1), back = rnd() < 0.16, D = back ? r * 0.5 * rnd() : r * 1.5 + 1 + 8.5 * rnd() ** 1.7; let lx = h.x + cos(ang) * D, lz = h.z + sin(ang) * D; T.locate(lx, lz, h.i, L); const w = T.rail(L.i, L.q < 0 ? -1 : 1) - 0.7; if (abs(L.q) > w) { const d = Math.sign(L.q) * (abs(L.q) - w); lx += T.TZ[L.i] * d; lz -= T.TX[L.i] * d; }
        const f = hypot(lx - h.x, lz - h.z) / r, ly = top(lx, lz) + (f < 1.7 ? lift(f, r) : 0) + th * 0.5, vy = 5.5 + 6.5 * rnd(); o.t1 = (vy + sqrt(vy * vy + 2 * G * max(0, cy - ly))) / G; o.vy = vy; o.lx = lx; o.ly = ly; o.lz = lz; o.ax = -sin(ang) + (rnd() - 0.5) * 0.7; o.az = cos(ang) + (rnd() - 0.5) * 0.7; const n = hypot(o.ax, o.az); o.ax /= n; o.az /= n; o.turn = -PI * (1 + Math.floor(rnd() * 3.4)); o.t2 = back ? 0 : 0.22 + 0.2 * rnd(); o.hop = back ? 0 : 0.3 + 0.9 * rnd(); o.lean = (rnd() - 0.5) * 0.14; o.dx = cos(ang); o.dz = sin(ang); }
      C.pieces.push(o);
    }
    // Mulde: unter den hochgedrückten Schollen hindurch bis unter den heilen Belag
    const K = 30, F = [0.16, 0.32, 0.48, 0.62, 0.75, 0.87, 0.98, 1.12, 1.3, 1.56], P = [], Co = [], tone = F.map(() => 0), W = (a, f) => 1 + 0.05 * sin(a * 5 + h.x) + 0.04 * sin(a * 9 + h.z * 3) * (f < 1.2 ? 1 : 0), pt = (a, f) => { const k = f * (f > 1.2 ? 1 : W(a, f)), x = h.x + cos(a) * r * k, z = h.z + sin(a) * r * k, y = f > 0.9 ? min(lift(f, r), -0.06 - 0.3 * (f - 0.9)) : min(lift(f, r), -0.05) + (rnd() - 0.5) * 0.07; return [x, top(x, z) + y, z]; }; void tone;
    const rows = F.map((f) => Array.from({ length: K }, (_, k) => pt((k + (rnd() - 0.5) * 0.5) / K * 2 * PI, f))), mid = pt(0, 0.0), paint = (p) => { const d = top(p[0], p[2]) - p[1], k = min(1, max(0, (d - 0.14) / 0.16)); return gravel.map((g, n) => (g * 0.8 * (1 - k) + earth[n] * 1.15 * k) * (1 - 0.35 * d / depth(r))); }, face = (...p) => { for (const k of p) { P.push(...k); Co.push(...paint(k)); } };
    for (let k = 0; k < K; k++) { const n = (k + 1) % K; face(mid, rows[0][n], rows[0][k]); for (let j = 0; j + 1 < F.length; j++) face(rows[j][k], rows[j][n], rows[j + 1][k], rows[j][n], rows[j + 1][n], rows[j + 1][k]); }
    // Schnittkante des heilen Belags: wo keine Scholle davorliegt, sieht man auf seine Dicke
    const wall = C.hull.flatMap((p, n) => { const e = C.hull[(n + 1) % C.hull.length], m = Math.ceil(hypot(e[0] - p[0], e[1] - p[1]) / 0.5); return Array.from({ length: m }, (_, k) => [p[0] + (e[0] - p[0]) * k / m, p[1] + (e[1] - p[1]) * k / m]); }), step = [0, 0.1, 0.42]; for (let n = 0; n < wall.length; n++) { const a = wall[n], b = wall[(n + 1) % wall.length]; for (let k = 0; k < 2; k++) { const u = (p, d) => [p[0], top(p[0], p[1]) - d, p[1]], c = k ? gravel : dark; P.push(...u(a, step[k]), ...u(a, step[k + 1]), ...u(b, step[k]), ...u(b, step[k]), ...u(a, step[k + 1]), ...u(b, step[k + 1])); for (let m = 0; m < 6; m++) Co.push(...c); } }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bg.setAttribute('rest', new THREE.Float32BufferAttribute(P.map((w, n) => w - [h.x, h.y, h.z][n % 3]), 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(Co, 3)); bg.computeVertexNormals(); const bowl = new THREE.Mesh(bg, soil); bowl.receiveShadow = true; C.meshes.push(bowl); if (film.P.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(film.P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(film.C, 4)); g.computeVertexNormals(); const m = new THREE.Mesh(g, flat); m.receiveShadow = true; m.renderOrder = 2; C.meshes.push(m); }   // Erde auch auf den Schollen
    for (const [m, g] of C.groups) { const b = new THREE.BufferGeometry(), set = (k, a, n) => b.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.base = Float32Array.from(g.P); g.norm = Float32Array.from(g.N); set('position', g.P, 3); set('normal', g.N, 3); set('rest', g.R, 3); if (g.C.length) set('color', g.C, 3); else set('a', g.A, 4); b.boundingSphere = new THREE.Sphere(new THREE.Vector3(h.x, h.y + 3, h.z), 24); g.pos = b.attributes.position; g.nor = b.attributes.normal; const o = new THREE.Mesh(b, m); o.castShadow = o.receiveShadow = true; o.renderOrder = 1; C.meshes.push(o); }
    for (const o of C.pieces) place(o); return C;
  }
  function place(o) {   // Platte in die Netze schreiben
    for (const [g, a, n] of o.at) { for (let k = a * 3; k < (a + n) * 3; k += 3) { v.set(g.base[k], g.base[k + 1], g.base[k + 2]).applyQuaternion(o.q); g.pos.array[k] = v.x + o.x; g.pos.array[k + 1] = v.y + o.y; g.pos.array[k + 2] = v.z + o.z; v.set(g.norm[k], g.norm[k + 1], g.norm[k + 2]).applyQuaternion(o.q); g.nor.array[k] = v.x; g.nor.array[k + 1] = v.y; g.nor.array[k + 2] = v.z; } g.pos.needsUpdate = g.nor.needsUpdate = true; }
  }
  const floor = (C, x, z) => { T.locate(x, z, C.h.i, L); const f = hypot(x - C.h.x, z - C.h.z) / C.h.r; return skin(T, x, z, L.i) + (f < 1.7 ? lift(f, C.h.r) : 0); };
  function fly(C, o) {
    const t = C.t; if (t < o.t1) { const u = t / o.t1; o.x = o.x0 + (o.lx - o.x0) * u; o.z = o.z0 + (o.lz - o.z0) * u; o.y = o.y0 + o.vy * t - G * t * t / 2; if (o.y < o.ly && u > 0.5) o.y = o.ly; o.q.setFromAxisAngle(ax.set(o.ax, 0, o.az), o.turn * u); return; }
    const u = o.t2 ? min(1, (t - o.t1) / o.t2) : 1; if (!o.down) { o.down = true; if (!C.old) puff(o.lx, o.ly, o.lz, o.dx, 0.6, o.dz, 0.5, 2.2, 0.9, C.dust, 0.35); }
    o.x = o.lx + o.dx * o.hop * u; o.z = o.lz + o.dz * o.hop * u; T.locate(o.x, o.z, C.h.i, L); const w = T.rail(L.i, L.q < 0 ? -1 : 1) - 0.5; if (abs(L.q) > w) { const d = Math.sign(L.q) * (abs(L.q) - w); o.x += T.TZ[L.i] * d; o.z -= T.TX[L.i] * d; }
    o.y = floor(C, o.x, o.z) + o.th * 0.5 + (o.t2 ? G * o.t2 * o.t2 / 2 * u * (1 - u) : 0); o.q.setFromAxisAngle(ax.set(o.ax, 0, o.az), o.turn + o.lean + 0.3 * sin(PI * u) * (1 - u)); if (u >= 1) o.state = 'liegt';
  }
  // Angefahren: weg damit. Das sieht jeder auf seinem Rechner für sich, es hat keine Wirkung aufs Auto
  function kick(C, o, cars) {
    for (const c of cars) { const s = c.v && c.v.x !== undefined ? c.v : c.cur, dx = o.x - s.x, dz = o.z - s.z; if (abs(dx) + abs(dz) > 9 || abs(o.y - s.y) > 2) continue; const B = c.dims.box, f = dx * c.fx + dz * c.fz, e = dx * c.rx + dz * c.rz, w = B.x + o.r * 0.55; if (abs(e) > w || f > B.z1 + o.r * 0.5 || f < B.z0 - o.r * 0.5) continue; const sp = hypot(c.cur.vx, c.cur.vz); if (sp < 1.2) continue;
      const sd = (e < 0 ? -1 : 1) * (0.25 + 0.35 * Math.random()), k = 0.55 + 0.35 * Math.random(); Object.assign(o, { state: 'frei', vx: c.cur.vx * k + c.rx * sd * sp, vz: c.cur.vz * k + c.rz * sd * sp, vy: min(4.5, 0.6 + sp * 0.1 * (0.5 + Math.random())), wx: c.rx, wz: c.rz, w: min(9, sp * 0.35) * (Math.random() < 0.5 ? -1 : 1), quiet: 0 }); return; }
  }
  function roll(C, o, dt) {
    o.vy -= G * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.q.premultiply(q.setFromAxisAngle(ax.set(o.wx, 0, o.wz), o.w * dt)); T.locate(o.x, o.z, C.h.i, L); const w = T.rail(L.i, L.q < 0 ? -1 : 1) - 0.5; if (abs(L.q) > w) { const n = Math.sign(L.q), nx = -T.TZ[L.i] * n, nz = T.TX[L.i] * n, d = abs(L.q) - w, k = o.vx * nx + o.vz * nz; o.x -= nx * d; o.z -= nz * d; if (k > 0) { o.vx -= 1.3 * k * nx; o.vz -= 1.3 * k * nz; } }
    const g = floor(C, o.x, o.z) + o.th * 0.5; if (o.y > g) return; o.y = g; if (o.vy < -1) o.vy *= -0.25; else o.vy = 0; const f = Math.exp(-dt * 5); o.vx *= f; o.vz *= f; o.w *= Math.exp(-dt * 9);
    v.set(0, 1, 0).applyQuaternion(o.q); q2.setFromUnitVectors(v, v.y > 0 ? Y : ax.set(0, -1, 0)).multiply(o.q); o.q.slerp(q2, 1 - Math.exp(-dt * 12)); if (hypot(o.vx, o.vz) < 0.15 && (o.quiet += dt) > 0.3) { o.q.copy(q2); o.state = 'liegt'; }
  }

  /* ---------- Gras und lose Steine, die im Loch stünden ---------- */
  const hid = new THREE.Matrix4(); function weed(C) {
    const { h } = C, R = h.r * 1.4; C.weeds = []; scene.traverse((o) => {
      const t = o.geometry?.attributes?.t; if (o.isMesh && t?.isInstancedBufferAttribute && t.itemSize === 4) { const s = o.geometry.boundingSphere; if (s && hypot(s.center.x - h.x, s.center.z - h.z) > s.radius + R) return; for (let k = 0; k < t.count; k++) if (hypot(t.getX(k) - h.x, t.getZ(k) - h.z) < R) { const y = t.getY(k); C.weeds.push(() => { t.setY(k, y); t.needsUpdate = true; }); t.setY(k, -900); t.needsUpdate = true; } return; }
      if (!o.isInstancedMesh || !o.material.userData?.loose) return; const a = o.instanceMatrix.array; for (let k = 0; k < o.count; k++) if (hypot(a[k * 16 + 12] - h.x, a[k * 16 + 14] - h.z) < R) { const m = new THREE.Matrix4(); o.getMatrixAt(k, m); C.weeds.push(() => { o.setMatrixAt(k, m); o.instanceMatrix.needsUpdate = true; }); o.setMatrixAt(k, hid.makeScale(0, 0, 0)); o.instanceMatrix.needsUpdate = true; } });
  }

  function ready(h) { if (!made.has(h)) made.set(h, build(h)); return made.get(h); }
  function open(h, old) {
    const C = ready(h); made.delete(h); C.dust = tint(0.5, 0.42, 0.34); C.old = old; C.t = old ? 99 : 0; C.live = true; for (const [b, l] of C.cuts) { b.holes.set(h, l); mend(b); } weed(C); C.meshes.forEach((m) => scene.add(m)); open2.add(C); if (old) for (const o of C.pieces) if (o.state === 'flug') { fly(C, o); place(o); }
    return { free() { if (!open2.delete(C)) return; for (const [b] of C.cuts) { b.holes.delete(h); mend(b); } C.weeds.forEach((f) => f()); C.meshes.forEach((m) => { scene.remove(m); m.geometry.dispose(); }); } };
  }
  function update(dt, cars) {
    if (!(dt > 0)) return; for (const C of open2) { C.t += dt; for (const o of C.pieces) { if (o.state === 'fest') continue; if (o.state === 'flug') fly(C, o); else if (o.state === 'frei') roll(C, o, dt); else { kick(C, o, cars); if (o.state === 'liegt') continue; } place(o); } }
  }
  // je Belag ein unsichtbares Muster der losen Platte
  function prime() { const g = new THREE.BufferGeometry(), z = (n) => new THREE.Float32BufferAttribute(new Float32Array(3 * n), n), seen = new Set(); for (const [k, n] of [['position', 3], ['normal', 3], ['a', 4], ['rest', 3], ['color', 3]]) g.setAttribute(k, z(n)); const add = (m) => { if (seen.has(m)) return; seen.add(m); const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.visible = false; scene.add(o); }; add(soil); const near = []; scene.traverse((o) => { if (isGround(o)) near.push(o); }); for (const o of near) { const B = o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox); if (o.geometry.attributes.a && B) add(o.material.userData.torn()); } }
  return { prime, ready, open, update, clear: () => made.clear(), get list() { return open2; } };
}
