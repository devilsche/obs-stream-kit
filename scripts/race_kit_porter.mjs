/* Race – Bausatz für den Porter (Fuso Canter T200): Lackfarbe aus den Bildern lösen (Weiß nimmt die gewählte Farbe an), Rost und
 * Fremdmarken weg, Kennzeichen nach dem Spiegeln wieder lesbar. cars.json: kit = diese Datei, parts = porter. */
import * as B from './race_bus_parts.mjs';
const { Kit, tube, cyl, box, ball } = B, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Kisten (u0, v0, u1, v1), in denen alles Lack ist, auch unter dem Rost
const PAINT = { fusofrontextra: [[0, 0, 0.192, 1]], fusoextra: [[0.31, 0, 0.945, 0.6]], FUSO_CROVER: [[0.42, 0, 0.87, 0.075]], fuso_grill: [[0.318, 0.37, 0.552, 1]], fusocarry1: [[0, 0, 1, 0.09]] }, FLIP = { fosuwiper: [0.531, 0.596, 0.642, 0.813] }, BLANK = { FUSO_CROVER: [[0.652, 0.53, 0.692, 0.572], [250, 250, 249]], fusoundderetc: [[0.518, 0.485, 0.652, 0.725], [24, 24, 26]] };
export async function build(name, env) {
  const K = new Kit(name), done = new Set();
  for (const g of env.body) { const t = g.mat.getBaseColorTexture(); if (!t || done.has(t)) continue; done.add(t); const n = g.mat.getName().replace(/ /g, '_').replace(/\|.*/, ''); if (!/^fus|^FUS|^fos/.test(n)) continue;
    const { data: d, info: { width: w, height: h } } = await env.sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }), inb = (b, u, v) => u >= b[0] && v >= b[1] && u < b[2] && v < b[3], boxes = PAINT[n] || [];
    if (/LIGHT|FIRE|glass/.test(n)) continue;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 3, r = d[o], a = d[o + 1], b = d[o + 2], u = x / w, v = y / h, L = r * 0.3 + a * 0.6 + b * 0.1;
      if (n === 'fusofrontextra' && u > 0.41 && u < 0.506 && v > 0.7 && v < 0.975) { d[o] = d[o + 1] = d[o + 2] = 34 + L * 0.35; continue; }
      const teal = clamp(((a + b) / 2 - r - 8) / 34, 0, 1), box = boxes.some((q) => inb(q, u, v)), k = box ? 1 : teal;
      if (k > 0) { const s = box ? clamp(0.84 + 0.16 * L / 112, 0.8, 1.01) : clamp((L / 112) ** 0.8, 0.12, 1.04); for (let j = 0; j < 3; j++) d[o + j] = clamp(d[o + j] + (250 * s - d[o + j]) * k, 0, 255); continue; }
      const rust = n === 'FUSCHAIR' && u < 0.9 && v < 0.66 && !(u > 0.44 && v > 0.42) ? 0 : clamp((r - b - 14) / 24, 0, 1) * (a > r * 0.62 && a > 90 ? 0 : 1); if (rust && !(r > 120 && a < 60)) { const G = n === 'fuso_grill' ? 92 : 58, q = clamp(L / 60, 0.5, 1.3) * G; for (let j = 0; j < 3; j++) d[o + j] += (q - d[o + j]) * rust * 0.9; } }
    if (BLANK[n]) { const [q, c] = BLANK[n]; for (let y = q[1] * h | 0; y < q[3] * h; y++) for (let x = q[0] * w | 0; x < q[2] * w; x++) for (let j = 0; j < 3; j++) d[(y * w + x) * 3 + j] = c[j]; }
    if (FLIP[n]) { const q = FLIP[n], y0 = q[1] * h | 0, y1 = q[3] * h | 0, x0 = q[0] * w | 0, x1 = q[2] * w | 0, c = Buffer.from(d); for (let y = y0; y <= y1; y++) c.copy(d, (y * w + x0) * 3, ((y0 + y1 - y) * w + x0) * 3, ((y0 + y1 - y) * w + x1) * 3); }
    t.setImage(await env.sharp(d, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer()).setMimeType('image/png');
  }
  // Planengestell: vier Bögen aus Rohr, Längsrohre, Rungentaschen, Knotenbleche; eingerollte Plane vorn am Schutzgitter
  Object.assign(K.mats, { gestell: [null, '#fafaf9', 0.35, 0.4], schelle: [null, '#a6aaae', 0.85, 0.36], plane: ['wool', '#4d5648'], riemen: ['leather', '#2c241c'] });
  const X = 0.8, Y = 1.12, H = 1.93, zs = [0.72, -0.3, -1.32, -2.34];
  for (const z of zs) { K.add('gestell', tube([[X, Y - 0.3, z], [X, 1.5, z], [X, H - 0.17, z], [X - 0.045, H - 0.05, z], [X - 0.17, H, z], [0, H + 0.03, z], [-X + 0.17, H, z], [-X + 0.045, H - 0.05, z], [-X, H - 0.17, z], [-X, 1.5, z], [-X, Y - 0.3, z]], 0.014, 90, 12), [0, 0, 0], [0, 0, 0], 'paint'); for (const s of [-1, 1]) { K.add('schelle', box(0.036, 0.09, 0.05, 0.006), [s * (X + 0.002), Y - 0.06, z]); for (const d of [-0.016, 0.016]) K.add('schelle', ball(0.007, 10), [s * (X - 0.02), Y - 0.06 + d * 1.6, z]); } }
  for (const [x, y] of [[X, 1.52], [-X, 1.52], [X - 0.1, H - 0.018], [-X + 0.1, H - 0.018], [0, H + 0.028]]) { K.add('gestell', tube([[x, y, zs[0]], [x, y, zs[1]], [x, y, zs[2]], [x, y, zs[3]]], 0.0105, 24, 10), [0, 0, 0], [0, 0, 0], 'paint'); for (const z of zs) K.add('schelle', box(0.034, 0.034, 0.034, 0.006), [x, y, z]); }
  K.add('plane', cyl(0.085, 0.085, 1.52, 40).rotateZ(Math.PI / 2), [0, 0.98, 0.81]); for (const x of [-0.77, 0.77]) K.add('plane', ball(0.084, 24).scale(0.25, 1, 1), [x * 0.99, 0.98, 0.81]); for (const x of [-0.5, 0, 0.5]) { K.add('riemen', cyl(0.0875, 0.0875, 0.032, 40).rotateZ(Math.PI / 2), [x, 0.98, 0.81]); K.add('schelle', box(0.03, 0.03, 0.008, 0.002), [x, 1.02, 0.726], [0.5, 0, 0]); }
  // Kabine: Glücksbringer am Innenspiegel, Decke und Thermoskanne auf der Sitzbank
  Object.assign(K.mats, { web: ['wool', '#8f2b22'], web1: ['wool', '#d9b45a'], web2: ['wool', '#2f6f73'], kanne: [null, '#2f7d5a', 0.3, 0.35], stahl: [null, '#c4c8cb', 0.95, 0.25] });
  K.add('web1', cyl(0.0012, 0.0012, 0.075, 8), [0.02, 1.72, 1.655]); K.add('web1', ball(0.006, 12), [0.02, 1.682, 1.655]); K.add('web', box(0.036, 0.052, 0.009, 0.004, [6, 8, 2]), [0.02, 1.65, 1.655]); K.add('web1', box(0.0365, 0.006, 0.0096, 0.001), [0.02, 1.665, 1.655]); K.add('web1', box(0.012, 0.026, 0.0098, 0.001), [0.02, 1.645, 1.655]); for (const s of [-1, 1]) K.add('web1', cyl(0.0014, 0.003, 0.03, 8), [0.02 + s * 0.006, 1.61, 1.655], [0, 0, s * 0.12]);
  K.add('web2', box(0.5, 0.014, 0.4, 0.006, [16, 2, 14]), [-0.36, 0.978, 1.04]); for (const [z, m] of [[0.9, 'web'], [0.95, 'web1'], [1.13, 'web1'], [1.18, 'web']]) K.add(m, box(0.502, 0.0155, 0.022, 0.006, [16, 2, 2]), [-0.36, 0.9785, z]);
  K.add('kanne', cyl(0.042, 0.042, 0.2, 32), [-0.5, 1.03, 1.0], [0, 0.3, Math.PI / 2]); K.add('stahl', cyl(0.043, 0.043, 0.05, 32), [-0.39, 1.03, 0.966], [0, 0.3, Math.PI / 2]);
  return K.out(env);
}
