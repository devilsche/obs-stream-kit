/* Race – Einbauten für Innenräume, die dem Modell fehlen. Bisher: Ford Mustang 1967 (Instrumentenblende mit fünf Uhren,
 * Alu-Leiste, Radio, Mittelkonsole mit Schalthebel, Holzlenkrad mit Alu-Speichen).
 *   fit(kind, rim) → { body, steer } Gruppen in Autoachsen (steer: Ursprung in der Nabe) oder null; einmal gebaut, von allen Autos geteilt */
import * as THREE from 'three';
import { cabin, KIND } from './cabin.js';
import { shade } from './shade.js';
import { windowLight } from './cablight.js';
import { SCREENS } from './fitout-screens.js';
import { vette } from './fitout-vette.js';
import { e92 } from './fitout-e92.js';
import { g81, revuelto } from './fitout-g81.js';
import { fhr, ural } from './fitout-truck.js';
import { naftal } from './fitout-naftal.js';
import { civic, e36 } from './fitout-civic.js';
import * as MORE from './fitout-more.js';
import { xf95 } from './fitout-xf95.js';
import { scania } from './fitout-scania.js';
import { vnl } from './fitout-vnl.js';
import { idbuzz } from './fitout-idbuzz.js';
import { daily } from './fitout-daily.js';
import { sprinter } from './fitout-sprinter.js';
import { capri } from './fitout-capri.js';
import { t2, t3 } from './fitout-bus.js';
import { mirado } from './fitout-mirado.js';
import { picobus } from './fitout-picobus.js';
import { blanc } from './fitout-blanc.js';
import { uaz } from './fitout-uaz.js';
import { brdm } from './fitout-brdm.js';
import { ponyc } from './fitout-ponyc.js';
import { gt4 } from './fitout-gt4.js';
import { nissanz } from './fitout-nissanz.js';
const TAU = Math.PI * 2, CACHE = {}, V = (x, y, z) => new THREE.Vector3(x, y, z);
// gedruckte Leinwände (Tasten, Radio, Regler) bekommen aus ihrer Zeichnung ein flaches Relief
const mat = (o) => shade(windowLight(new THREE.MeshStandardMaterial(o.map && !o.bumpMap ? { ...o, bumpMap: o.map, bumpScale: 1.5 } : o))), skin = (s, c, r) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: r ?? KIND[s][3], metalness: 0 }); m.userData.cabin = { s }; cabin(m, true); return shade(windowLight(m)); };
const pic = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// Quader mit runden Ecken und Kanten; Mitte im Ursprung
function slab(w, h, d, r = 0.012, b = 0.004) { const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b; r = Math.min(r, x, y); s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -TAU / 4, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, TAU / 4); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, TAU / 4, TAU / 2); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, TAU / 2, TAU * 0.75); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, -(d / 2 - b)); return g; }
const brushed = (x, w, h) => { x.fillStyle = '#b4b7ba'; x.fillRect(0, 0, w, h); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < h * 5; i++) { x.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '40,42,46'},${r() * 0.12})`; x.fillRect(r() * w - w * 0.3, r() * h, w * (0.2 + r() * 0.7), 1); } };
function gauge(name, marks, red, at) { return pic(128, 128, (x) => { x.translate(64, 64); x.fillStyle = '#08090b'; x.beginPath(); x.arc(0, 0, 64, 0, TAU); x.fill(); x.strokeStyle = '#efefe8'; x.lineWidth = 4; for (let i = 0; i <= 4; i++) { const a = Math.PI * (1.2 + 0.6 * i / 4); x.strokeStyle = red >= 0 && i >= red ? '#e0362a' : '#efefe8'; x.beginPath(); x.moveTo(Math.cos(a) * 54, Math.sin(a) * 54); x.lineTo(Math.cos(a) * 42, Math.sin(a) * 42); x.stroke(); } x.fillStyle = '#efefe8'; x.font = '700 17px Arial, sans-serif'; x.textAlign = 'center'; x.fillText(marks[0], -34, 6); x.fillText(marks[1], 34, 6); x.font = '700 15px Arial, sans-serif'; x.fillText(name, 0, 38); const a = Math.PI * (1.2 + 0.6 * at); x.strokeStyle = '#f3efe2'; x.lineWidth = 5; x.beginPath(); x.moveTo(-Math.cos(a) * 10, -Math.sin(a) * 10); x.lineTo(Math.cos(a) * 48, Math.sin(a) * 48); x.stroke(); x.fillStyle = '#26272a'; x.beginPath(); x.arc(0, 0, 9, 0, TAU); x.fill(); }); }

function mustang(rim) {
  const body = new THREE.Group(), steer = new THREE.Group(), pad = skin('leather', 0x1c1c1e), plastic = skin('plastic', 0x161618), chrome = mat({ color: 0xdfe2e5, metalness: 1, roughness: 0.14 }), alu = mat({ map: pic(512, 128, brushed), color: 0xffffff, metalness: 0.85, roughness: 0.36 }), black = mat({ color: 0x0b0b0c, roughness: 0.5 }), wood = skin('wood', 0x6a3216, 0.2);
  const put = (g, m, x, y, z, rx = 0, to = body) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.x = rx; o.receiveShadow = true; to.add(o); return o; };
  // Instrumententräger mit überstehender Haube
  const CX = 0.39, T = 0.2, hood = new THREE.Group(); hood.position.set(CX, 0.952, 0.264); hood.rotation.x = -T; body.add(hood);
  // ein Stück: Rahmen mit Öffnung, hinten bis ins Brett
  { const o = new THREE.Shape(), hw = 0.19, top = 0.108, bot = -0.088, r = 0.045; o.moveTo(-hw + 0.02, bot); o.lineTo(hw - 0.02, bot); o.absarc(hw - 0.02, bot + 0.02, 0.02, -TAU / 4, 0); o.lineTo(hw, top - r); o.absarc(hw - r, top - r, r, 0, TAU / 4); o.lineTo(-hw + r, top); o.absarc(-hw + r, top - r, r, TAU / 4, TAU / 2); o.lineTo(-hw, bot + 0.02); o.absarc(-hw + 0.02, bot + 0.02, 0.02, TAU / 2, TAU * 0.75);
    const h = new THREE.Path(), a = 0.158, t = 0.084, b = -0.074, q = 0.026; h.moveTo(-a + q, t); h.absarc(-a + q, t - q, q, TAU / 4, TAU / 2); h.lineTo(-a, b + q); h.absarc(-a + q, b + q, q, TAU / 2, TAU * 0.75); h.lineTo(a - q, b); h.absarc(a - q, b + q, q, -TAU / 4, 0); h.lineTo(a, t - q); h.absarc(a - q, t - q, q, 0, TAU / 4); o.holes.push(h);
    const g = new THREE.ExtrudeGeometry(o, { depth: 0.14, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 5, curveSegments: 20 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z < 0.05) p.setZ(i, z - 0.004 * Math.max(0, p.getY(i) + 0.06) / 0.15); } g.computeVertexNormals(); put(g, pad, 0, 0, -0.05, 0, hood); put(slab(0.34, 0.16, 0.08, 0.02, 0.006), pad, 0, -0.002, 0.034, 0, hood); }
  const face = put(slab(0.318, 0.142, 0.012, 0.02, 0.003), alu, 0, -0.004, -0.026, 0, hood); face.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = i % 2 ? v * 7 + 0.5 : v * 3 + 0.5; });
  const ring = (x, y, r) => { put(new THREE.CylinderGeometry(r * 1.12, r * 1.02, 0.02, 40, 1, true), black, x, y, -0.04, Math.PI / 2, hood).material = black; const o = put(new THREE.TorusGeometry(r * 1.1, r * 0.075, 12, 48), chrome, x, y, -0.05, 0, hood); return o; };
  for (const s of [-1, 1]) ring(s * 0.098, -0.012, 0.043);
  [['FUEL', ['E', 'F'], -1, 0.72, 0.046], ['OIL', ['L', 'H'], -1, 0.55, 0], ['TEMP', ['C', 'H'], 4, 0.45, -0.046]].forEach(([n, m, r, a, x]) => { ring(x, 0.046, 0.0195); const d = put(new THREE.CircleGeometry(0.0205, 32), new THREE.MeshBasicMaterial({ map: gauge(n, m, r, a), color: 0xb0b0b0, fog: false }), x, 0.046, -0.041, 0, hood); d.rotation.y = Math.PI; });
  // Alu-Leiste auf dem Wulst, folgt seiner Wölbung
  const zf = (x) => 0.258 - 0.13 * x * x, N = 48, x0 = 0.17, x1 = -0.67, strip = new THREE.PlaneGeometry(1, 1, N, 1), p = strip.attributes.position, u = strip.attributes.uv; for (let i = 0; i < p.count; i++) { const k = i % (N + 1) / N, x = x0 + (x1 - x0) * k, up = i <= N; p.setXYZ(i, x, up ? 0.915 : 0.838, zf(x)); u.setXY(i, k * 4, up ? 1 : 0); } strip.computeVertexNormals(); put(strip, alu, 0, 0, 0);
  for (const y of [0.915, 0.838]) { const c = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const x = x0 + (x1 - x0) * i / 12; return V(x, y, zf(x)); })); put(new THREE.TubeGeometry(c, 60, 0.004, 8), chrome, 0, 0, 0); }
  put(slab(0.05, 0.014, 0.014, 0.006), chrome, -0.4, 0.876, zf(0.4) - 0.006);   // Griff des Handschuhfachs
  // Radio und Heizung
  const stack = new THREE.Group(); stack.position.set(0, 0.64, 0.27); stack.rotation.x = -0.16; body.add(stack); put(slab(0.21, 0.42, 0.2, 0.02, 0.01), pad, 0, 0, 0.06, 0, stack);
  const front = pic(512, 896, (x, w, h) => { brushed(x, w, h); const F = '700 26px Arial, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#0c0c0e'; x.fillRect(40, 60, 432, 210); x.strokeStyle = '#e9ebee'; x.lineWidth = 7; x.strokeRect(40, 60, 432, 210); x.fillStyle = '#d8c48a'; x.fillRect(112, 86, 288, 70); x.fillStyle = '#17140c'; x.font = '700 22px Arial, sans-serif'; ['54', '70', '90', '120', '160'].forEach((t, i) => x.fillText(t, 138 + i * 59, 118)); for (let i = 0; i < 25; i++) x.fillRect(124 + i * 11, 130, 2, i % 5 ? 10 : 18); x.fillStyle = '#c2281c'; x.fillRect(262, 88, 4, 66); for (let i = 0; i < 5; i++) { x.fillStyle = '#dadde0'; x.fillRect(116 + i * 57, 182, 50, 60); x.fillStyle = '#8e9296'; x.fillRect(116 + i * 57, 232, 50, 10); }
    x.fillStyle = '#0c0c0e'; x.fillRect(40, 330, 432, 250); x.strokeRect(40, 330, 432, 250); x.fillStyle = '#f0f0ea'; x.font = F; [['FAN', 'OFF', 'HI'], ['TEMP', 'COOL', 'WARM'], ['AIR', 'HEAT', 'DEF']].forEach(([a, b, c], i) => { const y = 386 + i * 74; x.font = '700 18px Arial, sans-serif'; x.textAlign = 'left'; x.fillText(b, 62, y + 24); x.textAlign = 'right'; x.fillText(c, 450, y + 24); x.textAlign = 'center'; x.fillText(a, 256, y - 14); x.fillStyle = '#2e3034'; x.fillRect(130, y + 8, 250, 9); x.fillStyle = '#e6e8ea'; x.fillRect(180 + i * 60, y - 2, 20, 30); x.fillStyle = '#f0f0ea'; });
    x.fillStyle = '#141416'; x.beginPath(); x.arc(256, 740, 92, 0, TAU); x.fill(); x.lineWidth = 10; x.stroke(); x.lineWidth = 5; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; x.beginPath(); x.moveTo(256 + Math.cos(a) * 78, 740 + Math.sin(a) * 78); x.lineTo(256 + Math.cos(a) * 66, 740 + Math.sin(a) * 66); x.stroke(); } x.lineWidth = 8; for (const [a, l] of [[-2.1, 42], [0.35, 60]]) { x.beginPath(); x.moveTo(256, 740); x.lineTo(256 + Math.cos(a) * l, 740 + Math.sin(a) * l); x.stroke(); } });
  const pl = put(new THREE.PlaneGeometry(0.182, 0.32), mat({ map: front, metalness: 0.35, roughness: 0.42 }), 0, 0.03, -0.0415, 0, stack); pl.rotation.y = Math.PI; for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.0125, 0.0145, 0.022, 28), chrome, s * 0.0665, 0.131, -0.052, Math.PI / 2, stack);
  // Mittelkonsole, Schalthebel
  put(slab(0.2, 0.17, 0.95, 0.03, 0.012), pad, 0, 0.42, -0.22); const top = put(new THREE.PlaneGeometry(0.13, 0.4, 1, 1), alu, 0, 0.507, 0.0, -Math.PI / 2); top.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 1.5; }); put(new THREE.CylinderGeometry(0.016, 0.05, 0.05, 28), plastic, 0, 0.53, -0.04); put(new THREE.TorusGeometry(0.05, 0.004, 8, 40), chrome, 0, 0.509, -0.04, Math.PI / 2);
  const lever = put(new THREE.CylinderGeometry(0.0055, 0.007, 0.17, 16), chrome, 0.006, 0.625, -0.055, -0.18); lever.rotation.z = -0.07; put(new THREE.SphereGeometry(0.023, 28, 20), mat({ color: 0x101012, roughness: 0.12 }), 0.012, 0.72, -0.073); put(slab(0.15, 0.05, 0.28, 0.02, 0.015), pad, 0, 0.525, -0.52);
  /* Dachhimmel: Höhe als Näherung an die Fläche des Modells (Abweichung unter 5 mm); Nähte über den Spriegeln, Sonnenblenden, Innenleuchte */
  const Y = (x, z) => 1.3209 + x * x * (-0.2419 + 0.1382 * x * x + z * (0.5138 + 0.5317 * z)) + z * (-0.1417 + z * (-0.341 - 0.1551 * z)), vinyl = skin('leather', 0x857e72);
  const seam = mat({ map: pic(256, 32, (x) => { x.fillStyle = '#7b7468'; x.fillRect(0, 0, 256, 32); x.fillStyle = '#2f2b26'; x.fillRect(0, 13, 256, 6); x.fillStyle = '#a59d8f'; x.fillRect(0, 9, 256, 4); x.fillStyle = '#d6cebd'; for (let i = 0; i < 8; i++) { x.fillRect(i * 32 + 5, 3, 20, 3); x.fillRect(i * 32 + 5, 25, 20, 3); } }), roughness: 0.8 }); seam.map.wrapS = THREE.RepeatWrapping;
  for (const z of [-0.1, -0.29, -0.48, -0.67]) { const n = 40, W = 0.6, P = [], U = [], I = []; for (let i = 0; i <= n; i++) { const x = W * (1 - 2 * i / n); for (const s of [1, -1]) { P.push(x, Y(x, z + s * 0.009) - 0.007, z + s * 0.009); U.push(i / n * 9, s > 0 ? 1 : 0); } if (i) { const q = i * 2; I.push(q - 2, q - 1, q, q, q - 1, q + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(40) > 0) { g.setIndex(I.map((_, i) => I[i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i])); g.computeVertexNormals(); } put(g, seam, 0, 0, 0); }
  for (const s of [-1, 1]) { const g = new THREE.Group(), z = -0.035; g.position.set(s * 0.33, Y(s * 0.33, z) - 0.017, z); g.rotation.set(0.15, 0, -s * 0.13); body.add(g); put(slab(0.4, 0.145, 0.016, 0.03, 0.006), vinyl, 0, 0, 0, Math.PI / 2, g); put(new THREE.CylinderGeometry(0.0045, 0.0045, 0.4, 14), chrome, 0, 0.002, 0.079, 0, g).rotation.z = Math.PI / 2; put(slab(0.034, 0.018, 0.012, 0.006), chrome, -s * 0.2, 0.004, 0.079, Math.PI / 2, g); }
  put(new THREE.CylinderGeometry(0.044, 0.04, 0.012, 40), chrome, 0, Y(0, -0.385) - 0.008, -0.385); put(new THREE.CylinderGeometry(0.036, 0.03, 0.01, 40), mat({ color: 0xeee6d2, roughness: 0.3 }), 0, Y(0, -0.385) - 0.017, -0.385);
  // Lenkrad: Holzkranz und gelochte Alu-Speichen vor den Speichen des Modells
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), rim.ax), W = new THREE.Group(); W.quaternion.copy(q); steer.add(W); const h = rim.h; put(new THREE.TorusGeometry(rim.r + 0.0005, 0.0172, 18, 96), wood, 0, 0, h, 0, W);
  for (const a of [-0.09, Math.PI + 0.09, Math.PI / 2]) { const g = new THREE.Group(); g.rotation.z = a; W.add(g); const s = new THREE.Shape(); s.moveTo(0.02, -0.021); s.lineTo(rim.r - 0.008, -0.0135); s.lineTo(rim.r - 0.008, 0.0135); s.lineTo(0.02, 0.021); for (const [x, r] of [[0.068, 0.0085], [0.096, 0.0072], [0.12, 0.006]]) { const o = new THREE.Path(); o.absarc(x, 0, r, 0, TAU, true); s.holes.push(o); } const m = put(new THREE.ExtrudeGeometry(s, { depth: 0.0022, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 2, curveSegments: 20 }), alu, 0, 0, Math.max(h, 0) + 0.006, 0, g); m.castShadow = false; }
  put(new THREE.CylinderGeometry(0.034, 0.037, 0.014, 48), black, 0, 0, Math.max(h, 0) + 0.014, Math.PI / 2, W); put(new THREE.TorusGeometry(0.034, 0.0032, 10, 48), chrome, 0, 0, Math.max(h, 0) + 0.021, 0, W);
  return { body, steer };
}
export { mat, skin, pic, slab, gauge, brushed };
export function fit(kind, rim) { const make = kind === 'stang' ? mustang : kind === 'vette' ? vette : kind === 'e92' ? e92 : { g81, revuelto, fhr, ural, naftal, xf95, scania, vnl, idbuzz, daily, sprinter, capri, civic, e36: MORE.e36(e36), hotrod: MORE.hotrod, ct680: MORE.ct680, moon: MORE.moon, t1low: MORE.t1low, t1: MORE.t1, z350: MORE.z350, t2, t3, mirado, uaz, brdm, blanc, picobus, ponyc, gt4, nissanz }[kind] || SCREENS[kind]; if (!make) return null; const f = (CACHE[kind] ||= make(rim())); return { body: f.body.clone(), steer: f.steer.clone() }; }
