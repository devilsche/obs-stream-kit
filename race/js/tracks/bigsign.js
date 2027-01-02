/* Race – riesige weiße Buchstaben am Berghang, wie das Wahrzeichen über Los Angeles, hier mit dem Namen des Streamers.
 *   bigSign({ kit, text, path, face })   path = [[x, z], …] Linie am Hang von links nach rechts, face = [x, z] Punkt, zu dem sie schauen
 *   signText()                           Text aus window.__RACE_NET__.sign (app/views_race_net.py) oder ?sign=, leer = kein Schriftzug
 * Die Buchstaben entstehen aus der Schrift: Umriss zeilenweise abgetastet und als Körper gebaut, dahinter ein Gerüst bis in den Boden. */
import { P } from '../core.js';
export const signText = () => String(window.__RACE_NET__?.sign || P.get('sign') || '').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 12);

const ROWS = 84, DEEP = 2.2;
function glyph(ch) {   // Läufe je Zeile: [Zeile von unten, links, rechts] in Einheiten der Versalhöhe
  const S = 240, c = document.createElement('canvas'); c.width = S * 2; c.height = S * 2; const x = c.getContext('2d', { willReadFrequently: true }); x.font = `900 ${S}px "DM Sans", Arial, sans-serif`; const cap = x.measureText('H').actualBoundingBoxAscent, base = S * 1.4; x.fillText(ch, S * 0.3, base);
  const d = x.getImageData(0, 0, c.width, c.height).data, runs = []; let lo = 1e9, hi = -1e9;
  for (let r = -Math.round(ROWS * 0.3); r < ROWS * 1.15; r++) { const y = Math.round(base - (r + 0.5) / ROWS * cap); if (y < 0 || y >= c.height) continue; let a = -1; for (let u = 0; u <= c.width; u++) { const on = u < c.width && d[(u + y * c.width) * 4 + 3] > 127; if (on && a < 0) a = u; else if (!on && a >= 0) { runs.push([r / ROWS, a / cap, u / cap]); lo = Math.min(lo, a / cap); hi = Math.max(hi, u / cap); a = -1; } } }
  const foot = runs.length ? Math.min(...runs.map((q) => q[0])) : 0; return { w: hi - lo, runs: runs.map(([y, a, b]) => [y - Math.min(0, foot), a - lo, b - lo]) };
}

export function bigSign({ kit, text, path, face, high = 36 }) {
  const { THREE, scene, gnd, mt } = kit, L = [...text].map(glyph).filter((g) => g.runs.length); if (!L.length) return null;
  const seg = path.slice(1).map((p, k) => Math.hypot(p[0] - path[k][0], p[1] - path[k][1])), len = seg.reduce((a, b) => a + b, 0), gap = 0.24, units = L.reduce((a, g) => a + g.w, 0) + gap * (L.length - 1), H = Math.min(high, len / units);
  const on = (s) => { let k = 0; while (k < seg.length - 1 && s > seg[k]) s -= seg[k++]; const t = s / seg[k]; return [path[k][0] + (path[k + 1][0] - path[k][0]) * t, path[k][1] + (path[k + 1][1] - path[k][1]) * t]; };
  const pos = [], nor = [], poles = [], up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), v = new THREE.Vector3(), nm = new THREE.Vector3();
  const box = (x0, x1, y0, y1, z0, z1, M, ends = true) => { const q = (a, b, c, d, n) => { nm.set(...n).transformDirection(M); for (const p of [a, b, c, a, c, d]) { v.set(...p).applyMatrix4(M); pos.push(v.x, v.y, v.z); nor.push(nm.x, nm.y, nm.z); } };
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]); q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]); if (ends) { q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]); q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]); } };
  let s = (len - units * H) / 2;
  L.forEach((g, n) => {
    const w = g.w * H, [x, z] = on(s + w / 2); s += w + gap * H; const yaw = Math.atan2(face[0] - x, face[1] - z) + (n % 3 - 1) * 0.05, ux = Math.cos(yaw), uz = -Math.sin(yaw); let y = -1e9;
    for (let a = -1; a <= 1; a += 0.5) y = Math.max(y, gnd(x + ux * a * w / 2, z + uz * a * w / 2)); m.makeRotationY(yaw).setPosition(x, y + 0.6, z);
    for (const [r, a, b] of g.runs) box(a * H - w / 2, b * H - w / 2, r * H, (r + 1.02 / ROWS) * H, -DEEP / 2, DEEP / 2, m);
    // Gerüst: je Buchstabe drei Ständer mit schrägen Streben nach hinten, alle bis unter den Boden
    for (let k = -1; k <= 1; k++) { const a = k * w * 0.36, fx = x + ux * a, fz = z + uz * a, bx = -Math.sin(yaw), bz = -Math.cos(yaw), g0 = gnd(fx + bx * 2, fz + bz * 2), back = H * 0.42, g1 = gnd(fx + bx * back, fz + bz * back), top = y + H * 0.72; poles.push([[fx + bx * 2, Math.min(g0, y) - 1, fz + bz * 2], [fx + bx * 2, top, fz + bz * 2]]); if (g1 < top) poles.push([[fx + bx * back, g1 - 1, fz + bz * back], [fx + bx * 1.6, top, fz + bz * 1.6]]); }
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); const mesh = new THREE.Mesh(geo, mt(0xf4f1e8, 0.85)); mesh.name = 'bigsign';
  const rods = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 1, 0.55), mt(0x4a4d50, 0.7, 0.4), poles.length), A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(); poles.forEach(([a, b], k) => { A.set(...a); B.set(...b); const l = A.distanceTo(B); Q.setFromUnitVectors(up, v.subVectors(B, A).normalize()); rods.setMatrixAt(k, m.compose(A.add(B).multiplyScalar(0.5), Q, nm.set(1, l, 1))); }); rods.computeBoundingSphere();
  scene.add(mesh, rods); return mesh;
}
