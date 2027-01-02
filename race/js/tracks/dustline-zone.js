/* Race – Bild zu Redzone, Kisten auf der Straße, Ölspuren und Powerups (Regeln: zone.js). Zeichnet nur, was dort steht; alle sehen dasselbe zur selben Zeit.
 *   createZoneView({ T, scene, SUN, merge, mat, flat, paint, box, crate, canopy, puff, say }) → { show(dt, zone, clock, cars) , reset(), plane(zone, clock) }
 *   plane: Überflug, der gerade fällig ist, als [x, y, z, dx, dz, s bis zum Abwurf] | null */
import * as THREE from 'three';
import { createCraters } from '../crater-view.js';
const { sin, cos, min, max, abs, PI, random } = Math, HIGH = 105, OVER = 10.6;   // OVER = s vor dem Aufsetzen, zu denen das Flugzeug darüber ist
const GREY = [0.36, 0.33, 0.31];

export function createZoneView({ T, scene, SUN, merge, mat, flat, paint, box, crate, canopy, puff, say }) {
  const DUST = T.def.sand ? [0.62, 0.40, 0.24] : [0.40, 0.33, 0.25], RIM = T.def.sand ? [1, 1, 1] : [0.8, 0.95, 1.15];   // Erde statt Wüstensand
  const all = new Map(), L = {}, add = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; scene.add(o); return o; };
  const tar = flat.clone(), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 4, 1.4) });
  tar.onBeforeCompile = flat.onBeforeCompile; tar.customProgramCacheKey = flat.customProgramCacheKey; tar.roughness = 0.42; tar.envMapIntensity = 0.3;
  const craters = createCraters({ T, scene, mat, flat, puff, tint: (...c) => c.map((v, k) => v * RIM[k]) });   // Trichter: reißt die Straße auf (crater-view.js)
  // Vorlagen stehen unsichtbar in der Szene, damit ihre Shader schon beim Laden übersetzt werden
  const dot = new THREE.PlaneGeometry(0.1, 0.1); dot.setAttribute('color', new THREE.BufferAttribute(new Float32Array(16).fill(1), 4)); for (const m of [flat, tar, glow]) add(dot, m).visible = false;
  const open = () => { const w = 0x4a3a28, l = [box(0x2a2118, 1.5, 0.06, 1.5, 0, 0.1, 0)]; for (const s of [-1, 1]) l.push(box(0x7c241a, 1.7, 1.0, 0.09, 0, 0.55, s * 0.8), box(0x7c241a, 0.09, 1.0, 1.7, s * 0.8, 0.55, 0), box(w, 1.8, 0.1, 0.12, 0, 1.03, s * 0.86), box(w, 0.12, 0.1, 1.8, s * 0.86, 1.03, 0), box(w, 1.8, 0.1, 0.12, 0, 0.08, s * 0.86), box(w, 0.12, 0.1, 1.8, s * 0.86, 0.08, 0)); l.push(paint(new THREE.BoxGeometry(1.7, 0.1, 1.7).rotateX(1.15).translate(0, 0.75, -1.25), 0x7c6340)); return l; };
  const boxes = Array.from({ length: 26 }, () => ({ full: crate(), open: null, sail: null, n: -1 })), sails = Array.from({ length: 3 }, () => ({ m: canopy(), n: -1 })), husk = merge(open()); for (const b of boxes) { b.open = add(husk, mat); b.open.castShadow = true; b.open.visible = false; }
  const shell = merge([paint(new THREE.CylinderGeometry(0.22, 0.22, 1.5, 10), 0x3c4034), paint(new THREE.SphereGeometry(0.22, 10, 6).translate(0, -0.75, 0), 0x8c2a18), box(0x2a2c28, 0.8, 0.4, 0.05, 0, 0.8, 0), box(0x2a2c28, 0.05, 0.4, 0.8, 0, 0.8, 0)]), bombs = Array.from({ length: 5 }, () => { const m = add(shell, mat); m.visible = false; return m; });

  // Fleck auf der Fahrbahn: Ringe aus [Halbmesser, Höhe, [r, g, b, Deckkraft]], der Rand leicht gezackt
  const noise = (h, k) => 1 + 0.09 * sin(k * 2 + h.x) + 0.08 * sin(k * 3 + h.z * 1.3) + 0.06 * sin(k * 7 + h.x * 2.3);
  // Abstand der Schnittkante (crater-view.js) in Richtung a: bis dahin reicht das Loch
  const brink = (h, a) => { let d = 99; const c = cos(a), s = sin(a), H = h.hull; for (let n = 0; n < H.length; n++) { const [x0, z0] = H[n], [x1, z1] = H[(n + 1) % H.length], ex = x1 - x0, ez = z1 - z0, k = c * ez - s * ex; if (k > 1e-6) d = min(d, ((x0 - h.x) * ez - (z0 - h.z) * ex) / k); } return d; };
  function spot(h, rings, m, K = 28) {
    const P = [], C = [], I = []; rings.forEach(([f, y, c]) => { for (let k = 0; k < K; k++) { const a = k / K * 2 * PI, r = f < 0 ? brink(h, a) * -f : h.r * f * noise(h, a), x = h.x + cos(a) * r, z = h.z + sin(a) * r; T.locate(x, z, h.i, L); P.push(x, L.y + y + 0.02, z); C.push(...c); } }); for (let r = 0; r + 1 < rings.length; r++) for (let k = 0; k < K; k++) { const n = (k + 1) % K, a = r * K + k, b = r * K + n, c = a + K, d = b + K; I.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals(); return add(g, m);
  }
  const drop = (m, own = true) => { scene.remove(m); if (own) m.geometry.dispose(); };
  function hole(h, old) { const c = [0.21, 0.14, 0.088].map((v, k) => v * RIM[k]); return [craters.open(h, old), spot(h, [[-1, 0, [...c, 0.62]], [-1.14, 0, [...c, 0.5]], [1.95, 0, [0.09, 0.07, 0.055, 0.3]], [2.8, 0, [0.05, 0.04, 0.032, 0]]], flat, 44)]; }   // dazu der Erdschleier auf dem heilen Belag ringsum
  const once = (k, f) => { if (!all.has(k)) all.set(k, f()); return all.get(k); }, gone = (k) => { const m = all.get(k); if (m) { [m].flat().forEach((x) => (x.free ? x.free() : drop(x))); all.delete(k); } };

  function burst(h) {
    say('boom', h.x, h.y, h.z); for (let n = 0; n < 16; n++) { const a = random() * 6.28, s = 2 + random() * 10; puff(h.x, h.y + 0.5, h.z, cos(a) * s, 5 + random() * 13, sin(a) * s, 1.8, 8.5, 1.9 + random(), n % 2 ? DUST : GREY, 0.7); }   // Erdfontäne; Blitz, Feuer und Brocken: blast.js
  }
  function reset() { for (const k of [...all.keys()]) gone(k); craters.clear(); for (const b of boxes) { b.n = -1; b.full.visible = b.open.visible = false; } for (const s of sails) { s.n = -1; s.m.visible = false; } for (const b of bombs) b.visible = false; }

  let used = null;
  function show(dt, zone, clock, cars) {
    if (zone !== used) { reset(); used = zone; } if (!zone) return;
    let b = 0, early = false; for (const r of zone.reds) {
      for (const [k, h] of r.hits.entries()) { const u = h.at - clock; if (u > 0 && u < 1.5 && b < bombs.length) { const m = bombs[b++]; m.visible = true; m.position.set(h.x + u * 22, h.y + u * 78 + 0.4, h.z + u * 9); m.rotation.set(0.12, 0, -0.27); } if (u <= 0) once(`h${r.n}.${k}`, () => { if (u > -1) burst(h); return hole(h, u <= -1); }); else if (u < 1.3 && !early) { early = true; craters.ready(h); } }
    }
    for (; b < bombs.length; b++) bombs[b].visible = false; for (const k of all.keys()) if (k[0] === 'h' && !zone.reds.some((r) => k.startsWith(`h${r.n}.`))) gone(k);
    let n = 0; for (const c of zone.crates.values()) {
      const o = boxes[n++], u = c.at - clock; if (!o) break; const turn = Math.atan2(T.TX[c.i], T.TZ[c.i]); let s = sails.find((x) => x.n === c.n); if (o.n !== c.n) { o.n = c.n; o.full.visible = o.open.visible = false; o.smoke = 0; o.said = u <= 0; }
      if (u > OVER) continue; const h = u <= 0 ? 0 : u < 8.8 ? 9.6 * u : min(HIGH - 3, 84.5 + (u - 8.8) * 11), sw = u > 0 ? 0.12 * sin(clock * 1.7 + c.n) * min(1, u) : 0; o.full.visible = !c.open; o.open.visible = c.open; const m = c.open ? o.open : o.full; m.position.set(c.x, c.y + h, c.z); m.rotation.set(sw, turn, sw * 0.6);
      if (u > -5 && !s && (s = sails.find((x) => x.n < 0))) s.n = c.n; if (s) { const f = min(1, max(0, -u / 2.4)), op = min(1, max(0, (OVER - 0.8 - u) / 1.1)); s.m.visible = u > -5 && op > 0.02; s.m.position.set(c.x, c.y + h + (u < 0 ? 0.35 : 0), c.z); s.m.rotation.set(sw + f * 1.5, turn + (c.q > 0 ? -1.57 : 1.57), sw * 0.6); s.m.scale.set(0.15 + 0.85 * op, (0.4 + 0.6 * op) * (1 - 0.55 * f), 0.15 + 0.85 * op); if (u <= -5) { s.n = -1; s.m.visible = false; } }
      if (u <= 0 && !o.said) { o.said = true; say('land', c.x, c.y, c.z); for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * PI; puff(c.x + cos(a), c.y + 0.4, c.z + sin(a), cos(a) * 4.5, 1, sin(a) * 4.5, 1.6, 6, 1.8, DUST, 0.5); } }
      const near = cars.some((x) => abs(x.v.x - c.x) + abs(x.v.z - c.z) < 420); if (!c.open && u < 8 && near && (o.smoke -= dt) < 0) { o.smoke = 0.24; puff(c.x, c.y + h + 1.6, c.z, 1 + random() - 0.5, 3.4, random() - 0.5, 1, 7, 5, [0.62, 0.12, 0.07], 0.5); }
    }
    craters.update(dt, cars); for (const o of zone.oils) once('o' + o.e, () => spot(o, [[0, 0, [0.012, 0.011, 0.016, 0.96]], [0.6, 0, [0.012, 0.011, 0.016, 0.96]], /* schillernder Rand: auch auf dunklem Asphalt zu sehen */ [0.74, 0, [0.055, 0.02, 0.085, 0.94]], [0.88, 0, [0.016, 0.065, 0.085, 0.9]], [1, 0, [0.10, 0.065, 0.025, 0.65]], [1.2, 0, [0.05, 0.035, 0.02, 0]]], tar)); for (const k of all.keys()) if (k[0] === 'o' && !zone.oils.some((o) => 'o' + o.e === k)) gone(k);
  }
  const prime = craters.prime;
  function plane(zone, clock) { if (!zone) return null; for (const c of zone.crates.values()) { const u = c.at - OVER - clock; if (u < 9 && u > -9) { const a = Math.atan2(T.TX[c.i], T.TZ[c.i]) + (c.n % 2 ? 0.4 : -0.4); return [c.x, c.y + HIGH, c.z, sin(a), cos(a), -u]; } } return null; }
  return { show, reset, plane, prime, craters, get list() { return all; } };
}
