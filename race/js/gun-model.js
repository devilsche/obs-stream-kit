/* Race – Waffen aus der Nähe („Have a nice day“): sechsläufiges Maschinengewehr mit Drehlafette, Gurtzuführung und Trommel, dazu das Raketenrohr.
 *   gunMat() → Werkstoff für alle Waffen · gunModel(fern) → { stand, tubes, pod }   einmal gebaut, danach aus dem Speicher; Rohr nach +z, Ursprung am Fuß,
 *   Laufachse in Höhe Y. Die übrigen Waffen baut gun-types.js aus denselben Grundformen (kit, lathe, block …); coarse(fn) baut dieselbe Form grob für die Ferne.
 * Eine Zeichnung je Teil: alle Werkstoffe liegen als Streifen in einem Bild (Farbe, Rauheit/Metall, Relief). Fugen und Unterseiten werden beim Bau über ein
 * Raster dunkler, freie Kanten heller (Abrieb) – beides steht in den Punktfarben. */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { shade } from './shade.js';
export const Y = 0.17;
const V = (x, y, z) => new THREE.Vector3(x, y, z), { PI, sin, cos, min, max, abs } = Math, TAU = PI * 2;
/* Werkstoffe: Grundfarbe, Rauheit, Metall, Kratzer (Farbe, Menge), Körnung */
const MATS = { black: ['#24272b', 0.46, 0.7, '#777d84', 90, 0.5], steel: ['#747a80', 0.3, 0.95, '#b9bfc4', 130, 0.35], olive: ['#4b5033', 0.62, 0.05, '#8b8f86', 46, 0.6], brass: ['#b98a2e', 0.26, 1, '#efcf7a', 50, 0.25], rubber: ['#141416', 0.85, 0, '#2b2b2e', 20, 0.8], zinc: ['#9ba1a6', 0.34, 0.9, '#d9dde0', 60, 0.3], hazard: ['#d9a514', 0.55, 0.05, '#5a5648', 60, 0.5], red: ['#a01c14', 0.42, 0.1, '#d8a49e', 30, 0.35], sand: ['#a08a5c', 0.66, 0.05, '#6d6655', 46, 0.6], snow: ['#c4c8c6', 0.5, 0.05, '#6f7478', 40, 0.45], navy: ['#27374f', 0.45, 0.2, '#8d98a8', 46, 0.45], rust: ['#6b3d26', 0.85, 0.15, '#a86a3c', 120, 1], chrome: ['#cfd4d8', 0.1, 1, '#f2f4f6', 24, 0.1], copper: ['#b0623a', 0.28, 1, '#e8a987', 50, 0.25] }, NAMES = Object.keys(MATS), ROWS = NAMES.length, SPAN = 0.25;   // ein Streifen = 25 cm Höhe

function atlas() {
  const W = 1024, H = 128 * ROWS, h = H / ROWS, mk = (bg) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = bg; x.fillRect(0, 0, W, H); return [c, x]; }, [cc, C] = mk('#000'), [rc, R] = mk('#000'), [bc, B] = mk('#808080');
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  NAMES.forEach((n, i) => {
    const [col, rough, metal, scratch, count, grain] = MATS[n], y = i * h; for (const [x, f] of [[C, col], [R, `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`]]) { x.save(); x.beginPath(); x.rect(0, y, W, h); x.clip(); x.fillStyle = f; x.fillRect(0, y, W, h); } B.save(); B.beginPath(); B.rect(0, y, W, h); B.clip();
    if (n === 'hazard') { C.fillStyle = '#17171a'; for (let k = -2; k < 34; k += 1) if (k % 2 === 0) { const x0 = k * 32; C.beginPath(); C.moveTo(x0, y + h); C.lineTo(x0 + 32, y + h); C.lineTo(x0 + 32 + h * 0.5, y); C.lineTo(x0 + h * 0.5, y); C.fill(); } }
    // Flecken: Öl und Staub
    for (let k = 0; k < 26; k++) { const x = rnd() * W, yy = y + rnd() * h, r = 12 + rnd() * 50, dark = rnd() < 0.6; for (const o of [-W, 0, W]) { const g = C.createRadialGradient(x + o, yy, 0, x + o, yy, r); g.addColorStop(0, dark ? 'rgba(8,7,6,.2)' : 'rgba(150,130,100,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); C.fillStyle = g; C.fillRect(x + o - r, yy - r, r * 2, r * 2); const q = R.createRadialGradient(x + o, yy, 0, x + o, yy, r); q.addColorStop(0, dark ? `rgba(0,${Math.round(rough * 160)},${Math.round(metal * 255)},.5)` : `rgba(0,220,${Math.round(metal * 150)},.35)`); q.addColorStop(1, 'rgba(0,0,0,0)'); R.fillStyle = q; R.fillRect(x + o - r, yy - r, r * 2, r * 2); } }
    // Kratzer und Abplatzer bis aufs Metall
    for (let k = 0; k < count; k++) { const x = rnd() * W, yy = y + rnd() * h, l = 3 + rnd() ** 3 * 60, a = (rnd() - 0.5) * 0.7; for (const [c, st, w] of [[C, scratch, 0.6 + rnd()], [R, `rgb(0,70,${n === 'rubber' ? 0 : 230})`, 1], [B, '#5c5c5c', 1.2]]) { c.globalAlpha = 0.25 + rnd() * 0.5; c.strokeStyle = st; c.lineWidth = w; c.beginPath(); c.moveTo(x, yy); c.lineTo(x + cos(a) * l, yy + sin(a) * l); c.stroke(); } }
    for (const c of [C, R, B]) c.restore();
    const I = B.getImageData(0, y, W, h); for (let k = 0; k < I.data.length; k += 4) { const d = (rnd() - 0.5) * 60 * grain; I.data[k] += d; I.data[k + 1] += d; I.data[k + 2] += d; } B.putImageData(I, 0, y);
  });
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }; return [tex(cc, true), tex(rc), tex(bc)];
}

/* ---------- Grundformen (alle entlang +z) ---------- */
let low = false; export const coarse = (fn) => { low = true; try { return fn(); } finally { low = false; } };   // grob: wenige Kanten, keine Schrauben, keine kleinen Löcher, keine Fugenschatten
const some = (n) => (low ? max(5, Math.ceil(n / 4)) : n);
// Drehkörper aus [Halbmesser, z] …, offen = Rohr ohne Deckel
export const lathe = (p, n = 28) => new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(max(r, 1e-4), z)), some(n)).rotateX(PI / 2);
export const can = (r, z0, z1, n = 28, b = 0.003) => lathe([[0, z0], [r - b, z0], [r, z0 + b], [r, z1 - b], [r - b, z1], [0, z1]], n);
export const pipe = (r, ri, z0, z1, n = 20, b = 0.0015) => lathe([[ri, z0], [r - b, z0], [r, z0 + b], [r, z1 - b], [r - b, z1], [ri + b, z1], [ri, z1 - b], [ri, z0]], n);
export function plate(sh, d, b = 0.002, holes = []) { for (const [x, y, r] of holes) if (!low || r > 0.03) { const o = new THREE.Path(); o.absarc(x, y, r, 0, TAU, true); sh.holes.push(o); } if (low) return new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -d / 2); return new THREE.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 14 }).translate(0, 0, b - d / 2); }
export function rect(w, h, c = 0.006) { const s = new THREE.Shape(), a = w / 2, e = h / 2; [[-a + c, -e], [a - c, -e], [a, -e + c], [a, e - c], [a - c, e], [-a + c, e], [-a, e - c], [-a, -e + c]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; }
export const block = (w, h, d, c = 0.005, holes) => plate(rect(w, h, c), d, 0.002, holes);
export const hex = (r, h) => new THREE.CylinderGeometry(r * 0.94, r, h, 6);   // Schraubenkopf, Achse y
export const hose = (pts, r, n = 40, m = 9) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), some(n), r, low ? 5 : m);
export const lobes = (n, R, r, c) => { const s = new THREE.Shape(), K = low ? 3 : 14, seg = n * K; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, q = R - (R - c) * (0.5 - 0.5 * cos(a * n)) * r; i ? s.lineTo(cos(a) * q, sin(a) * q) : s.moveTo(cos(a) * q, sin(a) * q); } return s; };

/* Teile sammeln: Werkstoff → Streifen im Bild, dann verschmelzen und Fugen abdunkeln */
export function kit(paint = 'olive') {   // paint = Lack statt Oliv
  const L = [];
  const add = (mt, g, at = [0, 0, 0], rot, crease = 0.6) => {
    if (mt === 'olive') mt = paint; if (low && mt === 'zinc') return;
    let n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal'].includes(k)) n.deleteAttribute(k); n = toCreasedNormals(n, crease); if (rot) n.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))); n.translate(...at);
    n.computeBoundingBox(); const p = n.attributes.position, m = n.attributes.normal, uv = new Float32Array(p.count * 2), row = NAMES.indexOf(mt), lo = n.boundingBox.min, sz = n.boundingBox.max.clone().sub(lo), off = L.length * 0.37;
    for (let i = 0; i < p.count; i += 3) { const ax = [0, 1, 2].map((k) => abs(m.getComponent(i, k) + m.getComponent(i + 1, k) + m.getComponent(i + 2, k))), a = ax[0] > ax[1] && ax[0] > ax[2] ? [2, 1] : ax[1] > ax[2] ? [2, 0] : [0, 1]; for (let j = i; j < i + 3; j++) { const t = min(1, (p.getComponent(j, a[1]) - lo.getComponent(a[1])) / max(SPAN, sz.getComponent(a[1]))); uv[j * 2] = p.getComponent(j, a[0]) / (SPAN * 8) + off; uv[j * 2 + 1] = 1 - (row + 0.06 + 0.88 * t) / ROWS; } }
    n.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); L.push(n);
  };
  // Kranz aus Schrauben um eine Achse entlang z (at = Mitte)
  const ring = (n, R, at, r = 0.0045, h = 0.007, a0 = 0) => { for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; add('zinc', hex(r, h), [at[0] + cos(a) * R, at[1] + sin(a) * R, at[2]], [PI / 2, 0, 0]); } };
  return { add, ring, done: (bake = true) => { const g = mergeGeometries(L); if (bake && !low) return worn(g); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.85), 3)); return g; } };
}
/* Fugen: Oberfläche in ein Raster von 6 mm eintragen, je Punkt in 22 Richtungen 7 Schritte weit schauen, wie viel frei ist */
const DIRS = Array.from({ length: 22 }, (_, i) => { const y = 1 - (i + 0.5) / 11, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [cos(a) * r, y, sin(a) * r]; });
function worn(g) {
  g.computeBoundingBox(); const S = 0.006, lo = g.boundingBox.min, hi = g.boundingBox.max, X0 = lo.x - S * 12, Y0 = lo.y - S * 12, Z0 = lo.z - S * 12, NY = Math.ceil((hi.y - lo.y) / S) + 26, NZ = Math.ceil((hi.z - lo.z) / S) + 26, occ = new Uint8Array((Math.ceil((hi.x - lo.x) / S) + 26) * NY * NZ), p = g.attributes.position.array, n = g.attributes.normal.array, key = (x, y, z) => (((x - X0) / S | 0) * NY + ((y - Y0) / S | 0)) * NZ + ((z - Z0) / S | 0), N = p.length / 3, col = new Float32Array(p.length), seen = new Map();
  for (let i = 0; i < N; i += 3) { const a = i * 3, l = max(Math.hypot(p[a] - p[a + 3], p[a + 1] - p[a + 4], p[a + 2] - p[a + 5]), Math.hypot(p[a] - p[a + 6], p[a + 1] - p[a + 7], p[a + 2] - p[a + 8])), k = min(40, Math.ceil(l / S)); for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) { const f = u / k || 0, h = v / k || 0, e = 1 - f - h; occ[key(p[a] * e + p[a + 3] * f + p[a + 6] * h, p[a + 1] * e + p[a + 4] * f + p[a + 7] * h, p[a + 2] * e + p[a + 5] * f + p[a + 8] * h)] = 1; } }
  for (let i = 0; i < N; i++) {
    const a = i * 3, id = `${Math.round(p[a] * 2000)},${Math.round(p[a + 1] * 2000)},${Math.round(p[a + 2] * 2000)},${Math.round(n[a] * 4)},${Math.round(n[a + 1] * 4)},${Math.round(n[a + 2] * 4)}`; let c = seen.get(id);
    if (c === undefined) { let free = 0, all = 0; for (const d of DIRS) { const w = d[0] * n[a] + d[1] * n[a + 1] + d[2] * n[a + 2]; if (w < 0.12) continue; all += w; let hit = 0; for (let s = 2; s < 9; s++) { const t = s * S * 1.15; if (occ[key(p[a] + n[a] * S * 0.9 + d[0] * t, p[a + 1] + n[a + 1] * S * 0.9 + d[1] * t, p[a + 2] + n[a + 2] * S * 0.9 + d[2] * t)]) { hit = 1 - s / 11; break; } } free += w * (1 - hit); } const o = free / (all || 1); c = 0.16 + 0.84 * o * o + (o > 0.97 ? 0.16 : 0); seen.set(id, c); }
    col[a] = col[a + 1] = col[a + 2] = c;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}

/* ---------- Maschinengewehr: drehender Teil (Achse = Ursprung) ---------- */
function buildTubes() {
  const K = kit(), R = 0.04; for (let i = 0; i < 6; i++) { const a = i * PI / 3, x = cos(a) * R, y = sin(a) * R; K.add('steel', lathe([[0.0165, 0.09], [0.0165, 0.17], [0.0135, 0.19], [0.0128, 0.6], [0.0128, 0.7], [0.0152, 0.703], [0.0152, 0.732], [0.0142, 0.735], [0.0085, 0.735], [0.0075, 0.731], [0.0075, 0.66], [0, 0.66]], 14), [x, y, 0]); }
  K.add('black', can(0.013, 0.09, 0.66, 12)); const holes = [...Array(6)].map((_, i) => { const a = (i + 0.5) * PI / 3; return [cos(a) * 0.036, sin(a) * 0.036, 0.0065]; });
  for (const [z, d] of [[0.34, 0.014], [0.62, 0.018]]) { K.add('black', plate(lobes(6, 0.0635, 0.9, 0.05), d, 0.002, holes), [0, 0, z]); K.ring(6, 0.0215, [0, 0, z + d / 2 + 0.002], 0.0034, 0.005, PI / 6); }
  K.add('zinc', pipe(0.018, 0.006, 0.615, 0.65, 16)); K.add('black', lathe([[0.03, 0.09], [0.066, 0.09], [0.068, 0.095], [0.068, 0.118], [0.062, 0.126], [0.062, 0.14], [0.058, 0.146], [0, 0.146]], 36)); K.ring(6, 0.05, [0, 0, 0.142], 0.004, 0.012, PI / 6); return K.done();
}
// eine Patrone mit Gurtglied, und die leere Hülse
export const FEED = [[-0.156, 0.108, -0.04], [-0.169, 0.148, -0.04], [-0.174, 0.19, -0.04], [-0.163, 0.233, -0.038], [-0.134, 0.256, -0.036], [-0.106, 0.248, -0.034], [-0.092, 0.216, -0.034]];
function buildRound() {
  const { add, done } = kit(); add('brass', lathe([[0, -0.036], [0.0058, -0.036], [0.0058, -0.033], [0.0048, -0.0315], [0.0058, -0.03], [0.0056, 0.012], [0.0038, 0.018], [0.0038, 0.026], [0, 0.026]], 12)); add('copper', lathe([[0.0035, 0.024], [0.0035, 0.032], [0.002, 0.042], [0, 0.046]], 10)); for (const z of [-0.016, 0.004]) add('black', block(0.0105, 0.0142, 0.007, 0.002), [0, 0, z]); return done(false);
}
function buildCase() { const { add, done } = kit(); add('brass', lathe([[0, -0.04], [0.0105, -0.04], [0.0105, -0.036], [0.0085, -0.034], [0.0105, -0.031], [0.01, 0.022], [0.0068, 0.03], [0.0068, 0.04], [0.0055, 0.04], [0.0055, 0.0], [0, 0.0]], 12)); return done(false); }
/* ---------- fester Teil: Lafette, Gehäuse, Motor, Zuführung, Trommel (Trommel bei −x) ---------- */
function buildStand() {
  const K = kit(), { add, ring } = K;
  // Fuß: Platte mit Schrauben, Drehkranz, Säule
  add('black', block(0.22, 0.32, 0.016, 0.02), [0, 0.012, -0.02], [PI / 2, 0, 0]); for (const x of [-0.09, 0.09]) for (const z of [-0.155, 0.115]) { add('zinc', can(0.012, -0.0015, 0.0015, 16, 0.0006), [x, 0.022, z], [PI / 2, 0, 0]); add('zinc', hex(0.0085, 0.01), [x, 0.028, z]); }
  add('steel', lathe([[0, 0], [0.074, 0], [0.076, 0.003], [0.076, 0.014], [0.07, 0.018], [0.05, 0.02], [0.044, 0.03], [0.04, 0.05], [0, 0.05]], 36), [0, 0.02, -0.03], [-PI / 2, 0, 0]); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; add('zinc', hex(0.0042, 0.006), [cos(a) * 0.062, 0.041, -0.03 + sin(a) * 0.062]); }
  // Gabel: zwei Wangen mit Bohrungen, Quersteg, Drehzapfen
  const cheek = () => { const s = new THREE.Shape(); [[-0.075, 0], [0.075, 0], [0.075, 0.02], [0.03, 0.085], [0.03, 0.115], [0.018, 0.13], [-0.018, 0.13], [-0.03, 0.115], [-0.03, 0.085], [-0.075, 0.02]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; };
  for (const x of [-0.094, 0.094]) { add('olive', plate(cheek(), 0.01, 0.0015, [[-0.032, 0.026, 0.011], [0.032, 0.026, 0.011], [0, 0.052, 0.012]]), [x, 0.062, -0.03], [0, PI / 2, 0]); const o = Math.sign(x); add('steel', can(0.017, -0.006, 0.006, 20), [x + o * 0.01, Y, -0.03], [0, PI / 2, 0]); add('zinc', hex(0.0105, 0.012), [x + o * 0.02, Y, -0.03], [0, 0, PI / 2]); }
  add('olive', block(0.2, 0.15, 0.014, 0.012), [0, 0.066, -0.03], [PI / 2, 0, 0]);
  // Gehäuse in Stufen, Rippen, Schlitze, hintere Kappe
  add('black', lathe([[0, -0.115], [0.05, -0.115], [0.056, -0.109], [0.056, -0.09], [0.07, -0.08], [0.07, -0.05], [0.077, -0.046], [0.077, -0.032], [0.07, -0.028], [0.07, 0.03], [0.079, 0.036], [0.079, 0.07], [0.082, 0.073], [0.082, 0.086], [0.077, 0.09], [0.069, 0.09], [0.069, 0.08], [0, 0.08]], 44), [0, Y, 0]); ring(12, 0.0755, [0, Y, 0.0885], 0.0034, 0.007);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; add('black', block(0.007, 0.006, 0.05, 0.0015), [cos(a) * 0.0715, Y + sin(a) * 0.0715, 0.001], [0, 0, a + PI / 2]); } ring(8, 0.044, [0, Y, -0.117], 0.004, 0.007); add('steel', lathe([[0, -0.15], [0.02, -0.15], [0.024, -0.146], [0.024, -0.12], [0.03, -0.115], [0, -0.115]], 24), [0, Y, 0]);
  // Rückstoßdämpfer links und rechts
  for (const x of [-0.077, 0.077]) { add('steel', can(0.0068, -0.13, 0.05, 12), [x, Y - 0.052, 0]); add('black', can(0.0125, -0.1, -0.01, 16), [x, Y - 0.052, 0]); for (let i = 0; i < 7; i++) add('zinc', new THREE.TorusGeometry(0.0098, 0.0021, 6, 16), [x, Y - 0.052, 0.002 + i * 0.0062]); }
  // Antriebsmotor oben mit Kühlrippen, Getriebekasten, Kabel zum Schaltkasten
  add('black', block(0.062, 0.05, 0.05, 0.01), [0.028, Y + 0.074, -0.06]); add('olive', can(0.029, -0.085, 0.045, 26), [0.028, Y + 0.098, -0.09]); for (let i = 0; i < 9; i++) add('black', pipe(0.0335, 0.027, -0.0016, 0.0016, 26, 0.0006), [0.028, Y + 0.098, -0.155 + i * 0.0098]); add('black', can(0.021, -0.012, 0.004, 22), [0.028, Y + 0.098, -0.176]); ring(4, 0.0225, [0.028, Y + 0.098, -0.0435], 0.0034, 0.006, PI / 4);
  add('black', block(0.05, 0.07, 0.085, 0.006), [0.128, 0.06, -0.1]); add('black', block(0.056, 0.076, 0.006, 0.006), [0.128, 0.06, -0.056]); for (const [a, b] of [[-0.02, -0.03], [0.02, -0.03], [-0.02, 0.03], [0.02, 0.03]]) add('zinc', hex(0.003, 0.005), [0.128 + a, 0.06 + b, -0.052], [PI / 2, 0, 0]); add('red', can(0.005, 0, 0.007, 12), [0.128, 0.078, -0.052]); add('zinc', block(0.028, 0.012, 0.002, 0.001), [0.128, 0.047, -0.0525]);
  add('rubber', hose([[0.03, Y + 0.098, -0.185], [0.045, Y + 0.09, -0.215], [0.095, Y + 0.03, -0.215], [0.128, 0.085, -0.18], [0.128, 0.065, -0.142]], 0.0068)); add('rubber', hose([[0.045, Y + 0.105, -0.175], [0.075, Y + 0.09, -0.2], [0.115, Y + 0.01, -0.2], [0.14, 0.08, -0.17], [0.138, 0.055, -0.142]], 0.0045)); add('zinc', can(0.0105, -0.008, 0.004, 14), [0.128, 0.065, -0.145]);
  // Zuführung links am Gehäuse: Kasten, Deckel, Zahnrad, Hülsenauswurf auf der anderen Seite
  add('black', block(0.055, 0.085, 0.09, 0.012), [-0.088, Y + 0.022, 0.0]); add('steel', block(0.012, 0.06, 0.074, 0.008), [-0.118, Y + 0.022, 0]); for (const [b, c] of [[-0.022, -0.028], [0.022, -0.028], [-0.022, 0.028], [0.022, 0.028]]) add('zinc', hex(0.0034, 0.006), [-0.126, Y + 0.022 + b, c], [0, 0, PI / 2]); add('steel', plate(lobes(9, 0.021, 1, 0.015), 0.008, 0.001, [[0, 0, 0.005]]), [-0.128, Y + 0.022, 0], [0, PI / 2, 0]); add('black', block(0.034, 0.045, 0.05, 0.004), [-0.07, Y - 0.052, 0.045], [0.5, 0, 0]); add('black', block(0.04, 0.05, 0.05, 0.006), [0.088, Y + 0.004, 0.046]); add('steel', block(0.006, 0.05, 0.056, 0.005), [0.108, Y + 0.004, 0.046]); add('rubber', block(0.004, 0.034, 0.04, 0.004), [0.1108, Y + 0.004, 0.046]);
  // Gurt: Patronen mit Geschoss in einer Führung aus Bügeln, im Bogen von der Trommel nach oben in die Zuführung
  // (aus der Nähe laufen die Patronen einzeln, siehe guns-view.js; hier steckt der Gurt nur in der groben Fassung)
  const path = new THREE.CatmullRomCurve3(FEED.map((p) => V(...p))), M = 16;
  for (let i = 0; i < M; i++) { const t = i / (M - 1), p = path.getPointAt(t), d = path.getTangentAt(t), a = Math.atan2(d.y, d.x); if (low) { add('brass', lathe([[0, -0.03], [0.0052, -0.03], [0.0052, -0.027], [0.0044, -0.026], [0.0052, -0.025], [0.005, 0.012], [0.0034, 0.017], [0.0034, 0.024], [0, 0.024]], 10), [p.x, p.y, p.z]); add('steel', lathe([[0.0032, 0.022], [0.0032, 0.03], [0.002, 0.038], [0, 0.042]], 8), [p.x, p.y, p.z]); add('black', block(0.0085, 0.0125, 0.007, 0.002), [p.x, p.y, p.z - 0.012], [0, 0, a]); add('black', block(0.0085, 0.0125, 0.006, 0.002), [p.x, p.y, p.z + 0.006], [0, 0, a]); } if (i % 2 === 0) { for (const z of [-0.037, 0.046]) add('zinc', block(0.007, 0.027, 0.0025, 0.002), [p.x, p.y, p.z + z], [0, 0, a]); for (const s of [-1, 1]) add('zinc', block(0.0065, 0.0022, 0.083, 0.0005), [p.x - sin(a) * s * 0.0125, p.y + cos(a) * s * 0.0125, p.z + 0.0045], [0, 0, a]); } }
  for (const z of [-0.036, 0.045]) for (const s of [-1, 1]) add('zinc', hose(path.getPoints(8).map((p, i) => { const d = path.getTangent(i / 8); return [p.x - d.y * s * 0.0125, p.y + d.x * s * 0.0125, p.z + z]; }), 0.0016, 26, 5));
  // Trommel: Mantel mit Sicken, Deckel mit Griff, Spannbänder, Warnband; schmal, damit das Raketenrohr daneben Platz hat (Halter bis zur Fußplatte)
  const T = [-0.153, 0.066, -0.055], drum = (m, g, at = [0, 0, 0]) => add(m, g.scale(0.58, 0.58, 1.12), at.map((v, i) => T[i] + v)); drum('olive', lathe([[0, -0.09], [0.074, -0.09], [0.08, -0.084], [0.08, -0.05], [0.0775, -0.047], [0.0775, -0.041], [0.08, -0.038], [0.08, 0.032], [0.0775, 0.035], [0.0775, 0.041], [0.08, 0.044], [0.08, 0.072], [0.074, 0.078], [0, 0.078]], 40));
  drum('hazard', pipe(0.081, 0.079, -0.012, 0.012, 40, 0.0003)); for (const z of [-0.031, 0.025]) { drum('black', pipe(0.084, 0.079, -0.006, 0.006, 40, 0.0008), [0, 0, z]); add('zinc', block(0.016, 0.009, 0.014, 0.002), [T[0] - 0.034, T[1] + 0.037, T[2] + z], [0, 0, 0.75]); }
  drum('black', lathe([[0, 0.078], [0.062, 0.078], [0.064, 0.08], [0.064, 0.085], [0.058, 0.088], [0.03, 0.088], [0.026, 0.093], [0, 0.093]], 36)); ring(8, 0.0325, [T[0], T[1], T[2] + 0.099], 0.0028, 0.005); add('steel', hose([[-0.02, 0, 0.098], [-0.02, 0, 0.113], [0, 0, 0.119], [0.02, 0, 0.113], [0.02, 0, 0.098]], 0.0032, 20, 7), T); ring(6, 0.03, [T[0], T[1], T[2] - 0.103], 0.0028, 0.005);
  add('black', block(0.032, 0.024, 0.09, 0.003), [T[0] - 0.003, 0.112, T[2] + 0.01]); add('black', block(0.1, 0.012, 0.17, 0.003), [-0.148, 0.01, -0.05]); for (const z of [-0.12, 0.01]) for (const x of [-0.03, 0.03]) add('black', block(0.01, 0.034, 0.014, 0.002), [T[0] + x, 0.028, z]);
  // Visierkamera vorn oben rechts
  add('black', block(0.036, 0.034, 0.06, 0.006), [-0.03, Y + 0.105, 0.035]); add('black', block(0.014, 0.03, 0.03, 0.002), [-0.03, Y + 0.082, 0.04]); add('rubber', pipe(0.0145, 0.011, 0.064, 0.078, 20), [-0.03, Y + 0.105, 0]); add('red', can(0.011, 0.06, 0.068, 18), [-0.03, Y + 0.105, 0]); return K.done();
}
/* ---------- Raketenrohr: zwei offene Rohre, Raketenspitzen innen, Spannbänder, Schiene ---------- */
function buildPod() {
  const K = kit(), { add, ring } = K; for (const x of [-0.08, 0.08]) {
    const y = 0.125; add('olive', pipe(0.0705, 0.0625, -0.3, 0.3, 36), [x, y, 0]); for (const z of [-0.29, 0.29]) add('black', pipe(0.0775, 0.0615, z - 0.017, z + 0.017, 36, 0.003), [x, y, 0]); for (const z of [-0.13, 0.13]) { add('black', pipe(0.0755, 0.069, z - 0.013, z + 0.013, 36), [x, y, 0]); add('zinc', block(0.026, 0.012, 0.02, 0.003), [x, y + 0.077, z]); add('zinc', hex(0.005, 0.008), [x, y + 0.086, z]); } add('hazard', pipe(0.0713, 0.069, 0.2, 0.235, 36, 0.0003), [x, y, 0]);
    add('red', lathe([[0, 0.12], [0.052, 0.12], [0.052, 0.215], [0.05, 0.235], [0.042, 0.268], [0.028, 0.302], [0.012, 0.326], [0, 0.332]], 30), [x, y, 0]); add('steel', pipe(0.0528, 0.05, 0.195, 0.21, 30, 0.0004), [x, y, 0]); add('black', lathe([[0, -0.24], [0.026, -0.24], [0.05, -0.306], [0.054, -0.31]], 30), [x, y, 0]); add('steel', pipe(0.0615, 0.05, -0.306, -0.29, 30), [x, y, 0]); ring(6, 0.069, [x, y, 0.3085], 0.003, 0.004); ring(6, 0.069, [x, y, -0.3085], 0.003, 0.004);
    for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; add('black', block(0.004, 0.012, 0.07, 0.001), [x + cos(a) * 0.057, y + sin(a) * 0.057, 0.16], [0, 0, a - PI / 2]); }
  }
  for (const z of [-0.13, 0.13]) { add('black', block(0.25, 0.034, 0.03, 0.006), [0, 0.043, z]); for (const x of [-0.105, 0.105]) { add('black', block(0.04, 0.03, 0.05, 0.004), [x, 0.02, z]); add('zinc', hex(0.006, 0.008), [x + Math.sign(x) * 0.012, 0.064, z]); } add('black', block(0.03, 0.1, 0.018, 0.004), [0, 0.1, z]); } add('steel', block(0.03, 0.016, 0.36, 0.003), [0, 0.022, 0]);
  add('black', block(0.045, 0.028, 0.07, 0.004), [0, 0.2, -0.02]); add('red', can(0.0045, 0, 0.006, 10), [0.01, 0.2, 0.015]); add('rubber', hose([[0, 0.2, -0.055], [0, 0.195, -0.12], [0.02, 0.16, -0.25], [0.045, 0.135, -0.33], [0.066, 0.125, -0.31]], 0.0045)); add('rubber', hose([[-0.01, 0.2, -0.055], [-0.012, 0.19, -0.13], [-0.03, 0.16, -0.25], [-0.05, 0.135, -0.33], [-0.066, 0.125, -0.31]], 0.0045)); return K.done();
}
let mat = null; const ready = {};
export function gunMat() {
  if (mat) return mat; const [map, rm, bump] = atlas(); return (mat = shade(new THREE.MeshStandardMaterial({ map, roughnessMap: rm, metalnessMap: rm, bumpMap: bump, bumpScale: 0.6, roughness: 1, metalness: 1, vertexColors: true, envMapIntensity: 1.15 })));
}
const once = (k, far, fn) => (ready[k + far] ||= far ? coarse(fn) : fn());
export const gunModel = (far = false) => ({ stand: once('stand', far, buildStand), tubes: once('tubes', far, buildTubes), pod: once('pod', far, buildPod) });
export const gunRound = () => once('round', false, buildRound), gunCase = () => once('case', false, buildCase);
