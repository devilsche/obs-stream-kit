/* Race – sucht der Waffe eines Autos ihren Platz und baut die Stützen („Have a nice day“).
 *   plan(id, model, box, side, bare) → { units: [{ name, paint, x, y, z, k, flip }], pod, struts, podStruts, tips [{ n Waffe, k Lauf, p }], cam }   einmal je Auto, alles in Autoachsen
 * Grundlage ist eine Höhenkarte der Karosserie samt Scheibe, Wischern und Anbauten (Feld 2 cm): Jede Waffe steht so hoch, dass nichts von ihr im Blech oder im
 * Glas steckt, und jede Stütze reicht bis aufs Blech, nie auf der Scheibe (ein flaches Glasdach trägt). Gesucht wird der Platz mit den kürzesten Stützen, bei dem die Mündung möglichst nicht über die Nase ragt. */
import * as THREE from 'three';
import { kit, can, block, hex, hose } from './gun-model.js';
import { TYPES, GUNS, SETS } from './gun-types.js';
const { PI, cos, sin, max, min, abs, floor, ceil } = Math, HP = PI / 2, C = 0.02, NONE = -9;

// Dreiecke in ein Raster zeichnen: größtes w je Feld (u, v); ax = Achsen für u, v, w
function relief(tri, [iu, iv, iw], u0, u1, v0, v1) {
  const nu = ceil((u1 - u0) / C) + 1, nv = ceil((v1 - v0) / C) + 1, m = new Float32Array(nu * nv).fill(NONE), put = (a, b, w) => { if (a >= 0 && b >= 0 && a < nu && b < nv && w > m[a * nv + b]) m[a * nv + b] = w; };
  for (let i = 0; i < tri.length; i += 9) {
    const a = (tri[i + iu] - u0) / C, b = (tri[i + iv] - v0) / C, c = (tri[i + 3 + iu] - u0) / C, d = (tri[i + 3 + iv] - v0) / C, e = (tri[i + 6 + iu] - u0) / C, f = (tri[i + 6 + iv] - v0) / C, p = tri[i + iw], q = tri[i + 3 + iw], r = tri[i + 6 + iw];
    put(Math.round(a), Math.round(b), p); put(Math.round(c), Math.round(d), q); put(Math.round(e), Math.round(f), r); const D = (d - f) * (a - e) + (e - c) * (b - f); if (abs(D) < 1e-6) continue;
    for (let x = max(0, ceil(min(a, c, e))); x <= min(nu - 1, max(a, c, e)); x++) for (let y = max(0, ceil(min(b, d, f))); y <= min(nv - 1, max(b, d, f)); y++) { const s = ((d - f) * (x - e) + (e - c) * (y - f)) / D, t = ((f - b) * (x - e) + (a - e) * (y - f)) / D; if (s >= -0.001 && t >= -0.001 && s + t <= 1.001) put(x, y, s * p + t * q + (1 - s - t) * r); }
  }
  // größter Wert in einem Rechteck; one = nur, wenn überall Blech ist
  return (x0, x1, y0, y1, one) => { let w = NONE; for (let a = floor((x0 - u0) / C + 0.5); a <= (x1 - u0) / C + 0.5; a++) for (let b = floor((y0 - v0) / C + 0.5); b <= (y1 - v0) / C + 0.5; b++) { const h = a < 0 || b < 0 || a >= nu || b >= nv ? NONE : m[a * nv + b]; if (one && h === NONE) return NONE; if (h > w) w = h; } return w; };
}
const WHEEL = /^(FL|FR|RL|RR|steer|wheel)/i;
function triangles(model) {
  const { g, parts } = model.lods[0], out = [], glass = [], P = new THREE.Vector3(), M = new THREE.Matrix4(), inv = new THREE.Matrix4(), wheels = new Set(Object.entries(parts).filter(([k]) => WHEEL.test(k)).map(([, o]) => o)); model.root.updateMatrixWorld(true); inv.copy(model.root.matrixWorld).invert();
  const walk = (o) => { if (wheels.has(o)) return; if (o.isMesh && o.geometry.attributes.position && !o.isSkinnedMesh) { const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count; const to = o.userData.role === 'glass' ? glass : null; M.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < n; i++) { P.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(M); out.push(P.x, P.y, P.z); to?.push(P.x, P.y, P.z); } } o.children.forEach(walk); }; walk(g); return [out, glass];
}

/* Platz für eine Waffe: H = Blech, W = Scheiben, axle = Vorderachse: Motoraufbauten (sink) gehören über den Motor, also knapp dahinter; set = Teile mit gleichem Abstand zur Mitte. on = Haube, Dach oder Heck (tail, nur Raketen auf offenen Autos), taken = belegte Kästen anderer Waffen */
function seat(H, W, F, b, t, k, set, X, on, taken, long, axle, zr) {
  const tall = b.y1 - b.y0, nose = F, reach = max(0.2, ...t.tips.map((p) => p[2])) * k, block = t.sink && on !== 'roof', want = block ? axle - 0.25 - (t.foot[2] + t.foot[3]) / 2 * k : on === 'hood' ? nose - max(0.55, reach + 0.12) : null, legs = t.legs || [], foot = t.foot, free = foot ? [...t.free, [...foot, 0]] : t.free; let best = null;
  const xs = X ? [0, -0.05, 0.05, -0.1, 0.1, -0.16, -0.22, -0.28].map((d) => X + d).filter((x) => x > 0.05) : set.length > 1 ? [X] : [0]; if (X && set.length === 1) xs.push(0);
  for (const x of xs) for (let z = b.z1 - 0.2; z > b.z0 + 0.25; z -= 0.04) { if (zr && (z < zr[0] || z > zr[1])) continue;
    let y = NONE, lo = 9, ok = true; const spots = [];
    for (const s of set) {
      const px = (v) => x * s.d + v * s.f * k, span = ([a, c]) => { const p = px(a), q = px(c); return p < q ? [p, q] : [q, p]; };
      for (const [lx, lz] of legs) { const X0 = px(lx), Z0 = z + lz * k, h = H(X0 - 0.03, X0 + 0.03, Z0 - 0.03, Z0 + 0.03, true); if (h === NONE || (W(X0 - 0.03, X0 + 0.03, Z0 - 0.03, Z0 + 0.03) > h - 0.04 && abs(H(X0, X0, Z0 - 0.04, Z0 - 0.04) - H(X0, X0, Z0 + 0.04, Z0 + 0.04)) > 0.012)) { ok = false; break; } y = max(y, h + t.rise); lo = min(lo, h); } if (!ok) break;
      if (foot) { const [p, q] = span(foot), h = H(p, q, z + foot[2] * k, z + foot[3] * k, true); if (h === NONE) { ok = false; break; } y = max(y, h - 0.03); for (const a of [p, q]) for (const c of [foot[2], foot[3]]) lo = min(lo, H(a - 0.01, a + 0.01, z + c * k - 0.01, z + c * k + 0.01)); }
      for (const f of t.free) { const [p, q] = span(f), h = H(p, q, z + f[2] * k, z + f[3] * k); if (h > NONE) y = max(y, h + 0.012 - f[4] * k); }
      spots.push(...free.map((f) => [...span(f), z + f[2] * k, z + f[3] * k]));
    }
    if (!ok) continue; const leg = y - lo; if (foot ? leg > t.sink * k - 0.03 : leg > long) continue; const rel = (y - b.y0) / tall; if (on === 'hood' ? rel > 0.8 || z < b.z1 - 2.4 : on === 'roof' ? rel < 0.82 || z < b.z0 + (b.z1 - b.z0) * 0.26 : on === 'tail' ? rel < 0.5 || z > b.z0 + (b.z1 - b.z0) * 0.3 : false) continue;
    if (spots.some((a) => taken.some((c) => a[0] < c[1] && a[1] > c[0] && a[2] < c[3] && a[3] > c[2]))) continue;
    const cost = leg * 3 + max(0, z + reach - nose) * 2 + abs(x - (X || 0)) * 0.7 + (want !== null ? abs(z - want) * (block ? 1.5 : 0.25) : on === 'roof' ? abs(z + reach * 0.4 - (b.z0 + b.z1) / 2) * 0.25 : 0); if (!best || cost < best.cost) best = { cost, x, y, z, k, spots };
  }
  return best;
}

// Stützen: Teller mit der Neigung des Blechs, vier Schrauben, Rohr bis unter den Rahmen
function legs(K, H, t, u) {
  const h = (x, z) => H(x - 0.012, x + 0.012, z - 0.012, z + 0.012), slope = (a, b, d) => { const s = Math.atan2(a - b, d); return a === NONE || b === NONE || abs(s) > 0.9 ? 0 : s; };
  for (const [lx, lz] of t.legs || []) { const x = u.x + lx * u.k * u.flip, z = u.z + lz * u.k, y = h(x, z), tx = slope(h(x, z - 0.04), h(x, z + 0.04), 0.08), tz = slope(h(x + 0.04, z), h(x - 0.04, z), 0.08), r = 0.034 * min(1, u.k + 0.1); K.add('black', can(r, -0.012, 0.008, 22).rotateX(-HP).rotateX(tx).rotateZ(tz), [x, y + 0.002, z]); K.add('steel', can(r * 0.42, -0.01, max(0.014, u.y - y + 0.006), 14), [x, y, z], [-HP, 0, 0]); K.add('black', can(r * 0.62, 0, 0.016, 16), [x, y + 0.004, z], [-HP, 0, 0]); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * HP, ex = cos(a) * r * 0.76, ez = sin(a) * r * 0.76; K.add('zinc', hex(0.0052, 0.008), [x + ex, y + 0.012 + ex * Math.tan(tz) - ez * Math.tan(tx), z + ez]); } }
}
// Rammbügel mit zwei Läufen; Kisten auf der Haube, wenn sie dort Platz haben, die Gurte laufen in Schläuchen über das Blech
function bar(K, H, N, b, units, crates) {
  const high = b.y1 - b.y0 > 1.9, w = min(0.62, b.x - 0.22), y0 = b.y0 + (high ? 0.42 : 0.3), y1 = y0 + (high ? 0.42 : 0.34), front = (x, y, r = 0.06) => N(x - r, x + r, y - r, y + r);
  const line = (y) => { const X = [-1, -0.8, -0.5, -0.2, 0.2, 0.5, 0.8, 1].map((f) => f * w), z = X.map((x) => front(x, y, 0.08) + 0.07); for (let n = 0; n < 6; n++) for (let i = 1; i < 7; i++) z[i] = max(z[i], (z[i - 1] + z[i + 1]) / 2); return X.map((x, i) => [x, y, z[i]]); }, at = (l, x) => { for (let i = 1; i < l.length; i++) if (x <= l[i][0]) { const f = (x - l[i - 1][0]) / (l[i][0] - l[i - 1][0]); return l[i - 1][2] + (l[i][2] - l[i - 1][2]) * f; } return l.at(-1)[2]; }, lo = line(y0), hi = line(y1);
  for (const l of [lo, hi]) { const e = (p) => [p[0] * 1.02, p[1], front(p[0] * 0.97, p[1]) - 0.04]; K.add('black', hose([e(l[0]), ...l, e(l.at(-1))], 0.026, 48, 14)); }
  for (const s of [-1, 1]) {
    const x = s * w * 0.72, a = [x, y0, at(lo, x)], c = [x, y1, at(hi, x)]; K.add('black', hose([a, [x, (y0 + y1) / 2, max(a[2], c[2], front(x, (y0 + y1) / 2) + 0.05)], c], 0.022, 14, 12)); for (const p of [a, c]) K.add('black', can(0.024, -0.02, max(0.03, p[2] - front(x, p[1], 0.03) + 0.05), 14), [x, p[1], front(x, p[1], 0.03) - 0.05]);
    const gx = s * w * 0.38, gy = (y0 + y1) / 2, gz = max(at(lo, gx), at(hi, gx), front(gx, gy, 0.08) + 0.06); units.push({ name: 'stub', x: gx, y: gy, z: gz, k: 1, flip: s }); K.add('black', block(0.05, y1 - y0, 0.02, 0.004), [gx, gy, gz - 0.02]);
    if (crates) { const x1 = crates.x + s * 0.1, q = [[x1, crates.y + 0.07, crates.z + 0.1], [x1, crates.y + 0.07, crates.z + 0.17]]; let z = crates.z + 0.24; for (; z < b.z1 - 0.1; z += 0.09) { const f = (z - crates.z) / (b.z1 - crates.z), x = x1 + (gx - x1) * f, h = H(x - 0.05, x + 0.05, z - 0.05, z + 0.05); if (h === NONE || h < y1 - 0.03) break; q.push([x, h + 0.03, z]); } q.push([gx, y1 + 0.05, at(hi, gx) + 0.03], [gx, y1 - 0.02, at(hi, gx) + 0.05], [gx, gy + 0.04, gz + 0.0]); K.add('rubber', hose(q, 0.021, 60, 12)); }
  }
}

// Plattform auf zwei Dachrohren (offene Autos ohne Dach): vier Schellen, zwei links und zwei rechts, darauf ein Blech; die Waffe steht mit allen Füßen auf dem Blech.
// d = { x: Rohrmitte, z: [hinten, vorn], r: Rohr, gap: Luft über dem höchsten Rohr }
function deck(K, H, d, name, k, side, units, taken) {
  const t = TYPES[name], pipe = (x, z) => H(x - 0.035, x + 0.035, z - 0.015, z + 0.015) - d.r, feet = [-1, 1].flatMap((s) => d.z.map((z) => [s * d.x, pipe(s * d.x, z), z])), y = max(...feet.map((f) => f[1])) + d.r + d.gap, zm = (d.z[0] + d.z[1]) / 2, len = d.z[1] - d.z[0] + 0.1, w = d.x * 2 + 0.07;
  for (const [x, h, z] of feet) {
    K.add('black', can(d.r + 0.011, -0.024, 0.024, 24), [x, h, z]); for (const e of [-1, 1]) { K.add('black', block(0.022, 0.014, 0.046, 0.003), [x + e * (d.r + 0.018), h, z]); K.add('zinc', hex(0.006, 0.026), [x + e * (d.r + 0.019), h, z]); }
    K.add('steel', can(0.013, h + d.r, y, 16), [x, 0, z], [-HP, 0, 0]); K.add('black', can(0.026, y - 0.012, y, 20), [x, 0, z], [-HP, 0, 0]);
  }
  for (const z of d.z) K.add('black', block(w, 0.02, 0.034, 0.004), [0, y + 0.004, z]); K.add('steel', block(w, 0.008, len, 0.003), [0, y + 0.016, zm]); const top = y + 0.02;
  for (const s of [-1, 1]) K.add('black', block(0.008, 0.03, len, 0.002), [s * w / 2, y + 0.022, zm]); for (const [x, , z] of feet) K.add('zinc', hex(0.008, 0.01), [x, top + 0.005, z]);
  const u = { name, x: 0, y: top + t.rise, z: zm + 0.02, k, flip: side }; units.push(u); legs(K, () => top, t, u); taken.push([-w / 2, w / 2, zm - len / 2, zm + len / 2]); return { ...u, cost: 0 };
}
// Zwei Rohrbügel quer über ein Stoffdach, darauf ein Blech: das Gewicht geht über die Bügel in den Rahmen, nicht in den Stoff. d = { z: [hinten, vorn], low: Höhe der Dachkante am Rahmen, r: Rohr }
function hoops(K, H, d, name, k, side, units, taken) {
  const t = TYPES[name], tops = [], R = d.r; for (const z of d.z) {
    const P = []; let X = 0; while (H(X - 0.01, X + 0.01, z - 0.03, z + 0.03) > d.low + 0.06 && X < 1.2) X += 0.02; X -= 0.02; for (let i = -12; i <= 12; i++) { const x = X * i / 12; P.push([x, H(x - 0.03, x + 0.03, z - 0.03, z + 0.03) + R + 0.006, z]); }
    for (let n = 0; n < 4; n++) for (let i = 1; i < 24; i++) P[i][1] = max(P[i][1], (P[i - 1][1] + P[i + 1][1]) / 2); tops.push(max(...P.map((p) => p[1]))); const e = X + R + 0.012;
    K.add('black', hose([[-e, d.low, z], [-e, P[0][1] - 0.05, z], ...P, [e, P[24][1] - 0.05, z], [e, d.low, z]], R, 90, 14)); for (const s of [-1, 1]) { K.add('steel', block(0.016, 0.09, 0.07, 0.003), [s * (e - R * 0.4), d.low + 0.03, z]); for (const y of [0, 0.06]) for (const c of [-0.024, 0.024]) K.add('zinc', hex(0.006, 0.012), [s * (e - R * 0.4 + 0.012), d.low + y, z + c], [0, HP, 0]); }
  }
  const y = max(...tops) + R, zm = (d.z[0] + d.z[1]) / 2, len = d.z[1] - d.z[0] + 0.1, w = 0.5, top = y + 0.02; for (const [i, z] of d.z.entries()) for (const s of [-1, 1]) { const x = s * (w / 2 - 0.05); K.add('black', block(0.05, top - tops[i] + R * 0.6, 0.05, 0.004), [x, (top + tops[i] - R * 0.6) / 2 - 0.006, z]); K.add('zinc', hex(0.007, 0.01), [x, top + 0.004, z]); }
  K.add('steel', block(w, 0.008, len, 0.003), [0, y + 0.016, zm]); for (const s of [-1, 1]) K.add('black', block(0.008, 0.03, len, 0.002), [s * w / 2, y + 0.012, zm]);
  const u = { name, x: 0, y: top + t.rise, z: zm + 0.02, k, flip: side }; units.push(u); legs(K, () => top, t, u); taken.push([-w / 2, w / 2, zm - len / 2, zm + len / 2]); return { ...u, cost: 0 };
}
const plans = new Map();
export function plan(id, model, box, side, bare = false) {   // bare = ohne Waffen, nur der Motoraufbau
  const key = id + (bare ? ' bare' : ''); if (plans.has(key)) return plans.get(key); const [name, o] = GUNS[id] || ['gatling', {}], b = { x0: -box.x, x1: box.x, ...box }, [tri, pane] = triangles(model), H = relief(tri, [0, 2, 1], -box.x - 0.3, box.x + 0.3, b.z0 - 0.1, b.z1 + 0.1), W = relief(pane, [0, 2, 1], -box.x - 0.3, box.x + 0.3, b.z0 - 0.1, b.z1 + 0.1), nose = b.z1, axle = model.tpl.wheels.FL.z, taken = [], units = [], paint = o.paint || 'olive', K = kit(paint), Q = kit(paint);
  const place = (n, set, X, k, want, out, need, zr) => { const t = TYPES[n]; let s = null; for (const [on, long] of [[want, 0.2], [want, 0.32], ...(n === 'rockets' ? [['tail', 0.2]] : []), [want === 'hood' ? 'roof' : 'hood', 0.3], ['any', 0.3], ['any', 0.6]]) { s = seat(H, W, nose, b, t, k, set, X, on, taken, long, axle, zr); if (s || need) break; } if (!s) return null; taken.push(...s.spots); for (const m of set) { const u = { name: n, x: s.x * m.d, y: s.y, z: s.z, k, flip: m.f }; out.push(u); legs(out === units ? K : Q, H, t, u); } return s; };
  const one = [{ d: side, f: side }], k = o.k || 1; const top = o.plus || (bare && o.bare); if (top) place(top, one, 0, 1, 'hood', units, false); let main = null;
  if (bare) main = null;
  else if (name === 'bar') { const c = []; const s = place('crates', one, 0, 0.95, 'hood', c, true); if (s) { units.push(...c); legs(K, H, TYPES.crates, c[0]); } bar(K, H, relief(tri, [0, 1, 2], -box.x - 0.1, box.x + 0.1, b.y0 - 0.1, b.y1 + 0.1), b, units, c[0]); main = s; }
  else if (SETS[name]) { const [n, X] = SETS[name][0]; for (const f of [1, 0.88, 0.76, 0.64, 0.52]) { main = place(n, [{ d: 1, f: 1 }, { d: -1, f: -1 }], X * f, k, 'hood', units, true); if (main) break; } if (!main) main = place(n, one, 0, k, 'roof', units); }
  else if (o.hoops) main = hoops(K, H, o.hoops, name, k, side, units, taken);
  else if (o.deck) main = deck(K, H, o.deck, name, k, side, units, taken);
  else main = place(name, one, o.x || 0, k, o.on || TYPES[name].on || 'hood', units, false, o.z);
  const pods = [], loads = units.some((u) => TYPES[u.name].loads); if (!loads && !bare && !(b.y1 > 1.85 && place('rockets', one, 0, 1.3, 'roof', pods, true))) place('rockets', one, 0, 1, o.rockets || 'roof', pods);
  const mesh = (kk) => { try { return kk.done(false); } catch { return null; } }, low = units.filter((u) => (u.y - b.y0) / (b.y1 - b.y0) < 0.8 && u.name !== 'stub');
  const tips = units.flatMap((u, n) => (TYPES[u.name].tips || []).map((p, k) => ({ n, k, p: new THREE.Vector3(u.x + p[0] * u.k * u.flip, u.y + p[1] * u.k, u.z + p[2] * u.k) }))), inner = tips.filter((_, i) => i % 2 === 0), order = SETS[name] || name === 'bar' || name === 'twin' || name === 'scoop' ? tips : [...inner, ...tips.filter((_, i) => i % 2)];
  const r = { units: units.map((u) => ({ ...u, paint })), pod: pods[0] || null, struts: units.some((u) => TYPES[u.name].legs?.length) || (name === 'bar' && !bare) ? mesh(K) : null, podStruts: pods[0] ? mesh(Q) : null, tips: order, cam: low.length ? [max(...low.map((u) => u.y + TYPES[u.name].top * u.k)) - 0.34, min(...low.map((u) => u.z - 0.27 * u.k)) + 0.25] : null, ok: !!main || name === 'bar', leg: main ? main.cost : null, relief: H }; plans.set(key, r); return r;
}
