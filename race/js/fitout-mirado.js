/* Race – Einbauten für den PUBG Mirado: schwarze Träger hinter den drei Instrumenten mit Chromrahmen, Namenszug
 * auf dem Polster vor dem Beifahrer.  mirado() → { body, steer } wie in fitout.js; die Zeiger liegen in DIALS (dash.js) */
import * as THREE from 'three';
import { mat, slab } from './fitout.js';
import { put, label } from './fitout-truck.js';
export function mirado() {
  const body = new THREE.Group(), steer = new THREE.Group(), black = mat({ color: 0x0a0b0c, roughness: 0.55 }), chrome = mat({ color: 0xc9cdd1, metalness: 1, roughness: 0.22 });
  const at = (x, y, z, nx, ny, nz) => { const D = new THREE.Group(); D.position.set(x, y, z); D.lookAt(x + nx, y + ny, z + nz); body.add(D); return D; };   // x nach rechts, z zum Fahrer
  for (const [x, z] of [[0.3702, 0.6735], [0.2385, 0.6675], [0.5045, 0.663]]) {
    const D = at(x, 0.809, z, 0, 0.29, -0.957); put(D, slab(0.118, 0.108, 0.006, 0.026, 0.002), black, 0, 0, 0);
    const s = new THREE.Shape(), r = (S, w, h, q) => { S.moveTo(-w + q, -h); S.lineTo(w - q, -h); S.absarc(w - q, -h + q, q, -Math.PI / 2, 0); S.lineTo(w, h - q); S.absarc(w - q, h - q, q, 0, Math.PI / 2); S.lineTo(-w + q, h); S.absarc(-w + q, h - q, q, Math.PI / 2, Math.PI); S.lineTo(-w, -h + q); S.absarc(-w + q, -h + q, q, Math.PI, Math.PI * 1.5); return S; };
    r(s, 0.0555, 0.0515, 0.024); s.holes.push(r(new THREE.Path(), 0.0528, 0.0488, 0.0215)); put(D, new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 2, curveSegments: 10 }), chrome, 0, 0, 0.004);
  }
  // Schriftzug als Chromplakette
  label(at(-0.42, 0.79, 0.704, 0.068, -0.13, -0.985), 0.2, 0.05, (x, w, h) => { x.font = `italic 700 ${h * 0.74}px "DM Sans", Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.strokeStyle = '#1a1512'; x.strokeText('Mirado', w / 2, h * 0.46); const g = x.createLinearGradient(0, h * 0.15, 0, h * 0.8); g.addColorStop(0, '#f2f3f4'); g.addColorStop(0.5, '#a9adb1'); g.addColorStop(0.55, '#6d7175'); g.addColorStop(1, '#d9dcdf'); x.fillStyle = g; x.fillText('Mirado', w / 2, h * 0.46); x.fillRect(w * 0.2, h * 0.88, w * 0.6, h * 0.05); }, 0, 0, 0.002, 1024, { metalness: 0.5, roughness: 0.3 });
  return { body, steer };
}
