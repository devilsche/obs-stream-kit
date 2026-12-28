/* Race – Fahrdaten je Auto. Maße der Räder und der Karosserie kommen aus dem Modell (scene.extras).
 * up/down = Schaltdrehzahlen, aero = Abtrieb, eye = Augen im Cockpit, man = Fahrer gegenüber den Augen (vor, hoch, Größe),
 * pedal = Fußgelenke [hoch, vor], wenn der Boden hoch liegt (Bullis), hands = Griff am Kranz, Winkel über der Waagerechten (sonst aus dem Fahrermodell),
 * cls = Klasse (classic, muscle, sport, super, bus, truck), hood = Mitte und Größe des Aufklebers auf der Haube (Meter, Autoachsen: +x links, +z vorn). */
export const SPECS = {
  m3: {
    cls: 'classic', name: 'BMW M3 Sport Evolution', year: 1990, engine: 'i4', drive: 'Rear-wheel drive', power: 238, mass: 1200,
    torque: 262, rpm: [950, 7250], curve: [[0, 0.55], [0.35, 0.86], [0.62, 1], [0.82, 0.97], [1, 0.84]], inertia: 0.16,
    gears: [3.72, 2.4, 1.77, 1.26, 1.0], final: 3.25, shift: 0.16, up: 7050, down: 4300, split: [0, 1], lsd: 1.35,
    grip: 1.16, stab: 0.5, hood: [1.32, 0.62], man: [0.04, 0.01, 0.98], eye: [0.35, 1.115, -0.2], com: 0.42, front: 0.52, spring: [2.1, 2.2], damp: 0.62, roll: [9000, 6000], brake: 1950, bias: 0.6,
    drag: 0.40, aero: 0.55, travel: [0.05, 0.17], colors: ['#c4161c', '#101114', '#d9dadb', '#1b3f8f', '#e8b90c', '#1f6b3a']
  },
  sf90: {
    cls: 'super', name: 'Ferrari SF90 XX Stradale', year: 2023, engine: 'v8f', drive: 'All-wheel drive', power: 1030, mass: 1620,
    torque: 900, rpm: [1100, 8000], curve: [[0, 0.72], [0.3, 0.98], [0.6, 1], [0.85, 1.02], [1, 0.99]], inertia: 0.22,
    gears: [3.1, 2.18, 1.64, 1.29, 1.04, 0.86, 0.72], final: 4.1, shift: 0.07, up: 7800, down: 4900, split: [0.28, 0.72], lsd: 1.3,
    grip: 1.42, stab: 1, mid: true, hood: [1.78, 0.5], man: [0.1, -0.01, 0.98], eye: [0.35, 0.955, -0.06], com: 0.35, front: 0.46, spring: [2.7, 2.8], damp: 0.68, roll: [22000, 18000], brake: 4300, bias: 0.57,
    drag: 0.52, aero: 2.3, travel: [0.04, 0.13], colors: ['#c0100a', '#16171a', '#f0c21a', '#e6e7e8', '#0f3d8c', '#0c5a45']
  },
  e190: {
    cls: 'classic', name: 'Mercedes 190E Evolution II', year: 1990, engine: 'i4', drive: 'Rear-wheel drive', power: 235, mass: 1290,
    torque: 255, rpm: [900, 7600], curve: [[0, 0.52], [0.35, 0.84], [0.65, 1], [0.84, 0.97], [1, 0.84]], inertia: 0.17,
    gears: [4.08, 2.52, 1.77, 1.26, 1.0], final: 3.27, shift: 0.17, up: 7350, down: 4400, split: [0, 1], lsd: 1.35,
    grip: 1.16, stab: 0.6, hood: [1.36, 0.62], man: [0.03, 0.03, 0.98], eye: [0.37, 1.13, -0.16], com: 0.43, front: 0.53, spring: [2.0, 2.1], damp: 0.62, roll: [10000, 6600], brake: 2080, bias: 0.6,
    drag: 0.38, aero: 0.6, travel: [0.05, 0.17], colors: ['#15171b', '#9aa0a6', '#7d1218', '#1d3557', '#e4e5e6']
  },
  b2002: { // Renntrimm mit mehr Ladedruck: 210 statt 170 PS, 30 kg leichter, breitere Reifen
    cls: 'classic', name: 'BMW 2002 turbo', year: 1973, engine: 't4', drive: 'Rear-wheel drive', power: 210, mass: 1050,
    torque: 280, rpm: [900, 6600], curve: [[0, 0.42], [0.35, 0.68], [0.6, 1], [0.85, 0.92], [1, 0.76]], inertia: 0.16,
    gears: [3.37, 2.16, 1.58, 1.24, 1.0], final: 3.36, shift: 0.19, up: 6350, down: 3900, split: [0, 1], lsd: 1.4,
    grip: 1.135, stab: 0.6, hood: [1.28, 0.58], man: [0.04, 0, 0.98], eye: [0.3, 1.14, -0.16], com: 0.44, front: 0.54, spring: [1.9, 2.0], damp: 0.6, roll: [7600, 4800], brake: 1650, bias: 0.61,
    drag: 0.44, aero: 0.25, travel: [0.05, 0.18], colors: ['#f2f2ee', '#aeb4ba']
  },
  stang: { // Trans-Am-Aufbau: 395 statt 335 PS ab Werk, bessere Reifen, damit er in der Klasse mithält
    cls: 'muscle', name: "Ford Mustang Fastback '67", year: 1967, engine: 'v8m', drive: 'Rear-wheel drive', power: 395, mass: 1500,
    torque: 565, rpm: [750, 5900], curve: [[0, 0.72], [0.3, 0.95], [0.52, 1], [0.8, 0.9], [1, 0.7]], inertia: 0.26,
    gears: [2.78, 1.93, 1.36, 1.0], final: 3.25, shift: 0.22, up: 5650, down: 3300, split: [0, 1], lsd: 1.4,
    grip: 1.14, stab: 0.75, hood: [1.42, 0.62], man: [0.03, 0, 0.96], eye: [0.39, 1.115, -0.47], com: 0.42, front: 0.54, spring: [1.8, 1.9], damp: 0.6, roll: [12500, 7000], brake: 2250, bias: 0.6,
    drag: 0.5, aero: 0.25, travel: [0.05, 0.16], colors: ['#4b5560', '#0f1114', '#8f1016', '#17366b', '#e9e7df', '#1f4a33']
  },
  vette: { // 485 PS nach alter SAE-Bruttonorm sind rund 380 PS netto; 1100 kg fahrfertig mit Sprit und Fahrer, schmale Diagonalreifen: stark auf der Geraden, wenig Halt in Kurven
    cls: 'muscle', name: 'Chevrolet Corvette Grand Sport', year: 1963, engine: 'v8m', drive: 'Rear-wheel drive', power: 380, mass: 1100,
    torque: 490, rpm: [900, 6800], curve: [[0, 0.62], [0.3, 0.86], [0.6, 1], [0.85, 0.94], [1, 0.78]], inertia: 0.24,
    gears: [2.2, 1.64, 1.28, 1.0], final: 3.36, shift: 0.18, up: 6550, down: 4000, split: [0, 1], lsd: 1.5,
    grip: 1.05, stab: 0.85, hood: [1.2, 0.5], man: [0.01, 0.058, 0.94], eye: [0.302, 0.94, -0.645], com: 0.39, front: 0.49, spring: [2.0, 2.1], damp: 0.62, roll: [9500, 6500], brake: 1750, bias: 0.57,
    drag: 0.44, aero: 0.3, travel: [0.05, 0.15], colors: ['#2f5f9e', '#e9e7df', '#a3141a', '#16181c', '#1f4a33', '#c9ccd0']
  },
  mach1: { // ab Werk mit 340 PS angegeben, der 428 Cobra Jet leistete gemessen gut 400
    cls: 'muscle', name: 'Ford Mustang Mach 1 428 Cobra Jet', year: 1969, engine: 'v8m', drive: 'Rear-wheel drive', power: 405, mass: 1580,
    torque: 625, rpm: [750, 5900], curve: [[0, 0.74], [0.3, 0.95], [0.58, 1], [0.82, 0.88], [1, 0.68]], inertia: 0.28,
    gears: [2.32, 1.69, 1.29, 1.0], final: 3.5, shift: 0.21, up: 5650, down: 3400, split: [0, 1], lsd: 1.4,
    grip: 1.125, stab: 0.75, hood: [1.6, 0.6], man: [0.02, 0, 0.92], eye: [0.385, 1.115, -0.31], com: 0.42, front: 0.57, spring: [1.8, 1.9], damp: 0.6, roll: [13500, 7500], brake: 2350, bias: 0.6,
    drag: 0.5, aero: 0.35, travel: [0.05, 0.16], colors: ['#1a3a78', '#c8241c', '#e0a010', '#e9e7df', '#2c5a3c', '#0f1114']
  },
  e92: { // Stand des M3 CRT: 450 PS, 440 Nm, 1580 kg
    cls: 'sport', name: 'BMW M3 E92', year: 2008, engine: 'v8h', drive: 'Rear-wheel drive', power: 450, mass: 1580,
    torque: 440, rpm: [900, 8400], curve: [[0, 0.62], [0.3, 0.9], [0.47, 1], [0.8, 0.97], [1, 0.87]], inertia: 0.16,
    gears: [4.06, 2.4, 1.58, 1.19, 1.0, 0.87], final: 3.85, shift: 0.1, up: 8200, down: 5000, split: [0, 1], lsd: 1.4,
    grip: 1.3, stab: 0.9, hood: [1.45, 0.6], man: [-0.04, -0.01, 0.96], eye: [0.365, 1.08, -0.2], com: 0.4, front: 0.51, spring: [2.4, 2.5], damp: 0.66, roll: [15000, 12000], brake: 3150, bias: 0.58,
    drag: 0.44, aero: 0.6, travel: [0.045, 0.14], colors: ['#8d9196', '#e9eaeb', '#1d4f9c', '#b0161c', '#111215', '#c79a12']
  },
  c911: {
    cls: 'sport', name: 'Porsche 911 Carrera S', year: 2015, engine: 'f6', drive: 'Rear-wheel drive', power: 400, mass: 1440,
    torque: 440, rpm: [900, 7600], curve: [[0, 0.62], [0.35, 0.92], [0.7, 1], [0.88, 0.96], [1, 0.86]], inertia: 0.17,
    gears: [3.91, 2.29, 1.65, 1.3, 1.08, 0.88], final: 3.44, shift: 0.08, up: 7400, down: 4500, split: [0, 1], lsd: 1.35,
    grip: 1.28, stab: 0.9, mid: true, hood: [1.5, 0.56], man: [-0.04, -0.03, 0.94], eye: [0.335, 1.015, -0.2], com: 0.38, front: 0.4, spring: [2.4, 2.5], damp: 0.66, roll: [14000, 13000], brake: 3100, bias: 0.55,
    drag: 0.42, aero: 0.9, travel: [0.045, 0.14], colors: ['#e9eaeb', '#0e0f12', '#b5121b', '#f0b90b', '#8c9297', '#123f7a']
  },
  m2: {
    cls: 'sport', name: 'BMW M2 Competition', year: 2019, engine: 'i6t', drive: 'Rear-wheel drive', power: 410, mass: 1575,
    torque: 550, rpm: [850, 7600], curve: [[0, 0.5], [0.2, 0.8], [0.31, 1], [0.69, 1], [0.92, 0.75], [1, 0.62]], inertia: 0.18,
    gears: [4.81, 2.59, 1.7, 1.28, 1.0, 0.84, 0.67], final: 3.46, shift: 0.08, up: 7250, down: 4000, split: [0, 1], lsd: 1.3,
    grip: 1.27, stab: 0.85, hood: [1.38, 0.62], man: [0.01, 0.01, 0.98], eye: [0.359, 1.155, -0.29], com: 0.41, front: 0.52, spring: [2.3, 2.4], damp: 0.65, roll: [15000, 10000], brake: 3100, bias: 0.59,
    drag: 0.46, aero: 0.6, travel: [0.045, 0.15], colors: ['#1c6fb0', '#eceded', '#0d0f13', '#a7abb0', '#c9501c']
  },
  fhr: { // leichtester und wendigster Truck; Luftmengenbegrenzer (1000 PS) und harte Reifen gleichen das aus
    cls: 'truck', name: 'Volvo FH Racing Truck', year: 2014, engine: 'd6', drive: 'Rear-wheel drive', power: 1000, mass: 5500,
    torque: 4900, rpm: [650, 2600], curve: [[0, 0.5], [0.22, 0.9], [0.4, 1], [0.6, 0.84], [0.8, 0.66], [1, 0.4]], inertia: 3.6,
    gears: [3.85, 2.78, 2.09, 1.61, 1.26, 1.0], final: 2.73, shift: 0.18, up: 2350, down: 1320, split: [0, 1], lsd: 1.35,
    grip: 0.96, stab: 1, hood: [1.6, 1.1], man: [0, 0.06, 0.96], eye: [0.6, 1.95, 1.3], com: 0.75, front: 0.56, spring: [2.1, 2.2], damp: 0.7, roll: [9000, 7500], brake: 8200, bias: 0.6,
    drag: 3.3, aero: 1.2, travel: [0.05, 0.15], vmax: 44.4, wheel: 110, clutch: 280, hand: 17000, yaw: 3, dual: 0.17, upright: 1, hull: [[-2.45, 2.85, 0.5, 1.12], [0.62, 2.42, 1.0, 2.35, 0.98]], colors: ['#ffffff', '#e8483a', '#3f86d8', '#f4c21f', '#54b36a']
  },
  p918: {
    cls: 'super', name: 'Porsche 918 Spyder', year: 2015, engine: 'v8h', drive: 'All-wheel drive', power: 887, mass: 1674,
    torque: 870, rpm: [1000, 9150], curve: [[0, 0.8], [0.3, 0.98], [0.6, 1], [0.8, 0.93], [0.93, 0.84], [1, 0.74]], inertia: 0.18,
    gears: [3.91, 2.29, 1.58, 1.19, 0.97, 0.83, 0.67], final: 4.75, shift: 0.07, up: 8850, down: 5300, split: [0.24, 0.76], lsd: 1.3,
    grip: 1.42, stab: 1, mid: true, hood: [1.78, 0.5], man: [0, -0.03, 0.96], eye: [0.335, 0.965, 0], com: 0.35, front: 0.43, spring: [2.6, 2.7], damp: 0.68, roll: [21000, 18000], brake: 4300, bias: 0.57,
    drag: 0.48, aero: 1.8, travel: [0.04, 0.13], colors: ['#8d9296', '#0f1012', '#f2f3f3', '#b3101a', '#1a3f7c', '#7fae1e']
  },
  t1: { // Renn-Bulli: 2,3-l-Typ-1-Umbau statt der 44 PS ab Werk
    cls: 'bus', name: 'VW T1 Samba (race-tuned)', year: 1963, engine: 'b4a', drive: 'Rear-wheel drive', power: 160, mass: 1120,
    torque: 210, rpm: [900, 6000], curve: [[0, 0.6], [0.3, 0.86], [0.55, 1], [0.78, 0.95], [0.92, 0.84], [1, 0.72]], inertia: 0.17,
    gears: [3.4, 1.98, 1.36, 1.0], final: 4.0, shift: 0.2, up: 5700, down: 3300, split: [0, 1], lsd: 1.35,
    grip: 1.06, stab: 1, hood: [1.0, 0.8], man: [-0.04, 0, 0.98], eye: [0.375, 1.56, 0.92], hands: 0.6, pedal: [0.6, 1.68], com: 0.82, front: 0.47, spring: [1.4, 1.45], damp: 0.5, roll: [1200, 700], brake: 2000, bias: 0.7,
    drag: 0.62, aero: 0.3, sag: [0.105, 0.1], travel: [0.05, 0.17], yaw: 1.9, upright: 0.8, hull: [[-2.05, 2.14, 0.34, 1.28], [-1.92, 1.82, 1.2, 1.88, 0.88]], colors: ['#2a8791', '#a8301f', '#7c9a4a', '#d9882b', '#34548c', '#8d5a7f']
  },
  t2: { // Renn-Bulli: 2,4-l-Typ-4-Umbau statt 50 PS
    cls: 'bus', name: 'VW T2 Kombi (race-tuned)', year: 1973, engine: 'b4a', drive: 'Rear-wheel drive', power: 172, mass: 1210,
    torque: 228, rpm: [900, 6000], curve: [[0, 0.6], [0.3, 0.87], [0.55, 1], [0.78, 0.95], [0.92, 0.84], [1, 0.72]], inertia: 0.18,
    gears: [3.4, 1.98, 1.36, 1.0], final: 4.05, shift: 0.2, up: 5700, down: 3300, split: [0, 1], lsd: 1.35,
    grip: 1.06, stab: 1, hood: [1.0, 0.8], man: [-0.03, 0, 0.98], eye: [0.375, 1.57, 1.02], pedal: [0.6, 1.79], com: 0.83, front: 0.47, spring: [1.4, 1.45], damp: 0.52, roll: [1300, 800], brake: 2150, bias: 0.7,
    drag: 0.66, aero: 0.3, sag: [0.105, 0.1], travel: [0.05, 0.17], yaw: 1.9, upright: 0.8, hull: [[-2.12, 2.28, 0.34, 1.28], [-2.0, 1.98, 1.2, 1.92, 0.9]], colors: ['#d2691e', '#3c6ea8', '#5f8f3e', '#b32d22', '#c9a227', '#2e7f78']
  },
  t3: { // Renn-Bulli: 2,5-l-Wasserboxer statt 112 PS
    cls: 'bus', name: 'VW T3 Caravelle (race-tuned)', year: 1987, engine: 'b4w', drive: 'Rear-wheel drive', power: 185, mass: 1390,
    torque: 250, rpm: [900, 6100], curve: [[0, 0.6], [0.3, 0.88], [0.55, 1], [0.78, 0.95], [0.92, 0.85], [1, 0.74]], inertia: 0.19,
    gears: [3.55, 2.06, 1.42, 1.06], final: 4.0, shift: 0.18, up: 5850, down: 3400, split: [0, 1], lsd: 1.35,
    grip: 1.06, stab: 1, hood: [1.0, 0.8], man: [-0.04, 0, 0.98], eye: [0.42, 1.63, 0.98], pedal: [0.65, 1.79], com: 0.88, front: 0.49, spring: [1.45, 1.5], damp: 0.55, roll: [1700, 1100], brake: 2450, bias: 0.7,
    drag: 0.78, aero: 0.3, sag: [0.1, 0.095], travel: [0.05, 0.16], yaw: 1.9, upright: 0.8, hull: [[-2.13, 2.33, 0.36, 1.22], [-2.0, 1.8, 1.15, 1.9, 0.88]], colors: ['#9b2226', '#c8b48a', '#2f5d8a', '#4d7a4b', '#d8d8d4', '#c46a1b']
  },
  sprinter: { // Renntransporter: Vierzylinder-Diesel mit zwei Ladern, offen und mit Kennfeld (Serie 163 PS)
    cls: 'bus', name: 'Mercedes Sprinter (race-tuned)', year: 2014, engine: 'd4', drive: 'Rear-wheel drive', power: 220, mass: 1890,
    torque: 510, rpm: [800, 4800], curve: [[0, 0.45], [0.18, 0.8], [0.3, 1], [0.55, 0.98], [0.75, 0.82], [1, 0.52]], inertia: 0.3,
    gears: [4.2, 2.5, 1.63, 1.2, 0.93], final: 3.6, shift: 0.18, up: 4250, down: 2350, split: [0, 1], lsd: 1.35,
    grip: 1.03, stab: 1, hood: [2.35, 0.6], man: [-0.03, -0.01, 1], eye: [0.52, 1.85, 0.83], pedal: [0.78, 1.66], com: 1.0, front: 0.52, spring: [1.45, 1.5], damp: 0.58, roll: [4200, 3100], brake: 3100, bias: 0.66,
    drag: 0.98, aero: 0.3, travel: [0.05, 0.16], yaw: 1.9, upright: 1, hull: [[-2.98, 2.85, 0.4, 1.3], [-2.9, 1.5, 1.25, 2.52, 0.86]], colors: ['#e9eaea', '#c2321f', '#27457a', '#e0a51c', '#3f7d54', '#2a2c30']
  },
  f849: {
    cls: 'super', name: 'Ferrari 849 Testarossa', year: 2026, engine: 'v8f', drive: 'All-wheel drive', power: 1050, mass: 1640,
    torque: 910, rpm: [1100, 8300], curve: [[0, 0.72], [0.3, 0.98], [0.6, 1], [0.85, 0.96], [1, 0.86]], inertia: 0.21,
    gears: [3.1, 2.18, 1.64, 1.29, 1.04, 0.86, 0.72, 0.6], final: 4.3, shift: 0.06, up: 8100, down: 5000, split: [0.28, 0.72], lsd: 1.3,
    grip: 1.41, stab: 1, mid: true, hood: [1.8, 0.5], man: [0.01, -0.01, 0.96], eye: [0.342, 0.93, 0.02], com: 0.35, front: 0.45, spring: [2.7, 2.8], damp: 0.68, roll: [22000, 18000], brake: 4300, bias: 0.57,
    drag: 0.5, aero: 2, travel: [0.04, 0.13], colors: ['#c0100a', '#efc01a', '#121316', '#e8e9ea', '#5c6066', '#14386f']
  },
  naftal: {
    cls: 'truck', name: 'Mercedes-Benz Actros "Naftal"', year: 2008, engine: 'd6', drive: 'Rear-wheel drive', power: 1180, mass: 7100,
    torque: 5900, rpm: [600, 2500], curve: [[0, 0.5], [0.22, 0.9], [0.4, 1], [0.6, 0.84], [0.8, 0.66], [1, 0.4]], inertia: 4,
    gears: [4.3, 3.05, 2.2, 1.66, 1.27, 1.0], final: 2.7, shift: 0.2, up: 2270, down: 1280, split: [0, 1], lsd: 1.35,
    grip: 0.98, stab: 1, man: [0.07, -0.008, 0.96], eye: [0.643, 2.648, 1.88], com: 0.88, front: 0.56, spring: [2, 2.1], damp: 0.7, roll: [5000, 4500], brake: 12000, bias: 0.6,
    drag: 4.6, aero: 0.8, travel: [0.05, 0.15], vmax: 44.4, wheel: 110, clutch: 300, hand: 20000, yaw: 3, dual: 0.17, upright: 1.1, hull: [[-2.55, 3.1, 0.5, 1.15], [0.95, 3.0, 1.0, 3.45, 0.86]], colors: ['#ffffff', '#f2c500', '#1f58c8', '#c8102e', '#1d7a46', '#26282c']
  },
  ct680: {
    cls: 'truck', name: 'Caterpillar CT680', year: 2013, engine: 'd6', drive: '6x4, tandem rear axle', power: 1250, mass: 8600,
    torque: 6900, rpm: [600, 2400], curve: [[0, 0.5], [0.22, 0.9], [0.4, 1], [0.6, 0.84], [0.8, 0.66], [1, 0.4]], inertia: 4.4,
    gears: [4.6, 3.2, 2.28, 1.7, 1.28, 1.0], final: 2.72, shift: 0.2, up: 2180, down: 1220, split: [0, 1], lsd: 1.35,
    grip: 0.99, stab: 1, man: [-0.1, -0.01, 0.98], eye: [0.479, 2.6, 1.1], com: 0.92, front: 0.46, spring: [2, 2.2], damp: 0.7, roll: [14000, 12000], brake: 13500, bias: 0.52,
    drag: 4.8, aero: 0.8, travel: [0.05, 0.15], vmax: 44.4, wheel: 130, clutch: 340, hand: 26000, yaw: 4, dual: 0.17, upright: 1.1, hull: [[-4.5, 3.8, 0.5, 1.4], [0.7, 2.3, 1.2, 2.95, 0.82]], colors: ['#f2b705', '#ffffff', '#c8102e', '#1f58c8', '#26282c', '#2c7a4b']
  },
  ural: {
    cls: 'truck', matt: 1, name: 'Ural-4320', year: 1986, engine: 'd6', drive: '6x6, all axles driven', power: 1150, mass: 8000,
    torque: 6300, rpm: [600, 2400], curve: [[0, 0.5], [0.22, 0.9], [0.4, 1], [0.6, 0.84], [0.8, 0.66], [1, 0.4]], inertia: 4.4,
    gears: [4.6, 3.2, 2.28, 1.7, 1.28, 1.0], final: 2.9, shift: 0.2, up: 2180, down: 1220, split: [0.35, 0.65], lsd: 1.35,
    grip: 1.0, stab: 1, man: [0, 0, 0.98], eye: [0.4665, 2.3, 1.0], com: 0.92, front: 0.45, spring: [1.6, 1.7], damp: 0.6, roll: [3000, 2500], brake: 15000, bias: 0.52,
    drag: 5, aero: 0.6, travel: [0.05, 0.18], vmax: 44.4, wheel: 130, clutch: 340, hand: 26000, yaw: 3.6, upright: 1.1, hull: [[-4.15, 3.65, 0.6, 1.4], [-4.1, 0, 1.3, 2.7, 0.95], [0.65, 2.0, 1.2, 2.55, 0.8]], colors: ['#66704f', '#c2a878', '#e9e7df', '#3e5f8a', '#a8321f', '#2a2c2e']
  }
};
