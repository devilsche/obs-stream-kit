/* Race – Bombentrichter der Redzone: Form und Schnitt. Reine Rechnung ohne DOM und three.js, Bild (crater-view.js) und Physik (physics.js) nutzen dieselben Maße:
 * Die Bombe reißt ein Loch in die Fahrbahn, die Räder fallen wirklich hinein.
 *   depth(r)                   → Tiefe in m;   lift(f, r) → Höhe gegenüber der alten Fahrbahn bei f = Abstand / r (Mulde, aufgeworfener Rand bis REACH)
 *   skin(T, x, z, hint)        → Höhe der heilen Oberfläche (Fahrbahn, Randstein, Auslauf)
 *   cells(h)                   → { in: [Zelle], rim: [Zelle] }: Bruchstücke als konvexe Vielecke [[x, z], …] gegen den Uhrzeiger; in = fliegt weg, rim = bleibt angehoben liegen
 *   inside(poly, cell)         → Teil des Vielecks in der Zelle;   outside(polys, cell) → was übrig bleibt
 * Vielecke sind Listen von Punkten [x, y, z, …weitere Werte]; beim Schneiden wird alles mitgemischt (Farbe, Lage auf der Strecke, Normale). */
export const REACH = 1.7, LIP = 0.15, SIDES = 20;
const { cos, sin, PI, hypot, min, max } = Math;
export const depth = (r) => min(0.5, max(0.36, 0.22 * r));
export function lift(f, r) { if (f >= REACH) return 0; if (f < 1) { const g = 1 - f * f; return LIP - (depth(r) + LIP) * g * g; } const u = 1 - (f - 1) / (REACH - 1); return LIP * u * u * (3 - 2 * u); }
// Zufall, der auf jedem Rechner gleich ausfällt
export function dice(h) { let s = (Math.abs(Math.round(h.x * 131.7) * 7919 + Math.round(h.z * 97.3) * 104729) % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const L = {};
export function skin(T, x, z, hint = -1) { T.locate(x, z, hint, L); const q = L.q, i = L.i; return L.y + T.surf(i, q) - (T.Y[i] - q * T.BANK[i]); }

// Vieleck an einer Geraden abschneiden; behalten wird die Seite, auf der nx·x + nz·z ≤ d ist
function cut(p, nx, nz, d, rest) {
  const o = [], r = rest && []; for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], u = nx * a[0] + nz * a[2] - d, v = nx * b[0] + nz * b[2] - d; if (u <= 0) o.push(a); if (u >= 0 && r) r.push(a);
    if (u < 0 && v > 0 || u > 0 && v < 0) { const t = u / (u - v), m = a.map((x, k) => x + (b[k] - x) * t); o.push(m); if (r) r.push(m); }
  } if (rest) rest.p = r.length > 2 ? r : null; return o.length > 2 ? o : null;
}
const area = (p) => { let s = 0; for (let i = 1; i + 1 < p.length; i++) s += Math.abs((p[i][0] - p[0][0]) * (p[i + 1][2] - p[0][2]) - (p[i + 1][0] - p[0][0]) * (p[i][2] - p[0][2])); return s / 2; };
// Kanten einer Zelle als nach außen zeigende Geraden
const edges = (c) => c.edges ||= c.map(([x, z], i) => { const [a, b] = c[(i + 1) % c.length], l = hypot(a - x, b - z) || 1, nx = (b - z) / l, nz = -(a - x) / l; return [nx, nz, nx * x + nz * z]; });
export function inside(p, c) { for (const [nx, nz, d] of edges(c)) { p = cut(p, nx, nz, d); if (!p) return null; } return area(p) > 1e-5 ? p : null; }
export function outside(list, c) {
  const out = []; for (let p of list) { if (!inside(p, c)) { out.push(p); continue; } for (const [nx, nz, d] of edges(c)) { const r = {}; p = cut(p, nx, nz, d, r); if (r.p && area(r.p) > 1e-5) out.push(r.p); if (!p) break; } } return out;
}
export const ring = (h, f, n = SIDES) => Array.from({ length: n }, (_, k) => [h.x + cos(k / n * 2 * PI) * h.r * f, h.z + sin(k / n * 2 * PI) * h.r * f]);

/* Bruchstücke: Voronoi-Zellen um gestreute Punkte, in der Mitte kleiner, am Rand größer. Ein Kranz Hilfspunkte außen begrenzt sie, dessen Zellen bleiben heile Fahrbahn. */
export function cells(h) {
  const r = h.r, rnd = dice(h), P = [[h.x + (rnd() - 0.5) * 0.2 * r, h.z + (rnd() - 0.5) * 0.2 * r, 0]]; for (const [f, n, j, kind] of [[0.42, 6, 0.2, 0], [0.82, 11, 0.2, 0], [1.26, 13, 0.16, 1], [1.95, 15, 0.16, 2]]) { const o = rnd() * 6.283; for (let k = 0; k < n; k++) { const a = o + (k + (rnd() - 0.5) * 0.9) / n * 2 * PI, d = r * (f + (rnd() - 0.5) * 2 * j); P.push([h.x + cos(a) * d, h.z + sin(a) * d, kind]); } }
  const out = { in: [], rim: [] }; for (const a of P) {
    if (a[2] === 2) continue; let p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [h.x + x * r * 3, 0, h.z + z * r * 3]); for (const b of P) { if (b === a) continue; const nx = b[0] - a[0], nz = b[1] - a[1]; p = cut(p, nx, nz, (b[0] * b[0] - a[0] * a[0] + b[1] * b[1] - a[1] * a[1]) / 2); if (!p) break; }
    if (p) out[a[2] ? 'rim' : 'in'].push(p.map(([x, , z]) => [x, z]));
  } return out;
}
