/* Race – Regenhimmel und nasses Licht (world.js bei T.wet). Die Strecken beschreiben ihren Sonnentag; hier wird daraus derselbe Ort unter einer geschlossenen Wolkendecke.
 *   overcast(S)        ändert den Himmel sky einer Strecke: Sonne nur noch als Ahnung, grauer Dunst, gleichmäßiges Licht von oben
 *   foggy(S)           dichter Nebel bei trockener Strecke (T.fog): heller, gleichmäßiger Dunst, der nach rund 200 m alles schluckt
 *   clouds(tone)       Himmelsbild (gleiche Aufteilung wie sky.jpg) · dull(tone) Umgebungsbild für Spiegelungen
 *   WET                GLSL für Fahrbahn und Gelände (braucht vn(), h2(), pond, time): ringe(p, t) Tropfenringe als Neigung */
import * as THREE from 'three';
import { noise } from './track.js';
const grey = (a, f, k = 1) => a.map((x) => String(+(x * f * k).toFixed(3)));
export function overcast(S) {
  const tone = S.rain?.tone || [0.47, 0.52, 0.57], n = (l) => l.map(Number), mid = (l) => { const m = (l[0] + l[1] + l[2]) / 3; return l.map((x) => m + (x - m) * 0.25); };
  return Object.assign(S, { tone, warm: tone.map(String), fog: tone.map((x) => x * 0.92), density: Math.max(0.0021, S.density * 2.4), light: 0xdfe8f2, power: 0.85, env: 1.0, cap: 9, grade: '', disc: '', rise: 'smoothstep(-.01, .22, n.y)', air: undefined,
    leaf: [grey(mid(n(S.leaf[0])), 0.2), grey(mid(n(S.leaf[1])), 1.35)], blade: [grey(mid(n(S.blade[0])), 0.2), grey(mid(n(S.blade[1])), 1.3), grey(n(S.blade[2]), 0.85), grey(n(S.blade[3]), 0.8)] });
}
export function foggy(S) {
  const tone = S.mist || [0.60, 0.63, 0.65]; overcast(S);
  return Object.assign(S, { tone, warm: tone.map(String), fog: tone.map((x) => x * 0.96), density: 0.0072, light: 0xeef2f5, power: 0.7, rise: 'smoothstep(.10, .75, n.y)' });
}
export function clouds(tone, W = 768, H = 450) {
  const d = new Uint8Array(W * H * 4), srgb = (x) => Math.round(255 * (x < 0.0031308 ? x * 12.92 : 1.055 * Math.pow(Math.min(1, x), 1 / 2.4) - 0.055));
  for (let y = 0; y < H; y++) { const el = (y + 0.5) / H * (Math.PI * 1200 / 2048) - Math.PI * (1200 / 2048 - 0.5), up = Math.max(0, Math.sin(el)), far = 1 / (up + 0.13);
    for (let x = 0; x < W; x++) { const a = (x / W - 0.5) * 2 * Math.PI, u = Math.cos(a) * Math.cos(el) * far, v = Math.sin(a) * Math.cos(el) * far;   // Wolkendecke als Ebene über dem Kopf
      const c = noise(u * 1.1 + 20, v * 1.1 + 50) * 0.5 + noise(u * 2.7 + 3, v * 2.2 + 8) * 0.3 + noise(u * 6.3 + 9, v * 5.1 + 4) * 0.2, k = 1 + (c - 0.5) * 1.15 * Math.min(1, up * 4.5), l = k * (0.86 + 0.34 * up); for (let j = 0; j < 3; j++) d[(x + y * W) * 4 + j] = srgb(tone[j] * l); d[(x + y * W) * 4 + 3] = 255; } }
  const t = new THREE.DataTexture(d, W, H); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export function dull(tone) {
  const W = 64, H = 32, d = new Float32Array(W * H * 4); for (let y = 0; y < H; y++) { const s = Math.sin(((y + 0.5) / H - 0.5) * Math.PI), l = s > 0 ? 0.80 + 0.75 * s : 0.80 + (0.20 - 0.80) * Math.min(1, -s * 5); for (let x = 0; x < W; x++) for (let j = 0; j < 4; j++) d[(x + y * W) * 4 + j] = j === 3 ? 1 : tone[j] * l * (s < 0 ? [1, 0.97, 0.88][j] : 1); }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// Tropfenringe: je Feld ein Tropfen mit eigenem Takt, der Ring läuft nach außen und verebbt
export const WET = `vec2 ringe(vec2 p, float t){ vec2 s = vec2(0.); for (int k = 0; k < 2; k++) { vec2 q = p * (k == 0 ? 3.1 : 4.7) + float(k) * 7.3, c = floor(q), f = fract(q) - .5; float r0 = h2(c), a = fract(t * (1.1 + .6 * h2(c + 5.)) + r0); vec2 o = (vec2(h2(c + floor(t * (1.1 + .6 * h2(c + 5.)) + r0)), h2(c + 9. + floor(t * (1.1 + .6 * h2(c + 5.)) + r0))) - .5) * .5; vec2 d = f - o; float l = length(d), w = (l - a * .42) * 34.; s += d / max(l, .01) * sin(w) * exp(-w * w * .10) * (1. - a) * smoothstep(.5, .36, max(abs(f.x), abs(f.y))); } return s; }`;
