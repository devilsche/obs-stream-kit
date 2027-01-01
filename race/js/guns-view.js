/* Race – Bild zum Fahrmodus „Have a nice day“ (Regeln: guns.js): Waffen am Auto, Leuchtspur, Raketen, Minen, Öl, Abholpunkte, Einschläge.
 *   createGunView({ T, scene, fx }) → { mount(cars, arms | null), fit(c, bare), on(ereignis), show(dt, arms, cars, cam, me), clear() }
 * Welche Waffe ein Auto trägt und wie sie aussieht: gun-types.js; wo sie sitzt: gun-seat.js. Ab FAR Metern dieselbe Form in grob.
 * Je Schuss rückt der Gurt eine Patrone weiter und eine Hülse fliegt aus dem Auswurf (belts, out in gun-types.js). Motoraufbauten (sink) schaukeln mit dem Motor (rock.js).
 * Alles in festen Vorräten: im Rennen wird nichts angelegt, die Vorlagen stehen beim Laden unsichtbar bereit. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rod, box, tint } from './stand.js';
import { shade } from './shade.js';
import { gunMat, gunRound, gunCase } from './gun-model.js';
import { TYPES, unit } from './gun-types.js';
import { plan } from './gun-seat.js';
import { createRock, PIVOT } from './rock.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, PI, random } = Math, SMOKE = [0.62, 0.6, 0.58];
const GLOW = { fix: [0.2, 3, 0.6], belt: [3, 1.7, 0.15], rocket: [3.2, 0.32, 0.12], mine: [2.6, 0.2, 1.7], oil: [0.4, 0.7, 3.4] };

const FAR = 20, PITCH = 0.0142;   // Abstand der Patronen im Gurt
// Weg der Patronen als Tabelle in gleichen Schritten: [x, y, z, Drehung]
const TRACKS = new Map(); function track(pts) {
  let t = TRACKS.get(pts); if (t) return t; const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = 48, l = []; let a = null;
  for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), d = c.getTangentAt(i / n); let b = Math.atan2(d.y, d.x); if (a !== null) b -= 2 * Math.PI * Math.round((b - a) / (2 * Math.PI)); a = b; l.push([p.x, p.y, p.z, b]); } TRACKS.set(pts, t = { l, n, len: c.getLength() }); return t;
}
export function createGunView({ T, scene, fx }) {
  const metal = shade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.75 })), sign = shade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1, emissive: 0x2a2a2a })), G = new THREE.Group(); scene.add(G);
  const cyl = (r0, r1, h, x, y, z, n = 20) => new THREE.CylinderGeometry(r1, r0, h, n).rotateX(PI / 2).translate(x, y, z), solid = (l) => mergeGeometries(l.map(([g, c]) => { const n = tint(g.index ? g.toNonIndexed() : g, c); for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'color'].includes(k)) n.deleteAttribute(k); return n; }));
  const STEEL = 0x8c9298, GUN = 0x2c3036, OLIVE = 0x4a4f33, RED = 0xb01b14, BRASS = 0xc79a1c;
  /* ---------- Formen (Rohr nach +z, Ursprung am Fuß) ---------- */
  const near = gunMat(), Y = 0.17, tubes = solid([...Array.from({ length: 6 }, (_, i) => [rod(V(cos(i * PI / 3) * 0.04, sin(i * PI / 3) * 0.04, 0.1), V(cos(i * PI / 3) * 0.04, sin(i * PI / 3) * 0.04, 0.72), 0.0135, 0.0135, 10), STEEL]), ...[0.3, 0.5, 0.69].map((z) => [cyl(0.064, 0.064, 0.022, 0, 0, z, 24), STEEL])]);
  const stand = solid([[cyl(0.075, 0.082, 0.22, 0, Y, 0, 24), GUN], [cyl(0.056, 0.056, 0.2, 0, Y, -0.2), GUN], [box(0.09, 0.13, 0.2, 0, Y - 0.1, -0.02), GUN], [box(0.22, 0.05, 0.32, 0, 0, -0.02), GUN], [cyl(0.047, 0.047, 0.19, -0.153, 0.066, -0.06, 20), OLIVE], ...[-0.1, 0.02].map((z) => [cyl(0.05, 0.05, 0.014, -0.153, 0.066, z - 0.02, 20), GUN]), ...Array.from({ length: 9 }, (_, i) => { const a = i / 8 * PI * 0.85; return [cyl(0.007, 0.007, 0.07, -0.115 + cos(PI - a) * 0.055, Y - 0.005 + sin(a) * 0.035, -0.04, 8), BRASS]; })]);
  const fins = [0, 1, 2, 3].map((i) => [box(0.012, 0.15, 0.16, 0, 0.1, -0.34).rotateZ(i * PI / 2), GUN]), shell = solid([[cyl(0.07, 0.07, 0.8, 0, 0, 0, 18), OLIVE], [cyl(0.07, 0.002, 0.22, 0, 0, 0.51, 18), RED], ...fins]);
  const mineG = solid([[new THREE.CylinderGeometry(0.26, 0.33, 0.11, 28).translate(0, 0.055, 0), GUN], [new THREE.CylinderGeometry(0.09, 0.1, 0.05, 20).translate(0, 0.13, 0), STEEL], ...Array.from({ length: 6 }, (_, i) => [box(0.05, 0.05, 0.1, 0, 0.06, 0.33).rotateY(i * PI / 3), GUN])]);
  const drum = solid([[new THREE.CylinderGeometry(0.24, 0.24, 0.62, 28), 0x23407a], ...[-0.3, 0, 0.3].map((y) => [new THREE.CylinderGeometry(0.25, 0.25, 0.03, 28).translate(0, y, 0), STEEL])]), jaw = (y, r) => [new THREE.TorusGeometry(0.15, 0.06, 10, 22, PI * 1.45).rotateZ(r).translate(0, y, 0), 0xdfe6ea], wrench = solid([jaw(0.4, PI * 0.775), jaw(-0.4, -PI * 0.225), [box(0.12, 0.6, 0.09, 0, 0, 0), 0xdfe6ea]]).rotateZ(-0.6);
  const ICON = { fix: wrench, belt: mergeGeometries([stand.clone(), tubes.clone().translate(0, Y, 0)]).translate(0, -Y, -0.25).scale(1.6, 1.6, 1.6), rocket: shell.clone().rotateX(-0.5).scale(1.5, 1.5, 1.5), mine: mineG.clone().rotateX(0.6).scale(1.7, 1.7, 1.7), oil: drum };
  const mesh = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = shadow; o.visible = false; G.add(o); return o; };
  const disc = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); f(g); x.fillStyle = g; x.fillRect(0, 0, n, n); return new THREE.CanvasTexture(c); }, halo = disc(128, (g) => { g.addColorStop(0, '#fff'); g.addColorStop(0.15, 'rgba(255,255,255,.45)'); g.addColorStop(0.5, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); });
  // Mündungsfeuer: gezackter Stern, weiß im Kern
  const star = (() => { const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 62); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(255,236,200,.8)'); g.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = g; x.beginPath(); for (let k = 0; k < 22; k++) { const a = k / 22 * 2 * PI, r = k % 2 ? 13 + 5 * sin(k * 7) : 38 + 24 * Math.abs(sin(k * 2.6 + 1)); x.lineTo(64 + cos(a) * r, 64 + sin(a) * r); } x.closePath(); x.filter = 'blur(1.5px)'; x.fill(); return new THREE.CanvasTexture(c); })();
  const sprite = (c, s, map = halo) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: new THREE.Color(...c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); o.scale.setScalar(s); o.visible = false; G.add(o); return o; };
  /* ---------- Vorräte ---------- */
  const rockets = Array.from({ length: 14 }, () => ({ o: mesh(shell, metal), g: sprite([5, 2.2, 0.6], 1.3) })), mines = Array.from({ length: 24 }, () => ({ o: mesh(mineG, metal), g: sprite([6, 0.3, 0.2], 0.7) })), flash = Array.from({ length: 8 }, () => sprite([9, 5.4, 2], 0.9, star));
  const tar = shade(new THREE.MeshStandardMaterial({ color: 0x08080b, roughness: 0.12, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), oils = Array.from({ length: 12 }, () => { const K = 30, g = new THREE.BufferGeometry(), I = []; for (let k = 0; k < K; k++) I.push(0, 1 + (k + 1) % K, 1 + k); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((K + 1) * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((K + 1) * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); const o = mesh(g, tar, false); o.receiveShadow = true; o.frustumCulled = false; return { o, n: -1 }; });
  const ring = new THREE.TorusGeometry(1.05, 0.045, 8, 48).rotateX(PI / 2).translate(0, 0.06, 0), glows = Object.fromEntries(Object.entries(GLOW).map(([k, c]) => [k, new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) })])); let points = [];
  // Leuchtspur: kurze Striche, die zum Ziel fliegen
  const N = 90, Q = Array.from({ length: N }, () => ({ t: 1, l: 1 })); let head = 0; const lines = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.028, 0.012, 1, 6).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.6, 0.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), N), M = new THREE.Matrix4(), QT = new THREE.Quaternion(), ZX = V(0, 0, 1), D = V(), SC = V(), NONE = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < N; i++) lines.setMatrixAt(i, NONE);
  lines.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lines.frustumCulled = false; G.add(lines);
  // Hülsen: fliegen aus dem Auswurf, überschlagen sich, springen auf der Straße auf
  const CN = 150, C = Array.from({ length: CN }, () => ({ t: 9 })), cases = new THREE.InstancedMesh(gunCase(), shade(new THREE.MeshStandardMaterial({ color: 0xe0a840, roughness: 0.28, metalness: 0.85, emissive: 0x6a4308, emissiveIntensity: 0.7 })), CN); for (let i = 0; i < CN; i++) cases.setMatrixAt(i, NONE); cases.instanceMatrix.setUsage(THREE.DynamicDrawUsage); cases.frustumCulled = false; G.add(cases); let ch = 0; const eye = V(), E = new THREE.Euler(), W3 = V();
  const NOARMS = { clock: 0, rockets: [], mines: [], oils: [], pickups: [], arm: () => NOARMS };
  const guns = new Map(), P = V(), L = {}, LC = {};
  function eject(c, g, tip) {
    const e = tip.out; if (!e || !c.model || eye.distanceToSquared(c.model.root.position) > 2500) return; const q = c.model.root.quaternion, o = C[ch], s = 2.1 + random() * 0.9, v = c.cur; ch = (ch + 1) % CN;
    P.copy(e.p).applyQuaternion(q).add(c.model.root.position); W3.set(e.d[0] * s + (random() - 0.5) * 0.5, e.d[1] * s + random() * 0.5, -0.4 - random() * 0.6).applyQuaternion(q); Object.assign(o, { t: 0, x: P.x, y: P.y, z: P.z, vx: v.vx + W3.x, vy: (v.vy || 0) + W3.y, vz: v.vz + W3.z, a: random() * 6.28, b: Math.atan2(c.fx, c.fz), wa: 14 + random() * 22, wb: (random() - 0.5) * 16, k: e.k, i: c.loc.i, hop: 0 });
  }
  function litter(dt) {
    let any = false; for (let n = 0; n < CN; n++) {
      const o = C[n]; if (o.t > 3) continue; any = true; o.t += dt; if (o.t > 3) { cases.setMatrixAt(n, NONE); continue; }
      const f = Math.exp(-(o.hop ? 1.6 : 0.1 + o.t * 0.7) * dt); o.vx *= f; o.vz *= f; o.vy -= 9.8 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a += o.wa * dt; o.b += o.wb * dt; T.locate(o.x, o.z, o.i, LC); o.i = LC.i; const y = LC.y + 0.012;
      if (o.y < y) { o.y = y; o.hop++; o.vy = Math.abs(o.vy) > 0.7 ? Math.abs(o.vy) * (0.3 + random() * 0.2) : 0; o.vx = o.vx * 0.62 + (random() - 0.5); o.vz = o.vz * 0.62 + (random() - 0.5); if (!o.vy) { o.a = 0; o.wa = 0; o.wb *= 0.6; } }
      cases.setMatrixAt(n, M.compose(P.set(o.x, o.y, o.z), QT.setFromEuler(E.set(o.a, o.b, 0, 'YXZ')), SC.setScalar(o.k * Math.min(1, (3 - o.t) * 3) * Math.min(1, Math.max(0.001, (eye.distanceTo(P) - 0.55) / 0.5)))));   // dicht vor der Kamera verschwinden sie, sonst verdecken sie die Sicht
    } if (any) cases.instanceMatrix.needsUpdate = true;
  }
  // Patronen im Gurt an ihre Plätze; beide Enden liegen verdeckt in Kiste und Gehäuse
  function lay(b) { const { l, n, len } = b.t; for (let i = 0; i < b.n; i++) { const s = Math.min(0.9999, (i + b.at) * PITCH * b.k / len) * n, j = Math.floor(s), f = s - j, A = l[j], B = l[j + 1], x = (q) => A[q] + (B[q] - A[q]) * f; b.m.setMatrixAt(i, M.compose(P.set(x(0), x(1), x(2)), QT.setFromEuler(E.set(0, 0, x(3), 'XYZ')), SC.setScalar(b.k))); } b.m.instanceMatrix.needsUpdate = true; }
  // Motoraufbau: schaukelt mit dem Motor um die Kurbelwelle (rock.js)
  function rock(u, c, dt) {
    const [lo, hi] = c.spec.rpm, a = u.rock.step(dt, { rpm: c.rpm || lo, lo, hi, gas: c.gas || 0, gear: c.gear || 0, dead: c.dmg.wreck }), h = PIVOT * u.k;
    u.q.position.set(u.at.x - h * sin(a) - u.at.x * (1 - cos(a)), u.at.y - h * (1 - cos(a)) + u.at.x * sin(a), u.at.z); u.q.rotation.z = a;
  }

  const BX = new THREE.Box3();
  // Waffe auf ein Auto setzen (auch in der Ausstellung im Menü)
  function fit(c, bare = false) {
    const id = c.model.tpl.id, side = (c.model.tpl.steer?.c[0] ?? 1) > 0 ? -1 : 1, s = plan(id, c.model, c.dims.box, side, bare), o = new THREE.Group(), list = [], add = (g, to = o) => { const m = new THREE.Mesh(g, near); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
    const put = (u, name, paint) => { const t = TYPES[name], a = unit(name, paint), z = unit(name, paint, true), q = new THREE.Group(), part = (k) => { if (!a[k]) return null; const m = add(a[k], q); m.userData.lod = [a[k], z[k]]; list.push(m); return m; }; q.position.set(u.x, u.y, u.z); q.scale.set(u.k * u.flip, u.k, u.k); o.add(q); const mov = part('mov'); part('fix'); const load = part('load'); if (mov) { if (t.axis) mov.position.set(...t.axis[0]); if (t.scale) mov.scale.set(...t.scale[0]); } if (load) load.visible = false;
      const belts = (t.belts || []).map((pts) => { const b = { t: track(pts), k: t.feed || 1, at: 0, go: 0 }; b.n = Math.ceil(b.t.len / PITCH / b.k); b.m = new THREE.InstancedMesh(gunRound(), near, b.n); b.m.receiveShadow = true; b.m.frustumCulled = false; b.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.add(b.m); lay(b); return b; });
      return { q, mov, load, belts, rock: t.sink && name !== 'scoop' ? createRock() : null, k: u.k, at: q.position.clone(), spin: t.spin || 0, z: mov?.position.z || 0, kick: 0 }; };
    const units = s.units.map((u) => put(u, u.name, u.paint)); if (s.struts) add(s.struts); const pod = s.pod ? put(s.pod, 'rockets', 'olive').q : null; if (pod) { if (s.podStruts) { const l = add(s.podStruts); l.position.copy(pod.position).negate(); pod.add(l); } pod.visible = false; }
    // je Mündung ihr Gurt und ihr Auswurf
    const seen = [], tips = s.tips.map((p) => { const u = s.units[p.n], t = TYPES[u.name], k = seen[p.n] = (seen[p.n] ?? -1) + 1, e = t.out?.[(p.k ?? k) % t.out.length]; return { ...p, belt: units[p.n].belts[(p.k ?? k) % (units[p.n].belts.length || 1)], out: e && { p: V(u.x + e[0] * u.k * u.flip, u.y + e[1] * u.k, u.z + e[2] * u.k), d: [e[3] * u.flip, e[4]], k: (e[5] || 1) * 1.35 * Math.max(0.9, u.k) } }; });
    // was über dem Blech liegt, melden: der Aufkleber sucht sich einen freien Platz daneben
    const over = []; o.updateMatrixWorld(true); o.traverse((m) => { if (!m.isMesh) return; m.geometry.boundingBox || m.geometry.computeBoundingBox(); const b = BX.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); over.push([b.min.x, b.max.x, b.min.z, b.max.z]); }); c.model.keep?.(over);
    // kurze Auspuffrohre des Motoraufbaus: dort schlagen beim Boost die Flammen heraus (pipes.js)
    c.zoom = s.units.flatMap((u) => (TYPES[u.name].pipes || []).map(([x, y, z, dx, dy, dz]) => [u.x + x * u.k * u.flip, u.y + y * u.k, u.z + z * u.k, dx * u.flip, dy, dz, 0.024 * u.k, 0.4]));
    c.model.root.add(o); c.gun = s.cam; return { o, units, pod, list, tips, n: 0, close: true, w: 0, fire: 0, free() { o.removeFromParent(); c.zoom = null; c.model.keep?.([]); for (const u of units) for (const b of u.belts) b.m.dispose(); } };
  }
  function mount(cars, arms) {
    for (const c of cars) guns.set(c, fit(c, !arms));
    points = (arms || NOARMS).pickups.map((p) => { const o = new THREE.Group(), r = new THREE.Mesh(ring, glows.fix), i = new THREE.Mesh(ICON.fix, sign); i.position.y = 1.15; i.castShadow = true; o.add(r, i); o.position.set(p.x, p.y, p.z); G.add(o); return { o, r, i, w: '' }; });
  }
  const at = (c) => { const g = guns.get(c); return c.model && g ? P.copy(g.tips[g.n].p).applyQuaternion(c.model.root.quaternion).add(c.model.root.position) : P.set(c.cur.x, c.cur.y + 1, c.cur.z); };
  function on(e) {
    if (e.k === 'shot') { const g = guns.get(e.c); if (g) { g.n = (g.n + 1) % g.tips.length; const t = g.tips[g.n]; g.units[t.n].kick = 1; if (t.belt) t.belt.go = Math.min(3, t.belt.go + 1); eject(e.c, g, t); } const m = at(e.c), q = Q[head]; head = (head + 1) % N; const d = Math.hypot(e.to.x - m.x, e.to.y - m.y, e.to.z - m.z) || 1; Object.assign(q, { x: m.x, y: m.y, z: m.z, ux: (e.to.x - m.x) / d, uy: (e.to.y - m.y) / d, uz: (e.to.z - m.z) / d, l: d, t: 0, hit: e.hit, v: Math.max(0, e.c.fwd) + 260, end: null });
      // Treffer: Stelle am Auto merken, es fährt weiter; daneben: bis zu dem, was dahinter steht
      if (e.hit) q.end = { x: e.to.x - e.hit.cur.x, y: e.to.y - e.hit.cur.y, z: e.to.z - e.hit.cur.z, mat: 'car' }; else if (eye.distanceToSquared(m) < 22500) { q.end = fx.blast.trace(m, { x: q.ux, y: q.uy, z: q.uz }, e.c.loc.i); q.l = q.end ? q.end.l : 130; e.at = q.end; } if (g) g.fire = 0.05; }
    else if (e.k === 'boom') { fx.blast.boom(e.x, e.y, e.z, 1); fx.sparks(e.x, e.y + 0.4, e.z, 0, 4, 0, 40); }
  }
  function show(dt, real, cars, cam, me) {
    const arms = real || NOARMS;     eye.copy(cam.position); if (dt > 0) litter(dt);
    let f = 0; for (const [c, g] of guns) { if (!c.model) continue; const a = arms.arm(c), close = cam.position.distanceTo(c.model.root.position) < (g.close ? FAR + 2 : FAR); if (close !== g.close) { g.close = close; for (const m of g.list) m.geometry = m.userData.lod[close ? 0 : 1]; for (const u of g.units) for (const b of u.belts) b.m.visible = close; } g.w += ((a.on ? (a.belt ? 46 : 26) : 0) - g.w) * Math.min(1, dt * 7); const armed = a.item?.w === 'rocket'; if (g.pod) g.pod.visible = armed; for (const u of g.units) { if (u.load) u.load.visible = armed; if (close && u.rock && dt > 0) rock(u, c, dt); if (close) for (const b of u.belts) if (b.go > 0) { const s = Math.min(b.go, dt * 26); b.go -= s; b.at = (b.at + s) % 1; lay(b); } if (!u.mov) continue; if (u.spin) u.mov.rotation.z += g.w * u.spin * dt; else { u.kick = Math.max(0, u.kick - dt * 14); u.mov.position.z = u.z - 0.028 * u.kick; } } g.fire -= dt; if (g.fire > 0 && f < flash.length) { const s = flash[f++]; s.visible = true; s.position.copy(at(c)); s.scale.setScalar(0.4 + random() * 0.45); s.material.rotation = random() * 6.28; } } for (; f < flash.length; f++) flash[f].visible = false;
    for (let i = 0; i < N; i++) { const q = Q[i]; if (q.t >= q.l) { lines.setMatrixAt(i, NONE); continue; } q.t += q.v * dt; const a = Math.min(q.l, q.t), b = Math.max(0, Math.min(q.l - 0.1, q.t - 4.5)); lines.setMatrixAt(i, M.compose(P.set(q.x + q.ux * (a + b) / 2, q.y + q.uy * (a + b) / 2, q.z + q.uz * (a + b) / 2), QT.setFromUnitVectors(ZX, D.set(q.ux, q.uy, q.uz)), SC.set(1, 1, a - b))); if (q.t >= q.l && q.end) { const h = q.hit?.cur, o = q.end; fx.blast.strike(h ? { x: o.x + h.x, y: o.y + h.y, z: o.z + h.z, mat: 'car' } : o, { x: q.ux, y: q.uy, z: q.uz }, q.hit, fx.sparks); q.end = null; } } lines.instanceMatrix.needsUpdate = true;
    rockets.forEach((s, k) => { const r = arms.rockets[k]; s.o.visible = s.g.visible = !!r; if (!r) return; s.o.position.set(r.x, r.y, r.z); s.o.rotation.y = r.yaw; const x = r.x - sin(r.yaw) * 0.6, z = r.z - cos(r.yaw) * 0.6; s.g.position.set(x, r.y, z); if (dt > 0 && cam.position.distanceTo(s.o.position) < 180) fx.puff(x, r.y, z, random() - 0.5, 0.4, random() - 0.5, 0.35, 1.5, 0.8, 0.38, SMOKE); });
    mines.forEach((s, k) => { const m = arms.mines[k]; s.o.visible = !!m; s.g.visible = !!m && (arms.clock * 2.4) % 1 < 0.5; if (!m) return; s.o.position.set(m.x, m.y, m.z); s.g.position.set(m.x, m.y + 0.2, m.z); });
    oils.forEach((s, k) => { const h = arms.oils[k]; s.o.visible = !!h; if (!h || s.n === h.n) return; s.n = h.n; const p = s.o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const a = i * 0.2094, r = i ? h.r * (0.95 + 0.12 * sin(a * 3 + h.n) + 0.08 * sin(a * 5)) : 0, x = h.x + cos(a) * r, z = h.z + sin(a) * r; T.locate(x, z, h.i, L); p.setXYZ(i, x, L.y + 0.025, z); } p.needsUpdate = true; });
    points.forEach((s, k) => { const p = arms.pickups[k]; s.o.visible = arms.clock >= p.at && cam.position.distanceTo(s.o.position) < 380; if (!s.o.visible) return; if (s.w !== p.w) { s.w = p.w; s.i.geometry = ICON[p.w]; s.r.material = glows[p.w]; } s.i.rotation.y += dt * 1.6; s.i.position.y = 1.25 + 0.1 * sin(arms.clock * 2 + k); });
  }
  function clear() { for (const g of guns.values()) g.free(); guns.clear(); for (const p of points) p.o.removeFromParent(); points = []; for (const s of [...rockets, ...mines, ...oils]) { s.o.visible = false; if (s.g) s.g.visible = false; s.n = -1; } for (const s of flash) s.visible = false; C.forEach((o, i) => { o.t = 9; cases.setMatrixAt(i, NONE); }); cases.instanceMatrix.needsUpdate = true; Q.forEach((q, i) => { q.t = q.l; q.end = null; lines.setMatrixAt(i, NONE); }); lines.instanceMatrix.needsUpdate = true; }
  return { mount, fit, on, show, clear, get guns() { return guns; } };
}
