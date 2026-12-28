#!/usr/bin/env node
/* Prüfung Car Drive solo: Kontakte mit KI-Autos im echten Rennen (Sim + Fahrphysik, Verdrahtung wie js/car-drive.js):
 *   node scripts/check_car_drive_ai.js
 * Szenen je Strecke und Auto (leicht/schwer): vom Start weg seitlich hinüberziehen, auffahren, seitlich anlehnen. Kein Auto springt
 * (Versatz je Bild gegen Tempo), keine sichtbare Überlappung bleibt stehen, jede Berührung ist hörbar.
 * PHYS_DIR=<Ordner> prüft einen alten Stand (dort mit der alten Verdrahtung) */
'use strict';
var path = require('path'), DIR = process.env.PHYS_DIR ? path.resolve(process.env.PHYS_DIR) : path.join(__dirname, '../js');
var Sim = require(path.join(DIR, 'car-race-sim.js')), Stats = require(path.join(DIR, 'car-race-stats.js')), Phys = require(path.join(DIR, 'car-drive-phys.js'));
var NEW = !!Phys.giveHit, fails = 0, DT = 1 / 60;
function ok(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
function race(track, mode, len, tons, seed) {
  var T = Sim.track(track), n = 5, raw = Object.assign(Stats.guess({ key: 'x', len: len }), tons ? { kg: tons * 1000 } : {}), mst = Sim.stats(raw);
  if (tons) mst.mass = tons;
  var sim = Sim.create({ seed: seed, contactSpin: 0, tight: true, track: T, laps: 2, finishWindow: 1e6, maxTime: 300,
    cars: Array.from({ length: n }, function (_, i) { return { id: 'ai' + i, stats: Sim.stats(Stats.guess({ key: 'c' + i, len: 4.5 })) }; }) });
  var last = sim.cars[n - 1], pc = Phys.create(T, Phys.params(mst, raw), { s: last.s, d: -last.d }), me = { len: mst.len, w: Sim.carWidth(mst.len) };
  var ai = sim.cars.map(function (q, i) { return { i: i, len: 4.5, w: Sim.carWidth(4.5), mass: P0(i), off: NEW ? Phys.newOff() : null }; });
  function P0() { return Sim.stats(Stats.guess({ key: 'c', len: 4.5 })).mass; }
  var prev = sim.cars.map(cp), t = 0, touch = {}, R = { jump: 0, pen: 0, silent: 0, contacts: 0, sound: 0 }, lastDraw = null, deep = 0, epi = {};
  function cp(c) { return { x: c.x, z: c.z, yaw: c.yaw }; }
  function pose(c) {
    var a = clamp((t - sim.time) / Sim.DT, 0, 1), q = sim.cars[c.i], p = prev[c.i], f = c.off;
    return { x: p.x + (q.x - p.x) * a + (f ? f.x : 0), z: p.z + (q.z - p.z) * a + (f ? f.z : 0), yaw: p.yaw + (q.yaw - p.yaw) * a };
  }
  for (var f = 0; f < 60 * 14; f++) {
    var dt = DT * (0.8 + 0.4 * ((f * 7919) % 100) / 100); t += dt;      // ungleichmäßige Bilder wie im Browser
    sim.setObstacles([{ s: pc.s, d: pc.d, v: Math.max(0, pc.u), len: me.len, w: me.w }]);
    while (sim.time + Sim.DT <= t + 1e-9) { prev = sim.cars.map(cp); sim.step(); }
    // Fahrer: Gas, Ziel = Seitenlage eines nahen KI-Autos (hineinziehen) bzw. dahinter (auffahren)
    var tgt = null, bd = 1e9; sim.cars.forEach(function (q) { var g = Math.abs(q.s - pc.s); if (g < bd) { bd = g; tgt = q; } });
    var dWant = mode === 'rear' ? tgt.d : tgt.d + (pc.d > tgt.d ? 1 : -1) * (mode === 'lean' ? 1.6 : 0);
    var at = T.at(pc.s), head = wrap(at.yaw - pc.yaw), steer = clamp(head * 2.2 + (dWant - pc.d) * 0.28, -1, 1), v = tgt.v;
    var inp = { throttle: pc.u < v + (mode === 'rear' ? 6 : tgt.s > pc.s ? 2 : -1) ? 1 : 0, brake: pc.u > v + 8 ? 0.6 : 0, steer: steer, handbrake: false, nitro: false };
    var list = ai.map(function (c) {
      var q = sim.cars[c.i], a = T.at(q.s), pv = sim.pushOf(c.i), p = NEW ? pose(c) : q;
      var o = { c: c, i: c.i, x: p.x, z: p.z, yaw: p.yaw, len: c.len, w: c.w, mass: c.mass, vx: Math.cos(q.yaw) * q.v + a.nx * pv, vz: -Math.sin(q.yaw) * q.v + a.nz * pv, q: q };
      if (c.cp) { o.x0 = c.cp.x; o.z0 = c.cp.z; o.yaw0 = c.cp.yaw; } c.cp = { x: o.x, z: o.z, yaw: o.yaw };
      if (NEW) o.give = Math.hypot(c.off.x, c.off.z) < Phys.GIVE_MAX;
      return o;
    });
    Phys.stepContacts(pc, inp, dt, me, list, function (o, h) {
      if (h.impact > 0) { var q = o.q, a = T.at(q.s), gx = Math.cos(q.yaw), gz = -Math.sin(q.yaw), vx = -h.jx / o.mass, vz = -h.jz / o.mass; sim.hit(o.i, vx * gx + vz * gz, vx * a.nx + vz * a.nz, 0); }
      if (NEW) { if (o.give) Phys.giveHit(o.c.off, o, h, false); }
      var e = epi[o.i]; if (!e || t - e.t > 0.3) { e = epi[o.i] = { t: t, snd: false }; R.contacts++; }
      e.t = t;
      if (NEW ? Phys.touch(touch, 'me-' + o.i, t, h.impact) : h.impact >= Phys.CRASH_V) { if (!e.snd) R.sound++; e.snd = true; }
    });
    if (NEW) {
      var L = ai.map(function (c) { var p = pose(c); return { c: c, x: p.x, z: p.z, yaw: p.yaw, len: c.len, w: c.w, mass: c.mass, vx: 0, vz: 0 }; });
      for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) Phys.pairGive(L[i], L[j], L[i].c.off, L[j].c.off);
      ai.forEach(function (c) {
        Phys.offStep(c.off, dt, false); var k = 1 - Math.exp(-8 * dt), a = T.at(sim.cars[c.i].s), mx = c.off.x * k, mz = c.off.z * k, hx = Math.cos(a.yaw), hz = -Math.sin(a.yaw);
        sim.nudge(c.i, mx * hx + mz * hz, mx * a.nx + mz * a.nz); c.off.x -= mx; c.off.z -= mz;
      });
    }
    var D = ai.map(pose);
    D.forEach(function (d, i) {
      if (lastDraw) { var q = sim.cars[i], jv = Math.hypot(d.x - lastDraw[i].x, d.z - lastDraw[i].z) - (Math.max(q.v, lastDraw[i].v) + 3) * dt; if (jv > R.jump) { R.jump = jv; } }
      d.v = sim.cars[i].v;
      var h = Phys.overlap({ x: pc.x, z: pc.z, yaw: pc.yaw, len: me.len, w: me.w }, { x: d.x, z: d.z, yaw: d.yaw, len: 4.5, w: ai[i].w });
      if (h) { R.pen = Math.max(R.pen, h.pen); if (h.pen > 0.12) deep++; }
    });
    lastDraw = D;
  }
  R.deep = deep; return R;
}
var sum = {};
[1, 2].forEach(function (tr) { [[4.5, 0, 'Pkw'], [9, 14, 'Truck']].forEach(function (car) { ['cut', 'rear', 'lean'].forEach(function (mode) {
  var A = { jump: 0, pen: 0, contacts: 0, sound: 0, deep: 0 };
  for (var s = 1; s <= 6; s++) { var r = race(tr, mode, car[0], car[1], s * 17); A.jump = Math.max(A.jump, r.jump); A.pen = Math.max(A.pen, r.pen); A.contacts += r.contacts; A.sound += r.sound; A.deep += r.deep; }
  ok(A.jump < 0.35 && A.pen < 0.4 && A.deep < 20 && A.sound === A.contacts && A.contacts > 0, 'Strecke ' + tr + ' ' + car[2] + ' ' + mode + ': größter Sprung ' + A.jump.toFixed(2) + ' m, tiefste Überlappung ' + A.pen.toFixed(2) + ' m (' + A.deep + ' Bilder > 12 cm), hörbar ' + A.sound + ' von ' + A.contacts);
}); }); });
console.log(fails ? fails + ' FEHLER' : 'alles ok'); process.exit(fails ? 1 : 0);
