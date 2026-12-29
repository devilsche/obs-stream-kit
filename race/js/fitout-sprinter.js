/* Race – Mercedes Sprinter: Bild auf dem Bildschirm der Mittelkonsole (Karte links, Ladung und Fahrwerte rechts, Tastenleiste unten).
 *   sprinter() → { body, steer } wie in fitout.js; Gehäuse und Tasten baut scripts/race_bus_parts.mjs */
import * as THREE from 'three';
import { screen, map, txt, NIGHT } from './fitout-screens.js';
export function sprinter() {
  const body = new THREE.Group();
  screen(body, [-0.05, 1.4604, 1.4539], [0, 0.71, -0.704], 0.176, 0.092, (x, w, h) => {
    const M = w * 0.58, T = 62, B = h - 84; map(x, 0, T, M, B - T, { ...NIGHT, way: '#35c2ff' }, 31);
    x.fillStyle = '#0b1119'; x.fillRect(0, 0, w, T); x.fillRect(M, T, w - M, B - T); x.fillRect(0, B, w, h - B); x.fillStyle = '#35c2ff'; x.fillRect(0, T, w, 3);
    txt(x, 'Race transport', 26, 33, 32, '#ffffff', 700); txt(x, '14:32', w - 26, 33, 32, '#ffffff', 700, 'right');
    [['Next turn', '350 m'], ['Cargo', 'Empty'], ['Coolant', '92 °C']].forEach(([a, b], i) => { const p = (B - T - 16) / 3, y = T + 12 + i * p; x.fillStyle = i ? '#17222f' : '#0f5f86'; x.beginPath(); x.roundRect(M + 14, y, w - M - 28, p - 10, 12); x.fill(); txt(x, a, M + 34, y + p * 0.28, 26, '#a9bccb'); txt(x, b, M + 34, y + p * 0.64, 38, '#ffffff', 700); });
    ['Navi', 'Radio', 'Phone', 'Van'].forEach((t, i) => { const q = (w - 50) / 4, a = 10 + i * (q + 10); x.fillStyle = i ? '#1b2734' : '#12709e'; x.beginPath(); x.roundRect(a, B + 12, q, 62, 12); x.fill(); txt(x, t, a + q / 2, B + 44, 30, '#eef5fa', 700, 'center'); });
  }, { glow: 0xc4c4c4 });
  return { body, steer: new THREE.Group() };
}
