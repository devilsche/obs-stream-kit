/* Race – Reifentypen und Untergründe. Jedes Auto hat einen festen Typ: tyre in specs.js, sonst der seiner Klasse (OF).
 *   Untergrund (T.kind, c.surf): 0 Asphalt, 1 Randstein, 2 Gras, 3 Kiesbett, 4 festgefahrener Schotter, 5 loser Schotter am Rand, 6 Matsch und Wasserlöcher, 7 Sand
 *   TYRES[typ] = { name     Text im Menü
 *                  road     Halt auf Asphalt gegenüber dem Wert in specs.js
 *                  hold     Halt je Untergrund gegenüber Asphalt; hold[4] ist zugleich spec.loose (Rechnung der KI und der Rundenzeiten)
 *                  sink     wie stark weicher Boden bremst (1 = normal)
 *                  hum      Abrollgeräusch grober Stollen auf Asphalt (0–1); squeal = [Tonhöhe, Lautstärke] des Quietschens gegenüber der Klasse
 *                  tread    Muster der Reifenspur (fx.js): 0 glatt, 1 Längsrillen, 2 Stollen, 3 grobe Blöcke }
 *   fit(specs)   trägt Typ und Halt in alle Fahrzeuge ein (einmal, am Ende von specs.js) */
export const TYRES = {
  slick: { name: 'Semi-slick', road: 1, hold: [1, 0.96, 0.50, 0.45, 0.75, 0.61, 0.36, 0.44], sink: 1.25, hum: 0, squeal: [0.97, 0.85], tread: 0 },
  sport: { name: 'Sport', road: 1, hold: [1, 0.96, 0.54, 0.49, 0.77, 0.65, 0.42, 0.48], sink: 1.1, hum: 0, squeal: [1, 1], tread: 1 },
  road: { name: 'Road', road: 1, hold: [1, 0.96, 0.57, 0.51, 0.80, 0.70, 0.48, 0.53], sink: 1, hum: 0.12, squeal: [1, 1.05], tread: 1 },
  offroad: { name: 'Off-road', road: 0.97, hold: [1, 0.97, 0.72, 0.66, 0.92, 0.87, 0.70, 0.74], sink: 0.55, hum: 1, squeal: [0.84, 0.7], tread: 2 },
  truck: { name: 'Truck', road: 1, hold: [1, 0.96, 0.60, 0.54, 0.82, 0.74, 0.55, 0.58], sink: 0.85, hum: 0.45, squeal: [1, 1], tread: 3 }
};
const OF = { classic: 'sport', muscle: 'road', sport: 'sport', super: 'slick', gt: 'slick', tuning: 'slick', small: 'sport', bus: 'road', truck: 'truck', pubg: 'road', nice: 'road' };
export const DRAG = [0, 0, 0.7, 1.6, 0.12, 0.45, 1.5, 1.05];      // weicher Boden bremst, je Rad (physics.js)
export const isGravel = (sf) => sf === 4 || sf === 5, isSoft = (sf) => sf > 1;
export function fit(specs) { for (const s of Object.values(specs)) { s.tyre ||= OF[s.cls] || 'road'; const t = TYRES[s.tyre]; s.grip *= t.road; s.loose = t.hold[4]; } return specs; }
