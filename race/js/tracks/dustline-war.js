/* Race – Gefechte am Rand von „Dustline“: Trupps auf Erdwällen neben der Straße und auf den Felsabsätzen der Schlucht beschießen sich.
 *   createWar({ T, scene, gnd, merge, mat, land, cliff, puff, say, people }) → { spots: [[x, z, r²], …], show(dt, cam), reset(), now() }
 * Nur Kulisse: kein Schuss trifft ein Auto, alles steht hinter der Schiene. Wer getroffen wird, fällt um und hinterlässt eine Kiste mit grünem Rauch;
 * Ersatz kommt erst, wenn niemand hinsieht. Gerechnet wird nur in der Nähe der Kamera, Figuren teilen sich fünf Netze (eins je Haltung). */
import * as THREE from 'three';
import { shade } from '../shade.js';
import { still } from '../core.js';
import { rod, box, ball, tint } from '../stand.js';
import { ZONES } from './dustline-plan.js';
import { face } from './dustline.js';
const { sin, cos, min, max, abs, PI, random, hypot, floor, round, atan2 } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z), pick = (l) => l[floor(random() * l.length)];
export const SITES = [[735, 'road'], [1205, 'road'], [1620, 'road'], [1960, 'rim'], [2185, 'rim'], [2405, 'rim'], [2690, 'road'], [3065, 'road']];
const NEAR = 430, POSE = ['stand', 'kneel', 'runA', 'runB'], TEAM = [[[0.235, 0.27, 0.145], [0.75, 0.10, 0.06]], [[0.50, 0.37, 0.21], [0.07, 0.22, 0.62]]];   // Uniform und Armbinde
const DUST = [0.62, 0.40, 0.24], GREY = [0.42, 0.38, 0.35], BLACK = [0.075, 0.07, 0.068], FIRE = [9, 3.6, 0.9], FLASH = [14, 8, 2.6], GREEN = [0.16, 0.5, 0.2];

/* ---------- Soldat: Blick nach +z, Ursprung zwischen den Füßen. part 0 = eigene Farbe, 1 = Uniform, 2 = Armbinde ---------- */
function soldier(pose, merge) {
  const G = [], put = (part, hex, ...l) => { for (const g of l) { tint(g, hex); g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(part), 1)); G.push(g); } };
  const run = pose[0] === 'r', k = pose === 'kneel', f = pose === 'runA' ? 1 : -1, h = k ? 0.52 : run ? 0.88 : 0.94, l = k ? 0.1 : run ? 0.3 : 0.14, C = V(0, h + 0.46, l), HD = V(-0.03, h + 0.73, l + (run ? 0.1 : 0.07));
  // Beine
  const legs = k ? [[V(-0.12, h, 0), V(-0.15, 0.1, 0.02), V(-0.15, 0.08, -0.42)], [V(0.12, h, 0), V(0.16, 0.5, 0.4), V(0.16, 0.08, 0.34)]] : run ? [[V(-0.1, h, 0), V(-0.12, 0.52, f > 0 ? 0.3 : -0.02), V(-0.12, f > 0 ? 0.12 : 0.42, f > 0 ? 0.3 : -0.42)], [V(0.1, h, 0), V(0.12, 0.52, f > 0 ? -0.02 : 0.3), V(0.12, f > 0 ? 0.42 : 0.12, f > 0 ? -0.42 : 0.3)]] : [[V(-0.1, h, 0), V(-0.18, 0.5, -0.06), V(-0.2, 0.08, -0.26)], [V(0.1, h, 0), V(0.17, 0.5, 0.18), V(0.17, 0.08, 0.2)]];
  for (const [a, b, c] of legs) { put(1, 0xd8d8d8, rod(a, b, 0.095, 0.072, 8), rod(b, c, 0.07, 0.052, 8), ball(b.x, b.y, b.z, 0.073)); put(0, 0x2c241b, box(0.11, 0.1, 0.28, c.x, c.y - 0.03, c.z + 0.05)); put(0, 0x24261f, box(0.12, 0.13, 0.06, b.x, b.y, b.z + 0.06)); }
  // Rumpf mit Weste, Taschen und Rucksack
  put(1, 0xffffff, rod(V(0, h - 0.06, 0), C, 0.15, 0.185, 10), ball(C.x, C.y + 0.03, C.z, 0.215, 0.1, 0.125)); put(0, 0x34362c, rod(V(0, h + 0.06, l * 0.25), V(0, h + 0.44, l), 0.172, 0.196, 10), box(0.36, 0.05, 0.27, 0, h, 0.02), ...[-0.11, 0, 0.11].map((x) => box(0.09, 0.14, 0.07, x, h + 0.16, l * 0.4 + 0.18)));
  put(0, 0x4a4634, box(0.3, 0.4, 0.17, 0, h + 0.3, l * 0.6 - 0.24), box(0.24, 0.12, 0.13, 0, h + 0.55, l - 0.2)); put(0, 0x6a6048, rod(V(-0.17, h + 0.1, l * 0.3 - 0.24), V(0.17, h + 0.1, l * 0.3 - 0.24), 0.065, 0.065, 9));
  // Kopf mit Helm und Brille
  put(0, 0xb98262, rod(V(C.x, C.y + 0.06, C.z), HD, 0.055, 0.055, 7), ball(HD.x, HD.y, HD.z, 0.085, 0.112, 0.098, 10)); put(1, 0xb4b4b4, new THREE.SphereGeometry(1, 14, 7, 0, 2 * PI, 0, 1.75).scale(0.118, 0.115, 0.136).translate(HD.x, HD.y + 0.035, HD.z - 0.01), box(0.17, 0.018, 0.06, HD.x, HD.y + 0.045, HD.z + 0.12)); put(0, 0x111214, box(0.14, 0.05, 0.03, HD.x, HD.y + 0.012, HD.z + 0.088));
  // Gewehr mit Magazin, Griffstück und Visier; Hände daran
  const gy = h + (run ? 0.3 : 0.61), gx = -0.07, z0 = l + (run ? 0.12 : 0.14), W = [box(0.045, 0.085, 0.3, gx, gy, z0 + 0.2), box(0.035, 0.2, 0.06, gx, gy - 0.13, z0 + 0.25).rotateX(0), rod(V(gx, gy + 0.015, z0 + 0.35), V(gx, gy + 0.015, z0 + 0.86), 0.014, 0.012, 7), box(0.03, 0.05, 0.12, gx, gy + 0.075, z0 + 0.2), rod(V(gx, gy + 0.015, z0 + 0.82), V(gx, gy + 0.015, z0 + 0.93), 0.021, 0.021, 7), box(0.03, 0.11, 0.045, gx, gy - 0.08, z0 + 0.09)];
  put(0, 0x17181b, ...W); put(0, 0x5b3517, box(0.05, 0.065, 0.24, gx, gy + 0.005, z0 + 0.46), box(0.04, 0.1, 0.24, gx, gy - 0.02, z0 - 0.07));
  for (const [s, e, p] of [[-1, V(-0.33, h + (run ? 0.12 : 0.36), l + 0.06), V(gx, gy - 0.07, z0 + 0.1)], [1, V(0.24, h + (run ? 0.12 : 0.34), l + 0.3), V(gx + 0.03, gy - 0.03, z0 + 0.44)]]) { const S = V(s * 0.21, C.y, C.z), m = S.clone().lerp(e, 0.32), n = S.clone().lerp(e, 0.62); put(1, 0xffffff, rod(S, e, 0.068, 0.054, 8), rod(e, p, 0.052, 0.04, 8), ball(e.x, e.y, e.z, 0.055)); put(2, 0xffffff, rod(m, n, 0.071, 0.066, 9)); put(0, 0x1e1f1c, ball(p.x, p.y, p.z, 0.05, 0.045, 0.055, 7)); }
  const g = merge(G); g.userData.muzzle = V(gx, gy + 0.015, z0 + 0.95); return g;
}

export function createWar({ T, scene, gnd, merge, mat, land, cliff, puff, say, people = 5 }) {
  const N = T.N, L = {}, spots = [], S = [], still2 = new THREE.Matrix4(), hash = (n) => { const s = sin(n * 127.1) * 43758.5453; return s - floor(s); };

  /* ---------- Stellungen ---------- */
  const own = (g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
  // Sandsäcke: Bogen vor (x, z), Blick yaw; w = halbe Breite, je Lage versetzt
  const bags = (G, x, y, z, yaw, w, rows) => { for (let r = 0; r < rows; r++) for (let n = 0, c = round(w * 2 / 0.56); n < c; n++) { const u = -w + (n + 0.5 + (r % 2 ? 0.45 : 0)) * 0.56, v = 0.62 - 0.12 * (u / w) ** 2 * 3, q = hash(n * 3.1 + r * 7 + x), g = own(new THREE.SphereGeometry(1, 9, 6).scale(0.31, 0.125, 0.17).rotateY((q - 0.5) * 0.35)); tint(g, new THREE.Color(0x9a8258).multiplyScalar(0.62 + 0.5 * q).getHex()); G.push(g.translate(u, 0.1 + r * 0.2, v).rotateY(yaw).translate(x, y, z)); } };
  const crate = (c = 0x4c5133) => [[c, 0.92, 0.46, 0.52, 0.23], [0x2c2f20, 0.96, 0.05, 0.56, 0.05], [0x2c2f20, 0.96, 0.05, 0.56, 0.42], [0xb9ac7a, 0.3, 0.12, 0.53, 0.25]].map(([h, w, t, d, y]) => tint(own(new THREE.BoxGeometry(w, t, d).translate(0, y, 0)), h));
  // ausgebranntes Auto aus zwei Seitenrissen
  const wreck = () => { const prof = (P, w, h) => { const s = new THREE.Shape(P.map(([a, b]) => new THREE.Vector2(a, b))); return tint(own(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).translate(0, 0, -w / 2)), h); }, G = [prof([[-2.3, 0.32], [2.3, 0.3], [2.34, 0.74], [1.2, 0.9], [-1.5, 0.94], [-2.34, 0.84]], 1.6, 0x2b211c)];
    for (const [a, b] of [[[1.1, 0.92], [0.5, 1.4]], [[0.5, 1.4], [-0.9, 1.42]], [[-0.9, 1.42], [-1.45, 0.94]], [[-0.2, 0.92], [-0.2, 1.41]]]) for (const s of [-0.72, 0.72]) G.push(tint(own(rod(V(a[0], a[1], s), V(b[0], b[1], s), 0.045, 0.045, 6)), 0x1b1614)); G.push(tint(own(new THREE.BoxGeometry(1.45, 0.05, 1.5).translate(-0.2, 1.43, 0)), 0x3a2419)); for (const x of [-1.45, 1.42]) for (const s of [-1, 1]) G.push(tint(own(new THREE.CylinderGeometry(0.31, 0.31, 0.2, 14).rotateX(PI / 2).translate(x, 0.27, s * 0.78)), 0x0e0d0d)); G.push(tint(own(new THREE.BoxGeometry(1, 0.04, 1.5).rotateZ(0.7).translate(1.75, 1.25, 0)), 0x2f201a)); return G; };
  const at = (i, q) => [T.X[i] - T.TZ[i] * q, T.Z[i] + T.TX[i] * q], add = (l, m, shadow = true) => { if (!l.length) return; const o = new THREE.Mesh(merge(l), m); o.castShadow = shadow; o.receiveShadow = true; scene.add(o); };
  function road(site, i) {
    const G = [], M = []; for (const sd of [-1, 1]) {
      const c = i + sd * 4, d = 6.4, [x, z] = at(c, sd * (T.rail(c, sd) + d)), yaw = atan2(T.TZ[c] * sd, -T.TX[c] * sd), ry = Math.abs(yaw), list = []; void ry; T.locate(x, z, -1, L); if (abs(L.i - c) > 25 || ZONES.some((o) => o.sd === sd && abs(o.i - c) < o.n + 9)) continue; spots.push([x, z, 190]);
      const HX = 8.5, HZ = 3.6, H = 1.35, top = (a, b) => { const r = min(1, hypot(a / HX, b / HZ)), t = 1 - r * r * (3 - 2 * r); return H * min(1, t * 1.5) - 0.12; }, w = (a, b) => [x + cos(yaw) * a + sin(yaw) * b, z - sin(yaw) * a + cos(yaw) * b];
      // Erdwall aus dem Bodenmaterial, damit er zur Umgebung passt
      const nx = 34, nz = 16, P = [], A = [], I = []; for (let b = 0; b <= nz; b++) for (let a = 0; a <= nx; a++) { const u = (a / nx * 2 - 1) * HX * 1.02, v = (b / nz * 2 - 1) * HZ * 1.02, [px, pz] = w(u, v), n = 0.12 * sin(u * 1.7 + x) * sin(v * 2.1 + z); P.push(px, gnd(px, pz) + top(u, v) + (hypot(u / HX, v / HZ) < 0.9 ? n : 0), pz); A.push(0, 0, 0, 0); } for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const q = b * (nx + 1) + a, e = q + nx + 1; I.push(q, e, q + 1, q + 1, e, e + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, land); o.castShadow = o.receiveShadow = true; o.renderOrder = 1; scene.add(o);
      for (let n = 0; n < people; n++) { const a = (n - (people - 1) / 2) * (people > 3 ? 2.35 : 3.4) + (hash(n + c) - 0.5) * 0.5, b = 0.35 - abs(a) * 0.09, [px, pz] = w(a, b), y = gnd(px, pz) + top(a, b); bags(G, px, y - 0.05, pz, yaw, 0.95, 3); list.push({ x: px, y, z: pz, yaw }); }
      for (const [a, b, r] of [[-1.3, -1.35, 0.3], [2.5, -1.2, -0.5], [2.6, -1.9, 0.1]]) { const [px, pz] = w(a, b); for (const q of crate(hash(a) < 0.5 ? 0x4c5133 : 0x6b5433)) G.push(q.rotateY(yaw + r).translate(px, gnd(px, pz) + top(a, b), pz)); }
      const [fx, fz] = w(-HX - 2.4, -1.5), fy = gnd(fx, fz); for (const q of wreck()) G.push(q.rotateY(yaw + 0.35).translate(fx, fy - 0.06, fz)); if (sd < 0) site.burn = [fx + 0.8, fy + 0.9, fz]; spots.push([fx, fz, 20]); site.team.push(list); site.home.push([x, gnd(x, z), z]);
    }
    add(G, mat); void M;
  }
  function rim(site, i) {
    const G = [], R = []; for (const sd of [-1, 1]) {
      // breite Stellen des natürlichen Absatzes suchen, unten auf gut 8 m Höhe
      const c = []; for (let k = i - 30; k <= i + 30; k++) { const a = face(T, gnd, k, 0, sd, 5), b = face(T, gnd, k, 0, sd, 6); c.push({ k, a, b, w: hypot(b[0] - a[0], b[2] - a[2]) }); } c.sort((p, q) => q.w - p.w); const list = [], used = []; for (const e of c) { if (list.length >= people) break; if (e.a[3] < 4.5 || used.some((k) => abs(k - e.k) < 3)) continue; used.push(e.k);
        const nx = T.TZ[e.k] * sd, nz = -T.TX[e.k] * sd, yaw = atan2(nx, nz), y = max(e.a[1], e.b[1] - 0.35) + 0.12, x = e.a[0] - nx * 0.35, z = e.a[2] - nz * 0.35;
        // Felsplatte, die aus der Wand ragt: ebener Stand und gut zu erkennen
        const g = new THREE.BoxGeometry(3.6, 1.1, 3.4, 9, 3, 7), p = g.attributes.position; for (let n = 0; n < p.count; n++) { const X = p.getX(n), Y = p.getY(n), Z = p.getZ(n), low = (0.55 - Y) / 1.1, r = hash(round(X * 5) * 3.7 + round(Y * 5) * 9.1 + round(Z * 5) * 1.3 + e.k) - 0.5; p.setXYZ(n, X * (1 - 0.3 * low) + r * 0.22, Y + (Y > 0.5 ? r * 0.05 : r * 0.3), Z * 1 + (Z > 0 ? -low * 1.1 : 0) + r * 0.2); }
        g.rotateY(yaw).translate(x - nx * 0.25, y - 0.55, z - nz * 0.25); g.deleteAttribute('uv'); const q = g.toNonIndexed(); q.computeVertexNormals(); const A = new Float32Array(q.attributes.position.count * 4); for (let n = 3; n < A.length; n += 4) A[n] = 9; q.setAttribute('a', new THREE.BufferAttribute(A, 4)); R.push(q);
        bags(G, x, y - 0.02, z, yaw, 1.2, 2); list.push({ x, y, z, yaw }); }
      site.team.push(list); const m = list[0]; site.home.push(m ? [m.x, m.y, m.z] : [...at(i, 0), 0]);
      const u = i + sd * 7, [bx, by, bz] = face(T, gnd, u, 0, sd, 14); if (sd > 0) site.burn = [bx, by + 0.6, bz];   // Rauchsäule oben hinter der Kante
    }
    add(G, mat); add(R, cliff);
  }
  for (const [s, kind] of SITES) { const i = round(s / T.ds) % N, site = { s, i, kind, team: [], home: [], men: [], boom: 3 + random() * 6, burnT: 0, quiet: 0, c: at(i, 0) }; (kind === 'road' ? road : rim)(site, i); if (site.team.length < 2 || !site.team[0].length || !site.team[1].length) continue;
    site.team.forEach((l, t) => l.forEach((p, n) => site.men.push({ ...p, home: p, t, n, st: 'down', wait: random() * 3, low: 1, fall: 0, turn: p.yaw, shots: 0, hx: p.x, hz: p.z }))); S.push(site); }

  /* ---------- Netze ---------- */
  const cap = min(48, max(...S.map((s) => s.men.length)) * 3), mm = shade(Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }), { onBeforeCompile(s) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part; attribute vec3 cT, cB;').replace('#include <color_vertex>', 'vColor.rgb = color.rgb * (part < .5 ? vec3(1.) : part < 1.5 ? cT : cB);'); }, customProgramCacheKey: () => 'war' }));
  const nets = POSE.map((p) => { const g = soldier(p, merge), o = new THREE.InstancedMesh(g, mm, cap); for (const k of ['cT', 'cB']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage)); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = 0; scene.add(o); return o; });
  const loot = new THREE.InstancedMesh(merge(crate(0x7a5a30)), mat, 24); loot.castShadow = loot.receiveShadow = true; loot.frustumCulled = false; loot.count = 0; scene.add(loot);
  const Q = 80, lines = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.025, 1, 5).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 6.5, 1.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), Q), shot = Array.from({ length: Q }, () => ({ t: 1, l: 0 })); let head = 0; lines.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lines.frustumCulled = false; lines.count = 0; scene.add(lines);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), P = V(0, 0, 0), ONE = V(1, 1, 1), BIG = V(1.1, 1.1, 1.1), D = V(0, 0, 0), F = V(0, 0, 1), SC = V(1, 1, 1), look = V(0, 0, 0); void still2;

  const pose = (m) => (m.st === 'run' ? (floor(m.step * 6) % 2 ? 'runA' : 'runB') : m.low > 0.5 && m.st !== 'dead' ? 'kneel' : 'stand'), eyeY = (m) => m.y + (m.low > 0.5 ? 0.9 : 1.4);
  function fire(m, o, near) {
    const g = nets[POSE.indexOf(pose(m))].geometry.userData.muzzle, x = m.x + cos(m.turn) * g.x + sin(m.turn) * g.z, z = m.z - sin(m.turn) * g.x + cos(m.turn) * g.z, y = m.y + g.y - drop(m), hit = m.shots === 1 && random() < 0.05 && o.st !== 'dead', r = hit ? 0.15 : 1.5;
    const X = o.x + (random() - 0.5) * r * 1.6, Y = eyeY(o) - (hit ? 0.2 : 0) + (random() - 0.35) * r, Z = o.z + (random() - 0.5) * r * 1.6, dx = X - x, dy = Y - y, dz = Z - z, l = hypot(dx, dy, dz); Object.assign(shot[head], { x, y, z, ux: dx / l, uy: dy / l, uz: dz / l, l: l + (hit ? 0 : 2), t: 0 }); head = (head + 1) % Q;
    if (!still) puff(x + sin(m.turn) * 0.12, y, z + cos(m.turn) * 0.12, 0, 0, 0, 0.8, 1.6, 0.08, FLASH, 0.95, 1); if (near && random() < 0.35) puff(x, y, z, sin(m.turn), 0.5, cos(m.turn), 0.3, 1.3, 0.8, GREY, 0.22); if (!hit && near && random() < 0.45) puff(X, min(Y, o.y + 0.7), Z, -dx / l * 2, 1.6, -dz / l * 2, 0.3, 1.5, 0.7, DUST, 0.5);
    if (hit) { o.st = 'dead'; o.fall = 0; o.gone = 0; o.shots = 0; }
  }
  const drop = (m) => (m.st === 'dead' || pose(m) === 'kneel' ? 0 : m.st === 'run' ? 0 : m.low * 0.8);
  function man(m, site, dt, near, seen) {
    const foes = site.men.filter((o) => o.t !== m.t && o.st !== 'dead');
    if (m.st === 'dead') { m.fall = min(1, m.fall + dt * 2.4); m.gone += dt; if (m.gone > 1.7 && !m.box) { m.box = 1; m.smoke = 0; } if (m.box && near && m.gone < 26 && (m.smoke -= dt) < 0) { m.smoke = 0.3; puff(m.x, m.y + 0.7, m.z, random() - 0.2, 2.2, random() - 0.5, 0.5, 3.6, 3.6, GREEN, 0.42); }
      if (m.gone > 12 && !seen) { Object.assign(m, m.home, { st: 'down', box: 0, fall: 0, low: 1, wait: 1 + random() * 2 }); } return; }
    m.wait -= dt;
    if (m.st === 'down') { m.low = min(1, m.low + dt * 4); if (m.wait < 0 && foes.length) { m.foe = pick(foes); m.st = 'up'; m.wait = 0.35 + random() * 0.4; m.crouch = random() < 0.35; } }
    else if (m.st === 'up') { const o = m.foe; if (o.st === 'dead' && !m.shots) { m.st = 'down'; m.wait = 0.5 + random() * 2; return; } let d = atan2(o.x - m.x, o.z - m.z) - m.turn; d = atan2(sin(d), cos(d)); m.turn += d * min(1, dt * 7); m.low += ((m.crouch ? 0.51 : 0) - m.low) * min(1, dt * 9);
      if (m.wait < 0) { if (!m.shots) { m.shots = 3 + floor(random() * 4); if (site.quiet <= 0) { site.quiet = near ? 0.24 : 0.7; say('gun', m.x, m.y + 1.2, m.z); } } fire(m, o, near); m.wait = 0.095; if (--m.shots <= 0) { m.shots = 0; m.burst = (m.burst || 0) + 1; if (random() < 0.4) { m.st = 'down'; m.wait = 0.7 + random() * 1.8; } else m.wait = 0.35 + random() * 0.5; } } }
    // einer je Trupp wechselt hinter dem Wall die Stellung
    if (site.kind === 'road' && m.n === 0 && m.st === 'down' && m.wait > 0.6 && random() < dt * 0.25) { const l = site.team[m.t], g = l[m.at === l.length - 1 ? 0 : l.length - 1]; m.at = m.at === l.length - 1 ? 0 : l.length - 1; Object.assign(m, { st: 'run', step: 0, sx: m.x, sz: m.z, sy: m.y, gx: g.x, gz: g.z, gy: g.y, u: 0, len: hypot(g.x - m.x, g.z - m.z) }); }
    if (m.st === 'run') { m.step += dt; m.u = min(1, m.u + dt * 4.6 / m.len); const b = sin(m.u * PI) * 1.5; m.x = m.sx + (m.gx - m.sx) * m.u - sin(m.yaw) * b; m.z = m.sz + (m.gz - m.sz) * m.u - cos(m.yaw) * b; m.y = m.sy + (m.gy - m.sy) * m.u - 0.12 * sin(m.u * PI) + 0.05 * abs(sin(m.step * 18)); m.turn = atan2(m.gx - m.sx, m.gz - m.sz); m.low = 0; if (m.u >= 1) { m.st = 'down'; m.wait = 0.8; m.turn = m.yaw; } }
  }
  function blast(site) {   // Einschlag kurz vor oder hinter einer der Stellungen, nie auf der Straße
    const k = floor(random() * 2), l = site.team[k], p = pick(l), a = (random() - 0.5) * 5, b = site.kind === 'rim' ? 1.2 + random() * 2 : 5 + random() * 7, x = p.x + cos(p.yaw) * a - sin(p.yaw) * b, z = p.z - sin(p.yaw) * a - cos(p.yaw) * b, y = site.kind === 'rim' ? p.y + 2.2 : gnd(x, z); say('mortar', x, y, z);
    for (let n = 0; n < 5; n++) if (!still) puff(x + random() - 0.5, y + 0.6, z + random() - 0.5, (random() - 0.5) * 4, 3 + random() * 5, (random() - 0.5) * 4, 1.2, 4.6, 0.3 + random() * 0.25, FIRE, 0.9, 1); for (let n = 0; n < 11; n++) { const c = random() * 6.28, v = 2 + random() * 6; puff(x, y + 0.5, z, cos(c) * v, 5 + random() * 9, sin(c) * v, 1.2, 6.5, 1.8 + random() * 1.4, n % 3 ? DUST : GREY, 0.65); }
  }
  function reset() { for (const s of S) { s.boom = 3 + random() * 6; for (const m of s.men) Object.assign(m, m.home, { st: 'down', low: 1, box: 0, fall: 0, shots: 0, wait: random() * 3 }); } for (const s of shot) s.t = s.l = 0; hide(); }
  function hide() { for (const n of nets) n.count = 0; loot.count = lines.count = 0; }
  let live = 0;
  function show(dt, cam) {
    const n = [0, 0, 0, 0]; let boxes = 0; live = 0; cam.getWorldDirection(look); for (const site of S) { const dx = site.c[0] - cam.position.x, dz = site.c[1] - cam.position.z, d = hypot(dx, dz); if (d > NEAR) continue; live++; const near = d < 190, ahead = dx * look.x + dz * look.z > -20;
      if (dt > 0) { site.quiet -= dt; if (site.burn && (site.burnT -= dt) < 0) { site.burnT = near ? 0.16 : 0.24; const [x, y, z] = site.burn; puff(x + random() - 0.5, y, z + random() - 0.5, 1.5 + random() * 0.6, 3.4 + random(), 0.6, 1.2, 9, 7, BLACK, 0.8, 0, 0.12); if (near && !still) puff(x + (random() - 0.5) * 1.4, y - 0.2, z + (random() - 0.5) * 0.8, 0, 2, 0, 0.9, 0.5, 0.35, FIRE, 0.75, 1); } if ((site.boom -= dt) < 0) { site.boom = 3.5 + random() * 5; if (d < 300) blast(site); } }
      for (const m of site.men) { if (dt > 0) man(m, site, dt, near, d < 240 && ahead); if (m.box) { if (boxes < 24) { M.compose(P.set(m.x, m.y - 0.02, m.z), q.setFromEuler(e.set(0, m.turn, 0)), ONE); loot.setMatrixAt(boxes++, M); } continue; }
        const k = POSE.indexOf(pose(m)), o = nets[k]; if (n[k] >= cap) continue; const f = m.st === 'dead' ? m.fall * m.fall : 0; M.compose(P.set(m.x, m.y - drop(m) + 0.14 * f, m.z), q.setFromEuler(e.set(-1.5 * f, m.turn, 0)), BIG); o.setMatrixAt(n[k], M); o.geometry.attributes.cT.setXYZ(n[k], ...TEAM[m.t][0]); o.geometry.attributes.cB.setXYZ(n[k], ...TEAM[m.t][1]); n[k]++; } }
    nets.forEach((o, k) => { o.count = n[k]; if (n[k]) { o.instanceMatrix.needsUpdate = true; o.geometry.attributes.cT.needsUpdate = o.geometry.attributes.cB.needsUpdate = true; } }); loot.count = boxes; if (boxes) loot.instanceMatrix.needsUpdate = true;
    let c = 0; for (const s of shot) { if (s.t >= s.l) continue; s.t += dt * 210; const a = min(s.l, s.t), b = max(0, min(s.l - 0.1, s.t - 6.5)); lines.setMatrixAt(c++, M.compose(P.set(s.x + s.ux * (a + b) / 2, s.y + s.uy * (a + b) / 2, s.z + s.uz * (a + b) / 2), q.setFromUnitVectors(F, D.set(s.ux, s.uy, s.uz)), SC.set(1, 1, max(0.1, a - b)))); } lines.count = c; if (c) lines.instanceMatrix.needsUpdate = true;
  }
  return { spots, show, reset, hide, now: () => ({ live, sites: S.map((s) => ({ s: s.s, kind: s.kind, n: s.team.map((l) => l.length), men: s.men, home: s.home })), counts: nets.map((o) => o.count), boxes: loot.count, lines: lines.count }) };
}
