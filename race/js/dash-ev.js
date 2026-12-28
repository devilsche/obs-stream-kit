/* Race – Kombiinstrument eines Elektroautos: Tempo groß, darunter der Leistungsbalken (rechts abgeben, links zurückgewinnen), Fahrstufe,
 * Ladestand, Reichweite und Zustand. Einen Drehzahlmesser gibt es nicht. Aufruf über createDash (dash.js), gleiche Schnittstelle.
 *   evDash(kind, spec) → { group, draw(car, dt), free } */
import * as THREE from 'three';
// Mitte, Blickrichtung, Breite, Höhe (Meter, Autoachsen)
const AT = { idbuzz: [[0.399, 1.3268, 0.8545], [0, 0.16, -0.987], 0.1185, 0.0585], blanc: [[0.3915, 1.1362, 0.5627], [0, 0.4, -0.917], 0.156, 0.078] }, F = '"DM Sans", Arial, sans-serif', W = 1024, H = 512;
export function evDash(kind, spec) {
  const [at, n, w, h] = AT[kind] || AT.idbuzz, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, fog: false })); m.material.color.setScalar(1.35); m.position.set(...at); m.lookAt(at[0] + n[0], at[1] + n[1], at[2] + n[2]); const group = new THREE.Group(); group.add(m);
  const txt = (t, X, Y, s, col = '#ffffff', b = 600, al = 'center') => { x.font = `${b} ${s}px ${F}`; x.fillStyle = col; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(t, X, Y); }, max = spec.power * 0.7355; let t = 0, last = '', soc = 86, kw = 0;
  function draw(car, dt) {
    if ((t -= dt) > 0) return; t = 1 / 20; const v = Math.abs(car.fwd), wreck = car.dmg.wreck, gas = wreck || car.held ? 0 : (car.gas || 0) * (car.tc ?? 1), r = car.rpm / spec.rpm[1];
    let q = 1; for (let i = 1; i < spec.curve.length; i++) { const [a, p] = spec.curve[i - 1], [b, u] = spec.curve[i]; if (r <= b) { q = p + (u - p) * Math.max(0, r - a) / (b - a); break; } q = u; }   // Moment aus der Kennlinie
    const want = gas > 0.03 ? spec.torque * q * gas * car.rpm / 9549 : -Math.min(90, v * (1.2 + 3 * (car.brake || 0))) * (v > 2 ? 1 : 0); kw += (want - kw) * 0.35; soc = Math.max(5, Math.min(100, soc - kw / 3600 / 77 * 100 / 20 * 3));
    const dmg = Math.round(car.dmg.total * 100), k = [Math.round(v * 3.6), Math.round(kw / 3), car.gear, car.held, Math.round(soc), dmg, car.tc < 0.8 && car.gas > 0.2, car.abs < 0.8 && car.brake > 0.2].join(); if (k === last) return; last = k;
    x.fillStyle = '#05070a'; x.fillRect(0, 0, W, H); const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(60,140,170,.22)'); g.addColorStop(0.6, 'rgba(60,140,170,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    txt(String(Math.round(v * 3.6)), 512, 190, 210, '#ffffff', 700); txt('km/h', 512, 318, 40, '#a9b4bf');
    ['R', 'N', 'D'].forEach((s, i) => { const on = s === (car.held ? 'N' : car.gear < 0 ? 'R' : 'D'); txt(s, 70, 120 + i * 78, on ? 74 : 48, on ? '#57d3f2' : '#59646f', 700); });
    txt(Math.round(soc) + ' %', 950, 112, 58, '#ffffff', 700, 'right'); x.strokeStyle = '#c9d2da'; x.lineWidth = 5; x.strokeRect(808, 156, 134, 44); x.fillStyle = '#c9d2da'; x.fillRect(944, 168, 9, 20); x.fillStyle = soc > 20 ? '#55d98a' : '#ff5a48'; x.fillRect(815, 163, 120 * soc / 100, 30);
    txt(Math.round(soc * 3.9) + ' km', 950, 240, 46, '#c9d2da', 600, 'right'); txt(dmg ? dmg + ' % damage' : 'OK', 950, 306, 38, dmg > 60 ? '#ff5a48' : dmg > 25 ? '#ffc428' : '#55d98a', 700, 'right');
    if (car.tc < 0.8 && car.gas > 0.2) txt('TC', 200, 112, 48, '#ffc428', 700); if (car.abs < 0.8 && car.brake > 0.2) txt('ABS', 200, 176, 48, '#ffc428', 700);
    // Leistungsbalken: Null bei einem Drittel
    const X0 = 60, L = 904, Z = X0 + L * 0.3, Y = 392; x.fillStyle = '#1c232b'; x.beginPath(); x.roundRect(X0, Y, L, 34, 17); x.fill(); const e = kw >= 0 ? Math.min(1, kw / max) * L * 0.7 : -Math.min(1, -kw / 90) * L * 0.3; x.fillStyle = kw >= 0 ? '#57d3f2' : '#55d98a'; x.fillRect(e < 0 ? Z + e : Z, Y + 4, Math.abs(e), 26); x.fillStyle = '#ffffff'; x.fillRect(Z - 3, Y - 10, 6, 54);
    txt('CHARGE', X0 + 6, 462, 34, '#8f9ba7', 600, 'left'); txt('POWER', X0 + L - 6, 462, 34, '#8f9ba7', 600, 'right'); txt(Math.round(kw) + ' kW', Z + 200, 462, 44, '#ffffff', 700); tex.needsUpdate = true;
  }
  return { group, draw, free() { tex.dispose(); m.geometry.dispose(); m.material.dispose(); } };
}
