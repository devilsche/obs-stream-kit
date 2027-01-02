/* Race – Nissan Z: Bild für den schwarzen Bildschirm in der Mittelkonsole (Karte und Fahrwerte).
 *   nissanz() → { body, steer } wie in fitout.js; Tacho, Drehzahlmesser und die drei Rundinstrumente laufen in dash.js */
import * as THREE from 'three';
import { screen, map, txt, NIGHT } from './fitout-screens.js';
export function nissanz() {
  const body = new THREE.Group(), R = '#d8262c';
  screen(body, [0, 0.798, 0.2849], [0, 0.481, -0.877], 0.2, 0.112, (x, w, h) => {
    map(x, w * 0.4, 0, w * 0.6, h - 70, { ...NIGHT, way: '#ff5148' }, 67); x.fillStyle = '#0b0d12'; x.fillRect(0, 0, w * 0.4, h); x.fillStyle = '#12151b'; x.fillRect(0, h - 70, w, 70); x.fillStyle = R; x.fillRect(w * 0.4 - 4, 0, 4, h - 70);
    txt(x, 'Sport', 30, 44, 38, '#ffffff', 700); txt(x, '14:32', w * 0.37, 44, 30, '#c9d0d9', 600, 'right');
    [['Boost', '1.1 bar', 0.8], ['Oil', '98 °C', 0.55], ['G-force', '0.9 g', 0.66]].forEach(([a, v, k], i) => { const y = 124 + i * 122, B = w * 0.37 - 30; txt(x, a, 30, y, 30, '#9aa3b0'); txt(x, v, w * 0.37, y, 34, '#ffffff', 700, 'right'); x.fillStyle = '#232830'; x.fillRect(30, y + 30, B, 9); x.fillStyle = R; x.fillRect(30, y + 30, B * k, 9); });
    ['Map', 'Audio', 'Phone', 'Info', 'Settings'].forEach((t, i) => txt(x, t, w * (0.1 + i * 0.2), h - 35, 28, i ? '#aab2be' : '#ffffff', i ? 600 : 700, 'center'));
  }, { r: 0.004, live: { c: '#ff5148' } });
  // dunkler Grund des Kombiinstruments, davor laufen Tacho und Drehzahlmesser (dash.js)
  screen(body, [0.3655, 0.888, 0.3985], [0, 0.044, -0.999], 0.216, 0.083, (x, w, h) => {
    x.fillStyle = '#05060a'; x.fillRect(0, 0, w, h); x.fillStyle = R; x.fillRect(w * 0.44, h - 26, w * 0.12, 6); txt(x, '21 °C', 20, 34, 26, '#8f98a5'); txt(x, '14:32', w - 20, 34, 26, '#8f98a5', 600, 'right'); txt(x, 'Sport', w / 2, h - 52, 26, '#ff6a58', 700, 'center'); txt(x, '418 km', w - 20, h - 30, 24, '#8f98a5', 600, 'right');
  });
  return { body, steer: new THREE.Group() };
}
