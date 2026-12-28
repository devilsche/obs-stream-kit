/* Race – Werkzeug für Bausätze: Zweifarblack mit sauberer Kante, Aufkleber, Blech tauschen. Arbeitet auf losen Dreiecken
 * („Suppe“: Liste aus { p: [[x, y, z] × 3], n: [[x, y, z] × 3] }) in Autoachsen (+x links, +y oben, +z vorn, Boden 0), Meter.
 *   take(env, wahl(Teil), test({ c, n, g }))   Dreiecke aus dem Modell nehmen → Suppe
 *   drop(env, wahl, kiste, ganz?)              zusammenhängende Stücke in der Kiste weglassen (ganz = false: Dreiecke nach Schwerpunkt)
 *   soup(Geometrie, Lage?, Drehung?)           Suppe aus einem Grundkörper
 *   clip(suppe, f)                             entlang f(x, y, z) = 0 zerschneiden → [f > 0, f ≤ 0]
 *   put(K, Werkstoff, suppe, Rolle?)           Suppe als Teil des Bausatzes ablegen
 *   swapSides(env, wahl, z)                    alles hinter z an der Mittelachse spiegeln (linke und rechte Bordwand tauschen)
 *   bend(suppe, f)                             in z nach f(x) biegen (gerade Teile an die gewölbte Front legen), vorher mit slices teilen
 *   along(Pfad [[x, z], …], Profil(t) → [[d, y], …], n)  Querschnitt an einem Pfad im Grundriss entlangziehen (Stoßfänger); d = nach außen
 *   parts(K, Schlüssel)                        abgelegte Teile eines Werkstoffs („lack|paint“) wieder als Suppe herausnehmen
 *   sheet(env, svg, B, H)                      Bild für Aufkleber zeichnen; .quad(Mitte, rechts, oben, b, h, [u0, v0, u1, v1]) → Teil */
import { raw, crease } from './race_bus_parts.mjs';
import * as THREE from '../race/vendor/three.module.js';
const off = (env) => [0, env.ground, env.mid], mid3 = (a) => [0, 1, 2].map((k) => (a[0][k] + a[1][k] + a[2][k]) / 3), unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const fit = (g, env) => { if (!g.I.length) { g.lo = [0, env.ground + 0.6, env.mid]; g.hi = [...g.lo]; return; } const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const v of g.I) for (let k = 0; k < 3; k++) { const x = g.P[v * 3 + k]; lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); } g.lo = lo; g.hi = hi; };   // Kiste nach dem Wegnehmen neu messen
export function take(env, pick, test) {
  const o = off(env), out = []; for (const g of env.body) { if (!pick(g)) continue; const J = []; for (let i = 0; i < g.I.length; i += 3) { const t = [g.I[i], g.I[i + 1], g.I[i + 2]], p = t.map((v) => [0, 1, 2].map((k) => g.P[v * 3 + k] - o[k])), n = t.map((v) => [0, 1, 2].map((k) => g.Q[v * 3 + k])); if (test && !test({ c: mid3(p), n: unit(mid3(n)), p, g })) { J.push(...t); continue; } out.push({ p, n }); } g.I = Uint32Array.from(J); fit(g, env); } return out;
}
export function drop(env, pick, b, whole = true) {
  const o = off(env); let n = 0; for (const g of env.body) { if (!pick(g)) continue; const N = g.P.length / 3, id = new Int32Array(N), par = [], at = new Map(), top = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
    for (let i = 0; i < N; i++) { const k = [0, 1, 2].map((j) => Math.round(g.P[i * 3 + j] * 2000)).join(); let j = at.get(k); if (j === undefined) { j = par.length; at.set(k, j); par.push(j); } id[i] = j; } for (let i = 0; i < g.I.length; i += 3) { const a = top(id[g.I[i]]); par[top(id[g.I[i + 1]])] = a; par[top(id[g.I[i + 2]])] = top(a); }
    const bb = new Map(), key = (i) => (whole ? top(id[g.I[i]]) : i); for (let i = 0; i < g.I.length; i += 3) { const r = key(i), e = bb.get(r) || bb.set(r, [9, 9, 9, -9, -9, -9]).get(r); for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) { const x = whole ? g.P[g.I[i + j] * 3 + k] - o[k] : (g.P[g.I[i] * 3 + k] + g.P[g.I[i + 1] * 3 + k] + g.P[g.I[i + 2] * 3 + k]) / 3 - o[k]; e[k] = Math.min(e[k], x); e[k + 3] = Math.max(e[k + 3], x); } }
    const J = []; for (let i = 0; i < g.I.length; i += 3) { const e = bb.get(key(i)); if ([0, 1, 2].every((k) => e[k] >= b[k] && e[k + 3] <= b[k + 3])) n++; else J.push(g.I[i], g.I[i + 1], g.I[i + 2]); } g.I = Uint32Array.from(J); fit(g, env); } return n;
}
export function soup(g, at = [0, 0, 0], r = [0, 0, 0]) {
  const M = r.isMatrix4 ? r.clone() : new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)); if (!r.isMatrix4) M.setPosition(...at); const h = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(M); if (!h.attributes.normal) h.computeVertexNormals(); const p = h.attributes.position, n = h.attributes.normal, out = []; for (let i = 0; i < p.count; i += 3) out.push({ p: [0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]), n: [0, 1, 2].map((k) => [n.getX(i + k), n.getY(i + k), n.getZ(i + k)]) }); return out;
}
export function clip(S, f) {
  const out = [[], []]; for (const t of S) { const d = t.p.map((q) => f(...q)), s = d.map((x) => x > 0), c = s.filter(Boolean).length; if (c === 0 || c === 3) { out[c ? 0 : 1].push(t); continue; } const i = s.indexOf(c === 1), [a, b, e] = [i, (i + 1) % 3, (i + 2) % 3], at = (u, v) => { const k = d[u] / (d[u] - d[v]), l = (A) => A[u].map((x, j) => x + (A[v][j] - x) * k); return [l(t.p), l(t.n)]; }, x = at(a, b), y = at(a, e), one = c === 1 ? 0 : 1; out[one].push({ p: [t.p[a], x[0], y[0]], n: [t.n[a], x[1], y[1]] }); out[1 - one].push({ p: [x[0], t.p[b], t.p[e]], n: [x[1], t.n[b], t.n[e]] }, { p: [x[0], t.p[e], y[0]], n: [x[1], t.n[e], y[1]] }); } return out;
}
// lange Dreiecke vor einem krummen Schnitt an Ebenen teilen
export const slices = (S, k, from, to, step) => { let done = [], rest = S; for (let v = from; v <= to + 1e-9; v += step) { const [hi, lo] = clip(rest, (...q) => q[k] - v); done.push(...lo); rest = hi; } return [...done, ...rest]; };
export function put(K, m, S, role = 'part') { if (!S.length) return; if (!K.mats[m]) throw new Error('Werkstoff fehlt: ' + m); const P = S.flatMap((t) => t.p.flat()), N = S.flatMap((t) => t.n.flat()); K.add(m, raw(P, Array.from({ length: P.length / 3 }, (_, i) => i), N), [0, 0, 0], [0, 0, 0], role); }
export function swapSides(env, pick, z) {
  const zz = z + env.mid; for (const g of env.body) { if (!pick(g)) continue; const S = []; for (let i = 0; i < g.I.length; i += 3) { const t = [g.I[i], g.I[i + 1], g.I[i + 2]]; S.push({ v: t.map((v) => [g.P[v * 3], g.P[v * 3 + 1], g.P[v * 3 + 2], g.Q[v * 3], g.Q[v * 3 + 1], g.Q[v * 3 + 2], g.U[v * 2], g.U[v * 2 + 1]]) }); }
    const out = [], add = (a, b, c) => { const back = (a[2] + b[2] + c[2]) / 3 < zz, m = (q) => (back ? [-q[0], q[1], q[2], -q[3], ...q.slice(4)] : q); out.push(m(a), ...(back ? [m(c), m(b)] : [b, c])); };
    for (const { v } of S) { const s = v.map((q) => q[2] > zz), c = s.filter(Boolean).length; if (c === 0 || c === 3) { add(...v); continue; } const i = s.indexOf(c === 1), [a, b, e] = [v[i], v[(i + 1) % 3], v[(i + 2) % 3]], cut = (p, q) => { const k = (zz - p[2]) / (q[2] - p[2]); return p.map((x, j) => x + (q[j] - x) * k); }, x = cut(a, b), y = cut(a, e); add(a, x, y); add(x, b, e); add(x, e, y); }
    g.P = Float32Array.from(out.flatMap((q) => q.slice(0, 3))); g.Q = Float32Array.from(out.flatMap((q) => q.slice(3, 6))); g.U = Float32Array.from(out.flatMap((q) => q.slice(6, 8))); g.I = Uint32Array.from(out, (_, i) => i); fit(g, env); }
}
export const bend = (S, f) => S.map(({ p, n }) => ({ p: p.map(([x, y, z]) => [x, y, z + f(x)]), n: n.map(([a, b, c], i) => { const x = p[i][0], m = (f(x + 0.002) - f(x - 0.002)) / 0.004; return unit([a - m * c, b, c]); }) }));
export function parts(K, key) { const l = K.parts.get(key) || []; K.parts.delete(key); return l.flatMap((g) => soup(g)); }
export function along(path, prof, n = 80, deg = 40) {
  const c = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), P = [], I = []; let m = 0; for (let i = 0; i <= n; i++) { const t = i / n, q = c.getPointAt(t), a = c.getTangentAt(t), nx = -a.z, nz = a.x, r = prof(t, q); m = r.length; for (const [d, y] of r) P.push(q.x + nx * d, y, q.z + nz * d); } for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; I.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
  for (const i of [0, n]) for (let j = 1; j < m - 1; j++) I.push(...(i ? [i * m, i * m + j, i * m + j + 1] : [i * m, i * m + j + 1, i * m + j])); return crease(raw(P, I), deg);
}
export async function sheet(env, name, svg, w, h, { rough = 0.5, metal = 0, alpha = true } = {}) {
  const src = env.body.map((g) => g.mat.getBaseColorTexture()).find(Boolean), t = src.clone().setName(name).setURI(''), m = env.material('kit_' + name).setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(metal).setRoughnessFactor(rough); let im = env.sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${svg}</svg>`)); if (!alpha) im = im.removeAlpha(); t.setImage(await im.png().toBuffer()).setMimeType('image/png'); m.setBaseColorTexture(t); if (alpha) m.setAlphaMode('BLEND');
  const P = [], Q = [], U = [], I = [], o = off(env); return {
    // Fläche mit Mitte at; right/up = Richtungen beim Lesen, b × h Meter, Bildausschnitt in Punkten des SVG; along = an der Haut entlang (Funktion [x, y, z] → [x, y, z])
    quad(at, right, up, b, l, [x0, y0, x1, y1], bend, seg = [1, 1]) { const r = unit(right), u = unit(up), n = unit([r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]]), k = P.length / 3, [a, c] = seg; for (let j = 0; j <= c; j++) for (let i = 0; i <= a; i++) { const s = i / a - 0.5, v = j / c - 0.5; let p = at.map((q, d) => q + r[d] * s * b + u[d] * v * l); if (bend) p = bend(p); P.push(...p.map((q, d) => q + o[d])); Q.push(...n); U.push((x0 + (x1 - x0) * (s + 0.5)) / w, (y1 + (y0 - y1) * (v + 0.5)) / h); } for (let j = 0; j < c; j++) for (let i = 0; i < a; i++) { const q = k + j * (a + 1) + i; I.push(q, q + 1, q + a + 2, q, q + a + 2, q + a + 1); } return this; },
    out() { const lo = [9, 9, 9], hi = [-9, -9, -9]; P.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); }); return { mat: m, name: 'kit_' + name, full: `kit_${name}<kit<x|kit_${name}`, key: 'kit_' + name + '|part', role: 'part', inn: false, look: null, P: Float32Array.from(P), Q: Float32Array.from(Q), U: Float32Array.from(U), I: Uint32Array.from(I), lo, hi, uv: true }; } };
}
