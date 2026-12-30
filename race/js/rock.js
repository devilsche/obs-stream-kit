/* Race – wie ein V8 auf seinen Gummilagern schaukelt (für die Motoraufbauten, guns-view.js). Reine Rechnung, läuft auch in Node.
 *   const e = createRock();  e.step(dt, { rpm, lo, hi, gas, gear, dead }) → Winkel um die Kurbelwelle (rad), + = Fahrerseite (links) hebt sich
 * Der Motor ist eine gedämpfte Drehfeder. Angestoßen wird er
 *   - im Leerlauf von ungleichen Zündungen der scharfen Nockenwelle: ein Stoß je Nockenwellenumdrehung, mal stark, mal schwach (gut 6 je Sekunde, nahe der Eigenfrequenz, daher das Schütteln);
 *   - mit steigender Drehzahl laufen die Zündungen gleichmäßiger und viel schneller, als die Lager folgen: der Motor steht dann fast still;
 *   - von der Gegenkraft des Drehmoments: die Kurbelwelle dreht von vorn gesehen rechts herum, der Block kippt also zur Beifahrerseite, beim Gaswegnehmen federt er zurück;
 *   - vom Ruck beim Schalten. */
const F = 6.6 * 2 * Math.PI, Z = 0.17, H = 1 / 480, LEAN = 0.04, IDLE = 0.0048;   // Eigenfrequenz (rad/s), Dämpfung, Rechenschritt (s), Neigung bei vollem Drehmoment (rad), Stoß im Leerlauf
export const PIVOT = 0.34;   // so weit liegt die Kurbelwelle unter der Haube (m)
export function createRock(rnd = Math.random) {
  let a = 0, w = 0, ph = rnd(), hit = 1, load = 0, rest = 0, gear = null;
  return { step(dt, { rpm, lo, hi, gas, gear: g, dead }) {
    const r = Math.min(1, Math.max(0, (rpm - lo) / (hi - lo))), rough = dead ? 0 : (1 - r) ** 5; if (gear !== null && g !== gear && !dead) w -= 0.55 * Math.min(1, 0.3 + load); gear = g;
    for (rest = Math.min(0.05, rest + dt); rest >= H; rest -= H) {
      load += ((dead ? 0 : gas * (1 - 0.35 * r)) - load) * H * 14; ph += H * rpm / 120; if (ph >= 1) { ph -= 1; hit = 0.25 + 1.1 * rnd() ** 1.4; }
      const push = LEAN * load + IDLE * rough * hit * Math.sin(2 * Math.PI * ph); w += (F * F * (push - a) - 2 * Z * F * w) * H; a += w * H;
    } return a;
  } };
}
