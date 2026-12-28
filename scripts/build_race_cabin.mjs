/* Race (Prototyp) – Oberflächen für Innenräume aus Poly-Haven-Scans (CC0).
 *   RACE_NPM=<Ordner mit node_modules> node scripts/build_race_cabin.mjs <Ordner mit <name>_diff.jpg und <name>_nor_gl.jpg> race/assets
 * Ergebnis je Oberfläche: cabin_<name>.webp, 512 px, kachelbar. Rot/Grün = Relief (Normale x/y), Blau = Helligkeit um 0,5
 * (die Farbe gibt das Auto vor, siehe cars.json „cabin“ und race/js/cabin.js). */
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const req = createRequire(join(resolve(process.env.RACE_NPM || '.'), 'x.js')), sharp = (await import(pathToFileURL(req.resolve('sharp')).href)).default, [, , SRC, OUT] = process.argv, N = 512;
// Name, Quelle, Verstärkung des Reliefs, Kontrast der Helligkeit, Ausschnitt [x, y] ohne Naht (640 px, Ränder ineinander geblendet)
const LIST = [['leather', 'fabric_leather_01', 2.2, 0.7, [270, 192]], ['plastic', 'leather_white', 1.8, 0.8], ['check', 'gingham_check', 1.2, 0.62], ['wool', 'poly_wool_herringbone', 1.4, 1], ['carpet', 'dirty_carpet', 1.2, 0.9], ['wood', 'walnut_veneer_02', 0.4, 1.7]];
await Promise.all(LIST.map(async ([id, src, bump, con, at]) => {
  const px = async (k) => {
    const f = sharp(join(SRC, `${src}_${k}.jpg`)); if (!at) return f.resize(N, N).removeAlpha().raw().toBuffer(); const W = N + 128, d = await f.extract({ left: at[0], top: at[1], width: W, height: W }).removeAlpha().raw().toBuffer(), o = Buffer.alloc(N * N * 3), g = (x, y, c) => d[(y * W + x) * 3 + c];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = Math.min(1, x / 128), v = Math.min(1, y / 128); for (let c = 0; c < 3; c++) { const row = (Y) => g(x, Y, c) * u + (u < 1 ? g(x + N, Y, c) * (1 - u) : 0); o[(y * N + x) * 3 + c] = row(y) * v + (v < 1 ? row(y + N) * (1 - v) : 0); } } return o;
  };
  const D = await px('diff'), R = await px('nor_gl'), out = Buffer.alloc(N * N * 3); let m = 0;
  const lum = (i) => (D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11) / 255; for (let i = 0; i < D.length; i += 3) m += lum(i) / (N * N);
  let mx = 0, my = 0; for (let i = 0; i < R.length; i += 3) { mx += R[i] / (N * N); my += R[i + 1] / (N * N); }
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))); for (let i = 0; i < D.length; i += 3) { out[i] = c(127.5 + (R[i] - mx) * bump); out[i + 1] = c(127.5 + (R[i + 1] - my) * bump); out[i + 2] = c(127.5 + (lum(i) / m - 1) * 127.5 * con); }
  const r = await sharp(out, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 90, smartSubsample: true }).toFile(join(OUT, `cabin_${id}.webp`)); console.log(id, (r.size / 1024).toFixed(0) + ' KB');
}));
