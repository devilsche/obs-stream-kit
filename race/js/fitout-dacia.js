/* Race – Einbauten für den PUBG Dacia: Kennzeichen vorn und hinten, Radio mit zwei Drehknöpfen und Heizungsschieber auf dem
 * Armaturenbrett, Typschild vor dem Beifahrer.  dacia() → { body, steer } wie in fitout.js; die Zeiger liegen in DIALS (dash.js) */
import * as THREE from 'three';
import { mat, slab } from './fitout.js';
import { put, label, text, rocker, stuff } from './fitout-truck.js';
export function dacia() {
  const body = new THREE.Group(), steer = new THREE.Group(), black = mat({ color: 0x141312, roughness: 0.5 }), chrome = mat({ color: 0xc9cdd1, metalness: 1, roughness: 0.26 });
  const at = (x, y, z, nx, ny, nz) => { const D = new THREE.Group(); D.position.set(x, y, z); D.lookAt(x + nx, y + ny, z + nz); body.add(D); return D; };
  // Kennzeichen: schwarze Schrift auf Weiß, geprägter Rand
  const sign = (D, w, h) => label(D, w, h, (x, W, H) => { x.fillStyle = '#e4e3dc'; x.fillRect(0, 0, W, H); x.strokeStyle = '#191919'; x.lineWidth = H * 0.035; x.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1); text(x, 'ERA 1310', W / 2, H * 0.54, H * 0.66, '#17181a', 800); }, 0, 0, 0, 1024, { transparent: false, roughness: 0.45 });
  sign(at(0, 0.391, 2.0885, 0, -0.46, 0.89), 0.4, 0.095); sign(at(0, 0.53, -2.1465, 0, 0.02, -1), 0.4, 0.1);
  // Radio: Blende, Skala, zwei Knöpfe, Stationstasten
  const R = at(0, 0.727, 0.5605, 0, 0.01, -1); put(R, slab(0.196, 0.056, 0.006, 0.004, 0.0015), chrome, 0, 0, 0); put(R, slab(0.19, 0.05, 0.006, 0.003, 0.001), black, 0, 0, 0.0015);
  label(R, 0.104, 0.022, (x, w, h) => { x.fillStyle = '#10150f'; x.fillRect(0, 0, w, h); x.fillStyle = '#d9c78a'; for (let i = 0; i <= 26; i++) x.fillRect(w * (0.05 + i * 0.0346), h * 0.46, 3, h * (i % 5 ? 0.12 : 0.24)); ['88', '92', '96', '100', '104', '108'].forEach((t, i) => text(x, t, w * (0.05 + i * 0.18), h * 0.24, h * 0.27, '#d9c78a')); ['54', '70', '90', '110', '130', '160'].forEach((t, i) => text(x, t, w * (0.05 + i * 0.18), h * 0.84, h * 0.24, '#b7a672')); x.fillStyle = '#e2401c'; x.fillRect(w * 0.41, 0, 6, h); }, 0, 0.009, 0.0092);
  for (let i = 0; i < 5; i++) put(R, slab(0.017, 0.011, 0.006, 0.0015, 0.0008), chrome, (i - 2) * 0.0205, -0.013, 0.008);
  for (const s of [1, -1]) { put(R, new THREE.CylinderGeometry(0.0115, 0.0125, 0.016, 36), black, s * 0.076, 0, 0.015, Math.PI / 2); put(R, new THREE.CylinderGeometry(0.0085, 0.0085, 0.0012, 36), chrome, s * 0.076, 0, 0.0236, Math.PI / 2); }
  const M = stuff(), P = at(0.178, 0.85, 0.571, 0, 0.02, -1); for (let i = 0; i < 2; i++) rocker(P, M, 0, 0.02 - i * 0.04, 0, 0.022, 0.032, i ? 0 : 0xff8a2a);
  // Typschild
  label(at(-0.33, 0.727, 0.556, 0, 0.01, -1), 0.15, 0.036, (x, w, h) => { const g = x.createLinearGradient(0, h * 0.1, 0, h * 0.9); g.addColorStop(0, '#f2f3f4'); g.addColorStop(0.5, '#b4b8bc'); g.addColorStop(0.56, '#74787c'); g.addColorStop(1, '#dcdfe2'); text(x, '1310 TX', w / 2, h * 0.52, h * 0.8, g, 800); }, 0, 0, 0, 512, { metalness: 0.6, roughness: 0.3 });
  return { body, steer };
}
