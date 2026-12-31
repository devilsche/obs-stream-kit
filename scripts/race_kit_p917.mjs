/* Race – Porsche 917K von 1970 (cars.json: kit = diese Datei, parts = "p917"): Die Außenhaut des Quellmodells stimmt, innen stehen nur Wanne, Rohrrahmen,
 * Armaturenbrett und Schaltgestänge aus dem Cockpit eines 962. Dazugebaut: Schalensitz mit Gurten rechts, Lenkrad, drei Uhren unter der Haube, Schalthebel
 * an der rechten Bordwand, Innenspiegel, dichte Radkästen. Die Außenhaut rückt je Seite 5 cm nach innen (Modell zu breit), Startnummern ohne Werbung.
 * Maße in Autoachsen: +x links, +y oben, +z vorn, Meter. */
import * as B from './race_bus_parts.mjs';
import * as S from './race_kit_small.mjs';
import { bend, smooth, sheet } from './race_kit_shape.mjs';
import { split } from './race_kit_split.mjs';
const { Kit, box, cyl, ball, tube, lerp, clamp } = B, X = -0.215, EYE = [X, 0.742, 0.235], M = 0.83;
// Rückenlinie des Fahrers von der Kniekehle bis unter den Helm: [z, y, halbe Breite, Höhe der Wange], gemessen gegenüber den Augen
const LINE = [[0.46, -0.6, 0.2, 0.03], [0.38, -0.665, 0.215, 0.05], [0.26, -0.71, 0.23, 0.07], [0.14, -0.764, 0.24, 0.08], [0.03, -0.768, 0.245, 0.09], [-0.035, -0.735, 0.245, 0.1], [-0.05, -0.62, 0.24, 0.1], [-0.085, -0.52, 0.235, 0.1], [-0.15, -0.4, 0.23, 0.09], [-0.185, -0.29, 0.225, 0.07], [-0.19, -0.2, 0.2, 0.05], [-0.212, -0.1, 0.14, 0.03], [-0.22, -0.03, 0.125, 0.025]];
const at = (t) => { const f = clamp(t, 0, 1) * (LINE.length - 1), i = Math.min(LINE.length - 2, Math.floor(f)), u = f - i, p = (k) => LINE[clamp(k, 0, LINE.length - 1)]; return [0, 1, 2, 3].map((k) => { const [a, b, c, d] = [p(i - 1)[k], p(i)[k], p(i + 1)[k], p(i + 2)[k]]; return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3); }); };
function seat(K) {
  const pt = (t, s, off) => { const [z, y, w, h] = at(t), a = at(t - 0.01), b = at(t + 0.01), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], k = h * smooth(0.55, 1, Math.abs(s)) + off; return [X + s * w * M, EYE[1] + (y + n[1] * k) * M - 0.006 * (1 - t), EYE[2] + (z + n[0] * k) * M - 0.006 * t]; }, up = [0, 0.6, 0.8];
  sheet(K, 'bezug', (i, j) => pt(j, lerp(-0.62, 0.62, i), 0), 12, 60, up, 'part', 50); for (const s of [1, -1]) { sheet(K, 'wange', (i, j) => pt(j, s * lerp(0.62, 1, i), 0), 8, 60, up, 'part', 50); sheet(K, 'schale', (i, j) => pt(j, s, lerp(0, -0.009, i)), 1, 60, [s, 0.3, 0.3], 'part', 60); }
  sheet(K, 'schale', (i, j) => pt(j, lerp(-1, 1, i), -0.009), 20, 60, [0, -0.6, -0.8], 'part', 50); for (const t of [0, 1]) sheet(K, 'schale', (i, j) => pt(t, lerp(-1, 1, i), lerp(0, -0.009, j)), 20, 1, t ? [0, 1, 0] : [0, 0, 1], 'part', 60);
  for (const s of [1, -1]) sheet(K, 'gurt', (i, j) => pt(lerp(0.44, 0.78, j), s * lerp(0.22, 0.36, j) + (i - 0.5) * 0.2, 0.006), 3, 24, up, 'part', 40);
}
async function numbers(env) {   // Bild der Karosserie auf weiße Felder mit schwarzen Ziffern verringern
  for (const q of env.body) if (/startfeld$/.test(q.full)) q.uv = true; const g = env.body.find((q) => /startfeld$/.test(q.full)), t = g.mat.getBaseColorTexture(), { data: d, info: { width: w, height: h } } = await env.sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < d.length; i += 3) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), sat = hi - Math.min(d[i], d[i + 1], d[i + 2]), y = Math.floor(i / 3 / w) / h * 1024, k = sat > 45 || y < 207 || y > 817 ? 1 : clamp((hi - 45) / 90, 0, 1); [0, 1, 2].forEach((j) => { d[i + j] = lerp(18, [243, 242, 236][j], k); }); }
  t.setImage(await env.sharp(d, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer()).setMimeType('image/png');
}
export async function build(name, env) {
  const K = new Kit(name); Object.assign(K.mats, { bezug: ['wool', '#23262d'], wange: ['leather', '#17181b'], schale: [null, '#b9bcb8', 0, 0.4], gurt: ['wool', '#1d3f8f'], leder: ['leather', '#141416'], blech: ['plastic', '#2b2d31'], rohr: [null, '#8f9499', 0.85, 0.36], lack: [null, '#ffffff', 0.35, 0.38], knauf: [null, '#7a4a22', 0, 0.35], matt: ['plastic', '#141517'] });
  await numbers(env); const D = 0.05;
  bend(env, (x, y, z) => { const a = Math.abs(x); return [-Math.sign(x) * D * smooth(0.52, 0.95, a), 0.014 * smooth(0.6, 0.86, y) * (1 - smooth(0.42, 0.62, a)) * smooth(-0.6, -0.15, z) * (1 - smooth(0.7, 1.1, z)), 0]; });
  for (const k in env.W) { const w = env.W[k], d = Math.sign(w.c[0]) * (k[0] === 'F' ? 0.728 : 0.754) - w.c[0]; w.c[0] += d; w.lo[0] += d; w.hi[0] += d; for (const g of [...env.groups[k], ...(env.groups['hub' + k] || [])]) { g.P = Float32Array.from(g.P, (v, i) => (i % 3 ? v : v + d)); g.lo[0] += d; g.hi[0] += d; } env.wheels[k].x += d; }
  split(K, env, (g) => /startfeld$/.test(g.full), ({ c }) => (c[1] < 0.29 ? 'lack|paint' : null), [[1, 0.29, [-2, 0, -0.5, 2, 1, 1.2]]]);   // Startnummer an der Tür endet unten gerade über der Schwelle
  seat(K);
  const W = [X, 0.55, 0.61]; S.helm(K, W, [0, 0.08, -1], 0.152, { rim: 'leder', spokes: [[Math.PI / 2, 0.026], [-Math.PI / 6, 0.026], [-Math.PI * 5 / 6, 0.026]], hub: 0.036, horn: 'black', metal: 'rohr', drop: 0.03 });
  K.add('rohr', cyl(0.016, 0.016, 0.2, 20).rotateX(Math.PI / 2 - 0.08), [X, 0.54, 0.745]);
  for (const [x, r] of [[X, 0.043], [X + 0.088, 0.034], [X - 0.088, 0.034]]) B.gauge(K, [x, 0.612, 0.83], [0, 0.12, -1], r, 'matt', 0.03, 'matt');
  // Schalthebel mit Holzknauf an der rechten Bordwand, sitzt auf dem Gestänge des Modells
  K.add('blech', box(0.03, 0.05, 0.13, 0.006, [4, 4, 4]), [-0.462, 0.352, 0.5]); K.add('rohr', tube([[-0.455, 0.36, 0.5], [-0.45, 0.41, 0.495], [-0.435, 0.455, 0.475]], 0.0065, 20, 12)); K.add('knauf', ball(0.022, 26).scale(1, 1.15, 1), [-0.434, 0.462, 0.472]);
  B.mirror(K, [0, 0.838, 0.5], [-0.14, -0.06, -1], 0.15, 0.045, 'matt', 0.018, 0.022); K.add('matt', cyl(0.006, 0.006, 0.045, 12), [0, 0.862, 0.512]);
  return K.out(env);
}
