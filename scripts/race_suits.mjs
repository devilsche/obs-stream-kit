/* Race – zeichnet die Anzüge für build_race_racer.mjs: je Design eine Farbmaske suit-<design>.webp auf dem gemeinsamen Blatt von Anzug, Helm und Schuhen.
 * Rot, Grün und Blau sagen, wie viel von Farbe 1, 2 und 3 hier liegt, der Rest ist die Grundfarbe; die vier Farben kommen im Spiel aus race/js/suits.js.
 * Gezeichnet wird nicht auf dem Blatt, sondern am stehenden Menschen (Meter, +x = links, +z vorn): Nähte des Blatts sieht man dadurch nicht.
 * Ein Design ist eine Funktion (q) → nichts; q.ink(farbe, menge) trägt Farbe auf (0 Grund … 3). Felder von q: p Ort, n Richtung, s |x|, side 1 links −1 rechts,
 *   part torso | arm | leg | hand | foot | head, t Lage am Glied (0 oben, 1 Gelenk, 2 Ende), a Winkel ums Glied (0 außen, ± 1.57 vorn/hinten),
 *   pad Polster und Keder der Vorlage, front/back, h Ort am Helm (Meter um die Kopfmitte), line(abstand, halbe Breite), text(name, x, y, breite) */
const SIGN = { luckor: ['LuCKoR', 900], volt: ['VOLTRA', 900], grip: ['GRIP LAB', 800], nord: ['NORDTAL', 800], rally: ['RALLYE TEAM', 800], oak: ['OAK + IRON', 800], n7: ['7', 900], crew: ['HAVE A NICE DAY', 900], pit: ['PIT CREW', 800] };
const fbm = (() => { const h = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }, n = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), l = (a, b, t) => a + (b - a) * t, r = (q) => l(l(h(i, j, q), h(i + 1, j, q), u), l(h(i, j + 1, q), h(i + 1, j + 1, q), u), v); return l(r(k), r(k + 1), w); }; return (p, f, o = 4) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++, f *= 2.1, a /= 2) { s += a * n(p.x * f + 31, p.y * f + 17, p.z * f + 53); t += a; } return s / t; }; })();
// Flamme: Zungen steigen von y0 nach oben, u = Lage ringsum (Bogenlänge)
const tongues = (u, k) => { const w = (x) => Math.abs(((x % 1) + 1) % 1 - 0.5) * 2, a = Math.pow(w(u * k), 1.5), b = Math.pow(w(u * k * 1.7 + 0.37), 1.7) * 0.75, c = Math.pow(w(u * k * 0.6 + 0.2), 1.3) * 0.6; return Math.max(a, b, c); };

const helmet = {
  works(q) { const { h } = q; q.ink(1, q.up(h.y - 0.018 + Math.max(0, -h.z) * 0.35)); q.ink(3, q.line(h.y - 0.018 + Math.max(0, -h.z) * 0.35, 0.004)); q.ink(2, q.line(h.x, 0.026) * q.up(h.y)); q.ink(3, q.line(Math.abs(h.x) - 0.034, 0.003) * q.up(h.y)); },
  retro(q) { const { h } = q; q.ink(1, q.line(h.x, 0.021) * q.up(h.y - 0.02)); q.ink(2, q.line(Math.abs(h.x) - 0.031, 0.0045) * q.up(h.y - 0.02)); q.ink(1, q.line(h.y + 0.085, 0.006)); },
  rally(q) { const { h } = q, d = h.y * 0.8 + h.z * 0.75; for (const [o, c] of [[0.03, 1], [-0.012, 2], [-0.054, 3]]) q.ink(c, q.line(d - o, 0.019)); },
  trucker(q) { const { h } = q; q.ink(1, q.up(h.y + 0.01)); q.ink(2, q.line(h.y + 0.01, 0.007)); },
  dusty(q) { const { h } = q; q.ink(1, q.line(h.y - 0.05 - h.x * 0.35, 0.012)); q.ink(2, 0.75 * q.cut(fbm(h, 34) - 0.57, 0.05)); q.ink(3, 0.7 * q.cut(fbm(h, 90, 2) - 0.72, 0.03)); },
  flames(q) { const { h } = q, u = Math.atan2(h.x, h.z) * 0.13, f = tongues(u + h.y * 0.25, 13) * 0.12 - 0.045 + Math.max(0, -h.z) * 0.3; q.ink(3, q.up(f + 0.008 - h.y)); q.ink(1, q.up(f - h.y)); q.ink(2, q.up(f * 0.62 - 0.03 - h.y)); },
  street(q) { const { h } = q, x = h.y * 2 + h.z; q.ink(2, q.cut(h.x, 0.001) * q.up(h.y - 0.0)); q.ink(1, q.line(h.y - Math.abs(h.x) * 0.9 - h.z * 0.4 + 0.02, 0.011)); q.ink(3, q.line(x - 0.05, 0.004)); },
};
export const DESIGNS = {
  /* Werksfahrer: Farbe des Autos, dunkle Schulterpartie, weiße Keder, Aufdrucke */
  works(q) {
    const { p, s } = q; if (q.part === 'torso') { q.ink(1, 1); const yo = p.y - (1.405 - s * 0.22 + (q.back ? 0.02 : 0)); q.ink(2, q.up(yo)); q.ink(3, q.line(yo, 0.0045)); const fl = s - (0.118 + (p.y - 1.05) * 0.1); q.ink(2, q.up(fl) * q.up(-yo) * q.up(p.y - 1.06)); q.ink(3, q.line(fl, 0.003) * q.up(-yo) * q.up(p.y - 1.06)); if (p.y < 1.055) { q.ink(2, 1); } q.ink(0, q.pad * 0.0);
      if (q.front) { q.ink(3, q.text('luckor', 0.0, 1.285, 0.19)); q.ink(3, q.text('volt', 0.085, 1.43, 0.1)); q.ink(3, q.text('grip', -0.085, 1.43, 0.1)); } if (q.back) { q.ink(3, q.text('luckor', 0, 1.3, 0.25)); q.ink(3, q.text('nord', 0, 1.215, 0.15)); q.ink(3, q.text('volt', 0, 1.465, 0.13)); } if (p.y > 1.505) q.ink(2, 1); }
    if (q.part === 'arm') { q.ink(1, 1); q.ink(2, q.line(q.a * 0.055, 0.03) * q.up(q.t - 0.0)); q.ink(3, q.line(Math.abs(q.a * 0.055) - 0.033, 0.0028)); q.ink(3, q.text('volt', 0, 0, 0, 'arm')); }
    if (q.part === 'leg') { q.ink(1, 1); q.ink(2, q.line(q.a * 0.075 - 0.01, 0.034)); q.ink(3, q.line(Math.abs(q.a * 0.075 - 0.01) - 0.037, 0.003)); q.ink(3, q.text('luckor', 0, 0, 0, 'leg')); }
    if (q.pad && q.part !== 'torso') q.ink(2, 1); if (q.part === 'hand') { q.ink(2, 1); } if (q.part === 'foot') { q.ink(1, 1); if (q.sole) q.ink(3, 1); else if (q.pad) q.ink(2, 1); }
  },
  /* 70er/80er: heller Einteiler, breiter Bruststreifen, Streifen an Arm und Bein */
  retro(q) {
    const { p } = q; if (q.part === 'torso') { const y = p.y - 1.3; q.ink(1, q.line(y, 0.032)); q.ink(2, q.line(y - 0.05, 0.009)); q.ink(2, q.line(y + 0.05, 0.009)); if (q.front) q.ink(1, q.disc(0.088, 1.405, 0.03)), q.ink(3, q.disc(0.088, 1.405, 0.024)), q.ink(1, q.text('n7', 0.088, 1.405, 0.017)), q.ink(3, q.text('nord', 0, 1.3, 0.13)); if (q.back) q.ink(3, q.text('nord', 0, 1.3, 0.2)), q.ink(1, q.text('luckor', 0, 1.42, 0.15)); if (p.y > 1.505) q.ink(1, 1); if (p.y > 1.0 && p.y < 1.055) q.ink(2, 1); }
    if (q.part === 'arm') { q.ink(1, q.line(q.a * 0.055, 0.016)); q.ink(2, q.line(Math.abs(q.a * 0.055) - 0.026, 0.005)); } if (q.part === 'leg') { q.ink(1, q.line(q.a * 0.075, 0.019)); q.ink(2, q.line(Math.abs(q.a * 0.075) - 0.03, 0.006)); }
    if (q.part === 'hand') q.ink(2, 1); if (q.part === 'foot') { q.ink(1, 1); if (q.sole) q.ink(0, 1); }
  },
  /* Rallye: drei schräge Bahnen über Brust, Ärmel und Oberschenkel */
  rally(q) {
    const { p } = q, bars = (d, w) => { [[1, 1], [0, 2], [-1, 3]].forEach(([o, c]) => q.ink(c, q.line(d - o * w * 2, w))); };
    if (q.part === 'torso') { bars(p.y - 1.2 - p.x * (q.back ? -0.55 : 0.55), 0.03); if (p.y > 1.455) q.ink(1, 1); if (p.y > 1.0 && p.y < 1.055) q.ink(3, 1); if (q.front) q.ink(3, q.text('grip', -0.08, 1.4, 0.09)), q.ink(3, q.text('luckor', 0.075, 1.4, 0.1)); if (q.back) q.ink(3, q.text('rally', 0, 1.4, 0.23)); }
    if (q.part === 'arm') bars(q.t - 0.62 - Math.abs(q.a) * 0.13, 0.075); if (q.part === 'leg') { bars(q.t - 0.42 - q.a * 0.09, 0.05); q.ink(1, q.pad); } if (q.part === 'hand') q.ink(1, 1); if (q.part === 'foot') { q.ink(1, 1); if (q.sole) q.ink(0, 1); }
  },
  /* Trucker: Werkstattkombi mit Brusttaschen, Reflexstreifen und abgesetzten Knien */
  trucker(q) {
    const { p, s } = q, tape = (d, w) => { q.ink(3, q.line(d, w)); q.ink(2, q.line(d, w * 0.42)); };
    if (q.part === 'torso') { if (p.y > 1.43 - s * 0.1) q.ink(1, 1); tape(p.y - 1.175, 0.02); if (q.front) { const bx = Math.abs(s - 0.09) - 0.045, by = Math.abs(p.y - 1.335) - 0.042, d = Math.max(bx, by); q.ink(1, q.line(d, 0.0022)); q.ink(1, q.line(p.y - 1.357, 0.0018) * q.up(-d)); q.ink(3, p.x > 0 ? q.text('oak', 0.09, 1.368, 0.07) : 0); } if (q.back) q.ink(3, q.text('oak', 0, 1.34, 0.25)), q.ink(3, q.text('pit', 0, 1.265, 0.14)); if (p.y > 1.0 && p.y < 1.055) q.ink(1, 1); }
    if (q.part === 'arm') { tape(q.t - 0.62, 0.075); if (q.t > 1.72) q.ink(1, 1); } if (q.part === 'leg') { tape(q.t - 1.55, 0.045); if (q.pad) q.ink(1, 1); } if (q.part === 'hand') q.ink(1, 0.6); if (q.part === 'foot') { q.ink(1, 1); }
  },
  /* Schlachtfeld: Overall in Tarnfarben, Polster dunkel, Staub von unten her, Öl an Händen und Knien */
  dusty(q) {
    const { p } = q; q.ink(1, 0.85 * q.cut(fbm(p, 9) - 0.53, 0.018)); q.ink(2, 0.8 * q.cut(fbm({ x: p.x + 5, y: p.y, z: p.z }, 11) - 0.6, 0.018)); if (q.pad || q.part === 'hand' || (q.part === 'torso' && p.y > 1.0 && p.y < 1.055)) q.ink(2, 0.9);
    if (q.part === 'torso' && q.front) { const d = Math.max(Math.abs(Math.abs(p.x) - 0.09) - 0.045, Math.abs(p.y - 1.34) - 0.045); q.ink(2, q.line(d, 0.0022)); } if (q.part === 'torso' && q.back) q.ink(2, 0.85 * q.text('luckor', 0, 1.34, 0.22) * (0.5 + fbm(p, 60) * 0.9)); if (q.part === 'foot') q.ink(2, 0.7);
    q.ink(3, Math.min(0.85, Math.max(0, 0.62 - p.y * 0.55) + Math.max(0, fbm(p, 22) - 0.52) * 1.5)); 
  },
  /* schwere Jungs: schwarz, Flammen von Saum, Stulpe und Gürtel */
  flames(q) {
    const { p } = q, fire = (u, d, k, len, e) => { const f = tongues(u, k) * len + (fbm(p, 14, 2) - 0.5) * len * 0.25; q.ink(3, q.up(f + e - d)); q.ink(1, q.up(f - d)); q.ink(2, q.up(f * 0.66 - len * 0.1 - d)); };
    if (q.part === 'torso') { const u = Math.atan2(p.x, p.z - 0.09) * 0.16; if (p.y > 1.055) fire(u, p.y - 1.055, 9, 0.19, 0.005); if (q.back) q.ink(3, q.text('crew', 0, 1.385, 0.27)); if (q.front) q.ink(3, q.text('luckor', 0.08, 1.4, 0.1)); }
    if (q.part === 'arm') fire(q.a * 0.05, (1.9 - q.t) * 0.27, 14, 0.25, 0.005); if (q.part === 'leg') fire(q.a * 0.07, (1.95 - q.t) * 0.42, 10, 0.4, 0.006); if (q.pad && q.part !== 'foot') q.ink(0, 0.0); if (q.part === 'foot' && q.sole) q.ink(1, 1);
  },
  /* Straße: dunkler Anzug, links und rechts verschieden, Zacken in der Farbe des Autos */
  street(q) {
    const { p, s } = q; if (q.part === 'torso') { const d = p.y - 1.25 - p.x * 0.9 * (q.back ? -1 : 1), z = Math.abs(((d * 9) % 1 + 1) % 1 - 0.5); if (p.x > 0) q.ink(2, 1); q.ink(1, q.line(d, 0.045)); q.ink(3, q.line(Math.abs(d) - 0.053, 0.003)); if (d < -0.07 && d > -0.3) q.ink(1, q.up(0.13 - z + (d + 0.07) * 0.5) * 0.9); if (p.y > 1.0 && p.y < 1.055) q.ink(0, 1); if (q.front) q.ink(3, q.text('grip', -0.085, 1.4, 0.085)); if (q.back) q.ink(3, q.text('luckor', 0, 1.415, 0.2)); }
    if (q.part === 'arm') { if (q.side > 0) q.ink(2, 1); const z = Math.abs(((q.t * 6 + Math.abs(q.a) * 1.1) % 1 + 1) % 1 - 0.5); if (q.t > 0.7 && q.t < 1.7) q.ink(1, q.up((z - 0.5 + (1.7 - q.t) * 0.45) * 0.05)); } if (q.part === 'leg') { if (q.side < 0) q.ink(2, 1); q.ink(1, q.line(q.a * 0.075 + (q.t - 1) * 0.05, 0.017)); q.ink(3, q.line(q.a * 0.075 + (q.t - 1) * 0.05 - 0.024, 0.003)); } if (q.pad && q.part !== 'torso') q.ink(0, 1); if (q.part === 'hand') q.ink(1, q.side > 0 ? 1 : 0); if (q.part === 'foot') { q.ink(0, 1); if (q.sole) q.ink(1, 1); }
  },
};

export async function paint({ THREE, sharp, LOW, HI, W, BI, NB, JM, TX, OUT, sm, clamp }) {
  const pic = {}; for (const [k, [t, w]] of Object.entries(SIGN)) { const h = 160, img = sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="${h}"><rect width="100%" height="100%" fill="#000"/><text x="1200" y="128" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-style="${w > 800 ? 'italic' : 'normal'}" font-stretch="condensed" font-size="140" fill="#fff">${t}</text></svg>`)).greyscale().trim({ threshold: 20 }), { data, info } = await img.raw().toBuffer({ resolveWithObject: true }); pic[k] = { d: data, w: info.width, h: info.height, c: info.channels }; }
  const dot = (g, x, y) => { x = Math.floor(x); y = Math.floor(y); return x < 0 || y < 0 || x >= g.w || y >= g.h ? 0 : g.d[(y * g.w + x) * g.c] / 255; }, look = (k, u, v) => { const g = pic[k], x = u * g.w, y = v * g.h; let s = 0; for (const a of [-4, 0, 4]) for (const b of [-4, 0, 4]) s += dot(g, x + a, y + b); return s / 9; };
  // welcher Stoff der Vorlage liegt hier? nächste Fläche im feinen Netz
  const C = 0.012, key = (x, y, z) => (Math.floor(x / C) + 300) * 1e6 + (Math.floor(y / C) + 50) * 1e3 + Math.floor(z / C) + 300, G = new Map(); HI.F.forEach((t, k) => { const v = t.map((i) => [HI.P[i * 3], HI.P[i * 3 + 1], HI.P[i * 3 + 2]]), L = Math.max(...[0, 1, 2].map((i) => Math.hypot(...[0, 1, 2].map((j) => v[i][j] - v[(i + 1) % 3][j])))), n = Math.min(8, Math.ceil(L / 0.0035)); for (let a = 0; a < n; a++) for (let b = 0; b < n - a; b++) { const u = (a + 0.33) / n, w = (b + 0.33) / n, c = [0, 1, 2].map((j) => v[0][j] * (1 - u - w) + v[1][j] * u + v[2][j] * w), q = key(...c); if (!G.has(q)) G.set(q, []); G.get(q).push([...c, HI.M[k]]); } });
  const stuff = (p) => { let b = 9, m = 1; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (let d = -1; d < 2; d++) for (const q of G.get(key(p.x + a * C, p.y + c * C, p.z + d * C)) || []) { const r = (q[0] - p.x) ** 2 + (q[1] - p.y) ** 2 + (q[2] - p.z) ** 2; if (r < b) { b = r; m = q[3]; } } return m; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), limb = (p, n, A, B, D) => { const d1 = B.clone().sub(A), d2 = D.clone().sub(B), t1 = p.clone().sub(A).dot(d1) / d1.lengthSq(), t2 = p.clone().sub(B).dot(d2) / d2.lengthSq(), low = t1 > 1 || (t1 > 0.9 && t2 > 0), d = (low ? d2 : d1).clone().normalize(), c = low ? B.clone().addScaledVector(d2, t2) : A.clone().addScaledVector(d1, t1), r = p.clone().sub(c), sd = Math.sign(A.x), o = V(sd, 0, 0), f = V(0, 0, 1); for (const v of [o, f]) v.addScaledVector(d, -v.dot(d)).normalize(); return { t: low ? 1 + Math.max(0, t2) : Math.max(0, t1), a: Math.atan2(r.dot(f), r.dot(o)) }; };
  // jedes Pixel des Blatts: Ort, Richtung, Körperteil
  const px = [], seen = new Uint8Array(TX * TX); for (const n of ['suit', 'helm', 'shoes']) { const m = LOW[n]; for (let f = 0; f < m.I.length; f += 3) { const c = [0, 1, 2].map((k) => m.I[f + k]), u = c.map((i) => [m.UV[i * 2] * TX, m.UV[i * 2 + 1] * TX]), ar = (u[1][0] - u[0][0]) * (u[2][1] - u[0][1]) - (u[2][0] - u[0][0]) * (u[1][1] - u[0][1]); if (Math.abs(ar) < 1e-7) continue; const x0 = Math.floor(Math.min(...u.map((q) => q[0]))), x1 = Math.ceil(Math.max(...u.map((q) => q[0]))), y0 = Math.floor(Math.min(...u.map((q) => q[1]))), y1 = Math.ceil(Math.max(...u.map((q) => q[1]))), X = c.map((i) => m.X[i]);
    for (let y = Math.max(0, y0); y <= Math.min(TX - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(TX - 1, x1); x++) { const b = ((x + 0.5 - u[0][0]) * (u[2][1] - u[0][1]) - (u[2][0] - u[0][0]) * (y + 0.5 - u[0][1])) / ar, d = ((u[1][0] - u[0][0]) * (y + 0.5 - u[0][1]) - (x + 0.5 - u[0][0]) * (u[1][1] - u[0][1])) / ar, a = 1 - b - d; if (Math.min(a, b, d) < -1e-4 || seen[y * TX + x]) continue; seen[y * TX + x] = 1; const g = (A, k, s = 3) => a * A[X[0] * s + k] + b * A[X[1] * s + k] + d * A[X[2] * s + k], p = V(g(m.P, 0), g(m.P, 1), g(m.P, 2)), nn = V(g(m.N, 0), g(m.N, 1), g(m.N, 2)).normalize(), q = { at: y * TX + x, p, n: nn, s: Math.abs(p.x), side: p.x > 0 ? 1 : -1, front: nn.z > 0.15, back: nn.z < -0.15, t: 0, a: 0, pad: 0 };
      if (n === 'helm') { q.part = 'head'; q.h = V(p.x, p.y - JM.eye.y, p.z - 0.1); q.trim = stuff(p) === 4; } else if (n === 'shoes') { q.part = 'foot'; q.sole = p.y < 0.032; }
      else { const s = p.x > 0 ? 'L' : 'R', w = (b) => g(W, BI[b], NB), arm = w('uaL') + w('faL') + w('ftL') + w('uaR') + w('faR') + w('ftR'), hd = w('haL') + w('haR'), leg = w('thL') + w('shL') + w('foL') + w('thR') + w('shR') + w('foR'); q.pad = stuff(p) === 0 ? 1 : 0; const top = p.y > 0.98 && p.y < 1.06 && q.s < 0.2; q.part = p.y > 1.565 ? 'neck' : hd > 0.5 ? 'hand' : arm + hd > 0.5 ? 'arm' : leg > 0.5 && !top && p.y < 0.995 ? 'leg' : 'torso'; if (q.part === 'torso' && p.y < 0.995) q.part = 'leg'; if (q.part === 'arm') Object.assign(q, limb(p, nn, JM['ua' + s], JM['fa' + s], JM['ha' + s])); if (q.part === 'leg') Object.assign(q, limb(p, nn, JM['th' + s], JM['sh' + s], JM['fo' + s])); }
      px.push(q); } } }
  const AA = 0.0013; let c = [0, 0, 0], now = null; const tools = { ink(k, m) { m = clamp(m, 0, 1); if (m <= 0) return; for (let j = 0; j < 3; j++) c[j] += ((j === k - 1 ? 1 : 0) - c[j]) * m; }, line: (d, w) => 1 - sm(w - AA, w + AA, Math.abs(d)), up: (d) => sm(-AA, AA, d), cut: (d, w) => sm(-w, w, d), disc: (x, y, r) => 1 - sm(r - AA, r + AA, Math.hypot(now.p.x - x, now.p.y - y)),
    // vorn und hinten liest man von links nach rechts; an Arm und Bein liest man im Sitzen von außen richtig herum
    text(k, x, y, w, on) { const g = pic[k], r = g.h / g.w, q = now; if (on === 'arm') { const L = 0.17, v = q.t - 1.42; return look(k, 0.5 - v * 0.27 / L * q.side, 0.5 - q.a * 0.055 / (L * r)); } if (on === 'leg') { const L = 0.2, v = q.t - 0.42; return look(k, 0.5 - v * 0.44 / L * q.side, 0.5 - (q.a * 0.075 - 0.01) / (L * r)); } const d = q.back ? -1 : 1; return look(k, 0.5 + (q.p.x - x * (q.back ? -1 : 1)) * d / w, 0.5 - (q.p.y - y) / (w * r)); } };
  for (const [name, fn] of Object.entries(DESIGNS)) {
    const im = Buffer.alloc(TX * TX * 3); for (const q of px) { c = [0, 0, 0]; now = Object.assign(q, tools); if (q.part === 'head') { helmet[name](q); if (q.trim) tools.ink(q.h.y < -0.06 ? 3 : 2, 1); } else if (q.part === 'neck') c = [0, 0, 0]; else fn(q); for (let j = 0; j < 3; j++) im[q.at * 3 + j] = clamp(c[j], 0, 1) * 255; }
    // Farbe über die Ränder der Inseln hinausziehen
    const full = Uint8Array.from(seen); for (let t = 0; t < 7; t++) { const old = full.slice(); for (let y = 1; y < TX - 1; y++) for (let x = 1; x < TX - 1; x++) { const i = y * TX + x; if (old[i]) continue; for (const j of [i - 1, i + 1, i - TX, i + TX]) if (old[j]) { im.copyWithin(i * 3, j * 3, j * 3 + 3); full[i] = 1; break; } } }
    // verlustfrei: sonst halbiert WebP die Auflösung der Farben, und hier steckt alles in den Farben (Flecken und Staub vertragen es)
    const f = `${OUT}/suit-${name}.webp`; await sharp(im, { raw: { width: TX, height: TX, channels: 3 } }).resize(1536, 1536, { kernel: 'cubic' }).webp(name === 'dusty' ? { quality: 82, smartSubsample: true } : { lossless: true, effort: 6 }).toFile(f); console.log(f);
  }
}
