/* Race – Einbauten für den BMW M3 E92: Bild auf dem iDrive-Schirm (Rundenseite), Bordcomputer zwischen den Uhren, glatte Ringe vor den kantigen des Modells.
 *   e92() → { body, steer } wie in fitout.js */
import * as THREE from 'three';
import { mat } from './fitout.js';
import { screen, map, txt, NIGHT } from './fitout-screens.js';
export function e92() {
  const body = new THREE.Group(), n = [0, 0.262, -0.965];
  screen(body, [-0.005, 0.847, 0.5345], [0.066, 0.2, -0.98], 0.216, 0.084, (x, w, h) => {
    map(x, 0, 0, w * 0.6, h, { ...NIGHT, way: '#ff7a2a' }, 41); x.fillStyle = '#0a0c10'; x.fillRect(w * 0.6, 0, w * 0.4, h); x.fillStyle = 'rgba(8,10,14,.88)'; x.fillRect(0, 0, w, 50); x.fillStyle = '#ff7a2a'; x.fillRect(0, 50, w, 3);
    txt(x, 'Navigation', 26, 26, 28, '#e9ecf0'); txt(x, '14:32', w * 0.58, 26, 28, '#e9ecf0', 600, 'right'); txt(x, 'M Drive', w * 0.63, 26, 28, '#e9ecf0', 700);
    [['Power', 'Sport'], ['EDC', 'Comfort'], ['DSC', 'M Dynamic'], ['Servotronic', 'Sport']].forEach(([a, v], i) => { const y = 98 + i * 76; txt(x, a, w * 0.63, y, 27, '#9aa3b0'); txt(x, v, w - 26, y, 28, '#ffffff', 700, 'right'); x.fillStyle = '#232830'; x.fillRect(w * 0.63, y + 30, w * 0.37 - 26, 2); });
  }, { live: { c: '#ff7a2a' } });
  const T = mat({ color: 0xb9bcc0, metalness: 0.95, roughness: 0.24 });
  for (const X of [0.4345, 0.2875]) { const o = new THREE.Mesh(new THREE.TorusGeometry(0.0495, 0.0052, 14, 72), T); o.position.set(X, 0.8385, 0.5095); o.lookAt(X, 0.8385 + n[1], 0.5095 + n[2]); body.add(o); }
  return { body, steer: new THREE.Group() };
}
