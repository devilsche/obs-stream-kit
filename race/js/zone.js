/* Race – Redzone, Kisten und Powerups (auf jeder Strecke, aber nur in der PUBG-Klasse: ZONED). Ohne DOM und three.js, läuft auch im Worker und in Node.
 *
 * Alles, was passiert, steht als Ereignis in einem Protokoll, Zeiten in Rennsekunden. Im Mehrspieler schreibt es der Server (race_srv/zone.py, gleiche
 * Regeln, Zahlen aus RULES über race/net.json), allein der Schiedsrichter hier. Wer später dazukommt, spielt das Protokoll von vorn ab.
 *   { e, k: 'red', n, s, len, at, end, hits: [[s, q, r, at], …], gone }   Bombardement ohne Ansage, knapp vor einem Auto; danach bleiben die Krater; nie über die halbe Fahrbahn hinaus
 *   { e, k: 'drop', n, s, q, at, gone }           Kiste landet um at und bleibt als Hindernis liegen; gone = Nummern, die dafür verschwinden (alte Krater, geplünderte Kisten)
 *   { e, k: 'loot', n, slot, w, dur, gain, at }   im Vorbeifahren geplündert; w = power | speed | oil | fix
 *   { e, k: 'use', slot, w, dur, gain, at }       eingesetzt
 *   { e, k: 'oil', slot, s, q, at, end }          Ölspur
 *   createZone({ W, T, log, solo, laps, random, tell(ev, alt) }) → { on(ev), step(clock, cars), use(slot), item(slot), perk(slot), clear(), crates, reds, oils }
 *   W.haz (physics.js) = Hindernisse, an denen Physik und KI sich orientieren */
export const ZONED = 'pubg';   // Klasse, in der das gespielt wird; race_srv/room.py bekommt sie über race/net.json
export const RULES = {
  cls: ZONED,
  red: { first: [0.05, 0.3], every: [0.4, 0.7], keep: 6, lead: 3.2, warn: 2.4, close: [0.4, 1.1], old: 45, len: 115 },   // first, every = Anteil einer Runde des Führenden; bis zum Ende; lead = s vor dem Auto; warn = früheste Bombe nach dem Ereignis; close = s, die sie vor dem Auto einschlägt; old = so lange bleiben Krater mindestens
  drop: { first: [6, 22], every: [22, 40], keep: 18, fall: 14, pace: 36, near: 85, side: [2.4, 4.7] },             // fall = s von der Ansage bis zum Aufsetzen; der Ort ist Zufall, irgendwo auf der Runde
  half: 0.85, reach: 1.05, slow: 6, oil: 30, slick: 1.9,                                                        // halbe Kiste; Abstand beim Vorbeifahren (m), Mindesttempo (m/s); Ölspur: Dauer, Halbmesser
  power: [0.25, 0.5], speed: [0.05, 0.1], dur: [8, 15]                                                          // vom Zweiten bis zum Letzten
};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = ([a, b], f) => a + (b - a) * f, r1 = (x, n = 2) => +x.toFixed(n), HALF = 6.5;
const ahead = (T, a, b) => { let d = b - a; if (d > T.length / 2) d -= T.length; if (d < -T.length / 2) d += T.length; return d; };

/* Mögliche Orte in Metern ab Start: Redzone nur auf fast geraden Stücken, Kisten auch in sanften Bögen; nie an Start, Kuppen, auf Brücken, im Tunnel oder (Kisten) unter einem Bogen */
export function spots(T) {
  const no = T.def.calm || [], ok = (s, a, b, k) => { if (s + a < 150 || s + b > T.length - 110) return false; for (let d = a; d <= b; d += T.ds) { const i = Math.round((s + d) / T.ds) % T.N; if (Math.abs(T.K[i]) > k || T.under(i)) return false; } return no.every(([x, y]) => s + b < x || s + a > y); }, out = { red: [], crate: [] };
  for (let s = 0; s < T.length; s += 10) { if (ok(s, -40, RULES.red.len, 0.0065)) out.red.push(s); if (ok(s, -45, 30, 0.0105) && !(T.def.over || []).some((x) => Math.abs(s - x) < 16)) out.crate.push(s); } return out;
}

/* Schiedsrichter: wann und wo etwas passiert, wer was bekommt. cars = [{ slot, prog, s, q, v, done, ai, hurt }] – gleiche Logik wie race_srv/zone.py */
export function createReferee({ T, laps, random = Math.random }) {
  const L = T.length, at = spots(T), R = RULES.red, D = RULES.drop, reds = [], drops = [], item = new Map(), plan = new Map(), pick = (r) => mix(r, random()); let red = L * pick(R.first), drop = pick(D.first), n = 0;
  function bombs(s, t, d, v) {   // d = Meter vom Auto bis s, v = sein Tempo
    const hits = [], two = random() < 0.4; let side = random() < 0.5 ? -1 : 1, x = s; for (let g = 0; g < (two ? 2 : 1); g++) { for (let k = 0; k < (two ? 3 : 4); k++) { const r = pick([1.6, 2.3]); hits.push([r1(x), r1(side * (k % 2 ? 6.1 - r * 0.7 : 0.9 + r)), r1(r)]); x += pick([9, 14]); } side = -side; x = s + 78; }
    return hits.map((h) => [...h, r1(t + Math.max(R.warn + random() * 0.4, (d + h[0] - s) / v - pick(R.close)))]);
  }
  const take = (l, f) => { const g = l.filter(f); for (const x of g) l.splice(l.indexOf(x), 1); return g.map((x) => x.n); };
  function tick(t, cars) {
    const out = [], run = cars.filter((c) => !c.done).sort((a, b) => b.prog - a.prog), lead = run[0]; if (!lead) return out;
    if (lead.prog > red) {   // knapp vor irgendein Auto; alte Krater und geplünderte Kisten dort räumt es weg, volle Kisten und frische Krater nicht
      const c = run[Math.floor(random() * run.length)], v = Math.max(20, c.v), go = v * R.lead, near = (s, x, a, b) => { const d = ahead(T, s, x.s); return d > a && d < b; };
      const [s, d] = at.red.map((s) => [s, ((s - c.s - go) % L + L) % L]).filter(([s, d]) => d < 220 && c.prog + go + d + R.len < laps * L && !drops.some((x) => !x.open && near(s, x, -40, R.len + 40)) && !reds.some((x) => t < x.end + R.old && near(s, x, -R.len - 40, R.len + 40))).sort((a, b) => a[1] - b[1])[0] || [];
      if (s === undefined) red = lead.prog + 60; else { const hits = bombs(s, t, go + d, v), gone = [...take(drops, (x) => near(s, x, -40, R.len + 40)), ...take(reds, (x) => near(s, x, -R.len - 40, R.len + 40))]; if (reds.length >= R.keep) gone.push(reds.shift().n); const e = { k: 'red', n: n++, s, len: R.len, at: r1(t), end: Math.max(...hits.map((h) => h[3])), hits, gone }; reds.push(e); out.push(e); red = lead.prog + L * pick(R.every); }
    }
    if (t >= drop) {
      drop = t + 5; const who = [run[Math.min(run.length - 1, Math.floor(run.length / 2 + random() * run.length / 2))]]; if (run.length > 4) who.push(run[Math.floor(random() * run.length)]);   // eher für die hintere Hälfte
      for (const c of who) {
        const go = D.fall * D.pace + 30, from = c.s + go, close = (s, x) => Math.abs(ahead(T, s, x.s)) < D.near, find = (block) => { const l = at.crate.map((s) => [s, ((s - from) % L + L) % L]).filter(([s, d]) => c.prog + go + d + 40 < laps * L && !drops.some((x) => block(x) && close(s, x)) && !reds.some((x) => { const a = ahead(T, x.s, s); return a > -45 && a < R.len + 45; })); return l.length ? r1(l[Math.floor(random() * l.length)][0] + 10 * random() - 5) : undefined; };   // die möglichen Orte liegen 10 m auseinander, dazwischen ist auch alles frei
        const s = find(() => true) ?? find((x) => !x.open); if (s === undefined) continue;   // kein freier Platz: dann dort, wo schon eine geplünderte steht
        const gone = take(drops, (x) => close(s, x)); if (drops.length >= D.keep) { const o = drops.find((x) => x.open) || drops[0]; gone.push(...take(drops, (x) => x === o)); }
        const e = { k: 'drop', n: n++, s, q: r1((random() < 0.5 ? -1 : 1) * pick(D.side)), at: r1(t + D.fall), gone };
        drops.push(e); out.push(e); drop = t + pick(D.every);
      }
    }
    for (const [slot, when] of plan) if (t >= when) { plan.delete(slot); const c = cars.find((x) => x.slot === slot); if (c && c.ai) out.push(...use(t, c)); } return out;
  }
  // Ein Auto ist von s0 nach c.s gefahren: im richtigen Abstand an einer Kiste vorbei?
  function pass(t, c, s0, half, cars) {
    if (c.done || c.v < RULES.slow) return []; const out = [];
    for (const d of drops) { if (d.open || t < d.at) continue; const a = ahead(T, d.s, s0), b = ahead(T, d.s, c.s); if (!(a < 0 && b >= 0 && b - a < 20)) continue; const gap = Math.abs(c.q - d.q) - RULES.half - half; if (gap < -0.15 || gap > RULES.reach) continue;
      d.open = true; const run = cars.filter((x) => x !== c && (x.done || x.prog > c.prog)).length, f = cars.length > 1 ? run / (cars.length - 1) : 0.5, g = cars.length > 2 ? clamp((run - 1) / (cars.length - 2), 0, 1) : f; let w = f > 0 ? (random() < 0.5 ? 'power' : 'speed') : c.hurt && random() < 0.5 ? 'fix' : 'oil';
      const e = { k: 'loot', n: d.n, slot: c.slot, w, dur: w === 'oil' || w === 'fix' ? 0 : r1(mix(RULES.dur, g), 1), gain: w === 'oil' || w === 'fix' ? 0 : r1(mix(RULES[w], g), 3), at: r1(t) }; item.set(c.slot, e); if (c.ai) plan.set(c.slot, t + 1.5 + random() * 4); out.push(e); } return out;
  }
  function use(t, c) {
    const i = item.get(c.slot); if (!i || c.done) return []; item.delete(c.slot); plan.delete(c.slot); const out = [{ k: 'use', slot: c.slot, w: i.w, dur: i.dur, gain: i.gain, at: r1(t) }];
    if (i.w === 'oil') out.push({ k: 'oil', slot: c.slot, s: r1(((c.s - 5.5) % L + L) % L), q: r1(clamp(c.q, -5.4, 5.4)), at: r1(t), end: r1(t + RULES.oil) }); return out;
  }
  return { tick, pass, use };
}

export function createZone({ W, T, log = [], solo = false, laps = 3, random, tell = () => {} }) {
  const crates = new Map(), reds = [], oils = [], items = new Map(), late = [], perks = new Map(), ref = solo ? createReferee({ T, laps, random }) : null, L = {}; let last = -1, clock = -9, seq = 0, cars = []; W.haz.length = 0;
  const spot = (s, q) => { const i = Math.floor(s / T.ds) % T.N, f = s / T.ds - Math.floor(s / T.ds), j = (i + 1) % T.N, m = (A) => A[i] + (A[j] - A[i]) * f, x = m(T.X) - T.TZ[i] * q, z = m(T.Z) + T.TX[i] * q; T.locate(x, z, i, L); return { s, q, i, x, y: L.y, z }; };
  function on(ev) {
    if (ev.e !== undefined) { if (ev.e <= last) return; last = ev.e; }
    if (ev.gone && ev.gone.length) late.push([ev.k === 'red' ? Math.min(...ev.hits.map((h) => h[3])) : ev.at, ev.gone]);
    if (ev.k === 'red') { const o = { ...ev, hits: ev.hits.map(([s, q, r, at]) => { const h = { ...spot(s, q), r, at, k: 'hole', w: r * 1.1, on: false, seen: false }; W.haz.push(h); return h; }) }; reds.push(o); }
    else if (ev.k === 'drop') { const c = { ...ev, ...spot(ev.s, ev.q), k: 'crate', w: RULES.half, r: 1.2, on: false, open: false, body: null }; crates.set(ev.n, c); W.haz.push(c); }
    else if (ev.k === 'loot') { const c = crates.get(ev.n); if (c) { c.open = true; c.by = ev.slot; c.openAt = ev.at; } items.set(ev.slot, ev); }
    else if (ev.k === 'use') { items.delete(ev.slot); if (ev.dur) perks.set(ev.slot, { ...ev, end: ev.at + ev.dur }); const c = cars.find((x) => x.slot === ev.slot); if (c) { c.perked = true; if (ev.w === 'fix' && !c.dmg.wreck) { c.repair(); if (c.model) c.model.heal(); } } }
    else if (ev.k === 'oil') { const o = { ...ev, ...spot(ev.s, ev.q), k: 'oil', r: RULES.slick, w: RULES.slick, on: true }; oils.push(o); W.haz.push(o); }
    tell(ev, clock > (ev.at ?? 0) + 2);
  }
  // Druckwelle auf die eigenen Autos: hebt, schiebt weg, verbeult, macht aber nie den Garaus
  function blast(h) {
    for (const c of cars) { if (c.remote || c.dmg.wreck) continue; const dx = c.cur.x - h.x, dz = c.cur.z - h.z, d = Math.hypot(dx, dz), f = 1 - (d - 1.5) / 6.5; if (f <= 0) continue; const k = Math.min(1, f), l = d || 1; W.push(c, dx / l * 4.5 * k, 3.8 * k, dz / l * 4.5 * k, (random || Math.random)() < 0.5 ? -0.45 * k : 0.45 * k);
      if (c.dmg.total < 0.85) W.hurt(c, { x: c.cur.x - dx / l * 1.2, y: c.cur.y + 0.4, z: c.cur.z - dz / l * 1.2, nx: dx / l, ny: 0, nz: dz / l }, 1, 3 + 6 * k); }
  }
  const view = (c) => ({ slot: c.slot, prog: c.prog, s: c.loc.s, q: c.loc.q, v: c.fwd, done: !!c.done, ai: !c.mine, hurt: c.dmg.total > 0.05 }), half = (c) => c.dims.wheels.FL.x + c.dims.wheels.FL.w / 2;
  function put(l) { for (const e of l) on({ e: seq++, ...e }); }
  const lose = (h) => { if (h.body) h.body(); W.haz.splice(W.haz.indexOf(h), 1); };
  function step(t, list) {
    cars = list; clock = t; if (ref && t > 0) { const v = cars.map(view); put(ref.tick(t, v)); cars.forEach((c, k) => { const s0 = c.zs; c.zs = c.loc.s; if (s0 !== undefined && !c.held) put(ref.pass(t, v[k], s0, half(c), v)); }); }
    for (const c of crates.values()) if (!c.on && t >= c.at && cars.every((o) => Math.hypot(o.cur.x - c.x, o.cur.z - c.z) > 4.6)) { c.on = true; c.body = W.crate(c); }
    for (let k = late.length - 1; k >= 0; k--) if (t >= late[k][0]) for (const n of late.splice(k, 1)[0][1]) { const c = crates.get(n), r = reds.findIndex((x) => x.n === n); if (c) { lose(c); crates.delete(n); } else if (r >= 0) reds.splice(r, 1)[0].hits.forEach(lose); }
    for (const r of reds) for (const h of r.hits) if (!h.seen) h.seen = t > h.at - 1.5;   // erst dann ist die Bombe zu sehen, auch für die KI
    for (const r of reds) for (const h of r.hits) if (!h.on && t >= h.at) { h.on = true; h.body = W.hole(h); if (t < h.at + 0.4) { blast(h); tell({ k: 'boom', x: h.x, y: h.y, z: h.z, r: h.r }, false); } }
    for (let k = oils.length - 1; k >= 0; k--) if (t > oils[k].end) { W.haz.splice(W.haz.indexOf(oils[k]), 1); oils.splice(k, 1); }
    for (const c of cars) { const p = perks.get(c.slot), a = p && t < p.end && !c.done; c.boost = a && p.w === 'power' ? p.gain : 0; c.fleet = a && p.w === 'speed' ? p.gain : 0; if (p && !a) perks.delete(c.slot); }
  }
  function clear() { for (const c of [...crates.values(), ...reds.flatMap((r) => r.hits)]) if (c.body) c.body(); W.haz.length = 0; for (const c of cars) c.boost = c.fleet = 0; crates.clear(); reds.length = oils.length = late.length = 0; }
  for (const e of log) on(e);
  return { on, step, clear, crates, reds, oils, item: (slot) => items.get(slot) || null, perk: (slot) => perks.get(slot) || null, use: (slot) => { const c = cars.find((x) => x.slot === slot); if (ref && c && !c.dmg.wreck) put(ref.use(clock, view(c))); }, get clock() { return clock; } };
}
