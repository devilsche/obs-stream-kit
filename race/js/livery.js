/* Race – Folierungen: ein gezeichnetes Bild läuft über Seiten, Haube, Dach und Heck, die Lackfarbe bleibt der Grund.
 *   DESIGNS                      Schlüssel → Beschriftung (auch race_srv/room.py: DECOS)
 *   wrap(key, box, no, lack, art) → Promise<Textur | null>; art = { id, pics } Entenbilder für DUCKS (oben klebt dort der Aufkleber, garage.js); box = [z0, z1, y0, y1, x] der lackierten Flächen in Metern, no = Startnummer
 *                                  Schlüssel auch rally, uaz, streif: Werkslackierungen einzelner Autos (specs.js: skin)
 *   deal(liste, seed)            Designs für ein Startfeld auslosen (KI und alle mit „Mixed“)
 * Aufbau des Bildes: drei Zeilen – linke Seite, rechte Seite, Aufsicht. Gezeichnet wird in Metern, Bug links; die rechte Seite ist gespiegelt,
 * Schrift und Bilder (g.pic, g.word) drehen sich dort zurück, damit sie lesbar bleiben. */
import * as THREE from 'three';
export const DESIGNS = { none: 'Plain paint', twotone: 'Two-tone', accent: 'Pinstripes', luckor: 'LuCKoR HD', entry: 'Entry', hoxbox: 'Hoxbox', luke: 'Luke', sunset: 'Sunset', surf: 'Surf', flower: 'Flower power', stripes: 'Racing stripes', flames: 'Flames', skull: 'Skull', heritage: 'Heritage stripe', works: 'Works team', endure: 'Endurance', shards: 'Shards', duck: 'My duck', ducks: 'Duck squad', mix: 'Surprise, new every race' };
// Die gewählte Lackfarbe bleibt immer sichtbar, Designs liegen nur darauf. Mischung je Rennen: gut die Hälfte auffällig, der Rest dezent oder einfarbig, nichts doppelt
const LOUD = { nice: ['flames', 'skull', 'stripes', 'heritage', 'luckor', 'luke'], bus: ['sunset', 'surf', 'flower', 'luke', 'luckor', 'ducks'], muscle: ['flames', 'stripes', 'heritage', 'endure', 'luckor', 'entry', 'hoxbox'], truck: ['works', 'luckor', 'endure', 'entry', 'hoxbox', 'flames', 'shards', 'luke'], gt: ['works', 'endure', 'shards', 'heritage', 'luckor', 'entry', 'hoxbox', 'stripes', 'luke'], tuning: ['shards', 'luckor', 'works', 'flames', 'endure', 'stripes', 'entry', 'hoxbox', 'luke', 'duck'], small: ['stripes', 'works', 'luckor', 'heritage', 'luke', 'shards', 'flames', 'entry', 'hoxbox', 'ducks', 'duck'], pubg: ['works', 'luckor', 'shards', 'stripes', 'endure', 'luke', 'flames', 'entry', 'hoxbox'] }, ANY = ['heritage', 'works', 'endure', 'luckor', 'shards', 'stripes', 'entry', 'hoxbox', 'flames', 'luke'], CALM = ['twotone', 'none', 'accent'];
export const DUCKS = new Set(['duck', 'ducks']);
export const seedOf = (t) => { let h = 7; for (const c of t) h = (h * 31 + c.codePointAt(0)) % 2147483629; return h + 1; };
// list = [{ cls, deco }] in Startreihenfolge → Design je Platz; gleicher seed, gleiches Ergebnis (alle Mitspieler sehen dasselbe)
export function deal(list, seed) {
  const R = rnd(seed), mix = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, used = new Set(list.map((e) => e.deco)), calm = mix(CALM); let k = Math.floor(R() * 5), c = 0;
  return list.map((e) => { if (e.deco && e.deco !== 'mix') return e.deco; if (k++ % 5 > (e.cls === 'pubg' ? 0 : 2)) return e.cls === 'pubg' ? 'none' : calm[c++ % calm.length]; const p = mix(LOUD[e.cls] || ANY), d = p.find((x) => !used.has(x)) || calm[c++ % calm.length]; used.add(d); return d; });
}
const PIC = { rally: 'models/sticker_luke.webp', luckor: 'assets/sticker_luckor.webp', entry: 'assets/sticker_entry.webp', hoxbox: 'assets/sticker_hoxbox.webp', luke: 'models/sticker_luke.webp' }, IMG = {};
const image = (k) => (IMG[k] ||= new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = PIC[k]; }));
const TAU = Math.PI * 2, W = 2048, H = 1536, ROW = H / 3;
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

/* ---------- Bausteine (Meter) ---------- */
const fade = (g, x0, y0, x1, y1, ...st) => { const f = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([p, c]) => f.addColorStop(p, c)); return f; };
const shape = (g, f, pts) => { g.fillStyle = f; g.beginPath(); pts.forEach((p, i) => (p.length === 2 ? (i ? g.lineTo(...p) : g.moveTo(...p)) : g.bezierCurveTo(...p))); g.closePath(); g.fill(); };
const disc = (g, x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
function palm(g, x, y, h, f, lean = 0.2, seed = 3) {
  const R = rnd(seed * 977), tx = x + h * lean, ty = y - h; g.strokeStyle = f; g.lineCap = 'round'; for (let i = 0; i < 14; i++) { const a = i / 14, b = (i + 1.3) / 14; g.lineWidth = h * (0.05 - 0.028 * a); g.beginPath(); g.moveTo(x + h * lean * a * a, y - h * a); g.lineTo(x + h * lean * b * b, y - h * b); g.stroke(); }
  for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.02 + 0.96 * i / 8) + (R() - 0.5) * 0.12, l = h * (0.42 + 0.1 * R()), dx = Math.cos(a) * l, dy = Math.sin(a) * l * 0.55, ex = tx + dx, ey = ty + dy + l * 0.42; g.fillStyle = f; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + dx * 0.55, ty + dy * 1.5 - l * 0.12, ex, ey); g.quadraticCurveTo(tx + dx * 0.5, ty + dy * 0.9 + l * 0.12, tx, ty); g.fill(); }
}
function wave(g, y, a, len, f, L, D, off = 0) { g.fillStyle = f; g.beginPath(); g.moveTo(-0.1, D + 0.1); g.lineTo(-0.1, y); for (let x = -0.1; x <= L + 0.12; x += 0.03) g.lineTo(x, y + Math.sin((x + off) / len * TAU) * a + Math.sin((x + off) / len * TAU * 2.3 + 1) * a * 0.3); g.lineTo(L + 0.1, D + 0.1); g.closePath(); g.fill(); }
function bloom(g, x, y, r, f, core, n = 5, turn = 0) { for (let i = 0; i < n; i++) { g.save(); g.translate(x, y); g.rotate(turn + i / n * TAU); g.fillStyle = f; g.beginPath(); g.ellipse(0, -r * 0.6, r * 0.36, r * 0.46, 0, 0, TAU); g.fill(); g.restore(); } disc(g, x, y, r * 0.3, core); }
function hibiscus(g, x, y, r, f, turn) { for (let i = 0; i < 5; i++) { g.save(); g.translate(x, y); g.rotate(turn + i / 5 * TAU); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-r * 0.75, -r * 0.45, -r * 0.5, -r * 1.08, 0, -r * 0.92); g.bezierCurveTo(r * 0.5, -r * 1.08, r * 0.75, -r * 0.45, 0, 0); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = r * 0.035; g.beginPath(); g.moveTo(0, -r * 0.15); g.lineTo(0, -r * 0.7); g.stroke(); g.restore(); } g.strokeStyle = '#ffd24a'; g.lineWidth = r * 0.09; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(turn) * r * 0.62, y + Math.sin(turn) * r * 0.62); g.stroke(); disc(g, x + Math.cos(turn) * r * 0.66, y + Math.sin(turn) * r * 0.66, r * 0.09, '#ff8a1c'); }
function peace(g, x, y, r, f) { g.strokeStyle = f; g.lineWidth = r * 0.2; g.beginPath(); g.arc(x, y, r * 0.88, 0, TAU); g.moveTo(x, y - r * 0.88); g.lineTo(x, y + r * 0.88); g.moveTo(x, y); g.lineTo(x - r * 0.62, y + r * 0.62); g.moveTo(x, y); g.lineTo(x + r * 0.62, y + r * 0.62); g.stroke(); }
function board(g, x, y, l, turn, a, b) { g.save(); g.translate(x, y); g.rotate(turn); const w = l * 0.15; g.beginPath(); g.moveTo(-l / 2, 0); g.bezierCurveTo(-l * 0.3, -w, l * 0.25, -w, l / 2, 0); g.bezierCurveTo(l * 0.25, w, -l * 0.3, w, -l / 2, 0); g.closePath(); g.fillStyle = a; g.fill(); g.save(); g.clip(); g.fillStyle = b; g.fillRect(-l / 2, -w * 0.16, l, w * 0.32); g.fillRect(-l * 0.3, -w, l * 0.045, w * 2); g.fillRect(-l * 0.23, -w, l * 0.018, w * 2); g.restore(); g.restore(); }
// schräge Balken wie im Streamlogo, vom Heck nach vorn ausdünnend
function bars(g, L, D, x0, n, col) { const w = L * 0.066, k = D * 0.62; for (let i = 0; i < n; i++) { const x = x0 + i * w * 1.32, ww = w * (0.35 + 0.65 * i / (n - 1)); shape(g, col(i / (n - 1), x), [[x + k, -0.02], [x + k + ww, -0.02], [x + ww, D + 0.02], [x, D + 0.02]]); } }

/* ---------- Werkslackierungen: gehören zu einem Auto (specs.js: skin) und liegen auf dessen erster Farbe, solange kein Design gewählt ist ----------
 * Z(z), Y(h) rechnen Autoachsen in Bildpunkte um, X(x) in der Aufsicht; sign = Schrift auf der Seite, hood = Schrift quer zum Auto, von vorn bzw. hinten lesbar */
const FONT = '"DM Sans", Ubuntu, Arial, sans-serif';
const tools = (g, e) => {
  const [z0, z1, y0, y1, w] = e.box, Z = (z) => z1 - z, Y = (h) => y1 - h, X = (x) => w - x, write = (t, s, c, o = {}) => { g.save(); g.scale(0.01, 0.01); g.font = `${o.i ? 'italic ' : ''}${o.b || 800} ${s * 100}px ${o.f || FONT}`; g.textAlign = o.a || 'center'; g.textBaseline = 'alphabetic'; if (o.w) { const k = o.w * 100 / g.measureText(t).width; g.scale(k, 1); } g.fillStyle = c; g.fillText(t, 0, s * 36); g.restore(); };
  return { Z, Y, X, write, quad: (c, pts) => shape(g, c, pts.map(([z, h]) => [Z(z), Y(h)])), cross: (c, pts) => shape(g, c, pts.map(([z, x]) => [Z(z), X(x)])),
    sign: (z, h, f, rot = 0) => e.back(Z(z), Y(h), rot, f), hood: (z, x, from, f) => { g.save(); g.translate(Z(z), X(x)); g.transform(0, -from, -from, 0, 0, 0); f(); g.restore(); } };
};
function rally(g, L, D, top, e) {
  const { Z, Y, X, write, quad, cross, sign, hood } = tools(g, e), R = '#e1252b', B = '#17509b', H = '#74b0ee', K = '#1a1b1e';
  const plate = (w, h, t) => { const box = (k, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(-w / 2 + k, -h / 2 + k, w - 2 * k, h - 2 * k, 0.05); g.fill(); }; box(0, K); box(0.012, '#eef1f3'); g.fillStyle = '#f2b705'; g.fillRect(-w / 2 + 0.035, -h / 2 + 0.03, w - 0.07, h * 0.24); g.save(); g.translate(0, -h / 2 + 0.03 + h * 0.12); write('VOLTRA', h * 0.2, '#5e2a79'); g.restore(); g.save(); g.translate(0, h * 0.15); write('35', h * 0.66, K, { b: 900, w: w * 0.62 }); g.restore(); };
  if (top) {
    cross(R, [[-0.62, 1], [-0.88, 1], [-0.88, -1], [-0.62, -1]]); cross(B, [[-0.88, 1], [-1.3, 1], [-1.3, -1], [-0.88, -1]]); cross(H, [[-1.3, 1], [-1.5, 1], [-1.5, -1], [-1.3, -1]]);
    // Haube: Entry-Schriftzug vorn, großes Abzeichen dahinter
    hood(1.6, 0, 1, () => write('FOREST GP', 0.2, K, { b: 800, w: 1.06 })); g.save(); g.translate(Z(1.17), X(0)); disc(g, 0, 0, 0.3, K); disc(g, 0, 0, 0.285, '#f2b705'); disc(g, 0, 0, 0.25, '#5e2a79'); disc(g, 0, 0, 0.235, '#f5f5f2'); g.restore(); if (e.img) hood(1.17, 0, 1, () => g.drawImage(e.img, -0.5, -0.25, 1, 0.5));
    hood(0.86, 0.48, 1, () => write('KERB KINGS', 0.066, '#c8102e', { b: 900 })); hood(0.86, -0.48, 1, () => write('GRIP LAB', 0.07, '#17509b', { b: 900 }));
    // Kofferdeckel: Startnummer und Teamname, von hinten lesbar
    hood(-1.82, 0.42, -1, () => plate(0.42, 0.36)); hood(-1.9, -0.42, -1, () => write('LuCKoR', 0.1, '#5e2a79', { b: 900, i: 1 })); hood(-2.0, -0.42, -1, () => write('MOTORSPORT', 0.05, K)); return;
  }
  quad(R, [[-0.6, 1.5], [-0.72, 0.9], [-1.04, 0.15], [-1.26, 0.15], [-1.0, 0.9], [-0.86, 1.5]]); quad(B, [[-0.86, 1.5], [-1.0, 0.9], [-1.26, 0.15], [-1.6, 0.15], [-1.34, 0.9], [-1.28, 1.5]]); quad(H, [[-1.28, 1.5], [-1.34, 0.9], [-1.6, 0.15], [-1.82, 0.15], [-1.54, 0.9], [-1.48, 1.5]]);
  for (const [i, c] of [[0, B], [1, R], [2, K]]) { const z = 1.72 - i * 0.085, h = 0.625, s = 0.085; quad(c, [[z, h], [z - 0.075, h + s], [z - 0.14, h + s], [z - 0.065, h], [z - 0.14, h - s], [z - 0.075, h - s]]); }
  sign(1.2, 0.665, () => write('OAK + IRON', 0.082, K, { b: 900 })); sign(1.2, 0.59, () => write('TUNING', 0.055, K, { b: 600 })); sign(0.845, 0.645, () => write('GRIP', 0.085, '#15803d', { b: 900, i: 1 }));
  sign(0.33, 0.62, () => plate(0.46, 0.4)); sign(-0.38, 0.655, () => write('NORDTAL', 0.105, '#15803d', { b: 800 })); sign(-0.38, 0.575, () => write('CRASH TEST CENTER', 0.036, '#15803d', { b: 600 }));
  sign(0.45, 0.325, () => write('FOREST GP', 0.085, K, { b: 800 })); sign(0.02, 0.325, () => write('VOLTRA', 0.085, '#5e2a79', { b: 900 })); sign(-0.5, 0.325, () => write('KERB KINGS', 0.085, '#c8102e', { b: 900 }));
  sign(-1.8, 0.68, () => write('LuCKoR', 0.1, '#5e2a79', { b: 900, i: 1 })); sign(-1.9, 0.55, () => write('GRIP LAB', 0.06, '#c8102e', { b: 900 }));
  sign(1.84, 0.4, () => { g.fillStyle = '#c8102e'; g.fillRect(-0.12, -0.045, 0.24, 0.09); write('VOLTRA', 0.068, '#ffffff', { b: 900, i: 1 }); });
}

// UAZ: abgewetzter weißer Streifen unter der Gürtelkante, dunkle Tarnkeile, Flicken in Rostschutzfarbe
function band(g, e, seed) {
  const { Z, Y } = tools(g, e), R = rnd(seed), a = Z(1.56), b = Z(-1.5), y = Y(1.04), h = 0.118; g.fillStyle = '#b9b6a8'; g.beginPath(); g.moveTo(a + 0.02, y); g.lineTo(b - 0.06, y); g.quadraticCurveTo(b, y, b, y + h / 2); g.quadraticCurveTo(b, y + h, b - 0.06, y + h); g.lineTo(a + 0.3, y + h); g.lineTo(a + 0.1, y + h * 0.9); g.lineTo(a, y + h * 0.45); g.closePath(); g.fill();
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 46; i++) { const x = a + R() * (b - a), up = R() > 0.45, c = up ? y : y + h; for (let k = 0; k < 9; k++) disc(g, x + (R() - 0.5) * 0.16, c + (R() - 0.5) * 0.05, 0.003 + 0.011 * R() * R(), '#000'); } for (let i = 0; i < 90; i++) disc(g, a + R() * (b - a), y + R() * h, 0.002 + 0.006 * R() * R(), '#000'); g.globalCompositeOperation = 'source-over';
}
function uaz(g, L, D, top, e) {
  const { quad, cross } = tools(g, e), K = 'rgba(30,36,24,.8)', N = '#6b2c20', T = 'rgba(112,110,84,.55)';
  if (top) { cross(K, [[1.3, 0.9], [0.95, 0.9], [0.62, 0.1], [0.78, -0.9], [1.1, -0.9], [0.9, 0]]); cross(K, [[0.1, 1], [-0.35, 1], [-0.75, -1], [-0.2, -1]]); cross(K, [[-1.35, 1], [-1.7, 1], [-1.5, 0], [-1.95, -1], [-1.4, -1], [-1.1, 0.1]]); cross(T, [[1.62, 0.5], [1.4, 0.3], [1.45, -0.2], [1.62, -0.35]]); cross(N, [[1.66, 0.72], [1.5, 0.72], [1.5, 0.48], [1.66, 0.48]]); return; }
  band(g, e, 41);
  quad(K, [[-0.2, 1.31], [-0.24, 1.31], [-0.24, 0.4], [0.17, 0.4]]); quad(K, [[-1.0, 1.31], [-1.3, 1.31], [-0.98, 0.4], [-0.67, 0.4]]); quad(K, [[0.62, 2.1], [0.3, 2.1], [0.05, 1.31], [0.42, 1.31]]); quad(K, [[-1.35, 2.1], [-1.62, 2.1], [-1.8, 1.31], [-1.55, 1.31]]); quad(K, [[1.1, 1.35], [0.86, 1.35], [1.02, 1.05], [1.22, 1.05]]);
  quad('#2b3438', [[0.72, 0.64], [0.56, 0.64], [0.52, 0.42], [0.64, 0.42]]); quad(N, [[1.7, 1.24], [1.57, 1.25], [1.57, 1.1], [1.7, 1.1]]); quad(N, [[0.31, 0.6], [0.13, 0.6], [0.16, 0.48], [0.31, 0.48]]); quad(N, [[-0.28, 0.55], [-0.66, 0.55], [-0.7, 0.61], [-0.78, 0.61], [-0.68, 0.47], [-0.26, 0.47]]); quad(N, [[-1.5, 0.69], [-1.72, 0.69], [-1.72, 0.62], [-1.48, 0.62]]);
  g.strokeStyle = 'rgba(70,42,30,.85)'; g.lineWidth = 0.008; g.strokeRect(tools(g, e).Z(-0.09), tools(g, e).Y(0.93), 0.13, 0.15);
}
const streif = (g, L, D, top, e) => { if (!top) band(g, e, 41); };

/* ---------- Designs: (g, L, D, top, e) – L Länge, D Höhe bzw. Breite, top = Aufsicht ---------- */
const DRAW = {
  rally, uaz, streif,
  twotone(g, L, D, top, e) {
    const c = e.light ? '#23262d' : '#efe9da', l = e.light ? '#c9a227' : '#2a2c31'; if (top) return; const y = D * 0.6; g.fillStyle = c; g.beginPath(); g.moveTo(-0.1, D + 0.1); g.lineTo(-0.1, y + D * 0.05); g.bezierCurveTo(L * 0.3, y - D * 0.02, L * 0.6, y - D * 0.02, L + 0.1, y - D * 0.08); g.lineTo(L + 0.1, D + 0.1); g.closePath(); g.fill();
    g.strokeStyle = l; g.lineWidth = 0.014; g.beginPath(); g.moveTo(-0.1, y + D * 0.03); g.bezierCurveTo(L * 0.3, y - D * 0.04, L * 0.6, y - D * 0.04, L + 0.1, y - D * 0.1); g.stroke();
  },
  accent(g, L, D, top, e) {
    const c = e.light ? '#7a1f2b' : '#f2b705', s = e.light ? '#23262d' : '#f5f5f2'; if (top) { g.fillStyle = c; g.fillRect(-0.1, D * 0.36, L + 0.2, 0.05); g.fillStyle = s; g.fillRect(-0.1, D * 0.36 + 0.065, L + 0.2, 0.015); return; }
    g.fillStyle = c; g.fillRect(-0.1, D * 0.58, L + 0.2, 0.035); g.fillStyle = s; g.fillRect(-0.1, D * 0.58 + 0.05, L + 0.2, 0.012); bars(g, L, D, L * 0.68, 3, (t) => (t < 0.6 ? c : s));
  },
  luckor(g, L, D, top, e) {
    bars(g, L, D, L * 0.42, 7, (t, x) => t > 0.99 || Math.round(t * 6) % 2 ? fade(g, x, 0, x + D * 0.5, D, [0, `rgba(242,183,5,${0.35 + 0.6 * t})`], [1, `rgba(255,216,90,${0.35 + 0.6 * t})`]) : fade(g, x, 0, x + D * 0.5, D, [0, `rgba(94,42,121,${0.4 + 0.55 * t})`], [1, `rgba(52,20,86,${0.4 + 0.55 * t})`]));
    if (!top) { const s = e.spot(2.55, L * 0.62); e.pic('luckor', s.x, s.y, s.w * 1.04, -0.11); };
  },
  entry(g, L, D, top, e) {
    shape(g, fade(g, 0, 0, L, 0, [0, '#ffffff'], [1, '#e9dcff']), top ? [[L * 0.8, 0], [L + 0.1, 0], [L + 0.1, D], [L * 0.9, D]] : [[L * 0.12, D * 0.92], [L * 0.32, D * 0.9, L * 0.4, D * 0.36, L + 0.1, D * 0.3], [L + 0.1, D * 0.86], [L * 0.6, D * 0.9, L * 0.4, D * 0.98, L * 0.12, D * 0.92]]);
    shape(g, fade(g, 0, 0, L, 0, [0, '#8b3fd0'], [1, '#3b1670']), top ? [[L * 0.88, 0], [L + 0.1, 0], [L + 0.1, D], [L * 0.98, D]] : [[-0.1, D * 0.93], [L * 0.35, D * 0.97, L * 0.6, D * 0.92, L + 0.1, D * 0.78], [L + 0.1, D + 0.1], [-0.1, D + 0.1]]);
    shape(g, fade(g, 0, 0, L, 0, [0, '#ffd75a'], [1, '#f2a405']), top ? [[L * 0.77, 0], [L * 0.8, 0], [L * 0.9, D], [L * 0.87, D]] : [[L * 0.1, D * 0.9], [L * 0.3, D * 0.86, L * 0.4, D * 0.3, L + 0.1, D * 0.22], [L + 0.1, D * 0.3], [L * 0.4, D * 0.36, L * 0.32, D * 0.9, L * 0.12, D * 0.93]]);
    if (!top) { const s = e.spot(2.2, L * 0.5); e.pic('entry', s.x, s.y, s.w * 1.06, -0.06); };
  },
  hoxbox(g, L, D, top, e) {   // vier Spielfarben als schräge Karten, hinten dunkel auslaufend
    const C = ['#e2474c', '#f4b41f', '#22a06b', '#3573e0'], a = L * 0.5, b = L * 0.115, k = D * 0.42; shape(g, '#17121f', [[a + 4 * b, -0.1], [L + 0.1, -0.1], [L + 0.1, D + 0.1], [a + 4 * b - k, D + 0.1]]);
    C.forEach((c, i) => { const x = a + i * b; shape(g, '#fff7ec', [[x, -0.1], [x + b * 0.86, -0.1], [x + b * 0.86 - k, D + 0.1], [x - k, D + 0.1]]); shape(g, c, [[x + b * 0.07, -0.1], [x + b * 0.79, -0.1], [x + b * 0.79 - k, D + 0.1], [x + b * 0.07 - k, D + 0.1]]); });
    if (!top) { const s = e.spot(2.2, L * 0.5); e.pic('hoxbox', s.x, s.y, s.w * 1.1, -0.06); }
  },
  luke(g, L, D, top, e) {
    const dark = e.light ? '#5e2a79' : '#f5f5f2'; shape(g, dark, [[L * 0.45, -0.1], [L * 0.465, -0.1], [L * 0.285, D + 0.1], [L * 0.27, D + 0.1]]); shape(g, '#f2b705', [[L * 0.385, -0.1], [L * 0.42, -0.1], [L * 0.24, D + 0.1], [L * 0.205, D + 0.1]]);
    const R = rnd(71); for (let i = 0; i < 11; i++) { const x = L * (0.03 + 0.95 * i / 10), y = D * (0.3 + (i % 2) * 0.36 + 0.06 * R()), r = Math.min(D, 1.1) * 0.075, f = i % 2 ? '#f2b705' : dark; g.save(); g.translate(x, y); g.rotate(-1.3 + R() * 0.5); g.fillStyle = f; g.beginPath(); g.ellipse(0, 0, r, r * 0.8, 0, 0, TAU); g.fill(); for (const [a, b] of [[-0.95, -0.85], [-0.35, -1.3], [0.35, -1.3], [0.95, -0.85]]) { g.beginPath(); g.ellipse(a * r, b * r, r * 0.3, r * 0.42, a * 0.4, 0, TAU); g.fill(); } g.restore(); }
    if (!top) { const s = e.spot(1, D * 0.9); e.pic('luke', s.x, s.y, s.w * 2.1, 0); };
  },
  sunset(g, L, D, top) {
    if (top) return;
    g.fillStyle = fade(g, 0, 0, 0, D, [0, '#3a1a5e'], [0.28, '#a02c78'], [0.5, '#f0564a'], [0.68, '#ffa53a'], [0.72, '#ffd36b']); g.fillRect(-0.1, -0.1, L + 0.2, D + 0.2);
    const sx = L * 0.5, sy = D * 0.7, r = D * 0.44; g.save(); g.beginPath(); g.rect(-0.1, -0.1, L + 0.2, sy + 0.1); g.clip(); disc(g, sx, sy, r * 1.5, 'rgba(255,214,120,.18)'); disc(g, sx, sy, r * 1.22, 'rgba(255,214,120,.25)'); disc(g, sx, sy, r, fade(g, 0, sy - r, 0, sy, [0, '#fff3b0'], [0.6, '#ffc83d'], [1, '#ff6a3d'])); g.restore();
    const R = rnd(19); g.fillStyle = 'rgba(255,190,120,.4)'; for (let i = 0; i < 9; i++) { const x = R() * L, y = D * (0.12 + 0.34 * R()), w = L * (0.06 + 0.12 * R()); g.beginPath(); g.ellipse(x, y, w, D * 0.014, 0, 0, TAU); g.fill(); }
    for (const [a, h, c] of [[0.5, 0.17, '#7a2560'], [1.7, 0.11, '#5a1c55']]) { g.fillStyle = c; g.beginPath(); g.moveTo(-0.1, sy); for (let x = -0.1; x <= L + 0.1; x += 0.04) { const e = Math.abs(x - sx) / L * 2; g.lineTo(x, sy - D * h * Math.max(0, e - 0.35) * (1 + 0.5 * Math.sin(x * 3.1 + a) + 0.25 * Math.sin(x * 7.3 + a))); } g.lineTo(L + 0.1, sy); g.closePath(); g.fill(); }
    g.fillStyle = fade(g, 0, sy, 0, D, [0, '#d0486a'], [0.4, '#6a2170'], [1, '#22104a']); g.fillRect(-0.1, sy, L + 0.2, D - sy + 0.1); for (let i = 0; i < 34; i++) { const t = R(), y = sy + (D - sy) * (0.04 + 0.92 * t), w = r * (1 - 0.35 * t) * (0.25 + 0.6 * R()); g.fillStyle = `rgba(255,${190 - 60 * t | 0},90,${0.8 - 0.5 * t})`; g.beginPath(); g.ellipse(sx + (R() - 0.5) * r * 1.1, y, w, D * 0.007, 0, 0, TAU); g.fill(); }
    const S = '#180a2e'; shape(g, S, [[-0.1, D + 0.1], [-0.1, D * 0.84], [L * 0.1, D * 0.8, L * 0.2, D * 0.9, L * 0.3, D + 0.1]]); shape(g, S, [[L + 0.1, D + 0.1], [L + 0.1, D * 0.8], [L * 0.9, D * 0.78, L * 0.8, D * 0.88, L * 0.68, D + 0.1]]); palm(g, L * 0.1, D * 0.88, D * 0.66, S, 0.26, 3); palm(g, L * 0.17, D * 0.92, D * 0.46, S, 0.34, 5); palm(g, L * 0.92, D * 0.86, D * 0.7, S, -0.24, 7); palm(g, L * 0.84, D * 0.92, D * 0.44, S, -0.36, 11);
    g.strokeStyle = S; g.lineWidth = D * 0.012; for (const [x, y, s] of [[0.36, 0.26, 1], [0.41, 0.2, 0.7], [0.63, 0.24, 0.8]]) { const w = D * 0.055 * s; g.beginPath(); g.moveTo(L * x - w, D * y - w * 0.3); g.quadraticCurveTo(L * x - w * 0.3, D * y - w * 0.7, L * x, D * y); g.quadraticCurveTo(L * x + w * 0.3, D * y - w * 0.7, L * x + w, D * y - w * 0.3); g.stroke(); }
  },
  surf(g, L, D, top) {
    if (top) return;
    g.fillStyle = fade(g, 0, 0, 0, D, [0, 'rgba(255,241,208,.96)'], [0.6, 'rgba(255,214,150,.96)']); g.fillRect(-0.1, -0.1, L + 0.2, D + 0.2); disc(g, L * 0.22, D * 0.36, D * 0.24, '#ff8a4c'); disc(g, L * 0.22, D * 0.36, D * 0.18, '#ffb347');
    for (const [y, c] of [[0.05, '#e8573f'], [0.1, '#f2a33a'], [0.15, '#2a9d8f']]) { g.fillStyle = c; g.fillRect(-0.1, D * y, L + 0.2, D * 0.035); }
    wave(g, D * 0.62, D * 0.05, L * 0.42, '#7fd6cf', L, D, 0.3); wave(g, D * 0.7, D * 0.05, L * 0.36, '#2fb3b0', L, D, 1.1);
    // brechende Welle mit Gischt
    const x = L * 0.66, y = D * 0.72, r = D * 0.4; shape(g, fade(g, 0, y - r, 0, D, [0, '#1fa3b5'], [1, '#0b4f77']), [[x - r * 2.6, D + 0.1], [x - r * 1.6, y + r * 0.3, x - r * 1.1, y - r * 0.95, x + r * 0.05, y - r], [x + r * 0.85, y - r * 1.02, x + r * 1.05, y - r * 0.25, x + r * 0.62, y - r * 0.02], [x + r * 0.72, y - r * 0.5, x + r * 0.1, y - r * 0.62, x - r * 0.12, y - r * 0.12], [x - r * 0.25, y + r * 0.35, x + r * 0.5, y + r * 0.62, x + r * 2.6, D + 0.1]]);
    g.strokeStyle = '#f4fffd'; g.lineCap = 'round'; g.lineWidth = r * 0.09; g.beginPath(); g.moveTo(x - r * 1.15, y - r * 0.42); g.bezierCurveTo(x - r * 0.7, y - r * 0.95, x - r * 0.2, y - r * 1.04, x + r * 0.1, y - r); g.bezierCurveTo(x + r * 0.85, y - r * 1.02, x + r * 1.05, y - r * 0.25, x + r * 0.62, y - r * 0.02); g.stroke(); g.lineWidth = r * 0.03; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(x - r * (1.2 - i * 0.1), y - r * (0.25 - i * 0.12)); g.bezierCurveTo(x - r * (0.75 - i * 0.07), y - r * (0.8 - i * 0.08), x - r * 0.35, y - r * (0.88 - i * 0.07), x - r * 0.05 + i * r * 0.03, y - r * (0.86 - i * 0.05)); g.stroke(); }
    const R = rnd(37); for (let i = 0; i < 26; i++) disc(g, x + r * (0.35 + 0.95 * R()), y - r * (1.05 * R()), r * (0.02 + 0.05 * R()), 'rgba(255,255,255,.9)'); wave(g, D * 0.88, D * 0.03, L * 0.27, '#0b4f77', L, D, 0.2); wave(g, D * 0.93, D * 0.022, L * 0.2, '#083a5b', L, D, 0.7);
    board(g, L * 0.36, D * 0.6, D * 0.95, -0.5, '#fff6df', '#e8573f'); palm(g, L * 0.06, D * 0.8, D * 0.6, '#1c5a4f', 0.22, 9); hibiscus(g, L * 0.93, D * 0.36, D * 0.17, '#e8467c', 0.3); hibiscus(g, L * 0.86, D * 0.5, D * 0.11, '#ff8a4c', 1.1);
  },
  flower(g, L, D, top, e) {
    const c0 = e.spot(1, D * 0.75);
    const C = ['#ff5da2', '#ffd23f', '#ffffff', '#ff8c42', '#8e5bd6', '#4cc9a0'], R = rnd(top ? 211 : 97), put = []; let k = 0; for (let t = 0; t < 500 && k < (top ? 26 : 30); t++) { const r = D * (0.07 + 0.13 * R()), x = R() * L, y = D * (0.05 + 0.9 * R()); if (put.some((p) => Math.hypot(p[0] - x, p[1] - y) < (p[2] + r) * 0.95) || (!top && Math.hypot(x - c0.x, y - c0.y) < c0.w * 0.52 + r)) continue; put.push([x, y, r]); const c = C[k++ % 6]; bloom(g, x, y, r, c, c === '#ffd23f' ? '#8a4b16' : '#ffd23f', k % 3 ? 5 : 7, R() * 3); }
    if (!top) { const r = c0.w / 2; disc(g, c0.x, c0.y, r, '#ffffff'); peace(g, c0.x, c0.y, r * 0.82, '#5e2a79'); }
  },
  stripes(g, L, D, top, e) {
    const main = e.light ? '#3b1a5e' : '#f5f5f2';   // auf hellem Lack dunkle Streifen
    if (top) { for (const s of [-1, 1]) { g.fillStyle = main; g.fillRect(-0.1, D * (0.5 + s * 0.105) - D * 0.075, L + 0.2, D * 0.15); g.fillStyle = '#f2b705'; g.fillRect(-0.1, D * (0.5 + s * 0.2) - D * 0.008, L + 0.2, D * 0.016); } return; }
    g.fillStyle = main; g.fillRect(-0.1, D * 0.83, L + 0.2, D * 0.075); g.fillStyle = '#f2b705'; g.fillRect(-0.1, D * 0.925, L + 0.2, D * 0.02); const s = e.spot(1, 0.7), r = s.w / 2; disc(g, s.x, s.y, r, '#141418'); disc(g, s.x, s.y, r * 0.94, '#f5f5f2'); e.word(String(e.no), s.x, s.y, r * 1.25, '#141418');
  },
  flames(g, L, D, top) {
    const R = rnd(53), tongue = (y, l, h, f) => shape(g, f, [[-0.1, y - h], [l * 0.35, y - h * 1.15, l * 0.42, y - h * 0.1, l * 0.62, y - h * 0.5], [l * 0.78, y - h * 0.8, l * 0.86, y - h * 0.35, l, y - h * 0.55], [l * 0.86, y + h * 0.1, l * 0.7, y + h * 0.05, l * 0.55, y + h * 0.35], [l * 0.42, y + h * 0.62, l * 0.3, y + h * 0.4, -0.1, y + h]]);
    for (const [k, a, b] of [[1.1, '#c81e0a', '#ff4a12'], [0.92, '#ff5a12', '#ff9a1c'], [0.7, '#ffa01c', '#ffd84a'], [0.42, '#ffe27a', '#fff6c8']]) { const n = top ? 6 : 4, r2 = rnd(29); for (let i = 0; i < n; i++) { const y = D * (i + 0.5) / n, l = L * (0.42 + 0.3 * r2()) * k; tongue(y, l, D / n * 0.62 * Math.sqrt(k), fade(g, 0, 0, l, 0, [0, b], [1, a])); } } void R;
  },
  // eigene Ente groß auf der Tür: Goldscheibe, Bugwelle nach hinten, Spritzer
  duck(g, L, D, top, e) {
    const deep = e.light ? '#5e2a79' : '#7d3fa3', foam = 'rgba(255,255,255,.9)'; if (top) return;
    const s = e.spot(1, D * 1.05), r = Math.max(s.w, D * 0.5) * 0.62, R = rnd(83); wave(g, D * 0.80, D * 0.035, L * 0.26, foam, L, D, 0.1); wave(g, D * 0.83, D * 0.035, L * 0.26, deep, L, D, 0.1); wave(g, D * 0.93, D * 0.03, L * 0.19, '#f2b705', L, D, 0.3);
    for (let i = 0; i < 5; i++) { const y = s.y - r * 0.62 + i * r * 0.31, l = L - s.x - r * 0.4; shape(g, i % 2 ? '#f2b705' : deep, [[s.x + r * 0.5, y - r * 0.09], [s.x + r * 0.5 + l * (0.95 - 0.13 * Math.abs(i - 2)), y - r * 0.01 - r * 0.12], [s.x + r * 0.5, y + r * 0.09]]); }
    disc(g, s.x, s.y, r * 1.05, foam); disc(g, s.x, s.y, r, '#f2b705'); disc(g, s.x, s.y, r * 0.9, deep); for (let i = 0; i < 16; i++) { const a = Math.PI * (0.08 + 0.84 * R()), q = r * (1.12 + 0.5 * R()); disc(g, s.x + Math.cos(a) * q, s.y + Math.sin(a) * q * 0.75, r * (0.025 + 0.05 * R()), i % 3 ? foam : '#f2b705'); }
    e.duck(0, s.x, s.y - r * 0.04, r * 1.95, 0.05);
  },
  // Entenbande: alle schwimmen auf der Welle nach vorn, die eigene Ente vornweg und auf der Haube
  ducks(g, L, D, top, e) {
    const deep = e.light ? '#5e2a79' : '#7d3fa3'; if (top) return;
    const top0 = D * 0.66, h = Math.min(D * 0.5, L / (e.n + 0.6) * 1.25), step = (L * 0.94 - h) / (e.n - 1 || 1); wave(g, top0 - D * 0.02, D * 0.035, L * 0.2, 'rgba(255,255,255,.9)', L, D); wave(g, top0 + D * 0.015, D * 0.035, L * 0.2, deep, L, D);
    for (let i = e.n - 1; i >= 0; i--) { const x = L * 0.03 + h / 2 + i * step, k = i ? 0.86 + 0.14 * ((i * 7) % 3) / 2 : 1.12; e.duck(i, x, top0 - h * k * 0.30 + Math.sin(i * 2.1) * D * 0.02, h * k, Math.sin(i * 1.7) * 0.09); }
    wave(g, top0 + D * 0.10, D * 0.03, L * 0.16, '#f2b705', L, D, 0.2); wave(g, top0 + D * 0.135, D * 0.03, L * 0.16, deep, L, D, 0.2);
  },
  // Totenkopf mit gekreuzten Schraubenschlüsseln auf Tür und Haube, dahinter Risse im Lack
  skull(g, L, D, top, e) {
    const bone = '#ece6d6', ink = '#0d0d10', s = top ? e.lid(1.02) : e.spot(1.25, D * 1.35), r = top ? s.w * 0.4 : s.w * 0.33, R = rnd(37);
    const key = (a) => { g.save(); g.rotate(a); g.strokeStyle = ink; g.lineCap = 'round'; for (const [w, c] of [[0.34, ink], [0.22, '#b9bec4']]) { g.strokeStyle = c; g.lineWidth = r * w; g.beginPath(); g.moveTo(-r * 1.35, 0); g.lineTo(r * 1.35, 0); g.stroke(); for (const d of [-1, 1]) { g.beginPath(); g.arc(d * r * 1.62, 0, r * 0.25, d > 0 ? 0.75 : 0.75 + Math.PI, d > 0 ? TAU - 0.75 : Math.PI * 3 - 0.75); g.stroke(); } } g.restore(); };
    g.strokeStyle = e.light ? 'rgba(13,13,16,.75)' : 'rgba(236,230,214,.6)'; for (let i = 0; i < 9; i++) { let a = i / 9 * TAU + R() * 0.4, x = s.x + Math.cos(a) * r * 1.2, y = s.y + Math.sin(a) * r * 1.2; g.lineWidth = r * 0.05; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < (top ? 3 : 6); k++) { a += (R() - 0.5) * 1.1; x += Math.cos(a) * r * 0.34; y += Math.sin(a) * r * 0.34; g.lineTo(x, y); } g.stroke(); }
    g.save(); g.translate(s.x, s.y); if (top) g.rotate(Math.PI / 2); key(0.62); key(Math.PI - 0.62);
    const head = (k, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(-r * 0.42 * k, r * 0.86 * k); g.bezierCurveTo(-r * 0.46 * k, r * 0.5 * k, -r * 0.95 * k, r * 0.5 * k, -r * 0.92 * k, -r * 0.12 * k); g.bezierCurveTo(-r * 0.88 * k, -r * 1.12 * k, r * 0.88 * k, -r * 1.12 * k, r * 0.92 * k, -r * 0.12 * k); g.bezierCurveTo(r * 0.95 * k, r * 0.5 * k, r * 0.46 * k, r * 0.5 * k, r * 0.42 * k, r * 0.86 * k); g.closePath(); g.fill(); };
    head(1.09, ink); head(1, bone); for (const d of [-1, 1]) { g.save(); g.translate(d * r * 0.4, r * 0.02); g.rotate(d * -0.2); g.fillStyle = ink; g.beginPath(); g.ellipse(0, 0, r * 0.27, r * 0.23, 0, 0, TAU); g.fill(); disc(g, d * -r * 0.05, r * 0.02, r * 0.06, '#d4210f'); g.restore(); }
    shape(g, ink, [[0, r * 0.22], [r * 0.12, r * 0.46], [0, r * 0.41], [-r * 0.12, r * 0.46]]); g.strokeStyle = ink; g.lineWidth = r * 0.045; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * r * 0.15, r * 0.6); g.lineTo(i * r * 0.14, r * 0.85); g.stroke(); } g.beginPath(); g.moveTo(-r * 0.4, r * 0.71); g.lineTo(r * 0.4, r * 0.71); g.stroke(); g.restore();
  },
  // klassischer Mittelstreifen mit Saum, seitlich ein Keil, der nach hinten breiter wird; Startnummern in Kreisen
  heritage(g, L, D, top, e) {
    const c = e.light ? '#14304f' : '#f47b20', edge = e.light ? '#f47b20' : '#f5f5f2';
    if (top) { const w = D * 0.17; g.fillStyle = edge; g.fillRect(-0.1, D * 0.5 - w - 0.028, L + 0.2, 2 * w + 0.056); g.fillStyle = c; g.fillRect(-0.1, D * 0.5 - w, L + 0.2, 2 * w); const s = e.lid(0.95); roundel(g, e, s, s.w * 0.42, true); return; }
    const y = D * 0.56, k = (d) => [[-0.1, y - D * 0.035 - d], [L * 0.35, y - D * 0.05 - d, L * 0.7, y - D * 0.10 - d, L + 0.1, y - D * 0.17 - d], [L + 0.1, y + D * 0.10 + d], [L * 0.7, y + D * 0.06 + d, L * 0.35, y + D * 0.045 + d, -0.1, y + D * 0.035 + d]]; shape(g, edge, k(0.028)); shape(g, c, k(0)); roundel(g, e, e.spot(1, 0.66)); team(g, e, L, D, ['GRIP LAB', 'OAK + IRON', 'VOLTRA'], '#ffffff', '#16181d');
  },
  // Werksteam: dunkler Sockel mit schrägem Anstieg zum Heck, zwei Farbkeile, Startnummer und Sponsoren
  works(g, L, D, top, e) {
    const a = '#16181d', b = '#d3202a', c = e.light ? '#1f4fa3' : '#f5f5f2';
    if (top) { shape(g, a, [[L * 0.80, -0.1], [L + 0.1, -0.1], [L + 0.1, D + 0.1], [L * 0.80, D + 0.1], [L * 0.87, D * 0.5]]); shape(g, b, [[L * 0.765, -0.1], [L * 0.80, -0.1], [L * 0.87, D * 0.5], [L * 0.80, D + 0.1], [L * 0.765, D + 0.1], [L * 0.835, D * 0.5]]); shape(g, b, [[-0.1, D * 0.3], [L * 0.05, D * 0.5], [-0.1, D * 0.7]]); const s = e.lid(0.95); roundel(g, e, s, s.w * 0.42, true); return; }
    const low = (d) => [[-0.1, D * (0.80 - d)], [L * 0.44, D * (0.74 - d)], [L * 0.70, D * (0.20 - d)], [L + 0.1, D * (0.10 - d)]]; shape(g, c, [...low(0.13), [L + 0.1, D + 0.1], [-0.1, D + 0.1]]); shape(g, b, [...low(0.08), [L + 0.1, D + 0.1], [-0.1, D + 0.1]]); shape(g, a, [...low(0), [L + 0.1, D + 0.1], [-0.1, D + 0.1]]); roundel(g, e, e.spot(1, 0.66)); team(g, e, L, D, ['VOLTRA', 'KERB KINGS', 'NORDTAL'], '#ffffff', a);
  },
  // Langstrecke: schräge Farbblöcke über die ganze Flanke und das Dach
  endure(g, L, D, top, e) {
    const C = e.light ? ['#0f6b66', '#f2b705', '#15171b'] : ['#19a7a0', '#f2b705', '#f5f5f2'], lean = top ? 0 : D * 0.55; let x = L * (top ? 0.40 : 0.46); for (const [w, c] of [[0.045, C[1]], [0.018, null], [0.15, C[0]], [0.018, null], [0.05, C[2]], [0.018, null], [0.022, C[0]]]) { if (c) shape(g, c, [[x + lean, -0.05], [x + lean + w * L, -0.05], [x + w * L, D + 0.05], [x, D + 0.05]]); x += w * L; }
    if (top) { const s = e.lid(0.95); roundel(g, e, s, s.w * 0.42, true); return; } g.fillStyle = C[2]; g.fillRect(-0.1, D * 0.90, L + 0.2, D * 0.2); g.fillStyle = C[1]; g.fillRect(-0.1, D * 0.875, L + 0.2, D * 0.025); roundel(g, e, e.spot(1, 0.66)); team(g, e, L, D, ['FOREST GP', 'GRIP LAB', 'KERB KINGS'], e.light ? '#15171b' : '#f5f5f2');
  },
  // Splitter: kantige Scherben, vom Heck nach vorn kleiner und lichter
  shards(g, L, D, top, e) {
    const C = e.light ? ['#16181d', '#5e2a79', '#2b2f38', '#f2b705'] : ['#f5f5f2', '#8b3fd0', '#16181d', '#f2b705'], R = rnd(top ? 311 : 137), n = 46; for (let i = 0; i < n; i++) { const t = i / (n - 1), x = L * (1.04 - 0.84 * t + 0.05 * (R() - 0.5)), y = D * R(), r = Math.min(D, 1.3) * (0.34 - 0.27 * t) * (0.7 + 0.6 * R()), a = -0.5 + 0.35 * (R() - 0.5), c = Math.cos(a), s = Math.sin(a), p = [[-1.5 - R(), 0.05], [0.1 * R(), -0.42 - 0.3 * R()], [1.1 + 0.5 * R(), -0.1 + 0.2 * R()], [0.2 * R(), 0.3 + 0.3 * R()]]; shape(g, C[i % 9 === 4 ? 3 : Math.floor(R() * 3)], p.map(([u, v]) => [x + (u * c - v * s) * r, y + (u * s + v * c) * r])); }
    if (top) { const s = e.lid(0.95); roundel(g, e, s, s.w * 0.42, true); return; } roundel(g, e, e.spot(1, 0.66)); team(g, e, L, D, ['OAK + IRON', 'VOLTRA', 'GRIP LAB'], '#ffffff', '#16181d');
  }
};
// Startnummer im weißen Kreis; quer = auf der Haube, von vorn lesbar
function roundel(g, e, s, r = s.w / 2, quer = false) {
  disc(g, s.x, s.y, r, '#141418'); disc(g, s.x, s.y, r * 0.93, '#f5f5f2'); const t = String(e.no); if (!quer) { e.word(t, s.x, s.y, r * 1.25, '#141418'); return; }
  g.save(); g.translate(s.x, s.y); g.transform(0, -1, -1, 0, 0, 0); g.scale(0.01, 0.01); g.font = `800 ${r * 125}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#141418'; g.fillText(t, 0, r * 7.5); g.restore();
}
// Sponsorennamen auf freiem Blech neben der Startnummer; mit grund auf einem Schild
function team(g, e, L, D, names, c, grund) {
  for (const t of names) { const s = e.spot(5.2, Math.min(0.8, L * 0.17), true); if (!s || s.w < 0.3) return; if (grund) { g.fillStyle = grund; g.fillRect(s.x - s.w / 2, s.y - s.w * 0.096, s.w, s.w * 0.192); } e.word(t, s.x, s.y, s.w * 0.125, c); }
}

// Wandbild: weicher Rand vorn und hinten, oben gewellt abgeschlossen; außerhalb bleibt der Lack frei
const MURAL = { sunset: 1, surf: 1 };
function mural(g, L, D) {
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = fade(g, L * 0.16, D * 0.2, L * 0.4, D * 0.55, [0, 'rgba(0,0,0,0)'], [0.55, '#000'], [1, '#000']); g.fillRect(-0.1, -0.1, L + 0.2, D + 0.2);
  g.fillStyle = fade(g, 0, D * 0.3, 0, D * 0.46, [0, 'rgba(0,0,0,0)'], [1, '#000']); g.fillRect(-0.1, -0.1, L + 0.2, D + 0.2); g.fillStyle = fade(g, L * 0.9, 0, L, 0, [0, '#000'], [1, 'rgba(0,0,0,0)']); g.fillRect(-0.1, -0.1, L + 0.2, D + 0.2); g.globalCompositeOperation = 'source-over';
}
// größte freie Blechfläche mit dem Seitenverhältnis a (Breite : Höhe): { x, y, w } in Metern, Mitte und Breite; nahe der Wagenmitte lieber als am Rand
// Belegte Stellen werden in der Maske gestrichen, die nächste Suche weicht ihnen aus; need = ohne Platz lieber nichts
function spot(mask, L, D, a, max, need = false) {
  const base = need ? null : { x: L * 0.5, y: D * 0.5, w: Math.min(max, D * a * 0.6) }; if (!mask) return base; const { w: X, h: Y, m } = mask, S = new Int32Array((X + 1) * (Y + 1)); for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) S[(y + 1) * (X + 1) + x + 1] = m[y * X + x] + S[y * (X + 1) + x + 1] + S[(y + 1) * (X + 1) + x] - S[y * (X + 1) + x];
  let top = -9, pick = null; for (let w = max; w > 0.25; w *= 0.93) { const cw = Math.round(w / L * X), ch = Math.max(1, Math.round(w / a / D * Y)); if (cw >= X || ch >= Y) continue; let best = null, cost = 9; for (let y = 0; y + ch <= Y; y++) for (let x = 0; x + cw <= X; x++) { const n = S[(y + ch) * (X + 1) + x + cw] - S[y * (X + 1) + x + cw] - S[(y + ch) * (X + 1) + x] + S[y * (X + 1) + x]; if (n < cw * ch * 0.965) continue; const c = Math.abs((x + cw / 2) / X - 0.53) + 0.3 * Math.abs((y + ch / 2) / Y - 0.55); if (c < cost) { cost = c; best = { x: (x + cw / 2) / X * L, y: (y + ch / 2) / Y * D, w }; } } if (best && w / max - 1.6 * cost > top) { top = w / max - 1.6 * cost; pick = best; } }   // Größe gegen Abstand zur Mitte abwägen
  if (pick) { const k = pick.w / 2 + 0.05, h = pick.w / a / 2 + 0.04; for (let y = Math.max(0, Math.floor((pick.y - h) / D * Y)); y < Math.min(Y, (pick.y + h) / D * Y); y++) for (let x = Math.max(0, Math.floor((pick.x - k) / L * X)); x < Math.min(X, (pick.x + k) / L * X); x++) m[y * X + x] = 0; }
  return pick || base;
}
const CACHE = new Map(), NUMBERED = new Set(['stripes', 'heritage', 'works', 'endure', 'shards']);
export async function wrap(key, box, no = 7, paint = '#888888', art = null) {
  const light = [1, 3, 5].reduce((s, k, i) => s + parseInt(paint.slice(k, k + 2), 16) * [0.3, 0.59, 0.11][i], 0) > 150;
  if (!DRAW[key] || (DUCKS.has(key) && !art)) return null; const id = key + (art ? art.id : '') + box.map((v) => v.toFixed(2)) + (NUMBERED.has(key) ? no : '') + light; const c = CACHE.get(id); if (c) { CACHE.delete(id); CACHE.set(id, c); return c; }
  const img = PIC[key] ? await image(key) : null, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), L = box[1] - box[0], hs = box[3] - box[2], wd = box[4] * 2;
  for (let row = 0; row < 3; row++) {
    const top = row === 2, D = top ? wd : hs, flip = row === 1, mask = box.mask && { ...box.mask, m: box.mask.m.slice() }; g.save(); g.beginPath(); g.rect(0, row * ROW, W, ROW); g.clip(); g.translate(flip ? W : 0, row * ROW); g.scale((flip ? -1 : 1) * W / L, ROW / D);
    const back = (x, y, rot, f) => { g.save(); g.translate(x, y); if (flip) g.scale(-1, 1); g.rotate(rot); f(); g.restore(); };
    DRAW[key](g, L, D, top, { no, light, box, img, back, n: art ? art.pics.length : 0,
      // Enten schauen auf beiden Seiten nach vorn; das Bild selbst schaut nach rechts
      duck: (k, x, y, w, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(-1, 1); g.drawImage(art.pics[k % art.pics.length], -w / 2, -w / 2, w, w); g.restore(); }, spot: (a, max, need) => spot(mask, L, hs, a, max, need),
      // freie Stelle der Haube in der Aufsicht, k = Anteil der Breite
      lid: (k) => { const s = box.lid?.(); return s ? { x: box[1] - s.z, y: box[4] - s.x, w: s.w * k } : { x: L * 0.2, y: D * 0.5, w: D * 0.36 * k }; }, pic: (k, x, y, w, rot) => img && back(x, y, rot, () => { g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 12; g.drawImage(img, -w / 2, -w / 4, w, w / 2); }), word: (t, x, y, s, c2) => back(x, y, 0, () => { g.scale(0.01, 0.01); g.font = `800 ${s * 100}px "DM Sans", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c2; g.fillText(t, 0, s * 6); }) }); if (MURAL[key] && !top) mural(g, L, D); g.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; CACHE.set(id, t); if (CACHE.size > 14) { const [k, o] = CACHE.entries().next().value; CACHE.delete(k); o.dispose(); } return t;
}
