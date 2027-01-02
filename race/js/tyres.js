/* Race – Reifentypen und Untergründe. Jedes Auto hat einen festen Typ: tyre in specs.js, sonst der seiner Klasse (OF).
 *   Untergrund (T.kind, c.surf): 0 Asphalt, 1 Randstein, 2 Gras, 3 Kiesbett, 4 festgefahrener Schotter, 5 loser Schotter am Rand, 6 Matsch und Wasserlöcher, 7 Sand, 8 Pfütze auf Asphalt
 *   TYRES[typ] = { name     Text im Menü
 *                  road     Halt auf Asphalt gegenüber dem Wert in specs.js
 *                  hold     Halt je Untergrund gegenüber Asphalt; hold[4] ist zugleich spec.loose (Rechnung der KI und der Rundenzeiten)
 *                  sink     wie stark weicher Boden bremst (1 = normal)
 *                  hum      Abrollgeräusch grober Stollen auf Asphalt (0–1); squeal = [Tonhöhe, Lautstärke] des Quietschens gegenüber der Klasse
 *                  tread    Muster der Reifenspur (fx.js): 0 glatt, 1 Längsrillen, 2 Stollen, 3 grobe Blöcke
 *                  snow     Halt auf festgefahrenem Schnee gegenüber trockenem Asphalt; auf einer Eisplatte noch ICE davon
 *                  wet      Halt auf nassem Asphalt gegenüber trockenem;  swim = Tempo in m/s, ab dem der Reifen in Pfützen aufschwimmt }
 *   CHOICE, tyred(spec, typ)     Reifenwahl im Menü: '' = Automatik, 'own' = die des Autos, sonst ein Typ; liefert eine Fassung der Fahrdaten
 *   rig(T, spec)                 Fahrdaten für diese Strecke: bei Regen gelten nasse Werte, bei Schnee die auf Schnee (spec.grip, loose, hold). Mehrfaches Anwenden ändert nichts; physics.js und ai.js rufen es selbst
 *   aqua(spec, v)                0…1 Halt in einer Pfütze bei Tempo v
 *   fit(specs)   trägt Typ und Halt in alle Fahrzeuge ein (einmal, am Ende von specs.js) */
export const TYRES = {
  slick: { name: 'Semi-slick', road: 1, hold: [1, 0.96, 0.50, 0.45, 0.75, 0.61, 0.36, 0.44, 0.9], sink: 1.25, hum: 0, squeal: [0.97, 0.85], tread: 0, wet: 0.6, snow: 0.34, swim: 16 },
  sport: { name: 'Sport', road: 1, hold: [1, 0.96, 0.54, 0.49, 0.77, 0.65, 0.42, 0.48, 0.93], sink: 1.1, hum: 0, squeal: [1, 1], tread: 1, wet: 0.74, snow: 0.46, swim: 22 },
  road: { name: 'Road', road: 1, hold: [1, 0.96, 0.57, 0.51, 0.80, 0.70, 0.48, 0.53, 0.94], sink: 1, hum: 0.12, squeal: [1, 1.05], tread: 1, wet: 0.79, snow: 0.52, swim: 25 },
  offroad: { name: 'Off-road', road: 0.97, hold: [1, 0.97, 0.72, 0.66, 0.92, 0.87, 0.70, 0.74, 0.96], sink: 0.55, hum: 1, squeal: [0.84, 0.7], tread: 2, wet: 0.8, snow: 0.64, swim: 31 },
  mud: { name: 'Mud-terrain', road: 0.95, hold: [1, 0.97, 0.86, 0.82, 0.98, 0.95, 0.90, 0.89, 0.98], sink: 0.35, hum: 1, squeal: [0.82, 0.6], tread: 2, wet: 0.87, snow: 0.7, swim: 40 },
  truck: { name: 'Truck', road: 1, hold: [1, 0.96, 0.60, 0.54, 0.82, 0.74, 0.55, 0.58, 0.96], sink: 0.85, hum: 0.45, squeal: [1, 1], tread: 3, wet: 0.8, snow: 0.6, swim: 34 },
  rain: { name: 'Rain', road: 0.94, hold: [1, 0.97, 0.58, 0.51, 0.80, 0.71, 0.50, 0.54, 0.98], sink: 1, hum: 0.2, squeal: [0.96, 0.8], tread: 1, wet: 0.9, snow: 0.56, swim: 38 },
  winter: { name: 'Winter', road: 0.93, hold: [1, 0.97, 0.62, 0.55, 0.84, 0.77, 0.56, 0.60, 0.97], sink: 0.85, hum: 0.35, squeal: [0.94, 0.8], tread: 3, wet: 0.84, snow: 0.72, swim: 30 }
};
const OF = { classic: 'sport', muscle: 'road', sport: 'sport', super: 'slick', gt: 'slick', tuning: 'slick', small: 'sport', bus: 'road', truck: 'truck', pubg: 'road', nice: 'road' };
export const DRAG = [0, 0, 0.7, 1.6, 0.12, 0.45, 1.5, 1.05, 0.55];      // weicher Boden bremst, je Rad (physics.js)
export const isGravel = (sf) => sf === 4 || sf === 5, isSoft = (sf) => sf > 1;
export function fit(specs) { for (const s of Object.values(specs)) { s.tyre ||= OF[s.cls] || 'road'; const t = TYRES[s.tyre]; s.grip *= t.road; s.loose = t.hold[4]; } return specs; }

// Was Regen aus dem Halt macht, je Untergrund (Asphalt steht als wet beim Reifen): nasse Farbe auf dem Randstein und nasses Gras sind glatt, feuchter Sand trägt eher besser
const SOAK = [1, 0.84, 0.72, 0.92, 0.95, 0.94, 0.9, 1.04, 1];
export const CHOICE = { '': 'Automatic', own: 'Standard', rain: 'Rain', winter: 'Winter', offroad: 'Off-road' };
const memo = new WeakMap(), keep = (sp, k, f) => { let m = memo.get(sp); if (!m) memo.set(sp, m = new Map()); if (!m.has(k)) m.set(k, f()); return m.get(k); };
export function tyred(sp, k) {
  if (!k || !(k in CHOICE)) return sp; if (k === 'own' || k === sp.tyre) return keep(sp, 'own', () => ({ ...sp, set: true }));
  return keep(sp, k, () => { const t = TYRES[k]; return { ...sp, tyre: k, set: true, grip: sp.grip / (TYRES[sp.tyre] || TYRES.road).road * t.road, loose: t.hold[4] }; });
}
const soaked = (sp, key) => keep(sp, key, () => { const t = TYRES[sp.tyre] || TYRES.road, g = t.wet, hold = t.hold.map((h, k) => (k === 0 ? 1 : k === 8 ? h : h * SOAK[k] / g)); return { ...sp, grip: sp.grip * g, hold, loose: hold[4], swim: t.swim, rigged: true }; });
const ICE = 0.5;
// Schnee deckt alles zu: jeder Untergrund hält höchstens so gut wie die Schneedecke
const snowed = (sp, key) => keep(sp, key, () => { const t = TYRES[sp.tyre] || TYRES.road, g = t.snow, hold = t.hold.map((h, k) => (k === 0 ? 1 : k === 8 ? ICE : Math.min(h, g * (k === 1 ? 0.97 : k === 2 || k === 3 ? 0.88 : 1)) / g)); return { ...sp, grip: sp.grip * g, hold, loose: hold[4], swim: t.swim, rigged: true }; });
/** best(liste) wählt bei Automatik die schnellste Fassung für diese Strecke (ai.js gerechnete Runde) */
let pick = (T, l) => l[0]; export const chooser = (f) => { pick = f; };
export function rig(T, sp) {
  if (!(T.wet || T.snow) || sp.rigged) return sp; const on = T.snow ? snowed : soaked, key = T.snow ? 'schnee' : 'nass'; if (sp.set) return on(sp, key);
  return keep(sp, 'auto ' + T.id, () => pick(T, [...new Set([tyred(sp, 'own'), tyred(sp, T.snow ? 'winter' : 'rain'), tyred(sp, 'offroad')])].map((x) => on(x, key))));
}
export const aqua = (sp, v) => { const t = Math.min(1, Math.max(0, (v - (sp.swim || 25)) / 16)); return 1 - 0.72 * t * t * (3 - 2 * t); };
