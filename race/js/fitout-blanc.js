/* Race – PUBG Blanc: Kennzeichen, Hintergrund des Kombiinstruments mit Karte und Akku (die Mitte zeichnet dash-ev.js), großer Bildschirm
 * und kleine Klimaanzeige.  blanc() → { body, steer } wie in fitout.js */
import * as THREE from 'three';
import { screen, map, txt, NIGHT } from './fitout-screens.js';
import { label, text } from './fitout-truck.js';
export function blanc() {
  const body = new THREE.Group(), at = (x, y, z, nx, ny, nz) => { const D = new THREE.Group(); D.position.set(x, y, z); D.lookAt(x + nx, y + ny, z + nz); body.add(D); return D; };
  const sign = (D, w, h) => label(D, w, h, (x, W, H) => { x.fillStyle = '#15171a'; x.fillRect(0, 0, W, H); x.strokeStyle = '#d8dadd'; x.lineWidth = H * 0.035; x.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12); text(x, 'BLANC', W * 0.42, H * 0.54, H * 0.62, '#eceef0', 800); const X = W * 0.83, Y = H / 2, r = H * 0.27; x.lineWidth = H * 0.075; x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(X + Math.sin(i / 3 * Math.PI) * r, Y - Math.cos(i / 3 * Math.PI) * r); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(X - r * 0.35, Y + r * 0.45); x.lineTo(X + r * 0.35, Y - r * 0.45); x.stroke(); }, 0, 0, 0, 1024, { transparent: false, roughness: 0.45 });
  sign(at(0, 0.607, 2.362, 0, 0.0, 1), 0.46, 0.1); sign(at(0, 0.715, -2.472, 0, 0.24, -0.97), 0.46, 0.1);
  // Kombiinstrument: links Akku und Räder, rechts Karte; in der Mitte liegt die Anzeige aus dash-ev.js davor
  screen(body, [0.3915, 1.1346, 0.5668], [0, 0.4, -0.917], 0.29, 0.082, (x, w, h) => {
    x.fillStyle = '#05070a'; x.fillRect(0, 0, w, h); map(x, w * 0.79, 0, w * 0.21, h, { ...NIGHT, way: '#57d3f2' }, 17); const X = w * 0.105; txt(x, 'Battery', X, 40, 25, '#9fb0bd', 600, 'center');
    x.strokeStyle = '#46525d'; x.lineWidth = 5; x.beginPath(); x.roundRect(X - 48, 70, 96, 170, 26); x.stroke(); x.fillStyle = '#2b7f97'; x.beginPath(); x.roundRect(X - 26, 112, 52, 86, 8); x.fill(); x.fillStyle = '#57d3f2'; for (const y of [92, 210]) x.fillRect(X - 34, y, 68, 10); x.fillStyle = '#c9d2da'; for (const s of [-1, 1]) for (const y of [84, 196]) { x.beginPath(); x.roundRect(X + s * 56 - 8, y, 16, 34, 5); x.fill(); } txt(x, '34 °C', X, 266, 24, '#ffffff', 700, 'center');
  }, { r: 0.012, glow: 0xc8c8c8 });
  // Mitte: Karte, Antrieb, Kacheln
  screen(body, [0.008, 1.15, 0.5165], [0.17, 0.33, -0.93], 0.276, 0.106, (x, w, h) => {
    map(x, 74, 0, w * 0.54, h, { ...NIGHT, way: '#57d3f2' }, 43); x.fillStyle = '#0a0f14'; x.fillRect(0, 0, 74, h); x.fillRect(74 + w * 0.54, 0, w, h); txt(x, '16:05', 37, 32, 24, '#ffffff', 700, 'center'); txt(x, '19 °C', 37, 62, 19, '#9fb0bd', 600, 'center');
    const X = 74 + w * 0.54 + 22, B = w - X - 22, c = X + B / 2; txt(x, 'Dual motor', X, 32, 27, '#ffffff', 700); x.fillStyle = '#121a21'; x.beginPath(); x.roundRect(X, 56, B, 118, 14); x.fill(); x.fillStyle = '#26323c'; x.beginPath(); x.moveTo(c - 140, 142); x.lineTo(c - 132, 116); x.quadraticCurveTo(c - 60, 100, c - 40, 84); x.quadraticCurveTo(c + 20, 62, c + 84, 92); x.lineTo(c + 138, 104); x.lineTo(c + 140, 142); x.closePath(); x.fill();
    x.fillStyle = '#2b7f97'; x.fillRect(c - 62, 128, 124, 13); x.fillStyle = '#57d3f2'; for (const s of [-1, 1]) { x.fillRect(c + s * 94 - 12, 122, 24, 14); x.beginPath(); x.arc(c + s * 94, 146, 17, 0, 7); x.lineWidth = 6; x.strokeStyle = '#8f9ba7'; x.stroke(); }
    [['Peak power', '330 hp'], ['Torque', '640 Nm']].forEach(([a, b], i) => { const y = 204 + i * 36; txt(x, a, X, y, 23, '#9fb0bd'); txt(x, b, X + B, y, 25, '#ffffff', 700, 'right'); }); ['Map', 'Radio', 'Car', 'Phone'].forEach((t, i) => { const q = (B - 30) / 4, a = X + i * (q + 10); x.fillStyle = i === 2 ? '#2b7f97' : '#1a2731'; x.beginPath(); x.roundRect(a, h - 116, q, 84, 12); x.fill(); txt(x, t, a + q / 2, h - 74, 22, '#eaf4f8', 700, 'center'); });
  }, { r: 0.004, glow: 0xc0c0c0, live: { c: '#57d3f2' } });
  screen(body, [-0.002, 1.047, 0.4325], [0.12, 0.6, -0.79], 0.072, 0.052, (x, w, h) => { x.fillStyle = '#06080a'; x.fillRect(0, 0, w, h); txt(x, '21.0', w / 2, h * 0.42, 128, '#ffffff', 700, 'center'); txt(x, 'AUTO', w / 2, h * 0.8, 52, '#57d3f2', 700, 'center'); }, { res: 384, glow: 0xa0a0a0 });
  return { body, steer: new THREE.Group() };
}
