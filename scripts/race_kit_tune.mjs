/* Race – Tuningteile für Bausätze: Tiefbettfelgen, Verbreiterungen, Lippen, Schweller, Flügel, Diffusor, Hauben-Einlässe, dunkle Scheinwerfer.
 * Maße in Autoachsen: +x links, +y oben, +z vorn, Ursprung am Boden zwischen den Achsen, Meter.
 *   looks(K)                         Werkstoffe: lack (Rolle paint!), carbon, glanz, matt, gitter, linse, rauch, led, titan
 *   sonde(env, wahl?)                Taster für das Blech: .side(y, z, s) = |x| der Seite, .front(x, y) / .rear(x, y) = z, .top(x, z) = y (null = daneben)
 *   alloy(env, k, o)                 Rad k ersetzen: o = { R, rim, w, dish: Tiefbett außen, spokes, twin: Doppelspeichen, wide: Speichenbreite, bow: Wölbung,
 *                                    face, lip, bolt: [Werkstoff…], colors: { face, lip }, bolts: Schrauben im Bett, cal: Sattelfarbe, x: Lage der Radmitte }
 *   trail(K, m, path, prof, o)       Profil [[nach außen, hoch], …] (geschlossen, reihum) an einem Weg [[x, z], …] entlang; prof darf Funktion von t (0..1) sein;
 *                                    außen = rechts der Laufrichtung; o = { role, deg, up: Höhe entlang t, caps }
 *   nose(S, o)                       Weg an Front oder Heck: o = { y, x: halbe Breite, n, end: +1 vorn / −1 hinten, back: so weit um die Ecke, off }
 *   flare(K, m, env, S, k, o)        Kotflügelverbreiterung: o = { r: Innenkante über dem Reifen, h: Höhe des Bogens, out: |x| der Kante, a: [vorn, hinten] Grad unter
 *                                    der Achse, bolts, role }
 *   wing(K, o)                       Heckflügel: { w, at: [y, z], chord, t, ang, ends: [hoch, tief], feet: [[x, y, z], …], m, gurney }
 *                                    y der Füße immer mit sonde().top(x, z) messen, nie schätzen, sonst schwebt der Flügel (scripts/check_race_attach.mjs)
 *   diffuser(K, o)                   { w, y: [unten, oben], z: [vorn, hinten], fins, m }
 *   drape(K, m, S, P, nu, nv, off, o) Fläche P(u, v) → [x, z] von oben (o.dir = 'top') bzw. [y, z] von der Seite auf das Blech legen, off Meter darüber
 *   vent(K, S, o)                    Hauben-Einlass: { x, z, w, l, rot, slats, taper }
 *   louvres / naca / dome / pins     gepresste Lamellen, NACA-Öffnung, Hutze oder Powerdome, Haubenhalter – jede Haube soll anders aussehen
 *   eye(K, at, n, R, o)              dunkler Rundscheinwerfer mit Lichtring; pipe(K, from, to, r) Endrohr; cage(K, pts, r) Rohre
 *   plate(K, S, at, w, h, end)       Kennzeichenschild ohne Marke */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import { cast } from './race_ao.mjs';
import { replace, tyre } from './race_kit_wheels.mjs';
const { V, box, cyl, ball, torus, tube, lerp, raw, crease, skinOf, TAU } = B;
export { replace };
const COL = {
  lack: [null, '#ffffff', 0.3, 0.4], carbon: [null, '#2b2d32', 0.3, 0.34], glanz: [null, '#0b0b0d', 0.25, 0.16], matt: [null, '#0a0a0b', 0, 0.88], gitter: [null, '#1a1b1d', 0.5, 0.5], linse: [null, '#6d757c', 0.4, 0.08], rauch: [null, '#15171b', 0.6, 0.2],
  led: [null, '#f3f8ff', 0, 0.2], titan: [null, '#8d8a86', 0.95, 0.24], naht: [null, '#060606', 0, 0.9], schrift: [null, '#d8d9d4', 0.1, 0.5]
};
export function looks(K, more = {}) { Object.assign(K.mats, COL, more); return K; }

export function sonde(env, pick = (g) => g.role === 'paint') {
  const H = skinOf(env, pick), e = 1e-6, hit = (o, d, far) => { const t = cast(H, ...o, ...d, far); return t < far ? t : null; };
  return {
    H, side: (y, z, s = 1) => { const t = hit([s * 1.6, y, z], [-s, e, e], 1.6); return t === null ? null : 1.6 - t; },
    front: (x, y) => { const t = hit([x, y, 4], [e, e, -1], 4); return t === null ? null : 4 - t; }, rear: (x, y) => { const t = hit([x, y, -4], [e, e, 1], 4); return t === null ? null : -4 + t; },
    top: (x, z) => { const t = hit([x, 3, z], [e, -1, e], 3); return t === null ? null : 3 - t; }
  };
}

/* ---------- Räder ---------- */
const spin = (pts, n = 80, deg = 30) => crease(new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(-Math.PI / 2), deg);
export function alloy(env, k, o) {
  const { R, rim, w, cone = 0, dish = 0.06, spokes = 5, twin = 0, wide = 0.05, bow = 0.012, bolts = 0, cal = '#b3201a', hub = 0.062, colors = {}, x: X } = o;
  if (X) { const q = env.W[k]; q.c[0] = Math.sign(q.c[0]) * X; }
  replace(env, k, (T, H, { x, y, z, side: s }) => {
    Object.assign(T.mats, { front: [null, colors.face || '#101113', colors.metal ?? 0.45, colors.rough ?? 0.3], bett: [null, colors.lip || '#101113', colors.lipMetal ?? 0.6, colors.lipRough ?? 0.2], innen: [null, '#0c0c0d', 0.3, 0.6], schraube: [null, colors.bolt || '#b9bdc1', 0.95, 0.25], kappe: [null, colors.cap || '#1c1d20', 0.4, 0.3] });
    Object.assign(H.mats, { scheibe: [null, '#8d9094', 0.92, 0.34], sattel: [null, cal, 0.3, 0.38], topf: [null, '#2b2c2e', 0.6, 0.5] });
    tyre(T, x, y, z, { R, rim, w, blocks: 56, grooves: 4 });
    const h = w / 2 * 0.86, f = h - dish, r = rim - 0.012, put = (m, g) => T.add(m, s > 0 ? g : g.rotateY(Math.PI), [x, y, z]);
    // Außenbett bis zur Speichenebene, dahinter dunkles Innenbett; Horn mit runder Kante
    put('bett', spin([[r - 0.008, f - 0.02], [r - 0.004, f + 0.004], [r + 0.001, lerp(f, h, 0.55)], [r + 0.004, h - 0.012], [rim + 0.008, h - 0.006], [rim + 0.0125, h - 0.0005], [rim + 0.0125, h + 0.002], [rim + 0.008, h + 0.003], [rim - 0.001, h - 0.002]].reverse().map(([a, b]) => [a, b])));
    put('innen', spin([[r - 0.006, -h], [r - 0.006, f - 0.018]].reverse())); put('innen', spin([[rim + 0.012, -h - 0.001], [r - 0.006, -h]].reverse()));
    if (bolts) for (let i = 0; i < bolts; i++) { const a = (i + 0.5) / bolts * TAU, q = r - 0.012; put('schraube', cyl(0.0042, 0.0048, 0.009, 6).rotateZ(-Math.PI / 2).translate(f + 0.008, Math.sin(a) * q, Math.cos(a) * q)); }
    if (bolts) put('front', spin([[r - 0.001, f + 0.004], [r - 0.022, f + 0.004], [r - 0.026, f - 0.004]]));
    // Speichen: Querschnitt mit Fasen, von der Nabe nach außen breiter, Vorderseite gewölbt
    const ray = (a0, side) => { const n = 9, P = [], I = []; for (let i = 0; i <= n; i++) { const t = i / n, q = lerp(hub * 0.72, r - 0.004, t), b = wide * (twin ? 0.42 : 1) * lerp(0.92, 1.12, t * t) / 2, d = lerp(0.034, 0.02, t), xf = f + 0.004 - bow * 4 * t * (1 - t) - (1 - t) * cone, c = b * 0.62, mid = side * wide * lerp(0.28, 0.46, t); for (const [u, v] of [[-b, -d], [-b, -0.007], [-c, 0], [c, 0], [b, -0.007], [b, -d]]) { const L = u + mid; P.push(xf + v, Math.sin(a0) * q + Math.cos(a0) * L, Math.cos(a0) * q - Math.sin(a0) * L); } } for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const a = i * 6 + j, b = i * 6 + (j + 1) % 6; I.push(a, b, a + 6, b, b + 6, a + 6); } return crease(raw(P, I), 24); };
    for (let i = 0; i < spokes; i++) for (const d of twin ? [-1, 1] : [0]) put('front', ray(i / spokes * TAU + Math.PI / 2, d));
    const fc = f - cone; put('front', spin([[hub * 1.08, fc - 0.03], [hub * 1.05, fc + 0.002], [hub * 0.96, fc + 0.008], [0.034, fc + 0.009], [0.031, fc + 0.004], [0.0001, fc + 0.004]], 48)); put('kappe', spin([[0.03, fc], [0.0295, fc + 0.012], [0.024, fc + 0.016], [0.0001, fc + 0.017]], 32));
    for (let i = 0; i < 5; i++) { const a = (i + 0.5) / 5 * TAU, q = hub * 0.76; put('schraube', cyl(0.0068, 0.0078, 0.016, 6).rotateZ(-Math.PI / 2).translate(fc + 0.012, Math.sin(a) * q, Math.cos(a) * q)); }
    put('innen', cyl(0.0035, 0.0035, 0.03, 8).rotateX(Math.PI / 2).translate(f + 0.004, 0, r - 0.02));
    // Bremse: Scheibe mit Topf und Sattel, steht fest
    const dr = Math.min(0.178, rim - 0.04), dx = Math.min(f - 0.05 - cone, h * 0.4), hp = (m, g) => H.add(m, s > 0 ? g : g.rotateY(Math.PI), [x, y, z]); hp('scheibe', spin([[dr, -0.013], [dr, 0.013], [dr * 0.58, 0.013], [dr * 0.58, -0.013], [dr, -0.013]].map(([a, b]) => [a, b + dx]).reverse(), 72)); hp('topf', cyl(dr * 0.58, dr * 0.58, 0.04, 40).rotateZ(Math.PI / 2).translate(dx + 0.002, 0, 0));
    const g = new THREE.Shape(); g.absarc(0, 0, dr + 0.014, -0.36, 0.36); g.absarc(0, 0, dr * 0.74, 0.36, -0.36, true); const c = new THREE.ExtrudeGeometry(g, { depth: 0.07, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -0.035).rotateY(Math.PI / 2); c.deleteAttribute('uv'); H.add('sattel', c.rotateX(z > 0 ? Math.PI : 0).rotateX(z > 0 ? 0.3 : -0.3), [x + s * dx, y, z]);
  });
}

/* ---------- Profile an einem Weg ---------- */
export function trail(K, m, path, prof, { role = 'part', deg = 32, caps = true } = {}) {
  const n = path.length, P = [], I = []; let w = 0; for (let i = 0; i < n; i++) { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, q = typeof prof === 'function' ? prof(i / (n - 1), path[i]) : prof; w = q.length; for (const [o, y] of q) P.push(path[i][0] + dz / l * o, y, path[i][1] - dx / l * o); }
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < w; j++) { const a = i * w + j, b = i * w + (j + 1) % w; I.push(a, a + w, b, b, a + w, b + w); }
  if (caps) for (const e of [0, n - 1]) { const c = P.length / 3, q = [0, 0, 0]; for (let j = 0; j < w; j++) for (let k = 0; k < 3; k++) q[k] += P[(e * w + j) * 3 + k] / w; P.push(...q); for (let j = 0; j < w; j++) { const a = e * w + j, b = e * w + (j + 1) % w; e ? I.push(a, c, b) : I.push(a, b, c); } }
  let vol = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]].map((v) => V(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])); vol += a.dot(b.cross(c)); } if (vol < 0) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; K.add(m, crease(raw(P, I), deg), undefined, undefined, role);
}
export function nose(S, { y, x, n = 40, end = 1, back = 0, off = 0 }) {
  const f = end > 0 ? S.front : S.rear, L = []; let last = null; for (let i = 0; i <= n; i++) { const u = x * Math.sin(i / n * Math.PI / 2); let z = f(u, y); if (z === null || (last !== null && Math.abs(z - last) > 0.12)) { if (last === null) continue; break; } last = z; L.push([u, z]); }
  // glätten, dann spiegeln
  for (let q = 0; q < 6; q++) for (let i = 1; i + 1 < L.length; i++) L[i] = [L[i][0], (L[i - 1][1] + 2 * L[i][1] + L[i + 1][1]) / 4]; const [xe, ze] = L[L.length - 1]; for (let i = 1; back && i <= 6; i++) L.push([xe + 0.004 * i, ze - end * back * i / 6]);
  const all = [...L.slice(1).reverse(), ...L.map(([a, b]) => [-a, b])].map(([a, b]) => [a, b + end * off]); return end > 0 ? all : all.reverse();
}

/* ---------- Verbreiterung ---------- */
export function flare(K, m, env, S, k, { r = 0.03, h = 0.09, out, a = [8, 8], bolts = 0, role = 'part', n = 44, edge = 0.012, bulge = 0.5, back = true }) {
  const w = env.wheels[k], s = Math.sign(w.x), r0 = w.r + r, D = Math.PI / 180, a0 = -a[0] * D, a1 = Math.PI + a[1] * D, rows = 9, P = [], I = [], X = []; let last = null;
  const at = (q, t) => [w.y + Math.sin(t) * q, w.z + Math.cos(t) * q];
  for (let i = 0; i <= n; i++) { const t = lerp(a0, a1, i / n); let x = null; for (let q = r0 + h; q > r0 - 0.01 && x === null; q -= 0.012) x = S.side(...at(q, t), s); X.push(x); }
  for (let i = 0; i <= n; i++) if (X[i] === null) X[i] = X.slice(0, i).reverse().find((v) => v !== null) ?? X.slice(i).find((v) => v !== null) ?? out - 0.05; void last;
  for (let q = 0; q < 4; q++) for (let i = 1; i < n; i++) X[i] = (X[i - 1] + 2 * X[i] + X[i + 1]) / 4;
  for (let i = 0; i <= n; i++) {
    const t = lerp(a0, a1, i / n), e = Math.min(1, Math.min(i, n - i) / n * 7), k2 = e * e * (3 - 2 * e), hh = h * (0.55 + 0.45 * k2), xo = Math.max(X[i] + 0.012, lerp(X[i] + 0.02, out, 0.35 + 0.65 * k2));
    for (let j = 0; j < rows; j++) { const u = j / (rows - 1), q = r0 + hh * (1 - u), b = Math.sin(u * Math.PI / 2), g = lerp(u, b, bulge), base = S.side(...at(q, t), s) ?? X[i], x = Math.max(lerp(j ? Math.min(base, X[i] + 0.01) : base - 0.004, xo, g), j ? base * (1 - u) + xo * u - 0.02 : 0); const [y, z] = at(q, t); P.push(s * x, y, z); }
    for (const [dq, dx] of [[-edge * 0.5, -edge * 0.3], [-edge * 0.6, -edge * 1.4], [0.004, -0.06]]) { const [y, z] = at(r0 + dq, t); P.push(s * (xo + dx), y, z); }
  }
  const c = rows + 3; for (let i = 0; i < n; i++) for (let j = 0; j + 1 < c; j++) { const p = i * c + j, q = p + c; s > 0 ? I.push(p, p + 1, q, p + 1, q + 1, q) : I.push(p, q, p + 1, p + 1, q, q + 1); }
  // Enden schließen
  for (const e of [0, n]) for (let j = 1; j + 1 < c; j++) { const o = e * c, f = (e === 0) === (s > 0); f ? I.push(o, o + j + 1, o + j) : I.push(o, o + j, o + j + 1); }
  let g = raw(P, I); const N = g.attributes.normal, q = (n >> 1) * c + 3; if (N.getX(q) * s < 0 && N.getY(q) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g = raw(P, I); } K.add(m, crease(g, 42), undefined, undefined, role);
  // Innenseite, 5 mm dahinter: Lack ist einseitig, ohne sie sieht man am Reifen vorbei durch den Kotflügel hindurch
  if (back) { const B = [], Q = []; for (let i = 0; i <= n; i++) for (let j = 0; j < rows; j++) { const o = (i * c + j) * 3, y = P[o + 1] - w.y, z = P[o + 2] - w.z, d = Math.hypot(y, z), k = (d - 0.003) / d; B.push(P[o] - s * 0.005, w.y + y * k, w.z + z * k); }
    for (let i = 0; i < n; i++) for (let j = 0; j + 1 < rows; j++) { const p = i * rows + j, q = p + rows; s > 0 ? Q.push(p, q, p + 1, p + 1, q, q + 1) : Q.push(p, p + 1, q, p + 1, q + 1, q); }
    K.add('well', crease(raw(B, Q), 60)); }
  for (let i = 0; i < bolts; i++) { const t = lerp(a0, a1, (i + 0.5) / bolts), [y, z] = at(r0 + h * 0.86, t), x = S.side(y, z, s) ?? null; if (x !== null) K.add('titan', cyl(0.006, 0.007, 0.012, 10).rotateZ(Math.PI / 2), [s * (x + 0.012), y, z]); }
}

/* ---------- Flügel, Diffusor, Einlässe ---------- */
const plaque = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -TAU / 4, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, TAU / 4); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, TAU / 4, TAU / 2); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, TAU / 2, TAU * 0.75); return s; };
const foil = (c, t) => { const U = [], n = 12; for (let i = 0; i <= n; i++) { const u = (1 - Math.cos(i / n * Math.PI)) / 2; U.push([u, 5 * t * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4)]); } return [...U.map(([u, y]) => [u * c, -y * 1.25 * c - 0.18 * c * u * (1 - u)]), ...U.slice(1, -1).reverse().map(([u, y]) => [u * c, y * 0.7 * c - 0.18 * c * u * (1 - u)])]; };
export function wing(K, { w, at: [y, z], chord = 0.24, t = 0.1, ang = 10, ends = null, feet = [], m = 'carbon', gurney = 0.012, sweep = 0, drop = 0, role = 'part' }) {
  const q = foil(chord, t), A = ang * Math.PI / 180, N = 32, P = [], I = [], k = q.length, pos = (x) => { const u = Math.abs(x) / (w / 2); return [y - drop * u * u, z + sweep * u * u]; }; for (let i = 0; i <= N; i++) { const x = lerp(-w / 2, w / 2, i / N), [y0, z0] = pos(x); for (const [a, b] of q) P.push(x, y0 + b * Math.cos(A) + a * Math.sin(A), z0 - a * Math.cos(A) + b * Math.sin(A)); }
  for (let i = 0; i < N; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + (j + 1) % k; I.push(a, b, a + k, b, b + k, a + k); } for (const e of [0, N]) for (let j = 1; j + 1 < k; j++) { const o = e * k; e ? I.push(o, o + j, o + j + 1) : I.push(o, o + j + 1, o + j); }
  let vol = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]].map((v) => V(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])); vol += a.dot(b.cross(c)); } if (vol < 0) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; K.add(m, crease(raw(P, I), 40), undefined, undefined, role);
  if (gurney && (drop || sweep)) { // Abrisskante folgt dem gebogenen Flügel
    const G = [], J = [], c = [Math.sin(A) * chord, -Math.cos(A) * chord]; for (let i = 0; i <= N; i++) { const x = lerp(-w / 2, w / 2, i / N), [y0, z0] = pos(x); for (const [a, b] of [[-0.004, 0.004], [0.001, 0.004], [0.001, gurney], [-0.004, gurney]]) G.push(x, y0 + c[0] - 0.004 + b, z0 + c[1] - a); }
    for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; J.push(a, a + 4, b, b, a + 4, b + 4); } for (const [o, e] of [[0, 0], [N * 4, 1]]) J.push(...(e ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2]));
    let sum = 0; for (let i = 0; i < J.length; i += 3) { const [a, b, d] = [J[i], J[i + 1], J[i + 2]].map((v) => V(G[v * 3], G[v * 3 + 1], G[v * 3 + 2])); sum += a.dot(b.cross(d)); } if (sum < 0) for (let i = 0; i < J.length; i += 3) [J[i], J[i + 1]] = [J[i + 1], J[i]]; K.add(m, crease(raw(G, J), 30), undefined, undefined, role);
  } else if (gurney) K.add(m, box(w, gurney, 0.005, 0.002, [4, 4, 4]), [0, y - drop * 0.3 + Math.sin(A) * chord + gurney * 0.4, z - Math.cos(A) * chord], [-A, 0, 0]);
  if (ends) for (const s of [1, -1]) { const [y0, z0] = pos(w / 2), h = ends[0] + ends[1], c = chord * 1.12, g = plaque(c, h, 0.03); const e = new THREE.ExtrudeGeometry(g, { depth: 0.006, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -0.003).rotateY(Math.PI / 2); e.deleteAttribute('uv'); K.add(m, e, [s * (w / 2 + 0.004), y0 + (ends[0] - ends[1]) / 2 + Math.sin(A) * chord / 2, z0 - Math.cos(A) * chord / 2]); }
  // Füße: flache Stützen von unten bis in das Profil
  for (const [x, fy, fz] of feet) { const [y0, z0] = pos(x), T = [y0 + Math.sin(A) * chord * 0.45, z0 - Math.cos(A) * chord * 0.45], l = 0.07; const P2 = [], J = []; for (const [yy, zz, b] of [[fy, fz, l], [lerp(fy, T[0], 0.55), lerp(fz, T[1], 0.45), l * 0.72], [T[0], T[1], l * 0.8]]) for (const [a, d] of [[-0.005, -b / 2], [0.005, -b / 2], [0.005, b / 2], [-0.005, b / 2]]) P2.push(x + a, yy, zz + d); for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; J.push(a, a + 4, b, b, a + 4, b + 4); } K.add(m, crease(raw(P2, J), 30)); K.add(m, box(0.045, 0.008, 0.1, 0.003, [4, 4, 4]), [x, fy + 0.003, fz]); }
}
export function diffuser(K, o) { // gebaut wird erst bei K.out: dann sind alle Endrohre bekannt und bekommen eine Aussparung
  spaet(K); K.late.push(() => diffusor(K, o));
}
// Arbeiten, die erst bei K.out laufen: Diffusor, danach Ausschnitte für die Endrohre in allen Anbauteilen und im Blech
function spaet(K) { if (K.late) return; K.late = []; const out = K.out; K.out = function (env, ...a) { for (const f of this.late.splice(0)) f(); if (this.rohre?.length) ausschnitt(this, env); return out.call(this, env, ...a); }; }
/* Endrohre bekommen in Stoßfänger, Schürze und Blech einen Ausschnitt mit 20 mm Luft (benachbarte Rohre teilen sich einen ovalen) und eine dunkle Laibung. */
function ausschnitt(K, env) {
  const G = []; for (const p of [...K.rohre].sort((p, q) => p.b[0] - q.b[0])) { if (p.b[2] > 0 || p.r < 0.03) continue; const l = G[G.length - 1]; if (l && p.b[0] - l.b[0] < l.r + p.r + 0.05 && Math.abs(p.b[1] - l.b[1]) < 0.03) { l.b = p.b; l.r = Math.max(l.r, p.r); l.R = l.r + 0.02; } else G.push({ x0: p.b[0], a: p.a, b: p.b, r: p.r, R: p.r + 0.02 }); }
  for (const o of G) {
    const x0 = o.x0, x1 = o.b[0], za = o.a[2], zb = o.b[2] - 0.06, Y = (z) => lerp(o.a[1], o.b[1], Math.min(1, Math.max(0, (z - za) / (o.b[2] - za)))), R = o.R, rim = [], N = 72, f = (p) => (p[2] > za || p[2] < zb ? 1 : Math.hypot(p[0] - Math.min(x1, Math.max(x0, p[0])), p[1] - Y(p[2])) - R);
    const near = (t) => { for (const [k, lo, hi] of [[0, x0 - R, x1 + R], [1, Math.min(o.a[1], o.b[1]) - R, Math.max(o.a[1], o.b[1]) + R], [2, zb, za]]) if (Math.max(t[0][k], t[1][k], t[2][k]) < lo || Math.min(t[0][k], t[1][k], t[2][k]) > hi) return false; return true; }, mix = (a, b, u) => a.map((v, k) => v + (b[k] - v) * u);
    const cut = (t, O, d = 0) => { if (!near(t)) return void O.push(t); const e = [0, 1, 2].map((k) => Math.hypot(...[0, 1, 2].map((j) => t[k][j] - t[(k + 1) % 3][j]))), m = e.indexOf(Math.max(...e)); if (e[m] > 0.014 && d < 16) { const a = t[m], b = t[(m + 1) % 3], c = t[(m + 2) % 3], h = mix(a, b, 0.5); cut([a, h, c], O, d + 1); cut([h, b, c], O, d + 1); return; }
      const s = t.map(f), n = s.filter((v) => v > 0).length; if (n === 3) return void O.push(t); if (!n) return; const i = s.findIndex((v) => v > 0 === (n === 1)), a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], A = s[i], x = mix(a, b, A / (A - s[(i + 1) % 3])), y = mix(a, c, A / (A - s[(i + 2) % 3])); if (Math.abs(f(x)) < 0.004) rim.push(x); if (Math.abs(f(y)) < 0.004) rim.push(y); if (n === 1) O.push([a, x, y]); else O.push([x, b, c], [x, c, y]); };
    const run = (cnt, idx, get) => { let hit = false; const keep = [], neu = []; for (let i = 0; i < idx.length; i += 3) { const v = [idx[i], idx[i + 1], idx[i + 2]], t = v.map(get); if (!near(t)) { keep.push(...v); continue; } hit = true; cut(t, neu); } return hit ? [keep, neu] : null; };
    for (const [k, list] of K.parts) { if (/^(titan|naht)\|/.test(k)) continue; list.forEach((g, at) => { const p = g.attributes.position, n = g.attributes.normal, I = g.index ? g.index.array : Array.from({ length: p.count }, (_, i) => i), r = run(p.count, I, (i) => [p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)]); if (!r) return; const P = [...p.array], Q = [...n.array], J = r[0]; for (const t3 of r[1]) for (const v of t3) { J.push(P.length / 3); P.push(v[0], v[1], v[2]); Q.push(v[3], v[4], v[5]); } const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); h.setIndex(J); list[at] = h; }); }
    for (const g of env.body) { if (g.inn || /glass|mirror/.test(g.role)) continue; const U = g.U, r = run(0, g.I, (i) => [g.P[i * 3], g.P[i * 3 + 1] - env.ground, g.P[i * 3 + 2] - env.mid, g.Q[i * 3], g.Q[i * 3 + 1], g.Q[i * 3 + 2], U[i * 2], U[i * 2 + 1]]); if (!r) continue; const P = [...g.P], Q = [...g.Q], W = [...U], J = r[0]; for (const t3 of r[1]) for (const v of t3) { J.push(P.length / 3); P.push(v[0], v[1] + env.ground, v[2] + env.mid); Q.push(v[3], v[4], v[5]); W.push(v[6], v[7]); } g.P = Float32Array.from(P); g.Q = Float32Array.from(Q); g.U = Float32Array.from(W); g.I = Uint32Array.from(J); }
    // Laibung: vom hintersten Punkt der Schnittkante 9 cm nach vorn, je Winkel um das Oval
    const mx = (x0 + x1) / 2, bin = new Array(N).fill(null); for (const p of rim) { const w = Math.atan2(p[1] - Y(p[2]), (p[0] - mx) * (R / (R + (x1 - x0) / 2))), i = ((Math.round(w / TAU * N) % N) + N) % N; if (bin[i] === null || p[2] < bin[i]) bin[i] = p[2]; } for (let i = 0; i < N; i++) if (bin[i] === null) { const l = bin[(i + N - 1) % N], q = bin[(i + 1) % N]; if (l !== null && q !== null) bin[i] = (l + q) / 2; }
    const P = [], Q = [], I = [], at = (i, z) => { const w = (i % N) / N * TAU, c = Math.cos(w), s = Math.sin(w), ax = (R + (x1 - x0) / 2), h = Math.abs(c * ax / R) < 1e-6 ? 1 : 1, tx = c * ax * h, sx = Math.sign(tx) * Math.min(Math.abs(tx), (x1 - x0) / 2); const rx = tx - sx, ry = s * R, l = Math.hypot(rx, ry) || 1, q = [mx + sx + rx / l * R, Y(z) + ry / l * R]; P.push(q[0], q[1], z); Q.push(-rx / l, -ry / l, 0); return P.length / 3 - 1; };
    for (let i = 0; i < N; i++) { const a = bin[i], b = bin[(i + 1) % N]; if (a === null || b === null || Math.abs(a - b) > 0.05) continue; const q = [at(i, a + 0.001), at(i + 1, b + 0.001), at(i + 1, b + 0.09), at(i, a + 0.09)]; I.push(q[0], q[1], q[2], q[0], q[2], q[3], q[0], q[2], q[1], q[0], q[3], q[2]); }
    if (I.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(I); K.add('matt', g); }
  }
}
function diffusor(K, { w, y: [y0, y1], z: [z0, z1], fins = 5, m = 'carbon', side = 0.0 }) {
  const n = 24, P = (u) => { const t = u * u; return [lerp(y0, y1, t), lerp(z0, z1, u)]; }, prof = [], gap = 0.02, H = 0.012; for (let i = 0; i <= n; i++) prof.push(P(i / n));
  const near = (K.rohre || []).filter(({ a, b }) => Math.abs(a[0]) < w / 2 + 0.05 && Math.min(a[2], b[2]) < z0 && Math.max(a[2], b[2]) > z1), xs = new Set([-w / 2, w / 2]); for (const { b, r } of near) for (const k of [-1, 1]) { const x = b[0] + k * (r + gap); if (Math.abs(x) < w / 2) xs.add(x); } const X = [...xs].sort((p, q) => p - q), at = (p, z) => lerp(p.a[1], p.b[1], Math.min(1, Math.max(0, (z - p.a[2]) / (p.b[2] - p.a[2]))));
  const open = (x, y, z) => near.some((p) => Math.abs(x - p.b[0]) < p.r + gap - 1e-4 && z < p.a[2] + 0.02 && y + H > at(p, z) - p.r - gap && y < at(p, z) + p.r + gap);
  const on = (i, k) => i >= 0 && i < n && k >= 0 && k < X.length - 1 && !open((X[k] + X[k + 1]) / 2, prof[i + 1][0], prof[i + 1][1]), A = [], I = [], pt = (i, k, d) => { const [y, z] = prof[i]; A.push(X[k] * (1 + side * (z - z0)), y + d, z); return A.length / 3 - 1; }, quad = (a, b, c, d) => { const q = [pt(...a), pt(...b), pt(...c), pt(...d)]; I.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
  for (let i = 0; i < n; i++) for (let k = 0; k < X.length - 1; k++) { if (!on(i, k)) continue; quad([i, k, 0], [i + 1, k, 0], [i + 1, k + 1, 0], [i, k + 1, 0]); quad([i, k, H], [i, k + 1, H], [i + 1, k + 1, H], [i + 1, k, H]);
    if (!on(i, k - 1)) quad([i, k, 0], [i, k, H], [i + 1, k, H], [i + 1, k, 0]); if (!on(i, k + 1)) quad([i, k + 1, 0], [i + 1, k + 1, 0], [i + 1, k + 1, H], [i, k + 1, H]); if (!on(i + 1, k)) quad([i + 1, k, 0], [i + 1, k, H], [i + 1, k + 1, H], [i + 1, k + 1, 0]); if (!on(i - 1, k)) quad([i, k, 0], [i, k + 1, 0], [i, k + 1, H], [i, k, H]); }
  K.add(m, crease(raw(A, I), 40));
  for (let i = 0; i < fins; i++) { const x = fins > 1 ? lerp(-w / 2 + 0.01, w / 2 - 0.01, i / (fins - 1)) : 0, s = new THREE.Shape(); if (near.some((p) => Math.abs(x - p.b[0]) < p.r + gap && open(p.b[0], prof[n][0], z1))) continue; s.moveTo(-z0, y0 - 0.002); prof.forEach(([y, z]) => s.lineTo(-z, y + 0.004)); s.lineTo(-z1 + 0.006, y0 + (y1 - y0) * 0.25); s.lineTo(-lerp(z0, z1, 0.8), y0 - 0.012); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1 }).translate(0, 0, -0.003).rotateY(Math.PI / 2); g.deleteAttribute('uv'); K.add(m, g, [x, 0, 0]); }
}
export function drape(K, m, S, P, nu, nv, off = 0.004, { dir = 'top', side = 1, role = m === 'lack' ? 'paint' : 'part', deg = 40 } = {}) {
  const p = [], I = []; let last = 0; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [a, b] = P(i / nu, j / nv), o = typeof off === 'function' ? off(i / nu, j / nv) : off, h = (dir === 'top' ? S.top(a, b) : S.side(a, b, side)) ?? last; last = h; dir === 'top' ? p.push(a, h + o, b) : p.push(side * (h + o), a, b); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  let g = raw(p, I); const c = (nv >> 1) * (nu + 1) + (nu >> 1), N = g.attributes.normal; if ((dir === 'top' ? N.getY(c) : N.getX(c) * side) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g = raw(p, I); } K.add(m, crease(g, deg), undefined, undefined, role);
}
export function vent(K, S, { x, z, w, l, rot = 0, slats = 4, taper = 0.7, frame = 'carbon', bed = 'matt', blade = frame }) {
  const c = Math.cos(rot), s = Math.sin(rot), Q = (u, v) => { const b = (u - 0.5) * w * lerp(1, taper, v), a = (0.5 - v) * l; return [x + b * c + a * s, z + a * c - b * s]; }; drape(K, bed, S, Q, 14, 20, 0.0035);
  const inn = (u, v, d) => Q(0.5 + (u - 0.5) * (1 - d * 2), 0.5 + (v - 0.5) * (1 - d * 1.3)); for (const [a, b] of [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]]) drape(K, frame, S, (u, v) => { const p = lerp(a[0], b[0], u), q = lerp(a[1], b[1], u); return v < 0.5 ? inn(p, q, v * 0.02) : inn(p, q, 0.01 + (v - 0.5) * 0.2); }, 24, 6, (u, v) => 0.003 + 0.012 * Math.sin(v * Math.PI) ** 0.6);
  for (let i = 0; i < slats; i++) { const v0 = 0.12 + i / slats * 0.78; drape(K, blade, S, (u, v) => inn(0.06 + u * 0.88, v0 + v * 0.62 / slats, 0.02), 14, 4, (u, v) => 0.004 + v * v * 0.024); }
}
const weich = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// gepresste Lamellen in Wagenfarbe: hinten offen, an den Enden zugedrückt; z = [vorn, hinten], n = Zahl
export function louvres(K, S, { x, z: [z0, z1], w, n = 7, h = 0.013, m = 'lack', rot = 0 }) {
  const d = (z0 - z1) / n, P = (i) => (u, v) => { const b = (u - 0.5) * w, z = z0 - d * (i + v); return [x + b, z - b * rot]; };
  for (let i = 0; i < n; i++) { const Q = P(i), k = (u) => weich(0, 0.14, Math.min(u, 1 - u)); drape(K, m, S, (u, v) => Q(u, v * 0.7), 28, 6, (u, v) => -0.0015 + (0.003 + h * v * v) * k(u), { deg: 50 }); drape(K, 'naht', S, (u, v) => Q(0.05 + u * 0.9, 0.7 + v * 0.02), 24, 2, (u, v) => 0.0005 + (h - 0.002) * (1 - v) * k(u)); drape(K, 'matt', S, (u, v) => Q(0.06 + u * 0.88, 0.71 + v * 0.1), 20, 2, 0.0018); }
}
// NACA-Öffnung: vorn spitz, hinten breit mit Lippe; z = Mitte, w/l = Breite und Länge
export function naca(K, S, { x, z, w, l, rot = 0, m = 'lack' }) {
  const c = Math.cos(rot), s = Math.sin(rot), hw = (v) => w * (0.09 + 0.41 * weich(0.05, 1, v)), Q = (b, v) => { const a = (0.5 - v) * l; return [x + b * c + a * s, z + a * c - b * s]; };
  drape(K, 'matt', S, (u, v) => Q((u * 2 - 1) * hw(v), v), 16, 26, 0.0025); for (const q of [1, -1]) drape(K, m, S, (u, v) => Q(q * (hw(v) + (u - 0.5) * 0.016), v), 5, 30, (u) => -0.001 + 0.008 * Math.sin(u * Math.PI));
  drape(K, m, S, (u, v) => Q((u * 2 - 1) * (w * 0.5 + 0.008), 0.93 + v * 0.17), 20, 8, (u, v) => -0.001 + 0.019 * Math.sin(Math.min(1, v * 1.05) * Math.PI) ** 0.7 * weich(0, 0.1, Math.min(u, 1 - u)));
}
/* Buckel in Wagenfarbe. z = [vorn, hinten], w = [Breite vorn, hinten], h = Höhe; offen = 'vorn' (Hutze), 'hinten' (Auslass vor der Scheibe) oder nichts (geschlossener Powerdome) */
export function dome(K, S, { x = 0, z: [z0, z1], w: [w0, w1], h, offen = '', m = 'lack', roof = 0.3 }) {
  const P = (u, v) => [x + (u - 0.5) * lerp(w0, w1, v), lerp(z0, z1, v)], q = (u) => weich(0, roof, Math.min(u, 1 - u)), len = (v) => (offen === 'vorn' ? 1 - weich(0.15, 1, v) : offen === 'hinten' ? weich(0, 0.8, v) : weich(0, 0.35, v) * (1 - weich(0.6, 1, v)));
  drape(K, m, S, P, 40, 30, (u, v) => -0.002 + (h + 0.002) * q(u) * len(v), { deg: 50 }); if (!offen) return; const e = offen === 'vorn' ? 0 : 1, y = (u, k) => 0.001 + (h - 0.003) * q(u) * k, L = [], I = [], n = 32, dz = offen === 'vorn' ? -0.012 : 0.012;
  for (const k of [0, 1]) for (let i = 0; i <= n; i++) { const [a, b] = P(i / n, e); L.push(a, (S.top(a, b) ?? 0) + y(i / n, k), b + dz); } for (let i = 0; i < n; i++) I.push(...(offen === 'vorn' ? [i, i + 1, i + n + 1, i + 1, i + n + 2, i + n + 1] : [i, i + n + 1, i + 1, i + 1, i + n + 1, i + n + 2])); K.add('matt', raw(L, I));
  const R = Array.from({ length: n + 1 }, (_, i) => { const [a, b] = P(i / n, e); return [a, (S.top(a, b) ?? 0) + y(i / n, 1), b]; }).filter((_, i) => i > 1 && i < n - 1); K.add(m, tube(R, 0.0045, 60, 10), undefined, undefined, m === 'lack' ? 'paint' : 'part');
}
// Haubenhalter: Teller mit Stift
export function pins(K, S, list) { for (const [x, z] of list) for (const s of [1, -1]) { const y = S.top(s * x, z); if (y === null) continue; K.add('titan', cyl(0.018, 0.02, 0.005, 28), [s * x, y + 0.002, z], [0.12, 0, 0]); K.add('glanz', cyl(0.0055, 0.0055, 0.016, 14), [s * x, y + 0.008, z], [0.12, 0, 0]); } }
export function eye(K, at, n, R, { ring = 'glanz', bowl = 'rauch', deep = 0.05, glass = 0.22, led = true } = {}) {
  const M = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...n).normalize()), V(1, 1, 1)), put = (m, g, z = 0, role) => K.add(m, g, 0, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, z)), role);
  const cup = new THREE.LatheGeometry([[0.0001, -deep], [R * 0.5, -deep * 0.9], [R * 0.86, -deep * 0.5], [R, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 44).rotateX(Math.PI / 2), p = cup.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setZ(i, -p.getZ(i)); const I = [...cup.index.array], g = raw([...p.array], I), k = 44 * 1 + 1; void k; let sum = 0; for (let i = 0; i < p.count; i++) sum += g.attributes.normal.getZ(i); if (sum < 0) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; put(bowl, crease(raw([...p.array], I), 50));
  put(ring, torus(R + 0.005, 0.0085, 12, 56)); if (led) { put('led', torus(R * 0.8, 0.0042, 8, 48), -deep * 0.3); for (const y of [0.36, -0.36]) { put('glanz', cyl(R * 0.33, R * 0.36, 0.02, 28).rotateX(Math.PI / 2), -deep * 0.6); put('linse', ball(R * 0.26, 24).scale(1, 1, 0.5).translate(0, y * R, 0), -deep * 0.42); } put('glanz', box(R * 1.5, 0.006, 0.012, 0.002, [4, 4, 4]), -deep * 0.3); }
  put('lens', new THREE.SphereGeometry(R, 40, 12, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, glass), 0.001, 'clear');
}
export function pipe(K, a, b, r, m = 'titan') { spaet(K); (K.rohre ??= []).push({ a, b, r }); const A = V(...a), D = V(...b).sub(A), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), D.clone().normalize()), l = D.length(), M = new THREE.Matrix4().compose(A, q, V(1, 1, 1)), pr = [[r * 0.9, 0], [r * 0.94, l * 0.4], [r, l * 0.75], [r * 1.03, l - 0.004], [r * 1.02, l], [r * 0.92, l], [r * 0.88, l * 0.7], [r * 0.86, l * 0.2]]; const g = crease(new THREE.LatheGeometry(pr.map(([x, y]) => new THREE.Vector2(x, y)), 40).rotateX(Math.PI / 2), 30); K.add(m, g, 0, M); K.add('naht', cyl(r * 0.88, r * 0.88, 0.004, 32).rotateX(Math.PI / 2), 0, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, l * 0.25))); }
export function cage(K, list, r = 0.019, m = 'glanz') { for (const p of list) K.add(m, tube(p, r, Math.max(8, p.length * 8), 12)); }
export function plate(K, at, w, h, rx = 0) { const s = Math.sign(at[2]); K.add('glanz', box(w, h, 0.012, 0.005, [6, 6, 4]), at, [rx, 0, 0]); K.add('schrift', box(w - 0.024, 0.004, 0.002, 0.0008, [4, 4, 4]), [at[0], at[1] - h * 0.32, at[2] + s * 0.007], [rx, 0, 0]); }
