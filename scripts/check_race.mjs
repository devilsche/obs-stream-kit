/* Race (Prototyp) – misst das Fahrverhalten ohne Browser: node scripts/check_race.mjs [data/race]
 * Andere Strecke: TRACK=coast (oder dustline) node scripts/check_race.mjs [data/race] [id|hit|steer|damage|field|edge|tow]
 * Beschleunigung, Bremsweg, Kurvengrip, Runde eines Gegners, Rempler nach Masse, Planke, Speicher. */
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { build, HALF, known } from '../race/js/track.js';
import { createWorld, DT } from '../race/js/physics.js';
import { createDriver, ideal } from '../race/js/ai.js';
import { SPECS } from '../race/js/specs.js';
const root = new URL('../race/vendor/', import.meta.url), init = (await import(new URL('jolt-physics.wasm.js', root))).default;
const J = await init({ wasmBinary: readFileSync(new URL('jolt-physics.wasm.wasm', root)) });
const dir = process.argv[2] || new URL('../data/race', import.meta.url).pathname;
const dims = (id) => { const b = readFileSync(`${dir}/${id}.glb`), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); return j.scenes[0].extras; };
const TRACK = process.env.TRACK || 'forest'; if (!known(TRACK)) throw new Error('Strecke unbekannt: ' + TRACK); const T = build(TRACK); let bad = 0; const ok = (n, c, t) => { if (!c) bad++; console.log((c ? 'ok    ' : 'FEHLER') + ' ' + n + ': ' + t); };
const run = (W, s, f) => { for (let t = 0; t < s; t += DT) { if (f && f(t) === false) return t; W.tick(); } return s; };
const IDS = Object.keys(SPECS).filter((id) => existsSync(`${dir}/${id}.glb`)), D = Object.fromEntries(IDS.map((id) => [id, dims(id)])), T100 = { chevelle: [4.8, 7.4], elcamino: [4.8, 7.4], hotrod: [4.6, 7.4], belair: [4.8, 7.4], impala: [4.8, 7.4], eldorado: [4.8, 7.4], t1: [7, 11.5], t2: [7, 11.5], t3: [7, 11.5], sprinter: [7, 11.5], idbuzz: [6, 10], daily: [7, 11.5], xf95: [6, 10.5], scania: [6, 10.5], vnl: [6, 10.5], fhr: [4.6, 7.5], naftal: [6, 9.5], ct680: [6, 10.5], ural: [6, 10.5], m3: [5, 7.6], delta: [5, 7.2], gtv6: [5, 7.6], sf90: [2, 3.4], e190: [5.5, 8], b2002: [6, 8.8], s30: [5.6, 8], capri: [4.8, 7.5], firebird: [4.8, 7.2], charger: [4.8, 7.2], camaro: [4.8, 7.2], cuda: [4.8, 7.2], stang: [4.8, 7.4], mach1: [4.8, 7.4], vette: [3.6, 5.4], e92: [4.2, 5.6], c911: [3.4, 5.2], gt4: [3.6, 5.2], nissanz: [3.6, 5.2], m2: [3.7, 5.2], golf1: [4.2, 6.4], golf2: [2.9, 5.0], golf3: [4.2, 6.4], e36: [3.8, 5.6], e30: [3.8, 5.6], e34: [3.8, 5.8], civic: [4.2, 6.6], s180: [3.8, 5.6], t1low: [4.2, 6.6], moon: [4, 6.4], z350: [3.8, 5.6], w201: [3.9, 5.8], te500: [3.9, 5.8], rs2: [3.8, 5.8], passat: [3.8, 5.8], f126: [4.8, 7.8], mini: [4.8, 7.8], ibiza: [4.8, 7.8], trabant: [5.6, 8.8], f500: [5.6, 8.8], corsa: [4.8, 7.8], p205: [4.8, 7.8], p918: [2.2, 3.4], f849: [2, 3.3], g81: [3.1, 4.6], r35: [2.8, 4.4], one1: [2.3, 3.8], revuelto: [2, 3.4], f40: [2.6, 4.6], zima: [5, 9], rony: [5, 9], pubgpick: [5, 9], mirado: [4.8, 7.2], pbuggy: [5, 9], dacia: [5, 9], foodtrk: [7, 11.5], couperb: [5.6, 8.2], blanc: [4, 8], uaz: [5, 9], ponyc: [5.4, 8], porter: [7, 11.5], brdm: [5, 9.5], picobus: [4.5, 9], tukshai: [5, 9] }, only = process.argv[3];
// Ohne Auswahl läuft jeder Teil in einem eigenen Prozess: die Physik gibt ihren Speicher je Welt nicht zurück
if (!only) { let n = 0; for (const p of [...IDS, 'hit', 'steer', 'damage', 'field', 'edge', 'tow']) if (spawnSync(process.execPath, [process.argv[1], dir, p], { stdio: 'inherit' }).status) n++; console.log(n ? n + ' Teile mit Fehlern' : 'alle Teile in Ordnung'); process.exit(n ? 1 : 0); }
for (const id of IDS) {
  if (only && only !== id) continue; const sp = SPECS[id];
  { // stehen, beschleunigen, bremsen auf der Zielgeraden
    const W = createWorld(J, T), c = W.add(sp, D[id], { i: T.N - 60, q: 0 }); run(W, 1.5); const h = c.cur.y - T.surf(c.loc.i, 0);
    ok(id + ' Ruhelage', Math.abs(h) < 0.03 && c.speed < 0.05, `Höhe ${(h * 100).toFixed(1)} cm, Tempo ${c.speed.toFixed(3)}`);
    c.held = false; c.input.throttle = 1; let t100, t200, sm = 0, q = 0; run(W, 12, (t) => { c.input.steer = -c.loc.q * 0.03; if (!t100 && c.fwd > 27.78) t100 = t; if (!t200 && c.fwd > 55.56) t200 = t; if (t < 1.5) sm = Math.max(sm, c.lon ? c.lon[2] : 0); return c.fwd < 60 && c.loc.i > T.N - 70 || c.loc.i < 200; });
    ok(id + ' 0–100', t100 > T100[id][0] && t100 < T100[id][1], `${t100?.toFixed(2)} s, 0–200 ${t200?.toFixed(2)} s, Schlupf ${sm.toFixed(2)}, Tempo ${(c.fwd * 3.6).toFixed(0)}, Gang ${c.gear}`);
    c.repair(); c.place(T.N - 40, 0); c.held = false; c.input = { throttle: 1, brake: 0, steer: 0, hand: 0 }; run(W, 15, () => c.fwd < 27.8); const s0 = c.loc.s; c.input.throttle = 0; c.input.brake = 1; c.input.noReverse = true; run(W, 8, () => c.fwd > 0.5); let d = c.loc.s - s0; if (d < 0) d += T.length;
    ok(id + ' Bremsweg 100–0', d > 22 && d < (sp.cls === 'truck' ? 56 : 46), d.toFixed(1) + ' m, seitlich ' + c.loc.q.toFixed(2) + ' m');
  }
  { // Höchsttempo auf der Zielgeraden: fliegend aus der letzten Kurve
    const W = createWorld(J, T), c = W.add(sp, D[id], { i: T.N - T.before - 90, q: 0 }), dr = createDriver(T, c, 1, 0.3); run(W, 0.5); c.held = false; let vm = 0, at = 0, line = 0, ls = c.loc.s; run(W, 90, () => { dr(DT, W.cars); if (ls > T.length * 0.9 && c.loc.s < 99) line = c.fwd; ls = c.loc.s; if (c.fwd > vm) { vm = c.fwd; at = c.loc.s; } return !(c.loc.i > 20 && c.loc.i < T.N / 2 && c.fwd < vm - 3); });
    ok(id + ' Zielgerade', vm > 30, `an der Linie ${(line * 3.6).toFixed(0)} km/h, höchstens ${(vm * 3.6).toFixed(0)} km/h ${(at > T.length / 2 ? at - T.length : at).toFixed(0)} m nach der Linie (Gerade ${T.straight.toFixed(0)} m)`);
  }
  { // Runde allein
    const W = createWorld(J, T), c = W.add(sp, D[id], { i: T.N - 6, q: 0 }), dr = createDriver(T, c, 1, 0.3); run(W, 0.5); c.held = false; let laps = 0, last = c.loc.s, t0 = 0, best = 0, out = 0, vm = 0, vn = 99, beta = 0, tilt = 1, low = 0, on = 0;
    run(W, 240 * Math.max(1, T.length / 3000), (t) => { dr(DT, W.cars); if (last > T.length * 0.9 && c.loc.s < T.length * 0.1) { laps++; if (laps === 2) best = t - t0; t0 = t; } last = c.loc.s; if (laps === 1) { if (Math.abs(c.loc.q) > HALF + 0.6) out += DT; vm = Math.max(vm, c.fwd); vn = Math.min(vn, c.fwd); beta = Math.max(beta, Math.abs(c.beta)); tilt = Math.min(tilt, c.uy); if (c.gas > 0.6) { on += DT; if (c.rpm < sp.rpm[1] * 0.42) low += DT; } } return laps < 2; });
    let ref = 0; for (const v of ideal(T, sp).v) ref += T.ds / v; ok(id + ' Runde', best > 0 && out < 2, `${best.toFixed(2)} s (Rechnung ${ref.toFixed(1)}), neben der Bahn ${out.toFixed(1)} s, ${(vn * 3.6).toFixed(0)}–${(vm * 3.6).toFixed(0)} km/h, Driftwinkel ${(beta * 57.3).toFixed(0)}°, Hits ${W.hits.length}`); ok(id + ' Schaltung', on > 5 && (low / on < 0.12 || sp.gears.length < 2), `${(low / on * 100).toFixed(0)} % der Zeit am Gas mit zu niedriger Drehzahl`);
  }
}
if (!only || only === 'hit') {
  { // Rempler: SF90 zieht in den gleich schnellen M3 – beide müssen weichen, der leichtere mehr
    const W = createWorld(J, T), a = W.add(SPECS.sf90, D.sf90, { i: 10, q: -1.6 }), b = W.add(SPECS.m3, D.m3, { i: 10, q: 1.6 }); run(W, 0.8); const v = (c) => { const V = new J.Vec3(c.fx * 25, 0, c.fz * 25); c.body.SetLinearVelocity(V); c.wheels.forEach((w, n) => w.SetAngularVelocity(25 / 0.33)); };
    a.held = b.held = false; v(a); v(b); let gap = 9, jump = 0, lq = b.loc.q, n = 0; W.hits.length = 0; const q0 = b.loc.q, a0 = a.loc.q;
    run(W, 1.6, (t) => { a.input.throttle = b.input.throttle = 0.35; a.input.steer = t < 0.9 ? 0.22 : 0; gap = Math.min(gap, (b.cur.x - a.cur.x) * a.rx + (b.cur.z - a.cur.z) * a.rz); jump = Math.max(jump, Math.abs(b.loc.q - lq)); lq = b.loc.q; if (W.hits.some((h) => h.a && h.b)) n++; W.hits.length = 0; });
    ok('Abdrängen', gap > 1.6 && b.loc.q > q0 + 0.3 && n > 0 && jump < 0.12, `M3 ${q0.toFixed(1)} → ${b.loc.q.toFixed(1)} m, SF90 ${a0.toFixed(1)} → ${a.loc.q.toFixed(1)}, kleinster Abstand der Mitten quer ${gap.toFixed(2)}, größter Sprung je 1/120 s ${(jump * 100).toFixed(1)} cm, ${n} Schritte Kontakt`);
  }
  { // Planke mit 160 km/h unter flachem Winkel
    const W = createWorld(J, T), c = W.add(SPECS.m3, D.m3, { i: 5, q: 5 }); run(W, 0.6); c.held = false; const a = 0.3, V = new J.Vec3((c.fx * Math.cos(a) + c.rx * Math.sin(a)) * 44, 0, (c.fz * Math.cos(a) + c.rz * Math.sin(a)) * 44); c.body.SetLinearVelocity(V); c.wheels.forEach((w) => w.SetAngularVelocity(44 / 0.3)); let m = 0, hv = 0, tilt = 1; W.hits.length = 0;
    run(W, 2.5, () => { m = Math.max(m, c.loc.q); tilt = Math.min(tilt, c.uy); for (const h of W.hits) hv = Math.max(hv, h.v); W.hits.length = 0; }); ok('Planke', m < T.rail(30, 1) + 0.6 && tilt > 0.7, `weiteste Stelle ${m.toFixed(2)} (Planke ${T.rail(30, 1).toFixed(1)}), Aufprall ${(hv * 3.6).toFixed(0)} km/h, danach ${(c.speed * 3.6).toFixed(0)} km/h, Neigung ${tilt.toFixed(2)}`);
  }
}
if (!only || only === 'hit') { // zwanzigmal Autos anlegen und entfernen: der Speicher der Physik darf nicht wachsen
  const W = createWorld(J, T); const go = () => { const l = [0, 1, 2, 3].map((n) => W.add(SPECS[n % 2 ? 'm3' : 'sf90'], D[n % 2 ? 'm3' : 'sf90'], { i: 20 + n * 6, q: 0 })); run(W, 0.3); l.forEach((c) => c.remove()); run(W, 0.1); };
  go(); go(); const f0 = W.free(); for (let i = 0; i < 20; i++) go(); const kb = (f0 - W.free()) / 1024; ok('Aufräumen', kb < 200, `nach 20 Rennen ${kb.toFixed(0)} KB mehr belegt`);
}
if (!only || only === 'steer') { // Lenken bei Tempo: die Räder dürfen nie gegen die gehaltene Taste stehen; Reifenstapel halten auf
  for (const [id, v] of [['m3', 30], ['sf90', 45], ['sf90', 55]]) {
    const F = build('forest'), W = createWorld(J, F), c = W.add(SPECS[id], D[id], { i: F.N - 30, q: -2 });   // braucht die breite Gerade des Waldes, am Hafen steht die Planke näher
    c.held = false; const X = new J.Vec3(c.fx * v, 0, c.fz * v); c.body.SetLinearVelocity(X); J.destroy(X); c.wheels.forEach((w, n) => w.SetAngularVelocity(v / D[id].wheels[['FL', 'FR', 'RL', 'RR'][n]].r));
    let s = 0, low = 9, h0 = null, g = 0, n = 0, be = 0; run(W, 1.3, (t) => { s = Math.min(1, s + 3.8 * DT); c.input = { throttle: 0.35, brake: 0, steer: s, hand: 0 }; if (t > 0.1) low = Math.min(low, c.steer, c.cur.steer); be = Math.max(be, Math.abs(c.beta)); const h = Math.atan2(c.cur.vx, c.cur.vz); if (t > 0.5) { g += (h0 - h) / DT * c.speed / 9.81; n++; } h0 = h; });
    ok(`${id} Lenken ${(v * 3.6).toFixed(0)}`, low > 0.01 && g / n > SPECS[id].grip * 0.85, `kleinster Ausschlag ${(low * 57.3).toFixed(1)}°, Querkraft ${(g / n).toFixed(2)} g, Schwimmwinkel bis ${(be * 57.3).toFixed(0)}°`);
  }
  const W = createWorld(J, T), st = T.stacks[Math.floor(T.stacks.length / 2)], L = T.locate(st.x, st.z, -1, {}) || {}, l = {}; T.locate(st.x, st.z, -1, l); const sd = Math.sign(l.q), c = W.add(SPECS.m3, D.m3, { i: l.i, q: sd * (T.rail(l.i, sd) - 4) }); run(W, 0.4); c.held = false; const X = new J.Vec3(c.rx * sd * 9 + c.fx * 9, 0, c.rz * sd * 9 + c.fz * 9); c.body.SetLinearVelocity(X); J.destroy(X); let m = 0; run(W, 2, () => { m = Math.max(m, Math.abs(c.loc.q)); });
  const mv = W.props.filter((p) => p.moved).length; let far = 0; W.eachProp((o, x, y, z) => { far = Math.max(far, Math.hypot(x - o.s.x, z - o.s.z)); }); W.resetProps(); ok('Reifenstapel', mv > 1 && far > 0.2 && c.dmg.total < 0.4, `${T.stacks.length} Stapel, ${mv} bewegt, bis ${far.toFixed(1)} m weit, Auto bis q ${m.toFixed(1)} (Planke ${T.rail(l.i, sd).toFixed(1)}), Schaden ${c.dmg.total.toFixed(2)}`);
}
if (!only || only === 'damage') { // Schäden: harter Einschlag, leichter Rempler, Reparatur, ausgeschaltet
  const ram = (kmh, ang, dmg = 1, i = 300, q = 3) => { const W = createWorld(J, T), c = W.add(SPECS.m3, D.m3, { i, q }); W.damage = dmg; run(W, 0.6); c.held = false; const v = kmh / 3.6, a = ang / 57.3, V = new J.Vec3((c.fx * Math.cos(a) + c.rx * Math.sin(a)) * v, 0, (c.fz * Math.cos(a) + c.rz * Math.sin(a)) * v); c.body.SetLinearVelocity(V); J.destroy(V); W.dents.length = 0; run(W, 2.5); return [W, c]; };
  const [W, c] = ram(150, 60), n = W.dents.length, bad = c.dmg.total; const w0 = c.dmg.wreck; c.repair(); c.place(T.N - 40, 0); c.held = false; c.input = { throttle: 1, brake: 0, steer: 0, hand: 0 }; let t100 = 0; run(W, 12, (t) => { c.input.steer = -c.loc.q * 0.03; if (c.fwd > 27.78) { t100 = t; return false; } });
  ok('Totalschaden', w0 && n > 0 && bad > 0.9, `Schaden ${bad.toFixed(2)}, Dellen ${n}`); ok('Repariert', !c.dmg.wreck && c.dmg.total === 0 && t100 > 5 && t100 < 7.6, `0–100 wieder in ${t100.toFixed(2)} s`);
  const [, p] = ram(120, 20, 1, 5, T.rail(5, 1) - 3.2), [, p3] = ram(120, 30, 1, 5, T.rail(5, 1) - 3.2); ok('Bande', p.dmg.total < 0.15 && p3.dmg.total < 0.5 && !p3.dmg.lost.some(Boolean), `120 km/h unter 20°: Schaden ${p.dmg.total.toFixed(2)}, unter 30°: ${p3.dmg.total.toFixed(2)}`);
  const [L, l] = ram(80, 14, 1, 5, 9.5); ok('Leichter Rempler', !l.dmg.wreck && l.dmg.total < 0.25, `Schaden ${l.dmg.total.toFixed(2)}, Schläge ${L.dents.map((h) => h.dv.toFixed(1)).join('/')} m/s`); const [, o] = ram(150, 60, 0); ok('Schäden aus', !o.dmg.wreck && o.dmg.total === 0, `Schaden ${o.dmg.total.toFixed(2)}`);
}
if (!only || only === 'field') { // Rennen zu viert, zwei Minuten
  const W = createWorld(J, T), cs = [0, 1, 2, 3, 4, 5].map((n) => W.add(SPECS.sf90, D.sf90, { i: T.N - 6 - n * 5, q: n % 2 ? 2.6 : -2.6 })), dr = cs.map((c, n) => createDriver(T, c, 1 - n * 0.12, n)); run(W, 0.5); cs.forEach((c) => c.held = false); W.hits.length = 0; let big = 0, cc = 0, sep = 0; const f0 = W.free(), t0 = Date.now(); let prog = cs.map(() => 0), last = cs.map((c) => c.loc.s);
  let wr = 0; run(W, 90, () => { dr.forEach((d) => d(DT, W.cars)); for (const c of cs) if (c.dmg.wreck) { wr++; c.repair(); c.place(c.loc.i, 0); } cs.forEach((c, n) => { let d = c.loc.s - last[n]; if (d < -T.length / 2) d += T.length; if (d > T.length / 2) d -= T.length; prog[n] += d; last[n] = c.loc.s; }); for (const h of W.hits) { if (h.a && h.b) cc++; big = Math.max(big, h.v); } W.hits.length = 0; });
  const ms = (Date.now() - t0) / (90 / DT); ok('Feld aus 6', prog.every((p) => p > 2000) && ms < 1.5, `Weg ${prog.map((p) => p.toFixed(0)).join('/')} m, Totalschäden ${wr}, Auto-Kontakte ${cc} Schritte, stärkster ${(big * 3.6).toFixed(0)} km/h, ${ms.toFixed(3)} ms je Schritt, Speicher ${((f0 - W.free()) / 1024).toFixed(0)} KB gewachsen`);
}
if (!only || only === 'edge') { // Ränder: gemischtes volles Feld eine Runde, steile Einschläge an der ganzen Strecke, Rücksetzen überall
  const kinds = ['fhr', 'ural', 't1', 'sprinter', 'sf90', 'm3', 'b2002', 'idbuzz'].filter((id) => D[id]);
  { const W = createWorld(J, T), cs = kinds.map((id, n) => W.add(SPECS[id], D[id], { i: Math.floor(T.N - 8 - n * 7), q: n % 2 ? 2.6 : -2.6 })), dr = cs.map((c, n) => createDriver(T, c, 0.95, n)), prog = cs.map(() => 0), last = cs.map((c) => c.loc.s); let out = 0, low = 9, wr = 0, resets = 0; cs.forEach((c) => { c.onReset = () => resets++; }); run(W, 0.5); cs.forEach((c) => { c.held = false; });
    run(W, 260, () => { dr.forEach((d) => d(DT, W.cars)); cs.forEach((c, n) => { if (c.dmg.wreck) { wr++; c.repair(); c.place(c.loc.i, 0); } let d = c.loc.s - last[n]; if (d < -T.length / 2) d += T.length; if (d > T.length / 2) d -= T.length; prog[n] += d; last[n] = c.loc.s; out = Math.max(out, Math.abs(c.loc.q) - T.rail(c.loc.i, c.loc.q < 0 ? -1 : 1)); low = Math.min(low, c.cur.y - c.loc.y); }); });
    ok('Gemischtes Feld', prog.every((p) => p > T.length) && out < 0.6 && low > -1, `${kinds.join('/')} ${prog.map((p) => (p / T.length).toFixed(2)).join('/')} Runden, weitester Punkt zur Planke ${out.toFixed(2)} m, tiefster ${low.toFixed(2)} m, Totalschäden ${wr}, Rücksetzen ${resets}`); }
  { let thru = 0, worst = -9, n = 0; for (const id of ['m3', 'fhr', 't1'].filter((k) => D[k])) { const W = createWorld(J, T); W.damage = 0; const c = W.add(SPECS[id], D[id], { i: 0, q: 0 }); run(W, 0.3);
      for (let i = 0; i < T.N; i += 23) for (const sd of [-1, 1]) { c.place(i, 0); run(W, 0.05); c.held = false; const v = id === 'm3' ? 42 : 24, V = new J.Vec3(c.fx * v * 0.8 + c.rx * sd * v * 0.6, 0, c.fz * v * 0.8 + c.rz * sd * v * 0.6); c.body.SetLinearVelocity(V); J.destroy(V); run(W, 1.4); n++; const o = Math.abs(c.loc.q) - T.rail(c.loc.i, c.loc.q < 0 ? -1 : 1); worst = Math.max(worst, o); if (o > 0.6 || c.cur.y < c.loc.y - 1) { thru++; console.log('  durch', id, 'bei', (i * T.ds).toFixed(0), 'Seite', sd, o.toFixed(1), (c.cur.y - c.loc.y).toFixed(1)); } } }
    ok('Ränder halten', !thru, `${n} Einschläge mit 37°, weiteste Mitte ${worst.toFixed(2)} m zur Planke, durchbrochen ${thru}`); }
  { const W = createWorld(J, T), id = D.fhr ? 'fhr' : 'm3', c = W.add(SPECS[id], D[id], { i: 0, q: 0 }); let worst = 0, tilt = 1; for (let i = 0; i < T.N; i += 11) for (const q of [-4, 4]) { c.place(i, q); run(W, 0.35); worst = Math.max(worst, Math.abs(c.cur.y - T.surf(c.loc.i, c.loc.q))); tilt = Math.min(tilt, c.uy); } ok('Rücksetzen überall', worst < 0.35 && tilt > 0.95, `${id}: größte Abweichung in der Höhe ${(worst * 100).toFixed(0)} cm, Neigung ${tilt.toFixed(3)}`); }
}
if (!only || only === 'tow') { // Windschatten: gleiche Autos mit Vollgas auf dem geradesten Stück, das hintere mit und ohne Vordermann; dazu die Obergrenze des Raumservers
  const NET = JSON.parse(readFileSync(new URL('../race/net.json', import.meta.url))), W = createWorld(J, T), LEN = 420, turn = (i) => { let d = 0, w = 0; for (let k = i; d < LEN; k++) { const a = k % T.N, b = (k + 1) % T.N; d += Math.hypot(T.X[b] - T.X[a], T.Z[b] - T.Z[a]); w += Math.abs(T.TX[a] * T.TZ[b] - T.TZ[a] * T.TX[b]); } return w; }, at = [...Array(T.N - 40).keys()].reduce((m, i) => { const w = turn(i); return w < m[1] ? [i, w] : m; }, [0, 9])[0], go = (id, lead, q, v0) => { const c = W.add(SPECS[id], D[id], { i: at, q: 0 }), o = lead && W.add(SPECS[lead], D[lead], { i: (at + 12) % T.N, q }), all = o ? [c, o] : [c]; run(W, 0.3); c.place(at, 0); if (o) { let i = at; while (Math.hypot(T.X[i] - T.X[at], T.Z[i] - T.Z[at]) < 14) i = (i + 1) % T.N; o.place(i, q); }
    for (const x of all) { x.held = false; const V = new J.Vec3(x.fx * v0, 0, x.fz * v0); x.body.SetLinearVelocity(V); J.destroy(V); x.wheels.forEach((w, n) => w.SetAngularVelocity(v0 / x.dims.wheels[['FL', 'FR', 'RL', 'RR'][n]].r));
      let g = 1; const sp = x.spec, rpm = (k) => v0 / x.dims.wheels.RL.r * sp.gears[k - 1] * sp.final * 9.549; while (g < sp.gears.length && rpm(g) > sp.up * 0.95) g++; x.ctl.GetTransmission().Set(g, 1); x.ctl.GetEngine().SetCurrentRPM(rpm(g)); }
    let tow = 0; run(W, 4.5, () => { for (const x of all) { x.input.throttle = 1; x.input.steer = ((x === o ? q : 0) - x.loc.q) * 0.03; } tow = Math.max(tow, c.tow); W.hits.length = 0; }); const v = c.fwd * 3.6; for (const x of all) x.remove(); return { v, tow }; };
  for (const [id, v0] of [['m3', 55], ['sf90', 65], ['t1', 30]].filter((x) => D[x[0]])) {
    const a = go(id, null, 0, v0), b = go(id, id, 0, v0), n = go(id, id, 4, v0), cap = NET.cars[id].vtop * 1.2 + 6, most = NET.cars[id].vtop * Math.cbrt(1 / 0.58);
    ok(id + ' Windschatten', b.v > a.v + 1.5 && b.tow > 0.4 && Math.abs(n.v - a.v) < 0.7 && n.tow < 0.05 && most < cap, `allein ${a.v.toFixed(1)}, dahinter ${b.v.toFixed(1)} (Sog ${b.tow.toFixed(2)}), eine Spur daneben ${n.v.toFixed(1)} km/h; höchstens ${(most * 3.6).toFixed(0)}, erlaubt ${(cap * 3.6).toFixed(0)}`);
  }
}
console.log(bad ? bad + ' Fehler' : 'alles in Ordnung'); process.exit(bad ? 1 : 0);
