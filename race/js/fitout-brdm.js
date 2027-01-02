/* Race – Einbauten für den PUBG BRDM-2: Beschriftung der Schalterreihe, Warnschild und Tafel mit den Fahrstufen auf der
 * Uhrentafel, Skala am Funkgerät.  brdm() → { body, steer } wie in fitout.js; die Zeiger liegen in DIALS (dash.js) */
import * as THREE from 'three';
import { mat, slab } from './fitout.js';
import { put, label, text } from './fitout-truck.js';
import { screen } from './fitout-screens.js';
export function brdm() {
  const body = new THREE.Group(), steer = new THREE.Group(), steel = mat({ color: 0x8f9290, metalness: 0.8, roughness: 0.45 });
  const at = (x, y, z, nx, ny, nz) => { const D = new THREE.Group(); D.position.set(x, y, z); D.lookAt(x + nx, y + ny, z + nz); body.add(D); return D; }, tafel = (x, y) => at(x, y, 2.153 + (y - 1.345) * 0.446, 0, 0.407, -0.913);   // Ebene der Uhrentafel
  const sign = (D, w, h, paint, bg = '#17191a') => { put(D, slab(w + 0.006, h + 0.006, 0.0015, 0.002, 0.0006), steel, 0, 0, 0.0005); label(D, w, h, (x, W, H) => { x.fillStyle = bg; x.fillRect(0, 0, W, H); paint(x, W, H); }, 0, 0, 0.0035, 1024, { transparent: false }); };
  label(tafel(-0.0075, 1.4), 0.282, 0.011, (x, w, h) => ['HEAD', 'SPOT', 'FAN', 'PUMP', 'WINCH', 'HORN'].forEach((t, i) => text(x, t, w * (1 / 12 + i / 6), h / 2, h * 0.9, '#15170f', 800)), 0, 0, 0.002);
  // Warnfeld: im Rennen Schaden je Seite und Waffen (media.js, k: 'lamps'), sonst alle Leuchten aus
  put(tafel(-0.318, 1.505), slab(0.146, 0.126, 0.004, 0.004, 0.001), steel, 0, 0, 0.001);
  screen(body, [-0.318, 1.505 + 0.0016, 2.153 + 0.16 * 0.446 - 0.0037], [0, 0.407, -0.913], 0.138, 0.118, (x, w, h) => { x.fillStyle = '#17191a'; x.fillRect(0, 0, w, h); ['FRONT', 'REAR', 'LEFT', 'RIGHT', 'WHEELS', 'HULL'].forEach((t, i) => { const X = w * (0.18 + 0.32 * (i % 3)), Y = h * (0.15 + 0.28 * (i / 3 | 0)); x.beginPath(); x.arc(X, Y, h * 0.075, 0, 7); x.fillStyle = '#3a2a22'; x.fill(); x.lineWidth = 14; x.strokeStyle = '#9b9d98'; x.stroke(); text(x, t, X, Y + h * 0.135, h * 0.075, '#dcdacb'); }); text(x, 'ARMED', w / 2, h * 0.81, h * 0.13, '#8d8f88'); }, { live: { k: 'lamps' } });
  sign(tafel(-0.49, 1.51), 0.15, 0.085, (x, w, h) => { text(x, 'ALL-WHEEL DRIVE', w / 2, h * 0.17, h * 0.13, '#e9e7da'); x.fillStyle = '#e9e7da'; x.fillRect(w * 0.06, h * 0.28, w * 0.88, 3); ['1    23 km/h', '2    37 km/h', '3    54 km/h', '4    96 km/h'].forEach((t, i) => text(x, t, w / 2, h * (0.4 + i * 0.16), h * 0.125, i === 3 ? '#f0a53a' : '#cfcdc0', 600)); });
  label(at(-0.42, 1.262, 2.0945, 0, 0, -1), 0.17, 0.05, (x, w, h) => { x.fillStyle = '#10150f'; x.fillRect(0, 0, w, h); x.fillStyle = '#d9c78a'; for (let i = 0; i <= 30; i++) x.fillRect(w * (0.05 + i * 0.03), h * 0.42, 4, h * (i % 5 ? 0.12 : 0.24)); ['20', '25', '30', '35', '40', '45', '50'].forEach((t, i) => text(x, t, w * (0.05 + i * 0.15), h * 0.24, h * 0.22, '#d9c78a')); text(x, 'MHz', w * 0.5, h * 0.84, h * 0.18, '#b7a672'); x.fillStyle = '#e2401c'; x.fillRect(w * 0.37, h * 0.08, 6, h * 0.65); }, 0, 0, 0.001, 1024, { transparent: false });
  label(at(-0.2, 1.374, 3.142, 0, -0.25, 0.97), 0.62, 0.1, (x, w, h) => { x.fillStyle = '#26282a'; x.fillRect(w * 0.02, h * 0.2, w * 0.13, h * 0.2); x.fillStyle = '#8c2f22'; x.fillRect(w * 0.02, h * 0.4, w * 0.13, h * 0.2); x.fillStyle = '#c29a35'; x.fillRect(w * 0.02, h * 0.6, w * 0.13, h * 0.2); text(x, 'UEZ 7391', w * 0.58, h * 0.52, h * 0.82, '#d9d6c8', 700); }, 0, 0, 0.004);   // Kennzeichen auf dem Bug
  return { body, steer };
}
