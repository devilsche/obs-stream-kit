/* Race – Pedale, Fußstützen und Getriebeart je Auto.
 *   PEDALS[id] = { t, f, c, b, g, r, own, cut }
 *     t    'H' Handschalter (Knüppel in shifter.js, Kupplung), 'A' Automatik, 'D' Doppelkupplung oder automatisiert mit Wippen, 'G' Drehgriff am Lenker, 'E' Elektro ohne Gänge
 *     f    Höhe des Bodens unter den Fersen; c, b, g, r = Kupplung, Bremse, Gas, Fußstütze:
 *          [x, y unten, z unten, y oben, z oben] = Trittfläche, am Modell gemessen;  [x, z] = das Modell hat keine (brauchbare), dieses Modul baut sie unter den Fuß
 *     fl   Bodenhöhe unter dem linken Fuß, wenn sie abweicht;  mat [x0, x1, z0, z1] = Bodenblech, wo das Modell unter den Füßen offen ist
 *     at   Stelle der Sohle auf den Pedalen des Modells (0 Ferse, 1 Spitze; sonst der Ballen), wenn darüber der Pedalarm im Weg ist
 *     cut  Kästen [x0, x1, y0, y1, z0, z1]: Pedale des Modells an der falschen Stelle, werden beim Laden weggelassen
 *   stance(id, ms, hipL, hipR)  Stellung der Schuhe: Ferse am Boden, Sohle auf der Trittfläche (gerechnet einmal je Auto und Größe)
 *   tread(st, p, own, out)      Fuß bei Pedaldruck p 0…1: kippt um die Ferse, eigene Pedale gehen mit
 *   pedals(id)                  → { root, set({ clutch, brake, gas }) } eigene Pedale oder null; trim(id, geometry) schneidet cut heraus
 * Autoachsen: +x links, +y oben, +z vorn; Meter. Prüfung: scripts/check_race_fit.mjs. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPECS } from './specs.js';
import { shade } from './shade.js';
// alle Pedale von hier: drei fürs Schaltgetriebe (x von Kupplung, Bremse, Gas), zwei samt Fußstütze (x von Stütze, Bremse, Gas) für die übrigen
const set3 = (t, f, z, x, more) => ({ t, f, c: [x[0], z], b: [x[1], z], g: [x[2], z], ...more }), two = (t, f, z, r, b, g, more) => ({ t, f, r: [r, z], b: [b, z], g: [g, z], ...more });
export const PEDALS = {
  /* Classics */
  m3: { t: 'H', f: 0.275, c: [0.455, 0.355, 0.79, 0.405, 0.807], b: [0.335, 0.355, 0.79, 0.405, 0.807], g: [0.24, 0.295, 0.729, 0.405, 0.756] },
  e190: { t: 'H', f: 0.24, c: [0.48, 0.345, 0.707, 0.405, 0.732], b: [0.36, 0.345, 0.707, 0.405, 0.732], g: [0.235, 0.255, 0.727, 0.415, 0.761] },
  b2002: { t: 'H', f: 0.19, c: [0.385, 0.345, 0.768, 0.415, 0.773], b: [0.285, 0.355, 0.768, 0.415, 0.773], g: [0.195, 0.205, 0.728, 0.395, 0.784] },
  s30: { t: 'H', f: 0.18, c: [-0.37, 0.255, 0.346, 0.305, 0.364], b: [-0.465, 0.255, 0.346, 0.305, 0.364], g: [-0.57, 0.215, 0.337, 0.345, 0.377] },
  capri: { t: 'H', f: 0.14, c: [0.375, 0.275, 0.735, 0.345, 0.765], b: [0.27, 0.275, 0.735, 0.345, 0.765], g: [0.185, 0.145, 0.702, 0.345, 0.756] },
  delta: { t: 'H', f: 0.21, c: [0.425, 0.31, 0.83, 0.365, 0.871], b: [0.31, 0.31, 0.83, 0.365, 0.874], g: [0.185, 0.27, 0.8, 0.355, 0.885] },
  gtv6: { t: 'H', f: 0.225, c: [0.358, 0.355, 0.7, 0.415, 0.752], b: [0.243, 0.355, 0.705, 0.405, 0.757], g: [0.16, 0.335, 0.72, 0.405, 0.783] },
  /* Muscle */
  stang: set3('H', 0.37, 0.52, [0.5, 0.375, 0.27]),
  vette: { t: 'H', f: 0.29, c: [0.492, 0.4, 0.387, 0.455, 0.403], b: [0.372, 0.4, 0.387, 0.455, 0.403], g: [0.232, 0.36, 0.372, 0.46, 0.392] },
  mach1: { t: 'H', f: 0.32, c: [0.515, 0.405, 0.657, 0.455, 0.674], b: [0.35, 0.415, 0.654, 0.455, 0.673], g: [0.245, 0.365, 0.63, 0.505, 0.714] },
  firebird: set3('H', 0.29, 0.54, [0.51, 0.385, 0.28]),
  charger: set3('H', 0.415, 0.8, [0.545, 0.42, 0.315], { cut: [[0.16, 0.58, 0.395, 0.65, 0.915, 1.06]] }),
  camaro: { t: 'H', f: 0.35, c: [0.465, 0.41, 0.58, 0.455, 0.61], b: [0.315, 0.4, 0.58, 0.45, 0.615], g: [0.22, 0.375, 0.585, 0.475, 0.645] },
  cuda: { t: 'H', f: 0.275, c: [0.48, 0.41, 0.66, 0.45, 0.67], b: [0.355, 0.375, 0.72, 0.425, 0.735], g: [0.246, 0.315, 0.67, 0.425, 0.725] },
  /* Sports */
  e92: { t: 'H', at: 0.88, f: 0.22, c: [0.505, 0.4, 0.695, 0.465, 0.71], b: [0.39, 0.4, 0.695, 0.465, 0.71], g: [0.275, 0.39, 0.665, 0.45, 0.69] },
  c911: { t: 'D', f: 0.22, r: [0.5, 0.235, 0.76, 0.4, 0.812], b: [0.25, 0.385, 0.738, 0.435, 0.759], g: [0.145, 0.235, 0.758, 0.425, 0.797] },
  m2: { t: 'D', f: 0.28, r: [0.605, 0.315, 0.695, 0.455, 0.8], b: [0.374, 0.405, 0.71, 0.455, 0.727], g: [0.269, 0.315, 0.709, 0.455, 0.763] },
  g81: { t: 'A', f: 0.285, r: [0.545, 0.31, 0.75, 0.43, 0.91], b: [0.39, 0.415, 0.743, 0.465, 0.757], g: [0.265, 0.325, 0.74, 0.465, 0.796] },
  r35: two('D', 0.3, 0.7, -0.255, -0.375, -0.485),
  gt4: { t: 'H', f: 0.23, c: [0.36, 0.395, 0.751, 0.445, 0.777], b: [0.24, 0.395, 0.751, 0.445, 0.78], g: [0.145, 0.315, 0.79, 0.445, 0.815] },
  evo9: { t: 'H', f: 0.245, c: [-0.297, 0.285, 0.665, 0.323, 0.69], b: [-0.441, 0.287, 0.665, 0.325, 0.69], g: [-0.553, 0.285, 0.684, 0.335, 0.72] },
  nissanz: { t: 'H', f: 0.28, c: [0.481, 0.415, 0.683, 0.465, 0.703], b: [0.371, 0.415, 0.65, 0.475, 0.678], g: [0.246, 0.295, 0.639, 0.495, 0.712] },
  /* Supercars */
  sf90: { t: 'D', f: 0.18, r: [0.44, 0.19, 1.06, 0.31, 1.1], b: [0.27, 0.96], g: [0.165, 0.96], cut: [[0.185, 0.305, 0.315, 0.6, 1.06, 1.18], [0.084, 0.19, 0.164, 0.4, 1.07, 1.2]] },
  p918: { t: 'D', f: 0.155, r: [0.45, 0.17, 1.01, 0.31, 1.07], b: [0.29, 0.92], g: [0.185, 0.17, 1.04, 0.31, 1.06], cut: [[0.222, 0.295, 0.335, 0.65, 1.02, 1.155], [0.2, 0.28, 0.412, 0.65, 1.02, 1.155]] },
  f849: { t: 'D', f: 0.165, r: [0.43, 0.18, 1.05, 0.3, 1.1], b: [0.245, 0.95], g: [0.14, 0.95], cut: [[0.18, 0.31, 0.3, 0.53, 1.055, 1.16], [0.09, 0.195, 0.155, 0.385, 1.065, 1.2]] },
  one1: { t: 'D', at: 0.92, f: 0.1, r: [0.49, 0.8], b: [0.33, 0.285, 0.878, 0.355, 0.886], g: [0.22, 0.285, 0.878, 0.355, 0.886] },
  laferrari: { t: 'D', f: 0.125, r: [0.36, 0.185, 0.765, 0.31, 0.815], b: [0.234, 0.265, 0.853, 0.352, 0.863], g: [0.127, 0.24, 0.85, 0.345, 0.868], cut: [[0.17, 0.3, 0.255, 0.36, 0.83, 0.875], [0.09, 0.16, 0.235, 0.35, 0.83, 0.88]] },
  revuelto: { t: 'D', f: 0.14, r: [0.45, 0.16, 0.99, 0.3, 1.04], b: [0.3, 0.97], g: [0.185, 0.16, 0.99, 0.3, 1.04], cut: [[0.3, 0.385, 0.3, 0.615, 1.005, 1.125]] },
  f40: { t: 'H', f: 0.18, c: [0.337, 0.285, 0.83, 0.355, 0.842], b: [0.207, 0.285, 0.83, 0.355, 0.842], g: [0.09, 0.2, 0.86, 0.375, 0.88] },
  /* Tuning */
  golf1: { t: 'H', f: 0.14, c: [0.35, 0.275, 0.782, 0.315, 0.804], b: [0.24, 0.275, 0.782, 0.315, 0.804], g: [0.143, 0.285, 0.805, 0.38, 0.89] },
  e36: { t: 'H', f: 0.18, c: [0.51, 0.285, 0.655, 0.345, 0.69], b: [0.385, 0.285, 0.655, 0.345, 0.69], g: [0.285, 0.205, 0.57, 0.355, 0.652] },
  e30: { t: 'H', f: 0.17, c: [0.43, 0.29, 0.635, 0.35, 0.67], b: [0.32, 0.29, 0.635, 0.35, 0.67], g: [0.22, 0.235, 0.63, 0.35, 0.68] },
  e34: { t: 'H', f: 0.155, c: [0.534, 0.245, 0.833, 0.305, 0.857], b: [0.384, 0.245, 0.833, 0.305, 0.857], g: [0.249, 0.175, 0.864, 0.335, 0.895] },
  civic: { t: 'H', f: 0.12, c: [0.475, 0.245, 0.715, 0.3, 0.755], b: [0.365, 0.265, 0.72, 0.3, 0.745], g: [0.26, 0.26, 0.705, 0.335, 0.77] },
  s180: { t: 'H', f: 0.205, c: [0.475, 0.295, 0.58, 0.345, 0.604], b: [0.36, 0.295, 0.58, 0.345, 0.604], g: [0.235, 0.22, 0.545, 0.39, 0.62] },
  t1low: { t: 'H', f: 0.27, c: [0.41, 1.83], b: [0.215, 1.83], g: [0.115, 0.345, 1.883, 0.465, 1.932] },
  moon: set3('H', 0.14, 0.86, [0.4, 0.275, 0.17], { cut: [[0.1, 0.33, 0.138, 0.42, 0.86, 1.085]] }),
  z350: { t: 'H', f: 0.15, c: [0.51, 0.235, 0.624, 0.255, 0.645], b: [0.415, 0.235, 0.624, 0.255, 0.645], g: [0.315, 0.235, 0.629, 0.305, 0.678] },
  golf2: set3('H', 0.285, 0.64, [0.435, 0.31, 0.205]),
  golf3: { t: 'H', f: 0.145, c: [0.41, 0.29, 0.75, 0.335, 0.795], b: [0.29, 0.32, 0.77, 0.365, 0.825], g: [0.165, 0.29, 0.775, 0.42, 0.93] },
  w201: { t: 'H', f: 0.215, c: [0.46, 0.335, 0.74, 0.395, 0.765], b: [0.345, 0.335, 0.74, 0.395, 0.765], g: [0.235, 0.235, 0.75, 0.395, 0.775] },
  te500: { t: 'A', f: 0.285, r: [0.525, 0.3, 0.8637, 0.45, 0.9312], b: [0.387, 0.355, 0.8212, 0.425, 0.828], g: [0.267, 0.295, 0.7855, 0.465, 0.8154] },
  rs2: { t: 'H', f: 0.21, c: [0.385, 0.32, 1.005, 0.375, 1.035], b: [0.26, 0.32, 0.975, 0.375, 1.005], g: [0.18, 0.31, 0.95, 0.42, 1.025] },
  passat: { t: 'H', f: 0.18, c: [0.465, 0.335, 0.857, 0.425, 0.9], b: [0.34, 0.315, 0.912, 0.405, 0.95], g: [0.23, 0.225, 0.864, 0.415, 0.954] },
  /* Small */
  f126: { t: 'H', f: 0.13, c: [0.39, 0.29, 0.815, 0.35, 0.845], b: [0.28, 0.29, 0.815, 0.35, 0.845], g: [0.18, 0.235, 0.81, 0.35, 0.86] },
  mini: set3('H', 0.15, 0.69, [0.36, 0.245, 0.15]),
  ibiza: { t: 'H', at: 0.8, f: 0.28, c: [0.44, 0.69], b: [0.33, 0.69], g: [0.23, 0.325, 0.735, 0.4, 0.775], cut: [[0.295, 0.475, 0.39, 0.65, 0.755, 0.86]] },
  trabant: { t: 'H', at: 0.8, f: 0.21, c: [0.41, 0.265, 0.643, 0.315, 0.669], b: [0.298, 0.265, 0.643, 0.315, 0.669], g: [0.198, 0.205, 0.62, 0.325, 0.691] },
  f500: { t: 'H', f: 0.2, c: [0.31, 0.3, 0.725, 0.345, 0.77], b: [0.19, 0.3, 0.725, 0.345, 0.77], g: [0.075, 0.215, 0.7, 0.31, 0.73] },
  corsa: { t: 'H', f: 0.235, c: [0.44, 0.315, 0.605, 0.375, 0.635], b: [0.32, 0.315, 0.605, 0.375, 0.635], g: [0.22, 0.235, 0.575, 0.375, 0.645] },
  p205: set3('H', 0.115, 0.76, [0.41, 0.29, 0.185]),
  /* Trucks */
  fhr: two('D', 1.13, 2.15, 0.76, 0.49, 0.385),
  naftal: two('D', 1.58, 2.7, 0.8, 0.6, 0.495),
  ct680: { t: 'H', f: 1.39, c: [0.65, 1.485, 1.71, 1.52, 1.765], b: [0.42, 1.41, 1.7, 1.57, 1.92], g: [0.28, 1.41, 1.69, 1.535, 1.885] },
  ural: { t: 'H', f: 1.2784, fl: 1.1756, c: [0.4437, 1.3677, 1.7089, 1.4335, 1.7484], b: [0.3309, 1.3677, 1.7089, 1.4335, 1.7484], g: [0.2256, 1.3677, 1.7089, 1.4335, 1.7484] },
  xf95: two('D', 1.51, 3.27, 0.97, 0.68, 0.575),
  scania: two('D', 1.54, 2.68, 0.76, 0.45, 0.345),
  vnl: two('D', 1.35, 2.41, 0.8, 0.57, 0.465),
  /* Nice */
  belair: { t: 'A', f: 0.33, r: [0.52, 0.72], b: [0.345, 0.525, 0.724, 0.57, 0.753], g: [0.252, 0.355, 0.76, 0.55, 0.862] },
  hotrod: two('A', 0.42, 0.34, 0.475, 0.375, 0.285),
  /* PUBG */
  zima: { t: 'H', f: 0.4, c: [0.486, 0.515, 0.472, 0.555, 0.505], b: [0.361, 0.515, 0.472, 0.555, 0.505], g: [0.261, 0.475, 0.42, 0.515, 0.464] },
  mirado: { t: 'H', at: 0.8, f: 0.24, c: [0.455, 0.265, 0.82, 0.315, 0.826], b: [0.345, 0.285, 0.815, 0.335, 0.825], g: [0.26, 0.275, 0.808, 0.395, 0.834] },
  pbuggy: { t: 'H', f: 0.2024, c: [0.3696, 0.2772, 0.3256, 0.3652, 0.3529], b: [0.2112, 0.2772, 0.3256, 0.3652, 0.3529], g: [0.1144, 0.3256] },
  rony: { t: 'H', f: 0.53, c: [0.5, 0.665, 0.909, 0.755, 0.933], b: [0.41, 0.665, 0.909, 0.755, 0.933], g: [0.32, 0.645, 0.906, 0.755, 0.936] },
  dacia: { t: 'H', f: 0.285, c: [0.46, 0.405, 0.806, 0.465, 0.837], b: [0.36, 0.405, 0.806, 0.465, 0.837], g: [0.255, 0.42, 0.835, 0.46, 0.856] },
  foodtrk: two('A', 0.68, 1.47, 0.68, 0.43, 0.33, { mat: [0.22, 0.8, 1.15, 1.53], cut: [[0.4, 0.76, 0.76, 0.94, 1.5, 1.66]] }),
  couperb: { t: 'H', f: 0.29, c: [0.432, 0.465, 0.629, 0.525, 0.666], b: [0.292, 0.465, 0.629, 0.525, 0.666], g: [0.185, 0.33, 0.68, 0.5, 0.705] },
  blanc: { t: 'E', f: 0.46, r: [0.55, 0.49, 0.735, 0.62, 0.86], b: [0.421, 0.64, 0.785, 0.68, 0.803], g: [0.311, 0.615, 0.771, 0.715, 0.825] },
  pubgpick: { t: 'A', f: 0.76, r: [0.69, 0.79, 0.61, 0.92, 0.72], b: [0.55, 0.87, 0.585, 0.945, 0.623], g: [0.313, 0.845, 0.625, 0.975, 0.678] },
  uaz: { t: 'H', f: 0.71, c: [0.49, 0.765, 0.5915, 0.835, 0.6287], b: [0.365, 0.765, 0.5906, 0.835, 0.6287], g: [0.235, 0.765, 0.5915, 0.835, 0.6287] },
  ponyc: { t: 'H', f: 0.2531, c: [0.4441, 0.4011, 0.5663, 0.4488, 0.5864], b: [0.3199, 0.4011, 0.5711, 0.4536, 0.5978], g: [0.2005, 0.4011, 0.5673, 0.4536, 0.5873] },
  porter: set3('H', 0.597, 1.86, [0.54, 0.27, 0.17], { mat: [0.08, 0.64, 1.66, 1.93] }),
  brdm: set3('H', 0.58, 2.24, [0.41, 0.295, 0.185], { cut: [[0.13, 0.47, 0.84, 1.07, 2.3, 2.5]] }),
  picobus: { t: 'E', f: 0.56, r: [0.56, 0.575, 1.055, 0.72, 1.205], b: [0.35, 0.675, 1.073, 0.725, 1.114], g: [0.205, 0.655, 1.098, 0.705, 1.145] },
  tukshai: { t: 'G', f: 0.36, r: [0.12, 0.59], b: [-0.09, 0.59], g: [-0.2, 0.59] },
  /* Buses */
  t1: { t: 'H', f: 0.55, c: [0.385, 0.605, 1.83, 0.66, 1.86], b: [0.195, 0.6, 1.863, 0.65, 1.89], g: [0.09, 1.87] },
  t2: { t: 'H', at: 0.75, f: 0.5, c: [0.495, 0.635, 1.874, 0.69, 1.9], b: [0.275, 1.8], g: [0.17, 1.8], cut: [[0.2, 0.42, 0.505, 0.75, 1.75, 1.99]] },
  t3: { t: 'H', at: 0.75, f: 0.55, c: [0.54, 0.685, 1.874, 0.74, 1.9], b: [0.325, 1.8], g: [0.22, 1.8], cut: [[0.25, 0.47, 0.545, 1.05, 1.77, 1.99]] },
  sprinter: { t: 'H', f: 0.64, c: [0.52, 0.845, 1.702, 0.895, 1.726], b: [0.4, 1.57], g: [0.295, 1.57], cut: [[0.36, 0.46, 0.74, 1.12, 1.64, 1.86]] },
  daily: { t: 'H', f: 0.58, c: [0.58, 0.66, 1.715, 0.71, 1.745], b: [0.44, 0.66, 1.715, 0.71, 1.745], g: [0.34, 0.65, 1.725, 0.71, 1.795] },
  impala: { t: 'H', f: 0.26, c: [0.5, 0.365, 0.808, 0.415, 0.846], b: [0.375, 0.365, 0.808, 0.415, 0.846], g: [0.27, 0.265, 0.835, 0.455, 0.915] },
  chevelle: { t: 'H', f: 0.25, c: [0.464, 0.365, 0.73, 0.42, 0.778], b: [0.288, 0.352, 0.777, 0.396, 0.823], g: [0.157, 0.313, 0.797, 0.453, 0.857] },
  elcamino: { t: 'H', f: 0.2, c: [0.463, 0.322, 0.76, 0.376, 0.808], b: [0.287, 0.309, 0.807, 0.353, 0.853], g: [0.157, 0.27, 0.827, 0.41, 0.887] },
  eldorado: { t: 'A', f: 0.33, r: [0.52, 0.76], b: [0.397, 0.49, 0.81, 0.53, 0.842], g: [0.248, 0.335, 0.848, 0.52, 0.85] },
  bonneville: { t: 'A', f: 0.26, r: [0.5, 0.74], b: [0.357, 0.365, 0.739, 0.413, 0.78], g: [0.2275, 0.253, 0.645, 0.422, 0.788] },
  p917: { t: 'H', f: 0.105, c: [-0.125, 0.93], b: [-0.215, 0.93], g: [-0.3, 0.93], cut: [[-0.34, -0.05, 0.12, 0.42, 0.985, 1.11]] },
  gt3r: { t: 'D', f: 0.234, r: [0.44, 0.29, 0.815, 0.44, 0.885], b: [0.305, 0.37, 0.815, 0.475, 0.837], g: [0.172, 0.31, 0.808, 0.45, 0.844] },
  a4dtm: { t: 'D', f: 0.093, r: [0.31, 0.4], b: [0.21, 0.4], g: [0.12, 0.385] },
  f296: { t: 'D', f: 0.165, r: [0.465, 0.22, 1.082, 0.395, 1.114], b: [0.325, 0.335, 1.04, 0.43, 1.057], g: [0.195, 0.34, 1.042, 0.435, 1.063] }
};
PEDALS.idbuzz = PEDALS.picobus;
export const manual = (id) => PEDALS[id]?.t === 'H';

/* ---------- Stellung der Füße ---------- */
// Schuh in Ruhehaltung des Fahrermodells, vom Fußgelenk aus: ebene Sohle von der Ferse zur Spitze, 38° angestellt
export const SOLE = { heel: [-0.102, 0.013], toe: [0.056, 0.215], tip: [0.075, 0.232], back: [-0.06, -0.043], rest: 0.663 }; const LEG = [0.4353, 0.4428], HIP = [0.1111, -0.6896, 0.0799], BALL = 0.6;   // Ballen bei 60 % der Sohle, Hüfte vom Auge aus
export const hips = (id) => { const s = SPECS[id], [mz, my, ms] = s.man || [0, 0, 1], E = s.eye; return [1, -1].map((d) => [E[0] + d * HIP[0] * ms, E[1] + my + HIP[1] * ms, E[2] + mz + HIP[2] * ms]); };
const turn = ([y, z], a, s) => [(y * Math.cos(a) + z * Math.sin(a)) * s, (z * Math.cos(a) - y * Math.sin(a)) * s];
// Bein vom Hüftgelenk zum Fußgelenk: Streckung 0…1 und Winkel zwischen Schienbein und Sohle
function limb(x, y, z, hip, ms, pitch) { const dx = x - hip[0], dy = y - hip[1], dz = z - hip[2], l = Math.hypot(dx, dy, dz), a = LEG[0] * ms, b = LEG[1] * ms, k = Math.acos(Math.min(1, Math.max(-1, (l * l + b * b - a * a) / (2 * l * b)))); return { far: l / (a + b), flex: Math.PI - Math.atan2(-dy, dz) - k - pitch }; }
// eigenes Pedal: Ferse am Boden, Fuß bequem angewinkelt, Trittfläche genau unter der Sohle; k = Buchstabe
const SPAN = { c: [0.44, 0.76], b: [0.44, 0.76], g: [0.22, 0.98], r: [0.12, 1.08] };
function under(id, k) {
  const P = PEDALS[id], [x, z] = P[k], ms = SPECS[id].man?.[2] ?? 1, hip = hips(id)[k === 'c' || k === 'r' ? 0 : 1]; let best = null;
  for (let pitch = 0.5; pitch < 0.96; pitch += 0.02) { const a = pitch - SOLE.rest, H = turn(SOLE.heel, a, ms), T = turn(SOLE.toe, a, ms), ay = P.f - H[0], bz = H[1] + (T[1] - H[1]) * BALL, q = limb(x, ay, z - bz, hip, ms, pitch), cost = Math.abs(q.flex - 1.65) + Math.abs(pitch - 0.75) * 0.4; if (!best || cost < best.cost) best = { cost, a, y: ay, z: z - bz, hit: BALL, lift: 0, far: q.far, heel: [P.f, z - bz + H[1]], p: [x, ...SPAN[k].flatMap((u) => [ay + H[0] + (T[0] - H[0]) * u, z - bz + H[1] + (T[1] - H[1]) * u])] }; }
  return best;
}
const PADS = new Map();
export function pads(id) { if (!PADS.has(id)) { const P = PEDALS[id], o = {}; for (const k of 'cbgr') if (P[k]) { const u = P[k].length < 3 && under(id, k); o[k] = u ? { p: u.p, foot: u } : { p: P[k] }; }; PADS.set(id, o); } return PADS.get(id); }
// ein Fuß: Winkel und Fersenhöhe durchprobieren, vorschieben bis die Sohle die Trittfläche berührt, das Bequemste nehmen
function place(p, f, ms, hip, ball = BALL) {
  const [px, y0, z0, y1, z1] = p, pa = Math.atan2(y1 - y0, z1 - z0); let best = null; const V = []; const at = (y) => z0 + (z1 - z0) * (y - y0) / (y1 - y0);
  for (let i = 0; i <= 26; i++) { const pitch = 0.2 + i * 0.035, a = pitch - SOLE.rest, H = turn(SOLE.heel, a, ms), T = turn(SOLE.toe, a, ms), X = turn(SOLE.tip, a, ms), K = turn(SOLE.back, a, ms);
    for (let h = 0; h <= 0.36; h += 0.01) {
      const ay = f + h - Math.min(H[0], K[0]); let az = 9, hit = 9; V.length = 0; const test = (yy, zz, k) => { const y = ay + yy; if (y >= y0 - 1e-6 && y <= y1 + 1e-6) { const v = at(y) - zz; V.push(v, k); if (v < az) az = v; } };
      for (let k = 0; k <= 10; k++) test(H[0] + (T[0] - H[0]) * k / 10, H[1] + (T[1] - H[1]) * k / 10, k / 10); test(X[0], X[1], 1.12);
      for (const y of [y0, y1]) { const k = (y - ay - H[0]) / (T[0] - H[0]); if (k >= 0 && k <= 1) test(y - ay, H[1] + (T[1] - H[1]) * k, k); }
      if (az > 8) continue; for (let i = 0; i < V.length; i += 2) if (V[i] < az + 0.003 && Math.abs(V[i + 1] - ball) < Math.abs(hit - ball)) hit = V[i + 1]; const { far, flex } = limb(px, ay, az, hip, ms, pitch);
      const cost = Math.abs(hit - ball) * 1.6 + Math.abs(pitch - Math.min(1.05, Math.max(0.45, pa))) * 0.5 + h * 3.5 + Math.max(0, far - 0.965) * 60 + Math.max(0, 1.2 - flex) * 1.5 + Math.max(0, flex - 2.2) * 1.5;
      if (!best || cost < best.cost) best = { cost, y: ay, z: az, a, hit, lift: h, far, heel: [ay + H[0], az + H[1]] };
    } }
  return best;
}
const POSE = new Map();
export function stance(id, ms, hipL, hipR) {
  const key = [id, ms, ...hipL, ...hipR].join(); if (POSE.has(key)) return POSE.get(key); if (!PEDALS[id]) return null; const o = {}, S = pads(id);
  for (const k in S) { const left = k === 'c' || k === 'r', q = S[k].foot ? { ...S[k].foot } : place(S[k].p, (left && PEDALS[id].fl) || PEDALS[id].f, ms, left ? hipL : hipR, PEDALS[id].at); q.x = S[k].p[0] + (left ? -0.01 : 0.01) * ms; q.own = !!S[k].foot; o[k] = q; }
  POSE.set(key, o); return o;
}
export const TILT = 0.13;   // Weg der eigenen Pedale als Drehung um die Ferse; Pedale des Modells stehen fest, dort gibt der Fuß nur leicht nach
export function tread(q, p, out) { const d = q.own ? -TILT * p : 0.02 - 0.045 * p, c = Math.cos(d), s = Math.sin(d), y = q.y - q.heel[0], z = q.z - q.heel[1]; out.x = q.x; out.y = q.heel[0] + y * c + z * s; out.z = q.heel[1] + z * c - y * s; out.a = q.a + d; return out; }

/* ---------- eigene Pedale ---------- */
let RUBBER, METAL; const COL = { pad: [0.035, 0.035, 0.038], rib: [0.012, 0.012, 0.013], arm: [0.1, 0.1, 0.105], rim: [0.3, 0.3, 0.31], alu: [0.34, 0.345, 0.355] };
const piece = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const box = (w, h, d, c, x = 0, y = 0, z = 0) => piece(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
// Trittfläche mit abgerundeten Ecken: y längs, Vorderseite bei z = 0 zum Fahrer, Dicke nach vorn
function plate(w, h, d, r, c) { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return piece(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 }), c); }
const WIDE = { c: 0.066, b: 0.07, g: 0.056, r: 0.085 };
export function pedals(id) {
  const P = PEDALS[id]; if (!P) return null; const S = pads(id), keys = Object.keys(S).filter((k) => S[k].foot); if (!keys.length) return null;
  const root = new THREE.Group(), metal = /^(super|gt|sport|tuning|small)$/.test(SPECS[id].cls), still = [], move = {}, geo = []; root.name = 'pedals'; RUBBER ||= shade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, envMapIntensity: 0.35 })); METAL ||= shade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55, envMapIntensity: 0.5 })); const mat = metal ? METAL : RUBBER;
  const mesh = (parts) => { const g = mergeGeometries(parts); g.computeVertexNormals(); geo.push(g); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.ped = true; return m; };
  for (const k of keys) {
    const [x, y0, z0, y1, z1] = S[k].p, h = Math.hypot(y1 - y0, z1 - z0), a = Math.atan2(y1 - y0, z1 - z0), w = k === 'b' && P.t !== 'H' ? 0.1 : WIDE[k], out = [plate(w, h, 0.008, 0.009, metal ? COL.alu : COL.pad)];
    if (!metal) out.push(plate(w + 0.006, h + 0.006, 0.005, 0.011, COL.rim).translate(0, 0, 0.0045)); for (let n = Math.max(3, Math.round(h / 0.016)), i = 0; i < n; i++) out.push(box(w * 0.78, 0.005, 0.003, COL.rib, 0, (i + 0.5) / n * h - h / 2, -0.0008));   // Rippen stehen 2 mm vor, dort liegt die Sohle auf
    const M = new THREE.Matrix4().makeRotationX(Math.PI / 2 - a).setPosition(x, (y0 + y1) / 2 - 0.0023 * Math.cos(a), (z0 + z1) / 2 + 0.0023 * Math.sin(a)); for (const g of out) g.applyMatrix4(M);
    // Träger: vom Rücken der Trittfläche zum Bodenlager, Gas und Stütze dazu mit Scharnier an der Unterkante
    const ym = (y0 + y1) / 2 - 0.006, zm = (z0 + z1) / 2 + 0.012, zb = zm + 0.03, rod = (yA, zA, yB, zB, r) => { const l = Math.hypot(yB - yA, zB - zA); return piece(new THREE.CylinderGeometry(r, r, l, 10).applyMatrix4(new THREE.Matrix4().makeRotationX(Math.atan2(zB - zA, yB - yA)).setPosition(x, (yA + yB) / 2, (zA + zB) / 2)), COL.arm); };
    out.push(rod(P.f - 0.025, zb, ym, zm, 0.0075)); still.push(box(w * 0.8, 0.022, 0.05, COL.arm, x, P.f + 0.01, zb)); if (k === 'g' || k === 'r') { still.push(box(w * 0.9, 0.014, 0.026, COL.arm, x, P.f + 0.006, z0 + 0.008)); out.push(rod(P.f, z0 + 0.012, y0 + 0.004, z0 + 0.01, 0.006)); }
    if (k === 'r') still.push(...out); else { const [hy, hz] = S[k].foot.heel, m = mesh(out.map((g) => g.translate(0, -hy, -hz))); m.position.set(0, hy, hz); root.add(m); move[k] = m; }
  }
  if (P.mat) { const [x0, x1, z0, z1] = P.mat; still.push(box(x1 - x0, 0.016, z1 - z0, COL.pad, (x0 + x1) / 2, P.f - 0.008, (z0 + z1) / 2)); }
  root.add(mesh(still)); const last = {};
  return { root, set(q) { for (const k in move) { const v = (k === 'c' ? q.clutch : k === 'b' ? q.brake : q.gas) || 0; if (v !== last[k]) { last[k] = v; move[k].rotation.x = TILT * v; } } }, free() { geo.forEach((g) => g.dispose()); } };
}
// Pedale des Modells an der falschen Stelle weglassen: alle Dreiecke, deren Ecken alle in den Kästen liegen
export function trim(id, g) {
  const C = PEDALS[id]?.cut; if (!C || !g.index) return; const p = g.attributes.position, I = g.index.array, out = []; let n = 0;
  const inside = (i, b) => { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); return x > b[0] && x < b[1] && y > b[2] && y < b[3] && z > b[4] && z < b[5]; };
  for (let i = 0; i < I.length; i += 3) if ([0, 1, 2].every((k) => C.some((b) => inside(I[i + k], b)))) n++; else out.push(I[i], I[i + 1], I[i + 2]);
  if (n) g.setIndex(new THREE.BufferAttribute(new I.constructor(out), 1));
}
