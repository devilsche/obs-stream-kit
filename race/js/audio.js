/* Race – Ton: Motoren (engines.js, im AudioWorklet berechnet, Drehzahl und Last direkt aus der Physik), Reifen, Wind, Untergrund, Schläge,
 * Publikum und Wald. Aufnahmen: assets/sounds/drive, assets/sounds/race und (nur bei Regen) assets/sounds/rain (Quellen: race/CREDITS.md).
 *
 *   const A = createAudio(lautstärke 0..1[, { T, voices }])   T = Strecke (track.js; sonst selbst gebaut), voices = hörbare Gegner
 *   A.cars(cars, me, cam, dt[, cockpit])  je Bild; ohne Aufruf (Menü, Pause) wird nach 0,4 s alles leise
 *   A.crash(h, abstand, mine)      Treffer mit Schaden; h.mat = 'rail' | 'stone' | 'wood' | 'steel' | 'dirt' | 'tyre' | 'car' (sonst aus der Lage und T.solid erraten)
 *   A.hit(v, rutsch), A.quiet()    Streifen und Schrammen des eigenen Autos
 *   A.airdrop()                     Klänge der Redzone und des Flugzeugs für andere Strecken bereitlegen (PUBG-Klasse)
 *   A.show(schau, cam, me, dt)      Flugzeug, Raketen und Sandsturm der Wüstenstrecke (audio-show.js), nach A.cars aufrufen
 *   A.stats()                      Promise { voices, shots, min (Begrenzer), peak, bad }
 *
 * Wege: eigener Motor | außen (Gegner, Umgebung, Abrollen) | innen (Körperschall) → je nach Kamera gefiltert → Hall → Lautstärke →
 * Begrenzer. Im Cockpit dämpft die Karosserie die Höhen, dafür dröhnt es unten; wie stark, hängt an der Fahrzeugklasse.
 * Gegner: Schall braucht Zeit (343 m/s) – die mitlaufende Verzögerung ergibt den Doppler-Effekt; Luft schluckt Höhen; von vorn hört man
 * mehr Motorraum, von hinten mehr Auspuff. Ohne AudioWorklet (Seite ohne https) spielen die Aufnahmen aus js/car-engine-audio.js. */
import { DATA } from './engines.js';
import { voiceOf } from './voices.js';
import { TYRES } from './tyres.js';
import { build } from './track.js';
import { createShowSound } from './audio-show.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), SND = new URL('../assets/sounds/', import.meta.url).href;
// Motorarten ohne eigenes Modell; v8h über 8800/min ist die Flachwelle (Porsche 918)
const ALIAS = { i6: 'i6t', v6t: 'i6t', v8t: 'v8m', v10: 'v8p', v12: 'v8p', f1: 'v8p', dsl: 'd4' }, OLD = { v8h: 'v8f', v8p: 'v8f', i6t: 'i6', b4a: 'i4', b4w: 'i4', d4: 'dsl', d6: 'dsl' };
export const engineOf = (sp) => { const t = sp.engine === 'v8h' && sp.rpm[1] > 8800 ? 'v8p' : sp.engine; return DATA[t] || t === 'ev' ? t : ALIAS[t] || 'i4'; };
// Dämmung im Cockpit: Höhen (dB ab 1,1 kHz), Tiefpass (Hz), Dröhnen (dB bei 85 Hz), Pegel von außen; Reifen: Tonlage und Schärfe
const CABIN = { classic: [-9, 5200, 4, 0.62], muscle: [-10, 4600, 5, 0.6], sport: [-12, 4200, 3, 0.5], super: [-9, 5600, 3, 0.55], gt: [-5, 7200, 2, 0.5], tuning: [-8, 5400, 4, 0.6], small: [-7, 5200, 5, 0.62], bus: [-7, 4800, 5, 0.62], truck: [-12, 3600, 6, 0.5], pubg: [-7, 5000, 6, 0.66], nice: [-9, 4800, 5, 0.62] }, TYRE = { classic: [1.02, 1], muscle: [0.94, 1.05], sport: [1.03, 0.85], super: [1.06, 0.7], gt: [1.08, 0.55], tuning: [1.05, 0.9], small: [1.08, 0.85], bus: [0.88, 0.95], truck: [0.7, 0.8], pubg: [0.92, 1], nice: [0.92, 1.05] };
const pitch = (sp) => { const [a, b] = TYRE[sp.cls] || TYRE.sport, [c, d] = (TYRES[sp.tyre] || TYRES.road).squeal; return [a * c, b * d]; };   // Quietschen: Klasse mal Reifentyp

// Hupe: Töne (Hz, gerade Zahlen: die Schleife ist 0,5 s lang) und Schärfe; die Autos einer Art liegen ein paar Prozent auseinander
const HORN = { duo: [[420, 510], 1], high: [[494, 622], 1.15], low: [[330, 415], 0.85], mini: [[466], 1.3], bus: [[294, 370], 0.8], air: [[156, 196, 234], 0.7], reed: [[262, 330], 1.5] };
const TOOT = { classic: 'low', muscle: 'low', sport: 'duo', super: 'high', gt: 'high', tuning: 'duo', small: 'mini', bus: 'bus', truck: 'air', pubg: 'duo', nice: 'low' }, TOOTS = { tukshai: 'reed', foodtrk: 'air', brdm: 'air', idbuzz: 'duo', daily: 'duo', sprinter: 'duo' };

export function createAudio(vol, o = {}) {
  const S = window.CarRaceSound && window.CarRaceSound.create({ enabled: true, volume: vol }); if (!S) return null;
  const ctx = S.ctx, now = () => ctx.currentTime, G = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; }, F = (type, f, q, db) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; if (db) b.gain.value = db; return b; };
  const to = (p, v, tc = 0.05) => { if (Number.isFinite(v)) p.setTargetAtTime(v, now(), tc); }, chain = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[0]; };
  /* ---------- Wege und Ausgang ---------- */
  const master = G(vol), sum = G(), own = G(), out = G(), inn = G(), oS = F('highshelf', 1100, 0, 0), oL = F('lowpass', 20000, 0.5), oB = F('peaking', 85, 1.1, 0), xL = F('lowpass', 20000, 0.5), xG = G(), iL = F('lowpass', 20000, 0.5), wet = G(0.16);
  chain(own, oS, oL, oB, sum); chain(out, xL, xG, sum); chain(inn, iL, sum); sum.connect(master);
  // Hall der Umgebung: Boden, Leitplanken und Waldrand werfen kurz und dumpf zurück
  const hall = ctx.createConvolver(), ir = ctx.createBuffer(2, Math.round(ctx.sampleRate * 0.7), ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / ctx.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * (0.5 - 0.42 * Math.min(1, t / 0.5)); d[i] = lp * Math.exp(-t * 8.5) * (t < 0.012 ? 0 : 1); } for (const [t, a] of [[0.019, 0.5], [0.034, 0.35], [0.058, 0.25]]) d[Math.round((t + c * 0.004) * ctx.sampleRate)] += a; }
  hall.buffer = ir; own.connect(hall); out.connect(hall); hall.connect(wet); wet.connect(master);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -9; comp.knee.value = 8; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.2; const post = G(1.15); chain(master, comp, post);
  const end = (n) => { try { post.disconnect(); S.out.disconnect(); } catch { /* noch nicht verbunden */ } post.connect(n); S.out.connect(n); if (n !== ctx.destination) n.connect(ctx.destination); };
  const spare = ctx.createDynamicsCompressor(); spare.threshold.value = -3; spare.knee.value = 0; spare.ratio.value = 20; spare.attack.value = 0.001; spare.release.value = 0.1; end(spare);
  /* ---------- Motoren ---------- */
  let ready = false, E = null, limiter = null, nan = 0; const V = new Map();
  const work = ctx.audioWorklet && window.AudioWorkletNode ? ctx.audioWorklet.addModule(new URL('./audio-worklet.js', import.meta.url)).then(() => { limiter = new AudioWorkletNode(ctx, 'race-limiter', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' }); end(limiter); ready = true; }) : Promise.reject(new Error('kein AudioWorklet'));
  work.catch((e) => { console.warn('Motorklang aus Aufnahmen:', e.message); try { E = { own: window.CarEngineAudio.create({ ctx, master: own }), out: window.CarEngineAudio.create({ ctx, master: out }) }; } catch (x) { console.warn('Motorklang aus:', x); } });
  function voice(c, mine, i) {
    const type = engineOf(c.spec), v = { type, mine, gain: G(0), pan: ctx.createStereoPanner(), air: F('lowpass', 18000, 0.5), gear: 1, d: -1, on: false, det: mine ? 1 : 0.985 + 0.03 * ((i * 0.618) % 1), blip: 0, load: 0, miss: 0, brk: 0, wasBrk: false };
    if (E) { v.old = E[mine ? 'own' : 'out'].voice(OLD[c.spec.engine] || c.spec.engine, { gain: mine ? 0.85 : 0.6, seed: c.kind, lite: !mine }); return v; } if (!ready) return null;
    v.n = new AudioWorkletNode(ctx, 'race-engine', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { type, seed: 1000 + i * 7919, idle: c.spec.rpm[0], red: c.spec.rpm[1], ...voiceOf(c.kind, type) } }); v.p = Object.fromEntries(['rpm', 'load', 'ex', 'fr', 'on'].map((k) => [k, v.n.parameters.get(k)])); v.n.port.onmessage = () => { nan++; }; v.n.onprocessorerror = () => { nan++; v.dead = true; };
    if (mine) chain(v.n, v.gain, own); else { v.delay = ctx.createDelay(1.2); chain(v.n, v.air, v.delay, v.gain, v.pan, out); } return v;
  }
  function drop(v) { if (v.old) v.old.stop(); if (v.n) { v.gain.gain.setTargetAtTime(0, now(), 0.05); setTimeout(() => { v.n.port.postMessage('stop'); v.n.port.onmessage = null; v.n.port.close(); v.n.disconnect(); v.pan.disconnect(); v.gain.disconnect(); if (v.delay) v.delay.disconnect(); }, 400); } }
  const mute = (v) => { if (v && v.p && v.on) { v.on = false; to(v.gain.gain, 0, 0.05); v.p.on.cancelScheduledValues(now()); v.p.on.setValueAtTime(0, now() + 0.35); } };
  function wakeUp(v) { if (!v.on) { v.on = true; v.p.on.cancelScheduledValues(now()); v.p.on.setValueAtTime(1, now()); } }

  /* ---------- Aufnahmen und berechnete Schläge ---------- */
  const shots = {}, loops = {}, L = {}, live = [], lastPick = {}, MAXS = 14;
  async function bank(dir) { const get = async (f) => { const r = await fetch(SND + dir + f); if (!r.ok) throw new Error(f + ' HTTP ' + r.status); return r; }; const b = await (await get('bank.json')).json(), dec = async (f) => ctx.decodeAudioData(await (await get(f)).arrayBuffer()); await Promise.all([...Object.entries(b.shots).map(async ([k, l]) => { shots[k] = await Promise.all(l.map(dec)); }), ...Object.entries(b.loops).map(async ([k, l]) => { loops[k] = { b: await dec(l.f), ls: l.ls, le: l.le }; })]); }
  for (const d of ['drive/', 'race/']) bank(d).catch((e) => console.warn('Klänge ' + d + ' fehlen:', e.message));
  // Regen nur auf nassen Strecken: rain = Prasseln auf Asphalt, roof = Tropfen aufs Autodach von innen, wash = Rollen auf nasser Fahrbahn, spray = Gischt der Räder,
  // splash = Aufnahmen kleiner Platscher, nur im Schritttempo zu hören. Bei Tempo drückt der Reifen das Wasser weg, das klingt anders und wird gerechnet: slap = dumpfer Schlag beim Eintauchen,
  // surge = druckvolles Rauschen, arch = Wasser prasselt in den Radkasten; beide nur, solange Räder im Wasser sind. Fehlt etwas, bleibt nur dieser Klang weg
  if (o.T?.wet) bank('rain/').catch((e) => console.warn('Regenklänge fehlen:', e.message));
  const gen = (sec, f) => { const n = Math.round(sec * ctx.sampleRate), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); f(d, n, ctx.sampleRate); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); for (let i = 0; i < n; i++) d[i] *= 0.9 / m * Math.min(1, (n - i) / 200); return b; }, rnd = () => Math.random() * 2 - 1;
  // Reifenstapel: weicher, tiefer Schlag ohne Metall; Rumms: Körperschall; Federn: kurzer Stoß im Fahrwerk; Steine: Prasseln am Unterboden
  shots.rubber = [0, 1, 2].map((k) => gen(0.5, (d, n, sr) => { let a = 0, b = 0, p = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd() - a) * 0.05; b += (a - b) * 0.12; p += (62 + 46 * Math.exp(-t * 26) + k * 7) / sr; d[i] = Math.sin(6.283 * p) * Math.exp(-t * 13) * (1 - Math.exp(-t * 500)) + b * 5 * Math.exp(-t * 17) + (t > 0.09 ? 0.35 * Math.sin(6.283 * 74 * t) * Math.exp(-(t - 0.09) * 20) : 0); } }));
  shots.boom = [0, 1].map((k) => gen(0.6, (d, n, sr) => { let a = 0, p = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd() - a) * 0.03; p += (38 + 60 * Math.exp(-t * 30) + k * 6) / sr; d[i] = Math.sin(6.283 * p) * Math.exp(-t * 9) + a * 3 * Math.exp(-t * 12); } }));
  shots.bump = [0, 1].map((k) => gen(0.22, (d, n, sr) => { let a = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd() - a) * 0.09; d[i] = Math.sin(6.283 * (78 + k * 15) * t) * Math.exp(-t * 30) + a * 1.6 * Math.exp(-t * 40); } }));
  shots.stone = [0, 1, 2, 3].map((k) => gen(0.12, (d, n, sr) => { let a = 0; const f = [150, 215, 290, 380][k]; for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd() - a) * 0.16; d[i] = Math.sin(6.283 * f * t) * Math.exp(-t * 75) + a * 1.6 * Math.exp(-t * 130); } }));
  // Hindernisse: Fels bricht trocken und ohne Nachklang, danach rieseln Brocken; Holz klopft hohl und splittert; Stahlträger dröhnt lange; Erde schluckt alles
  const ring = (d, sr, list) => { for (const [f, g, k, p] of list) for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] += g * Math.sin(6.283185 * f * t + p) * Math.exp(-t * k); } };
  const grains = (d, sr, n, from, len, lo, hi, g0, body = 0.6) => { for (let k = 0; k < n; k++) { const u = Math.random(), at = Math.floor((from + len * u * u) * sr), f = lo * Math.pow(hi / lo, Math.random()), g = g0 * (1 - 0.75 * u) * (0.25 + Math.random()), m = Math.round(sr * (0.004 + 0.02 * Math.random())); for (let i = 0; i < m * 3 && at + i < d.length; i++) { const t = i / m; d[at + i] += g * Math.exp(-t * 2.2) * (body * Math.sin(6.283 * f * i / sr) + (1 - body) * rnd()); } } };
  shots.rock = [0, 1, 2, 3].map((k) => gen(1.1, (d, n, sr) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = rnd(); a += (w - a) * (0.42 - 0.05 * k); b += (w - b) * 0.035; d[i] = a * 1.5 * Math.exp(-t * (62 + 9 * k)) + b * 5.5 * Math.exp(-t * 19); } ring(d, sr, [[58 + 6 * k, 0.75, 17, 0], [131 + 11 * k, 0.35, 34, 1]]); grains(d, sr, 26 + 8 * k, 0.05, 0.85, 500, 2600, 0.3, 0.35); }));
  shots.wood = [0, 1, 2, 3].map((k) => gen(0.55, (d, n, sr) => { let a = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd() - a) * 0.3; d[i] = a * 0.9 * Math.exp(-t * 95); } const s = [1, 1.13, 0.88, 1.27][k]; ring(d, sr, [[104 * s, 0.8, 21, 0], [227 * s, 0.65, 31, 0.6], [391 * s, 0.45, 44, 1.4], [688 * s, 0.26, 62, 2], [1130 * s, 0.14, 85, 0.3]]); }));
  shots.splinter = [0, 1, 2].map((k) => gen(0.7, (d, n, sr) => { grains(d, sr, 30 + 12 * k, 0, 0.5, 900, 4200, 0.6, 0.3); grains(d, sr, 7, 0, 0.3, 260, 700, 0.8, 0.8); }));
  shots.girder = [0, 1, 2].map((k) => gen(1.3, (d, n, sr) => { let a = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd() - a) * 0.4; d[i] = a * 0.9 * Math.exp(-t * 60); } const s = 1 + 0.09 * k; ring(d, sr, [[83 * s, 0.8, 7, 0], [219 * s, 0.5, 6, 1], [467 * s, 0.34, 8, 2], [811 * s, 0.24, 10, 0.5], [1377 * s, 0.15, 15, 1.7], [2240 * s, 0.08, 24, 0.2]]); }));
  if (o.T?.wet) shots.wipe = [0, 1].map((k) => gen(0.62, (d, n, sr) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / sr, e = Math.sin(Math.PI * Math.min(1, t / 0.58)) ** 1.5; a += (rnd() - a) * 0.3; b += (a - b) * 0.06; d[i] = (a - b) * e * (0.8 + 0.2 * Math.sin(t * (150 + 20 * k))) + 0.5 * Math.sin(6.283 * 88 * t) * Math.exp(-t * 38); } }));   // Gummi über nasses Glas, am Anfang der leise Schlag des Umkehrens
  shots.earth = [0, 1, 2].map((k) => gen(0.6, (d, n, sr) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd() - a) * 0.055; b += (a - b) * 0.25; d[i] = b * 6 * Math.exp(-t * 15) + 0.8 * Math.sin(6.283 * (52 + 5 * k) * t) * Math.exp(-t * 20); } grains(d, sr, 40, 0.03, 0.45, 300, 1300, 0.16, 0.2); }));
  // Schrammen daran entlang: Stein mahlt rau und unregelmäßig, Holz rattert über Pfosten und Fasern
  loops.scrapeStone = (() => { const b = gen(3, (d, n, sr) => { let a = 0, l = 0; for (let i = 0; i < n; i++) { const w = rnd(); a += (w - a) * 0.3; l += (a - l) * 0.03; d[i] = (a - l) * 0.35; } for (let k = 0; k < 300; k++) { const at = Math.floor(Math.random() * n), g = 0.2 + 0.9 * Math.random() ** 3, f = 300 + 1500 * Math.random(), m = Math.round(sr * 0.012); for (let i = 0; i < m * 3; i++) d[(at + i) % n] += g * Math.exp(-i / m) * (0.4 * Math.sin(6.283 * f * i / sr) + 0.6 * rnd()); } }); return { b, ls: 0, le: b.duration }; })();
  loops.scrapeWood = (() => { const b = gen(2.4, (d, n, sr) => { let a = 0; for (let i = 0; i < n; i++) { a += (rnd() - a) * 0.12; d[i] = a * 0.35; } for (let z = 0; z < 24; z++) { const at = Math.floor((z + 0.3 * Math.random()) * 0.1 * sr), g = 0.5 + 0.5 * Math.random(), s = 0.85 + 0.3 * Math.random(); for (let i = 0; i < sr * 0.09; i++) { const t = i / sr; d[(at + i) % n] += g * Math.exp(-t * 48) * (Math.sin(6.283 * 190 * s * t) + 0.6 * Math.sin(6.283 * 410 * s * t) + 0.35 * rnd()); } } }); return { b, ls: 0, le: b.duration }; })();
  // Sand und Schotter: dumpfes Rollen und einzelne knirschende Körner (kurze gefilterte Stöße, viele leise, wenige laute) statt gleichmäßigem Rauschen
  loops.lug = (() => { const b = gen(2, (d, n, sr) => { for (let i = 0; i < n; i++) { const t = i / sr, w = 6.283185307, m = 0.72 + 0.28 * Math.sin(w * 8.5 * t + 1.2 * Math.sin(w * 2 * t)); d[i] = 0.42 * m * (Math.sin(w * 118 * t + 0.5 * Math.sin(w * 8.5 * t)) + 0.55 * Math.sin(w * 236 * t + 1) + 0.28 * Math.sin(w * 354 * t + 2) + 0.12 * rnd()); } }); return { b, ls: 0, le: b.duration }; })();
  loops.mud = (() => { const b = gen(3, (d, n, sr) => { let a = 0, l = 0; for (let i = 0; i < n; i++) { a += (rnd() - a) * 0.09; l += (a - l) * 0.02; d[i] = (a - l) * 0.7; } for (let k = 0; k < 70; k++) { const at = Math.floor(Math.random() * n), f = 160 + 420 * Math.random(), g = 0.12 + 0.3 * Math.random() ** 2, m = Math.round(sr * 0.05); let p = 0; for (let i = 0; i < m; i++) { const u = i / m; p += 6.283 * f * (1 + 0.9 * u) / sr; d[(at + i) % n] += g * Math.sin(p) * Math.sin(Math.PI * u) ** 2; } } }); return { b, ls: 0, le: b.duration }; })();
  if (o.T?.wet) {
    // Rauschen mit schnellen, unregelmäßigen Druckstößen, Schwerpunkt um 1–3 kHz; Anfang und Ende sind überblendet, damit die Schleife nicht knackt
    const round = (sec, f) => { const x = 0.25, b = gen(sec + x, f), d = b.getChannelData(0), m = Math.round(x * ctx.sampleRate), n = d.length - m; for (let i = 0; i < m; i++) { const u = i / m; d[i] = d[i] * Math.sqrt(u) + d[n + i] * Math.sqrt(1 - u); } return { b, ls: 0, le: sec }; };
    loops.surge = round(4, (d, n, sr) => { let a = 0, l = 0, h = 0, e = 0.5, g = 0.5, q = 0; for (let i = 0; i < n; i++) { if (i % 90 === 0) q = Math.random(); e += (q - e) * 0.004; g += (q - g) * 0.0006; const w = rnd(); a += (w - a) * 0.36; l += (a - l) * 0.035; h += (w - h) * 0.75; d[i] = (a - l) * (0.45 + 0.9 * e) + (w - h) * 0.22 * e + l * 1.3 * g; } });
    loops.arch = round(4, (d, n, sr) => { let a = 0, l = 0; for (let i = 0; i < n; i++) { a += (rnd() - a) * 0.055; l += (a - l) * 0.012; d[i] = (a - l) * 0.9; } for (let k = 0; k < 900; k++) { const at = Math.floor(Math.random() * n), g = 0.06 + 0.5 * Math.random() ** 3, m = Math.round(sr * (0.005 + 0.012 * Math.random())), f = 140 + 420 * Math.random(); let b = 0; for (let i = 0; i < m * 4 && at + i < n; i++) { b += (rnd() - b) * 0.14; d[at + i] += g * Math.exp(-i / m) * (b * 1.6 + 0.35 * Math.sin(6.283 * f * i / sr)); } } });
    shots.slap = [0, 1, 2, 3].map((k) => gen(0.55, (d, n, sr) => { let a = 0, b = 0, p = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = rnd(); a += (w - a) * (0.06 + 0.22 * Math.exp(-t * 14)); b += (a - b) * 0.02; p += (54 + 5 * k + 42 * Math.exp(-t * 34)) / sr; d[i] = (1 - Math.exp(-t * 190)) * (0.75 * Math.sin(6.283 * p) * Math.exp(-t * 19) + (a - b) * 2.1 * Math.exp(-t * (8 + k))); } }));
  }
  loops.dirt = (() => { const b = gen(6, (d, n, sr) => { let a = 0, q = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd() - a) * 0.014; q += (a - q) * 0.02; d[i] = q * 4.2 * (0.8 + 0.2 * Math.sin(6.283 * t / 1.5)); }
    for (let k = 0; k < 6 * 190; k++) { const at = Math.floor(Math.random() * n), u = Math.random(), g = 0.05 + 0.5 * u ** 5, f = 320 + 1300 * Math.random() * (1 - 0.6 * u), len = Math.round(sr * (0.006 + 0.016 * u)), w = 2 * Math.sin(Math.PI * f / sr); let l = 0, v = 0; for (let i = 0; i < len * 3; i++) { const e = i < len ? Math.sin(Math.PI * i / len) : 0; l += w * v; v += w * (rnd() * e - l - 0.7 * v); d[(at + i) % n] += v * g * 2.4; } } }); return { b, ls: 0, le: b.duration }; })();
  // Hupen: Membran mit vielen Obertönen, am stärksten um 2–3 kHz; Drucklufthörner dunkler und mit etwas Luftrauschen
  for (const [k, [tones, edge]] of Object.entries(HORN)) loops['horn_' + k] = { b: gen(0.52, (d, n, sr) => { let a = 0; for (let i = 0; i < n; i++) { const t = i / sr; let y = 0; for (const f of tones) for (let h = 1; h * f < 7000; h++) y += Math.sin(6.283185307 * f * h * t + h * h * 0.7) / Math.pow(h, 1.25 - 0.3 * (edge - 1)) * (1 + 1.6 * edge * Math.exp(-(((h * f - 2500) / 1100) ** 2))); if (k === 'air') { a += (rnd() - a) * 0.3; y += a * 0.25; } d[i] = Math.tanh(y * 0.55); } }), ls: 0, le: 0.5 };
  // Randstein: Zähne alle 0,6 m, Puffer für 10 m/s, Abspielrate = Tempo
  loops.kerb = (() => { const T0 = 0.06, N = 20, b = gen(T0 * N, (d, n, sr) => { for (let z = 0; z < N; z++) { const at = Math.round(z * T0 * sr), g = 0.75 + 0.5 * Math.random(); let a = 0; for (let i = 0; i < sr * 0.055; i++) { const t = i / sr; a += (rnd() - a) * 0.16; d[(at + i) % n] += g * (Math.sin(6.283 * 52 * t) * Math.exp(-t * 70) + a * 1.3 * Math.exp(-t * 95)); } } }); return { b, ls: 0, le: b.duration }; })();
  function shot(kind, gain, rate = 1, bus = out, pan = 0, cut = 0) {
    const l = shots[kind]; if (!l || !l.length || !(gain > 0.004)) return null; for (let i = live.length - 1; i >= 0; i--) if (live[i].end < now()) live.splice(i, 1);
    if (live.length >= MAXS) { let w = 0; live.forEach((x, i) => { if (x.gain < live[w].gain) w = i; }); if (live[w].gain >= gain) return null; try { live[w].s.stop(); } catch { /* schon aus */ } live.splice(w, 1); }
    let i = Math.floor(Math.random() * l.length); if (i === lastPick[kind]) i = (i + 1) % l.length; lastPick[kind] = i; const s = ctx.createBufferSource(), g = G(Math.min(1.2, gain)), r = rate * (0.95 + 0.1 * Math.random()), tail = [g]; s.buffer = l[i]; s.playbackRate.value = r;
    if (cut) { const f = F('lowpass', cut, 0.5); s.connect(f); f.connect(g); tail.push(f); } else s.connect(g); if (pan) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(bus); tail.push(p); } else g.connect(bus);
    s.start(); s.onended = () => tail.forEach((n) => n.disconnect()); const e = { s, gain, end: now() + s.buffer.duration / r }; live.push(e); return e;
  }
  // Dauerklang: läuft erst ab dem ersten Bedarf; name#2 = zweite Stimme derselben Schleife
  function set(name, gain, rate = 1, cut = 18000, pan = 0, bus = out, tc = 0.07) {
    let q = L[name]; if (!q) { const src = loops[name.split('#')[0]]; if (!src || !(gain > 0.001)) return; const s = ctx.createBufferSource(); q = L[name] = { s, g: G(0), f: F('lowpass', cut, 0.5), p: ctx.createStereoPanner() }; s.buffer = src.b; s.loop = true; s.loopStart = src.ls; s.loopEnd = src.le; chain(s, q.f, q.g, q.p, bus); s.start(0, src.ls + Math.random() * (src.le - src.ls)); }
    to(q.g.gain, Math.max(0, gain), tc); to(q.s.playbackRate, clamp(rate, 0.2, 6), 0.1); to(q.f.frequency, clamp(cut, 80, 20000), 0.1); to(q.p.pan, clamp(pan, -1, 1), 0.08);
  }
  const hush = () => { V.forEach((v) => { if (v.old) v.old.update(0.05, { on: false, speed: 0, throttle: 0 }); else mute(v); }); for (const k in L) to(L[k].g.gain, 0, 0.12); };

  /* ---------- je Bild ---------- */
  // Meer: zwei Wellen je 14 s, die anrollen, brechen und zurücklaufen
  if (o.T?.def?.sea) loops.sea = (() => { const b = gen(14, (d, n, sr) => { let a = 0, l = 0; for (let i = 0; i < n; i++) { const t = i / sr / 14 * 2, u = t - Math.floor(t), w = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.35)), 3), x = rnd(); a += (x - a) * 0.05; l += (x - l) * 0.35; d[i] = a * (0.9 + 1.6 * w) + l * (0.1 + 0.55 * w * w); } }); return { b, ls: 0, le: b.duration }; })();
  let camE = null; const armT = {}; function arms() {
    if (shots.mg) return; const env = (t, a, k) => Math.min(1, t / a) * Math.exp(-t * k);
    shots.mg = [0, 1, 2].map((k) => gen(0.16, (d, n, sr) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = rnd(); a += (w - a) * 0.35; b += (w - b) * 0.05; d[i] = a * env(t, 0.0006, 48) * 1.2 + b * 4 * env(t, 0.001, 26) + 0.7 * Math.sin(6.283 * (95 + k * 7) * t) * env(t, 0.001, 34); } }));
    shots.ping = [0, 1, 2].map((k) => gen(0.14, (d, n, sr) => { for (let i = 0; i < n; i++) { const t = i / sr; d[i] = rnd() * env(t, 0.0004, 130) + 0.4 * Math.sin(6.283 * (1700 + k * 460) * t) * env(t, 0.0005, 42) + 0.3 * Math.sin(6.283 * (2900 + k * 310) * t) * env(t, 0.0005, 60); } }));
    // Kugeltreffer: Blech dellt dumpf mit kurzem Klang, manche prallen ab und singen davon, selten splittert Glas. Daneben: Erde spritzt, Stein knackt, dicht vorbei zischt es
    shots.punch = [0, 1, 2, 3, 4].map((k) => gen(0.2, (d, n, sr) => { let a = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd() - a) * 0.5; d[i] = a * 1.1 * env(t, 0.0004, 150); } const s = [1, 1.22, 0.84, 1.41, 0.7][k]; ring(d, sr, [[210 * s, 0.8, 42, 0], [530 * s, 0.4, 50, 1], [1240 * s, 0.22, 70, 2]]); }));
    shots.zing = [0, 1, 2].map((k) => gen(0.55, (d, n, sr) => { let p = 0; const f0 = 3100 - 500 * k, f1 = 900 + 250 * k; for (let i = 0; i < n; i++) { const t = i / sr; p += (f1 + (f0 - f1) * Math.exp(-t * 5) + 60 * Math.sin(t * 190)) / sr; d[i] = Math.sin(6.283 * p) * env(t, 0.004, 8) * 0.6 + rnd() * env(t, 0.0004, 160); } }));
    shots.chip = [0, 1, 2].map((k) => gen(0.22, (d, n, sr) => { let a = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd() - a) * 0.28; d[i] = a * env(t, 0.0006, 70) * 1.3; } grains(d, sr, 9 + 4 * k, 0.01, 0.17, 700, 3000, 0.4, 0.3); }));
    shots.zip = [0, 1].map((k) => gen(0.16, (d, n, sr) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = rnd(), c = 0.55 - 2.4 * t; a += (w - a) * Math.max(0.12, c); b += (a - b) * 0.15; d[i] = (a - b) * Math.exp(-(((t - 0.04 - 0.01 * k) / 0.022) ** 2)); } }));
    shots.whoosh = [gen(0.9, (d, n, sr) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = rnd(); a += (w - a) * (0.5 * Math.exp(-t * 3) + 0.06); b += (a - b) * 0.02; d[i] = (a - b) * env(t, 0.015, 3.6); } })];
    shots.burst = [0, 1, 2, 3].map((k) => gen(2.2, (d, n, sr) => { let a = 0, b = 0, p = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = rnd(); a += (w - a) * (0.3 * Math.exp(-t * 7) + 0.02); b += (w - b) * 0.012; p += (34 + 70 * Math.exp(-t * 18) + k * 5) / sr; d[i] = a * 2.4 * env(t, 0.002, 5) + b * 5 * env(t, 0.01, 3) + 0.9 * Math.sin(6.283 * p) * env(t, 0.002, 6); } for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * (1.1 + 0.3 * k)); grains(d, sr, 26 + 10 * k, 0.35, 1.5, 250, 2400, 0.16, 0.45); }));   // Knall, Druckwelle, danach fallen Brocken
  }
  const sandy = !!o.T?.def?.sand; let showy = null; const airdrop = () => { showy ||= createShowSound({ gen, loops, shots, set, shot, out, inn, plain: !sandy }); }; if (sandy) airdrop();
  let T = o.T || null, tn = 0, tk = -1, stand = null, fresh = 0, idle = true, inside = -1, airy = 0, shut = false, airT = 0, crowd = 0, cheerT = 0, cele = 0, lastHit = 0, susp = null, stoneT = 0, bumpT = 0, meC = null, camP = [0, 0, 0], held = true, pools = new WeakMap(); const MAXV = o.voices ?? 6;
  function track() { if (T) return; try { T = build(); } catch { T = { none: true }; } }
  function place() { if (stand) return stand; track(); if (T.none) return (stand = { x: 1e9, z: 0, tx: 0, tz: 1, y: 0 }); const sd = T.def?.stand || -1, p = T.point(25, sd * (T.rail(25, sd) + 15)); return (stand = { x: p[0], y: p[1] + 4, z: p[2], tx: T.TX[25], tz: T.TZ[25] }); }
  setInterval(() => { if (!idle && performance.now() - fresh > 400) { idle = true; hush(); } }, 150);
  function view(me, cam) {        // Kamera im Auto (2), auf der Haube (1) oder dahinter (0)
    const s = me.v && me.v.x !== undefined ? me.v : me.cur, e = me.spec.eye || [0, 1.1, 0], dx = cam.position.x - s.x, dy = cam.position.y - s.y, dz = cam.position.z - s.z, z = dx * me.fx + dy * me.fy + dz * me.fz, x = -(dx * me.rx + dy * me.ry + dz * me.rz), d = Math.hypot(dx, dy, dz), y = Math.sqrt(Math.max(0, d * d - x * x - z * z));
    return Math.hypot(x - e[0], y - e[1], z - e[2]) < 0.35 ? 2 : d < Math.max(2.8, me.dims ? me.dims.box.z1 + 0.6 : 2.8) ? 1 : 0;
  }
  // Im Tunnel kommt der Hall der Wände dazu (tn 0…1), draußen bleibt alles wie es war
  // airy (specs.js): offenes Auto. Was sonst die Karosserie schluckt, kommt ungefiltert an: Auspuff, Reifen, Gischt und vor allem der Fahrtwind; thru mischt die Filter danach
  const thru = (k, a, b) => (k ? a + (b - a) * airy : b);
  function room(me, w) {
    tn += ((T?.tunnel && me.loc && T.under(me.loc.i) ? 1 : 0) - tn) * 0.12; const q = tn < 0.02 ? 0 : Math.round(tn * 8), op = w === 2 ? me.spec.airy || 0 : 0; if (w === inside && q === tk && op === airy) return; inside = w; tk = q; airy = op; shut = w === 2 && op < 0.5;
    const c = CABIN[me.spec.cls] || CABIN.sport, k = w === 2, t = 0.04; to(oS.gain, k ? thru(k, c[0], -1) : w ? -2 : 0, t); to(oL.frequency, thru(k, c[1], 20000), t); to(oB.gain, thru(k, c[2], 0), t); to(xL.frequency, thru(k, c[1] * 0.42, 20000), t); to(xG.gain, thru(k, c[3], 1), t); to(iL.frequency, thru(k, 7000, 20000), t); to(wet.gain, (k ? thru(k, 0.045, 0.14) : w ? 0.1 : 0.16) + q / 8 * thru(k, 0.16, 0.5), t);
  }
  const falloff = (d, ref) => ref / (ref + Math.max(0, d - ref)) * clamp((340 - d) / 80, 0, 1);
  function motors(cars, me, cam, dt, w) {
    const e = cam.matrixWorld.elements, L2 = [], ref = me.mine ? 7 : 16;   // Zuschauerbild: niemand sitzt drin, jedes Auto klingt aus seiner Richtung; die Kamera steht weiter weg
    cars.forEach((c, i) => { let v = V.get(c); if (v && v.mine !== (c === me && !!c.mine)) { drop(v); V.delete(c); v = null; } if (!v) { v = voice(c, c === me && !!c.mine, i); if (!v) return; V.set(c, v); if (c === me) held = c.held; } const s = c.cur, dx = s.x - camP[0], dy = s.y - camP[1], dz = s.z - camP[2], d = Math.hypot(dx, dy, dz) || 1; v.now = { c, v, d, dx, dy, dz, pan: clamp((dx * e[0] + dy * e[1] + dz * e[2]) / d, -1, 1), a: c === me ? 9 : falloff(d, ref) * (0.55 + 0.45 * c.gas) * (v.on ? 1.15 : 1) }; L2.push(v.now); });
    for (const [c, v] of V) if (!cars.includes(c)) { drop(v); V.delete(c); }
    L2.sort((a, b) => b.a - a.a).forEach((q, n) => {
      const { c, v, d } = q, mine = c === me && !!c.mine, dead = c.dmg.wreck && c.wreckT > 0.4, act = !dead && !v.dead && (mine || (n <= MAXV && q.a > 0.012)); let load = clamp(c.gas * (c.tc ?? 1), 0, 1), rpm = c.rpm;
      const up = c.gear > v.gear && v.gear > 0, down = c.gear > 0 && c.gear < v.gear; v.gear = c.gear; if (down && load < 0.3) v.blip = 0.14; if (v.blip > 0) { v.blip -= dt; load = Math.max(load, 0.45); }
      // Gegner spielen in der Startaufstellung mit dem Gas
      if (c.held && !mine && !(c.human && c.remote && c.rpm > c.spec.rpm[0] * 1.15) && v.type !== 'ev') { v.rev = (v.rev || 0) - dt; if (v.rev < -0.35 && Math.random() < dt * 0.55) v.rev = 0.25 + 0.35 * Math.random(); const g = v.rev > 0; v.idle = (v.idle || 0) + ((g ? 0.62 : 0) - (v.idle || 0)) * (1 - Math.exp(-dt / (g ? 0.22 : 0.38))); rpm = c.spec.rpm[0] + (c.spec.rpm[1] - c.spec.rpm[0]) * v.idle; load = g ? 0.8 : 0; }
      // beschädigter Motor setzt aus
      if (c.dmg.power < 0.85 && v.n && Math.random() < dt * 14 * (1 - c.dmg.power)) v.n.port.postMessage({ shift: 0.05 + 0.05 * Math.random() });
      air(c, v, d, q.pan, mine, dt);
      if (v.old) { const o2 = { speed: Math.abs(c.fwd) / 90, throttle: load, rpm, load, on: act }; if (!mine) { o2.dist = d; o2.ref = 7; o2.pan = q.pan * 0.9; o2.radial = -((c.cur.vx - me.cur.vx) * q.dx + (c.cur.vz - me.cur.vz) * q.dz) / d; } v.old.update(dt, o2); return; }
      if (!act) { mute(v); v.d = -1; return; } wakeUp(v); const t = now() + Math.min(0.06, dt * 1.3); if (up && load > 0.3) v.n.port.postMessage({ shift: clamp(c.spec.shift || 0.1, 0.05, 0.28) });
      v.p.rpm.cancelScheduledValues(now()); v.p.rpm.setTargetAtTime(rpm * v.det, now(), 0.018); v.p.load.setTargetAtTime(load, now(), 0.02);
      let ex, fr; const rear = c.spec.mid || c.spec.cls === 'bus' || c.spec.body === 'bus'; if (mine) { ex = w === 2 ? 0.62 : w ? 0.5 : 1; fr = (w === 2 ? 0.95 : w ? 1.05 : 0.5) * (rear ? (w ? 0.75 : 1.5) : 1); to(v.gain.gain, w === 2 ? 0.8 : 0.72, 0.05); }
      else {
        const f = -(q.dx * c.fx + q.dz * c.fz) / d || 0; ex = 0.78 - 0.3 * f; fr = 0.62 + (rear ? -0.25 : 0.38) * f; const g = falloff(d, ref) * 0.92, jump = v.d < 0 || Math.abs(d - v.d) > 12; to(v.air.frequency, 19000 / (1 + d / 38), 0.05); to(v.pan.pan, q.pan * 0.85 * clamp(d / 6, 0.2, 1), 0.05);
        // Doppler über die Laufzeit; bei Kamerasprüngen neu ansetzen statt durchzuziehen
        const D = Math.min(1.1, d / 343); if (jump) { v.delay.delayTime.cancelScheduledValues(now()); v.gain.gain.cancelScheduledValues(now()); v.gain.gain.setTargetAtTime(0, now(), 0.008); v.delay.delayTime.setValueAtTime(D, now() + 0.04); v.gain.gain.setTargetAtTime(g, now() + 0.045, 0.03); v.calm = 0.12; } else { v.delay.delayTime.setTargetAtTime(D, now(), 0.05); if (v.calm > 0) v.calm -= dt; else to(v.gain.gain, g, 0.05); } v.d = d;
      }
      v.p.ex.setTargetAtTime(clamp(ex, 0, 2), t, 0.03); v.p.fr.setTargetAtTime(clamp(fr, 0, 2), t, 0.03);
    });
  }
  // Druckluft der Trucks: beim Lösen der Bremse, beim Losfahren (Feststellbremse) und ab und zu der Druckregler
  function air(c, v, d, pan, mine, dt) { if (c.spec.engine !== 'd6') return; const g = mine ? (shut ? 0.34 : 0.26) : falloff(d, 7) * 0.4, bus = mine ? inn : out; if (c.brake > 0.25 && !c.held) v.brk = Math.min(2, v.brk + dt); else { if (v.brk > 0.35 && Math.abs(c.fwd) > 1) shot('air', g * clamp(0.45 + v.brk * 0.35, 0, 1), 0.95, bus, mine ? 0 : pan); if (c.brake < 0.1) v.brk = 0; } if (v.wasHeld && !c.held) shot('air', g * 1.1, 0.82, bus, mine ? 0 : pan); v.wasHeld = c.held; v.purge = (v.purge ?? 8 + 20 * Math.random()) - dt; if (v.purge < 0) { v.purge = 22 + 25 * Math.random(); shot('air', g * 0.4, 1.25, bus, mine ? 0 : pan); } }
  const num = (a) => a ? Math.max(...a) : 0;
  function ground(me, cars, dt, w, cam) {
    const v = me.speed, sp = clamp(v / 85, 0, 1.2), sf = me.surf, on = !me.air, part = (k) => on ? sf.filter((x) => x === k).length / 4 : 0, mud = part(6), ice = T?.snow, gr = ice ? (on ? 0.75 : 0) * (1 - part(8)) : part(2) + part(7) + 0.5 * mud, gv = ice ? 0 : part(3) + 0.7 * part(4) + part(5) + 0.2 * mud, kb = part(1), as = Math.max(0, 1 - gr - gv), ty = TYRES[me.spec.tyre] || TYRES.road, [tr, ts] = pitch(me.spec), k = w === 2, sd = me.slide || [0, 0, 0, 0], sl = me.slip || sd, hard = (i) => sf[i] < 2 && on && !ice ? sd[i] : 0;   // auf Schnee (ice) rollt es dumpf und quietscht nichts
    // Reifen: am Limit erst dumpfes Schrubben, dann Quietschen (vorn heller), quer oder durchdrehend Kreischen
    const f = Math.max(hard(0), hard(1)), r = Math.max(hard(2), hard(3)), lim = on ? clamp((num(sl) - 0.18) * 1.6, 0, 1) * as : 0, go = clamp(v / 7, 0.25, 1), wob = 0.97 + 0.06 * Math.sin(now() * 5.3) * Math.sin(now() * 2.1);
    set('skid1#s', 0.055 * lim * go, 0.62 * tr, 900, 0, out, 0.09); set('skid1', 0.17 * ts * Math.pow(f, 1.25) * go, tr * wob * (0.95 + 0.12 * f - 0.05 * sp), 9000, 0, out, f > 0 ? 0.05 : 0.09); set('skid2', 0.16 * ts * Math.pow(r, 1.4) * go, tr * wob * (0.9 + 0.12 * r), 9000, 0, out, r > 0 ? 0.06 : 0.1);
    // Abrollen, Randstein, Kies, Gras
    set('road', (0.105 * Math.pow(sp, 1.15) * as + 0.03 * lim), 0.72 + 0.5 * sp, thru(k, 1500, 9000), 0, shut ? inn : out); set('kerb', 0.3 * Math.min(1, kb * 1.6) * clamp(v / 9, 0, 1), v / 10, thru(k, 700, 3500), 0, inn, 0.03);
    // Grobe Stollen singen auf Asphalt, je schneller desto höher; Matsch schmatzt und spritzt gegen das Blech
    set('lug', 0.085 * ty.hum * as * clamp((v - 5) / 22, 0, 1), clamp(v / 24, 0.25, 2.4), thru(k, 520, 1500), 0, shut ? inn : out, 0.08); set('mud', 0.34 * mud * clamp(v / 14, 0, 1), 0.8 + 0.4 * sp, thru(k, 900, 3200), 0, shut ? inn : out, 0.05);
    // im Sand rollt es dumpf, quer schiebend wird es lauter und heller; Gras und weiches Gelände noch dumpfer
    const roll = clamp(v / 16, 0, 1), dig = on ? clamp(num(sd) * 0.8, 0, 1) : 0, dry = T?.def?.sand; set('dirt', (0.2 + 0.14 * dig) * gv * roll, 0.8 + 0.35 * sp + 0.08 * dig, (thru(k, 900, 2200)) + 1500 * dig + 900 * sp, 0, shut ? inn : out, 0.1); set('dirt#g', (dry ? 0.17 : 0.13) * gr * roll, 0.66 + 0.25 * sp, thru(k, 420, 800), 0, shut ? inn : out, 0.1); set('forest#g', dry ? 0 : 0.09 * gr * clamp(v / 16, 0, 1), 1.5, 5000, 0, out);
    if (gv > 0 && v > 6) { stoneT -= dt; if (stoneT < 0) { stoneT = 0.12 + Math.random() * 0.9 / (gv * clamp(v / 15, 0.3, 2)); shot('stone', 0.03 + 0.11 * Math.random() ** 2, 0.8 + 0.5 * Math.random(), inn, Math.random() - 0.5, thru(k, 900, 2200)); } }
    if (T?.wet) water(me, cars, dt, w, cam, part(0) + part(8) + 0.6 * kb, part(8));
    // Wind: wächst mit dem Quadrat, im Windschatten weniger
    const lee = me.tow || 0;
    const wd = 0.2 * Math.pow(sp, 2.1) * (1 - 0.35 * lee) * (k ? thru(k, 0.85, 1.7) : w ? 1.15 : 0.9); set('wind', wd, 0.85 + 0.3 * sp, (thru(k, 500, 900)) + (thru(k, 2300, 6000)) * sp * sp, 0, inn, 0.12);
    // Fahrwerk: Landung und harte Stöße
    if (me.air) airT += dt; else { if (airT > 0.22) shot('boom', clamp(0.15 + airT * 0.6, 0, 0.8), 1.1, inn, 0, shut ? 900 : 0); airT = 0; } const u = me.cur.susp; bumpT -= dt; if (susp && u && !me.air && dt > 0) { let m = 0; for (let i = 0; i < 4; i++) m = Math.max(m, (susp[i] - u[i]) / dt); if (m > 0.75 && bumpT < 0) { bumpT = 0.09; shot('bump', clamp((m - 0.55) * 0.22, 0.03, 0.4), 0.9 + 0.2 * Math.random(), inn, 0, shut ? 1100 : 0); } } susp = u ? [...u] : null;
    // Gegner: das lauteste Quietschen und das Vorbeirauschen des nächsten Autos
    let bs = null, bv = 0, nr = null, nd = 40; const e = cam.matrixWorld.elements; for (const c of cars) { if (c === me) continue; const dx = c.cur.x - camP[0], dy = c.cur.y - camP[1], dz = c.cur.z - camP[2], d = Math.hypot(dx, dy, dz) || 1, a = (c.air ? 0 : Math.max(...c.slide.map((x, i) => c.surf[i] < 2 ? x : 0))) * falloff(d, 8), p = clamp((dx * e[0] + dy * e[1] + dz * e[2]) / d, -1, 1); if (a > bv) { bv = a; bs = { c, d, p }; } if (d < nd) { nd = d; nr = { c, d, p }; } }
    set('skid1#o', bs && bv > 0.04 && !T?.snow ? 0.15 * bv : 0, bs ? pitch(bs.c.spec)[0] * 0.98 : 1, bs ? 9000 / (1 + bs.d / 40) : 6000, bs ? bs.p * 0.8 : 0); const rel = nr ? Math.hypot(nr.c.cur.vx - me.cur.vx, nr.c.cur.vz - me.cur.vz) : 0; set('road#o', nr ? 0.15 * clamp(nr.c.speed / 50, 0, 1) * (0.35 + 0.65 * clamp(rel / 15, 0, 1)) * falloff(nr.d, 4) : 0, 1.05, 6000, nr ? nr.p * 0.85 : 0);
  }
  // Regen: zwei versetzte Stimmen je Schleife links und rechts, leichte Böen. Nasse Fahrbahn: das Rollen trägt, die Gischt kommt erst mit dem Tempo dazu und wird heller
  function water(me, cars, dt, w, cam, road, pond) {
    const k = w === 2, v = me.speed, sp = clamp(v / 85, 0, 1.2), open = 1 - tn, t = now(), gust = 1 + 0.13 * Math.sin(t * 0.37) + 0.09 * Math.sin(t * 0.83 + 1), bus = shut ? inn : out;
    const r = thru(k, 0.07, 0.23) * open, rf = (k ? thru(k, 0.2, 0.06) : w ? 0.05 : 0) * open * gust * (1 + 0.25 * sp); set('rain', r * gust, 1, thru(k, 1100, 10000), -0.65, bus, 0.3); set('rain#r', r * (2 - gust), 0.94, thru(k, 1100, 10000), 0.65, bus, 0.3); set('roof', rf, 1, 7000, -0.5, inn, 0.3); set('roof#r', rf, 0.93, 7000, 0.5, inn, 0.3);
    const roll = Math.pow(clamp((v - 1.5) / 40, 0, 1), 0.5) * road * (1 - 0.5 * tn), mist = Math.pow(clamp((v - 8) / 50, 0, 1.2), 1.2) * road * (1 + 0.8 * pond) * (1 - 0.5 * tn);
    set('wash', (k ? 0.32 : 0.4) * roll, 0.8 + 0.32 * sp, (thru(k, 900, 2200)) + (thru(k, 700, 5000)) * sp, 0, bus, 0.1); set('spray', (k ? 0.17 : 0.2) * mist, 0.82 + 0.26 * sp, (thru(k, 1300, 3200)) + (thru(k, 900, 5200)) * sp, 0, bus, 0.12);
    // Scheibenwischer: im Cockpit ein leises Wischen je Umkehr, draußen nicht zu hören
    if (k && me.model?.turned) { me.model.turned = 0; shot('wipe', 0.05 + 0.02 * sp, 0.95 + 0.1 * Math.random(), inn, 0, 2600); }
    const e = cam.matrixWorld.elements; let nr = null, nd = 70;
    for (const c of cars) {
      const mine = c === me, dx = c.cur.x - camP[0], dy = c.cur.y - camP[1], dz = c.cur.z - camP[2], d = Math.hypot(dx, dy, dz) || 1, p = clamp((dx * e[0] + dy * e[1] + dz * e[2]) / d, -1, 1); if (!mine && d < nd) { nd = d; nr = { c, p }; }
      let q = pools.get(c); if (!q) pools.set(c, q = { in: false, out: 1, rest: 0, lev: 0, side: 0 }); q.rest -= dt; const a = c.air ? [] : c.surf, hit = [0, 1, 2, 3].filter((i) => a[i] === 8 || a[i] === 6), n = hit.length, u = c.speed;
      const deep = !n || !c.loc ? 0 : a[hit[0]] === 8 && T.pools ? clamp((Math.max(...hit.map((i) => T.pools().at((c.loc.s + (i < 2 ? 1.3 : -1.3) + T.length) % T.length, c.loc.q + (i % 2 ? 0.8 : -0.8)))) - 0.4) / 0.6, 0.25, 1) : 0.45, f = clamp((u - 3) / 42, 0, 1);
      // eigenes Auto: so laut, wie gerade Räder im Wasser stehen und wie tief; beim Herausfahren fällt das hochgeworfene Wasser noch kurz herunter
      if (mine) {
        const goal = n ? Math.pow(f, 0.8) * (0.4 + 0.6 * deep) * (0.55 + 0.15 * n) : 0; q.lev += (goal - q.lev) * (1 - Math.exp(-dt / (goal > q.lev ? 0.03 : 0.16))); if (n) q.side += ((hit.filter((i) => i % 2).length * 2 / n - 1) * 0.45 - q.side) * Math.min(1, dt * 14); const l = q.lev > 0.004 ? q.lev : 0;
        set('surge', (k ? thru(k, 0.34, 0.62) : 0.55) * l, 0.8 + 0.45 * f, thru(k, 1500, 4200) + thru(k, 1500, 6500) * f, q.side, bus, 0.025); set('arch', (k ? 0.75 : 0.4) * l, 0.85 + 0.35 * f, thru(k, 800, 1600), q.side * 0.6, inn, 0.03);
      }
      if (!n) { q.out += dt; if (q.out > 0.12) q.in = false; continue; } q.out = 0;
      // ein Schlag je Pfütze, beim Hineinfahren; erst wieder, wenn alle Räder kurz draußen waren
      if (q.in) continue; q.in = true; if (q.rest > 0 || u < 2 || !c.loc || (!mine && d > 90)) continue;
      const far = mine ? 1 : falloff(d, 9) * 0.8 * (k ? 0.8 : 1), side = mine ? (n > 2 ? 0 : hit[0] % 2 ? 0.45 : -0.45) : p * 0.85, to2 = mine ? bus : out, top = mine ? thru(k, 1300, 3800) + thru(k, 900, 5000) * f : 11000 / (1 + d / 40), slow = 1 - clamp((u - 5) / 8, 0, 1); q.rest = 0.35 + 0.3 * Math.random();
      shot('slap', far * (0.1 + 0.62 * f) * (0.45 + 0.55 * deep) * (n > 1 ? 1 : 0.8), (1.12 - 0.22 * f) * (0.95 + 0.1 * Math.random()), to2, side, top); if (slow > 0) shot('splash', far * 0.2 * slow, 0.9, to2, side, top);
    }
    set('spray#o', nr ? 0.3 * clamp((nr.c.speed - 6) / 45, 0, 1.1) * falloff(nd, 6) * (nr.c.air ? 0 : 1) * open : 0, 0.94, 9000 / (1 + nd / 30), nr ? nr.p * 0.85 : 0, out, 0.12);
  }
  // Hupen: eigene von vorn, fremde aus ihrer Richtung und mit Doppler
  function horns(cars, me, cam) {
    const e = cam.matrixWorld.elements; cars.forEach((c, i) => {
      const n = 'horn_' + (TOOTS[c.kind] || TOOT[c.spec.cls] || 'duo') + '#' + i, on = c.input?.horn && !c.dmg.wreck; if (!on && !L[n]) return; if (!on) { to(L[n].g.gain, 0, 0.018); return; }
      let q = 0; for (const x of c.kind || '') q = (q * 31 + x.charCodeAt(0)) % 97; const rate = 0.97 + q / 97 * 0.06, mine = c === me && !!c.mine; if (mine) { set(n, shut ? 0.2 : 0.24, rate, shut ? 3800 : 12000, 0, out, 0.012); return; }
      const dx = c.cur.x - camP[0], dy = c.cur.y - camP[1], dz = c.cur.z - camP[2], d = Math.hypot(dx, dy, dz) || 1, v = ((c.cur.vx - me.cur.vx) * dx + (c.cur.vz - me.cur.vz) * dz) / d; set(n, 0.34 * falloff(d, 14), rate * clamp(343 / (343 + v), 0.8, 1.25), 14000 / (1 + d / 60), clamp((dx * e[0] + dy * e[1] + dz * e[2]) / d, -1, 1) * 0.85, out, 0.012);
    });
  }
  function people(cars, me, cam, dt) {
    const s = place(), rel = (x, z) => { const dx = x - s.x, dz = z - s.z, a = clamp(dx * s.tx + dz * s.tz, -46, 46); return Math.hypot(dx - s.tx * a, dz - s.tz * a); }, dx = camP[0] - s.x, dz = camP[2] - s.z, a = clamp(dx * s.tx + dz * s.tz, -46, 46), qx = s.x + s.tx * a - camP[0], qz = s.z + s.tz * a - camP[2], qy = s.y - camP[1], d = Math.hypot(qx, qy, qz) || 1, e = cam.matrixWorld.elements, pan = clamp((qx * e[0] + qy * e[1] + qz * e[2]) / d, -1, 1) * clamp(d / 25, 0.3, 0.9);
    let ex = 0; for (const c of cars) { const r = rel(c.cur.x, c.cur.z); if (r < 90) ex += clamp(c.speed / 45, 0, 1.2) * (1 - r / 90); } ex = Math.min(1.3, ex); if (held) ex = Math.max(ex, 0.55); crowd += (ex - crowd) * (1 - Math.exp(-dt / (ex > crowd ? 0.7 : 3))); if (cele > 0) cele -= dt; cheerT -= dt;
    const g = 24 / (24 + d) * clamp((420 - d) / 160, 0, 1), up = clamp(crowd + (cele > 0 ? 0.8 : 0), 0, 1.6), cut = 11000 / (1 + d / 90);
    set('crowd', g * (0.16 + 0.2 * up), 1 + 0.03 * up, cut, pan, out, 0.3); set('stand', g * (0.05 + 0.22 * up), 1, cut, pan * 0.7, out, 0.4); set('clap', g * (cele > 0 ? 0.3 : 0.06 * clamp(crowd - 0.6, 0, 1)), 1, cut, pan, out, 0.5);
    if (g > 0.02 && cheerT < 0 && (crowd > 0.75 || cele > 9) && Math.random() < dt * (cele > 0 ? 1.2 : 0.35)) { cheerT = cele > 0 ? 2.2 : 7; shot('cheer', g * (cele > 0 ? 0.5 : 0.3), 0.96 + 0.08 * Math.random(), out, pan, cut); }
    // Zieleinlauf: der Erste und das eigene Auto bringen die Tribüne zum Toben
    for (const c of cars) if (c.done && !c._cheer) { c._cheer = true; if (c === me || !cars.some((x) => x !== c && x._cheer)) { cele = 12; cheerT = 0; shot('cheer', g * 0.6, 1, out, pan, cut); } }
    if (held && !me.held && me.dmg) { cele = Math.max(cele, 4); cheerT = 0; } held = me.held && cars.every((c) => c.held);
    const q = clamp(1 - me.speed / 45, 0.15, 1) * 0.055 * (T.def?.sea ? 0.45 : 1) * (1 - tn); if (T.def?.sea) { const n = T.def.sea(camP[0], camP[2]) * (1 - tn) * clamp(1.15 - me.speed / 60, 0.3, 1); set('sea', 0.2 * n, 1, 7000, 0.35, out, 0.4); set('sea#r', 0.13 * n, 0.83, 5000, -0.3, out, 0.4); } if (!sandy && !T.wet) { set('forest', q, 1, 9000, -0.7, out, 0.4); set('forest#r', q, 0.93, 9000, 0.7, out, 0.4); }
  }
  // Woran ist das Auto gestoßen? Reifenstapel, anderes Auto oder Leitplanke – aus der Lage des Treffers
  const spot = {}; function material(h, c) {
    if (h && h.mat) return h.mat; if (!c) return 'rail'; const s = c.cur; let x = s.x, z = s.z; if (h && h.z !== undefined) { x += c.fx * h.z - c.rx * h.x; z += c.fz * h.z - c.rz * h.x; }
    let near = 1e9; for (const [o2] of V) if (o2 !== c) near = Math.min(near, Math.hypot(o2.cur.x - x, o2.cur.z - z)); if (near < 3.2) return 'car'; track(); if (T.stacks) for (const p of T.stacks) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 1.7) return 'tyre'; if (!T.solid) return 'rail'; T.locate(x, z, c.loc ? c.loc.i : -1, spot); return T.solid(spot.i, spot.q < 0 ? -1 : 1);
  }
  let rub = 'rail', rubAt = 0; function bang(k, mat, mine, d, pan) {
    const a = mine ? 1 : falloff(d, 8) * 0.9, bus = mine ? inn : out, in2 = mine && shut, p = mine ? pan * 0.5 : pan, cut = in2 ? 5200 : mine ? 0 : 14000 / (1 + d / 50), lv = k < 0.2 ? 'light' : k < 0.5 ? 'mid' : 'heavy';
    if (mat === 'tyre') { shot('rubber', a * (0.3 + 0.75 * k), 1.12 - 0.3 * k, bus, p, cut); if (k > 0.35) shot(lv, a * 0.22 * k, 0.8, bus, p, 1600); }
    else if (mat === 'rail') { shot('rail', a * (0.13 + 0.4 * k), 0.78 - 0.26 * k, bus, p, cut); shot(lv, a * (0.1 + 0.34 * k), 1 - 0.12 * k, bus, p, cut); }
    // Hindernis und Blech getrennt: das Hindernis gibt den Charakter, das eigene Blech liegt leiser darunter und wird erst bei harten Treffern laut
    else if (mat === 'stone') { shot('rock', a * (0.34 + 0.75 * k), 1.22 - 0.42 * k, bus, p, cut); shot(lv, a * (0.05 + 0.3 * k), 0.92, bus, p, cut); }
    else if (mat === 'wood') { shot('wood', a * (0.4 + 0.65 * k), 1.2 - 0.34 * k, bus, p, cut); if (k > 0.18) shot('splinter', a * (0.12 + 0.6 * k), 1.1 - 0.25 * k, bus, p, cut); shot(lv, a * 0.26 * k, 0.95, bus, p, cut); }
    else if (mat === 'steel') { shot('girder', a * (0.25 + 0.6 * k), 1.12 - 0.25 * k, bus, p, cut); shot(lv, a * (0.08 + 0.3 * k), 1, bus, p, cut); }
    else if (mat === 'dirt') { shot('earth', a * (0.4 + 0.8 * k), 1.15 - 0.3 * k, bus, p, cut); if (k > 0.3) shot(lv, a * 0.24 * k, 0.85, bus, p, 3000); }
    else { shot(lv, a * (0.2 + 0.42 * k), 1.06 - 0.14 * k, bus, p, cut); if (k > 0.25) shot('light', a * 0.2, 0.7, bus, p, cut); }
    if (k > 0.55 && mat !== 'tyre' && mat !== 'dirt') shot('glass', a * 0.24 * k, 1, bus, p, cut); if (mine || k > 0.4) shot('boom', a * (0.12 + 0.6 * k) * (in2 ? 1.25 : 0.8), 1.25 - 0.4 * k, bus, 0, 0);
  }
  return {
    resume: () => S.resume(), volume: (v) => { S.setVolume(v); to(master.gain, v, 0.05); }, beep: () => S.beep(), go: () => S.go(), lap: (b) => S.jingle(b),
    cars(cars, me, cam, dt, cockpit) {
      if (!me || !cam) return; if (!me.fx && !me.fz) return; fresh = performance.now(); idle = false; meC = me; camP = [cam.position.x, cam.position.y, cam.position.z]; camE = cam.matrixWorld.elements; const w = cockpit ? 2 : view(me, cam); room(me, w); motors(cars, me, cam, dt, w); ground(me, cars, dt, w, cam); horns(cars, me, cam); people(cars, me, cam, dt);
    },
    airdrop, arms,
    // Waffen (guns.js): kind = mg | ping | whoosh | burst, p = Ort, d = Abstand zur Kamera (0 = selbst)
    // struck = Kugel schlägt ein: mat wie bei crash, d = Abstand (0 = eigenes Auto)
    struck(mat, p, d) { const r = Math.random(), k = mat === 'car' ? (r < 0.62 ? 'punch' : r < 0.8 ? 'ping' : r < 0.95 ? 'zing' : 'chip') : mat === 'rail' || mat === 'steel' ? (r < 0.6 ? 'ping' : 'zing') : mat === 'wood' ? 'splinter' : r < 0.12 && mat === 'stone' ? 'zing' : 'chip'; this.arm(k, p, d); if (mat !== 'car' && d < 9) this.arm('zip', p, d); },
    arm(kind, p, d) {
      if (!shots[kind]) return; const t = performance.now(), mine = !d; if (kind !== 'whoosh' && kind !== 'burst') { const k = kind + (mine ? 1 : 0); if (t - (armT[k] || 0) < (mine ? 45 : 85)) return; armT[k] = t; }
      const [ref, vol] = { mg: [10, 0.34], ping: [6, 0.26], punch: [7, 0.42], zing: [9, 0.24], chip: [5, 0.3], splinter: [5, 0.22], zip: [4, 0.4], whoosh: [12, 0.5], burst: [22, 1] }[kind], g = vol * (mine ? 1 : falloff(d, ref)); if (g < 0.012) return; let pan = 0; if (!mine && camP) { const e = camE; pan = e ? clamp(((p.x - camP[0]) * e[0] + (p.y - camP[1]) * e[1] + (p.z - camP[2]) * e[2]) / Math.max(1, d), -1, 1) * 0.85 : 0; }
      shot(kind, g, kind === 'mg' ? 0.94 + Math.random() * 0.12 : 0.84 + Math.random() * 0.34, mine ? inn : out, pan, mine ? (shut ? 3800 : 0) : 15000 / (1 + d / 80));
    },
    show(s, cam, me, dt) { if (showy && s && me) showy(s, cam, me, dt, shut ? 2 : Math.min(inside, 1)); },
    hit(v, slide) { const t = performance.now(); if (slide > 1 && t - rubAt > 120) { rubAt = t; rub = material(null, meC); } if (v > 0.8 && v < 2.2 && t - lastHit > 160) { lastHit = t; bang(Math.min(0.18, v / 14), material(null, meC), true, 0, 0); } const s = clamp(slide / 30, 0, 1), sp = clamp(slide / 45, 0, 1), cm = shut ? 4200 : 16000, st = rub === 'stone', wo = rub === 'wood', me2 = st || wo || rub === 'dirt' ? 0.3 : 1; set('scrapeStone', st ? 0.5 * s : 0, 0.75 + 0.5 * sp, cm, 0, inn, 0.03); set('scrapeWood', wo ? 0.5 * s : 0, 0.6 + 1.5 * sp, cm, 0, inn, 0.03); set('scrape1', me2 * 0.24 * Math.min(s, 1 - 0.6 * s), 0.8 + 0.35 * sp, shut ? 4200 : 16000, 0, inn, 0.03); set('scrape2', me2 * 0.28 * s * s, 0.8 + 0.3 * sp, shut ? 4200 : 16000, 0, inn, 0.03); }, quiet() { set('scrapeStone', 0, 1, 16000, 0, inn, 0.08); set('scrapeWood', 0, 1, 16000, 0, inn, 0.08); set('scrape1', 0, 1, 16000, 0, inn, 0.08); set('scrape2', 0, 1, 16000, 0, inn, 0.08); },
    crash(h, d, mine) { const t = performance.now(), k = clamp(h.dv / 13, 0.03, 1); if ((!mine && (k * falloff(d, 8) < 0.03 || t - lastHit < 90))) return; lastHit = t; const q = V.get(h.car); bang(k, material(h, h.car), mine, d, mine ? clamp(-(h.x || 0) * 0.5, -0.6, 0.6) : q && q.now ? q.now.pan : 0); },
    stop() { V.forEach(drop); V.clear(); hush(); live.forEach((x) => { try { x.s.stop(); } catch { /* schon aus */ } }); live.length = 0; inside = -1; susp = null; crowd = cele = airT = 0; S.silence(); },
    stats: () => new Promise((ok) => { const r = { voices: [...V.values()].filter((v) => v.on || v.old).length, all: V.size, shots: live.filter((x) => x.end > now()).length, loops: Object.keys(L).length, nan, state: ctx.state, view: inside, worklet: ready }; if (!limiter) return ok(r); limiter.port.onmessage = (m) => ok({ ...r, ...m.data }); limiter.port.postMessage(1); }),
    ctx, count: () => V.size, out: post, lanes: { L, live, own: oB, out: [xL, xG], inn: iL }   // Abgriffe für Messläufe
  };
}
