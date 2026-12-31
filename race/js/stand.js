/* Race – Tribüne: Betonstufen mit Klappsitzen, Treppen, Geländer, Stahldach mit Trapezblech und sitzende oder stehende Zuschauer.
 *   createStand(T, k, q, { mt, sign, rand, title }) → Gruppe an Streckenpunkt k im Abstand q (q wie überall: + = rechts; −x zeigt immer zur Strecke)
 * Örtliche Achsen: −x zur Strecke, +z Fahrtrichtung; Meter. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shade } from './shade.js';
import { folk, folkTime, ready } from './folk.js';
import { still } from './core.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const L = 96, ROWS = 14, D = 0.86, H = 0.46, Y0 = 1.5, BAY = 12, TOP = Y0 + ROWS * H, BACK = ROWS * D + 1.6;
// Quader mit Texturkoordinaten in Metern
export function box(w, h, d, x, y, z, rz = 0) { const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let i = 0; i < 24; i++) { const s = S[i >> 2]; u.setXY(i, u.getX(i) * s[0] / 3, u.getY(i) * s[1] / 3); } if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; }
let lowN = 0;   // > 0: einfache Körper für Leute in der Ferne
export function rod(a, b, r0, r1 = r0, n = 6) { if (lowN) n = lowN; const d = V().subVectors(b, a), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, n, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; }
export const ball = (x, y, z, a, b = a, c = a, n = 8) => new THREE.SphereGeometry(1, lowN ? 5 : n, lowN ? 4 : Math.max(5, n - 2)).scale(a, b, c).translate(x, y, z);
export const tint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

function concrete(r) { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#a5a29a'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 5200; i++) { const v = r() > 0.5 ? 255 : 30; x.fillStyle = `rgba(${v},${v},${v},${r() * 0.07})`; x.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3); } for (let i = 0; i < 26; i++) { const a = r() * 512, w = 6 + r() * 26, g = x.createLinearGradient(0, 0, 0, 200 + r() * 300); g.addColorStop(0, `rgba(48,46,40,${0.05 + r() * 0.1})`); g.addColorStop(1, 'rgba(48,46,40,0)'); x.fillStyle = g; x.fillRect(a, 0, w, 512); } x.fillStyle = 'rgba(40,40,38,.35)'; x.fillRect(0, 0, 512, 3); x.fillRect(0, 0, 3, 512); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

/* Leute, Blick nach −x. Ursprung = Sitzfläche (sitzend) oder Boden (stehend). 0–2 sitzen, 3 jubelt, 4 klatscht, 5 steht ruhig, 6 schaut mit verschränkten Armen.
 * Ein Netz je Haltung; `part` trennt Oberteil (0), Haut (1) und Rest (2), die Farben kommen je Person dazu. */
function person(kind, low) {
  lowN = low ? 4 : 0; const up = kind > 2, shirt = [], skin = [], rest = [], h = up ? 0.86 : 0.06, lean = [0.03, -0.1, 0.05, 0, 0.02, 0.01, 0.03][kind], sh = V(lean, h + 0.47, 0), nk = V(lean * 1.15, h + 0.6, 0), hair = [0x2a1d14, 0x171310, 0x5b3d22, 0x86663a, 0x3a3532, 0x33241a, 0x5a5550][kind], jeans = [0x24303f, 0x1b1c20, 0x3b4a5e, 0x2b2b2e, 0x595345, 0x2a3140, 0x34302b][kind];
  shirt.push(rod(V(0, h - 0.05, 0), V(lean, h + 0.42, 0), 0.145, 0.175, 8).scale(0.78, 1, 1), ball(lean * 0.9, h + 0.45, 0, 0.115, 0.1, 0.205)); skin.push(rod(V(lean, h + 0.5, 0), nk, 0.052, 0.048), ball(nk.x - 0.02, nk.y + 0.11, 0, 0.092, 0.118, 0.078, 9)); rest.push(tint(ball(nk.x + 0.012, nk.y + 0.145, 0, 0.1, 0.1, 0.088, 9), hair));
  if (kind === 1 || kind === 3) rest.push(tint(ball(nk.x - 0.012, nk.y + 0.175, 0, 0.105, 0.068, 0.09, 9), kind === 1 ? 0x4a1f63 : 0xb01218), tint(box(0.1, 0.012, 0.13, nk.x - 0.14, nk.y + 0.16, 0), kind === 1 ? 0x4a1f63 : 0xb01218));
  for (const s of [-1, 1]) { const hip = V(0, h, s * 0.085), knee = up ? V(-0.02, 0.45, s * 0.1) : V(-0.42, 0.09, s * (0.1 + kind * 0.02)), foot = up ? V(0.02, 0.05, s * 0.11) : V(-0.4, -0.37, s * 0.12); rest.push(tint(rod(hip, knee, 0.085, 0.062), jeans), tint(rod(knee, foot, 0.06, 0.042), jeans), tint(box(0.24, 0.075, 0.09, foot.x - 0.05, foot.y - 0.02, foot.z), 0x1d1d1f));
    const S = V(sh.x, sh.y - 0.01, s * 0.2), [E, F] = [[V(-0.06, h + 0.18, s * 0.26), V(-0.28, h + 0.1, s * 0.09)], [V(-0.17, h + 0.24, s * 0.22), V(-0.3, h + 0.5, s * 0.05)], [V(-0.03, h + 0.17, s * 0.27), V(-0.25, h + 0.17, -s * 0.06)], [V(-0.05, h + 0.72, s * 0.3), V(-0.08, h + 0.99, s * 0.24)], [V(-0.17, h + 0.29, s * 0.25), V(-0.31, h + 0.43, s * 0.03)], [V(0.04, h + 0.2, s * 0.27), V(-0.05, h - 0.04, s * 0.25)], [V(-0.06, h + 0.19, s * 0.26), V(-0.2, h + 0.27, -s * 0.09)]][kind]; shirt.push(rod(S, E, 0.06, 0.048)); skin.push(rod(E, F, 0.04, 0.03), ball(F.x, F.y, F.z, 0.045, 0.05, 0.038, 6)); }
  if (kind === 1) rest.push(tint(box(0.012, 0.075, 0.15, -0.325, h + 0.53, 0), 0x0c0c0e));   // filmt mit dem Telefon
  const all = [shirt, skin, rest].map((l, i) => { const g = mergeGeometries(l), n = g.attributes.position.count; if (i < 2) tint(g, 0xffffff); g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n).fill(i), 1)); return g; });
  lowN = 0; return mergeGeometries(all);
}
const SHAPES = new Map(), TIME = { value: 0 }; let crowdMat = null;
export const CLOTH = [0x4a2a5c, 0xc9cacd, 0xb88a20, 0x1f2126, 0x8a2323, 0x2f4d80, 0x7a7166, 0x3c5540, 0xe4e2da, 0x4f6f8f, 0x9a4a22, 0x26282e], TONE = [0xd9a583, 0xc98f6b, 0xe3b597, 0x8d5a3c, 0x5d3a28, 0xcf9d7c];
export const crowdTime = (t, at) => { TIME.value = still ? 0 : t; folkTime(TIME.value, at); };
/* Leute einer Haltung in einem Aufruf: list = [{ m: Matrix4, shirt, skin, rest }]; sie wippen leicht, Jubelnde werfen die Arme */
export function crowd(kind, list, low = false) {
  if (!crowdMat) { crowdMat = shade(Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }), { onBeforeCompile(s) { s.uniforms.ct = TIME; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part; attribute vec3 cA, cB; uniform float ct;').replace('#include <color_vertex>', 'vColor.rgb = part < .5 ? cA : part < 1.5 ? cB : color * (.7 + .8 * cA.g);')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec2 w = instanceMatrix[3].xz; float f = fract(sin(dot(w, vec2(12.9898, 78.233))) * 43758.5453), t = ct * (1.1 + f * 1.3) + f * 40., k = smoothstep(.15, 1.5, transformed.y); transformed.z += sin(t) * .035 * k; transformed.x += sin(t * .7 + 1.) * .02 * k; transformed.y += max(0., sin(t * 3.) * sin(t * .23)) * .05 * step(.6, f) * step(.01, k); }`); }, customProgramCacheKey: () => 'crowd' })); }
  const key = kind + (low ? 'l' : ''); if (!SHAPES.has(key)) SHAPES.set(key, person(kind, low)); const g = new THREE.BufferGeometry(), b = SHAPES.get(key); for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); g.setIndex(b.index);
  const A = new Float32Array(list.length * 3), B = new Float32Array(list.length * 3), c = new THREE.Color(), o = new THREE.InstancedMesh(g, crowdMat, list.length); list.forEach((p, i) => { o.setMatrixAt(i, p.m); c.setHex(p.shirt).toArray(A, i * 3); c.setHex(p.skin).toArray(B, i * 3); });
  g.setAttribute('cA', new THREE.InstancedBufferAttribute(A, 3)); g.setAttribute('cB', new THREE.InstancedBufferAttribute(B, 3)); o.receiveShadow = true; o.computeBoundingSphere(); return o;
}

export function createStand(T, k, q, { mt, sign, rand, title = 'FOREST GP', tone = ['#4a1f63', '#f2b705'] }) {
  const G = new THREE.Group(), r = rand(11), conc = mt(0xffffff, 0.92, 0, { map: concrete(rand(3)) }), steel = mt(0xd4d6d8, 0.45, 0.35), dark = mt(0x24262b, 0.55, 0.35), rail = mt(0x8f969b, 0.35, 0.9), yellow = mt(0xd9a514, 0.7), sheet = mt(0xaeb3b8, 0.5, 0.45, { side: THREE.DoubleSide }), purple = mt(parseInt(tone[0].slice(1), 16), 0.45), lamp = new THREE.MeshBasicMaterial({ color: 0xf4f1e6 });
  G.position.set(T.X[k] - T.TZ[k] * q, T.Y[k], T.Z[k] + T.TX[k] * q); G.rotation.y = Math.atan2(T.TX[k], T.TZ[k]); if (q > 0) G.rotation.y += Math.PI;
  const add = (l, m, cast = true) => { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = cast; o.receiveShadow = true; G.add(o); return o; };
  const aisle = (z) => { const a = ((z + L / 2) % BAY + BAY) % BAY; return a < 0.65 || a > BAY - 0.65; }, zs = Array.from({ length: L / BAY + 1 }, (_, i) => -L / 2 + i * BAY);

  // Stufen, Treppen, Brüstung, Umgang
  const st = [box(1.5, Y0, L, -1.15, Y0 / 2, 0), box(0.18, 0.55, L, -1.82, Y0 + 0.27, 0), box(1.6, 0.3, L, ROWS * D + 0.4, TOP - 0.15, 0)], tr = [], ye = [];
  for (let n = 0; n < ROWS; n++) { const y = Y0 + n * H; st.push(box(D, 0.22, L, n * D, y - 0.11, 0), box(0.12, H, L, n * D + D / 2 - 0.02, y + H / 2 - 0.1, 0)); for (const z of zs) { const c = Math.min(L / 2 - 0.6, Math.max(-L / 2 + 0.6, z)); tr.push(box(D / 2, H / 2, 1.15, n * D + D / 4, y + H / 4, c)); ye.push(box(0.05, 0.012, 1.15, n * D - D / 2 + 0.03, y + 0.007, c), box(0.05, 0.012, 1.15, n * D + 0.03, y + H / 2 + 0.007, c)); } }
  add(st, conc); add(tr, conc, false); add(ye, yellow, false);
  // Seitenwangen folgen der Neigung
  for (const s of [-1, 1]) { const p = new THREE.Shape([[-1.9, 0], [BACK, 0], [BACK, TOP + 1.1], [ROWS * D, TOP + 1.1], [0, Y0 + 1.1], [-1.9, Y0 + 1.1]].map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(p, { depth: 0.2, bevelEnabled: false }); g.attributes.uv.array.forEach((v, i, a) => { a[i] = v / 3; }); g.translate(0, 0, s > 0 ? L / 2 : -L / 2 - 0.2); add([g], conc); }
  // Rückwand: Blechfelder zwischen den Stützen, oben offen
  add(zs.slice(0, -1).map((z) => box(0.08, TOP + 1.6, BAY - 0.5, BACK - 0.1, (TOP + 1.6) / 2, z + BAY / 2)), dark);
  // Geländer vorn und Handläufe an den Treppen
  const rl = []; for (const y of [0.78, 1.0]) rl.push(rod(V(-1.82, Y0 + y, -L / 2), V(-1.82, Y0 + y, L / 2), 0.024)); for (let z = -L / 2; z <= L / 2; z += 2) rl.push(rod(V(-1.82, Y0 + 0.5, z), V(-1.82, Y0 + 1, z), 0.02)); for (const z of zs.slice(1, -1)) { rl.push(rod(V(0.3, Y0 + 1.05, z), V((ROWS - 1) * D, Y0 + 1.05 + (ROWS - 1.35) * H, z), 0.02)); for (let n = 0; n < ROWS; n += 3) rl.push(rod(V(n * D + 0.3, Y0 + n * H, z), V(n * D + 0.3, Y0 + n * H + 1.05, z), 0.018)); } add(rl, rail);

  // Dach: Stützen hinten, Fachwerkbinder nach vorn, Pfetten, Trapezblech
  const f = [], RX0 = -2.6, RX1 = BACK + 0.9, ry = (x) => TOP + 4.1 + (RX1 - x) * 0.085, dep = (x) => 0.35 + (x - RX0) / (RX1 - RX0) * 1.15;
  for (const z of zs) { f.push(box(0.36, TOP + 4.4, 0.36, BACK + 0.15, (TOP + 4.4) / 2, z), rod(V(RX0, ry(RX0), z), V(RX1, ry(RX1), z), 0.09, 0.09, 8), rod(V(RX0, ry(RX0) - 0.35, z), V(RX1 - 0.7, ry(RX1) - 1.5, z), 0.075, 0.075, 8), rod(V(BACK + 0.15, TOP + 1, z), V(BACK - 3.4, ry(BACK - 3.4) - dep(BACK - 3.4), z), 0.09, 0.09, 8)); const n = 9; for (let i = 0; i < n; i++) { const a = RX0 + (RX1 - 0.7 - RX0) * i / n, b = RX0 + (RX1 - 0.7 - RX0) * (i + 1) / n, m = (a + b) / 2; f.push(rod(V(a, ry(a) - dep(a), z), V(m, ry(m), z), 0.04), rod(V(m, ry(m), z), V(b, ry(b) - dep(b), z), 0.04)); } }
  for (let i = 0; i <= 7; i++) { const x = RX0 + (RX1 - RX0) * i / 7; f.push(box(0.09, 0.16, L + 2, x, ry(x) + 0.1, 0)); } add(f, steel);
  { const P = [], I = [], A = [[0, 0], [0.12, 0], [0.17, 0.06], [0.29, 0.06], [0.34, 0]], N = Math.ceil((L + 2) / 0.34); let n = 0; for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const [a, b] = A[j], [c, d] = A[j + 1], z = -(L + 2) / 2 + i * 0.34; for (const [zz, y] of [[a, b], [c, d]]) P.push(RX0 - 0.3, ry(RX0 - 0.3) + 0.2 + y, z + zz, RX1 + 0.3, ry(RX1 + 0.3) + 0.2 + y, z + zz); I.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); n += 4; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, sheet); o.castShadow = o.receiveShadow = true; G.add(o); }
  add([box(0.12, 0.95, L + 2.2, RX0 - 0.36, ry(RX0) - 0.12, 0), box(RX1 - RX0, 0.5, 0.1, (RX0 + RX1) / 2, ry((RX0 + RX1) / 2) + 0.02, L / 2 + 1.05, -0.085), box(RX1 - RX0, 0.5, 0.1, (RX0 + RX1) / 2, ry((RX0 + RX1) / 2) + 0.02, -L / 2 - 1.05, -0.085)], purple);
  { const l = []; for (const z of zs.slice(0, -1)) for (const x of [1.5, 6.5]) l.push(box(0.16, 0.07, 1.6, x, ry(x) - dep(x) - 0.05, z + BAY / 2)); add(l, lamp, false); }
  const board = (t, w, h, bg, fg, x, y, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sign(t, w, h, bg, fg)); o.position.set(x, y, z); o.rotation.y = -Math.PI / 2; G.add(o); }; for (const z of [-30, 0, 30]) board(title, 9, 0.8, ...tone, RX0 - 0.43, ry(RX0) - 0.12, z); ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].forEach((c, i) => board(c, 1, 1, '#24262b', '#f3f3f5', BACK - 0.15, TOP + 0.95, -L / 2 + BAY * (i + 0.5)));

  // Klappsitze: je Block ein Muster aus zwei Farben
  const seat = mergeGeometries([box(0.4, 0.045, 0.43, -0.02, 0.43, 0, 0.06), box(0.045, 0.36, 0.43, 0.2, 0.64, 0, -0.14), box(0.05, 0.42, 0.06, 0.12, 0.21, 0)]), spots = [], M = new THREE.Matrix4(), c = new THREE.Color();
  for (let n = 0; n < ROWS; n++) for (let z = -L / 2 + 0.4; z < L / 2 - 0.3; z += 0.5) if (!aisle(z)) spots.push([n * D + 0.12, Y0 + n * H, z, n]); const seats = new THREE.InstancedMesh(seat, mt(0xffffff, 0.42), spots.length); spots.forEach(([x, y, z, n], i) => { seats.setMatrixAt(i, M.makeTranslation(x, y, z)); const b = Math.floor((z + L / 2) / BAY), w = ((z + L / 2) % BAY) / BAY; seats.setColorAt(i, c.setHex(Math.abs(w - 0.5) * 2 < Math.abs(n / ROWS - (b % 2 ? 0.1 : 0.9)) ? 0xb88a10 : 0x4b2465).multiplyScalar(0.85 + r() * 0.25)); }); seats.receiveShadow = true; seats.computeBoundingSphere(); G.add(seats);
  // Zuschauer in Grüppchen: dichter in der Mitte der Blöcke, nach oben dünner
  const sets = [[], [], [], [], []]; let warm = 0; for (const s of spots) { warm = warm * 0.8 + (r() - 0.5) * 0.7; if (warm + 0.24 - s[3] * 0.012 < 0) continue; const x = r(); sets[x < 0.36 ? 0 : x < 0.5 ? 1 : x < 0.78 ? 2 : x < 0.88 ? 3 : 4].push(s); }
  const Q = new THREE.Quaternion(), S = V(), P = V(), near = [], far = [];
  const all = []; sets.forEach((list, kind) => { if (!list.length) return; const l = list.map(([x, y, z]) => { const s = 0.92 + r() * 0.16; return { m: new THREE.Matrix4().compose(P.set(x - (kind > 2 ? 0.26 : 0.04), y + (kind > 2 ? 0 : 0.455), z + (r() - 0.5) * 0.06), Q.setFromAxisAngle(UP, (r() - 0.5) * 0.7), S.set(s, kind > 2 ? s : 0.97 + r() * 0.07, s * (0.95 + r() * 0.16))), shirt: CLOTH[Math.floor(r() * CLOTH.length)], skin: TONE[Math.floor(r() * TONE.length)] }; }); if (ready()) { all.push(...l.map((p) => ({ ...p, kind }))); return; } near.push(crowd(kind, l)); far.push(crowd(kind, l, true)); }); const blocks = []; if (all.length) for (let b = 0; b < 4; b++) { const l = all.filter((p) => Math.min(3, Math.floor((p.m.elements[14] / L + 0.5) * 4)) === b); if (l.length) { const o = [folk(l), folk(l, true)]; G.add(...o); blocks.push(o); } }   // je Block eigene Feinheit
  if (near.length) G.add(...near, ...far); G.userData.lod = (d, at) => { const n = d < 70; for (const o of near) o.visible = n; for (const o of far) o.visible = !n; if (at) { P.copy(at); G.worldToLocal(P); } for (const [a, b] of blocks) { const f = !!at && a.boundingSphere.center.distanceTo(P) - a.boundingSphere.radius < 14; a.visible = f; b.visible = !f; } }; G.userData.lod(999);
  return G;
}
