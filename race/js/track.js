/* Race – die Strecke: Mittellinie, Höhen, Breite, Randbeläge und das Gelände darum. Reine Rechnung, läuft auch in Node.
 * Jede Strecke ist eine eigene Datei in tracks/<id>.js (Daten und Abweichungen), ihr Aussehen steht in tracks/<id>-world.js. Neue Strecke: beide
 * Dateien anlegen, hier in TRACKS eintragen, dann scripts/build_race_net.mjs laufen lassen.
 *   Definition: { id, name, short, about, pts: [[x, z, Höhe], …] }  und, wo sie vom Üblichen abweicht:
 *     edge(T, i, side, k)  Abstand Mitte → Leitplanke;  ground(T) → f(x, z) Geländehöhe;  tube { x, z, r, a0, a1 } Tunnel auf einem Kreisbogen;  wall(T, i, side) → 0 Leitplanke, 1 Mauer, 2 Tunnelwand
 *     dirt(T, i) → 0…1 Schotterfahrbahn (weniger Halt, Staub, keine Randsteine);  relief(s, q) → m Höhe von Wellen, Löchern und Wällen darauf, WET = ab dieser Tiefe steht Wasser;  lift [[s, halbe Länge, Höhe], …] Sprungkuppen;  sand  neben der Bahn Sand statt Gras;  dust [r, g, b] Farbe der Staubfahne;  tyres  Krümmung, ab der Reifenstapel stehen;  wild  kein Fangzaun außerhalb der Zielgeraden;  pace [Medium, Hard] gemessene KI-Runde durch gerechnete (ai.js match);  eager  Zuschlag auf das Tempo der KI;  only [Klassen]
 * Richtung: s wächst in Fahrtrichtung; q = seitlicher Abstand zur Mitte in Metern, + = rechts.
 */
import forest from './tracks/forest.js';
import coast from './tracks/coast.js';
import dustline from './tracks/dustline.js';
import ridge from './tracks/ridge.js';
import { pools, POND } from './puddles.js';
// Tunnelröhre beider Strecken: halbe Breite, Höhe der geraden Wand, Scheitel (Bild in tracks/*-world.js, Grenze für die Kamera)
export const BORE = { hw: 9.1, spring: 3.3, crown: 7.3 };
export const HALF = 6.5;          // halbe Fahrbahnbreite
export const KERB = 1.1;          // Breite der Randsteine
export const WET = 0.052;         // Schlaglöcher ab dieser Tiefe (m) sind Pfützen (nur Strecken mit relief)
export const STEP = 2;            // Abstand der Stützpunkte in Metern
// Jede Strecke gibt es auch bei Regen: gleicher Verlauf, eigene Kennung (damit eigene Rekorde, eigene Wahl in Lobby und Chat). base = trockene Strecke, wet = Regen
const rain = (d) => ({ ...d, id: d.id + '-rain', base: d.id, wet: 1, name: d.name + ', rain', short: (d.short || d.name) + ' rain', about: d.about.replace(/, (high noon|evening sun)/, '') + ', heavy rain' });
// Nebel: trockene Fahrbahn und gleiche Haftung wie bei Sonne, nur die Sicht ist kurz
const fog = (d) => ({ ...d, id: d.id + '-fog', base: d.id, fog: 1, name: d.name + ', fog', short: (d.short || d.name) + ' fog', about: d.about.replace(/, (high noon|evening sun)/, '') + ', thick fog' });
// Abendrot und Nacht: trocken wie bei Sonne. Winter: Schneedecke, in den Spuren nasser Belag, dazu Eisplatten (Untergrund 8) und eigener Halt je Reifen (tyres.js)
const plain = (d) => d.about.replace(/, (high noon|evening sun)/, ''), at = (d, k, n, t) => ({ ...d, id: d.id + '-' + k, base: d.id, [k]: 1, name: d.name + ', ' + n, short: (d.short || d.name) + ' ' + n, about: plain(d) + ', ' + t });
const dusk = (d) => at(d, 'dusk', 'sunset', 'low evening sun'), night = (d) => at(d, 'night', 'night', 'headlights and moonlight'), snow = (d) => at(d, 'snow', 'snow', 'snow and ice');
const DRY = [forest, coast, dustline, ridge];
export const TRACKS = Object.fromEntries([...DRY, ...DRY.map(rain), ...DRY.map(fog), ...DRY.map(dusk), ...DRY.map(night), ...[forest, ridge].map(snow)].map((d) => [d.id, d]));
// Wetter einer Strecke. under(id, wetter) = dieselbe Strecke bei diesem Wetter; gibt es sie so nicht (Schnee am Meer und in der Wüste), bleibt die Sonne
export const SKIES = { sun: 'Sunny', dusk: 'Sunset', night: 'Night', fog: 'Foggy', rain: 'Rainy', snow: 'Snowy' };
export const skyOf = (id) => { const d = TRACKS[id] || {}; return d.wet ? 'rain' : ['fog', 'dusk', 'night', 'snow'].find((k) => d[k]) || 'sun'; };
export const under = (id, sky) => { const b = TRACKS[id]?.base || id, k = b + '-' + sky; return TRACKS[k] ? k : b; };
export const skies = (id) => Object.keys(SKIES).filter((k) => k === 'sun' || skyOf(under(id, k)) === k);
export const anySky = (id) => { const l = skies(id); return l[Math.floor(Math.random() * l.length)]; };
export const LOOSE = 0.78;        // Halt auf Schotter gegenüber Asphalt, falls ein Fahrzeug keinen eigenen Wert hat (loose, kommt vom Reifentyp: tyres.js)
export const SOFT = 6.15;         // ab diesem Abstand zur Mitte liegt der Schotter lose
/* Matsch- und Sandstellen: D.patches = { kind: 6 | 7, list: [[s, q, halbe Länge, halbe Breite], …] }. blot() < 1 = darin; blotGL baut dieselbe Form für den Shader
 * (Funktion name(s, q): 0 außen … 1 innen, weicher Rand), damit das Bild genau zeigt, wo die Räder einsinken */
export const blot = (p, s, q) => { const x = (s - p[0]) / p[2], y = (q - p[1]) / p[3] + 0.17 * Math.sin(s * 0.9 + p[0]) + 0.09 * Math.sin(s * 2.3 + q * 1.7); return x * x + y * y; };
export const blotGL = (name, list) => { const f = (x) => Number(x).toFixed(3); return `float ${name}(float s, float q){ float d = 9., w = .17, x, y; ${list.map((p) => `if (abs(s - ${f(p[0])}) < ${f(p[2] * 1.3)}) { x = (s - ${f(p[0])}) / ${f(p[2])}; y = (q - ${f(p[1])}) / ${f(p[3])} + w * sin(s * .9 + ${f(p[0] % (2 * Math.PI))}) + .09 * sin(s * 2.3 + q * 1.7); d = min(d, x * x + y * y); }`).join(' ')} return 1. - smoothstep(.72, 1.22, d); }`; };
export const fits = (id, cls) => !TRACKS[id]?.only || TRACKS[id].only.includes(cls);   // darf diese Klasse hier fahren?
export const known = (id) => Object.prototype.hasOwnProperty.call(TRACKS, id);

// Zufallswert je Gitterpunkt. Dieselben Punkte kommen beim Bauen der Landschaft millionenfach vor, deshalb merkt sich ein kleiner Speicher die letzten (gleiche Werte, nur schneller)
const HN = 1 << 15, HX = new Float64Array(HN).fill(NaN), HY = new Float64Array(HN), HV = new Float64Array(HN);
export const hash = (x, y) => { const k = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 7 & HN - 1; if (HX[k] === x && HY[k] === y) return HV[k]; const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; HX[k] = x; HY[k] = y; return (HV[k] = s - Math.floor(s)); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; if (f === 0 && g === 0) return hash(i, j); const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function build(id = 'forest') {
  const D = TRACKS[known(id) ? id : 'forest'], PTS = D.pts;
  // zentripetale Catmull-Rom-Kurve, danach gleichmäßig nach Bogenlänge abgetastet
  const n = PTS.length, raw = [];
  const at = (k) => PTS[(k + n) % n];
  for (let k = 0; k < n; k++) {
    const p = [at(k - 1), at(k), at(k + 1), at(k + 2)], t = [0];
    for (let i = 1; i < 4; i++) t[i] = t[i - 1] + Math.sqrt(Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    for (let m = 0; m < 60; m++) {
      const u = t[1] + (t[2] - t[1]) * m / 60, o = [];
      for (let c = 0; c < 3; c++) {
        const L = (a, b, i, j) => a * (t[j] - u) / (t[j] - t[i]) + b * (u - t[i]) / (t[j] - t[i]);
        const a1 = L(p[0][c], p[1][c], 0, 1), a2 = L(p[1][c], p[2][c], 1, 2), a3 = L(p[2][c], p[3][c], 2, 3);
        o[c] = L(L(a1, a2, 0, 2), L(a2, a3, 1, 3), 1, 2);
      }
      raw.push(o);
    }
  }
  const len = [0]; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; len.push(len[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const total = len[raw.length], N = Math.round(total / STEP), ds = total / N;
  const X = new Float64Array(N), Y = new Float64Array(N), Z = new Float64Array(N);
  for (let i = 0, j = 0; i < N; i++) {
    const s = i * ds; while (len[j + 1] < s) j++;
    const f = (s - len[j]) / (len[j + 1] - len[j]), a = raw[j], b = raw[(j + 1) % raw.length];
    X[i] = a[0] + (b[0] - a[0]) * f; Z[i] = a[1] + (b[1] - a[1]) * f; Y[i] = a[2] + (b[2] - a[2]) * f;
  }
  const blur = (A, r, times) => { for (let q = 0; q < times; q++) { const B = A.slice(); for (let i = 0; i < N; i++) { let s = 0; for (let k = -r; k <= r; k++) s += B[(i + k + N) % N]; A[i] = s / (2 * r + 1); } } };
  blur(X, 4, 3); blur(Z, 4, 3); blur(Y, 12, 3);
  for (const [s, w, h] of D.lift || []) for (let i = 0; i < N; i++) { const d = Math.abs(i * ds - s) / w; if (d < 1) Y[i] += h * (0.5 + 0.5 * Math.cos(Math.PI * d)); }
  // Tangente, Krümmung (+ = Rechtskurve), Querneigung
  const TX = new Float64Array(N), TZ = new Float64Array(N), K = new Float64Array(N), BANK = new Float64Array(N);
  for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i - 1 + N) % N, dx = X[a] - X[b], dz = Z[a] - Z[b], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; }
  for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i - 1 + N) % N; K[i] = Math.asin(TX[b] * TZ[a] - TZ[b] * TX[a]) / (2 * ds); }
  blur(K, 3, 2);
  // +x ist bei Blick nach +z links → rechts = (−TZ, TX) …: q + = rechts
  for (let i = 0; i < N; i++) BANK[i] = Math.max(-0.06, Math.min(0.06, K[i] * 3.2));
  blur(BANK, 8, 2);
  const T = { id: D.id, base: D.base || D.id, wet: D.wet || 0, fog: D.fog || 0, dusk: D.dusk || 0, night: D.night || 0, snow: D.snow || 0, like: D.wet || D.snow ? D.id : D.base || D.id, name: D.name, def: D, N, ds, length: total, X, Y, Z, TX, TZ, K, BANK, tunnel: null };
  const LO = new Float64Array(N); if (D.dirt) for (let i = 0; i < N; i++) LO[i] = D.dirt(T, i); T.loose = (i) => LO[((i % N) + N) % N];
  // Belag an Punkt i, Abstand q (ohne Vorzeichen), Seite, s = genaue Stelle: 0 Asphalt, 1 Randstein, 2 Gras, 3 Kiesbett, 4 festgefahrener Schotter, 5 loser Schotter, 6 Matsch und Wasserlöcher, 7 Sand, 8 Pfütze auf Asphalt (nur bei Regen)
  let PL = null; T.pools = () => (T.wet || T.snow ? (PL ||= pools(T, arc(T))) : null); const HOLE = 0.006 - WET * (T.wet ? 0.6 : 1);   // bei Regen laufen auch flache Schlaglöcher voll
  const PT = D.patches?.list, near = PT && Array.from({ length: N }, (_, i) => PT.filter((p) => Math.abs(i * ds - p[0]) < p[2] * 1.25 + 2 * ds)), side2 = D.sand ? 7 : 2;
  T.mud = (i, q, s = i * ds) => { if (near && D.patches.kind === 6 && near[i].length) for (const p of near[i]) if (blot(p, s, q) < 1) return true; return false; };   // echte Matschstelle, q mit Vorzeichen; sonst ist 6 eine Pfütze auf festem Schotter
  T.kind = (i, q, sd, s = i * ds) => {
    if (near && near[i].length && q < HALF + 0.6) for (const p of near[i]) if (blot(p, s, q * sd) < 1) return D.patches.kind;
    const wet = (T.wet || T.snow) && q < HALF && T.pools().at(s, q * sd) > POND;
    if (wet && T.snow) return 8;   // Eisplatte
    if (LO[i] > 0.5) return q >= HALF + 0.6 ? side2 : wet || T.bump && T.bump(s, q * sd) < HOLE ? 6 : q > SOFT ? 5 : 4;
    return q < HALF ? (wet ? 8 : 0) : q < HALF + KERB ? 1 : T.gravel(i, sd) > 0.4 && q > HALF + KERB + 3 ? 3 : side2;
  };
  // Tunnel: der Teil der Strecke, der auf dem Kreisbogen D.tube liegt (Winkel über 180° laufen durch)
  if (D.tube) { const c = D.tube; for (let i = 0; i < N; i++) { let a = Math.atan2(Z[i] - c.z, X[i] - c.x); if (a < 0) a += 2 * Math.PI; if (a > c.a0 + 0.03 && a < c.a1 - 0.03 && Math.abs(Math.hypot(X[i] - c.x, Z[i] - c.z) - c.r) < 2) { T.tunnel ||= { a: i, b: i }; T.tunnel.b = i; } } }

  // Reifenstapel außen in den engen Kurven, dicht an dicht vor der Leitplanke (Bild und Physik nutzen dieselbe Liste)
  T.stackList = () => { const l = []; for (let i = 0; i < N; i++) for (const sd of [-1, 1]) if (Math.abs(K[i]) > (D.tyres ?? 0.013) && K[i] * sd < 0) for (const u of [0, 0.68, 1.36]) { const a = sd * (T.rail(i, sd) - 0.42); l.push({ x: X[i] - TZ[i] * a + TX[i] * u, y: T.surf(i, a), z: Z[i] + TX[i] * a + TZ[i] * u, c: Math.floor(i / 4) % 2 ? 0 : Math.floor(i / 8) % 2 ? 1 : 2, r: (i * 2.399 + u) % 6.28 }); } return l; };

  // Gitter für die schnelle Suche nach dem nächsten Punkt
  const G = 24, cells = new Map();
  for (let i = 0; i < N; i++) { const k = Math.floor(X[i] / G) + ',' + Math.floor(Z[i] / G); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
  T.nearest = function (x, z, hint) {
    let best = -1, bd = 1e18;
    if (hint >= 0) { for (let k = -14; k <= 14; k++) { const i = (hint + k + N) % N, d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } } if (bd < 625) return best; }
    const cx = Math.floor(x / G), cz = Math.floor(z / G); bd = 1e18; best = -1;
    for (let r = 0; r < 40; r++) {
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
        const l = cells.get((cx + a) + ',' + (cz + b)); if (l) for (const i of l) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
      }
      if (best >= 0 && Math.sqrt(bd) <= r * G) break;
    }
    return best;
  };
  // Lage zur Strecke: { i, s, q, y } – y = Fahrbahnhöhe dort
  T.locate = function (x, z, hint, out) {
    const i = T.nearest(x, z, hint), dx = x - X[i], dz = z - Z[i], along = dx * TX[i] + dz * TZ[i];
    out = out || {}; out.i = i; out.s = (i * ds + along + total) % total; out.q = -dx * TZ[i] + dz * TX[i];
    const j = (i + (along > 0 ? 1 : N - 1)) % N, f = Math.min(1, Math.abs(along) / ds);
    out.y = Y[i] + (Y[j] - Y[i]) * f - out.q * BANK[i]; return out;
  };
  T.point = function (i, q, out) { i = ((i % N) + N) % N; out = out || [0, 0, 0]; out[0] = X[i] - TZ[i] * q; out[1] = Y[i] - q * BANK[i]; out[2] = Z[i] + TX[i] * q; return out; };
  T.under = (i) => { i = ((i % N) + N) % N; return !!T.tunnel && i >= T.tunnel.a && i <= T.tunnel.b; };   // im Tunnel
  // Auslauf je Seite: außen in Kurven breiter (Kies), Leitplanke dahinter
  T.edge = function (i, side) { const k = -K[i] * side; if (D.edge) return D.edge(T, i, side, k); return HALF + KERB + 5 + 10 * smooth(0.004, 0.016, k); };
  const E = [new Float64Array(N), new Float64Array(N)];
  [-1, 1].forEach((sd, a) => { for (let i = 0; i < N; i++) E[a][i] = T.edge(i, sd); blur(E[a], 12, 3); });
  // auf den inneren Seiten nie weiter als der Kurvenradius
  T.rail = (i, side) => E[side < 0 ? 0 : 1][i];
  T.gravel = (i, side) => smooth(HALF + KERB + 7.5, HALF + KERB + 11, T.rail(i, side));

  // Woraus der Rand dort ist (D.solid): 'rail' = Leitplanke, 'stone' = Fels, Mauer, Beton, 'wood', 'steel' = Träger, 'dirt' = Erdwall. Bestimmt nur den Klang
  T.solid = (i, side) => (D.solid ? D.solid(T, ((i % N) + N) % N, side) : T.wall(i, side) ? 'stone' : 'rail');
  T.wall = (i, side) => (D.wall ? D.wall(T, ((i % N) + N) % N, side) : 0);

  // Relief der Schotterfahrbahn (D.relief: Wellen, Schlaglöcher, Fahrspuren, Wall am Rand) in Metern an Stelle s, Abstand q. Bild und Physik bauen
  // dort dasselbe feine Netz (T.fine auf den Querlinien T.cols, T.sub Reihen je Stützpunkt): Räder stehen in den Löchern, nicht darüber
  T.bump = D.relief ? (s, q) => { const u = s / ds, i = Math.floor(u), l = T.loose(i) * (1 - u + i) + T.loose(i + 1) * (u - i); return l > 0 ? l * D.relief(s, q) : 0; } : null;
  T.sub = 2; T.cols = [-HALF - KERB, -HALF - KERB / 2]; for (let k = -13; k <= 13; k++) T.cols.push(k / 2); T.cols.push(HALF + KERB / 2, HALF + KERB); T.rough = (i) => !!T.bump && (T.loose(i) > 0 || T.loose(i + 1) > 0);
  T.fine = (i, f, q) => { const a = ((i % N) + N) % N, b = (a + 1) % N, y = (k) => T.surf(k, q) - T.bump(k * ds, q); return [(X[a] - TZ[a] * q) * (1 - f) + (X[b] - TZ[b] * q) * f, y(a) * (1 - f) + y(b) * f + T.bump((a + f) * ds, q), (Z[a] + TX[a] * q) * (1 - f) + (Z[b] + TX[b] * q) * f]; };
  // Oberfläche im Streckenstreifen: Fahrbahn, Randstein-Wulst, Auslauf fällt leicht ab
  T.surf = function (i, q) {
    i = ((i % N) + N) % N; const a = Math.abs(q), b = Math.max(-9, Math.min(9, q)) * BANK[i], t = (a - HALF) / KERB;
    const lo = LO[i]; return Y[i] - b - 0.012 * Math.max(0, a - 9) + (T.bump ? T.bump(i * ds, q) : lo ? lo * 0.05 * (noise(i * 0.37 + 3, q * 0.45) - 0.5) : 0) + (t > 0 && t < 1 ? (1 - lo) * 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.25)) * (t < 0.8 ? 1 : 0) : 0);
  };

  // Gelände: nahe der Strecke auf Fahrbahnhöhe, außen Hügel
  const L = {};
  T.ground = D.ground ? D.ground(T) : function (x, z) {
    T.locate(x, z, -1, L); const a = Math.abs(L.q), side = L.q < 0 ? -1 : 1, d = Math.hypot(x - X[L.i], z - Z[L.i]);
    const hill = noise(x * 0.004 + 7, z * 0.004 + 3) * 46 + noise(x * 0.013, z * 0.013) * 11 + noise(x * 0.05, z * 0.05) * 1.6 - 16;
    const w = smooth(T.rail(L.i, side) + 1, 90, Math.max(a, d));
    const near = Y[L.i] - Math.max(-9, Math.min(9, L.q)) * BANK[L.i] - (d < HALF + KERB - 0.4 ? 0.35 : 0.05) - 0.012 * Math.max(0, a - 9);
    return near * (1 - w) + (Y[L.i] * 0.6 + hill) * w;
  };
  let a = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < N; i++) a = [Math.min(a[0], X[i]), Math.min(a[1], Z[i]), Math.max(a[2], X[i]), Math.max(a[3], Z[i])];
  T.bounds = a;
  // Zielgerade: so viele Stützpunkte liegen vor und hinter der Linie gerade
  let ga = 0, gb = 0; while (Math.abs(K[N - 1 - ga]) < 0.0012) ga++; while (Math.abs(K[gb]) < 0.0012) gb++; T.before = ga; T.after = gb; T.straight = (ga + gb) * ds;
  T.stacks = T.stackList();
  return T;
}

// Ideallinie: kleinste Krümmung (nicht der kürzeste Weg, der klebt innen), also außen anfahren, innen am Scheitel, nach außen tragen lassen.
// margin = Abstand der Wagenmitte zum Fahrbahnrand; die Spur hängt nur davon ab und wird je Strecke nur einmal gerechnet
const ARCS = new WeakMap();
export function arc(T, margin = 1.7) {
  if (!ARCS.has(T)) ARCS.set(T, new Map()); const by = ARCS.get(T); if (by.has(margin)) return by.get(margin);
  const N = T.N, M = HALF - margin, q = new Float64Array(N), x = T.X.slice(), z = T.Z.slice(), w = (i) => (i + N) % N;
  for (const r of [32, 16, 8, 4, 2]) for (let it = 0; it < 600; it++) for (let n = 0; n < N; n++) {
    const i = it & 1 ? N - 1 - n : n, a = w(i - 2 * r), b = w(i - r), c = w(i + r), d = w(i + 2 * r), gx = x[a] - 4 * x[b] + 6 * x[i] - 4 * x[c] + x[d], gz = z[a] - 4 * z[b] + 6 * z[i] - 4 * z[c] + z[d];
    q[i] = Math.max(-M, Math.min(M, q[i] - 1.3 * (-gx * T.TZ[i] + gz * T.TX[i]) / 6)); x[i] = T.X[i] - T.TZ[i] * q[i]; z[i] = T.Z[i] + T.TX[i] * q[i];
  }
  by.set(margin, q); return q;
}
// Ideallinie q und das machbare Tempo je Punkt
export function line(T, mu, aero, amax, brake, vmax, margin = 1.7, loose = LOOSE, q = arc(T, margin)) {
  const N = T.N, P = [0, 0, 0], A = [0, 0, 0], B = [0, 0, 0];
  const v = new Float64Array(N), k = new Float64Array(N), hold = (i) => 1 - (1 - loose * (T.bump ? 0.94 : 1)) * T.loose(i);   // auf Wellen und Löchern fehlt immer wieder kurz Bodenkontakt
  for (let i = 0; i < N; i++) {
    const s = 4; T.point(i - s, q[(i - s + N) % N], A); T.point(i, q[i], P); T.point(i + s, q[(i + s) % N], B);
    const ax = P[0] - A[0], az = P[2] - A[2], bx = B[0] - P[0], bz = B[2] - P[2], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    k[i] = Math.asin(Math.max(-1, Math.min(1, (ax * bz - az * bx) / (la * lb)))) / ((la + lb) / 2);
    const m = mu * hold(i), c = Math.abs(k[i]) - m * aero; v[i] = c <= 1e-5 ? vmax : Math.min(vmax, Math.sqrt(m * 9.81 / c));
  }
  const back = (v) => { for (let i = N - 1; i >= 0; i--) { const j = (i + 1) % N; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * brake * hold(i) * T.ds)); } }, top = v.slice(); back(top); back(top);
  for (let r = 0; r < 2; r++) {
    back(v);
    for (let i = 0; i < N; i++) { const j = (i - 1 + N) % N; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * amax(v[j]) * hold(j) * T.ds)); }
  }
  return { q, v, k, top };   // top = was Kurven und Bremspunkte zulassen, ohne die gerechnete Beschleunigung
}
