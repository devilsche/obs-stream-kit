/* Race – Porsche 718 Cayman GT4: Bild für den schwarzen Bildschirm in der Mittelkonsole (Karte, Fahrwerte, Rundenzeit).
 *   gt4() → { body, steer } wie in fitout.js; die Zeiger laufen auf den Zifferblättern des Modells (dash.js) */
import * as THREE from 'three';
import { screen, map, txt, NIGHT } from './fitout-screens.js';
export function gt4() {
  const body = new THREE.Group(), R = '#e0402a';
  screen(body, [0, 0.741, 0.4115], [0, 0.273, -0.962], 0.184, 0.096, (x, w, h) => {
    map(x, 0, 56, w * 0.58, h - 56, { ...NIGHT, way: '#ffb21e' }, 41); x.fillStyle = '#090b0f'; x.fillRect(w * 0.58, 0, w * 0.42, h); x.fillStyle = '#11141a'; x.fillRect(0, 0, w, 56); x.fillStyle = R; x.fillRect(0, 56, w, 4);
    txt(x, 'Track Precision', 26, 29, 30, '#e9ecf0', 700); txt(x, '14:32', w - 26, 29, 30, '#e9ecf0', 600, 'right');
    [['Oil', '102 °C', 0.58], ['Water', '91 °C', 0.5], ['Tyres', '2.1 bar', 0.7], ['Best lap', '1:34.2', 0.9]].forEach(([a, v, k], i) => { const y = 108 + i * 102, X = w * 0.61, B = w * 0.36; txt(x, a, X, y, 28, '#9aa3b0'); txt(x, v, X + B, y, 32, '#ffffff', 700, 'right'); x.fillStyle = '#232830'; x.fillRect(X, y + 28, B, 8); x.fillStyle = i === 3 ? '#ffb21e' : R; x.fillRect(X, y + 28, B * k, 8); });
  }, { r: 0.004, live: { c: '#ffb21e' } });
  return { body, steer: new THREE.Group() };
}
