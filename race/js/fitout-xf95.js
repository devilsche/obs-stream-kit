/* Race – Armaturen des DAF XF 95: Rahmen und Glasringe um die Uhren, Radio und Fahrtenschreiber auf der schrägen Konsole, Düsen, Schalter und
 * Heizung in der Mitte, Lenkradkranz mit Lederhaut. Im Modell sind das nur Schatten im Bild.
 *   xf95(rim) → { body, steer } wie in fitout.js; die Anzeigen selbst liegen in DIALS (dash.js) */
import * as THREE from 'three';
import { mat, slab, skin } from './fitout.js';
import { frame } from './dash-aux.js';
import { put, stuff, ring, rocker, vent, label, text, wheelRim } from './fitout-truck.js';
export function xf95(rim) {
  const body = new THREE.Group(), steer = new THREE.Group(), M = stuff(), dark = mat({ color: 0x17181b, roughness: 0.66 });
  /* Uhren: Ringe auf dem Blatt des Modells */
  const D = frame([0.8, 2.231, 3.2545], [0, 0.327, -0.945]); body.add(D); for (const x of [-0.084, 0.084]) ring(D, M, x, 0, 0.004, 0.045, 0.01, true); for (const [x, y] of [[-0.0415, 0.056], [0.0415, 0.056], [-0.021, -0.031], [0.021, -0.031]]) ring(D, M, x, y, 0.003, 0.0165, 0.006);
  /* schräge Konsole: Radio, Fahrtenschreiber, Schalter */
  const E = frame([0.372, 2.172, 3.03], [0.81, 0.13, -0.575]); body.add(E); put(E, slab(0.245, 0.15, 0.008, 0.012, 0.003), dark, 0, 0, 0.001);
  const unit = (y, h, paint) => { put(E, slab(0.188, h, 0.008, 0.004, 0.0015), M.black, 0, y, 0.0055); label(E, 0.184, h - 0.004, paint, 0, y, 0.0098, 1024, { transparent: false, roughness: 0.4 }); };
  unit(0.041, 0.052, (x, w, h) => { x.fillStyle = '#0d0e10'; x.fillRect(0, 0, w, h); x.fillStyle = '#2b1f12'; x.fillRect(230, 40, 560, 110); text(x, 'FM2   101.20 MHz', 510, 98, 54, '#ffb454', 600); for (let i = 0; i < 6; i++) { x.fillStyle = '#232529'; x.beginPath(); x.roundRect(230 + i * 94, 176, 86, 58, 8); x.fill(); text(x, String(i + 1), 273 + i * 94, 206, 34, '#d6d8dc'); } });
  for (const k of [-1, 1]) { put(E, new THREE.CylinderGeometry(0.0095, 0.0108, 0.012, 28), M.satin, k * 0.0735, 0.044, 0.0155, Math.PI / 2); put(E, slab(0.0016, 0.007, 0.001, 0.0005, 0.0002), M.chrome, k * 0.0735, 0.048, 0.0218); }
  unit(-0.012, 0.046, (x, w, h) => { x.fillStyle = '#101113'; x.fillRect(0, 0, w, h); x.fillStyle = '#16211b'; x.fillRect(60, 30, 380, 90); text(x, '14:32   DRIVER 1', 250, 77, 42, '#a9f0bd', 600); x.fillStyle = '#050506'; x.fillRect(480, 112, 480, 16); x.fillStyle = '#2a2c31'; x.fillRect(480, 54, 480, 34); ['1', '2', 'OK', '<', '>'].forEach((t, i) => { x.fillStyle = '#25272b'; x.beginPath(); x.roundRect(60 + i * 80, 148, 70, 54, 8); x.fill(); text(x, t, 95 + i * 80, 176, 30, '#d6d8dc'); }); });
  for (let i = 0; i < 8; i++) rocker(E, M, -0.0875 + i * 0.025, -0.055, 0.005, 0.021, 0.03, [0, 0xff9a2a, 0, 0, 0x3ddc6a, 0, 0, 0xff9a2a][i]);
  /* Mitte: Düsen oben, darunter Heizung und Schalter */
  const C = frame([-0.03, 2.15, 2.806], [0, 0.185, -0.983]); body.add(C); put(C, slab(0.44, 0.075, 0.006, 0.012, 0.002), dark, 0, 0.048, 0.001); for (const x of [-0.165, -0.058, 0.058, 0.165]) vent(C, M, x, 0.048, 0.005, 0.03);
  const K = frame([-0.03, 2.083, 2.794], [0, 0.12, -0.993]); body.add(K); put(K, slab(0.44, 0.082, 0.006, 0.01, 0.002), dark, 0, 0, 0.001);
  label(K, 0.19, 0.068, (x, w, h) => { ['TEMP', 'FAN', 'AIR'].forEach((t, i) => { const X = w / 2 + (i - 1) * 330; text(x, t, X, h - 24, 34); for (let j = 0; j <= 8; j++) { const a = (150 + 30 * j) * Math.PI / 180; x.strokeStyle = i ? '#dfe1e4' : j < 4 ? '#4aa3ff' : '#ff5a3a'; x.lineWidth = 7; x.beginPath(); x.moveTo(X + Math.cos(a) * 118, h / 2 - 16 + Math.sin(a) * 118); x.lineTo(X + Math.cos(a) * 138, h / 2 - 16 + Math.sin(a) * 138); x.stroke(); } }); }, 0.11, 0, 0.0052, 1024);
  for (const i of [-1, 0, 1]) { put(K, new THREE.CylinderGeometry(0.0165, 0.0195, 0.014, 36), M.satin, 0.11 + i * 0.0612, 0.003, 0.0105, Math.PI / 2); put(K, slab(0.0024, 0.014, 0.002, 0.001, 0.0004), M.chrome, 0.11 + i * 0.0612, 0.01, 0.018); }
  for (let i = 0; i < 7; i++) rocker(K, M, -0.195 + i * 0.0285, 0, 0.0035, 0.023, 0.044, [0xff9a2a, 0, 0, 0x3ddc6a, 0, 0, 0xff3b28][i]);
  steer.add(wheelRim(rim, skin('leather', 0x151517), 0.0165));
  return { body, steer };
}
