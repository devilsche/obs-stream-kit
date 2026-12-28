/* Race – Armaturen des Mercedes-Benz Actros: Kombiinstrument in der Mulde (Rahmen, Blende, zwei große Uhren, Textfeld, drei
 * kleine Anzeigen, Kontrollleuchten), Mittelkonsole mit Radio, Fahrtenschreiber, Düsen, Schaltern und Heizung, runder Lenkradkranz.
 *   naftal(rim) → { body, steer } wie in fitout.js; die Anzeigen selbst liegen in DIALS (dash.js) */
import * as THREE from 'three';
import { mat, slab, skin } from './fitout.js';
import { frame } from './dash-aux.js';
import { put, stuff, poly, hole, plate, ring, rocker, vent, label, text, wheelRim } from './fitout-truck.js';
export function naftal(rim) {
  const body = new THREE.Group(), steer = new THREE.Group(), M = stuff(), dark = mat({ color: 0x17181b, roughness: 0.66 });
  /* Kombiinstrument: füllt die Mulde, Ursprung = Mitte der Tafel */
  const D = frame([0.722, 2.1735, 2.7622], [0, 0.357, -0.934]); body.add(D);
  const out = [[-0.181, -0.065], [0.181, -0.065], [0.181, 0.03], [0.15, 0.064], [-0.15, 0.064], [-0.181, 0.03]], s = poly(out, 0.022); for (const x of [-0.112, 0.112]) hole(s, x, 0, 0.0545); put(D, plate(s, 0.003, 0.001), dark, 0, 0, 0.001);
  for (const x of [-0.112, 0.112]) ring(D, M, x, 0, 0.0105, 0.051, 0.014, true); for (const x of [-0.036, 0, 0.036]) ring(D, M, x, -0.0345, 0.0085, 0.0165, 0.006);
  put(D, plate(hole4(poly([[-0.055, 0.003], [0.055, 0.003], [0.055, 0.0595], [-0.055, 0.0595]], 0.006), -0.0485, 0.0072, 0.097, 0.0476), 0.003, 0.001), M.black, 0, 0, 0.0055);
  // Rahmen und Blende: umlaufender Wulst, oben als Sonnenschutz weiter vorn
  const wall = poly(out.map(([x, y]) => [x * 1.035, y * 1.06]), 0.024), inn = poly(out, 0.022); wall.holes.push(new THREE.Path(inn.getPoints(24).reverse())); put(D, plate(wall, 0.02, 0.002), M.satin, 0, 0, 0);
  // Kontrollleuchten: Reihe unter den Uhren
  label(D, 0.09, 0.0095, (x, w, h) => { [['ABS', '#ffb020'], ['ASR', '#ffb020'], ['(!)', '#ff4a35'], ['STOP', '#ff4a35'], ['RET', '#4bd06a']].forEach(([t, c], i) => { x.globalAlpha = 0.42; text(x, t, (i + 0.5) * w / 5, h / 2, 60, c); }); }, 0, -0.0572, 0.0062, 1024);
  /* Mittelkonsole: Radio und Fahrtenschreiber */
  const E = frame([0, 2.1, 2.466], [0, 0.41, -0.912]); body.add(E); put(E, slab(0.232, 0.122, 0.01, 0.012, 0.003), dark, 0, 0, 0.001);
  const unit = (y, h, paint) => { put(E, slab(0.188, h, 0.008, 0.004, 0.0015), M.black, 0, y, 0.0065); label(E, 0.184, h - 0.004, paint, 0, y, 0.0108, 1024, { transparent: false, roughness: 0.4 }); };
  unit(0.029, 0.052, (x, w, h) => { x.fillStyle = '#0d0e10'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b2b22'; x.fillRect(230, 40, 560, 110); text(x, 'FM1   98.40 MHz', 510, 98, 54, '#a9f0bd', 600); for (let i = 0; i < 6; i++) { x.fillStyle = '#232529'; x.beginPath(); x.roundRect(230 + i * 94, 176, 86, 58, 8); x.fill(); text(x, String(i + 1), 273 + i * 94, 206, 34, '#d6d8dc'); } });
  for (const k of [-1, 1]) { put(E, new THREE.CylinderGeometry(0.0095, 0.0108, 0.012, 28), M.satin, k * 0.0735, 0.032, 0.0165, Math.PI / 2); put(E, slab(0.0016, 0.007, 0.001, 0.0005, 0.0002), M.chrome, k * 0.0735, 0.036, 0.0228); }
  unit(-0.029, 0.05, (x, w, h) => { x.fillStyle = '#101113'; x.fillRect(0, 0, w, h); x.fillStyle = '#16211b'; x.fillRect(60, 34, 380, 96); text(x, '14:32   0 km/h', 250, 84, 46, '#a9f0bd', 600); x.fillStyle = '#050506'; x.fillRect(480, 118, 480, 16); x.fillStyle = '#2a2c31'; x.fillRect(480, 60, 480, 34); for (const [i, t] of ['1', '2', 'OK', '<', '>'].entries()) { x.fillStyle = '#25272b'; x.beginPath(); x.roundRect(60 + i * 80, 164, 70, 56, 8); x.fill(); text(x, t, 95 + i * 80, 193, 30, '#d6d8dc'); } text(x, 'TACHOGRAPH', 720, 192, 34, '#8f949b', 600); });
  // schräge Seiten: Düsen
  for (const k of [1, -1]) { const G = frame([k * 0.262, 2.1, 2.5305], [k * 0.45, 0.39, -0.803]); body.add(G); put(G, slab(0.158, 0.09, 0.008, 0.014, 0.003), dark, 0, 0, 0.001); for (const x of [-0.037, 0.037]) vent(G, M, x, 0, 0.0055, 0.03); }
  // Schalterreihe auf der Stufe darunter
  const H = frame([0, 1.998, 2.4155], [0, 0.82, -0.572]); body.add(H); put(H, slab(0.22, 0.062, 0.006, 0.008, 0.002), dark, 0, 0, 0.0005); for (let i = 0; i < 8; i++) rocker(H, M, -0.0875 + i * 0.025, 0, 0.0035, 0.021, 0.042, [0xff9a2a, 0, 0, 0x3ddc6a, 0, 0xff9a2a, 0, 0][i]);
  // Heizung
  const K = frame([0, 1.9, 2.303], [0, -0.17, -0.985]); body.add(K); put(K, slab(0.225, 0.082, 0.008, 0.01, 0.003), dark, 0, 0, 0.001); label(K, 0.21, 0.07, (x, w, h) => { ['TEMP', 'FAN', 'AIR'].forEach((t, i) => { const X = w / 2 + (i - 1) * 341; text(x, t, X, h - 26, 34); for (let j = 0; j <= 8; j++) { const a = (150 + 30 * j) * Math.PI / 180; x.strokeStyle = i ? '#dfe1e4' : j < 4 ? '#4aa3ff' : '#ff5a3a'; x.lineWidth = 7; x.beginPath(); x.moveTo(X + Math.cos(a) * 112, h / 2 - 16 + Math.sin(a) * 112); x.lineTo(X + Math.cos(a) * 132, h / 2 - 16 + Math.sin(a) * 132); x.stroke(); } }); }, 0, 0, 0.0056);
  for (const i of [-1, 0, 1]) { put(K, new THREE.CylinderGeometry(0.0165, 0.0195, 0.016, 36), M.satin, i * 0.07, 0.0033, 0.013, Math.PI / 2); put(K, slab(0.0024, 0.014, 0.002, 0.001, 0.0004), M.chrome, i * 0.07, 0.0103, 0.0213); }
  // Lenkrad: runder Kranz mit Lederhaut, Prallplatte mit Ring
  const W = wheelRim(rim, skin('leather', 0x151517), 0.0172); steer.add(W);
  return { body, steer };
}
// rechteckiger Ausschnitt: linke untere Ecke, Breite, Höhe
function hole4(s, x, y, w, h) { const o = new THREE.Path(); o.moveTo(x, y); o.lineTo(x, y + h); o.lineTo(x + w, y + h); o.lineTo(x + w, y); o.closePath(); s.holes.push(o); return s; }
