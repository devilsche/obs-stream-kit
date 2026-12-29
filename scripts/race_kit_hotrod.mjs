/* Umbau des Ford Hot Rod (cars.json: kit = diese Datei, parts = "hotrod"): Rammbügel aus Rohr am Rahmen, Halter für die Waffe neben dem Motor
 * (vorn auf dem Rahmen, hinten an der Spritzwand), Lenkrad mit der einzelnen Speiche nach unten.
 * Maße in Autoachsen (+x links, +z vorn, Boden 0, z = 0 zwischen den Achsen). */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
const { Kit, V, box, cyl, torus, tube, crease } = B;
export const GUN = [-0.33, 0.985, 0.98];
function hotrod(K, env) {
  Object.assign(K.mats, { stahl: [null, '#4a4e53', 0.75, 0.36], schwarz: [null, '#141518', 0.4, 0.42], platte: [null, '#2b2e32', 0.65, 0.42], schraube: [null, '#b9bdc1', 0.95, 0.24], matt: [null, '#0a0a0b', 0, 0.88] });
  /* Lenkrad um die eigene Achse drehen: eine Speiche zeigt nach unten und gibt die Uhren frei */
  { const c = V(0.326, 1.0255 + env.ground, 0.1315 + env.mid), a = V(0, 0.438, -0.899).normalize(), q = new THREE.Quaternion().setFromAxisAngle(a, Math.PI), p = V(0, 0, 0);
    for (const g of env.body) if (/gum\.00[78]_|chrome\.024_/.test(g.full)) { g.P = Float32Array.from(g.P); g.Q = Float32Array.from(g.Q); for (let i = 0; i < g.P.length; i += 3) { p.fromArray(g.P, i).sub(c).applyQuaternion(q).add(c).toArray(g.P, i); p.fromArray(g.Q, i).applyQuaternion(q).toArray(g.Q, i); } g.lo = [9, 9, 9]; g.hi = [-9, -9, -9]; for (const v of g.I) for (let k = 0; k < 3; k++) { g.lo[k] = Math.min(g.lo[k], g.P[v * 3 + k]); g.hi[k] = Math.max(g.hi[k], g.P[v * 3 + k]); } } }
  const bolt = (x, y, z, r = [0, 0, 0]) => K.add('schraube', cyl(0.0085, 0.0095, 0.012, 6), [x, y, z], r), rohr = (m, pts, r, n = 40) => K.add(m, tube(pts, r, n, 16));
  const stab = (m, a, b, r) => { const d = V(...b).sub(V(...a)), l = d.length(); K.add(m, cyl(r, r, l, 18), V(...a).addScaledVector(d, 0.5).toArray(), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); };

  /* Rammbügel: geschlossener Rohrrahmen vor dem Kühler, zwei Streben je Seite an die Rahmenköpfe */
  const zf = (x) => 2.075 - 0.32 * x * x, X = 0.5, y0 = 0.165, y1 = 0.445, e = 0.06, L = [];
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 4; i++) { const a = (a0 + i / 4) * Math.PI / 2, x = sx * (X - e) + Math.cos(a) * e, y = (sy > 0 ? y1 - e : y0 + e) + Math.sin(a) * e; L.push(V(x, y, zf(x))); if (i === 4 && sy > 0 && sx > 0) for (const u of [0.3, 0.15, 0, -0.15, -0.3]) L.push(V(u, y1, zf(u))); if (i === 4 && sy < 0 && sx < 0) for (const u of [-0.3, -0.15, 0, 0.15, 0.3]) L.push(V(u, y0, zf(u))); }
  K.add('stahl', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L, true, 'centripetal'), 180, 0.027, 18, true));
  for (const x of [-0.19, 0.19]) { stab('stahl', [x, y0, zf(x)], [x, y1, zf(x)], 0.021); for (const y of [y0, y1]) K.add('stahl', torus(0.0275, 0.005, 8, 28).rotateY(Math.PI / 2), [x, y, zf(x)]); }
  // Aufsatz in der Mitte schützt den Grill
  rohr('stahl', [[-0.19, y1, zf(0.19)], [-0.185, 0.56, zf(0.19) - 0.012], [-0.13, 0.625, zf(0.13) - 0.03], [0, 0.635, zf(0) - 0.035], [0.13, 0.625, zf(0.13) - 0.03], [0.185, 0.56, zf(0.19) - 0.012], [0.19, y1, zf(0.19)]], 0.021, 64);
  // Lochblech zwischen den Streben
  { const s = new THREE.Shape(); s.moveTo(-0.18, -0.115); s.lineTo(0.18, -0.115); s.lineTo(0.18, 0.115); s.lineTo(-0.18, 0.115); for (let i = -2; i <= 2; i++) for (const j of [-1, 0, 1]) { const h = new THREE.Path(); h.absarc(i * 0.066, j * 0.067, 0.02, 0, Math.PI * 2, true); s.holes.push(h); } const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 1, curveSegments: 10 }); g.deleteAttribute('uv'); K.add('schwarz', crease(g, 35), [0, (y0 + y1) / 2, zf(0) - 0.006]); }
  for (const s of [1, -1]) { rohr('stahl', [[s * 0.335, y1, zf(0.335)], [s * 0.34, 0.41, 1.9], [s * 0.345, 0.335, 1.7]], 0.02, 24); rohr('stahl', [[s * 0.335, y0, zf(0.335)], [s * 0.34, 0.2, 1.9], [s * 0.345, 0.3, 1.66]], 0.02, 24); K.add('stahl', box(0.075, 0.12, 0.13, 0.006), [s * 0.345, 0.315, 1.68]); for (const [y, z] of [[0.28, 1.65], [0.35, 1.65], [0.28, 1.715], [0.35, 1.715]]) bolt(s * 0.386, y, z, [0, 0, Math.PI / 2]); }

  /* Waffenhalter: gelochte Platte rechts neben dem Kompressor; Winkel an der Spritzwand, vorn zwei Beine auf dem Rahmen */
  { const [, y] = GUN, t = 0.008, O = [[-0.205, 0.55], [-0.205, 1.2], [-0.5, 1.2], [-0.8, 1.13], [-0.8, 0.62], [-0.66, 0.55]], s = new THREE.Shape(O.map(([x, z]) => new THREE.Vector2(x, -z)));
    for (const [x, z] of [[-0.33, 0.69], [-0.5, 0.69], [-0.495, 0.86], [-0.495, 1.03], [-0.24, 0.79]]) { const h = new THREE.Path(); h.absarc(x, -z, 0.03, 0, Math.PI * 2, true); s.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(s, { depth: t - 0.003, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2, curveSegments: 14 }).rotateX(-Math.PI / 2); g.deleteAttribute('uv'); K.add('platte', crease(g, 35), [0, y - t + 0.0015, 0]);
    // Rand als Rohr darunter
    for (let i = 0; i < O.length; i++) { const a = O[i], b = O[(i + 1) % O.length], q = (p) => [p[0] + (p[0] < -0.5 ? 0.012 : -0.012) * 0, y - t - 0.012, p[1]]; stab('stahl', q(a), q(b), 0.014); K.add('stahl', new THREE.SphereGeometry(0.014, 14, 10), q(a)); }
    stab('stahl', [-0.5, y - t - 0.012, 0.55], [-0.5, y - t - 0.012, 1.2], 0.014);
    // Spritzwand: Winkelblech mit Knotenstreben
    K.add('platte', box(0.44, 0.075, 0.008, 0.003), [-0.32, y - 0.055, 0.55]); for (const x of [-0.15, -0.3, -0.48]) bolt(x, y - 0.06, 0.558, [Math.PI / 2, 0, 0]);
    for (const x of [-0.23, -0.5]) stab('stahl', [x, y - 0.24, 0.548], [x, y - t - 0.014, 0.8], 0.011); K.add('platte', box(0.4, 0.05, 0.008, 0.003), [-0.35, y - 0.24, 0.55]);
    // vordere Beine: eines auf den Rahmen, eines schräg nach außen
    const F = [-0.36, 0.37, 1.185]; stab('stahl', F, [-0.4, y - t - 0.012, 1.2], 0.017); stab('stahl', [F[0] - 0.005, F[1] + 0.06, F[2]], [-0.67, y - t - 0.012, 1.16], 0.013); K.add('platte', box(0.09, 0.012, 0.12, 0.004), [F[0], F[1] - 0.002, F[2]]);
    stab('stahl', [-0.52, y - 0.24, 0.548], [-0.76, y - t - 0.014, 0.66], 0.011);
    for (const [x, z] of [[-0.24, 0.82], [-0.42, 0.82], [-0.24, 1.12], [-0.42, 1.12]]) bolt(x, y + 0.004, z); }
}
export function build(name, env) { const K = new Kit(name); hotrod(K, env); return K.out(env); }
