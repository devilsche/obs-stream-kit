/* Race – Häuser und Versorgungskiste aus models/village.glb (scripts/build_race_village.mjs). Fehlt die Datei, bleibt alles wie ohne sie.
 *   cargo(g, shade)                       → () => Kiste als Netz (1,8 m breit, steht auf y = 0), oder null
 *   hamlet({ T, scene, gnd, g, shade, free, taken })   stellt Häuser mit dem Eingang zur Strecke; free(x, z, abstand) prüft den Platz, belegte Kreise kommen nach taken */
import * as THREE from 'three';
// verdichtete Koordinaten in Meter umrechnen
function real(g, name) {
  let o = null; g.scene.updateMatrixWorld(true); g.scene.traverse((m) => { if (!o && m.isMesh && (m.name === name || m.parent.name === name)) o = m; }); if (!o) return null;
  const q = o.geometry.clone(), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld); for (const k of ['position', 'normal']) { const a = q.attributes[k], A = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (k === 'position') v.applyMatrix4(o.matrixWorld); else v.applyMatrix3(nm).normalize(); v.toArray(A, i * 3); } q.setAttribute(k, new THREE.BufferAttribute(A, 3)); }
  q.computeBoundingBox(); q.computeBoundingSphere(); return { geo: q, src: o.material };
}
const dress = (m, shade, tone = 1) => { const n = shade(new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, roughness: m.roughness, side: THREE.DoubleSide })); n.color.setScalar(tone); return n; };
export function cargo(g, shade) {
  const c = g && real(g, 'crate'); if (!c) return null; const mat = dress(c.src, shade); mat.side = THREE.FrontSide; return () => { const m = new THREE.Mesh(c.geo, mat); m.castShadow = m.receiveShadow = true; return m; };
}
export function hamlet({ T, scene, gnd, g, shade, free, taken }) {
  const kinds = []; for (let i = 0; ; i++) { const h = g && real(g, 'house' + i); if (!h) break; h.box = h.geo.boundingBox; kinds.push(h); } if (!kinds.length) return [];
  const mat = dress(kinds[0].src, shade, 1.15), out = [], gap = 34; let seed = 41, n = 0; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 210; i < T.N - 190; i += 9) for (const sd of r() < 0.5 ? [-1, 1] : [1, -1]) {
    if (out.length >= 16) return out; const h = kinds[n % kinds.length], dx = h.box.max.x - h.box.min.x, dz = h.box.max.z - h.box.min.z, R = Math.hypot(dx, dz) / 2, off = T.rail(i, sd) + 9 + dx / 2 + r() * 10, q = sd * off, x = T.X[i] - T.TZ[i] * q, z = T.Z[i] + T.TX[i] * q;
    if (!free(x, z, Math.max(dx, dz) / 2 + 6) || out.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < gap * gap) || taken.some(([a, b, c]) => (a - x) ** 2 + (b - z) ** 2 < (Math.sqrt(c) + R) ** 2)) continue;
    const ry = Math.atan2(T.TX[i], T.TZ[i]) + (sd > 0 ? Math.PI : 0) + (r() - 0.5) * 0.24, c = Math.cos(ry), s = Math.sin(ry); let lo = 1e9, hi = -1e9; for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) { const u = a * dx, w = b * dz, y = gnd(x + u * c + w * s, z - u * s + w * c); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    if (hi - lo > Math.min(2.6, -h.box.min.y + 0.4) || Math.abs(hi - T.Y[i]) > 9) continue;   // steht gerade, ohne Loch unter der Wand
    const m = new THREE.Mesh(h.geo, mat); m.position.set(x, lo + (hi - lo) * 0.75, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); taken.push([x, z, R * R]); out.push({ x, z, i, sd, kind: n % kinds.length, y: m.position.y }); n++;
  }
  return out;
}
