/* Race – Reserve für die Übertragung: rechnet KI-Autos, wenn kein Spiel im Raum offen ist (race_srv/room.py helpers). Ohne DOM und three.js.
 * Läuft als eigener Worker mit eigener Verbindung: weder das 3D-Bild noch eine gedrosselte OBS-Quelle hält ihn an.
 *   Seite → Worker   { url, ticket }      Seite ← Worker   { t: 'lost' } Verbindung endgültig weg · { t: 'error', msg }
 *   carrier({ J, T, url, ticket, dims, onLost, WebSocket }) → { close(), state }      auch in Node (Prüfläufe)
 * Was hier gerechnet wird, bestimmt allein der Server: nur Autos, deren owner die eigene ID ist, werden gesendet, alle anderen laufen mit. */
import { build, known as isTrack } from './track.js';
import { createWorld } from './physics.js';
import { createDriver, createForm } from './ai.js';
import { createZone, ZONED } from './zone.js';
import { createArms } from './guns.js';
import { createGifts } from './gifts.js';
import { createSync } from './netphys.js';
import { connect } from './net.js';
import { SPECS } from './specs.js';
import { tyred } from './tyres.js';
const DT = 1 / 120, STEP = 8, AFTER = 8000, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function carrier({ J, T, url, ticket, dims, onLost, WebSocket }) {
  const worlds = new Map(); let me = null, S = null, W = null, cars = [], race = null, start = null, last = performance.now(), over = null, busy = 0, dents = [], form = null, done = '', zone = null, arms = null, gifts = null; const seen = new Map();
  const net = connect({ url, ticket, WebSocket, hello: { drive: true }, onText: text, onStates: (ts, l) => { if (S) S.push(ts, l); else if (race) for (const r of l) seen.set(r.slot, [ts, r]); }, onLink: (s) => { if (s === 'lost') { close(); if (onLost) onLost(); } } });

  function end() { clearTimeout(over); over = null; if (zone) zone.clear(); if (arms) arms.clear(); if (gifts) gifts.clear(); zone = arms = gifts = null; if (S) S.detach(); S = null; for (const c of cars) c.remove(); cars = []; form = null; race = null; start = null; dents = []; seen.clear(); }
  async function begin(r) {
    end(); race = r; r.armLog ||= []; start = r.start_at; const n = ++busy, size = {}; for (const id of new Set(r.cars.map((c) => c.car))) size[id] = await dims(id); if (n !== busy) return;
    if (r.track && r.track !== T.id) { if (!isTrack(r.track)) throw new Error('unknown track ' + r.track); T = build(r.track); } if (!worlds.has(T.id)) worlds.set(T.id, createWorld(J, T)); W = worlds.get(T.id); W.damage = r.damage; W.hits.length = W.dents.length = 0; W.resetProps(() => {}); const len = Math.max(...r.cars.map((c) => size[c.car].box.z1 - size[c.car].box.z0)), gap = len > 8.5 ? 10 * Math.ceil((len + 2) / 10) : 10;   // Startplätze wie race.js begin()
    cars = r.cars.map((c) => { const d = size[c.car], k = W.add(tyred(SPECS[c.car], c.tyre), d, { i: Math.floor(T.N - (6.5 + c.slot * gap + d.box.z1) / T.ds), q: c.slot % 2 ? 2.6 : -2.6 }); Object.assign(k, { prog: k.loc.s - T.length, lastS: k.loc.s, human: !/^ai-/.test(c.uid) && (start === null || net.now() < start), slot: c.slot, level: c.skill ?? 0.6, wait: 0, wreckT: 0, moved: 0, off: start === null || net.now() < start }); k.held = k.off; k.ai = createDriver(T, k, c.skill ?? 0.6, c.slot + 1); k.remote = true; return k; }); if (race.zone && race.cls === ZONED) zone = createZone({ W, T, log: race.zone, laps: race.laps });
    if (r.gifts) gifts = createGifts({ log: r.gifts, send: net.send });
    if (r.arms) arms = createArms({ T, W, net: { start: r.arms, log: r.armLog, send: net.send, cars } });
    S = createSync({ W, T, now: net.now, states: net.states, send: net.send }); S.attach(cars); for (const [ts, q] of seen.values()) S.push(ts, [q]); seen.clear(); for (const d of dents) S.dent({ ...d, old: true }); S.owners(race.own, me); form = createForm(T, cars); for (const f of race.form || []) known(f); last = performance.now(); net.send({ t: 'loaded', race_id: r.race_id });
  }
  const known = ([slot, id, t]) => { const c = cars.find((x) => x.slot === slot); if (c && form) form.know(c, t, SPECS[id]); };
  function text(m) {
    if (m.t === 'welcome') { me = m.id; if (!me) close(); }   // älterer Dienst ohne Reserve
   
    else if (m.t === 'race') { if (m.race_id === done) return; if (race && race.race_id === m.race_id) { m.armLog = race.armLog; race = m; start = m.start_at; if (S) { S.owners(m.own, me); net.send({ t: 'loaded', race_id: m.race_id }); } if (m.arms) { const s = { k: 'sync', ...m.arms }; race.armLog.push(s); if (arms) arms.on(s); } } else begin(m).catch((e) => { console.error('Reserve:', e); end(); }); }
    else if (m.t === 'form') { if (race) { race.form = m.list; m.list.forEach(known); } } else if (m.t === 'lap') { const c = m.man && cars.find((x) => x.slot === m.slot); if (c && form) form.lap(c, m.time, m.lap); }
    else if (m.t === 'zone') { if (race?.zone) race.zone.push(m.ev); if (zone) zone.on(m.ev); }
    else if (m.t === 'gift') { if (race?.gifts) race.gifts.push(m.ev); if (gifts) gifts.on(m.ev); }
    else if (m.t === 'arm') { if (race?.arms) race.armLog.push(m); if (arms) arms.on(m); }
    else if (m.t === 'go') start = m.start_at; else if (m.t === 'own') { if (race) race.own = m.list; if (S) S.owners(m.list, me); if (form) form.set(); } else if (m.t === 'bump') { if (S) S.bump(m); } else if (m.t === 'dent') { if (S) S.dent(m); else if (race) dents.push(m); }
    else if (m.t === 'lobby' && m.phase === 'lobby') { busy++; end(); } else if (m.t === 'results' && race) { done = m.race_id; over = setTimeout(() => { busy++; end(); }, AFTER); } else if (m.t === 'closed') close();
  }
  // Bergung wie race.js revive(): heil zurück auf die Bahn, wo gerade niemand kommt
  function revive(c) {
    const free = (x) => cars.every((o) => { if (o === c) return true; let d = c.loc.s - o.loc.s; if (d > T.length / 2) d -= T.length; if (d < -T.length / 2) d += T.length; return d < -8 || d > 40 || Math.abs(o.loc.q - x) > 2.6; });
    let q = clamp(c.loc.q, -3, 3); if (!free(q)) q = [-4, 4, 0].find(free) ?? q; c.repair(); c.place(c.loc.i, q); c.wreckT = 0; c.held = true; c.wait = 0.8;
  }
  function tick(dt) {
    const run = start !== null && S.time >= start; if (run) for (const c of cars) if (c.off) { c.off = false; c.held = false; }
    W.step(dt, (d) => { if (zone && start !== null) zone.step(S.time - start, cars); if (gifts && start !== null) gifts.step(S.time - start, cars, zone); if (arms && start !== null) arms.step(d, S.time - start, cars); for (const c of cars) { const g = c.loc.s - c.lastS; c.prog += g - T.length * Math.round(g / T.length); c.lastS = c.loc.s; } for (const c of cars) { if (c.remote) continue; c.ai(d, cars); if (c.wait > 0 && (c.wait -= d) <= 0 && run) c.held = false; if (c.dmg.wreck && (c.wreckT += d) > (arms ? 3.5 : 5)) revive(c); } }); W.hits.length = W.dents.length = 0; W.eachProp(() => {});
  }
  const timer = setInterval(() => { const n = performance.now(), dt = (n - last) / 1000; if (dt < DT) return; last = n; if (S) tick(Math.min(dt, 0.1)); }, STEP);
  function close() { clearInterval(timer); busy++; net.close(); end(); }
  return { close, get cars() { return cars; }, get arms() { return arms; }, get state() { return { me, race: race && race.race_id, mine: cars.filter((c) => !c.remote).length, all: cars.length, stats: S && S.stats }; } };
}

/* Maße eines Autos: stehen im JSON-Teil am Anfang der Modelldatei (scene.extras), die Bilder und Netze dahinter braucht hier niemand */
const known = new Map();
async function dims(id) {
  if (known.has(id)) return known.get(id); const stop = new AbortController(), r = await fetch(new URL(`../models/${id}.glb`, import.meta.url), { signal: stop.signal }); if (!r.ok) throw new Error('model ' + id); const rd = r.body.getReader(); let buf = new Uint8Array(0), need = 20;
  while (buf.length < need) { const { value, done } = await rd.read(); if (done) throw new Error('model ' + id); const b = new Uint8Array(buf.length + value.length); b.set(buf); b.set(value, buf.length); buf = b; if (buf.length >= 20) need = 20 + new DataView(buf.buffer).getUint32(12, true); }
  stop.abort(); const j = JSON.parse(new TextDecoder().decode(buf.subarray(20, need))), x = j.scenes[j.scene || 0].extras; known.set(id, x); return x;
}
if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) {
  let c = null; const jolt = import('../vendor/jolt-physics.wasm.js').then((m) => m.default({ locateFile: (f) => new URL('../vendor/' + f, import.meta.url).href })), T = build();
  onmessage = async ({ data }) => { if (data.ask) { postMessage({ t: 'state', ...(c ? c.state : {}) }); return; } try { const J = await jolt; if (c) c.close(); c = carrier({ J, T, url: data.url, ticket: data.ticket, dims, onLost: () => postMessage({ t: 'lost' }) }); } catch (e) { postMessage({ t: 'error', msg: String(e && e.message || e) }); } };
}
