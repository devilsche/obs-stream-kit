/* Race – Mehrspieler: Fremdautos in der eigenen Physik. Ohne DOM und three.js (Prüfung: scripts/check_race_net.mjs).
 *
 * Ein Fremdauto ist ein normales W.add-Auto mit c.remote = true. Es fährt mit den Eingaben, die sein Rechner meldet, und wird mit
 * begrenzter Kraft auf die vorhergesagte Lage zum jetzigen Zeitpunkt gezogen (net.js createTrack). Weil es ein echter Körper ist,
 * stößt es im eigenen Jolt gegen das eigene Auto, federt, qualmt und lenkt wie jedes andere, und beim Wechsel KI ↔ Mensch ruckt nichts.
 *
 * Kontakt: Jeder Rechner löst ihn selbst, sein eigenes Auto bekommt dabei seinen Anteil. Danach meldet er das Aufpralltempo an den
 * Rechner des anderen. Wer schon denselben Schlag gespürt hat, gleicht nur den Rest aus; wer nichts gespürt hat, bekommt ihn ganz.
 * So zählt jeder Schlag auf beiden Seiten genau einmal und gleich stark. Schaden rechnet nur, wem das Auto gehört.
 *
 *   const S = createSync({ W, T, now, states(ts, liste), send(obj) })
 *   S.attach(autos)            c.slot gesetzt; hängt sich in W.step ein · S.detach()
 *   S.owners(liste, ich)       [[slot, uid, KI?]] → setzt c.remote (mein Rechner fährt nur, was mir gehört)
 *   S.push(ts, liste)          Zustände der anderen · S.bump(m) · S.dent(m)
 *   S.time / S.tick            geglättete Server-Uhr jetzt / zum letzten Rechenschritt (Lage in c.cur) · S.stats
 */
import { DT } from './physics.js';
import { RATE, EXT, createTrack, yawOf } from './net.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), WHEELS = ['FL', 'FR', 'RL', 'RR'];
const EPI = 0.45, HARD = 1, MORE = 0.8, HOLD = 0.35, FREE = 70, TOUCH = 16, LET = 4;   // Kontakt: Dauer einer Berührung (s), Meldeschwelle und Nachschlag (m/s); Rückholkraft frei, bei Berührung, direkt nach einem Schlag (m/s²)

export function createSync({ W, T, now, states, send }) {
  const J = W.J, raw = W.step, cars = [], by = new Map(), pairs = new Map(), F = new J.Vec3(0, 0, 0), L = {}, filter = new J.GroupFilterTable(16); filter.AddRef();
  const stats = { hits: 0, sent: 0, got: 0, snaps: 0, out: 0 }; let sim = 0, tick = 0, hi = 0, di = 0, nextSend = 0, urgent = false;

  /* ---------- Geister: frisch hingesetzte Autos stoßen nicht, solange sie in einem anderen stehen ---------- */
  const half = (c) => [Math.max(c.dims.wheels.FL.x + c.dims.wheels.FL.w / 2, c.dims.wheels.RL.x + c.dims.wheels.RL.w / 2) + 0.03];
  // Umriss von oben wie die Karosserieform in physics.js (Ecken abgeschrägt)
  function outline(c) { if (!c.net.plan) { const w = half(c)[0] - 0.015, b = c.dims.box, l = [], H = c.spec.hull; if (H) { const z0 = Math.min(...H.map((h) => h[0])), z1 = Math.max(...H.map((h) => h[1])), x = w * Math.max(...H.map((h) => h[4] || 1)); for (const s of [1, -1]) l.push([s * x, z0 + 0.35], [s * x, z1 - 0.35], [s * (x - 0.28), z0], [s * (x - 0.28), z1]); } else for (const s of [1, -1]) l.push([s * w, b.z0 + 0.45], [s * w, b.z1 - 0.55], [s * w * 0.72, b.z0], [s * w * 0.68, b.z1]); c.net.plan = l; } return c.net.plan.map(([x, z]) => [c.cur.x - c.rx * x + c.fx * z, c.cur.z - c.rz * x + c.fz * z]); }
  const axes = (c) => { const w = half(c)[0]; return [[0, 1], [1, 0], [0.55, w * 0.32], [0.55, -w * 0.32], [0.45, w * 0.28], [0.45, -w * 0.28]].map(([x, z]) => { const a = x * c.rx + z * c.fx, b = x * c.rz + z * c.fz, l = Math.hypot(a, b); return [a / l, b / l]; }); };
  // Eindringtiefe zweier Autos von oben gesehen (m, negativ = Abstand)
  function overlap(a, b) {
    const A = outline(a), B = outline(b); let m = 1e9; for (const [x, z] of [...axes(a), ...axes(b)]) { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of A) { const v = p[0] * x + p[1] * z; a0 = Math.min(a0, v); a1 = Math.max(a1, v); } for (const p of B) { const v = p[0] * x + p[1] * z; b0 = Math.min(b0, v); b1 = Math.max(b1, v); } m = Math.min(m, a1 - b0, b1 - a0); if (m < -0.3) return m; } return m;
  }
  function ghost(c, on) { if (c.ghost === on) return; c.ghost = on; for (const o of cars) if (o !== c) { if (on || o.ghost) filter.DisableCollision(c.slot, o.slot); else filter.EnableCollision(c.slot, o.slot); } }
  const clear = (c) => cars.every((o) => o === c || Math.abs(o.cur.y - c.cur.y) > 2.5 || overlap(c, o) < -0.15);

  function attach(list) {
    for (const c of list) {
      const g = c.body.GetCollisionGroup(); g.SetGroupFilter(filter); g.SetGroupID(1); g.SetSubGroupID(c.slot); const put = c.place;
      c.net = { track: createTrack(), o: {}, put, resets: 0, seen: null, snap: null, hit: -9, touch: -9, ax: 0, az: 0, v: null, lost: 0 }; c.ghost = false; c.remote = !!c.remote; cars.push(c); by.set(c.slot, c);
      c.place = (i, q) => { put(i, q); c.net.resets = (c.net.resets + 1) & 3; c.net.v = null; urgent = true; ghost(c, true); };
    }
    W.step = step;
  }
  function detach() { W.step = raw; for (const c of cars) { c.place = c.net.put; c.remote = false; } cars.length = 0; by.clear(); pairs.clear(); J.destroy(F); filter.Release(); }

  function owners(list, me) {
    for (const [slot, uid, ai] of list) {
      const c = by.get(slot); if (!c) continue; c.bot = !!ai; const far = uid !== me; if (far === c.remote) continue; c.remote = far; const n = c.net;
      if (far) { n.track.clear(); n.seen = null; } else { if (c.held) c.wait = Math.max(c.wait || 0, 0.5); n.v = null; n.resets = n.seen ?? n.resets; c.safe = 1; c.peak = 0; Object.assign(c.input, { throttle: 0, brake: 0, steer: 0, hand: 0, horn: false, noReverse: false, fast: false }); }
    }
  }

  /* ---------- Fremdauto führen ---------- */
  function snap(c, r) {
    T.locate(r.x, r.z, -1, L); c.net.put(L.i, L.q); F.Set(r.vx, r.vy, r.vz); c.body.SetLinearVelocity(F); const v = Math.hypot(r.vx, r.vz); c.wheels.forEach((w, n) => w.SetAngularVelocity(v / c.dims.wheels[WHEELS[n]].r)); c.loc.i = L.i; stats.snaps++; ghost(c, true);
  }
  // Gang und Drehzahl kommen vom Fahrer. Die Automatik hier schaltet sonst nicht hoch, sobald ein Rad rutscht: das Auto hing im ersten Gang am Begrenzer,
  // die Motorbremse ging ganz auf das langsamere Hinterrad, und das stand bei 140 km/h still und qualmte.
  function box(c, r) {
    const v = Math.hypot(c.cur.vx, c.cur.vz), top = c.spec.rpm[1], E = c.ctl.GetEngine(); if (r.gear !== c.gear && r.gear) { c.ctl.GetTransmission().Set(r.gear, 1); c.gear = r.gear; E.SetCurrentRPM(clamp(r.rpm, 0, 1) * top); }
    else if (Math.abs(c.rpm / top - r.rpm) > 0.2 && r.rpm > 0.05) E.SetCurrentRPM(Math.min(1, r.rpm) * top);
    if (v > 6 && r.brake < 0.05 && !r.hand && c.fwd > 0) c.wheels.forEach((w, n) => { const f = c.fwd / c.dims.wheels[WHEELS[n]].r; if (w.GetAngularVelocity() < f * 0.5 && !c.dmg.lost[n]) w.SetAngularVelocity(f); });
  }
  function guide(c, t) {
    const n = c.net, o = n.track.at(t, n.o), I = c.input; c.safe = 1; if (!o) { if (c.ai && !c.held) c.ai(DT, W.cars); return; }   // noch keine Meldung: vor dem Start steht es, sonst fährt es weiter
    const r = o.rec, s = c.cur;
    if (n.snap) { const was = n.snap; n.snap = null; if (was.heal) { c.repair(); if (c.model) c.model.heal(); c.safe = 1; } snap(c, was.r); return; }
    if (c.ghost && clear(c)) ghost(c, false);
    if (c.dmg.wreck !== r.wreck) c.dmg.wreck = r.wreck; if (Math.abs(c.dmg.total - r.damage) > 0.02) c.dmg.total = r.damage; c.held = r.held;   // Beschuss macht keine Dellen, den Stand kennt nur die Lagemeldung
    // lange nichts gehört: das Auto fährt vernünftig weiter, statt geradeaus zu fliegen
    if (o.age > EXT) { if (c.ai && !r.held) c.ai(DT, W.cars); return; }
    I.throttle = r.throttle; I.brake = r.brake; I.steer = r.steer; I.hand = r.hand; I.horn = r.horn; I.noReverse = !r.rev; I.fast = true; c.steer += clamp(r.wheel - c.steer, -8 * DT, 8 * DT);
    box(c, r);
    const ex = o.x - s.x, ez = o.z - s.z, e = Math.hypot(ex, ez), m = c.spec.mass; if (e > 18) { snap(c, { ...r, x: o.x, z: o.z, vx: o.vx, vz: o.vz }); return; }
    // nach einem Schlag kennt die letzte Meldung ihn noch nicht: loslassen, bis eine jüngere da ist
    const lim = n.track.last.ts < n.hit + 0.02 && t < n.hit + HOLD ? LET : t < n.touch + 0.15 ? TOUCH : FREE, cap = 2.5 + e * 2.5, k = e > 1e-4 ? Math.min(e * 7, cap) / e : 0;
    let ax = (o.vx + ex * k - s.vx) * 26, az = (o.vz + ez * k - s.vz) * 26; const l = Math.hypot(ax, az), f = l > lim ? lim / l : 1; ax *= f; az *= f; const dy = o.y - s.y;
    F.Set(ax * m, r.air || Math.abs(dy) > 0.5 ? clamp((o.vy + dy * 5 - s.vy) * 12, -30, 30) * m : 0, az * m); c.body.AddForce(F);
    const yaw = wrap(o.yaw - Math.atan2(c.fx, c.fz)), I0 = m * (c.spec.yaw || 1.7), turn = clamp((o.wy + clamp(yaw * 8, -4, 4) - s.wy) * 22, -lim * 1.2, lim * 1.2); let tx = 0, tz = 0;
    // gekippt oder überschlagen: ganze Drehung angleichen, sonst regelt das die eigene Federung
    const up = 1 - 2 * (r.qx * r.qx + r.qz * r.qz); if (up < 0.8 || c.uy < 0.8) { const x = -(r.qw * -s.qx + r.qx * s.qw + r.qy * -s.qz - r.qz * -s.qy) * -2, z = (r.qw * -s.qz + r.qx * -s.qy - r.qy * -s.qx + r.qz * s.qw) * 2, d = r.qx * s.qx + r.qy * s.qy + r.qz * s.qz + r.qw * s.qw < 0 ? -1 : 1; tx = clamp(x * d * 60 - s.wx * 12, -40, 40); tz = clamp(z * d * 60 - s.wz * 12, -40, 40); }
    F.Set(tx * m * 0.6, turn * I0, tz * m * 0.6); c.body.AddTorque(F);
  }

  /* ---------- Berührungen ---------- */
  function pair(a, b, t) { const k = a.slot * 16 + b.slot; let p = pairs.get(k); if (!p || t > p.t + EPI) { p = { t, v: 0, got: 0, told: 0, at: -9 }; pairs.set(k, p); } return p; }
  const count = (p) => { if (!p.n && Math.max(p.v, p.got) > HARD) { p.n = true; stats.hits++; } };
  function collect(t) {
    for (; hi < W.hits.length; hi++) {
      const h = W.hits[hi]; if (!h.a || !h.b || h.net || h.a.remote === h.b.remote) continue; const me = h.a.remote ? h.b : h.a, he = h.a.remote ? h.a : h.b, s = h.a === me ? 1 : -1; if (!me.net || !he.net) continue;
      const p = pair(me, he, t); p.t = t; p.v = Math.max(p.v, h.v); he.net.touch = t; if (h.v > HARD) he.net.hit = t; count(p);
      if (p.v > HARD && p.v > Math.max(p.told, p.got) + MORE * 0.6 && (!p.told || t > p.at + 0.05)) { p.told = p.v; p.at = t; urgent = true; stats.sent++; const r = (v) => Math.round(v * 1000) / 1000; send({ t: 'bump', from: me.slot, to: he.slot, v: r(p.v), nx: r(h.nx * s), ny: r(h.ny * s), nz: r(h.nz * s), x: r(h.x), y: r(h.y), z: r(h.z), ts: r(t) }); }
    }
    const out = new Map(); for (; di < W.dents.length; di++) { const h = W.dents[di]; if (h.net || h.car.remote || !h.car.net) continue; if (!out.has(h.car)) out.set(h.car, []); out.get(h.car).push(h); } out.forEach(scar);
  }
  function scar(list, c) { if (!W.damage) return; const r = (v) => Math.round(v * 1000) / 1000, d = c.dmg; send({ t: 'dent', slot: c.slot, d: list.slice(-10).map((h) => [h.x, h.y, h.z, h.nx, h.ny, h.nz, h.dv, h.s, h.lost].map(r)), dmg: [d.total, ...d.zone, d.power, d.pull, ...d.wheel, ...d.lost].map(r) }); }
  // Schlag, den der andere Rechner gesehen hat: nur nachholen, was hier noch fehlt
  function bump(m) {
    const c = by.get(m.to), o = by.get(m.from); if (!c || !o || c.remote || !o.remote) return; const t = sim, p = pair(c, o, Math.min(t, m.ts)), was = Math.max(p.v, p.got), more = m.v - was; stats.got++; p.got = Math.max(p.got, m.v); p.t = Math.max(p.t, m.ts); o.net.hit = Math.max(o.net.hit, m.ts); count(p); if (more < MORE) return;
    const s = c.cur, dt = clamp(t - m.ts, 0, 0.4), b = c.dims.box, lx = m.x - s.x + s.vx * dt, lz = m.z - s.z + s.vz * dt, w = half(c), side = clamp(lx * c.rx + lz * c.rz, -w[0], w[0]), len = clamp(lx * c.fx + lz * c.fz, b.z0, b.z1), rx = c.rx * side + c.fx * len, rz = c.rz * side + c.fz * len;
    const cx = rx - c.fx * c.zc, cz = rz - c.fz * c.zc, arm = cz * m.nx - cx * m.nz, k = c.spec.mass, q = o.spec.mass, P = more * 1.12 / (1 / k + 1 / q + arm * arm / (k * (c.spec.yaw || 1.7)) + 0.25 / q);
    F.Set(m.nx * P, 0, m.nz * P); c.body.AddImpulse(F); F.Set(0, arm * P, 0); c.body.AddAngularImpulse(F);
    const h = { a: o, b: c, x: s.x + rx, y: s.y + clamp(m.y - s.y, 0.2, b.y1), z: s.z + rz, nx: m.nx, ny: 0, nz: m.nz, v: m.v, slide: 0, soft: false, net: true }; W.hits.push(h);
    const share = q / (q + k), f = (v) => Math.max(0, v * share - 2.5) ** 2, dv = Math.max(Math.min(m.v * share, 2.5), 2.5 + Math.sqrt(Math.max(0, f(m.v) - f(was)))), n = W.dents.length; if (m.v * share > 1.2) { W.hurt(c, h, 1, Math.min(dv, m.v * share)); c.peak = m.v * share + 3; const l = W.dents.slice(n); l.forEach((x) => { x.net = true; }); if (l.length) scar(l, c); } urgent = true;
  }
  function dent(m) {
    const c = by.get(m.slot); if (!c || !c.remote) return; const d = m.dmg; Object.assign(c.dmg, { total: d[0], zone: d.slice(1, 5), power: d[5], pull: d[6], wheel: d.slice(7, 11), lost: d.slice(11, 15).map((v) => (v > 0.5 ? 1 : 0)) }); c.dmg.lost.forEach((v, n) => { if (v) W.rim(c, n, c.dims.wheels[WHEELS[n]].r * 0.45); });
    for (const r of m.d) { const h = { car: c, x: r[0], y: r[1], z: r[2], nx: r[3], ny: r[4], nz: r[5], dv: r[6], s: r[7], lost: r[8], net: true }; if (m.old) { if (c.model) c.model.dent(h); } else if (W.dents.length < 48) W.dents.push(h); }
  }

  /* ---------- Senden und Empfangen ---------- */
  function record(c) {
    const s = c.cur, I = c.input, n = c.net; return { slot: c.slot, resets: n.resets, held: c.held, hand: I.hand > 0.5, air: c.air, rev: !I.noReverse, wreck: c.dmg.wreck, horn: !!I.horn, x: s.x, y: s.y, z: s.z, qx: s.qx, qy: s.qy, qz: s.qz, qw: s.qw, vx: s.vx, vy: s.vy, vz: s.vz, wx: s.wx, wy: s.wy, wz: s.wz,
      ax: n.ax, az: n.az, wheel: c.steer, steer: I.steer, throttle: I.throttle, brake: I.brake, rpm: c.rpm / c.spec.rpm[1], gear: c.gear, damage: c.dmg.total, lost: c.dmg.lost.reduce((a, v, k) => a | (v ? 1 << k : 0), 0) };
  }
  function push(ts, list) {
    for (const r of list) { const c = by.get(r.slot); if (!c || !c.remote) continue; const n = c.net; if (!n.track.push(ts, r)) continue; if (n.seen !== null && r.resets !== n.seen) { n.track.clear(); n.track.push(ts, r); n.snap = { r, heal: true }; } else if (n.seen === null && Math.hypot(r.x - c.cur.x, r.z - c.cur.z) > 2.5) n.snap = { r, heal: false }; n.seen = r.resets; }
  }
  // Beschleunigung ohne Stöße, geglättet: Grundlage der Vorhersage bei den anderen
  function feel(c) { const n = c.net, s = c.cur; if (n.v) { const ax = (s.vx - n.v[0]) / DT, az = (s.vz - n.v[1]) / DT; if (Math.hypot(ax, az) < 45) { n.ax += (ax - n.ax) * 0.22; n.az += (az - n.az) * 0.22; } else { n.ax *= 0.5; n.az *= 0.5; } n.v[0] = s.vx; n.v[1] = s.vz; } else { n.v = [s.vx, s.vz]; n.ax = n.az = 0; } if (c.ghost && clear(c)) ghost(c, false); }
  function step(dt, f) {
    // eigene Uhr läuft mit den Bildern und folgt der Server-Uhr weich, damit Bildzeit-Schwankungen nicht als Ruckeln ankommen
    const real = now(); sim += dt; const e = real - sim; sim = Math.abs(e) > 0.25 ? real : sim + e * Math.min(1, dt * 2); tick = sim - Math.min(W.alpha * DT + dt, 0.1); hi = W.hits.length; di = W.dents.length;
    const n = raw(dt, (d) => { collect(tick); for (const c of cars) if (c.remote) guide(c, tick); else feel(c); if (f) f(d); tick += DT; }); collect(tick);
    if ((sim >= nextSend - 0.004 || (urgent && sim > nextSend - RATE + 0.012)) && n) { const l = cars.filter((c) => !c.remote).map(record); if (l.length) { states(tick, l); stats.out++; } nextSend = urgent ? sim + RATE : Math.max(nextSend + RATE, sim); urgent = false; } return n;
  }
  return { attach, detach, owners, push, bump, dent, overlap, stats, cars, get time() { return sim || now(); }, get tick() { return tick; }, car: (slot) => by.get(slot), yawOf };
}
