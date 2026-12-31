/* Race – Gefechte am Rand von „Dustline“: Trupps und Panzer auf Erdwällen neben der Straße, Schützen auf den Felsabsätzen der Schlucht und auf den Dächern der Stadt,
 * dazu ein Hubschrauber über der Schlucht, tief fliegende Jets und Flak am Himmel.
 *   createWar({ T, scene, gnd, g, sun, merge, mat, land, cliff, puff, say, people, rich }) → { spots: [[x, z, r²], …], town(Dächer), show(dt, cam), reset(), hide(), ears(), now() }
 * Nur Kulisse: kein Schuss trifft ein Auto, alles steht hinter der Schiene, Bomben fallen weit neben die Strecke. Wer getroffen wird, bleibt liegen;
 * Ersatz kommt erst, wenn niemand hinsieht. Gerechnet wird nur in der Nähe der Kamera. g = models/war.glb, Figuren und Fahrzeuge aus dustline-army.js. */
import * as THREE from 'three';
import { still } from '../core.js';
import { createBlast } from '../blast.js';
import { createArmy, OWN } from './dustline-army.js';
import { rod, box, ball, tint } from '../stand.js';
import { ZONES } from './dustline-plan.js';
import { face } from './dustline.js';
const { sin, cos, min, max, abs, PI, random, hypot, floor, round, atan2, exp, sqrt } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), pick = (l) => l[floor(random() * l.length)], rr = (a, b) => a + random() * (b - a), wrap = (a) => atan2(sin(a), cos(a));
export const SITES = [[1205, 'road'], [1620, 'road'], [1960, 'rim'], [2185, 'rim'], [2405, 'rim'], [2690, 'road'], [3065, 'road']];
const NEAR = 430, GORGE = [955, 1245], TONE = [[2.7, 2.9, 2.05], OWN];   // Trupp 0 oliv, Trupp 1 sandfarben; Schlucht in Streckenpunkten
const DUST = [0.62, 0.40, 0.24], GREY = [0.42, 0.38, 0.35], BLACK = [0.075, 0.07, 0.068], FIRE = [9, 3.6, 0.9], FLASH = [14, 8, 2.6];

export function createWar({ T, scene, gnd, g, sun, merge, mat, land, cliff, puff, say, people = 6, rich = true }) {
  const N = T.N, L = {}, spots = [], S = [], hash = (n) => { const s = sin(n * 127.1) * 43758.5453; return s - floor(s); };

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
      // Panzer neben dem Wall, Rohr über die Straße; nur wo es eben ist und kein anderer Streckenteil liegt
      for (const u of [HX + 5.6, -HX - 7.6]) { const [tx, tz] = w(u, -4.6), y0 = gnd(tx, tz), rough = max(...[[2.6, 0], [-2.6, 0], [0, 3.6], [0, -3.6]].map(([a, b]) => { const p = w(u + a, -4.6 + b); return abs(gnd(p[0], p[1]) - y0); })); T.locate(tx, tz, -1, L); if (rough > 1.1 || hypot(tx - T.X[L.i], tz - T.Z[L.i]) < T.rail(L.i, L.q < 0 ? -1 : 1) + 7) continue; site.tanks.push({ t: sd < 0 ? 0 : 1, x: tx, z: tz, yaw, turn: 0, gun: 0.03, back: 0, dist: 0, rock: 0, next: rr(1, 5) }); spots.push([tx, tz, 60]); break; }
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
  const staff = (site) => { site.team.forEach((l, t) => l.forEach((p, n) => site.men.push({ ...p, home: p, t, n, st: 'down', wait: rr(0, 3), turn: p.yaw, shots: 0, scale: rr(1.04, 1.12) }))); S.push(site); };
  for (const [s, kind] of SITES) { const i = round(s / T.ds) % N, site = { s, i, kind, team: [], home: [], men: [], tanks: [], boom: rr(3, 9), burnT: 0, quiet: 0, c: at(i, 0) }; (kind === 'road' ? road : rim)(site, i); if (site.team.length < 2 || !site.team[0].length || !site.team[1].length) continue; staff(site); }
  // Schützen auf flachen Dächern und Balkonen der Hauptstraße: roofs = [{ x, z, y, ry, w, front }], front = Standplatz auf der Straßenseite (örtlich −x)
  let tops = []; function town(roofs) { tops = roofs;
    // von vorn nach hinten in Abschnitte teilen, in denen sich beide Straßenseiten gegenüberliegen
    const main = roofs.filter((r) => abs(r.x) < 34 && abs(r.z) > 20).sort((a, b) => a.z - b.z), used = new Set(); for (const r of main) { if (used.has(r)) continue; const l = main.filter((o) => !used.has(o) && o.z >= r.z && o.z < r.z + 130), a = l.filter((o) => T.locate(o.x, o.z, -1, L).q < 0), b = l.filter((o) => !a.includes(o)); if (!a.length || !b.length) continue; l.forEach((o) => used.add(o));
      const site = { s: 0, i: 0, kind: 'roof', team: [], home: [], men: [], tanks: [], boom: rr(3, 9), burnT: 0, quiet: 0 }; for (const h of [a, b]) { const list = [], per = max(1, min(3, round(people / h.length))); for (const r of h.slice(0, people)) for (let n = 0; n < per; n++) { const lx = r.front, lz = r.w * (per < 2 ? 0.3 : -0.34 + 0.68 * n / (per - 1)), c = cos(r.ry), k = sin(r.ry); list.push({ x: r.x + c * lx + k * lz, y: r.y, z: r.z - k * lx + c * lz, yaw: atan2(-c, k) }); } site.team.push(list); site.home.push([h[0].x, r0(h).y, h[0].z]); }
      const all = [...a, ...b]; site.c = [0, all.reduce((q, r) => q + r.z, 0) / all.length]; site.i = T.locate(0, site.c[1], -1, L).i; site.s = site.i * T.ds; staff(site); }
  }
  const r0 = (h) => h[0];

  /* ---------- Netze ---------- */
  const army = createArmy({ g, scene, gnd }), { play, seat, muzzle, up } = army, blastFx = createBlast({ T, scene, sun }), CAP = rich ? 44 : 22, troop = army.men(CAP), sets = [army.tanks('t90', 3), army.tanks('m1', 3)], AP = army.choppers(1);
  for (const s of S) for (const u of s.tanks) { u.set = sets[u.t]; seat(u); }
  // Jet aus wenigen Körpern: Nase nach +z
  const jet = (() => { const C = 0x59605f, D = 0x2b2f31, wing = (P, y, h) => { const s = new THREE.Shape(P.map(([a, b]) => new THREE.Vector2(a, b))); return tint(own(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false }).rotateX(PI / 2).translate(0, y, 0)), h); }, fin = (x) => tint(own(new THREE.ExtrudeGeometry(new THREE.Shape([[-6.2, 0], [-2.8, 0], [-5.2, 2.7], [-6.6, 2.7]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.12, bevelEnabled: false }).rotateY(-PI / 2).rotateZ(-x * 0.2).translate(x, 0.5, 0)), C);
    const o = new THREE.InstancedMesh(merge([tint(own(new THREE.LatheGeometry([[0, 8.2], [0.32, 7], [0.62, 5.2], [0.85, 2.5], [0.95, -2], [0.85, -6.4], [0.6, -7], [0, -7]].map(([a, b]) => new THREE.Vector2(a, b)), 14).rotateX(PI / 2).scale(1.25, 0.8, 1)), C), wing([[0.6, 2.6], [5.6, -2.6], [5.6, -3.8], [0.6, -4], [-0.6, -4], [-5.6, -3.8], [-5.6, -2.6], [-0.6, 2.6]], 0.1, C), wing([[0.6, -4.6], [2.9, -6.4], [2.9, -7.2], [0.6, -7], [-0.6, -7], [-2.9, -7.2], [-2.9, -6.4], [-0.6, -4.6]], 0.1, C), fin(-1), fin(1), tint(own(new THREE.SphereGeometry(1, 12, 8).scale(0.42, 0.42, 1.5).translate(0, 0.68, 3.7)), 0x10181e), ...[-0.5, 0.5].map((x) => tint(own(new THREE.CylinderGeometry(0.42, 0.36, 1, 12).rotateX(PI / 2).translate(x, 0, -7.2)), D)), ...[-3.4, 3.4].map((x) => tint(own(new THREE.CylinderGeometry(0.15, 0.15, 3, 8).rotateX(PI / 2).translate(x, -0.35, -1.6)), 0xb9bcb4))]), mat, 2); o.castShadow = true; o.frustumCulled = false; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(o); return o; })();
  const Q = 80, lines = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.025, 1, 5).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 6.5, 1.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), Q), shot = Array.from({ length: Q }, () => ({ t: 1, l: 0 })); let head = 0; lines.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lines.frustumCulled = false; lines.count = 0; scene.add(lines);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), P = V(), D = V(), F = V(0, 0, 1), SC = V(1, 1, 1), X = V(), ONE = V(1, 1, 1), look = V(), col = new THREE.Color(); let due = [];
  const trace = (x, y, z, X, Y, Z, v = 210, far = 0) => { const dx = X - x, dy = Y - y, dz = Z - z, l = hypot(dx, dy, dz); Object.assign(shot[head], { x, y, z, ux: dx / l, uy: dy / l, uz: dz / l, l: l + far, t: 0, v }); head = (head + 1) % Q; return l / v; };
  const hitAt = (x, y, z, k, wait) => due.push({ x, y, z, k, t: wait }), eye = (m) => m.y + (m.up ? 1.42 : 1.05), dead = (m) => { m.st = 'dead'; m.how = pick(['dieA', 'dieB', 'dieC']); m.clip = null; m.gone = 0; m.shots = 0; };

  /* ---------- Schützen ---------- */
  function fire(m, o, near) {
    const x = m.x + sin(m.turn) * 0.95, z = m.z + cos(m.turn) * 0.95, y = eye(m); if (!still) puff(x, y, z, 0, 0, 0, 0.5, 1.1, 0.07, FLASH, 0.95, 1); if (near && random() < 0.3) puff(x, y, z, sin(m.turn), 0.5, cos(m.turn), 0.3, 1.3, 0.8, GREY, 0.22);
    if (o.air) { trace(x, y, z, o.p.x + rr(-5, 5), o.p.y + rr(-4, 4), o.p.z + rr(-5, 5), 300, 60); return; }
    const hit = m.shots === 1 && random() < 0.05 && o.st !== 'dead', r = hit ? 0.15 : 1.5, X = o.x + rr(-r, r) * 0.8, Y = eye(o) - (hit ? 0.2 : 0) + (random() - 0.35) * r, Z = o.z + rr(-r, r) * 0.8, l = hypot(X - x, Z - z); trace(x, y, z, X, Y, Z, 210, hit ? 0 : 2);
    if (!hit && near && random() < 0.45) puff(X, min(Y, o.y + 0.7), Z, (x - X) / l * 2, 1.6, (z - Z) / l * 2, 0.3, 1.5, 0.7, DUST, 0.5); if (hit) dead(o);
  }
  function man(m, site, dt, near, seen) {
    if (m.st === 'dead') { play(m, m.how, dt); m.gone += dt; if (m.gone > 14 && !seen) Object.assign(m, m.home, { st: 'down', turn: m.home.yaw, wait: rr(1, 3) }); return; }
    m.wait -= dt; const foes = site.men.filter((o) => o.t !== m.t && o.st !== 'dead');
    if (m.st === 'down') { play(m, 'duck', dt); if (m.wait < 0 && foes.length) { m.foe = chop.on && random() < 0.22 && hypot(chop.p.x - m.x, chop.p.z - m.z) < 170 ? chop : pick(foes); m.st = site.kind === 'road' && random() < 0.1 ? 'throw' : random() < 0.12 ? 'reload' : 'up'; m.wait = rr(0.35, 0.7); m.up = random() < 0.65; m.lob = 0; } }
    else if (m.st === 'throw' || m.st === 'reload') {   // Granate: fliegt kurz vor Ende der Bewegung los
      const done = play(m, m.st, dt); if (m.st === 'throw' && !m.lob && m.a > 0.55) { m.lob = 1; const o = pick(site.team[1 - m.t]), a = rr(-4, 4), b = rr(4, 8); hitAt(o.x + cos(o.yaw) * a - sin(o.yaw) * b, null, o.z - sin(o.yaw) * a - cos(o.yaw) * b, rr(0.5, 0.7), 1.5); } if (done) { m.st = 'down'; m.wait = rr(0.4, 1.2); } }
    else if (m.st === 'up') { const o = m.foe; if (o.st === 'dead' && !m.shots) { m.st = 'down'; m.wait = rr(0.5, 2.5); return; } const ox = o.air ? o.p.x : o.x, oz = o.air ? o.p.z : o.z; m.turn += wrap(atan2(ox - m.x, oz - m.z) - m.turn) * min(1, dt * 7); play(m, m.up ? 'fire' : 'duckfire', dt, m.shots ? 1 : 0);
      if (m.wait < 0) { if (!m.shots) { m.shots = 3 + floor(random() * 4); if (site.quiet <= 0) { site.quiet = near ? 0.24 : 0.7; say('gun', m.x, m.y + 1.2, m.z); } } fire(m, o, near); m.wait = 0.095; if (--m.shots <= 0) { m.shots = 0; if (random() < 0.4) { m.st = 'down'; m.wait = rr(0.7, 2.5); } else m.wait = rr(0.35, 0.85); } } }
    // einer je Trupp wechselt hinter dem Wall die Stellung
    if (site.kind === 'road' && m.n === 0 && m.st === 'down' && m.wait > 0.6 && random() < dt * 0.25) { const l = site.team[m.t], k = m.at === l.length - 1 ? 0 : l.length - 1, g = l[k]; m.at = k; Object.assign(m, { st: 'run', sx: m.x, sz: m.z, sy: m.y, gx: g.x, gz: g.z, gy: g.y, u: 0, len: hypot(g.x - m.x, g.z - m.z) }); }
    if (m.st === 'run') { play(m, 'run', dt); m.u = min(1, m.u + dt * 5 / m.len); const b = sin(m.u * PI) * 1.5, x = m.x, z = m.z; m.x = m.sx + (m.gx - m.sx) * m.u - sin(m.yaw) * b; m.z = m.sz + (m.gz - m.sz) * m.u - cos(m.yaw) * b; m.y = m.sy + (m.gy - m.sy) * m.u - 0.12 * sin(m.u * PI); if (dt > 0 && m.u < 1) m.turn = atan2(m.x - x, m.z - z); if (m.u >= 1) { m.st = 'down'; m.wait = 0.8; m.turn = m.yaw; } }
  }

  /* ---------- Panzer am Wall ---------- */
  function armour(u, site, dt, near) {
    u.back = max(0, u.back - dt * 1.1); u.rock *= exp(-dt * 4.5); const o = u.aim || (u.aim = pick(site.team[1 - u.t])), d = wrap(atan2(o.x - u.x, o.z - u.z) - u.yaw - u.turn); u.turn += min(abs(d), dt * 0.6) * Math.sign(d); seat(u); if ((u.next -= dt) > 0 || abs(d) > 0.04) return;
    u.next = rr(5, 9); u.aim = null; u.back = 0.55; u.rock = 1; muzzle(u, X); const yaw = u.yaw + u.turn, dx = sin(yaw), dz = cos(yaw), b = rr(6, 13), a = rr(-4, 4), x = o.x - sin(o.yaw) * b + cos(o.yaw) * a, z = o.z - cos(o.yaw) * b - sin(o.yaw) * a, y = gnd(x, z); say('cannon', X.x, X.y, X.z); hitAt(x, y, z, rr(0.8, 1.1), trace(X.x, X.y, X.z, x, max(y + 0.4, o.y + 1.6), z, 260));
    if (!still) { puff(X.x + dx, X.y, X.z + dz, dx * 3, 0.3, dz * 3, 2, 5, 0.1, FLASH, 1, 1); puff(X.x + dx * 2, X.y, X.z + dz * 2, dx * 6, 0.4, dz * 6, 1, 2.6, 0.13, FIRE, 0.95, 1); } for (let n = 0; n < 4; n++) puff(X.x + dx * n * 0.8, X.y, X.z + dz * n * 0.8, dx * (6 - n) + rr(-1.5, 1.5), rr(0.6, 1.8), dz * (6 - n) + rr(-1.5, 1.5), 0.8, 3.8, rr(1, 1.8), GREY, 0.42, 0, 2.4); if (near) for (let n = 0; n < 6; n++) { const c = n / 6 * 6.28; puff(u.x + cos(c) * 2.6, u.p.y + 0.3, u.z + sin(c) * 2.6, cos(c) * 4, 0.8, sin(c) * 4, 1, 4.4, rr(1.2, 2), DUST, 0.42, 0, 2); }
  }
  function mortar(site) {   // Einschlag kurz hinter einer der Stellungen, nie auf der Straße
    if (site.kind === 'roof') { const k = floor(random() * 2), p = pick(site.team[k]), b = rr(26, 48); hitAt(p.x - sin(p.yaw) * b, null, p.z - cos(p.yaw) * b + rr(-14, 14), rr(1, 1.5), 0); return; }
    const p = pick(site.team[floor(random() * 2)]), a = rr(-3, 3), b = site.kind === 'rim' ? rr(1.4, 3) : rr(6, 13); hitAt(p.x + cos(p.yaw) * a - sin(p.yaw) * b, site.kind === 'rim' ? p.y + 2.2 : null, p.z - sin(p.yaw) * a - cos(p.yaw) * b, site.kind === 'rim' ? 0.6 : rr(0.8, 1.2), 0);
  }

  /* ---------- Himmel: Hubschrauber über der Schlucht, Jets, Flak ---------- */
  const air = (() => { const l = []; for (let i = GORGE[0]; i <= GORGE[1]; i += 29) l.push(V(T.X[i], T.Y[i] + 35 + 5 * sin(i * 0.05), T.Z[i])); for (let i = GORGE[1] + 20; i >= GORGE[0] - 20; i -= 62) { const [x, z] = at(i, 150); l.push(V(x, T.Y[i] + 88, z)); } const c = new THREE.CatmullRomCurve3(l, true, 'centripetal'); c.arcLengthDivisions = 400; return { c, l: c.getLength() }; })();
  const chop = { air: 1, on: 0, s: 0, spin: 0, roll: 0, fire: 0, left: 8, p: V(), v: V(), q: new THREE.Quaternion() }, N1 = V(), jets = { t: 6, run: null }, mid = floor((GORGE[0] + GORGE[1]) / 2); let flak = 1;
  function heli(dt, near) {
    const f = (o) => ((chop.s + o) / air.l % 1 + 1) % 1; chop.spin += dt * 24; chop.s += dt * 40; air.c.getPointAt(f(0), P); air.c.getTangentAt(f(0), D); air.c.getTangentAt(f(24), N1); const bend = wrap(atan2(N1.x, N1.z) - atan2(D.x, D.z)); chop.roll += (max(-0.7, min(0.7, -bend * 1.5)) - chop.roll) * min(1, dt * 2.2); chop.v.copy(D).multiplyScalar(40); chop.p.copy(P); chop.q.setFromEuler(e.set(0.15 - D.y * 0.5, atan2(D.x, D.z), chop.roll));
    // Bordkanone und Raketen auf die Felskanten voraus
    if ((chop.fire -= dt) > 0) return; const rims = S.filter((s) => s.kind === 'rim' && hypot(s.c[0] - P.x, s.c[1] - P.z) < 190 && (s.c[0] - P.x) * D.x + (s.c[1] - P.z) * D.z > 40); if (!rims.length) { chop.left = 8; chop.fire = 0.5; return; } if (chop.left-- <= 0) { chop.fire = 2.5; chop.left = 8; return; } chop.fire = 0.22;
    const o = pick(rims[0].team[0]), b = rr(2, 9), x = o.x - sin(o.yaw) * b, z = o.z - cos(o.yaw) * b, y = max(gnd(x, z), o.y + 2); X.set(chop.left % 2 ? 1.6 : -1.6, 1.3, 1.2).applyQuaternion(chop.q).add(P); say('launch', X.x, X.y, X.z); hitAt(x, y, z, rr(0.7, 1), trace(X.x, X.y, X.z, x, y, z, 150)); if (!still) puff(X.x, X.y, X.z, 0, 0, 0, 0.8, 1.8, 0.1, FLASH, 0.9, 1); if (near) for (let n = 0; n < 5; n++) puff(X.x + (x - X.x) * n * 0.06, X.y + (y - X.y) * n * 0.06, X.z + (z - X.z) * n * 0.06, 0, 0.3, 0, 0.5, 2.4, 1.6, GREY, 0.45);
  }
  function fly(dt, cam) {   // zwei Jets quer über die Strecke voraus; Bomben weit hinter dem Rand
    if (!jets.run) { if ((jets.t -= dt) > 0) return; const near = S.filter((s) => s.kind !== 'roof').sort((a, b) => hypot(a.c[0] - cam.position.x, a.c[1] - cam.position.z) - hypot(b.c[0] - cam.position.x, b.c[1] - cam.position.z))[0], i = near.i, a = atan2(T.TX[i], T.TZ[i]) + pick([-1, 1]) * rr(0.35, 0.9), [x, z] = near.c; let top = -1e9; for (let k = -4; k <= 4; k++) top = max(top, gnd(x + sin(a) * k * 50, z + cos(a) * k * 50)); jets.run = { x, z, y: top + rr(38, 55), dx: sin(a), dz: cos(a), t: -4, n: 0, said: 0 }; }
    const r = jets.run; r.t += dt; if (!r.said && r.t > -0.6) { r.said = 1; say('jet', r.x, r.y, r.z); } if (r.t > 5) { jets.run = null; jets.t = rr(16, 28); return; }
    if (r.n < 5 && r.t > 0.25 + r.n * 0.12) { const d = 190 * (r.t + 0.7), x = r.x + r.dx * d + rr(-6, 6), z = r.z + r.dz * d + rr(-6, 6); r.n++; T.locate(x, z, -1, L); if (hypot(x - T.X[L.i], z - T.Z[L.i]) > T.rail(L.i, L.q < 0 ? -1 : 1) + 24) hitAt(x, null, z, rr(1.5, 2), 0.7); }
    for (let k = 0; k < 2; k++) { const d = 190 * r.t - k * 26, s = k * 17; D.set(r.x + r.dx * d + r.dz * s, r.y + k * 4 + max(0, r.t) ** 2 * 7, r.z + r.dz * d - r.dx * s); if ((r.p = (r.p || 0) - dt) < 0 || k) puff(D.x - r.dx * 9, D.y, D.z - r.dz * 9, 0, 0, 0, 0.5, 2.6, 1.1, GREY, 0.2); if (!still && r.t > 0) puff(D.x - r.dx * 8.4, D.y, D.z - r.dz * 8.4, r.dx * 190, r.t * 14, r.dz * 190, 0.8, 0.4, 0.05, FIRE, 0.7, 1, 0); jet.setMatrixAt(k, M.compose(D, q.setFromEuler(e.set(-max(0, r.t) * 0.09, atan2(r.dx, r.dz), 0.25 * sin(r.t * 1.3 + k))), ONE)); }
  }

  function reset() { due = []; for (const s of S) { s.boom = rr(3, 9); for (const m of s.men) Object.assign(m, m.home, { st: 'down', shots: 0, clip: null, turn: m.home.yaw, wait: rr(0, 3) }); for (const u of s.tanks) Object.assign(u, { turn: 0, back: 0, rock: 0, next: rr(1, 5), aim: null }); } for (const s of shot) s.t = s.l = 0; jets.run = null; jets.t = 6; chop.s = 0; chop.on = 0; blastFx.clear(); hide(); }
  function hide() { troop.done(0); for (const l of [...sets, AP]) for (const o of l) o.count = 0; jet.count = lines.count = 0; chop.on = 0; }
  let live = 0;
  function show(dt, cam) {
    dt = min(dt, 0.1); let n = 0; const tn = [0, 0]; live = 0; cam.getWorldDirection(look); const seen = (x, z) => { const dx = x - cam.position.x, dz = z - cam.position.z, d = hypot(dx, dz); return d < 45 || (d < 330 && dx * look.x + dz * look.z > d * 0.3); };   // hinter der Kamera und ganz fern nicht zeichnen
    const list = S.map((site) => [site, hypot(site.c[0] - cam.position.x, site.c[1] - cam.position.z)]).filter((o) => o[1] < NEAR).sort((a, b) => a[1] - b[1]);   // nächste zuerst: reicht der Vorrat nicht, fehlen die fernen
    for (const [site, d] of list) { const dx = site.c[0] - cam.position.x, dz = site.c[1] - cam.position.z; live++; const near = d < 190, ahead = dx * look.x + dz * look.z > -20;
      if (dt > 0) { site.quiet -= dt; if (site.burn && (site.burnT -= dt) < 0) { site.burnT = near ? 0.16 : 0.24; const [x, y, z] = site.burn; puff(x + random() - 0.5, y, z + random() - 0.5, 1.5 + random() * 0.6, 3.4 + random(), 0.6, 1.2, 9, 7, BLACK, 0.8, 0, 0.12); if (near && !still) puff(x + (random() - 0.5) * 1.4, y - 0.2, z + (random() - 0.5) * 0.8, 0, 2, 0, 0.9, 0.5, 0.35, FIRE, 0.75, 1); } if ((site.boom -= dt) < 0) { site.boom = rr(3, 7); if (d < 330) mortar(site); } }
      for (const m of site.men) { if (dt > 0) man(m, site, dt, near, d < 240 && ahead); if (n < CAP && seen(m.x, m.z)) troop.put(n++, m, m.x, m.y - 0.02, m.z, m.turn, m.scale, TONE[m.t]); }
      for (const u of site.tanks) { if (dt > 0) armour(u, site, dt, near); if (tn[u.t] >= u.set.max || !seen(u.x, u.z)) continue; const k = tn[u.t]++, b = u.t ? 1.5 : 2.1; for (const o of u.set) { o.setMatrixAt(k, M.compose(u.p, u.q, ONE)); o.geometry.attributes.iA.setXYZW(k, u.turn, u.gun, 0, u.back); o.setColorAt(k, col.setRGB(b * (u.t ? 1.25 : 1), b * 0.97, b * (u.t ? 0.68 : 0.8))); } } }
    troop.done(n); sets.forEach((l, t) => { for (const o of l) up(o, tn[t]); });
    // Himmel
    const gd = hypot(T.X[mid] - cam.position.x, T.Z[mid] - cam.position.z), was = chop.on; chop.on = gd < 560 ? 1 : 0; if (chop.on) { if (!was) chop.s = air.l * 0.9; if (dt > 0 || !was) heli(dt, chop.p.distanceTo(cam.position) < 200); for (const o of AP) { o.setMatrixAt(0, M.compose(chop.p, chop.q, ONE)); o.geometry.attributes.iA.setXYZW(0, chop.spin % (2 * PI * 10), 0, 0, 0); o.setColorAt(0, col.setRGB(1.7, 1.7, 1.5)); up(o, 1); } } else for (const o of AP) o.count = 0;
    const war = list.some(([s]) => s.kind !== 'roof'); if (dt > 0 && (war || jets.run)) fly(dt, cam); jet.count = jets.run ? 2 : 0; if (jet.count) jet.instanceMatrix.needsUpdate = true;
    if (dt > 0 && war && (chop.on || jets.run) && (flak -= dt) < 0) { flak = jets.run ? 0.14 : 0.55; const r = jets.run, x = r ? r.x + r.dx * 190 * r.t : chop.p.x, z = r ? r.z + r.dz * 190 * r.t : chop.p.z, y = (r ? r.y : chop.p.y) + rr(-6, 22), a = random() * 6.28, d = rr(16, 40), px = x + cos(a) * d, pz = z + sin(a) * d; if (!still) puff(px, y, pz, 0, 0, 0, 1.2, 3, 0.09, FLASH, 0.9, 1); for (let k = 0; k < 3; k++) puff(px, y, pz, rr(-2, 2), rr(-1, 1), rr(-2, 2), 1, 4.5, rr(1.8, 3), BLACK, 0.6); }
    if (dt > 0 && due.length) { for (const h of due) { if ((h.t -= dt) > 0) continue; const y = h.y ?? gnd(h.x, h.z); blastFx.boom(h.x, y + 0.3, h.z, h.k, { dust: DUST, crater: true }); say(h.k > 1.4 ? 'boom' : 'mortar', h.x, y, h.z); for (let k = 0; k < 5; k++) puff(h.x + rr(-1, 1), y + 0.5, h.z + rr(-1, 1), rr(-2, 2), rr(6, 12) * sqrt(h.k), rr(-2, 2), 1, 5, rr(1.4, 2.4), DUST, 0.55, 0, 1.4); for (const [s] of list) for (const m of s.men) if (m.st !== 'dead' && (m.x - h.x) ** 2 + (m.z - h.z) ** 2 < 9 * h.k && abs(m.y - y) < 4 && random() < 0.6) dead(m); } due = due.filter((h) => h.t > 0); }
    blastFx.update(dt, cam);
    let c = 0; for (const s of shot) { if (s.t >= s.l) continue; s.t += dt * s.v; const a = min(s.l, s.t), b = max(0, min(s.l - 0.1, s.t - (s.v > 240 ? 14 : 6.5))), w = s.v === 260 || s.v === 150 ? 2.4 : 1; lines.setMatrixAt(c++, M.compose(P.set(s.x + s.ux * (a + b) / 2, s.y + s.uy * (a + b) / 2, s.z + s.uz * (a + b) / 2), q.setFromUnitVectors(F, D.set(s.ux, s.uy, s.uz)), SC.set(w, w, max(0.1, a - b)))); } lines.count = c; if (c) lines.instanceMatrix.needsUpdate = true;
  }
  const ears = () => ({ air: chop.on ? [{ x: chop.p.x, y: chop.p.y, z: chop.p.z, vx: chop.v.x, vz: chop.v.z }] : [] });
  return { spots, town, show, reset, hide, ears, now: () => ({ live, sites: S.map((s) => ({ s: s.s, kind: s.kind, n: s.team.map((l) => l.length), tanks: s.tanks, men: s.men, home: s.home, c: s.c })), men: troop[0].count, tanks: sets.map((l) => l[0].count), chop, jets, due: due.length, tops, lines: lines.count }) };
}
