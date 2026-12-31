/* Race – freie Lackfläche von oben: wo auf Haube oder Dach Platz für einen Aufkleber ist.
 *   deck(tpl, part)                      → Raster des Autos von oben (einmal je Modell); part(o) = Name des Fahrzeugteils
 *   free(raster, { z, w }, blocked = []) → { x, z, w }: Mitte und Kantenlänge in Metern. z, w = Wunsch auf der Haube;
 *                                          blocked = [[x0, x1, z0, z1], …] von Aufbauten verdeckt (Waffen, Kompressor)
 * Frei heißt: oberste Fläche ist Lack und glatt. Hutzen, Gitter und Kanten machen eine Zelle unbrauchbar. Reicht die Haube nicht, kommt das Dach dran. */
import * as THREE from 'three';
const C = 0.03, MIN = 0.34, STEP = 0.022;
export function deck(tpl, part) {
  if (tpl.deck) return tpl.deck; const b = tpl.box, nx = Math.ceil(2 * b.x / C), nz = Math.ceil((b.z1 - b.z0) / C), Y = new Float32Array(nx * nz).fill(-9), O = new Uint8Array(nx * nz), P = [0, 1, 2].map(() => new THREE.Vector3());
  tpl.scene.getObjectByName('lod0').traverse((o) => {
    if (!o.isMesh || !/^body/.test(part(o)) || o.material.userData.inner) return; const p = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : p.count, own = o.userData.role === 'paint' ? 1 : o.userData.role === 'glass' ? 2 : 3;
    for (let i = 0; i < n; i += 3) {
      P.forEach((q, k) => { q.fromBufferAttribute(p, I ? I.getX(i + k) : i + k); if (!o.userData.flat) q.applyMatrix4(o.matrixWorld); }); const [a, d, e] = P.map((q) => [(q.x + b.x) / C - 0.5, (q.z - b.z0) / C - 0.5, q.y]), D = (d[0] - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (d[1] - a[1]); if (Math.abs(D) < 1e-5) continue;
      for (let z = Math.max(0, Math.ceil(Math.min(a[1], d[1], e[1]))); z <= Math.min(nz - 1, Math.max(a[1], d[1], e[1])); z++) for (let x = Math.max(0, Math.ceil(Math.min(a[0], d[0], e[0]))); x <= Math.min(nx - 1, Math.max(a[0], d[0], e[0])); x++) {
        const u = ((x - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (z - a[1])) / D, v = ((d[0] - a[0]) * (z - a[1]) - (x - a[0]) * (d[1] - a[1])) / D; if (u < -0.01 || v < -0.01 || u + v > 1.01) continue; const y = a[2] + u * (d[2] - a[2]) + v * (e[2] - a[2]), k = z * nx + x; if (y > Y[k]) { Y[k] = y; O[k] = own; } } }
  });
  let glass = -1; const mid = Math.floor(nx / 2); for (let z = nz - 1; z >= 0 && glass < 0; z--) { let n = 0; for (let x = mid - 6; x <= mid + 6; x++) if (O[z * nx + x] === 2) n++; if (n > 8) glass = z; }   // Unterkante der Frontscheibe
  const ok = new Uint8Array(nx * nz), low = b.y0 + (b.y1 - b.y0) * 0.38; for (let z = 1; z < nz - 1; z++) for (let x = 1; x < nx - 1; x++) { const k = z * nx + x, y = Y[k]; if (O[k] === 1 && y > low && [k - 1, k + 1, k - nx, k + nx].every((j) => O[j] === 1 && Math.abs(Y[j] - y) < STEP)) ok[k] = 1; }
  return (tpl.deck = { nx, nz, ok, glass, x: b.x, z0: b.z0 });
}
export function free(R, want, blocked = []) {
  const { nx, nz, glass } = R, ok = blocked.length ? R.ok.slice() : R.ok, cx = (v) => (v + R.x) / C, cz = (v) => (v - R.z0) / C;
  for (const [x0, x1, z0, z1] of blocked) for (let z = Math.max(0, Math.floor(cz(z0))); z <= Math.min(nz - 1, cz(z1)); z++) for (let x = Math.max(0, Math.floor(cx(x0))); x <= Math.min(nx - 1, cx(x1)); x++) ok[z * nx + x] = 0;
  const S = new Int32Array((nx + 1) * (nz + 1)); for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) S[(z + 1) * (nx + 1) + x + 1] = ok[z * nx + x] + S[z * (nx + 1) + x + 1] + S[(z + 1) * (nx + 1) + x] - S[z * (nx + 1) + x];
  const seek = (from, to, max, zw) => { let best = null, top = -9; for (let n = Math.round(max / C); n * C >= 0.24; n--) for (let z = Math.max(0, from); z + n <= to; z++) for (let x = 0; x + n <= nx; x++) {
    if (S[(z + n) * (nx + 1) + x + n] - S[z * (nx + 1) + x + n] - S[(z + n) * (nx + 1) + x] + S[z * (nx + 1) + x] < n * n * 0.97) continue; const mx = (x + n / 2) * C - R.x, mz = (z + n / 2) * C + R.z0, s = n * C - 0.45 * Math.abs(mx) - 0.2 * Math.abs(mz - zw); if (s > top) { top = s; best = { x: Math.abs(mx) < C ? 0 : mx, z: mz, w: n * C }; } } return best; };
  const hood = glass > 0 ? seek(glass, nz, Math.max(0.5, want.w * 1.1), want.z) : null; if (hood && hood.w >= MIN) return hood;
  const roof = seek(0, glass > 0 ? glass : nz, 0.8, R.z0 + (glass > 0 ? glass * C - 0.75 : nz * C / 2)); return roof && roof.w >= MIN ? roof : hood || { x: 0, z: want.z, w: want.w };
}
