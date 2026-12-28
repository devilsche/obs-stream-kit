/* Race – Fahrdaten je Auto. Maße der Räder und der Karosserie kommen aus dem Modell (scene.extras). */
export const SPECS = {
  m3: {
    name: 'BMW M3 Sport Evolution', year: 1990, engine: 'i4', drive: 'Rear-wheel drive', power: 238, mass: 1200,
    torque: 262, rpm: [950, 7250], curve: [[0, 0.55], [0.35, 0.86], [0.62, 1], [0.82, 0.97], [1, 0.84]], inertia: 0.16,
    gears: [3.72, 2.4, 1.77, 1.26, 1.0], final: 3.25, shift: 0.16, up: 7050, down: 4300, split: [0, 1], lsd: 1.35,
    grip: 1.16, stab: 0.5, eye: [0.35, 1.115, -0.2], com: 0.42, front: 0.52, spring: [2.1, 2.2], damp: 0.62, roll: [9000, 6000], brake: 1950, bias: 0.6,
    drag: 0.40, down: 0.55, travel: [0.05, 0.17], colors: ['#c4161c', '#101114', '#d9dadb', '#1b3f8f', '#e8b90c', '#1f6b3a']
  },
  sf90: {
    name: 'Ferrari SF90 XX Stradale', year: 2023, engine: 'v8f', drive: 'All-wheel drive', power: 1030, mass: 1620,
    torque: 900, rpm: [1100, 8000], curve: [[0, 0.72], [0.3, 0.98], [0.6, 1], [0.85, 0.96], [1, 0.86]], inertia: 0.22,
    gears: [3.1, 2.18, 1.64, 1.29, 1.04, 0.86, 0.72], final: 4.1, shift: 0.07, up: 7800, down: 4900, split: [0.28, 0.72], lsd: 1.3,
    grip: 1.42, stab: 1, mid: true, eye: [0.35, 0.955, -0.06], com: 0.35, front: 0.46, spring: [2.7, 2.8], damp: 0.68, roll: [22000, 18000], brake: 4300, bias: 0.57,
    drag: 0.52, down: 2.3, travel: [0.04, 0.13], colors: ['#c0100a', '#16171a', '#f0c21a', '#e6e7e8', '#0f3d8c', '#0c5a45']
  }
};
