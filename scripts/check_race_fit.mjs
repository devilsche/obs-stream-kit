/* Race – passt der Fahrer ins Auto? Misst das fertige Fahrermodell gegen Sitz, Lehne, Kopfstütze, Dach und Lenkrad,
 * dazu die Füße je Auto (Stellung aus race/js/pedals.js): liegt die Sohle auf dem Pedal, steht die Ferse am Boden, steckt ein Schuh im Blech, reicht das Bein?
 *   RACE_NPM=<Ordner mit node_modules> node scripts/check_race_fit.mjs [data/race] [Auto …] [--solve] [--feet]     --feet: nur die Füße
 * --solve sucht Lage und Größe, die am besten passen, und gibt den Eintrag man für race/js/specs.js aus. */
import { createRequire, register } from 'node:module';
import { pathToFileURL } from 'node:url';
const req = createRequire((process.env.RACE_NPM || process.cwd()) + '/x.js'), load = (n) => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await load('@gltf-transform/core'), { ALL_EXTENSIONS } = await load('@gltf-transform/extensions'), { MeshoptDecoder } = await load('meshoptimizer'); await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), { SPECS } = await import('../race/js/specs.js');
// three wie im Browser aus race/vendor
const V3 = new URL('../race/vendor/', import.meta.url).href; register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => s === 'three' ? { url: '${V3}three.module.js', shortCircuit: true } : s.startsWith('three/addons/') ? { url: '${V3}addons/' + s.slice(13), shortCircuit: true } : n(s, c);`));
const { PEDALS, SOLE, stance, tread, hips, pads } = await import('../race/js/pedals.js'), { KNOB } = await import('../race/js/shifter.js');
const args = process.argv.slice(2), solve = args.includes('--solve'), only = args.includes('--feet'), pos = args.filter((a) => a[0] !== '-'), dir = pos[0] || new URL('../data/race', import.meta.url).pathname, ids = pos.slice(1).length ? pos.slice(1) : Object.keys(SPECS);
const mul = (m, v) => [0, 1, 2].map((k) => m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k]), C = 0.03, key = (a, b) => Math.round(a / C) * 1000 + Math.round(b / C);

/* Fahrer in Ruhehaltung (= Fahrhaltung), Ursprung zwischen den Augen; Arme und Unterschenkel bleiben außen vor, die richten sich nach dem Auto */
const man = await io.read(dir + '/driver.glb'), body = [], seen = {};
for (const n of man.getRoot().listNodes()) { const m = n.getMesh(), sk = n.getSkin(); if (!m || !sk || !/_0/.test(n.getName())) continue; const J = sk.listJoints(), ib = []; sk.getInverseBindMatrices().getElement(0, ib); const W = J[0].getWorldMatrix(); for (const p of m.listPrimitives()) { const P = p.getAttribute('POSITION'), JI = p.getAttribute('JOINTS_0'), WE = p.getAttribute('WEIGHTS_0'), v = [], j = [], w = []; for (let i = 0; i < P.getCount(); i++) { P.getElement(i, v); JI.getElement(i, j); WE.getElement(i, w); const b = J[j[w.indexOf(Math.max(...w))]].getName(); seen[b] = (seen[b] || 0) + 1; if (/^(ua|fa|ft|ha|sh|fo)[LR]$/.test(b)) continue; body.push([...mul(W, mul(ib, v)), /^head/.test(b) ? 1 : /^th[LR]$/.test(b) ? 2 : 0]); } } }
const piv = man.getRoot().listScenes()[0].getExtras().piv, dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])), arm = dist(piv.SL, piv.EL) + dist(piv.EL, piv.HL);
const bins = (s, dx, dy, dz) => { const back = new Map(), low = new Map(), up = new Map(); for (const [x, y, z, k] of body) { const X = x * s + dx, Y = y * s + dy, Z = z * s + dz; const put = (m, q, v) => { const e = m.get(q); if (!e) m.set(q, [v, v, k]); else { if (v < e[0]) e[0] = v; if (v > e[1]) e[1] = v; } }; if (k !== 2 && Y > piv.TL[1] * s + dy + 0.1) put(back, key(X, Y), Z); if (k !== 1) put(low, key(X, Z), Y); if (k === 1) put(up, key(X, Z), Y); } return { back, low, up }; };

async function car(id) {
  const d = await io.read(`${dir}/${id}.glb`), [ex, ey, ez] = SPECS[id].eye, A = new Map(), B = new Map(), F = [], cut = PEDALS[id]?.cut || [], add = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  for (const n of d.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; let p = n; const path = []; while (p && !/^lod/.test(p.getName())) { path.push(p.getName()); p = p.getParentNode(); } if (p?.getName() !== 'lod0' || !path.some((x) => /^body/.test(x))) continue; const M = n.getWorldMatrix();
    for (const q of m.listPrimitives()) { if (/glass/.test(q.getMaterial()?.getExtras().role || '')) continue; const P = q.getAttribute('POSITION'), I = q.getIndices(), v = [], g = (i) => mul(M, (P.getElement(I.getScalar(i), v), v));
      for (let i = 0; i < I.getCount(); i += 3) { const a = g(i), b = g(i + 1), c = g(i + 2), lo = [0, 1, 2].map((k) => Math.min(a[k], b[k], c[k])), hi = [0, 1, 2].map((k) => Math.max(a[k], b[k], c[k]));
        if (hi[0] > ex - 0.4 && lo[0] < ex + 0.4 && hi[2] > ez + 0.55 && lo[2] < ez + 1.35 && hi[1] > ey - 1.4 && lo[1] < ey - 0.3 && ![a, b, c].every((v) => cut.some((q) => [0, 1, 2].every((k) => v[k] > q[k * 2] && v[k] < q[k * 2 + 1])))) F.push([a, b, c]);   // Fußraum
        if (hi[0] < ex - 0.32 || lo[0] > ex + 0.32 || hi[2] < ez - 0.75 || lo[2] > ez + 0.6 || hi[1] < 0.05 || lo[1] > ey + 0.5) continue; const N = Math.min(120, Math.ceil(Math.max(dist(a, b), dist(b, c), dist(c, a)) / 0.018)); for (let s = 0; s <= N; s++) for (let t = 0; t <= N - s; t++) { const p = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * s / N + (c[k] - a[k]) * t / N); add(A, key(p[0], p[1]), p[2]); add(B, key(p[0], p[2]), p[1]); } } } }
  return { A, B, F, steer: d.getRoot().listScenes()[0].getExtras().steer };
}
// Tiefe im Sitz (positiv = steckt drin), Luft zum Dach, Armlänge bis zum Kranz
function fit(c, id, [mz, my, s]) {
  const e = SPECS[id].eye, b = bins(s, e[0], e[1] + my, e[2] + mz), depth = (l, r) => { let m = -1; for (const v of l || []) if (v < r[1]) m = Math.max(m, v - r[0]); return m; }, q = (a, f) => { const thin = a.filter((x) => x > 0.12); if (thin.length < a.length * 0.33) a = a.filter((x) => x <= 0.12); /* angelegter Gurt im Modell */ a.sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * f))] : -1; };
  const back = [], head = [], seat = []; for (const [k, r] of b.back) { const x = depth(c.A.get(k), r); if (x > -0.4) (r[2] === 1 ? head : back).push(x); } for (const [k, r] of b.low) { const x = depth(c.B.get(k), r); if (x > -0.3) seat.push(x); }
  let roof = 1; for (const [k, r] of b.up) for (const y of c.B.get(k) || []) if (y > (r[0] + r[1]) / 2) roof = Math.min(roof, y - r[1]);
  const S = piv.SL.map((v, i) => v * s + [e[0], e[1] + my, e[2] + mz][i]), W = c.steer.c, reach = Math.hypot(S[0] - W[0] - 0.18, S[1] - W[1], S[2] - W[2]) - 0.09;
  return { back: q(back, 0.93), head: q(head, 0.97), seat: q(seat, 0.9), roof, arm: reach / (arm * s) };
}
/* Füße: Schuh als Prisma (Umriss von der Seite um das Fußgelenk, z/y, gegen den Uhrzeigersinn), in jeder Stellung gegen das Blech */
const SHOE = [[-0.043, -0.06], [0.013, -0.102], [0.215, 0.056], [0.232, 0.08], [0.2, 0.1], [0.06, 0.05], [-0.05, 0.03]], HALF = 0.046;
function feet(c, id) {
  const P = PEDALS[id], out = []; if (!P) return ['kein Eintrag in race/js/pedals.js']; const ms = SPECS[id].man?.[2] ?? 1, H = hips(id), S = stance(id, ms, ...H), D = pads(id), say = (t) => out.push(t); if ((P.t === 'H') !== !!KNOB[id]) say(P.t === 'H' ? 'Handschalter ohne Schaltknauf' : 'Schaltknauf trotz ' + P.t); for (const k of P.t === 'H' ? 'cbg' : 'bgr') if (!S[k]) say('Pedal ' + k + ' fehlt');
  const pts = []; for (const [a, b, d] of c.F) { const N = Math.min(200, Math.ceil(Math.max(dist(a, b), dist(b, d), dist(d, a)) / 0.012)); for (let s = 0; s <= N; s++) for (let t = 0; t <= N - s; t++) pts.push([0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * s / N + (d[k] - a[k]) * t / N)); }
  for (const k in S) { const q = S[k], own = q.own, n = { c: 'Kupplung', b: 'Bremse', g: 'Gas', r: 'Stütze' }[k]; if (q.far > 0.98) say(`${n}: Bein zu kurz (${(q.far * 100).toFixed(0)} %)`); if (q.lift > 0.105) say(`${n}: Ferse ${(q.lift * 100).toFixed(0)} cm über dem Boden`);
    // Boden unter der Ferse
    let low = P.mat ? P.f : -9; for (const p of pts) if (Math.abs(p[0] - q.x) < 0.03 && Math.abs(p[2] - q.heel[1]) < 0.03 && p[1] < q.heel[0] + 0.03) low = Math.max(low, p[1]); const air = q.heel[0] - q.lift - low; if (air > 0.03) say(`${n}: Boden ${low < -8 ? 'fehlt' : (air * 100).toFixed(0) + ' cm tiefer als f'}`);
    const near = pts.filter((p) => Math.abs(p[0] - q.x) < 0.06 && Math.abs(p[1] - q.y) < 0.3 && p[2] > q.z - 0.15 && p[2] < q.z + 0.32);
    for (const press of k === 'r' ? [1] : [0, 1]) { const f = tread(q, press, {}), co = Math.cos(f.a), si = Math.sin(f.a), [, y0, z0, y1, z1] = D[k].p; let gap = 9, deep = 0, at = null, face = 9;
      for (let u = 0; u <= 1.0001; u += 0.02) { const y = SOLE.heel[0] + (SOLE.toe[0] - SOLE.heel[0]) * u, z = SOLE.heel[1] + (SOLE.toe[1] - SOLE.heel[1]) * u, Y = f.y + (y * co + z * si) * ms, Z = f.z + (z * co - y * si) * ms; if (Y > y0 - 0.004 && Y < y1 + 0.004) gap = Math.min(gap, z0 + (z1 - z0) * (Y - y0) / (y1 - y0) - Z); if (!own) for (const p of near) if (Math.abs(p[0] - q.x) < 0.04 && Math.abs(p[1] - Y) < 0.008 && Math.abs(p[2] - Z) < 0.05 && Math.abs(p[2] - Z) < Math.abs(face)) face = p[2] - Z; }
      if (!own) { if (gap > 0.02 || gap < -0.025) say(`${n} ${press ? 'getreten' : 'frei'}: Sohle ${(gap * 100).toFixed(1)} cm vor der Trittfläche`); if (Math.abs(face) > 0.02) say(`${n}: am Modell keine Trittfläche an der Sohle`); }
      for (const p of near) { const X = Math.abs(p[0] - f.x) / ms; if (X > HALF) continue; const Y = (p[1] - f.y) / ms, Z = (p[2] - f.z) / ms, y = Y * co - Z * si, z = Z * co + Y * si; let m = HALF - X; for (let i = 0; i < SHOE.length && m > 0; i++) { const a = SHOE[i], b = SHOE[(i + 1) % SHOE.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); m = Math.min(m, ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (z - a[0])) / l); } if (m > deep) { deep = m; at = p; } }
      if (deep > 0.022) say(`${n} ${press ? 'getreten' : 'frei'}: Schuh ${(deep * 100).toFixed(1)} cm im Blech bei ${at.map((v) => v.toFixed(2))}`); }
  }
  return out;
}
const pos_ = (x) => Math.max(0, x), cost = (f, [mz, my, s]) => (pos_(f.back - 0.02) * 6 + pos_(f.head - 0.005) * 8 + pos_(f.seat - 0.035) * 5 + pos_(0.012 - f.roof) * 8 + pos_(-0.01 - f.back) * 2 + pos_(-0.01 - f.seat) * 2 + pos_(f.arm - 0.97) * 3 + pos_(0.5 - f.arm) * 1) + Math.abs(mz) * 0.25 + Math.abs(my) * 0.5 + Math.abs(s - 0.98) * 0.6;
const cm = (x) => (x * 100).toFixed(1).padStart(5); let bad = 0;
const show = (id, m, f) => { const ok = f.back < 0.045 && f.back > -0.06 && f.head < 0.02 && f.seat < 0.06 && f.seat > -0.06 && f.roof > 0 && f.arm < 1; if (!ok) bad++; console.log(`${ok ? 'ok    ' : 'FEHLER'} ${id.padEnd(6)} man [${m}]  Lehne ${cm(f.back)} cm  Kopfstütze ${cm(f.head)}  Sitz ${cm(f.seat)}  Luft zum Dach ${cm(f.roof)}  Arm ${(f.arm * 100).toFixed(0)} %`); };
for (const id of ids) { const c = await car(id), m = SPECS[id].man || [0, 0, 1], ft = feet(c, id); if (ft.length) bad++; console.log(ft.length ? `FEHLER ${id.padEnd(6)} Füße: ${ft.join('; ')}` : `ok     ${id.padEnd(6)} Füße auf den Pedalen (${PEDALS[id].t})`); if (only) continue; show(id, m, fit(c, id, m)); if (!solve) continue; let best = [9]; const go = (z0, z1, y0, y1, s0, s1, dz, dy, ds) => { for (let s = s0; s <= s1 + 1e-6; s += ds) for (let y = y0; y <= y1 + 1e-6; y += dy) for (let z = z0; z <= z1 + 1e-6; z += dz) { const p = [+z.toFixed(3), +y.toFixed(3), +s.toFixed(3)], f = fit(c, id, p), k = cost(f, p); if (k < best[0]) best = [k, p, f]; } }; go(-0.12, 0.24, -0.09, 0.09, 0.9, 1.02, 0.04, 0.03, 0.04); const [z, y, s] = best[1]; go(z - 0.03, z + 0.03, y - 0.02, y + 0.02, s - 0.02, s + 0.02, 0.01, 0.01, 0.02); bad--; console.log('  besser:'); show(id, best[1], best[2]); }
if (bad > 0) process.exitCode = 1; else console.log('Fahrer passt in alle geprüften Autos');
