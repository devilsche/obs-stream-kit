/* Race – PUBG Pico Bus: Bild auf dem großen Bildschirm (Karte, Antrieb, Türen) und Kennzeichen am Heck; das Kombiinstrument zeichnet
 * dash-ev.js an der Stelle des ID. Buzz.  picobus() → { body, steer } wie in fitout.js */
import * as THREE from 'three';
import { screen, map, txt, NIGHT } from './fitout-screens.js';
import { label, text } from './fitout-truck.js';
export function picobus() {
  const body = new THREE.Group(), D = new THREE.Group(); D.position.set(0, 0.66, -2.0735); D.lookAt(0, 0.66, -3); body.add(D);
  label(D, 0.46, 0.1, (x, W, H) => { x.fillStyle = '#e4e6e6'; x.fillRect(0, 0, W, H); x.strokeStyle = '#1b1d20'; x.lineWidth = H * 0.035; x.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12); text(x, 'PICO 08', W / 2, H * 0.54, H * 0.62, '#1b1d20', 800); }, 0, 0, 0, 1024, { transparent: false, roughness: 0.45 });
  screen(body, [-0.0003, 1.3176, 0.8278], [0, 0.138, -0.99], 0.302, 0.143, (x, w, h) => {
    const M = w * 0.5; map(x, 0, 64, M, h - 64, { ...NIGHT, way: '#37c6df' }, 53); x.fillStyle = '#0a1015'; x.fillRect(0, 0, w, 64); x.fillRect(M, 64, w - M, h - 64); txt(x, '09:41', 26, 33, 28, '#ffffff', 700); txt(x, '18 °C', w - 26, 33, 26, '#9fb0bd', 600, 'right'); txt(x, 'Shuttle line 8', w / 2, 33, 28, '#37c6df', 700, 'center');
    // Bus von der Seite, Akku im Boden, Motor hinten
    const X = M + 24, B = w - X - 24, c = X + B / 2; x.fillStyle = '#121b22'; x.beginPath(); x.roundRect(X, 84, B, 176, 16); x.fill(); x.fillStyle = '#7fa8d6'; x.beginPath(); x.roundRect(c - 140, 104, 280, 106, 26); x.fill(); x.fillStyle = '#10171d'; x.beginPath(); x.roundRect(c - 126, 116, 252, 40, 14); x.fill(); x.fillStyle = '#7fa8d6'; for (const q of [-44, 48]) x.fillRect(c + q, 116, 6, 40); x.fillStyle = '#37c6df'; x.fillRect(c - 58, 190, 116, 12); x.fillStyle = '#c9d2da'; for (const q of [-94, 94]) { x.beginPath(); x.arc(c + q, 212, 22, 0, 7); x.fill(); } x.fillStyle = '#121b22'; for (const q of [-94, 94]) { x.beginPath(); x.arc(c + q, 212, 11, 0, 7); x.fill(); } txt(x, 'Doors closed', c, 244, 20, '#55d98a', 700, 'center');
    [['Peak power', '360 hp'], ['Torque', '640 Nm'], ['Seats', '1 / 5']].forEach(([a, b], i) => { const y = 292 + i * 36; txt(x, a, X, y, 24, '#9fb0bd'); txt(x, b, X + B, y, 26, '#ffffff', 700, 'right'); }); ['Route', 'Doors', 'Climate'].forEach((t, i) => { const q = (B - 20) / 3, a = X + i * (q + 10); x.fillStyle = i ? '#1a2731' : '#2a7fb0'; x.beginPath(); x.roundRect(a, h - 78, q, 58, 12); x.fill(); txt(x, t, a + q / 2, h - 49, 23, '#eaf4f8', 700, 'center'); });
  }, { r: 0.006, glow: 0xc8c8c8, live: { c: '#37c6df' } });
  return { body, steer: new THREE.Group() };
}
