/* Prüft Redzone, Kisten und Powerups (race/js/zone.js, Physik, KI) ohne Browser: node scripts/check_race_zone.mjs [Modellordner] [Zufallsstart]; TRACK=forest|coast für andere Strecken
 * Modellordner = data/race (nur auf diesem Rechner und auf dem Server, nicht im Repo). Dauert rund eine Minute. */
import { readFileSync } from 'node:fs';
import { build } from '../race/js/track.js';
import { createWorld, DT } from '../race/js/physics.js';
import { createDriver } from '../race/js/ai.js';
import { createZone, spots, RULES } from '../race/js/zone.js';
import { SPECS } from '../race/js/specs.js';
const dir = process.argv[2] || 'data/race', lib = new URL('../race/vendor/', import.meta.url), J = await (await import(new URL('jolt-physics.wasm.js', lib))).default({ wasmBinary: readFileSync(new URL('jolt-physics.wasm.wasm', lib)) });
const T = build(process.env.TRACK || 'dustline'), W = createWorld(J, T), dims = (id) => { const b = readFileSync(`${dir}/${id}.glb`); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))).scenes[0].extras; }, IDS = ['dacia', 'pbuggy', 'brdm', 'mirado', 'uaz', 'zima'].filter((id) => SPECS[id]);
const S0 = T.def.sand ? 860 : 240; let bad = 0, seed = +process.argv[3] || 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, say = (ok, t) => { if (!ok) bad++; console.log((ok ? 'ok     ' : 'FEHLER ') + t); };
const spot = (s, q, o) => { const i = Math.round(s / T.ds), [x, y, z] = T.point(i, q); return { i, s, q, x, y, z, on: true, ...o }; };
function run(id, v, q, sec, f = () => {}) {   // Auto rollt mit v m/s ab S0 geradeaus
  const c = W.add(SPECS[id], dims(id), { i: Math.round(S0 / T.ds), q }), V = new J.Vec3(0, 0, 0); c.held = false; for (let t = 0; t < 0.4; t += DT) W.tick(); V.Set(c.fx * v, 0, c.fz * v); c.body.SetLinearVelocity(V); c.wheels.forEach((w, n) => w.SetAngularVelocity(v / c.dims.wheels[['FL', 'FR', 'RL', 'RR'][n]].r));
  const r = { up: 0, uy: 1 }; for (let t = 0; t < sec; t += DT) { c.input.throttle = 0.6; c.input.noReverse = true; f(c, t); W.tick(); r.up = Math.max(r.up, c.cur.y - c.loc.y); r.uy = Math.min(r.uy, c.uy); } Object.assign(r, { v: c.fwd, s: c.loc.s, dmg: c.dmg.total, wreck: c.dmg.wreck }); W.hits.length = W.dents.length = 0; c.remove(); return r;
}
const at = spots(T); say(at.red.length > 20 && at.crate.length > 40, `Orte: ${at.red.length} für die Redzone, ${at.crate.length} für Kisten`);

const hole = spot(S0 + 40, 2.5, { k: 'hole', r: 2.2, w: 2.4 }), box = spot(S0 + 40, 2.5, { k: 'crate', r: 1.2, w: RULES.half });
let l = []; W.haz.push(hole); const rim = W.hole(hole); for (const id of IDS) { const r = run(id, 45, 2.5, 2); l.push([id, r]); } const out = []; for (const id of Object.keys(SPECS).filter((k) => SPECS[k].cls === 'pubg')) { const c = W.add(SPECS[id], dims(id), { i: hole.i, q: 2.5 }); c.held = false; for (let t = 0; t < 1.2; t += DT) W.tick(); const s1 = c.loc.s; for (let t = 0; t < 5; t += DT) { c.input.throttle = 1; c.input.noReverse = true; W.tick(); } out.push([id, c.loc.s - s1]); c.remove(); } W.hits.length = W.dents.length = 0;   // im Trichter stehen geblieben: jeder kommt heraus
rim(); W.haz.length = 0;
say(l.every(([, r]) => !r.wreck && r.uy > 0.55 && r.up > 0.15 && r.dmg < 0.4), 'Krater mit 160 km/h: ' + l.map(([id, r]) => `${id} ${r.up.toFixed(2)} m hoch, ${Math.round(r.v * 3.6)} km/h`).join('; '));
say(out.every(([, d]) => d > 6), `Anfahren aus dem Trichter: alle ${out.length} kommen heraus` + out.filter(([, d]) => d <= 6).map(([id]) => ' – fest: ' + id).join(''));
l = []; const lid = W.crate(box); for (const id of IDS.slice(0, 3)) l.push([id, run(id, 12, 2.5, 3)]); const by = run(IDS[0], 35, 0, 2); lid(); say(l.every(([, r]) => r.s < S0 + 42 && !r.wreck) && by.v > 25 && !by.dmg, 'Kiste hält auf, zerlegt bei 43 km/h aber nicht; daneben ist frei: ' + l.map(([id, r]) => `${id} ${(r.s - S0).toFixed(0)} m`).join(', '));
l = []; for (const id of IDS.slice(0, 3)) { let c0; const z = createZone({ W, T, tell() {} }), r = run(id, 40, 2.5, 2.5, (c, t) => { c0 = c; c.slot = 0; if (t < DT) z.on({ k: 'red', n: 0, s: S0 + 40, len: 115, at: 0, end: 9, hits: [[S0 + 42, 3, 2, 1]] }); z.step(t, [c]); }); void c0; z.clear(); l.push([id, r]); }
say(l.every(([, r]) => r.dmg > 0.02 && !r.wreck && r.uy > 0.3), 'Einschlag: ' + l.map(([id, r]) => `${id} Schaden ${Math.round(r.dmg * 100)} %, Neigung ${r.uy.toFixed(2)}`).join('; '));
// Fahrer am Steuer: lenkt mit 0,25 s Verzögerung gegen. Er muss den Fleck spüren und das Auto trotzdem fangen
l = []; for (const id of [...IDS.slice(0, 3), 'm3', 'golf3']) { let be = 0, sec = 0; const B = []; W.haz.push(spot(S0 + 40, 0.6, { k: 'oil', r: RULES.slick, w: RULES.slick })); const r = run(id, 40, 0, 4, (c) => { B.push(c.beta); const b = B[Math.max(0, B.length - 1 - Math.round(0.25 / DT))], w = Math.abs(b) > 0.05 ? Math.max(-1, Math.min(1, b * 2.2)) : 0; c.input.steer += (w - c.input.steer) * 0.12; be = Math.max(be, Math.abs(c.beta)); if (c.oily > 0) sec += DT; }); W.haz.length = 0; l.push([id, r, be * 57.3, sec]); }
say(l.every(([, r, be, sec]) => be > 5 && be < 60 && sec > 1 && !r.wreck), 'Ölspur mit 144 km/h, Fahrer lenkt gegen: ' + l.map(([id, , be, sec]) => `${id} Heck bis ${be.toFixed(0)}°, ${sec.toFixed(1)} s glatt`).join('; '));
const go = (id, b, f) => { const c = W.add(SPECS[id], dims(id), { i: 80, q: 0 }), ai = createDriver(T, c, 1, 1); let t = 0, a = 0, top = 0; c.held = false; for (; t < 22; t += DT) { c.boost = b; c.fleet = f; ai(DT, W.cars); c.input.throttle = 1; c.input.brake = 0; W.tick(); if (!a && c.fwd > 27.8) a = t; top = Math.max(top, c.fwd * 3.6); } W.hits.length = W.dents.length = 0; c.remove(); return [a, top]; }, o = go('dacia', 0, 0), p = go('dacia', 0.5, 0), q = go('dacia', 0, 0.1);
say(p[0] < o[0] * 0.75 && q[1] > o[1] * 1.05, `Powerups (Dacia): 0–100 in ${o[0].toFixed(1)} s, mit Schub ${p[0].toFixed(1)} s; Tempo nach 22 s ${o[1].toFixed(0)}, mit +10 % ${q[1].toFixed(0)} km/h`);

// Feld aus sechs KI-Autos über zwei Runden mit eigenem Schiedsrichter
const cs = IDS.map((id, n) => { const k = 0.9 - n * 0.05, c = W.add(SPECS[id], dims(id), { i: Math.floor(T.N - (9 + n * 10) / T.ds), q: n % 2 ? 2.6 : -2.6 }); Object.assign(c, { slot: n, prog: c.loc.s - T.length, l: c.loc.s, done: 0, mine: false, ai: createDriver(T, c, k, n + 1) }); return c; }), cnt = {}, laps = 2; let wrecks = 0, t = -0.5;
const Z = createZone({ W, T, solo: true, laps, random: rnd, tell: (e) => { cnt[e.k] = (cnt[e.k] || 0) + 1; } });
for (; t < 330 && cs.some((c) => !c.done); t += DT) {
  if (t > 0) for (const c of cs) if (!c.down) c.held = false; Z.step(t, cs); for (const c of cs) { c.ai(DT, cs); if (c.dmg.wreck && !c.down) { c.down = t; wrecks++; } if (c.down && t - c.down > 5) { c.repair(); c.place(c.loc.i, 0); c.down = 0; } } W.tick(); W.hits.length = W.dents.length = 0;
  for (const c of cs) { let d = c.loc.s - c.l; d -= T.length * Math.round(d / T.length); c.prog += d; c.l = c.loc.s; if (!c.done && c.prog > laps * T.length) c.done = t; }
}
say(cs.every((c) => c.done) && wrecks < 3 && cnt.red > 0 && cnt.drop > 2, `Feld aus ${cs.length} über ${laps} Runden: Sieger ${Math.min(...cs.map((c) => c.done || 999)).toFixed(0)} s, Letzter ${Math.max(...cs.map((c) => c.done || 999)).toFixed(0)} s, Totalschäden ${wrecks}, Ereignisse ${JSON.stringify(cnt)}`);
Z.clear(); say(!W.haz.length, 'Aufräumen'); console.log(bad ? bad + ' Fehler' : 'alles in Ordnung'); process.exit(bad ? 1 : 0);
