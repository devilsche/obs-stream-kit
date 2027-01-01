/* Karosserie und Zusatzteile für den PUBG Mirado (cars.json: kit = diese Datei, parts = "mirado"). Das Ausgangsmodell hat bauchige Kotflügel, glatte
 * Flanken, eine Chromfront mit Doppelrundlampen, Frontlippe und Heckflügel. formen() zieht die Blechhaut deshalb in die Form der Vorlage: gerade Schulter
 * von der Nase bis zur Gürtellinie, eine scharfe Kante längs durch die ganze Flanke, Wulst um größere Radausschnitte, Mittelgrat auf der Haube, kürzere,
 * nach unten gerollte Nase, längeres Heck. Maße dafür aus der Vorlage zurückgerechnet (Kamera an Rädern und Radstand bestimmt). Das Fahrzeug im Spiel trägt einen Rechteckgrill mit Querlamellen, je einen Scheinwerfer in schwarzem Kasten,
 * schwarze Stoßfänger, die um die Ecke hochziehen, ein Vinyldach, dunkle Schweller und schwarze Stahlräder mit Weißwandring.
 * Maße in Autoachsen (+x links, +z vorn, Boden 0, z = 0 zwischen den Achsen). */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import { cast } from './race_ao.mjs';
import { split } from './race_kit_split.mjs';
import { replace, steelWheel, drum } from './race_kit_wheels.mjs';
import { slash, bend, refine, tear, reshape, loop, shrink, rim, wall, fill, sheet, loft, smooth, letters } from './race_kit_shape.mjs';
const { Kit, V, box, cyl, ball, torus, tube, lerp, skinOf } = B;
const LIFT = 0.045, up = (y, z) => LIFT * smooth(0.95, 2.3, z) * smooth(0.36, 0.62, y);   // Nase höher: im Spiel steht die Front steiler
const nose = (x) => 2.392 - 0.17 * Math.sqrt(x * x + 0.0035), noseAlt = (x) => 2.4475 - 0.128 * Math.sqrt(x * x + 0.0035);   // Vorderkante der Haube in der Draufsicht
const sill = () => 0.445;   // Oberkante des schwarzen unteren Streifens
// untere Kante des Vinyldachs: am Fenster eine Höhe, an der C-Säule folgt sie der Schulter und läuft hinten spitz aus; > 0 = Vinyl
const vinyl = (x, y, z) => Math.min(lerp(y - 0.887, (pol(Math.abs(x), y)[0] - pol(Q.sx(z), Q.sy(z))[0] - 1 - 16 * smooth(-1.72, -2.06, z)) * 0.014, smooth(-0.55, -1, z)), z + 2.06);
const UNTEN = (z) => 0.3 + (z - 1.96) * 0.5;   // Unterkante des Blechs vor den Vorderrädern
const VORN = (y) => 0.15 - (1.24 - Math.min(1.24, y)) * 0.25;   // vordere Kante des Vinyls: Scheibenrahmen und A-Säulen bleiben in Wagenfarbe
/* ---------- neue Form der Blechhaut ---------- */
// Tabelle [[Längslage, Wert], …], dazwischen glatt (Steigungen wie Catmull-Rom, ohne Überschwingen)
const kurve = (T) => { T = [...T].sort((a, b) => a[0] - b[0]); const n = T.length, d = T.slice(1).map((p, i) => (p[1] - T[i][1]) / (p[0] - T[i][0])), m = T.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))); return (x) => { if (x <= T[0][0]) return T[0][1]; if (x >= T[n - 1][0]) return T[n - 1][1]; let i = 0; while (x > T[i + 1][0]) i++; const h = T[i + 1][0] - T[i][0], t = (x - T[i][0]) / h, u = 1 - t; return T[i][1] * (1 + 2 * t) * u * u + T[i + 1][1] * (1 + 2 * u) * t * t + h * (m[i] * t * u * u - m[i + 1] * u * t * t); }; };
const OY = 0.45, ENDE = nose(0), D = Math.PI / 180;
const Q = {   // Längslage s: ab 1,9 gemessen entlang der gepfeilten Nase (s = ENDE ist überall die Vorderkante)
  grat: kurve([[0.8, 0.946], [1, 0.946], [1.2, 0.94], [1.6, 0.924], [1.93, 0.896], [2.1, 0.867], [2.22, 0.832], [2.3, 0.798], [2.35, 0.766], [2.385, 0.738]]),
  haube: kurve([[0.8, 0.922], [1, 0.92], [1.28, 0.912], [1.58, 0.893], [1.84, 0.866], [2.05, 0.834], [2.2, 0.8], [2.3, 0.768], [2.35, 0.75], [2.385, 0.737]]),
  mulde: kurve([[0.8, 0.895], [1, 0.893], [1.3, 0.886], [1.6, 0.868], [1.85, 0.84], [2.05, 0.81], [2.2, 0.783], [2.3, 0.762], [2.385, 0.737]]),
  sx: kurve([[2.385, 0.745], [2.33, 0.762], [2.2, 0.779], [1.9, 0.79], [1.6, 0.798], [1.2, 0.806], [0.8, 0.814], [0.4, 0.812], [-0.4, 0.82], [-0.6, 0.839], [-0.75, 0.852], [-0.9, 0.858], [-1.05, 0.856], [-1.2, 0.848], [-1.35, 0.833], [-1.5, 0.815], [-1.8, 0.79], [-2.1, 0.784], [-2.5, 0.775]]),
  sy: kurve([[2.385, 0.736], [2.345, 0.76], [2.28, 0.785], [2.18, 0.81], [2.03, 0.836], [1.85, 0.855], [1.6, 0.868], [1.3, 0.874], [1, 0.868], [0.75, 0.853], [0.4, 0.846], [-0.4, 0.847], [-0.6, 0.86], [-0.75, 0.88], [-0.9, 0.903], [-1.05, 0.925], [-1.2, 0.94], [-1.35, 0.948], [-1.5, 0.949], [-1.8, 0.943], [-1.95, 0.93], [-2.1, 0.912], [-2.2, 0.897], [-2.36, 0.87]]),
  kx: kurve([[2.385, 0.815], [2.3, 0.838], [2.15, 0.866], [1.9, 0.898], [1.6, 0.922], [1.4, 0.93], [1.15, 0.926], [0.8, 0.914], [0.4, 0.91], [-0.4, 0.91], [-0.8, 0.918], [-1.1, 0.944], [-1.4, 0.968], [-1.6, 0.956], [-1.8, 0.926], [-2, 0.89], [-2.2, 0.858], [-2.4, 0.83]]),
  ky: kurve([[2.385, 0.64], [2.34, 0.688], [2.27, 0.725], [2.18, 0.742], [2, 0.752], [1.7, 0.757], [1.3, 0.756], [0.9, 0.747], [0.4, 0.738], [-0.4, 0.735], [-0.9, 0.738], [-1.4, 0.748], [-2, 0.75], [-2.5, 0.748]]),
  lx: kurve([[2.385, 0.786], [2.25, 0.806], [2.1, 0.836], [1.85, 0.872], [1.4, 0.9], [0.95, 0.882], [0.6, 0.868], [-0.4, 0.862], [-0.8, 0.868], [-1, 0.895], [-1.2, 0.932], [-1.4, 0.945], [-1.6, 0.918], [-1.8, 0.874], [-2.1, 0.828], [-2.35, 0.795]])
};
const pol = (x, y) => [Math.atan2(y - OY, x) / D, Math.hypot(x, y - OY)], pfeil = (a) => (ENDE - nose(Math.min(0.79, a > 89 ? 0 : 0.4 / Math.tan(Math.max(a, 20) * D))));
const HOCH = 0.034, wulst = [[1.4, 0.3285], [-1.4, 0.3285]], AUS = (c) => 0.367 + 0.034 * c * c;   // Radausschnitt: Halbmesser oben und zur Seite (c = Kosinus)
function form(a, s, side) {
  const k = form.edge(s), knoten = [[1e-4, Q.grat(s)], [0.3, Q.haube(s) * 0.55 + Q.grat(s) * 0.45 + 0.004], [0.5, Q.haube(s)], [0.61, s < 0 ? Q.sy(s) + 0.024 : Q.mulde(s)], [0.7, s < 0 ? Q.sy(s) + 0.014 : Q.mulde(s) * 0.4 + Q.sy(s) * 0.6 - 0.002], [Q.sx(s), Q.sy(s)], [lerp(Q.sx(s), Q.kx(s), 0.5) + 0.005, lerp(Q.sy(s), Q.ky(s), 0.5) + 0.005], [Q.kx(s), Q.ky(s)], [lerp(Q.kx(s), Q.lx(s), 0.5) - 0.003, lerp(Q.ky(s), 0.44, 0.5)], [Q.lx(s), 0.44], [Q.lx(s) - 0.035, 0.28]];
  const at = (b) => { const c = Math.cos(b * D), n = Math.sin(b * D); for (let i = 0; i + 1 < knoten.length; i++) { const [x0, y0] = knoten[i], [x1, y1] = knoten[i + 1]; if (i + 2 < knoten.length && Math.atan2(y1 - OY, x1) / D > b) continue; const dx = x1 - x0, dy = y1 - y0, e = c * dy - n * dx; return ((x0 * dy - (y0 - OY) * dx) / e); } return 0.8; };
  // Übergänge runden: Mittel über einen kleinen Winkel, aber nie über die Kante hinweg
  const w = a > k ? Math.min(3.2, (a - k) * 0.9, 90 - a + 0.01) : Math.min(2.4, (k - a) * 0.9); let r = 0, g = 0; for (const [t, v] of [[-1, 1], [-0.66, 2], [-0.33, 3], [0, 3.4], [0.33, 3], [0.66, 2], [1, 1]]) { r += at(a + t * w) * v; g += v; } r /= g; void side;
  // Wulst um den Radausschnitt, nur unterhalb der Kante
  const y = OY + r * Math.sin(a * D), z = s - pfeil(a); for (const [zw, yw] of wulst) { const h = Math.hypot(z - zw, y - yw), t = (h - AUS((z - zw) / (h || 1))) / 0.052; if (t < 1.25 && y < Q.ky(s)) r += 0.017 * (1 - smooth(0.45, 1.15, t)) * smooth(0.3, 0.42, y) * smooth(Q.ky(s), Q.ky(s) - 0.03, y); } return r;
}
form.edge = (s) => pol(Q.kx(s), Q.ky(s))[0];
function formen(env) {
  const paint = (g) => g.role === 'paint', aussen = (g) => !g.inn && !/glass|window|mirror/.test(g.role);
  // Dach gut drei Zentimeter höher (mit Scheiben, Himmel und Innenspiegel; Sitze bleiben stehen)
  bend(env, (x, y) => (y > 0.89 ? [0, HOCH * smooth(0.89, 1.22, y), 0] : null), (g) => !/seat/.test(g.full));
  // Abrisskante am Dachende flacher: im Spiel läuft das Dach ohne Absatz ins Fließheck
  bend(env, (x, y, z) => (y > 0.9 && z < -0.7 && z > -1.75 ? [0, -0.016 * smooth(-0.7, -1, z) * smooth(-1.75, -1.05, z) * smooth(0.95, 1.15, y), 0] : null));
  // Nase kürzen, Heck strecken
  const vor = (x) => noseAlt(x) - nose(x), heck = (z) => -0.2 * smooth(-1.8, -2.45, z); bend(env, (x, y, z) => (z > 1.75 ? [0, 0, -vor(Math.min(0.79, Math.abs(x))) * smooth(1.75, 2.4, z)] : z < -1.8 ? [0, 0, heck(z)] : null));
  for (const g of env.body) if (paint(g)) { refine(g, env, 0.034, (x, y, z) => y > 0.3 && (Math.abs(x) > 0.55 || z > 0.9)); refine(g, env, 0.0135, (x, y, z) => Math.abs(x) > 0.7 && y > 0.4 && wulst.some(([a, b]) => Math.hypot(z - a, y - b) < 0.47) || Math.abs(x) > 0.66 && y > 0.77 && y < 1.05 && z < -0.45 && z > -2.2); } else if (aussen(g) && /body_/.test(g.full)) refine(g, env, 0.05, (x, y) => Math.abs(x) > 0.7 && y > 0.3 && y < 1);
  // Radausschnitte größer: alten Rand messen, auf den neuen Halbmesser schieben
  const haut = skinOf(env, paint); for (const [i, [zw, yw]] of wulst.entries()) { const rand = []; for (let p = -24; p <= 204; p++) { let h = 0.26; while (h < 0.46 && 3 - cast(haut, 3, yw + h * Math.sin(p * D), zw + h * Math.cos(p * D), -1, 1e-6, 1e-6, 3) < 0.79) h += 0.002; rand.push(h < 0.46 ? h : 0.4); } const glatt = rand.map((_, j) => { let t = 0, n = 0; for (let k = -4; k <= 4; k++) { const v = rand[j + k]; if (v) { t += v; n++; } } return t / n; }); void i;
    bend(env, (x, y, z) => { if (Math.abs(x) < 0.66 || y > 0.9) return null; const h = Math.hypot(z - zw, y - yw); if (h > 0.66 || h < 0.25) return null; let p = Math.atan2(y - yw, z - zw) / D; if (p < -90) p += 360; if (p < -24 || p > 204) return null; const o = glatt[Math.round(p) + 24], d = Math.max(0, AUS((z - zw) / h) - o) * (1 - smooth(0, 0.2, h - o)) * smooth(-24, -8, p) * smooth(204, 188, p); return d > 0 ? [0, (y - yw) / h * d, (z - zw) / h * d] : null; }, aussen); }
  const kante = (x, y, z) => { const a = pol(Math.abs(x), y)[0]; return Math.abs(x) < 0.5 ? 9 : a - form.edge(z + pfeil(a)); };
  for (const g of env.body) if (paint(g)) { slash(g, env, kante); slash(g, env, (x, y, z) => (z > 0.8 && y > 0.6 ? x : 1)); tear(g, env, kante); } else if (aussen(g) && /body_/.test(g.full)) { slash(g, env, kante); tear(g, env, kante); }
  const haubig = (s) => (s > 0 ? smooth(0.95, 1.2, s) : 0), top = (s) => [pol(Q.sx(s), Q.sy(s))[0] + (s < -0.75 ? 2 : 0.5), haubig(s)];
  const weight = (a, s) => { const as = pol(Q.sx(s), Q.sy(s))[0], unten = smooth(-15, -3, a), dach = haubig(s), ab = as - 4.5 + 5 * (s > 0 ? smooth(0.7, 1, s) : smooth(-0.6, -1, s)), oben = a <= ab ? 1 : lerp(1 - smooth(ab, ab + 4 + 15 * smooth(-0.6, -1.35, s), a), 1, dach); return unten * oben * (1); };
  reshape(env, { oy: OY, a0: -24, a1: 90, s0: -2.22, s1: ENDE + 0.01, front: (a) => pfeil(a) * 1, form, weight, top, skin: paint, pick: aussen, fade: (z, own) => (own ? smooth(-2.38, -2.12, z) : smooth(-2.22, -2.04, z)) });
  // Vorderkante der Haut sauber abschneiden; den Übergang zur Maske macht kragen()
  const vorn = (x, y, z) => (z > 2 && y > UNTEN(z) ? z + pfeil(pol(Math.abs(x), y)[0]) - (ENDE - 0.036) : -1); for (const g of env.body) if (paint(g) || /body_2/.test(g.full)) { slash(g, env, vorn); const J = []; for (let i = 0; i < g.I.length; i += 3) { const c = [0, 1, 2].map((k) => (g.P[g.I[i] * 3 + k] + g.P[g.I[i + 1] * 3 + k] + g.P[g.I[i + 2] * 3 + k]) / 3); if (vorn(c[0], c[1] - env.ground, c[2] - env.mid) <= 0) J.push(g.I[i], g.I[i + 1], g.I[i + 2]); } g.I = Uint32Array.from(J); }
}
function mirado(K, env) {
  Object.assign(K.mats, {
    lack: [null, '#ffffff', 0.3, 0.4], vinyl: [null, '#1d1c1e', 0, 0.74], schwarz: [null, '#101113', 0.15, 0.36], chrom: [null, '#23252a', 0.8, 0.28], band: [null, '#33241c', 0.25, 0.5], grund: [null, '#2a1c16', 0.35, 0.6], nebel: [null, '#c8961a', 0, 0.16], wuerfel: [null, '#ebe6d8', 0, 0.5], auge: [null, '#16161a', 0, 0.5], matt: [null, '#0b0b0c', 0, 0.85], lamelle: [null, '#4b4034', 0.75, 0.4], rost: [null, '#4a4038', 0.7, 0.45], stahl: [null, '#8b8e91', 0.9, 0.34],
    rahmen: [null, '#6f7072', 0.85, 0.42], schild: [null, '#30211a', 0.15, 0.55], schrift: [null, '#c9cbc6', 0.1, 0.5], fuge: [null, '#070707', 0, 0.9], linse: [null, '#dfe6ea', 0.1, 0.06], orange: [null, '#c4641c', 0, 0.3], lens: [null, '#e6ecef', 0, 0.08]
  });
  const has = (re) => (g) => re.test(g.full), paint = (g) => g.role === 'paint';
  // Fronttechnik des Ausgangsmodells, Heckflügel und Markenzeichen weg
  split(K, env, has(/hooda_chrome|grille1|bumperFa|winga|glass[LR]HL|headlight[LR]|trunk_chrome/), () => false);
  split(K, env, (g) => g.role !== 'paint' && !/mirror|glass/.test(g.role), ({ c }) => (Math.abs(c[0]) > 0.585 && Math.abs(c[0]) < 0.78 && c[1] > 0.89 && c[1] < 1.228 && c[2] > -0.486 && c[2] < -0.434 ? false : null));   // Steg im Seitenfenster: Hardtop, eine Öffnung
  bend(env, (x, y, z) => (z > -0.49 ? [0, 0, 0.0155] : null), (g) => /glass[LR]R_window/.test(g.full));   // hintere Scheibe bis an die vordere
  split(K, env, has(/detail_glass_amber|body_reflector|body_matte/), ({ c }) => (Math.abs(c[0]) > 0.8 || c[2] > 2 ? false : null));
  bend(env, (x, y, z) => (z > 0.95 && y > 0.36 ? [0, up(y, z), 0] : null)); formen(env);
  split(K, env, has(/body_(chrome|plastic2|black|frame|misc|chrome_2) /), ({ c, lo, hi, g }) => {
    const ax = Math.abs(c[0]); if (c[2] > 1.97) return false; if (!/body_chrome/.test(g.full)) return null;
    if (ax > 0.65 && hi[1] < 0.72 && hi[2] - lo[2] > 3) return c[1] < sill(c[2]) ? 'band' : 'lack|paint';   // Schwellerleiste, Radläufe
    if (ax > 0.84 && hi[2] - lo[2] < 0.27 && c[1] < 0.72) return false;   // Fassungen der Seitenleuchten
    if (hi[1] > 1.4) return false;   // Antenne sitzt im Vorbild links
    if (c[2] < -2.2) return 'schwarz'; if (hi[1] > 1.2 && c[2] > 0.2 && ax > 0.55 && lo[2] > 0.1) return 'rahmen';
    return hi[1] > 1.2 && lo[2] > -0.9 && ax > 0.58 ? 'schwarz' : 'rahmen';
  }, [[1, sill(0), [-1, 0, -2.2, 1, 0.75, 2]]]);
  split(K, env, has(/bumperRa/), () => 'chrom'); split(K, env, has(/reverse_light|detail_glass_clear|body_chrome_2/), ({ c }) => (c[2] < -2 ? 'schwarz' : null)); split(K, env, has(/exhaust.a_chrome/), () => 'stahl'); split(K, env, has(/cockpit_mirror[LR]_body/), () => 'stahl');
  split(K, env, (g) => g.role !== 'paint', ({ c }) => (c[2] > 2.15 && c[1] > 0.5 ? false : null));   // Halter und Rahmen der alten Front
  const haut = skinOf(env, paint), side = (y, z) => 3 - cast(haut, 3, y, z, -1, 1e-6, 1e-6, 3), top = (x, z) => 2 - cast(haut, x, 2, z, 1e-6, -1, 1e-6, 1.8);
  // Lack: Lippe ab, unterer Streifen schwarz, Vinyldach
  for (const g of env.body) if (paint(g)) { slash(g, env, (x, y, z) => y - sill(z)); slash(g, env, (x, y, z) => (z > 1.5 ? y - UNTEN(z) : 1)); slash(g, env, (x, y, z) => (z < 0.5 && y > 0.8 ? vinyl(x, y, z) : -1)); slash(g, env, (x, y, z) => (y > 1 ? z - VORN(y - 0.02) : 1)); slash(g, env, (x, y, z) => (z > 0 ? y - 1.228 : 1)); }
  split(K, env, paint, ({ c: [x, y, z], g }) => {
    if (/mirror|hood|trunk/.test(g.full)) return null; if (z > 1.98 && y < UNTEN(z)) return false;
    if (y < sill(z) && (Math.abs(x) > 0.3 || z < 0)) return 'band';
    return (z < VORN(y - 0.02) || y > 1.228) && y > 0.84 && vinyl(x, y, z) > 0 ? 'vinyl' : null;
  });

  /* Front */
  const Y1 = 0.692 + LIFT, Y0 = 0.405, F = (x, y) => nose(x) - 0.004 - (Y1 - y) * 0.05, rand = (y) => { const s = ENDE - 0.012; let lo = -6, hi = 40; for (let i = 0; i < 30; i++) { const a = (lo + hi) / 2; OY + form(a, s, 0) * Math.sin(a * D) < y ? (lo = a) : (hi = a); } return Math.min(0.83, form(lo, s, 0) * Math.cos(lo * D)); };
  const M = 0.572, gA = loop(-M, M, Y0, Y1 - 0.003, 1e-5), bauch = (x, y) => 0.024 * (1 - Math.min(1, (x / 0.53) ** 2)) * (1 - smooth(0.5, 0.7, y)), gB = loop(-0.53, 0.53, 0.488, 0.712, 0.05).map(([x, y]) => [x, y - bauch(x, y)]); rim(K, 'lack', gA, gB, F, 6, 'paint'); wall(K, 'lack', gB, F, 0.03, 0.006, 'paint');
  { const L = shrink(gB, 0.0065), q = (d) => (x, y) => F(x, y) - d; rim(K, 'rahmen', L, shrink(L, 0.007), q(0.012), 1); wall(K, 'rahmen', shrink(L, 0.007), q(0.012), 0.05, 0.002); fill(K, 'matt', L, q(0.055)); }
  for (let i = 0; i < 12; i++) { const y = 0.505 + i * 0.0176, w = i === 0 || i === 11 ? 0.49 : 0.516; sheet(K, 'lamelle', (u, v) => { const x = lerp(-w, w, u), a = v * Math.PI * 2, h = y - bauch(x, y); return [x, h + 0.0044 * Math.sin(a), F(x, h) - 0.026 + 0.012 * Math.cos(a)]; }, 40, 10, [0, 0, 1]); }
  for (const x of [-0.32, -0.11, 0.11, 0.32]) K.add('lamelle', box(0.006, 0.214, 0.012, 0.002, [4, 4, 4]), [x, 0.592, F(x, 0.6) - 0.03]);
  { const z = F(0, 0.6) - 0.014; K.add('rahmen', box(0.12, 0.052, 0.012, 0.005, [6, 6, 4]), [0, 0.606, z]); K.add('matt', box(0.106, 0.039, 0.004, 0.0015, [4, 4, 4]), [0, 0.606, z + 0.0055]); for (const s of [-1, 0, 1]) K.add('stahl', box(0.007, 0.028, 0.004, 0.0015, [4, 4, 4]), [s * 0.026, 0.606, z + 0.0075], [0, 0, -0.22]); }
  for (let i = -3; i < 4; i++) K.add('fuge', box(0.13, 0.01, 0.006, 0.003, [6, 4, 4]), [i * 0.15, 0.471 - bauch(i * 0.15, 0.45) * 1.2, F(i * 0.15, 0.46) - 0.001], [0, Math.sign(i) * 0.167, 0]);
  for (const d of [1, -1]) {
    const flip = (L) => (d > 0 ? L : L.map(([x, y]) => [-x, y]).reverse()), roll = (L, n) => [...L.slice(n), ...L.slice(0, n)], A = loop(M, 1, Y0, Y1, 1e-5).map(([x, y]) => (x > M + 1e-3 ? [Math.min(M + (x - M) / (1 - M) * (rand(y) - M), rand(y)), y] : [x - 0.004, y])), Bq = loop(0.606, 0.784, 0.462, 0.722, 0.022); void roll;
    rim(K, 'lack', flip(A), flip(Bq), F, 6, 'paint'); wall(K, 'chrom', flip(Bq), F, 0.02, 0.004); const L = flip(shrink(Bq, 0.004)), q = (e) => (x, y) => F(x, y) - e; rim(K, 'chrom', L, shrink(L, 0.009), q(0.008), 1); wall(K, 'schwarz', shrink(L, 0.009), q(0.008), 0.075, 0.003); fill(K, 'matt', L, q(0.08));
    // Scheinwerfer und Blinker darunter
    const x = d * 0.695, y = 0.622, z = F(x, y) - 0.034, a = d * 0.167; B.lamp(K, [x, y, z], [Math.sin(a), 0, Math.cos(a)], 0.063, 0.045, { glass: 0.34, ring: 0.005, rm: 'stahl' }); for (const s of [1, -1]) { K.add('schwarz', box(0.16, 0.024, 0.03, 0.004, [4, 4, 4]), [x, y + s * 0.079, z - 0.008], [0, a, 0]); }
    K.add('orange', box(0.146, 0.034, 0.02, 0.006, [8, 6, 4]), [x, 0.492, F(x, 0.492) - 0.03], [0, a, 0], 'orange'); K.add('schwarz', box(0.16, 0.01, 0.045, 0.003, [4, 4, 4]), [x, 0.518, F(x, 0.518) - 0.03], [0, a, 0]);
  }
  /* Stoßfänger: um die Ecke und dort hochgezogen */
  const plan = []; for (let i = 0; i <= 26; i++) { const x = 0.752 * i / 26; plan.push([x, nose(x) + 0.03]); } { const [x0, z0] = plan[26]; for (let i = 1; i <= 10; i++) { const a = i / 10 * 1.32 + 0.168; plan.push([x0 + 0.078 * (Math.sin(a) - Math.sin(0.168)) + 0.004 * i / 10, z0 - 0.09 * (Math.cos(0.168) - Math.cos(a))]); } for (const z of [2.15, 2.12, 2.09, 2.06, 2.03]) plan.push([null, z]); }
  const pts = [...plan.slice(1).map(([x, z]) => [x === null ? null : -x, z]).reverse(), ...plan].map(([x, z], i, L) => [x === null ? (i < L.length / 2 ? -1 : 1) * (side(0.52, z) + 0.012) : x, z]), rings = pts.map(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...t), n = [-t[1] / l, t[0] / l], ax = Math.abs(x), tief = 0.02 * (1 - Math.min(1, (ax / 0.75) ** 2)), yt = 0.44 - tief + 0.168 * smooth(0.788, 0.822, ax), yb = 0.348 - tief + 0.01 * ax, h = yt - yb, c = 0.014, end = Math.min(1, Math.min(i, pts.length - 1 - i) / 1.2), D = lerp(0.03, 0.019, smooth(0.74, 0.8, ax)) * (0.75 + 0.25 * end);
    const tief2 = lerp(-0.03, -0.06, (1 - smooth(0.55, 0.72, ax))); return [[tief2, yb + 0.004], [-0.006, yb], [D * 0.45, yb + c * 0.35], [D * 0.86, yb + c], [D, yb + h * 0.36], [D, yb + h * 0.5], [D, yb + h * 0.64], [D * 0.98, yb + h * 0.77], [D * 0.93, yt - c * 1.3], [D * 0.62, yt - c * 0.35], [D * 0.1, yt], [tief2, yt]].map(([o, y]) => { let X = x + n[0] * o, Z = z + n[1] * o; if (z < 2.17) { const s = Math.sign(x), w = y > 0.53 ? lerp(side(0.53, z), side(0.62, z), (y - 0.53) / 0.09) : lerp(side(0.48, z), side(0.53, z), (y - 0.48) / 0.05 * (y < 0.48 ? 0.35 : 1)); X = s * (o < 0 ? w - 0.02 : w + 0.006 + o * 0.5); Z = z; } return [X, y, Z]; });
  }); loft(K, 'chrom', rings, true, 40);
  // Schürze darunter, Kennzeichen und runde Leuchten
  sheet(K, 'grund', (u, v) => { const s = u * 2 - 1, x = s * lerp(0.79, 0.735, v), a = Math.abs(s), y = lerp(0.36, 0.258 + 0.04 * a ** 3, v), z = lerp(nose(x) + 0.0, 2.27 - 0.33 * a ** 4, v ** 0.8) - 0.02; return [x, y, z]; }, 48, 10, [0, -0.2, 1]);
  sheet(K, 'matt', (u, v) => { const s = u * 2 - 1, x = s * 0.735, a = Math.abs(s); return [x, 0.258 + 0.04 * a ** 3, lerp(2.25 - 0.33 * a ** 4, 1.7, v)]; }, 24, 4, [0, -1, 0]);
  for (const d of [1, -1]) { const at = [d * 0.335, 0.3, nose(0.335) + 0.008]; K.add('grund', cyl(0.05, 0.042, 0.04, 36), at, [Math.PI / 2, 0, 0]); K.add('chrom', torus(0.048, 0.005, 10, 44), [at[0], at[1], at[2] + 0.02]); K.add('nebel', ball(0.046, 32).scale(1, 1, 0.3), [at[0], at[1], at[2] + 0.018]); }
  { const z = nose(0) + 0.028; K.add('schild', box(0.31, 0.15, 0.007, 0.003, [6, 6, 4]), [0, 0.292, z - 0.005], [0.07, 0, 0]); for (const s of [1, -1]) { K.add('schrift', box(0.296, 0.003, 0.004, 0.001, [4, 4, 4]), [0, 0.292 + s * 0.067, z - 0.0005 + s * 0.0047], [0.07, 0, 0]); K.add('schrift', box(0.003, 0.136, 0.004, 0.001, [4, 4, 4]), [s * 0.147, 0.292, z - 0.0005], [0.07, 0, 0]); } letters(K, 'schrift', 'DANTE', [0, 0.286, z - 0.0005], 0.07, [0.07, 0, 0]); }
  // Kragen: letzte vier Zentimeter von Haube und Kotflügeln, genau in der Form, vorn in die Maske gerollt
  for (const d of [1, -1]) { let lo = -12; while (OY + form(lo, ENDE - 0.01, 0) * Math.sin(lo * D) < Y0) lo += 0.25; const R = [[-0.044, 0.0015], [-0.036, 0], [-0.028, 0], [-0.02, 0]];
    sheet(K, 'lack', (u, v) => { const i = Math.round(u * 80), j = Math.round(v * 8), sj = ENDE + (j < 4 ? R[j][0] : -0.02), kj = form.edge(sj), a = i <= 20 ? lerp(lo, kj, i / 20) : lerp(kj, 89.99, (i - 20) / 60), k = kj, at = (s, e = 0) => { const q = form(a, s, a > k ? 1 : a < k ? -1 : 0) - e; return [q * Math.cos(a * D), OY + q * Math.sin(a * D), s - pfeil(a)]; }; if (j < 4) { const [x, y, z] = at(ENDE + R[j][0], R[j][1]); return [d * x, y, z]; } const t = (j - 3) / 5 * Math.PI / 2, [x0, y0, z0] = at(ENDE - 0.02), q = form(a, ENDE - 0.02, 0), e = 0.007, r = q - e * (1 - Math.cos(t)), x = r * Math.cos(a * D), y = Math.min(OY + r * Math.sin(a * D), j === 8 ? Y1 - 0.007 : 9); void x0; void y0; return [d * x, y, lerp(z0, F(x, y) + 0.001, Math.sin(t))]; }, 80, 8, [d * 0.5, 0.6, 0.5], 'paint', 32); }
  // Fugen von Haube und Heckdeckel: dem Rand des Deckels nachgezogen
  for (const [name, z0, z1, b] of [[/hood/, 0.92, 2.24, 0.005], [/trunk/, -2.36, -1.8, 0.008]]) for (const d of [1, -1]) { const rand = []; for (let z = z0; z < z1; z += 0.04) { let m = 0; for (const g of env.body) if (name.test(g.full) && paint(g)) for (const v of g.I) { const q = g.P[v * 3 + 2] - env.mid; if (Math.abs(q - z) < 0.025 && g.P[v * 3 + 1] - env.ground > 0.7) m = Math.max(m, d * g.P[v * 3]); } if (m > 0.3) rand.push([z, m]); } const X = kurve(rand), a0 = rand[0][0], a1 = rand[rand.length - 1][0];
    sheet(K, 'fuge', (u, v) => { const z = lerp(a0, a1, u), x = X(z) + b * 0.3 + (v - 0.5) * b; return [d * x, Math.max(top(d * x, z), top(d * (x - 0.008), z) - 0.002, top(d * (x + 0.008), z) - 0.002) + 0.0007, z]; }, 90, 1, [0, 1, 0]); }
  // Rückwand hinter Grill und Schürze
  K.add('matt', box(1.44, 0.34, 0.012, 0.004, [6, 6, 4]), [0, 0.54, 2.12]);

  /* Haube: zwei Lufthutzen mit schmalem Schlitz; Seite: schwarzes Emblem */
  for (const d of [1, -1]) { const x0 = d * 0.29, z0 = 1.26, w = 0.115; sheet(K, 'lack', (u, v) => { const x = x0 + (u * 2 - 1) * w, z = lerp(z0, z0 - 0.17, v), e = Math.min(1, Math.min(u, 1 - u) * 9), h = 0.02 * (1 - v) ** 1.4 * smooth(0, 1, e); return [x, top(x, z) + h - (e < 0.02 || v === 1 ? 0.002 : 0), z]; }, 36, 12, [0, 1, 0], 'paint'); sheet(K, 'fuge', (u, v) => { const x = x0 + (u * 2 - 1) * w, e = Math.min(1, Math.min(u, 1 - u) * 9), h = 0.02 * smooth(0, 1, e); return [x, top(x, z0) - 0.001 + (h + 0.0005) * v, z0 + 0.0006]; }, 36, 2, [0, 0, 1]); }
  for (const d of [1, -1]) { const z = 2.0, y = 0.655, x = side(y, z), a = Math.atan2(side(y, z - 0.03) - side(y, z + 0.03), 0.06); K.add('schwarz', box(0.012, 0.058, 0.062, 0.004, [4, 6, 6]), [d * (x + 0.003), y, z], [0, d * -a, 0]); K.add('rahmen', box(0.004, 0.03, 0.034, 0.0015, [4, 4, 4]), [d * (x + 0.0095), y, z], [0, d * -a, 0]); }
  K.add('stahl', cyl(0.009, 0.014, 0.022, 20), [0.722, top(0.722, 0.81) + 0.008, 0.81]); K.add('stahl', cyl(0.0014, 0.0026, 0.6, 10), [0.722, top(0.722, 0.81) + 0.31, 0.81], [0, 0, 0.02]);
  // Türfugen: Lage im umgeformten Blech messen, mit einer dunklen Naht nachziehen
  const tuer = [[0.62, 0.84], [-0.58, -0.42]].map(([z0, z1]) => { const L = []; for (let y = 0.28; y < 0.84; y += 0.01) { const w = [], n = Math.round((z1 - z0) / 0.001); for (let i = 0; i <= n; i++) w.push(side(y, z0 + i * 0.001)); let m = 0, c = 0; for (let i = 12; i < n - 12; i++) if (Math.min(w[i - 12], w[i + 12]) - w[i] > 0.006) { m++; c += z0 + i * 0.001; } if (m && m < 14) L.push([y, c / m]); } return L.map(([y], i) => { const w = L.slice(Math.max(0, i - 2), i + 3).map((p) => p[1]).sort((a, b) => a - b); return [y, w[w.length >> 1]]; }); });
  for (const [i, L] of tuer.entries()) { console.log('Türfuge', i, L.length, JSON.stringify(L.filter((_, j) => j % 6 === 0).map((p) => p.map((v) => +v.toFixed(3))))); if (L.length < 8) continue; const Z = kurve(L), y0 = L[0][0], y1 = L[L.length - 1][0]; for (const d of [1, -1]) sheet(K, 'fuge', (u, v) => { const y = lerp(y0, y1, u), z = Z(y); return [d * (Math.max(side(y, z - 0.011), side(y, z + 0.011)) + 0.0007), y, z + (v - 0.5) * 0.0055]; }, 90, 1, [d, 0, 0]); }
  // Plüschwürfel am Innenspiegel: Schnur über den Spiegelfuß, Augen auf allen Seiten
  for (const [x, y, z, r] of [[-0.018, 1.045, 0.331, 0.35], [0.03, 1.01, 0.335, -0.5]]) { const s = 0.021, M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, r, 0.12)), V(1, 1, 1)); K.add('wuerfel', box(2 * s, 2 * s, 2 * s, 0.006, [6, 6, 6]), 0, M); const t = s * 0.52, U = [[[0, 0]], [[-t, -t], [t, t]], [[-t, -t], [0, 0], [t, t]], [[-t, -t], [t, -t], [-t, t], [t, t]], [[-t, -t], [t, -t], [-t, t], [t, t], [0, 0]], [[-t, -t], [t, -t], [-t, 0], [t, 0], [-t, t], [t, t]]], e = s + 0.0002; [[0, 1, 2], [0, -1, 2], [1, 1, 0], [1, -1, 0], [2, 1, 0], [2, -1, 1]].forEach(([k, sg], i) => { for (const [a, b] of U[[0, 5, 1, 4, 2, 3][i]]) { const p = [0, 0, 0]; p[k] = sg * e; p[(k + 1) % 3] = a; p[(k + 2) % 3] = b; const g = ball(0.0042, 10); g.scale(...[0, 1, 2].map((j) => (j === k ? 0.2 : 1))).translate(...p); K.add('auge', g, 0, M); } }); K.add('wuerfel', tube([[x, y + s, z], [(x * 2 + 0.006) / 3, (y + 1.155 + 0.031) / 2, z - 0.002], [0.006, 1.155 + 0.031, 0.326]], 0.0015, 10, 6)); }
  /* Räder: schwarze Stahlfelge, heller Ring, Chromkappe */
  for (const k of ['FL', 'FR', 'RL', 'RR']) replace(env, k, (T, H, { x, y, z, side: s }) => { Object.assign(T.mats, { felge: [null, '#2a221e', 0.45, 0.5], weisswand: [null, '#8c8372', 0.1, 0.6], kappe: [null, '#85868a', 0.92, 0.3] }); const w = env.wheels[k].w, o = { R: 0.328, rim: 0.186, w: w - 0.002, dish: 0.056, holes: 8, nuts: 5, cap: 0, hub: 0.092, blocks: 0, grooves: 5 };
    steelWheel(T, x, y, z, s, o); drum(H, x, y, z, s, o); const f = x + s * (w / 2 * 0.8); T.add('kappe', ball(0.1, 52).scale(0.34, 1, 1), [f - s * 0.036, y, z]); T.add('kappe', cyl(0.1, 0.106, 0.03, 56).rotateZ(-s * Math.PI / 2), [f - s * 0.05, y, z]); T.add('kappe', torus(0.1055, 0.005, 10, 64).rotateY(Math.PI / 2), [f - s * 0.05, y, z]);
    const P = [], I = [], h = w / 2, R = [[0.188, -0.02], [0.19, -0.002], [0.194, 0.006], [0.201, h * 0.06 + 0.005], [0.21, h * 0.12 + 0.005], [0.222, h * 0.155 + 0.004], [0.234, h * 0.178 + 0.0026], [0.2375, h * 0.178 - 0.003]], c = R.length; for (let i = 0; i <= 80; i++) for (const [r, e] of R) P.push(f + s * e, y + Math.sin(i / 80 * Math.PI * 2) * r, z + Math.cos(i / 80 * Math.PI * 2) * r); for (let i = 0; i < 80; i++) for (let j = 0; j < c - 1; j++) { const a = i * c + j, b = a + c; s < 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } T.add('weisswand', B.raw(P, I)); });
}
export function build(name, env) { const K = new Kit(name); mirado(K, env); return K.out(env); }

