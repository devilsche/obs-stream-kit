/* Race – Bild zum Fahrmodus „Have a nice day“ (Regeln: guns.js): Waffen am Auto, Leuchtspur, Raketen, Minen, Öl, Abholpunkte, Einschläge.
 *   createGunView({ T, scene, fx }) → { mount(cars, arms), fit(c), on(ereignis), show(dt, arms, cars, cam, me), clear() }
 * Die Waffe am Auto: von nah aus gun-model.js, ab FAR Metern die einfachen Körper von hier (auch als Zeichen der Abholpunkte).
 * Alles in festen Vorräten: im Rennen wird nichts angelegt, die Vorlagen stehen beim Laden unsichtbar bereit. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rod, box, tint } from './stand.js';
import { shade } from './shade.js';
import { gunModel } from './gun-model.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, PI, random } = Math, FIRE = [3.4, 1.25, 0.28], CORE = [6, 3.4, 1.1], SMOKE = [0.62, 0.6, 0.58];
const GLOW = { fix: [0.2, 3, 0.6], belt: [3, 1.7, 0.15], rocket: [3.2, 0.32, 0.12], mine: [2.6, 0.2, 1.7], oil: [0.4, 0.7, 3.4] };

const ray = new THREE.Raycaster();
// Höhe des Blechs unter (x, z) in Autoachsen
function roof(c, l, x, z) { ray.set(c.model.root.localToWorld(V(x, 5, z)), V(0, -1, 0).transformDirection(c.model.root.matrixWorld)); ray.far = 6; const h = ray.intersectObjects(l, false)[0]; return h ? 5 - h.distance : null; }
/* Platz suchen: Das Blech muss auf Fußlänge fast eben sein. Die Mündung soll nicht über die Nase ragen, der Fuß steht also gut 0,95 m dahinter –
 * auf der Haube, bei Bussen und Lkw auf dem Dach. Ist die Haube dafür zu kurz, so weit hinten wie es auf ihr geht. Höhe immer am Blech gemessen. */
const REACH = 0.95, FAR = 20;
export function seat(c) {
  const own = c.model.spec?.gun; if (own) return { y: own[1], z: own[2], x: own[0], tilt: 0, bend: 0 };   // fester Halter am Auto (specs.js: gun = Fuß der Waffe)
  const b = c.dims.box, l = [], body = c.model.lods[0].parts.body, flat = []; c.model.root.updateMatrixWorld(true); body.traverse((o) => { if (o.isMesh) l.push(o); }); let any = null;
  for (let k = 0; k < 34; k++) {
    const z = b.z1 - 0.3 - k * 0.08; if (z < b.z0 + 0.5) break; const h = [[0, 0.15], [0, 0], [0, -0.17], [0.1, 0], [-0.1, 0]].map(([x, d]) => roof(c, l, x, z + d)); if (h.some((y) => y === null || y < b.y0 + 0.35)) continue;
    const e = { z, y: Math.min(...h), tilt: Math.atan((h[0] - h[2]) / 0.32), bend: Math.max(...h) - Math.min(...h) }; if (!any || e.bend < any.bend) any = e; if (e.bend < 0.075) { flat.push(e); if (z <= b.z1 - REACH || flat[0].z - z > 1.6) break; }   // Platz gefunden, weitere Strahlen kosten nur Ladezeit
  }
  const hood = flat.filter((e) => e.y < flat[0].y + 0.22 && flat[0].z - e.z < 1.6); return hood.find((e) => e.z <= b.z1 - REACH) || hood.at(-1) || any || { y: b.y1 * 0.6, z: b.z1 - 0.6, tilt: 0, bend: 9 };
}

export function createGunView({ T, scene, fx }) {
  const metal = shade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.75 })), sign = shade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1, emissive: 0x2a2a2a })), G = new THREE.Group(); scene.add(G);
  const cyl = (r0, r1, h, x, y, z, n = 20) => new THREE.CylinderGeometry(r1, r0, h, n).rotateX(PI / 2).translate(x, y, z), solid = (l) => mergeGeometries(l.map(([g, c]) => { const n = tint(g.index ? g.toNonIndexed() : g, c); for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'color'].includes(k)) n.deleteAttribute(k); return n; }));
  const STEEL = 0x8c9298, GUN = 0x2c3036, OLIVE = 0x4a4f33, RED = 0xb01b14, BRASS = 0xc79a1c;
  /* ---------- Formen (Rohr nach +z, Ursprung am Fuß) ---------- */
  const near = gunModel(), Y = 0.17, tubes = solid([...Array.from({ length: 6 }, (_, i) => [rod(V(cos(i * PI / 3) * 0.04, sin(i * PI / 3) * 0.04, 0.1), V(cos(i * PI / 3) * 0.04, sin(i * PI / 3) * 0.04, 0.72), 0.0135, 0.0135, 10), STEEL]), ...[0.3, 0.5, 0.69].map((z) => [cyl(0.064, 0.064, 0.022, 0, 0, z, 24), STEEL])]);
  const stand = solid([[cyl(0.075, 0.082, 0.22, 0, Y, 0, 24), GUN], [cyl(0.056, 0.056, 0.2, 0, Y, -0.2), GUN], [box(0.09, 0.13, 0.2, 0, Y - 0.1, -0.02), GUN], [box(0.22, 0.05, 0.32, 0, 0, -0.02), GUN], [cyl(0.047, 0.047, 0.19, -0.153, 0.066, -0.06, 20), OLIVE], ...[-0.1, 0.02].map((z) => [cyl(0.05, 0.05, 0.014, -0.153, 0.066, z - 0.02, 20), GUN]), ...Array.from({ length: 9 }, (_, i) => { const a = i / 8 * PI * 0.85; return [cyl(0.007, 0.007, 0.07, -0.115 + cos(PI - a) * 0.055, Y - 0.005 + sin(a) * 0.035, -0.04, 8), BRASS]; })]);
  const pod = solid([...[-0.08, 0.08].flatMap((x) => [[cyl(0.072, 0.072, 0.62, x, 0.115, 0, 26), OLIVE], ...[-0.31, -0.12, 0.12, 0.31].map((z) => [cyl(0.079, 0.079, 0.022, x, 0.115, z, 26), GUN]), [cyl(0.052, 0.003, 0.14, x, 0.115, 0.36), RED]]), ...[-0.16, 0.16].map((z) => [box(0.24, 0.07, 0.05, 0, 0.02, z), GUN])]);
  const fins = [0, 1, 2, 3].map((i) => [box(0.012, 0.15, 0.16, 0, 0.1, -0.34).rotateZ(i * PI / 2), GUN]), shell = solid([[cyl(0.07, 0.07, 0.8, 0, 0, 0, 18), OLIVE], [cyl(0.07, 0.002, 0.22, 0, 0, 0.51, 18), RED], ...fins]);
  const mineG = solid([[new THREE.CylinderGeometry(0.26, 0.33, 0.11, 28).translate(0, 0.055, 0), GUN], [new THREE.CylinderGeometry(0.09, 0.1, 0.05, 20).translate(0, 0.13, 0), STEEL], ...Array.from({ length: 6 }, (_, i) => [box(0.05, 0.05, 0.1, 0, 0.06, 0.33).rotateY(i * PI / 3), GUN])]);
  const drum = solid([[new THREE.CylinderGeometry(0.24, 0.24, 0.62, 28), 0x23407a], ...[-0.3, 0, 0.3].map((y) => [new THREE.CylinderGeometry(0.25, 0.25, 0.03, 28).translate(0, y, 0), STEEL])]), jaw = (y, r) => [new THREE.TorusGeometry(0.15, 0.06, 10, 22, PI * 1.45).rotateZ(r).translate(0, y, 0), 0xdfe6ea], wrench = solid([jaw(0.4, PI * 0.775), jaw(-0.4, -PI * 0.225), [box(0.12, 0.6, 0.09, 0, 0, 0), 0xdfe6ea]]).rotateZ(-0.6);
  const ICON = { fix: wrench, belt: mergeGeometries([stand.clone(), tubes.clone().translate(0, Y, 0)]).translate(0, -Y, -0.25).scale(1.6, 1.6, 1.6), rocket: shell.clone().rotateX(-0.5).scale(1.5, 1.5, 1.5), mine: mineG.clone().rotateX(0.6).scale(1.7, 1.7, 1.7), oil: drum };
  const mesh = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = shadow; o.visible = false; G.add(o); return o; };
  const disc = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); f(g); x.fillStyle = g; x.fillRect(0, 0, n, n); return new THREE.CanvasTexture(c); }, halo = disc(128, (g) => { g.addColorStop(0, '#fff'); g.addColorStop(0.15, 'rgba(255,255,255,.45)'); g.addColorStop(0.5, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); });
  const sprite = (c, s) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: new THREE.Color(...c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); o.scale.setScalar(s); o.visible = false; G.add(o); return o; };
  /* ---------- Vorräte ---------- */
  const rockets = Array.from({ length: 14 }, () => ({ o: mesh(shell, metal), g: sprite([5, 2.2, 0.6], 1.3) })), mines = Array.from({ length: 24 }, () => ({ o: mesh(mineG, metal), g: sprite([6, 0.3, 0.2], 0.7) })), flash = Array.from({ length: 8 }, () => sprite([7, 4, 1.4], 0.9));
  const tar = shade(new THREE.MeshStandardMaterial({ color: 0x08080b, roughness: 0.12, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), oils = Array.from({ length: 12 }, () => { const K = 30, g = new THREE.BufferGeometry(), I = []; for (let k = 0; k < K; k++) I.push(0, 1 + (k + 1) % K, 1 + k); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((K + 1) * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((K + 1) * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); const o = mesh(g, tar, false); o.receiveShadow = true; o.frustumCulled = false; return { o, n: -1 }; });
  const ring = new THREE.TorusGeometry(1.05, 0.045, 8, 48).rotateX(PI / 2).translate(0, 0.06, 0), glows = Object.fromEntries(Object.entries(GLOW).map(([k, c]) => [k, new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) })])); let points = [];
  // Leuchtspur: kurze Striche, die zum Ziel fliegen
  const N = 90, Q = Array.from({ length: N }, () => ({ t: 1, l: 1 })); let head = 0; const lines = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.028, 0.012, 1, 6).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.6, 0.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), N), M = new THREE.Matrix4(), QT = new THREE.Quaternion(), ZX = V(0, 0, 1), D = V(), SC = V(), NONE = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < N; i++) lines.setMatrixAt(i, NONE);
  lines.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lines.frustumCulled = false; G.add(lines);
  const guns = new Map(), P = V(), L = {};

  // Waffe auf ein Auto setzen (auch in der Ausstellung im Menü)
  function fit(c) {
    const s = seat(c), side = (c.model.tpl.steer?.c[0] ?? 1) > 0 ? -1 : 1, o = new THREE.Group(), base = new THREE.Mesh(near.stand, near.mat), spin = new THREE.Mesh(near.tubes, near.mat), p = new THREE.Mesh(near.pod, near.mat); spin.position.y = Y; p.position.set(0.362 * side, 0, -0.12); base.scale.x = -side; p.visible = false; for (const m of [base, spin, p]) { m.castShadow = m.receiveShadow = true; o.add(m); } o.position.set(s.x || 0, s.y - 0.012, s.z); o.rotation.x = -s.tilt * 0.5; c.model.root.add(o); c.gun = [s.y, s.z]; return { o, base, spin, pod: p, close: true, w: 0, muzzle: V(s.x || 0, s.y + Y, s.z + 0.78), fire: 0 };
  }
  function mount(cars, arms) {
    for (const c of cars) guns.set(c, fit(c));
    points = arms.pickups.map((p) => { const o = new THREE.Group(), r = new THREE.Mesh(ring, glows.fix), i = new THREE.Mesh(ICON.fix, sign); i.position.y = 1.15; i.castShadow = true; o.add(r, i); o.position.set(p.x, p.y, p.z); G.add(o); return { o, r, i, w: '' }; });
  }
  const at = (c) => { const g = guns.get(c); return c.model && g ? P.copy(g.muzzle).applyQuaternion(c.model.root.quaternion).add(c.model.root.position) : P.set(c.cur.x, c.cur.y + 1, c.cur.z); };
  function on(e) {
    if (e.k === 'shot') { const g = guns.get(e.c), m = at(e.c), q = Q[head]; head = (head + 1) % N; const d = Math.hypot(e.to.x - m.x, e.to.y - m.y, e.to.z - m.z) || 1; Object.assign(q, { x: m.x, y: m.y, z: m.z, ux: (e.to.x - m.x) / d, uy: (e.to.y - m.y) / d, uz: (e.to.z - m.z) / d, l: d, t: 0, hit: e.hit, v: Math.max(0, e.c.fwd) + 260 }); if (g) g.fire = 0.05; }
    else if (e.k === 'boom') {   // heller Kern, Flammen in Fetzen, dunkler Rauch, der stehen bleibt
      for (let n = 0; n < 5; n++) fx.puff(e.x + random() - 0.5, e.y + 0.5 + random() * 0.6, e.z + random() - 0.5, 0, 1, 0, 0.9, 7, 0.16 + random() * 0.08, 0.7, CORE);
      for (let n = 0; n < 16; n++) { const a = random() * 6.28, s = 2 + random() * 9; fx.puff(e.x, e.y + 0.5, e.z, cos(a) * s, 1.5 + random() * 8, sin(a) * s, 0.5 + random() * 0.6, 2.6 + random() * 2, 0.35 + random() * 0.45, 0.8, FIRE); }
      for (let n = 0; n < 14; n++) { const a = random() * 6.28, s = 1 + random() * 5, g = 0.06 + random() * 0.14; fx.puff(e.x, e.y + 0.7, e.z, cos(a) * s, 2 + random() * 6, sin(a) * s, 1, 3.4, 1.6 + random() * 1.4, 0.55, [g, g * 0.96, g * 0.9]); } fx.sparks(e.x, e.y + 0.4, e.z, 0, 4, 0, 40);
    }
  }
  function show(dt, arms, cars, cam, me) {
    let f = 0; for (const [c, g] of guns) { if (!c.model) continue; const a = arms.arm(c), close = cam.position.distanceTo(c.model.root.position) < (g.close ? FAR + 2 : FAR); if (close !== g.close) { g.close = close; g.base.geometry = close ? near.stand : stand; g.spin.geometry = close ? near.tubes : tubes; g.pod.geometry = close ? near.pod : pod; g.base.material = g.spin.material = g.pod.material = close ? near.mat : metal; } g.w += ((a.on ? (a.belt ? 46 : 26) : 0) - g.w) * Math.min(1, dt * 7); g.spin.rotation.z += g.w * dt; g.pod.visible = a.item?.w === 'rocket'; g.fire -= dt; if (g.fire > 0 && f < flash.length) { const s = flash[f++]; s.visible = true; s.position.copy(at(c)); s.scale.setScalar(0.3 + random() * 0.35); } } for (; f < flash.length; f++) flash[f].visible = false;
    for (let i = 0; i < N; i++) { const q = Q[i]; if (q.t >= q.l) { lines.setMatrixAt(i, NONE); continue; } q.t += q.v * dt; const a = Math.min(q.l, q.t), b = Math.max(0, Math.min(q.l - 0.1, q.t - 4.5)); lines.setMatrixAt(i, M.compose(P.set(q.x + q.ux * (a + b) / 2, q.y + q.uy * (a + b) / 2, q.z + q.uz * (a + b) / 2), QT.setFromUnitVectors(ZX, D.set(q.ux, q.uy, q.uz)), SC.set(1, 1, a - b))); if (q.t >= q.l && q.hit) fx.sparks(q.x + q.ux * q.l, q.y + q.uy * q.l, q.z + q.uz * q.l, q.hit.cur.vx, 0, q.hit.cur.vz, 3); } lines.instanceMatrix.needsUpdate = true;
    rockets.forEach((s, k) => { const r = arms.rockets[k]; s.o.visible = s.g.visible = !!r; if (!r) return; s.o.position.set(r.x, r.y, r.z); s.o.rotation.y = r.yaw; const x = r.x - sin(r.yaw) * 0.6, z = r.z - cos(r.yaw) * 0.6; s.g.position.set(x, r.y, z); if (dt > 0 && cam.position.distanceTo(s.o.position) < 180) fx.puff(x, r.y, z, random() - 0.5, 0.4, random() - 0.5, 0.35, 1.5, 0.8, 0.38, SMOKE); });
    mines.forEach((s, k) => { const m = arms.mines[k]; s.o.visible = !!m; s.g.visible = !!m && (arms.clock * 2.4) % 1 < 0.5; if (!m) return; s.o.position.set(m.x, m.y, m.z); s.g.position.set(m.x, m.y + 0.2, m.z); });
    oils.forEach((s, k) => { const h = arms.oils[k]; s.o.visible = !!h; if (!h || s.n === h.n) return; s.n = h.n; const p = s.o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const a = i * 0.2094, r = i ? h.r * (0.95 + 0.12 * sin(a * 3 + h.n) + 0.08 * sin(a * 5)) : 0, x = h.x + cos(a) * r, z = h.z + sin(a) * r; T.locate(x, z, h.i, L); p.setXYZ(i, x, L.y + 0.025, z); } p.needsUpdate = true; });
    points.forEach((s, k) => { const p = arms.pickups[k]; s.o.visible = arms.clock >= p.at && cam.position.distanceTo(s.o.position) < 380; if (!s.o.visible) return; if (s.w !== p.w) { s.w = p.w; s.i.geometry = ICON[p.w]; s.r.material = glows[p.w]; } s.i.rotation.y += dt * 1.6; s.i.position.y = 1.25 + 0.1 * sin(arms.clock * 2 + k); });
  }
  function clear() { for (const g of guns.values()) g.o.removeFromParent(); guns.clear(); for (const p of points) p.o.removeFromParent(); points = []; for (const s of [...rockets, ...mines, ...oils]) { s.o.visible = false; if (s.g) s.g.visible = false; s.n = -1; } for (const s of flash) s.visible = false; Q.forEach((q, i) => { q.t = q.l; lines.setMatrixAt(i, NONE); }); lines.instanceMatrix.needsUpdate = true; }
  return { mount, fit, on, show, clear, get guns() { return guns; } };
}
