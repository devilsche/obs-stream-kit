/* Race – Bildschirme für BMW M3 Touring (gebogenes Display) und Lamborghini Revuelto (Mitte, Beifahrer); die Modelle bringen nur schwarze Flächen mit.
 *   g81(), revuelto() → { body, steer } wie in fitout.js; das Kombiinstrument selbst steht in dash.js (PANEL) */
import * as THREE from 'three';
import { screen, map, txt, NIGHT } from './fitout-screens.js';
const done = (body) => ({ body, steer: new THREE.Group() }), bar = (x, X, Y, w, h, v, c) => { x.fillStyle = '#232830'; x.fillRect(X, Y, w, h); x.fillStyle = c; x.fillRect(X, Y, w * v, h); };
// Auto von oben als Umriss mit vier Rädern
const plan = (x, X, Y, s, c) => { x.lineWidth = 5; x.strokeStyle = '#8d96a3'; x.beginPath(); x.roundRect(X - 0.21 * s, Y - 0.5 * s, 0.42 * s, s, 0.14 * s); x.stroke(); x.beginPath(); x.roundRect(X - 0.15 * s, Y - 0.16 * s, 0.3 * s, 0.4 * s, 0.07 * s); x.stroke(); x.fillStyle = c; for (const a of [-1, 1]) for (const b of [-0.3, 0.3]) { x.beginPath(); x.roundRect(X + a * 0.24 * s - 0.035 * s, Y + b * s - 0.08 * s, 0.07 * s, 0.16 * s, 6); x.fill(); } };
export function g81() {
  const body = new THREE.Group(), n = [0, 0.31, -0.95];
  // dunkler Grund hinter dem Kombiinstrument deckt die gedruckte Anzeige des Modells ab, daneben Uhrzeit und Reichweite
  screen(body, [0.372, 0.925, 0.503], n, 0.284, 0.1, (x, w, h) => {
    x.fillStyle = '#040507'; x.fillRect(0, 0, w, h); x.fillStyle = '#1a6fd0'; x.fillRect(18, h - 14, w * 0.09, 5); x.fillStyle = '#d02a24'; x.fillRect(w - 18 - w * 0.09, h - 14, w * 0.09, 5);
    txt(x, 'M', w * 0.065, 70, 60, '#ffffff', 700, 'center'); txt(x, '14:32', w * 0.065, 150, 30, '#c9d0d9', 600, 'center'); txt(x, '21 °C', w * 0.065, 200, 26, '#8f98a5', 600, 'center'); txt(x, 'xDrive', w * 0.935, 70, 28, '#c9d0d9', 700, 'center'); txt(x, 'Sport', w * 0.935, 112, 26, '#ff7a2a', 700, 'center'); txt(x, '412 km', w * 0.935, 200, 26, '#8f98a5', 600, 'center');
  });
  screen(body, [0.003, 0.9285, 0.4325], [0.13, 0.37, -0.92], 0.258, 0.104, (x, w, h) => {
    map(x, 0, 0, w * 0.56, h, { ...NIGHT, way: '#39a0ff' }, 29); x.fillStyle = '#080a0e'; x.fillRect(w * 0.56, 0, w * 0.44, h); x.fillStyle = 'rgba(8,10,14,.88)'; x.fillRect(0, 0, w, 46); [['#58b5ff', 0], ['#1a3f9c', 1], ['#d02a24', 2]].forEach(([c, i]) => { x.fillStyle = c; x.fillRect(i * w / 3, 46, w / 3, 4); });
    txt(x, 'Navigation', 24, 24, 26, '#e9ecf0'); txt(x, '14:32', w * 0.54, 24, 26, '#e9ecf0', 600, 'right'); txt(x, 'M Mode  Track', w * 0.59, 24, 26, '#e9ecf0', 700); plan(x, w * 0.65, h * 0.56, h * 0.66, '#39a0ff');
    [['Tyre', '2.4 bar'], ['Oil', '104 °C'], ['Boost', '1.7 bar'], ['Torque', '650 Nm']].forEach(([a, v], i) => { const y = 92 + i * 80; txt(x, a, w * 0.755, y, 24, '#9aa3b0'); txt(x, v, w - 22, y, 26, '#ffffff', 700, 'right'); bar(x, w * 0.755, y + 22, w * 0.245 - 22, 7, [0.6, 0.55, 0.8, 0.9][i], i === 1 ? '#ff7a2a' : '#39a0ff'); });
  });
  return done(body);
}
export function revuelto() {
  const body = new THREE.Group(), G = '#ffb400';
  screen(body, [0, 0.6425, 0.6015], [0, 0.72, -0.7], 0.119, 0.177, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#14161b'); g.addColorStop(1, '#060709'); x.fillStyle = g; x.fillRect(0, 0, w, h); map(x, 0, 74, w, h * 0.36, { ...NIGHT, way: G }, 53); txt(x, 'Corsa', 30, 38, 36, G, 700); txt(x, '14:32', w - 30, 38, 34, '#e9ecf0', 600, 'right');
    const Y = 74 + h * 0.36; x.fillStyle = G; x.fillRect(0, Y, w, 4); plan(x, w * 0.27, Y + 190, 290, G); [['V12', '825 hp', 0.86], ['Front axle', '2 x 150 hp', 0.64], ['Battery', '78 %', 0.78]].forEach(([a, v, k], i) => { const y = Y + 62 + i * 104; txt(x, a, w * 0.52, y, 28, '#a3abb6'); txt(x, v, w * 0.52, y + 34, 31, '#fff', 700); bar(x, w * 0.52, y + 56, w * 0.42, 8, k, G); });
    // sechseckige Tasten
    ['Media', 'Phone', 'Car', 'Climate'].forEach((t, i) => { const X = w * (0.14 + i * 0.24), y = h - 92, r = 62; x.fillStyle = '#1d2027'; x.beginPath(); for (let k = 0; k < 6; k++) x.lineTo(X + Math.cos(k * Math.PI / 3) * r, y + Math.sin(k * Math.PI / 3) * r); x.closePath(); x.fill(); x.strokeStyle = i === 2 ? G : '#454b56'; x.lineWidth = 4; x.stroke(); txt(x, t, X, y, 23, '#dfe3e8', 600, 'center'); });
  });
  screen(body, [-0.3745, 0.6715, 0.7665], [-0.08, 0.34, -0.94], 0.224, 0.055, (x, w, h) => {
    x.fillStyle = '#07080b'; x.fillRect(0, 0, w, h); txt(x, 'Revuelto', 30, 46, 40, '#ffffff', 700); x.fillStyle = G; x.fillRect(30, 78, 150, 5); [['Speed', '312', 'km/h'], ['Lateral', '1.4', 'g'], ['Lap', '1:27.6', '']].forEach(([a, v, u], i) => { const X = w * (0.3 + i * 0.235); txt(x, a, X, 54, 28, '#9aa3b0'); txt(x, v, X, 122, 60, '#ffffff', 700); if (u) txt(x, u, X + 118, 134, 26, '#9aa3b0'); }); txt(x, 'Sector 2  -0.31', 30, 190, 30, '#8df03c', 700); bar(x, w * 0.3, 196, w * 0.66, 10, 0.62, G);
  });
  return done(body);
}
