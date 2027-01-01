/* Race – Scheibenwischer: Arm und Blatt folgen der gewölbten Frontscheibe; bei Regen laufen sie, bei Tempo schneller. Lage je Auto: wipers-data.js (gemessen, scripts/build_race_wipers.mjs).
 *   strip(id, mesh)          starre Wischer des Modells aus einem Netz nehmen (einmal beim Laden)
 *   createWipers(id, mat) →  { root, u, set(dt, tempo, an, sichtbar) → 1 beim Umkehren, free }   u = Uniforms für die Tropfen auf dem Glas (weather.js), null = Auto ohne Wischer */
import * as THREE from 'three';
import { WIPERS } from './wipers-data.js';
import { still } from './core.js';
const TAU = Math.PI * 2, RAD = Math.PI / 180, SEG = 12, bow = (k, u, v) => { const a = Math.sqrt(u * u + 1e-4); return k[0] + k[1] * a + k[2] * u * u + k[3] * v + k[4] * v * v + k[5] * u * u * v + k[6] * a * v + k[7] * u ** 4; };
export function strip(id, o) {
  const D = WIPERS[id], g = o.geometry, I = g.index; if (!D?.cut || !I) return; const p = g.attributes.position, P = new THREE.Vector3(), out = []; o.updateWorldMatrix(true, false);
  const B = D.cut, hit = new Uint32Array(p.count * 2); let any = false; for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i); if (!o.userData.flat) P.applyMatrix4(o.matrixWorld); for (let b = 0; b < B.length && b < 64; b++) { const c = B[b]; if (P.x > c[0] && P.x < c[1] && P.y > c[2] && P.y < c[3] && P.z > c[4] && P.z < c[5]) { hit[i * 2 + (b >> 5)] |= 1 << (b & 31); any = true; } } } if (!any) return;
  for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2); if (!(hit[a * 2] & hit[b * 2] & hit[c * 2]) && !(hit[a * 2 + 1] & hit[b * 2 + 1] & hit[c * 2 + 1])) out.push(a, b, c); } if (out.length !== I.count) g.setIndex(out);
}
// Teile als Querschnitte entlang des Arms: [r, quer, hoch] je Ring; r läuft vom Lager zur Spitze. lift = Höhe über dem Glas
const RING = [[-1, 0], [-0.7, 1], [0.7, 1], [1, 0], [0.5, -0.4], [-0.5, -0.4]];
function shape(L, b, base) {
  const P = [], I = [], m0 = L - b, mid = m0 + b * 0.5, add = (rows) => { const n0 = P.length / 5, k = RING.length; for (const [r, s, h, w, t] of rows) for (const [x, y] of RING) P.push(r, s + x * w, h + y * t, x, y * 1.2); for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < k; j++) { const a = n0 + i * k + j, c = n0 + i * k + (j + 1) % k; I.push(a, c, a + k, c, c + k, a + k); } for (const e of [0, rows.length - 1]) for (let j = 1; j < k - 1; j++) { const a = n0 + e * k; e ? I.push(a, a + j, a + j + 1) : I.push(a, a + j + 1, a + j); } };
  const rub = [], rail = []; for (let i = 0; i <= SEG; i++) { const r = m0 + b * i / SEG, e = Math.min(1, Math.min(i, SEG - i) / 2 + 0.55); rub.push([r, 0, 0.005, 0.0028, 0.006]); rail.push([r, 0, 0.0125, 0.0075 * e, 0.0042]); }
  add(rub); add(rail); add([[mid - 0.035, 0, 0.018, 0.007, 0.006], [mid, 0, 0.021, 0.0085, 0.008], [mid + 0.03, 0, 0.018, 0.006, 0.006]]);   // Gummi, Schiene, Halter
  const arm = [], off = Math.min(0.03, b * 0.05); for (let i = 0; i <= 10; i++) { const t = i / 10; arm.push([0.01 + (mid - 0.01) * t, off * Math.sin(Math.PI * t), (base + 0.014) * (1 - t) ** 2 + 0.03 * 2 * t * (1 - t) + 0.027 * t * t + 0.004, 0.0095 - 0.0045 * t, 0.0055 - 0.002 * t]); } add(arm);
  // Lager: kurzer Stumpf, der im Blech steckt
  const n0 = P.length / 5, k = 14; for (const [h, r] of [[base - 0.05, 0.013], [base + 0.006, 0.013], [base + 0.02, 0.0125], [base + 0.026, 0.008]]) for (let j = 0; j < k; j++) { const a = j / k * TAU; P.push(r * Math.cos(a), r * Math.sin(a), h, NaN, a); } for (let i = 0; i < 3; i++) for (let j = 0; j < k; j++) { const a = n0 + i * k + j, c = n0 + i * k + (j + 1) % k; I.push(a, c, a + k, c, c + k, a + k); } for (let j = 1; j < k - 1; j++) I.push(n0 + 3 * k, n0 + 3 * k + j, n0 + 3 * k + j + 1);
  return { P, I };
}
export function createWipers(id, mat) {
  const D = WIPERS[id]; if (!D) return null; const { o, v: V, k, w: L } = D, N = [-V[1], V[0]], root = new THREE.Group(), arms = L.map((w) => { const S = shape(w[2], w[3], w[7]), n = S.P.length / 5, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(w[4] < 0 ? S.I : S.I.map((_, i, A) => A[i - i % 3 + [0, 2, 1][i % 3]])); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.userData.role = 'wiper'; root.add(m); return { w, S, n, g }; }); root.name = 'wipers';
  const u = { wpO: { value: new THREE.Vector4(o[0], o[1], V[0], V[1]) }, wpA: { value: [0, 1].map((i) => new THREE.Vector4(...(L[i] || [0, 0, 0, 0]).slice(0, 4))) }, wpB: { value: [0, 1].map((i) => new THREE.Vector3(...(L[i] || [0, 0, 0, 0, 1, 0, 0]).slice(4, 7).map((x, j) => (j ? x * RAD : x)))) }, wpT: { value: new THREE.Vector3(0, 1.4, 0) } };
  let ph = 0, last = -1, run = false;
  const place = (a) => { for (const { w, S, n, g } of arms) { const th = (w[5] + (w[6] - w[5]) * a) * RAD, cx = -w[4] * Math.cos(th), cy = Math.sin(th), sx = w[4] * cy, sy = Math.cos(th), p = g.attributes.position.array, q = g.attributes.normal.array, E = S.P; for (let i = 0; i < n; i++) { const r = E[i * 5], s = E[i * 5 + 1], U = w[0] + r * cx + s * sx, W = w[1] + r * cy + s * sy, h = bow(k, U, W) + E[i * 5 + 2]; p[i * 3] = U; p[i * 3 + 1] = o[0] + V[0] * W + N[0] * h; p[i * 3 + 2] = o[1] + V[1] * W + N[1] * h; let nu, nv, nh; if (Number.isNaN(E[i * 5 + 3])) { const b = E[i * 5 + 4]; nu = Math.cos(b) * cx + Math.sin(b) * sx; nv = Math.cos(b) * cy + Math.sin(b) * sy; nh = 0.4; } else { nu = E[i * 5 + 3] * sx; nv = E[i * 5 + 3] * sy; nh = E[i * 5 + 4]; } const l = Math.hypot(nu, nv, nh) || 1; q[i * 3] = nu / l; q[i * 3 + 1] = (V[0] * nv + N[0] * nh) / l; q[i * 3 + 2] = (V[1] * nv + N[1] * nh) / l; } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; } };
  const set = (dt, v, on, near) => { // ein Hin und Her dauert 1,5 s, bei 200 km/h noch 1,0 s; ausgeschaltet laufen sie bis in die Ruhelage
    const T = 1.5 - 0.5 * Math.min(1, v / 55); let turn = 0; if (on && !still) run = true; if (run) { const old = ph; ph += dt / T; if (old < 0.5 && ph >= 0.5) turn = 1; if (ph >= 1) { turn = 1; ph = on ? ph % 1 : 0; if (!on) run = false; } }
    u.wpT.value.set(ph, T, run ? 1 : on ? 0.5 : 0); root.visible = near; if (near) { const a = 0.5 - 0.5 * Math.cos(ph * TAU); if (a !== last) { last = a; place(a); } } return turn; };
  const at = (p) => { ph = p; last = 0.5 - 0.5 * Math.cos(p * TAU); u.wpT.value.set(p, 1.5, 1); place(last); };   // Stellung von Hand, für Prüfbilder
  place(0); last = 0; return { root, u, set, at, free: () => arms.forEach((a) => a.g.dispose()) };
}
