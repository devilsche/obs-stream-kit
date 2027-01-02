/* Race – Gegner: fahren mit derselben Physik wie der Spieler, nur die Eingaben kommen von hier.
 * Ideallinie (außen anfahren, innen am Scheitel, nach außen tragen lassen: track.js arc()) und machbares Tempo aus track.js line(); Ausweichen nach vorn und zur Seite.
 *   ideal(T, spec)                    → { q, v, k } je Streckenpunkt;  lapTime(T, spec) = gerechnete Runde in s, real(T, spec) = gemessene auf Hard
 *   match(T, ref, skill, lap)         → Können und Stärke der Gegner nach der besten Runde des Spielers
 *   level(T, spec, ref, k)            → Fahrdaten, mit denen spec in die Nähe von ref rückt (gemischtes Feld)
 *   createDriver(T, car, skill, seed) → f(dt, cars), setzt car.input
 *   createForm(T, cars)              → { know(c, zeit, auto), lap(c, zeit, runde), ref } Mehrspieler: Gegner nach dem schnellsten Menschen richten
 *   patience(T, car, cars)           → 0…1: wie sehr ein Gegner auf den besten, zurückgefallenen Menschen wartet
 * skill: 0,2 Easy, 0,6 Medium, 1 Hard = 86, 92 und 104,5 % des gerechneten Kurventempos (tempo()). */
import { line, HALF, LOOSE } from './track.js';
import { TRACKS } from './ai-pace.js';
import { chooser, rig } from './tyres.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), memo = new WeakMap(), of = (T) => { let m = memo.get(T); if (!m) memo.set(T, m = { cache: new Map(), times: new Map(), mixed: new Map() }); return m; };   // je Strecke eigene Werte
const wide = (sp) => (sp.cls === 'truck' || sp.cls === 'bus' || sp.body === 'bus' ? 0.35 : 0);   // breite Fahrzeuge halten mehr Abstand zum Rand

// Höhenverlauf: über eine Kuppe wird das Auto leicht und hält in der Kurve weniger, bergab wird der Bremsweg länger. Senkt nur, wo es nötig ist (in der Ebene bleibt alles gleich).
function relief(T, sp, calm, L) {
  const N = T.N, d = Math.max(2, Math.round(16 / T.ds)), h = d * T.ds, at = (i) => ((i % N) + N) % N, mu = sp.grip * 0.93 * calm;
  const slope = (i) => (T.Y[at(i + d)] - T.Y[at(i - d)]) / (2 * h), bend = (i) => (T.Y[at(i + d)] - 2 * T.Y[i] + T.Y[at(i - d)]) / (h * h);
  for (const v of [L.v, L.top]) {
    for (let i = 0; i < N; i++) { const b = bend(i); if (b >= 0) continue; const m = mu * (1 - (1 - (sp.loose || LOOSE)) * T.loose(i)), k = Math.abs(L.k[i]) - m * (b + sp.aero / sp.mass); if (k > 1e-5) v[i] = Math.min(v[i], Math.sqrt(m * 9.81 / k)); }
    for (let n = 2 * N; n > 0; n--) { const i = at(n), j = at(n + 1), a = sp.grip * 7.6 * calm * (1 - (1 - (sp.loose || LOOSE)) * T.loose(i)) + 9.81 * Math.min(0, slope(i)); v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * Math.max(2, a) * T.ds)); }
  }
  return L;
}
function calc(T, sp) {
  const P = sp.power * 735 * 0.86, vmax = Math.min(95, sp.vmax || 95), calm = sp.cls === 'truck' || sp.cls === 'bus' || sp.body === 'bus' ? 0.94 : 1;   // hoher Schwerpunkt: etwas Reserve in Kurven
  return relief(T, sp, calm, line(T, sp.grip * 0.93 * calm, sp.aero / sp.mass / 9.81, (v) => Math.max(0.3, Math.min(sp.grip * 6.5, P / (sp.mass * Math.max(8, v))) - sp.drag * v * v / sp.mass), sp.grip * 7.6 * calm, vmax, 1.7 + wide(sp), sp.loose));
}
export function ideal(T, sp) { sp = rig(T, sp); const { cache } = of(T); if (!cache.has(sp)) cache.set(sp, calc(T, sp)); return cache.get(sp); }
// Wie sehr es auf die Ideallinie ankommt: 0 auf Geraden (auch weite Kurven zählen, wenn sie bei dem Tempo Querkraft kosten), 1 von rund 150 m vor bis 40 m hinter einer Kurve, weich dazwischen
function duty(T, L) {
  if (L.need) return L.need; const N = T.N, W = new Float64Array(N), cap = 0.0032, a = Math.round(60 / T.ds), b = Math.round(130 / T.ds), c = Math.round(35 / T.ds);
  for (let i = 0; i < N; i++) { const k = Math.abs(L.k[i]); if (k < cap && k * L.v[i] * L.v[i] < 4) continue; for (let d = -a - b; d <= c * 2; d++) { const w = d < -b ? 1 - (-b - d) / a : d > c ? 1 - (d - c) / c : 1, j = ((i + d) % N + N) % N; if (w > W[j]) W[j] = w; } }
  for (let i = 0; i < N; i++) W[i] = W[i] * W[i] * (3 - 2 * W[i]); return (L.need = W);
}
chooser((T, l) => l.reduce((a, b) => (lapTime(T, b) < lapTime(T, a) ? b : a)));   // Automatik der Reifenwahl
export function lapTime(T, sp) { sp = rig(T, sp); const { times } = of(T); if (!times.has(sp)) { let t = 0; for (const v of ideal(T, sp).v) t += T.ds / v; times.set(sp, t); } return times.get(sp); }
// Runde, die die KI auf Hard wirklich fährt: gerechnet mal gemessenes Verhältnis (ai-pace.js), es schwankt je Auto und Strecke um bis zu 8 %
export const real = (T, sp) => lapTime(T, sp) * (sp.pace?.[TRACKS.indexOf(T.fog ? T.base : T.id)] || 1);
// Kleine Anpassung der Leistung (und ein Hauch Grip), nur für die KI: Ein BMW 2002 bleibt langsamer als ein M3, aber nicht hoffnungslos.
// KEEP = Anteil des echten Abstands je Runde, der erhalten bleibt; schnellere Autos einer Klasse bleiben damit vorn.
const KEEP = 0.6;
// k < 1: so viel schneller als ref (der Spieler fährt schneller, als die KI es mit gleichem Auto könnte), dann bis +60 % Leistung
export function level(T, sp, ref, k = 1) {
  sp = rig(T, sp); ref = ref && rig(T, ref); const { cache, times, mixed } = of(T); if (!ref || (sp === ref && k === 1)) return sp; if (!mixed.has(sp)) mixed.set(sp, new Map()); const by = mixed.get(sp), key = ref; if (!by.has(key)) by.set(key, new Map()); if (by.get(key).has(k)) return by.get(key).get(k);
  const a = real(T, ref), goal = (a + (real(T, sp) - a) * KEEP) * k; let best = sp, d0 = Math.abs(real(T, sp) - goal);
  if (d0 / goal > 0.002) for (let f = 0.66; f < (k < 1 ? 1.601 : 1.201); f += 0.02) { const s = { ...sp, power: sp.power * f, torque: sp.torque * f, grip: sp.grip * (1 + (f - 1) * 0.35) }, d = Math.abs(real(T, s) - goal); cache.delete(s); times.delete(s); if (d < d0) { d0 = d; best = s; } }
  by.get(key).set(k, best); return best;
}
/* Gegner nach dem Spieler richten: lap = seine beste fliegende Runde mit dem Auto ref, skill = Stufe. Hard fährt 1 % langsamer, Medium 3 %, Easy 5 %:
 * Die Bestzeit fährt man nicht jede Runde (die KI schon), Medium entspricht also dem üblichen Tempo des Spielers, Hard schlägt, wer fast jede Runde trifft.
 * → { skill, k } für createDriver und level; über das Können der KI hinaus (skill 1) hilft ein stärkeres Auto (k). Ohne Runde gilt die Stufe selbst. */
export function match(T, ref, skill, lap) {
  if (!lap) return { skill, k: 1 }; const hard = real(T, ref), want = lap * (1.03 - (skill - 0.6) * 0.05), mid = T.def?.mid || 1.069, s = 0.6 + (mid - want / hard) / (mid - 1) * 0.4;   // mid = Runde auf Medium geteilt durch die auf Hard
  return s <= 1 ? { skill: Math.max(-0.4, s), k: 1 } : { skill: 1, k: Math.max(0.8, Math.round(want / hard * 100) / 100) };
}

/* Mehrspieler: Maßstab ist der schnellste Mensch im Rennen (nie ein Auto, das gerade die KI fährt). know = gespeicherte Bestrunde, auch mit einem anderen Auto der Klasse;
 * lap = Runde in diesem Rennen. Es gilt die Mitte aus Rekord und Tagesform, höchstens 4 % langsamer als der Rekord: eine verpatzte Runde bremst das Feld nicht aus.
 * Andere Autos behalten KEEP ihres Abstands. Ohne jede Zeit gilt die Stufe, höchstens FRESH. */
const FRESH = 0.75; export const robot = (c) => !c.human || !!c.bot;
export function createForm(T, cars) {
  const old = new Map(), now = new Map(), F = { ref: null, know, lap, set };
  const est = (c) => { const o = old.get(c), n = now.get(c); return o && n ? clamp((o + n) / 2, o * 0.97, o * 1.04) : n || o || 0; };
  function set() {
    let ref = null, t = 0; for (const c of cars) { const e = c.human ? est(c) : 0; if (e && (!ref || e < t)) { ref = c; t = e; } } F.ref = ref && { c: ref, t };
    for (const c of cars) if (robot(c)) c.skill = ref ? match(T, c.spec, c.level, t * (1 + (real(T, c.spec) / real(T, ref.spec) - 1) * KEEP)).skill : Math.min(c.level, FRESH);
  }
  const ok = (c, t) => { const r = real(T, c.spec); return t > r * 0.6 && t < r * 1.6; };
  function know(c, t, sp) { if (sp) t *= real(T, c.spec) / real(T, sp); if (c.human && ok(c, t)) { old.set(c, t); set(); } }
  function lap(c, t, n) { if (n < 2) { if (now.has(c)) return; t *= 0.94; } if (!c.human || !ok(c, t)) return; now.set(c, n > 2 && now.has(c) ? Math.min(t, now.get(c)) : t); set(); }   // die erste Runde beginnt im Stand
  set(); return F;
}

// Anteil des gerechneten Tempos je Können: Easy 0,86, Medium 0,92, Hard 1,045 (PUSH = Reserve des Autos und des Bodens); weiter oben gewinnt nichts mehr, die Autos rutschen nur nach außen
const tempo = (s, push) => (s < 0.6 ? 0.83 + 0.15 * s : 0.92 + (push - 0.055) * (s - 0.6) / 0.4);
/* Warten auf Zurückgefallene: c.human kennzeichnet Menschen (race.js, carrier.js), prog den Weg seit dem Start. Es zählt der beste Mensch im Rennen: bis 2,5 s Abstand
 * fährt der Gegner normal, bis 8 s wird er immer gemütlicher. Wer im Ziel ist, zählt nicht mehr. lead = Vorsprung in Sekunden, null ohne Menschen. */
const lead = (T, c, cars) => { let b = null; for (const o of cars) if (o !== c && !robot(o) && !o.done && (!b || o.prog > b.prog)) b = o; return b && (c.prog - b.prog) * lapTime(T, c.spec) / T.length; };
export function patience(T, c, cars) {
  return robot(c) && !c.done ? clamp(((lead(T, c, cars) ?? 0) - 2.5) / 5.5, 0, 1) : 0;
}
/* Fahrfehler, nur wenn ein Mensch mitfährt: selten im Kampf (Easy öfter als Hard), bei großem Vorsprung etwa alle 25 s. due zählt herunter, der Fehler kommt vor der nächsten Kurve:
 * late = zu spät gebremst, kommt weit heraus; slow = zu vorsichtig; gear = verschaltet. → { run(dt, …) setzt pace, out (m nach außen), coast, gas } */
function blunders(T, c) {
  const E = { pace: 1, out: 0, coast: false, gas: 1, n: 0 }, draw = () => 0.6 + 0.8 * Math.random(); let due = draw(), kind = '', t = 0;
  E.run = (dt, cars, braking, busy) => {
    E.pace = E.gas = 1; E.out = 0; E.coast = false; if (kind) {
      t += dt; if (kind === 'late') { E.coast = t < 0.22; if (t >= 0.22) { E.pace = 0.87; E.out = 1.3; } } else if (kind === 'slow') E.pace = 0.84; else E.gas = t < 0.75 ? 0 : 1;
      if (t > (kind === 'gear' ? 0.8 : 2.8) || busy) kind = ''; return;
    }
    const d = lead(T, c, cars); if (d === null || !robot(c) || c.done) return; const calm = 130 - 75 * (0.6 - Math.min(1, c.level ?? 0.6) + 0.4);   // s zwischen zwei Fehlern im Kampf: Hard 130, Medium 100, Easy 70
    due -= dt / (d > 2.5 ? Math.max(25, calm - (calm - 25) * (d - 2.5) / 3.5) : calm); if (due > 0 || busy || !braking || c.fwd < 12) return;
    due = draw(); t = 0; E.n++; const r = Math.random(); kind = r < 0.5 ? 'late' : r < 0.8 ? 'slow' : 'gear';
  }; return E;
}
export function createDriver(T, car, skill, seed) {
  const L = ideal(T, car.spec), P = [0, 0, 0], box = car.dims.box, edge = 1.3 + wide(car.spec); const need = duty(T, L); const err = blunders(T, car); let braked = false, shift = 0, beside = 0, stuck = 0, crawl = 0, back = 0, cross = 0, honk = 0, calm = 0, lane = null, was = 0; const home = (((seed * 7.31) % 1 + 1) % 1 * 2 - 1) * (HALF - edge - 1.2);   // eigene Lieblingsspur
  const PUSH = T.def?.sand ? 0.15 : car.spec.push || 0.18;   // auf Schotter und Sand ist die Reserve kleiner: darüber rutschen starke Autos in die Felsen
  return function (dt, cars) {
    if (car.dmg.wreck) { stuck = back = 0; return; }
    const c = car, s = c.cur, I = c.input, v = Math.max(0, c.fwd), i = c.loc.i, at = (d) => ((i + Math.round(d / T.ds)) % T.N + T.N) % T.N;
    // Auf der Geraden bleibt jeder auf seiner Spur (anfangs die des Startplatzes, danach die, auf der er aus der Kurve kommt) und zieht erst vor der Kurve auf die Ideallinie
    const nd = need[i]; if (lane === null || (nd < 0.02 && was >= 0.02)) lane = clamp(c.loc.q, -HALF + edge + 0.6, HALF - edge - 0.6); was = nd; if (nd < 0.02 && c.loc.s > 60) lane += clamp(home - lane, -0.7 * dt, 0.7 * dt); const base = (j) => L.q[j] + (lane - L.q[j]) * (1 - need[j]);
    // Verkehr: wer dicht vor mir fährt → zur freieren Seite; wer neben mir ist → Platz lassen. Abstände nach den Maßen beider Fahrzeuge (Pkw: 5,2 m lang, 1,9 m breit)
    // Platz lassen: lo … hi = Streifen, der mir neben den anderen bleibt. Die Ideallinie zieht in der Kurve quer über die Bahn; wer gerade jemanden neben sich hat, bleibt trotzdem auf
    // seiner Seite, bis der andere vorbei oder deutlich zurück ist. Menschen bekommen etwas mehr Luft. by = der Nächste davon
    let want = 0, hold = 1e9, lo = -HALF + edge, hi = HALF - edge, by = null, bs = 0;
    for (const o of cars) {
      if (o === c) continue; let ds = o.loc.s - c.loc.s; if (ds > T.length / 2) ds -= T.length; if (ds < -T.length / 2) ds += T.length;
      const b = o.dims.box, front = Math.max(4.2, box.z1 - b.z0), rear = Math.max(4.2, b.z1 - box.z0), more = front - 4.2, wd = Math.max(0, box.x + b.x - 1.85); if (ds > 60 + more || ds < -rear - 2) continue;
      const dq = o.loc.q - c.loc.q, close = v - o.fwd;
      if (!o.dmg.wreck && v > 6 && ds < front + 1.2 + Math.max(0, close) * 0.5 && ds > -rear - 1.5 - Math.max(0, -close) * 0.9 - v * 0.05 && Math.abs(dq) > (box.x + b.x) * 0.75) {
        const k = o.loc.i, drift = clamp((o.cur.vx * -T.TZ[k] + o.cur.vz * T.TX[k]) * 0.35, -0.8, 0.8), gap = box.x + b.x + (o.human ? 0.75 : 0.5), e = dq > 0 ? Math.min(o.loc.q, o.loc.q + drift) - gap : Math.max(o.loc.q, o.loc.q + drift) + gap;
        if (dq > 0 ? e < hi : e > lo) { if (dq > 0) hi = e; else lo = e; if (!by || Math.abs(ds) < Math.abs(bs)) { by = o; bs = ds; } }
      }
      if (ds > 1 + more && ds < 9 + more + Math.max(0, close) * 1.6 + v * 0.25 && Math.abs(dq) < 2.5 + wd) { const room = o.loc.q > 0 ? -1 : 1; want = o.loc.q + room * (2.9 + wd) - base(at(ds)); if (ds < 7 + more + close * 0.8 && Math.abs(dq) < 1.9 + wd) hold = Math.min(hold, o.fwd + (ds - 5.2 - more) * 0.9); }
      else if (ds <= front + 1.3 && ds >= -rear - 1.3 && Math.abs(dq) < 3.4 + wd) want = dq > 0 ? Math.min(want, -(3.3 + wd - Math.abs(dq)) - 0.6) : Math.max(want, 3.3 + wd - Math.abs(dq) + 0.6);
    }
    // Kisten, Krater und Ölspuren: den freien Streifen suchen, der am nächsten liegt; eine volle Kiste reizt, wer nicht vorn fährt, zum knappen Vorbeifahren
    let gate = null; if (c.haz.length) {
      const reach = 16 + v * 2.6, l = []; for (const h of c.haz) { if (h.seen === false) continue; let ds = h.s - c.loc.s; if (ds > T.length / 2) ds -= T.length; if (ds < -T.length / 2) ds += T.length; if (ds > -box.z1 - h.r && ds < reach) l.push([ds, h]); }
      if (l.length) { l.sort((a, b) => a[0] - b[0]); const near = l[0][0], m = box.x + 0.45 + 0.2 * need[at(Math.max(0, near))], E = HALF - edge + 0.35, gaps = (l) => { const free = []; let x = -E; for (const [a, b] of l.map(([, h]) => [h.q - h.w - m, h.q + h.w + m]).sort((a, b) => a[0] - b[0])) { if (a > x) free.push([x, a]); x = Math.max(x, b); } if (x < E) free.push([x, E]); return free; }, span = (d2) => l.filter(([d]) => d < near + d2), far = span(Math.max(32, v * 1.8)), now = gaps(far).some(([a, b]) => b - a > 0.3) ? far : span(32), box1 = now.filter(([, h]) => h.k === 'crate'), free = gaps(now).map((g) => [...g, 0]);
        if (box1.length && box1.length < now.length) for (const g of gaps(box1)) free.push([...g, 4]);   // lieber durch Öl oder Krater als gegen eine Kiste
        const o = base(at(Math.max(0, near))) + shift, h = l[0][1]; let aim = o; if (h.k === 'crate' && !h.open && near > 0 && Math.abs(o - h.q) < 4.5 && ((seed * 0.61 + (h.n || 0) * 0.37) % 1) < 0.6) { const r = o > h.q ? 1 : -1, e = h.q + r * (h.w + m + 0.3); aim = e + r * 0.4 * Math.max(0, (c.loc.q - e) * r); };
        let d1 = 1e9; const tight = clamp(1.4 - near / (10 + v * 1.4), 0, 1) * 2; for (const [a, b, soft] of free) { const q = clamp(aim, a, b), side = Math.abs(clamp(c.loc.q, a, b) - c.loc.q), d = Math.abs(q - aim) + tight * side + soft + (b - a < 0.3 ? 7 : 4.5 * clamp((2.2 - b + a) / 1.2, 0, 1)) + 5 * Math.max(0, side - 0.4 - 3 * Math.max(0, near - box.z1 - h.r) / Math.max(8, v)); if (d < d1) { d1 = d; gate = [a, b, q]; } }
        if (gate) { want = gate[2] - base(at(Math.max(0, near))); const side = Math.max(0, gate[0] - c.loc.q, c.loc.q - gate[1]); if (side > 0.15 && near > 0) hold = Math.min(hold, Math.max(7, (near - box.z1 - h.r + 4) / (side / 3.6 + 0.35))); } }   // zu spät dran: bremsen
    }
    // Abholpunkt (guns.js): hinfahren, wenn gerade weder Verkehr noch Hindernis stört
    if (c.lure && !gate && !want && hold > 1e8) { let ds = c.lure.s - c.loc.s; ds -= T.length * Math.round(ds / T.length); if (ds > 3) want = c.lure.q - base(at(ds)); }
    beside = by ? 1.5 : Math.max(0, beside - dt); const rate = gate ? 6 : beside > 0 ? 2.2 : 4.5; shift += clamp(want - shift, -rate * dt, rate * dt);   // nach dem Duell gemächlich zurück auf die Linie
    err.run(dt, cars, braked, !!gate || beside > 0); const look = Math.max(5, c.wb * 1.5) + v * 0.42, j = at(look); let q = gate ? clamp(base(j) + shift, gate[0], gate[1]) : clamp(base(j) + shift - Math.sign(T.K[j]) * err.out, -HALF + edge, HALF - edge), tight = 90;
    if (by) {
      const E = HALF - edge + 0.5, a = Math.max(-E, lo), b = Math.min(E, hi), to = a <= b ? clamp(q, a, b) : lo > -HALF + edge && hi < HALF - edge ? (lo + hi) / 2 : clamp(q, -E, E), full = a > b || gate && (to < gate[0] - 0.2 || to > gate[1] + 0.2);
      if (!full || !gate) { q = to; shift = clamp(q - base(j), -2 * HALF, 2 * HALF); } if (full) hold = Math.min(hold, Math.max(6, by.fwd - 3));   // kein Platz für beide: dahinter einordnen
      // daneben ist der Bogen enger als auf der Ideallinie: so schnell, wie es auf dieser Spur geht, rechtzeitig vorher
      for (let d = 0; d < 20 + v * 1.6; d += 6) { const n = at(d), k = Math.abs(T.K[n]) / Math.max(0.5, 1 - T.K[n] * q), l = Math.abs(L.k[n]); if (k > 0.002 && k > l) tight = Math.min(tight, Math.sqrt(L.v[n] ** 2 * Math.max(0.5, Math.max(l, 0.002) / k) + 2 * 5 * d)); }
    }
    T.point(j, q, P);
    const dx = P[0] - s.x, dz = P[2] - s.z, lr = dx * c.rx + dz * c.rz, lf = dx * c.fx + dz * c.fz, ang = Math.atan2(lr, lf);
    const aLat = c.spec.grip * (1 - (1 - (c.spec.loose || LOOSE)) * T.loose(i)) * (9.81 + c.spec.aero * v * v / c.spec.mass), lim = Math.min(0.6, v > 6 ? Math.atan(c.wb * aLat / (v * v)) + 0.075 : 1);
    const steer = Math.atan(2 * c.wb * Math.sin(ang) / Math.hypot(dx, dz)) * 1.12; I.steer = clamp((steer - 0.8 * c.dmg.pull * Math.min(1, v / 8)) / lim, -1, 1); I.fast = true;
    // Wer in der Kurve von der Ideallinie gedrängt wird, fährt einen engeren Bogen und muss langsamer sein
    calm += clamp(patience(T, c, cars) - calm, -0.25 * dt, 0.15 * dt); const ease = err.pace * (1 - calm * clamp(0.1 - ((c.level ?? skill) - 0.6) * 0.05, 0.08, 0.1));   // Hard wartet etwas weniger
    const pace = ease * (0.7 + 0.3 * Math.min(...c.dmg.wheel) - 0.25 * Math.max(...c.dmg.lost)) * (tempo(c.skill ?? skill, PUSH) + (T.def?.eager || 0) + 0.012 * Math.sin(c.loc.s * 0.004 + seed * 9)) * (c.done ? 0.85 : 1) * (1 - Math.min(0.08, 0.022 * Math.max(0, Math.abs(c.loc.q - L.q[i]) - 1) * need[i])), target = Math.min(hold, L.top[at(3 + v * 0.12)] * pace, tight * Math.min(1, pace)), e = target - v;
    I.throttle = clamp(e * 0.6 + 0.25, 0, c.done ? 0.6 : 1) * (Math.abs(c.beta) > 0.2 ? 0.5 : 1); I.brake = e < -0.8 ? clamp(-e * 0.28, 0, 1) : 0; I.hand = 0; I.noReverse = true; braked = e < -0.8; if (err.coast) I.brake = 0; I.throttle *= err.gas;
    // Schotter: voll eingeschlagen und trotzdem auf dem Weg nach außen heißt, die Vorderräder schieben. Dann Gas weg, je näher am Rand, desto mehr, bis sie wieder greifen
    if (T.loose(i) > 0.5 && v > 9 && Math.abs(I.steer) > 0.85) { const out = -Math.sign(I.steer), wide = out * c.loc.q, go = out * (s.vx * -T.TZ[i] + s.vz * T.TX[i]); if (wide > 1.5 && go > 0.5) { const k = clamp((wide + go * 0.7 - 4.2) / 2, 0, 1); I.throttle *= 1 - k; if (wide > 4.6) I.brake = Math.max(I.brake, 0.35 * k); } }
    // hängt einer länger hinter einem Langsameren fest, hupt er kurz (danach mindestens 9 s Ruhe)
    if (hold < target + 0.01 && hold < v + 1.5 && v > 5 && !c.done) cross += dt; else cross = cross > 0 ? Math.max(0, cross - dt) : Math.min(0, cross + dt); if (cross > 1.6) { honk = 0.25 + 0.35 * ((seed * 0.37) % 1); cross = -9; } honk -= dt; I.horn = honk > 0;
    // festgefahren: zurücksetzen
    if (!c.held && v < 1.5 && back <= 0) { stuck += dt; if (stuck > 1.8) { back = 1.5; stuck = 0; const far = Math.abs(c.loc.s - (c.stuckS ?? -99)); c.stuckN = far < 12 ? (c.stuckN || 0) + 1 : 1; c.stuckS = c.loc.s; } } else if (v > 4) stuck = 0;
    if (!c.held && !c.done && v < 5) { crawl += dt; if (crawl > 9) { c.stuckN = 3; crawl = 0; } } else crawl = Math.max(0, crawl - 2 * dt);   // kriecht nur noch (schwer beschädigt): wie festgefahren behandeln
    if (back > 0) { back -= dt; I.noReverse = false; I.throttle = 0; I.brake = 1; I.steer = -I.steer; }
    if (c.stuckN > 2 || c.over > 3) { c.place(i, clamp(c.loc.q, -4, 4)); c.stuckN = 0; if (c.dmg.total) { c.repair(); if (c.model) c.model.heal(); } if (c.onReset) c.onReset(c); }
  };
}
