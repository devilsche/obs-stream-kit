/* Race – Werkzeug für Bausätze: vorhandene Netze eines Modells nach Lage und Form in Werkstoffe zerlegen, spiegeln, weglassen.
 *   split(K, env, wahl(Teil), zone, cuts?)   zone({ c, n, lo, hi, t, u }) je Dreieck (Mitte, Normale, Kiste und Größe des zusammenhängenden Stücks, Bildpunkt)
 *                                     → Werkstoff aus K.mats | null (bleibt, wie es ist) | false (fällt weg)
 *                                     cuts = [[Achse, Wert, Kiste], …]: vorher gerade durchschneiden, wo der Schwerpunkt des Dreiecks in der Kiste liegt (saubere Nähte)
 *   twinned(env, wahl, kiste)      Stücke ganz in der Kiste zusätzlich auf die andere Seite spiegeln (behalten Bild und Material)
 * Maße in Autoachsen: +x links, +y oben, +z vorn, Ursprung am Boden zwischen den Achsen, Meter. */
import { raw } from './race_bus_parts.mjs';
// zusammenhängende Stücke: Nummer je Dreieck und Kiste je Stück
export function pieces(g, env) {
  const n = g.P.length / 3, id = new Int32Array(n), par = [], at = new Map(), top = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((j) => Math.round(g.P[i * 3 + j] * 2000)).join(); let j = at.get(k); if (j === undefined) { j = par.length; at.set(k, j); par.push(j); } id[i] = j; }
  for (let i = 0; i < g.I.length; i += 3) { const a = top(id[g.I[i]]); par[top(id[g.I[i + 1]])] = a; par[top(id[g.I[i + 2]])] = top(a); }
  const by = new Map(); for (let i = 0; i < g.I.length; i += 3) { const r = top(id[g.I[i]]); let b = by.get(r); if (!b) by.set(r, (b = { lo: [9, 9, 9], hi: [-9, -9, -9], t: 0, I: [] })); b.t++; for (let j = 0; j < 3; j++) { const v = g.I[i + j]; b.I.push(v); for (let k = 0; k < 3; k++) { const x = g.P[v * 3 + k] - [0, env.ground, env.mid][k]; b.lo[k] = Math.min(b.lo[k], x); b.hi[k] = Math.max(b.hi[k], x); } } }
  return [...by.values()];
}
// Dreiecke an Ebenen teilen; neue Ecken hängen hinten an
function chop(g, env, cuts) {
  const P = [...g.P], Q = [...g.Q], U = [...g.U], off = [0, env.ground, env.mid]; let I = [...g.I]; for (const [k, v0, b] of cuts) { const v = v0 + off[k], J = [], mid = (a, b) => { const t = (v - P[a * 3 + k]) / (P[b * 3 + k] - P[a * 3 + k]), n = P.length / 3; for (const [A, w] of [[P, 3], [Q, 3], [U, 2]]) for (let j = 0; j < w; j++) A.push(A[a * w + j] + (A[b * w + j] - A[a * w + j]) * t); return n; };
    for (let i = 0; i < I.length; i += 3) { let t = [I[i], I[i + 1], I[i + 2]]; const c = [0, 1, 2].map((j) => t.reduce((a, q) => a + P[q * 3 + j], 0) / 3 - off[j]), s = t.map((q) => P[q * 3 + k] > v), n = s.filter(Boolean).length; if (n === 0 || n === 3 || !c.every((x, j) => x >= b[j] && x <= b[j + 3])) { J.push(...t); continue; } const o = s.indexOf(n === 1); t = [t[o], t[(o + 1) % 3], t[(o + 2) % 3]]; const x = mid(t[0], t[1]), y = mid(t[0], t[2]); J.push(t[0], x, y, x, t[1], t[2], x, t[2], y); } I = J; }
  g.P = Float32Array.from(P); g.Q = Float32Array.from(Q); g.U = Float32Array.from(U); g.I = Uint32Array.from(I);
}
export function split(K, env, pick, zone, cuts = []) {
  const sum = {}; for (const g of [...env.body]) { if (!pick(g)) continue; if (cuts.length) chop(g, env, cuts); const J = [], out = {};
    for (const s of pieces(g, env)) for (let i = 0; i < s.I.length; i += 3) { const t = [s.I[i], s.I[i + 1], s.I[i + 2]], c = [0, 1, 2].map((k) => t.reduce((a, v) => a + g.P[v * 3 + k], 0) / 3 - [0, env.ground, env.mid][k]), q = [0, 1, 2].map((k) => t.reduce((a, v) => a + g.Q[v * 3 + k], 0)), l = Math.hypot(...q) || 1, u = [0, 1].map((k) => t.reduce((a, v) => a + g.U[v * 2 + k], 0) / 3);
      const m = zone({ c, n: q.map((v) => v / l), lo: s.lo, hi: s.hi, t: s.t, u, g }); sum[m] = (sum[m] || 0) + 1; if (m === null || m === undefined) { J.push(...t); continue; } if (m === false) continue; const o = (out[m] ??= [[], []]); for (const v of t) { o[0].push(g.P[v * 3], g.P[v * 3 + 1] - env.ground, g.P[v * 3 + 2] - env.mid); o[1].push(g.Q[v * 3], g.Q[v * 3 + 1], g.Q[v * 3 + 2]); } }
    g.I = Uint32Array.from(J); for (const m in out) { const [name, role] = m.split('|'); if (!K.mats[name]) throw new Error('Werkstoff fehlt: ' + name); K.add(name, raw(out[m][0], out[m][0].map((_, i) => i).slice(0, out[m][0].length / 3), out[m][1]), [0, 0, 0], [0, 0, 0], role || 'part'); }
  } console.log(K.name, 'zerlegt:', JSON.stringify(sum));
}
export function twinned(env, pick, b, test = () => true) {
  let n = 0; for (const g of env.body) { if (!pick(g)) continue; const s = pieces(g, env).filter((s) => [0, 1, 2].every((k) => s.lo[k] >= b[k] && s.hi[k] <= b[k + 3]) && test(s)); if (!s.length) continue; const old = g.P.length / 3, map = new Map(), P = [...g.P], Q = [...g.Q], U = [...g.U], I = [...g.I], c = (v) => { if (!map.has(v)) { map.set(v, P.length / 3); P.push(-g.P[v * 3], g.P[v * 3 + 1], g.P[v * 3 + 2]); Q.push(-g.Q[v * 3], g.Q[v * 3 + 1], g.Q[v * 3 + 2]); U.push(g.U[v * 2], g.U[v * 2 + 1]); } return map.get(v); };
    for (const e of s) for (let i = 0; i < e.I.length; i += 3) { I.push(c(e.I[i]), c(e.I[i + 2]), c(e.I[i + 1])); n++; } void old; g.P = Float32Array.from(P); g.Q = Float32Array.from(Q); g.U = Float32Array.from(U); g.I = Uint32Array.from(I); for (let k = 0; k < 3; k++) { g.lo = g.lo.slice(); g.hi = g.hi.slice(); } g.lo[0] = Math.min(g.lo[0], -g.hi[0]); g.hi[0] = Math.max(g.hi[0], -g.lo[0]); } console.log('gespiegelt:', n, 'Dreiecke');
}
