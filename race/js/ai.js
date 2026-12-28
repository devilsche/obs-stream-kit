/* Race – Gegner: fahren mit derselben Physik wie der Spieler, nur die Eingaben kommen von hier.
 * Ideallinie und machbares Tempo aus track.js line(); Ausweichen nach vorn und zur Seite. */
import { line, HALF } from './track.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), cache = new Map();

export function ideal(T, sp) {
  if (!cache.has(sp)) {
    const P = sp.power * 735 * 0.86;
    cache.set(sp, line(T, sp.grip * 0.93, sp.down / sp.mass / 9.81, (v) => Math.max(0.3, Math.min(sp.grip * 6.5, P / (sp.mass * Math.max(8, v))) - sp.drag * v * v / sp.mass), sp.grip * 7.6, 95));
  }
  return cache.get(sp);
}
export function createDriver(T, car, skill, seed) {
  const L = ideal(T, car.spec), P = [0, 0, 0]; let shift = 0, stuck = 0, back = 0;
  return function (dt, cars) {
    if (car.dmg.wreck) { stuck = back = 0; return; }
    const c = car, s = c.cur, I = c.input, v = Math.max(0, c.fwd), i = c.loc.i, at = (d) => ((i + Math.round(d / T.ds)) % T.N + T.N) % T.N;
    // Verkehr: wer dicht vor mir fährt → zur freieren Seite; wer neben mir ist → Platz lassen
    let want = 0, hold = 1e9;
    for (const o of cars) {
      if (o === c) continue; let ds = o.loc.s - c.loc.s; if (ds > T.length / 2) ds -= T.length; if (ds < -T.length / 2) ds += T.length;
      const dq = o.loc.q - c.loc.q, close = v - o.fwd;
      if (ds > 1 && ds < 9 + Math.max(0, close) * 1.6 + v * 0.25 && Math.abs(dq) < 2.5) { const room = o.loc.q > 0 ? -1 : 1; want = o.loc.q + room * 2.9 - L.q[at(ds)]; if (ds < 7 + close * 0.8 && Math.abs(dq) < 1.9) hold = Math.min(hold, o.fwd + (ds - 5.2) * 0.9); }
      else if (Math.abs(ds) <= 5.5 && Math.abs(dq) < 3.4) want = dq > 0 ? Math.min(want, -(3.3 - Math.abs(dq)) - 0.6) : Math.max(want, 3.3 - Math.abs(dq) + 0.6);
    }
    shift += clamp(want - shift, -4.5 * dt, 4.5 * dt);
    const look = 5 + v * 0.42, j = at(look), q = clamp(L.q[j] + shift, -HALF + 1.3, HALF - 1.3); T.point(j, q, P);
    const dx = P[0] - s.x, dz = P[2] - s.z, lr = dx * c.rx + dz * c.rz, lf = dx * c.fx + dz * c.fz, ang = Math.atan2(lr, lf);
    const aLat = c.spec.grip * (9.81 + c.spec.down * v * v / c.spec.mass), lim = Math.min(0.6, v > 6 ? Math.atan(c.wb * aLat / (v * v)) + 0.075 : 1);
    const steer = Math.atan(2 * c.wb * Math.sin(ang) / Math.hypot(dx, dz)) * 1.12; I.steer = clamp(steer / lim, -1, 1); I.fast = true;
    const pace = (0.7 + 0.3 * Math.min(...c.dmg.wheel) - 0.25 * Math.max(...c.dmg.lost)) * (0.9 + 0.1 * skill + 0.012 * Math.sin(c.loc.s * 0.004 + seed * 9)), target = Math.min(hold, L.v[at(3 + v * 0.12)] * pace), e = target - v;
    I.throttle = clamp(e * 0.6 + 0.25, 0, 1) * (Math.abs(c.beta) > 0.2 ? 0.5 : 1); I.brake = e < -0.8 ? clamp(-e * 0.28, 0, 1) : 0; I.hand = 0; I.noReverse = true;
    // festgefahren: zurücksetzen
    if (!c.held && v < 1.5 && back <= 0) { stuck += dt; if (stuck > 1.8) { back = 1.5; stuck = 0; c.stuckN = (c.stuckN || 0) + 1; } } else if (v > 4) { stuck = 0; c.stuckN = 0; }
    if (back > 0) { back -= dt; I.noReverse = false; I.throttle = 0; I.brake = 1; I.steer = -I.steer; }
    if (c.stuckN > 2 || c.uy < 0.3) { c.place(i, clamp(c.loc.q, -4, 4)); c.stuckN = 0; if (c.dmg.total) { c.repair(); if (c.model) c.model.heal(); } }
  };
}
