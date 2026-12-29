/* Race – Namensschilder über den anderen Fahrzeugen, auf einer eigenen Fläche über dem Bild.
 * Fährt die KI (nur Mehrspieler und Übertragung, c.bot), steht blass „BOT“ hinter dem Namen.
 * Ab 110 m blenden sie ein, ganz nah (unter 16 m) wieder aus, damit nichts die Sicht verdeckt. Für Vorlesehilfen stehen die Namen im Feld links. */
import * as THREE from 'three';
import { $, clamp } from './core.js';
const FAR = 110, FULL = 80, NEAR = 16, GONE = 6, P = new THREE.Vector3();
export function createTags(T) {
  const cv = $('tags'), x = cv.getContext('2d'), wide = new Map(); let dirty = false, w = 0, h = 0, px = 1;
  const clear = () => { if (dirty) x.clearRect(0, 0, cv.width, cv.height); dirty = false; };
  function size() { px = Math.min(2, devicePixelRatio || 1); w = innerWidth; h = innerHeight; cv.width = Math.round(w * px); cv.height = Math.round(h * px); wide.clear(); dirty = false; }
  function draw(cars, me, cam, on, all) {
    clear(); if (!on || !me) return; const list = [];
    for (const c of cars) {
      if ((c === me && !all) || !c.model) continue; const d = cam.position.distanceTo(c.model.root.position); if (d > FAR || d < GONE) continue;
      let s = Math.abs(c.loc.s - me.loc.s); if (s > T.length / 2) s = T.length - s; if (s > FAR * 1.4) continue;      // nur auf demselben Streckenstück, nicht durch den Wald
      P.copy(c.model.root.position); P.y += c.dims.box.y1 + 0.4; P.project(cam); if (P.z > 1 || Math.abs(P.x) > 1.1 || Math.abs(P.y) > 1.1) continue;
      list.push([d, (P.x + 1) / 2 * w, (1 - P.y) / 2 * h - (all ? h * 0.045 : 0), clamp((FAR - d) / (FAR - FULL), 0, 1) * clamp((d - GONE) / (NEAR - GONE), 0, 1), c]);
    }
    if (!list.length) return; dirty = true; list.sort((a, b) => a[0] - b[0]); const put = []; x.setTransform(px, 0, 0, px, 0, 0); x.textBaseline = 'middle';
    for (const [d, sx, sy, a, c] of list) {
      const f = Math.round(clamp(17 - d * 0.05, 12, 16)), key = f + c.name; x.font = `600 ${f}px "DM Sans", Arial, sans-serif`; if (!wide.has(key)) wide.set(key, x.measureText(c.name).width);
      const m = c.bot ? f * 2.3 : 0, b = wide.get(key) + f * 1.5 + m, t = f * 1.65, l = sx - b / 2; let y = sy - t, n = 0;
      // nahe Schilder zuerst; was sich überdecken würde, rückt nach oben, ab der vierten Lage entfällt es
      for (let hit = true; hit && n < 4;) { hit = put.some((r) => l < r[2] && l + b > r[0] && y < r[3] && y + t > r[1]); if (hit) { y -= t + 3; n++; } } if (n > 3) continue; put.push([l, y, l + b, y + t]);
      x.globalAlpha = a; x.fillStyle = 'rgba(14,15,20,.78)'; x.beginPath(); x.roundRect(l, y, b, t, 3); x.fill(); if (!n) { x.beginPath(); x.moveTo(sx - 4, y + t); x.lineTo(sx + 4, y + t); x.lineTo(sx, y + t + 5); x.fill(); }
      x.fillStyle = c.remote ? '#7fb6ff' : '#f2b705'; x.fillRect(l, y + 3, 3, t - 6); x.fillStyle = '#f5f5f7'; x.fillText(c.name, l + f * 0.85, y + t / 2 + 0.5); if (m) { x.globalAlpha = a * 0.62; x.font = `700 ${Math.round(f * 0.76)}px "DM Sans", Arial, sans-serif`; x.fillText('BOT', l + f * 1.35 + wide.get(key), y + t / 2 + 0.5); }
    }
    x.globalAlpha = 1; x.setTransform(1, 0, 0, 1, 0, 0);
  }
  size(); return { draw, size, clear };
}
