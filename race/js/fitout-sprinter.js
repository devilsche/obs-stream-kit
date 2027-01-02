/* Race – Mercedes Sprinter: Bild auf dem Bildschirm der Mittelkonsole (Karte links, Ladung und Fahrwerte rechts, Tastenleiste unten).
 * Dazu beide Türverkleidungen: Tafel, Stofffeld, Armlehne mit Fensterhebern, Öffner, Lautsprecher, Kartentasche (das Modell hat dort nur eine glatte Wand).
 *   sprinter() → { body, steer } wie in fitout.js; Gehäuse und Tasten baut scripts/race_bus_parts.mjs */
import * as THREE from 'three';
import { slab, skin } from './fitout.js';
import { put, stuff, poly, plate } from './fitout-truck.js';
import { screen, map, txt, NIGHT } from './fitout-screens.js';
const WALL = 0.88;   // Innenwand der Tür bei x = ±0,88 von y 0,72 bis 1,38 und z 0,6 bis 1,4
function door(body, s, M) {
  const D = new THREE.Group(); D.position.x = s * WALL; D.rotation.y = -s * Math.PI / 2; body.add(D); const X = (z) => s * z;   // z zeigt jetzt in den Innenraum
  const P = (l, r) => poly(s > 0 ? l : l.map(([z, y]) => [-z, y]).reverse(), r), panel = P([[0.63, 0.79], [1.4, 0.79], [1.4, 1.27], [1.3, 1.345], [0.63, 1.345]], 0.045);
  put(D, plate(panel, 0.012, 0.005), M.pad); put(D, plate(P([[0.69, 1.19], [1.13, 1.19], [1.15, 1.31], [0.69, 1.31]], 0.03), 0.006, 0.004), M.cloth, 0, 0, 0.014);
  // Armlehne: gepolstert, vorn Fensterheber, darunter Griffmulde zum Zuziehen
  put(D, slab(0.52, 0.062, 0.07, 0.022, 0.01), M.pad, X(0.93), 1.135, 0.05); put(D, slab(0.15, 0.004, 0.046, 0.0018, 0.001), M.satin, X(1.085), 1.1675, 0.055);
  for (const z of [1.05, 1.1]) { const k = put(D, slab(0.032, 0.007, 0.022, 0.002, 0.0015), M.black, X(z), 1.1715, 0.056); k.rotation.x = 0.1; }
  put(D, slab(0.17, 0.016, 0.03, 0.006, 0.003), M.black, X(0.86), 1.106, 0.066);
  // Türöffner: Mulde, Hebel in Chrom, Verriegelung
  put(D, slab(0.15, 0.07, 0.008, 0.02, 0.003), M.satin, X(1.265), 1.235, 0.019); put(D, slab(0.122, 0.046, 0.004, 0.015, 0.001), M.black, X(1.265), 1.235, 0.0235);
  const h = put(D, slab(0.088, 0.02, 0.009, 0.008, 0.003), M.chrome, X(1.258), 1.235, 0.033); h.rotation.y = -s * 0.09; put(D, slab(0.014, 0.024, 0.012, 0.004, 0.002), M.chrome, X(1.313), 1.235, 0.029);
  // Lautsprecher mit Ring und Gitter, Kartentasche
  put(D, new THREE.CylinderGeometry(0.078, 0.083, 0.012, 56), M.satin, X(1.265), 0.915, 0.02, Math.PI / 2); put(D, new THREE.CylinderGeometry(0.068, 0.068, 0.004, 56), M.black, X(1.265), 0.915, 0.027, Math.PI / 2); for (let r = 0.012; r < 0.066; r += 0.0105) put(D, new THREE.TorusGeometry(r, 0.0016, 8, 48), M.satin, X(1.265), 0.915, 0.0295);
  put(D, slab(0.47, 0.11, 0.012, 0.03, 0.004), M.pad, X(0.9), 0.865, 0.07); for (const z of [0.673, 1.127]) put(D, slab(0.014, 0.1, 0.06, 0.004, 0.002), M.pad, X(z), 0.86, 0.042); put(D, slab(0.46, 0.012, 0.06, 0.004, 0.002), M.pad, X(0.9), 0.816, 0.042);
}
export function sprinter() {
  const body = new THREE.Group(), M = stuff(); M.pad = skin('plastic', 0x2b2d31); M.cloth = skin('wool', 0x3a3c42); for (const s of [1, -1]) door(body, s, M);
  screen(body, [-0.05, 1.4604, 1.4539], [0, 0.71, -0.704], 0.176, 0.092, (x, w, h) => {
    const M = w * 0.58, T = 62, B = h - 84; map(x, 0, T, M, B - T, { ...NIGHT, way: '#35c2ff' }, 31);
    x.fillStyle = '#0b1119'; x.fillRect(0, 0, w, T); x.fillRect(M, T, w - M, B - T); x.fillRect(0, B, w, h - B); x.fillStyle = '#35c2ff'; x.fillRect(0, T, w, 3);
    txt(x, 'Race transport', 26, 33, 32, '#ffffff', 700); txt(x, '14:32', w - 26, 33, 32, '#ffffff', 700, 'right');
    [['Next turn', '350 m'], ['Cargo', 'Empty'], ['Coolant', '92 °C']].forEach(([a, b], i) => { const p = (B - T - 16) / 3, y = T + 12 + i * p; x.fillStyle = i ? '#17222f' : '#0f5f86'; x.beginPath(); x.roundRect(M + 14, y, w - M - 28, p - 10, 12); x.fill(); txt(x, a, M + 34, y + p * 0.28, 26, '#a9bccb'); txt(x, b, M + 34, y + p * 0.64, 38, '#ffffff', 700); });
    ['Navi', 'Radio', 'Phone', 'Van'].forEach((t, i) => { const q = (w - 50) / 4, a = 10 + i * (q + 10); x.fillStyle = i ? '#1b2734' : '#12709e'; x.beginPath(); x.roundRect(a, B + 12, q, 62, 12); x.fill(); txt(x, t, a + q / 2, B + 44, 30, '#eef5fa', 700, 'center'); });
  }, { glow: 0xc4c4c4, live: { c: '#35c2ff' } });
  return { body, steer: new THREE.Group() };
}
