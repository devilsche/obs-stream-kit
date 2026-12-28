/* Car Drive: Fahrgeräusche aus echten Aufnahmen (assets/sounds/drive/, gebaut von scripts/build_drive_sounds.py,
 * Quellen dort in CREDITS.md). Ersetzt an einem CarRaceSound-Objekt die erzeugten Klänge crash, thud, skid, scrape,
 * rumble, wind und tyres; bis die Dateien geladen sind (oder wenn eine fehlt), bleiben die erzeugten.
 *
 *   var D = CarDriveSounds.create(snd[, { base }])     null ohne Klang
 *   D.ready             Promise: true = Aufnahmen aktiv
 *   snd.crash(level)    Auto ↔ Auto 0..1: leicht/mittel/schwer, zufällige Aufnahme (nie zweimal dieselbe), ab 0,6 Glas
 *   snd.thud(heavy, v)  Leitplanke, v = Aufprall in m/s
 *   snd.rumble(level, soil)   soil 'gravel' | 'grass' (Gras: dumpfer und leiser)
 *   D.room(on)          Hall der Halle
 */
(function (root) {
  'use strict';
  var BASE = (function () {
    var s = root.document && root.document.currentScript && root.document.currentScript.src;
    return s ? s.replace(/js\/[^/]*$/, 'assets/sounds/drive/') : 'assets/sounds/drive/';
  })();
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  function create(snd, opts) {
    if (!snd || !snd.ctx || !root.fetch) return null;
    var ctx = snd.ctx, base = (opts && opts.base) || BASE, shots = {}, loops = {}, lastPick = {}, lastHit = -1, D = {};
    function get(f) {
      return root.fetch(base + f).then(function (r) { if (!r.ok) throw new Error(f + ' HTTP ' + r.status); return r.arrayBuffer(); })
        .then(function (b) { return ctx.decodeAudioData(b); });
    }
    function shot(kind, gain, rate) {
      var l = shots[kind], i = Math.floor(Math.random() * l.length);
      if (i === lastPick[kind]) i = (i + 1) % l.length;
      lastPick[kind] = i;
      var s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = l[i]; s.playbackRate.value = rate * (0.94 + 0.12 * Math.random()); g.gain.value = gain;
      s.connect(g); g.connect(snd.master); s.start();
    }
    // Dauerklang: Schleife → Tiefpass → Pegel; läuft erst ab dem ersten Bedarf
    function loop(name) {
      var o = loops[name];
      if (!o.g) {
        var s = ctx.createBufferSource(); o.g = ctx.createGain(); o.lp = ctx.createBiquadFilter();
        s.buffer = o.b; s.loop = true; s.loopStart = o.ls; s.loopEnd = o.le; o.s = s;
        o.lp.type = 'lowpass'; o.lp.frequency.value = 18000; o.g.gain.value = 0;
        s.connect(o.lp); o.lp.connect(o.g); o.g.connect(snd.master); s.start(0, o.ls + Math.random() * (o.le - o.ls));
      }
      return o;
    }
    function set(name, gain, rate, cut, tc) {
      if (!loops[name].g && gain <= 0) return;
      var o = loop(name), t = ctx.currentTime;
      o.g.gain.setTargetAtTime(gain, t, tc || 0.08);
      if (rate) o.s.playbackRate.setTargetAtTime(rate, t, 0.12);
      if (cut) o.lp.frequency.setTargetAtTime(cut, t, 0.1);
    }
    function hit(level) {
      var t = ctx.currentTime;
      if (level <= 0 || t - lastHit < 0.12) return;
      lastHit = t;
      shot(level < 0.2 ? 'light' : level < 0.5 ? 'mid' : 'heavy', 0.2 + 0.38 * level, 1.05 - 0.12 * level);
      if (level > 0.6) shot('glass', 0.2 * level, 1);
    }
    function activate() {
      snd.silence();
      snd.crash = function (level) { hit(clamp(level || 0, 0, 1)); };
      // Nitro: Gasstoß (Zischen, das abfällt) + tiefes Fauchen über die Schubdauer – ohne Pfeifton
      snd.nitro = function () {
        var t = ctx.currentTime, b = ctx.createBuffer(1, Math.round(ctx.sampleRate * 2.4), ctx.sampleRate), d = b.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        [['bandpass', 5200, 2400, 0.5, 0.11, 0.015, 0.7], ['bandpass', 420, 260, 0.8, 0.3, 0.12, 2.1]].forEach(function (x) {
          var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
          s.buffer = b; f.type = x[0]; f.Q.value = x[3];
          f.frequency.setValueAtTime(x[1], t); f.frequency.exponentialRampToValueAtTime(x[2], t + x[6]);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(x[4], t + x[5]);
          g.gain.setTargetAtTime(0.0001, t + x[5] + 0.05, x[6] / 4);
          s.connect(f); f.connect(g); g.connect(snd.master); s.start(t); s.stop(t + x[6] + 0.2);
        });
      };
      snd.thud = function (heavy, v) { hit(clamp((v != null ? v : heavy ? 8 : 3) / 18, 0.05, 1) * 0.9); };
      // leichtes Rutschen: heller, leiser Reifen; quer: der zweite, kreischende dazu
      snd.skid = function (level) {
        level = clamp(level || 0, 0, 1);
        var b = clamp((level - 0.45) / 0.55, 0, 1);
        set('skid1', 0.16 * level * (1 - 0.5 * b), 0.92 + 0.14 * level, 0, level > 0 ? 0.06 : 0.12);
        set('skid2', 0.14 * b, 0.9 + 0.12 * level, 0, level > 0 ? 0.08 : 0.12);
      };
      snd.scrape = function (level) {
        level = clamp(level || 0, 0, 1);
        set('scrape1', 0.24 * Math.min(level, 1 - 0.6 * level), 0.95 + 0.2 * level, 0, level > 0 ? 0.03 : 0.09);
        set('scrape2', 0.28 * level * level, 0.9 + 0.2 * level, 0, level > 0 ? 0.03 : 0.09);
      };
      snd.rumble = function (level, soil) {
        level = clamp(level || 0, 0, 1);
        var grass = soil === 'grass';
        set('gravel', (grass ? 0.16 : 0.2) * level, (grass ? 0.8 : 0.9) + 0.25 * level, grass ? 700 : 14000);
      };
      snd.wind = function (level) {
        level = clamp(level || 0, 0, 1.3);
        set('wind', 0.18 * Math.pow(level, 2.2), 0.85 + 0.3 * level, 700 + 5500 * level * level, 0.12);
      };
      snd.tyres = function (level) {
        level = clamp(level || 0, 0, 1.3);
        set('road', 0.09 * Math.pow(level, 1.2), 0.75 + 0.45 * level, 0, 0.1);
      };
    }
    // Hall: kurze, dichte Fahne aus abklingendem Rauschen (große Halle, ~1,6 s), über den Begrenzer mit ausgegeben
    var wet = null;
    D.room = function (on) {
      if (!wet && on && snd.out) {
        var n = Math.round(ctx.sampleRate * 1.6), b = ctx.createBuffer(2, n, ctx.sampleRate), cv = ctx.createConvolver();
        for (var c = 0; c < 2; c++) { var d = b.getChannelData(c), lp = 0; for (var i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.35; d[i] = lp * Math.pow(1 - i / n, 3.5); } }
        cv.buffer = b; wet = ctx.createGain(); wet.gain.value = 0;
        snd.master.connect(cv); cv.connect(wet); wet.connect(snd.out);
      }
      if (wet) wet.gain.setTargetAtTime(on ? 0.35 : 0, ctx.currentTime, 0.2);
    };
    D.ready = root.fetch(base + 'bank.json').then(function (r) { if (!r.ok) throw new Error('bank.json HTTP ' + r.status); return r.json(); }).then(function (bank) {
      var jobs = [];
      Object.keys(bank.shots).forEach(function (k) { shots[k] = []; bank.shots[k].forEach(function (f, i) { jobs.push(get(f).then(function (b) { shots[k][i] = b; })); }); });
      Object.keys(bank.loops).forEach(function (k) { var o = bank.loops[k]; jobs.push(get(o.f).then(function (b) { loops[k] = { b: b, ls: o.ls, le: o.le }; })); });
      return Promise.all(jobs);
    }).then(function () { activate(); return true; }).catch(function (e) { if (root.console) console.warn('Drive sounds: ' + e.message + ' – synthetic sounds stay'); return false; });
    return D;
  }
  root.CarDriveSounds = { create: create };
})(window);
