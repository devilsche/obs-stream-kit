/* Race – kleine Anzeigen im Cockpit, die mitlaufen: Rundinstrumente (Öl, Wasser, Tank, Luft, Ladedruck), Schaltlampen und
 * ein Textfeld für Gang und Tempo. Eine gemeinsame Leinwand, Lage in einem Rahmen vor der Tafel.
 *   aux: { at, n, list: [{ k: 'gauge', f, name, marks, red: [von, bis], x, y, z, r } | { k: 'leds', x, y, z, w, h } | { k: 'lcd', x, y, z, w, h }] }
 *   at = Mitte der Tafel, n = Blickrichtung (Autoachsen); x nach rechts, y nach oben, z zum Fahrer hin (Meter)
 *   auxDials(aux, spec) → { group, draw(car, dt), free } */
import * as THREE from 'three';
const TAU = Math.PI * 2, C = 128, F = '"DM Sans", Arial, sans-serif', ang = (v) => (150 + 240 * Math.max(0, Math.min(1, v))) * Math.PI / 180;
// Rahmen vor einer Tafel: +z zum Fahrer, +x von ihm aus nach rechts
export function frame(at, n) { const g = new THREE.Group(); g.position.set(...at); g.lookAt(at[0] + n[0], at[1] + n[1], at[2] + n[2]); return g; }
// Anzeigewerte 0..1: träge wie echte Zeiger, Luft fällt mit jedem Bremsen, Wasser steigt mit Last und Schaden am Motor
function senses() {
  const s = { oil: 0, water: 0.3, fuel: 0.82, air: 0.86, boost: 0 }; return (car, spec, dt) => {
    const w = car.dmg.wreck, r = w ? 0 : Math.min(1, car.rpm / spec.rpm[1]), g = w ? 0 : car.gas || 0, hurt = car.dmg.zone?.[spec.mid ? 1 : 0] || 0, to = (k, v, t) => { s[k] += (v - s[k]) * Math.min(1, dt / t); };
    to('oil', w ? 0 : (0.3 + 0.42 * r) * (1 - hurt * 0.6), 0.25); to('water', 0.46 + g * r * 0.1 + hurt * 0.45, 14); to('boost', g * Math.min(1, r * 1.5) * 0.86, 0.35); to('air', (car.brake || 0) > 0.1 ? 0.6 : 0.88, (car.brake || 0) > 0.1 ? 5 : 7); to('fuel', 0.82, 9); return s;
  };
}
function face(x, d, ink = '#f0f0ec') { // Zifferblatt
  const c = C / 2; x.save(); x.translate(c, c); x.fillStyle = '#08090b'; x.beginPath(); x.arc(0, 0, c, 0, TAU); x.fill(); x.strokeStyle = '#33353a'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, c - 2, 0, TAU); x.stroke();
  if (d.red) { x.strokeStyle = '#d2241c'; x.lineWidth = 6; x.beginPath(); x.arc(0, 0, 55, ang(d.red[0]), ang(d.red[1])); x.stroke(); }
  x.strokeStyle = ink; for (let i = 0; i <= 8; i++) { const a = ang(i / 8), l = i % 4 ? 49 : 43; x.lineWidth = i % 4 ? 2 : 4; x.beginPath(); x.moveTo(Math.cos(a) * 58, Math.sin(a) * 58); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.stroke(); }
  x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 17px ' + F; d.marks.forEach((m, i) => { const a = ang(i / (d.marks.length - 1)); x.fillText(m, Math.cos(a) * 31, Math.sin(a) * 31 + (i === 1 && d.marks.length === 3 ? 2 : 0)); }); x.font = '700 16px ' + F; x.fillText(d.name, 0, 42); if (d.unit) { x.font = '600 11px ' + F; x.fillStyle = '#b9bbc0'; x.fillText(d.unit, 0, 55); } x.restore();
}
export function auxDials(aux, spec, needle = '#ff7a1e', ink) {
  const list = aux.list.map((d) => ({ ...d })), group = frame(aux.at, aux.n); let cx = 0, cy = 0; for (const d of list) { d.s = d.k === 'gauge' ? 1 : 2; if (cx + d.s > 4) { cx = 0; cy++; } d.u = cx * C; d.v = cy * C; cx += d.s; }
  const W = 4 * C, H = (cy + 1) * C, cv = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, c = cv(), bg = cv(), x = c.getContext('2d'), b = bg.getContext('2d'), tex = new THREE.CanvasTexture(c), sense = senses(); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  for (const d of list) {
    if (d.k === 'gauge') { b.save(); b.translate(d.u, d.v); face(b, d, ink); b.restore(); }
    const w = d.k === 'gauge' ? d.r * 2 : d.w, h = d.k === 'gauge' ? d.r * 2 : d.h, g = d.k === 'gauge' ? new THREE.CircleGeometry(d.r, 40) : new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, ph = d.k === 'gauge' ? C : Math.min(C, Math.round(2 * C * h / w)); d.ph = ph;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (d.u + uv.getX(i) * d.s * C) / W, 1 - (d.v + (1 - uv.getY(i)) * ph) / H);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, color: d.k === 'gauge' ? 0xb8b8b8 : 0xffffff, fog: false })); m.position.set(d.x, d.y, d.z); group.add(m);
  }
  return { group, draw(car, dt) {
    const s = sense(car, spec, dt), r = car.dmg.wreck ? 0 : car.rpm / spec.rpm[1]; x.drawImage(bg, 0, 0);
    for (const d of list) {
      x.save(); x.translate(d.u, d.v);
      if (d.k === 'gauge') { x.translate(C / 2, C / 2); x.rotate(ang(s[d.f])); x.fillStyle = needle; x.beginPath(); x.moveTo(-12, -4); x.lineTo(50, -1.4); x.lineTo(50, 1.4); x.lineTo(-12, 4); x.fill(); x.fillStyle = '#1b1c20'; x.beginPath(); x.arc(0, 0, 9, 0, TAU); x.fill(); }
      else if (d.k === 'leds') { x.fillStyle = '#0a0b0d'; x.fillRect(0, 0, 2 * C, d.ph); const n = 10, up = (spec.up || spec.rpm[1] * 0.9) / spec.rpm[1], k = Math.floor((r - up + 0.24) / 0.24 * n); for (let i = 0; i < n; i++) { const on = i < k, col = i < 4 ? ['#2bd35c', '#10331b'] : i < 7 ? ['#ffc428', '#3a2e0c'] : ['#ff3b28', '#3b110d']; x.fillStyle = col[on ? 0 : 1]; x.beginPath(); x.arc((i + 0.5) * 2 * C / n, d.ph / 2, Math.min(d.ph * 0.36, 9), 0, TAU); x.fill(); } }
      else { x.fillStyle = '#0b1512'; x.fillRect(0, 0, 2 * C, d.ph); x.textBaseline = 'middle'; x.fillStyle = '#d8f3df'; x.textAlign = 'left'; x.font = '700 54px ' + F; x.fillText(car.held ? 'N' : car.gear < 0 ? 'R' : String(Math.max(1, car.gear)), 18, d.ph * 0.4); x.textAlign = 'right'; x.fillText(String(Math.round(Math.abs(car.fwd) * 3.6)), 2 * C - 62, d.ph * 0.4); x.font = '600 18px ' + F; x.fillText('km/h', 2 * C - 14, d.ph * 0.5);
        x.fillStyle = '#7fa88b'; x.textAlign = 'left'; x.fillText(`Oil ${(s.oil * 8).toFixed(1)} bar`, 18, d.ph - 20); x.textAlign = 'right'; x.fillText(`Air ${(s.air * 12).toFixed(1)} bar`, 2 * C - 14, d.ph - 20); }
      x.restore();
    }
    tex.needsUpdate = true;
  }, free() { tex.dispose(); } };
}
