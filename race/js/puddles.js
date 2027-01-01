/* Race – stehendes Wasser auf einer Strecke bei Regen (track.js T.wet). Reine Rechnung, läuft auch in Node: Bild und Physik lesen dasselbe Feld, eine
 * Pfütze liegt also genau dort, wo die Räder aufschwimmen.
 *   pools(T, q) → { w, h, data, at(s, q), wet(i) }     q = Ideallinie (track.js arc)
 *     data  RG je Zelle: Tiefe der Pfütze, Nässe der Fahrbahn (0 im Tunnel); w längs (ganze Runde), h quer (−HALF … HALF)
 *     at    Tiefe 0…1 an Stelle s, Abstand q;  POND = ab hier zählt es als Pfütze (Untergrund 8, auf Schotter 6)
 * Wasser sammelt sich auf der tiefen Seite geneigter Kurven, in Senken und am Rand. Auf der Ideallinie steht in Kurven keins, auf Geraden darf ein Ausläufer hineinragen. */
import { HALF, noise, smooth } from './track.js';
export const POND = 0.5, ROWS = 32;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function pools(T, q) {
  const { N, ds, Y, K, BANK } = T, w = Math.min(4096, N * 2), h = ROWS, data = new Uint8Array(w * h * 2), dry = new Float64Array(N), at = (i) => ((i % N) + N) % N, bend = new Float64Array(N), sag = new Float64Array(N);
  for (let i = 0; i < N; i++) { const d = 15; sag[i] = clamp((Y[at(i + d)] - 2 * Y[i] + Y[at(i - d)]) / 1.2, -1, 1); for (let k = -12; k <= 12; k++) bend[i] = Math.max(bend[i], Math.abs(K[at(i + k)])); }
  if (T.tunnel) for (let i = 0; i < N; i++) if (T.under(i)) dry[i] = smooth(0, 9, Math.min(i - T.tunnel.a, T.tunnel.b - i));   // am Portal weht es noch herein
  for (let x = 0; x < w; x++) {
    const s = x / w * T.length, i = Math.floor(s / ds) % N, near = Math.min(s, T.length - s), line = q[i], tight = smooth(0.0015, 0.006, bend[i]);
    for (let y = 0; y < h; y++) {
      const a = ((y + 0.5) / h * 2 - 1) * HALF, n = noise(s * 0.055 + 40, a * 0.42 + 9) * 0.62 + noise(s * 0.21 + 7, a * 0.95 + 31) * 0.38, low = a / HALF * BANK[i] / 0.06;
      const off = 1 - smooth(2.1, 3.3, Math.abs(a - line)), v = n + 0.15 * low + 0.10 * sag[i] + 0.07 * smooth(3.5, 6, Math.abs(a)) - off * (0.14 + 0.40 * tight) - 0.35 * (1 - smooth(20, 110, near));
      const k = (x + y * w) * 2; data[k] = Math.round(255 * clamp((v - 0.60) / 0.13, 0, 1) * (1 - dry[i])); data[k + 1] = Math.round(255 * (1 - dry[i]));
    }
  }
  const px = (x, y) => data[(((x % w) + w) % w + clamp(y, 0, h - 1) * w) * 2];
  return { w, h, data, wet: (i) => 1 - dry[at(i)], at(s, a) {   // wie die Grafikkarte liest: zwischen den vier Nachbarn gemischt
    if (Math.abs(a) > HALF) return 0; const u = s / T.length * w - 0.5, v = (a / HALF + 1) / 2 * h - 0.5, x = Math.floor(u), y = Math.floor(v), f = u - x, g = v - y; return ((px(x, y) * (1 - f) + px(x + 1, y) * f) * (1 - g) + (px(x, y + 1) * (1 - f) + px(x + 1, y + 1) * f) * g) / 255; } };
}
