/* Race – Übertragung: Stand des Rennens aus dem, was der Dienst verschickt (Fahrzustände, Runden). Ohne DOM und three.js, läuft auch in Node.
 *   const M = createModel(T)        T = Strecke (track.js)
 *     M.begin(race)                 Nachricht „race“ des Dienstes; ein zweites Mal für dasselbe Rennen gleicht nur ab
 *     M.push(ts, zustände)          Fahrzustände (net.js unpack) · M.lap(m) · M.owners(liste)
 *     M.rows()                      Reihenfolge: { slot, uid, name, car, color, human, bot, place, lap, prog, gap (s auf den Ersten), laps (Runden zurück), ahead (s auf den Vordermann), best, done, speed }
 *     M.fastest                     { slot, name, time, lap } | null;  M.time(serverzeit) → Rennzeit, vor dem Start negativ */
const MARK = 40;   // alle 40 m eine Zeitmarke für die Abstände, wie in race.js

export function createModel(T) {
  let cars = new Map(), race = null, fastest = null; const L = {}, half = T.length / 2, wrap = (d) => (d > half ? d - T.length : d < -half ? d + T.length : d);

  function begin(r) {
    const same = race && race.race_id === r.race_id; race = r;
    if (!same) { fastest = null; cars = new Map(r.cars.map((c) => [c.slot, { slot: c.slot, uid: c.uid, name: c.name, car: c.car, color: c.color, human: c.human, bot: false, s: null, i: -1, x: 0, z: 0, prog: -(6.5 + c.slot * 10), lap: 0, best: 0, done: 0, speed: 0, marks: [], ts: 0 }])); }
    for (const [slot, prog, laps, fin, best] of r.at || []) {
      const c = cars.get(slot); if (!c) continue; if (Math.abs(prog - c.prog) > 30) { c.prog = prog; c.s = null; }   // kommt mitten ins Rennen: Weg vom Dienst, die Marken davor fehlen
      c.lap = Math.max(c.lap, laps); if (fin) c.done = fin; if (best) { c.best = best; if (!fastest || best < fastest.time) fastest = { slot, name: c.name, time: best, lap: 0 }; }
    }
    owners(r.own || []);
  }
  function owners(list) { for (const [slot, , ai] of list) { const c = cars.get(slot); if (c) c.bot = !!ai; } }

  function push(ts, list) {
    if (!race) return; const t = race.start_at === null || race.start_at === undefined ? -9 : ts - race.start_at;
    for (const r of list) {
      const c = cars.get(r.slot); if (!c || ts <= c.ts) continue; T.locate(r.x, r.z, c.i, L); const p0 = c.prog, t0 = c.t ?? t;
      if (c.s === null) { const s = c.prog - T.length * Math.round(c.prog / T.length); c.prog += wrap(L.s - ((s + T.length) % T.length)); } else c.prog += wrap(L.s - c.s);
      c.s = L.s; c.i = L.i; c.x = r.x; c.z = r.z; c.ts = ts; c.t = t; c.speed = Math.hypot(r.vx, r.vz); if (t < 0) continue;
      for (let m = Math.max(c.marks.length, 0); m * MARK <= c.prog; m++) c.marks[m] = p0 < m * MARK && c.prog > p0 && c.prog - p0 < 60 ? t0 + (t - t0) * (m * MARK - p0) / (c.prog - p0) : NaN;
    }
  }
  function lap(m) {
    const c = cars.get(m.slot); if (!c) return null; c.lap = m.lap; if (m.finish) c.done = m.finish; if (!m.ok) return null; if (!c.best || m.time < c.best) c.best = m.time;
    if (fastest && m.time >= fastest.time) return null; const first = !fastest; fastest = { slot: m.slot, name: c.name, time: m.time, lap: m.lap }; return first ? null : fastest;
  }

  // Zeit, die b hinter a liegt, an der letzten Marke, die beide haben
  function behind(a, b) { for (let m = Math.min(a.marks.length, b.marks.length) - 1, n = 0; m >= 0 && n < 6; m--, n++) { const d = b.marks[m] - a.marks[m]; if (d >= 0) return d; } return Math.max(0, a.prog - b.prog) / Math.max(12, b.speed); }
  function rows() {
    const l = [...cars.values()].sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog)), a = l[0];
    return l.map((c, k) => ({ slot: c.slot, uid: c.uid, name: c.name, car: c.car, color: c.color, human: c.human, bot: c.bot, place: k + 1, lap: c.lap, prog: c.prog, best: c.best, done: c.done, speed: c.speed, x: c.x, z: c.z, seen: c.s !== null,
      gap: !k ? 0 : a.done && c.done ? c.done - a.done : behind(a, c), laps: k && !c.done ? Math.max(0, Math.floor((a.prog - c.prog) / T.length)) : 0, ahead: !k ? 0 : l[k - 1].done && c.done ? c.done - l[k - 1].done : behind(l[k - 1], c) }));
  }
  return { begin, owners, push, lap, rows, time: (now) => (race && typeof race.start_at === 'number' ? now - race.start_at : -9), get fastest() { return fastest; }, get race() { return race; }, clear() { race = fastest = null; cars = new Map(); } };
}
