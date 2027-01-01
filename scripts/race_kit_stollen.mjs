/* Race – Geländeräder für die PUBG-Fahrzeuge: Reifen mit echten Profilblöcken, Stahlfelge, dazu Starrachsen und Werkzeug für Bausätze.
 *   mudWheel(K, x, y, z, side, o)  Reifen, Schüsselfelge, Muttern, Nabe; Achse = x, side = +1 links / −1 rechts (Außenseite)
 *       o = { R, rim, w, n: Blöcke am Umfang, art: 'raute' | 'stollen' | 'ackerschlepper', dish, holes, nuts, hub, cap, paint, tread, side, seg: gröbere Löcher }
 *   axle(K, o)                     Starrachse mit Differential, Blattfedern, Dämpfern (o = { y, z, x: halbe Länge, diff, spring, top, steer })
 *   lifted(K, dy)                  Bausatz, dessen Teile um dy nach oben wandern (höher gelegte Karosserie in den alten Maßen beschreiben)
 *   tighten(env), whip(K, Punkte)  Kisten neu messen, Antenne
 *   mirrored, rund, lay, ext       Bleche mit runden Ecken und Ausschnitten in einer schrägen Ebene
 *   onto(env, wahl)                Höhe des Blechs unter einem Punkt: (x, z) → y */
import * as B from './race_bus_parts.mjs';
import * as THREE from '../race/vendor/three.module.js';
const { Kit, V, cyl, torus, ball, box, tube, crease, TAU, raw } = B;
export const RAD = { gummi: [null, '#1b1b1c', 0, 0.92], stolle: [null, '#212122', 0, 0.94], felge: [null, '#3b3026', 0.45, 0.55], tief: [null, '#17181a', 0.3, 0.7], mutter: [null, '#6d675f', 0.75, 0.5], antenne: [null, '#8f9494', 0.7, 0.45], trommel: [null, '#2b2927', 0.5, 0.7], achse: [null, '#202123', 0.35, 0.66], daempfer: [null, '#8d8c86', 0.4, 0.5] };
const spin = (pts, n = 72, deg = 32) => crease(new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(-Math.PI / 2), deg);
// konvexer Körper aus Flächen (Listen von Punkten); Umlauf wird nach außen gerichtet
export function solid(faces, deg = 25) {
  const c = V(0, 0, 0), all = faces.flat(); for (const p of all) c.add(V(...p)); c.divideScalar(all.length); const P = [];
  for (const f of faces) for (let i = 1; i + 1 < f.length; i++) { const [a, b, d] = [f[0], f[i], f[i + 1]].map((p) => V(...p)), n = b.clone().sub(a).cross(d.clone().sub(a)), out = n.dot(a.clone().add(b).add(d).divideScalar(3).sub(c)) > 0; for (const p of out ? [a, b, d] : [a, d, b]) P.push(p.x, p.y, p.z); }
  return crease(raw(P, P.map((_, i) => i).slice(0, P.length / 3)), deg);
}
// Block auf dem Reifen: Grundriss [(Bogen, Seite)], Höhe h; oben etwas kleiner
function lug(R, foot, h, taper = 0.86) {
  const m = foot.reduce((a, p) => [a[0] + p[0] / foot.length, a[1] + p[1] / foot.length], [0, 0]), at = (p, r, k) => { const a = (m[0] + (p[0] - m[0]) * k) / R; return [m[1] + (p[1] - m[1]) * k, Math.cos(a) * r, Math.sin(a) * r]; }, lo = foot.map((p) => at(p, R - h, 1)), hi = foot.map((p) => at(p, R, taper));
  return solid([hi, ...foot.map((_, i) => { const j = (i + 1) % foot.length; return [lo[i], lo[j], hi[j], hi[i]]; })]);
}
// Schulterstollen: läuft über die Kante auf die Flanke; b = halbe Breite des Reifens, l = Tiefe auf der Flanke
function shoulder(R, s, b, v0, l, a0, a1, h) {
  // rund über die Kante statt als Klotz: die Kante fällt früh ab, zur Flanke hin wird der Stollen schmaler und läuft in sie aus
  const q = [[v0, R, 1], [b * 0.84, R - 0.0015, 1], [b * 0.915, R - 0.008, 0.97], [b * 0.965, R - 0.02, 0.92], [b * 0.99, R - 0.036, 0.85], [b * 0.992, R - l * 0.72, 0.76], [b * 0.966, R - l, 0.62]], base = [[v0, R - h], [b * 0.82, R - h], [b * 0.88, R - h - 0.006], [b * 0.92, R - h - 0.018], [b * 0.945, R - 0.042], [b * 0.955, R - l * 0.72], [b * 0.95, R - l - 0.004]], am = (a0 + a1) / 2;
  const at = ([v, r, k = 1], a, t = k) => { const e = am + (a - am) * t; return [s * v, Math.cos(e) * r, Math.sin(e) * r]; }, out = [];
  for (let i = 0; i + 1 < q.length; i++) out.push(solid([[at(q[i], a0), at(q[i + 1], a0), at(q[i + 1], a1), at(q[i], a1)], [at(q[i], a0), at(q[i + 1], a0), at(base[i + 1], a0, q[i + 1][2]), at(base[i], a0, q[i][2])], [at(q[i], a1), at(q[i + 1], a1), at(base[i + 1], a1, q[i + 1][2]), at(base[i], a1, q[i][2])], ...(i ? [] : [[at(q[0], a0), at(q[0], a1), at(base[0], a1, q[0][2]), at(base[0], a0, q[0][2])]]), ...(i + 2 < q.length ? [] : [[at(q[i + 1], a0), at(q[i + 1], a1), at(base[i + 1], a1, q[i + 1][2]), at(base[i + 1], a0, q[i + 1][2])]])], 35));
  return out;
}
export function mudTyre(K, x, y, z, { R, rim, w, n = 24, art = 'raute', tread = 'stolle', flank = 'gummi', deep = 0.015 }) {
  const b = w / 2, r = R - deep, H = R - rim, prof = [[rim - 0.004, -b * 0.72], [rim + 0.006, -b * 0.8], [rim + H * 0.14, -b * 0.9], [rim + H * 0.4, -b * 0.985], [rim + H * 0.62, -b * 0.985], [r - 0.024, -b * 0.95], [r - 0.006, -b * 0.88], [r, -b * 0.8]];
  K.add(flank, spin([...prof, ...prof.map(([q, v]) => [q, -v]).reverse()], 72, 30), [x, y, z]);
  for (const s of [-1, 1]) K.add(flank, torus(rim + H * 0.34, 0.0032, 6, 72).rotateY(Math.PI / 2), [x + s * b * 0.965, y, z]);
  const p = TAU * R / n, put = (g, a) => K.add(tread, g.clone().rotateX(a), [x, y, z]);
  const rows = { raute: [], stollen: [], ackerschlepper: [] };
  if (art === 'raute') { const e = p * 0.5, k = b * 0.27; for (const [v, o] of [[-0.5, 0], [0, 0.5], [0.5, 0]]) rows.raute.push([lug(R, [[-e * 0.92, v * b * 1.02 - k * 0.12], [-e * 0.18, v * b * 1.02 - k * 0.92], [e * 0.18, v * b * 1.02 - k * 0.92], [e * 0.92, v * b * 1.02 + k * 0.12], [e * 0.18, v * b * 1.02 + k * 0.92], [-e * 0.18, v * b * 1.02 + k * 0.92]], deep), o]); }
  if (art === 'stollen') for (const [v, o, t] of [[-0.42, 0, 0.12], [0, 0.5, -0.1], [0.42, 0, -0.12]]) rows.stollen.push([lug(R, [[-p * 0.36, (v - 0.17) * b - t * p * 0.4], [p * 0.36, (v - 0.17) * b + t * p * 0.4], [p * 0.36, (v + 0.17) * b + t * p * 0.4], [-p * 0.36, (v + 0.17) * b - t * p * 0.4]], deep), o]);
  if (art === 'ackerschlepper') for (const s of [-1, 1]) rows.ackerschlepper.push([lug(R, [[-p * 0.24, s * b * 0.06], [p * 0.22, s * b * 0.06], [p * 0.66, s * b * 0.8], [p * 0.16, s * b * 0.8]].map(([u, v]) => [u, v]), deep), s > 0 ? 0.5 : 0]);
  for (const [g, o] of rows[art]) for (let i = 0; i < n; i++) put(g, (i + o) / n * TAU);
  const da = TAU / n, off = art === 'ackerschlepper' ? 0.41 / 1 : 0.5; for (const s of [-1, 1]) for (const [k, l] of [[0, H * 0.34], [0.5, H * 0.2]]) { const g = shoulder(R, s, b, b * (art === 'ackerschlepper' ? 0.74 : k ? 0.76 : 0.72), l, -da * (art === 'ackerschlepper' ? 0.2 : 0.19), da * (art === 'ackerschlepper' ? 0.2 : 0.19), deep); if (art === 'ackerschlepper' && k) continue; for (let i = 0; i < n; i++) for (const q of g) put(q, (i + (art === 'ackerschlepper' ? off + (s > 0 ? 0.5 : 0) : k)) * da); }
}
export function mudWheel(K, x, y, z, side, o) {
  const { rim, w, dish = 0.05, holes = 8, nuts = 6, hub = 0.075, cap = 0, paint = 'felge' } = o, h = w / 2 * 0.8, X = (r, v) => [r, v]; mudTyre(K, x, y, z, o);
  const bed = [X(rim + 0.015, -h), X(rim + 0.013, -h + 0.008), X(rim - 0.003, -h + 0.013), X(rim - 0.014, -h * 0.4), X(rim - 0.014, h * 0.4), X(rim - 0.003, h - 0.013), X(rim + 0.013, h - 0.008), X(rim + 0.015, h), X(rim + 0.004, h + 0.003), X(rim - 0.012, h - 0.014), X(rim - 0.03, h - 0.03), X(rim - 0.034, h * 0.3), X(rim - 0.026, -h * 0.4), X(rim - 0.013, -h + 0.013), X(rim + 0.004, -h - 0.002), X(rim + 0.015, -h)]; K.add(paint, spin(bed, 64, 30), [x, y, z]);
  // Schüssel: gewölbt, runde Lüftungslöcher, erhabener Lochkreis
  const f = x + side * (h - dish), ri = rim - 0.03, at = ri * 0.76, hr = Math.min(ri * 0.115, at * Math.PI / holes * 0.55), sh = new THREE.Shape(); sh.absarc(0, 0, ri, 0, TAU); { const c = new THREE.Path(); c.absarc(0, 0, hub * 0.5, 0, TAU, true); sh.holes.push(c); } for (let i = 0; i < holes; i++) { const a = i / holes * TAU, c = new THREE.Path(); c.absarc(Math.cos(a) * at, Math.sin(a) * at, hr, 0, TAU, true); sh.holes.push(c); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: o.seg ? 1 : 2, curveSegments: o.seg || 14 }).translate(0, 0, -0.003).rotateY(Math.PI / 2); g.deleteAttribute('uv'); K.add(paint, g, [f, y, z]);
  K.add(paint, torus(ri + 0.001, 0.009, 8, 64).rotateY(Math.PI / 2), [f, y, z]); K.add(paint, cyl(hub * 1.32, hub * 1.62, 0.02, 48).rotateZ(-side * Math.PI / 2), [f + side * 0.01, y, z]);
  for (let i = 0; i < nuts; i++) { const a = (i + 0.5) / nuts * TAU, r = hub * 1.05, p = [f + side * 0.028, y + Math.sin(a) * r, z + Math.cos(a) * r]; K.add('mutter', cyl(0.011, 0.012, 0.018, 6).rotateZ(-side * Math.PI / 2), p); K.add('mutter', cyl(0.005, 0.005, 0.012, 8).rotateZ(-side * Math.PI / 2), [p[0] + side * 0.013, p[1], p[2]]); }
  const len = cap || 0.05; K.add(o.nabe || 'tief', cyl(hub * 0.56, hub * 0.66, len, 32).rotateZ(-side * Math.PI / 2), [f + side * (0.018 + len / 2), y, z]); K.add(o.nabe || 'tief', cyl(hub * 0.4, hub * 0.56, 0.012, 32).rotateZ(-side * Math.PI / 2), [f + side * (0.024 + len), y, z]);
}
export function mudDrum(K, x, y, z, side, { rim, w, dish = 0.05 }) { const f = w / 2 * 0.8 - dish - 0.014, r = rim * 0.7; K.add('trommel', cyl(r, r, 0.07, 40).rotateZ(Math.PI / 2), [x + side * (f - 0.036), y, z]); for (const d of [0.015, 0.045]) K.add('trommel', torus(r, 0.004, 6, 40).rotateY(Math.PI / 2), [x + side * (f - d), y, z]); K.add('trommel', cyl(r * 0.5, r * 0.8, 0.05, 28).rotateZ(side * Math.PI / 2), [x + side * (f - 0.095), y, z]); }
// Starrachse: Rohr, Differential (diff = x-Lage), Achsköpfe, Blattfedern bei ±spring, Dämpfer bis zur Höhe top; steer = Spurstange davor/dahinter (Meter)
export function axle(K, { y, z, x, diff = 0, spring = 0.45, top = 0.75, steer = 0, len = 0.6, frame = y + 0.2, m = 'achse', sh = 'daempfer', out = 0.1 }) {
  K.add(m, cyl(0.041, 0.041, x * 2, 28), [0, y, z], [0, 0, Math.PI / 2]); K.add(m, ball(0.14, 32).scale(0.92, 0.95, 0.8), [diff, y, z]); K.add(m, cyl(0.105, 0.115, 0.03, 32), [diff, y, z + 0.1], [Math.PI / 2, 0, 0]); K.add(m, ball(0.1, 28).scale(1, 1, 0.45), [diff, y, z + 0.115]); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; K.add('mutter', cyl(0.007, 0.007, 0.01, 6), [diff + Math.cos(a) * 0.104, y + Math.sin(a) * 0.104, z + 0.118], [Math.PI / 2, 0, 0]); }
  for (const s of [1, -1]) {
    K.add(m, cyl(0.062, 0.05, 0.09, 28), [s * (x - 0.03), y, z], [0, 0, -s * Math.PI / 2]); K.add(m, box(0.07, 0.17, 0.09, 0.016, [6, 6, 6]), [s * (x - 0.02), y, z]);
    for (let i = 0; i < 4; i++) { const l = len * (1 - i * 0.2), h = frame - y - 0.055, P = []; for (let j = 0; j <= 8; j++) { const t = j / 4 - 1; P.push([y + 0.05 + h * t * t * (l / len) ** 2 - i * 0.0085, t * l]); } K.add(m, B.sweep([[-0.0035, 0], [0.0035, 0]].flatMap(([d]) => (d < 0 ? P : [...P].reverse()).map(([a, b]) => [a + d, z + b])).concat([[P[0][0] - 0.0035, z + P[0][1]]]), s * spring - 0.03, s * spring + 0.03, 1)); }
    K.add(m, box(0.085, 0.022, 0.12, 0.006, [4, 4, 4]), [s * spring, y - 0.045, z]); for (const d of [1, -1]) { K.add('mutter', tube([[s * spring + d * 0.036, y - 0.06, z], [s * spring + d * 0.036, y + 0.02, z], [s * spring + d * 0.036, y + 0.075, z]], 0.006, 6, 8)); K.add(m, box(0.05, 0.1, 0.05, 0.012, [4, 4, 4]), [s * spring, frame + 0.03, z + d * len * 0.97]); }
    const a = [s * (spring + out), y - 0.02, z - 0.09], e = [s * (spring + out * 0.4), top, z - 0.13], at = (t) => a.map((v, k) => v + (e[k] - v) * t); K.add(sh, tube([at(0.05), at(0.28), at(0.52)], 0.029, 6, 20)); K.add(m, tube([at(0.5), at(0.72), at(0.95)], 0.021, 6, 18)); for (const t of [0.05, 0.52]) K.add(sh, ball(0.029, 16), at(t)); K.add(m, ball(0.03, 16), at(0.02));
  }
  if (steer) { K.add(m, cyl(0.016, 0.016, x * 2 - 0.1, 20), [0, y - 0.035, z + steer], [0, 0, Math.PI / 2]); for (const s of [1, -1]) { K.add(m, ball(0.028, 18), [s * (x - 0.05), y - 0.035, z + steer]); K.add(m, box(0.03, 0.03, Math.abs(steer), 0.008, [4, 4, 4]), [s * (x - 0.05), y - 0.03, z + steer / 2]); } }
}
export function lifted(K, dy) { return { mats: K.mats, name: K.name, add(m, g, p = [0, 0, 0], r = [0, 0, 0], role = 'part') { if (Array.isArray(g)) { g.forEach((q) => this.add(m, q, p, r, role)); return this; } if (r.isMatrix4) K.add(m, g, 0, new THREE.Matrix4().makeTranslation(0, dy, 0).multiply(r), role); else K.add(m, g, [p[0], p[1] + dy, p[2]], r, role); return this; } }; }
export function onto(env, pick) {
  const T = []; for (const g of env.body) if (pick(g)) for (let i = 0; i < g.I.length; i += 3) T.push([0, 1, 2].map((k) => { const v = g.I[i + k] * 3; return [g.P[v], g.P[v + 1] - env.ground, g.P[v + 2] - env.mid]; }));
  return (x, z, max = 9) => { let b = -1; for (const [p, q, r] of T) { const D = (q[2] - r[2]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[2] - r[2]); if (Math.abs(D) < 1e-9) continue; const u = ((q[2] - r[2]) * (x - r[0]) + (r[0] - q[0]) * (z - r[2])) / D, v = ((r[2] - p[2]) * (x - r[0]) + (p[0] - r[0]) * (z - r[2])) / D; if (u < 0 || v < 0 || u + v > 1) continue; const y = u * p[1] + v * q[1] + (1 - u - v) * r[1]; if (y > b && y < max) b = y; } return b; };
}
// Kisten der Karosserieteile nach dem Weglassen neu messen (sonst zählt der alte Turm noch zur Höhe des Autos)
export function tighten(env) { for (const g of env.body) { if (!g.I.length) { g.lo = [0, env.ground + 1, env.mid]; g.hi = [0, env.ground + 1, env.mid]; continue; } g.lo = [9, 9, 9]; g.hi = [-9, -9, -9]; for (const v of g.I) for (let k = 0; k < 3; k++) { const x = g.P[v * 3 + k]; g.lo[k] = Math.min(g.lo[k], x); g.hi[k] = Math.max(g.hi[k], x); } } }
// Peitschenantenne: Fuß und dünner Draht durch die Punkte
export function whip(K, p, r = 0.0027) { K.add('schwarz', cyl(0.011, 0.017, 0.032, 20), [p[0][0], p[0][1] + 0.012, p[0][2]]); K.add('antenne', tube(p, r, 40, 8)); K.add('antenne', ball(r * 1.7, 10), p[p.length - 1]); }
// an der Mittelebene gespiegelt, Umlauf gedreht
export const mirrored = (g) => { const h = g.index ? g.toNonIndexed() : g.clone(), P = h.attributes.position.array, N = h.attributes.normal.array; for (const A of [P, N]) for (let i = 0; i < A.length; i += 9) { for (const k of [0, 3, 6]) A[i + k] = -A[i + k]; for (let k = 0; k < 3; k++) { const t = A[i + 3 + k]; A[i + 3 + k] = A[i + 6 + k]; A[i + 6 + k] = t; } } return h; };
// Vieleck mit runden Ecken als Form bzw. Loch
export const rund = (pts, r, S = THREE.Shape) => { const s = new S(), n = pts.length; for (let i = 0; i < n; i++) { const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], q = (o) => { const l = Math.hypot(o[0] - p[0], o[1] - p[1]), t = Math.min(0.5, (Array.isArray(r) ? r[i] : r) / l); return [p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t]; }, u = q(a), v = q(b); if (i) s.lineTo(...u); else s.moveTo(...u); s.quadraticCurveTo(...p, ...v); } s.closePath(); return s; };
// Ebene durch o mit den Achsen r und u; Blech in dieser Ebene, d dick nach innen
export const lay = (o, r, u) => { const n = r.clone().cross(u).normalize(); return new THREE.Matrix4().makeBasis(r, u, n).setPosition(o); };
export const ext = (s, d) => { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -d - 0.004); g.deleteAttribute('uv'); return g; };
export { Kit };
