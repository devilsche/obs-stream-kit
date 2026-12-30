/* Race – Fahrmodus „Have a nice day“: Maschinengewehr auf der Haube, dazu Waffen und Reparatur von der Strecke. Nur Regeln, ohne DOM und three.js,
 * läuft auch in Node (scripts/check_race_guns.mjs); Bild: guns-view.js. Allein gegen die KI und im Mehrspieler.
 *   createArms({ T, W, random, tell(ev), net }) → { step(dt, clock, cars), use(c), arm(c), target(c), on(ev), clear(), pickups, rockets, mines, oils }
 * Mehrspieler: net = { send(msg), start, log, cars }, start = Stand vom Server (race_srv/arms.py), log = Ereignisse seither. Der Rechner des Schützen entscheidet, ob er
 * trifft, der des Getroffenen rechnet den Schaden; Abholpunkte, Vorrat, Minen und Abschüsse führt der Server. Hin und zurück: { t: 'arm', k, … }
 *   'gun' g: [[slot, feuert, [[Ziel, Treffer], …]], …] · 'use' slot, w, id, … · 'boom' id, x, y, z · 'trip' id, slot; nur vom Server: 'take' slot, n, w, next, at · 'kill' slot, by
 *   c.input.fire hält das MG am Feuern; use(c) setzt die zweite Waffe ein. arm(c) = { heat, hot, item: { w, n } | null, kills, belt }
 *   tell: { k: 'shot', c, to, hit: Auto | null } · 'rocket' · 'boom' (x, y, z, by) · 'take' (c, w) · 'drop' (c, w) · 'kill' (c, by) */
import { spots } from './zone.js';
export const ARMS = {
  cls: 'nice', least: 0.45,                                                                               // Klasse, die von sich aus bewaffnet ist (abschaltbar); kleinster Schadensfaktor, sonst wären die Waffen wirkungslos
  gun: { every: 0.1, range: 95, hurt: 0.013, wide: 1.1, cone: 0.075, hot: 3.2, cool: 2.2 },            // s je Schuss, Reichweite, Schaden je Treffer, Zielhilfe (m + Anteil der Entfernung), s bis überhitzt, s zum Abkühlen
  belt: { every: 0.05, shots: 170 },                                                                        // Schnellfeuer: doppelte Folge ohne Überhitzen
  rocket: { n: 3, fast: 52, life: 3.2, turn: 1.5, reach: 5.5, blow: 13.5 },                               // Vorsprung auf das eigene Tempo (m/s), Lenkung zum Ziel (rad/s), Wirkkreis (m), Wucht (m/s, siehe W.hurt)
  mine: { n: 3, arm: 0.8, life: 75, near: 1.5, reach: 4.5, blow: 12.5 },
  oil: { n: 2, life: 30, r: 1.9 },
  fix: 0.6, gap: 330, back: 11, grab: 1.7, safe: 2.5                                                     // Reparatur (Anteil), m zwischen den Abholpunkten, s bis zum nächsten, Halbmesser, s Schutz nach der Bergung
};
export const NAMES = ['fix', 'rocket', 'belt', 'fix', 'mine', 'rocket', 'oil'], clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const place = (T, s, q, L = {}) => { const i = Math.floor(((s % T.length) + T.length) % T.length / T.ds) % T.N, x = T.X[i] - T.TZ[i] * q, z = T.Z[i] + T.TX[i] * q; T.locate(x, z, i, L); return { s: i * T.ds, q, i, x, y: L.y, z }; };
/* Abholpunkte einer Strecke, paarweise nebeneinander; für den Server steht die Liste in race/net.json */
export function places(T) { const l = []; let last = -1e9; for (const s of spots(T).crate) if (s - last >= ARMS.gap) { last = s; for (const q of [-2.7, 2.7]) l.push(place(T, s, q)); } return l; }

export function createArms({ T, W, random = Math.random, tell = () => {}, net = null }) {
  const G = ARMS.gun, state = new Map(), rockets = [], mines = [], oils = [], pickups = [], L = {}; let clock = 0, seq = 0, cars = net?.cars || [], due = 0; W.haz.length = 0;
  const own = (c) => !net || !c.remote, at = (slot) => cars.find((c) => c.slot === slot), send = (m) => { if (net) net.send({ t: 'arm', ...m }); }, name = () => (net ? Math.floor(random() * 2 ** 40) : seq++);
  const ahead = (a, b) => { let d = b - a; d -= T.length * Math.round(d / T.length); return d; }, tough = (c) => clamp(Math.sqrt(1300 / c.spec.mass), 0.4, 1.15), pick = () => NAMES[Math.floor(random() * NAMES.length)];
  const spot = (s, q) => place(T, s, q, L);
  for (const p of places(T)) pickups.push({ n: pickups.length, ...p, w: pick(), at: 0 });
  const arm = (c) => { let a = state.get(c); if (!a) state.set(c, a = { heat: 0, hot: false, next: 0, belt: 0, item: null, kills: 0, safe: 0, was: false, think: random(), burst: 0, by: null, plan: 0, far: 0, hits: new Map(), told: 0, aim: null }); return a; };

  // Freie Sicht: weder Leitplanke noch Kuppe dazwischen
  function clear2(a, b, i) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.floor(d / 10); L.i = i; for (let k = 1; k < n; k++) { const f = k / n; T.locate(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f, L.i, L); if (Math.abs(L.q) > T.rail(L.i, L.q < 0 ? -1 : 1) + 3 || L.y > a.y + (b.y - a.y) * f + 1.2) return false; } return true; }
  // Nächstes Auto im schmalen Kegel vor der Nase
  function target(c, range = G.range, loose = 1) {
    let best = null, bd = range; for (const o of cars) { if (o === c || o.dmg.wreck) continue; const dx = o.cur.x - c.cur.x, dz = o.cur.z - c.cur.z, f = dx * c.fx + dz * c.fz, r = Math.abs(dx * c.rx + dz * c.rz); if (f < 2 || f > bd || Math.abs(o.cur.y - c.cur.y) > 9 || r > (o.dims.box.x + G.wide + f * G.cone) * loose) continue; if (clear2(c.cur, o.cur, c.loc.i)) { best = o; bd = f; } } return best;
  }
  // Schaden durch Beschuss: gleichmäßig, ohne Delle und ohne Stoß
  function pierce(o, by, x, n = 1) { if (net && own(by)) { const h = arm(by).hits; h.set(o.slot, (h.get(o.slot) || 0) + n); } if (!own(o)) return; const a = arm(o); if (a.safe > 0 || o.dmg.wreck) return; a.by = by; W.harm(o, x, G.hurt * tough(o) * n); }
  function boom(x, y, z, by, B) {
    tell({ k: 'boom', x, y, z, by }); for (const c of cars) { if (c.dmg.wreck || !own(c)) continue; const a = arm(c), b = c.dims.box, dx = c.cur.x - x, dz = c.cur.z - z, d = Math.hypot(dx, dz), l = d || 1, f = clamp(1 - (d - b.z1 - 0.6) / B.reach, 0, 1); if (!f || a.safe > 0) continue; const k = f * Math.sqrt(tough(c)); a.by = by;
      W.push(c, dx / l * 3.5 * k, 3.2 * k, dz / l * 3.5 * k, (random() < 0.5 ? -0.8 : 0.8) * k); W.hurt(c, { x: c.cur.x - dx / l * Math.min(d, 1.4), y: c.cur.y + 0.4, z: c.cur.z - dz / l * Math.min(d, 1.4), nx: dx / l, ny: 0, nz: dz / l }, 1, B.blow * k); }
  }
  function shoot(dt, c, a) {
    if (!own(c)) {   // fremdes Auto: nur das Bild; ob es trifft, hat sein Rechner schon entschieden
      a.far -= dt; a.on = a.far > 0 && !c.dmg.wreck; if (!a.on) { a.next = 0; return; }
      for (a.next -= dt; a.next <= 0;) { a.next += a.belt > 0 ? ARMS.belt.every : G.every; if (a.belt) a.belt--; const o = a.aim && !a.aim.dmg.wreck ? a.aim : target(c), e = o && o === a.aim ? 0.35 : 1.4, w = () => (random() - 0.5) * 2 * e, f = G.range; tell({ k: 'shot', c, to: o ? { x: o.cur.x + w(), y: o.cur.y + 0.5 + w() * 0.4, z: o.cur.z + w() } : { x: c.cur.x + c.fx * f + w(), y: c.cur.y + 0.6 + c.fy * f, z: c.cur.z + c.fz * f + w() }, hit: o && o === a.aim ? o : null }); } return;
    }
    if (a.hot && a.heat <= 0) a.hot = false; const on = c.input.fire && !a.hot && !c.held && !c.dmg.wreck, fast = a.belt > 0; a.on = on;
    a.heat = clamp(a.heat + (on && !fast ? dt / G.hot : -dt / G.cool), 0, 1); if (a.heat >= 1) a.hot = true; if (!on) { a.next = Math.max(0, a.next - dt); return; }
    for (a.next -= dt; a.next <= 0;) {
      a.next += fast ? ARMS.belt.every : G.every; if (fast) a.belt--; const o = target(c), d = o ? Math.hypot(o.cur.x - c.cur.x, o.cur.z - c.cur.z) : 0, hit = o && random() < (c.mine ? 0.95 : 0.35 + 0.35 * (c.level ?? 0.6)) - 0.45 * d / G.range, far = o ? d : G.range, e = hit ? 0.35 : 1.4, w = () => (random() - 0.5) * 2 * e;
      const to = o ? { x: o.cur.x + w(), y: o.cur.y + 0.5 + w() * 0.4, z: o.cur.z + w() } : { x: c.cur.x + c.fx * far + w(), y: c.cur.y + 0.6 + c.fy * far + w() * 0.5, z: c.cur.z + c.fz * far + w() }; tell({ k: 'shot', c, to, hit: hit ? o : null }); if (hit) pierce(o, c, c.cur);
    }
  }
  function launch(c, m) { rockets.push({ n: m.id, by: c, to: at(m.to) || null, x: m.x, y: m.y, z: m.z, yaw: m.yaw, v: m.v, t: 0, i: c.loc.i }); tell({ k: 'rocket', c }); }
  function put(c, m) { const h = { ...spot(m.s, m.q), n: m.id, by: c, k: m.w, at: m.at }; if (m.w === 'oil') { Object.assign(h, { r: ARMS.oil.r, w: ARMS.oil.r, on: true, end: m.at + ARMS.oil.life }); oils.push(h); } else { Object.assign(h, { r: 0.6, w: 1, on: false, seen: random() < 0.55, end: m.at + ARMS.mine.life }); mines.push(h); } W.haz.push(h); }   // jede zweite Mine übersieht die KI
  function use(c) {
    const a = arm(c), i = a.item; if (!own(c) || !i || c.held || c.dmg.wreck || c.done) return false; if (--i.n <= 0) a.item = null; const b = c.dims.box, s = c.cur;
    if (i.w === 'rocket') { const o = target(c, 130, 1.6), z = b.z1 + 0.5, m = { slot: c.slot, w: i.w, id: name(), to: o ? o.slot : -1, x: s.x + c.fx * z, y: s.y + 0.8, z: s.z + c.fz * z, yaw: Math.atan2(c.fx, c.fz), v: Math.max(0, c.fwd) + ARMS.rocket.fast }; launch(c, m); if (o) rockets.at(-1).to = o; send({ k: 'use', ...m }); }
    else { const m = { slot: c.slot, w: i.w, id: name(), s: c.loc.s + b.z0 - (i.w === 'oil' ? 2.4 : 1), q: clamp(c.loc.q, -6, 6), at: clock }; put(c, m); tell({ k: 'drop', c, w: i.w }); send({ k: 'use', ...m }); }
    return true;
  }
  const lose = (l, h) => { l.splice(l.indexOf(h), 1); const k = W.haz.indexOf(h); if (k >= 0) W.haz.splice(k, 1); };
  function fly(dt) {
    const R = ARMS.rocket; for (const r of [...rockets]) {
      r.t += dt; const o = r.to; if (o && !o.dmg.wreck && cars.includes(o)) { let d = Math.atan2(o.cur.x - r.x, o.cur.z - r.z) - r.yaw; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); if (Math.abs(d) < 1.2) r.yaw += clamp(d, -R.turn * dt, R.turn * dt); }
      r.x += Math.sin(r.yaw) * r.v * dt; r.z += Math.cos(r.yaw) * r.v * dt; T.locate(r.x, r.z, r.i, L); r.i = L.i; r.y += clamp(L.y + 0.85 - r.y, -14 * dt, 14 * dt);
      if (!own(r.by)) { if (r.t > R.life + 0.6) rockets.splice(rockets.indexOf(r), 1); continue; }   // den Einschlag meldet der Rechner des Schützen
      let end = r.t > R.life || Math.abs(L.q) > T.rail(L.i, L.q < 0 ? -1 : 1) - 0.2; for (const c of cars) { if (c === r.by) continue; const dx = r.x - c.cur.x, dz = r.z - c.cur.z, b = c.dims.box, f = dx * c.fx + dz * c.fz; if (f > b.z0 - 0.7 && f < b.z1 + 0.7 && Math.abs(dx * c.rx + dz * c.rz) < b.x + 0.6 && Math.abs(r.y - c.cur.y) < 3.5) end = true; }
      if (end) { rockets.splice(rockets.indexOf(r), 1); boom(r.x, r.y, r.z, r.by, R); send({ k: 'boom', id: r.n, x: r.x, y: r.y, z: r.z }); }
    }
  }
  function lay() {
    for (const o of [...oils]) if (clock > o.end) lose(oils, o);
    for (const m of [...mines]) { if (clock > m.end) { lose(mines, m); continue; } if (clock < m.at + ARMS.mine.arm) continue; const who = cars.find((c) => { if (c.dmg.wreck || c.held || !own(c)) return false; const dx = m.x - c.cur.x, dz = m.z - c.cur.z, b = c.dims.box, f = dx * c.fx + dz * c.fz; return f > b.z0 - 0.3 && f < b.z1 + 0.5 && Math.abs(dx * c.rx + dz * c.rz) < b.x + ARMS.mine.near - 0.9; }); if (who) { lose(mines, m); boom(m.x, m.y + 0.3, m.z, m.by, ARMS.mine); send({ k: 'trip', id: m.n, slot: who.slot }); } }
  }
  function gain(c, w) {
    const a = arm(c); if (w === 'fix') { const total = c.dmg.total * (1 - ARMS.fix); c.repair(); c.safe = 0; c.dmg.total = total; if (c.model) c.model.heal(); } else if (w === 'belt') a.belt = ARMS.belt.shots; else a.item = { w, n: ARMS[w].n };
  }
  function take(c) {
    for (const p of pickups) { if (clock < p.at || Math.hypot(p.x - c.cur.x, p.z - c.cur.z) > ARMS.grab + c.dims.box.x || Math.abs(p.y - c.cur.y) > 4) continue; const w = p.w; p.at = clock + ARMS.back; p.w = pick(); gain(c, w); tell({ k: 'take', c, w }); }
  }
  /* KI: kurze Feuerstöße auf den Vordermann, Raketen auf freier Bahn, Minen und Öl für Verfolger; sonst steuert sie den nächsten nützlichen Abholpunkt an */
  function think(dt, c, a) {
    a.burst -= dt; c.input.fire = a.burst > 0 && !c.done; if ((a.think -= dt) > 0) return; a.think = 0.35 + random() * 0.3; const lv = c.level ?? 0.6, o = target(c, 40 + 35 * lv); if (o && a.burst < -1.4 + lv * 0.6 && random() < 0.6) a.burst = 0.5 + random() * 0.9;
    if (a.item && random() < 0.22) { const w = a.item.w, back = cars.some((x) => { const d = ahead(c.loc.s, x.loc.s); return x !== c && !x.dmg.wreck && d < -7 && d > -45; }); if (w === 'rocket' ? o && Math.hypot(o.cur.x - c.cur.x, o.cur.z - c.cur.z) > 12 : back) use(c); }
    c.lure = null; let bd = 110; for (const p of pickups) { const d = ahead(c.loc.s, p.s); if (d < 12 || d > bd || clock + d / Math.max(8, c.fwd) < p.at) continue; if (p.w === 'fix' ? c.dmg.total > 0.2 : p.w === 'belt' ? !a.belt : !a.item) { if (c.lure && Math.abs(p.q - c.loc.q) > Math.abs(c.lure.q - c.loc.q)) continue; bd = d + 5; c.lure = p; } }
  }
  // Meldung vom Server; old = beim Dazukommen nachgeholt: nur der Stand, kein Bild und kein Ton
  function on(m, old = false) {
    const c = at(m.slot); if (m.k === 'sync') { load(m); return; }
    if (m.k === 'gun') { if (!old) for (const [slot, fires, hits] of m.g) { const o = at(slot); if (!o || own(o)) continue; const a = arm(o); a.far = fires ? 1.3 : 0; a.aim = hits.length ? at(hits[0][0]) || null : null; for (const [to, n] of hits) { const x = at(to); if (x) pierce(x, o, o.cur, n); } } }
    else if (m.k === 'take') { const p = pickups[m.n]; p.at = m.at; p.w = m.next; if (!c) return; gain(c, m.w); if (!old) tell({ k: 'take', c, w: m.w }); }
    else if (m.k === 'use') { if (!c || own(c)) return; const a = arm(c); if (a.item && --a.item.n <= 0) a.item = null; if (m.w !== 'rocket') { put(c, m); if (!old) tell({ k: 'drop', c, w: m.w }); } else if (!old) launch(c, m); }
    else if (m.k === 'boom') { const r = rockets.find((x) => x.n === m.id), h = mines.find((x) => x.n === m.id); if (r) rockets.splice(rockets.indexOf(r), 1); if (h) lose(mines, h); if (!old) boom(m.x, m.y, m.z, at(m.by) || null, m.w === 'mine' ? ARMS.mine : ARMS.rocket); }
    else if (m.k === 'kill') { const by = at(m.by); if (by && by !== c) arm(by).kills++; if (c && !old) tell({ k: 'kill', c, by: by || null }); }
  }
  // Feuer und Treffer der eigenen Autos gebündelt melden
  function report(dt) {
    if ((due -= dt) > 0) return; due = 0.14; const g = []; for (const c of cars) { if (!own(c)) continue; const a = arm(c), h = [...a.hits]; a.hits.clear(); a.told -= 0.14; if (!h.length && !!a.on === !!a.was2 && !(a.on && a.told <= 0)) continue; a.was2 = !!a.on; a.told = 0.6; g.push([c.slot, a.on ? 1 : 0, h]); } if (g.length) send({ k: 'gun', g });
  }
  if (net) {
    load(net.start); for (const m of net.log || []) on(m, true);
  }
  // Stand vom Server übernehmen: beim Beginn und nach einer Unterbrechung der Leitung
  function load(s) {
    for (const c of cars) { const a = arm(c); a.item = null; a.belt = 0; } (s.pick || []).forEach(([w, t], n) => { if (pickups[n]) Object.assign(pickups[n], { w, at: t }); }); for (const [slot, w, n] of s.items || []) { const c = at(slot); if (c) arm(c).item = { w, n }; } for (const [slot, n] of s.belts || []) { const c = at(slot); if (c) arm(c).belt = n; }
    const l = s.laid || []; for (const h of [...mines, ...oils]) if (!l.some((m) => m.id === h.n)) lose(h.k === 'oil' ? oils : mines, h); for (const m of l) { const c = at(m.slot); if (c && ![...mines, ...oils].some((h) => h.n === m.id)) put(c, m); }
  }
  function step(dt, t, list) {
    clock = t; cars = list; if (t < 0) return; for (const c of cars) {
      const a = arm(c); if (c.dmg.wreck && !a.was) { if (!net) { if (a.by && a.by !== c) arm(a.by).kills++; tell({ k: 'kill', c, by: a.by }); } a.item = null; a.belt = 0; } if (!c.dmg.wreck && a.was) { a.safe = ARMS.safe; a.by = null; a.heat = 0; a.hot = false; } a.was = c.dmg.wreck; if (!c.held) a.safe = Math.max(0, a.safe - dt);
      if (own(c) && (!c.mine || c.done)) think(dt, c, a); shoot(dt, c, a); if (!net && !c.dmg.wreck && !c.done) take(c);
    }
    fly(dt); lay(); if (net) report(dt);
  }
  function clear() { W.haz.length = rockets.length = mines.length = oils.length = 0; for (const c of cars) c.lure = null; state.clear(); }
  return { step, use, on, arm, target, clear, pickups, rockets, mines, oils, get clock() { return clock; } };
}
