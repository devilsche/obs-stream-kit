/* Car Drive: Motorklang aus berechneten Zündungen (kein Zusammenkleben von Aufnahmen). Reiner Rechenkern ohne Browser-
 * Abhängigkeit – läuft im AudioWorklet und in Node (Hörproben: scripts/render_engine_synth.js).
 *
 *   var e = CarEngineSynth.create(type, sampleRate[, seed][, eq][, lv])
 *   e.render(out, n, rpm, load)    n Werte nach out (Float32Array); rpm/load werden über den Block weich angefahren
 *
 * Aufbau: Kurbelwinkel läuft mit der Drehzahl → je Zylinder ein Auspuffstoß an seinem Zündversatz (Stärke schwankt von
 * Takt zu Takt) + Strömungsrauschen im selben Takt → je Bank Krümmer und Auspuffrohr (Laufzeit mit Reflexion) →
 * Schalldämpfer → Verzerrung unter Last; dazu Ansaugung und Ventiltrieb. Gas weg: schwache Stöße, unregelmäßig, mit
 * Nachbrennern im Auspuff. eq = Klangfarbe der echten Aufnahme als FIR, lv = { rpm: [3], load: [4], db: [4][3] }
 * Pegelausgleich, damit Leerlauf und Schub hörbar bleiben (beides aus scripts/render_engine_synth.js).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.CarEngineSynth = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function even(n) { var a = []; for (var i = 0; i < n; i++) a.push(i / n); return a; }
  // fire = Zündversatz (Anteil an 720°), bank = Auspuffstrang; pipe = Rohrlänge m je Strang, refl = Reflexion,
  // muf = Dämpfer-Eckfrequenz Hz (ohne/mit Last), w = Stoßbreite °, rasp = Strömungsrauschen, drv = Verzerrung,
  // jit = Schwankung je Takt, pop = Nachbrenner im Schub, intake/mech = Ansaugung/Ventiltrieb
  var TYPES = {
    i4: { fire: even(4), bank: [0, 0, 0, 0], pipe: [2.6], refl: 0.55, muf: [1100, 3800], w: 30, rasp: 0.35, drv: 1.3, jit: 0.07, pop: 0.05, intake: 0.35, mech: 0.05 },
    t4: { fire: even(4), bank: [0, 0, 0, 0], pipe: [2.4], refl: 0.5, muf: [800, 2800], w: 38, rasp: 0.45, drv: 1.5, jit: 0.09, pop: 0.25, intake: 0.3, mech: 0.05, uneven: 0.16 },
    i6: { fire: even(6), bank: [0, 1, 0, 1, 0, 1], pipe: [2.5, 2.62], refl: 0.5, muf: [1100, 4600], w: 30, rasp: 0.35, drv: 1.5, jit: 0.05, pop: 0.1, intake: 0.4, mech: 0.05 },
    f6: { fire: even(6), bank: [0, 1, 0, 1, 0, 1], pipe: [1.2, 1.55], refl: 0.5, muf: [1300, 5600], w: 27, rasp: 0.45, drv: 1.7, jit: 0.06, pop: 0.15, intake: 0.5, mech: 0.08 },
    v6t: { fire: even(6), bank: [0, 1, 0, 1, 0, 1], pipe: [1.7, 1.95], refl: 0.5, muf: [900, 3800], w: 34, rasp: 0.5, drv: 1.8, jit: 0.07, pop: 0.3, intake: 0.3, mech: 0.05 },
    v8m: { fire: even(8), bank: [0, 1, 1, 0, 1, 0, 0, 1], pipe: [2.7, 3.0], refl: 0.58, muf: [900, 3400], w: 40, rasp: 0.4, drv: 1.8, jit: 0.1, pop: 0.2, intake: 0.3, mech: 0.05 },
    v8f: { fire: even(8), bank: [0, 1, 0, 1, 0, 1, 0, 1], pipe: [1.5, 1.66], refl: 0.5, muf: [1500, 7000], w: 25, rasp: 0.4, drv: 1.9, jit: 0.05, pop: 0.25, intake: 0.45, mech: 0.05 },
    v8t: { fire: even(8), bank: [0, 1, 1, 0, 1, 0, 0, 1], pipe: [2.3, 2.5], refl: 0.5, muf: [700, 2600], w: 42, rasp: 0.45, drv: 1.9, jit: 0.08, pop: 0.3, intake: 0.25, mech: 0.04 },
    v10: { fire: [0, 0.075, 0.2, 0.275, 0.4, 0.475, 0.6, 0.675, 0.8, 0.875], bank: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1], pipe: [1.5, 1.7], refl: 0.5, muf: [1500, 7500], w: 24, rasp: 0.4, drv: 1.9, jit: 0.05, pop: 0.2, intake: 0.5, mech: 0.05 },
    v12: { fire: even(12), bank: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], pipe: [1.7, 1.85], refl: 0.5, muf: [1500, 7500], w: 24, rasp: 0.35, drv: 1.7, jit: 0.04, pop: 0.12, intake: 0.5, mech: 0.05 },
    f1: { fire: even(6), bank: [0, 1, 0, 1, 0, 1], pipe: [0.8, 0.9], refl: 0.45, muf: [2500, 9000], w: 30, rasp: 0.5, drv: 2.2, jit: 0.04, pop: 0.2, intake: 0.4, mech: 0.05 },
    dsl: { fire: even(6), bank: [0, 0, 0, 0, 0, 0], pipe: [3.4], refl: 0.5, muf: [500, 1300], w: 46, rasp: 0.5, drv: 1.4, jit: 0.1, pop: 0, intake: 0.35, mech: 0.35 }
  };
  // Auspuffstoß über 720°: steiler Vorauslass-Stoß, danach das Ausschieben des Kolbens (breiter Buckel)
  var TN = 2048;
  function pulseTable(w) {
    var t = new Float32Array(TN + 1), m = 0, i;
    for (i = 0; i <= TN; i++) {
      var d = i / TN * 720, x = d / w;
      t[i] = x * Math.exp(1 - x) + (d > 20 && d < 220 ? 0.22 * Math.pow(Math.sin((d - 20) / 200 * Math.PI), 2) : 0);
      m += t[i];
    }
    m /= TN + 1; for (i = 0; i <= TN; i++) t[i] -= m;       // ohne Gleichanteil
    return t;
  }
  function lvGain(lv, rpm, load) {
    function at(a, x) { var i = 0; while (i < a.length - 2 && x > a[i + 1]) i++; return [i, Math.max(0, Math.min(1, (x - a[i]) / (a[i + 1] - a[i])))]; }
    var r = at(lv.rpm, rpm), l = at(lv.load, load), A = lv.db[l[0]], B = lv.db[l[0] + 1];
    var a = A[r[0]] + (A[r[0] + 1] - A[r[0]]) * r[1], b = B[r[0]] + (B[r[0] + 1] - B[r[0]]) * r[1];
    return Math.pow(10, (a + (b - a) * l[1]) / 20);
  }
  function create(type, sr, seed, eq, lv) {
    var C = TYPES[type] || TYPES.i4, N = C.fire.length, B = C.pipe.length, tab = pulseTable(C.w);
    var s = (seed | 0) || 12345; function rnd() { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; }
    var fix = [], amp = [], lastX = [], k, b;
    for (k = 0; k < N; k++) { fix.push(1 + (rnd() - 0.5) * 0.14 + (C.uneven ? (k % 2 ? C.uneven : -C.uneven) : 0)); amp.push(fix[k]); lastX.push(1); }
    var P = [];
    for (b = 0; b < B; b++) P.push({ buf: new Float32Array(8192), i: 0, d: C.pipe[b] * 2 / 480 * sr, lp: 0, m1: 0, m2: 0, hdr: new Float32Array(1024), hd: (0.0007 + 0.0005 * b) * sr });
    var ph = rnd(), rpm = 0, load = 0, n1 = 0, n2 = 0, in1 = 0, in2 = 0, mh = 0, dcx = 0, dcy = 0, popE = 0, popB = 0, wob = 0, eqB = eq ? new Float32Array(eq.length) : null, eqI = 0;
    return {
      type: type,
      render: function (out, n, rpm1, load1) {
        if (!rpm) { rpm = rpm1; load = load1; }
        var dr = (rpm1 - rpm) / n, dl = (load1 - load) / n, g0 = lv ? lvGain(lv, rpm, load) : 1, dg = lv ? (lvGain(lv, rpm1, load1) - g0) / n : 0;
        for (var i = 0; i < n; i++) {
          rpm += dr; load += dl;
          // kleine Drehzahl-Unruhe, im Leerlauf mehr
          wob += ((rnd() - 0.5) - wob) * 0.0008;
          ph += rpm * (1 + wob * (0.25 + 60 / (rpm + 200))) / 120 / sr; if (ph >= 1) ph -= 1;
          var L = 0.16 + 0.84 * load, wn = rnd() * 2 - 1, x0 = 0, x1 = 0, e0 = 0, e1 = 0, env = 0;
          n1 += (wn - n1) * 0.45; n2 += (n1 - n2) * 0.06; var hiss = n1 - n2;
          for (k = 0; k < N; k++) {
            var x = ph - C.fire[k]; if (x < 0) x += 1; if (x >= 1) x = 0;
            if (x < lastX[k]) {                                // neue Zündung: Stärke würfeln
              var J = C.jit * (1 + 2.2 * (1 - load));
              amp[k] = Math.max(0.1, fix[k] + (rnd() + rnd() - 1) * 2 * J);
              if (load < 0.15 && rpm > 2200 && rnd() < C.pop * 0.12) { popE = 0.6 + 0.8 * rnd(); popB = C.bank[k]; }
            }
            lastX[k] = x;
            var q = x * TN, j = q | 0, v = (tab[j] + (tab[j + 1] - tab[j]) * (q - j)) * amp[k];
            if (C.bank[k]) { x1 += v; if (v > 0) e1 += v; } else { x0 += v; if (v > 0) e0 += v; }
          }
          var y = 0;
          for (b = 0; b < B; b++) {
            var p = P[b], u = (b ? x1 : x0) * L, ev = b ? e1 : e0; env += ev;
            u += hiss * ev * C.rasp * (0.25 + 0.75 * load) * (0.6 + rpm / 9000);
            if (popE > 0.001 && popB === b) { u += wn * popE * 2.2; popE *= 1 - 90 / sr; }
            // Rohr: Hin- und Rückweg, am offenen Ende gedreht und gedämpft zurück
            // (−1e−13 + 8192 rundet auf 8192 = hinter dem Puffer → NaN, das legt den ganzen Ton still: v8m bei 48 kHz)
            var r = p.i - p.d; if (r < 0) r += 8192; if (r >= 8192) r = 0; var ri = r | 0, rf = r - ri, bk = p.buf[ri] + (p.buf[(ri + 1) & 8191] - p.buf[ri]) * rf;
            p.lp += (bk - p.lp) * 0.38;
            var w = u - C.refl * p.lp; p.buf[p.i] = w; p.i = (p.i + 1) & 8191;
            // Schalldämpfer: zweipoliger Tiefpass, unter Last offener
            var fc = C.muf[0] + (C.muf[1] - C.muf[0]) * load * (0.45 + 0.55 * Math.min(1, rpm / 6000)), a = 1 - Math.exp(-2 * Math.PI * fc / sr);
            p.m1 += (w - p.m1) * a; p.m2 += (p.m1 - p.m2) * a;
            y += p.m2 + 0.12 * load * (w - p.m1);
          }
          // Ansaugung: Rauschen und Stöße durch den Luftkasten (Resonanz ~ 250 Hz)
          var ia = (hiss * 0.8 * env - (x0 + x1) * 0.5) * C.intake * load, wr = 2 * Math.PI * 260 / sr;
          in1 += wr * (ia - in1 * 0.55 - in2); in2 += wr * in1;
          y += in1 * 0.8;
          mh += (wn - mh) * 0.5; y += (wn - mh) * C.mech * (0.25 + env * 0.4) * 0.5;
          // Verzerrung (heißes Gas): unter Last bissiger
          var g = C.drv * (0.5 + 0.7 * load) / Math.sqrt(N); y = Math.tanh(y * g * 1.6);
          dcy = y - dcx + 0.997 * dcy; dcx = y; y = dcy;
          if (eqB) {
            eqB[eqI] = y; var acc = 0, M = eq.length, z = eqI;
            for (j = 0; j < M; j++) { acc += eq[j] * eqB[z]; if (--z < 0) z = M - 1; }
            eqI = (eqI + 1) % M; y = acc;
          }
          g0 += dg; out[i] = y * g0;
        }
        return out;
      }
    };
  }
  return { create: create, TYPES: TYPES };
});
// Im AudioWorklet (js/car-engine-audio.js, opts.synth): Drehzahl und Last als Parameter, ein Kanal
if (typeof registerProcessor === 'function') {
  registerProcessor('car-engine-synth', class extends AudioWorkletProcessor {
    static get parameterDescriptors() {
      return [{ name: 'rpm', defaultValue: 800, minValue: 0, maxValue: 20000, automationRate: 'k-rate' }, { name: 'load', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }];
    }
    constructor(o) {
      super();
      const p = o.processorOptions || {};
      this.mk = () => globalThis.CarEngineSynth.create(p.type, sampleRate, p.seed, p.eq, p.lv); this.e = this.mk(); this.on = true;
      this.port.onmessage = () => { this.on = false; };
    }
    process(inp, out, par) {
      const y = out[0][0]; if (!y) return this.on;
      this.e.render(y, y.length, Math.max(300, par.rpm[0]), par.load[0]);
      // Sicherung: ein ungültiger Wert würde über den gemeinsamen Kompressor alle Klänge stumm schalten → Block still, neu anfangen
      let sum = 0; for (let i = 0; i < y.length; i++) sum += y[i];
      if (!Number.isFinite(sum)) { y.fill(0); this.e = this.mk(); }
      return this.on;
    }
  });
}
