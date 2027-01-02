/* Race – kleine Anzeigen im Cockpit, die mitlaufen: Rundinstrumente (Öl, Wasser, Tank, Luft, Ladedruck), Schaltlampen und
 * ein Textfeld für Gang und Tempo. Eine gemeinsame Leinwand, Lage in einem Rahmen vor der Tafel.
 *   aux: { at, n, list: [{ k: 'gauge', f, name, marks, red: [von, bis], x, y, z, r } | { k: 'leds', x, y, z, w, h } | { k: 'lcd', x, y, z, w, h }] }
 *   at = Mitte der Tafel, n = Blickrichtung (Autoachsen); x nach rechts, y nach oben, z zum Fahrer hin (Meter); yaw dreht eine einzelne Uhr nach rechts (Bogenmaß)
 *   auxDials(aux, spec) → { group, draw(car, dt), free } */
import * as THREE from 'three';
import { dialSet } from './gauge.js';
const TAU = Math.PI * 2, C = 128, F = '"DM Sans", Arial, sans-serif', ang = (v) => (150 + 240 * Math.max(0, Math.min(1, v))) * Math.PI / 180;
// Rahmen vor einer Tafel: +z zum Fahrer, +x von ihm aus nach rechts
export function frame(at, n) { const g = new THREE.Group(); g.position.set(...at); g.lookAt(at[0] + n[0], at[1] + n[1], at[2] + n[2]); return g; }
// Anzeigewerte 0..1: träge wie echte Zeiger, Luft fällt mit jedem Bremsen, Wasser steigt mit Last und Schaden am Motor
function senses() {
  const s = { oil: 0, water: 0.3, fuel: 0.82, air: 0.86, boost: 0, rpm: 0 }; return (car, spec, dt) => {
    const w = car.dmg.wreck, r = w ? 0 : Math.min(1, car.rpm / spec.rpm[1]), g = w ? 0 : car.gas || 0, hurt = car.dmg.zone?.[spec.mid ? 1 : 0] || 0, to = (k, v, t) => { s[k] += (v - s[k]) * Math.min(1, dt / t); };
    to('oil', w ? 0 : (0.3 + 0.42 * r) * (1 - hurt * 0.6), 0.25); to('water', 0.46 + g * r * 0.1 + hurt * 0.45, 14); to('boost', g * Math.min(1, r * 1.5) * 0.86, 0.35); to('air', (car.brake || 0) > 0.1 ? 0.6 : 0.88, (car.brake || 0) > 0.1 ? 5 : 7); to('fuel', 0.82, 9); s.rpm = w ? 0 : car.rpm / (spec.dial || spec.rpm[1]); return s;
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
  const W = 4 * C, H = (cy + 1) * C, cv = () => { const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; c.getContext('2d').scale(2, 2); return c; }, wrap = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, bg = cv(), b = bg.getContext('2d'), bgTex = wrap(bg), lcd = list.some((d) => d.k === 'lcd'), c = lcd ? cv() : null, x = c?.getContext('2d'), tex = lcd ? wrap(c) : null, sense = senses(), set = dialSet(); let wait = 0, was = '';
  for (const d of list) {
    const f = new THREE.Group(); f.position.set(d.x, d.y, d.z); if (d.yaw) f.rotation.y = d.yaw; group.add(f);
    if (d.k === 'gauge') { b.save(); b.translate(d.u, d.v); face(b, d, ink); b.restore(); set.face(f, d.r, bgTex, [d.u / W, (d.u + C) / W, 1 - (d.v + C) / H, 1 - d.v / H]); set.ring(f, d.r); set.glass(f, d.r * 0.99); d.hand = set.hand(f, d.r, { color: needle, from: -0.19, to: 0.78, w: 0.05 }); continue; }
    if (d.k === 'leds') { const n = 10, r = Math.min(d.h * 0.38, d.w / n * 0.4); f.add(new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), new THREE.MeshBasicMaterial({ color: 0x07080a, fog: false }))); d.lamp = set.lamps(f, Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) / n - 0.5) * d.w, y: 0, r }))); d.on = -1; continue; }
    const g = new THREE.PlaneGeometry(d.w, d.h), uv = g.attributes.uv; d.ph = Math.min(C, Math.round(2 * C * d.h / d.w)); for (let i = 0; i < uv.count; i++) uv.setXY(i, (d.u + uv.getX(i) * d.s * C) / W, 1 - (d.v + (1 - uv.getY(i)) * d.ph) / H);
    f.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, fog: false }))); set.glass(f, [d.w, d.h], 0.0012);
  }
  set.close(group);
  return { group, draw(car, dt) {
    const s = sense(car, spec, dt), r = car.dmg.wreck ? 0 : car.rpm / spec.rpm[1];
    for (const d of list) {
      if (d.k === 'gauge') d.hand(ang(s[d.f]), dt);
      else if (d.k === 'leds') { const n = 10, up = (spec.up || spec.rpm[1] * 0.9) / spec.rpm[1], k = Math.max(0, Math.min(n, Math.floor((r - up + 0.24) / 0.24 * n))); if (k === d.on) continue; d.on = k; for (let i = 0; i < n; i++) d.lamp(i, (i < 4 ? ['#2bd35c', '#0c2413'] : i < 7 ? ['#ffc428', '#2a210a'] : ['#ff3b28', '#2b0d0a'])[i < k ? 0 : 1]); }
    }
    if (!lcd || (wait -= dt) > 0) return; wait = 1 / 20; const gear = car.held ? 'N' : car.gear < 0 ? 'R' : String(Math.max(1, car.gear)), v = String(Math.round(Math.abs(car.fwd) * 3.6)), oil = (s.oil * 8).toFixed(1), airp = (s.air * 12).toFixed(1), key = [gear, v, oil, airp].join(); if (key === was) return; was = key;
    for (const d of list) if (d.k === 'lcd') {
      x.save(); x.translate(d.u, d.v); x.fillStyle = '#0b1512'; x.fillRect(0, 0, 2 * C, d.ph); x.textBaseline = 'middle'; x.fillStyle = '#d8f3df'; x.textAlign = 'left'; x.font = '700 54px ' + F; x.fillText(gear, 18, d.ph * 0.4); x.textAlign = 'right'; x.fillText(v, 2 * C - 62, d.ph * 0.4); x.font = '600 18px ' + F; x.fillText('km/h', 2 * C - 14, d.ph * 0.5);
      x.fillStyle = '#7fa88b'; x.textAlign = 'left'; x.fillText(`Oil ${oil} bar`, 18, d.ph - 20); x.textAlign = 'right'; x.fillText(`Air ${airp} bar`, 2 * C - 14, d.ph - 20); x.restore();
    }
    tex.needsUpdate = true;
  }, free() { tex?.dispose(); bgTex.dispose(); set.free(); } };
}
