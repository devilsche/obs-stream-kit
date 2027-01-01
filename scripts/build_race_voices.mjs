#!/usr/bin/env node
/* Race – gleicht die Lautheit der Autostimmen an (race/js/voices.js) und schreibt race/js/voices-trim.js.
 *   node scripts/build_race_voices.mjs            neu rechnen und schreiben
 *   node scripts/build_race_voices.mjs --check    nur prüfen: Pegel, Rauschanteil unter Last, Unterschied zum ähnlichsten Auto
 * Ziel ist die Lautheit der Bauart (engines.js DATA); kernige Auspuffe dürfen etwas lauter sein als weiche. Rechnet mit mehreren Prozessen. */
import fs from 'node:fs'; import os from 'node:os'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createEngine, DATA } from '../race/js/engines.js';
import { voiceOf } from '../race/js/voices.js';
import { SPECS } from '../race/js/specs.js';
import { power, loud } from './fit_race_engines.mjs';
const SR = 44100, Q = [0, 0.25, 0.5, 0.75, 1], LOADS = [0, 0.5, 1], OUT = new URL('../race/js/voices-trim.js', import.meta.url);
const typeOf = (sp) => (sp.engine === 'v8h' && sp.rpm[1] > 8800 ? 'v8p' : sp.engine);
function play(type, sp, v, q, l, n = 30870) { const e = createEngine(type, SR, { seed: 3, idle: sp.rpm[0], red: sp.rpm[1], ...v }), y = new Float32Array(n); for (let a = 0; a + 126 <= n; a += 126) e.render(y.subarray(a, a + 126), 126, sp.rpm[0] + (sp.rpm[1] - sp.rpm[0]) * Math.min(q, 0.975), l); return y.subarray(8820); }
function bands(y) { const P = power(y, 0, 16384), b = Array(8).fill(1e-9); let all = 1e-9; for (let i = 8; i < 8192; i++) { const k = Math.round(Math.log2(i * SR / 16384 / 62.5)); all += P[i]; if (k >= 0 && k < 8) b[k] += P[i]; } return b.map((v) => 10 * Math.log10(v / all)); }
// Anteil der Zündharmonischen an der Energie: der Rest ist Rauschen
function tonal(y, rpm) { const P = power(y, 0, 16384), hz = SR / 16384, f = rpm / 120; let a = 0, h = 0; for (let i = 4; i < 8192; i++) { a += P[i]; const k = i * hz / f; if (Math.abs(k - Math.round(k)) * f < hz * 2.2) h += P[i]; } return h / a; }
function one(id, check) {
  const sp = SPECS[id], type = typeOf(sp); if (!DATA[type]) return null; const v = voiceOf(id, type), loudest = { raw: 1, race: 1.5, soft: -2 }, style = v.tone[6] > 3.4 ? 'race' : v.tone[6] > 2.2 ? 'raw' : v.tone[6] < -2.4 ? 'soft' : '';
  const trim = []; for (const l of LOADS) for (const q of Q) { const want = loud(play(type, sp, {}, q, l)) + (loudest[style] || 0), t = check ? v.trim : null, got = loud(play(type, sp, { ...v, trim: t }, q, l)); trim.push(+Math.max(-20, Math.min(20, want - got)).toFixed(1)); }
  const red = sp.rpm[0] + (sp.rpm[1] - sp.rpm[0]) * 0.6, y = play(type, sp, v, 0.6, 1), g = createEngine(type, SR, { idle: sp.rpm[0], red: sp.rpm[1], ...v }), buf = new Float32Array(128); let peak = 0; for (let i = 0; i < 900; i++) { if (i % 150 === 0) g.shift(0.1); g.render(buf, 128, sp.rpm[0] + (sp.rpm[1] - sp.rpm[0]) * Math.min(1, (i % 300) / 200), i % 300 < 200 ? 1 : 0); for (const x of buf) peak = Math.max(peak, Number.isFinite(x) ? Math.abs(x) : 99); }
  return { id, type, trim, tonal: tonal(y, red), peak, face: [...bands(play(type, sp, v, 0.3, 1)), ...bands(y), ...bands(play(type, sp, v, 0.5, 0))] };
}
if (!isMainThread) { parentPort.postMessage(workerData.ids.map((id) => one(id, workerData.check)).filter(Boolean)); } else {
  const check = process.argv.includes('--check'), ids = Object.keys(SPECS), n = Math.max(2, Math.min(8, os.cpus().length - 2)), all = (await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { ids: ids.filter((_, i) => i % n === k), check } }); w.on('message', ok); w.on('error', no); })))).flat().sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  if (!check) { fs.writeFileSync(OUT, '/* Geschrieben von scripts/build_race_voices.mjs – nicht von Hand ändern. dB je Auto: Last 0 / 0,5 / 1, je fünf Drehzahlen von Leerlauf bis Ende */\nexport const TRIM = {\n' + all.map((a) => `  ${a.id}: [${a.trim.join(', ')}]`).join(',\n') + '\n};\n'); console.log(`${all.length} Stimmen geschrieben`); }
  else {
    let bad = 0; for (const a of all) { const o = all.filter((b) => b !== a).map((b) => [Math.sqrt(a.face.reduce((s, x, i) => s + (Math.max(-40, x) - Math.max(-40, b.face[i])) ** 2, 0) / a.face.length), b.id]).sort((x, y) => x[0] - y[0])[0], off = Math.max(...a.trim.map(Math.abs)), ok = off < 2.5 && a.peak < 6 && o[0] > 1.2 && a.tonal > 0.55; if (!ok) bad++; console.log((ok ? 'ok    ' : 'FEHLER') + ` ${a.id.padEnd(10)} ${a.type.padEnd(4)} Lautheit ±${off.toFixed(1)} dB, Töne ${(a.tonal * 100).toFixed(0)} %, Spitze ${a.peak.toFixed(1)}, am ähnlichsten ${o[1]} (${o[0].toFixed(1)} dB)`); }
    console.log(bad ? `${bad} Fehler` : 'alles in Ordnung'); process.exitCode = bad ? 1 : 0;
  }
}
