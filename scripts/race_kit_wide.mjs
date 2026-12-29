/* Race – Breitbau für Bausätze: vorhandenes Blech verfeinern und in Form ziehen, die Normalen gehen mit (Regel fat verschiebt nur Punkte).
 *   dense(env, wahl(Teil), wo(x, y, z), L, n)  Kanten länger als L Meter teilen, deren Mitte in der Gegend liegt (n Durchgänge); gemeinsame Kanten bleiben dicht
 *   push(env, f(x, y, z) → [dx, dy, dz] | null, wahl)  Punkte verschieben, Normalen über die Ableitung von f mitdrehen
 *   arches(o)                       fertiges f für vier Radläufe: o = { F: { z, y, out, open, r }, R: …, top: [voll, null], run: Auslauf in z, cut: [Seite ab, voll ab] }
 *                                   out = so weit nach außen, open = Radlauf so viel größer, r = Halbmesser der Kante (alles Meter), z0/z1 = Auslauf hinten/vorn [Beginn, Ende]
 *   stand(env, k, R, x)             Rad k auf den Boden stellen: Halbmesser R, Radmitte |x|
 *   blocks(env, wahl, kiste)        zum Nachsehen: zusammenhängende Stücke in der Kiste mit Werkstoff und Lage ausgeben
 *   keep(env, wahl, wo(x, y, z))   Punkte dort vor dem Vereinfachen schützen (Sprung in den ungenutzten Bildkoordinaten) – hält Stützkanten neben Sicken,
 *                                   damit die Verschattung aus der Sicke nicht weit ins Blech ausläuft; nur für Netze ohne Bild
 *   notch(weg, [[x, y, r], …], prof, oben) Profil für trail, dessen Unterkante den Endrohren in Bögen ausweicht; Punkte unterhalb wandern bis höchstens „oben“
 *   lid(K, m, S, o)                Dachkantenflügel: o = { x: halbe Breite, z: Beginn auf dem Dach (Zahl oder f(x)), len, up: Anstieg, t: Dicke, role }
 * Maße in Autoachsen: +x links, +y oben, +z vorn, Ursprung am Boden zwischen den Achsen, Meter. */
import { crease, raw } from './race_bus_parts.mjs';
export const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function dense(env, pick, at, L = 0.05, n = 3) {
  let add = 0; for (const g of env.body) { if (!pick(g)) continue; const P = [...g.P], Q = [...g.Q], U = [...g.U]; let I = [...g.I];
    for (let k = 0; k < n; k++) {
      const J = [], memo = new Map(), mid = (a, b) => { const key = a < b ? a * 4194304 + b : b * 4194304 + a; if (memo.has(key)) return memo.get(key); let m = -1; const d = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); if (d > L && at((P[a * 3] + P[b * 3]) / 2, (P[a * 3 + 1] + P[b * 3 + 1]) / 2 - env.ground, (P[a * 3 + 2] + P[b * 3 + 2]) / 2 - env.mid)) { m = P.length / 3; for (let j = 0; j < 3; j++) P.push((P[a * 3 + j] + P[b * 3 + j]) / 2); const q = [0, 1, 2].map((j) => Q[a * 3 + j] + Q[b * 3 + j]), l = Math.hypot(...q) || 1; Q.push(...q.map((v) => v / l)); for (let j = 0; j < 2; j++) U.push((U[a * 2 + j] + U[b * 2 + j]) / 2); } memo.set(key, m); return m; };
      for (let i = 0; i < I.length; i += 3) { let t = [I[i], I[i + 1], I[i + 2]]; let m = [mid(t[0], t[1]), mid(t[1], t[2]), mid(t[2], t[0])]; const c = m.filter((v) => v >= 0).length; if (!c) { J.push(...t); continue; } if (c === 3) { J.push(t[0], m[0], m[2], m[0], t[1], m[1], m[2], m[1], t[2], m[0], m[1], m[2]); continue; }
        const o = c === 1 ? m.findIndex((v) => v >= 0) : (m.findIndex((v) => v < 0) + 1) % 3; t = [t[o], t[(o + 1) % 3], t[(o + 2) % 3]]; m = [m[o], m[(o + 1) % 3]]; if (c === 1) J.push(t[0], m[0], t[2], m[0], t[1], t[2]); else J.push(t[0], m[0], t[2], m[0], m[1], t[2], m[0], t[1], m[1]); }
      add += (J.length - I.length) / 3; if (J.length === I.length) break; I = J;
    } g.P = Float32Array.from(P); g.Q = Float32Array.from(Q); g.U = Float32Array.from(U); g.I = Uint32Array.from(I);
  } console.log('verfeinert:', add, 'Dreiecke');
}
export function push(env, f, pick = () => true) {
  const h = 0.002; for (const g of env.body) { if (!pick(g)) continue; const P = Float32Array.from(g.P), Q = Float32Array.from(g.Q), lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let i = 0; i < P.length; i += 3) { const p = [g.P[i], g.P[i + 1] - env.ground, g.P[i + 2] - env.mid], e = f(...p); if (!e) continue; for (let k = 0; k < 3; k++) P[i + k] += e[k]; const C = [0, 1, 2].map((k) => { const q = [...p]; q[k] += h; const d = f(...q) || [0, 0, 0]; return d.map((v, j) => (v - e[j]) / h + (j === k ? 1 : 0)); }), x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], A = [x(C[1], C[2]), x(C[2], C[0]), x(C[0], C[1])], n = [0, 1, 2].map((j) => g.Q[i] * A[0][j] + g.Q[i + 1] * A[1][j] + g.Q[i + 2] * A[2][j]), l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) Q[i + k] = n[k] / l; }
    for (const v of g.I) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[v * 3 + k]); hi[k] = Math.max(hi[k], P[v * 3 + k]); } g.P = P; g.Q = Q; g.lo = lo; g.hi = hi; }
}
export const arches = ({ F, R, top: [y0, y1], cut: [x0, x1] }) => (x, y, z) => {
  const s = Math.abs(x); if (s < x0 || y > y1 + 0.12) return null; const w = z > 0 ? F : R, u = ease(x0, x1, s), a = w.out * u * (1 - ease(y0, y1, y)) * ease(w.z0[0], w.z0[1], z) * (1 - ease(w.z1[0], w.z1[1], z)), dy = y - w.y, dz = z - w.z, q = Math.hypot(dy, dz) || 1, b = w.open * u * (1 - ease(w.r, w.r + (w.fade || 0.2), q)) * ease(-0.05, 0.6, dy / q); return a || b ? [Math.sign(x) * a, b * dy / q, b * dz / q] : null;
};
export function stand(env, k, R, x) { const w = env.W[k], e = env.wheels[k], s = Math.sign(w.c[0]); w.c = [s * x, env.ground + R, w.c[2]]; w.r = R; e.x = s * x; e.y = R; e.r = R; }
export function blocks(env, pick, b, min = 0) {
  for (const g of env.body) { if (!pick(g)) continue; const n = g.P.length / 3, id = new Int32Array(n), par = [], at = new Map(), top = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }; for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((j) => Math.round(g.P[i * 3 + j] * 2000)).join(); let j = at.get(k); if (j === undefined) { j = par.length; at.set(k, j); par.push(j); } id[i] = j; } for (let i = 0; i < g.I.length; i += 3) { const a = top(id[g.I[i]]); par[top(id[g.I[i + 1]])] = a; par[top(id[g.I[i + 2]])] = top(a); }
    const m = new Map(); for (const v of g.I) { const r = top(id[v]), q = m.get(r) || m.set(r, [9, 9, 9, -9, -9, -9, 0]).get(r); q[6]++; for (let k = 0; k < 3; k++) { const x = g.P[v * 3 + k] - [0, env.ground, env.mid][k]; q[k] = Math.min(q[k], x); q[k + 3] = Math.max(q[k + 3], x); } }
    for (const q of m.values()) if (q[6] / 3 >= min && [0, 1, 2].every((k) => q[k] < b[k + 3] && q[k + 3] > b[k])) console.log('Stück', g.name, g.role, q[6] / 3, q.slice(0, 3).map((v) => v.toFixed(2)).join(), '..', q.slice(3, 6).map((v) => v.toFixed(2)).join()); }
}
export function lid(K, m, S, { x: X, z, len, up = 0.02, t = 0.022, role = 'part', n = 40 }) {
  const P = [], I = [], k = 8; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, x = u * X, e = Math.sqrt(1 - Math.abs(u) ** 7 * 0.75), z0 = typeof z === 'function' ? z(x) : z, l = len * e, y0 = S.top(x, z0) ?? S.top(x * 0.96, z0), y1 = S.top(x, z0 + 0.05) ?? y0; for (const [a, b] of [[-0.05, y1 + 0.001], [0, y0 + 0.006], [l * 0.55, y0 + 0.006 + up * 0.35], [l - 0.004, y0 + 0.006 + up], [l, y0 + up], [l - 0.004, y0 + up - 0.008], [l * 0.5, y0 + up * 0.3 - t * 0.8], [-0.02, y0 - t - 0.012]]) P.push(x, b, z0 - a); }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + (j + 1) % k; I.push(a, b, a + k, b, b + k, a + k); } for (const e of [0, n]) for (let j = 1; j + 1 < k; j++) { const o = e * k; e ? I.push(o, o + j, o + j + 1) : I.push(o, o + j + 1, o + j); }
  let v = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]].map((q) => [P[q * 3], P[q * 3 + 1] - 1, P[q * 3 + 2]]); v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } if (v < 0) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
  K.add(m, crease(raw(P, I), 40), undefined, undefined, role);
}
export function keep(env, pick, at) { for (const g of env.body) if (pick(g)) for (let i = 0; i < g.P.length / 3; i++) { const on = at(g.P[i * 3], g.P[i * 3 + 1] - env.ground, g.P[i * 3 + 2] - env.mid); g.U[i * 2] = on ? 5 : 0; g.U[i * 2 + 1] = 0; } }
export const notch = (path, pipes, prof, top) => (t) => { const x = path[Math.round(t * (path.length - 1))][0]; let y0 = -1; for (const [px, py, r] of pipes) for (const s of [1, -1]) { const d = x - s * px, q = r + 0.013; if (Math.abs(d) < q) y0 = Math.max(y0, py + Math.sqrt(q * q - d * d)); } y0 = Math.min(y0, top - 0.006); return prof.map(([a, y], i) => [a, Math.max(y, Math.min(top, y0 + (y - prof[0][1]) * 0.02))]); };
