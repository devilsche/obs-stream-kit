/* Race – digitales Kombiinstrument des Fiat 126, nach dem Cockpit-Entwurf 07 des echten Umbaus: Drehzahlbogen aus Strichen,
 * Tempo groß in der Mitte, links Öl, Zylinderkopf und Tank, rechts Lambda, Bordnetz und Verbrauch, unten Kilometer und Warnzeile.
 * Jeder Wert hängt am Auto: Temperaturen steigen mit Last und Schaden, der Tank leert sich nach dem Verbrauch, der Kilometerstand
 * bleibt im Browser gespeichert. Steht keine Warnung an, zeigt die Warnzeile die laufende Runde.
 *   f126Dash(spec, aux) → { group, draw(car, dt), free }     aux = kleine Rundinstrumente in der Mitte (dash-aux.js) */
import * as THREE from 'three';
import { auxDials, frame } from './dash-aux.js';
const W = 1024, H = 640, F = '"Inconsolata", ui-monospace, monospace', KEY = 'race.f126.km', TANK = 21;
const INK = '#dfe9e0', DIM = '#8f9a92', OFF = '#39423d', GREEN = '#a3e0a8', RED = '#e07a66', AMBER = '#f2b84b', LINE = '#4c5650';
const SCREEN = { at: [0.2815, 0.819, 0.445], n: [0, 0.32, -0.947], w: 0.1664, h: 0.104 };   // Gehäuse dazu: scripts/race_kit_f126.mjs
const C = [512, 306], R = [206, 232], A0 = -210, SWEEP = 240, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let font = null; const ready = () => (font ||= new FontFace('Inconsolata', `url(${new URL('../assets/inconsolata.woff2', import.meta.url)})`, { weight: '200 900' }).load().then((f) => document.fonts.add(f)).catch(() => {}));   // sonst Ersatzschrift
const txt = (g, t, x, y, size, col = INK, al = 'left', w = 500) => { g.font = `${w} ${size}px ${F}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, x, y); };
const lapTime = (s) => (s > 0 ? Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0') : '-:--.-');

// Fahrzeugwerte, träge wie echte Fühler
function sensors(spec) {
  let km = 90006; try { km = Math.max(km, +localStorage.getItem(KEY) || 0); } catch { /* ohne Speicher zählt nur diese Fahrt */ }
  const s = { oil: 58, head: 96, press: 0, fuel: 0.72 * TANK, lambda: 1, volt: 12.4, use: 0, avg: 24, km, trip: 0 }; let saved = km;
  s.step = (car, dt) => {
    const dead = car.dmg.wreck, rev = dead ? 0 : clamp(car.rpm / spec.rpm[1], 0, 1), gas = dead ? 0 : car.gas || 0, v = Math.abs(car.fwd), hurt = car.dmg.zone?.[1] || 0, to = (k, x, t) => { s[k] += (x - s[k]) * Math.min(1, dt / t); };
    const load = gas * rev; to('oil', 84 + load * 34 + hurt * 38, 45); to('head', 132 + load * 78 + hurt * 70 - Math.min(12, v * 0.25), 22);   // luftgekühlt: Fahrtwind hilft
    to('press', dead ? 0 : (1.1 + 3.6 * rev) * (1 - hurt * 0.6) * (1 - clamp((s.oil - 110) / 160, 0, 0.3)), 0.3);
    to('lambda', dead ? 1.3 : gas < 0.03 && rev > 0.3 ? 1.3 : 1.01 - 0.15 * gas * Math.min(1, rev * 1.6), 0.18); to('volt', dead ? 12.1 : 14.3 - 0.35 * gas - (rev < 0.16 ? 0.4 : 0), 0.6);
    const lph = dead ? 0 : 0.9 + spec.power * gas * (0.25 + 0.75 * rev) * 0.31;   // Liter je Stunde, gut 0,3 l je PS und Stunde
    s.idle = v < 2.5; to('use', s.idle ? lph : clamp(lph / (v * 3.6) * 100, 0, 99.9), 0.5); if (!s.idle) to('avg', clamp(s.use, 4, 60), 40);
    s.fuel = Math.max(0, s.fuel - lph * dt / 3600); const d = v * dt / 1000; s.trip += d; s.km += d; if (s.km - saved > 0.2) { saved = s.km; try { localStorage.setItem(KEY, s.km.toFixed(2)); } catch { /* siehe oben */ } }
  };
  return s;
}
// Dringendstes zuerst
function warning(car, s) {
  const d = car.dmg; if (d.wreck) return ['ENGINE OFF', RED]; if (d.lost?.some(Boolean)) return ['WHEEL LOST', RED]; if (s.press < 0.7 && car.rpm > 900) return ['OIL PRESSURE', RED]; if (s.head > 225) return ['ENGINE OVERHEATING', RED];
  if (car.oily > 0) return ['OIL ON THE TYRES', AMBER]; if (d.total > 0.35) return ['CHECK VEHICLE', AMBER]; if (s.fuel < 3) return ['LOW FUEL', AMBER]; if (s.oil < 70) return ['WARM UP ENGINE', AMBER]; return null;
}

export function f126Dash(spec, aux) {
  const canvas = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, c = canvas(), bg = canvas(), x = c.getContext('2d'), tex = new THREE.CanvasTexture(c), group = new THREE.Group(), s = sensors(spec);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const max = Math.ceil(spec.rpm[1] / 1000), red = (spec.up || spec.rpm[1] * 0.95) / 1000, N = max * 5, ang = (i) => (A0 + SWEEP * i / N) * Math.PI / 180;
  const tick = (g, i, col) => { const a = ang(i), big = i % 5 === 0; g.strokeStyle = col; g.lineWidth = big ? 9 : 4.5; g.beginPath(); g.moveTo(C[0] + Math.cos(a) * R[0], C[1] + Math.sin(a) * R[0]); g.lineTo(C[0] + Math.cos(a) * R[1], C[1] + Math.sin(a) * R[1]); g.stroke(); };
  function base() {   // alles, was stehen bleibt
    const g = bg.getContext('2d'); g.fillStyle = '#060807'; g.fillRect(0, 0, W, H); g.strokeStyle = LINE; g.lineWidth = 3; g.beginPath(); g.roundRect(12, 12, W - 24, H - 24, 26); g.stroke();
    g.letterSpacing = '9px'; txt(g, 'FIAT 126', 516, 46, 36, INK, 'center'); g.letterSpacing = '0px'; for (let i = 0; i <= N; i++) tick(g, i, i / 5 >= red ? '#6d3b33' : OFF);
    [['OIL TEMP', 142], ['CYL HEAD', 266], ['OIL PRESSURE', 390]].forEach(([t, y]) => txt(g, t, 44, y, 25, DIM)); [['LAMBDA', 142], ['BATTERY', 266], ['CONSUMPTION', 390]].forEach(([t, y]) => txt(g, t, 786, y, 25, DIM));
    txt(g, 'km/h', C[0], 372, 32, INK, 'center'); g.fillStyle = LINE; g.fillRect(44, 556, W - 88, 2.5);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: tex, fog: false })), f = frame(SCREEN.at, SCREEN.n); m.material.color.setScalar(1.6); f.add(m); group.add(f);   // Bildschirm leuchtet selbst
  const small = aux ? auxDials(aux, spec, '#ff5a1e') : null; if (small) group.add(small.group);
  function paint(car) {
    const rpm = car.dmg.wreck ? 0 : Math.max(0, car.rpm), hot = rpm / 1000 > red - 0.3, on = Math.round(rpm / 1000 * 5), now = new Date(), fuel = s.fuel / TANK, w = warning(car, s);
    x.drawImage(bg, 0, 0); for (let i = 0; i <= Math.min(N, on) && rpm > 0; i++) tick(x, i, i / 5 >= red ? RED : hot ? AMBER : GREEN);
    txt(x, String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'), 44, 58, 32); txt(x, (car.ambient ?? 18) + '°C', 980, 58, 32, INK, 'right');
    [[Math.round(s.oil) + ' °C', 186, s.oil > 125], [Math.round(s.head) + ' °C', 310, s.head > 215], [s.press.toFixed(1) + ' bar', 434, s.press < 0.7]].forEach(([t, y, bad]) => txt(x, t, 44, y, 50, bad ? RED : INK));
    [[s.lambda.toFixed(2), 186], [s.volt.toFixed(1) + ' V', 310, s.volt < 12.6], [s.use.toFixed(1) + (s.idle ? ' L/h' : ' L'), 434]].forEach(([t, y, bad]) => txt(x, t, 786, y, 50, bad ? RED : INK));
    txt(x, String(Math.round(Math.abs(car.fwd) * 3.6)), C[0], 280, 164, INK, 'center', 500); txt(x, Math.round(rpm / 10) * 10 + ' RPM', C[0], 428, 38, hot ? AMBER : GREEN, 'center'); txt(x, car.held ? 'N' : car.gear < 0 ? 'R' : String(Math.max(1, car.gear)), C[0], 490, 62, hot ? AMBER : INK, 'center', 600);
    txt(x, 'FUEL ' + Math.round(fuel * 100) + '%', 44, 492, 27); x.fillStyle = OFF; x.beginPath(); x.roundRect(44, 514, 210, 13, 6); x.fill(); x.fillStyle = fuel < 0.15 ? RED : GREEN; x.beginPath(); x.roundRect(44, 514, Math.max(12, 210 * fuel), 13, 6); x.fill();
    txt(x, 'RANGE ' + Math.round(s.fuel / s.avg * 100), 786, 514, 27); txt(x, String(Math.floor(s.km)).padStart(6, '0') + ' km', 44, 592, 32); txt(x, 'TRIP ' + s.trip.toFixed(1) + ' km', 980, 592, 32, INK, 'right');
    if (w) { x.font = `600 32px ${F}`; const l = x.measureText(w[0]).width, X = C[0] - l / 2 - 20; x.strokeStyle = w[1]; x.lineWidth = 3; x.lineJoin = 'round'; x.beginPath(); x.moveTo(X, 577); x.lineTo(X + 15, 604); x.lineTo(X - 15, 604); x.closePath(); x.stroke(); txt(x, '!', X, 595, 20, w[1], 'center', 700); txt(x, w[0], C[0] + 6, 592, 32, w[1], 'center', 600); }
    else txt(x, 'LAP ' + lapTime(car.lapT), C[0], 592, 32, GREEN, 'center');
    tex.needsUpdate = true;
  }
  base(); ready().then(base); let t = 0;
  return { group, draw(car, dt) { s.step(car, Math.min(dt, 0.1)); if ((t -= dt) > 0) return; t = 1 / 30; paint(car); if (small) small.draw(car, 1 / 30); }, free() { tex.dispose(); if (small) small.free(); group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); } };
}
