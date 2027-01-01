/* Race – Motorklang als Rechenmodell. Läuft im AudioWorklet (race/js/audio.js) und in Node (scripts/fit_race_engines.mjs,
 * scripts/check_race_sound.mjs); kein Browser nötig.
 *
 *   const e = createEngine(type, sampleRate, { seed, red, idle, over, tone, trim })     over/tone/trim = Stimme des Autos (voices.js)
 *   e.render(out, n, rpm, load, ex, fr)   n Werte; ex/fr = Anteil Auspuff / Motorraum (Ansaugung, Mechanik, Lader) am Hörort
 *   e.shift(s)                            Zugkraftunterbrechung (Hochschalten), danach je Motorart ein kurzer Auspuffknall
 *
 * Aufbau, dem Vorbild nach: Kurbelwinkel → je Zylinder ein Auspuffstoß (Druckabbau beim Öffnen, dann Ausschieben) an seinem
 * Zündversatz, verschoben um die Laufzeit seines Krümmerrohrs → Strang (Bank) mit Übersprechen → Auspuffrohr als Laufzeitleitung mit
 * Reflexion am offenen Ende; bei hohem Druck laufen die Wellenberge schneller als die Täler (Wellen steilen auf, der Ton wird
 * metallisch) → Dämpfer → Endrohr → Abstrahlung. Dazu im Takt der Strömung Rauschen, Ansaugschläge durch den Luftkasten,
 * Ventiltrieb und (Diesel) Nageln als Schläge auf schwingendes Metall, Gebläse, Lader mit träger Welle, Abblasen, Nachbrenner im Schub,
 * Zündaussetzer am Begrenzer. Kein Oszillator erzeugt den Motorton.
 *
 * Klangfarbe eq (dB je Oktavband) und Pegel lv sind gegen echte Aufnahmen gemessen: DATA, geschrieben von fit_race_engines.mjs. */
import { createEv } from './engine-ev.js';
const even = (n) => Array.from({ length: n }, (_, i) => i / n), clamp = (x, a, b) => x < a ? a : x > b ? b : x;
/* fire = Zündfolge als Anteil an 720° in der Reihenfolge der Stöße, bank = Strang je Stoß, hdr = Länge der Krümmerrohre (m) je Stoß,
 * un = Ungleichheit der Zylinder, w = Breite des Druckstoßes (° bei halber Drehzahl), push = Anteil Ausschieben, x = Übersprechen,
 * pipe/tail = Rohrlängen je Strang (m), refl/refl2 = Reflexion, muf = Dämpfer-Eckfrequenz ohne/mit Last (Hz), steep = Aufsteilung,
 * hiss = Strömungsrauschen, hf = seine Mitte (Hz), air = gleichmäßiges Rauschen, jit = Schwankung je Takt, drv = Verzerrung,
 * in = Ansaugung, ifr = Resonanz des Luftkastens (Hz), mech = Ventiltrieb, knock = Nageln, ring = Metallschwingungen (Hz),
 * fan = Gebläse, turbo = { w Trägheit s, lo, hi Hz, tone, vol, bov Abblasen }, pop = Schubknallen (bang = seine Stärke, boom 0…1 = wie dumpf: statt Rauschen ein tiefer Stoß aus dem Rohr), burp = Knall nach dem Schalten,
 * cut = Schnitte je s am Begrenzer, soft = Diesel-Regler (kein Stottern) */
const V8X = [0, 1, 1, 0, 1, 0, 0, 1];   // Kreuzwelle: je Bank ungleiche Abstände 90-180-270-180°
export const TYPES = {
  // BMW S65/P65: Kreuzwelle 1-5-4-8-7-2-6-3, Fächerkrümmer 4-in-1 je Bank, Einzeldrosselklappen
  v8h: { fire: even(8), bank: [0, 1, 0, 1, 1, 0, 1, 0], hdr: [0.62, 0.66, 0.7, 0.6, 0.72, 0.64, 0.6, 0.68], un: 0.1, w: 46, push: 0.3, x: 0.35, pipe: [1.9, 2.05], tail: [0.7, 0.78], refl: 0.5, refl2: 0.35, muf: [1500, 5200], steep: 0.35, hiss: 0.4, hf: 2400, air: 0.05, jit: 0.05, drv: 1, in: 0.5, ifr: 420, mech: 0.08, ring: [2300, 3900, 6100], pop: 0.35, burp: 0.5, cut: 16 },
  // Porsche 918: Flachwelle, zwei gleichmäßige Vierzylinder, kurze Rohre nach oben
  v8p: { fire: even(8), bank: [0, 1, 0, 1, 0, 1, 0, 1], hdr: [0.42, 0.44, 0.47, 0.43, 0.41, 0.46, 0.44, 0.42], un: 0.08, w: 44, push: 0.3, x: 0.2, pipe: [0.95, 1.1], tail: [0.35, 0.4], refl: 0.5, refl2: 0.35, muf: [2200, 7500], steep: 0.4, hiss: 0.4, hf: 3000, air: 0.05, jit: 0.04, drv: 1, in: 0.5, ifr: 500, mech: 0.08, ring: [2600, 4300, 6500], pop: 0.4, burp: 0.55, cut: 18 },
  // BMW S55: 1-5-3-6-2-4, zwei Lader mit je drei Zylindern, Sportauspuff
  i6t: { fire: even(6), bank: [0, 1, 0, 1, 0, 1], hdr: [0.3, 0.36, 0.42, 0.33, 0.38, 0.44], un: 0.12, w: 58, push: 0.4, x: 0.3, pipe: [2.6, 2.75], tail: [0.8, 0.86], refl: 0.5, refl2: 0.35, muf: [900, 3600], steep: 0.25, hiss: 0.5, hf: 1800, air: 0.05, jit: 0.06, drv: 1.1, in: 0.25, ifr: 330, mech: 0.06, ring: [2100, 3700, 5600], turbo: { w: 0.28, lo: 3200, hi: 8200, tone: 0.25, vol: 0.16, bov: 0.35 }, pop: 0.8, burp: 0.8, cut: 14 },
  // VW-Boxer luftgekühlt: 1-4-3-2 → links, links, rechts, rechts; dünnes Blech, Stößelspiel, Gebläse
  b4a: { fire: even(4), bank: [0, 1, 1, 0], hdr: [0.35, 0.8, 0.4, 0.85], un: 0.16, w: 60, push: 0.5, x: 0.6, pipe: [0.8, 0.8], tail: [0.28, 0.28], refl: 0.4, refl2: 0.3, muf: [600, 1500], steep: 0.05, hiss: 0.8, hf: 1100, air: 0.2, jit: 0.09, drv: 1, in: 0.3, ifr: 210, mech: 0.5, ring: [1250, 2350, 3700], fan: 0.4, pop: 0.25, burp: 0, cut: 9 },
  // VW-Wasserboxer: gleiche Zündfolge, Wassermantel und großer Topf → leiser, dunkler, weniger Klappern
  b4w: { fire: even(4), bank: [0, 1, 1, 0], hdr: [0.45, 0.75, 0.5, 0.8], un: 0.12, w: 66, push: 0.5, x: 0.7, pipe: [1.7, 1.7], tail: [0.5, 0.5], refl: 0.45, refl2: 0.3, muf: [500, 1500], steep: 0.05, hiss: 0.5, hf: 900, air: 0.1, jit: 0.07, drv: 1, in: 0.35, ifr: 180, mech: 0.18, ring: [1500, 2700, 4200], pop: 0.08, burp: 0, cut: 9 },
  // Transporter-Diesel, Vierzylinder mit kleinem Lader
  d4: { fire: even(4), bank: [0, 0, 0, 0], hdr: [0.3, 0.35, 0.35, 0.3], un: 0.12, w: 62, push: 0.5, x: 0, pipe: [2.8], tail: [0.8], refl: 0.4, refl2: 0.3, muf: [450, 1100], steep: 0, hiss: 0.5, hf: 900, air: 0.12, jit: 0.07, drv: 1, in: 0.25, ifr: 160, mech: 0.15, knock: 0.7, ring: [1150, 1950, 3300], turbo: { w: 0.4, lo: 1800, hi: 5200, tone: 0.3, vol: 0.1, bov: 0.06 }, pop: 0, burp: 0, cut: 6, soft: true },
  // Renn-Truck, 13 l Reihensechser, ein großer Lader, Auspuff seitlich ohne Dämpfer
  d6: { fire: even(6), bank: [0, 1, 0, 1, 0, 1], hdr: [0.5, 0.42, 0.34, 0.34, 0.42, 0.5], un: 0.12, w: 64, push: 0.5, x: 0.8, pipe: [2.3, 2.3], tail: [0.5, 0.5], refl: 0.45, refl2: 0.3, muf: [500, 1500], steep: 0.12, hiss: 0.9, hf: 620, air: 0.12, jit: 0.07, drv: 1.3, in: 0.35, ifr: 120, mech: 0.12, knock: 0.8, ring: [820, 1500, 2600], turbo: { w: 0.55, lo: 1500, hi: 6200, tone: 0.28, vol: 0.2, bov: 0.45 }, pop: 0, burp: 0, cut: 5, soft: true },
  // übrige Motorarten des Rennspiels
  // Nissan VR38/VQ: V6 mit 60°, je Bank drei Zylinder und ein Lader, kurze Krümmer
  v6t: { fire: even(6), bank: [0, 1, 0, 1, 0, 1], hdr: [0.34, 0.46, 0.4, 0.36, 0.48, 0.42], un: 0.14, w: 56, push: 0.4, x: 0.2, pipe: [2.1, 2.4], tail: [0.7, 0.78], refl: 0.5, refl2: 0.35, muf: [1000, 4200], steep: 0.28, hiss: 0.5, hf: 1900, air: 0.05, jit: 0.06, drv: 1.1, in: 0.3, ifr: 320, mech: 0.08, ring: [2000, 3500, 5400], turbo: { w: 0.32, lo: 3000, hi: 7800, tone: 0.28, vol: 0.17, bov: 0.4 }, pop: 0.7, burp: 0.7, cut: 14 },
  // Lamborghini L545: V12 mit 60°, zwei gleichmäßige Reihensechser, kurze Rohre hoch im Heck
  v12: { fire: even(12), bank: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], hdr: [0.44, 0.46, 0.5, 0.45, 0.48, 0.43, 0.46, 0.5, 0.42, 0.47, 0.49, 0.44], un: 0.08, w: 42, push: 0.3, x: 0.2, pipe: [1.2, 1.32], tail: [0.4, 0.44], refl: 0.5, refl2: 0.35, muf: [1900, 7800], steep: 0.4, hiss: 0.4, hf: 3000, air: 0.05, jit: 0.04, drv: 1, in: 0.5, ifr: 480, mech: 0.08, ring: [2600, 4300, 6500], pop: 0.5, burp: 0.6, cut: 18 },
  i4: { fire: even(4), bank: [0, 0, 0, 0], hdr: [0.5, 0.56, 0.6, 0.52], un: 0.1, w: 48, push: 0.35, x: 0, pipe: [2.6], tail: [0.8], refl: 0.5, refl2: 0.35, muf: [1100, 3800], steep: 0.2, hiss: 0.4, hf: 1800, air: 0.05, jit: 0.06, drv: 1, in: 0.5, ifr: 340, mech: 0.1, ring: [2200, 3600, 5600], pop: 0.2, burp: 0, cut: 12 },
  t4: { fire: even(4), bank: [0, 0, 0, 0], hdr: [0.3, 0.42, 0.34, 0.46], un: 0.14, w: 58, push: 0.4, x: 0, pipe: [2.4], tail: [0.75], refl: 0.5, refl2: 0.35, muf: [800, 2800], steep: 0.15, hiss: 0.5, hf: 1600, air: 0.06, jit: 0.08, drv: 1, in: 0.3, ifr: 280, mech: 0.1, ring: [2000, 3400, 5200], turbo: { w: 0.5, lo: 2600, hi: 6800, tone: 0.3, vol: 0.16, bov: 0.3 }, pop: 0.5, burp: 0, cut: 12 },
  f6: { fire: even(6), bank: [0, 1, 0, 1, 0, 1], hdr: [0.4, 0.44, 0.5, 0.42, 0.46, 0.52], un: 0.12, w: 48, push: 0.35, x: 0.25, pipe: [1.2, 1.5], tail: [0.4, 0.46], refl: 0.5, refl2: 0.35, muf: [1300, 5600], steep: 0.3, hiss: 0.5, hf: 2200, air: 0.06, jit: 0.05, drv: 1, in: 0.5, ifr: 380, mech: 0.12, ring: [2300, 3900, 5900], pop: 0.35, burp: 0.35, cut: 15 },
  v8m: { fire: even(8), bank: V8X, hdr: [0.5, 0.56, 0.62, 0.48, 0.6, 0.52, 0.46, 0.58], un: 0.16, w: 62, push: 0.45, x: 0.15, pipe: [2.7, 3], tail: [0.8, 0.86], refl: 0.55, refl2: 0.35, muf: [900, 3400], steep: 0.25, hiss: 0.45, hf: 1500, air: 0.06, jit: 0.09, drv: 1, in: 0.35, ifr: 240, mech: 0.12, ring: [1900, 3200, 4900], pop: 0.5, burp: 0, cut: 10 },
  v8f: { fire: even(8), bank: [0, 1, 0, 1, 0, 1, 0, 1], hdr: [0.42, 0.44, 0.47, 0.43, 0.41, 0.46, 0.44, 0.42], un: 0.08, w: 46, push: 0.3, x: 0.25, pipe: [1.5, 1.66], tail: [0.5, 0.55], refl: 0.5, refl2: 0.35, muf: [1500, 7000], steep: 0.35, hiss: 0.4, hf: 2800, air: 0.05, jit: 0.05, drv: 1, in: 0.45, ifr: 450, mech: 0.08, ring: [2500, 4200, 6400], turbo: { w: 0.25, lo: 3800, hi: 9500, tone: 0.2, vol: 0.12, bov: 0.3 }, pop: 0.5, burp: 0.6, cut: 16 }
};
/* DATA-ANFANG (geschrieben von scripts/fit_race_engines.mjs) */
export const DATA = {
  b4a: {over: {un: 0.0547, w: 50.4, push: 0.0698, x: 0, refl: 0.624, refl2: 0.283, steep: 0.166, hiss: 3, hf: 370, air: 1, jit: 0.0552, in: 0.469, ifr: 700, mech: 0.534, fan: 1.2, drv: 2.44, muf: [2870, 2870], pipe: [0.657, 0.657], tail: [0.14, 0.14], hdr: [0.204, 0.917, 0.283, 0.996]}, eq: [12.2, 8.7, 9.2, 3.2, -3.2, 0.2, -2.5, -0.1, -4.3], idle: 850, red: 5000, lv: [[-2, -4, -5.3, -6.1, -6.5, -7.3, -8, -8.9, -9.6], [-4.5, -5.9, -6.5, -6.9, -7, -7.2, -8, -8.7, -9.5], [-5.8, -6.9, -7.1, -7.4, -7.3, -7.5, -8.2, -8.7, -9.4], [-6.3, -6.9, -6.4, -7.1, -7.1, -7.4, -7.9, -8.5, -9.2]]},
  b4w: {over: {un: 0.35, w: 97.4, push: 0.463, x: 0.973, refl: 0.361, refl2: 0.319, steep: 0.8, hiss: 2.21, hf: 655, air: 0.334, jit: 0.09, in: 0, ifr: 158, mech: 0.18, drv: 2.5, muf: [1210, 9000], pipe: [1.55, 1.55], tail: [0.552, 0.552], hdr: [0.459, 0.744, 0.506, 0.791]}, eq: [8.7, 8.2, 11.5, 7.2, -7.2, -10.9, -13.3, -15.6, -18.9], idle: 850, red: 5600, lv: [[5.4, 2.6, 1.8, -0.4, -1.2, -1.2, -2.1, -2.5, -2], [-0.1, -3.8, -4.8, -6.5, -6.1, -5.7, -6.3, -7.4, -7.5], [-0.8, -4.3, -4.6, -6, -5.1, -5, -5.4, -6.4, -6.6], [-1.2, -3.1, -3.2, -4.4, -3.6, -3.4, -3.8, -4.7, -4.8]]},
  d4: {over: {un: 0.03, w: 100, push: 0.621, x: 0.0337, refl: 0.408, refl2: 0.00111, steep: 0, hiss: 1.51, hf: 596, air: 0.0467, jit: 0.0621, in: 0, ifr: 696, mech: 0.0531, knock: 0.969, drv: 2.48, muf: [3000, 3000], pipe: [2.39], tail: [0.663], hdr: [0.298, 0.352, 0.352, 0.298]}, eq: [12.4, 13.1, 12.6, 4.7, -4.7, -4.9, -3.8, -4.3, -7.3], idle: 850, red: 4600, lv: [[-13.1, -14.6, -14.7, -14.3, -13.8, -12.9, -12.7, -12.8, -13.8], [-10.7, -10.7, -11.7, -10.7, -8.9, -7, -7.4, -9.5, -12.6], [-6.7, -9, -9.4, -7.5, -6.1, -4, -4.5, -6, -9.7], [-4.2, -7, -7.6, -5.9, -4.5, -2.9, -3.2, -4.8, -8.3]]},
  d6: {over: {un: 0.138, w: 100, push: 1.2, x: 0, refl: 0.365, refl2: 0.332, steep: 0.527, hiss: 2.34, hf: 676, air: 0.871, jit: 0.07, in: 0.73, ifr: 149, mech: 0.175, knock: 0.733, drv: 2.22, muf: [3000, 3610], pipe: [1.29, 1.29], tail: [0.26, 0.26], hdr: [0.489, 0.42, 0.351, 0.351, 0.42, 0.489]}, eq: [17.4, 13.7, 11.2, 3, -3, -7.9, -6.8, -9.9, -14.3], idle: 600, red: 2900, lv: [[-16.1, -17.2, -17.7, -17.1, -17.7, -17.8, -16.8, -17, -17], [-12.4, -13.7, -12.8, -14.3, -15.3, -15.6, -15.3, -14.8, -14.9], [-11.6, -12, -10.9, -11.3, -13.3, -14, -13.5, -13.6, -14.3], [-10.2, -10.4, -9.4, -9.8, -11.4, -12.4, -12.6, -13.1, -13.2]]},
  f6: {over: {un: 0.03, w: 24, push: 0.05, x: 0.328, refl: 0.647, refl2: 0.155, steep: 0.743, hiss: 2.89, hf: 626, air: 1, jit: 0.0202, in: 1.19, ifr: 179, mech: 0.0749, drv: 2.15, muf: [2080, 2240], pipe: [1.51, 1.88], tail: [0.324, 0.373], hdr: [0.432, 0.449, 0.476, 0.441, 0.458, 0.484]}, eq: [15.5, 8.6, 3.7, 4.3, -4.3, -5.4, -5.8, -2.3, -6], idle: 900, red: 7600, lv: [[0.2, -3, 0, -0.2, 4.9, 6.7, 5.9, 6.2, 5], [-8.4, -11.5, -7.6, -7.8, -1.5, 2.2, 0.3, 1.7, -0.6], [-10.3, -13.5, -9.4, -9.6, -3.7, 0.6, -1.7, 0.2, -2.1], [-10.6, -13.9, -9.5, -10, -4.6, 0, -2.5, -0.5, -2.7]]},
  i4: {over: {un: 0.0329, w: 33.8, push: 0.059, x: 0.347, refl: 0.48, refl2: 0.395, steep: 0.135, hiss: 0.149, hf: 458, air: 0.138, jit: 0.0732, in: 0.359, ifr: 248, mech: 0.02, drv: 0.804, muf: [250, 3160], pipe: [1.54], tail: [1.02], hdr: [0.521, 0.553, 0.574, 0.532]}, eq: [7.4, -2.3, -1.3, -1.8, 1.8, 2.9, 1.7, 5.4, 3], idle: 900, red: 7250, lv: [[17, 13, 11.9, 17.5, 19.8, 19, 18, 16.6, 14.7], [7.7, 4.7, 2.5, 8.1, 13, 13.5, 11.4, 9.5, 5.2], [5, 2.8, 0.3, 6.1, 10.1, 10.3, 7.7, 6.3, 2.4], [4.5, 2.3, 0.1, 5.4, 8.8, 8.6, 6, 4.5, 0.9]]},
  i6t: {over: {un: 0.03, w: 81.1, push: 0.05, x: 0.0181, refl: 0.421, refl2: 0.446, steep: 0.402, hiss: 2.16, hf: 3430, air: 0.415, jit: 0.0332, in: 0.503, ifr: 700, mech: 0.159, drv: 1.95, muf: [795, 964], pipe: [2.89, 3.06], tail: [0.4, 0.43], hdr: [0.327, 0.364, 0.402, 0.345, 0.377, 0.415]}, eq: [-2.5, -0.4, -1.7, 3, -3, -12.1, -12.6, -16.9, -27.8], idle: 850, red: 7500, lv: [[23.5, 21.5, 19.7, 19.9, 19.5, 18.9, 18.1, 18.1, 16.5], [17.7, 16.6, 15.3, 16.3, 14, 12.7, 12.9, 13.4, 11.4], [14.8, 13.7, 12.6, 13, 11.1, 10.3, 10.2, 11.3, 10], [13.1, 12.1, 11.6, 12.1, 10.4, 9.5, 8.8, 9.4, 8.6]]},
  t4: {over: {un: 0.0428, w: 58, push: 0.178, x: 0.424, refl: 0.363, refl2: 0.255, steep: 0.148, hiss: 1.83, hf: 3260, air: 0.16, jit: 0.09, in: 0.228, ifr: 113, mech: 0.02, drv: 0.5, muf: [342, 1180], pipe: [2.47], tail: [0.375], hdr: [0.298, 0.421, 0.339, 0.462]}, eq: [3.9, 3.5, -0.8, 3.2, -3.2, -10.7, -14.6, -18.8, -22.5], idle: 900, red: 6600, lv: [[20.9, 15.8, 23.3, 18.9, 19.9, 18.1, 19.5, 24.1, 26.7], [11.3, 6.7, 13.3, 8.5, 9.9, 9.5, 9.6, 13.2, 16], [9.6, 4.2, 9.8, 4.8, 6.3, 7.3, 6.5, 9.3, 11.3], [9.1, 3.6, 8.4, 3.3, 4.5, 5.9, 4.5, 6.4, 7.8]]},
  v8f: {over: {un: 0.0709, w: 24, push: 0.05, x: 0.211, refl: 0.479, refl2: 0.598, steep: 0, hiss: 0.489, hf: 837, air: 0, jit: 0.0711, in: 0.545, ifr: 207, mech: 0.02, drv: 0.5, muf: [2010, 9000], pipe: [1.35, 1.49], tail: [0.51, 0.561], hdr: [0.42, 0.44, 0.47, 0.43, 0.41, 0.46, 0.44, 0.42]}, eq: [5.1, 5, -3.3, 1.6, -1.6, -4.3, -6.2, -8.1, -16.8], idle: 1100, red: 8000, lv: [[11.5, 14.6, 13.1, 14.9, 17.6, 18.8, 17.4, 17.1, 15.3], [2.3, 6.4, 5.3, 7.3, 9.5, 10.8, 9.5, 9, 6.7], [0.2, 4.5, 4.1, 5.4, 7.5, 8.9, 7.4, 6.9, 4.5], [-0.5, 4.3, 4.2, 5.2, 6.7, 7.8, 6.3, 5.7, 3.4]]},
  v8h: {over: {un: 0.192, w: 46, push: 0.3, x: 0.351, refl: 0.5, refl2: 0.5, steep: 0.41, hiss: 0.487, hf: 2870, air: 0.0369, jit: 0.05, in: 0.484, ifr: 211, mech: 0.0609, drv: 0.938, muf: [710, 9000], pipe: [1.9, 2.05], tail: [0.8, 0.891], hdr: [0.639, 0.656, 0.672, 0.631, 0.68, 0.647, 0.631, 0.664]}, eq: [-6.3, 2.8, 0.8, -2.2, 2.2, -7, -18.2, -22.8, -22.8], idle: 900, red: 8300, lv: [[20, 16.3, 16.7, 24, 20.6, 24.1, 22.6, 21.5, 21.4], [10.9, 7.8, 8.3, 16.5, 14.2, 14.9, 15.7, 12.8, 13.5], [8.7, 5.9, 6.4, 14.1, 12.9, 12.5, 13.6, 10.7, 11.5], [8.1, 5.8, 6.2, 13.3, 12.3, 11.6, 12.5, 9.9, 10.5]]},
  v8m: {over: {un: 0.03, w: 40, push: 0.1, x: 0.35, refl: 0.4, refl2: 0.35, steep: 0.35, hiss: 0.1, hf: 700, air: 0, jit: 0.035, in: 0.14, ifr: 210, mech: 0.07, drv: 1.4, muf: [1800, 5200], pipe: [2.69, 2.99], tail: [0.906, 0.974], hdr: [0.5, 0.54, 0.58, 0.49, 0.57, 0.52, 0.48, 0.56]}, eq: [10, 9.5, 2.5, 5.5, 3.5, 1.5, -1, -3, -8], idle: 750, red: 6000, lv: [[6.6, 9.6, 7.6, 8.5, 12.4, 12.5, 10.3, 7.7, 9.4], [1.2, 3.3, 0.4, 2.1, 6.3, 6.0, 3.3, 0.6, 2.2], [0.8, 1.4, -1.4, 0.4, 4.5, 3.9, 1.3, -0.7, 2.3], [1.3, 3.5, -1.8, -0.2, 3.6, 3.0, 0.4, -1.6, 1.7]]},
  v8p: {over: {un: 0.03, w: 45.5, push: 0.204, x: 0, refl: 0.74, refl2: 0.612, steep: 0.34, hiss: 1.21, hf: 4000, air: 0, jit: 0.0852, in: 0.512, ifr: 570, mech: 0.56, drv: 1.01, muf: [3000, 8450], pipe: [0.831, 0.962], tail: [0.41, 0.469], hdr: [0.427, 0.438, 0.456, 0.433, 0.421, 0.45, 0.438, 0.427]}, eq: [3.8, 0.3, -0.2, 1.4, -1.4, -5.4, -17.3, -22.1, -25.5], idle: 1000, red: 9150, lv: [[14, 8.8, 10.1, 7.5, 8.6, 7.9, 8.2, 7.8, 8.1], [10.8, 5.5, 9.1, 3, 7.7, 8.1, 7.8, 8.1, 8.6], [8.9, 4.3, 8.1, 2.1, 7.1, 7.9, 7.2, 7.3, 7.6], [8, 4.4, 8.3, 2.8, 7.2, 7.6, 6.9, 6.6, 6.7]]},
  v12: {over: {un: 0.293, w: 24, push: 0.0569, x: 0.114, refl: 0.49, refl2: 0.486, steep: 0.456, hiss: 1.13, hf: 2050, air: 0, jit: 0.0802, in: 1.12, ifr: 240, mech: 0.109, drv: 0.5, muf: [1560, 1560], pipe: [1.2, 1.32], tail: [0.217, 0.239], hdr: [0.441, 0.46, 0.497, 0.451, 0.479, 0.432, 0.46, 0.497, 0.423, 0.469, 0.488, 0.441]}, eq: [2.8, 2.8, 5.3, -1.8, 1.8, -3, -10.7, -8.8, -15.1], idle: 1000, red: 8800, lv: [[13.6, 12.1, 13.2, 11.9, 12.7, 10.6, 12.1, 12.1, 11.2], [5.5, 5.5, 6.5, 6.9, 8.2, 4.6, 7, 7.5, 6.5], [3.4, 3.6, 4.6, 5.4, 6, 2.7, 4.8, 5.3, 4.5], [2.7, 3.3, 4.2, 5, 5.3, 1.7, 3.6, 4, 3.4]]},
  v6t: {over: {un: 0.0304, w: 24, push: 0.0612, x: 0.511, refl: 0.1, refl2: 0.561, steep: 0.358, hiss: 3, hf: 423, air: 1, jit: 0.0516, in: 0.628, ifr: 214, mech: 0.0207, drv: 0.5, muf: [731, 731], pipe: [2.14, 2.44], tail: [0.515, 0.574], hdr: [0.321, 0.473, 0.397, 0.347, 0.499, 0.423]}, eq: [8.9, 9.6, -3.4, 2.8, -2.8, 1.9, 6, -0.1, -6.5], idle: 950, red: 8000, lv: [[7.3, 4.1, 8.3, 8.5, 9, 10.7, 9.8, 9.6, 9.2], [-1.1, -4.2, 1.7, 2.1, 2.7, 6.2, 4.9, 4.7, 4.3], [-3.4, -6.2, 0.3, 0.1, 0.6, 4.7, 2.9, 3.1, 2.5], [-4.1, -6.4, 0.2, -0.5, 0, 3.7, 1.8, 1.9, 1.4]]}
};
/* DATA-ENDE */
export const BANDS = [45, 90, 180, 360, 720, 1440, 2880, 5760, 11520], RPMS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1], LOADS = [0, 0.3, 0.65, 1];
// Schlag mit steilem Anstieg: t · e^(1−t), t = 0 … 10
const TN = 1024, BLOW = new Float32Array(TN + 2); for (let i = 0; i <= TN; i++) { const t = i / TN * 10; BLOW[i] = t * Math.exp(1 - t) * (i > TN * 0.9 ? (TN - i) / (TN * 0.1) : 1); }
const SIN2 = new Float32Array(TN + 2); for (let i = 0; i <= TN; i++) SIN2[i] = Math.pow(Math.sin(i / TN * Math.PI), 2);
function peak(f, db, sr) { const a = Math.pow(10, db / 40), w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, al = Math.sin(w) / 1.9, c = Math.cos(w), a0 = 1 + al / a; return [(1 + al * a) / a0, -2 * c / a0, (1 - al * a) / a0, -2 * c / a0, (1 - al / a) / a0]; }
// Oberstes Band als Kuhschwanz: ein Glockenfilter ließe alles über 15 kHz ungedämpft durch
function shelf(f, db, sr) { const A = Math.pow(10, db / 40), w = 2 * Math.PI * f / sr, c = Math.cos(w), al = Math.sin(w) / 1.414 * 2 * Math.sqrt(A), a0 = A + 1 - (A - 1) * c + al; return [A * (A + 1 + (A - 1) * c + al) / a0, -2 * A * (A - 1 + (A + 1) * c) / a0, A * (A + 1 + (A - 1) * c - al) / a0, 2 * (A - 1 - (A + 1) * c) / a0, (A + 1 - (A - 1) * c - al) / a0]; }
const ML = 4096, MM = ML - 1;

export function createEngine(type, sr, o = {}) {
  if (type === 'ev') return createEv(sr, o);   // Elektroantrieb: eigenes Modell
  const D = o.raw ? null : o.data || DATA[type] || null, C = { ...(TYPES[type] || TYPES.i6t), ...((D && D.over) || {}), ...(o.over || {}) }, N = C.fire.length, B = C.pipe.length, idle = o.idle || (D && D.idle) || 800, red = o.red || (D && D.red) || 7000;
  let s = (o.seed | 0) || 12345; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; };
  const amp = new Float32Array(N).fill(1), last = new Float32Array(N).fill(2), jo = new Float32Array(N), fix = new Float32Array(N), wd = new Float32Array(N).fill(1), hd = new Float32Array(N), tk = new Float32Array(N), lit = new Uint8Array(N).fill(1);
  for (let k = 0; k < N; k++) { fix[k] = 1 + (rnd() - 0.5) * 2 * C.un; hd[k] = C.hdr[k] / 520 / 120; }   // Laufzeit im heißen Krümmer, in Umläufen je U/min
  const P = C.pipe.map((l, b) => ({ a: new Float32Array(ML), t: new Float32Array(ML), da: l * 2 / 500 * sr, dt: C.tail[b] * 2 / 420 * sr, la: 0, lt: 0, m1: 0, m2: 0, pv: 0, y1: 0, pop: 0, pa: 0 }));
  // Metall: drei gedämpfte Schwinger, von Schlägen angeregt
  const R = C.ring.map((f, i) => { const r = Math.exp(-Math.PI * f / (7 + 2 * i) / sr * (C.knock ? 1.6 : 1)); return { a: 2 * r * Math.cos(2 * Math.PI * f / sr), b: -r * r, g: 1 - r, y1: 0, y2: 0 }; });
  const eq = D && D.eq ? D.eq.map((g, i) => g + (o.tone ? o.tone[i] : 0)) : o.tone || [], EQ = eq.map((g, i) => [...(i === 8 ? shelf(8200, g, sr) : peak(BANDS[i], g, sr)), 0, 0]).filter((q, i) => Math.abs(eq[i]) > 0.3), T = C.turbo;
  let pi = 0, ph = rnd(), rpm = 0, load = 0, wob = 0, n1 = 0, hb = 0, hl = 0, ib = 0, il = 0, sn = 0, sp = 0, tb = 0, tl = 0, th = 0, bov = 0, bb = 0, bl = 0, heat = 0, cut = 0, burst = 0, limP = 0, limC = false, fl = 0, fb = 0, dc = 0, dx = 0, hit = 0, hitE = 0, g = 0, flut = 0, d1 = 0, d2 = 0, il2 = 0, fanP = 0, nE = 0;
  const { fire, bank, push, x: CX, refl, refl2, drv, jit, knock, mech, pop: CP, steep, boom = 0 } = C, kb = 2 * Math.PI * 190 / sr, pk = 1 - 0.6 * boom, pn = 1.5 * (1 - 0.85 * boom), fire32 = Float64Array.from(fire), two = B > 1, NR = R.length, kst = steep * 0.02;
  const kh = 2 * Math.PI * C.hf / sr, ki = 2 * Math.PI * C.ifr / sr, ns = 1 / Math.sqrt(N / 4);
  // Lautheitsausgleich der Stimme (dB): drei Laststufen 0 / 0,5 / 1, je fünf Drehzahlen
  function trim(x, l) { if (!o.trim) return 0; const j = l < 0.5 ? 0 : 1, h = l * 2 - j, i = Math.min(3, x / 2 | 0), f = x / 2 - i, at = (q) => o.trim[q * 5 + i] + (o.trim[q * 5 + i + 1] - o.trim[q * 5 + i]) * f; return at(j) + (at(j + 1) - at(j)) * h; }
  function level(r, l) {
    if (!D || !D.lv) return 1; const x = clamp((r - idle) / (red - idle), 0, 1) * 8, i = Math.min(7, x | 0), f = x - i, j = l < 0.3 ? 0 : l < 0.65 ? 1 : 2, h = clamp((l - LOADS[j]) / (LOADS[j + 1] - LOADS[j]), 0, 1), A = D.lv[j], Q = D.lv[j + 1];
    const a = A[i] + (A[i + 1] - A[i]) * f, b = Q[i] + (Q[i + 1] - Q[i]) * f; return Math.pow(10, (a + (b - a) * h + trim(x, l)) / 20);
  }
  function render(out, n, rpm1, load1, ex = 1, fr = 1) {
    rpm1 = clamp(rpm1, 100, 20000); load1 = clamp(load1, 0, 1); if (!rpm) { rpm = rpm1; load = load1; g = level(rpm, load); }
    // Begrenzer: Kraftstoff-Schnitte im eigenen Takt, solange unter Last am Anschlag
    const dts = n / sr, askL = load1; if (!C.soft && rpm1 > red * 0.988 && load1 > 0.4) { limP += dts * C.cut; if (limP >= 1) limP -= 1; limC = limP < 0.5; } else { limP = 0; limC = false; }
    if (cut > 0) { cut -= dts; load1 = Math.min(load1, 0.05); if (cut <= 0 && C.burp && rpm1 > red * 0.45) burst = rnd() < 0.85 ? C.burp * (0.6 + 0.6 * rnd()) : 0; }
    const l0 = limC ? load1 * 0.15 : load1, dl = (l0 - load) / n, dr = (rpm1 - rpm) / n, g1 = level(rpm1, askL), dg = (g1 - g) / n;
    // Lader: träge Welle, der Druck fällt mit der Drosselklappe; plötzlich zu → Abblasen
    if (T) { const rf = clamp(rpm1 / red, 0, 1), want = clamp((rf - 0.12) * 1.6, 0, 1) * (0.2 + 0.8 * load1), up = want > sn; sn += (want - sn) * (1 - Math.exp(-dts / (up ? T.w : T.w * 2.2))); const wp = sn * sn * load1, old = sp; sp += (wp - sp) * (1 - Math.exp(-dts / (wp > sp ? 0.12 : 0.05))); if (bov < 0.05 && T.bov && load1 < 0.25 && old > 0.22 && sp < old) { bov = Math.min(1, old * 1.3) * T.bov; flut = 0; } }
    // Restgas im heißen Auspuff: füllt sich unter Last, brennt im Schub ab
    heat += ((load1 > 0.6 ? clamp(rpm1 / red * 1.3 - 0.3, 0, 1) : 0) - heat) * dts / (load1 > 0.6 ? 0.5 : 0.9);
    const lh = load * 0.75 + 0.25 * load * clamp(rpm / red, 0, 1), fc = C.muf[0] + (C.muf[1] - C.muf[0]) * lh, am = 1 - Math.exp(-2 * Math.PI * fc / sr), L = 0.13 + 0.87 * Math.pow(load, 0.8), rn = rpm / red, hn = C.hiss * (0.2 + 0.8 * load) * (0.35 + rn), an = C.air * (0.25 + 0.75 * load) * (0.2 + rn), wr = 0.72 + 0.56 * rn, popG = 0.5 / clamp(g, 0.35, 12), jt = C.jit * (1 + 2.4 * (1 - load) * (1 - 0.6 * rn));
    const tf = T ? 2 * Math.sin(Math.PI * Math.min(0.24, (T.lo + (T.hi - T.lo) * sn * sn) / sr)) : 0, tv = T ? T.vol * (0.12 * sn * sn + sp) : 0, bk = bov > 0.001 ? Math.exp(-1 / (sr * (T.bov > 0.3 ? 0.13 : 0.2))) : 0, fanF = C.fan ? 2 * Math.sin(Math.PI * Math.min(0.2, (500 + rpm * 0.32) / sr)) : 0, fanV = C.fan ? C.fan * Math.pow(rn, 1.6) * 0.5 : 0, mk = C.mech * (0.3 + 0.7 * Math.sqrt(rn));
    for (let i = 0; i < n; i++) {
      rpm += dr; load += dl; g += dg;
      wob += ((rnd() - 0.5) - wob) * 0.0008; const adv = rpm * (1 + wob * (0.2 + 70 / (rpm + 250))) / 120 / sr; ph += adv; if (ph >= 1) ph -= 1;
      const wn = rnd() * 2 - 1; hb += kh * (wn - hl - hb * 0.9); hl += kh * hb; const hiss = hb; n1 += (wn - n1) * 0.5;
      let u0 = 0, u1 = 0, e0 = 0, e1 = 0, suck = 0; hit *= 0.55; hitE *= 0.72;
      for (let k = 0; k < N; k++) {
        let x = ph - fire32[k] - hd[k] * rpm - jo[k]; while (x < 0) x += 1; if (x >= 1) x = 0;
        if (x < last[k] - 0.5) {                     // neuer Takt dieses Zylinders
          const cold = limC || cut > 0; lit[k] = 1; amp[k] = Math.max(0.05, fix[k] + (rnd() + rnd() - 1) * 2 * jt) * (cold ? 0.15 : 1); jo[k] = (rnd() - 0.5) * jt * 0.02; wd[k] = 720 / (C.w * wr * (1 + (rnd() - 0.5) * jt)) / 10 * TN;
          if (knock) hitE += knock * (0.25 + 1.5 * rnd() * rnd()) * (0.75 - 0.35 * load) * (0.6 + 0.4 * rn); const b = P[two ? bank[k] : 0];
          if (load < 0.2 && heat > 0.15 && rnd() < CP * heat * (limC ? 0.1 : 0.34)) { b.pop = 0.35 + 1.2 * rnd() * rnd(); b.pa = 0.35 + 0.65 * rnd(); }
          if (burst > 0) { b.pop = burst; b.pa = 1; burst = 0; }
        }
        // Ventile schließen: zwei Ticks je Takt
        if (mech && ((x >= 0.34 && last[k] < 0.34) || (x >= 0.84 && last[k] < 0.84))) hit += (0.35 + 1.1 * rnd()) * (x > 0.6 ? 0.7 : 1) * (k & 1 ? 0.8 : 1);
        last[k] = x;
        const q = x * wd[k]; let v = 0; if (q < TN) { const j = q | 0; v = BLOW[j] + (BLOW[j + 1] - BLOW[j]) * (q - j); }
        if (x > 0.02 && x < 0.32) { const z = (x - 0.02) * TN / 0.3; v += push * SIN2[z | 0]; }
        if (x > 0.45 && x < 0.75) suck += SIN2[((x - 0.45) * TN / 0.3) | 0] * fix[k];
        v *= amp[k]; if (two && bank[k]) { u1 += v; e1 += v; } else { u0 += v; e0 += v; }
      }
      const c0 = two ? u0 + CX * u1 : u0, c1 = u1 + CX * u0; let y = 0, snap = 0;
      for (let b = 0; b < B; b++) {
        const p = P[b]; let u = (b ? c1 : c0) * L * ns; u += hiss * (b ? e1 : e0) * hn * ns + hiss * an;
        if (p.pop > 0.002) { const z = (n1 * pn + 0.35) * p.pop * popG; u += z; if (C.bang) snap += (n1 * 1.5 + 0.35) * p.pop; p.pop *= 1 - (70 + 110 * p.pa) * pk / sr; }
        // Auspuffrohr: hoher Druck läuft schneller
        let r = pi - p.da * (1 - kst * (p.pv < -2 ? -2 : p.pv > 6 ? 6 : p.pv)); if (r < 0) r += ML; if (r >= ML) r = 0; let j = r | 0, k = p.a[j] + (p.a[(j + 1) & MM] - p.a[j]) * (r - j); p.pv = k; p.la += (k - p.la) * 0.42;
        p.a[pi] = u - refl * p.la; let w = k + 0.25 * u; p.m1 += (w - p.m1) * am; p.m2 += (p.m1 - p.m2) * am; w = p.m2 + 0.06 * load * (w - p.m1);
        r = pi - p.dt; if (r < 0) r += ML; if (r >= ML) r = 0; j = r | 0; k = p.t[j] + (p.t[(j + 1) & MM] - p.t[j]) * (r - j); p.lt += (k - p.lt) * 0.5; w -= refl2 * p.lt; p.t[pi] = w;
        y += (w - p.y1) * 3 + w * 0.12; p.y1 = w;     // Abstrahlung am Rohrende: Änderung des Flusses
      }
      pi = (pi + 1) & MM; { const t = y * drv, q = t * t; y = (t > 3 ? 1 : t < -3 ? -1 : t * (27 + q) / (27 + 9 * q)) / drv; }
      // Motorraum
      const ia = (hiss * 0.9 * suck - suck * 0.6) * C.in * (0.08 + 0.92 * load) * ns; ib += ki * (ia - il - ib * 0.45); il += ki * ib; il2 += (ia - il2) * 0.3; let f = ib * 0.9 + (ia - il2) * 0.3;
      const h = hit * mk + hitE; let m = 0; for (let q = 0; q < 3; q++) { const z = R[q], v = z.a * z.y1 + z.b * z.y2 + h * z.g + 1e-18; z.y2 = z.y1; z.y1 = v; m += v; } nE = nE * 0.9925 + (h < 0 ? -h : h) * 0.03; f += m * 2.2 + hitE * 0.12 + nE * (n1 + wn * 0.4);
      if (fanV) { fb += fanF * (n1 - fl - fb * 0.8); fl += fanF * fb; fanP += rpm * 0.2933 / sr; if (fanP > 1) fanP -= 1; f += (fb + (fanP < 0.5 ? 1 : -1) * 0.02) * fanV; }
      y = y * ex + f * fr;
      for (let q = 0; q < EQ.length; q++) { const z = EQ[q], v = z[0] * y + z[5]; z[5] = z[1] * y - z[3] * v + z[6]; z[6] = z[2] * y - z[4] * v; y = v; }
      y *= g; if (boom) { d1 += kb * (snap - d2 - d1 * 0.55); d2 += kb * d1; y += d2 * C.bang * 1.1 * boom * ex; } if (snap) y += snap * C.bang * 0.34 * (1 - boom) * ex;     // Knallen hinter der Klangfarbe der Bauart: mancher Dämpfer schluckte es sonst ganz
      if (T) { tb += tf * (wn - tl - tb * 0.09); tl += tf * tb; th += (T.lo + (T.hi - T.lo) * sn * sn) * (1 + wob * 0.03) / sr; if (th > 1) th -= 1; const a = th < 0.5 ? th * 4 - 1 : 3 - th * 4; let z = (tb * 0.05 + a * (1.5 - 0.5 * a * a) * T.tone * 0.12) * tv; if (bov > 0.001) { bov *= bk; flut += 1 / sr; const bf = 0.12 + 0.3 * bov; bb += bf * (wn - bl - bb * 0.9); bl += bf * bb; z += bb * bov * 0.22 * (flut < 0.02 ? flut * 50 : 1); } y += z * fr * 1.0; }
      dc += (y - dc) * 0.0012; out[i] = y - dc;
    }
    rpm = rpm1; load = l0; g = g1;                     // sonst sammeln sich Rundungsfehler: eine Last knapp unter 0 ergäbe NaN
    return out;
  }
  return { type, idle, red, render, shift: (t) => { cut = clamp(t, 0.02, 0.3); }, info: () => ({ sn, sp, heat, bov }) };
}

/* Endbegrenzer mit 4 ms Vorausschau: nie über 0,89 (−1 dBFS), kein Pumpen bei normalem Pegel; ersetzt ungültige Werte durch Stille.
 *   l.run(inL, inR, outL, outR, n) */
export function createLimiter(sr, ceil = 0.89) {
  const L = Math.round(sr * 0.004), a = new Float32Array(L), b = new Float32Array(L), h = new Float32Array(L).fill(1), rel = 1 - Math.exp(-1 / (sr * 0.12)); let p = 0, cur = 1, hold = 0, sum = L;
  const l = { min: 1, peak: 0, bad: 0, run(x, y, o, q, n) {
    for (let i = 0; i < n; i++) {
      let u = x ? x[i] : 0, v = y ? y[i] : 0; if (!(u > -64 && u < 64)) { u = 0; l.bad++; } if (!(v > -64 && v < 64)) { v = 0; l.bad++; }
      const m = Math.max(Math.abs(u), Math.abs(v)), g = m > ceil ? ceil / m : 1; if (g < 1) hold = L; if (g <= cur) cur = g; else if (hold > 0) hold--; else cur += (Math.min(1, g) - cur) * rel;
      sum += cur - h[p]; h[p] = cur; const s = Math.min(1, sum / L), ou = a[p] * s, ov = b[p] * s; a[p] = u; b[p] = v; p = (p + 1) % L; if (p === 0) { sum = 0; for (let k = 0; k < L; k++) sum += h[k]; }
      o[i] = ou; q[i] = ov; const e = Math.max(Math.abs(ou), Math.abs(ov)); if (e > l.peak) l.peak = e; if (s < l.min) l.min = s;
    }
  } };
  return l;
}
