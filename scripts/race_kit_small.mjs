/* Race – gemeinsame Teile der kleinen Tuning-Autos (Fiat 126, Mini, Ibiza): Schalensitz, Sportlenkrad, Uhrenträger, Pedale, Radausschnitte.
 *   helm(K, c, a, R, o)              Lenkrad mit eigenen Werkstoffen „lenk_…“, damit cars.json (held: kit_lenk) genau diese Teile mitdreht
 *   bucket(K, x, y, z, o)            Schalensitz: Mitte x, Sitzkuhle y, Knick z; o = { w, lean, tall, belt: Gurtfarbe, sit, wing, shell: Werkstoffe }
 *   pod(K, dials, o)                 Uhrenträger: Tuben [[x, y, z, Halbmesser], …] mit gemeinsamer Haube, n = Blickrichtung
 *   feet(K, x, y, z)                 drei Pedale; stick(K, at, h, o) Schalthebel mit Kulisse; lever(K, at) hydraulische Handbremse
 *   arches(K, env, r, x)             kreisrunde Radausschnitte ins Blech schneiden (Halbmesser je Achse), damit breite Räder Platz haben
 *   shelf(K, m, path, S, o)          Blech zwischen einem Stoßfänger-Weg und der Karosserie schließen
 *   way(P, n)                        halber Weg [[x, z], …] → gespiegelt, glatt, gleichmäßig unterteilt
 * Maße in Autoachsen: +x links, +y oben, +z vorn, Ursprung am Boden zwischen den Achsen, Meter. */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import { split } from './race_kit_split.mjs';
import { slash, sheet } from './race_kit_shape.mjs';
const { V, box, cyl, ball, torus, tube, lerp, raw, crease } = B, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function helm(K, c, a, R, o) { const add = K.add; K.add = function (m, ...r) { const k = 'lenk_' + m; this.mats[k] ??= this.mats[m]; return add.call(this, k, ...r); }; const w = B.wheel(K, c, a, R, o); K.add = add; return { ...w, at: (d) => [0, 1, 2].map((k) => c[k] + [w.ax.x, w.ax.y, w.ax.z][k] * d) }; }

export function bucket(K, x, y, z, { w = 0.5, lean = 18, tall = 0.8, deep = 0.48, belt = null, sit = 'sitz', wing = 'wange', shell = 'schale', piping = null } = {}) {
  // Mittellinie: Vorderkante Kissen → Kuhle → Lehne → Kopf; q = Lage, n = Normale zum Fahrer
  const L = Math.tan(lean * Math.PI / 180), C = new THREE.CatmullRomCurve3([[deep + 0.015, -0.035], [deep, 0.03], [deep * 0.86, 0.05], [deep * 0.5, 0.022], [0.12, 0], [0.03, 0.025], [-0.01 - 0.09 * L, 0.11], [-0.24 * L - 0.004, 0.25], [-0.45 * L, 0.45], [-0.62 * L, 0.62], [-0.72 * L, tall * 0.92], [-0.74 * L, tall]].map(([a, b]) => V(0, y + b, z + a)), false, 'centripetal'), n = 46, u = 16, W = (t) => w * (t < 0.42 ? lerp(0.96, 0.94, t / 0.42) : lerp(0.94, 1.04, sm(0.42, 0.68, t)) - 0.42 * sm(0.72, 0.86, t)) / 2 * (1 - 0.16 * sm(0.955, 1, t)), H = (t) => 0.03 + 0.055 * sm(0.03, 0.3, t) + 0.035 * sm(0.42, 0.55, t) - 0.05 * sm(0.7, 0.84, t);
  const pt = (t, s, off) => { const p = C.getPointAt(Math.min(1, Math.max(0, t))), d = C.getTangentAt(Math.min(1, Math.max(0, t))), nn = V(0, -d.z, d.y).normalize(); if (nn.y < 0 && nn.z < 0) nn.negate(); if (nn.y + nn.z < 0) nn.negate(); const a = Math.abs(s), h = H(t) * sm(0.5, 0.97, a) + 0.004 * Math.cos(t * 95) * (1 - sm(0.42, 0.56, a)); return [x + s * W(t), ...p.addScaledVector(nn, h + off).toArray().slice(1)]; };
  const strip = (m, a, b, k, off, up) => sheet(K, m, (i, j) => pt(j, lerp(a, b, i), off), k, n, up, 'part', 50), up = [0, 0.6, 0.8]; strip(sit, -0.54, 0.54, 8, 0, up); strip(wing, 0.54, 1, 6, 0, up); strip(wing, -1, -0.54, 6, 0, up);
  // Schale dahinter, Rand rundum geschlossen
  strip(shell, -1.03, 1.03, u, -0.035, [0, -0.6, -0.8]); const E = []; for (let j = 0; j <= n; j++) E.push([j / n, 1.0]); const edge = (f, g, cnt) => { const P = [], I = []; for (let i = 0; i <= cnt; i++) for (const p of [f(i / cnt), g(i / cnt)]) P.push(...p); for (let i = 0; i < cnt; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); } void E; return raw(P, I.slice()); }, both = (g) => { const P = [...g.attributes.position.array], I = [...g.index.array], A = I.filter((_, i) => i % 12 < 6), Bk = I.filter((_, i) => i % 12 >= 6); for (const J of [A, Bk]) K.add(shell, crease(raw(P, J), 60)); };
  for (const s of [1, -1]) both(edge((t) => pt(t, s, 0), (t) => pt(t, s * 1.03, -0.035), n)); for (const t of [0, 1]) both(edge((i) => pt(t, lerp(-1, 1, i), 0), (i) => pt(t, lerp(-1.03, 1.03, i), -0.035), u));
  if (piping) for (const s of [1, -1]) K.add(piping, tube(Array.from({ length: 24 }, (_, i) => pt(i / 23, s * 0.99, 0.003)), 0.0045, 90, 7));
  for (const s of [1, -1]) K.add('matt', box(0.02, 0.12, deep * 0.8, 0.005, [4, 4, 4]), [x + s * w * 0.4, y - 0.04, z + deep * 0.48]);   // Laufschienen, bis in die Schale
  if (belt) { const taut = (t, s, off) => pt(t, s, off - 0.004 * Math.cos(t * 95) * (1 - sm(0.42, 0.56, Math.abs(s)))); for (const s of [1, -1]) sheet(K, belt, (i, j) => {   // straff über die Steppnähte
     const t = lerp(0.36, 0.86, j), c = s * lerp(0.1, 0.4, sm(0, 0.8, j)); return taut(t, c + (i - 0.5) * 0.2, 0.015); }, 4, 64, up, 'part', 40); K.add('titan', cyl(0.027, 0.03, 0.016, 28).rotateX(0.55), [x, y + 0.05, z + 0.055]); for (const s of [1, -1]) sheet(K, belt, (i, j) => { const a = taut(0.33 + (i - 0.5) * 0.05, s * lerp(0.05, 0.96, j), 0.015); return a; }, 3, 24, up, 'part', 40); }
}

export function pod(K, dials, { n = [0, 0.3, -0.95], deep = 0.055, m = 'brett', ring = 'chrome', hood = 0.03 } = {}) {
  const f = V(...n).normalize(); for (const [x, y, z, r] of dials) B.gauge(K, [x, y, z], n, r, ring, deep, 'black');
  if (!hood) return; const xs = dials.map((d) => d[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), r = Math.max(...dials.map((d) => d[3])) * 1.17, y = dials.reduce((a, d) => a + d[1], 0) / dials.length, z = dials.reduce((a, d) => a + d[2], 0) / dials.length;
  // Haube: Bogen über den Tuben, vorn weiter heraus als hinten
  const arc = (u, d) => { const R = r + d, L = [[x1 + R, -r], [x1 + R, 0]], w = x1 - x0 + Math.PI * R + 2 * r, s = u * w; void L; let p, q; if (s < r) { p = x1 + R; q = s - r; } else if (s < r + Math.PI / 2 * R) { const a = (s - r) / R; p = x1 + Math.cos(a) * R; q = Math.sin(a) * R; } else if (s < r + Math.PI / 2 * R + x1 - x0) { p = x1 - (s - r - Math.PI / 2 * R); q = R; } else if (s < w - r) { const a = (s - r - (x1 - x0)) / R; p = x0 + Math.cos(a) * R; q = Math.sin(a) * R; } else { p = x0 - R; q = w - s - r; } return [p, q]; };
  const up = V(0, 1, 0).addScaledVector(f, -f.y).normalize(), P = (u, v, d) => { const [p, q] = arc(u, d), o = hood * (0.35 + 0.65 * Math.max(0, q / r)), k = lerp(o, -deep - 0.02, v), t = V(p, y, z).addScaledVector(up, q).addScaledVector(f, k); return t.toArray(); }; sheet(K, m, (u, v) => P(u, v, 0.007), 56, 5, [0, 1, 0], 'part', 40); sheet(K, 'matt', (u, v) => P(u, v, 0.001), 56, 5, [0, -1, 0], 'part', 40); sheet(K, m, (u, v) => P(u, 0, lerp(0.001, 0.007, v)), 56, 1, [0, 0.3, -1], 'part', 60);
}
export function feet(K, x, y, z) { for (const [dx, big] of [[0.11, 0], [0, 0], [-0.1, 1]]) { K.add('titan', box(0.058, big ? 0.15 : 0.062, 0.009, 0.004, [6, 8, 4]), [x + dx, y + (big ? -0.01 : 0.02), z], [0.5, 0, 0]); for (let i = 0; i < (big ? 6 : 3); i++) K.add('black', box(0.042, 0.007, 0.003, 0.001, [4, 4, 4]), [x + dx, y + (big ? -0.065 : 0.0) + i * 0.02, z - 0.007 + (big ? -0.055 + i * 0.02 : -0.02 + i * 0.02) * 0.53 + (big ? 0.001 : 0.009)], [0.5, 0, 0]); K.add('matt', tube([[x + dx, y + 0.02, z + 0.012], [x + dx, y + 0.14, z + 0.06], [x + dx, y + 0.24, z + 0.07]], 0.007, 16, 8)); } }
export function stick(K, [x, y, z], h, { knob = 'alu', boot = 'leder' } = {}) { K.add(boot, B.box(0.12, 0.07, 0.14, 0.03, [8, 10, 8], (v) => { const t = v.y / 0.07 + 0.5; v.x *= 1 - 0.72 * t; v.z *= 1 - 0.74 * t; v.x += 0.003 * Math.sin(t * 22); }), [x, y + 0.03, z]); K.add('alu', B.box(0.135, 0.006, 0.155, 0.003, [4, 4, 4]), [x, y + 0.002, z]); K.add('alu', tube([[x, y + 0.05, z], [x, y + h * 0.6, z - 0.008], [x + 0.006, y + h - 0.02, z - 0.03]], 0.0062, 18, 12)); K.add(knob, ball(0.024, 26).scale(1, 1.12, 1), [x + 0.006, y + h, z - 0.033]); }
export function lever(K, [x, y, z], h = 0.26) { K.add('matt', box(0.05, 0.05, 0.13, 0.008, [4, 4, 4]), [x, y + 0.025, z]); K.add('alu', tube([[x, y + 0.04, z + 0.02], [x, y + h * 0.5, z - 0.005], [x, y + h, z - 0.045]], 0.009, 18, 12)); K.add('leder', tube([[x, y + h * 0.62, z - 0.014], [x, y + h * 0.8, z - 0.027], [x, y + h + 0.005, z - 0.048]], 0.0155, 14, 14)); K.add('titan', cyl(0.012, 0.012, 0.1, 18).rotateX(Math.PI / 2), [x, y + 0.075, z + 0.05]); }

export function arches(K, env, r, x = 0.4, pick = (g) => g.role === 'paint', low = 9) {
  const W = env.wheels, ax = [W.FL, W.RL].map((w, i) => ({ y: w.y, z: w.z, r: r[i] ?? r })), rem = (a) => (X, y, z) => Math.hypot(y - a.y, z - a.z) - a.r;
  for (const g of env.body) if (pick(g)) for (const a of ax) slash(g, env, (X, y, z) => (Math.abs(X) < x - 0.05 ? 1 : rem(a)(X, y, z)));
  split(K, env, pick, ({ c }) => (Math.abs(c[0]) > x - 0.03 && c[1] < low && ax.some((a) => rem(a)(...c) < 0) ? false : null));
}
export function way(P, n = 64) { return new THREE.CatmullRomCurve3([...P, ...P.slice(0, -1).reverse().map(([x, z]) => [-x, z])].map(([x, z]) => V(x, 0, z)), false, 'centripetal').getSpacedPoints(n).map((p) => [p.x, p.z]); }
export function shelf(K, m, path, S, { y, yb, end = 1, inn = 0.02, max = 0.6, squeeze = 0.85, role = 'part', sink = 0.012, rows = 3 }) {
  const f = end > 0 ? S.front : S.rear, n = path.length - 1; sheet(K, m, (u, v) => { const [x, z] = path[Math.round(u * n)], bx = Math.sign(x) * Math.min(Math.abs(x) * squeeze, max), bz = f(bx, yb) ?? z - end * 0.1; return [lerp(x * (1 - inn * 0.6), bx, v), lerp(y, yb, sm(0, 1, v)), lerp(z - end * inn, bz - end * sink, v)]; }, n, rows, [0, 1, 0], role, 50);
}
