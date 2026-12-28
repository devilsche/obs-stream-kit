/* Race – Gegner: fahren mit derselben Physik wie der Spieler, nur die Eingaben kommen von hier.
 * Ideallinie und machbares Tempo aus track.js line(); Ausweichen nach vorn und zur Seite.
 *   ideal(T, spec)                    → { q, v, k } je Streckenpunkt;  lapTime(T, spec) = gerechnete Runde in s
 *   level(T, spec, ref)               → Fahrdaten, mit denen spec etwa so schnell ist wie ref (gemischtes Feld)
 *   createDriver(T, car, skill, seed) → f(dt, cars), setzt car.input */
import { line, HALF, LOOSE } from './track.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), memo = new WeakMap(), of = (T) => { let m = memo.get(T); if (!m) memo.set(T, m = { cache: new Map(), times: new Map(), mixed: new Map() }); return m; };   // je Strecke eigene Werte
const wide = (sp) => (sp.cls === 'truck' || sp.cls === 'bus' || sp.body === 'bus' ? 0.35 : 0);   // breite Fahrzeuge halten mehr Abstand zum Rand

export function ideal(T, sp) {
  const { cache } = of(T);
  if (!cache.has(sp)) {
    const P = sp.power * 735 * 0.86, vmax = Math.min(95, sp.vmax || 95), calm = sp.cls === 'truck' || sp.cls === 'bus' || sp.body === 'bus' ? 0.94 : 1;   // hoher Schwerpunkt: etwas Reserve in Kurven
    cache.set(sp, line(T, sp.grip * 0.93 * calm, sp.aero / sp.mass / 9.81, (v) => Math.max(0.3, Math.min(sp.grip * 6.5, P / (sp.mass * Math.max(8, v))) - sp.drag * v * v / sp.mass), sp.grip * 7.6 * calm, vmax, 1.7 + wide(sp), sp.loose));
  }
  return cache.get(sp);
}
export function lapTime(T, sp) { const { times } = of(T); if (!times.has(sp)) { let t = 0; for (const v of ideal(T, sp).v) t += T.ds / v; times.set(sp, t); } return times.get(sp); }
// Kleine Anpassung der Leistung (und ein Hauch Grip), damit ein BMW 2002 neben einem M3 mithält – nur für die KI, −34 bis +20 % Leistung, Grip ein Drittel davon
export function level(T, sp, ref) {
  const { cache, times, mixed } = of(T); if (!ref || sp === ref) return sp; if (!mixed.has(sp)) mixed.set(sp, new Map()); const by = mixed.get(sp); if (by.has(ref)) return by.get(ref);
  const goal = lapTime(T, ref); let best = sp, d0 = Math.abs(lapTime(T, sp) - goal);
  if (d0 / goal > 0.004) for (let f = 0.66; f < 1.201; f += 0.02) { const s = { ...sp, power: sp.power * f, torque: sp.torque * f, grip: sp.grip * (1 + (f - 1) * 0.35) }, d = Math.abs(lapTime(T, s) - goal); cache.delete(s); times.delete(s); if (d < d0) { d0 = d; best = s; } }
  by.set(ref, best); return best;
}

export function createDriver(T, car, skill, seed) {
  const L = ideal(T, car.spec), P = [0, 0, 0], box = car.dims.box, edge = 1.3 + wide(car.spec); let shift = 0, stuck = 0, back = 0;
  return function (dt, cars) {
    if (car.dmg.wreck) { stuck = back = 0; return; }
    const c = car, s = c.cur, I = c.input, v = Math.max(0, c.fwd), i = c.loc.i, at = (d) => ((i + Math.round(d / T.ds)) % T.N + T.N) % T.N;
    // Verkehr: wer dicht vor mir fährt → zur freieren Seite; wer neben mir ist → Platz lassen. Abstände nach den Maßen beider Fahrzeuge (Pkw: 5,2 m lang, 1,9 m breit)
    let want = 0, hold = 1e9;
    for (const o of cars) {
      if (o === c) continue; let ds = o.loc.s - c.loc.s; if (ds > T.length / 2) ds -= T.length; if (ds < -T.length / 2) ds += T.length;
      const b = o.dims.box, front = Math.max(4.2, box.z1 - b.z0), rear = Math.max(4.2, b.z1 - box.z0), more = front - 4.2, wd = Math.max(0, box.x + b.x - 1.85); if (ds > 60 + more || ds < -rear - 2) continue;
      const dq = o.loc.q - c.loc.q, close = v - o.fwd;
      if (ds > 1 + more && ds < 9 + more + Math.max(0, close) * 1.6 + v * 0.25 && Math.abs(dq) < 2.5 + wd) { const room = o.loc.q > 0 ? -1 : 1; want = o.loc.q + room * (2.9 + wd) - L.q[at(ds)]; if (ds < 7 + more + close * 0.8 && Math.abs(dq) < 1.9 + wd) hold = Math.min(hold, o.fwd + (ds - 5.2 - more) * 0.9); }
      else if (ds <= front + 1.3 && ds >= -rear - 1.3 && Math.abs(dq) < 3.4 + wd) want = dq > 0 ? Math.min(want, -(3.3 + wd - Math.abs(dq)) - 0.6) : Math.max(want, 3.3 + wd - Math.abs(dq) + 0.6);
    }
    shift += clamp(want - shift, -4.5 * dt, 4.5 * dt);
    const look = Math.max(5, c.wb * 1.5) + v * 0.42, j = at(look), q = clamp(L.q[j] + shift, -HALF + edge, HALF - edge); T.point(j, q, P);
    const dx = P[0] - s.x, dz = P[2] - s.z, lr = dx * c.rx + dz * c.rz, lf = dx * c.fx + dz * c.fz, ang = Math.atan2(lr, lf);
    const aLat = c.spec.grip * (1 - (1 - (c.spec.loose || LOOSE)) * T.loose(i)) * (9.81 + c.spec.aero * v * v / c.spec.mass), lim = Math.min(0.6, v > 6 ? Math.atan(c.wb * aLat / (v * v)) + 0.075 : 1);
    const steer = Math.atan(2 * c.wb * Math.sin(ang) / Math.hypot(dx, dz)) * 1.12; I.steer = clamp(steer / lim, -1, 1); I.fast = true;
    const pace = (0.7 + 0.3 * Math.min(...c.dmg.wheel) - 0.25 * Math.max(...c.dmg.lost)) * (0.9 + 0.1 * skill + 0.012 * Math.sin(c.loc.s * 0.004 + seed * 9)) * (c.done ? 0.85 : 1), target = Math.min(hold, L.v[at(3 + v * 0.12)] * pace), e = target - v;
    I.throttle = clamp(e * 0.6 + 0.25, 0, c.done ? 0.6 : 1) * (Math.abs(c.beta) > 0.2 ? 0.5 : 1); I.brake = e < -0.8 ? clamp(-e * 0.28, 0, 1) : 0; I.hand = 0; I.noReverse = true;
    // festgefahren: zurücksetzen
    if (!c.held && v < 1.5 && back <= 0) { stuck += dt; if (stuck > 1.8) { back = 1.5; stuck = 0; c.stuckN = (c.stuckN || 0) + 1; } } else if (v > 4) { stuck = 0; c.stuckN = 0; }
    if (back > 0) { back -= dt; I.noReverse = false; I.throttle = 0; I.brake = 1; I.steer = -I.steer; }
    if (c.stuckN > 2 || c.uy < 0.3) { c.place(i, clamp(c.loc.q, -4, 4)); c.stuckN = 0; if (c.dmg.total) { c.repair(); if (c.model) c.model.heal(); } if (c.onReset) c.onReset(c); }
  };
}
