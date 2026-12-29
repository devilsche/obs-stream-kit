/* Race – Einbauten für den Ford Capri Gruppe B: Beschriftung der Schaltertafel, Merkband oben am Lenkrad, Nabenschild.
 *   capri(rim) → { body, steer } wie in fitout.js; die Zeiger liegen in DIALS (dash.js) */
import * as THREE from 'three';
import { mat } from './fitout.js';
import { put, label, text } from './fitout-truck.js';
export function capri(rim) {
  const body = new THREE.Group(), steer = new THREE.Group();
  const at = (x, y, z, nx, ny, nz) => { const D = new THREE.Group(); D.position.set(x, y, z); D.lookAt(x + nx, y + ny, z + nz); body.add(D); return D; }; // x nach rechts, z zum Fahrer
  // Schaltertafel: zwei Reihen zu je vier Schaltern, darunter rotes Warnband
  const C = at(0.095, 0.655, 0.2645, 0.12, 0.1, -0.99);
  label(C, 0.082, 0.007, (x) => ['IGN', 'FUEL 1', 'FUEL 2', 'FAN'].forEach((t, i) => text(x, t, 105 + i * 265, 46, 58)), 0, 0.0165, 0.0016);
  label(C, 0.082, 0.007, (x) => ['LIGHTS', 'RAIN', 'WIPER', 'OIL'].forEach((t, i) => text(x, t, 105 + i * 265, 46, 58, '#f2c230')), 0, -0.0215, 0.0016);
  const S = at(0.2, 0.672, 0.2795, 0, 0.1, -0.995); label(S, 0.034, 0.009, (x, w, h) => { x.fillStyle = '#b3201c'; x.fillRect(0, 0, w, h); text(x, 'START', w / 2, h * 0.54, h * 0.72, '#fff'); }, 0, 0, 0.002, 512);
  const T = at(0.36, 0.7465, 0.2855, 0, 0.09, -0.996); label(T, 0.12, 0.0085, (x, w, h) => { x.fillStyle = '#e9c52a'; x.fillRect(0, 0, w, h); text(x, 'SHIFT 7300   MAX BOOST 1.6', w / 2, h * 0.54, h * 0.7, '#15130a'); }, 0, 0, 0.002);
  // Startknopf im leeren Loch der Tafel über dem Schild
  const N = at(0.2025, 0.7205, 0.281, 0, 0.1, -0.995), steel = mat({ color: 0xb9bdc2, metalness: 0.9, roughness: 0.3 }), red = mat({ color: 0xc01712, roughness: 0.35 });
  put(N, new THREE.CylinderGeometry(0.0165, 0.0175, 0.005, 40), steel, 0, 0, 0.0015, Math.PI / 2); put(N, new THREE.CylinderGeometry(0.0115, 0.012, 0.012, 36), red, 0, 0, 0.006, Math.PI / 2);
  // glatte Blende über den B-Säulen: dahinter liegen zwei Bleche des Modells genau aufeinander
  for (const s of [1, -1]) { const g = new THREE.Shape([[0.572, 1.065], [0.622, 1.065], [0.735, 0.72], [0.668, 0.72]].map(([x, y]) => new THREE.Vector2(s * x, y))), o = put(body, new THREE.ExtrudeGeometry(g, { depth: 0.004, bevelEnabled: false }), mat({ color: 0x141517, roughness: 0.6 })), p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 0.512 - (p.getY(i) - 0.72) * 0.098); o.geometry.computeVertexNormals(); }
  // Lenkrad: rotes Band auf zwölf Uhr, Schild auf der Nabe
  const W = new THREE.Group(); W.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), rim.ax); steer.add(W);
  put(W, new THREE.TorusGeometry(rim.r - 0.0005, 0.0178, 18, 12, 0.2), mat({ color: 0xb3201c, roughness: 0.7 }), 0, 0, rim.h).rotation.z = Math.PI / 2 - 0.1;
  return { body, steer };
}
