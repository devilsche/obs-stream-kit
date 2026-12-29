/* Race – gemeinsame Teile der bewaffneten Straßenkreuzer (Klasse nice): Waffenhalter, Rammbügel, Seitenauspuff. Maße in Autoachsen
 * (+x links, +y oben, +z vorn, Ursprung am Boden zwischen den Achsen, Meter).
 *   finish(K, more?)                 Werkstoffe: gestell (Rohr, dunkel gepulvert), platte, zink, rohrchrom, ruß, dazu alles aus looks()
 *   mount(K, S, { z, up, rot })      Halter für Maschinengewehr und Raketenrohr: Platte auf vier Streben, Füße am Blech gemessen (S.top); gibt die Höhe
 *                                    für specs.js gun zurück (Waffenfuß sinkt 3 cm in seinen Ursprung, die Platte liegt so weit darunter)
 *   bar(K, pts, r, m)                Rohr mit runden Enden; joint(K, at, n, r) Flansch mit Schrauben
 *   sidepipe(K, S, s, o)             Seitenauspuff unter der Tür: o = { z: [vorn, hinten], y, x, r, n: Rohre, shield } mit Haltern am Schweller
 *   tach(K, at, n, r, foot)         Drehzahlmesser mit Chrombecher und Schaltblitz auf dem Armaturenbrett; foot = Punkt auf dem Brett. Blatt: DIALS in dash.js, 2 mm vor at
 *   arch(env, k, R, o)              Radausschnitt nach außen ziehen, bis er rundum Halbmesser R hat; o = { fall: so weit läuft die Verformung aus, x: ab diesem |x|, pick }
 *   setWheel(env, k, R)              Radmitte auf neuen Halbmesser heben, bevor alloy() ein größeres Rad einsetzt */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import { cast } from './race_ao.mjs';
import { bend, smooth } from './race_kit_shape.mjs';
const { V, box, cyl, ball, torus, tube, lerp, crease, TAU } = B;
export function finish(K, more = {}) { return T.looks(K, { gestell: [null, '#16171a', 0.35, 0.42], platte: [null, '#3a3d42', 0.75, 0.42], zink: [null, '#b4b8bc', 0.95, 0.28], rohrchrom: [null, '#cfd2d5', 1, 0.13], russ: [null, '#0a0a0a', 0, 0.95], blitz: [null, '#c8380e', 0, 0.25], ...more }); }
const aim = (n) => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...n).normalize()), place = (at, n) => new THREE.Matrix4().compose(V(...at), aim(n), V(1, 1, 1));
export function bar(K, pts, r, m = 'gestell') { K.add(m, tube(pts, r, Math.max(16, pts.length * 12), 16)); for (const p of [pts[0], pts.at(-1)]) K.add(m, ball(r, 16), p); }
export function rod(K, a, b, r, m = 'gestell') { const A = V(...a), D = V(...b).sub(A), l = D.length(); K.add(m, cyl(r, r, l, 16), 0, new THREE.Matrix4().compose(A.clone().addScaledVector(D, 0.5), aim(D.toArray()), V(1, 1, 1))); }
export function joint(K, at, n, r = 0.05, bolts = 6, m = 'gestell') { const M = place(at, n), put = (mt, g) => K.add(mt, g, 0, M); put(m, cyl(r, r, 0.01, 32)); for (let i = 0; i < bolts; i++) { const a = (i + 0.5) / bolts * TAU; put('zink', cyl(0.0062, 0.0062, 0.018, 6).translate(Math.cos(a) * r * 0.76, 0.004, Math.sin(a) * r * 0.76)); } }
export function mount(K, S, { x = 0, z, up = 0.045, side = -1, edge = 'gestell' }) {
  // Platte: Umriss mit schrägen Ecken, reicht vom Maschinengewehr bis unter das Raketenrohr auf der Beifahrerseite
  const x0 = x + side * 0.475, x1 = x - side * 0.15, z0 = z - 0.31, z1 = z + 0.2, legs = [[x0 - side * 0.035, z0 + 0.05], [x0 - side * 0.035, z1 - 0.05], [x1 + side * 0.035, z0 + 0.05], [x1 + side * 0.035, z1 - 0.05]], h = legs.map(([a, b]) => S.top(a, b)), top = Math.max(...h, S.top(x, z) ?? 0, S.top(x, z0) ?? 0) + up;
  const w = Math.abs(x1 - x0), d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, c = 0.05, s = new THREE.Shape(); [[-w / 2 + c, -d / 2], [w / 2 - c, -d / 2], [w / 2, -d / 2 + c], [w / 2, d / 2 - c], [w / 2 - c, d / 2], [-w / 2 + c, d / 2], [-w / 2, d / 2 - c], [-w / 2, -d / 2 + c]].forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); s.closePath();
  const gap = x + side * 0.165 - cx; for (const q of [-0.13, 0, 0.13]) { const o = new THREE.Path(); o.absarc(gap, q, 0.026, 0, TAU, true); s.holes.push(o); }   // Erleichterungslöcher zwischen beiden Waffen
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 2, curveSegments: 14 }).rotateX(Math.PI / 2); g.deleteAttribute('uv'); K.add('platte', crease(g, 30), [cx, top - 0.0025, cz]);
  for (const b of [z0 + 0.05, z1 - 0.05]) K.add(edge, box(w - 0.03, 0.026, 0.03, 0.005, [6, 4, 4]), [cx, top - 0.024, b]);
  legs.forEach(([a, b], i) => { const y = h[i]; rod(K, [a, y - 0.004, b], [a, top - 0.012, b], 0.014, edge); joint(K, [a, y + 0.003, b], [0, 1, 0.05], 0.034, 5, edge); K.add('zink', cyl(0.0085, 0.0085, 0.014, 6), [a, top + 0.004, b]); });
  const gun = +(top + 0.03).toFixed(3); console.log('Waffenhalter: gun', [x, gun, z]); return gun;
}
export function sidepipe(K, S, s, { z: [z0, z1], y, x, r = 0.045, n = 2, gap = 0.088, shield = true, m = 'rohrchrom', out = 0.035 }) {
  // n Rohre übereinander: vorn im Bogen unter dem Schweller hervor, hinten schräg nach außen abgesägt
  for (let i = 0; i < n; i++) { const yy = y + i * gap * 0, xx = x - i * gap; const P = [[xx - 0.36, yy + 0.045, z0 - 0.1], [xx - 0.24, yy + 0.04, z0 - 0.02], [xx - 0.13, yy + 0.02, z0 + 0.005], [xx - 0.045, yy + 0.004, z0 - 0.03], [xx, yy, z0 - 0.13], [xx, yy, lerp(z0, z1, 0.5)], [xx, yy, z1 + 0.2], [xx + out * 0.4, yy, z1 + 0.08], [xx + out, yy, z1]].map(([a, b, c]) => [s * a, b, c]); const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => V(...p)), false, 'centripetal'), 110, r, 22); K.add(m, g);
    const e = P.at(-1), d = V(...e).sub(V(...P.at(-2))).normalize(), M = new THREE.Matrix4().compose(V(...e), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d), V(1, 1, 1)); K.add(m, torus(r * 0.97, r * 0.09, 10, 36), 0, M); K.add('russ', new THREE.CircleGeometry(r * 0.96, 30), 0, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.004))); }
  // Hitzeschild: gewölbtes Blech mit Langlöchern (dunkle Einlagen), Schellen und Halter bis an den Schweller
  if (shield) { const l = Math.abs(z0 - z1) * 0.52, c = lerp(z0, z1, 0.47), sh = new THREE.CylinderGeometry(r + 0.009, r + 0.009, l, 26, 1, true, 0, Math.PI * 0.95).rotateX(Math.PI / 2), M = new THREE.Matrix4().makeRotationZ(0); void M; const q = sh.clone(), p = q.attributes.position; let mx = 0; for (let i = 0; i < p.count; i++) mx += p.getX(i); K.add(m, two(mx * s > 0 ? q : q.rotateZ(Math.PI)), [s * x, y, c]); const k = Math.round(l / 0.075); for (let i = 0; i < k; i++) for (const a of [-0.35, 0.35]) K.add('russ', box(0.004, 0.012, 0.042, 0.0018, [4, 6, 6]).translate(r + 0.0085, 0, 0).rotateZ(a), [s * x, y, c - l / 2 + (i + 0.5) * l / k], s > 0 ? [0, 0, 0] : [0, Math.PI, 0]); }
  for (const t of [0.14, 0.86]) { const b = lerp(z0, z1, t); for (let i = 0; i < n; i++) K.add('zink', torus(r + 0.004, 0.0055, 8, 36), [s * (x - i * gap), y, b]); const top = Math.min(0.42, y + 0.12); K.add('gestell', box(0.03, top - y - r + 0.03, 0.035, 0.004, [4, 6, 4]), [s * (x - 0.05), (top + y + r - 0.02) / 2, b]); if (n > 1) K.add('gestell', box(gap * (n - 1) + 0.05, 0.014, 0.035, 0.004, [6, 4, 4]), [s * (x - gap * (n - 1) / 2 - 0.02), y + r + 0.006, b]); }
}
export function tach(K, at, n, r, foot) {
  const Z = V(...n).normalize(), X = V(0, 1, 0).cross(Z).normalize(), M = new THREE.Matrix4().makeBasis(X, Z.clone().cross(X), Z).setPosition(...at), put = (m, g, x = 0, y = 0, z = 0) => K.add(m, g, 0, M.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)));
  put('rohrchrom', crease(new THREE.LatheGeometry([[0.0001, -0.075], [r * 0.55, -0.073], [r * 0.9, -0.058], [r * 1.05, -0.03], [r * 1.09, 0.004], [r * 1.06, 0.009], [r * 0.99, 0.004], [r * 0.985, -0.002]].map(([a, b]) => new THREE.Vector2(a, b)), 48).rotateX(Math.PI / 2), 40)); put('glanz', new THREE.CircleGeometry(r * 0.99, 40), 0, 0, -0.001);
  put('gestell', torus(r * 1.055, 0.004, 8, 40), 0, 0, -0.034); const b = V(0, -r * 1.05, -0.034).applyMatrix4(M).toArray(); rod(K, b, foot, 0.009, 'gestell'); K.add('gestell', cyl(0.02, 0.026, 0.012, 24), foot);
  put('gestell', cyl(0.013, 0.013, 0.03, 20).rotateX(Math.PI / 2), 0, r * 1.09 + 0.012, -0.018); put('blitz', ball(0.0115, 16).scale(1, 1, 0.5), 0, r * 1.09 + 0.012, -0.002);
}
// Blech von beiden Seiten sichtbar
const two = (g) => { const a = g.index ? g.toNonIndexed() : g, p = [...a.attributes.position.array], n = p.length / 9, o = [...p]; for (let i = 0; i < n; i++) o.push(...p.slice(i * 9, i * 9 + 3), ...p.slice(i * 9 + 6, i * 9 + 9), ...p.slice(i * 9 + 3, i * 9 + 6)); const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); h.computeVertexNormals(); return h; };
export { two };
export function setWheel(env, k, R) { const w = env.W[k]; w.c[1] = env.ground + R; if (env.wheels[k]) { env.wheels[k].y = R; env.wheels[k].r = R; } }
export function arch(env, k, R, { fall = 0.045, x: x0 = 0.6, pick = (g) => !/undercarriage|glass/.test(g.name), from = 0.2, soft = 6 } = {}) {   // soft: Glättung des Bogens, mehr = der Hub verteilt sich weiter nach vorn und hinten
  const w = env.wheels[k], s = Math.sign(w.x), H = B.skinOf(env, (g) => g.role === 'paint'), N = 180, L = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI; let q = null; for (let r = from; r < R + 0.02 && q === null; r += 0.003) { const t = cast(H, s * 1.4, w.y + Math.sin(a) * r, w.z + Math.cos(a) * r, -s, 1e-6, 1e-6, 0.75); if (t < 0.75) q = r; } L.push(q === null ? 0 : Math.max(0, R - q)); }
  const L0 = [...L], hi = Math.max(...L); for (let q = 0; q < soft; q++) for (let i = 1; i < N; i++) L[i] = (L[i - 1] + 2 * L[i] + L[i + 1]) / 4;
  if (soft > 6) { let f = 1; L0.forEach((d, i) => { if (d > hi * 0.6) f = Math.max(f, d / L[i]); }); for (let i = 0; i <= N; i++) L[i] *= f; }
  const push = (a) => { if (a < 0 || a > Math.PI) return a > Math.PI * 1.25 || a < -Math.PI * 0.25 ? 0 : (a < 0 ? L[0] * (1 + a / (Math.PI * 0.25)) : L[N] * (1 - (a - Math.PI) / (Math.PI * 0.25))); const u = a / Math.PI * N, i = Math.min(N - 1, Math.floor(u)); return lerp(L[i], L[i + 1], u - i); };
  // Punkte zwischen Kante und Auslauf rücken monoton nach: nichts faltet sich, am Auslauf ohne Knick
  bend(env, (x, y, z) => { if (x * s < x0) return null; const dy = y - w.y, dz = z - w.z, r = Math.hypot(dy, dz), out = R + fall; if (r > out || r < 0.05) return null; let a = Math.atan2(dy, dz); if (a < -Math.PI / 2) a += Math.PI * 2; const d = push(a); if (d <= 0) return null; const lip = R - d, k = Math.max(1, Math.min(2.2, (out - lip) / d * 0.9)), e = d * Math.min(1, (out - r) / (out - lip)) ** k * smooth(x0, x0 + 0.12, x * s); return [0, dy / r * e, dz / r * e]; }, pick);
}
// Weißwandring außen auf der Reifenflanke (tyre aus race_kit_wheels), beidseitig sichtbar; r0…r1 als Anteil der Flankenhöhe
export function whitewall(K, x, y, z, s, { R, rim, w }, r0 = 0.22, r1 = 0.5) {
  const h = w / 2, X = (q) => (q < 0.3 ? lerp(0.86, 0.965, (q - 0.06) / 0.24) : lerp(0.965, 1, (q - 0.3) / 0.22)) * h + 0.0015, P = [r0, 0.3, r1].map((q) => new THREE.Vector2(rim + (R - rim) * q, X(q))); K.add('weisswand', two(new THREE.LatheGeometry(P, 80).rotateZ(-s * Math.PI / 2)), [x, y, z]);
}
