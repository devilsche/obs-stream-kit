/* Race – PUBG Buggy: das Modell hat die Form des Vorbilds, aber weder Bilder noch getrennte Werkstoffe. Hier bekommt jedes Stück seinen
 * Werkstoff nach dem offiziellen Bild (gelber Lack mit Rost, dunkles Rohrgestell, gelbe Gurte, rote Federn), dazu staubige Stollenreifen,
 * Schraubenfedern, Uhren, Lampengläser und ein Innenspiegel am Dachrohr. cars.json: kit = diese Datei, parts = "pbuggy".
 * Stücke werden in den Maßen des Modells angesprochen: a = |quer|, y = hoch, z = längs (vorn +), S = Maßstab. */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import { split, pieces } from './race_kit_split.mjs';
import { replace } from './race_kit_wheels.mjs';
import { mudTyre, RAD } from './race_kit_stollen.mjs';
const { V, box, cyl, ball, torus, tube, mirror, crease, raw } = B, S = 0.925, Z0 = 0.117, Y0 = 0.0;
const MATS = {
  lack: [null, '#ffffff', 0.3, 0.45], rohr: [null, '#37302f', 0.55, 0.5], bruecke: [null, '#5b4a44', 0.55, 0.6], lenker: [null, '#45403e', 0.5, 0.55], feder: [null, '#c8463b', 0.1, 0.45], daempfer: [null, '#57504c', 0.6, 0.45], kolben: [null, '#a8a5a0', 0.9, 0.25], bolzen: [null, '#77706a', 0.75, 0.42],
  gurt: [null, '#c9971a', 0.21, 0.8], sitz: [null, '#4a403c', 0.35, 0.5], schale: [null, '#3a302c', 0.3, 0.55], fass: [null, '#3d3532', 0.45, 0.42], motor: [null, '#57534e', 0.6, 0.5], motor2: [null, '#37332f', 0.5, 0.6], auspuff: [null, '#6b5344', 0.7, 0.5], leitung: [null, '#141415', 0, 0.55], boden: [null, '#3e3935', 0.4, 0.7], innen: [null, '#4a403a', 0.45, 0.62],
  brett: [null, '#2a2725', 0.3, 0.6], ring: [null, '#8c8780', 0.85, 0.35], zifferblatt: [null, '#0b0b0c', 0, 0.5], kranz: ['leather', '#201d1c'], hebel: ['leather', '#232020'], speiche: [null, '#6f6a64', 0.75, 0.42], topf: [null, '#4b4441', 0.6, 0.45], lampe: [null, '#d8d2c2', 0.9, 0.2], birne: [null, '#fff6dc', 0, 0.3], klar: [null, '#dfe6ea', 0.1, 0.05], rueck: [null, '#8a0505', 0, 0.15], tafel: [null, '#c9c6ba', 0, 0.55],
  felge: [null, '#756d69', 0.65, 0.48], stern: [null, '#5d5754', 0.6, 0.5], scheibe: [null, '#6f5f55', 0.75, 0.45], test: [null, '#ff00ff', 0, 0.5]
};
function pick({ c, lo, hi, t, g }) {
  const q = { a: Math.abs(lo[0] + hi[0]) / 2 / S, y: (lo[1] + hi[1]) / 2 / S + Y0, z: (lo[2] + hi[2]) / 2 / S + Z0, w: (hi[0] - lo[0]) / S, h: (hi[1] - lo[1]) / S, l: (hi[2] - lo[2]) / S }, m = /material_(\d)/.exec(g.full)[1];
  if (m === '3') return t === 62 ? 'leitung' : t === 254 || t === 112 ? 'gurt' : 'gurt';
  if (m === '2') return t === 16 ? false : q.z < -1.5 ? (q.y > 0.78 ? 'rueck|red' : 'tafel') : t === 17 ? false : q.z > 0.4 ? (t === 32 ? 'zifferblatt' : 'ring') : 'tafel';
  if (m === '1') {
    if (t === 645) return 'lack|paint'; if (q.w > 1 && q.h > 0.4) return 'innen'; if (t === 12 && q.z > 0.7) return false; if (t === 596) return 'kranz'; if (t === 496) return 'speiche'; if (t === 580) return 'sitz'; if (t === 308) return 'schale'; if (t === 1004) return 'motor'; if (t === 368 || t === 336 || t === 144) return 'auspuff'; if (t === 258) return 'boden'; if (t === 360) return 'motor2'; if (t === 264) return 'leitung'; if (t === 112) return 'topf'; if (t === 192) return 'ring'; if (t === 80) return 'brett'; if (t === 100 || t === 68) return 'brett'; if (t === 232) return 'bolzen'; if (q.z < -1) return t < 60 ? 'motor' : 'motor2'; return q.z > 0.2 && q.z < 0.4 ? 'speiche' : 'brett';
  }
  // 290 = Schraubenfeder samt unterem Teller
  if (t === 290) return c[1] < lo[1] + (hi[1] - lo[1]) * 0.22 ? 'daempfer' : 'feder'; if (t === 236 || t === 136 && q.a > 0.4) return 'bolzen'; if (t === 176 || t === 148) return 'daempfer'; if (t === 212 || t === 200 || t === 145 || t === 128) return 'bruecke'; if (t === 320) return 'fass'; if (t === 264 || t === 64 || t === 96 && q.a > 0.4 || t === 84 || t === 20 || t === 18 && q.a > 0.6) return 'lenker'; if (t === 60 && q.z < -0.4 && q.z > -1) return 'boden'; if (t <= 36 && q.a > 0.3 || t === 46 || t === 56) return 'bolzen';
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
function buggy(K, env) {
  Object.assign(K.mats, MATS); for (const k of ['FL', 'FR', 'RL', 'RR']) rad(env, k);
  split(K, env, (g) => /material_[0-3]/.test(g.full), pick);
  // Innenspiegel unter dem vorderen Dachrohr
  const M = [0, 1.045, 0.075]; mirror(K, M, [0, 0.03, -1], 0.17, 0.055, 'rohr', 0.02, 0.02); K.add('rohr', tube([[0, 1.045, 0.09], [0, 1.075, 0.1], [0, 1.108, 0.104]], 0.006, 8, 8));
  // Scheinwerfer: Spiegel, Birne und gewölbtes Glas in den Töpfen des Modells
  for (const s of [1, -1]) { const M = new THREE.Matrix4().compose(V(s * 0.345, 0.368, 1.668), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(s * 0.152, -0.173, 0.973).normalize()), V(1, 1, 1)), put = (m, g, role) => K.add(m, g, 0, M, role);
    put('lampe', crease(new THREE.LatheGeometry([[0.0001, -0.03], [0.03, -0.026], [0.055, -0.014], [0.075, 0.003]].map(([r, y]) => new THREE.Vector2(r, y)), 40).rotateX(Math.PI / 2), 60), 'lamp'); put('birne', ball(0.02, 18).translate(0, 0, -0.008), 'lamp'); put('klar', ball(0.075, 28).scale(1, 1, 0.24), 'clear'); put('ring', torus(0.075, 0.005, 10, 44)); }
  // Schalthebel rechts neben dem Sitz (das Modell hat keinen)
  K.add('boden', box(0.07, 0.03, 0.12, 0.008, [4, 4, 4]), [-0.285, 0.262, 0.05]); K.add('hebel', cyl(0.018, 0.034, 0.05, 24), [-0.285, 0.298, 0.05]); K.add('kolben', tube([[-0.285, 0.3, 0.05], [-0.285, 0.42, 0.056], [-0.285, 0.545, 0.035]], 0.007, 12, 10)); K.add('hebel', ball(0.024, 20), [-0.285, 0.55, 0.034]);
}
export function build(name, env) { const K = new B.Kit(name); buggy(K, env); return K.out(env); }
