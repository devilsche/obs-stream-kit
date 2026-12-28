/* Race – PUBG BRDM-2: das Modell ist innen eine leere Wanne. Hier entsteht der Fahrerraum nach dem Vorbild: heller Innenanstrich,
 * Gummiboden, zwei Sitze mit Kunstleder, Lenkrad auf langer Säule, Uhrentafel unter den Frontscheiben, Schalterreihe, Funkgerät,
 * Hebel, Pedale, Leitungen, Kopfpolster, Munitionskisten; außen Spiegelgläser und Lampengläser.
 * cars.json: kit = diese Datei, parts = "brdm". */
import { Kit, V, box, cyl, ball, tube, torus, sweep, wheel, seat, gauge, mirror, raw } from './race_bus_parts.mjs';
import { twinned } from './race_kit_split.mjs';
import * as THREE from '../race/vendor/three.module.js';
export const N = [0, 0.407, -0.913], X = 0.3;   // Blickrichtung der Uhrentafel (DIALS in race/js/dash.js), Mitte des Fahrerplatzes
const tafel = (x, y, d = 0) => [x, y + N[1] * d, 2.153 + (y - 1.345) * 0.446 + N[2] * d];   // Punkt auf der Tafel, d vor dem Blech
function brdm(K, env) {
  Object.assign(K.mats, {
    innen: ['plastic', '#eceddc'], wanne: ['plastic', '#b7bea4'], kasten: ['plastic', '#8f9880'], matte: ['plastic', '#2f3132'], tafel: ['plastic', '#a3ac92'], bakelit: [null, '#111113', 0, 0.36], stahl: [null, '#9a9d9f', 0.9, 0.42], schwarz: ['plastic', '#1a1b1c'],
    seat: ['leather', '#8f7650'], seat2: ['leather', '#2a2219'], seatbox: ['plastic', '#4a5247'], polster: ['leather', '#5b4128'], rot: [null, '#a31d16', 0.1, 0.36], gelb: [null, '#d9a21b', 0.1, 0.4], kupfer: [null, '#9a6a3c', 0.85, 0.4], oliv: ['plastic', '#5a6144'], holz: ['wood', '#8a6a42'], glas: [null, '#e8edf0', 0.1, 0.08], licht: [null, '#b0140e', 0, 0.2], blink: [null, '#e08a1e', 0, 0.2]
  });
  twinned(env, (g) => /deco_shade$/.test(g.full), [0.7, 1.55, 2.0, 1.1, 2.02, 2.13]);   // das Modell hat nur links einen Spiegel
  // Innenhaut: die Wanne gewendet, 7 mm nach innen; Boden, Radkästen und Wände je eigener Werkstoff
  for (const g of env.body) if (/body_shade$/.test(g.full)) { const out = {}; for (let i = 0; i < g.I.length; i += 3) {
    const t = [g.I[i], g.I[i + 2], g.I[i + 1]], c = [0, 1, 2].map((k) => t.reduce((a, v) => a + g.P[v * 3 + k], 0) / 3 - [0, env.ground, env.mid][k]), q = [0, 1, 2].map((k) => -t.reduce((a, v) => a + g.Q[v * 3 + k], 0) / 3), ax = Math.abs(c[0]); if (c[2] < -2.6 || c[2] > 3.1) continue;
    const m = q[1] > 0.75 && c[1] < 0.8 ? 'matte' : c[1] < 1.3 && ax < 1.13 && (c[1] < 0.95 || Math.abs(q[0]) < 0.9 || ax < 0.7) ? (q[1] > 0.6 ? 'kasten' : 'wanne') : 'innen', o = (out[m] ??= [[], []]);
    for (const v of t) { const n = [0, 1, 2].map((k) => -g.Q[v * 3 + k]); o[0].push(g.P[v * 3] + n[0] * 0.007, g.P[v * 3 + 1] - env.ground + n[1] * 0.007, g.P[v * 3 + 2] - env.mid + n[2] * 0.007); o[1].push(...n); } }
    for (const m in out) K.add(m, raw(out[m][0], out[m][0].map((_, i) => i).slice(0, out[m][0].length / 3), out[m][1])); }
  // Uhrentafel über die ganze Breite, darunter der Kabelkanal
  K.add('tafel', sweep([[1.33, 2.36], [1.33, 2.16], [1.345, 2.153], [1.585, 2.26], [1.6, 2.272], [1.6, 2.29]], -0.66, 0.66, 24)); K.add('schwarz', box(1.32, 0.016, 0.02, 0.006, [12, 4, 4]), [0, 1.6, 2.268]);
  for (const x of [-0.64, -0.24, 0.03, 0.57, 0.64]) for (const y of [1.365, 1.57]) K.add('stahl', cyl(0.006, 0.006, 0.005, 12), tafel(x, y, 0.002), [Math.PI / 2 - Math.atan2(N[1], -N[2]), 0, 0]);
  for (const x of [X + 0.095, X - 0.095]) gauge(K, tafel(x, 1.5, 0.012), N, 0.056, 'stahl', 0.04);
  for (let i = 0; i < 4; i++) gauge(K, tafel(0.095 - i * 0.072, 1.515, 0.01), N, 0.027, 'stahl', 0.03);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...N));   // Achse aus der Tafel heraus
  for (let i = 0; i < 6; i++) { const x = 0.11 - i * 0.047; K.add('stahl', cyl(0.009, 0.01, 0.006, 20), tafel(x, 1.425, 0.003), q); K.add('stahl', cyl(0.0032, 0.0042, 0.026, 12), tafel(x, 1.425 + (i % 3 ? 0.006 : -0.006), 0.015), q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), i % 3 ? -0.4 : 0.4))); }
  for (const [x, m] of [[0.48, 'rot'], [0.525, 'gelb']]) { K.add('stahl', cyl(0.0125, 0.0125, 0.006, 24), tafel(x, 1.4, 0.003), q); K.add(m, ball(0.0095, 18), tafel(x, 1.4, 0.006)); }
  // Lenkrad: Kranz aus Bakelit, eine Speiche nach unten, lange Säule zum Lenkgetriebe
  const A = [0, 0.519, -0.855], C = [X, 1.385, 1.985], ab = (t, dx = 0, dy = 0) => [C[0] + dx, C[1] - A[1] * t + dy, C[2] - A[2] * t], lage = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...A));
  wheel(K, C, A, 0.19, { rim: 'bakelit', spokes: [[0.25, 0.024], [Math.PI - 0.25, 0.024], [Math.PI / 2, 0.026]], hub: 0.038, horn: 'black', metal: 'bakelit', drop: 0.04 });
  K.add('oliv', cyl(0.028, 0.032, 0.16, 36), ab(0.13), lage); K.add('stahl', cyl(0.018, 0.018, 0.62, 24), ab(0.42), lage); K.add('stahl', torus(0.032, 0.003, 8, 40), ab(0.19), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...A)));
  // Sitze: Fahrer und Kommandant auf Rohrgestell
  for (const s of [1, -1]) { seat(K, s * X, 0.46, 1.1, 1.4, { deep: 0.46, back: 0.5, lean: 12, thick: 0.13, ribs: 6 }); for (const d of [1, -1]) { K.add('schwarz', tube([[s * X + d * 0.13, 0.8, 1.72], [s * X + d * 0.15, 0.95, 1.7], [s * X + d * 0.17, 0.955, 1.43], [s * X + d * 0.215, 1.1, 1.35], [s * X + d * 0.205, 1.45, 1.28]], 0.012, 36, 10)); K.add('schwarz', tube([[s * X + d * 0.13, 0.8, 1.42], [s * X + d * 0.17, 0.955, 1.42]], 0.012, 8, 10)); } }
  // Mitteltunnel mit Schalthebel, Verteilergetriebe- und Seilwindenhebel; Pedale
  K.add('kasten', box(0.13, 0.3, 0.9, 0.03, [8, 8, 8]), [0, 0.93, 1.75]);
  for (const [x, z, h, m, lean] of [[0.01, 1.98, 0.36, 'bakelit', -0.05], [0.04, 1.8, 0.24, 'rot', 0.03], [-0.035, 1.8, 0.24, 'gelb', 0.03]]) { K.add('schwarz', cyl(0.018, 0.034, 0.05, 24), [x, 1.1, z]); K.add('stahl', tube([[x, 1.08, z], [x, 1.08 + h * 0.6, z + lean * 0.4], [x + 0.01, 1.08 + h, z + lean]], 0.0075, 20, 10)); K.add(m, ball(0.02, 20), [x + 0.01, 1.08 + h, z + lean]); }
  for (const [x, w] of [[0.41, 0.07], [0.3, 0.08], [0.18, 0.055]]) { K.add('matte', box(w, 0.09, 0.014, 0.005, [6, 6, 4]), [x, 1.0, 2.36], [-0.5, 0, 0]); K.add('stahl', tube([[x, 0.99, 2.37], [x, 0.93, 2.44], [x, 0.86, 2.46]], 0.009, 14, 10)); }
  // Funkgerät und Ablage vor dem Kommandanten
  const F = [-0.42, 1.24, 2.2]; K.add('oliv', box(0.36, 0.15, 0.2, 0.012, [8, 6, 6]), F); K.add('stahl', box(0.33, 0.12, 0.006, 0.003, [6, 6, 4]), [F[0], F[1], F[2] - 0.101]); for (const [x, y, r] of [[-0.12, 0.02, 0.022], [0.12, 0.02, 0.022], [-0.12, -0.036, 0.011], [-0.085, -0.036, 0.011], [0.085, -0.036, 0.011], [0.12, -0.036, 0.011]]) K.add('bakelit', cyl(r * 0.86, r, 0.022, 28), [F[0] + x, F[1] + y, F[2] - 0.113], [Math.PI / 2, 0, 0]);
  K.add('schwarz', tube([[-0.27, 1.2, 2.08], [-0.24, 1.08, 2.02], [-0.2, 1.1, 1.92], [-0.13, 1.13, 1.88]], 0.006, 40, 8));
  // Kopfpolster über den Scheiben, Haltegriffe, Leitungen an der Decke, Leuchte
  for (const d of [1, -1]) { K.add('polster', box(0.46, 0.055, 0.06, 0.024, [14, 8, 8]), [d * 0.29, 1.965, 1.745]); K.add('stahl', tube([[d * 0.6, 1.93, 1.72], [d * 0.6, 1.9, 1.7], [d * 0.62, 1.9, 1.5], [d * 0.62, 1.94, 1.48]], 0.0075, 24, 10)); K.add('kupfer', tube([[d * 0.1, 2.045, 1.8], [d * 0.1, 2.048, 1], [d * 0.1, 2.048, 0.7]], 0.006, 12, 8)); K.add('schwarz', tube([[d * 0.13, 2.045, 1.8], [d * 0.13, 2.048, 1], [d * 0.13, 2.048, 0.7]], 0.008, 12, 8)); }
  K.add('stahl', cyl(0.05, 0.055, 0.022, 32), [0, 2.044, 1.4]); K.add('glas', ball(0.042, 24).scale(1, 0.45, 1), [0, 2.032, 1.4]);
  // Kisten und Feldflasche hinten, Feuerlöscher
  for (const [x, z, m] of [[0.86, 0.2, 'oliv'], [-0.86, 0.2, 'oliv'], [-0.86, -0.25, 'holz']]) { K.add(m, box(0.3, 0.2, 0.42, 0.01, [6, 6, 6]), [x, 0.96, z]); for (const e of [-0.1, 0.1]) K.add('stahl', box(0.306, 0.206, 0.022, 0.004, [4, 4, 4]), [x, 0.96, z + e]); }
  const L = [-0.62, 1.42, 1.02]; K.add('rot', cyl(0.045, 0.045, 0.26, 32), L); K.add('rot', ball(0.045, 24), [L[0], L[1] + 0.13, L[2]]); K.add('schwarz', cyl(0.013, 0.013, 0.05, 16), [L[0], L[1] + 0.19, L[2]]); K.add('schwarz', box(0.018, 0.014, 0.1, 0.004, [4, 4, 4]), [L[0], L[1] + 0.22, L[2] + 0.02], [-0.25, 0, 0]);
  // Spiegel: außen Gläser vor die Gehäuse, innen einer am Steg zwischen den Scheiben
  for (const d of [1, -1]) mirror(K, [d * 0.9955, 1.857, 2.018], [-d * 0.1, 0, -0.995], 0.1, 0.235, null, 0.03);
  mirror(K, [0.0, 1.905, 1.83], [0.32, -0.14, -0.94], 0.17, 0.056, 'schwarz', 0.012); K.add('stahl', tube([[0, 1.93, 1.86], [0, 1.99, 1.9]], 0.006, 8, 10));
  // Lampengläser
  const linse = (m, r, x, y, z, s, role) => K.add(m, new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(s * Math.PI / 2).scale(1, 1, 0.3), [x, y, z], [0, 0, 0], role);
  for (const d of [1, -1]) { linse('glas', 0.068, d * 0.837, 1.541, 2.826, 1, 'lamp'); linse('glas', 0.064, d * 0.598, 1.579, 2.83, 1, 'lamp'); linse('blink', 0.04, d * 0.994, 1.487, 2.797, 1, 'orange'); linse('licht', 0.05, d * 0.964, 1.621, -2.54, -1, 'tail'); }
}
const KITS = { brdm };
export function build(name, env) { const K = new Kit(name); KITS[name](K, env); return K.out(env); }
