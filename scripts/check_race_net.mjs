/* Race – prüft den Mehrspieler ohne Browser: node scripts/check_race_net.mjs [ping|contact|drop|all], andere Strecke mit TRACK=coast
 * Mehrere Rechner mit je eigener Jolt-Welt, dazwischen eine Leitung wie TCP: 80 ms Ping, Streuung, 2 % Hänger (alles danach staut sich),
 * dazu falsch gehende Uhren. Gemessen wird, was ein Fahrer sieht: Abstand des Fremdautos zur Wahrheit, Rucke je Bild, Eindringtiefe,
 * Zahl und Stärke der Schläge auf beiden Seiten. */
import { readFileSync } from 'node:fs';
import { build } from '../race/js/track.js';
import { createWorld } from '../race/js/physics.js';
import { createDriver } from '../race/js/ai.js';
import { SPECS } from '../race/js/specs.js';
import { createSync } from '../race/js/netphys.js';
import { pack, unpack } from '../race/js/net.js';
const root = new URL('../race/vendor/', import.meta.url), init = (await import(new URL('jolt-physics.wasm.js', root))).default, wasmBinary = readFileSync(new URL('jolt-physics.wasm.wasm', root)); let J;
const dims = (id) => { const b = readFileSync(new URL(`../data/race/${id}.glb`, import.meta.url)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); return j.scenes[0].extras; }, D = {}, dim = (id) => D[id] || (D[id] = dims(id));
const has = (id) => { try { dim(id); return true; } catch { return false; } }; let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const T = build(process.env.TRACK || 'forest'), only = process.argv[2] || 'all', want = (n) => only === 'all' || only === n; let bad = 0; const ok = (n, c, t) => { if (!c) bad++; console.log((c ? 'ok    ' : 'FEHLER') + ' ' + n + ': ' + t); };

// Leitung: feste Laufzeit, Streuung, Hänger; Reihenfolge bleibt wie bei TCP erhalten
function wire(ow, jit, loss, stall) { let last = 0; const q = []; return { put(t, f) { last = Math.max(last, t + ow + rnd() * jit + (rnd() < loss ? stall : 0)); q.push([last, f]); }, run(t) { while (q.length && q[0][0] <= t) q.shift()[1](); } }; }

async function game({ n = 2, field, ping = 0.08, jit = 0.012, loss = 0.02, stall = 0.12, fps = [60, 60] }) {
  J = await init({ wasmBinary }); let t = 1000; const peers = [], cut = new Set();
  for (let k = 0; k < n; k++) {
    const W = createWorld(J, T), up = wire(ping / 4, jit / 2, loss, stall), dn = wire(ping / 4, jit / 2, loss, stall), skew = (rnd() - 0.5) * 0.008, P = { k, W, up, dn, next: 0, fps: fps[k % fps.length], bytes: 0 };
    P.S = createSync({ W, T, now: () => t + skew, states: (ts, l) => { const b = pack(ts, l); P.bytes += b.byteLength; up.put(t, () => { for (const o of peers) if (o !== P && !cut.has(P.k)) o.dn.put(t, () => { const u = unpack(b); o.S.push(u.ts, u.list); }); }); },
      send: (m) => up.put(t, () => { if (cut.has(P.k)) return; for (const o of peers) if (o !== P) o.dn.put(t, () => { if (m.t === 'bump') { if (!o.S.car(m.to).remote) o.S.bump(m); } else o.S.dent(m); }); }) });
    P.cars = field.map((f, slot) => { const c = W.add(SPECS[f.id], dim(f.id), { i: (f.i + T.N) % T.N, q: f.q }); c.slot = slot; return c; }); P.ai = P.cars.map((c, s) => createDriver(T, c, field[s].skill ?? 1, s + 1)); P.cars.forEach((c, s) => { c.ai = P.ai[s]; });
    P.S.attach(P.cars); peers.push(P);
  }
  const own = field.map((f, s) => [s, 'p' + f.own, false]); const owners = () => peers.forEach((P) => P.S.owners(own, 'p' + P.k)); owners();
  return { peers, own, owners, cut, get t() { return t; }, truth: (s) => peers[+own[s][1].slice(1)].cars[s],
    run(sec, { drive, frame } = {}) { const end = t + sec; while (t < end - 1e-9) { t += 1 / 240; for (const P of peers) { P.up.run(t); P.dn.run(t); if (t >= P.next) { const dt = P.last ? t - P.last : 1 / P.fps; P.last = t; P.next = Math.max(t, P.next + (1 / P.fps) * (1 + (rnd() - 0.5) * 0.3)); P.W.step(dt, (d) => { for (const c of P.cars) if (!c.remote) (drive || ((x) => x.ai(d, P.W.cars)))(c, d, P); }); if (frame) frame(P, t); P.W.hits.length = P.W.dents.length = 0; } } } },
    free() { peers.forEach((P) => { P.S.detach(); P.cars.forEach((c) => c.remove()); }); } };
}
const go = (G, v = 0) => { for (const P of G.peers) for (const c of P.cars) { c.held = false; if (v) { const X = new J.Vec3(c.fx * v, 0, c.fz * v); c.body.SetLinearVelocity(X); J.destroy(X); c.wheels.forEach((w, n) => w.SetAngularVelocity(v / c.dims.wheels[['FL', 'FR', 'RL', 'RR'][n]].r)); } } };
const q99 = (a, p = 0.99) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; }, cm = (v) => (v * 100).toFixed(1) + ' cm';

// Beobachter: Ruck = Abweichung von der gleichförmigen Bewegung zwischen drei Bildern (Bilddauer herausgerechnet), Fehler = Abstand zur Wahrheit zur selben Zeit
function watch(G) {
  const hist = new Map(), past = new Map(), R = { jerk: [], own: [], err: [], deep: [], base: [], v: [] };
  return Object.assign(R, { frame(P, t) {
    for (const c of P.cars) {
      const key = P.k + ':' + c.slot, h = hist.get(key) || [], o = P.W.view(c, {}), ts = P.S.time; h.push([ts, o.x, o.z]); if (h.length > 3) h.shift(); hist.set(key, h);
      if (h.length === 3 && c.speed > 3) { const [a, b, d] = h, va = [(b[1] - a[1]) / (b[0] - a[0]), (b[2] - a[2]) / (b[0] - a[0])], j = Math.hypot(d[1] - b[1] - va[0] * (d[0] - b[0]), d[2] - b[2] - va[1] * (d[0] - b[0])); (c.remote ? R.jerk : R.own).push(j); }
      if (!c.remote) { const l = past.get(c.slot) || []; l.push([P.S.tick, c.cur.x, c.cur.z, c.cur.vx, c.cur.vz]); if (l.length > 90) l.shift(); past.set(c.slot, l); }
      else { const l = past.get(c.slot); if (l && l.length > 5) { const a = l[l.length - 1], d = P.S.tick - a[0]; if (Math.abs(d) < 0.03) { R.err.push(Math.hypot(c.cur.x - a[1] - a[3] * d, c.cur.z - a[2] - a[4] * d)); R.v.push(c.speed); } } }
      if (!c.remote) for (const o2 of P.cars) if (o2 !== c && !o2.ghost && !c.ghost && Math.hypot(o2.cur.x - c.cur.x, o2.cur.z - c.cur.z) < 8 && Math.abs(o2.cur.y - c.cur.y) < 1.2) (o2.remote ? R.deep : R.base).push(P.S.overlap(c, o2));
    } } });
}

if (want('ping')) for (const [name, o] of [['80 ms Ping', {}], ['80 ms, 30 Bilder/s gegen 144', { fps: [30, 144] }], ['200 ms Ping, Hänger 0,2 s', { ping: 0.2, stall: 0.2, jit: 0.03, soft: 2.5 }]]) {
  const G = await game({ field: [{ id: 'sf90', i: -6, q: -2.6, own: 0 }, { id: 'sf90', i: -6, q: 2.6, own: 1, skill: 0.95 }], ...o }), M = watch(G); G.run(1); go(G); G.run(60, { frame: M.frame }); const s = o.soft || 1;
  ok(name, q99(M.err, 0.5) < 0.12 * s && q99(M.err, 0.95) < 0.45 * s && q99(M.jerk) < q99(M.own) + 0.02 * s, `Abweichung im Mittel ${cm(q99(M.err, 0.5))}, 95 % unter ${cm(q99(M.err, 0.95))}, höchstens ${cm(Math.max(...M.err))} bei bis zu ${(Math.max(...M.v) * 3.6).toFixed(0)} km/h; Ruck je Bild 99 % ${cm(q99(M.jerk))} (eigenes Auto ${cm(q99(M.own))}), größter ${cm(Math.max(...M.jerk))} (${cm(Math.max(...M.own))}); Neuaufsetzer ${G.peers.map((P) => P.S.stats.snaps)}; Eindringen höchstens ${cm(Math.max(0, ...M.deep))}; Schläge ${G.peers.map((P) => P.S.stats.hits)}; ${(G.peers[0].bytes / 61 / 1024).toFixed(1)} KB/s`); G.free();
}
if (want('contact')) {
  const hold = (c, q, v, d) => { const p = T.point(c.loc.i + 8, q), dx = p[0] - c.cur.x, dz = p[2] - c.cur.z, a = Math.atan2(dx * c.rx + dz * c.rz, dx * c.fx + dz * c.fz); c.input.steer = clamp(a * 3, -1, 1); c.input.throttle = clamp((v - c.fwd) * 0.5 + 0.2, 0, 1); c.input.brake = c.fwd > v + 2 ? 0.6 : 0; c.input.noReverse = true; }, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  for (const [name, A, B, plan, test] of [
    ['Seitlich hineinziehen', { id: 'sf90', i: 6, q: -2 }, { id: 'm3', i: 6, q: 2 }, (s, t) => (s ? [2, 28] : [t < 0.8 ? -2 : t < 2.4 ? 2.5 : -2.5, 28]), 1],
    ['Auffahren mit 40 km/h Überschuss', { id: 'sf90', i: 2, q: 0 }, { id: 'm3', i: 14, q: 0 }, (s, t) => (s ? [0, 20] : [0, t < 2 ? 31 : 10]), 1],
    ['Auffahren, umgekehrt', { id: 'b2002', i: 2, q: 0.6 }, { id: 'sf90', i: 14, q: 0 }, (s, t) => (s ? [0, 19] : [0.6, t < 3.6 ? 32 : 10]), 1],
    ['Minutenlang Tür an Tür', { id: 'm3', i: 6, q: -1.1 }, { id: 'e190', i: 6, q: 1.1 }, (s, t) => (s ? [0.6, 26] : [-0.6, 26]), 0],
    ['Lastwagen Seite an Seite', { id: 'naftal', i: 6, q: -2 }, { id: 'fhr', i: 6, q: 2 }, (s, t) => (s ? [1.4, 22] : [t < 0.8 ? -2 : t < 2.6 ? 1.6 : -2.5, 22]), 1],
    ['Bulli fährt auf', { id: 't3', i: 2, q: 0.4 }, { id: 't1', i: 9, q: 0 }, (s, t) => (s ? [0, 17] : [0.4, t < 3.6 ? 27 : 10]), 1]].filter((x) => [x[1], x[2]].every((f) => SPECS[f.id] && has(f.id)))) {
    const G = await game({ field: [{ ...A, own: 0 }, { ...B, own: 1 }] }), M = watch(G); G.run(0.8); go(G, plan(1, 0)[1]); if (A.i === 2) for (const P of G.peers) { const v = plan(0, 0)[1], c = P.cars[0], X = new J.Vec3(c.fx * v, 0, c.fz * v); c.body.SetLinearVelocity(X); J.destroy(X); } const t0 = G.t, vm = [0, 0], pre = G.own.map((_, s) => G.truth(s).speed);
    let dmg; G.run(4.5, { drive: (c, d) => { const [q, v] = plan(c.slot, G.t - t0); hold(c, q, v, d); }, frame: (P, t) => { M.frame(P, t); for (const h of P.W.hits) if (h.a && h.b) vm[P.k] = Math.max(vm[P.k], h.v); } }); dmg = [0, 1].map((s) => G.peers.map((P) => P.cars[s].dmg.total));
    const h = G.peers.map((P) => P.S.stats.hits), dv = Math.abs(vm[0] - vm[1]), gap = Math.hypot(G.peers[0].cars[1].cur.x - G.truth(1).cur.x, G.peers[0].cars[1].cur.z - G.truth(1).cur.z);
    ok(name, Math.max(...M.deep) < 0.12 && h[0] === h[1] && (!test || h[0] > 0) && dv < 1 + 0.25 * Math.max(...vm) && Math.abs(dmg[0][0] - dmg[0][1]) < 0.02 && Math.abs(dmg[1][0] - dmg[1][1]) < 0.02 && G.peers.every((P) => !P.S.stats.snaps), `Eindringen höchstens ${cm(Math.max(0, ...M.deep))}, Schläge gezählt ${h.join('/')}, stärkster ${vm.map((v) => (v * 3.6).toFixed(0)).join('/')} km/h, größter Ruck je Bild ${cm(Math.max(...M.jerk))}, Schaden A ${dmg[0].map((v) => v.toFixed(2)).join('/')} B ${dmg[1].map((v) => v.toFixed(2)).join('/')}, Neuaufsetzer ${G.peers.map((P) => P.S.stats.snaps).join('/')}, Lage danach ${cm(gap)} auseinander`); G.free();
  }
  { // Feld: zwei Menschen (hier KI-gesteuert) und acht KI-Autos eines Rechners, eine Minute Gedränge
    const G = await game({ field: Array.from({ length: 10 }, (_, s) => ({ id: s % 2 ? 'm3' : 'e190', i: -5 - Math.floor(s / 2) * 5, q: s % 2 ? 2.6 : -2.6, own: s === 5 ? 1 : 0, skill: 1 - s * 0.03 })) }), M = watch(G), t0 = Date.now(); G.run(1); go(G); G.run(60, { frame: M.frame }); const pr = G.peers[0].cars.map((c) => c.speed > 3).filter(Boolean).length;
    ok('Feld aus 10', q99(M.deep, 0.999) < q99(M.base, 0.999) + 0.12 && Math.max(...M.deep) < Math.max(...M.base) + 0.2 && q99(M.err, 0.95) < 0.6 && Math.abs(G.peers[0].S.stats.hits - G.peers[1].S.stats.hits) <= 1, `Eindringen 99,9 % unter ${cm(Math.max(0, q99(M.deep, 0.999)))}, höchstens ${cm(Math.max(0, ...M.deep))} (zwei Autos auf einem Rechner ${cm(q99(M.base, 0.999))} / ${cm(Math.max(...M.base))}); Abweichung 95 % unter ${cm(q99(M.err, 0.95))}; Ruck 99 % ${cm(q99(M.jerk))}, größter ${cm(Math.max(...M.jerk))} (eigene ${cm(Math.max(...M.own))}); Schläge zwischen den Rechnern ${G.peers.map((P) => P.S.stats.hits).join('/')}; Neuaufsetzer ${G.peers.map((P) => P.S.stats.snaps).join('/')}; ${pr} fahren; Rechenzeit ${((Date.now() - t0) / 61000 / 2 * 100).toFixed(0)} % je Rechner; Senden Träger ${(G.peers[0].bytes / 61 / 1024).toFixed(0)} KB/s`); G.free();
  }
}
if (want('drop')) { // Leitung weg → KI übernimmt auf dem anderen Rechner → Rückkehr; dazu „Recover“
  const G = await game({ field: [{ id: 'sf90', i: -6, q: -2.6, own: 0 }, { id: 'sf90', i: -9, q: 2.6, own: 1 }] }), M = watch(G); G.run(1); go(G); G.run(12, { frame: M.frame }); G.cut.add(1); G.run(3, { frame: M.frame }); G.own[1][1] = 'p0'; G.peers[0].S.owners(G.own, 'p0'); const v0 = G.peers[0].cars[1].speed; G.run(6, { frame: M.frame }); const v1 = G.peers[0].cars[1].speed, i1 = G.peers[0].cars[1].loc.i;
  G.cut.delete(1); G.peers[1].S.owners(G.own, 'p1'); G.run(1, { frame: M.frame }); G.own[1][1] = 'p1'; G.owners(); const a = G.peers[1].cars[1].loc.i; G.run(3, { frame: M.frame }); const e = Math.hypot(G.peers[0].cars[1].cur.x - G.truth(1).cur.x, G.peers[0].cars[1].cur.z - G.truth(1).cur.z);
  ok('Abbruch und Rückkehr', v1 > 10 && Math.abs(a - i1) < 60 && e < 0.8 && G.truth(1).speed > 10, `beim Abbruch ${(v0 * 3.6).toFixed(0)} km/h, KI nach 6 s ${(v1 * 3.6).toFixed(0)} km/h, nach der Rückkehr ${cm(e)} Abweichung, ${(G.truth(1).speed * 3.6).toFixed(0)} km/h, Neuaufsetzer ${G.peers.map((P) => P.S.stats.snaps).join('/')}, Eindringen ${cm(Math.max(0, ...M.deep))}`);
  const c = G.truth(1), o = G.peers[1].cars[0]; const n0 = G.peers[0].S.stats.snaps; c.place(o.loc.i, o.loc.q); c.repair(); const g = c.ghost; let f = 0; G.run(2.5, { frame: (P, t) => { f++; M.frame(P, t); } });
  ok('Recover mitten in ein anderes Auto', g && !c.ghost && G.peers[0].S.stats.snaps === n0 + 1 && Math.max(...M.deep) < 0.25, `durchlässig bis frei, danach wieder fest; Neuaufsetzer beim anderen ${G.peers[0].S.stats.snaps - n0}, Eindringen ${cm(Math.max(0, ...M.deep))}`); G.free();
}
if (want('drop')) { // Schlag, den nur der andere Rechner gesehen hat: ganz nachholen, aber nur einmal
  const G = await game({ field: [{ id: 'sf90', i: 6, q: -3 }, { id: 'm3', i: 6, q: 3 }].map((f, own) => ({ ...f, own })), loss: 0 }); G.run(0.8); go(G, 25); G.run(0.4); const P = G.peers[1], c = P.cars[1], v = () => { const w = c.body.GetLinearVelocity(); return w.GetX() * c.rx + w.GetZ() * c.rz; }, m = { t: 'bump', from: 0, to: 1, v: 6, nx: c.rx, ny: 0, nz: c.rz, x: c.cur.x - c.rx * 0.85 + c.fx * 1.2, y: c.cur.y + 0.5, z: c.cur.z - c.rz * 0.85 + c.fz * 1.2, ts: P.S.time };
  const a = v(); P.S.bump(m); const b = v(); P.S.bump({ ...m, v: 6.4 }); const d = v(), full = 6 * 1.12 * SPECS.sf90.mass / (SPECS.sf90.mass + SPECS.m3.mass);
  ok('Einseitiger Schlag', b - a > full * 0.6 && b - a <= full * 1.02 && d === b && P.S.stats.hits === 1 && P.W.hits.filter((h) => h.net).length === 1, `quer ${(b - a).toFixed(2)} m/s (mittig wären es ${full.toFixed(2)}), zweite Meldung desselben Schlags ${(d - b).toFixed(2)} m/s, gezählt ${P.S.stats.hits}`); G.free();
}
if (want('drop')) { // Besitz wechselt hin und zurück, ehe eine Meldung ankommt, und mitten im „Recover“: Die Handbremse darf nicht hängen bleiben
  const G = await game({ field: [{ id: 'sf90', i: -6, q: -2.6, own: 0 }, { id: 'm3', i: -9, q: 2.6, own: 1 }] }), hand = (s, k) => { G.own[s][1] = 'p' + k; G.owners(); }; G.run(1); go(G);
  const drive = (c, d, P) => { if (c.wait > 0 && (c.wait -= d) <= 0) c.held = false; c.ai(d, P.W.cars); };   // wie race.js
  G.run(8, { drive }); hand(1, 0); G.run(0.02, { drive }); hand(1, 1); const h1 = G.truth(1).held; G.run(3, { drive }); const v1 = G.truth(1).speed;
  const c = G.truth(1); c.held = true; c.wait = 1.2; G.run(0.3, { drive }); hand(1, 0); const h2 = G.truth(1).held; G.run(4, { drive }); const v2 = G.truth(1).speed;
  ok('Besitzwechsel ohne Meldung', !h1 && v1 > 10 && h2 && !G.truth(1).held && v2 > 4, `kurz weg und zurück: danach ${(v1 * 3.6).toFixed(0)} km/h; Wechsel im Recover: nach 4 s ${(v2 * 3.6).toFixed(0)} km/h`); G.free();
}
console.log(bad ? bad + ' Fehler' : 'alles in Ordnung'); process.exit(bad ? 1 : 0);
