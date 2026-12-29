/* Race – Einbauten für den PUBG UAZ: Kennzeichen vorn und hinten, Schaltschild am Armaturenbrett, Beschriftung der Schalter.
 * uaz() → { body, steer } wie in fitout.js; die Zeiger liegen in DIALS (dash.js) */
import * as THREE from 'three';
import { mat, slab } from './fitout.js';
import { put, label, text } from './fitout-truck.js';
export function uaz() {
  const body = new THREE.Group(), steer = new THREE.Group(), steel = mat({ color: 0x8f9290, metalness: 0.8, roughness: 0.45 }), black = mat({ color: 0x121314, roughness: 0.5 });
  const at = (x, y, z, nx, ny, nz) => { const D = new THREE.Group(); D.position.set(x, y, z); D.lookAt(x + nx, y + ny, z + nz); body.add(D); return D; };
  // Kennzeichen: Weiß auf Schwarz wie am alten Militärwagen
  const sign = (D, w, h, k = 0.64) => { put(D, slab(w + 0.014, h + 0.014, 0.006, 0.006, 0.002), black, 0, 0, -0.003); label(D, w, h, (x, W, H) => { x.fillStyle = '#131416'; x.fillRect(0, 0, W, H); x.strokeStyle = '#e2e1da'; x.lineWidth = H * 0.03; x.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12); text(x, 'C4288 IG', W / 2, H * 0.54, H * k, '#ecebe4', 800); }, 0, 0, 0.0055, 1024, { transparent: false, roughness: 0.5 }); };
  sign(at(-0.12, 0.649, 1.8842, 0, 0, 1), 0.46, 0.1); sign(at(0.452, 0.9, -1.8898, 0, 0, -1), 0.235, 0.09, 0.44);
  // Schilder in der Ebene des Armaturenbretts
  const D = at(-0.001, 1.262, 0.4483, 0, 0.522, -0.853);
  label(D, 0.36, 0.012, (x, w, h) => ['LIGHT', 'WIPER', 'HEATER', 'HORN'].forEach((t, i) => text(x, t, w * (0.1667 + i * 0.2222), h / 2, h * 0.82, '#e9e7da', 700)), 0, -0.094, 0.002, 1024);
  const T = at(0.02, 1.35, 0.5027, 0, 0.522, -0.853); put(T, slab(0.17, 0.05, 0.002, 0.003, 0.0008), steel, 0, 0, 0);
  label(T, 0.164, 0.045, (x, w, h) => { x.fillStyle = '#17191a'; x.fillRect(0, 0, w, h); text(x, 'TRANSFER CASE', w * 0.5, h * 0.2, h * 0.2, '#e9e7da'); ['2H  ROAD', '4H  RACE', '4L  CRAWL'].forEach((t, i) => text(x, t, w * (0.19 + i * 0.31), h * 0.62, h * 0.2, i === 1 ? '#f0a53a' : '#e9e7da', i === 1 ? 800 : 600)); }, 0, 0, 0.0035, 1024, { transparent: false });
  return { body, steer };
}
