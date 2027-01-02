/* Race – Strecke „Forest“: was wo am Rand steht (gelesen von scenery.js). Zahlen sind Streckenpunkte (2 m), negativ = vor der Linie. */
export const ZONES = [{ i: 408, sd: 1, food: 'BRATWURST', bg: '#b01218' }, { i: 545, sd: -1, food: 'COFFEE', bg: '#3b2417' }, { i: 668, sd: 1 }, { i: 846, sd: -1, food: 'BURGERS', bg: '#14432a' }, { i: 1300, sd: 1, food: 'FRIES', bg: '#0f2d52' }, { i: 1482, sd: -1, food: 'BRATWURST', bg: '#b01218' }, { i: 1585, sd: 1 }].map((z) => ({ n: 15, deep: 21, ...z }));
export const ADS = [[330, 1], [612, -1], [780, 1], [1070, 1], [1225, -1], [1425, 1], [1645, 1]];   // Reklametafeln: [Punkt, Seite] (billboards.js)
const BRANDS = [['FOREST GP', '#3f1a55', '#f2b705'], ['HOXBOX.DE', '#17121f', '#ffc15e'], ['GRIP LAB', '#e8e8ea', '#b01218'], ['KERB KINGS', '#b01218', '#ffffff'], ['VOLTRA', '#0f2d52', '#7fd4ff'], ['NORDTAL', '#14432a', '#f3f3f5'], ['OAK + IRON', '#1a1b1f', '#e0a408']];
export const PLAN = (pit) => ({
  pit, ads: ADS, brands: BRANDS, zones: ZONES, gantries: [[0, 'START  /  FINISH', 'FOREST GP', '#3f1a55', '#f2b705', true], [165, 'KERB KINGS', 'KERB KINGS', '#b01218', '#ffffff'], [-170, 'NORDTAL', 'NORDTAL', '#14432a', '#f3f3f5']],
  arch: { i: 936, text: 'OAK + IRON        FOREST GP        OAK + IRON' }, foot: 205, towers: [[372, 1], [508, -1], [612, 1], [806, -1], [1262, 1], [1452, -1], [1548, 1], [118, -1]], crane: [432, 1],
  bare: (i, sd) => sd > 0 && (i < 60 || i > 1862),   // vor den Boxen bleiben die Banden weg, dort sieht man durch den Zaun in die Boxengasse
  balloons: [[1.25, 760, 150, 0xb01218, 0xe4e2da, 1], [1.62, 1050, 215, 0x4a1f63, 0xe0a408, 1], [4.5, 900, 175, 0x0f2d52, 0x7fd4ff, 0.9]], heli: [330, 118, 520]
});
