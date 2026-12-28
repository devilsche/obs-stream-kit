/* Race – Fahrdaten je Auto. Maße der Räder und der Karosserie kommen aus dem Modell (scene.extras).
 * up/down = Schaltdrehzahlen, aero = Abtrieb, eye = Augen im Cockpit (Meter, Autoachsen: +x links, +z vorn). */
export const SPECS = {
  m3: {
    name: 'BMW M3 Sport Evolution', year: 1990, engine: 'i4', drive: 'Rear-wheel drive', power: 238, mass: 1200,
    torque: 262, rpm: [950, 7250], curve: [[0, 0.55], [0.35, 0.86], [0.62, 1], [0.82, 0.97], [1, 0.84]], inertia: 0.16,
    gears: [3.72, 2.4, 1.77, 1.26, 1.0], final: 3.25, shift: 0.16, up: 7050, down: 4300, split: [0, 1], lsd: 1.35,
    grip: 1.16, stab: 0.5, eye: [0.35, 1.115, -0.2], com: 0.42, front: 0.52, spring: [2.1, 2.2], damp: 0.62, roll: [9000, 6000], brake: 1950, bias: 0.6,
    drag: 0.40, aero: 0.55, travel: [0.05, 0.17], colors: ['#c4161c', '#101114', '#d9dadb', '#1b3f8f', '#e8b90c', '#1f6b3a']
  },
  sf90: {
    name: 'Ferrari SF90 XX Stradale', year: 2023, engine: 'v8f', drive: 'All-wheel drive', power: 1030, mass: 1620,
    torque: 900, rpm: [1100, 8000], curve: [[0, 0.72], [0.3, 0.98], [0.6, 1], [0.85, 0.96], [1, 0.86]], inertia: 0.22,
    gears: [3.1, 2.18, 1.64, 1.29, 1.04, 0.86, 0.72], final: 4.1, shift: 0.07, up: 7800, down: 4900, split: [0.28, 0.72], lsd: 1.3,
    grip: 1.42, stab: 1, mid: true, eye: [0.35, 0.955, -0.06], com: 0.35, front: 0.46, spring: [2.7, 2.8], damp: 0.68, roll: [22000, 18000], brake: 4300, bias: 0.57,
    drag: 0.52, aero: 2.3, travel: [0.04, 0.13], colors: ['#c0100a', '#16171a', '#f0c21a', '#e6e7e8', '#0f3d8c', '#0c5a45']
  },
  e190: {
    name: 'Mercedes 190E Evolution II', year: 1990, engine: 'i4', drive: 'Rear-wheel drive', power: 235, mass: 1290,
    torque: 255, rpm: [900, 7600], curve: [[0, 0.52], [0.35, 0.84], [0.65, 1], [0.84, 0.97], [1, 0.84]], inertia: 0.17,
    gears: [4.08, 2.52, 1.77, 1.26, 1.0], final: 3.27, shift: 0.17, up: 7350, down: 4400, split: [0, 1], lsd: 1.35,
    grip: 1.16, stab: 0.6, eye: [0.37, 1.13, -0.16], com: 0.43, front: 0.53, spring: [2.0, 2.1], damp: 0.62, roll: [10000, 6600], brake: 2080, bias: 0.6,
    drag: 0.38, aero: 0.6, travel: [0.05, 0.17], colors: ['#15171b', '#9aa0a6', '#7d1218', '#1d3557', '#e4e5e6']
  },
  b2002: {
    name: 'BMW 2002 turbo', year: 1973, engine: 't4', drive: 'Rear-wheel drive', power: 170, mass: 1080,
    torque: 235, rpm: [900, 6600], curve: [[0, 0.42], [0.35, 0.68], [0.6, 1], [0.85, 0.92], [1, 0.76]], inertia: 0.16,
    gears: [3.37, 2.16, 1.58, 1.24, 1.0], final: 3.36, shift: 0.19, up: 6350, down: 3900, split: [0, 1], lsd: 1.4,
    grip: 1.08, stab: 0.6, eye: [0.3, 1.14, -0.16], com: 0.44, front: 0.54, spring: [1.9, 2.0], damp: 0.6, roll: [7600, 4800], brake: 1650, bias: 0.61,
    drag: 0.44, aero: 0.25, travel: [0.05, 0.18], colors: ['#f2f2ee', '#aeb4ba']
  },
  stang: {
    name: "Ford Mustang Fastback '67", year: 1967, engine: 'v8m', drive: 'Rear-wheel drive', power: 335, mass: 1500,
    torque: 520, rpm: [750, 5900], curve: [[0, 0.72], [0.3, 0.95], [0.52, 1], [0.8, 0.9], [1, 0.7]], inertia: 0.26,
    gears: [2.78, 1.93, 1.36, 1.0], final: 3.25, shift: 0.22, up: 5650, down: 3300, split: [0, 1], lsd: 1.4,
    grip: 1.1, stab: 0.75, eye: [0.39, 1.085, -0.33], com: 0.42, front: 0.54, spring: [1.8, 1.9], damp: 0.6, roll: [12500, 7000], brake: 2250, bias: 0.6,
    drag: 0.5, aero: 0.25, travel: [0.05, 0.16], colors: ['#4b5560', '#0f1114', '#8f1016', '#17366b', '#e9e7df', '#1f4a33']
  },
  c911: {
    name: 'Porsche 911 Carrera S', year: 2015, engine: 'f6', drive: 'Rear-wheel drive', power: 400, mass: 1440,
    torque: 440, rpm: [900, 7600], curve: [[0, 0.62], [0.35, 0.92], [0.7, 1], [0.88, 0.96], [1, 0.86]], inertia: 0.17,
    gears: [3.91, 2.29, 1.65, 1.3, 1.08, 0.88], final: 3.44, shift: 0.08, up: 7400, down: 4500, split: [0, 1], lsd: 1.35,
    grip: 1.3, stab: 0.9, mid: true, eye: [0.335, 1.015, -0.2], com: 0.38, front: 0.4, spring: [2.4, 2.5], damp: 0.66, roll: [14000, 13000], brake: 3100, bias: 0.55,
    drag: 0.42, aero: 0.9, travel: [0.045, 0.14], colors: ['#e9eaeb', '#0e0f12', '#b5121b', '#f0b90b', '#8c9297', '#123f7a']
  }
};
