/* Race – Felsen am „Ridge pass“: Bögen aus gewachsenem Fels über der Straße und Höhlen in den Felsanschnitten.
 *   ARCHES = [{ s, sd, skew }]        sd = Seite der Felswand, aus der der Bogen kommt; er fußt hinter der gegenüberliegenden Begrenzung
 *   CAVES  = [{ s, sd, r, h, deep }]  halbe Breite, Höhe des Eingangs, Tiefe; alles in Metern
 *   dent(s, sd, y) → 0..1             wie weit die Wand hier zurückspringt (die Felswand in ridge-world.js liest es)
 *   pit(s, sd, d, C) → bool           hier muss das Gelände (Maschenweite C) unter die Höhle sinken, sonst wüchse der Hang hinein
 *   arches(kit, cliff, taken)         baut die Bögen aus dem Fels der Wände. Nur Bild: gefahren wird darunter hindurch, die Füße stehen hinter der Begrenzung */
import { cut } from './ridge.js';
import { noise } from '../track.js';
export const ARCHES = [{ s: 690, sd: -1, skew: 5 }, { s: 2890, sd: 1, skew: -6 }];
export const CAVES = [{ s: 616, sd: -1, r: 4.2, h: 4.6, deep: 5.6 }, { s: 958, sd: 1, r: 5.4, h: 5.6, deep: 6 }, { s: 1032, sd: 1, r: 3, h: 3.4, deep: 4.6 }, { s: 1352, sd: -1, r: 4.6, h: 4.6, deep: 5.4 }, { s: 1948, sd: -1, r: 5, h: 5.4, deep: 6 }, { s: 2606, sd: -1, r: 4.2, h: 4.4, deep: 5.4 }, { s: 3206, sd: -1, r: 3.8, h: 3.9, deep: 5 }];
export function dent(s, sd, y) { for (const c of CAVES) { if (c.sd !== sd) continue; const u = (s - c.s) / c.r + 0.18 * (noise(y * 0.9, c.s) - 0.5), v = Math.max(0, y) / (c.h * (0.88 + 0.24 * noise(s * 0.6, c.s))), k = 1 - u * u - v * v; if (k > 0) return Math.sqrt(Math.min(1, k * 1.25)) * c.deep; } return 0; }
export const mouth = (s, sd) => CAVES.some((c) => c.sd === sd && Math.abs(s - c.s) < c.r + 1.5);
export const pit = (s, sd, d, C) => d < 11.5 && CAVES.some((c) => c.sd === sd && Math.abs(s - c.s) < c.r + C * 1.3);

export function arches({ THREE, T, scene, gnd, rich }, cliff, taken) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 1, 0);
  for (const { s, sd, skew } of ARCHES) {
    const i = Math.round(s / T.ds), H = cut(T, i, sd), Y = T.Y[i], a = T.rail(i, sd), b = T.rail(i, -sd), at = (q, y, f) => V(T.X[i] - T.TZ[i] * q + T.TX[i] * f, y, T.Z[i] + T.TX[i] * q + T.TZ[i] * f), foot = at(-sd * (b + 5.4), 0, skew); foot.y = gnd(foot.x, foot.z);
    const line = new THREE.CatmullRomCurve3([at(sd * (a + 11), Y + H - 2.2, -skew), at(sd * (a + 5), Y + H + 0.4, -skew * 0.8), at(sd * a * 0.45, Y + 13.2, -skew * 0.3), at(-sd * b * 0.55, Y + 12.8, skew * 0.35), at(-sd * (b + 2.9), Y + 8.4, skew * 0.8), at(-sd * (b + 4.7), Y + 3.4, skew), V(foot.x, Math.min(foot.y, Y) - 3, foot.z)], false, 'centripetal');
    const L = rich ? 64 : 36, R = rich ? 20 : 12, P = [], A = [], I = [];
    for (let k = 0; k <= L; k++) { const u = k / L, p = line.getPointAt(u), t = line.getTangentAt(u), w = V().crossVectors(t, up).normalize(), n = V().crossVectors(w, t), thick = 1.55 + 1.5 * Math.pow(Math.abs(u - 0.47) * 1.9, 2.2) + 0.5 * (noise(u * 9, s) - 0.5);
      for (let j = 0; j < R; j++) { const g = j / R * Math.PI * 2, c = Math.cos(g), d = Math.sin(g), box = 1 / Math.pow(Math.abs(c) ** 3 + Math.abs(d) ** 3, 1 / 3), q = p.clone().addScaledVector(w, c * thick * 1.55 * box).addScaledVector(n, d * thick * box); const f = 0.62 * (noise(q.x * 0.45 + q.y * 0.3, q.z * 0.45 + s) - 0.5) + 0.34 * (noise(q.x * 1.3 + 7, q.y * 1.5 + q.z * 1.2) - 0.5) + 0.22 * (Math.floor(noise(q.y * 0.9, 5) * 4) / 4 - 0.4); q.addScaledVector(w, c * f * 1.5).addScaledVector(n, d * f * 1.5); P.push(q.x, q.y, q.z); A.push(0, 0, 0, 4 + Math.max(-4, Math.min(3, q.y - Y))); }
      if (k) for (let j = 0; j < R; j++) { const o = (k - 1) * R, m = (j + 1) % R; I.push(o + j, o + m, o + R + j, o + m, o + R + m, o + R + j); } }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g = g.toNonIndexed(); g.computeVertexNormals(); const o = new THREE.Mesh(g, cliff); o.castShadow = o.receiveShadow = true; scene.add(o); taken.push([foot.x, foot.z, 36]);
  }
}
