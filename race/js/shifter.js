/* Race – Schalten und Treten: Lage des Schaltknaufs je Auto und der Ablauf der Bewegung.
 *   KNOB[id] = [x, y, z]   höchster Punkt des Knaufs in Autoachsen (+x links, +y oben, +z vorn, Meter), gemessen am Modell
 *   createShift(manual)    → step(car, dt, k): k = { hand 0…1 am Knauf, push −1…1 Hebel zurück/vor, clutch, gas, brake 0…1, swap 0 = Gas, 1 = Bremse }
 * Nur für Handschalter; Getriebeart und Pedale je Auto stehen in pedals.js. Bei Wippen, Automatik und Elektro bleiben beide Hände am Lenkrad, der linke Fuß auf der Stütze. */
export const KNOB = {
  chevelle: [0, 0.731, 0.378], elcamino: [0, 0.686, 0.381],
  impala: [0.053, 0.667, 0.493],
  m3: [-0.005, 0.665, 0.265], e190: [-0.005, 0.559, 0.255], b2002: [0.035, 0.611, 0.385], s30: [0.005, 0.574, -0.135], capri: [0, 0.78, 0.035], delta: [-0.005, 0.587, 0.355], gtv6: [-0.002, 0.652, 0.295],
  stang: [0.015, 0.743, -0.075], vette: [0.027, 0.589, -0.31], firebird: [0.085, 0.743, 0.145], charger: [0.111, 0.746, 0.435], mach1: [0, 0.747, 0.265], camaro: [0.028, 0.745, 0.259], cuda: [0.036, 0.677, 0.145],
  e92: [-0.01, 0.608, 0.215], f40: [0.012, 0.538, 0.425], gt4: [0, 0.713, 0.233], nissanz: [0, 0.685, 0.06], evo9: [0, 0.585, 0.395], p917: [-0.434, 0.487, 0.472],
  t1: [0.004, 0.975, 1.688], t1low: [0.005, 0.8, 1.66], t2: [0.02, 1.019, 1.435], t3: [0.025, 1.073, 1.425], sprinter: [0.095, 1.368, 1.225], daily: [0.191, 1.287, 1.435],
  golf1: [-0.005, 0.517, 0.395], golf2: [0.025, 0.683, 0.185], golf3: [-0.005, 0.544, 0.335], e36: [-0.02, 0.595, 0.265], e30: [-0.005, 0.577, 0.205], e34: [0.019, 0.6, 0.235],
  civic: [-0.015, 0.509, 0.325], s180: [0, 0.577, 0.165], moon: [0, 0.705, 0.405], z350: [0, 0.697, 0.085], w201: [-0.012, 0.511, 0.245],
  rs2: [-0.04, 0.62, 0.405], passat: [0.005, 0.576, 0.455],
  f126: [0.007, 0.52, 0.165], trabant: [0.023, 0.602, 0.085], mini: [0.009, 0.527, 0.165], ibiza: [-0.006, 0.757, 0.185], f500: [0.001, 0.493, 0.215], corsa: [0.006, 0.582, 0.165], p205: [-0.006, 0.516, 0.345],
  ct680: [0.024, 1.976, 1.315], ural: [0.0959, 1.7681, 1.2643],
  zima: [-0.069, 0.889, 0.315], mirado: [0.085, 0.593, 0.335], pbuggy: [0.0079, 0.6019, 0.0704], rony: [0, 0.88, 0.495], dacia: [-0.005, 0.523, 0.405], couperb: [0.003, 0.743, 0.105],
  uaz: [0.145, 1.208, 0.107], ponyc: [0.0191, 0.6341, 0.1003], porter: [0.183, 1.191, 1.625], brdm: [0.025, 1.46, 1.935]
};
const near = (v, t, r) => v + Math.max(-r, Math.min(r, t - v)), row = (g) => (g > 0 ? (g % 2 ? 1 : -1) : 0);
export function createShift(manual) {
  let gear = null, hold = 0, to = 0; const k = { hand: 0, push: 0, clutch: 0, gas: 0, brake: 0, swap: 0 };
  return (car, dt) => {
    const g = car.gear ?? 0; if (gear !== null && g !== gear && g !== 0 && manual) { hold = 0.2; to = row(g); } if (g !== 0 || gear === null) gear = g;
    // Hand geht in 0,15 s zum Knauf, legt den Gang ein und kommt zurück; folgt gleich der nächste Gang, bleibt sie dort
    if (k.hand > 0.97 && hold > 0) { hold -= dt; k.push = near(k.push, to, dt * 14); } k.hand = near(k.hand, hold > 0 ? 1 : 0, dt / (hold > 0 ? 0.15 : 0.2));
    const cut = hold > 0 ? 1 : 0, br = car.brake || 0, gas = br > 0.05 ? 0 : (car.gas || 0) * (1 - cut); k.clutch = near(k.clutch, manual && (cut || (car.held && g !== 0)) ? 1 : 0, dt * 9);
    // rechter Fuß: erst anheben, dann hinüber, dann treten
    const want = br > 0.05 ? 1 : gas > 0.02 ? 0 : k.swap > 0.5 ? 1 : 0; if (k.swap !== want && Math.max(k.gas, k.brake) < 0.3) k.swap = near(k.swap, want, dt * 9);
    k.gas = near(k.gas, want || k.swap > 0.25 ? 0 : gas, dt * 9); k.brake = near(k.brake, want && k.swap > 0.75 ? Math.min(1, br * 1.1) : 0, dt * 9); return k;
  };
}
