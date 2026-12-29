/* Race – Bandtacho: waagerechte Skala mit wanderndem Zeiger, wie in amerikanischen Wagen der späten Fünfziger und Sechziger (Impala, Eldorado).
 *   stripDial({ max, at, n, w, h, ink, bow }, Zeigerfarbe) → { group, draw(car), free }     at = Mitte, n = Blickrichtung, w × h in Metern; bow = Wölbung der Skala (0…1) */
import * as THREE from 'three';
import { frame } from './dash-aux.js';
const F = '"DM Sans", Arial, sans-serif';
export function stripDial({ max = 240, at, n, w, h, ink = '#f2efe4', bow = 0 }, needle) {
  const W = 1024, H = Math.round(W * h / w), cv = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, c = cv(), bg = cv(), x = c.getContext('2d'), b = bg.getContext('2d'), tex = new THREE.CanvasTexture(c), group = frame(at, n); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const X = (v) => W * (0.045 + 0.91 * v / max), Y = (v) => bow * H * (2 * v / max - 1) ** 2, base = H * 0.52;
  b.fillStyle = '#07080a'; b.fillRect(0, 0, W, H); b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillStyle = b.strokeStyle = ink;
  for (let v = 0; v <= max; v += 5) { const big = v % 20 === 0; b.lineWidth = big ? 6 : 3; b.beginPath(); b.moveTo(X(v), base + Y(v)); b.lineTo(X(v), base + Y(v) + H * (big ? 0.2 : v % 10 ? 0.09 : 0.14)); b.stroke(); if (big) { b.font = `700 ${Math.round(Math.min(H * 0.27, 33))}px ` + F; b.fillText(String(v), X(v), base * 0.52 + Y(v)); } }
  b.font = `600 ${Math.round(Math.min(H * 0.15, 24))}px ` + F; b.fillStyle = '#c4c2b8'; b.fillText('km/h', W / 2, H * 0.9);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: 0xb8b8b8, fog: false })); group.add(m);
  return { group, draw(car) { const v = Math.min(max, Math.abs(car.fwd) * 3.6), p = X(v); x.drawImage(bg, 0, 0); x.fillStyle = needle; x.fillRect(p - 5, H * 0.08, 10, H * 0.8); x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(p + 5, H * 0.08, 3, H * 0.8); tex.needsUpdate = true; }, free() { tex.dispose(); } };
}
