/* Prüft den Fahrmodus „Have a nice day“ (race/js/guns.js, Physik, KI) ohne Browser: node scripts/check_race_guns.mjs [Modellordner] [Zufallsstart]; TRACK=forest|coast|dustline
 * Einzelne Waffen und ein KI-Feld über zwei Runden. Modellordner = data/race (nicht im Repo). Dauert rund eine Minute. */
import { readFileSync } from 'node:fs';
import { build } from '../race/js/track.js';
import { createWorld, DT } from '../race/js/physics.js';
import { createDriver, boost } from '../race/js/ai.js';
import { createArms, ARMS } from '../race/js/guns.js';
import { SPECS } from '../race/js/specs.js';
const dir = process.argv[2] || 'data/race', lib = new URL('../race/vendor/', import.meta.url), J = await (await import(new URL('jolt-physics.wasm.js', lib))).default({ wasmBinary: readFileSync(new URL('jolt-physics.wasm.wasm', lib)) });
const T = build(process.env.TRACK || 'forest'), W = createWorld(J, T), dims = (id) => { const b = readFileSync(`${dir}/${id}.glb`); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))).scenes[0].extras; };
let bad = 0, seed = +process.argv[3] || 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, say = (ok, t) => { if (!ok) bad++; console.log((ok ? 'ok     ' : 'FEHLER ') + t); }, S0 = T.def.sand ? 860 : 240;
const car = (id, s, q, slot) => Object.assign(W.add(SPECS[id], dims(id), { i: Math.round(s / T.ds), q }), { slot, mine: true, done: 0, name: id });
// Zwei Autos: a hinten, b vorn, beide stehen; f(A, a, b, t) steuert
function duel(ids, gap, sec, f, ev = () => {}) { const a = car(ids[0], S0, 0, 0), b = car(ids[1], S0 + gap, 0, 1), A = createArms({ T, W, random: rnd, tell: ev }); a.held = b.held = false; let t = 0; for (; t < sec && !b.dmg.wreck; t += DT) { a.input.brake = b.input.brake = 0; a.input.hand = b.input.hand = 1; f(A, a, b, t); A.step(DT, t, [a, b]); W.tick(); W.hits.length = W.dents.length = 0; } const r = { t, a: { ...a.dmg }, b: { ...b.dmg }, kills: A.arm(a).kills, av: a.cur.y - a.loc.y }; A.step(DT, t, [a, b]); r.kills = A.arm(a).kills; A.clear(); a.remove(); b.remove(); return r; }
let r = duel(['e30', 'e30'], 30, 40, (A, a) => { a.input.fire = true; }); say(r.b.wreck && r.t > 9 && r.t < 30 && r.kills === 1 && !r.a.total, `MG auf 30 m, Dauerfeuer: Auto nach ${r.t.toFixed(1)} s zerstört, ${r.kills} Abschuss`);
r = duel(['e30', 'e30'], 150, 5, (A, a) => { a.input.fire = true; }); say(!r.b.total, 'MG reicht keine 150 m');
r = duel(['e30', 'e30'], 60, 4, (A, a, b, t) => { if (t < DT) { A.step(DT, 0, [a, b]); A.arm(a).item = { w: 'rocket', n: 1 }; A.use(a); } }); say(r.b.total > 0.25 && r.b.total < 0.8 && !r.a.total, `Rakete: ${Math.round(r.b.total * 100)} % Schaden, Schütze heil`);
r = duel(['e30', 'xf95'], 60, 4, (A, a, b, t) => { if (t < DT) { A.step(DT, 0, [a, b]); A.arm(a).item = { w: 'rocket', n: 1 }; A.use(a); } }); say(r.b.total > 0.02 && r.b.total < 0.35, `Rakete gegen Lkw: ${Math.round(r.b.total * 100)} %`);
{ let hit = 0; const a = car('e30', S0, 0, 0), b = car('e30', S0 + 40, 0, 1), A = createArms({ T, W, random: rnd, tell: (e) => { if (e.k === 'boom') hit++; } }), V = new J.Vec3(0, 0, 0); a.held = b.held = false; A.step(DT, 0, [a, b]); A.arm(b).item = { w: 'mine', n: 1 }; A.use(b); for (let t = 0; t < 1; t += DT) { b.input.throttle = 1; A.step(DT, t, [a, b]); W.tick(); } V.Set(a.fx * 25, 0, a.fz * 25); a.body.SetLinearVelocity(V); for (let t = 1; t < 5; t += DT) { a.input.throttle = 0.5; A.step(DT, t, [a, b]); W.tick(); } say(hit === 1 && a.dmg.total > 0.2 && !a.dmg.wreck && a.uy > 0.5, `Mine: ${Math.round(a.dmg.total * 100)} % Schaden, steht auf den Rädern`); A.clear(); a.remove(); b.remove(); W.hits.length = W.dents.length = 0; }
// Feld: sechs KI-Autos, zwei Runden
const IDS = ['e30', 'golf2', 'e36', 'w201', 'civic', 'golf1'].filter((x) => SPECS[x]), cs = IDS.map((id, n) => { const k = 0.9 - n * 0.05, c = W.add(boost(SPECS[id], k), dims(id), { i: Math.floor(T.N - (9 + n * 10) / T.ds), q: n % 2 ? 2.6 : -2.6 }); return Object.assign(c, { slot: n, name: id, level: k, prog: c.loc.s - T.length, l: c.loc.s, done: 0, mine: false, ai: createDriver(T, c, k, n + 1) }); }), cnt = {}, laps = 2; let t = -0.5, bad2 = 0;
const A = createArms({ T, W, random: rnd, tell: (e) => { const k = e.k + (e.w ? ' ' + e.w : ''); cnt[k] = (cnt[k] || 0) + 1; } }); say(A.pickups.length >= 8, `${A.pickups.length} Abholpunkte`);
for (; t < 420 && cs.some((c) => !c.done); t += DT) {
  if (t > 0) for (const c of cs) if (!c.down) c.held = false; A.step(DT, t, cs); for (const c of cs) { c.ai(DT, cs); if (c.dmg.wreck && !c.down) c.down = t; if (c.down && t - c.down > 3.5) { c.repair(); c.place(c.loc.i, 0); c.down = 0; } if (!Number.isFinite(c.cur.x + c.cur.vx)) bad2++; } W.tick(); W.hits.length = W.dents.length = 0;
  for (const c of cs) { let d = c.loc.s - c.l; d -= T.length * Math.round(d / T.length); c.prog += d; c.l = c.loc.s; if (!c.done && c.prog > laps * T.length) c.done = t; }
}
const times = cs.map((c) => c.done || 999); say(times.every((x) => x < 420) && !bad2 && cnt.shot > 100 && (cnt.kill || 0) >= 1 && cnt.kill < 40, `Feld aus ${cs.length} über ${laps} Runden (${T.name}): Sieger ${Math.min(...times).toFixed(0)} s, Letzter ${Math.max(...times).toFixed(0)} s, ${JSON.stringify(cnt)}`);
A.clear(); say(!W.haz.length, 'Aufräumen'); void ARMS; console.log(bad ? bad + ' Fehler' : 'alles in Ordnung'); process.exit(bad ? 1 : 0);
