/* Race – Strecke „Forest“: Waldkurs, 3,8 km. Nur Daten; Breite, Auslauf und Gelände kommen unverändert aus dem Kern (track.js). */
export default {
  id: 'forest', name: 'Forest circuit', short: 'Forest', about: 'Woodland hills, high noon',
  over: [330, 1872, 3366, 3436],   // Schilderbrücken, Reifenbogen, Fußgängerbrücke (forest-plan.js): darunter landet keine Kiste (zone.js)
  // Stützpunkte: x, z, Höhe. Start/Ziel liegt am Anfang und mitten in der Geraden, gefahren wird in dieser Reihenfolge.
  pts: [
  [0, 0, 0], [0, 150, 0], [0, 300, 0], [0, 430, 0], [0, 560, 1], [6, 670, 3], [52, 742, 7], [128, 752, 11], [186, 704, 14], [206, 622, 15],
  [252, 562, 17], [330, 562, 21], [386, 612, 25], [452, 636, 27], [520, 600, 26], [538, 524, 23], [500, 458, 19],
  [428, 426, 15], [374, 380, 12], [362, 300, 10], [388, 214, 12], [424, 132, 16], [418, 46, 18], [378, -34, 15], [352, -114, 11], [358, -196, 8], [382, -270, 7], [430, -332, 6.5],
  [492, -374, 6], [516, -446, 5], [474, -512, 5], [392, -532, 6], [300, -522, 8], [226, -490, 9], [172, -514, 8], [128, -572, 6], [62, -598, 3], [10, -556, 1], [0, -450, 0], [0, -300, 0], [0, -150, 0]
]
};
