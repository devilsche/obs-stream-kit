/* Race – Bausatz für den Tukshai (Auto-Rikscha): Schmuck wie auf der Straße – Quastenborte unter dem Dachrand, Blumenkette am Rahmen und
 * Tuch und Ente auf dem Armaturenbrett. cars.json: kit = diese Datei, parts = tukshai. */
import * as B from './race_bus_parts.mjs';
const { Kit, box, cyl, ball, tube, torus, TAU } = B;
export async function build(name, env) {
  const K = new Kit(name); Object.assign(K.mats, { borte: ['wool', '#c8a02c'], q0: ['wool', '#b3261e'], q1: ['wool', '#e0a81c'], q2: ['wool', '#2f7d4f'], q3: ['wool', '#2a5fa0'], blume: [null, '#f08a1c', 0, 0.8], blume2: [null, '#f4ead0', 0, 0.8], blatt: [null, '#3f7a35', 0, 0.8], messing: [null, '#c9a24a', 0.9, 0.28], tuch: ['wool', '#8f2b22'] });
  // Borte mit Quasten: vorn innen über der Scheibe und an beiden Längsseiten des Dachs
  const tassel = (x, y, z, i) => { const m = 'q' + i % 4; K.add(m, ball(0.0085, 12), [x, y, z]); K.add(m, cyl(0.0045, 0.0095, 0.03, 12), [x, y - 0.02, z]); K.add('messing', torus(0.0062, 0.0016, 6, 16).rotateX(Math.PI / 2), [x, y - 0.0075, z]); };
  K.add('borte', box(1.0, 0.022, 0.006, 0.002, [20, 2, 2]), [0, 1.652, 0.86]); for (let i = 0; i < 25; i++) tassel(-0.48 + i * 0.04, 1.632, 0.857, i);
  for (const s of [-1, 1]) { K.add('borte', box(0.005, 0.02, 1.16, 0.0015, [2, 2, 20]), [s * 0.672, 1.668, 0.19]); for (let i = 0; i < 24; i++) tassel(s * 0.672, 1.65, -0.36 + i * 0.048, i); }
  // Blumenkette in zwei Bögen unter der Borte
  for (const s of [-1, 1]) for (let i = 0; i <= 26; i++) { const t = i / 26, x = s * (0.03 + 0.44 * t), y = 1.63 - Math.sin(t * Math.PI) * 0.075, m = i % 5 === 2 ? 'blume2' : i % 5 === 4 ? 'blatt' : 'blume'; const g = ball(0.011, 10).scale(1, 0.82, 1); K.add(m, g, [x, y, 0.84], [0, 0, t * 6]); if (m === 'blume') for (let j = 0; j < 5; j++) K.add(m, ball(0.0048, 6), [x + Math.cos(j / 5 * TAU) * 0.0085, y + Math.sin(j / 5 * TAU) * 0.0085, 0.832]); }
  // Tuch über dem Armaturenbrett, Glöckchen am Rahmen
  K.add('tuch', box(0.34, 0.006, 0.12, 0.002, [10, 2, 6]), [0.31, 1.0585, 0.85]); K.add('tuch', box(0.34, 0.006, 0.12, 0.002, [10, 2, 6]), [-0.31, 1.0585, 0.85]); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) K.add('q1', cyl(0.003, 0.005, 0.022, 8), [s * 0.31 - 0.16 + i * 0.04, 1.043, 0.778]);
  // Haltegriff und kleine Figur: Ente auf dem Instrumententräger
  K.add('q1', ball(0.016, 20).scale(1, 0.85, 1.25), [-0.32, 1.076, 0.83]); K.add('q1', ball(0.0115, 18), [-0.32, 1.097, 0.82]); K.add('blume', ball(0.005, 10).scale(1, 0.6, 1.4), [-0.32, 1.095, 0.807]); for (const s of [-1, 1]) K.add('schwarz', ball(0.0018, 8), [-0.32 + s * 0.006, 1.101, 0.811]); K.mats.schwarz = [null, '#101012', 0, 0.3];
  return K.out(env);
}
