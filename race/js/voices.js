/* Race – eigener Motorklang je Auto. engines.js kennt 14 Motorbauarten; hier bekommt jedes Auto daraus seine Stimme: Art des Auspuffs, Nachblubbern, Lader,
 * dazu kleine feste Unterschiede (Rohrlängen, Luftkasten, Klangfarbe), damit auch zwei Autos mit gleichem Motor verschieden klingen.
 *   voiceOf(id, typ) → { over, tone, trim }      Angaben für createEngine; typ = Bauart (audio.js engineOf)
 * Die Lautheit gleicht TRIM an (voices-trim.js, geschrieben von scripts/build_race_voices.mjs): nach Änderungen hier neu rechnen. */
import { TYPES, DATA } from './engines.js';
import { TRIM } from './voices-trim.js';
const even = (n) => Array.from({ length: n }, (_, i) => i / n), zero = (n) => Array(n).fill(0);
/* Auspuff: muf = Dämpfer auf/zu (Faktor ohne/mit Last), steep = Zuschlag Aufsteilung (metallisch), drv = Verzerrung (Faktor), pop = Nachblubbern im Schub,
 * burp = Knall beim Schalten, hiss = Strömungsrauschen (Faktor: ein offenes Rohr soll röhren, nicht rauschen), tone = dB je Oktavband (45 … 11520 Hz) */
const PIPE = {
  soft: { muf: [0.75, 0.65], steep: -0.1, drv: 0.8, pop: 0, burp: 0, tone: [1, 1, 0, 0, -1, -2, -3, -4, -5] },     // Serie, weich
  deep: { muf: [0.9, 0.9], steep: 0, drv: 1.1, pop: 0.25, burp: 0, tone: [3, 3, 1, 0, 0, -1, -2, -3, -4] },         // dumpf und dick
  sport: { muf: [1.1, 1.25], steep: 0.08, drv: 1.15, pop: 0.3, burp: 0.3, hiss: 0.7, tone: [0, 0, 0, 1, 1, 2, 2, 1, 0] },
  raw: { muf: [1.3, 1.6], steep: 0.18, drv: 1.5, pop: 0.5, burp: 0.4, hiss: 0.5, tone: [0, 0, 0, 1, 3, 4, 4, 2, 0] },          // kernig, kaum Dämpfer
  race: { muf: [1.6, 2.2], steep: 0.28, drv: 1.8, pop: 0.7, burp: 0.8, hiss: 0.3, tone: [-2, -1, 0, 1, 3, 5, 6, 4, 1] },       // offenes Rohr
  thick: { muf: [1.5, 2.2], steep: 0.12, drv: 1.7, pop: 0.9, burp: 0.9, hiss: 0.3, tone: [4, 5, 5, 3, 2, 2, 1, -1, -4] }      // dicker Rennauspuff: laut, aber tief; brabbelt im Schub
};
// Lader: kleiner pfeift hoch und sofort, großer kommt spät und bläst laut ab; Kompressor heult mit der Drehzahl
const T = {
  none: null, mild: { w: 0.22, lo: 3600, hi: 9000, tone: 0.4, vol: 0.15, bov: 0.15 }, small: { w: 0.18, lo: 3800, hi: 10500, tone: 0.7, vol: 0.17, bov: 0.35 }, twin: { w: 0.24, lo: 3300, hi: 9200, tone: 0.6, vol: 0.2, bov: 0.5 },
  big: { w: 0.5, lo: 1900, hi: 7600, tone: 0.8, vol: 0.28, bov: 0.9 }, blower: { w: 0.05, lo: 700, hi: 3600, tone: 1.3, vol: 0.1, bov: 0 }
};
// Bauten, die es in engines.js nicht gibt
const VR6 = { bank: zero(6), hdr: [0.34, 0.6, 0.38, 0.64, 0.42, 0.68], un: 0.13, w: 50, push: 0.2, x: 0, pipe: [2.5], tail: [0.72], refl: 0.5, refl2: 0.4, muf: [850, 3300], steep: 0.3, hiss: 0.3, hf: 1500, air: 0.03, jit: 0.05, drv: 1.3, in: 0.7, ifr: 250, mech: 0.05 };   // enger Winkel, ungleich lange Kanäle: das Knurren
const I5 = { fire: even(5), bank: zero(5), hdr: [0.34, 0.5, 0.4, 0.56, 0.44], un: 0.12, w: 54, hiss: 0.5, hf: 1700, steep: 0.3, muf: [800, 3000] };
const I6T = { hiss: 0.6, hf: 1700, air: 0.06, muf: [850, 2900], refl2: 0.4 };   // die Aufnahme, an der i6t gemessen ist, rauscht unter Last stark
const TWO = { w: 84, push: 0.15, un: 0.26, jit: 0.14, steep: 0.35, mech: 0.02, refl: 0.68, pipe: [1.15], tail: [0.3], muf: [1500, 4600] };     // Zweitakter mit Birne
const CAM = { un: 0.24, jit: 0.1 };   // scharfe Nockenwelle: unrunder Leerlauf
// Auto: [Auspuff, Lader, Besonderheiten, Ton zusätzlich]; pop/burp darin übersteuern den Auspuff
const CARS = {
  m3: ['raw', , { pop: 0.3, in: 0.8 }], e190: ['sport', , { pop: 0.15 }], b2002: ['raw', 'big', { pop: 0.6 }], s30: ['raw', , { in: 1.3, ifr: 300, pop: 0.35 }], capri: ['race', 'big'], delta: ['raw', 'twin', { pop: 0.8 }], gtv6: ['sport', , { in: 1.1, ifr: 420, pop: 0.2 }, [0, 0, 0, 2, 3, 2, 1, 0, 0]],
  stang: ['raw', , { pop: 0.4 }], vette: ['raw', , { pop: 0.3, pipe: 0.75 }], mach1: ['deep', , { ...CAM, pop: 0.5 }], firebird: ['sport', , { pop: 0.35 }], charger: ['deep', , { ...CAM, pop: 0.6, pipe: 1.25 }], camaro: ['race', , { ...CAM, pop: 0.45 }], cuda: ['raw', , { ...CAM, pop: 0.7, pipe: 1.1 }],
  e92: ['raw', , { pop: 0.45 }], c911: ['sport', , { pop: 0.3 }], m2: ['sport', 'twin', { ...I6T, pop: 0.9, burp: 0.9 }], g81: ['sport', 'mild', { ...I6T, muf: [700, 2300], pop: 0.7, burp: 0.7 }, [1, 1, 1, 0, 0, -1, -2, -2, -4]], r35: ['sport', 'twin', { hiss: 1, air: 0.3, pop: 0.5 }], gt4: ['raw', , { pop: 0.5 }], nissanz: ['sport', 'mild', { hiss: 1.2, air: 0.3, pop: 0.15 }], evo9: ['raw', 'big', { pop: 0.9 }],
  fhr: ['sport', , , [0, 0, 0, 1, 2, 2, 1, 0, 0]], p918: ['race'], sf90: ['sport', 'twin', { pop: 0.6 }], f849: ['raw', 'twin', { pop: 0.7 }], one1: ['race', 'twin'], revuelto: ['race', , { pop: 0.8 }], f40: ['race', 'big', { pop: 1 }], laferrari: ['raw', , { pop: 0.5, pipe: 0.85 }], gt3r: ['race'], a4dtm: ['race', 'none', { pop: 0.5 }], f296: ['thick', 'twin', { hiss: 0.8, air: 0.25, un: 0.2, jit: 0.09, pipe: 1.5, pop: 0.95, burp: 1, boom: 0.7 }], p917: ['race', , { fan: 0.35, pop: 0.4, pipe: 1.2 }],
  t1: ['sport'], t2: ['deep'], t3: ['sport', , , [0, 0, 0, 1, 3, 4, 3, 2, 0]], sprinter: ['soft'], daily: ['sport', 'mild'],
  golf1: ['raw', 'small', { ...VR6, pipe: [2.1], pop: 0.35 }], golf2: ['raw', 'big', { pop: 0.55 }], golf3: ['raw', 'big', { ...VR6, pop: 0.6, burp: 0.5 }], e36: ['raw', 'big', { ...I6T, pop: 0.7 }], e30: ['sport', 'small', { ...I6T, pipe: 0.85, pop: 0.3 }], e34: ['race', 'big', { ...I6T, in: 0.9, pop: 0.5 }], civic: ['race', 'small', { pop: 0.4, pipe: 0.8 }], s180: ['race', 'big', { pop: 1 }], t1low: ['deep', 'big', { pop: 0.5 }], moon: ['raw', 'small'], z350: ['raw', 'twin', { hiss: 1, air: 0.3, pop: 0.8 }], w201: ['sport', 'big', { pop: 0.25 }], te500: ['deep', 'blower', { pop: 0.4 }], rs2: ['raw', 'big', { ...I5, pop: 0.7, burp: 0.4 }], passat: ['sport', 'twin', { hiss: 1, air: 0.3, pop: 0.2 }],
  f126: ['raw', 'small', { pipe: 0.6 }], mini: ['raw', , { pipe: 0.75, pop: 0.4 }], ibiza: ['sport', 'small', { pop: 0.3 }], trabant: ['raw', , { ...TWO, pop: 0.3 }], f500: ['race', , { pipe: 0.55, pop: 0.2 }], corsa: ['sport', , { pop: 0.2 }], p205: ['raw', 'mild', { pipe: 0.85, pop: 0.45 }],
  naftal: ['deep'], ct680: ['raw', 'big'], ural: ['race', , { knock: 1.1, pipe: 0.55, un: 0.24 }, [-2, 0, 2, 2, 0, 0, 0, 0, 0]], xf95: ['soft'], scania: ['sport'], vnl: ['deep', 'twin'],
  zima: ['soft', , { mech: 0.12 }], mirado: ['sport', , { pop: 0.45 }], pbuggy: ['race', , { pipe: 0.6, pop: 0.3 }], rony: ['sport', 'mild'], dacia: ['raw', , { pipe: 1.1, mech: 0.1, pop: 0.25 }], foodtrk: ['soft', 'blower'], couperb: ['sport', , { in: 0.9, pop: 0.15 }], pubgpick: ['deep', , { pop: 0.2 }], uaz: ['deep', , { mech: 0.14, pop: 0.1 }], ponyc: ['sport', 'small'], porter: ['soft', 'small'], brdm: ['deep', , { un: 0.16, mech: 0.2, pop: 0.3 }], tukshai: ['raw', , { pipe: 0.5, mech: 0.14, pop: 0.15 }],
  belair: ['deep', , { ...CAM, pop: 0.5 }], hotrod: ['race', 'blower', { ...CAM, pipe: 0.5, pop: 0.7 }], chevelle: ['raw', , { ...CAM, pop: 0.6, pipe: 1.15 }], elcamino: ['sport', , { pop: 0.4, pipe: 1.3 }], impala: ['deep', , { pop: 0.25, pipe: 1.1 }], eldorado: ['soft', , { pop: 0.15, pipe: 1.3 }], bonneville: ['raw', 'blower', { pop: 0.5 }]
};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), r3 = (x) => +x.toFixed(4), made = new Map();
export function voiceOf(id, type) {
  const key = id + '.' + type; if (made.has(key)) return made.get(key); if (!TYPES[type]) return {};   // Elektroantrieb: eigenes Modell
  const [style, turbo, own = {}, add] = CARS[id] || ['sport'], S = PIPE[style], { pipe = 1, ...x } = own, B = { ...TYPES[type], ...(DATA[type]?.over || {}), ...x };
  let s = 7; for (const c of id) s = (Math.imul(s, 31) + c.charCodeAt(0)) | 0; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; }; for (let i = 0; i < 4; i++) rnd();
  const near = (v, d) => v * (1 + (rnd() * 2 - 1) * d), long = (typeof pipe === 'number' ? pipe : 1) * near(1, 0.12), rohr = Array.isArray(pipe) ? pipe : B.pipe, tilt = rnd() * 2 - 1, hump = 2 + rnd() * 5;
  const over = { ...x, hdr: B.hdr.map((v) => r3(near(v, 0.1))), pipe: rohr.map((v) => r3(v * long)), tail: B.tail.map((v) => r3(v * near(1, 0.12))), muf: [clamp(B.muf[0] * S.muf[0], 150, 9000), clamp(B.muf[1] * S.muf[1], 300, 12000)], steep: clamp(B.steep + S.steep, 0, 0.9), drv: B.drv * S.drv, hiss: B.hiss * (S.hiss || 1), air: B.air * (S.hiss || 1),
    ifr: near(B.ifr, 0.14), ring: B.ring.map((v) => near(v, 0.08)), un: clamp(near(B.un, 0.3), 0.02, 0.4), pop: B.soft ? 0 : x.pop ?? S.pop, burp: B.soft ? 0 : x.burp ?? (B.burp ? S.burp : S.burp * 0.5) };
  over.bang = 1.3 * over.pop;   // wer viel nachblubbert, knallt auch kräftiger
  if (turbo) over.turbo = T[turbo];
  const tone = S.tone.map((v, i) => +(v + (add ? add[i] : 0) + tilt * (i - 4) * 0.25 + 1.6 * Math.exp(-((i - hump) ** 2))).toFixed(1)), v = { over, tone, trim: TRIM[id] }; made.set(key, v); return v;
}
