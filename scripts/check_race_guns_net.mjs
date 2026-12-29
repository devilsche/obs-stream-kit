/* Prüft die Waffen im Mehrspieler: node scripts/check_race_guns_net.mjs [Sekunden] [Klasse]
 * Startet den Testserver (race_dev.py) auf einem eigenen Port; zwei Rechner mit je eigener Physik fahren ein KI-Feld gegen den echten Dienst (Ablauf wie in
 * race/js/carrier.js). Am Ende müssen beide dasselbe sehen: Vorrat, Minen, Schaden, Abschüsse. */
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { build } from '../race/js/track.js';
import { carrier } from '../race/js/carrier.js';
const SEC = +process.argv[2] || 45, CLS = process.argv[3] || 'nice', PORT = 8137, B = `http://127.0.0.1:${PORT}`, lib = new URL('../race/vendor/', import.meta.url), wait = (ms) => new Promise((f) => setTimeout(f, ms));
const J0 = (await import(new URL('jolt-physics.wasm.js', lib))).default, wasmBinary = readFileSync(new URL('jolt-physics.wasm.wasm', lib)); let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log((c ? 'ok     ' : 'FEHLER ') + t); };
const dims = async (id) => { const b = readFileSync(new URL(`../data/race/${id}.glb`, import.meta.url)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))).scenes[0].extras; };
const srv = spawn('python3', [new URL('race_dev.py', import.meta.url).pathname, String(PORT)], { stdio: 'ignore' }), end = (n) => { srv.kill(); process.exit(n); }; process.on('SIGTERM', () => end(1));
for (let n = 0; n < 60; n++) { try { if ((await fetch(B + '/net/ticket?id=probe&name=x')).ok) break; } catch { /* startet noch */ } await wait(300); }

async function peer(id) {
  const t = await (await fetch(`${B}/net/ticket?id=${id}&name=${id}`)).json(), P = { id, sent: {}, got: {}, kills: [] };
  class WS extends WebSocket { constructor(u) { super(u); P.ws = this; this.addEventListener('message', (e) => { if (typeof e.data !== 'string') return; const m = JSON.parse(e.data); if (m.t === 'arm') { P.got[m.k] = (P.got[m.k] || 0) + 1; if (m.k === 'kill') P.kills.push([m.slot, m.by]); } if (m.t === 'denied') console.log('abgelehnt:', m.msg); if (m.t === 'race') P.race = m; }); } send(x) { if (typeof x === 'string') { const m = JSON.parse(x); if (m.t === 'arm') P.sent[m.k] = (P.sent[m.k] || 0) + 1; } super.send(x); } }
  P.say = (o) => P.ws.send(JSON.stringify(o)); P.c = carrier({ J: await J0({ wasmBinary }), T: build('forest'), url: B.replace('http', 'ws') + t.ws, ticket: t.ticket, dims, WebSocket: WS, onLost: () => ok(false, id + ' getrennt') }); for (let n = 0; n < 50 && P.ws.readyState !== 1; n++) await wait(50); return P;
}
const a = await peer('annaaaaaaa'), b = await peer('bennnnnnnn'); await wait(500);
a.say({ t: 'set', cls: CLS, track: 'forest', laps: 3, fill: 6, level: 0.8, weapons: true }); await wait(400); for (const p of [a, b]) p.say({ t: 'join', color: 0, who: 'man', outfit: 'none' }); await wait(400); for (const p of [a, b]) p.say({ t: 'ready', on: true }); await wait(400); a.say({ t: 'start', force: true });
for (let n = 0; n < 300 && !(a.c.arms && b.c.arms && a.c.arms.clock > 0 && b.c.arms.clock > 0); n++) await wait(100); ok(a.c.arms && b.c.arms, `Rennen läuft, Klasse ${a.race?.cls}, ${a.c.state.mine} + ${b.c.state.mine} Autos gerechnet`); if (!a.c.arms) end(1);
let far = 0, seen = 0, hurt = 0; for (let n = 0; n < SEC * 5; n++) { await wait(200); for (const x of a.c.cars) { const y = b.c.cars.find((o) => o.slot === x.slot), d = Math.abs(x.dmg.total - y.dmg.total); seen++; hurt = Math.max(hurt, x.dmg.total); if (d > 0.12) far++; } }
const same = (f) => JSON.stringify(f(a)) === JSON.stringify(f(b)), bag = (p) => p.c.cars.map((c) => [c.slot, p.c.arms.arm(c).item?.w || null, p.c.arms.arm(c).item?.n || 0]).sort((x, y) => x[0] - y[0]), ids = (l) => l.map((h) => h.n).sort((x, y) => x - y); let tries = 0; while (tries++ < 30 && !(same(bag) && same((p) => ids(p.c.arms.mines)))) await wait(100);   // gerade unterwegs befindliche Meldungen abwarten
console.log('Anna sendet', JSON.stringify(a.sent), 'bekommt', JSON.stringify(a.got)); console.log('Ben sendet', JSON.stringify(b.sent), 'bekommt', JSON.stringify(b.got));
ok(a.got.gun > 5 && b.got.gun > 5, 'beide sehen fremdes Feuer'); ok(a.got.take > 3 && a.got.take === b.got.take, `Abholpunkte: ${a.got.take} vergeben, auf beiden gleich`); ok(same(bag), 'Vorrat gleich: ' + JSON.stringify(bag(a))); ok(same((p) => ids(p.c.arms.mines)), `Minen gleich: ${a.c.arms.mines.length}`);
ok(hurt > 0.2 && far / seen < 0.05, `Schaden: höchstens ${Math.round(hurt * 100)} %, Unterschied über 12 % in ${(100 * far / seen).toFixed(1)} % der Zeit`); ok(same((p) => p.kills) && same((p) => p.c.cars.map((c) => p.c.arms.arm(c).kills)), `Abschüsse gleich: ${JSON.stringify(a.kills)}`);
a.c.close(); b.c.close(); console.log(bad ? bad + ' Fehler' : 'alles in Ordnung'); end(bad ? 1 : 0);
