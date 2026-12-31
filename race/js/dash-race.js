/* Race – Bildschirme der Rennwagen (Klasse gt), je Auto eigene Bildsprache:
 *   gt3r Rennanzeige mit farbigen Kästen · f296 Tastenfelder um die graue Gangtafel, Drehzahlband · a4dtm helles LCD mit dunkler Schrift
 *   RACE[kind](b, max, red) → (x, car) zeichnet auf 1024 × 512; die Breite wird so gestreckt, dass die Schrift auf dem Schirm unverzerrt steht
 *   shift(kind, spec) → { group, draw(car), free } Schaltlampen über dem Schirm oder null
 *   car.lapT = laufende Runde, car.best, car.last in Sekunden (race.js); ohne Rennen stehen Striche */
import * as THREE from 'three';
const TAU = Math.PI * 2, F = '"DM Sans", Arial, sans-serif', clamp = (v) => Math.max(0, Math.min(1, v));
const txt = (g, t, x, y, size, col = '#ffffff', w = 700, al = 'center') => { g.font = w + ' ' + size + 'px ' + F; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, x, y); };
const box = (g, x, y, w, h, r, fill, line, lw = 4) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };
const time = (s) => (s > 0 ? Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0') : '-:--.-'), kmh = (c) => String(Math.round(Math.abs(c.fwd) * 3.6)), gear = (c) => (c.held ? 'N' : c.gear < 0 ? 'R' : String(Math.max(1, c.gear))), rev = (c) => (c.dmg.wreck ? 0 : c.rpm / 1000);
const hurt = (c) => { const d = Math.round(c.dmg.total * 100); return [d ? d + ' %' : 'OK', d > 60 ? '#ff5a48' : d > 25 ? '#ffc428' : '#6fe08a']; }, tcs = (c) => c.tc < 0.8 && c.gas > 0.2, abs = (c) => c.abs < 0.8 && c.brake > 0.2;
// Abstand zur besten Runde, sobald eine vollständig ist
const gapOf = (c) => (c.last > 0 && c.best > 0 ? (c.last - c.best >= 0 ? '+' : '-') + Math.abs(c.last - c.best).toFixed(2) : '--.--');
// breites Bild zeichnen: W = gedachte Breite bei 512 Höhe
const wide = (W, make) => (b, max, red) => { const k = 1024 / W; b.save(); b.scale(k, 1); const f = make(b, max, red, W); b.restore(); return (x, c) => { x.save(); x.scale(k, 1); f(x, c); x.restore(); }; };

export const RACE = {
  gt3r: wide(1330, (b, max, red, W) => {
    const C = '#58b6d8', lab = (t, x, y, w, col = C) => { box(b, x, y, w, 40, 4, col); txt(b, t, x + w / 2, y + 22, 27, '#05080b', 700); };
    box(b, 536, 92, 258, 312, 8, '#0b0f14', C, 5); lab('GEAR', 536, 92, 258, '#f0921e');
    for (const [t, y] of [['LAP TIME', 92], ['LAST', 204], ['BEST', 316]]) { box(b, 818, y, 300, 100, 8, '#0b0f14', C); lab(t, 818, y, 300); }
    box(b, 216, 92, 296, 212, 8, '#0b0f14', C); lab('SPEED  km/h', 216, 92, 296); box(b, 216, 316, 142, 100, 8, '#0b0f14', C); lab('LAP', 216, 316, 142); box(b, 370, 316, 142, 100, 8, '#0b0f14', C); lab('CAR', 370, 316, 142);
    for (let v = 0; v <= max; v++) txt(b, String(v), 60 + (W - 120) * v / max, 68, 28, v >= red ? '#ff5b50' : '#cfd6dd', 700);
    box(b, 1144, 316, 146, 100, 8, '#0b0f14', '#f0921e'); lab('DELTA', 1144, 316, 146, '#f0921e');
    return (x, c) => {
      const r = rev(c), hot = r > red - 0.35, n = 48; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, on = t * max <= r; x.fillStyle = on ? (hot ? '#ff3626' : t * max > red - 1.2 ? '#ffc428' : '#37d06a') : t * max > red ? '#4a1512' : '#1a2027'; x.fillRect(60 + (W - 120) * i / n, 14, (W - 120) / n - 5, 34); }
      txt(x, gear(c), 665, 276, 250, hot ? '#ff4a38' : '#ffffff'); txt(x, kmh(c), 364, 222, 138); txt(x, time(c.lapT), 968, 164, 50); txt(x, time(c.last), 968, 276, 50, '#c9ced6'); txt(x, time(c.best), 968, 388, 50, '#c78bff');
      txt(x, String(Math.max(1, c.lap || 1)), 287, 388, 50); const [d, k] = hurt(c); txt(x, d, 441, 388, 44, k); txt(x, gapOf(c), 1217, 388, 42);
      for (const [t, on, X, Y, col] of [['ABS', abs(c), 40, 92, '#3d7bff'], ['TC', tcs(c), 40, 176, '#ff4438'], ['MAP 1', false, 40, 260, '#37d06a'], ['PIT', c.held, 40, 344, '#ffc428'], ['TYRE', false, 1144, 92, '#f0921e'], ['DRY', true, 1144, 204, '#58b6d8']]) { box(x, X, Y, 146, X < 100 ? 68 : 96, 8, on ? col : '#0b0f14', col); txt(x, t, X + 73, Y + (X < 100 ? 36 : 50), 36, on ? '#05080b' : col); }
      box(x, 40, 436, W - 80, 58, 8, '#0b0f14', '#2b323b'); [['BRAKE', c.brake, '#ff4438', 60], ['THROTTLE', c.gas, '#37d06a', W / 2 + 12]].forEach(([t, v, col, X]) => { txt(x, t, X, 467, 27, '#9aa3b0', 600, 'left'); x.fillStyle = '#1a2027'; x.fillRect(X + 160, 454, 440, 24); x.fillStyle = col; x.fillRect(X + 160, 454, 440 * clamp(v), 24); });
    };
  }),
  // zwei Spalten farbiger Felder, dazwischen die graue Gangtafel, oben das Drehzahlband
  f296: wide(851, (b, max, red) => {
    const cell = (t, x, y, w, h, col) => { box(b, x, y, w, h, 5, '#07090c', col, 4); txt(b, t, x + w / 2, y + 20, 24, col, 700); };
    for (let v = 0; v <= max; v++) txt(b, String(v), 36 + 779 * v / max, 82, 28, v >= red ? '#ff5b50' : '#e4e8ee', 700);
    box(b, 306, 108, 240, 262, 8, '#c6cad0'); cell('LAST', 24, 108, 266, 80, '#ffd21e'); cell('BEST', 24, 198, 266, 80, '#c78bff'); cell('DELTA', 24, 288, 266, 82, '#37d06a'); cell('LAP TIME', 562, 108, 266, 80, '#ffffff'); cell('LAP', 562, 198, 127, 80, '#58b6d8'); cell('CAR', 701, 198, 127, 80, '#58b6d8'); cell('km/h', 562, 288, 266, 124, '#ff8a1e'); void red;
    return (x, c) => {
      const r = rev(c), n = 40, hot = r > red - 0.3; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * max; x.fillStyle = t <= r ? (hot ? '#ff3626' : t > red - 1 ? '#ffc428' : '#3d9bff') : t > red ? '#4a1512' : '#181d24'; x.fillRect(36 + 779 * i / n, 18, 779 / n - 4, 42); }
      txt(x, gear(c), 426, 252, 250, hot ? '#d01409' : '#0b0d10'); txt(x, kmh(c), 695, 364, 92); txt(x, time(c.last), 157, 162, 46); txt(x, time(c.best), 157, 252, 46); txt(x, gapOf(c), 157, 343, 46); txt(x, time(c.lapT), 695, 162, 46); txt(x, String(Math.max(1, c.lap || 1)), 625, 252, 44); const [d, k] = hurt(c); txt(x, d, 764, 252, 38, k);
      for (const [t, on, X, w, col] of [['TC 4', tcs(c), 24, 126, '#ffd21e'], ['ABS 3', abs(c), 164, 126, '#3d9bff'], ['MAP 1', false, 306, 115, '#37d06a'], ['PIT', c.held, 431, 115, '#ff8a1e']]) { box(x, X, 388, w, 56, 5, on ? col : '#07090c', col, 3); txt(x, t, X + w / 2, 418, 30, on ? '#05080b' : col); }
      [['#ff4438', c.brake, 24], ['#37d06a', c.gas, 431]].forEach(([col, v, X]) => { x.fillStyle = '#181d24'; x.fillRect(X, 462, 397, 26); x.fillStyle = col; x.fillRect(X, 462, 397 * clamp(v), 26); });
    };
  }),
  // LCD von 2008: graue Fläche, schwarze Schrift in dünnen Rahmen, schwarzer Rand
  a4dtm: wide(665, (b, max, red) => {
    const D = '#14171a', cell = (t, x, y, w, h) => { b.strokeStyle = D; b.lineWidth = 2; b.strokeRect(x, y, w, h); b.font = '600 17px ' + F; const k = b.measureText(t).width + 10; b.fillStyle = '#c9cdc9'; b.fillRect(x + w / 2 - k / 2, y - 6, k, 12); txt(b, t, x + w / 2, y + 1, 17, D, 600); };
    b.fillStyle = '#0c0d0f'; b.fillRect(0, 0, 665, 512); box(b, 26, 84, 613, 402, 6, '#c9cdc9'); cell('gear', 262, 144, 142, 150); cell('speed km/h', 40, 144, 206, 94); cell('last lap', 420, 144, 206, 94); cell('car', 40, 262, 206, 74); cell('best lap', 420, 262, 206, 74); cell('lap', 262, 314, 142, 64); cell('lap time', 180, 400, 306, 74); cell('ASR', 40, 360, 122, 114); cell('ABS', 504, 360, 122, 114);
    for (let v = 0; v <= max; v++) if (v % 2 === 0) txt(b, String(v), 46 + 573 * v / max, 124, 16, D, 600); void red;
    return (x, c) => {
      const r = rev(c), n = 44; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * max; if (t <= r) { x.fillStyle = D; x.fillRect(46 + 573 * i / n, 92, 573 / n - 3, 22); } else if (t > red) { x.fillStyle = '#8d918e'; x.fillRect(46 + 573 * i / n, 108, 573 / n - 3, 6); } }
      txt(x, gear(c), 333, 226, 142, D); txt(x, kmh(c), 143, 196, 78, D); txt(x, time(c.last), 523, 196, 52, D); txt(x, hurt(c)[0], 143, 304, 46, D); txt(x, time(c.best), 523, 304, 46, D); txt(x, String(Math.max(1, c.lap || 1)), 333, 350, 44, D); txt(x, time(c.lapT), 333, 442, 54, D);
      for (const [on, X] of [[tcs(c), 48], [abs(c), 512]]) { if (on) { x.fillStyle = D; x.fillRect(X, 374, 106, 92); } txt(x, on ? 'ON' : '1', X + 53, 422, 48, on ? '#c9cdc9' : D); }
    };
  })
};

/* Schaltlampen: at = Mitte, w = Breite der Reihe, n = Zahl, d = Durchmesser; sie füllen sich von außen nach innen und blinken am Schaltpunkt blau */
const LAMPS = { gt3r: { at: [0.3055, 0.8365, 0.5235], ny: 0.05, w: 0.157, n: 16, d: 0.0064 }, a4dtm: { at: [0.2045, 0.7915, 0.0185], ny: 0.09, w: 0.098, n: 12, d: 0.0055 }, f296: { at: [0.325, 0.7775, 0.7655], ny: 0.17, w: 0.102, n: 10, d: 0.0065 } };
export function shift(kind, spec) {
  const L = LAMPS[kind]; if (!L) return null; const K = 64, c = document.createElement('canvas'); c.width = L.n * K; c.height = K; const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c), group = new THREE.Group(); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const step = L.w / (L.n - 1), m = new THREE.Mesh(new THREE.PlaneGeometry(step * L.n, step), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false })); m.material.color.setScalar(1.8); m.position.set(...L.at); m.lookAt(L.at[0], L.at[1] + L.ny, L.at[2] - 1); group.add(m); let old = -1;
  return { group, draw(car) {
    const top = spec.up, from = top * 0.72, v = car.dmg.wreck ? 0 : clamp((car.rpm - from) / (top - from)), full = v > 0.965, on = full ? (Math.floor(performance.now() / 70) % 2 ? 99 : 0) : Math.floor(v * (L.n / 2 + 0.999)); if (on === old) return; old = on; x.clearRect(0, 0, c.width, K);
    for (let i = 0; i < L.n; i++) { const q = Math.min(i, L.n - 1 - i), h = L.n / 2, lit = q < on; if (!lit) continue; const col = full ? '#4f8dff' : q < h * 0.4 ? '#2fe06a' : q < h * 0.75 ? '#ffd21e' : '#ff3524', X = (i + 0.5) * K, g = x.createRadialGradient(X, 32, 2, X, 32, 31), r = L.d / step * 32; g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(i * K, 0, K, K); x.fillStyle = col; x.beginPath(); x.arc(X, 32, r, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.65)'; x.beginPath(); x.arc(X, 32, r * 0.4, 0, TAU); x.fill(); }
    tex.needsUpdate = true;
  }, free() { tex.dispose(); } };
}
