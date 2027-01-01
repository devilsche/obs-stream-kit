/* Race – PUBG Buggy: das Modell hat die Form des Vorbilds, aber weder Bilder noch getrennte Werkstoffe. Hier bekommt jedes Stück seinen
 * Werkstoff nach dem offiziellen Bild (gelber Lack mit Rost, dunkles Rohrgestell, gelbe Gurte, rote Federn), dazu staubige Stollenreifen,
 * Schraubenfedern, Uhren, Lampengläser, ein Außenspiegel an der linken Strebe und ein neuer Auspuff aus glatten Rohren (der des Modells ist sechseckig und verbeult). Rost und Lackabplatzer legt race/js/patina.js auf, das Fahrwerk bewegt race/js/linkage.js. cars.json: kit = diese Datei, parts = "pbuggy".
 * Stücke werden in den Maßen des Modells angesprochen: a = |quer|, y = hoch, z = längs (vorn +), S = Maßstab. */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import { split, pieces } from './race_kit_split.mjs';
import { replace } from './race_kit_wheels.mjs';
import { mudTyre, RAD } from './race_kit_stollen.mjs';
const { V, box, cyl, ball, torus, tube, mirror, crease, raw } = B, S = 0.925, Z0 = 0.117, Y0 = 0.0;
const MATS = {
  lack: [null, '#ffffff', 0.3, 0.45], rohr: [null, '#37302f', 0.55, 0.5], bruecke: [null, '#5b4a44', 0.55, 0.6], lenker: [null, '#45403e', 0.5, 0.55], feder: [null, '#c8463b', 0.1, 0.36], daempfer: [null, '#57504c', 0.6, 0.45], kolben: [null, '#a8a5a0', 0.9, 0.25], bolzen: [null, '#77706a', 0.75, 0.42],
  gurt: [null, '#c9971a', 0.21, 0.8], sitz: [null, '#4a403c', 0.35, 0.5], schale: [null, '#3a302c', 0.3, 0.55], fass: [null, '#3d3532', 0.45, 0.42], motor: [null, '#57534e', 0.6, 0.5], motor2: [null, '#37332f', 0.5, 0.6], auspuff: [null, '#8b8178', 0.85, 0.42], guss: [null, '#77746f', 0.7, 0.52], spiegel: [null, '#1c1a19', 0.2, 0.45], leitung: [null, '#141415', 0, 0.55], boden: [null, '#3e3935', 0.4, 0.7], innen: [null, '#4a403a', 0.45, 0.62],
  brett: [null, '#2a2725', 0.3, 0.6], ring: [null, '#8c8780', 0.85, 0.35], zifferblatt: [null, '#0b0b0c', 0, 0.5], kranz: ['leather', '#201d1c'], hebel: ['leather', '#232020'], speiche: [null, '#6f6a64', 0.75, 0.42], topf: [null, '#4b4441', 0.6, 0.45], lampe: [null, '#d8d2c2', 0.9, 0.2], birne: [null, '#fff6dc', 0, 0.3], klar: [null, '#dfe6ea', 0.1, 0.05], rueck: [null, '#8a0505', 0, 0.15], tafel: [null, '#c9c6ba', 0, 0.55],
  felge: [null, '#756d69', 0.65, 0.48], stern: [null, '#5d5754', 0.6, 0.5], scheibe: [null, '#6f5f55', 0.75, 0.45], test: [null, '#ff00ff', 0, 0.5]
};
function pick({ lo, hi, t, g }) {
  const q = { a: Math.abs(lo[0] + hi[0]) / 2 / S, y: (lo[1] + hi[1]) / 2 / S + Y0, z: (lo[2] + hi[2]) / 2 / S + Z0, w: (hi[0] - lo[0]) / S, h: (hi[1] - lo[1]) / S, l: (hi[2] - lo[2]) / S }, m = /material_(\d)/.exec(g.full)[1];
  if (m === '3') return t === 62 ? 'leitung' : t === 254 || t === 112 ? 'gurt' : 'gurt';
  if (m === '2') return t === 16 ? false : q.z < -1.5 ? (q.y > 0.78 ? 'rueck|red' : 'tafel') : t === 17 ? false : q.z > 0.4 ? (t === 32 ? 'zifferblatt' : 'ring') : 'tafel';
  if (m === '1') {
    if (t === 645) return 'lack|paint'; if (q.w > 1 && q.h > 0.4) return 'innen'; if (t === 12 && q.z > 0.7) return false; if (t === 596) return 'kranz'; if (t === 496) return 'speiche'; if (t === 580) return 'sitz'; if (t === 308) return 'schale'; if (t === 1004) return 'motor'; if (t === 336 || t === 144) return false; if (t === 368) return 'guss'; if (t === 258) return 'boden'; if (t === 360) return 'motor2'; if (t === 264) return 'leitung'; if (t === 112) return 'topf'; if (t === 192) return 'ring'; if (t === 80) return 'brett'; if (t === 100 || t === 68) return 'brett'; if (t === 232) return 'bolzen'; if (q.z < -1) return t < 60 ? 'motor' : 'motor2'; return q.z > 0.2 && q.z < 0.4 ? 'speiche' : 'brett';
  }
  if (t === 290) return false;   // Feder des Modells: nur ein Band ohne Dicke, siehe federn()
  if (t === 236 || t === 136 && q.a > 0.4) return 'bolzen'; if (t === 176 || t === 148) return 'daempfer'; if (t === 212 || t === 200 || t === 145 || t === 128) return 'bruecke'; if (t === 320) return 'fass'; if (t === 264 || t === 64 || t === 96 && q.a > 0.4 || t === 84 || t === 20 || t === 18 && q.a > 0.6) return 'lenker'; if (t === 60 && q.z < -0.4 && q.z > -1) return 'boden'; if (t <= 36 && q.a > 0.3 || t === 46 || t === 56) return 'bolzen';
  return 'rohr';
}
// Rad: Reifen mit Stollen, Felge und Stern des Modells mit geglätteten Normalen
function rad(env, k) {
  const old = env.groups[k].map((g) => ({ g, l: pieces(g, env) })), hub = (env.groups['hub' + k] || []).map((g) => ({ g, l: pieces(g, env) }));
  replace(env, k, (A, H, { x, y, z, side }) => {
    Object.assign(A.mats, RAD, MATS, { gummi: [null, '#35312e', 0, 0.92], stolle: [null, '#40382f', 0, 0.95] }); Object.assign(H.mats, MATS);
    const r = k[0] === 'F' ? 0.38 : 0.385, put = (Q, m, g, s, dy = 0, a = 38) => { const P = []; for (const v of s.I) P.push(g.P[v * 3], g.P[v * 3 + 1] - env.ground + dy, g.P[v * 3 + 2] - env.mid); Q.add(m, crease(raw(P, P.map((_, i) => i).slice(0, P.length / 3)), a)); };
    mudTyre(A, x, y, z, { R: r, rim: k[0] === 'F' ? 0.223 : 0.233, w: 0.262, n: 26, art: 'raute', deep: 0.012 });
    for (const { g, l } of old) for (const s of l) if (s.t !== 640) put(A, s.t === 1040 ? 'felge' : s.t === 688 ? 'stern' : 'bolzen', g, s, 0, s.t === 1040 || s.t === 688 ? +(process.env.KN || 62) : 38);
    const dy = k[0] === 'F' ? 0.0245 : 0; for (const { g, l } of hub) for (const s of l) { const a = Math.abs(s.lo[0] + s.hi[0]) / 2 / S; if (a > 0.93) put(A, 'bolzen', g, s, dy); else put(H, s.t === 293 ? 'scheibe' : s.t === 122 || s.t === 128 ? 'feder' : 'lenker', g, s, dy); }
  });
}
// Fächerkrümmer: vier Rohre aus dem Zylinderkopf in ein Sammelrohr, unter dem Heckrohr nach hinten in einen runden Topf mit Endrohr
function auspuff(K) {
  const naht = (p, d, r) => K.add('auspuff', torus(r, 0.0035, 8, 36), p, new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...d).normalize()));
  for (let i = 0; i < 4; i++) { const z = -1.405 - i * 0.098, x = 0.2; K.add('guss', box(0.012, 0.056, 0.07, 0.005), [x + 0.012, 0.52, z]); for (const s of [1, -1]) K.add('bolzen', cyl(0.006, 0.006, 0.012, 6), [x + 0.022, 0.52 + s * 0.019, z + s * 0.026], [0, 0, Math.PI / 2]);
    K.add('auspuff', tube([[x, 0.52, z], [x + 0.045, 0.517, z - 0.002], [x + 0.072, 0.49, z - 0.012], [x + 0.07, 0.445, z - 0.035], [x + 0.06, 0.415, z - 0.075], [x + 0.056, 0.406, z - 0.125]], 0.0165, 40, 16)); naht([x + 0.02, 0.52, z], [1, 0, 0], 0.0175); }
  const A = V(0.15, 0.4, -1.865), B = V(-0.115, 0.545, -1.925), d = B.clone().sub(A), l = d.length(); d.normalize();
  K.add('auspuff', tube([[0.258, 0.412, -1.42], [0.257, 0.406, -1.56], [0.255, 0.4, -1.7], [0.247, 0.388, -1.79], [0.222, 0.378, -1.845], [0.185, 0.384, -1.862], A.toArray()], 0.0245, 60, 20)); K.add('auspuff', ball(0.0245, 20), [0.258, 0.412, -1.42]); naht([0.252, 0.395, -1.755], [-0.1, -0.15, -1], 0.0255);
  // Topf: Zylinder mit eingezogenen Enden, zwei Falze, zwei Schellen
  const R = 0.05, prof = [[0.024, 0], [0.03, 0.006], [0.046, 0.022], [R, 0.03], [R + 0.003, 0.033], [R + 0.003, 0.038], [R, 0.041], [R, l - 0.041], [R + 0.003, l - 0.038], [R + 0.003, l - 0.033], [R, l - 0.03], [0.046, l - 0.022], [0.032, l - 0.006], [0.026, l]];
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d); K.add('auspuff', crease(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 56), 40), A.toArray(), q); for (const t of [0.3, 0.7]) K.add('bolzen', crease(new THREE.CylinderGeometry(R + 0.0025, R + 0.0025, 0.016, 48, 1, true), 40), A.clone().addScaledVector(d, l * t).toArray(), q);
  // Endrohr, offen: außen und innen
  const E = [B.clone().addScaledVector(d, -0.005).toArray(), B.clone().addScaledVector(d, 0.03).toArray(), [-0.168, 0.582, -1.965], [-0.178, 0.592, -2.01]]; K.add('auspuff', tube(E, 0.0245, 30, 22)); const f = V(-0.01, 0.01, -0.045).normalize(), m = E[3]; K.add('auspuff', torus(0.0225, 0.0026, 8, 32), m, new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), f)); K.add('leitung', new THREE.CircleGeometry(0.0225, 28), V(...m).addScaledVector(f, -0.004).toArray(), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), f));
  // Halter vom Topf an das hintere Rahmenrohr
  const h = A.clone().addScaledVector(d, l * 0.7); K.add('bolzen', tube([[h.x, h.y + R, h.z], [h.x - 0.005, h.y + R + 0.05, h.z + 0.03], [h.x - 0.02, h.y + R + 0.11, h.z + 0.075]], 0.006, 16, 10));
}
// Schraubenfedern aus Rundstahl um Dämpferrohr und Kolben: c = Punkt auf der Achse, u = Richtung nach oben, t0/t1 = Teller unten/oben längs der Achse, r = mittlerer Windungsradius
class Wendel extends THREE.Curve {
  constructor(c, u, t0, t1, r, n, d, side) { super(); Object.assign(this, { c, u, t0, t1, r, n, d, side, e: V(0, 0, 1).cross(u).normalize() }); this.f = u.clone().cross(this.e); }
  // die erste und letzte Windung liegen an: dort steigt der Draht nur um seine eigene Dicke
  getPoint(k, o = V(0, 0, 0)) { const { n, d, t0, t1 } = this, w = k * n, L = t1 - t0, p = (L - 2 * d) / (n - 2), h = w < 1 ? d * w : w > n - 1 ? L - d * (n - w) : d + p * (w - 1), a = w * Math.PI * 2 * this.side; return o.copy(this.c).addScaledVector(this.u, t0 + h).addScaledVector(this.e, Math.cos(a) * this.r).addScaledVector(this.f, Math.sin(a) * this.r); }
}
function federn(K) {
  const D = 0.0075;
  for (const s of [1, -1]) for (const [c, u, t0, t1, r] of [[[0.535, 0.527, 1.0482], [-0.3762, 0.9181, -0.1246], -0.186, 0.121, 0.0492], [[0.5771, 0.672, -0.9535], [-0.4603, 0.8878, 0.005], -0.192, 0.127, 0.0512]]) {
    const C = V(c[0] * s, c[1], c[2]), U = V(u[0] * s, u[1], u[2]).normalize(), n = 8.5, N = Math.round(n * 22), R = 10, g = new THREE.TubeGeometry(new Wendel(C, U, t0 + D, t1 - D, r, n, D * 2, s), N, D, R), P = g.attributes.position;
    for (const i of [0, N]) { const m = V(0, 0, 0); for (let k = 0; k < R; k++) m.add(V(P.getX(i * (R + 1) + k), P.getY(i * (R + 1) + k), P.getZ(i * (R + 1) + k))); m.divideScalar(R); for (let k = 0; k <= R; k++) P.setXYZ(i * (R + 1) + k, m.x, m.y, m.z); }   // Drahtenden geschlossen
    K.add('feder', g);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), U); K.add('daempfer', crease(new THREE.LatheGeometry([[0.03, -0.012], [0.046, -0.012], [0.059, -0.004], [0.061, 0], [0.061, 0.004], [0.059, 0.005], [0.03, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 48), 35), C.clone().addScaledVector(U, t0).toArray(), q);
  }
}
function buggy(K, env) {
  Object.assign(K.mats, MATS); for (const k of ['FL', 'FR', 'RL', 'RR']) rad(env, k);
  split(K, env, (g) => /material_[0-3]/.test(g.full), pick);
  // Außenspiegel: Schelle an der linken Dachstrebe, Arm um die Innenkante herum an die Rückseite des Gehäuses; der Blick geht am Motor vorbei nach hinten
  const P = [0.372, 0.842, 0.376], M = [0.535, 0.885, 0.445], e = V(0, 1.03, -0.3).sub(V(...M)).normalize(), n = e.add(V(0.1, -0.03, -1).normalize()).normalize(), b = V(...M).addScaledVector(n, -0.03);
  mirror(K, M, n.toArray(), 0.175, 0.105, 'spiegel', 0.03, 0.035); const w = V(0, 1, 0).cross(n).normalize(), h = n.clone().cross(w), at = (d, x, y) => V(...M).addScaledVector(n, d).addScaledVector(w, x).addScaledVector(h, y).toArray();
  K.add('spiegel', tube([P, at(-0.015, 0.125, -0.045), at(-0.052, 0.1, -0.036), at(-0.066, 0.05, -0.015), at(-0.056, 0.008, -0.002), b.toArray()], 0.0075, 48, 12)); K.add('bolzen', ball(0.014, 20), b.toArray());
  { const d = V(-0.17, 0.48, -0.48).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d); K.add('bolzen', cyl(0.033, 0.033, 0.03, 28), P, q); K.add('bolzen', cyl(0.007, 0.007, 0.022, 6), [P[0] + 0.036, P[1], P[2] + 0.004], [0, 0, Math.PI / 2]); }
  auspuff(K); federn(K);
  // Scheinwerfer: Spiegel, Birne und gewölbtes Glas in den Töpfen des Modells
  for (const s of [1, -1]) { const M = new THREE.Matrix4().compose(V(s * 0.345, 0.368, 1.668), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(s * 0.152, -0.173, 0.973).normalize()), V(1, 1, 1)), put = (m, g, role) => K.add(m, g, 0, M, role);
    put('lampe', crease(new THREE.LatheGeometry([[0.0001, -0.03], [0.03, -0.026], [0.055, -0.014], [0.075, 0.003]].map(([r, y]) => new THREE.Vector2(r, y)), 40).rotateX(Math.PI / 2), 60), 'lamp'); put('birne', ball(0.02, 18).translate(0, 0, -0.008), 'lamp'); put('klar', ball(0.075, 28).scale(1, 1, 0.24), 'clear'); put('ring', torus(0.075, 0.005, 10, 44)); }
  // Schalthebel rechts neben dem Sitz (das Modell hat keinen)
  K.add('boden', box(0.07, 0.03, 0.12, 0.008, [4, 4, 4]), [-0.285, 0.262, 0.05]); K.add('hebel', cyl(0.018, 0.034, 0.05, 24), [-0.285, 0.298, 0.05]); K.add('kolben', tube([[-0.285, 0.3, 0.05], [-0.285, 0.42, 0.056], [-0.285, 0.545, 0.035]], 0.007, 12, 10)); K.add('hebel', ball(0.024, 20), [-0.285, 0.55, 0.034]);
}
export function build(name, env) { const K = new B.Kit(name); buggy(K, env); return K.out(env); }
