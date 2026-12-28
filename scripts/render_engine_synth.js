#!/usr/bin/env node
/* Hörproben des berechneten Motorklangs (js/car-engine-synth.js) + Klangfarbe aus den echten Aufnahmen.
 *   node scripts/render_engine_synth.js <zielordner> [typ …]
 * 1) fährt je Motorart die Drehzahlkurve eines echten Hochlaufs (assets/sounds/engines) nach, vergleicht das mittlere
 *    Spektrum in Terzbändern und leitet daraus ein FIR ab (Unterschied höchstens ±14 dB, v8t/f1 ±22), Pegel auf −20 dBFS wie die
 *    Aufnahmen; Vorlage ist der Hochlauf mit dem größten Drehzahlbereich
 * 2) schreibt <typ>-synth.wav (Leerlauf, Gasstöße, Durchbeschleunigen mit Schalten, Gas weg), <typ>-echt.wav und
 *    <typ>-nachgefahren.wav (derselbe Hochlauf echt und berechnet) sowie eq.json. Braucht ffmpeg.
 *    Ins Spiel: cp <zielordner>/eq.json assets/sounds/engines/synth-eq.json
 */
'use strict';
var fs = require('fs'), path = require('path'), cp = require('child_process');
var Y = require('../js/car-engine-synth.js'), R = path.join(__dirname, '../assets/sounds/engines/'), SR = 44100;
var bank = JSON.parse(fs.readFileSync(R + 'bank.json')), out = process.argv[2], types = process.argv.slice(3);
if (!types.length) types = Object.keys(Y.TYPES);
fs.mkdirSync(out, { recursive: true });
function wav(f, x) {
  var m = 1e-6, i; for (i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
  var b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (i = 0; i < x.length; i++) b.writeInt16LE(Math.round(x[i] / m * 0.85 * 32767), 44 + i * 2);
  fs.writeFileSync(path.join(out, f), b);
}
function decode(f) { var r = cp.execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); return new Float32Array(r.buffer.slice(r.byteOffset, r.byteOffset + r.length)); }
function fft(re, im) {
  var n = re.length, i, j = 0, k, len;
  for (i = 1; i < n; i++) { var bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (len = 2; len <= n; len <<= 1) for (i = 0; i < n; i += len) for (k = 0; k < len / 2; k++) {
    var a = -2 * Math.PI * k / len, c = Math.cos(a), s = Math.sin(a), p = i + k, q = p + len / 2, xr = re[q] * c - im[q] * s, xi = re[q] * s + im[q] * c;
    re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi;
  }
}
// Terzband-Pegel (dB), 50 Hz … 12,5 kHz
var FC = []; for (var f0 = 50; f0 < 13000; f0 *= Math.pow(2, 1 / 3)) FC.push(f0);
function bands(x) {
  var n = 4096, P = new Float64Array(n / 2), c = 0;
  for (var a = 0; a + n <= x.length; a += n / 2) { var re = new Float64Array(n), im = new Float64Array(n); for (var i = 0; i < n; i++) re[i] = x[a + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); fft(re, im); for (i = 0; i < n / 2; i++) P[i] += re[i] * re[i] + im[i] * im[i]; c++; }
  return FC.map(function (f) { var lo = Math.max(1, Math.floor(f / 1.122 * n / SR)), hi = Math.max(lo + 1, Math.ceil(f * 1.122 * n / SR)), e = 0; for (var i = lo; i < hi && i < n / 2; i++) e += P[i]; return 10 * Math.log10(e / c / (hi - lo) + 1e-12); });
}
function follow(type, pts, len, eq) {
  var e = Y.create(type, SR, 7, eq && eq.h, eq && eq.lv), y = new Float32Array(len), B = 128;
  for (var i = 0; i + B <= len; i += B) { var t = i / SR, k = 0; while (k < pts.length - 2 && pts[k + 1][0] < t) k++; var a = pts[k], b = pts[k + 1], u = Math.max(0, Math.min(1, (t - a[0]) / Math.max(1e-3, b[0] - a[0]))); e.render(y.subarray(i, i + B), B, a[1] + (b[1] - a[1]) * u, 1); }
  return y;
}
function firFrom(gain) {     // minimalphasig über das Cepstrum, 96 Stützstellen
  var n = 1024, re = new Float64Array(n), im = new Float64Array(n), i;
  for (i = 0; i <= n / 2; i++) {
    var f = Math.max(FC[0], Math.min(FC[FC.length - 1], i * SR / n)), p = Math.log(f / FC[0]) / Math.log(2) * 3, k = Math.min(FC.length - 2, Math.floor(p)), g = gain[k] + (gain[k + 1] - gain[k]) * Math.min(1, p - k);
    re[i] = g * Math.LN10 / 20; if (i && i < n / 2) re[n - i] = re[i];
  }
  fft(re, im); for (i = 0; i < n; i++) { re[i] /= n; im[i] = 0; if (i > 0 && i < n / 2) re[i] *= 2; else if (i > n / 2) re[i] = 0; }
  fft(re, im); for (i = 0; i < n; i++) { var m = Math.exp(re[i]), a = im[i]; re[i] = m * Math.cos(a); im[i] = -m * Math.sin(a); }
  fft(re, im); var h = []; for (i = 0; i < 96; i++) h.push(re[i] / n * (i > 64 ? 0.5 + 0.5 * Math.cos((i - 64) / 32 * Math.PI) : 1)); return h;
}
function drive(type, eq) {
  var S = bank.types[type], idle = S.idle || 800, red = S.red, e = Y.create(type, SR, 3, eq.h, eq.lv), B = 128, parts = [], rpm = idle, load = 0;
  function run(sec, fn) { var n = Math.round(sec * SR / B); for (var i = 0; i < n; i++) { var r = fn(i / n, i * B / SR); rpm = r[0]; load += (r[1] - load) * 0.12; parts.push(e.render(new Float32Array(B), B, rpm, load)); } }
  run(1.5, function () { return [idle, 0]; });
  [0.6, 0.8].forEach(function (h) { var r0 = rpm; run(0.4, function (u) { return [r0 + (red * h - r0) * Math.pow(u, 0.8), 1]; }); r0 = rpm; run(0.9, function (u) { return [idle + (r0 - idle) * Math.exp(-3.2 * u), 0]; }); });
  var r1 = idle * 1.6, G = [1.6, 2.2, 2.9, 3.4];
  G.forEach(function (sec, g) {
    var a = g ? red * 0.95 * [0, 0.62, 0.7, 0.76][g] : r1, from = rpm;
    run(0.14, function (u) { return [from + (a - from) * u, g ? 0.05 : 0.6]; });
    run(sec, function (u) { return [a + (red * 0.95 - a) * (1 - Math.pow(1 - u, 1.5)), 1]; });
  });
  var top = rpm; run(2.6, function (u) { return [top * (1 - 0.55 * u), 0]; });
  var y = new Float32Array(parts.length * B); parts.forEach(function (p, i) { y.set(p, i * B); }); return y;
}
// v8t: eigene Aufnahme statt des breiteren, aber geliehenen Rennmotors; v8t/f1 dürfen stärker abweichen
var eqs = {}, SRC = { v8t: 659560 }, WIDE = { v8t: 22, f1: 22 };
types.forEach(function (type) {
  var on = (bank.types[type] || {}).on || [], best = on.filter(function (x) { return !SRC[type] || x.src === SRC[type]; }).sort(function (a, b) { return (b.pts[b.pts.length - 1][1] - b.pts[0][1]) - (a.pts[a.pts.length - 1][1] - a.pts[0][1]); })[0];
  if (!best) return;
  var LIM = WIDE[type] || 14;
  var x = decode(R + (best.f || best.file)), y = follow(type, best.pts, x.length), ba = bands(x), bb = bands(y), d = ba.map(function (v, i) { return v - bb[i]; });
  var mean = d.slice(3, 20).reduce(function (a, b) { return a + b; }, 0) / 17; d = d.map(function (v) { return Math.max(-LIM, Math.min(LIM, v - mean)); });
  var sm = d.map(function (v, i) { return (d[Math.max(0, i - 1)] + 2 * v + d[Math.min(d.length - 1, i + 1)]) / 4; });
  // Pegel messen und auf Zielwerte bringen: Vollgas −17 dBFS (unten etwas leiser), Schub/Leerlauf rund 6 dB darunter
  var h = firFrom(sm).map(function (v) { return +v.toFixed(5); }), B = bank.types[type], lv = { rpm: [B.idle, B.red * 0.5, B.red], load: [0, 0.3, 0.6, 1], db: [] };
  var AIM = [[-23, -24, -22.5], [-22.5, -21, -20], [-22, -19.5, -18], [-20, -17.5, -16]];
  lv.load.forEach(function (ld, a) {
    lv.db.push(lv.rpm.map(function (r, b) {
      var e = Y.create(type, SR, 5, h), z = e.render(new Float32Array(SR), SR, r, ld).subarray(SR / 5), q = 0;
      for (var i = 0; i < z.length; i++) q += z[i] * z[i];
      return +(AIM[a][b] - 10 * Math.log10(q / z.length + 1e-12)).toFixed(1);
    }));
  });
  eqs[type] = { h: h, lv: lv };
  var y2 = follow(type, best.pts, x.length, eqs[type]), bc = bands(y2), e0 = 0, e1 = 0, mc = 0; bc.forEach(function (v, i) { mc += (ba[i] - v) / bc.length; }); d.forEach(function (v, i) { e0 += Math.abs(v) / d.length; e1 += Math.abs(ba[i] - bc[i] - mc) / d.length; });
  wav(type + '-echt.wav', x); wav(type + '-nachgefahren.wav', y2);
  var t0 = Date.now(), z = drive(type, eqs[type]), cpu = (Date.now() - t0) / (z.length / SR) / 10;
  wav(type + '-synth.wav', z);
  console.log(type, 'Vorlage', best.src, best.pts[0][1] + '–' + best.pts[best.pts.length - 1][1], 'U/min | Abweichung Terzbänder', e0.toFixed(1), '→', e1.toFixed(1), 'dB | Rechenzeit', cpu.toFixed(1), '% eines Kerns');
});
fs.writeFileSync(path.join(out, 'eq.json'), JSON.stringify(eqs));
