#!/usr/bin/env node
/* Prüfung Netz-Client Car Drive (js/car-drive-net.js) ohne Dienst, mit gestellter Uhr:
 *   node scripts/check_car_drive_net.js [andere car-drive-net.js zum Vergleich]
 * 1) Senderate: im Schnitt 30 Hz bei jeder Bildrate
 * 2) Uhr: schwankender Ping lässt die Server-Uhr nicht springen
 * 3) Voraussage: gefahrene Runde (Kurven, Handbremsen-Drift) gegen extrapolate aus alten Zuständen
 */
'use strict';
var path = require('path');
var Sim = require('../js/car-race-sim.js'), Stats = require('../js/car-race-stats.js'), Phys = require('../js/car-drive-phys.js');
var Net = require(process.argv[2] ? path.resolve(process.argv[2]) : '../js/car-drive-net.js');
var fails = 0, clockMs = 1e6;
function ok(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; }
Object.defineProperty(globalThis, 'performance', { value: { timeOrigin: 1, now: function () { return clockMs; } }, configurable: true });
var realTimeout = setTimeout, seed = 7;
function rnd() { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
function open() {
  var sock = { sent: [], send: function (s) { sock.sent.push(JSON.parse(s)); }, close: function () { /* */ } };
  globalThis.setTimeout = function () { return 0; };   // Pings schickt der Test selbst
  var net = Net.connect({ url: 'x', ticket: 't', WebSocket: function () { return sock; } });
  sock.onopen(); globalThis.setTimeout = realTimeout;
  return { net: net, sock: sock };
}

// 1) Senderate
[60, 75, 120, 144, 165].forEach(function (hz) {
  var o = open(), n = 0, t0 = clockMs;
  for (var i = 0; i < hz * 20; i++) { clockMs = t0 + i * 1000 / hz + (rnd() - 0.5); if (o.net.sendState({ x: 0, z: 0 })) n++; }
  o.net.close();
  ok(Math.abs(n / 20 - 30) < 1, 'Senderate bei ' + hz + ' Bildern/s: ' + (n / 20).toFixed(1) + ' Hz');
});

// 2) Uhr: echter Versatz 5 s, Hinweg 14 ms, Rückweg 14–60 ms (schwankt)
(function () {
  var o = open(), last = null, jump = 0, err = 0, next = 0, t0 = clockMs;   // Client-Uhr = (timeOrigin + now) / 1000
  for (var i = 0; i < 60 * 120; i++) {
    clockMs = t0 + i * 1000 / 60;
    var t = (clockMs + 1) / 1000, s = o.net.serverNow();
    if (i > 600) { jump = Math.max(jump, Math.abs(s - last - 1 / 60)); err = Math.max(err, Math.abs(s - t - 5)); }
    last = s;
    if (t - t0 / 1000 >= next) {
      next += 2;
      o.sock.onmessage({ data: JSON.stringify({ t: 'pong', c: t - 0.028 - rnd() * 0.046, s: t + 5 - 0.014 }) });
      last = o.net.serverNow();
      if (i > 600) jump = Math.max(jump, Math.abs(last - s));
    }
  }
  o.net.close();
  ok(jump < 0.002, 'Uhr bei schwankendem Ping: größter Sprung ' + (jump * 1000).toFixed(1) + ' ms');
  ok(err < 0.012, 'Uhr bei schwankendem Ping: größter Fehler ' + (err * 1000).toFixed(1) + ' ms');
})();

// 3) Voraussage
function lap(seedT, drift, age) {
  var T = Sim.track(seedT), raw = Stats.guess({ key: 'bmw-m3-competition', len: 4.5 }), c = Phys.create(T, Phys.params(Sim.stats(raw), raw), { s: 5, d: 0 });
  var h = [], E = [], k = Math.round(age * 60);
  for (var i = 0; i < 60 * 60; i++) {
    var p = T.at(c.s + 6 + Math.abs(c.u) * 0.5), e = Math.atan2(-(p.z - c.z), p.x - c.x) - c.yaw, vm = 1e9;
    while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
    for (var q = 0; q <= 40; q += 4) vm = Math.min(vm, Math.sqrt(c.P.grip * 0.85 / Math.max(Math.abs(T.at(c.s + q).curv), 1e-4)) + q * 0.35);
    var inp = { steer: Math.max(-1, Math.min(1, e * 2.5)), throttle: c.u < vm ? 1 : 0, brake: c.u > vm + 1.5 ? 0.8 : 0 };
    if (drift && i % 180 > 150) { inp.handbrake = true; inp.steer = inp.steer < 0 ? -1 : 1; }
    Phys.step(c, inp, 1 / 60);
    h.push({ x: c.x, z: c.z, yaw: c.yaw, roll: 0, pitch: 0, steer: 0, speed: Math.hypot(c.vx, c.vz), prog: c.prog, spin: 0, vx: c.vx, vz: c.vz, r: c.r });
    var o = h[i - k];
    if (i > 200 && o && o.speed > 8) { var x = Net.extrapolate(o, age, T); E.push(Math.hypot(x.x - c.x, x.z - c.z)); }
  }
  E.sort(function (a, b) { return a - b; });
  return { p50: E[E.length >> 1], p95: E[Math.floor(E.length * 0.95)], max: E[E.length - 1] };
}
[[false, 0.1, 0.25], [true, 0.1, 0.25], [true, 0.2, 0.5]].forEach(function (c) {
  var W = { p50: 0, p95: 0, max: 0 };
  Sim.TRACKS.forEach(function (s) { var r = lap(s, c[0], c[1]); Object.keys(W).forEach(function (k) { W[k] = Math.max(W[k], r[k]); }); });
  ok(W.p95 < c[2], 'Voraussage ' + c[1] * 1000 + ' ms, ' + (c[0] ? 'mit Drifts' : 'saubere Runde') + ' (schlechteste Strecke): Mitte ' + W.p50.toFixed(2) + ' m, 95 % ' + W.p95.toFixed(2) + ' m, größter ' + W.max.toFixed(2) + ' m');
});
console.log(fails ? fails + ' Fehler' : 'alles ok');
process.exit(fails ? 1 : 0);
