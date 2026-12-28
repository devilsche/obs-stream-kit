/* Race – Klangprozessoren für das AudioWorklet: Motor je Auto (engines.js) und Endbegrenzer. Geladen von audio.js. */
import { createEngine, createLimiter } from './engines.js';
const K = 'k-rate', par = (name, defaultValue, minValue, maxValue) => ({ name, defaultValue, minValue, maxValue, automationRate: K });
registerProcessor('race-engine', class extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [par('rpm', 800, 0, 20000), par('load', 0, 0, 1), par('ex', 1, 0, 2), par('fr', 1, 0, 2), par('on', 0, 0, 1)]; }
  constructor(o) { super(); const p = o.processorOptions; this.mk = () => createEngine(p.type, sampleRate, p); this.e = this.mk(); this.live = true; this.port.onmessage = (m) => { if (m.data === 'stop') { this.live = false; this.e = this.mk = null; } else if (m.data.shift) this.e.shift(m.data.shift); }; }
  process(inp, out, q) {
    if (!this.live) return false;   // der Motor ist schon freigegeben, der Browser räumt beendete Stimmen erst viel später ab
    const y = out[0][0]; if (!y || !this.live) return this.live; if (q.on[0] < 0.001) return true;     // stumme Stimme kostet nichts
    this.e.render(y, y.length, Math.max(200, q.rpm[0]), q.load[0], q.ex[0], q.fr[0]); let s = 0; for (let i = 0; i < y.length; i++) s += y[i];
    if (!Number.isFinite(s)) { y.fill(0); this.e = this.mk(); this.port.postMessage('nan'); }           // ein ungültiger Wert bliebe in jedem Filter dahinter hängen
    return true;
  }
});
registerProcessor('race-limiter', class extends AudioWorkletProcessor {
  constructor() { super(); this.l = createLimiter(sampleRate); this.n = 0; this.port.onmessage = () => { this.port.postMessage({ min: this.l.min, peak: this.l.peak, bad: this.l.bad }); this.l.min = 1; this.l.peak = 0; }; }
  process(inp, out) { const i = inp[0], o = out[0]; if (i.length) this.l.run(i[0], i[1] || i[0], o[0], o[1] || o[0], o[0].length); else this.l.run(null, null, o[0], o[1] || o[0], o[0].length); return true; }
});
