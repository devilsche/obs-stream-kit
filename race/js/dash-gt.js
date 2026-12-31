/* Race – digitale Kombiinstrumente der Supersportwagen, jedes mit eigener Bildsprache:
 *   sf90 gelber runder Drehzahlmesser · f849 Drehzahlband über die ganze Breite · revuelto Sechseck · one1 schlanker Bogen mit
 *   großem Tempo · g81 zwei Winkel, links Tempo, rechts Drehzahl. Dazu das Beifahrerdisplay des Revuelto mit echten Werten.
 *   gtPanel(kind, spec, x) → paint(car);  sidePanel(kind) → { group, draw(car), free } oder null
 *   car.lapT = laufende Runde, car.best, car.last in Sekunden (race.js); ohne Rennen stehen Striche */
import * as THREE from 'three';
import { RACE } from './dash-race.js';   // Rennwagen
const TAU = Math.PI * 2, F = '"DM Sans", Arial, sans-serif', DIM = '#8b929e', OFF = '#3b404a', W = 1024, H = 512;
const txt = (g, t, x, y, size, col = '#ffffff', w = 700, al = 'center') => { g.font = w + ' ' + size + 'px ' + F; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, x, y); };
const time = (s) => (s > 0 ? Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0') : '-:--.-'), kmh = (c) => String(Math.round(Math.abs(c.fwd) * 3.6)), gear = (c) => (c.held ? 'N' : c.gear < 0 ? 'R' : String(Math.max(1, c.gear))), rev = (c) => (c.dmg.wreck ? 0 : c.rpm / 1000);
const hurt = (c) => { const d = Math.round(c.dmg.total * 100); return [d ? d + ' %' : 'OK', d > 60 ? '#ff5a48' : d > 25 ? '#ffc428' : '#6fe08a']; }, tcs = (c) => c.tc < 0.8 && c.gas > 0.2, abs = (c) => c.abs < 0.8 && c.brake > 0.2;
const bar = (x, X, Y, w, h, v, col) => { x.fillStyle = '#1b1f27'; x.fillRect(X, Y, w, h); x.fillStyle = col; x.fillRect(X, Y, w * Math.max(0, Math.min(1, v)), h); };
// Skala entlang eines Linienzugs: at(0..1) → Punkt und Normale nach außen (links der Laufrichtung)
function track(P) {
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const all = L[L.length - 1];
  const at = (t) => { const s = Math.max(0, Math.min(1, t)) * all; let i = 1; while (i < P.length - 1 && L[i] < s) i++; const k = (s - L[i - 1]) / (L[i] - L[i - 1]), dx = (P[i][0] - P[i - 1][0]) / (L[i] - L[i - 1]), dy = (P[i][1] - P[i - 1][1]) / (L[i] - L[i - 1]); return [P[i - 1][0] + dx * k * (L[i] - L[i - 1]), P[i - 1][1] + dy * k * (L[i] - L[i - 1]), dy, -dx]; };
  // n Felder; bis v gefüllt; a, b = Abstand der Innen- und Außenkante von der Linie
  const fill = (x, n, v, a, b, col, gap = 0.25) => { for (let i = 0; i < n; i++) { const c = col((i + 0.5) / n, (i + 0.5) / n <= v); if (!c) continue; const p = at(i / n), q = at((i + 1 - gap) / n); x.fillStyle = c; x.beginPath(); x.moveTo(p[0] + p[2] * a, p[1] + p[3] * a); x.lineTo(p[0] + p[2] * b, p[1] + p[3] * b); x.lineTo(q[0] + q[2] * b, q[1] + q[3] * b); x.lineTo(q[0] + q[2] * a, q[1] + q[3] * a); x.fill(); } };
  return { at, fill, mark: (x, t, d, s, size, col) => { const p = at(t); txt(x, s, p[0] + p[2] * d, p[1] + p[3] * d, size, col); } };
}
const arc = (cx, cy, r, a0, a1, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const hex = (x, cx, cy, r, k = 1) => { x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(cx + Math.cos(i * Math.PI / 3) * r * k, cy + Math.sin(i * Math.PI / 3) * r); x.closePath(); };

const MAKE = {
  sf90(b, max, red) {   // gelbes Zifferblatt, schwarze Zahlen, roter Zeiger
    const cx = 512, cy = 262, R = 226, a = (v) => (135 + 270 * v / max) * Math.PI / 180; b.fillStyle = '#25282f'; b.beginPath(); b.arc(cx, cy, R + 16, 0, TAU); b.fill(); b.fillStyle = '#f4c20d'; b.beginPath(); b.arc(cx, cy, R + 7, 0, TAU); b.fill();
    b.strokeStyle = '#d3121a'; b.lineWidth = 20; b.beginPath(); b.arc(cx, cy, R - 6, a(red), a(max)); b.stroke();
    for (let n = 0; n <= max * 5; n++) { const w = a(n / 5), big = n % 5 === 0, l = big ? 32 : 17; b.strokeStyle = '#15130a'; b.lineWidth = big ? 7 : 3; b.beginPath(); b.moveTo(cx + Math.cos(w) * R, cy + Math.sin(w) * R); b.lineTo(cx + Math.cos(w) * (R - l), cy + Math.sin(w) * (R - l)); b.stroke(); if (big) txt(b, String(n / 5), cx + Math.cos(w) * (R - 58), cy + Math.sin(w) * (R - 58), 46, '#15130a'); }
    b.fillStyle = '#07080a'; b.beginPath(); b.arc(cx, cy, 126, 0, TAU); b.fill(); txt(b, 'LAP', 92, 186, 21, DIM, 600, 'left'); txt(b, 'BEST', 92, 290, 21, DIM, 600, 'left'); txt(b, 'CAR', 932, 186, 21, DIM, 600, 'right'); txt(b, 'CONTROL', 932, 290, 21, DIM, 600, 'right');
    return (x, c) => {
      const w = a(Math.min(max, rev(c))), hot = rev(c) > red - 0.4; x.save(); x.translate(cx, cy); x.rotate(w); x.fillStyle = '#d3121a'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 8; x.beginPath(); x.moveTo(112, -9); x.lineTo(R - 4, -3); x.lineTo(R - 4, 3); x.lineTo(112, 9); x.fill(); x.restore();
      txt(x, gear(c), cx, cy - 32, 126, hot ? '#ff4a38' : '#ffffff'); txt(x, kmh(c), cx, cy + 54, 66); txt(x, 'km/h', cx, cy + 96, 20, DIM, 600);
      txt(x, time(c.lapT), 92, 224, 46, '#ffffff', 700, 'left'); txt(x, time(c.best), 92, 326, 38, '#f4c20d', 700, 'left'); const [d, k] = hurt(c); txt(x, d, 932, 224, 44, k, 700, 'right'); txt(x, 'TC', 846, 326, 36, tcs(c) ? '#f4c20d' : OFF, 700, 'right'); txt(x, 'ABS', 932, 326, 36, abs(c) ? '#f4c20d' : OFF, 700, 'right');
    };
  },
  f849(b, max, red) {   // Rennanzeige: Band oben, Gang in der Mitte, Tempo links, Zeiten rechts
    const T = track([[52, 150], [330, 84], [694, 84], [972, 150]]); for (let v = 0; v <= max; v++) T.mark(b, v / max, -62, String(v), 32, v >= red ? '#ff5b50' : '#dfe3e9');
    b.strokeStyle = '#d3121a'; b.lineWidth = 4; b.beginPath(); b.moveTo(388, 216); b.lineTo(360, 470); b.moveTo(636, 216); b.lineTo(664, 470); b.stroke(); txt(b, 'km/h', 200, 398, 26, DIM, 600); txt(b, 'LAP', 706, 232, 20, DIM, 600, 'left'); txt(b, 'LAST', 706, 324, 20, DIM, 600, 'left'); txt(b, 'BEST', 706, 416, 20, DIM, 600, 'left');
    return (x, c) => {
      const r = rev(c), hot = r > red - 0.4; T.fill(x, 60, r / max, -16, 26, (t, on) => (on ? (hot ? '#ff3626' : t * max > red - 1.4 ? '#ff9a2e' : '#ffffff') : t * max > red ? '#4a1512' : '#22262e'));
      txt(x, gear(c), 512, 338, 236, hot ? '#ff4a38' : '#ffffff'); txt(x, kmh(c), 200, 308, 124); txt(x, time(c.lapT), 706, 270, 48, '#ffffff', 700, 'left'); txt(x, time(c.last), 706, 360, 40, '#c9ced6', 700, 'left'); txt(x, time(c.best), 706, 452, 40, '#c78bff', 700, 'left');
      txt(x, 'TC', 118, 460, 32, tcs(c) ? '#ffc428' : OFF); txt(x, 'ABS', 196, 460, 32, abs(c) ? '#ffc428' : OFF); const [d, k] = hurt(c); txt(x, d, 290, 460, 32, k);
    };
  },
  revuelto(b, max, red) {   // Sechseck: Drehzahl läuft außen herum, Gang in der Wabe
    const cx = 512, cy = 256, R = 206, S = Math.sin(Math.PI / 3), T = track([[cx - R * 0.5, cy + R * S], [cx - R, cy], [cx - R * 0.5, cy - R * S], [cx + R * 0.5, cy - R * S], [cx + R, cy], [cx + R * 0.5, cy + R * S]]); for (let v = 0; v <= max; v++) T.mark(b, v / max, -40, String(v), 32, v >= red ? '#ff5b50' : '#e9ecf0');
    b.lineWidth = 4; hex(b, cx, cy, 124); b.fillStyle = '#101319'; b.fill(); b.strokeStyle = '#ffb400'; b.stroke();
    for (const X of [40, 804]) { b.fillStyle = '#ffb400'; b.fillRect(X, 316, 180, 3); } txt(b, 'LAP', 40, 210, 22, DIM, 600, 'left'); txt(b, 'BEST', 40, 352, 22, DIM, 600, 'left'); txt(b, 'CORSA', 984, 210, 26, '#ffb400', 700, 'right'); txt(b, 'CAR', 984, 352, 22, DIM, 600, 'right');
    return (x, c) => {
      const r = rev(c), hot = r > red - 0.4; T.fill(x, 66, r / max, 4, 32, (t, on) => (on ? (hot ? '#ff3626' : t < 0.5 ? '#ffb400' : t * max < red - 1 ? '#ff7a1a' : '#ff4a1e') : t * max > red ? '#4a1512' : '#20242c'));
      txt(x, gear(c), cx, cy - 26, 128, hot ? '#ff4a38' : '#ffffff'); txt(x, kmh(c), cx, cy + 62, 54, '#ffb400'); txt(x, time(c.lapT), 40, 262, 54, '#ffffff', 700, 'left'); txt(x, time(c.best), 40, 398, 46, '#ffb400', 700, 'left');
      txt(x, 'TC', 890, 262, 38, tcs(c) ? '#ffb400' : OFF, 700, 'right'); txt(x, 'ABS', 984, 262, 38, abs(c) ? '#ffb400' : OFF, 700, 'right'); const [d, k] = hurt(c); txt(x, d, 984, 398, 46, k, 700, 'right');
    };
  },
  one1(b, max, red) {   // flacher Bogen, Tempo riesig: das Display ist klein
    const T = track(arc(512, 470, 408, 192, 348)), I = '#7fd4ff'; for (let v = 0; v <= max; v++) T.mark(b, v / max, -58, String(v), 42, v >= red ? '#ff5b50' : '#dbe7ef'); txt(b, 'km/h', 512, 408, 34, DIM, 600); b.fillStyle = '#2a3a44'; b.fillRect(300, 440, 424, 3); 
    return (x, c) => {
      const r = rev(c), hot = r > red - 0.4; T.fill(x, 90, r / max, -8, 22, (t, on) => (on ? (hot ? '#ff3626' : I) : t * max > red ? '#4a1512' : '#1c242b'), 0.12); const p = T.at(Math.min(1, r / max)); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(p[0] + p[2] * 7, p[1] + p[3] * 7, 13, 0, TAU); x.fill();
      txt(x, kmh(c), 512, 302, 160); txt(x, gear(c), 288, 398, 104, hot ? '#ff4a38' : I); txt(x, time(c.lapT), 512, 478, 50); const [d, k] = hurt(c); txt(x, d, 744, 364, 40, k); txt(x, 'TC', 702, 420, 34, tcs(c) ? '#ffc428' : OFF); txt(x, 'ABS', 778, 420, 34, abs(c) ? '#ffc428' : OFF);
    };
  },
  g81(b, max, red) {   // zwei Winkel, M-Farben
    const top = 330, L = track([[330, 456], [150, 456], [70, 256], [150, 56], [330, 56]]), Q = track([[694, 456], [874, 456], [954, 256], [874, 56], [694, 56]]); for (let v = 0; v <= top; v += 30) if (v % 60 === 0) L.mark(b, v / top, -46, String(v), 30, '#e9ecf0'); for (let v = 0; v <= max; v++) Q.mark(b, v / max, 46, String(v), 32, v >= red ? '#ff5b50' : '#e9ecf0');
    [['#58b5ff', -1], ['#1a3f9c', 0], ['#d02a24', 1]].forEach(([c, i]) => { b.fillStyle = c; b.save(); b.transform(1, 0, -0.3, 1, 0, 0); b.fillRect(540 + i * 26, 60, 20, 44); b.restore(); }); txt(b, 'km/h', 250, 316, 26, DIM, 600); txt(b, 'rpm x1000', 774, 256, 24, DIM, 600); txt(b, 'LAP', 512, 334, 20, DIM, 600);
    return (x, c) => {
      const r = rev(c), hot = r > red - 0.4; L.fill(x, 48, Math.abs(c.fwd) * 3.6 / top, -10, 14, (t, on) => (on ? '#58b5ff' : '#1d222b')); Q.fill(x, 48, r / max, -14, 10, (t, on) => (on ? (hot ? '#ff3626' : t * max > red - 1.2 ? '#ff7a2a' : '#ffffff') : t * max > red ? '#4a1512' : '#1d222b'));
      txt(x, kmh(c), 250, 246, 98); txt(x, gear(c), 512, 212, 170, hot ? '#ff4a38' : '#ffffff'); txt(x, time(c.lapT), 512, 376, 52); txt(x, 'TC', 436, 446, 32, tcs(c) ? '#ffc428' : OFF); txt(x, 'ABS', 512, 446, 32, abs(c) ? '#ffc428' : OFF); const [d, k] = hurt(c); txt(x, d, 594, 446, 32, k);
    };
  }
};
export function gtPanel(kind, spec, x) {
  const max = Math.max(8, Math.ceil(spec.rpm[1] / 1000 + 0.3)), bg = document.createElement('canvas'); bg.width = W; bg.height = H; const b = bg.getContext('2d'); b.fillStyle = '#030406'; b.fillRect(0, 0, W, H); const f = (MAKE[kind] || RACE[kind] || MAKE.sf90)(b, max, spec.rpm[1] / 1000); return (car) => { x.drawImage(bg, 0, 0); f(x, car); };
}
// Beifahrerdisplay: Lage, Blickrichtung, Breite, Höhe (Meter)
const SIDE = { revuelto: { at: [-0.3745, 0.6715, 0.7665], n: [-0.08, 0.34, -0.94], w: 0.224, h: 0.055 } };
export function sidePanel(kind) {
  const S = SIDE[kind]; if (!S) return null; const c = document.createElement('canvas'); c.width = 1024; c.height = 252; const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c), group = new THREE.Group(), G = '#ffb400'; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; let g = 0;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.h), new THREE.MeshBasicMaterial({ map: tex, fog: false })); m.material.color.setScalar(1.5); const l = Math.hypot(...S.n); m.position.set(...S.at.map((v, i) => v + S.n[i] / l * 0.004)); m.lookAt(...S.at.map((v, i) => v + S.n[i])); group.add(m);
  return { group, draw(car) {
    g += (Math.max(-3, Math.min(3, car.fwd * (car.cur?.wy || 0) / 9.81)) - g) * 0.2;   // Querbeschleunigung: Tempo mal Drehrate, links positiv
    x.fillStyle = '#07080b'; x.fillRect(0, 0, 1024, 252); x.save(); x.lineWidth = 5; x.strokeStyle = G; hex(x, 96, 112, 78); x.stroke(); x.restore(); txt(x, gear(car), 96, 116, 92);
    [['Speed', kmh(car), 'km/h', 210], ['Lap ' + Math.max(1, car.lap || 1), time(car.lapT), '', 480], ['Best', time(car.best), '', 770]].forEach(([a, v, u, X], i) => { txt(x, a, X, 52, 28, '#9aa3b0', 600, 'left'); txt(x, v, X, 118, 68, i === 2 ? G : '#ffffff', 700, 'left'); if (u) txt(x, u, X + 128, 130, 26, '#9aa3b0', 600, 'left'); });
    txt(x, 'Lateral', 210, 206, 26, '#9aa3b0', 600, 'left'); x.fillStyle = '#232830'; x.fillRect(300, 200, 560, 12); x.fillStyle = Math.abs(g) > 1.2 ? '#ff4a38' : G; x.fillRect(580, 200, -280 * Math.max(-1, Math.min(1, g / 1.8)), 12); x.fillStyle = '#ffffff'; x.fillRect(578, 194, 4, 24); txt(x, Math.abs(g).toFixed(1) + ' g', 984, 206, 32, '#ffffff', 700, 'right'); tex.needsUpdate = true;
  }, free() { tex.dispose(); } };
}
