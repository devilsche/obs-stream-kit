/* Race – PUBG UAZ (UAZ-469 mit Planenverdeck): der Innenraum des Modells ist kahl und einfarbig. Hier kommen gesteppte Vordersitze,
 * rundes Lenkrad, runde Uhren mit Drehzahlmesser, Gummimatten, Türpappen, Segeltuch und Feuerlöscher dazu; das alte Lenkrad, die
 * eckigen Uhren und das Kennzeichen fallen weg. cars.json: kit = diese Datei, parts = "uaz". */
import { Kit, box, cyl, ball, tube, wheel, seat, gauge, torus, raw } from './race_bus_parts.mjs';
import { split } from './race_kit_split.mjs';
export const UHR = { n: [0, 0.55, -0.835], v: [0.262, 1.268, 0.462], t: [0.6, 1.268, 0.462] };   // Zifferblätter (DIALS in race/js/dash.js)
const inside = (s, b) => [0, 1, 2].every((k) => s.lo[k] >= b[k] - 0.006 && s.hi[k] <= b[k + 3] + 0.006);
function uaz(K, env) {
  Object.assign(K.mats, {
    blech: ['plastic', '#6e7563'], innen: ['plastic', '#7f8571'], tuer: ['leather', '#5b4a35'], sitz: ['leather', '#7b4b2c'], keder: ['leather', '#2c1d14'], plane: ['tweed', '#7d7655'], himmel: ['tweed', '#8b8464'], matte: ['plastic', '#1d1e1f'], bakelit: [null, '#111113', 0, 0.36], stahl: [null, '#9a9d9f', 0.9, 0.42],
    lack: [null, '#ffffff', 0.3, 0.4], rot: [null, '#a31d16', 0.1, 0.36], holz: ['wood', '#7a5a38'], leder: ['leather', '#8a6a45'], schwarz: ['plastic', '#1a1b1c'], seat: ['leather', '#8a5532'], seat2: ['leather', '#3a2416'], seatbox: ['plastic', '#4c5145']
  });
  const m = (g, x) => new RegExp('\\|' + x + '$').test(g.full), old = (s) => inside(s, [0.2, 1.13, 0.18, 0.66, 1.54, 0.56]) && s.t > 9 || s.lo[1] > 1.76 && inside({ lo: [Math.min(Math.abs(s.lo[0]), Math.abs(s.hi[0])), s.lo[1], s.lo[2]], hi: [Math.max(Math.abs(s.lo[0]), Math.abs(s.hi[0])), s.hi[1], s.hi[2]] }, [0.2, 1.76, 0.29, 0.66, 1.95, 0.4]);
  split(K, env, (g) => m(g, 'Interior_4') || m(g, 'Number'), () => false);
  split(K, env, (g) => m(g, 'Blackback'), (s) => (old(s) || inside(s, [0.18, 1.16, 0.41, 0.32, 1.32, 0.56]) || inside(s, [-0.17, 1.2, 0.41, 0.16, 1.3, 0.52]) ? false : null));
  split(K, env, (g) => m(g, 'Interior_2'), (s) => (inside(s, [0.59, 1.2, 0.44, 0.68, 1.29, 0.52]) ? false : inside(s, [-0.87, 0.6, -2.1, 0.87, 0.69, -1.6]) ? 'lack|paint' : null));
  split(K, env, (g) => m(g, 'Interior_3'), ({ c }) => (c[2] > -0.45 ? false : 'sitz'));
  split(K, env, (g) => m(g, 'Paint_body\\.001'), ({ c, n }) => (n[0] * Math.sign(c[0]) > 0.45 && Math.abs(c[0]) > 0.76 || c[1] > 1.36 && c[2] > 0.3 && n[2] > 0.25 ? 'lack|paint' : c[2] > 0.2 && c[1] > 1.12 && c[1] < 1.42 ? 'blech' : c[1] < 0.8 && n[1] > 0.7 ? 'matte' : 'innen'));
  split(K, env, (g) => m(g, 'Paint_body'), ({ c, n }) => { const ax = Math.abs(c[0]), out = n[0] * Math.sign(c[0]); return ax > 0.74 && out < -0.4 && c[1] > 0.62 && c[1] < 1.45 && c[2] > -1.3 && c[2] < 0.7 ? (c[1] < 1.16 && c[1] > 0.72 ? 'tuer' : 'innen') : c[2] < -1.2 && n[2] > 0.6 && ax < 0.8 && c[1] > 0.7 && c[1] < 1.35 || c[2] > 0.3 && c[2] < 0.95 && c[1] > 0.6 && c[1] < 1.2 && ax < 0.93 && (n[2] < -0.2 || out < -0.2) ? 'innen' : null; }, [[1, 1.16, [-0.96, 0.6, -1.3, 0.96, 1.5, 0.7]], [1, 0.72, [-0.96, 0.5, -1.3, 0.96, 1.5, 0.7]]]);
  // Verdeck: das Netz ist einlagig, die Innenseite kommt gewendet dazu
  for (const g of env.body) if (m(g, 'Roof')) { const P = [...g.P], Q = [...g.Q], I = []; for (let i = 0; i < P.length; i += 3) { P[i + 1] -= env.ground; P[i + 2] -= env.mid; for (let k = 0; k < 3; k++) { P[i + k] -= Q[i + k] * 0.004; Q[i + k] *= -1; } } for (let i = 0; i < g.I.length; i += 3) I.push(g.I[i], g.I[i + 2], g.I[i + 1]); K.add('himmel', raw(P, I, Q)); }
  split(K, env, (g) => m(g, 'Roof'), () => 'plane');
  // Lenkrad: Kranz wie im Modell, eine Speiche nach unten; Säule bleibt
  wheel(K, [0.43, 1.337, 0.308], [0, 0.519, -0.855], 0.203, { rim: 'bakelit', spokes: [[0.28, 0.024], [Math.PI - 0.28, 0.024], [Math.PI / 2, 0.026]], hub: 0.04, horn: 'black', metal: 'bakelit', drop: 0.04 });
  const ax = (t, dx = 0, dy = 0) => [0.43 + dx, 1.337 - 0.519 * t + dy, 0.308 + 0.855 * t], neig = [-Math.PI / 2 + Math.atan2(0.519, 0.855) + Math.PI, 0, 0];
  K.add('schwarz', cyl(0.03, 0.034, 0.2, 40), ax(0.15), neig); K.add('stahl', cyl(0.019, 0.019, 0.5, 28), ax(0.33), neig); K.add('stahl', torus(0.0345, 0.003, 8, 40), ax(0.235), [Math.atan2(0.519, 0.855), 0, 0]);
  K.add('stahl', tube([ax(0.09, 0.025), ax(0.085, 0.07, 0.004), ax(0.075, 0.105, 0.012)], 0.0042, 20, 10)); K.add('bakelit', ball(0.0085, 18), ax(0.075, 0.107, 0.012));
  // Sonnenblenden, hochgeklappt unter dem Verdeck
  for (const s of [1, -1]) { K.add('leder', box(0.38, 0.016, 0.12, 0.007, [8, 4, 8]), [s * 0.42, 1.895, 0.27], [0.1, 0, 0]); K.add('stahl', cyl(0.004, 0.004, 0.42, 12), [s * 0.42, 1.89, 0.335], [0, 0, Math.PI / 2]); }
  // Uhren: Tacho und Drehzahlmesser links und rechts der Säule, vier kleine daneben auf einer Platte
  for (const p of [UHR.v, UHR.t]) gauge(K, p, UHR.n, 0.05, 'stahl', 0.04);
  for (const x of [0.119, 0.039, -0.041, -0.121]) gauge(K, [x, 1.262, 0.4565], UHR.n, 0.0275, 'stahl', 0.03);
  // Sitze vorn: gesteppt, Rohrgestell sichtbar
  for (const s of [1, -1]) { seat(K, s * 0.46, 0.54, 0.985, -0.32, { deep: 0.5, back: 0.5, lean: 14, thick: 0.14, ribs: 7 }); for (const d of [1, -1]) K.add('schwarz', tube([[s * 0.46 + d * 0.25, 0.86, 0.14], [s * 0.46 + d * 0.255, 0.84, -0.3], [s * 0.46 + d * 0.255, 0.95, -0.39], [s * 0.46 + d * 0.245, 1.3, -0.485]], 0.011, 30, 10)); }
  // Schalthebelknäufe, Feuerlöscher am Beifahrerfußraum, Verbandtasche hinten, Haltegurt
  const F = [-0.72, 0.9, 0.36]; K.add('rot', cyl(0.045, 0.045, 0.24, 32), F); K.add('rot', ball(0.045, 24), [F[0], F[1] + 0.12, F[2]]); K.add('schwarz', cyl(0.013, 0.013, 0.05, 16), [F[0], F[1] + 0.18, F[2]]); K.add('schwarz', box(0.018, 0.014, 0.1, 0.004, [4, 4, 4]), [F[0], F[1] + 0.21, F[2] - 0.03], [0.25, 0, 0]); K.add('schwarz', tube([[F[0], F[1] + 0.18, F[2] + 0.01], [F[0] + 0.05, F[1] + 0.14, F[2]], [F[0] + 0.055, F[1], F[2]], [F[0] + 0.05, F[1] - 0.08, F[2]]], 0.007, 24, 8)); for (const y of [-0.06, 0.07]) K.add('stahl', torus(0.0465, 0.0035, 8, 40), [F[0], F[1] + y, F[2]], [Math.PI / 2, 0, 0]);
  // Riffeln der Gummimatten vorn
  for (const s of [1, -1]) { K.add('matte', box(0.4, 0.012, 0.44, 0.006, [6, 4, 6]), [s * 0.46, 0.7, 0.4]); for (let i = 0; i < 12; i++) K.add('matte', box(0.012, 0.007, 0.4, 0.003, [4, 4, 4]), [s * 0.46 + (i - 5.5) * 0.031, 0.708, 0.4]); }
  // Drehknöpfe und Kippschalter unter den kleinen Uhren
  for (let i = 0; i < 4; i++) K.add('bakelit', cyl(0.011, 0.013, 0.02, 24), [0.119 - i * 0.08, 1.205, 0.427], [-Math.PI / 6 - Math.PI / 2, 0, 0]);
}
const KITS = { uaz };
export function build(name, env) { const K = new Kit(name); KITS[name](K, env); return K.out(env); }
