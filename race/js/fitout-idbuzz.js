/* Race – VW ID. Buzz: Bild auf dem großen Bildschirm in der Mitte (Karte, Antrieb, Kacheln). Das Modell bringt dort nur deutsche Standbilder
 * mit, die der Bau weglässt; das Kombiinstrument hinter dem Lenkrad zeichnet dash-ev.js. */
import * as THREE from 'three';
import { screen, map, txt, NIGHT } from './fitout-screens.js';
export function idbuzz() {
  const body = new THREE.Group();
  screen(body, [-0.0003, 1.3176, 0.8278], [0, 0.138, -0.99], 0.302, 0.143, (x, w, h) => {
    map(x, 78, 0, w * 0.56, h, { ...NIGHT, way: '#57d3f2' }, 31); x.fillStyle = '#0a0f14'; x.fillRect(0, 0, 78, h); x.fillRect(78 + w * 0.56, 0, w, h);
    txt(x, '14:32', 39, 34, 25, '#ffffff', 700, 'center'); txt(x, '21 °C', 39, 66, 20, '#9fb0bd', 600, 'center'); x.strokeStyle = '#57d3f2'; x.lineWidth = 4; x.beginPath(); x.roundRect(22, h / 2 - 17, 34, 34, 7); x.stroke(); for (const y of [h - 104, h - 48]) { txt(x, '20.0', 39, y, 22, '#dfe7ed', 600, 'center'); x.fillStyle = '#e8662a'; x.fillRect(22, y + 16, 34, 4); }
    x.fillStyle = 'rgba(8,12,16,.86)'; x.beginPath(); x.roundRect(96, 18, 268, 84, 16); x.fill(); x.strokeStyle = '#ffffff'; x.lineWidth = 8; x.lineCap = 'round'; x.beginPath(); x.moveTo(124, 82); x.lineTo(124, 56); x.quadraticCurveTo(124, 44, 138, 44); x.lineTo(158, 44); x.moveTo(148, 33); x.lineTo(160, 44); x.lineTo(148, 55); x.stroke(); txt(x, '350 m', 186, 46, 32, '#ffffff', 700); txt(x, 'Forest Road', 186, 78, 22, '#a9b8c4');
    // Antrieb: Akku im Boden, Motor an der Hinterachse
    const X = 78 + w * 0.56 + 22, B = w - X - 22; txt(x, 'Electric drive', X, 34, 27, '#ffffff', 700); x.fillStyle = '#121a21'; x.beginPath(); x.roundRect(X, 58, B, 178, 16); x.fill(); const cx = X + B / 2, cy = 146;
    x.fillStyle = '#26323c'; x.beginPath(); x.moveTo(cx - 138, cy + 34); x.lineTo(cx - 134, cy - 12); x.quadraticCurveTo(cx - 100, cy - 58, cx - 60, cy - 60); x.lineTo(cx + 116, cy - 60); x.quadraticCurveTo(cx + 138, cy - 56, cx + 138, cy + 34); x.closePath(); x.fill(); x.fillStyle = '#55d98a'; x.beginPath(); x.roundRect(cx - 62, cy + 14, 124, 18, 5); x.fill(); x.fillStyle = '#57d3f2'; x.beginPath(); x.arc(cx + 88, cy + 16, 14, 0, 7); x.fill(); x.strokeStyle = '#57d3f2'; x.lineWidth = 5; x.beginPath(); x.moveTo(cx + 62, cy + 22); x.lineTo(cx + 76, cy + 20); x.stroke(); for (const k of [-88, 88]) { x.strokeStyle = '#d5dee5'; x.lineWidth = 8; x.beginPath(); x.arc(cx + k, cy + 34, 24, 0, 7); x.stroke(); }
    [['Peak power', '286 hp'], ['Torque', '550 Nm'], ['Battery', '77 kWh']].forEach(([a, b], i) => { const y = 270 + i * 38; txt(x, a, X, y, 24, '#9fb0bd'); txt(x, b, X + B, y, 26, '#ffffff', 700, 'right'); });
    ['Map', 'Radio', 'Car', 'Phone'].forEach((t, i) => { const q = (B - 30) / 4, a = X + i * (q + 10); x.fillStyle = i ? '#1a2731' : '#2b7f97'; x.beginPath(); x.roundRect(a, h - 88, q, 66, 12); x.fill(); txt(x, t, a + q / 2, h - 55, 23, '#eaf4f8', 700, 'center'); });
  }, { r: 0.006, glow: 0xc8c8c8, live: { c: '#57d3f2' } });
  return { body, steer: new THREE.Group() };
}
