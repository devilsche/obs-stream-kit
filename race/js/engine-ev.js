/* Race – Klang eines Elektroantriebs (VW ID. Buzz): permanenterregter Motor, Wechselrichter und Getriebe mit nur einem Gang.
 * Gleiche Schnittstelle wie createEngine in engines.js; läuft im AudioWorklet und in Node (scripts/check_race_sound.mjs).
 *
 * Kein Verbrenner: im Stand still, kein Leerlauf, kein Schaltruck. Die Töne sind Ordnungen (Schwingungen je Motorumdrehung):
 *   23 und 46     erste Zahnradstufe (Ritzel mit 23 Zähnen), 5.9 und 11.8 die zweite Stufe hinter der ersten Übersetzung
 *   24 und 48     Drehmomentwelligkeit (vier Polpaare, 48 Nuten), 4 = Grundschwingung des Drehfelds
 * dazu der Takt des Wechselrichters bei 9 kHz mit Seitenbändern (leise, vor allem beim Anfahren) und Rauschen von Kühlung und Lagern.
 * Unter Last pfeift er, im Schub (Rückgewinnung) leiser und dunkler. Gehäuse und Bodenblech haben feste Eigenschwingungen: der Ton
 * wandert mit dem Tempo hindurch und wird dabei lauter und leiser – das unterscheidet ihn von einem Summton aus dem Rechner. */
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const EV = { idle: 200, red: 16000 };
// Ordnung, Stärke unter Last, im Schub, Schwankung je Umdrehung (Rundlauf der Zahnräder), Eckfrequenz (Hz): darüber schluckt die Kapselung
const TONES = [[5.9, 0.62, 0.4, 0.12, 2600], [11.8, 0.3, 0.17, 0.1, 3000], [17.7, 0.13, 0.07, 0.1, 3200], [23, 0.34, 0.16, 0.14, 3000], [46, 0.12, 0.05, 0.1, 3600], [24, 0.26, 0.11, 0.03, 3200], [48, 0.1, 0.04, 0.03, 4200], [4, 0.42, 0.16, 0.04, 1200], [8, 0.16, 0.06, 0.04, 1600]];
const BODY = [[185, 5, 1.1], [430, 3.5, 0.55], [910, 5, 0.7], [1680, 8, 0.6], [2900, 9, 0.4]];   // Hz, Güte, Anteil

export function createEv(sr, o = {}) {
  const red = o.red || EV.red, idle = o.idle || EV.idle, N = TONES.length; let s = (o.seed | 0) || 12345; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; };
  const ph = Float64Array.from(TONES, () => rnd()), am = new Float64Array(N), to = new Float64Array(N), st = new Float64Array(N), R = BODY.map(([f, q, g]) => { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q); return { b: al / (1 + al), a1: -2 * Math.cos(w) / (1 + al), a2: (1 - al) / (1 + al), g, x1: 0, x2: 0, y1: 0, y2: 0 }; });
  let rpm = 0, load = 0, rot = rnd(), pw = rnd(), fe = 0, lp = 0, bp = 0, bl = 0, w1 = 0, slow = 0, dc = 0, first = true;
  function render(out, n, rpm1, load1, ex = 1, fr = 1) {
    rpm1 = clamp(rpm1, 0, 20000); load1 = clamp(load1, 0, 1); if (first) { rpm = rpm1; load = load1; first = false; }
    const x = clamp(rpm1 / red, 0, 1.2), roll = clamp((rpm1 - idle) / 900, 0, 1), regen = 0.6 * (1 - load1) * clamp((x - 0.06) * 5, 0, 1), dr = (rpm1 - rpm) / n, dl = (load1 - load) / n, mix = 0.45 * ex + 0.65 * fr;
    // Lautstärke steigt mit Drehmoment und Drehzahl; ganz oben ist weniger Moment da, der Ton bleibt aber hell
    for (let k = 0; k < N; k++) { const [q, a, b, , fc] = TONES[k], f = q * rpm1 / 60, hp = f / (f + 60), cut = 1 / (1 + (f / fc) ** 2), up = f < sr * 0.44 ? 1 : 0; to[k] = (a * load1 * (0.75 + 0.25 * x) + b * regen + 0.05 * x) * hp * cut * up * roll; st[k] = (to[k] - am[k]) / n; }
    const pwm = 0.02 * load1 * roll * clamp(1 - x * 2.2, 0, 1) * (sr > 24000 ? 1 : 0), hiss = (0.012 + 0.15 * x * x + 0.05 * load1 * x) * roll, kn = 2 * Math.sin(Math.PI * Math.min(0.2, (500 + 2600 * x) / sr)), G = (0.11 + 0.12 * x) * mix;
    for (let i = 0; i < n; i++) {
      rpm += dr; load += dl; const wn = rnd() * 2 - 1; slow += (wn - slow) * 0.0006; const u = rpm / 60 / sr * (1 + slow * 0.05); rot += u; if (rot >= 1) rot -= 1;
      const c1 = Math.sin(6.283185307 * rot), c2 = Math.sin(12.56637061 * rot + 1); let y = 0;
      for (let k = 0; k < N; k++) { am[k] += st[k]; let p = ph[k] + TONES[k][0] * u; if (p >= 1) p -= 1; ph[k] = p; y += Math.sin(6.283185307 * p) * am[k] * (1 + TONES[k][3] * (c1 + 0.6 * c2)); }
      if (pwm > 0) { fe += 8 * u; if (fe >= 1) fe -= 1; pw += 9000 / sr; if (pw >= 1) pw -= 1; y += Math.sin(6.283185307 * pw) * Math.cos(6.283185307 * fe) * pwm; }
      bp += kn * (wn - bl - bp * 0.9); bl += kn * bp; w1 += (wn - w1) * 0.02; const h = (bp * 0.8 + w1 * 2.2) * hiss; y += h;
      let z = y * 0.4; for (let k = 0; k < 5; k++) { const r = R[k], v = r.b * (y - r.x2) - r.a1 * r.y1 - r.a2 * r.y2 + 1e-18; r.x2 = r.x1; r.x1 = y; r.y2 = r.y1; r.y1 = v; z += v * r.g * 1.5; }
      z *= G; dc += (z - dc) * 0.002; z -= dc; lp += (z - lp) * 0.75; out[i] = lp / (1 + 0.25 * Math.abs(lp));
    }
    rpm = rpm1; load = load1; for (let k = 0; k < N; k++) am[k] = to[k]; return out;
  }
  return { type: 'ev', idle, red, render, shift() { /* ein Gang */ }, info: () => ({}) };
}
