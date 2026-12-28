/* Race – was die Fahrerin oder der Fahrer im Cockpit sieht: Instrumente (Leinwand als Textur) und Rückspiegel.
 *   createDash(kind, spec) → { group, draw(car, dt), free }     Ebenen in Autoachsen, knapp vor den Zifferblättern des Modells
 *   createMirrors(R, scene) → { tex, render(model, car, cam), free }   ein Bild nach hinten, drei Ausschnitte (MIRUV) */
import * as THREE from 'three';
import { auxDials } from './dash-aux.js';
const TAU = Math.PI * 2, plane = (w, h, x, y, z, ny, nz, tex, u0 = 0, u1 = 1, round) => { const g = round ? new THREE.CircleGeometry(w / 2, 32) : new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u0 + (u1 - u0) * u.getX(i)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, color: 0xb8b8b8, fog: false })); m.position.set(x, y, z); m.lookAt(x, y + ny, z + nz); return m; };

/* Rundinstrumente je Auto: Skalen und Lage vor den Zifferblättern des Modells. at = Mitte, n = Blickrichtung des Blatts, r = Radius (Meter);
 * v = Tacho bis …, Teilung groß/klein; t = Drehzahl bis …/1000, roter Bereich ab; digit = Tempo und Gang als Zahl im Drehzahlmesser; aux = kleine Anzeigen (dash-aux.js) */
const DIALS = {
  ural: { needle: '#e8e4d4', v: { max: 180, big: 40, small: 10, at: [0.5505, 2.037, 1.552], n: [0, 0.5, -0.87], r: 0.056 }, t: { max: 3, red: 2.2, at: [0.3945, 2.055, 1.57], n: [0, 0.5, -0.87], r: 0.029 },
    aux: { at: [0.356, 2.0247, 1.553], n: [0, 0.5, -0.866], list: [{ k: 'gauge', f: 'oil', name: 'OIL', unit: 'bar', marks: ['0', '4', '8'], red: [0, 0.14], x: 0.0395, y: 0.0347, z: 0, r: 0.029 }, { k: 'gauge', f: 'water', name: 'WATER', unit: '°C', marks: ['40', '80', '120'], red: [0.82, 1], x: -0.0385, y: -0.0348, z: 0, r: 0.029 }, { k: 'gauge', f: 'fuel', name: 'FUEL', marks: ['0', '½', '1'], red: [0, 0.1], x: 0.0395, y: -0.0348, z: 0, r: 0.029 }] } },
  ct680: { needle: '#ff5a2a', digit: true, v: { max: 180, big: 60, small: 20, at: [0.598, 2.163, 1.834], n: [0, 0.33, -0.94], r: 0.023 }, t: { max: 3, red: 2.2, at: [0.4805, 2.1345, 1.828], n: [0, 0.33, -0.94], r: 0.069 } },
  naftal: { needle: '#ff5a2a', v: { max: 180, big: 20, small: 10, at: [0.834, 2.1764, 2.753], n: [0, 0.357, -0.934], r: 0.051 }, t: { max: 3, red: 2.3, at: [0.61, 2.1764, 2.753], n: [0, 0.357, -0.934], r: 0.051 },
    aux: { at: [0.722, 2.1735, 2.7622], n: [0, 0.357, -0.934], list: [{ k: 'lcd', x: 0, y: 0.031, z: 0.0065, w: 0.098, h: 0.049 }, { k: 'gauge', f: 'fuel', name: 'FUEL', marks: ['0', '½', '1'], red: [0, 0.1], x: -0.036, y: -0.0345, z: 0.0085, r: 0.0165 }, { k: 'gauge', f: 'water', name: 'TEMP', unit: '°C', marks: ['40', '80', '120'], red: [0.82, 1], x: 0, y: -0.0345, z: 0.0085, r: 0.0165 }, { k: 'gauge', f: 'air', name: 'AIR', unit: 'bar', marks: ['0', '6', '12'], red: [0, 0.42], x: 0.036, y: -0.0345, z: 0.0085, r: 0.0165 }] } },
  t1: { needle: '#f4efe0', v: { max: 180, big: 20, small: 10, at: [0.375, 1.1868, 1.7776], n: [0, 0.3, -0.95], r: 0.062 }, t: { max: 7, red: 5.6, at: [0.2, 1.2326, 1.7647], n: [0, 0.3, -0.95], r: 0.041 } },
  t2: { needle: '#f4f4f4', v: { max: 180, big: 20, small: 10, at: [0.375, 1.1904, 1.8667], n: [0, 0.22, -0.97], r: 0.055 }, t: { max: 7, red: 5.6, at: [0.235, 1.1904, 1.8658], n: [0, 0.22, -0.97], r: 0.055 } },
  t3: { needle: '#ff7a1e', v: { max: 200, big: 20, small: 10, at: [0.507, 1.1824, 1.7501], n: [0, 0.18, -0.98], r: 0.062 }, t: { max: 7, red: 5.8, at: [0.333, 1.1824, 1.7534], n: [0, 0.18, -0.98], r: 0.062 } },
  sprinter: { needle: '#ff5a2a', digit: true, v: { max: 220, big: 20, small: 10, at: [0.602, 1.5129, 1.5981], n: [0, 0.44, -0.9], r: 0.06 }, t: { max: 6, red: 4.6, at: [0.438, 1.5129, 1.5981], n: [0, 0.44, -0.9], r: 0.06 } },
  fhr: { needle: '#ff7a1e', digit: true, v: { max: 180, big: 40, small: 20, at: [0.712, 1.6155, 2.108], n: [0, 0.4, -0.92], r: 0.031 }, t: { max: 3, red: 2.4, at: [0.585, 1.6475, 2.12], n: [0, 0.4, -0.92], r: 0.066 },
    aux: { at: [0.5905, 1.634, 2.1417], n: [0, 0.394, -0.919], list: [{ k: 'gauge', f: 'oil', name: 'OIL', unit: 'bar', marks: ['0', '4', '8'], red: [0, 0.14], x: 0.124, y: -0.0303, z: 0.0246, r: 0.031 }, { k: 'leds', x: 0.0055, y: 0.1015, z: 0.0262, w: 0.148, h: 0.013 }] },
    aux2: { at: [0.326, 1.606, 2.142], n: [0.24, 0.394, -0.887], list: [{ k: 'gauge', f: 'air', name: 'AIR', unit: 'bar', marks: ['0', '6', '12'], red: [0, 0.42], x: -0.0475, y: 0.024, z: 0.0105, r: 0.0245 }] } },
  m3: { needle: '#ff4a2e', v: { max: 260, big: 40, small: 10, at: [0.389, 0.8685, 0.5685], n: [0, 0.57, -0.82], r: 0.044 }, t: { max: 8, red: 7.1, at: [0.281, 0.8685, 0.5685], n: [0, 0.57, -0.82], r: 0.044 } },
  e190: { needle: '#ff7a1e', v: { max: 260, big: 40, small: 10, at: [0.342, 0.855, 0.6], n: [-0.02, 0.28, -0.96], r: 0.053 }, t: { max: 9, red: 7.6, at: [0.235, 0.863, 0.601], n: [-0.02, 0.28, -0.96], r: 0.043 } },
  b2002: { needle: '#f4f4f4', v: { max: 240, big: 40, small: 10, at: [0.288, 0.813, 0.6425], n: [0, 0.53, -0.85], r: 0.037 }, t: { max: 8, red: 6.4, at: [0.19, 0.813, 0.6425], n: [0, 0.53, -0.85], r: 0.037 } },
  stang: { needle: '#f3efe2', v: { max: 240, big: 40, small: 20, at: [0.292, 0.9309, 0.2195], n: [0, -0.199, -0.98], r: 0.046 }, t: { max: 7, red: 5.7, at: [0.488, 0.9309, 0.2195], n: [0, -0.199, -0.98], r: 0.046 } },
  e92: { needle: '#ff4a2a', digit: true, v: { max: 330, big: 30, small: 10, at: [0.4345, 0.8385, 0.5125], n: [0, 0.262, -0.965], r: 0.0475 }, t: { max: 9, red: 8.3, at: [0.2875, 0.8385, 0.5125], n: [0, 0.262, -0.965], r: 0.0475 } },
  vette: { needle: '#ff5a2a', v: { max: 300, big: 50, small: 10, at: [0.375, 0.7552, 0.0658], n: [0, 0.17, -0.985], r: 0.0535 }, t: { max: 8, red: 6.5, at: [0.229, 0.7552, 0.0658], n: [0, 0.17, -0.985], r: 0.0535 } },
  mach1: { needle: '#ff4a2e', v: { max: 220, big: 40, small: 10, at: [0.466, 0.839, 0.487], n: [0, 0.27, -0.96], r: 0.05 }, t: { max: 8, red: 5.8, at: [0.301, 0.84, 0.488], n: [0, 0.27, -0.96], r: 0.05 } },
  c911: { needle: '#ff2d1c', digit: true, v: { max: 330, big: 50, small: 10, at: [0.4215, 0.805, 0.468], n: [0, 0.31, -0.95], r: 0.036 }, t: { max: 9, red: 7.5, at: [0.333, 0.825, 0.464], n: [0, 0.25, -0.97], r: 0.05 } },
  m2: { needle: '#ff3a24', digit: true, v: { max: 300, big: 50, small: 10, at: [0.4165, 0.932, 0.471], n: [0, 0.27, -0.96], r: 0.049 }, t: { max: 8, red: 7.2, at: [0.29, 0.932, 0.471], n: [0, 0.27, -0.96], r: 0.049 } },
  p918: { needle: '#8df03c', over: true, digits: [-12, 42, -12, 68], v: { max: 350, big: 50, small: 10, a: [135, 270], from: 62, at: [0.4567, 0.7455, 0.6993], n: [-0.11, 0.27, -0.96], r: 0.043 }, t: { max: 10, red: 9.1, a: [155, 230], from: 16, at: [0.3349, 0.7685, 0.7396], n: [0, 0.28, -0.96], r: 0.06 } }
};
// digitales Kombiinstrument: Breite, Höhe, Mitte x y z, Blickrichtung y z
const PANEL = {
  sf90: [0.27, 0.135, 0.343, 0.77, 0.772, 0.24, -0.97],
  f849: [0.24, 0.12, 0.3315, 0.784, 0.756, 0.17, -0.985]
};
// Zifferblätter des Modells bleiben sichtbar: nur Zeiger und Zahlen; a = [Winkel der Null, Bogen] in Grad, from = Beginn des Zeigers, digits = [x, y Tempo, x, y Gang] in 1/128 Radius
function over(x, K) {
  const F = '"DM Sans", Arial, sans-serif', hand = (cx, d, v) => { x.save(); x.translate(cx, 128); x.rotate((d.a[0] + d.a[1] * Math.min(d.max, v) / d.max) * Math.PI / 180); x.fillStyle = K.needle; x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 5; x.beginPath(); x.moveTo(d.from, -4.5); x.lineTo(112, -1.8); x.lineTo(112, 1.8); x.lineTo(d.from, 4.5); x.fill(); x.restore(); };
  return (car) => { x.clearRect(0, 0, 512, 256); hand(128, K.v, Math.abs(car.fwd) * 3.6); const [a, b, c, d] = K.digits; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; x.font = '700 32px ' + F; x.fillText(String(Math.round(Math.abs(car.fwd) * 3.6)), 384 + a, 128 + b); x.fillStyle = K.needle; x.font = '700 24px ' + F; x.fillText(car.held ? 'N' : car.gear < 0 ? 'R' : String(Math.max(1, car.gear)), 384 + c, 128 + d); hand(384, K.t, car.dmg.wreck ? 0 : car.rpm / 1000); };
}
function dial(x, cx, r, max, step, minor, lab, sub, red) {
  x.fillStyle = '#08090b'; x.beginPath(); x.arc(cx, 128, 128, 0, TAU); x.fill(); x.strokeStyle = '#3a3c40'; x.lineWidth = 3; x.beginPath(); x.arc(cx, 128, 124, 0, TAU); x.stroke();
  const at = (v) => (135 + 270 * v / max) * Math.PI / 180; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 25px "DM Sans", Arial, sans-serif';
  if (red) { x.strokeStyle = '#d2241c'; x.lineWidth = 9; x.beginPath(); x.arc(cx, 128, 114, at(red), at(max)); x.stroke(); }
  for (let v = 0; v <= max + 1e-6; v += minor) { const a = at(v), big = Math.abs(v / step - Math.round(v / step)) < 1e-6; x.strokeStyle = '#f2f2f2'; x.lineWidth = big ? 5 : 2.5; x.beginPath(); x.moveTo(cx + Math.cos(a) * 119, 128 + Math.sin(a) * 119); x.lineTo(cx + Math.cos(a) * (big ? 101 : 108), 128 + Math.sin(a) * (big ? 101 : 108)); x.stroke(); if (big) { x.fillStyle = '#f2f2f2'; x.fillText(String(lab(v)), cx + Math.cos(a) * 80, 128 + Math.sin(a) * 80); } }
  x.font = '600 17px "DM Sans", Arial, sans-serif'; x.fillStyle = '#c8c8cc'; sub.split('\n').forEach((s, i, a) => x.fillText(s, cx, 178 + (i - (a.length - 1) / 2) * 19)); return at;
}
export function createDash(kind, spec) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const group = new THREE.Group(); let t = 0, last = ''; const more = [];
  let paint;
  const K = DIALS[kind];
  if (K) {
    const bg = document.createElement('canvas'); bg.width = 512; bg.height = 256; const b = bg.getContext('2d'), a1 = dial(b, 128, 0, K.v.max, K.v.big, K.v.small, (v) => v, 'km/h'), a2 = dial(b, 384, 0, K.t.max, 1, 0.5, (v) => v, K.digit ? '' : 'rpm\nx1000', K.t.red);
    const needle = (cx, a) => { x.save(); x.translate(cx, 128); x.rotate(a); x.fillStyle = K.needle; x.beginPath(); x.moveTo(-24, -4.5); x.lineTo(104, -1.6); x.lineTo(104, 1.6); x.lineTo(-24, 4.5); x.fill(); x.restore(); x.fillStyle = '#1a1b1e'; x.beginPath(); x.arc(cx, 128, 13, 0, TAU); x.fill(); };
    paint = (car) => { x.drawImage(bg, 0, 0); needle(128, a1(Math.min(K.v.max, Math.abs(car.fwd) * 3.6)));
      if (K.digit) { x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; x.font = '700 40px "DM Sans", Arial, sans-serif'; x.fillText(String(Math.round(Math.abs(car.fwd) * 3.6)), 384, 188); x.font = '700 26px "DM Sans", Arial, sans-serif'; x.fillStyle = '#ffc428'; x.fillText(car.held ? 'N' : car.gear < 0 ? 'R' : String(Math.max(1, car.gear)), 384, 222); }
      needle(384, a2(Math.min(K.t.max, car.dmg.wreck ? 0 : car.rpm / 1000))); };
    [K.v, K.t].forEach((d, i) => {
      const m = plane(d.r * 2, 0, ...d.at, d.n[1], d.n[2], tex, i / 2, (i + 1) / 2, true); group.add(m);
      if (K.over) { m.lookAt(d.at[0] + d.n[0], d.at[1] + d.n[1], d.at[2] + d.n[2]); m.material.transparent = true; m.material.depthWrite = false; m.material.color.setScalar(1); m.renderOrder = 1; }
    });
    if (K.over) paint = over(x, K);
    for (const a of [K.aux, K.aux2]) if (a) { const d = auxDials(a, spec, K.needle), f = paint; group.add(d.group); more.push(d); paint = (car) => { f(car); d.draw(car, 1 / 40); }; }
  } else {
    // digitales Kombiinstrument: fester Grund einmal gezeichnet, darüber Zeiger, Zahlen und Anzeigen
    c.width = 1024; c.height = 512; const F = '"DM Sans", Arial, sans-serif', CX = 512, CY = 262, RR = 214, A0 = Math.PI * 0.75, A1 = Math.PI * 2.25, MAX = 9, ang = (k) => A0 + (A1 - A0) * k / MAX, red = spec.rpm[1] / 1000;
    const bg = document.createElement('canvas'); bg.width = 1024; bg.height = 512; const b = bg.getContext('2d'), txt = (g, t, px, py, size, col, w = 600, al = 'center') => { g.font = w + ' ' + size + 'px ' + F; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, px, py); };
    b.fillStyle = '#030406'; b.fillRect(0, 0, 1024, 512); let gr = b.createRadialGradient(CX, CY, 40, CX, CY, RR + 34); gr.addColorStop(0, '#15181e'); gr.addColorStop(0.7, '#090b0f'); gr.addColorStop(0.93, '#1b1e25'); gr.addColorStop(0.96, '#6d737e'); gr.addColorStop(0.985, '#2a2d34'); gr.addColorStop(1, '#030406'); b.fillStyle = gr; b.beginPath(); b.arc(CX, CY, RR + 34, 0, TAU); b.fill();
    b.strokeStyle = '#c3121a'; b.lineWidth = 13; b.beginPath(); b.arc(CX, CY, RR + 5, ang(red), A1); b.stroke();
    for (let n = 0; n <= MAX * 10; n++) { const a = ang(n / 10), big = n % 10 === 0, mid = n % 5 === 0, l = big ? 32 : mid ? 21 : 11; b.strokeStyle = n / 10 >= red ? '#ff5b50' : big ? '#ffffff' : '#9aa1ad'; b.lineWidth = big ? 6 : mid ? 4 : 2; b.beginPath(); b.moveTo(CX + Math.cos(a) * (RR + 10), CY + Math.sin(a) * (RR + 10)); b.lineTo(CX + Math.cos(a) * (RR + 10 - l), CY + Math.sin(a) * (RR + 10 - l)); b.stroke(); if (big) txt(b, String(n / 10), CX + Math.cos(a) * (RR - 48), CY + Math.sin(a) * (RR - 48), 44, n / 10 >= red ? '#ff6a5e' : '#f3f4f6', 700); }
    txt(b, 'rpm x1000', CX, CY + 182, 20, '#a4abb7'); b.fillStyle = '#0a0c10'; b.beginPath(); b.arc(CX, CY, 122, 0, TAU); b.fill(); b.strokeStyle = '#3b404a'; b.lineWidth = 3; b.stroke();
    b.strokeStyle = '#22262e'; b.lineWidth = 2; for (const lx of [30, 790]) for (const ly of [190, 330]) { b.beginPath(); b.moveTo(lx, ly); b.lineTo(lx + 204, ly); b.stroke(); }
    txt(b, 'BOOST', 34, 222, 19, '#8b929e', 600, 'left'); txt(b, 'BRAKE', 34, 280, 19, '#8b929e', 600, 'left'); txt(b, 'CAR', 794, 128, 19, '#8b929e', 600, 'left'); txt(b, 'GRIP', 794, 222, 19, '#8b929e', 600, 'left');
    paint = (car) => {
      x.drawImage(bg, 0, 0); const w = car.dmg.wreck, r = w ? 0 : Math.min(MAX, car.rpm / 1000), a = ang(r), d = Math.round(car.dmg.total * 100);
      const sw = x.createConicGradient ? x.createConicGradient(A0, CX, CY) : null; if (sw) { sw.addColorStop(0, 'rgba(255,196,40,0)'); sw.addColorStop(Math.max(0.001, (a - A0) / TAU), r >= red - 0.4 ? 'rgba(255,60,40,.5)' : 'rgba(255,196,40,.34)'); sw.addColorStop(Math.min(1, (a - A0) / TAU + 0.001), 'rgba(0,0,0,0)'); x.fillStyle = sw; x.beginPath(); x.arc(CX, CY, RR + 8, A0, a); x.arc(CX, CY, 126, a, A0, true); x.fill(); }
      x.save(); x.translate(CX, CY); x.rotate(a); x.shadowColor = '#ff2a1a'; x.shadowBlur = 14; x.fillStyle = '#ff3b28'; x.beginPath(); x.moveTo(122, -7); x.lineTo(RR + 4, -2); x.lineTo(RR + 4, 2); x.lineTo(122, 7); x.fill(); x.restore();
      txt(x, car.held ? 'N' : car.gear < 0 ? 'R' : String(Math.max(1, car.gear)), CX, CY - 32, 124, r >= red - 0.4 ? '#ff5b46' : '#ffffff', 700); 
      txt(x, String(Math.round(Math.abs(car.fwd) * 3.6)), CX, CY + 52, 66, '#ffffff', 700); txt(x, 'km/h', CX, CY + 94, 20, '#a4abb7');
      for (const [y, v, col] of [[250, car.gas || 0, '#ffc428'], [308, car.brake || 0, '#ff3b28']]) { x.fillStyle = '#1b1f27'; x.fillRect(34, y - 6, 196, 10); x.fillStyle = col; x.fillRect(34, y - 6, 196 * Math.min(1, v), 10); }
      txt(x, d ? d + ' % damage' : 'OK', 794, 160, d ? 32 : 40, d > 60 ? '#ff5a48' : d > 25 ? '#ffc428' : '#6fe08a', 700, 'left'); const tc = car.tc < 0.8 && car.gas > 0.2, ab = car.abs < 0.8 && car.brake > 0.2; txt(x, 'TC', 794, 262, 36, tc ? '#ffc428' : '#3b404a', 700, 'left'); txt(x, 'ABS', 868, 262, 36, ab ? '#ffc428' : '#3b404a', 700, 'left');
    };
    group.add(plane(...(PANEL[kind] || PANEL.sf90), tex)); group.children[0].material.color.setScalar(1.9);   // Bildschirm leuchtet selbst
  }
  return { group, draw(car, dt) { if ((t -= dt) > 0) return; t = 1 / 40; const k = Math.round(car.rpm / 25) + '|' + Math.round(car.fwd * 7) + '|' + car.gear + car.held + car.dmg.total + Math.round(car.gas * 9) + Math.round(car.brake * 9) + (car.tc < 0.8) + (car.abs < 0.8); if (k === last) return; last = k; paint(car); tex.needsUpdate = true; }, free() { tex.dispose(); more.forEach((d) => d.free()); group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); } };
}

// Ausschnitt je Spiegel: [u links, u rechts, v unten, v oben] im gespiegelten Bild nach hinten
export const MIRUV = { mirL: [0, 0.4, 0.06, 0.98], mirC: [0.29, 0.71, 0.26, 0.8], mirR: [0.6, 1, 0.06, 0.98], mirW: [0, 0.3, 0, 1], mirX: [0.7, 1, 0, 1] };   // W, X = kleine Weitwinkelspiegel unten
export function createMirrors(R, scene, px = 1024) {
  const rt = new THREE.WebGLRenderTarget(px, px / 4, { type: THREE.HalfFloatType, samples: px > 800 ? 2 : 0 }), cam = new THREE.PerspectiveCamera(33.2, 4, 0.25, 5000), a = new THREE.Vector3(), b = new THREE.Vector3(); let odd = 0;
  return { tex: rt.texture, bytes: px * px / 4 * 8 * 2,
    render(model) {
      if ((odd ^= 1)) return; const q = model.root.quaternion, x = model.tpl.box; a.set(0, x.y0 + (x.y1 - x.y0) * 0.78, x.z0 + 0.55).applyQuaternion(q).add(model.root.position); b.set(0, -0.04, -1).applyQuaternion(q).multiplyScalar(20).add(a); cam.position.copy(a); cam.up.set(0, 1, 0).applyQuaternion(q); cam.lookAt(b); cam.updateMatrixWorld();
      const s = R.shadowMap.autoUpdate, t = R.getRenderTarget(); model.root.visible = false; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.clear(); R.render(scene, cam); R.setRenderTarget(t); R.shadowMap.autoUpdate = s; model.root.visible = true;
    }, free: () => rt.dispose() };
}
