/* Race – Iveco Daily: scharfes Bild auf dem Radio-Bildschirm (im Modell unleserlich klein). Zeiger und Uhren liegen in DIALS (dash.js). */
import * as THREE from 'three';
import { screen, map, txt, NIGHT } from './fitout-screens.js';
export function daily() {
  const body = new THREE.Group();
  screen(body, [0.0005, 1.3855, 1.5655], [0, 0.487, -0.873], 0.137, 0.071, (x, w, h) => {
    map(x, 0, 56, w * 0.6, h - 56, { ...NIGHT, way: '#ffb020' }, 13); const g = x.createLinearGradient(0, 0, 0, 56); g.addColorStop(0, '#2b4f94'); g.addColorStop(1, '#16305f'); x.fillStyle = g; x.fillRect(0, 0, w, 56); txt(x, 'Navigation', 22, 29, 32, '#ffffff', 700); txt(x, '14:32', w - 22, 29, 32, '#ffffff', 700, 'right');
    x.fillStyle = '#0d1830'; x.fillRect(w * 0.6, 56, w * 0.4, h); [['Radio', '98.4 MHz'], ['Cargo', 'Empty'], ['Next turn', '350 m']].forEach(([a, b], i) => { const y = 74 + i * 146; x.fillStyle = i === 2 ? '#1f4a94' : '#152648'; x.beginPath(); x.roundRect(w * 0.615, y, w * 0.37, 132, 14); x.fill(); txt(x, a, w * 0.64, y + 40, 32, '#9db4da'); txt(x, b, w * 0.64, y + 90, 46, '#ffffff', 700); });
  }, { live: { c: '#ffb020' } });
  return { body, steer: new THREE.Group() };
}
