/* Race – PUBG Dacia (Dacia 1300/1310): das Modell trägt ein einziges, unscharfes Bild für alles. Hier bekommt jedes Teil seinen
 * eigenen Werkstoff (Kunstleder, Karostoff, Teppich, Himmel, Chrom, Gummi), die Front die eckigen Scheinwerfer des 1310, dazu
 * Dachträger, Lüftungsschlitze, zweiter Außenspiegel, Gummimatten und Radkästen. cars.json: kit = diese Datei, parts = "dacia". */
import { Kit, V, box, cyl, ball, torus, tube, skinOf, wells, seam, gauge, mirror } from './race_bus_parts.mjs';
import * as THREE from '../race/vendor/three.module.js';
import { cast } from './race_ao.mjs';
import { split, twinned } from './race_kit_split.mjs';
const inside = (s, b) => [0, 1, 2].every((k) => s.lo[k] >= b[k] - 0.006 && s.hi[k] <= b[k + 3] + 0.006), sym = (s) => ({ lo: [Math.min(Math.abs(s.lo[0]), Math.abs(s.hi[0])), s.lo[1], s.lo[2]], hi: [Math.max(Math.abs(s.lo[0]), Math.abs(s.hi[0])), s.hi[1], s.hi[2]] });
const arch = (c, n) => Math.abs(c[0]) < 0.79 && Math.abs(n[0]) < 0.6 && Math.hypot(c[1] - 0.293, Math.abs(c[2]) - 1.208) < 0.36;   // Radlauf von innen
function dacia(K, env) {
  Object.assign(K.mats, {
    lack: [null, '#ffffff', 0.3, 0.4], fehlt: [null, '#ff00ff', 0, 0.5], dash: ['grain', '#57463a'], sitz: ['leather', '#7a5436'], stoff: ['tweed', '#b59a78'], tuer: ['leather', '#6b4b36'], tuer2: ['tweed', '#a08767'], himmel: ['perf', '#d8cdb6'], saeule: ['leather', '#b8aa92'], teppich: ['carpet', '#6d5a48'],
    matte: ['plastic', '#17181a'], griff: ['plastic', '#1c1a19'], blech: [null, '#c9ccd0', 0.95, 0.24], gummi: [null, '#101012', 0, 0.62], grill: [null, '#15161a', 0.1, 0.42], unten: [null, '#1b1a19', 0.1, 0.9], schild: [null, '#d9d9d2', 0, 0.42], auspuff: [null, '#6a6460', 0.8, 0.5], leiste: [null, '#7c5a36', 0.1, 0.4], linse: [null, '#dfe6ea', 0.1, 0.06], traeger: [null, '#25262a', 0.5, 0.42]
  });
  const rest = (g) => /\|rest$/.test(g.full);
  twinned(env, rest, [0.69, 0.84, 0.44, 0.88, 0.98, 0.68]);   // rechter Außenspiegel
  split(K, env, rest, (s) => {
    const { c, n, t } = s, q = sym(s), ax = Math.abs(c[0]), out = n[0] * Math.sign(c[0]), at = (...b) => inside(q, b), all = (...b) => inside(s, b);
    if (c[2] < -2.02 && c[1] > 0.4 && c[1] < 0.76 && ax < 0.66 && n[2] < -0.25 && t > 40) return s.hi[2] - s.lo[2] < 0.05 && s.hi[0] - s.lo[0] > 0.3 && s.hi[0] - s.lo[0] < 0.6 ? 'schild' : at(0.35, 0.51, -2.21, 0.69, 0.66, -2.1) || at(0, 0.4, -2.25, 0.76, 0.51, -1.9) ? null : 'lack|paint';   // Heckblech um das Kennzeichen
    if (c[2] > 1.85 && c[1] > 0.4 && c[1] < 0.475 && n[2] > 0.2 && ax > 0.24 && t > 200) return 'lack|paint';   // Blech unter dem Grill
    if (at(0, 0.71, 0.5, 0.12, 0.83, 0.6) && t < 400) return false;   // Schalter: weichen dem Radio (fitout-dacia.js)
    /* Innenraum */
    if (all(0.2, 0.6, 0.29, 0.57, 0.95, 0.43)) { const r = Math.hypot(c[0] - 0.386, (c[1] - 0.781) / 0.955); return r > 0.142 ? 'griff' : 'blech'; }   // Lenkrad
    if (at(0.03, 0.27, -0.4, 0.58, 0.96, 0.31)) return Math.abs(ax - 0.308) < 0.17 && c[1] < 0.87 && c[1] > 0.4 && c[2] < 0.24 && (n[1] > 0.3 || n[2] > 0.3) ? 'stoff' : 'sitz';
    if (at(0, 0.54, 0.55, 0.69, 0.93, 0.83)) return 'dash';
    if (all(0.21, 0.79, 0.55, 0.53, 0.905, 0.62)) return c[2] > 0.572 && n[2] < -0.8 ? 'gummi' : 'blech';   // Uhren
    if (all(0.3, 0.655, 0.43, 0.47, 0.79, 0.565)) return 'griff';
    if (at(0, 0.27, -0.11, 0.151, 0.565, 0.86)) return 'tuer';   // Mittelkonsole
    if (at(0, 0.38, 0.32, 0.063, 0.465, 0.48)) return 'griff'; if (at(0, 0.45, 0.37, 0.03, 0.53, 0.43)) return 'griff';
    if (at(0, 0.375, -0.04, 0.02, 0.435, 0.26)) return 'blech';
    if (at(0, 1.23, 0.2, 0.55, 1.33, 0.33) && t < 120) return at(0, 1.23, 0.25, 0.02, 1.33, 0.31) ? 'griff' : false;   // Spiegelhalter; Sonnenblenden kommen unten neu, hochgeklappt
    if (all(-0.08, 1.2, 0.2, 0.1, 1.29, 0.31)) return 'griff';
    if (at(0.6, 0.62, -0.75, 0.7, 0.84, 0.36)) return 'griff';   // Armlehnen und Griffe innen
    if (at(0.55, 0.26, -0.29, 0.705, 1.34, -0.15)) return out > 0.5 ? 'gummi' : c[1] > 0.87 ? 'saeule' : 'tuer';
    if (at(0.65, 0.28, -1.11, 0.82, 0.95, 0.8) && t > 60 && s.lo[1] < 0.35) return out > 0.45 && ax > 0.72 ? 'lack|paint' : out > 0.2 || n[1] < -0.6 ? 'gummi' : c[1] > 0.64 ? 'tuer' : 'tuer2';
    if (at(0.58, 0.85, -1.06, 0.705, 1.34, 0.61)) return out > 0.35 ? 'gummi' : out < -0.3 ? 'saeule' : 'gummi';
    if (at(0, 0.19, -1.57, 0.82, 1.395, 0.92) && t > 1500) return out > 0.45 && ax > 0.72 && c[1] < 0.6 ? 'lack|paint' : c[2] > 0.5 && c[1] < 1 && c[1] > 0.5 ? 'dash' : c[1] > 1.17 && ax < 0.56 && n[1] < -0.6 ? 'himmel' : c[1] < 0.56 && n[1] > 0.45 && c[2] > -0.5 ? 'teppich' : c[1] < 0.35 ? 'unten' : c[1] > 0.87 && c[2] < -1 && n[1] > 0.5 ? 'teppich' : c[1] > 0.89 ? 'saeule' : c[2] < -0.5 ? (ax > 0.09 && ax < 0.53 && c[1] < 0.84 && c[2] < -0.56 && c[2] > -1.05 ? 'stoff' : 'sitz') : 'tuer';
    if (at(0, 0.3, -2.23, 0.7, 1.38, -1.06) && t > 140) return c[2] > -1.6 && c[1] > 0.9 ? (n[1] < -0.3 ? 'himmel' : 'saeule') : 'unten';
    if (at(0.65, 0.8, -0.22, 0.75, 0.93, 0.73) || at(0.65, 0.8, -1.06, 0.73, 0.93, -0.18)) return 'gummi';
    if (at(0, 0.7, 0.53, 0.7, 0.79, 0.57)) return false;   // Schalter: weichen dem Radio (fitout-dacia.js)
    /* Außen */
    if (at(0.7, 0.84, 0.44, 0.88, 0.98, 0.68)) return 'blech';
    if (at(0, 0.32, 1.7, 0.77, 0.44, 2.07) || at(0, 0.4, -2.25, 0.76, 0.51, -1.9)) return Math.abs(n[1]) < 0.55 && Math.abs(c[1] - (c[2] > 0 ? 0.375 : 0.45)) < 0.021 ? 'gummi' : 'blech';   // Stoßstangen mit Gummileiste
    if (at(0.35, 0.5, 1.84, 0.7, 0.68, 1.93)) return false;   // runde Scheinwerfer: weichen den eckigen
    if (at(0, 0.5, 1.88, 0.34, 0.66, 1.97)) return 'grill';
    if (at(0, 0.47, 1.76, 0.73, 0.7, 2.03)) return 'grill';
    if (at(0.35, 0.51, -2.21, 0.69, 0.66, -2.1)) return 'blech';   // Fassung der Rückleuchten
    if (at(0.73, 0.77, -1.09, 0.775, 0.825, 0.07)) return 'blech';   // Türgriffe
    if (at(0, 0.9, 0.7, 0.54, 1.0, 0.88)) return 'gummi';   // Wischer
    if (at(0, 1.35, -0.17, 0.01, 1.54, 0.21)) return 'gummi';
    if (at(0, 0.15, 1.05, 0.65, 0.43, 1.36) || at(0, 0.15, -1.38, 0.65, 0.43, -1.08)) return 'unten';
    if (at(0.35, 0.23, -2.11, 0.54, 0.34, -1.59)) return 'auspuff';
    if (c[1] < 0.3 && ax < 0.7) return 'unten';
    if (at(0.18, 0.32, -2.2, 0.34, 0.42, -2.12)) return 'gummi';   // Nebel- und Rückfahrlicht
    if (s.hi[2] - s.lo[2] < 0.05 && s.hi[0] - s.lo[0] > 0.3 && s.hi[0] - s.lo[0] < 0.6) return 'schild';
    if (at(0, 0.18, -2.24, 0.83, 0.72, 2.0)) return c[2] > -2 && (n[1] < -0.85 || out * 0.9 + n[2] * Math.sign(c[2]) < -0.15) || arch(c, n) ? 'unten' : 'lack|paint';   // Schweller und Schürzen
    if (c[1] > 0.8 && c[2] > 0.8 && n[1] > 0.3) return 'lack|paint';
    if (ax > 0.6 && c[1] > 0.95 && c[2] < -1) { return 'lack|paint'; }   // Lüftungsgitter der C-Säule: kommt unten neu
    if (all(-0.7, 0.67, 0.96, 0.7, 0.9, 2.03) || all(-0.66, 0.7, -2.23, 0.66, 1, -1.53)) return n[1] > 0.3 ? 'lack|paint' : 'unten';   // Hauben von innen
    if (at(0, 0.35, -2.24, 0.14, 0.55, -2.1) || at(0, 0.3, 1.9, 0.3, 0.45, 2.1)) return 'schild';
    if (at(0, 0.23, 0.3, 0.83, 1.32, 2)) return c[1] > 0.86 && c[2] < 0.95 ? (n[2] < 0 ? 'saeule' : 'gummi') : out > 0.6 && ax > 0.7 ? 'lack|paint' : 'unten';
    if (c[1] < 0.4 && ax < 0.72) return 'unten';
    if (Math.max(...[0, 1, 2].map((k) => s.hi[k] - s.lo[k])) < 0.09) return 'blech';
    return out > 0.4 ? 'lack|paint' : 'unten';
  }, [[1, 0.89, [-0.83, 0.6, -1.7, 0.83, 1.2, 0.7]], [1, 1, [-0.83, 0.8, 0.4, 0.83, 1.3, 1]], [2, 0.5, [-0.83, 0.5, 0.2, 0.83, 1.1, 0.9]], ...[0.138, 0.478].flatMap((x) => [[0, x, [0.03, 0.3, -0.4, 0.6, 0.96, 0.31]], [0, -x, [-0.6, 0.3, -0.4, -0.03, 0.96, 0.31]]]), [1, 0.87, [-0.6, 0.8, -0.4, 0.6, 0.93, 0.1]], [2, 0.24, [-0.6, 0.3, 0.1, 0.6, 0.6, 0.31]], ...[0.09, 0.53].flatMap((x) => [[0, x, [-0.7, 0.3, -1.3, 0.7, 1, -0.4]], [0, -x, [-0.7, 0.3, -1.3, 0.7, 1, -0.4]]]), [1, 0.84, [-0.7, 0.5, -1.4, 0.7, 1, -0.6]], [2, -0.56, [-0.7, 0.3, -0.7, 0.7, 0.6, -0.5]], [1, 0.64, [-0.83, 0.5, -1.12, 0.83, 0.8, 0.82]]]);
  split(K, env, (g) => /\|lack$/.test(g.full), ({ c, n }) => { const ax = Math.abs(c[0]); if (arch(c, n)) return 'unten'; if (ax > 0.56 && ax < 0.72 && c[2] > -0.3 && c[2] < -0.14 && c[1] > 0.28 && n[0] * Math.sign(c[0]) < 0.3) return c[1] > 0.87 ? 'saeule' : 'tuer'; return n[0] * Math.sign(c[0]) < -0.25 && ax > 0.56 && ax < 0.72 && c[1] > 0.3 && c[2] > -1.12 && c[2] < 0.65 ? (c[1] > 0.87 ? 'saeule' : 'tuer') : null; });
  split(K, env, (g) => /\|(glass|Lights_front.*)$/.test(g.full), (s) => (inside(sym(s), [0.35, 0.5, 1.84, 0.7, 0.68, 1.95]) ? false : null));
  split(K, env, () => true, (s) => (inside(s, [0.065, 0.738, 0.545, 0.09, 0.78, 0.562]) ? false : null));   // Schalterwippe, die mit dem Lack im selben Bildfeld liegt
  // eckige Scheinwerfer: schwarzer Rahmen, Spiegel mit Steg, Streuscheibe mit Riffelung
  for (const d of [1, -1]) { const M = V(0, 0, 0), a = d * 0.16, c = Math.cos(a), sn = Math.sin(a), at = (x, y, z) => [d * 0.518 + x * c + z * sn, 0.5905 + y, 1.884 + z * c - x * sn], put = (m, g, x, y, z, role) => K.add(m, g, at(x, y, z), [0, a, 0], role); void M;
    const W = 0.292, H = 0.128; for (const s of [1, -1]) { put('blech', box(W + 0.022, 0.011, 0.05, 0.004, [6, 4, 4]), 0, s * (H / 2 + 0.005), 0.012); put('blech', box(0.011, H + 0.012, 0.05, 0.004, [4, 6, 4]), s * (W / 2 + 0.005), 0, 0.012); put('mirrorbowl', box(W / 2 - 0.006, H - 0.004, 0.012, 0.03, [16, 12, 4], (v) => { v.z -= 0.03 * Math.cos(v.x / (W / 2) * Math.PI) * Math.cos(v.y / H * Math.PI); }), s * W / 4, 0, 0.004); put('chrome', cyl(0.02, 0.022, 0.02, 24), s * W / 4, 0, -0.012); put('glow', ball(0.016, 16), s * W / 4, 0, 0.0); }
    put('grill', box(0.008, H, 0.03, 0.003, [4, 4, 4]), 0, 0, 0.012); put('grill', box(W + 0.02, H + 0.01, 0.01, 0.004, [4, 4, 4]), 0, 0, -0.036); put('linse', box(W, H, 0.012, 0.005, [40, 8, 4], (v) => { v.z += 0.0016 * Math.cos(v.x * 420); }), 0, 0, 0.03, 'clear'); }
  // Spiegelgläser in den Gehäusen des Modells
  for (const d of [1, -1]) K.add('mirror', new THREE.CircleGeometry(1, 40).scale(0.0505, 0.041, 1), [d * 0.8015, 0.921, 0.4742], new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(-d * 0.33, 0.08, -0.94).normalize()), 'mirror');
  mirror(K, [0.0125, 1.2432, 0.2478], [0.26, -0.18, -0.95], 0.142, 0.047, null, 0.008);
  // Lüftungsgitter der C-Säule
  const haut = skinOf(env, (g) => g.role === 'paint'); for (const d of [1, -1]) for (let i = 0; i < 9; i++) { const y = 1.235 - i * 0.026, z = -1.035 - i * 0.0125 - (i > 4 ? (i - 4) * 0.004 : 0), x = 1 - cast(haut, d, y, z, -d, 1e-6, 1e-6, 0.6), e = 1 - cast(haut, d, y - 0.02, z, -d, 1e-6, 1e-6, 0.6); K.add('grill', box(0.006, 0.013, 0.042, 0.002, [4, 4, 4]), [d * (x + 0.0034), y, z], [0, 0, d * Math.atan2(e - x, 0.02)]); }
  // Schlitze vor der Frontscheibe, Dachträger auf vier Füßen
  const skin = skinOf(env, (g) => g.role === 'paint'), top = (x, z) => 2 - cast(skin, x, 2, z, 1e-6, -1, 1e-6, 1.6);
  for (let i = 0; i < 15; i++) { const x = (i - 7) * 0.055, z = 0.985 - 0.14 * x * x; const y = top(x, z), e = top(x, z + 0.02); K.add('gummi', box(0.034, 0.003, 0.013, 0.001, [4, 4, 4]), [x, y + 0.0004, z], [Math.atan2(y - e, 0.02), 0, 0]); }
  const R = [], hy = (x, z) => top(x, z) + 0.075, zs = [-0.86, -0.66, -0.46, -0.26, -0.06]; for (const s of [1, -1]) { K.add('traeger', tube([[s * 0.47, hy(0.47, -0.9), -0.9], [s * 0.47, hy(0.47, -0.6), -0.6], [s * 0.47, hy(0.47, -0.3), -0.3], [s * 0.47, hy(0.47, -0.02), -0.02]], 0.0105, 30, 12)); K.add('traeger', tube([[s * 0.47, hy(0.47, -0.88) + 0.06, -0.88], [s * 0.47, hy(0.47, -0.45) + 0.06, -0.45], [s * 0.47, hy(0.47, -0.04) + 0.06, -0.04]], 0.008, 30, 10)); for (const z of [-0.86, -0.46, -0.06]) { K.add('traeger', tube([[s * 0.47, hy(0.47, z) + 0.06, z], [s * 0.47, hy(0.47, z), z]], 0.007, 4, 10)); K.add('traeger', tube([[s * 0.47, hy(0.47, z), z], [s * 0.53, hy(0.47, z) - 0.05, z], [s * 0.565, top(0.565, z) + 0.004, z]], 0.009, 14, 10)); K.add('gummi', box(0.05, 0.012, 0.045, 0.004, [4, 4, 4]), [s * 0.565, top(0.565, z) + 0.006, z], [0, 0, -s * 0.35]); } }
  for (const z of zs) { K.add('traeger', tube([[-0.47, hy(0.47, z), z], [0, hy(0.47, z) + 0.004, z], [0.47, hy(0.47, z), z]], 0.0075, 20, 10)); R.push(z); } for (const z of [-0.88, -0.04]) K.add('traeger', tube([[-0.47, hy(0.47, z) + 0.06, z], [0, hy(0.47, z) + 0.064, z], [0.47, hy(0.47, z) + 0.06, z]], 0.008, 20, 10));
  for (const d of [1, -1]) { K.add('saeule', box(0.34, 0.017, 0.125, 0.007, [8, 4, 8]), [d * 0.3, 1.304, 0.262], [0.17, 0, -d * 0.04]); K.add('blech', cyl(0.004, 0.004, 0.37, 12), [d * 0.3, 1.2965, 0.326], [0, 0, Math.PI / 2 - d * 0.04]); }
  // Gummimatten mit Riffeln
  for (const s of [1, -1]) for (const [z, l, y] of [[0.36, 0.42, 0.283], [-0.58, 0.26, 0.283]]) { K.add('matte', box(0.36, 0.012, l, 0.006, [6, 4, 6]), [s * 0.34, y + 0.012, z]); for (let i = 0; i < 11; i++) K.add('matte', box(0.012, 0.007, l - 0.05, 0.003, [4, 4, 4]), [s * 0.34 + (i - 5) * 0.03, y + 0.02, z]); }
  wells(K, env, skin, 0.5, 0.75, 0.42, [0.75, 0.9], 0.1);
}
const KITS = { dacia };
export function build(name, env) { const K = new Kit(name); KITS[name](K, env); return K.out(env); }
