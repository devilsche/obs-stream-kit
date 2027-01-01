/* Zusatzteile für den PUBG Mirado (cars.json: kit = diese Datei, parts = "mirado"). Das Ausgangsmodell hat eine Chromfront mit Doppelrundlampen,
 * Frontlippe und Heckflügel; das Fahrzeug im Spiel trägt einen Rechteckgrill mit Querlamellen, je einen Scheinwerfer in schwarzem Kasten,
 * schwarze Stoßfänger, die um die Ecke hochziehen, ein Vinyldach, dunkle Schweller und schwarze Stahlräder mit Weißwandring.
 * Maße in Autoachsen (+x links, +z vorn, Boden 0, z = 0 zwischen den Achsen). */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import { cast } from './race_ao.mjs';
import { split } from './race_kit_split.mjs';
import { replace, steelWheel, drum } from './race_kit_wheels.mjs';
import { slash, bend, loop, shrink, rim, wall, fill, sheet, loft, smooth, letters } from './race_kit_shape.mjs';
const { Kit, V, box, cyl, ball, torus, tube, lerp, skinOf } = B;
const LIFT = 0.045, up = (y, z) => LIFT * smooth(0.95, 2.3, z) * smooth(0.36, 0.62, y);   // Nase höher: im Spiel steht die Front steiler
const nose = (x) => 2.4475 - 0.128 * Math.sqrt(x * x + 0.0035);   // Vorderkante der Haube in der Draufsicht
const sill = (z) => (z > 1.4 ? 0.42 : z < -1.4 ? 0.445 : 0.375);   // Oberkante des schwarzen unteren Streifens; Sprünge liegen in den Radausschnitten
const roofline = (z) => 0.887 + Math.max(0, -0.72 - z) * 0.098;   // untere Kante des Vinyldachs an der C-Säule
const VORN = (y) => 0.15 - (1.24 - Math.min(1.24, y)) * 0.25;   // vordere Kante des Vinyls: Scheibenrahmen und A-Säulen bleiben in Wagenfarbe
function mirado(K, env) {
  Object.assign(K.mats, {
    lack: [null, '#ffffff', 0.3, 0.4], vinyl: [null, '#1d1c1e', 0, 0.74], schwarz: [null, '#101113', 0.15, 0.36], chrom: [null, '#8e887c', 0.92, 0.3], band: [null, '#33241c', 0.25, 0.5], grund: [null, '#2a1c16', 0.35, 0.6], nebel: [null, '#c8961a', 0, 0.16], wuerfel: [null, '#ebe6d8', 0, 0.5], auge: [null, '#16161a', 0, 0.5], matt: [null, '#0b0b0c', 0, 0.85], lamelle: [null, '#8c7a62', 0.8, 0.38], rost: [null, '#4a4038', 0.7, 0.45], stahl: [null, '#8b8e91', 0.9, 0.34],
    rahmen: [null, '#6f7072', 0.85, 0.42], schild: [null, '#30211a', 0.15, 0.55], schrift: [null, '#c9cbc6', 0.1, 0.5], fuge: [null, '#070707', 0, 0.9], linse: [null, '#dfe6ea', 0.1, 0.06], orange: [null, '#c4641c', 0, 0.3], lens: [null, '#e6ecef', 0, 0.08]
  });
  const has = (re) => (g) => re.test(g.full), paint = (g) => g.role === 'paint';
  // Fronttechnik des Ausgangsmodells, Heckflügel und Markenzeichen weg
  split(K, env, has(/hooda_chrome|grille1|bumperFa|winga|glass[LR]HL|headlight[LR]|trunk_chrome/), () => false);
  split(K, env, has(/detail_glass_amber|body_reflector|body_matte/), ({ c }) => (Math.abs(c[0]) > 0.8 || c[2] > 2 ? false : null));
  bend(env, (x, y, z) => (z > 0.95 && y > 0.36 ? [0, up(y, z), 0] : null));
  split(K, env, has(/body_(chrome|plastic2|black|frame|misc|chrome_2) /), ({ c, lo, hi, g }) => {
    const ax = Math.abs(c[0]); if (c[2] > 2.02) return false; if (!/body_chrome/.test(g.full)) return null;
    if (ax > 0.65 && hi[1] < 0.72 && hi[2] - lo[2] > 3) return c[1] < sill(c[2]) ? 'band' : 'lack|paint';   // Schwellerleiste, Radläufe
    if (ax > 0.84 && hi[2] - lo[2] < 0.2 && c[1] < 0.65) return false;   // Fassungen der Seitenleuchten
    if (hi[1] > 1.4) return false;   // Antenne sitzt im Vorbild links
    if (c[2] < -2.2) return 'schwarz'; if (hi[1] > 1.2 && c[2] > 0.2 && ax > 0.55 && lo[2] > 0.1) return 'rahmen';
    return hi[1] > 1.2 && lo[2] > -0.9 && ax > 0.58 ? 'schwarz' : 'rahmen';
  }, [[1, 0.42, [-1, 0, 1.4, 1, 0.75, 2]], [1, 0.445, [-1, 0, -2, 1, 0.75, -1.4]], [1, 0.375, [-1, 0, -1.4, 1, 0.75, 1.4]]]);
  split(K, env, has(/bumperRa/), () => 'chrom'); split(K, env, has(/reverse_light|detail_glass_clear|body_chrome_2/), ({ c }) => (c[2] < -2 ? 'schwarz' : null)); split(K, env, has(/exhaust.a_chrome/), () => 'stahl'); split(K, env, has(/cockpit_mirror[LR]_body/), () => 'lack|paint');
  const haut = skinOf(env, paint), side = (y, z) => 3 - cast(haut, 3, y, z, -1, 1e-6, 1e-6, 3), top = (x, z) => 2 - cast(haut, x, 2, z, 1e-6, -1, 1e-6, 1.8);
  // Lack: Lippe ab, unterer Streifen schwarz, Vinyldach
  for (const g of env.body) if (paint(g)) { slash(g, env, (x, y, z) => y - sill(z)); slash(g, env, (x, y, z) => (z > 1.5 ? y - 0.3 - (z - 1.995) * 0.41 : 1)); slash(g, env, (x, y, z) => (z < 0.5 ? Math.min(y - roofline(z), z + 1.715) : -1)); slash(g, env, (x, y, z) => (y > 1 ? z - VORN(y) : 1)); }
  split(K, env, paint, ({ c: [x, y, z], g }) => {
    if (/mirror|hood|trunk/.test(g.full)) return null; if (z > 1.98 && y < 0.3 + (z - 1.995) * 0.41) return false;
    if (y < sill(z) && (Math.abs(x) > 0.3 || z < 0)) return 'band';
    return z < VORN(y) && z > -1.715 && y > roofline(z) && y > 0.86 ? 'vinyl' : null;
  });

  /* Front */
  const Y1 = 0.692 + LIFT, Y0 = 0.425, F = (x, y) => nose(x) - 0.004 - (Y1 - y) * 0.05, edge = [[Y0, 0.779], [0.454, 0.783], [0.487, 0.797], [0.518, 0.805], [0.55, 0.811], [0.59, 0.817], [0.63, 0.814], [0.66, 0.809], [0.7, 0.8], [0.72, 0.789], [0.732, 0.764], [Y1, 0.744]];
  const rand = (y) => { for (let i = 1; i < edge.length; i++) if (y <= edge[i][0]) return lerp(edge[i - 1][1], edge[i][1], (y - edge[i - 1][0]) / (edge[i][0] - edge[i - 1][0])); return 0.744; };
  const M = 0.565, gA = loop(-M, M, Y0, Y1 - 0.003, 1e-5), gB = loop(-0.5, 0.5, 0.505, 0.703, 0.045); rim(K, 'lack', gA, gB, F, 6, 'paint'); wall(K, 'lack', gB, F, 0.03, 0.006, 'paint');
  { const L = shrink(gB, 0.0065), q = (d) => (x, y) => F(x, y) - d; rim(K, 'rahmen', L, shrink(L, 0.007), q(0.012), 1); wall(K, 'rahmen', shrink(L, 0.007), q(0.012), 0.05, 0.002); fill(K, 'matt', L, q(0.055)); }
  for (let i = 0; i < 10; i++) { const y = 0.522 + i * 0.0182, w = i === 0 || i === 9 ? 0.462 : 0.485; sheet(K, 'lamelle', (u, v) => { const x = lerp(-w, w, u), a = v * Math.PI * 2; return [x, y + 0.0046 * Math.sin(a), F(x, y) - 0.026 + 0.012 * Math.cos(a)]; }, 40, 10, [0, 0, 1]); }
  for (const x of [-0.3, -0.1, 0.1, 0.3]) K.add('lamelle', box(0.006, 0.186, 0.012, 0.002, [4, 4, 4]), [x, 0.604, F(x, 0.6) - 0.03]);
  { const z = F(0, 0.6) - 0.014; K.add('rahmen', box(0.12, 0.052, 0.012, 0.005, [6, 6, 4]), [0, 0.606, z]); K.add('matt', box(0.106, 0.039, 0.004, 0.0015, [4, 4, 4]), [0, 0.606, z + 0.0055]); for (const s of [-1, 0, 1]) K.add('stahl', box(0.007, 0.028, 0.004, 0.0015, [4, 4, 4]), [s * 0.026, 0.606, z + 0.0075], [0, 0, -0.22]); }
  for (let i = -2; i < 3; i++) for (const s of [1]) K.add('fuge', box(0.15, 0.012, 0.006, 0.003, [6, 4, 4]), [i * 0.19 * s, 0.468, F(i * 0.19, 0.468) - 0.001], [0, Math.sign(i) * 0.126, 0]);
  for (const d of [1, -1]) {
    const flip = (L) => (d > 0 ? L : L.map(([x, y]) => [-x, y]).reverse()), roll = (L, n) => [...L.slice(n), ...L.slice(0, n)], A = loop(M, 1, Y0, Y1, 1e-5).map(([x, y]) => (x > M + 1e-3 ? [Math.min(M + (x - M) / (1 - M) * (rand(y) - M), rand(y)), y] : [x, y])), Bq = loop(0.612, 0.766, 0.474, 0.712, 0.02); void roll;
    rim(K, 'lack', flip(A), flip(Bq), F, 6, 'paint'); wall(K, 'chrom', flip(Bq), F, 0.02, 0.004); const L = flip(shrink(Bq, 0.004)), q = (e) => (x, y) => F(x, y) - e; rim(K, 'chrom', L, shrink(L, 0.009), q(0.008), 1); wall(K, 'schwarz', shrink(L, 0.009), q(0.008), 0.075, 0.003); fill(K, 'matt', L, q(0.08));
    // Rückkante der Maske zum Kotflügel: gerundet nach hinten, damit keine dünne Kante bleibt
    sheet(K, 'lack', (u, v) => { const y = lerp(Y0, 0.735, u), x = rand(y), a = v * Math.PI / 2; return [d * (x + 0.004 * Math.sin(a)), y, F(x, y) - 0.02 * (1 - Math.cos(a))]; }, 30, 4, [d * 0.6, 0, 0.8], 'paint');
    // Scheinwerfer und Blinker darunter
    const x = d * 0.689, y = 0.618, z = F(x, y) - 0.034, a = d * 0.126; B.lamp(K, [x, y, z], [Math.sin(a), 0, Math.cos(a)], 0.063, 0.045, { glass: 0.34, ring: 0.005, rm: 'stahl' }); for (const s of [1, -1]) { K.add('schwarz', box(0.138, 0.024, 0.03, 0.004, [4, 4, 4]), [x, y + s * 0.076, z - 0.008], [0, a, 0]); }
    K.add('orange', box(0.122, 0.038, 0.02, 0.006, [8, 6, 4]), [x, 0.503, F(x, 0.503) - 0.03], [0, a, 0], 'orange'); K.add('schwarz', box(0.138, 0.01, 0.045, 0.003, [4, 4, 4]), [x, 0.529, F(x, 0.529) - 0.03], [0, a, 0]);
  }
  /* Stoßfänger: um die Ecke und dort hochgezogen */
  const plan = []; for (let i = 0; i <= 26; i++) { const x = 0.752 * i / 26; plan.push([x, nose(x) + 0.03]); } { const [x0, z0] = plan[26]; for (let i = 1; i <= 10; i++) { const a = i / 10 * 1.36 + 0.128; plan.push([x0 + 0.078 * (Math.sin(a) - Math.sin(0.128)) + 0.004 * i / 10, z0 - 0.09 * (Math.cos(0.128) - Math.cos(a))]); } for (const z of [2.27, 2.23, 2.19, 2.15, 2.115]) plan.push([null, z]); }
  const pts = [...plan.slice(1).map(([x, z]) => [x === null ? null : -x, z]).reverse(), ...plan].map(([x, z], i, L) => [x === null ? (i < L.length / 2 ? -1 : 1) * (side(0.52, z) + 0.012) : x, z]), rings = pts.map(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...t), n = [-t[1] / l, t[0] / l], ax = Math.abs(x), yt = 0.436 + 0.168 * smooth(0.788, 0.822, ax), yb = 0.345 + 0.01 * ax, h = yt - yb, c = 0.014, end = Math.min(1, Math.min(i, pts.length - 1 - i) / 1.2), D = lerp(0.03, 0.019, smooth(0.74, 0.8, ax)) * (0.75 + 0.25 * end);
    return [[-0.03, yb + 0.004], [-0.006, yb], [D * 0.45, yb + c * 0.35], [D * 0.86, yb + c], [D, yb + h * 0.36], [D, yb + h * 0.5], [D, yb + h * 0.64], [D * 0.98, yb + h * 0.77], [D * 0.93, yt - c * 1.3], [D * 0.62, yt - c * 0.35], [D * 0.1, yt], [-0.03, yt]].map(([o, y]) => { let X = x + n[0] * o, Z = z + n[1] * o; if (z < 2.28) { const s = Math.sign(x), w = y > 0.53 ? lerp(side(0.53, z), side(0.62, z), (y - 0.53) / 0.09) : lerp(side(0.48, z), side(0.53, z), (y - 0.48) / 0.05 * (y < 0.48 ? 0.35 : 1)); X = s * (o < 0 ? w - 0.02 : w + 0.006 + o * 0.5); Z = z; } return [X, y, Z]; });
  }); loft(K, 'chrom', rings, true, 40);
  // Schürze darunter, Kennzeichen und runde Leuchten
  sheet(K, 'grund', (u, v) => { const s = u * 2 - 1, x = s * lerp(0.79, 0.735, v), a = Math.abs(s), y = lerp(0.36, 0.258 + 0.04 * a ** 3, v), z = lerp(nose(x) + 0.0, 2.33 - 0.33 * a ** 4, v ** 0.8) - 0.02; return [x, y, z]; }, 48, 10, [0, -0.2, 1]);
  sheet(K, 'matt', (u, v) => { const s = u * 2 - 1, x = s * 0.735, a = Math.abs(s); return [x, 0.258 + 0.04 * a ** 3, lerp(2.31 - 0.33 * a ** 4, 1.7, v)]; }, 24, 4, [0, -1, 0]);
  for (const d of [1, -1]) { const at = [d * 0.335, 0.313, 2.392]; K.add('grund', cyl(0.05, 0.042, 0.04, 36), at, [Math.PI / 2, 0, 0]); K.add('chrom', torus(0.048, 0.005, 10, 44), [at[0], at[1], at[2] + 0.02]); K.add('nebel', ball(0.046, 32).scale(1, 1, 0.3), [at[0], at[1], at[2] + 0.018]); }
  { const z = nose(0) + 0.028; K.add('schild', box(0.31, 0.15, 0.007, 0.003, [6, 6, 4]), [0, 0.292, z - 0.005], [0.07, 0, 0]); for (const s of [1, -1]) { K.add('schrift', box(0.296, 0.003, 0.004, 0.001, [4, 4, 4]), [0, 0.292 + s * 0.067, z - 0.0005 + s * 0.0047], [0.07, 0, 0]); K.add('schrift', box(0.003, 0.136, 0.004, 0.001, [4, 4, 4]), [s * 0.147, 0.292, z - 0.0005], [0.07, 0, 0]); } letters(K, 'schrift', 'DANTE', [0, 0.286, z - 0.0005], 0.07, [0.07, 0, 0]); }
  // Rückwand hinter Grill und Schürze
  K.add('matt', box(1.44, 0.34, 0.012, 0.004, [6, 6, 4]), [0, 0.545, 2.2]);

  /* Haube: zwei Lufthutzen mit schmalem Schlitz; Seite: schwarzes Emblem */
  for (const d of [1, -1]) { const x0 = d * 0.29, z0 = 1.26, w = 0.115; sheet(K, 'lack', (u, v) => { const x = x0 + (u * 2 - 1) * w, z = lerp(z0, z0 - 0.17, v), e = Math.min(1, Math.min(u, 1 - u) * 9), h = 0.02 * (1 - v) ** 1.4 * smooth(0, 1, e); return [x, top(x, z) + h - (e < 0.02 || v === 1 ? 0.002 : 0), z]; }, 36, 12, [0, 1, 0], 'paint'); sheet(K, 'fuge', (u, v) => { const x = x0 + (u * 2 - 1) * w, e = Math.min(1, Math.min(u, 1 - u) * 9), h = 0.02 * smooth(0, 1, e); return [x, top(x, z0) - 0.001 + (h + 0.0005) * v, z0 + 0.0006]; }, 36, 2, [0, 0, 1]); }
  for (const d of [1, -1]) { const z = 1.99, y = 0.6, x = side(y, z), a = Math.atan2(side(y, z - 0.03) - side(y, z + 0.03), 0.06); K.add('schwarz', box(0.012, 0.058, 0.062, 0.004, [4, 6, 6]), [d * (x + 0.003), y, z], [0, d * -a, 0]); K.add('rahmen', box(0.004, 0.03, 0.034, 0.0015, [4, 4, 4]), [d * (x + 0.0095), y, z], [0, d * -a, 0]); }
  K.add('stahl', cyl(0.009, 0.014, 0.022, 20), [0.722, top(0.722, 0.81) + 0.008, 0.81]); K.add('stahl', cyl(0.0014, 0.0026, 0.6, 10), [0.722, top(0.722, 0.81) + 0.31, 0.81], [0, 0, 0.02]);
  // Plüschwürfel am Innenspiegel: Schnur über den Spiegelfuß, Augen auf allen Seiten
  for (const [x, y, z, r] of [[-0.018, 1.02, 0.331, 0.35], [0.03, 0.985, 0.335, -0.5]]) { const s = 0.021, M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, r, 0.12)), V(1, 1, 1)); K.add('wuerfel', box(2 * s, 2 * s, 2 * s, 0.006, [6, 6, 6]), 0, M); const t = s * 0.52, U = [[[0, 0]], [[-t, -t], [t, t]], [[-t, -t], [0, 0], [t, t]], [[-t, -t], [t, -t], [-t, t], [t, t]], [[-t, -t], [t, -t], [-t, t], [t, t], [0, 0]], [[-t, -t], [t, -t], [-t, 0], [t, 0], [-t, t], [t, t]]], e = s + 0.0002; [[0, 1, 2], [0, -1, 2], [1, 1, 0], [1, -1, 0], [2, 1, 0], [2, -1, 1]].forEach(([k, sg], i) => { for (const [a, b] of U[[0, 5, 1, 4, 2, 3][i]]) { const p = [0, 0, 0]; p[k] = sg * e; p[(k + 1) % 3] = a; p[(k + 2) % 3] = b; const g = ball(0.0042, 10); g.scale(...[0, 1, 2].map((j) => (j === k ? 0.2 : 1))).translate(...p); K.add('auge', g, 0, M); } }); K.add('wuerfel', tube([[x, y + s, z], [(x * 2 + 0.006) / 3, (y + 1.155) / 2, z - 0.002], [0.006, 1.155, 0.326]], 0.0015, 10, 6)); }
  /* Räder: schwarze Stahlfelge, heller Ring, Chromkappe */
  for (const k of ['FL', 'FR', 'RL', 'RR']) replace(env, k, (T, H, { x, y, z, side: s }) => { Object.assign(T.mats, { felge: [null, '#2a221e', 0.45, 0.5], weisswand: [null, '#8c8372', 0.1, 0.6], kappe: [null, '#a3a199', 0.9, 0.4] }); const w = env.wheels[k].w, o = { R: 0.328, rim: 0.186, w: w - 0.002, dish: 0.056, holes: 8, nuts: 5, cap: 0, hub: 0.092, blocks: 0, grooves: 5 };
    steelWheel(T, x, y, z, s, o); drum(H, x, y, z, s, o); const f = x + s * (w / 2 * 0.8); T.add('kappe', ball(0.1, 52).scale(0.34, 1, 1), [f - s * 0.036, y, z]); T.add('kappe', cyl(0.1, 0.106, 0.03, 56).rotateZ(-s * Math.PI / 2), [f - s * 0.05, y, z]); T.add('kappe', torus(0.1055, 0.005, 10, 64).rotateY(Math.PI / 2), [f - s * 0.05, y, z]);
    const P = [], I = [], h = w / 2, R = [[0.165, -0.034], [0.171, -0.008], [0.184, 0.006], [0.199, h * 0.06 + 0.005], [0.21, h * 0.12 + 0.005], [0.222, h * 0.155 + 0.004], [0.234, h * 0.178 + 0.0026], [0.2375, h * 0.178 - 0.003]], c = R.length; for (let i = 0; i <= 80; i++) for (const [r, e] of R) P.push(f + s * e, y + Math.sin(i / 80 * Math.PI * 2) * r, z + Math.cos(i / 80 * Math.PI * 2) * r); for (let i = 0; i < 80; i++) for (let j = 0; j < c - 1; j++) { const a = i * c + j, b = a + c; s < 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } T.add('weisswand', B.raw(P, I)); });
}
export function build(name, env) { const K = new Kit(name); mirado(K, env); return K.out(env); }

