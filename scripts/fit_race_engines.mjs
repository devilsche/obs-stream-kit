#!/usr/bin/env node
/* Race – Motormodell (race/js/engines.js) an echte Aufnahmen anpassen und messen. Braucht ffmpeg.
 *   node scripts/fit_race_engines.mjs fit <typ …> [--n 300]      Modellwerte suchen, Klangfarbe und Pegel bestimmen → <cache>/fit/<typ>.json
 *   node scripts/fit_race_engines.mjs data                       alle <cache>/fit/*.json in race/js/engines.js eintragen (Block DATA)
 *   node scripts/fit_race_engines.mjs compare                    Tabelle: Abweichung Modell ↔ Aufnahme je Motorart (auch altes Modell)
 *   node scripts/fit_race_engines.mjs wav <ordner> [typ …]       Hörproben: Aufnahme, Modell auf derselben Drehzahlkurve, Fahrt
 * Vergleichsaufnahmen: scripts/race_engine_refs.json (Freesound, Drehzahlverlauf aus der Spektralspur); sie werden nur gemessen und
 * nicht mit ausgeliefert. Zwischenspeicher: RACE_SOUND_CACHE oder data/fx-sounds-src.
 *
 * Gemessen wird je Aufnahme: Pegel der halben Ordnungen (½ × Umdrehung) gegen ihre Umgebung – das Muster, an dem man einen Motor
 * erkennt –, Abstand der Linien zum Rauschen dazwischen je Oktave und die Terzbänder. */
import fs from 'fs'; import path from 'path'; import cp from 'child_process'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
import { createEngine, TYPES, DATA, BANDS, RPMS, LOADS } from '../race/js/engines.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..'), CACHE = process.env.RACE_SOUND_CACHE || path.join(ROOT, 'data/fx-sounds-src'), SR = 44100, OLD = createRequire(import.meta.url)('../js/car-engine-synth.js');
const REFS = JSON.parse(fs.readFileSync(path.join(HERE, 'race_engine_refs.json'))), OEQ = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/sounds/engines/synth-eq.json')));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);

export function fft(re, im) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const h = len / 2, c = tw(len); for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const p = i + k, q = p + h, xr = re[q] * c[2 * k] - im[q] * c[2 * k + 1], xi = re[q] * c[2 * k + 1] + im[q] * c[2 * k]; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; } }
}
const TW = {}; function tw(l) { if (!TW[l]) { const a = TW[l] = new Float64Array(l); for (let k = 0; k < l / 2; k++) { a[2 * k] = Math.cos(2 * Math.PI * k / l); a[2 * k + 1] = -Math.sin(2 * Math.PI * k / l); } } return TW[l]; }
const HN = {}; function hann(n) { return HN[n] || (HN[n] = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n))); }
export function power(x, a, n) { const re = new Float64Array(n), im = new Float64Array(n), w = hann(n); for (let i = 0; i < n; i++) re[i] = (x[a + i] || 0) * w[i]; fft(re, im); const P = new Float64Array(n / 2); for (let i = 0; i < n / 2; i++) P[i] = re[i] * re[i] + im[i] * im[i]; return P; }
export function decode(f, ss, dur) { const r = cp.execFileSync('ffmpeg', ['-v', 'error', ...(ss != null ? ['-ss', String(ss), '-t', String(dur)] : []), '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); return new Float32Array(r.buffer.slice(r.byteOffset, r.byteOffset + r.length)); }
export function wav(f, x, norm = true) { let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); if (!norm) m = 0.89; const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(clamp(x[i] / m * 0.89, -1, 1) * 32767), 44 + i * 2); fs.writeFileSync(f, b); }
const at = (pts, t) => { let k = 0; while (k < pts.length - 2 && pts[k + 1][0] < t) k++; const a = pts[k], b = pts[k + 1] || a; return a[1] + (b[1] - a[1]) * clamp((t - a[0]) / Math.max(1e-3, b[0] - a[0]), 0, 1); };
const TB = []; for (let f = 50; f < 12000; f *= Math.pow(2, 1 / 3)) TB.push(f);
const dB = (p) => 10 * Math.log10(p + 1e-14);

// Merkmale einer Aufnahme bzw. eines Modell-Laufs mit bekanntem Drehzahlverlauf
export function features(x, pts) {
  const lo = Math.min(...pts.map((p) => p[1])), n = lo < 1800 ? 16384 : 8192, hz = SR / n, H = 24, O = Array.from({ length: H + 1 }, () => []), F = Array.from({ length: H + 1 }, () => []), T = TB.map(() => 0), bandO = [0, 0, 0, 0, 0].map(() => []); let c = 0;
  for (let a = 0; a + n <= x.length; a += Math.max(n / 2, 3000)) {
    const P = power(x, a, n), r = at(pts, (a + n / 2) / SR); c++;
    TB.forEach((f, i) => { let e = 0, m = 0; for (let k = Math.max(1, Math.floor(f / 1.122 / hz)); k <= f * 1.122 / hz; k++) { e += P[k]; m++; } T[i] += e / m; });
    for (let h = 1; h * r / 120 < 3000; h++) { const f = h * r / 120, k = f / hz, w = Math.max(1, k * 0.012), g = r / 240 / hz; let p = 0, q = 0, m = 0; for (let i = Math.round(k - w); i <= k + w; i++) p = Math.max(p, P[i] || 0); for (const u of [k - g, k + g]) for (let i = Math.round(u - 1); i <= u + 1; i++) { q += P[i] || 0; m++; } const l = dB(p), fl = dB(q / m); if (h <= H) { O[h].push(l); F[h].push(fl); } const b = Math.floor(Math.log2(f / 60)); if (b >= 0 && b < 5) bandO[b].push(l - fl); }
  }
  const o = O.slice(1).map((v) => v.length ? mean(v) : null), env = o.map((v, i) => { const s = o.slice(Math.max(0, i - 4), i + 5).filter((z) => z != null); return dB(mean(s.map((z) => Math.pow(10, z / 10)))); });
  // Linie je Oktave: die stärksten Linien (oberes Viertel) gegen das Rauschen dazwischen
  const ton = bandO.map((v) => { if (v.length < 4) return null; v.sort((a, b) => b - a); return mean(v.slice(0, Math.ceil(v.length / 4))); });
  return { ord: o.map((v, i) => v == null ? null : v - env[i]), ton, terz: T.map((v) => dB(v / c)), n: c };
}
export function run(type, pts, len, load, opt = {}) {
  const old = opt.old, e = old ? OLD.create(type, SR, 7, OEQ[type].h, OEQ[type].lv) : createEngine(type, SR, { seed: 7, ...opt }), y = new Float32Array(len), B = 128;
  for (let i = 0; i + B <= len; i += B) { const t = i / SR; e.render(y.subarray(i, i + B), B, at(pts, t), typeof load === 'function' ? load(t) : load); } return y;
}
const refs = (type) => REFS.filter((r) => r.type === type), file = (r) => { const f = r.f ? path.join(ROOT, r.f) : path.join(CACHE, path.basename(r.src) + '.mp3'); if (!fs.existsSync(f)) { fs.mkdirSync(CACHE, { recursive: true }); cp.execFileSync('curl', ['-sfL', '-m', '100', '-A', 'Mozilla/5.0', '-o', f, 'https://cdn.freesound.org/previews/' + r.src + '-hq.mp3']); } return f; };
const cacheR = new Map(); function ref(r, max = 99) { const k = r.id + max; if (!cacheR.has(k)) { const dur = Math.min(r.dur, max), ss = r.ss + (r.dur - dur) / 2, x = decode(file(r), ss, dur), pts = r.pts.map(([t, v]) => [t - (r.dur - dur) / 2, v]); cacheR.set(k, { x, pts, feat: features(x, pts), load: r.load ?? 1 }); } return cacheR.get(k); }
// Klangfarbe ausgleichen (beste Oktavband-Kurve), dann vergleichen
const near = (f) => BANDS.map((b) => Math.max(0, 1 - Math.abs(Math.log2(f / b)))), WB = TB.map(near);
function eqFit(d) { return BANDS.map((_, b) => { let s = 0, w = 0; d.forEach((v, i) => { s += v * WB[i][b]; w += WB[i][b]; }); return w ? s / w : 0; }); }
const eqAt = (g, i) => { let s = 0, w = 0; WB[i].forEach((v, b) => { s += v * g[b]; w += v; }); return w ? s / w : 0; };
export function distance(A, B) {
  const o = [], t = []; A.ord.forEach((v, i) => { if (v != null && B.ord[i] != null) o.push(Math.abs(clamp(v, -18, 6) - clamp(B.ord[i], -18, 6))); }); A.ton.forEach((v, i) => { if (v != null && B.ton[i] != null) t.push(Math.abs(v - B.ton[i])); });
  const d = A.terz.map((v, i) => v - B.terz[i]), m = mean(d.slice(2, 20)), z = d.map((v) => v - m), g = eqFit(z), res = z.map((v, i) => v - eqAt(g, i)); return { ord: mean(o), ton: mean(t), terz: mean(z.map(Math.abs)), res: mean(res.slice(0, 22).map(Math.abs)), eq: g };
}
const score = (D) => D.ord + 0.7 * D.ton + 0.8 * D.res;
function evaluate(type, over, max) { const L = refs(type).map((r) => { const R = ref(r, max), y = run(type, R.pts, R.x.length, R.load, { over, raw: true, red: spec(type).red, idle: spec(type).idle }); return distance(R.feat, features(y, R.pts)); }); return { L, s: mean(L.map(score)) }; }
// Kenndaten für Pegeltabelle und Begrenzer
const SPEC = { v8h: [900, 8300], v8p: [1000, 9150], i6t: [850, 7500], b4a: [850, 5000], b4w: [850, 5600], d4: [850, 4600], d6: [600, 2900], i4: [900, 7250], t4: [900, 6600], i6: [800, 7800], f6: [900, 7600], v8m: [750, 6000], v8f: [1100, 8000], v6t: [950, 8000], v8t: [700, 7000], v10: [1000, 8700], v12: [1000, 8800] };
const spec = (t) => ({ idle: (SPEC[t] || [800, 7000])[0], red: (SPEC[t] || [800, 7000])[1] });
// Suchraum: [untere, obere Grenze, Schritt relativ]
// v8m ist von Hand nachgestimmt (race/js/engines.js): die Anpassung hatte den Ton durch Rauschen ersetzt (hiss 1.75, über 250 Hz 90 % Rauschen).
// Beim nächsten Lauf v8m auslassen oder die Grenze für hiss und air vorher senken.
const BOX = { un: [0.03, 0.35], w: [24, 100], push: [0.05, 1.2], x: [0, 1], refl: [0.1, 0.8], refl2: [0, 0.7], steep: [0, 0.8], hiss: [0.05, 3], hf: [350, 4000], air: [0, 1], jit: [0.02, 0.09], in: [0, 1.2], ifr: [90, 700], mech: [0.02, 1.2], knock: [0.1, 1.6], fan: [0.1, 1.2], muf0: [250, 3000], muf1: [700, 9000], pipe: [0.5, 1.6], tail: [0.5, 1.8], hdrs: [0.3, 3], drv: [0.5, 2.5] };
const get = (C, k) => k === 'muf0' ? C.muf[0] : k === 'muf1' ? C.muf[1] : k === 'pipe' || k === 'tail' || k === 'hdrs' ? 1 : C[k];
function build(type, p) { const C = TYPES[type], o = {}; for (const k in p) if (!['muf0', 'muf1', 'pipe', 'tail', 'hdrs'].includes(k)) o[k] = p[k]; o.muf = [p.muf0, Math.max(p.muf0, p.muf1)]; o.pipe = C.pipe.map((v) => v * p.pipe); o.tail = C.tail.map((v) => v * p.tail); const m = mean(C.hdr); o.hdr = C.hdr.map((v) => m + (v - m) * p.hdrs); return o; }
function fit(type, N) {
  let seed = 11; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
  const keys = Object.keys(BOX).filter((k) => get(TYPES[type], k) !== undefined), p0 = {}; keys.forEach((k) => { p0[k] = get(TYPES[type], k); }); let best = { ...p0 }, sb = evaluate(type, build(type, best), 2.4).s; const s0 = sb;
  for (let i = 0; i < N; i++) { const q = { ...best }, T = 0.5 * (1 - i / N) + 0.08, m = 1 + Math.floor(rnd() * 3); for (let j = 0; j < m; j++) { const k = keys[Math.floor(rnd() * keys.length)], [a, b] = BOX[k], u = (rnd() + rnd() - 1) * T; q[k] = clamp(b / Math.max(a, 1e-3) > 6 && a > 0 ? q[k] * Math.exp(u * 2.2) : q[k] + u * (b - a), a, b); } const s = evaluate(type, build(type, q), 2.4).s; if (s < sb) { sb = s; best = q; } }
  const over = build(type, best), E = evaluate(type, over), eq = BANDS.map((_, b) => +clamp(mean(E.L.map((l) => l.eq[b])), -16, 16).toFixed(1)); console.log(type, 'Anpassung', s0.toFixed(2), '→', sb.toFixed(2), JSON.stringify(best, (k, v) => typeof v === 'number' ? +v.toPrecision(3) : v));
  for (const k in over) over[k] = Array.isArray(over[k]) ? over[k].map((v) => +v.toPrecision(3)) : +over[k].toPrecision(3);
  const f = path.join(CACHE, 'fit'); fs.mkdirSync(f, { recursive: true }); fs.writeFileSync(path.join(f, type + '.json'), JSON.stringify({ over, eq }));
}
// Lautheit mit Ohr-Bewertung (ITU-R BS.1770: Höhen +4 dB, Tiefen gedämpft)
export function loud(x) { let a1 = 0, a2 = 0, b1 = 0, b2 = 0, s = 0; for (const v of x) { const y = 1.53090959 * v + a1; a1 = -2.65116903 * v + 1.66365511 * y + a2; a2 = 1.16916686 * v - 0.71259543 * y; const z = y + b1; b1 = -2 * y + 1.98916967 * z + b2; b2 = y - 0.98919903 * z; s += z * z; } return -0.691 + 10 * Math.log10(s / x.length + 1e-14); }
// Zielpegel: Leerlauf leise, Vollgas oben am lautesten; wirkliche Unterschiede (30 dB) auf rund 13 dB zusammengedrückt
const AIM = [[-31, -29, -26.5, -25, -24], [-29, -26, -23.5, -22, -21.5], [-27, -23.5, -21, -19.8, -19.2], [-25, -21, -19, -18, -17.5]];
function levels(type, data) { const S = spec(type); return LOADS.map((l, a) => RPMS.map((r, b) => { const e = createEngine(type, SR, { seed: 5, data: { ...data, lv: null }, over: data.over, red: S.red, idle: S.idle }), y = e.render(new Float32Array(SR * 1.3), SR * 1.3 | 0, S.idle + (S.red * 0.985 - S.idle) * r, l); const i = Math.min(3, r * 4 | 0), aim = AIM[a][i] + (AIM[a][i + 1] - AIM[a][i]) * (r * 4 - i); return +(aim - loud(y.subarray(SR * 0.3 | 0))).toFixed(1); })); }
/* Die Aufnahmen stammen von verschiedenen Mikrofonen (Handy am Auspuff, Tribüne in 100 m, Innenraum): Ordnungen und Rauschanteil sind
 * verlässlich, die Klangfarbe nur grob. Darum wird sie zu zwei Dritteln (WOHIN) auf den Verlauf gezogen, den Autos aus wenigen Metern Abstand haben
 * (Pegeldichte je Oktavband gegen 360–720 Hz), je Motorart leicht verschoben. */
const NEAR = [9, 13, 11, 4, -2, -8, -14, -21, -31], TILT = { v8h: [-2, -2, 0, 2, 2, 2, 2, 2, 2], v8p: [-4, -4, -2, 1, 2, 3, 4, 4, 4], v8f: [-3, -3, -1, 1, 2, 3, 3, 3, 3], b4a: [-8, -7, -5, -1, 1, 4, 4, 3, 2], i6t: [-4, -4, -3, 0, 2, 1, 1, 0, 0], b4w: [-1, 1, 1, 1, 0, -2, -3, -3, -3], d4: [0, 1, 1, 0, 0, 1, 1, 0, 0], d6: [4, 5, 3, 1, 0, 0, 0, 0, 0], v8m: [4, 5, 3, 1, 0, 0, -1, -1, 0], i4: [-3, -2, 0, 1, 1, 2, 2, 2, 2] };
const WOHIN = { i4: 0.8 };
function settle(type, j) {
  const S = spec(type), raw = j.eq, goal = NEAR.map((v, b) => v + ((TILT[type] || [])[b] || 0)); let eq = raw.slice();
  for (let it = 0; it < 4; it++) {
    const acc = BANDS.map(() => 0); let c = 0; for (const q of [0.35, 0.6, 0.85]) { const e = createEngine(type, SR, { seed: 5, data: { ...j, eq, lv: null }, over: j.over, red: S.red, idle: S.idle }), y = e.render(new Float32Array(44100), 44100, S.idle + (S.red - S.idle) * q, 1); for (let a = 11025; a + 8192 <= 44100; a += 4096) { const P = power(y, a, 8192); c++; BANDS.forEach((f, b) => { let e2 = 0, m = 0; for (let k = Math.ceil(f / 1.41 * 8192 / SR); k <= Math.min(4095, f * 1.41 * 8192 / SR); k++) { e2 += P[k]; m++; } acc[b] += dB(e2 / m); }); } }
    const d = acc.map((v, b) => v / c - goal[b]), m0 = (d[3] + d[4]) / 2, want = d.map((v, b) => clamp(eq[b] - (v - m0), -18, 18)); eq = eq.map((v, b) => +clamp(v + (want[b] - v) * 0.6, -18, 18).toFixed(2));
  }
  const w = WOHIN[type] || 0.66, r = raw.map((v, b) => (v - (raw[3] + raw[4]) / 2) * (1 - w) + (eq[b] - (eq[3] + eq[4]) / 2) * w); r[8] = Math.min(r[8], r[7] + 1, 3); return r.map((v) => +v.toFixed(1));
}
function data() {
  const d = path.join(CACHE, 'fit'), out = {}; for (const f of fs.readdirSync(d).sort()) { const type = f.replace('.json', ''), j = JSON.parse(fs.readFileSync(path.join(d, f))); j.eq = settle(type, j); j.idle = spec(type).idle; j.red = spec(type).red; j.lv = levels(type, j); out[type] = j; }
  const F = path.join(ROOT, 'race/js/engines.js'), s = fs.readFileSync(F, 'utf8'), body = 'export const DATA = {\n' + Object.entries(out).map(([k, v]) => `  ${k}: ${JSON.stringify(v).replace(/"(\w+)":/g, '$1: ').replace(/,/g, ', ')}`).join(',\n') + '\n};\n';
  fs.writeFileSync(F, s.replace(/(\/\* DATA-ANFANG[^\n]*\n)[\s\S]*?(\/\* DATA-ENDE)/, (_, a, b) => a + body + b)); console.log('eingetragen:', Object.keys(out).join(' '));
}
function compare() { console.log('Motorart  Aufnahme      Ordnungen  Linien/Rauschen  Terzbänder   (mittlere Abweichung in dB; „alt“ = js/car-engine-synth.js)'); for (const r of REFS) { const R = ref(r), rows = []; if (DATA[r.type]) rows.push(['neu', run(r.type, R.pts, R.x.length, R.load, spec(r.type))]); if (OEQ[r.type]) rows.push(['alt', run(r.type, R.pts, R.x.length, R.load, { old: true })]); for (const [n, y] of rows) { const D = distance(R.feat, features(y, R.pts)); console.log(r.type.padEnd(5), n, r.id.padEnd(14), D.ord.toFixed(1).padStart(6), D.ton.toFixed(1).padStart(12), D.terz.toFixed(1).padStart(14)); } } }
// Fahrt: Leerlauf, zwei Gasstöße, durchbeschleunigen mit Schalten, Begrenzer, Gas weg
export function drive(type, opt = {}) {
  const S = { ...spec(type), ...opt }, e = opt.old ? OLD.create(type, SR, 3, OEQ[type].h, OEQ[type].lv) : createEngine(type, SR, { seed: 3, ...S }), B = 128, parts = []; let rpm = S.idle, load = 0; const big = S.red < 3500, G = big ? [2.2, 2.8, 3.4] : [1.7, 2.4, 3.2, 3.6];
  const go = (sec, fn) => { const n = Math.round(sec * SR / B); for (let i = 0; i < n; i++) { const [r, l] = fn(i / n); rpm = r; load += (l - load) * 0.25; parts.push(e.render(new Float32Array(B), B, rpm, load, opt.ex ?? 1, opt.fr ?? 1)); } };
  go(2, () => [S.idle, 0]); for (const h of [0.55, 0.85]) { let r0 = rpm; go(big ? 0.6 : 0.4, (u) => [r0 + (S.red * h - r0) * Math.pow(u, 0.8), 1]); r0 = rpm; go(1.1, (u) => [S.idle + (r0 - S.idle) * Math.exp(-3.4 * u), 0]); }
  G.forEach((sec, g) => { const a = g ? S.red * 0.96 * [0, 0.64, 0.72, 0.78][g] : S.idle * 1.7, from = rpm; if (g && e.shift) e.shift(big ? 0.22 : 0.09); go(big ? 0.25 : 0.11, (u) => [from + (a - from) * u, g ? 0.9 : 0.7]); go(sec, (u) => [a + (S.red * 0.96 - a) * (1 - Math.pow(1 - u, 1.5)), 1]); });
  go(1, () => [S.red, 1]); const top = rpm; go(3, (u) => [top * (1 - 0.6 * u), 0]); const y = new Float32Array(parts.length * B); parts.forEach((p, i) => y.set(p, i * B)); return y;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd, ...a] = process.argv.slice(2), ni = a.indexOf('--n'), N = ni >= 0 ? +a.splice(ni, 2)[1] : 300;
  if (cmd === 'fit') a.forEach((t) => fit(t, N)); else if (cmd === 'data') data(); else if (cmd === 'compare') compare();
  else if (cmd === 'wav') { const dir = a.shift(); fs.mkdirSync(dir, { recursive: true }); for (const t of a.length ? a : Object.keys(DATA)) { wav(path.join(dir, t + '-fahrt.wav'), drive(t), false); for (const r of refs(t)) { const R = ref(r); wav(path.join(dir, r.id + '-aufnahme.wav'), R.x); wav(path.join(dir, r.id + '-modell.wav'), run(t, R.pts, R.x.length, R.load, spec(t))); } } }
  else console.log('fit | data | compare | wav');
}
