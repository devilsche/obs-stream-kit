/* Race – Umgebungsverschattung (AO) der Automodelle, beim Bauen je Punkt gerechnet (scripts/build_race_cars.mjs):
 * von jedem Punkt gehen Strahlen in den Halbraum über der Fläche; je mehr davon nach kurzem Weg am eigenen Auto oder auf dem
 * beschatteten Boden darunter enden, desto dunkler. Glas verdeckt nichts. Große Dreiecke werden nur dort geteilt, wo die
 * Verschattung sich zwischen den Ecken ändert, beide Nachbarn einer Kante gleich – so entstehen weder Schlieren noch Risse.
 *   occluder([{ P, I, o }])             Netze (o = Verschiebung) → Suchbaum
 *   cast(world, x, y, z, dx, dy, dz, weit)  Weg bis zum ersten Treffer (auch scripts/race_bus_parts.mjs legt damit Fugen aufs Blech)
 *   bakeAO(g, world, { … }) → g         g bekommt A = Uint8Array, zwei Werte je Punkt: Vorderseite, Rückseite (doppelseitiges Blech)
 * Zur Laufzeit liest race/js/ao.js die Werte. */
const LEAF = 4, R0 = 1.6, TAU = Math.PI * 2;

// Suchbaum über alle Dreiecke (Teilung an der Mitte der Schwerpunkte, das genügt hier)
export function occluder(list) {
  let n = 0; for (const g of list) n += g.I.length / 3; const T = new Float32Array(n * 9), C = new Float32Array(n * 3), id = new Uint32Array(n); let t = 0;
  for (const { P, I, o = [0, 0, 0] } of list) for (let i = 0; i < I.length; i += 3, t++) { for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) { const v = P[I[i + k] * 3 + j] + o[j]; T[t * 9 + k * 3 + j] = v; C[t * 3 + j] += v / 3; } id[t] = t; }
  const B = [], L = []; // je Knoten: Kiste (6), dann [Anfang, Anzahl] im Blatt oder [rechtes Kind, 0]
  const make = (a, b) => {
    const k = L.length / 2, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9]; L.push(0, 0);
    for (let i = a; i < b; i++) for (let j = 0; j < 3; j++) { const q = id[i] * 9 + j; for (let e = 0; e < 9; e += 3) { const v = T[q + e]; if (v < lo[j]) lo[j] = v; if (v > hi[j]) hi[j] = v; } const c = C[id[i] * 3 + j]; if (c < cl[j]) cl[j] = c; if (c > ch[j]) ch[j] = c; }
    B.push(...lo, ...hi); const d = ch.map((v, j) => v - cl[j]), x = d.indexOf(Math.max(...d)); if (b - a <= LEAF || d[x] < 1e-6) { L[k * 2] = a; L[k * 2 + 1] = b - a; return k; }
    const m = (cl[x] + ch[x]) / 2; let i = a, j = b - 1; while (i <= j) { if (C[id[i] * 3 + x] < m) i++; else { const s = id[i]; id[i] = id[j]; id[j--] = s; } } if (i === a || i === b) i = (a + b) >> 1;
    make(a, i); L[k * 2] = make(i, b); return k;
  };
  if (n) make(0, n); const S = new Float32Array(n * 9); for (let i = 0; i < n; i++) S.set(T.subarray(id[i] * 9, id[i] * 9 + 9), i * 9);
  return { B: Float32Array.from(B), L: Int32Array.from(L), T: S, n, id };
}
const stack = new Int32Array(128); export const last = { tri: -1 };   // zuletzt getroffenes Dreieck (Reihenfolge des Suchbaums, world.id = ursprüngliche Nummer)
// kürzester Weg bis zum ersten Treffer, höchstens far
export function cast({ B, L, T, n }, ox, oy, oz, dx, dy, dz, far) {
  last.tri = -1; if (!n) return far; const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let sp = 0, k = 0;
  for (;;) {
    const b = k * 6; let a = (B[b] - ox) * ix, c = (B[b + 3] - ox) * ix, t0 = a < c ? a : c, t1 = a < c ? c : a; a = (B[b + 1] - oy) * iy; c = (B[b + 4] - oy) * iy; t0 = Math.max(t0, a < c ? a : c); t1 = Math.min(t1, a < c ? c : a); a = (B[b + 2] - oz) * iz; c = (B[b + 5] - oz) * iz; t0 = Math.max(t0, a < c ? a : c); t1 = Math.min(t1, a < c ? c : a);
    if (t1 >= 0 && t0 <= t1 && t0 < far) {
      const m = L[k * 2 + 1]; if (!m) { stack[sp++] = L[k * 2]; k++; continue; }
      for (let i = L[k * 2] * 9, e = i + m * 9; i < e; i += 9) {
        const ax = T[i], ay = T[i + 1], az = T[i + 2], ux = T[i + 3] - ax, uy = T[i + 4] - ay, uz = T[i + 5] - az, vx = T[i + 6] - ax, vy = T[i + 7] - ay, vz = T[i + 8] - az, px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
        if (det > -1e-12 && det < 1e-12) continue; const f = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * f; if (u < 0 || u > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) * f; if (v < 0 || u + v > 1) continue; const t = (vx * qx + vy * qy + vz * qz) * f; if (t > 1e-5 && t < far) { far = t; last.tri = i / 9; }
      }
    }
    if (!sp) return far; k = stack[--sp];
  }
}
// gleichmäßig verteilte Richtungen, zur Normale hin dichter (Kosinus)
const dirs = (n) => Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n, w = i * 2.399963, r = Math.sqrt(u); return [r * Math.cos(w), r * Math.sin(w), Math.sqrt(1 - u)]; });

/* opt: rays = Strahlen je Punkt, lift = Abstand des Startpunkts von der Fläche, foot = [x, z0, z1] Umriss des Autos am Boden, o = Lage des
 *   Netzes, two = Rückseite mitrechnen, spin = Welt aus Rumpf und Nachbarteilen, gegen die das Netz (Rad) in acht Stellungen
 *   um seine Achse gedreht wird (Mittel, dreht sich also schadlos mit), max = Anteil zusätzlicher Dreiecke, split = kleinste Kante, steps = Helligkeitsstufen */
export function bakeAO(g, world, { rays = 96, lift = 0.003, foot, o = [0, 0, 0], two = false, spin = null, max = 0.12, split = 0.05, tol = 0.07, steps = 31 } = {}) {
  rays = Math.round(rays * (+process.env.RACE_AO_RAYS || 1)); const D = dirs(rays), memo = new Map(), F = [Math.max(0, foot[0] - 0.08), foot[1] + 0.12, foot[2] - 0.12];
  const see = (x, y, z, nx, ny, nz) => {
    const l = Math.hypot(nx, ny, nz); if (!(l > 1e-6)) return 1; nx /= l; ny /= l; nz /= l; const k = Math.round(x * 4000) + ',' + Math.round(y * 4000) + ',' + Math.round(z * 4000) + ',' + Math.round(nx * 24) + ',' + Math.round(ny * 24) + ',' + Math.round(nz * 24), old = memo.get(k); if (old !== undefined) return old;
    // stetiges Achsenkreuz zur Normale (Duff u. a.), damit benachbarte Punkte dieselben Strahlen sehen und nichts rauscht
    const s = nz >= 0 ? 1 : -1, a = -1 / (s + nz), b = nx * ny * a, tx = 1 + s * nx * nx * a, ty = s * b, tz = -s * nx, bx = b, by = s + ny * ny * a, bz = -ny; let sum = 0; x += nx * lift; y += ny * lift; z += nz * lift;
    for (let i = 0; i < rays; i++) {
      const d = D[i]; let dx = tx * d[0] + bx * d[1] + nx * d[2], dy = ty * d[0] + by * d[1] + ny * d[2], dz = tz * d[0] + bz * d[1] + nz * d[2]; let t = cast(world, x + (spin ? 0 : o[0]), y + (spin ? 0 : o[1]), z + (spin ? 0 : o[2]), dx, dy, dz, R0), px = x, py = y, pz = z;
      if (spin) { if (t >= R0) { const w = (i % 8) / 8 * TAU, c = Math.cos(w), q = Math.sin(w); [py, pz] = [py * c - pz * q, py * q + pz * c]; [dy, dz] = [dy * c - dz * q, dy * q + dz * c]; t = cast(spin, px + o[0], py + o[1], pz + o[2], dx, dy, dz, R0); } }
      if (t < R0) { sum += (t / R0) ** 1.2 * 0.7; continue; }
      const h = py + o[1]; if (dy >= -1e-4 || h <= 0) { sum += h > 0 || dy > 0 ? 1 : 0; continue; }
      const r = -h / dy, gx = Math.abs(px + o[0] + dx * r) - F[0], gz = pz + o[2] + dz * r, e = Math.max(gx, gz - F[2], F[1] - gz); sum += Math.min(1, Math.max(0.05, 0.4 + e / 1.1));   // Boden: unter dem Auto dunkel, daneben schnell hell
    }
    const v = Math.min(1, sum / rays / 0.93); memo.set(k, v); return v;
  };
  let P = [...g.P], Q = [...g.Q], U = [...g.U], I = [...g.I]; const base = I.length;
  // zeigt die Normale gegen den Umlaufsinn, zählt die sichtbare Seite
  const side = []; { const s = new Float32Array(P.length / 3); for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const v of [a, b, c]) s[v / 3] += x * Q[v] + y * Q[v + 1] + z * Q[v + 2]; } for (const v of s) side.push(v < 0 ? -1 : 1); }
  const A = [], B = [], at = (i) => { const k = i * 3, s = side[i]; A[i] = see(P[k], P[k + 1], P[k + 2], Q[k] * s, Q[k + 1] * s, Q[k + 2] * s); B[i] = two ? see(P[k], P[k + 1], P[k + 2], -Q[k] * s, -Q[k + 1] * s, -Q[k + 2] * s) : 0; };
  for (let i = 0; i < P.length / 3; i++) at(i);
  const pos = (i) => Math.round(P[i * 3] * 5000) + ',' + Math.round(P[i * 3 + 1] * 5000) + ',' + Math.round(P[i * 3 + 2] * 5000);
  for (let pass = 0; pass < 6; pass++) {
    const room = base * (1 + max) - I.length; if (room < 6) break; const ids = []; for (let i = 0; i < P.length / 3; i++) ids[i] = pos(i); const E = new Map();
    for (let i = 0; i < I.length; i += 3) for (let j = 0; j < 3; j++) {
      const a = I[i + j], b = I[i + (j + 1) % 3], len = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); if (len < split) continue; const k = ids[a] < ids[b] ? ids[a] + '|' + ids[b] : ids[b] + '|' + ids[a]; let e = E.get(k); if (!e) E.set(k, e = { err: 0, seen: new Set() }); const q = a < b ? a * 1e7 + b : b * 1e7 + a; if (e.seen.has(q)) continue; e.seen.add(q);
      for (const u of len > 0.35 ? [0.25, 0.5, 0.75] : [0.5]) for (const f of two ? [1, -1] : [1]) { const m = [0, 1, 2].map((c) => P[a * 3 + c] + (P[b * 3 + c] - P[a * 3 + c]) * u), n = [0, 1, 2].map((c) => (Q[a * 3 + c] * side[a] * (1 - u) + Q[b * 3 + c] * side[b] * u) * f), S = f > 0 ? A : B, err = Math.abs(see(...m, ...n) - (S[a] + (S[b] - S[a]) * u)); e.err = Math.max(e.err, (err - tol) * Math.min(1, len / 0.4)); }
    }
    const cut = new Set([...E].filter(([, e]) => e.err > 0).sort((a, b) => b[1].err - a[1].err).slice(0, Math.floor(room / 6)).map(([k]) => k)); if (!cut.size) break;
    const mid = new Map(), J = [], half = (a, b) => { const k = a < b ? a * 1e7 + b : b * 1e7 + a; let m = mid.get(k); if (m === undefined) { m = P.length / 3; mid.set(k, m); for (let c = 0; c < 3; c++) P.push((P[a * 3 + c] + P[b * 3 + c]) / 2); const n = [0, 1, 2].map((c) => Q[a * 3 + c] + Q[b * 3 + c]), l = Math.hypot(...n) || 1; Q.push(...n.map((v) => v / l)); for (let c = 0; c < 2; c++) U.push((U[a * 2 + c] + U[b * 2 + c]) / 2); side.push(side[a]); at(m); } return m; };
    for (let i = 0; i < I.length; i += 3) {
      const t = [I[i], I[i + 1], I[i + 2]], m = [0, 1, 2].map((j) => { const a = t[j], b = t[(j + 1) % 3], k = ids[a] < ids[b] ? ids[a] + '|' + ids[b] : ids[b] + '|' + ids[a]; return cut.has(k) ? half(a, b) : -1; }), n = m.filter((x) => x >= 0).length;
      if (!n) J.push(...t); else if (n === 3) J.push(t[0], m[0], m[2], m[0], t[1], m[1], m[2], m[1], t[2], m[0], m[1], m[2]); else if (n === 1) { const j = m.findIndex((x) => x >= 0), a = t[j], b = t[(j + 1) % 3], c = t[(j + 2) % 3]; J.push(a, m[j], c, m[j], b, c); } else { const j = m.findIndex((x) => x < 0), a = t[j], b = t[(j + 1) % 3], c = t[(j + 2) % 3], x = m[(j + 1) % 3], y = m[(j + 2) % 3]; J.push(x, c, y, a, b, x, a, x, y); }
    }
    I = J;
  }
  // 32 Stufen genügen (zwischen den Ecken wird weich übergeblendet) und lassen sich deutlich besser packen
  const O = new Uint8Array(P.length / 3 * 2); for (let i = 0; i < P.length / 3; i++) { O[i * 2] = Math.round(A[i] * steps) * 255 / steps; O[i * 2 + 1] = Math.round(B[i] * steps) * 255 / steps; }
  return { P: Float32Array.from(P), Q: Float32Array.from(Q), U: Float32Array.from(U), I: Uint32Array.from(I), A: O };
}
