/* Race – Stahlräder für Lieferwagen und Kleinfahrzeuge, deren Modell nur grobe oder unpassende Räder mitbringt.
 *   steelWheel(K, x, y, z, side, o)  Reifen, Schüsselfelge mit runden Fenstern, Muttern, Nabenkappe; Achse = x, side = +1 links / −1 rechts (Außenseite)
 *       o = { R, rim, w, dual, dish, holes, nuts, cap: Halbmesser der Chromkappe oder 0, white: Weißwandring, flat: Blöcke kaum über der Lauffläche, blocks: Stollen je Seite, paint: Werkstoff der Felge }
 *   drum(K, …)                       Bremstrommel und Achsstummel, steht fest (Knoten hub…)
 *   replace(env, k, fill)            Rad k (FL …) im Bauablauf austauschen: fill(Kit Rad, Kit Trommel, { x, y, z, side }) */
import * as B from './race_bus_parts.mjs';
import * as THREE from '../race/vendor/three.module.js';
const { Kit, cyl, torus, ball, crease, TAU } = B;
export const WHEEL_MATS = { gummi: [null, '#17171a', 0, 0.86], profil: [null, '#0c0c0e', 0, 0.95], felge: [null, '#e4e2da', 0.15, 0.36], tief: [null, '#26282b', 0.3, 0.6], zink: [null, '#a6aaae', 0.9, 0.34], weisswand: [null, '#e8e5dc', 0, 0.6], trommel: [null, '#3a3836', 0.6, 0.62] };
// Drehkörper um x: Punkte [Halbmesser, x]; Normalen zeigen vom Querschnitt nach außen (Umlauf im Uhrzeigersinn von der Außenseite her)
const spin = (pts, n = 72, deg = 32) => crease(new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(-Math.PI / 2), deg);
export function tyre(K, x, y, z, { R, rim, w, blocks = 44, white = 0, grooves = 3, flat = false }) {
  const h = w / 2, sh = Math.min(0.022, w * 0.12), P = [[rim - 0.004, -h * 0.72], [rim + 0.004, -h * 0.8]], side = (s) => { const q = [[rim + 0.012, 0.86], [rim + (R - rim) * 0.3, 0.965], [rim + (R - rim) * 0.52, 1], [rim + (R - rim) * 0.76, 0.985], [R - sh, 0.93], [R - sh * 0.45, 0.88], [R - 0.0025, 0.8]].map(([r, k]) => [r, s * h * k]); return s < 0 ? q : q.reverse(); };
  P.push(...side(-1)); for (let i = 0; i < grooves; i++) { const c = (i + 1) / (grooves + 1) * 1.5 - 0.75, g = 0.0045; P.push([R, h * c - g], [R - 0.007, h * c - g + 0.0012], [R - 0.007, h * c + g - 0.0012], [R, h * c + g]); } P.push(...side(1), [rim + 0.004, h * 0.8], [rim - 0.004, h * 0.72]);
  K.add('gummi', spin(P, 80, 28), [x, y, z]);
  for (let i = 0; i < blocks; i++) for (const s of [-1, 1]) { const a = (i + (s > 0 ? 0.5 : 0)) / blocks * TAU, b = new THREE.BoxGeometry(h * (flat ? 0.2 : 0.24), 0.006, flat ? 0.006 : 0.0085).translate(s * h * (flat ? 0.74 : 0.79), R - (flat ? 0.0025 : 0.0018), 0).rotateX(a); K.add('profil', b, [x, y, z]); }
  for (const s of [-1, 1]) { K.add('gummi', torus(rim + (R - rim) * 0.62, 0.0022, 6, 72).rotateY(Math.PI / 2), [x + s * h * 0.995, y, z]); if (white) K.add('weisswand', spin(s > 0 ? [[rim + 0.016, h * 0.905], [rim + 0.016 + white, h * 0.985]] : [[rim + 0.016 + white, -h * 0.985], [rim + 0.016, -h * 0.905]], 72).translate(s * 0.0022, 0, 0), [x, y, z]); }
}
function disc(K, m, x, y, z, s, r0, r1, holes, hr, at, t = 0.006) {
  const sh = new THREE.Shape(); sh.absarc(0, 0, r1, 0, TAU); if (r0) { const c = new THREE.Path(); c.absarc(0, 0, r0, 0, TAU, true); sh.holes.push(c); } for (let i = 0; i < holes; i++) { const a = i / holes * TAU, c = new THREE.Path(); c.absarc(Math.cos(a) * at, Math.sin(a) * at, hr, 0, TAU, true); sh.holes.push(c); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2, curveSegments: 18 }).translate(0, 0, -t / 2).rotateY(Math.PI / 2); g.deleteAttribute('uv'); K.add(m, g, [x, y, z]); void s;
}
export function steelWheel(K, x, y, z, side, o) {
  const { R, rim, w, dual = 0, dish = 0.03, holes = 8, nuts = 6, cap = 0.05, paint = 'felge', hub = 0.085 } = o, one = (cx, s, face) => {
    tyre(K, cx, y, z, o); const h = w / 2 * 0.8, X = (r, q) => [r, q];
    // Felgenring: Hörner, Tiefbett; innen offen
    const bed = [X(rim + 0.013, -h), X(rim + 0.012, -h + 0.007), X(rim - 0.003, -h + 0.011), X(rim - 0.012, -h * 0.4), X(rim - 0.012, h * 0.4), X(rim - 0.003, h - 0.011), X(rim + 0.012, h - 0.007), X(rim + 0.013, h), X(rim + 0.004, h + 0.002), X(rim - 0.013, h - 0.013), X(rim - 0.02, h * 0.4), X(rim - 0.02, -h * 0.4), X(rim - 0.013, -h + 0.013), X(rim + 0.004, -h - 0.002), X(rim + 0.013, -h)];
    K.add(paint, spin(bed, 72, 30), [cx, y, z]); if (!face) return;
    const f = cx + s * (h - dish), at = (rim - 0.02 + hub) / 2 + 0.012; disc(K, paint, f, y, z, s, hub * 0.55, rim - 0.018, holes, Math.min((rim - hub) * 0.23, at * Math.PI / holes * 0.62), at);
    // Übergang zum Ring, erhabener Lochkreis, Muttern, Nabe
    K.add(paint, torus(rim - 0.02, 0.006, 8, 72).rotateY(Math.PI / 2), [f, y, z]); K.add(paint, cyl(hub, hub * 1.14, 0.014, 48).rotateZ(-s * Math.PI / 2), [f + s * 0.007, y, z]);
    for (let i = 0; i < nuts; i++) { const a = (i + 0.5) / nuts * TAU, r = hub * 0.76, p = [f + s * 0.021, y + Math.sin(a) * r, z + Math.cos(a) * r]; K.add('zink', cyl(0.0095, 0.0105, 0.016, 6).rotateZ(-s * Math.PI / 2), p); K.add('zink', cyl(0.0048, 0.0048, 0.012, 10).rotateZ(-s * Math.PI / 2), [p[0] + s * 0.012, p[1], p[2]]); }
    if (cap) { K.add('chrome', ball(cap, 40).scale(0.5, 1, 1), [f + s * 0.014, y, z]); K.add('chrome', torus(cap * 1.01, 0.003, 8, 48).rotateY(Math.PI / 2), [f + s * 0.0145, y, z]); } else K.add('tief', cyl(hub * 0.42, hub * 0.48, 0.045, 32).rotateZ(-s * Math.PI / 2), [f + s * 0.024, y, z]);
    K.add('tief', cyl(0.004, 0.004, 0.03, 8).rotateX(Math.PI / 2), [f + s * 0.012, y, z + rim - 0.03]);   // Ventil
  };
  if (dual) { const d = w / 2 + 0.022; one(x + side * d, side, true); one(x - side * d, -side, false); } else one(x, side, true);
}
export function drum(K, x, y, z, side, { rim, w, dish = 0.03, dual = 0 }) {
  const f = (dual ? w / 2 + 0.022 : 0) + w / 2 * 0.8 - dish - 0.012, r = rim * 0.72; K.add('trommel', cyl(r, r, 0.075, 48).rotateZ(Math.PI / 2), [x + side * (f - 0.038), y, z]); for (const d of [0.012, 0.03, 0.048]) K.add('trommel', torus(r, 0.004, 6, 48).rotateY(Math.PI / 2), [x + side * (f - d), y, z]); K.add('trommel', cyl(r * 0.55, r * 0.8, 0.05, 32).rotateZ(side * Math.PI / 2), [x + side * (f - 0.1), y, z]);
}
export function replace(env, k, fill) {
  const { groups, W, ground, mid, material } = env, w = W[k], side = w.c[0] > 0 ? 1 : -1, A = new Kit('rad'), H = new Kit('rad'); for (const q of [A, H]) Object.assign(q.mats, WHEEL_MATS);
  const at = { x: w.c[0], y: w.c[1] - ground, z: w.c[2] - mid, side }; fill(A, H, at); const a = A.out({ ground, mid, material }), h = H.out({ ground, mid, material });
  for (const g of a) g.at = k; for (const g of h) g.at = 'hub' + k; const old = [...groups[k], ...(groups['hub' + k] || [])]; groups[k] = a; if (h.length) groups['hub' + k] = h; else delete groups['hub' + k]; env.swap(old, [...a, ...h]);
  w.lo = [9, 9, 9]; w.hi = [-9, -9, -9]; for (const g of a) for (let i = 0; i < 3; i++) { w.lo[i] = Math.min(w.lo[i], g.lo[i]); w.hi[i] = Math.max(w.hi[i], g.hi[i]); } w.c = [0, 1, 2].map((i) => (i ? w.c[i] : (w.lo[i] + w.hi[i]) / 2)); w.w = w.hi[0] - w.lo[0]; w.r = (w.hi[1] - w.lo[1]) / 2; delete w.cam;
}
