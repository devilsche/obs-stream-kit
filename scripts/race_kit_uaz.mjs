/* Race – PUBG UAZ (UAZ-469, im Spiel mit festem Dach und Fenstern ringsum; das Planenverdeck des Modells fällt weg): der Innenraum des Modells ist kahl und einfarbig. Hier kommen gesteppte Vordersitze,
 * rundes Lenkrad, runde Uhren mit Drehzahlmesser, Gummimatten, Türpappen, Segeltuch und Feuerlöscher dazu; das alte Lenkrad, die
 * eckigen Uhren und das Kennzeichen fallen weg. cars.json: kit = diese Datei, parts = "uaz". */
import { Kit, V, box, cyl, ball, tube, wheel, seat, gauge, torus, raw, lamp } from './race_bus_parts.mjs';
import * as THREE from '../race/vendor/three.module.js';
import { tighten, whip, mirrored, rund, lay, ext } from './race_kit_stollen.mjs';
import { split } from './race_kit_split.mjs';
export const UHR = { n: [0, 0.55, -0.835], v: [0.515, 1.318, 0.495], t: [0.345, 1.318, 0.495] };   // Zifferblätter (DIALS in race/js/dash.js)
const inside = (s, b) => [0, 1, 2].every((k) => s.lo[k] >= b[k] - 0.006 && s.hi[k] <= b[k + 3] + 0.006);
const SX = (y) => 0.861 - 0.158 * (y - 1.3), SZ = (y) => -2.045 + 0.13 * (y - 1.3);   // Lage der Seiten- und der Rückwand über der Gürtellinie
/* Festes Dach: Blechdach mit runder Kante und Regenrinne, Seitenteile hinter den Türen und Rückwand mit eingelassenen Scheiben */
function hardtop(K, env, m) {
  split(K, env, (g) => m(g, 'Windows'), ({ c }) => (c[2] < -1.9 ? false : null));
  split(K, env, (g) => m(g, '(Interior_2|Chrome|Plastic|Blackback|Paint_body|Light|Interior)'), (s) => { const w = s.hi.map((v, k) => v - s.lo[k]); return s.c[2] < -1.05 && s.lo[1] > 1.262 && Math.max(...w) < 0.95 || s.lo[1] > 1.9 && s.lo[2] > 0.3 && w[0] < 0.018 || Math.abs(s.c[0]) < 0.62 && s.lo[1] > 1.3 && s.hi[2] < -1.9 ? false : null; });
  split(K, env, (g) => m(g, 'Blackback'), (s) => (s.hi[1] > 2 && (s.c[2] < -0.75 || s.c[1] > 1.925) ? false : null), [[1, 1.925, [-1, 1.5, -1, 1, 2.2, 0.5]]]);
  // Seitenteil: vorn der schrägen Türkante nach, Fenster als Parallelogramm mit runden Ecken
  const M = lay(V(SX(1.34), 1.34, 0), V(0, 0, -1), V(-0.158, 1, 0).normalize()), q = (pts) => pts.map(([z, y]) => [-z, (y - 1.34) * 1.013]), loch = [[-1.21, 1.465], [-1.86, 1.465], [-1.835, 1.862], [-1.035, 1.862]], L = q(loch), side = rund(q([[-1.108, 1.286], [-1.96, 1.286], [-1.96, 1.955], [-0.822, 1.955], [-1.108, 1.33]]), 0.002); side.holes.push(rund(L, [0.05, 0.06, 0.06, 0.05], THREE.Path));
  const S = ext(side, 0.02).applyMatrix4(M), glas = new THREE.ShapeGeometry(rund(q([[-1.2, 1.455], [-1.87, 1.455], [-1.845, 1.872], [-1.02, 1.872]]), 0.04), 6).translate(0, 0, -0.013).applyMatrix4(M); glas.deleteAttribute('uv');
  const rim = (pts, r, MM, w) => { const p = rund(pts, r).getPoints(6), c = new THREE.CatmullRomCurve3(p.slice(0, -1).map((a) => V(a[0], a[1], 0.001)), true, 'catmullrom', 0.2); return new THREE.TubeGeometry(c, 90, w, 8, true).applyMatrix4(MM); }, dicht = rim(L, [0.05, 0.06, 0.06, 0.05], M, 0.0085);
  K.add('lack', S, [0, 0, 0], [0, 0, 0], 'paint'); K.add('lack', mirrored(S), [0, 0, 0], [0, 0, 0], 'paint'); K.add('scheibe', glas, [0, 0, 0], [0, 0, 0], 'glass'); K.add('scheibe', mirrored(glas), [0, 0, 0], [0, 0, 0], 'glass'); K.add('dichtung', dicht); K.add('dichtung', mirrored(dicht));
  // Rückwand
  const H = lay(V(0, 1.34, SZ(1.34)), V(-1, 0, 0), V(0, 1, 0.13).normalize()), e = (y) => SX(y) - 0.09, back = rund([[-e(1.286), -0.055], [e(1.286), -0.055], [e(1.955), 0.62], [-e(1.955), 0.62]], 0.002), h2 = [[-0.5, 0.15], [0.5, 0.15], [0.47, 0.515], [-0.47, 0.515]]; back.holes.push(rund(h2, 0.06, THREE.Path)); K.add('lack', ext(back, 0.02).applyMatrix4(H), [0, 0, 0], [0, 0, 0], 'paint'); K.add('dichtung', rim(h2, 0.06, H, 0.0085)); { const g = new THREE.ShapeGeometry(rund(h2.map(([a, b]) => [a * 1.02, b + (b > 0.3 ? 0.01 : -0.01)]), 0.05), 6).translate(0, 0, -0.013).applyMatrix4(H); g.deleteAttribute('uv'); K.add('scheibe', g, [0, 0, 0], [0, 0, 0], 'glass'); }
  // runde Ecken zwischen Seite und Rückwand, außen Lack, innen Anstrich
  for (const s of [1, -1]) for (const [d, mat, role] of [[0, 'lack', 'paint'], [0.024, 'innen', 'part']]) { const P = [], N = [], I = [], n = 10, ys = [1.286, 1.62, 1.955]; for (const y of ys) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2, R = 0.092 - d, nx = Math.cos(a), nz = -Math.sin(a), cz = SZ(y) + 0.092; P.push(s * (SX(y) - 0.092 + nx * R), y, cz + nz * R); N.push((d ? -1 : 1) * s * nx, (d ? -1 : 1) * 0.13, (d ? -1 : 1) * nz); } for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; (s > 0) !== !!d ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } K.add(mat, raw(P, I, N), [0, 0, 0], [0, 0, 0], role); }
  // Dach: leicht gewölbt, rundum Kante; Regenrinne
  const z0 = -2.0, z1 = 0.335, mid = (z0 + z1) / 2; K.add('lack', box(1.6, 0.104, z1 - z0 + 0.03, 0.05, [16, 10, 20], (v) => { const t = v.x / 0.79; if (v.y > 0) v.y += 0.022 * (1 - t * t) * (1 - (2 * v.z / (z1 - z0)) ** 4); }), [0, 1.99, mid - 0.01], [0, 0, 0], 'paint'); K.add('innen', box(1.48, 0.008, z1 - z0 - 0.08, 0.003, [8, 4, 10]), [0, 1.934, mid]);
  { const p = rund([[-0.785, z0 + 0.01], [0.785, z0 + 0.01], [0.785, z1 - 0.012], [-0.785, z1 - 0.012]], 0.05).getPoints(5).slice(0, -1).map(([x, z]) => V(x, 1.944, z)); void p; const c = new THREE.CatmullRomCurve3(rund([[-0.785, z0 + 0.01], [0.785, z0 + 0.01], [0.785, z1 - 0.012], [-0.785, z1 - 0.012]], 0.05).getPoints(5).slice(0, -1).map((a) => V(a.x, 1.946, a.y)), true, 'catmullrom', 0.1); K.add('lack', new THREE.TubeGeometry(c, 160, 0.011, 8, true), [0, 0, 0], [0, 0, 0], 'paint'); }
  for (const x of [-0.45, 0.42]) { K.add('schwarzmetall', box(0.05, 0.02, 0.05, 0.006, [4, 4, 4]), [x, 2.046, 0.2]); K.add('schwarzmetall', torus(0.016, 0.005, 8, 20, Math.PI), [x, 2.054, 0.2]); }
}
/* Leiter aus Rohr am Heck: vom Dachrand über die Scheibe bis unter das Reserverad, wie am Original hinter der Rückwand */
function leiter(K) {
  const X = [0.2, 0.62], P = [[1.985, -1.97], [2.005, -2.03], [1.97, -2.085], [1.86, -2.115], [1.5, -2.165], [1.2, -2.2], [1.1, -2.185], [1.06, -2.1]];
  for (const x of X) { K.add('leiter', tube(P.map(([y, z]) => [x, y, z]), 0.0135, 60, 12)); K.add('leiter', box(0.05, 0.05, 0.02, 0.005, [4, 4, 4]), [x, 1.062, -2.088]); }
  for (const [y, z] of [[1.86, -2.115], [1.62, -2.148], [1.38, -2.18], [1.17, -2.2]]) K.add('leiter', tube([[X[0], y, z], [(X[0] + X[1]) / 2, y, z], [X[1], y, z]], 0.0105, 6, 10));
}
/* Front: glattes Blech mit eingeprägtem Feld, darunter ein Trapez aus Drahtgitter mit zwei Zusatzlampen, dunkle Scheinwerfer, kleine Blinker,
 * Suchscheinwerfer vor der A-Säule, Warndreieck auf der Stoßstange, lange Antenne */
function front(K, env, m) {
  const F = (y) => 1.828 + (y - 1) * 0.142, T = [0.1415, 0, 0];
  split(K, env, (g) => m(g, '(Light|Chrome|Interior)'), (s) => { const X = Math.abs(s.c[0]); if (s.lo[2] > 1.7 && m(s.g, 'Light')) return X > 0.55 || s.lo[1] > 0.95 ? false : null; if (s.lo[2] > 1.75 && s.lo[1] > 1.1 && s.hi[1] < 1.2 && X < 0.2) return false; if (m(s.g, 'Interior') && s.lo[2] > 1.7) return s.lo[1] > 0.93 ? 'schwarzmetall' : false; if (m(s.g, 'Chrome') && s.lo[2] > 0.7 && s.hi[1] > 1.9) return false; return null; });
  K.add('lack', box(0.9, 0.255, 0.01, 0.004, [12, 6, 4]), [0, 1.09, F(1.09) + 0.004], T, 'paint'); for (const [w, h, x, y] of [[0.44, 0.007, 0, 1.19], [0.44, 0.007, 0, 1.072], [0.007, 0.118, 0.22, 1.131], [0.007, 0.118, -0.22, 1.131]]) K.add('lack', box(w, h, 0.008, 0.003, [4, 4, 4]), [x, y, F(y) + 0.0095], T, 'paint');
  const y0 = 0.808, y1 = 1.022, hw = (y) => 0.445 - (y - y0) * 0.36, M = new THREE.Matrix4().makeRotationX(T[0]).setPosition(0, y0, F(y0) + 0.0115), flat = (g) => { g.deleteAttribute('uv'); return g.applyMatrix4(M); }, A = [[-hw(y0), 0], [hw(y0), 0], [hw(y1), y1 - y0], [-hw(y1), y1 - y0]]; K.add('tiefe', flat(new THREE.ShapeGeometry(rund(A, 0.02), 5)));
  { const P = [], N = [], I = [], h = y1 - y0; for (let t = -0.7; t < 0.5; t += 0.019) for (const s of [1, -1]) { const pts = [[t, 0], [t + h, h]], lim = (p) => hw(y0 + p[1]) - 0.004, seg = []; for (let i = 0; i <= 12; i++) { const p = [t + h * i / 12, h * i / 12]; if (Math.abs(p[0]) < lim(p)) seg.push(p); } if (seg.length < 2) continue; const [a, b] = [seg[0], seg[seg.length - 1]], k = P.length / 3, w = 0.0017; void pts; for (const [p, d] of [[a, -1], [a, 1], [b, 1], [b, -1]]) { P.push(s * (p[0] - d * w), p[1] + d * w, 0.006); N.push(0, 0, 1); } I.push(...(s < 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2])); } K.add('gitter', raw(P, I, N), 0, M); }
  { const c = new THREE.CatmullRomCurve3(rund(A, 0.03).getPoints(5).slice(0, -1).map((a) => V(a.x, a.y, 0.002)), true, 'catmullrom', 0.1); K.add('lack', new THREE.TubeGeometry(c, 120, 0.008, 8, true).applyMatrix4(M), [0, 0, 0], [0, 0, 0], 'paint'); }
  for (const s of [1, -1]) {
    const z = F(0.93) + 0.034; K.add('schwarzmetall', cyl(0.055, 0.042, 0.05, 36).rotateX(Math.PI / 2), [s * 0.27, 0.93, z - 0.014]); K.add('stahl', torus(0.053, 0.0045, 8, 40), [s * 0.27, 0.93, z + 0.012]); K.add('linse', ball(0.05, 30).scale(1, 1, 0.62), [s * 0.27, 0.93, z + 0.008]);
    const H = [s * 0.5945, 1.0715, 1.893]; K.add('tiefe', cyl(0.1, 0.1, 0.01, 44).rotateX(Math.PI / 2), H); K.add('reflex', ball(0.085, 36).scale(1, 1, 0.16), [H[0], H[1], H[2] + 0.004]); K.add('linse', ball(0.019, 20), [H[0], H[1], H[2] + 0.018]); K.add('scheibe', ball(0.1, 40).scale(1, 1, 0.26), [H[0], H[1], H[2] + 0.008], [0, 0, 0], 'glass'); K.add('schwarzmetall', torus(0.104, 0.0085, 10, 56), [H[0], H[1], H[2] + 0.012]);
    K.add('schwarzmetall', cyl(0.04, 0.046, 0.022, 32).rotateX(Math.PI / 2), [s * 0.655, 0.86, F(0.86) + 0.012]); K.add('blinkrot', ball(0.032, 26).scale(1, 1, 0.75), [s * 0.655, 0.86, F(0.86) + 0.022]);
  }
  // Suchscheinwerfer links vor der Scheibe
  const L = [0.905, 1.395, 0.86]; K.add('schwarzmetall', cyl(0.08, 0.036, 0.11, 40).rotateX(Math.PI / 2), [L[0], L[1], L[2] - 0.055]); K.add('schwarzmetall', ball(0.036, 24).scale(1, 1, 0.7), [L[0], L[1], L[2] - 0.11]); K.add('stahl', torus(0.079, 0.006, 10, 48), L); K.add('reflex', cyl(0.074, 0.074, 0.006, 40).rotateX(Math.PI / 2), [L[0], L[1], L[2] - 0.004]); K.add('linse', ball(0.074, 36).scale(1, 1, 0.3), [L[0], L[1], L[2] - 0.002]);
  K.add('schwarzmetall', tube([[L[0], L[1] - 0.05, L[2] - 0.06], [L[0] - 0.005, L[1] - 0.115, L[2] - 0.07], [L[0] - 0.05, L[1] - 0.13, L[2] - 0.12], [0.81, 1.26, 0.7]], 0.0095, 24, 10)); K.add('schwarzmetall', box(0.05, 0.05, 0.09, 0.01, [4, 4, 4]), [0.815, 1.262, 0.7]);
  // Warnzeichen
  const Q = [0.33, 0.655, 2.027]; K.add('schwarzmetall', cyl(0.082, 0.082, 0.008, 48).rotateX(Math.PI / 2), Q); K.add('weiss', torus(0.075, 0.0032, 6, 56), [Q[0], Q[1], Q[2] + 0.005]); for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; K.add('weiss', box(0.084, 0.006, 0.004, 0.0015, [4, 4, 4]), [Q[0] + Math.sin(a) * 0.024, Q[1] - 0.006 - Math.cos(a) * 0.024, Q[2] + 0.0055], [0, 0, a]); }
  whip(K, [[-0.775, 1.335, 0.77], [-0.785, 1.72, 0.66], [-0.8, 2.1, 0.53], [-0.82, 2.46, 0.38]], 0.0034);
}
function uaz(K, env) {
  Object.assign(K.mats, {
    blech: ['plastic', '#6e7563'], innen: ['plastic', '#7f8571'], tuer: ['leather', '#5b4a35'], sitz: ['leather', '#7b4b2c'], keder: ['leather', '#2c1d14'], schwarzmetall: [null, '#1b1c1c', 0.4, 0.5], reflex: [null, '#2c2f31', 0.85, 0.3], linse: [null, '#aeb4b4', 0.5, 0.18], blinkrot: [null, '#5e2a18', 0, 0.4], antenne: [null, '#3a3b3a', 0.6, 0.5], gitter: [null, '#26261f', 0.3, 0.6], tiefe: [null, '#080808', 0, 0.95], scheibe: [null, '#0b1012', 0.1, 0.05], weiss: [null, '#d8d6cc', 0, 0.6], dichtung: [null, '#141414', 0, 0.85], matte: ['plastic', '#1d1e1f'], bakelit: [null, '#111113', 0, 0.36], stahl: [null, '#9a9d9f', 0.9, 0.42],
    stossstange: [null, '#1d1f1e', 0.55, 0.36], leiter: [null, '#33382a', 0.3, 0.6], lack: [null, '#ffffff', 0.3, 0.4], rot: [null, '#a31d16', 0.1, 0.36], holz: ['wood', '#7a5a38'], leder: ['leather', '#8a6a45'], schwarz: ['plastic', '#1a1b1c'], seat: ['leather', '#8a5532'], seat2: ['leather', '#3a2416'], seatbox: ['plastic', '#4c5145']
  });
  const m = (g, x) => new RegExp('\\|' + x + '$').test(g.full), old = (s) => inside(s, [0.2, 1.13, 0.18, 0.66, 1.54, 0.56]) && s.t > 9 || s.lo[1] > 1.76 && inside({ lo: [Math.min(Math.abs(s.lo[0]), Math.abs(s.hi[0])), s.lo[1], s.lo[2]], hi: [Math.max(Math.abs(s.lo[0]), Math.abs(s.hi[0])), s.hi[1], s.hi[2]] }, [0.2, 1.76, 0.29, 0.66, 1.95, 0.4]);
  split(K, env, (g) => m(g, 'Interior_4') || m(g, 'Number'), () => false);
  split(K, env, (g) => m(g, 'Blackback'), (s) => (old(s) || inside(s, [0.18, 1.16, 0.41, 0.32, 1.32, 0.56]) || inside(s, [-0.17, 1.2, 0.41, 0.16, 1.3, 0.52]) ? false : null));
  split(K, env, (g) => m(g, 'Interior_2'), (s) => (inside(s, [0.59, 1.2, 0.44, 0.68, 1.29, 0.52]) ? false : inside(s, [-0.87, 0.6, -2.1, 0.87, 0.69, -1.6]) ? 'lack|paint' : null));
  split(K, env, (g) => m(g, 'Interior_3'), ({ c }) => (c[2] > -0.45 ? false : 'sitz'));
  split(K, env, (g) => m(g, 'Paint_body\\.001'), ({ c, n }) => (n[0] * Math.sign(c[0]) > 0.45 && Math.abs(c[0]) > 0.76 || c[1] > 1.36 && c[2] > 0.3 && n[2] > 0.25 ? 'lack|paint' : c[2] > 0.2 && c[1] > 1.12 && c[1] < 1.42 ? 'blech' : c[1] < 0.8 && n[1] > 0.7 ? 'matte' : 'innen'));
  split(K, env, (g) => m(g, 'Paint_body'), ({ c, n }) => { const ax = Math.abs(c[0]), out = n[0] * Math.sign(c[0]); return ax > 0.74 && out < -0.4 && c[1] > 0.62 && c[1] < 1.45 && c[2] > -1.3 && c[2] < 0.7 ? (c[1] < 1.16 && c[1] > 0.72 ? 'tuer' : 'innen') : c[2] < -1.2 && n[2] > 0.6 && ax < 0.8 && c[1] > 0.7 && c[1] < 1.35 || c[2] > 0.3 && c[2] < 0.95 && c[1] > 0.6 && c[1] < 1.2 && ax < 0.93 && (n[2] < -0.2 || out < -0.2) ? 'innen' : null; }, [[1, 1.16, [-0.96, 0.6, -1.3, 0.96, 1.5, 0.7]], [1, 0.72, [-0.96, 0.5, -1.3, 0.96, 1.5, 0.7]]]);
  split(K, env, (g) => m(g, 'Roof'), () => false);
  hardtop(K, env, m);
  // Stoßstange: schmales gerundetes Profil statt des klobigen Kastens, die Enden ziehen sich nach hinten; die Halter des Modells bleiben
  split(K, env, (g) => m(g, 'Pain_bump'), (s) => (s.hi[0] - s.lo[0] > 1.7 && s.lo[2] > 1.7 ? false : null)); const bend = (x) => 0.2 * Math.max(0, (Math.abs(x) - 0.5) / 0.42) ** 2.2;
  K.add('stossstange', box(1.84, 0.118, 0.05, 0.018, [40, 8, 6], (v) => { v.z -= bend(v.x); v.y -= 0.012 * (Math.abs(v.x) / 0.92) ** 4; }), [0, 0.668, 1.998]); K.add('stossstange', box(1.78, 0.03, 0.06, 0.012, [40, 4, 4], (v) => { v.z -= bend(v.x); }), [0, 0.737, 1.972]);
  for (const s of [1, -1]) K.add('stossstange', box(0.07, 0.09, 0.2, 0.01, [4, 4, 4]), [s * 0.37, 0.672, 1.885]);
  leiter(K);
  front(K, env, m);
  tighten(env);
  // Lenkrad: Kranz wie im Modell, eine Speiche nach unten; Säule bleibt
  wheel(K, [0.43, 1.337, 0.308], [0, 0.519, -0.855], 0.203, { rim: 'bakelit', spokes: [[0.28, 0.024], [Math.PI - 0.28, 0.024], [Math.PI / 2, 0.026]], hub: 0.04, horn: 'black', metal: 'bakelit', drop: 0.04 });
  const ax = (t, dx = 0, dy = 0) => [0.43 + dx, 1.337 - 0.519 * t + dy, 0.308 + 0.855 * t], neig = [-Math.PI / 2 + Math.atan2(0.519, 0.855) + Math.PI, 0, 0];
  K.add('schwarz', cyl(0.03, 0.034, 0.2, 40), ax(0.15), neig); K.add('stahl', cyl(0.019, 0.019, 0.5, 28), ax(0.33), neig); K.add('stahl', torus(0.0345, 0.003, 8, 40), ax(0.235), [Math.atan2(0.519, 0.855), 0, 0]);
  K.add('stahl', tube([ax(0.09, 0.025), ax(0.085, 0.07, 0.004), ax(0.075, 0.105, 0.012)], 0.0042, 20, 10)); K.add('bakelit', ball(0.0085, 18), ax(0.075, 0.107, 0.012));
  K.add('schwarz', tube([[0, 1.8, 0.305], [0, 1.86, 0.312], [0, 1.925, 0.312]], 0.0085, 14, 12));   // längerer Stiel: der Innenspiegel hängt tiefer (cars.json: move)
  // Sonnenblenden, hochgeklappt unter dem Verdeck
  for (const s of [1, -1]) { K.add('leder', box(0.38, 0.016, 0.12, 0.007, [8, 4, 8]), [s * 0.42, 1.895, 0.27], [0.1, 0, 0]); K.add('stahl', cyl(0.004, 0.004, 0.42, 12), [s * 0.42, 1.89, 0.335], [0, 0, Math.PI / 2]); }
  // Uhren: Tacho und Drehzahlmesser links und rechts der Säule, vier kleine daneben auf einer Platte
  for (const p of [UHR.v, UHR.t]) gauge(K, p, UHR.n, 0.05, 'stahl', 0.04);
  for (const x of [0.119, 0.039, -0.041, -0.121]) gauge(K, [x, 1.262, 0.4565], UHR.n, 0.0275, 'stahl', 0.03);
  // Sitze vorn: gesteppt, Rohrgestell sichtbar
  for (const s of [1, -1]) { seat(K, s * 0.46, 0.54, 0.985, -0.32, { deep: 0.5, back: 0.5, lean: 14, thick: 0.14, ribs: 7 }); for (const d of [1, -1]) K.add('schwarz', tube([[s * 0.46 + d * 0.25, 0.86, 0.14], [s * 0.46 + d * 0.255, 0.84, -0.3], [s * 0.46 + d * 0.255, 0.95, -0.39], [s * 0.46 + d * 0.245, 1.3, -0.485]], 0.011, 30, 10)); }
  // Schalthebelknäufe, Feuerlöscher am Beifahrerfußraum, Verbandtasche hinten, Haltegurt
  for (const s of [1, -1]) for (const [z, y] of [[-0.1, 0.858], [0.13, 0.892]]) { for (const x of [0.328, 0.596]) K.add('schwarz', box(0.046, 0.062, 0.05, 0.005, [4, 4, 4]), [s * x, 0.712, z]); K.add('schwarz', box(0.31, y - 0.806, 0.035, 0.005, [4, 4, 4]), [s * 0.462, (y + 0.806) / 2, z]); }   // Sitzschienen: Füße auf dem Boden, Quertraversen unter dem Sitz
  const F = [-0.72, 0.9, 0.36]; K.add('stahl', box(0.054, 0.15, 0.046, 0.005, [4, 4, 4]), [F[0] - 0.066, F[1] - 0.03, F[2]]); K.add('rot', cyl(0.045, 0.045, 0.24, 32), F); K.add('rot', ball(0.045, 24), [F[0], F[1] + 0.12, F[2]]); K.add('schwarz', cyl(0.013, 0.013, 0.05, 16), [F[0], F[1] + 0.18, F[2]]); K.add('schwarz', box(0.018, 0.014, 0.1, 0.004, [4, 4, 4]), [F[0], F[1] + 0.21, F[2] - 0.03], [0.25, 0, 0]); K.add('schwarz', tube([[F[0], F[1] + 0.18, F[2] + 0.01], [F[0] + 0.05, F[1] + 0.14, F[2]], [F[0] + 0.055, F[1], F[2]], [F[0] + 0.05, F[1] - 0.08, F[2]]], 0.007, 24, 8)); for (const y of [-0.06, 0.07]) K.add('stahl', torus(0.0465, 0.0035, 8, 40), [F[0], F[1] + y, F[2]], [Math.PI / 2, 0, 0]);
  // Riffeln der Gummimatten vorn
  for (const s of [1, -1]) { K.add('matte', box(0.4, 0.012, 0.44, 0.006, [6, 4, 6]), [s * 0.46, 0.7, 0.4]); for (let i = 0; i < 12; i++) K.add('matte', box(0.012, 0.007, 0.4, 0.003, [4, 4, 4]), [s * 0.46 + (i - 5.5) * 0.031, 0.708, 0.4]); }
  // Drehknöpfe und Kippschalter unter den kleinen Uhren
  for (let i = 0; i < 4; i++) K.add('bakelit', cyl(0.011, 0.013, 0.02, 24), [0.119 - i * 0.08, 1.205, 0.427], [-Math.PI / 6 - Math.PI / 2, 0, 0]);
}
const KITS = { uaz };
export function build(name, env) { const K = new Kit(name); KITS[name](K, env); return K.out(env); }
