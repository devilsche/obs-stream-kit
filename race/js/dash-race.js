/* Race – Bildschirme der Rennwagen (Klasse gt), je Auto eigene Bildsprache:
 *   gt3r Rennanzeige mit wenigen großen Feldern · f296 Tastenfelder um die graue Gangtafel, Drehzahlband · a4dtm helles LCD mit dunkler Schrift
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
  gt3r: wide(1330, (b, max, red, W) => {   // nur was man beim Fahren braucht: Drehzahl, Gang, Tempo, Rundenzeit mit Abstand, Schaden
    const C = '#58b6d8'; for (let v = 0; v <= max; v++) txt(b, String(v), 40 + (W - 80) * v / max, 96, 36, v >= red ? '#ff5b50' : '#cfd6dd', 700);
    box(b, 505, 130, 320, 362, 12, '#0b0f14', C, 6); txt(b, 'km/h', 250, 330, 44, '#9aa3b0', 600); txt(b, 'LAP TIME', 1085, 160, 40, C); txt(b, 'DELTA', 1085, 316, 40, '#f0921e');
    return (x, c) => {
      const r = rev(c), hot = r > red - 0.35, n = 40; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, on = t * max <= r; x.fillStyle = on ? (hot ? '#ff3626' : t * max > red - 1.2 ? '#ffc428' : '#37d06a') : t * max > red ? '#4a1512' : '#1a2027'; x.fillRect(40 + (W - 80) * i / n, 12, (W - 80) / n - 6, 54); }
      txt(x, gear(c), 665, 320, 330, hot ? '#ff4a38' : '#ffffff', 800); txt(x, kmh(c), 250, 224, 186, '#ffffff', 800); txt(x, time(c.lapT), 1085, 232, 92); const g = gapOf(c); txt(x, g, 1085, 388, 92, g[0] === '+' ? '#ff6a5c' : g[0] === '-' && g[1] !== '-' ? '#6fe08a' : '#cfd6dd');
      const [d, k] = hurt(c); txt(x, 'CAR', 50, 440, 44, '#9aa3b0', 600, 'left'); txt(x, d, 450, 440, 76, k, 800, 'right'); for (const [t, on, X, col] of [['ABS', abs(c), 960, '#3d7bff'], ['TC', tcs(c), 1210, '#ffc428']]) txt(x, t, X, 468, 52, on ? col : '#2b323b', 800);
    };
  }),
  // Umbau mit Nachrüstbildschirm: Drehzahlband oben, Gang in der Mitte, links Tempo, rechts Ladedruck und Temperaturen
  moon: wide(893, (b, max, red) => {
    const C = '#ff7a2a'; txt(b, 'km/h', 168, 316, 40, '#9aa3b0'); txt(b, 'LAP', 60, 404, 32, '#9aa3b0', 700, 'left'); txt(b, 'BEST', 60, 464, 32, '#9aa3b0', 700, 'left'); for (const [t, y] of [['BOOST', 150], ['OIL', 232], ['CAR', 314]]) txt(b, t, 600, y, 34, '#9aa3b0', 700, 'left'); txt(b, 'bar', 838, 150, 26, '#9aa3b0', 600, 'right'); txt(b, '°C', 838, 232, 26, '#9aa3b0', 600, 'right');
    for (let v = 0; v <= max; v++) txt(b, String(v), 46 + 801 * v / max, 92, 28, v >= red ? '#ff5b50' : '#cfd6dd'); b.fillStyle = C; b.fillRect(46, 366, 801, 4); let p = 0, oil = 84;
    return (x, c) => {
      const r = rev(c), n = 32, hot = r > red - 0.35; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * max; x.fillStyle = t <= r ? (hot ? '#ff3626' : t > red - 1 ? '#ffc428' : C) : t > red ? '#4a1512' : '#1c2127'; x.fillRect(46 + 801 * i / n, 20, 801 / n - 5, 44); }
      p += (c.gas * Math.min(1, r / max * 1.6) * 1.4 - p) * 0.25; oil += (84 + 22 * r / max + 30 * (c.dmg.zone?.[1] || 0) - oil) * 0.004; const [d, k] = hurt(c); txt(x, gear(c), 446, 232, 214, hot ? '#ff4a38' : '#ffffff', 800); txt(x, kmh(c), 168, 216, 132, '#ffffff', 800); txt(x, Math.max(0, p).toFixed(1), 790, 150, 54, '#ffffff', 700, 'right'); txt(x, String(Math.round(oil)), 790, 232, 54, oil > 125 ? '#ff5a48' : '#ffffff', 700, 'right'); txt(x, d, 838, 314, 50, k, 700, 'right');
      txt(x, time(c.lapT), 330, 404, 46, '#ffffff', 700, 'right'); txt(x, time(c.best), 330, 464, 46, '#c78bff', 700, 'right'); for (const [t, on, X, col] of [['TC', tcs(c), 470, '#ffc428'], ['ABS', abs(c), 600, '#5aa0ff'], ['LAP ' + Math.max(1, c.lap || 1), true, 760, '#cfd6dd']]) txt(x, t, X, 434, 42, on ? col : '#2b323b', 700);
    };
  }),
  // wenige große Felder um die graue Gangtafel: der Schirm ist im Bild nur gut 200 Punkte breit, Kleingedrucktes verschwimmt dort
  f296: wide(851, (b, max, red) => {
    box(b, 296, 100, 260, 296, 10, '#c6cad0'); box(b, 576, 100, 255, 140, 8, '#07090c', '#ffffff', 5); box(b, 576, 256, 255, 140, 8, '#07090c', '#37d06a', 5); box(b, 20, 100, 256, 190, 8, '#07090c', '#ff8a1e', 5);
    txt(b, 'LAP TIME', 703, 128, 36, '#d5dae0'); txt(b, 'DELTA', 703, 284, 36, '#6fe08a'); txt(b, 'km/h', 148, 262, 38, '#ffb066'); txt(b, 'LAST', 72, 456, 40, '#ffd21e'); txt(b, 'BEST', 492, 456, 40, '#d3a6ff'); void red;
    return (x, c) => {
      const r = rev(c), n = 20, hot = r > red - 0.3; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * max; x.fillStyle = t <= r ? (hot ? '#ff3626' : t > red - 1 ? '#ffc428' : '#3d9bff') : t > red ? '#4a1512' : '#1c222a'; x.fillRect(20 + 811 * i / n, 14, 811 / n - 7, 68); }
      txt(x, gear(c), 426, 262, 310, hot ? '#d01409' : '#0b0d10', 800); txt(x, kmh(c), 148, 182, 128, '#ffffff', 800); txt(x, time(c.lapT), 703, 192, 78); const g = gapOf(c); txt(x, g, 703, 346, 78, g[0] === '+' ? '#ff6a5c' : '#6fe08a'); txt(x, time(c.last), 250, 456, 72); txt(x, time(c.best), 678, 456, 72);
      for (const [t, on, X, col] of [['TC', tcs(c), 20, '#ffd21e'], ['ABS', abs(c), 154, '#3d9bff']]) { box(x, X, 306, 122, 90, 8, on ? col : '#07090c', col, 5); txt(x, t, X + 61, 353, 52, on ? '#05080b' : col); }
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
