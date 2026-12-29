/* Race – PUBG Dacia (Dacia 1300/1310): das Modell trägt ein einziges, unscharfes Bild für alles. Hier bekommt jedes Teil seinen
 * eigenen Werkstoff (Kunstleder, Karostoff, Teppich, Himmel, Chrom, Gummi), die Front die eckigen Scheinwerfer des 1310, dazu
 * Dachträger, Lüftungsschlitze, zweiter Außenspiegel, Gummimatten und Radkästen. cars.json: kit = diese Datei, parts = "dacia". */
import * as B from './race_bus_parts.mjs';
import { Kit, V, box, cyl, ball, torus, tube, skinOf, wells, seam, gauge, mirror, frame } from './race_bus_parts.mjs';
import * as THREE from '../race/vendor/three.module.js';
import { cast, occluder } from './race_ao.mjs';
import { split, twinned, pieces } from './race_kit_split.mjs';
import * as P2 from './race_kit_paint.mjs';
import { steelWheel, drum, replace } from './race_kit_wheels.mjs';
const inside = (s, b) => [0, 1, 2].every((k) => s.lo[k] >= b[k] - 0.006 && s.hi[k] <= b[k + 3] + 0.006), sym = (s) => ({ lo: [Math.min(Math.abs(s.lo[0]), Math.abs(s.hi[0])), s.lo[1], s.lo[2]], hi: [Math.max(Math.abs(s.lo[0]), Math.abs(s.hi[0])), s.hi[1], s.hi[2]] });
const arch = (c, n) => Math.abs(c[0]) < 0.79 && Math.abs(n[0]) < 0.6 && Math.hypot(c[1] - 0.293, Math.abs(c[2]) - 1.208) < 0.36;   // Radlauf von innen
const P2raw = (P, I) => B.raw(P, I);
// Front des 1310er aus grauem Kunststoff: Maske mit sechseckigen Lampenfenstern und schmalem Grill, breite gerippte Stoßfänger, graue Türbänder, Stahlräder
const FX = [0, 0.2, 0.35, 0.5, 0.6, 0.7, 0.765, 0.8], FZ = [2.004, 1.991, 1.966, 1.927, 1.896, 1.856, 1.81, 1.78], face = (x) => { x = Math.min(0.799, Math.abs(x)); let i = 0; while (i < FX.length - 2 && x > FX[i + 1]) i++; const h = FX[i + 1] - FX[i], m = (k) => (k <= 0 ? 0 : k >= FX.length - 1 ? (FZ[k] - FZ[k - 1]) / (FX[k] - FX[k - 1]) : (FZ[k + 1] - FZ[k - 1]) / (FX[k + 1] - FX[k - 1])), t = (x - FX[i]) / h, a = 1 - t; return (1 + 2 * t) * a * a * FZ[i] + t * a * a * h * m(i) + t * t * (3 - 2 * t) * FZ[i + 1] - t * t * a * h * m(i + 1); };
const round2 = (P, r) => { const s = new THREE.Shape(), n = P.length; P.forEach((p, i) => { const k = (o) => { const d = Math.hypot(o[0] - p[0], o[1] - p[1]), t = Math.min(0.48, (p[2] || r) / d); return [p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t]; }, x = k(P[(i + n - 1) % n]), y = k(P[(i + 1) % n]); if (i) s.lineTo(...x); else s.moveTo(...x); s.quadraticCurveTo(p[0], p[1], ...y); }); s.closePath(); return s; };
const flat = (sh, d, z, b = 0.005) => { const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 8 }); g.deleteAttribute('uv'); return P2.slices(P2.soup(g.translate(0, 0, z - d + b)), 0, -0.78, 0.78, 0.03); };
function aussen(K, env) {
  split(K, env, (g) => /Lights_front|Blink|Fog_light/.test(g.full), ({ c }) => (c[2] > 1.7 || (c[1] < 0.42 && c[2] < -2) ? false : null)); P2.drop(env, (g) => /Reverse/.test(g.full), [-1, 0, -3, 1, 1, -2]);
  { // altes Blech hinter Maske und Stoßfänger gerade herausschneiden, darunter ein glattes Schürzenblech
    const heck = (c) => c[2] < -2.03 && c[1] > 0.36 && c[1] < 0.535, ctr = (t) => [0, 1, 2].map((i) => (t.p[0][i] + t.p[1][i] + t.p[2][i]) / 3), hole = (S) => { let W = S; const keep = []; for (const f of [(x, y, z) => z - face(x) + 0.05, (x, y) => y - 0.41, (x, y) => 0.703 - y, (x) => 0.785 - Math.abs(x)]) { const [a, b] = P2.clip(W, f); W = a; keep.push(...b); } return keep; };
    const near = ({ p }) => p.some((q) => q[2] > 1.65) && p.some((q) => q[1] < 0.72) && p.some((q) => q[1] > 0.4), P1 = P2.take(env, (g) => g.role === 'paint', near); P2.put(K, 'lack', hole(P1), 'paint'); P2.take(env, (g) => g.role !== 'paint', ({ c }) => (Math.abs(c[0]) < 0.785 && c[1] > 0.41 && c[1] < 0.703 && c[2] > face(c[0]) - 0.085)); P2.take(env, (g) => !/^(paint|tail)$/.test(g.role), ({ c }) => heck(c));
    for (const k of [...K.parts.keys()]) if (/^(lack|unten|grill|gummi|blech)\|/.test(k)) { const [m, role] = k.split('|'), S = P2.parts(K, k); P2.put(K, m, m === 'lack' ? [...S.filter((t) => !near(t)), ...hole(S.filter(near))] : hole(S).filter((t) => !heck(ctr(t))), role); }
    P2.put(K, 'lack', P2.bend(flat(round2([[-0.745, 0.4, 0.02], [0.745, 0.4, 0.02], [0.745, 0.492, 0.02], [-0.745, 0.492, 0.02]], 0.02), 0.04, -0.012, 0.004), face), 'paint'); }
  const side = (P) => [...P.map(([x, y, r]) => [x, y, r])], lampe = side([[0.363, 0.592], [0.408, 0.671], [0.7, 0.671, 0.03], [0.744, 0.625, 0.03], [0.744, 0.556, 0.03], [0.7, 0.512, 0.03], [0.408, 0.512]]), neg = (P) => P.map(([x, y, r]) => [-x, y, r]).reverse(), grill = [[-0.318, 0.515], [0.318, 0.515], [0.318, 0.668], [-0.318, 0.668]], out = [[-0.72, 0.482, 0.05], [0.72, 0.482, 0.05], [0.775, 0.535, 0.05], [0.775, 0.655, 0.05], [0.72, 0.706, 0.05], [-0.72, 0.706, 0.05], [-0.775, 0.65, 0.05], [-0.775, 0.535, 0.05]];
  const m = round2(out, 0.03); for (const h of [lampe, neg(lampe), grill]) m.holes.push(round2(h, 0.012)); P2.put(K, 'maske', P2.bend(flat(m, 0.06, 0), face)); P2.put(K, 'tafel', P2.bend(flat(round2(out.map(([x, y, r]) => [x * 0.985, 0.591 + (y - 0.591) * 0.9, r]), 0.03), 0.012, -0.045, 0.002), face));
  for (const s of [1, -1]) { K.add('gummi', tube([[s * 0.34, 0.487, face(0.34) + 0.0005], [s * 0.34, 0.6, face(0.34) + 0.0005], [s * 0.34, 0.696, face(0.34) + 0.0005]], 0.0035, 8, 6)); const x = s * 0.6, w = -Math.atan((face(0.62) - face(0.58)) / 0.04) * s, M = new THREE.Matrix4().makeRotationY(w).setPosition(x, 0.59, face(0.6) - 0.02), put = (mm, g, a, b, c, r) => K.add(mm, g, 0, M.clone().multiply(new THREE.Matrix4().makeTranslation(a, b, c)), r); put('tafel', box(0.226, 0.132, 0.05, 0.03, [10, 10, 6]), 0, 0, -0.012); put('mirrorbowl', box(0.196, 0.104, 0.012, 0.03, [14, 10, 4], (v) => { v.z -= 0.022 * Math.cos(v.x / 0.1 * 1.5) * Math.cos(v.y / 0.055 * 1.5); }), 0, 0, 0.014); put('glow', ball(0.014, 14), 0, 0, 0.006); put('chrome', cyl(0.017, 0.019, 0.016, 20).rotateX(Math.PI / 2), 0, 0, 0.002); put('linse', box(0.204, 0.112, 0.014, 0.03, [36, 10, 4], (v) => { v.z += 0.0012 * Math.cos(v.x * 420) + 0.008 * (1 - (v.x / 0.1) ** 2); }), 0, 0, 0.019, 'clear'); }
  for (let i = 0; i < 4; i++) P2.put(K, 'grill', P2.bend(P2.slices(P2.soup(box(0.628, 0.0065, 0.026, 0.002, [4, 4, 4]), [0, 0.659 - i * 0.0125, -0.018]), 0, -0.3, 0.3, 0.04), face)); P2.put(K, 'maske', P2.bend(P2.slices(P2.soup(box(0.626, 0.094, 0.012, 0.004, [6, 6, 4]), [0, 0.5655, -0.022], [-0.16, 0, 0]), 0, -0.3, 0.3, 0.04), face)); K.add('grill', cyl(0.017, 0.017, 0.01, 6).rotateX(Math.PI / 2), [0, 0.643, face(0) - 0.004]);
  // Stoßfänger
  const rib = [[0, 0.448], [-0.007, 0.445], [-0.007, 0.439], [0, 0.436], [0.001, 0.426], [-0.006, 0.423], [-0.006, 0.417], [0.001, 0.414], [0.002, 0.404], [-0.005, 0.401], [-0.005, 0.395], [0.003, 0.392]], up = (q) => (q.z > 0 ? Math.max(0, Math.min(1, (Math.abs(q.x) - 0.74) / 0.03)) * Math.max(0, Math.min(1, (q.z - 1.6) / 0.03)) * Math.max(0, Math.min(1, (1.83 - q.z) / 0.03)) * 0.055 : 0);
  const prof = (_, q) => { const u = up(q); return [[-0.05, 0.3], [-0.075, 0.45], [-0.05, 0.472 + u], [-0.012, 0.472 + u], [-0.002, 0.463 + u], ...rib, [0.004, 0.375], [-0.002, 0.355], [-0.028, 0.315], [-0.045, 0.298], [-0.05, 0.3]]; }, put2 = (path) => { const S = P2.soup(P2.along(path, prof, 110, 32)), [o, u] = P2.clip(S, (x, y) => y - 0.388); P2.put(K, 'grau', o); P2.put(K, 'grau2', u); };
  put2([[-0.806, 1.575], [-0.812, 1.7], [-0.808, 1.79], [-0.785, 1.88], [-0.72, 1.965], [-0.6, 2.022], [-0.35, 2.085], [0, 2.112], [0.35, 2.085], [0.6, 2.022], [0.72, 1.965], [0.785, 1.88], [0.808, 1.79], [0.812, 1.7], [0.806, 1.575]]); put2([[0.8, -1.57], [0.795, -1.75], [0.79, -1.95], [0.765, -2.08], [0.68, -2.165], [0.5, -2.205], [0, -2.235], [-0.5, -2.205], [-0.68, -2.165], [-0.765, -2.08], [-0.79, -1.95], [-0.795, -1.75], [-0.8, -1.57]]);
  for (const s of [1, -1]) { K.add('orangeblock', ball(0.02, 16).scale(0.6, 1, 1), [s * 0.766, 0.585, 1.665]); K.add('orange', ball(0.024, 18).scale(0.6, 1, 1), [s * 0.766, 0.585, 1.665], [0, 0, 0], 'orange'); }
  // Nebellampe und Schleppöse unter dem Stoßfänger
  K.add('tafel', box(0.17, 0.1, 0.06, 0.016, [8, 8, 6]), [0.33, 0.245, 1.99]); K.add('klar', box(0.146, 0.078, 0.012, 0.005, [6, 6, 4]), [0.33, 0.245, 2.021]); K.add('linse', box(0.15, 0.082, 0.014, 0.006, [20, 6, 4], (v) => { v.z += 0.001 * Math.cos(v.x * 500); }), [0.33, 0.245, 2.026], [0, 0, 0], 'clear'); K.mats.klar = [null, '#a9adaa', 0.5, 0.35]; K.add('tafel', tube([[-0.52, 0.31, 1.95], [-0.5, 0.24, 1.96], [-0.47, 0.215, 1.965], [-0.44, 0.24, 1.96], [-0.42, 0.31, 1.95]], 0.008, 24, 8));
  // Bänder in Grau auf den Türen und hinter dem Vorderrad, darunter bleibt der Schweller in Wagenfarbe
  const S = [...P2.take(env, (g) => g.role === 'paint', ({ c, n }) => Math.abs(c[0]) > 0.72 && Math.abs(n[0]) > 0.6 && c[2] > -1.2 && c[2] < 1.2 && c[1] > 0.2 && c[1] < 0.75), ...P2.parts(K, 'lack|paint')], cuts = [(x, y) => y - 0.345, (x, y) => 0.515 - y, (x, y, z) => z + 0.815, (x, y, z) => 0.835 - z], L = []; let W = S; { const [a, b] = P2.clip(W, (x) => Math.abs(x) - 0.74); W = a; L.push(...b); } for (const f of cuts) { const [a, b] = P2.clip(W, f); W = a; L.push(...b); } const B2 = []; for (const t of W) (t.n[0][0] * t.p[0][0] > 0 ? B2 : L).push(t); P2.put(K, 'band', B2); P2.put(K, 'lack', L, 'paint');
  // Kennzeichen (Aufdruck liegt als Aufkleber darauf)
  K.add('tafel', box(0.46, 0.105, 0.01, 0.004, [6, 6, 4]), [0, 0.35, 2.116]); K.add('tafel', box(0.44, 0.12, 0.012, 0.004, [6, 6, 4]), [0, 0.6, -2.163]);
  // Stahlräder, schwarz, mit stumpfer Radkappe in der Mitte
  for (const k of ['FL', 'FR', 'RL', 'RR']) replace(env, k, (A, H, { x, y, z, side }) => { const o = { R: 0.2924, rim: 0.176, w: 0.2, dish: 0.022, holes: 12, nuts: 4, cap: 0.078, blocks: 0, hub: 0.085, paint: 'stahlrad' }; Object.assign(A.mats, { stahlrad: [null, '#2b2b2c', 0.4, 0.55], chrome: [null, '#77746e', 0.6, 0.5] }); steelWheel(A, x, y, z, side, o); drum(H, x, y, z, side, o); });
}
async function schilder(env) { const A = await P2.sheet(env, 'dcart', '<rect width="512" height="128" fill="#121315"/><path d="M14 12L498 12L486 116L26 116Z" fill="none" stroke="#d6d3c8" stroke-width="6"/><text x="256" y="94" font-family="Ubuntu" font-weight="700" font-size="84" text-anchor="middle" fill="#e4e1d6">T 3132 OA</text>', 512, 128, { alpha: false }); A.quad([0, 0.35, 2.1255], [1, 0, 0], [0, 1, 0], 0.45, 0.098, [0, 0, 512, 128]); A.quad([0, 0.6, -2.1735], [-1, 0, 0], [0, 1, 0], 0.43, 0.108, [0, 0, 512, 128]); return A.out(); }
function dacia(K, env) {
  Object.assign(K.mats, {
    lack: [null, '#ffffff', 0.3, 0.4], fehlt: [null, '#ff00ff', 0, 0.5], dash: ['grain', '#57463a'], sitz: ['leather', '#7a5436'], stoff: ['tweed', '#b59a78'], tuer: ['leather', '#6b4b36'], tuer2: ['tweed', '#a08767'], himmel: ['perf', '#d8cdb6'], saeule: ['leather', '#b8aa92'], teppich: ['carpet', '#6d5a48'],
    matte: ['plastic', '#17181a'], griff: ['plastic', '#1c1a19'], blech: [null, '#c9ccd0', 0.95, 0.24], gummi: [null, '#101012', 0, 0.62], grill: [null, '#15161a', 0.1, 0.42], unten: [null, '#1b1a19', 0.1, 0.9], schild: [null, '#d9d9d2', 0, 0.42], auspuff: [null, '#6a6460', 0.8, 0.5], leiste: [null, '#7c5a36', 0.1, 0.4], linse: [null, '#8f979b', 0.1, 0.08], traeger: [null, '#1c1d1f', 0.4, 0.5], grau: [null, '#403f3e', 0.05, 0.62], grau2: [null, '#333334', 0.05, 0.68], band: [null, '#3b3c3d', 0.05, 0.66], maske: [null, '#474643', 0.15, 0.55], tafel: [null, '#121315', 0, 0.5], orange: [null, '#c25a06', 0, 0.2], orangeblock: [null, '#a34a1c', 0, 0.4]
  });
  const rest = (g) => /\|rest$/.test(g.full);
  twinned(env, rest, [0.69, 0.84, 0.44, 0.88, 0.98, 0.68]);   // rechter Außenspiegel
  split(K, env, rest, (s) => {
    const { c, n, t } = s, q = sym(s), ax = Math.abs(c[0]), out = n[0] * Math.sign(c[0]), at = (...b) => inside(q, b), all = (...b) => inside(s, b);
    if (c[2] < -2.02 && c[1] > 0.4 && c[1] < 0.76 && ax < 0.66 && n[2] < -0.25 && t > 40) return s.hi[2] - s.lo[2] < 0.05 && s.hi[0] - s.lo[0] > 0.3 && s.hi[0] - s.lo[0] < 0.6 ? false : at(0.35, 0.51, -2.21, 0.69, 0.66, -2.1) || at(0, 0.4, -2.25, 0.76, 0.51, -1.9) ? null : 'lack|paint';   // Heckblech um das Kennzeichen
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
    if (at(0.7, 0.84, 0.44, 0.88, 0.98, 0.68)) return false;   // runde Außenspiegel: eckige kommen unten neu
    if (at(0, 0.32, 1.7, 0.77, 0.44, 2.07) || at(0, 0.4, -2.25, 0.76, 0.51, -1.9)) return false;   // Chromstoßstangen: weichen den breiten aus Kunststoff
    if (at(0.35, 0.5, 1.84, 0.7, 0.68, 1.93)) return false;   // runde Scheinwerfer: weichen den eckigen
    if (at(0, 0.5, 1.88, 0.34, 0.66, 1.97)) return false;
    if (at(0, 0.47, 1.76, 0.73, 0.7, 2.03)) return false;
    if (at(0.35, 0.51, -2.21, 0.69, 0.66, -2.1)) return 'grau2';   // Fassung der Rückleuchten
    if (at(0.73, 0.77, -1.09, 0.775, 0.825, 0.07)) return false;   // Türgriffe: flache kommen unten neu
    if (at(0, 0.9, 0.7, 0.54, 1.0, 0.88)) return 'gummi';   // Wischer
    if (at(0, 1.35, -0.17, 0.01, 1.54, 0.21)) return 'gummi';
    if (at(0, 0.15, 1.05, 0.65, 0.43, 1.36) || at(0, 0.15, -1.38, 0.65, 0.43, -1.08)) return 'unten';
    if (at(0.35, 0.23, -2.11, 0.54, 0.34, -1.59)) return 'auspuff';
    if (c[1] < 0.3 && ax < 0.7) return 'unten';
    if (at(0.18, 0.32, -2.2, 0.34, 0.42, -2.12)) return 'gummi';   // Nebel- und Rückfahrlicht
    if (s.hi[2] - s.lo[2] < 0.05 && s.hi[0] - s.lo[0] > 0.3 && s.hi[0] - s.lo[0] < 0.6) return false;
    if (at(0, 0.18, -2.24, 0.83, 0.72, 2.0)) return c[2] > -2 && (n[1] < -0.85 || out * 0.9 + n[2] * Math.sign(c[2]) < -0.15) || arch(c, n) ? 'unten' : 'lack|paint';   // Schweller und Schürzen
    if (c[1] > 0.8 && c[2] > 0.8 && n[1] > 0.3) return 'lack|paint';
    if (ax > 0.6 && c[1] > 0.95 && c[2] < -1) { return 'lack|paint'; }   // Lüftungsgitter der C-Säule: kommt unten neu
    if (all(-0.7, 0.67, 0.96, 0.7, 0.9, 2.03) || all(-0.66, 0.7, -2.23, 0.66, 1, -1.53)) return n[1] > 0.3 ? 'lack|paint' : 'unten';   // Hauben von innen
    if (at(0, 0.35, -2.24, 0.14, 0.55, -2.1) || at(0, 0.3, 1.9, 0.3, 0.45, 2.1)) return false;
    if (at(0, 0.23, 0.3, 0.83, 1.32, 2)) return c[1] > 0.86 && c[2] < 0.95 ? (n[2] < 0 ? 'saeule' : 'gummi') : out > 0.6 && ax > 0.7 ? 'lack|paint' : 'unten';
    if (c[1] < 0.4 && ax < 0.72) return 'unten';
    if (Math.max(...[0, 1, 2].map((k) => s.hi[k] - s.lo[k])) < 0.09) return 'blech';
    return out > 0.4 ? 'lack|paint' : 'unten';
  }, [[1, 0.89, [-0.83, 0.6, -1.7, 0.83, 1.2, 0.7]], [1, 1, [-0.83, 0.8, 0.4, 0.83, 1.3, 1]], [2, 0.5, [-0.83, 0.5, 0.2, 0.83, 1.1, 0.9]], ...[0.138, 0.478].flatMap((x) => [[0, x, [0.03, 0.3, -0.4, 0.6, 0.96, 0.31]], [0, -x, [-0.6, 0.3, -0.4, -0.03, 0.96, 0.31]]]), [1, 0.87, [-0.6, 0.8, -0.4, 0.6, 0.93, 0.1]], [2, 0.24, [-0.6, 0.3, 0.1, 0.6, 0.6, 0.31]], ...[0.09, 0.53].flatMap((x) => [[0, x, [-0.7, 0.3, -1.3, 0.7, 1, -0.4]], [0, -x, [-0.7, 0.3, -1.3, 0.7, 1, -0.4]]]), [1, 0.84, [-0.7, 0.5, -1.4, 0.7, 1, -0.6]], [2, -0.56, [-0.7, 0.3, -0.7, 0.7, 0.6, -0.5]], [1, 0.64, [-0.83, 0.5, -1.12, 0.83, 0.8, 0.82]]]);
  split(K, env, (g) => /\|lack$/.test(g.full), ({ c, n }) => { const ax = Math.abs(c[0]); if (arch(c, n)) return 'unten'; if (ax > 0.56 && ax < 0.72 && c[2] > -0.3 && c[2] < -0.14 && c[1] > 0.28 && n[0] * Math.sign(c[0]) < 0.3) return c[1] > 0.87 ? 'saeule' : 'tuer'; return n[0] * Math.sign(c[0]) < -0.25 && ax > 0.56 && ax < 0.72 && c[1] > 0.3 && c[2] > -1.12 && c[2] < 0.65 ? (c[1] > 0.87 ? 'saeule' : 'tuer') : null; });
  split(K, env, (g) => /\|(glass|Lights_front.*)$/.test(g.full), (s) => (inside(sym(s), [0.35, 0.5, 1.84, 0.7, 0.68, 1.95]) ? false : null));
  split(K, env, () => true, (s) => (inside(s, [0.065, 0.738, 0.545, 0.09, 0.78, 0.562]) ? false : null));   // Schalterwippe, die mit dem Lack im selben Bildfeld liegt
  aussen(K, env);
  // Außenspiegel: eckiges graues Gehäuse, Glas waagerecht darin, Halter dahinter
  for (const d of [1, -1]) { const n = V(-d * 0.33, 0.08, -0.94).normalize(), r = V(0, 1, 0).cross(n).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, n.clone().cross(r), n)), M = new THREE.Matrix4().compose(V(d * 0.8015, 0.921, 0.4742), q, V(1, 1, 1)), sh = new THREE.Shape(), [w, h, c] = [0.058, 0.039, 0.012]; sh.moveTo(-w + c, -h).lineTo(w - c, -h).quadraticCurveTo(w, -h, w, -h + c).lineTo(w, h - c).quadraticCurveTo(w, h, w - c, h).lineTo(-w + c, h).quadraticCurveTo(-w, h, -w, h - c).lineTo(-w, -h + c).quadraticCurveTo(-w, -h, -w + c, -h);
    K.add('mirror', new THREE.ShapeGeometry(sh, 6), 0, M, 'mirror'); K.add('grau', box(0.14, 0.1, 0.066, 0.016, [10, 8, 8], (v) => { if (v.z < 0) { v.x *= 1 + v.z * 3; v.y *= 1 + v.z * 3; } }), 0, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.037))); K.add('gummi', box(0.09, 0.03, 0.05, 0.01, [6, 6, 6]), [d * 0.735, 0.893, 0.538], [0, 0, d * 0.35]); }
  // breiter Gummi hinter dem Scheibenrand: schließt den Spalt zwischen Scheibe, Säule und Dachkante
  {
    // die Scheibe ist ein geschlossener Körper ohne Rand: äußerste Punkte rund um die Mitte suchen
    const c = V(), at = []; for (const g of env.body) if (g.role === 'glass') for (const s of pieces(g, env)) if (s.lo[0] < -0.45 && s.hi[0] > 0.45 && s.lo[2] > 0) for (const v of new Set(s.I)) at.push(V(g.P[v * 3], g.P[v * 3 + 1] - env.ground, g.P[v * 3 + 2] - env.mid));
    const lo = at.reduce((a, p) => a.min(p), V(9, 9, 9)), hi = at.reduce((a, p) => a.max(p), V(-9, -9, -9)), v = V(0, hi.y - lo.y, lo.z - hi.z).normalize(), A = V(0, -v.z, v.y), L = [];
    for (const p of at) c.addScaledVector(p, 1 / at.length);
    // konvexe Hülle in der Scheibenebene, danach auf gleichmäßige Abstände verdichtet
    const F = at.map((p) => ({ p, x: p.x, y: p.dot(v) })).sort((a, b) => a.x - b.x || a.y - b.y), half = (Q) => { const H = []; for (const q of Q) { while (H.length > 1 && (H.at(-1).x - H.at(-2).x) * (q.y - H.at(-2).y) - (H.at(-1).y - H.at(-2).y) * (q.x - H.at(-2).x) <= 0) H.pop(); H.push(q); } H.pop(); return H; }, H = [...half(F), ...half([...F].reverse())].map((q) => q.p);
    H.forEach((p, i) => { const q = H[(i + 1) % H.length], m = Math.max(1, Math.round(p.distanceTo(q) / 0.025)); for (let k = 0; k < m; k++) L.push(p.clone().lerp(q, k / m)); });
    const list = L.map((p, i) => { const b = L[(i + 1) % L.length].clone().sub(L[(i + L.length - 1) % L.length]).cross(A).normalize(); if (b.dot(p.clone().sub(c)) < 0) b.negate(); return { p, n: A, b, k: 1 }; });
    for (const q of [1, -1]) frame(K, { c, A, list: list.map((e) => ({ ...e, n: A.clone().multiplyScalar(q) })) }, [[-0.004, -0.006 * q], [0.012, -0.01 * q], [0.022, -0.018 * q], [0.03, -0.03 * q]], 'gummi');
  }
  mirror(K, [0.0125, 1.2432, 0.2478], [0.26, -0.18, -0.95], 0.142, 0.047, null, 0.008);
  // C-Säule: dunkler Streifen am Ende des Fensters, liegt auf dem Blech
  const lk = [...env.body.filter((g) => g.role === 'paint').map((g) => ({ P: g.P, I: g.I, o: [0, -env.ground, -env.mid] })), ...(K.parts.get('lack|paint') || []).map((g) => ({ P: g.attributes.position.array, I: g.index ? g.index.array : Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i), o: [0, 0, 0] }))], haut = occluder(lk); for (const d of [1, -1]) { const N = 22, M = 6, P = [], I = []; let last = 0.6; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const t = i / N, y = 1.285 - t * 0.33, z = -0.965 - t * 0.15 - t * t * 0.045 - j / M * 0.07, e = i === 0 || i === N || j === 0 || j === M, h = 1 - cast(haut, d, y, z, -d, 1e-6, 1e-6, 0.6); if (h > 0.5) last = h; P.push(d * (last + (e ? 0.0005 : 0.005)), y, z); } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j; I.push(...(d > 0 ? [a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2] : [a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1])); } K.add('grau2', P2raw(P, I)); 
    // alte Griffmulden: Blech herausschneiden und glatt schließen
    for (const [z0, z1] of [[-0.14, 0.11], [-1.03, -0.87]]) { const y0 = 0.755, y1 = 0.835, X = (y, z) => 1 - cast(haut, d, y, z, -d, 1e-6, 1e-6, 0.6), near = ({ c }) => d * c[0] > 0.6 && c[1] > 0.6 && c[1] < 1 && c[2] > z0 - 0.4 && c[2] < z1 + 0.4, raus = (S) => { const keep = []; for (const f of [(x) => d * x - 0.68, (x, y) => y - y0, (x, y) => y1 - y, (x, y, z) => z - z0, (x, y, z) => z1 - z]) { const [a, b] = P2.clip(S, f); S = a; keep.push(...b); } return keep; }, Q = [], J = [], N = 10; P2.put(K, 'lack', raus(P2.take(env, (g) => g.role === 'paint', near)), 'paint'); P2.put(K, 'lack', raus(P2.parts(K, 'lack|paint')), 'paint');
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const z = z0 + (z1 - z0) * i / N, y = y0 + (y1 - y0) * j / N, t = j / N, a = X(y0 - 0.002, z), b = X(y1 + 0.002, z); Q.push(d * (a + (b - a) * t + 0.0006), y, z); } for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; J.push(...(d > 0 ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); } K.add('lack', P2raw(Q, J), [0, 0, 0], [0, 0, 0], 'paint'); }
    for (const z of [-0.055, -0.95]) { const x = 1 - cast(haut, d, 0.665, z, -d, 1e-6, 1e-6, 0.6), e = 1 - cast(haut, d, 0.645, z, -d, 1e-6, 1e-6, 0.6), w = d * Math.atan2(e - x, 0.02); K.add('grau2', box(0.016, 0.048, 0.125, 0.006, [4, 6, 6]), [d * x, 0.665, z], [0, 0, w]); K.add('gummi', box(0.012, 0.024, 0.07, 0.004, [4, 4, 6]), [d * (x + 0.0055), 0.66, z - 0.015], [0, 0, w]); K.add('grau', box(0.02, 0.012, 0.085, 0.004, [4, 4, 6]), [d * (x + 0.007), 0.677, z - 0.012], [0, 0, w]); } }
  // Schlitze vor der Frontscheibe, Dachträger auf vier Füßen
  const skin = skinOf(env, (g) => g.role === 'paint'), top = (x, z) => 2 - cast(skin, x, 2, z, 1e-6, -1, 1e-6, 1.6);
  for (let i = 0; i < 15; i++) { const x = (i - 7) * 0.055, z = 0.985 - 0.14 * x * x; const y = top(x, z), e = top(x, z + 0.02); K.add('gummi', box(0.034, 0.003, 0.013, 0.001, [4, 4, 4]), [x, y + 0.0004, z], [Math.atan2(y - e, 0.02), 0, 0]); }
  for (const z of [-0.04, -0.66]) { const y = top(0.3, z) + 0.1; K.add('traeger', box(1.36, 0.022, 0.034, 0.006, [16, 4, 4]), [0, y, z]); for (const s of [1, -1]) { const e = top(0.575, z); K.add('traeger', box(0.022, y - e + 0.01, 0.034, 0.005, [4, 6, 4]), [s * 0.58, (y + e) / 2, z]); K.add('gummi', box(0.06, 0.014, 0.075, 0.005, [6, 4, 6]), [s * 0.575, e + 0.006, z], [0, 0, -s * 0.3]); K.add('gummi', box(0.012, 0.028, 0.04, 0.004), [s * 0.682, y, z]); } }
  for (const d of [1, -1]) { K.add('saeule', box(0.34, 0.017, 0.125, 0.007, [8, 4, 8]), [d * 0.3, 1.304, 0.262], [0.17, 0, -d * 0.04]); K.add('blech', cyl(0.004, 0.004, 0.37, 12), [d * 0.3, 1.2965, 0.326], [0, 0, Math.PI / 2 - d * 0.04]); }
  // Gummimatten mit Riffeln
  for (const s of [1, -1]) for (const [z, l, y] of [[0.36, 0.42, 0.283], [-0.58, 0.26, 0.283]]) { K.add('matte', box(0.36, 0.012, l, 0.006, [6, 4, 6]), [s * 0.34, y + 0.012, z]); for (let i = 0; i < 11; i++) K.add('matte', box(0.012, 0.007, l - 0.05, 0.003, [4, 4, 4]), [s * 0.34 + (i - 5) * 0.03, y + 0.02, z]); }
  wells(K, env, skin, 0.5, 0.75, 0.42, [0.75, 0.9], 0.1);
}
const KITS = { dacia };
export async function build(name, env) { const K = new Kit(name); KITS[name](K, env); return [...K.out(env), await schilder(env)]; }
