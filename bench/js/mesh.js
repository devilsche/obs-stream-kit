/* Prüfstand – Oberfläche eines Autos: schnelle Strahlen gegen die Dreiecke (Raster aus 12-cm-Würfeln). Koordinaten wie im Spiel: x rechts, y oben, z vorne. */
import { Vector3 } from 'three';
const C = 0.12, key = (x, y, z) => (x + 512) + (y + 512) * 1024 + (z + 512) * 1048576;
export class Shell {
  /** root = Teil des Modells; frame = Matrix von Welt in den Raum des Teils (für die Tür), sonst Welt */
  constructor(meshes, toLocal = null) {
    const tri = []; const a = new Vector3();
    for (const m of meshes) { m.updateWorldMatrix(true, false); const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count; for (let i = 0; i < n; i++) { a.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld); if (toLocal) a.applyMatrix4(toLocal); tri.push(a.x, a.y, -a.z); } }
    this.t = new Float32Array(tri); this.g = new Map(); const t = this.t, f = (v) => Math.floor(v / C);
    for (let i = 0; i < t.length; i += 9) { const lo = [0, 1, 2].map((k) => f(Math.min(t[i + k], t[i + 3 + k], t[i + 6 + k]) - 1e-4)), hi = [0, 1, 2].map((k) => f(Math.max(t[i + k], t[i + 3 + k], t[i + 6 + k]) + 1e-4)); for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = key(x, y, z), l = this.g.get(k); if (l) l.push(i); else this.g.set(k, [i]); } }
  }
  /** erster Treffer auf der Strecke a → b: Anteil 0–1 oder null */
  hit(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d), n = Math.max(1, Math.ceil(len / (C * 0.45))); let best = null, last = null; const seen = new Set();
    for (let s = 0; s <= n; s++) { const u = s / n, k = key(Math.floor((a[0] + d[0] * u) / C), Math.floor((a[1] + d[1] * u) / C), Math.floor((a[2] + d[2] * u) / C)); if (k === last) continue; last = k; for (const i of this.g.get(k) || []) { if (seen.has(i)) continue; seen.add(i); const h = this.#ray(a, d, i); if (h !== null && (best === null || h < best)) best = h; } if (best !== null && best < u - 0.1) break; }
    return best;
  }
  #ray(o, d, i) { const t = this.t, e1 = [t[i + 3] - t[i], t[i + 4] - t[i + 1], t[i + 5] - t[i + 2]], e2 = [t[i + 6] - t[i], t[i + 7] - t[i + 1], t[i + 8] - t[i + 2]], p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]; if (Math.abs(det) < 1e-12) return null; const s = [o[0] - t[i], o[1] - t[i + 1], o[2] - t[i + 2]], u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det; if (u < 0 || u > 1) return null; const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det; if (v < 0 || u + v > 1) return null; const h = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det; return h >= 0 && h <= 1 ? h : null; }
  /** Höhe der Oberfläche unter (x, von, z), null = nichts */
  top(x, z, from = 3, to = -2) { const h = this.hit([x, from, z], [x, to, z]); return h === null ? null : from + (to - from) * h; }
}
