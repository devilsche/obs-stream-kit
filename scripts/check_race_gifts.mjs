/* Prüft die Hilfen von Zuschauern (race/js/gifts.js, Physik) und ob jedes Auto einen Auspuff für die Flammen hat (race/js/pipes.js):
 * node scripts/check_race_gifts.mjs [Modellordner]. Modellordner = data/race (nur auf diesem Rechner und auf dem Server). Rund 10 s. */
import { readFileSync } from 'node:fs';
import { build } from '../race/js/track.js';
import { createWorld, DT } from '../race/js/physics.js';
import { createGifts } from '../race/js/gifts.js';
import { SPECS } from '../race/js/specs.js';
const dir = process.argv[2] || 'data/race', lib = new URL('../race/vendor/', import.meta.url), J = await (await import(new URL('jolt-physics.wasm.js', lib))).default({ wasmBinary: readFileSync(new URL('jolt-physics.wasm.wasm', lib)) });
const T = build('forest'), W = createWorld(J, T), dims = (id) => { const b = readFileSync(`${dir}/${id}.glb`); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))).scenes[0].extras; }; let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log((ok ? 'ok     ' : 'FEHLER ') + t); };
W.damage = 1;
// Auto fährt mit v m/s geradeaus; Ereignisse gelten ab der genannten Zeit
function run(id, v, sec, events, f = () => {}) {
  const c = W.add(SPECS[id], dims(id), { i: Math.round(20 / T.ds), q: 0 }), V = new J.Vec3(0, 0, 0), sent = [], G = createGifts({ send: (m) => sent.push(m) }); c.slot = 0; c.held = false; for (let t = 0; t < 0.4; t += DT) W.tick(); V.Set(c.fx * v, 0, c.fz * v); c.body.SetLinearVelocity(V); c.wheels.forEach((w, n) => w.SetAngularVelocity(v / c.dims.wheels[['FL', 'FR', 'RL', 'RR'][n]].r));
  const l = [...events], x = c.cur.x, z = c.cur.z; for (let t = 0; t < sec; t += DT) { while (l.length && t >= l[0].at) G.on(l.shift()); G.step(t, [c]); c.input.throttle = 1; c.input.noReverse = true; f(c, t); W.tick(); }
  const r = { way: Math.hypot(c.cur.x - x, c.cur.z - z), v: c.fwd * 3.6, dmg: c.dmg.total, sent, perked: !!c.perked, boost: c.boost }; G.clear(); W.hits.length = W.dents.length = 0; c.remove(); return r;
}
const use = (e, w, at, end) => [{ e, k: 'gift', slot: 0, w, by: 'Anna', at }, { e: e + 1, k: 'use', slot: 0, w, by: 'Anna', at, end }];
const gain = []; for (const [id, v] of [['dacia', 25], ['m3', 30], ['m3', 50], ['sf90', 60], ['scania', 25]]) { const a = run(id, v, 6, []), b = run(id, v, 6, use(0, 'boost', 0, 4)); gain.push([id, v, b.way - a.way, b]); }
say(gain.every(([, , m, r]) => m > 5 && m < 30 && r.perked && !r.boost), 'Boost, Vorsprung nach 6 s: ' + gain.map(([id, v, m]) => `${id} ab ${Math.round(v * 3.6)} km/h ${m.toFixed(1)} m`).join(', '));
// dreimal derselbe harte Schlag (wie gegen ein anderes Auto): der erste prallt ab, danach zählt er wieder
const blow = (c) => W.hurt(c, { x: c.cur.x + c.fx * 2, y: c.cur.y + 0.4, z: c.cur.z + c.fz * 2, nx: -c.fx, ny: 0, nz: -c.fz }, 1, 9), at = (...ts) => { const l = [...ts]; return (c, t) => { if (l.length && t >= l[0]) { l.shift(); blow(c); } }; };
const plain = run('m3', 30, 2, [], at(1)), one = run('m3', 30, 2, use(0, 'shield', 0, 30), at(1, 1.1)), two = run('m3', 30, 3, use(0, 'shield', 0, 30), at(1, 2)), off = run('m3', 30, 2, use(0, 'shield', 0, 0.5), at(1));
say(plain.dmg > 0.1 && one.dmg === 0 && one.sent.length === 1 && Math.abs(two.dmg - plain.dmg) < 0.01 && Math.abs(off.dmg - plain.dmg) < 0.01, `Schild: ohne ${plain.dmg.toFixed(2)} Schaden, mit ${one.dmg} und einer Meldung, zweiter Schlag ${two.dmg.toFixed(2)}, abgelaufen ${off.dmg.toFixed(2)}`);
const fire = (n) => { let k = 0; return (c, t) => { if (t > 0.3 + k * 0.1 && k < n) { k++; W.harm(c, { x: c.cur.x - c.fx * 20, z: c.cur.z - c.fz * 20 }, 0.02); } }; }, f0 = run('m3', 30, 3, [], fire(12)), f1 = run('m3', 30, 3, use(0, 'shield', 0, 30), fire(12)), f2 = run('m3', 30, 3.4, use(0, 'shield', 0, 30), fire(25)); say(f0.dmg > 0.2 && f1.dmg === 0 && !f1.sent.length && f2.sent.length === 1 && f2.dmg < 0.2, `Schild gegen Kugeln: zwölf Treffer ${f0.dmg.toFixed(2)} ohne, ${f1.dmg} mit; bei 25 bricht es, Rest ${f2.dmg.toFixed(2)}`);
const fix = run('m3', 30, 2, [{ e: 0, k: 'gift', slot: 0, w: 'fix', by: 'Anna', at: 1.2 }, { e: 1, k: 'use', slot: 0, w: 'fix', by: 'Anna', at: 1.3, end: 1.3 }], at(1)); say(fix.dmg === 0, 'Reparatur: Schaden danach ' + fix.dmg);
const src = readFileSync(new URL('../race/js/pipes.js', import.meta.url), 'utf8'), has = new Set([...src.matchAll(/(\w+): \{ at:/g)].map((m) => m[1])), no = Object.keys(SPECS).filter((id) => !has.has(id)); say(!no.length, 'Auspuff für die Flammen: ' + (no.length ? 'fehlt bei ' + no.join(', ') : `alle ${Object.keys(SPECS).length} Autos`));
console.log(bad ? bad + ' Fehler' : 'alles in Ordnung'); process.exit(bad ? 1 : 0);
