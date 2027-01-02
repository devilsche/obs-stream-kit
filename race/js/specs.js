/* Race – Fahrdaten je Auto. Maße der Räder und der Karosserie kommen aus dem Modell (scene.extras).
 * up/down = Schaltdrehzahlen, aero = Abtrieb, push = Mut der KI (ai.js, sonst 0.18), eye = Augen im Cockpit, man = Fahrer gegenüber den Augen (vor, hoch, Größe), lady = Fahrerin, wo sie anders sitzt,
 * tyre = Reifentyp (tyres.js, sonst nach Klasse), travel = Federweg [voll eingefedert, frei] in m, sag = Einfederung im Stand in m (sonst gerechnet), room = Platz über dem Rad vorn und hinten (nur Bild),
 * hands = Griff am Kranz, Winkel über der Waagerechten (sonst aus dem Fahrermodell),
 * body = 'bus': Bulli in einer anderen Klasse (hoher Schwerpunkt für die KI, Motorklang von hinten, Blech wie bei den Bussen),
 * cls = Klasse (classic, muscle, sport, super, gt, tuning, bus, truck, pubg, nice), hood = Mitte und Größe des Aufklebers auf der Haube (Meter, Autoachsen: +x links, +z vorn). */
import { fit } from './tyres.js';
import { PACE } from './ai-pace.js';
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
    cls: 'classic', tyre: 'road', name: 'BMW 2002 turbo', year: 1973, engine: 't4', drive: 'Rear-wheel drive', power: 210, mass: 1050,
    torque: 280, rpm: [900, 6600], curve: [[0, 0.42], [0.35, 0.68], [0.6, 1], [0.85, 0.92], [1, 0.76]], inertia: 0.16,
    gears: [3.37, 2.16, 1.58, 1.24, 1.0], final: 3.36, shift: 0.19, up: 6350, down: 3900, split: [0, 1], lsd: 1.4,
    grip: 1.135, stab: 0.6, hood: [1.28, 0.58], man: [0.04, 0, 0.98], eye: [0.3, 1.14, -0.16], com: 0.44, front: 0.54, spring: [1.9, 2.0], damp: 0.6, roll: [7600, 4800], brake: 1650, bias: 0.61,
    drag: 0.44, aero: 0.25, travel: [0.05, 0.18], colors: ['#f2f2ee', '#aeb4ba']
  },
  s30: { // Renntrimm mit L28 und drei Doppelvergasern: 225 statt 130 PS, Käfig, breite Reifen; Rechtslenker
    cls: 'classic', tyre: 'road', name: 'Nissan Fairlady Z (S30)', year: 1978, engine: 'f6', drive: 'Rear-wheel drive', power: 225, mass: 1130,
    torque: 260, rpm: [900, 7200], curve: [[0, 0.5], [0.35, 0.84], [0.62, 1], [0.84, 0.95], [1, 0.8]], inertia: 0.17,
    gears: [3.06, 1.86, 1.31, 1.0, 0.86], final: 3.9, shift: 0.18, up: 6950, down: 4200, split: [0, 1], lsd: 1.4,
    grip: 1.14, stab: 0.6, hood: [1.25, 0.56], man: [-0.07, -0.01, 0.92], eye: [-0.4, 0.96, -0.49], com: 0.41, front: 0.51, spring: [2.0, 2.1], damp: 0.62, roll: [9000, 6000], brake: 1850, bias: 0.6,
    drag: 0.41, aero: 0.35, travel: [0.05, 0.15], colors: ['#b3201c', '#e8e6df', '#d97a12', '#1f4f8f', '#2c5a3c', '#15171a']
  },
  capri: { // Vorbild 1,4-l-Turbo mit über 380 PS bei 900 kg; für die Klasse Ladedruck und Reifen gedrosselt, 150 kg Ballast
    cls: 'classic', tyre: 'road', name: 'Ford Capri Group B', year: 1982, engine: 't4', drive: 'Rear-wheel drive', power: 245, mass: 1080,
    torque: 300, rpm: [1100, 7600], curve: [[0, 0.4], [0.35, 0.68], [0.6, 1], [0.85, 0.92], [1, 0.76]], inertia: 0.16,
    gears: [2.99, 2.0, 1.5, 1.2, 1.0], final: 4.1, shift: 0.16, up: 7300, down: 4700, split: [0, 1], lsd: 1.4,
    grip: 1.11, stab: 0.7, hood: [1.35, 0.6], man: [0.05, 0, 0.98], eye: [0.345, 1.0, -0.37], look: 0.1, com: 0.38, front: 0.52, spring: [2.2, 2.3], damp: 0.64, roll: [11000, 8000], brake: 1900, bias: 0.6,
    drag: 0.56, aero: 0.8, travel: [0.04, 0.13], colors: ['#e9eaeb', '#1c4f9c', '#c4161c', '#e8b90c', '#1f6b3a', '#26282c']
  },
  delta: { // Serie 215 PS bei 1340 kg; Renntrimm nach Gruppe A: 220 PS, 45 kg leichter ausgeräumt, Sportreifen
    cls: 'classic', name: 'Lancia Delta HF Integrale Evo 2', year: 1993, engine: 't4', drive: 'All-wheel drive', power: 220, mass: 1295,
    torque: 314, rpm: [950, 6900], curve: [[0, 0.42], [0.33, 0.78], [0.5, 1], [0.8, 0.95], [1, 0.76]], inertia: 0.17,
    gears: [3.5, 2.176, 1.523, 1.156, 0.916], final: 3.11, shift: 0.18, up: 6600, down: 4000, split: [0.47, 0.53], lsd: 1.3,
    grip: 1.13, stab: 0.7, hood: [1.4, 0.6], man: [0, 0.01, 0.98], eye: [0.32, 1.11, -0.09], com: 0.43, front: 0.56, spring: [2.1, 2.1], damp: 0.63, roll: [9500, 7500], brake: 2050, bias: 0.6,
    drag: 0.43, aero: 0.45, travel: [0.05, 0.17], colors: ['#e2bd16', '#a90f17', '#eceae4', '#16294f', '#17402f', '#15171a']
  },
  gtv6: { // Vorbild Gruppe A mit dem Dreiliter der Homologationsserie: 225 statt 160 PS, 110 kg leichter, Sperre, eng gestuftes Getriebe an der Hinterachse
    cls: 'classic', tyre: 'road', name: 'Alfa Romeo GTV6', year: 1986, engine: 'f6', drive: 'Rear-wheel drive', power: 225, mass: 1120,
    torque: 262, rpm: [900, 7200], curve: [[0, 0.52], [0.35, 0.85], [0.62, 1], [0.84, 0.95], [1, 0.8]], inertia: 0.17,
    gears: [2.88, 1.96, 1.42, 1.1, 0.88], final: 4.1, shift: 0.18, up: 6950, down: 4200, split: [0, 1], lsd: 1.4,
    grip: 1.14, stab: 0.6, hood: [1.35, 0.5], man: [0.03, 0.02, 0.98], eye: [0.323, 1.05, -0.17], com: 0.41, front: 0.51, spring: [2.0, 2.1], damp: 0.62, roll: [9000, 6200], brake: 1850, bias: 0.6,
    drag: 0.4, aero: 0.35, travel: [0.05, 0.16], colors: ['#9b0a0e', '#c9ccce', '#16305e', '#e8e4d8', '#1d4a37', '#141518']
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
    grip: 1.05, stab: 0.85, hood: [1.2, 0.5], man: [0.04, 0.058, 0.94], eye: [0.302, 0.94, -0.645], com: 0.39, front: 0.49, spring: [2.0, 2.1], damp: 0.62, roll: [9500, 6500], brake: 1750, bias: 0.57,
    push: 0.15, drag: 0.44, aero: 0.3, travel: [0.05, 0.15], colors: ['#2f5f9e', '#e9e7df', '#a3141a', '#16181c', '#1f4a33', '#c9ccd0']
  },
  mach1: { // ab Werk mit 340 PS angegeben, der 428 Cobra Jet leistete gemessen gut 400
    cls: 'muscle', name: 'Ford Mustang Mach 1 428 Cobra Jet', year: 1969, engine: 'v8m', drive: 'Rear-wheel drive', power: 405, mass: 1580,
    torque: 625, rpm: [750, 5900], curve: [[0, 0.74], [0.3, 0.95], [0.58, 1], [0.82, 0.88], [1, 0.68]], inertia: 0.28,
    gears: [2.32, 1.69, 1.29, 1.0], final: 3.5, shift: 0.21, up: 5650, down: 3400, split: [0, 1], lsd: 1.4,
    grip: 1.125, stab: 0.75, hood: [1.6, 0.6], man: [0.02, 0, 0.92], eye: [0.385, 1.115, -0.31], com: 0.42, front: 0.57, spring: [1.8, 1.9], damp: 0.6, roll: [13500, 7500], brake: 2350, bias: 0.6,
    drag: 0.5, aero: 0.35, travel: [0.05, 0.16], colors: ['#1a3a78', '#c8241c', '#e0a010', '#e9e7df', '#2c5a3c', '#0f1114']
  },
  firebird: { // Ram Air IV: ab Werk 370 PS nach SAE brutto, Rennabstimmung wie die Trans-Am-Autos
    cls: 'muscle', name: 'Pontiac Firebird Trans Am', year: 1970, engine: 'v8m', drive: 'Rear-wheel drive', power: 395, mass: 1580,
    torque: 590, rpm: [750, 5900], curve: [[0, 0.74], [0.3, 0.95], [0.58, 1], [0.82, 0.88], [1, 0.68]], inertia: 0.27,
    gears: [2.52, 1.88, 1.46, 1.0], final: 3.5, shift: 0.21, up: 5650, down: 3300, split: [0, 1], lsd: 1.4,
    grip: 1.13, stab: 0.75, hood: [1.55, 0.6], man: [0.02, 0.06, 0.88], eye: [0.4, 1.02, -0.37], com: 0.42, front: 0.56, spring: [1.9, 2.0], damp: 0.6, roll: [13500, 7500], brake: 2350, bias: 0.6,
    drag: 0.47, aero: 0.45, travel: [0.05, 0.16], colors: ['#e9e7df', '#1d56a8', '#a3141a', '#121417', '#c8780f', '#2c5a3c']
  },
  charger: { // 426 Hemi: 425 PS nach alter Norm; schwerster der Klasse, dafür das meiste Drehmoment
    cls: 'muscle', name: 'Dodge Charger R/T 426 Hemi', year: 1969, engine: 'v8m', drive: 'Rear-wheel drive', power: 435, mass: 1730,
    torque: 664, rpm: [750, 6200], curve: [[0, 0.7], [0.3, 0.93], [0.6, 1], [0.82, 0.92], [1, 0.74]], inertia: 0.3,
    gears: [2.65, 1.93, 1.39, 1.0], final: 3.23, shift: 0.22, up: 5950, down: 3500, split: [0, 1], lsd: 1.4,
    grip: 1.13, stab: 0.75, hood: [1.65, 0.64], man: [0.07, 0.02, 0.96], eye: [0.436, 1.17, -0.22], com: 0.43, front: 0.56, spring: [1.8, 1.9], damp: 0.6, roll: [14500, 8000], brake: 2600, bias: 0.6,
    drag: 0.52, aero: 0.3, travel: [0.05, 0.16], colors: ['#c85a14', '#22402a', '#7e1518', '#101215', '#1f4a8c', '#c9ccd0']
  },
  camaro: { // 302er mit Trans-Am-Nockenwelle und zwei Vierfachvergasern: 385 PS (ab Werk 290 nach alter Norm), dreht am höchsten, hat dafür am wenigsten Drehmoment
    cls: 'muscle', name: 'Chevrolet Camaro Z/28', year: 1969, engine: 'v8m', drive: 'Rear-wheel drive', power: 385, mass: 1500,
    torque: 475, rpm: [900, 7200], curve: [[0, 0.62], [0.3, 0.86], [0.6, 1], [0.84, 0.96], [1, 0.78]], inertia: 0.24,
    gears: [2.2, 1.64, 1.28, 1.0], final: 4.1, shift: 0.19, up: 6900, down: 4400, split: [0, 1], lsd: 1.45,
    grip: 1.1, stab: 0.75, hood: [1.5, 0.6], man: [-0.03, 0.035, 0.97], eye: [0.345, 1.08, -0.2], com: 0.42, front: 0.55, spring: [1.9, 2.0], damp: 0.61, roll: [13500, 7500], brake: 2250, bias: 0.6,
    drag: 0.48, aero: 0.35, travel: [0.05, 0.16], colors: ['#f04a06', '#1b4a9c', '#e9e7df', '#a3141a', '#1f4a33', '#c9ccd0']
  },
  cuda: { // 426 Hemi mit Shaker-Haube: ab Werk 425 PS nach alter Norm, wie beim Charger gemessen gut 430; leichter als der Charger, dafür kürzerer Radstand
    cls: 'muscle', name: "Plymouth Hemi 'Cuda", year: 1971, engine: 'v8m', drive: 'Rear-wheel drive', power: 430, mass: 1690,
    torque: 664, rpm: [750, 6200], curve: [[0, 0.7], [0.3, 0.93], [0.6, 1], [0.82, 0.92], [1, 0.74]], inertia: 0.3,
    gears: [2.65, 1.93, 1.39, 1.0], final: 3.23, shift: 0.21, up: 5950, down: 3500, split: [0, 1], lsd: 1.4,
    grip: 1.1, stab: 0.75, hood: [1.75, 0.5], man: [0.06, 0.02, 0.98], eye: [0.356, 1.095, -0.37], com: 0.42, front: 0.56, spring: [1.8, 1.9], damp: 0.6, roll: [14500, 8000], brake: 2550, bias: 0.6,
    drag: 0.5, aero: 0.35, travel: [0.05, 0.16], colors: ['#64218c', '#f04a06', '#6fae1a', '#f0c21a', '#e9e7df', '#121417']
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
    grip: 1.27, stab: 0.85, hood: [1.38, 0.62], man: [0.035, 0.01, 0.98], eye: [0.359, 1.155, -0.29], com: 0.41, front: 0.52, spring: [2.3, 2.4], damp: 0.65, roll: [15000, 10000], brake: 3100, bias: 0.59,
    drag: 0.46, aero: 0.6, travel: [0.045, 0.15], colors: ['#1c6fb0', '#eceded', '#0d0f13', '#a7abb0', '#c9501c']
  },
  g81: { // Serie: 510 PS, 650 Nm, 1865 kg; hier 1790 kg (Carbonsitze, leichter Auspuff, leerer Laderaum)
    cls: 'sport', name: 'BMW M3 Competition Touring', year: 2023, engine: 'i6t', drive: 'All-wheel drive', power: 510, mass: 1790,
    torque: 650, rpm: [850, 7200], curve: [[0, 0.5], [0.22, 0.8], [0.35, 1], [0.76, 1], [0.92, 0.84], [1, 0.76]], inertia: 0.2,
    gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], final: 3.15, shift: 0.08, up: 7000, down: 3900, split: [0.32, 0.68], lsd: 1.3,
    grip: 1.25, stab: 0.9, hood: [1.35, 0.66], man: [0, 0, 0.98], eye: [0.375, 1.17, -0.24], com: 0.45, front: 0.53, spring: [2.4, 2.4], damp: 0.67, roll: [18000, 13500], brake: 3500, bias: 0.59,
    drag: 0.48, aero: 0.6, travel: [0.045, 0.15], colors: ['#0f5a34', '#1c4f9c', '#e9eaea', '#0c0e11', '#c8541a', '#74797f']
  },
  r35: { // Rechtslenker. Serie: 600 PS, 652 Nm, 1720 kg; auf 530 PS gedrosselt (Leistungsgewicht der Klasse)
    cls: 'sport', name: 'Nissan GT-R Nismo', year: 2017, engine: 'v6t', drive: 'All-wheel drive', power: 530, mass: 1720,
    torque: 620, rpm: [900, 7100], curve: [[0, 0.45], [0.25, 0.75], [0.42, 1], [0.8, 0.98], [0.94, 0.88], [1, 0.76]], inertia: 0.2,
    gears: [4.06, 2.3, 1.6, 1.25, 1.0, 0.8], final: 3.7, shift: 0.09, up: 6900, down: 4000, split: [0.4, 0.6], lsd: 1.3,
    grip: 1.27, stab: 0.9, hood: [1.5, 0.6], man: [0, 0.01, 0.98], eye: [-0.372, 1.12, -0.22], com: 0.42, front: 0.54, spring: [2.5, 2.5], damp: 0.67, roll: [18000, 14000], brake: 3500, bias: 0.59,
    drag: 0.44, aero: 0.8, travel: [0.045, 0.14], colors: ['#e9eaea', '#a50e12', '#0d0f12', '#8b9096', '#c65a16', '#17408c']
  },
  gt4: { // Serie: 420 PS, 420 Nm, 1420 kg, Sechsgang von Hand
    cls: 'sport', name: 'Porsche 718 Cayman GT4', year: 2020, engine: 'f6', drive: 'Rear-wheel drive', power: 420, mass: 1420,
    torque: 420, rpm: [900, 8000], curve: [[0, 0.62], [0.35, 0.9], [0.65, 1], [0.86, 0.99], [1, 0.88]], inertia: 0.16,
    gears: [3.31, 1.95, 1.41, 1.13, 0.95, 0.81], final: 3.89, shift: 0.1, up: 7800, down: 4800, split: [0, 1], lsd: 1.35,
    grip: 1.28, stab: 0.9, mid: true, hood: [1.5, 0.56], man: [-0.01, 0.04, 0.98], lady: [-0.04, 0.08, 1], eye: [0.335, 1.0, -0.2], com: 0.37, front: 0.44, spring: [2.5, 2.6], damp: 0.67, roll: [15000, 13500], brake: 3100, bias: 0.56,
    drag: 0.44, aero: 1.0, travel: [0.04, 0.13], colors: ['#f2c200', '#1583c9', '#e9eaeb', '#b5121b', '#0f1013', '#1f7a4d']
  },
  nissanz: { // Serie: 405 PS, 475 Nm, 1600 kg; hier etwas über dem Z Nismo (426 PS, 520 Nm), leichte Räder und Sitze, 1540 kg
    cls: 'sport', name: 'Nissan Z', year: 2023, engine: 'v6t', drive: 'Rear-wheel drive', power: 439, mass: 1540,
    torque: 536, rpm: [850, 7000], curve: [[0, 0.5], [0.23, 0.85], [0.36, 1], [0.78, 0.99], [0.92, 0.88], [1, 0.74]], inertia: 0.18,
    gears: [3.79, 2.32, 1.62, 1.27, 1.0, 0.79], final: 3.69, shift: 0.1, up: 6800, down: 4000, split: [0, 1], lsd: 1.35,
    grip: 1.295, stab: 0.9, hood: [1.4, 0.6], man: [-0.02, 0, 0.98], eye: [0.366, 1.085, -0.3], com: 0.41, front: 0.54, spring: [2.4, 2.5], damp: 0.66, roll: [15500, 12000], brake: 3150, bias: 0.59,
    drag: 0.44, aero: 0.8, travel: [0.045, 0.14], colors: ['#1c4fb4', '#e3bd14', '#a8141c', '#e9eaeb', '#6d7278', '#0e0f12']
  },
  evo9: { // Rechtslenker. Serie: 280 PS, 400 Nm, 1410 kg; hier die Ausbaustufe der britischen FQ-Reihe mit rund 380 PS, Sechsgang von Hand, klebrige Straßenreifen
    cls: 'sport', name: 'Mitsubishi Lancer Evolution IX', year: 2006, engine: 't4', drive: 'All-wheel drive', power: 380, mass: 1410,
    torque: 470, rpm: [900, 7600], curve: [[0, 0.36], [0.25, 0.6], [0.44, 1], [0.78, 0.98], [0.92, 0.88], [1, 0.74]], inertia: 0.17,
    gears: [2.91, 1.94, 1.43, 1.1, 0.87, 0.69], final: 4.58, shift: 0.13, up: 7350, down: 4500, split: [0.45, 0.55], lsd: 1.3,
    grip: 1.255, stab: 0.9, hood: [1.3, 0.5], man: [0.01, -0.02, 0.98], eye: [-0.395, 1.12, -0.14], com: 0.43, front: 0.58, spring: [2.4, 2.4], damp: 0.66, roll: [15000, 12500], brake: 2900, bias: 0.6,
    drag: 0.46, aero: 0.85, travel: [0.05, 0.15], colors: ['#a90d15', '#1b4fb0', '#eceded', '#d9a514', '#101216', '#8a9096']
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
  // Busse: Schwerpunkt der Rennfassung so tief (Tieferlegung, Ballast, leeres Dach), dass halbe Spur / Höhe über dem Grip liegt – sonst heben zwei Räder ab
  t1: { // Renn-Bulli: 2,3-l-Typ-1-Umbau statt der 44 PS ab Werk
    cls: 'bus', name: 'VW T1 Samba (race-tuned)', year: 1963, engine: 'b4a', drive: 'Rear-wheel drive', power: 160, mass: 1120,
    torque: 210, rpm: [900, 6000], curve: [[0, 0.6], [0.3, 0.86], [0.55, 1], [0.78, 0.95], [0.92, 0.84], [1, 0.72]], inertia: 0.17,
    gears: [3.4, 1.98, 1.36, 1.0], final: 4.0, shift: 0.2, up: 5700, down: 3300, split: [0, 1], lsd: 1.35,
    grip: 1.06, stab: 1, hood: [1.0, 0.8], man: [-0.04, 0.02, 0.98], eye: [0.305, 1.6, 1.2], hands: 0.6, com: 0.6, front: 0.47, spring: [1.6, 1.65], damp: 0.56, roll: [5000, 3200], brake: 2000, bias: 0.7,
    drag: 0.62, aero: 0.3, sag: [0.065, 0.06], travel: [0.05, 0.17], yaw: 1.9, upright: 0.8, hull: [[-2.1, 2.2, 0.34, 1.28], [-2.0, 1.9, 1.2, 1.92, 0.88]], colors: ['#2a8791', '#a8301f', '#7c9a4a', '#d9882b', '#34548c', '#8d5a7f']
  },
  t2: { // Renn-Bulli: 2,4-l-Typ-4-Umbau statt 50 PS
    cls: 'bus', name: 'VW T2 Kombi (race-tuned)', year: 1973, engine: 'b4a', drive: 'Rear-wheel drive', power: 172, mass: 1210,
    torque: 228, rpm: [900, 6000], curve: [[0, 0.6], [0.3, 0.87], [0.55, 1], [0.78, 0.95], [0.92, 0.84], [1, 0.72]], inertia: 0.18,
    gears: [3.4, 1.98, 1.36, 1.0], final: 4.05, shift: 0.2, up: 5700, down: 3300, split: [0, 1], lsd: 1.35,
    grip: 1.06, stab: 1, hood: [1.0, 0.8], man: [0.03, 0, 0.98], lady: [0.04, 0, 0.98], eye: [0.375, 1.57, 1.02], look: 0.1, com: 0.61, front: 0.47, spring: [1.6, 1.65], damp: 0.57, roll: [5000, 3200], brake: 2150, bias: 0.7,
    drag: 0.66, aero: 0.3, sag: [0.065, 0.06], travel: [0.05, 0.17], yaw: 1.9, upright: 0.8, hull: [[-2.12, 2.28, 0.34, 1.28], [-2.0, 1.98, 1.2, 1.92, 0.9]], colors: ['#d2691e', '#3c6ea8', '#5f8f3e', '#b32d22', '#c9a227', '#2e7f78']
  },
  t3: { // Renn-Bulli: 2,5-l-Wasserboxer statt 112 PS
    cls: 'bus', name: 'VW T3 Caravelle (race-tuned)', year: 1987, engine: 'b4w', drive: 'Rear-wheel drive', power: 185, mass: 1390,
    torque: 250, rpm: [900, 6100], curve: [[0, 0.6], [0.3, 0.88], [0.55, 1], [0.78, 0.95], [0.92, 0.85], [1, 0.74]], inertia: 0.19,
    gears: [3.55, 2.06, 1.42, 1.06], final: 4.0, shift: 0.18, up: 5850, down: 3400, split: [0, 1], lsd: 1.35,
    grip: 1.06, stab: 1, hood: [1.0, 0.8], man: [0.04, 0, 0.98], eye: [0.42, 1.63, 0.98], com: 0.64, front: 0.49, spring: [1.6, 1.65], damp: 0.6, roll: [6000, 4000], brake: 2450, bias: 0.7,
    drag: 0.78, aero: 0.3, sag: [0.069, 0.064], travel: [0.05, 0.16], yaw: 1.9, upright: 0.8, hull: [[-2.13, 2.33, 0.36, 1.22], [-2.0, 1.8, 1.15, 1.9, 0.88]], colors: ['#9b2226', '#c8b48a', '#2f5d8a', '#4d7a4b', '#d8d8d4', '#c46a1b']
  },
  sprinter: { // Renntransporter: Vierzylinder-Diesel mit zwei Ladern, offen und mit Kennfeld (Serie 163 PS)
    cls: 'bus', name: 'Mercedes Sprinter (race-tuned)', year: 2014, engine: 'd4', drive: 'Rear-wheel drive', power: 220, mass: 1890,
    torque: 510, rpm: [800, 4800], curve: [[0, 0.45], [0.18, 0.8], [0.3, 1], [0.55, 0.98], [0.75, 0.82], [1, 0.52]], inertia: 0.3,
    gears: [4.2, 2.5, 1.63, 1.2, 0.93], final: 3.6, shift: 0.18, up: 4250, down: 2350, split: [0, 1], lsd: 1.35,
    grip: 1.03, stab: 1, hood: [2.35, 0.6], man: [-0.03, -0.01, 1], eye: [0.52, 1.85, 0.83], com: 0.72, front: 0.52, spring: [1.6, 1.65], damp: 0.6, roll: [10000, 7500], brake: 3100, bias: 0.66,
    drag: 0.98, aero: 0.3, travel: [0.05, 0.16], yaw: 1.9, upright: 1, hull: [[-2.98, 2.85, 0.4, 1.3], [-2.9, 1.5, 1.25, 2.52, 0.86]], colors: ['#e9eaea', '#c2321f', '#27457a', '#e0a51c', '#3f7d54', '#2a2c30']
  },
  idbuzz: { // Elektro-Bulli, fast Serie: 286 PS und 550 Nm wie der Pro (77 kWh), Innenraum bleibt; Begrenzer erst bei 158 statt 145 km/h, Renndämpfer. Nur ein Gang
    cls: 'bus', name: 'VW ID. Buzz (race-tuned)', year: 2024, engine: 'ev', drive: 'Rear-wheel drive', power: 286, mass: 2470,
    torque: 550, rpm: [200, 16000], curve: [[0, 1], [0.22, 1], [0.3, 0.75], [0.4, 0.56], [0.55, 0.4], [0.75, 0.29], [1, 0.2]], inertia: 0.09,
    gears: [1], final: 13, shift: 0.1, up: 15600, down: 100, split: [0, 1], lsd: 1.35,
    grip: 1.02, stab: 1, hood: [2.0, 0.6], man: [0, -0.02, 0.98], eye: [0.4, 1.6, 0.19], com: 0.6, front: 0.49, spring: [1.7, 1.75], damp: 0.62, roll: [12000, 9000], brake: 3900, bias: 0.62,
    drag: 0.7, aero: 0.3, travel: [0.05, 0.16], vmax: 44, yaw: 1.7, upright: 1, hull: [[-2.38, 2.3, 0.3, 1.15], [-2.3, 1.55, 1.1, 1.93, 0.8]], colors: ['#d99a16', '#1f6f5c', '#c4431c', '#2f6fa8', '#e4e2da', '#3a3d42']
  },
  daily: { // Renntransporter: 3-Liter-Diesel mit zwei Ladern (Serie 205 PS), leerer Laderaum
    cls: 'bus', name: 'Iveco Daily (race-tuned)', year: 2014, engine: 'd4', drive: 'Rear-wheel drive', power: 230, mass: 1900,
    torque: 520, rpm: [800, 4600], curve: [[0, 0.45], [0.18, 0.8], [0.3, 1], [0.55, 0.98], [0.75, 0.82], [1, 0.52]], inertia: 0.3,
    gears: [4.2, 2.5, 1.63, 1.2, 0.93], final: 3.5, shift: 0.18, up: 4100, down: 2300, split: [0, 1], lsd: 1.35,
    grip: 1.03, stab: 1, hood: [2.35, 0.6], man: [-0.02, -0.01, 1], eye: [0.486, 1.74, 0.94], com: 0.7, front: 0.52, spring: [1.6, 1.65], damp: 0.6, roll: [10000, 7500], brake: 3150, bias: 0.66,
    drag: 0.95, aero: 0.3, travel: [0.05, 0.16], yaw: 1.9, upright: 1, hull: [[-2.8, 2.8, 0.35, 1.2], [-2.75, 1.4, 1.15, 2.1, 0.76]], colors: ['#e9eaea', '#1f58a8', '#c2321f', '#e0a51c', '#2f7a4c', '#2a2c30']
  },
  f849: {
    cls: 'super', name: 'Ferrari 849 Testarossa', year: 2026, engine: 'v8f', drive: 'All-wheel drive', power: 1050, mass: 1640,
    torque: 910, rpm: [1100, 8300], curve: [[0, 0.72], [0.3, 0.98], [0.6, 1], [0.85, 0.96], [1, 0.86]], inertia: 0.21,
    gears: [3.1, 2.18, 1.64, 1.29, 1.04, 0.86, 0.72, 0.6], final: 4.3, shift: 0.06, up: 8100, down: 5000, split: [0.28, 0.72], lsd: 1.3,
    grip: 1.41, stab: 1, mid: true, hood: [1.8, 0.5], man: [0.01, -0.01, 0.96], eye: [0.342, 0.93, 0.02], com: 0.35, front: 0.45, spring: [2.7, 2.8], damp: 0.68, roll: [22000, 18000], brake: 4300, bias: 0.57,
    drag: 0.5, aero: 2, travel: [0.04, 0.13], colors: ['#c0100a', '#efc01a', '#121316', '#e8e9ea', '#5c6066', '#14386f']
  },
  one1: { // Serie: 1360 PS, 1371 Nm, 1360 kg; für die Klasse auf 880 PS und 900 Nm begrenzt (nur Hinterradantrieb)
    cls: 'super', name: 'Koenigsegg One:1', year: 2015, engine: 'v8p', drive: 'Rear-wheel drive', power: 880, mass: 1420,
    torque: 900, rpm: [1000, 8250], curve: [[0, 0.5], [0.3, 0.85], [0.5, 1], [0.82, 1], [1, 0.84]], inertia: 0.18,
    gears: [2.89, 2.05, 1.58, 1.27, 1.04, 0.88, 0.74], final: 3.6, shift: 0.05, up: 8050, down: 4900, split: [0, 1], lsd: 1.35,
    grip: 1.41, stab: 1, mid: true, hood: [1.7, 0.5], man: [0, -0.01, 0.92], eye: [0.37, 0.89, -0.02], com: 0.34, front: 0.44, spring: [2.7, 2.8], damp: 0.68, roll: [21000, 17000], brake: 4300, bias: 0.56,
    drag: 0.52, aero: 2, travel: [0.04, 0.13], colors: ['#e4e6e8', '#f07a12', '#1a4fa0', '#a31216', '#c9d02a', '#5e646b']
  },
  revuelto: { // V12 und drei Elektromotoren zusammen 1015 PS, 1772 kg trocken
    cls: 'super', name: 'Lamborghini Revuelto', year: 2024, engine: 'v12', drive: 'All-wheel drive', power: 1015, mass: 1772,
    torque: 940, rpm: [1100, 9400], curve: [[0, 0.72], [0.3, 0.96], [0.6, 1], [0.84, 0.93], [1, 0.8]], inertia: 0.2,
    gears: [3.1, 2.2, 1.68, 1.33, 1.08, 0.9, 0.76, 0.63], final: 4.6, shift: 0.06, up: 9150, down: 5400, split: [0.3, 0.7], lsd: 1.3,
    grip: 1.41, stab: 1, mid: true, hood: [1.8, 0.5], man: [0, 0, 0.94], eye: [0.365, 0.915, 0.05], com: 0.35, front: 0.44, spring: [2.7, 2.8], damp: 0.68, roll: [23000, 19000], brake: 4500, bias: 0.57,
    drag: 0.5, aero: 2.1, travel: [0.04, 0.13], colors: ['#e0561a', '#8fbf1f', '#e6b80f', '#e8e9ea', '#121316', '#5b2a86']
  },
  f40: { // Serie: 478 PS, 577 Nm, 1235 kg; hier ein Umbau nach dem F40 LM (dort 720 PS, 1050 kg) mit 660 PS und 1150 kg, sonst hängt er in der Klasse hinterher
    cls: 'super', tyre: 'slick', name: 'Ferrari F40 LM', year: 1989, engine: 'v8f', drive: 'Rear-wheel drive', power: 660, mass: 1150,
    torque: 690, rpm: [1000, 8000], curve: [[0, 0.4], [0.3, 0.68], [0.48, 0.98], [0.85, 1], [1, 0.84]], inertia: 0.17,
    gears: [2.77, 1.86, 1.4, 1.11, 0.92], final: 3.2, shift: 0.12, up: 7750, down: 4700, split: [0, 1], lsd: 1.35,
    grip: 1.43, stab: 1, mid: true, hood: [1.7, 0.56], man: [0, 0, 0.94], eye: [0.317, 0.93, 0], com: 0.35, front: 0.43, spring: [2.7, 2.8], damp: 0.68, roll: [16000, 13000], brake: 3500, bias: 0.57,
    drag: 0.46, aero: 1.6, travel: [0.04, 0.13], colors: ['#c0100a', '#e8b90c', '#e8e9ea', '#101114', '#173f94', '#7f858b']
  },
  laferrari: { // V12 mit 800 PS und Elektromotor mit 163 PS, zusammen 963 PS, über 900 Nm; 1255 kg trocken, fahrfertig mit Fahrer rund 1500 kg
    cls: 'super', name: 'Ferrari LaFerrari', year: 2013, engine: 'v12', drive: 'Rear-wheel drive', power: 963, mass: 1500,
    torque: 900, rpm: [1100, 9250], curve: [[0, 0.66], [0.3, 0.92], [0.6, 0.99], [0.78, 1], [1, 0.84]], inertia: 0.18,
    gears: [3.08, 2.19, 1.63, 1.29, 1.03, 0.84, 0.69], final: 4.4, shift: 0.06, up: 9000, down: 5300, split: [0, 1], lsd: 1.35,
    grip: 1.405, stab: 1, mid: true, hood: [1.75, 0.5], man: [0.04, -0.045, 0.94], eye: [0.324, 0.91, 0.03], com: 0.34, front: 0.42, spring: [2.7, 2.8], damp: 0.68, roll: [21000, 17500], brake: 4300, bias: 0.57,
    drag: 0.48, aero: 2, travel: [0.04, 0.13], colors: ['#c0100a', '#e9bd12', '#121316', '#e8e9ea', '#14429c', '#5c6066']
  },
  gt3r: { // FIA GT3: 4,2-l-Sauger mit 565 PS, 470 Nm (hier 490), 1250 kg ohne Fahrer, sequenziell mit sechs Gängen, Slicks
    cls: 'gt', name: 'Porsche 911 GT3 R (992)', year: 2024, engine: 'f6', drive: 'Rear-wheel drive', power: 565, mass: 1330,
    torque: 490, rpm: [1500, 9250], curve: [[0, 0.6], [0.35, 0.86], [0.68, 1], [0.86, 0.98], [1, 0.9]], inertia: 0.13,
    gears: [3.0, 2.2, 1.72, 1.4, 1.17, 1.0], final: 4.35, shift: 0.05, up: 9000, down: 5900, split: [0, 1], lsd: 1.35,
    grip: 1.65, stab: 1, mid: true, hood: [1.5, 0.5], man: [0.01, 0, 0.94], lady: [0.01, 0.06, 0.96], eye: [0.303, 1.01, -0.275], com: 0.34, front: 0.43, spring: [2.9, 3.0], damp: 0.7, roll: [22000, 19000], brake: 3700, bias: 0.57,
    drag: 0.6, aero: 4.8, travel: [0.03, 0.1], colors: ['#3fa535', '#f1f1ee', '#e9b60c', '#c4161c', '#1560b8', '#17181b']
  },
  a4dtm: { // DTM 2008: 4,0-l-V8 mit Luftmengenbegrenzer, rund 470 PS und 500 Nm, 1070 kg mit Fahrer, sequenziell mit sechs Gängen, Kohlefaserbremsen
    cls: 'gt', name: 'Audi A4 DTM (R14)', year: 2008, engine: 'v8f', drive: 'Rear-wheel drive', power: 470, mass: 1070,
    torque: 500, rpm: [1500, 8500], curve: [[0, 0.62], [0.35, 0.88], [0.62, 1], [0.84, 0.94], [1, 0.8]], inertia: 0.12,
    gears: [2.8, 2.1, 1.66, 1.36, 1.14, 0.98], final: 3.9, shift: 0.05, up: 8200, down: 5400, split: [0, 1], lsd: 1.35,
    grip: 1.625, stab: 1, hood: [1.6, 0.5], man: [-0.03, 0.05, 0.98], lady: [-0.04, 0.06, 1], eye: [0.205, 0.96, -0.595], com: 0.33, front: 0.5, spring: [2.9, 3.0], damp: 0.7, roll: [21000, 19000], brake: 3300, bias: 0.58,
    drag: 0.55, aero: 3.6, travel: [0.03, 0.1], colors: ['#c4161c', '#d8dadd', '#0f4fc4', '#f2b705', '#ff5a1f', '#141518']
  },
  f296: { // FIA GT3: 3,0-l-V6 mit zwei Turboladern, rund 600 PS und 710 Nm (hier 600), 1250 kg ohne Fahrer, sequenziell mit sechs Gängen, Slicks
    cls: 'gt', name: 'Ferrari 296 GT3', year: 2023, engine: 'v6t', drive: 'Rear-wheel drive', power: 600, mass: 1330,
    torque: 600, rpm: [1500, 8000], curve: [[0, 0.6], [0.35, 0.95], [0.6, 1], [0.85, 0.95], [1, 0.82]], inertia: 0.08,
    gears: [2.6, 2.05, 1.65, 1.38, 1.17, 1.0], final: 3.6, shift: 0.05, up: 7700, down: 5100, split: [0, 1], lsd: 1.35,
    grip: 1.59, stab: 1, mid: true, hood: [1.6, 0.5], man: [-0.01, 0.03, 0.965], eye: [0.326, 0.935, 0.02], com: 0.33, front: 0.39, spring: [2.4, 2.5], damp: 0.7, roll: [22000, 19000], brake: 3700, bias: 0.57,
    drag: 0.6, aero: 4.4, travel: [0.03, 0.1], colors: ['#d40f14', '#f6c400', '#f2f2ef', '#1c4fd0', '#8f959c', '#15161a']
  },
  p917: { // Rechtslenker. 917K von 1970: luftgekühlter 4,5-l-Zwölfzylinder, 580 PS, 510 Nm, 800 kg leer (hier 890 mit Fahrer und Sprit), Handschaltung mit fünf Gängen, Slicks
    cls: 'gt', name: 'Porsche 917K', year: 1970, engine: 'v12', drive: 'Rear-wheel drive', power: 580, mass: 890,
    torque: 510, rpm: [1400, 8600], curve: [[0, 0.5], [0.35, 0.8], [0.66, 1], [0.86, 0.98], [1, 0.86]], inertia: 0.13,
    gears: [2.5, 1.7, 1.27, 1.01, 0.84], final: 3.7, shift: 0.12, up: 8350, down: 5300, split: [0, 1], lsd: 1.35,
    grip: 1.46, stab: 1, mid: true, hood: [1.55, 0.4], man: [0, 0, 0.83], eye: [-0.215, 0.742, 0.235], com: 0.31, front: 0.38, spring: [2.9, 3.0], damp: 0.7, roll: [17000, 15000], brake: 2900, bias: 0.54,
    drag: 0.5, aero: 2.5, travel: [0.03, 0.1], colors: ['#c4121a', '#79b8e0', '#f1f1ec', '#f0b41a', '#1c6a3c', '#e8641b']
  },
  golf1: { // Umbau: 2,8-l-VR6 mit Turbolader statt 110 PS, Sperre, Breitbau (1,84 m) mit aufgesetzten Kotflügeln, Splitter, Diffusor, Käfig
    cls: 'tuning', name: 'VW Golf 1 VR6 Turbo', year: 1983, engine: 'i6t', drive: 'Front-wheel drive', power: 300, mass: 1040,
    torque: 395, rpm: [850, 7000], curve: [[0, 0.42], [0.28, 0.72], [0.48, 1], [0.75, 0.97], [1, 0.76]], inertia: 0.17,
    gears: [3.3, 2.05, 1.46, 1.13, 0.91], final: 3.4, shift: 0.15, up: 6800, down: 4000, split: [1, 0], lsd: 1.25,
    grip: 1.18, stab: 0.8, hood: [1.25, 0.6], man: [0.09, -0.03, 0.98], eye: [0.31, 1.077, -0.22], com: 0.4, front: 0.61, spring: [2.6, 2.6], damp: 0.66, roll: [9000, 11000], brake: 2150, bias: 0.66,
    drag: 0.42, aero: 0.3, travel: [0.03, 0.12], colors: ['#c0141a', '#e9e9e4', '#111215', '#1c4f9e', '#e6b400', '#2f7a46']
  },
  e36: { // 3,2 l mit Turbolader statt 286 PS, Karosseriesatz und tiefes Fahrwerk
    cls: 'tuning', name: 'BMW E36 Turbo', year: 1996, engine: 'i6t', drive: 'Rear-wheel drive', power: 400, mass: 1380,
    torque: 520, rpm: [850, 7000], curve: [[0, 0.44], [0.26, 0.74], [0.46, 1], [0.75, 0.97], [1, 0.78]], inertia: 0.19,
    gears: [4.2, 2.49, 1.66, 1.24, 1.0], final: 3.15, shift: 0.15, up: 6800, down: 4000, split: [0, 1], lsd: 1.45,
    grip: 1.14, stab: 0.85, hood: [1.42, 0.62], man: [0, 0.02, 0.98], eye: [0.385, 1.12, -0.25], com: 0.41, front: 0.51, spring: [2.6, 2.7], damp: 0.67, roll: [15000, 10000], brake: 2650, bias: 0.59,
    drag: 0.44, aero: 0.5, travel: [0.03, 0.12], colors: ['#5b2a8c', '#e9eaeb', '#b8161c', '#121316', '#1f6a45', '#e0b400']
  },
  e30: { // Umbau: 2,8-l-Reihensechser (M52) mit Turbolader statt 170 PS, Getriebe und Bremsen vom M3, geschraubter Breitbau
    cls: 'tuning', name: 'BMW E30 Wide Body', year: 1987, engine: 'i6t', drive: 'Rear-wheel drive', power: 345, mass: 1200,
    torque: 455, rpm: [850, 7200], curve: [[0, 0.44], [0.26, 0.74], [0.46, 1], [0.75, 0.97], [1, 0.78]], inertia: 0.18,
    gears: [4.2, 2.49, 1.66, 1.24, 1.0], final: 3.15, shift: 0.15, up: 7000, down: 4000, split: [0, 1], lsd: 1.45,
    grip: 1.15, stab: 0.85, hood: [1.42, 0.62], man: [0.02, -0.01, 0.98], eye: [0.32, 1.045, -0.22], com: 0.4, front: 0.51, spring: [2.6, 2.7], damp: 0.67, roll: [15000, 10000], brake: 2400, bias: 0.59,
    drag: 0.44, aero: 0.5, travel: [0.03, 0.12], colors: ['#e8b400', '#b8161c', '#e9eaeb', '#1a4f9c', '#121316', '#2f7a5a']
  },
  e34: { // Umbau: M5 mit 3,8-l-Reihensechser (S38), auf Turbolader umgebaut, 440 statt 340 PS, erleichtert, Fahrwerk so tief wie es geht
    cls: 'tuning', name: 'BMW E34 M5 Stance', year: 1995, engine: 'i6t', drive: 'Rear-wheel drive', power: 440, mass: 1560,
    torque: 580, rpm: [850, 7200], curve: [[0, 0.44], [0.26, 0.74], [0.46, 1], [0.75, 0.97], [1, 0.78]], inertia: 0.18,
    gears: [4.2, 2.49, 1.66, 1.24, 1.0], final: 3.15, shift: 0.15, up: 7000, down: 4000, split: [0, 1], lsd: 1.45,
    grip: 1.15, stab: 0.85, hood: [1.5, 0.62], man: [0.06, 0, 0.98], eye: [0.374, 1.13, -0.2], com: 0.42, front: 0.52, spring: [2.6, 2.7], damp: 0.67, roll: [18000, 12000], brake: 3100, bias: 0.59,
    drag: 0.42, aero: 0.9, travel: [0.03, 0.12], colors: ['#0f6a70', '#e9eaeb', '#5a1220', '#1a2f6b', '#121316', '#8c9196']
  },
  civic: { // Umbau: B16 mit Turbolader statt 185 PS, Sperre vorn, geschraubter Breitbau (1,96 m), tiefer, Splitter und hoher Heckflügel
    cls: 'tuning', name: 'Honda Civic Type R Turbo', year: 1998, engine: 't4', drive: 'Front-wheel drive', power: 310, mass: 1080,
    torque: 340, rpm: [950, 8600], curve: [[0, 0.4], [0.3, 0.64], [0.52, 1], [0.8, 0.98], [1, 0.84]], inertia: 0.13,
    gears: [3.23, 2.1, 1.46, 1.11, 0.88], final: 4.2, shift: 0.13, up: 8350, down: 5200, split: [1, 0], lsd: 1.25,
    grip: 1.135, stab: 0.8, hood: [1.45, 0.62], man: [0, -0.01, 0.99], eye: [0.33, 1.08, -0.19], com: 0.4, front: 0.61, spring: [2.6, 2.6], damp: 0.67, roll: [9500, 12500], brake: 2050, bias: 0.64,
    drag: 0.41, aero: 0.4, travel: [0.03, 0.12], colors: ['#eaa800', '#eeeeea', '#c4141b', '#101114', '#1d4fa8', '#7f858c']
  },
  s180: { // SR20DET mit großem Lader statt 205 PS, Käfig, ausgeräumter Innenraum, viel Lenkeinschlag
    cls: 'tuning', name: 'Nissan 180SX Drift', year: 1994, engine: 't4', drive: 'Rear-wheel drive', power: 370, mass: 1180,
    torque: 430, rpm: [900, 7800], curve: [[0, 0.4], [0.28, 0.62], [0.5, 1], [0.78, 0.98], [1, 0.8]], inertia: 0.15,
    gears: [3.32, 1.9, 1.31, 1.0, 0.8], final: 3.9, shift: 0.13, up: 7550, down: 4500, split: [0, 1], lsd: 1.8,
    grip: 1.14, stab: 0.75, hood: [1.5, 0.6], man: [-0.14, -0.04, 0.9], eye: [0.345, 1.04, -0.19], com: 0.39, front: 0.53, spring: [2.6, 2.6], damp: 0.67, roll: [13500, 9500], brake: 2250, bias: 0.59,
    drag: 0.42, aero: 0.6, travel: [0.03, 0.12], colors: ['#eeeeea', '#7a1fa0', '#e2561a', '#1688a8', '#15161a', '#c21a50']
  },
  t1low: { // Umbau: 2,5-l-Boxer mit Turbolader aus dem Subaru Impreza statt 44 PS, dessen Bremsen und Getriebe, Luftfahrwerk ganz unten, Breitreifen
    cls: 'tuning', body: 'bus', name: 'VW T1 Low Turbo', year: 1965, engine: 'b4w', drive: 'Rear-wheel drive', power: 340, mass: 1190,
    torque: 430, rpm: [900, 7000], curve: [[0, 0.5], [0.22, 0.72], [0.42, 1], [0.7, 1], [0.9, 0.84], [1, 0.72]], inertia: 0.17,
    gears: [3.45, 1.95, 1.37, 1.03, 0.78], final: 3.9, shift: 0.13, up: 6700, down: 3900, split: [0, 1], lsd: 1.35,
    grip: 1.22, stab: 1, hood: [1.0, 0.8], man: [0.02, 0.06, 0.98], eye: [0.3, 1.32, 1.05], hands: 0.6, com: 0.44, front: 0.46, spring: [2.2, 2.3], damp: 0.64, roll: [13000, 10000], brake: 2700, bias: 0.62,
    drag: 0.58, aero: 0.5, travel: [0.035, 0.12], yaw: 1.6, upright: 0.4, hull: [[-2.05, 2.15, 0.2, 1.0], [-1.9, 1.85, 1.0, 1.64, 0.88]], colors: ['#d4501a', '#2f8f86', '#e0b02c', '#1c4f8a', '#8e1f26', '#5b3a78']
  },
  moon: { // Umbau: 2,6-l-Typ-4 mit Turbolader statt 50 PS, Porsche-Getriebe und -Bremsen, Breitbau (1,93 m), hinten 40 cm breite Räder; Heckmotor
    cls: 'tuning', name: 'VW 1303 Wide Body', year: 1973, engine: 'b4a', drive: 'Rear-wheel drive', power: 265, mass: 960,
    torque: 335, rpm: [950, 7000], curve: [[0, 0.52], [0.25, 0.78], [0.45, 1], [0.7, 1], [0.9, 0.86], [1, 0.74]], inertia: 0.16,
    gears: [3.4, 2.0, 1.4, 1.06, 0.82], final: 3.75, shift: 0.13, up: 6700, down: 4000, split: [0, 1], lsd: 1.35,
    grip: 1.22, stab: 1, mid: true, hood: [1.4, 0.5], man: [0, -0.06, 1.02], eye: [0.313, 1.155, -0.08], com: 0.4, front: 0.42, spring: [2.2, 2.4], damp: 0.64, roll: [10000, 7000], brake: 2200, bias: 0.58,
    drag: 0.5, aero: 0.5, travel: [0.045, 0.14], colors: ['#b80f16', '#f0d000', '#141518', '#1f7f8c', '#dfe0dc', '#6f3f8f']
  },
  z350: { // Umbau: 3,5-l-V6 mit zwei Turboladern statt 287 PS, Käfig, Carbonhauben, breite Kotflügel; 1560 → 1430 kg
    cls: 'tuning', name: 'Nissan 350Z Wide Body', year: 2005, engine: 'v6t', drive: 'Rear-wheel drive', power: 345, mass: 1430,
    torque: 440, rpm: [900, 7200], curve: [[0, 0.55], [0.25, 0.82], [0.4, 1], [0.7, 1], [0.92, 0.85], [1, 0.75]], inertia: 0.19,
    gears: [3.79, 2.32, 1.62, 1.27, 1.0, 0.79], final: 3.54, shift: 0.11, up: 6900, down: 4000, split: [0, 1], lsd: 1.35,
    grip: 1.2, stab: 0.9, hood: [1.45, 0.6], man: [0.04, 0, 1.02], eye: [0.355, 1.03, -0.3], com: 0.4, front: 0.52, spring: [2.6, 2.7], damp: 0.66, roll: [16000, 12000], brake: 3000, bias: 0.59,
    drag: 0.46, aero: 1.0, travel: [0.035, 0.12], colors: ['#17803a', '#c9ccd1', '#d6651a', '#1d3f9c', '#7c1420', '#101114']
  },
  golf2: { // Umbau: 2,0-l-16V mit Turbolader und Allrad aus dem Rallye G60 statt 129 PS, Breitbau (1,87 m), Splitter, Diffusor, großer Flügel, Käfig
    cls: 'tuning', name: 'VW Golf 2 Wide Body', year: 1991, engine: 't4', drive: 'All-wheel drive', power: 330, mass: 1160,
    torque: 415, rpm: [950, 7800], curve: [[0, 0.42], [0.28, 0.68], [0.48, 1], [0.76, 0.98], [1, 0.8]], inertia: 0.15,
    gears: [3.4, 2.05, 1.45, 1.1, 0.88], final: 3.75, shift: 0.14, up: 7550, down: 4500, split: [0.55, 0.45], lsd: 1.25,
    grip: 1.13, stab: 0.85, hood: [1.35, 0.6], man: [0.08, 0.03, 0.98], eye: [0.32, 1.09, -0.13], com: 0.4, front: 0.58, spring: [2.6, 2.6], damp: 0.66, roll: [10000, 11500], brake: 2350, bias: 0.63,
    drag: 0.44, aero: 0.6, travel: [0.03, 0.12], colors: ['#e9e9e4', '#c0141a', '#111215', '#1b5fae', '#e6b400', '#2f7a46']
  },
  golf3: { // Umbau: 2,8-l-VR6 mit Turbolader statt 174 PS, Sperre, Breitbau (1,93 m), Splitter, Diffusor, Käfig; 1210 kg
    cls: 'tuning', name: 'VW Golf 3 VR6 Wide Body', year: 1995, engine: 'i6t', drive: 'Front-wheel drive', power: 332, mass: 1210,
    torque: 425, rpm: [900, 7400], curve: [[0, 0.46], [0.28, 0.74], [0.46, 1], [0.74, 0.98], [1, 0.8]], inertia: 0.17,
    gears: [3.35, 2.05, 1.45, 1.1, 0.88], final: 3.6, shift: 0.14, up: 7150, down: 4300, split: [1, 0], lsd: 1.4,
    grip: 1.18, stab: 0.85, hood: [1.35, 0.6], man: [0.08, 0.02, 0.98], eye: [0.33, 1.08, -0.12], com: 0.4, front: 0.61, spring: [2.7, 2.6], damp: 0.66, roll: [9500, 12500], brake: 2400, bias: 0.64,
    drag: 0.42, aero: 0.6, travel: [0.03, 0.12], colors: ['#6a1fa0', '#d9b400', '#c0141a', '#15171b', '#e9e9e4', '#1b6f8c']
  },
  w201: { // Umbau: 2,5-l-16V mit Turbolader statt 185 PS, Breitbau (1,95 m), Käfig, DTM-Fahrwerk und Flügel; 1230 kg
    cls: 'tuning', name: 'Mercedes 190E Wide Body', year: 1986, engine: 't4', drive: 'Rear-wheel drive', power: 342, mass: 1230,
    torque: 412, rpm: [900, 7800], curve: [[0, 0.44], [0.28, 0.7], [0.48, 1], [0.76, 0.98], [1, 0.8]], inertia: 0.16,
    gears: [3.6, 2.2, 1.55, 1.18, 0.94], final: 3.46, shift: 0.13, up: 7550, down: 4500, split: [0, 1], lsd: 1.4,
    grip: 1.17, stab: 0.85, hood: [1.3, 0.62], man: [0.08, 0.02, 0.97], eye: [0.333, 1.055, -0.18], com: 0.4, front: 0.52, spring: [2.6, 2.7], damp: 0.67, roll: [14500, 10500], brake: 2450, bias: 0.59,
    drag: 0.46, aero: 0.9, travel: [0.03, 0.12], colors: ['#8b9096', '#15171b', '#b3141a', '#1c3f86', '#e6e6e2', '#1f5a45']
  },
  te500: { // Umbau: V8 auf 6,0 l mit Kompressor statt 326 PS, Breitbau (2,0 m), Fahrwerk tief und straff, Splitter und Diffusor; 1580 kg
    cls: 'tuning', name: 'Mercedes 500 TE Wide Body', year: 1989, engine: 'v8m', drive: 'Rear-wheel drive', power: 452, mass: 1580,
    torque: 640, rpm: [750, 6600], curve: [[0, 0.6], [0.25, 0.84], [0.5, 1], [0.78, 0.96], [1, 0.78]], inertia: 0.22,
    gears: [3.4, 2.15, 1.5, 1.14, 0.9], final: 3.05, shift: 0.15, up: 6350, down: 3600, split: [0, 1], lsd: 1.4,
    grip: 1.18, stab: 0.85, hood: [1.3028, 0.62], man: [0.03, 0, 0.98], eye: [0.357, 1.13, -0.0965], com: 0.41, front: 0.53, spring: [2.6, 2.7], damp: 0.67, roll: [17000, 12500], brake: 3000, bias: 0.59,
    drag: 0.5, aero: 0.85, travel: [0.03, 0.12], colors: ['#141a2c', '#0e0f11', '#8b9096', '#6d1420', '#e6e6e2', '#25463a']
  },
  rs2: { // Umbau: 2,2-l-Fünfzylinder mit größerem Lader statt 315 PS, Breitbau (1,95 m), Fahrwerk tief und straff, Splitter und Diffusor; 1440 kg
    cls: 'tuning', name: 'Audi RS2 Avant Wide Body', year: 1995, engine: 't4', drive: 'All-wheel drive', power: 395, mass: 1440,
    torque: 510, rpm: [900, 7600], curve: [[0, 0.42], [0.28, 0.68], [0.48, 1], [0.76, 0.98], [1, 0.8]], inertia: 0.17,
    gears: [3.5, 2.15, 1.52, 1.16, 0.93], final: 3.3, shift: 0.14, up: 7350, down: 4300, split: [0.4, 0.6], lsd: 1.4,
    grip: 1.13, stab: 0.85, hood: [1.3, 0.62], man: [0.06, 0, 0.98], eye: [0.305, 1.11, -0.13], com: 0.4, front: 0.55, spring: [2.6, 2.7], damp: 0.67, roll: [16000, 12000], brake: 2800, bias: 0.6,
    drag: 0.49, aero: 0.85, travel: [0.03, 0.12], colors: ['#1748c8', '#0f1012', '#8b9096', '#b3141a', '#f0c419', '#1f5a45']
  },
  passat: { // Umbau: 2,7-l-V6 mit zwei Ladern (Technik vom Schwestermodell) statt 193 PS, Allrad, geschraubter Breitbau (2,0 m), Fahrwerk sehr tief, 19 Zoll; 1500 kg
    cls: 'tuning', name: 'VW Passat Variant Wide Body', year: 2001, engine: 'v6t', drive: 'All-wheel drive', power: 395, mass: 1500,
    torque: 495, rpm: [850, 7200], curve: [[0, 0.46], [0.26, 0.76], [0.44, 1], [0.76, 0.98], [1, 0.8]], inertia: 0.18,
    gears: [3.5, 2.14, 1.5, 1.14, 0.91], final: 3.35, shift: 0.14, up: 6950, down: 4000, split: [0.4, 0.6], lsd: 1.4,
    grip: 1.205, stab: 0.85, hood: [1.3, 0.62], man: [0, -0.01, 0.98], lady: [0, 0.02, 1.04], eye: [0.4, 1.12, -0.13], com: 0.4, front: 0.55, spring: [2.7, 2.7], damp: 0.67, roll: [16500, 12500], brake: 2900, bias: 0.6,
    drag: 0.48, aero: 0.85, travel: [0.03, 0.12], colors: ['#0b4f57', '#e6e6e2', '#15171b', '#8a1420', '#b9bdc1', '#c9a227']
  },
  f126: { // Umbau: 1,0-l-Vierventiler mit Turbolader im Heck statt 24 PS, Sperre, Breitbau (1,77 m), 13-Zoll-Räder
    cls: 'small', name: 'Fiat 126 Turbo Wide Body', year: 1983, engine: 't4', drive: 'Rear-wheel drive', power: 125, mass: 690,
    torque: 150, rpm: [1100, 8600], curve: [[0, 0.42], [0.3, 0.72], [0.52, 1], [0.8, 0.98], [1, 0.84]], inertia: 0.1,
    gears: [3.2, 2.05, 1.46, 1.12, 0.9], final: 4.0, shift: 0.13, up: 8300, down: 5200, split: [0, 1], lsd: 1.35,
    grip: 1.07, stab: 1, mid: true, hood: [1.12, 0.42], man: [-0.02, 0, 0.98], lady: [-0.01, 0.03, 1.04], eye: [0.2815, 1.048, -0.23], com: 0.36, front: 0.44, spring: [2.4, 2.5], damp: 0.66, roll: [8500, 7000], brake: 1500, bias: 0.58,
    drag: 0.44, aero: 0.5, travel: [0.03, 0.11], colors: ['#f06a0c', '#e9e8e2', '#c4121a', '#f2c400', '#1d63b8', '#1c7a4a']
  },
  mini: { // Umbau: 1,4-l-Vierventiler hochdrehend statt 76 PS, Sperre, Breitbau (1,77 m), 13-Zoll-Räder
    cls: 'small', name: 'Mini Cooper Wide Body', year: 1965, engine: 'i4', drive: 'Front-wheel drive', power: 128, mass: 700,
    torque: 146, rpm: [1100, 9000], curve: [[0, 0.5], [0.3, 0.74], [0.55, 0.94], [0.78, 1], [1, 0.9]], inertia: 0.09,
    gears: [3.0, 2.0, 1.48, 1.16, 0.94], final: 4.2, shift: 0.13, up: 8700, down: 5500, split: [1, 0], lsd: 1.4,
    grip: 1.07, stab: 1, hood: [1.05, 0.5], man: [0.01, 0, 1], lady: [0, 0.02, 1.04], eye: [0.254, 1.02, -0.17], com: 0.36, front: 0.6, spring: [2.6, 2.4], damp: 0.66, roll: [7500, 9000], brake: 1500, bias: 0.62,
    drag: 0.45, aero: 0.5, travel: [0.03, 0.11], colors: ['#0f5132', '#b3131b', '#1f4fa8', '#e2b714', '#e06a12', '#5d6670']
  },
  ibiza: { // Umbau: 1,8-l-Turbo mit großem Ladeluftkühler, Sperre, Breitbau (1,91 m), 15-Zoll-Räder
    cls: 'small', name: 'Seat Ibiza Cupra Wide Body', year: 1999, engine: 't4', drive: 'Front-wheel drive', power: 185, mass: 1010,
    torque: 235, rpm: [900, 7400], curve: [[0, 0.42], [0.28, 0.8], [0.48, 1], [0.78, 0.97], [1, 0.8]], inertia: 0.13,
    gears: [3.1, 2.05, 1.5, 1.17, 0.94], final: 3.9, shift: 0.14, up: 7100, down: 4300, split: [1, 0], lsd: 1.4,
    grip: 1.07, stab: 1, hood: [1.3, 0.6], man: [-0.02, 0.01, 1], eye: [0.329, 1.11, -0.22], com: 0.4, front: 0.61, spring: [2.5, 2.4], damp: 0.66, roll: [8500, 11000], brake: 2450, bias: 0.63,
    drag: 0.55, aero: 0.65, travel: [0.03, 0.12], colors: ['#f2c200', '#c4121a', '#e9e8e2', '#1b57b8', '#16181b', '#2f9a4c']
  },
  trabant: { // Umbau: Zweitakter aufgebohrt mit Birne und Rennvergaser statt 26 PS, Vorderradantrieb mit Sperre, angeschraubte Backen (1,65 m); oben Koffer und Reserverad
    cls: 'small', tyre: 'road', name: 'Trabant 601 Wide Body', year: 1974, engine: 'i4', drive: 'Front-wheel drive', power: 138, mass: 680,
    torque: 136, rpm: [1300, 9000], curve: [[0, 0.42], [0.3, 0.66], [0.55, 0.92], [0.74, 1], [1, 0.84]], inertia: 0.09,
    gears: [3.1, 2.1, 1.55, 1.22, 0.99], final: 4.3, shift: 0.12, up: 8700, down: 5600, split: [1, 0], lsd: 1.3,
    grip: 1.1, stab: 1, hood: [0.98, 0.4], man: [-0.02, 0, 1], eye: [0.298, 1.05, -0.27], com: 0.38, front: 0.58, spring: [2.5, 2.4], damp: 0.66, roll: [6800, 9000], brake: 1500, bias: 0.62,
    drag: 0.46, aero: 0.45, travel: [0.03, 0.11], colors: ['#86b9dc', '#a9c7a0', '#e8dcb8', '#c7571f', '#5d6f8c', '#b3141a']
  },
  f500: { // Umbau: 1,0-l-Motorrad-Vierzylinder im Heck statt 18 PS, Sperre, vernietete Backen (1,66 m), 13-Zoll-Räder
    cls: 'small', name: 'Fiat 500 Wide Body', year: 1970, engine: 'i4', drive: 'Rear-wheel drive', power: 130, mass: 640,
    torque: 121, rpm: [1200, 10200], curve: [[0, 0.5], [0.3, 0.78], [0.58, 0.95], [0.75, 1], [1, 0.86]], inertia: 0.09,
    gears: [3.1, 2.1, 1.55, 1.22, 0.99], final: 4.75, shift: 0.12, up: 9900, down: 6300, split: [0, 1], lsd: 1.35,
    grip: 1.082, stab: 1, mid: true, hood: [1.02, 0.4], man: [-0.02, 0, 1], eye: [0.2755, 1.02, -0.25], com: 0.36, front: 0.44, spring: [2.4, 2.5], damp: 0.66, roll: [8000, 6600], brake: 1450, bias: 0.58,
    drag: 0.42, aero: 0.45, travel: [0.03, 0.11], colors: ['#efe9da', '#5d6166', '#8fc3cf', '#c4121a', '#f0c23a', '#2f6b46']
  },
  corsa: { // Umbau: 2,0-l-Sechzehnventiler statt 1,6-l-GSi, Sperre, Breitbau (1,84 m), 15-Zoll-Räder
    cls: 'small', name: 'Opel Corsa A GSi Wide Body', year: 1990, engine: 'i4', drive: 'Front-wheel drive', power: 155, mass: 850,
    torque: 200, rpm: [950, 7800], curve: [[0, 0.5], [0.3, 0.78], [0.55, 0.97], [0.76, 1], [1, 0.86]], inertia: 0.12,
    gears: [3.05, 2.02, 1.48, 1.16, 0.94], final: 3.95, shift: 0.14, up: 7500, down: 4700, split: [1, 0], lsd: 1.4,
    grip: 1.064, stab: 1, hood: [1.18, 0.56], man: [-0.05, 0, 0.98], lady: [-0.04, 0.02, 1.04], eye: [0.321, 1.05, -0.22], com: 0.38, front: 0.61, spring: [2.5, 2.4], damp: 0.66, roll: [8000, 10000], brake: 2000, bias: 0.63,
    drag: 0.5, aero: 0.6, travel: [0.03, 0.11], colors: ['#0b8c94', '#eceae4', '#c4121a', '#f0c400', '#5a2a8c', '#16181b']
  },
  p205: { // Umbau: 1,9-l-Turbo, Sperre, Breitbau (1,93 m), 16-Zoll-Räder
    cls: 'small', name: 'Peugeot 205 GTI Rally Wide Body', year: 1989, engine: 't4', drive: 'Front-wheel drive', power: 178, mass: 940,
    torque: 232, rpm: [900, 7300], curve: [[0, 0.42], [0.28, 0.8], [0.48, 1], [0.78, 0.97], [1, 0.8]], inertia: 0.13,
    gears: [3.1, 2.05, 1.5, 1.17, 0.94], final: 3.9, shift: 0.14, up: 7000, down: 4300, split: [1, 0], lsd: 1.4,
    grip: 1.065, stab: 1, hood: [1.2, 0.5], man: [0, 0.03, 1], eye: [0.299, 1.03, -0.21], com: 0.39, front: 0.61, spring: [2.5, 2.4], damp: 0.66, roll: [8000, 10500], brake: 2250, bias: 0.63,
    drag: 0.56, aero: 0.7, travel: [0.03, 0.12], colors: ['#eae8e1', '#2b2e35', '#1f4fa0', '#c4121a', '#f0c400', '#3b6b4a']
  },
  naftal: {
    cls: 'truck', name: 'Mercedes-Benz Actros "Naftal"', year: 2008, engine: 'd6', drive: 'Rear-wheel drive', power: 1180, mass: 7100,
    torque: 5900, rpm: [600, 2500], curve: [[0, 0.5], [0.22, 0.9], [0.4, 1], [0.6, 0.84], [0.8, 0.66], [1, 0.4]], inertia: 4,
    gears: [4.3, 3.05, 2.2, 1.66, 1.27, 1.0], final: 2.7, shift: 0.2, up: 2270, down: 1280, split: [0, 1], lsd: 1.35,
    grip: 0.98, stab: 1, man: [0.07, -0.008, 0.96], eye: [0.643, 2.648, 1.88], look: 0.08, com: 0.88, front: 0.56, spring: [2, 2.1], damp: 0.7, roll: [5000, 4500], brake: 12000, bias: 0.6,
    drag: 4.6, aero: 0.8, travel: [0.05, 0.15], vmax: 44.4, wheel: 110, clutch: 300, hand: 20000, yaw: 3, dual: 0.17, upright: 1.1, hull: [[-2.55, 3.1, 0.5, 1.15], [0.95, 3.0, 1.0, 3.45, 0.86]], colors: ['#ffffff', '#f2c500', '#1f58c8', '#c8102e', '#1d7a46', '#26282c']
  },
  ct680: {
    cls: 'truck', name: 'Caterpillar CT680', year: 2013, engine: 'd6', drive: '6x4, tandem rear axle', power: 1250, mass: 8600,
    torque: 6900, rpm: [600, 2400], curve: [[0, 0.5], [0.22, 0.9], [0.4, 1], [0.6, 0.84], [0.8, 0.66], [1, 0.4]], inertia: 4.4,
    gears: [4.6, 3.2, 2.28, 1.7, 1.28, 1.0], final: 2.72, shift: 0.2, up: 2180, down: 1220, split: [0, 1], lsd: 1.35,
    grip: 0.99, stab: 1, man: [-0.1, -0.01, 0.98], eye: [0.479, 2.6, 1.1], look: 0.07, com: 0.92, front: 0.46, spring: [2, 2.2], damp: 0.7, roll: [14000, 12000], brake: 13500, bias: 0.52,
    drag: 4.8, aero: 0.8, travel: [0.05, 0.15], vmax: 44.4, wheel: 130, clutch: 340, hand: 26000, yaw: 4, dual: 0.17, upright: 1.1, hull: [[-4.5, 3.8, 0.5, 1.4], [0.7, 2.3, 1.2, 2.95, 0.82]], colors: ['#f2b705', '#ffffff', '#c8102e', '#1f58c8', '#26282c', '#2c7a4b']
  },
  ural: {
    cls: 'truck', tyre: 'offroad', tyre: 'offroad', matt: 1, name: 'Ural-4320', year: 1986, engine: 'd6', drive: '6x6, all axles driven', power: 1150, mass: 8000,
    torque: 6300, rpm: [600, 2400], curve: [[0, 0.5], [0.22, 0.9], [0.4, 1], [0.6, 0.84], [0.8, 0.66], [1, 0.4]], inertia: 4.4,
    gears: [4.6, 3.2, 2.28, 1.7, 1.28, 1.0], final: 2.9, shift: 0.2, up: 2180, down: 1220, split: [0.35, 0.65], lsd: 1.35,
    grip: 1.0, stab: 1, man: [0, 0, 0.98], eye: [0.4385, 2.162, 0.94], com: 0.865, front: 0.45, spring: [1.4, 1.45], damp: 0.6, roll: [3000, 2500], brake: 15000, bias: 0.52,
    drag: 5, aero: 0.6, sag: [0.096, 0.087], room: [0.2, 0.07], travel: [0.05, 0.27], vmax: 44.4, wheel: 130, clutch: 340, hand: 26000, yaw: 3.6, upright: 1.1, hull: [[-3.901, 3.431, 0.564, 1.316], [-3.854, 0, 1.222, 2.538, 0.95], [0.611, 1.88, 1.128, 2.397, 0.8]], colors: ['#66704f', '#c2a878', '#e9e7df', '#3e5f8a', '#a8321f', '#2a2c2e']
  },
  xf95: { // Sattelzugmaschine mit Super-Space-Cab; 12,6-l-DAF auf Renn-Truck-Leistung gebracht (Serie 530 PS)
    cls: 'truck', name: 'DAF XF 95 (race-tuned)', year: 2004, engine: 'd6', drive: '6x4, tandem rear axle', power: 1220, mass: 8000,
    torque: 6400, rpm: [600, 2400], curve: [[0, 0.5], [0.22, 0.9], [0.4, 1], [0.6, 0.84], [0.8, 0.66], [1, 0.4]], inertia: 4.3,
    gears: [4.6, 3.2, 2.28, 1.7, 1.28, 1.0], final: 2.72, shift: 0.2, up: 2180, down: 1220, split: [0, 1], lsd: 1.35,
    grip: 0.985, stab: 1, man: [0, 0, 0.98], eye: [0.802, 2.65, 2.59], look: 0.12, com: 0.9, front: 0.5, spring: [1.7, 1.8], damp: 0.7, roll: [5000, 4500], brake: 13000, bias: 0.55,
    drag: 4.7, aero: 0.8, travel: [0.05, 0.15], vmax: 44.4, wheel: 130, clutch: 340, hand: 24000, yaw: 3.6, dual: 0.17, upright: 1.1, hull: [[-3.8, 3.65, 0.5, 1.35, 0.84], [1.42, 3.6, 1.2, 3.5, 0.8]], colors: ['#a3201c', '#ffffff', '#1f58c8', '#f2b705', '#1d6b45', '#26282c']
  },
  scania: { // Sattelzugmaschine 4x2 mit Topline-Haus; 12,7-l-Sechszylinder auf Renn-Truck-Leistung gebracht (Serie 440 PS, 2300 Nm), 7,3 t leer, Zwölfgang auf sechs Stufen
    cls: 'truck', name: 'Scania R 440 Topline (race-tuned)', year: 2010, engine: 'd6', drive: 'Rear-wheel drive', power: 1215, mass: 7300,
    torque: 6150, rpm: [600, 2450], curve: [[0, 0.5], [0.22, 0.9], [0.4, 1], [0.6, 0.84], [0.8, 0.66], [1, 0.4]], inertia: 4,
    gears: [4.4, 3.1, 2.24, 1.68, 1.28, 1.0], final: 2.7, shift: 0.2, up: 2220, down: 1250, split: [0, 1], lsd: 1.35,
    grip: 1.0, stab: 1, man: [0.12, -0.06, 0.98], eye: [0.5885, 2.64, 2.1], com: 0.86, front: 0.56, spring: [1.65, 1.75], damp: 0.7, roll: [4000, 3500], brake: 12200, bias: 0.6,
    drag: 4.7, aero: 0.8, travel: [0.05, 0.15], vmax: 44.4, wheel: 110, clutch: 310, hand: 21000, yaw: 3, dual: 0.17, upright: 1.1, hull: [[-2.74, 3.3, 0.5, 1.2, 0.84], [0.67, 3.15, 1.2, 3.6, 0.8]], colors: ['#b3161b', '#ffffff', '#12387a', '#f0a20c', '#14594a', '#1d1f23']
  },
  vnl: { // Sattelzugmaschine 6x4 mit langem Schlafhaus; 12,8-l-Sechszylinder auf Renn-Truck-Leistung gebracht (Serie 455–500 PS), 8,4 t leer, Zwölfgang auf sechs Stufen
    cls: 'truck', name: 'Volvo VNL 860 (race-tuned)', year: 2024, engine: 'd6', drive: '6x4, tandem rear axle', power: 1290, mass: 8400,
    torque: 7000, rpm: [600, 2400], curve: [[0, 0.5], [0.22, 0.9], [0.4, 1], [0.6, 0.84], [0.8, 0.66], [1, 0.4]], inertia: 4.4,
    gears: [4.6, 3.2, 2.28, 1.7, 1.28, 1.0], final: 2.72, shift: 0.2, up: 2180, down: 1220, split: [0, 1], lsd: 1.35,
    grip: 0.98, stab: 1, man: [0, 0, 0.98], eye: [0.6235, 2.47, 1.6], look: 0.1, com: 0.9, front: 0.48, spring: [1.5, 1.6], damp: 0.7, roll: [6000, 4500], brake: 13500, bias: 0.54,
    drag: 4.6, aero: 0.8, travel: [0.05, 0.15], vmax: 44.4, wheel: 130, clutch: 340, hand: 26000, yaw: 4, dual: 0.17, upright: 1.1, hull: [[-4.4, 4.15, 0.5, 1.25, 0.86], [-1.1, 2.7, 1.2, 3.7, 0.8]], colors: ['#12508f', '#ffffff', '#a3151c', '#1d1f23', '#c9781a', '#0f5a4a']
  },
  zima: { // PUBG Zima = Lada Niva; race-tuned: 1,7-l mit Doppelvergaser und Nockenwelle, 205 statt 80 PS, grobe Stollenreifen, 40 mm tiefer gefedert
    cls: 'pubg', tyre: 'offroad', wear: 0.8, matt: 1, name: 'PUBG Zima', year: 1977, engine: 'i4', drive: 'All-wheel drive', power: 205, mass: 1180,
    torque: 232, rpm: [900, 7000], curve: [[0, 0.55], [0.35, 0.86], [0.6, 1], [0.82, 0.96], [1, 0.8]], inertia: 0.17,
    gears: [3.67, 2.1, 1.45, 1.1, 0.9], final: 4.1, shift: 0.18, up: 6750, down: 4000, split: [0.5, 0.5], lsd: 1.3,
    grip: 1.135, stab: 0.9, hood: [1.2, 0.6], man: [-0.04, 0.05, 0.98], eye: [0.396, 1.3, -0.2], com: 0.5, front: 0.54, spring: [1.5, 1.55], damp: 0.52, roll: [4000, 3200], brake: 2100, bias: 0.6,
    drag: 0.55, aero: 0.3, sag: [0.088, 0.081], room: [0.08, 0.06], travel: [0.04, 0.25], colors: ['#50240f', '#b9b7ad', '#34492f', '#9c6c1c', '#274c69', '#26282b']
  },
  mirado: { // PUBG Mirado = AMC Javelin AMX 401 von 1971; 335 PS nach alter SAE-Bruttonorm sind rund 275 PS netto; race-tuned: Vierkolbenbremsen, breitere Reifen, 3,54er Achse
    cls: 'pubg', wear: 0.7, rust: 0.18, oxid: 1, name: 'PUBG Mirado', year: 1971, engine: 'v8m', drive: 'Rear-wheel drive', power: 275, mass: 1520,
    torque: 500, rpm: [750, 5700], curve: [[0, 0.72], [0.3, 0.95], [0.52, 1], [0.8, 0.88], [1, 0.68]], inertia: 0.26,
    gears: [2.23, 1.77, 1.35, 1.0], final: 3.54, shift: 0.22, up: 5450, down: 3200, split: [0, 1], lsd: 1.4,
    grip: 1.035, stab: 0.8, hood: [1.65, 0.6], man: [0.02, 0, 0.95], eye: [0.37, 1.12, -0.17], com: 0.42, front: 0.55, spring: [1.8, 1.9], damp: 0.6, roll: [12500, 7000], brake: 2250, bias: 0.6,
    drag: 0.5, aero: 0.25, travel: [0.05, 0.16], colors: ['#6e4a2b', '#9c2a1c', '#23486f', '#d9a21b', '#d9d5c8', '#1b1c1f']
  },
  pbuggy: { // PUBG Buggy, race-tuned: Rohrrahmen mit 2,0-l-Vierzylinder im Heck (Sandrail der Achtziger, rund 120 PS), hier 175 PS mit Einzeldrosseln; grobe Matschreifen, kaum Gewicht, viel Luftwiderstand
    cls: 'pubg', tyre: 'mud', wear: 0.6, patina: true, name: 'PUBG Buggy', year: 1985, engine: 'i4', drive: 'Rear-wheel drive', power: 175, mass: 850,
    torque: 215, rpm: [950, 7000], curve: [[0, 0.52], [0.35, 0.84], [0.62, 1], [0.84, 0.95], [1, 0.8]], inertia: 0.14,
    gears: [3.4, 2.1, 1.5, 1.14, 0.9], final: 4.3, shift: 0.17, up: 6750, down: 4100, split: [0, 1], lsd: 1.35,
    grip: 1.09, stab: 0.8, hood: [1.188, 0.528], man: [0.01, 0.03, 0.98], eye: [0, 1.03, -0.3], airy: 1, com: 0.37, front: 0.44, spring: [1.35, 1.4], damp: 0.52, roll: [3200, 2400], brake: 1500, bias: 0.57,
    drag: 0.62, aero: 0.15, travel: [0.04, 0.30], colors: ['#e0a012', '#b9b3a2', '#8a4a22', '#4f6b3a', '#2f5f8f', '#8f231c']
  },
  rony: { // PUBG Rony = Toyota Hilux/Pickup der 80er; race-tuned: 2,4-l mit Turbolader, 215 statt 105 PS, breite Straßenreifen
    cls: 'pubg', tyre: 'offroad', wear: 0.85, name: 'PUBG Rony', year: 1985, engine: 't4', drive: 'All-wheel drive', power: 215, mass: 1330,
    torque: 285, rpm: [900, 6200], curve: [[0, 0.5], [0.3, 0.8], [0.5, 1], [0.8, 0.95], [1, 0.78]], inertia: 0.18,
    gears: [3.95, 2.2, 1.45, 1.05, 0.85], final: 3.7, shift: 0.18, up: 5950, down: 3500, split: [0.45, 0.55], lsd: 1.3,
    grip: 1.13, stab: 0.95, hood: [1.35, 0.7], man: [0.02, 0.01, 0.98], eye: [0.355, 1.36, 0], com: 0.52, front: 0.55, spring: [1.5, 1.55], damp: 0.52, roll: [4500, 3700], brake: 2300, bias: 0.6,
    drag: 0.6, aero: 0.3, sag: [0.095, 0.088], room: [0.1, 0.13], travel: [0.04, 0.26], colors: ['#0e2c5e', '#cbc8be', '#8a2a20', '#b08c2c', '#2f5a42', '#26282b']
  },
  dacia: { // PUBG Dacia = Dacia 1310; race-tuned: 1,4-l mit Doppelvergaser und scharfer Nockenwelle, 160 statt 54 PS, 940 → 900 kg, breitere Reifen, Sportbremsen
    cls: 'pubg', wear: 0.9, name: 'PUBG Dacia', year: 1983, engine: 'i4', drive: 'Front-wheel drive', power: 160, mass: 900,
    torque: 188, rpm: [900, 7200], curve: [[0, 0.52], [0.35, 0.84], [0.62, 1], [0.84, 0.95], [1, 0.82]], inertia: 0.13,
    gears: [3.4, 2.1, 1.5, 1.14, 0.92], final: 4.0, shift: 0.18, up: 6950, down: 4200, split: [1, 0], lsd: 1.3,
    grip: 1.14, stab: 0.8, hood: [1.42, 0.6], man: [0, 0.1, 0.96], eye: [0.295, 1.13, -0.15], com: 0.44, front: 0.57, spring: [1.9, 2.0], damp: 0.62, roll: [8000, 7000], brake: 1500, bias: 0.62,
    drag: 0.46, aero: 0.3, travel: [0.05, 0.16], skin: 'rally', colors: ['#dfe3e6', '#a87c34', '#5f7a86', '#6f2b24', '#4d5a41', '#a8562c']
  },
  foodtrk: { // PUBG Food Truck = Chevrolet P30 Step Van von 1992, race-tuned: Small Block mit 5,7 l mit Kompressor auf 430 statt 190 PS, tiefer gefedert, breite Reifen auf Stahlrädern
    cls: 'pubg', wear: 0.7, body: 'bus', name: 'PUBG Food Truck', year: 1992, engine: 'v8m', drive: 'Rear-wheel drive', power: 430, mass: 2600,
    torque: 710, rpm: [700, 5400], curve: [[0, 0.72], [0.3, 0.96], [0.5, 1], [0.8, 0.9], [1, 0.72]], inertia: 0.32,
    gears: [3.06, 1.85, 1.3, 1.0, 0.78], final: 4.1, shift: 0.24, up: 5000, down: 2900, split: [0, 1], lsd: 1.3,
    grip: 1.25, stab: 0.9, hood: [2.0, 0.9], man: [0.08, 0.01, 0.98], eye: [0.5515, 1.98, 0.76], com: 0.62, front: 0.5, spring: [1.7, 1.8], damp: 0.62, roll: [5000, 5000], brake: 4300, bias: 0.6,
    drag: 1.3, aero: 0.2, travel: [0.05, 0.16], yaw: 1.9, upright: 1, hull: [[-3.55, 3.0, 0.38, 1.25], [-3.55, 1.7, 1.2, 2.5, 0.95]], colors: ['#dcd8cd', '#d9b45c', '#cf8495', '#86a9bf', '#5d4a63', '#a63a2c']
  },
  couperb: { // PUBG Coupe RB = Volvo 1800 E von 1972, race-tuned: 2,0-l-Vierzylinder B20 mit Doppelvergasern und scharfer Nockenwelle, 205 statt 124 PS, breitere Reifen, Sperrdifferenzial
    cls: 'pubg', wear: 0.55, name: 'PUBG Coupe RB', year: 1972, engine: 'i4', drive: 'Rear-wheel drive', power: 205, mass: 1110,
    torque: 235, rpm: [850, 7000], curve: [[0, 0.55], [0.35, 0.86], [0.6, 1], [0.82, 0.96], [1, 0.8]], inertia: 0.16,
    gears: [3.13, 1.99, 1.36, 1.0, 0.8], final: 4.1, shift: 0.19, up: 6750, down: 4000, split: [0, 1], lsd: 1.35,
    grip: 1.11, stab: 0.8, hood: [1.5, 0.6], man: [-0.02, 0, 0.92], eye: [0.3175, 1.1, -0.25], com: 0.42, front: 0.53, spring: [1.9, 2.0], damp: 0.62, roll: [9500, 6000], brake: 1700, bias: 0.6,
    drag: 0.48, aero: 0.25, travel: [0.05, 0.16], colors: ['#d97a12', '#e3dccb', '#1f4e79', '#8f1f1d', '#c9a227', '#2e4a3a']
  },
  blanc: { // PUBG Blanc, race-tuned: elektrisches SUV-Coupé mit je einem Motor pro Achse (Vorbild im Spiel frei erfunden, Maße eines X6), 330 PS und 2,2 t; ein Gang, tiefer Akku
    cls: 'pubg', wear: 0.25, name: 'PUBG Blanc', year: 2023, engine: 'ev', drive: 'All-wheel drive', power: 330, mass: 2200,
    torque: 640, rpm: [200, 16000], curve: [[0, 1], [0.22, 1], [0.3, 0.75], [0.4, 0.56], [0.55, 0.4], [0.75, 0.29], [1, 0.2]], inertia: 0.09,
    gears: [1], final: 11.5, shift: 0.1, up: 15600, down: 100, split: [0.42, 0.58], lsd: 1.3,
    grip: 1.05, stab: 1, hood: [1.9, 0.6], man: [0, 0, 0.96], eye: [0.3915, 1.41, -0.16], com: 0.5, front: 0.49, spring: [1.65, 1.7], damp: 0.62, roll: [14000, 11000], brake: 3700, bias: 0.6,
    drag: 0.55, aero: 0.3, travel: [0.05, 0.20], vmax: 58, colors: ['#c4baac', '#1c1e22', '#2f5f8f', '#8a1f1c', '#5f6b52', '#a7adb3']
  },
  pubgpick: { // PUBG Pickup Truck = Chevrolet K5 Blazer der 70er; race-tuned: 5,7-l-V8 mit 330 statt 170 PS, 14 cm höher gelegt auf 37-Zoll-Stollenreifen
    cls: 'pubg', tyre: 'offroad', wear: 0.8, name: 'PUBG Pickup Truck', year: 1979, engine: 'v8m', drive: 'All-wheel drive', power: 330, mass: 1980,
    torque: 540, rpm: [700, 5400], curve: [[0, 0.7], [0.3, 0.95], [0.55, 1], [0.8, 0.93], [1, 0.76]], inertia: 0.28,
    gears: [3.1, 1.95, 1.4, 1.05, 0.82], final: 3.5, shift: 0.2, up: 5150, down: 2900, split: [0.45, 0.55], lsd: 1.3,
    grip: 1.13, stab: 0.95, hood: [1.5, 0.85], man: [0.03, 0.09, 0.98], eye: [0.468, 1.702, -0.35], com: 0.55, front: 0.55, spring: [1.45, 1.5], damp: 0.52, roll: [5000, 4200], brake: 3300, bias: 0.6,
    drag: 0.75, aero: 0.35, sag: [0.094, 0.086], room: [0.18, 0.13], travel: [0.04, 0.28], colors: ['#1f4b45', '#8a4a22', '#6a1b19', '#263e66', '#434f30', '#26282b']
  },
  uaz: { // PUBG UAZ = UAZ-469 mit festem Dach; race-tuned: 2,7-l-Vierzylinder mit Einzeldrosseln, 240 statt 75 PS, 1650 → 1420 kg, straffere Federn
    cls: 'pubg', tyre: 'offroad', wear: 0.95, rust: 0.5, matt: 1, name: 'PUBG UAZ', year: 1973, engine: 'i4', drive: 'All-wheel drive', power: 240, mass: 1420,
    torque: 300, rpm: [850, 6200], curve: [[0, 0.58], [0.32, 0.88], [0.55, 1], [0.82, 0.95], [1, 0.8]], inertia: 0.2,
    gears: [3.78, 2.35, 1.6, 1.18, 0.95], final: 4.3, shift: 0.19, up: 5950, down: 3600, split: [0.45, 0.55], lsd: 1.3,
    grip: 1.145, stab: 1, hood: [1.209, 0.85], man: [-0.04, 0.08, 0.98], eye: [0.43, 1.6, -0.1488], com: 0.42, front: 0.53, spring: [1.45, 1.5], damp: 0.52, roll: [3800, 3100], brake: 2600, bias: 0.6,
    drag: 0.68, aero: 0.3, sag: [0.084, 0.076], room: [0.13, 0.07], travel: [0.04, 0.27], skin: ['uaz', 'streif'], colors: ['#43452f', '#75633c', '#a9a593', '#5f241c', '#2c4354', '#2b2d2b']
  },
  ponyc: { // PUBG Pony Coupe = Hyundai Pony Coupe Concept von 1974 (als Karosserie der eng verwandte DeLorean), race-tuned: Vierzylinder mit Turbolader, 205 statt 82 PS, breitere Reifen
    cls: 'pubg', wear: 0.35, name: 'PUBG Pony Coupe', year: 1974, engine: 't4', drive: 'Rear-wheel drive', power: 205, mass: 1130,
    torque: 275, rpm: [900, 6600], curve: [[0, 0.5], [0.3, 0.8], [0.5, 1], [0.8, 0.95], [1, 0.8]], inertia: 0.17,
    gears: [3.4, 2.05, 1.42, 1.05, 0.83], final: 3.8, shift: 0.18, up: 6350, down: 3700, split: [0, 1], lsd: 1.35,
    grip: 1.1, stab: 0.8, hood: [1.4325, 0.5252], man: [0, 0.035, 0.98], eye: [0.3677, 0.9789, -0.3056], com: 0.382, front: 0.5, spring: [1.9, 2.0], damp: 0.62, roll: [9500, 7500], brake: 1750, bias: 0.6,
    drag: 0.42, aero: 0.3, travel: [0.05, 0.15], colors: ['#e9e8e2', '#b3281e', '#2c5a8a', '#d08a1e', '#2f4a3c', '#2a2c30']
  },
  porter: { // PUBG Porter = Fuso Canter T200 von 1975, race-tuned: 3,3-l-Diesel mit Turbolader auf 270 statt 90 PS, leere Pritsche, tiefer Schwerpunkt, Straßenreifen
    cls: 'pubg', wear: 0.6, body: 'bus', name: 'PUBG Porter', year: 1975, engine: 'd4', drive: 'Rear-wheel drive', power: 270, mass: 1650,
    torque: 540, rpm: [700, 4600], curve: [[0, 0.6], [0.3, 0.95], [0.5, 1], [0.8, 0.9], [1, 0.7]], inertia: 0.3,
    gears: [4.1, 2.5, 1.7, 1.25, 1.0], final: 3.6, shift: 0.22, up: 4300, down: 2500, split: [0, 1], lsd: 1.35,
    grip: 1.21, stab: 0.9, hood: [2.2, 0.6], man: [0.06, 0, 0.98], eye: [0.438, 1.7, 1.18], look: 0.1, com: 0.6, front: 0.52, spring: [1.9, 2], damp: 0.62, roll: [11000, 8000], brake: 2850, bias: 0.6,
    drag: 0.85, aero: 0.2, travel: [0.05, 0.16], yaw: 1.7, upright: 1, hull: [[-2.4, 2.22, 0.4, 1.1], [0.95, 2.1, 1.05, 1.92, 0.78]], colors: ['#d8d3c9', '#34557f', '#4a7b78', '#b08a35', '#8a2f27', '#505b42']
  },
  brdm: { // PUBG BRDM-2: Spähpanzer mit 5,5-l-V8 (GAZ-41); race-tuned: 850 statt 140 PS, 7000 → 6400 kg, breite Bremsen – fährt auf Augenhöhe mit den Autos der Klasse
    cls: 'pubg', tyre: 'offroad', wear: 0.9, matt: 1, name: 'PUBG BRDM-2', year: 1966, engine: 'v8m', drive: 'All-wheel drive', power: 850, mass: 6400,
    torque: 1750, rpm: [650, 4600], curve: [[0, 0.62], [0.28, 0.9], [0.5, 1], [0.8, 0.9], [1, 0.72]], inertia: 1.1,
    gears: [4.1, 2.6, 1.78, 1.3, 1.02], final: 4.0, shift: 0.22, up: 4350, down: 2500, split: [0.5, 0.5], lsd: 1.35,
    grip: 1.14, stab: 1, man: [-0.02, -0.035, 0.98], eye: [0.3, 1.835, 1.53], com: 0.78, front: 0.52, spring: [1.35, 1.4], damp: 0.55, roll: [4600, 4100], brake: 11500, bias: 0.63,
    drag: 1.5, aero: 0.8, sag: [0.1, 0.09], room: [0.15, 0.1], travel: [0.05, 0.28], clutch: 40, hand: 20000, wheel: 60, yaw: 2.4, upright: 1, hull: [[-2.55, 3.05, 0.6, 1.5], [-2.3, 2.1, 1.4, 2.05, 0.9]], colors: ['#4d553f', '#a08a5c', '#6b4a34', '#cfccbe', '#39505f', '#2c2e2d']
  },
  picobus: { // PUBG Pico Bus, race-tuned: elektrischer Kleinbus auf dem Fahrgestell des ID. Buzz, 360 PS an der Hinterachse, Begrenzer bei 185 km/h, Renndämpfer; ein Gang
    cls: 'pubg', wear: 0.2, body: 'bus', name: 'PUBG Pico Bus', year: 2024, engine: 'ev', drive: 'Rear-wheel drive', power: 360, mass: 2100,
    torque: 640, rpm: [200, 16000], curve: [[0, 1], [0.22, 1], [0.3, 0.75], [0.4, 0.56], [0.55, 0.4], [0.75, 0.29], [1, 0.2]], inertia: 0.09,
    gears: [1], final: 12.4, shift: 0.1, up: 15600, down: 100, split: [0, 1], lsd: 1.35,
    grip: 1.11, stab: 1, hood: [1.95, 0.6], man: [0, -0.02, 0.98], eye: [0.4, 1.6, 0.19], com: 0.58, front: 0.49, spring: [1.7, 1.75], damp: 0.62, roll: [12000, 9000], brake: 3500, bias: 0.62,
    drag: 0.7, aero: 0.3, travel: [0.05, 0.16], vmax: 52, yaw: 1.7, upright: 1, hull: [[-2.05, 2.05, 0.3, 1.2], [-2.0, 1.98, 1.15, 1.92, 0.86]], colors: ['#7fa8d6', '#e6e7e3', '#d9a01e', '#3d6b4f', '#b83a22', '#3a3e44']
  },
  tukshai: { // PUBG Tukshai = Auto-Rikscha mit einem Vorderrad, race-tuned: Motorrad-Vierzylinder mit 1,0 l im Heck, 95 PS statt 10 (bewusst etwas langsamer als die Klasse), tiefer Schwerpunkt; die Physik rechnet vorn mit zwei eng stehenden Rädern (extras.wheels.FL.vx)
    cls: 'pubg', wear: 0.9, name: 'PUBG Tukshai', year: 2010, engine: 'i4', drive: 'Rear-wheel drive', power: 95, mass: 520,
    torque: 100, rpm: [1200, 9500], curve: [[0, 0.5], [0.35, 0.82], [0.65, 1], [0.85, 0.96], [1, 0.84]], inertia: 0.08,
    gears: [2.9, 2.0, 1.5, 1.2, 1.0], final: 4.4, shift: 0.14, up: 9100, down: 5600, split: [0, 1], lsd: 1.3, wheel: 14,
    grip: 1.13, stab: 1, hood: [0.95, 0.4], man: [0.02, -0.02, 0.98], eye: [0, 1.47, 0.07], look: 0.1, duck: [0.13, -0.17], com: 0.24, front: 0.42, spring: [2.1, 2.2], damp: 0.7, roll: [0, 3000], brake: 900, bias: 0.5,
    drag: 0.55, aero: 0.1, travel: [0.04, 0.13], yaw: 1.9, upright: 1, hull: [[-1.35, 1.15, 0.3, 0.98], [-1.3, 0.85, 0.95, 1.72, 0.92]], colors: ['#cc741a', '#b8952c', '#3f7350', '#33587f', '#94291f', '#c9c2b0']
  },
  belair: { // Umbau: V8 mit 6,7 l statt 4,6 l, rund 420 PS, Scheibenbremsen, breite Hinterreifen, Rammbügel und Waffenhalter; ab Werk 1957 höchstens 283 PS nach alter Norm
    cls: 'nice', name: 'Chevrolet Bel Air', year: 1957, engine: 'v8m', drive: 'Rear-wheel drive', power: 420, mass: 1650,
    torque: 640, rpm: [750, 6000], curve: [[0, 0.72], [0.3, 0.94], [0.56, 1], [0.82, 0.9], [1, 0.72]], inertia: 0.29,
    gears: [2.52, 1.88, 1.46, 1.0], final: 3.4, shift: 0.22, up: 5750, down: 3400, split: [0, 1], lsd: 1.4,
    grip: 1.13, stab: 0.75, hood: [1.5, 0.6], man: [0.03, 0.072, 0.98], eye: [0.393, 1.2, -0.24], com: 0.43, front: 0.55, spring: [1.7, 1.8], damp: 0.58, roll: [12000, 6800], brake: 2450, bias: 0.6,
    drag: 0.53, aero: 0.25, travel: [0.05, 0.16], colors: ['#128a8e', '#101114', '#b01218', '#e2a40e', '#4b2a86', '#e8dfc8']
  },
  hotrod: { // Umbau: V8 mit 5,7 l und Kompressor, rund 370 PS, Rohrrahmen, Scheibenbremsen, breite Walzen hinten, Rammbügel und Waffenhalter neben dem Motor; die Serie von 1934 hatte 85 PS
    cls: 'nice', name: 'Ford Hot Rod', year: 1934, engine: 'v8m', drive: 'Rear-wheel drive', power: 370, mass: 1400,
    torque: 545, rpm: [750, 6000], curve: [[0, 0.76], [0.3, 0.96], [0.56, 1], [0.82, 0.9], [1, 0.72]], inertia: 0.29,
    gears: [2.52, 1.88, 1.46, 1.0], final: 3.4, shift: 0.21, up: 5750, down: 3400, split: [0, 1], lsd: 1.4,
    grip: 1.13, stab: 0.8, man: [-0.12, 0.08, 0.98], eye: [0.394, 1.24, -0.28], com: 0.4, front: 0.5, spring: [1.8, 1.9], damp: 0.6, roll: [11000, 6500], brake: 2150, bias: 0.58,
    drag: 0.6, aero: 0.2, travel: [0.05, 0.14], colors: ['#b3121b', '#101114', '#f0a80c', '#1d4fa3', '#5b1f86', '#e9e3d2']
  },
  chevelle: { // Umbau: V8 mit 7,4 l (LS6, ab Werk 450 PS nach alter Norm, gemessen rund 420), Scheibenbremsen, breite Hinterreifen, Rammbügel und Waffenhalter
    cls: 'nice', name: 'Chevrolet Chevelle SS 454', year: 1970, engine: 'v8m', drive: 'Rear-wheel drive', power: 430, mass: 1700,
    torque: 660, rpm: [750, 6000], curve: [[0, 0.74], [0.3, 0.95], [0.56, 1], [0.82, 0.9], [1, 0.72]], inertia: 0.3,
    gears: [2.52, 1.88, 1.46, 1.0], final: 3.31, shift: 0.22, up: 5700, down: 3400, split: [0, 1], lsd: 1.4,
    grip: 1.13, stab: 0.75, hood: [1.5, 0.6], man: [0.05, -0.005, 0.98], eye: [0.35, 1.13, -0.27], com: 0.42, front: 0.56, spring: [1.7, 1.8], damp: 0.58, roll: [12500, 7000], brake: 2550, bias: 0.6,
    drag: 0.52, aero: 0.25, travel: [0.05, 0.16], colors: ['#1d4fa3', '#101114', '#b3121b', '#e8730c', '#1f5a3a', '#e6e3d8']
  },
  elcamino: { // Umbau: V8 mit 7,4 l (ab Werk 450 PS nach alter Norm, gemessen rund 420), Scheibenbremsen, breite Hinterreifen, Rammbügel, Waffenhalter, offene Ladefläche mit Munition und Reserverad
    cls: 'nice', name: 'Chevrolet El Camino SS 454', year: 1970, engine: 'v8m', drive: 'Rear-wheel drive', power: 435, mass: 1750,
    torque: 670, rpm: [750, 6000], curve: [[0, 0.74], [0.3, 0.95], [0.56, 1], [0.82, 0.9], [1, 0.72]], inertia: 0.3,
    gears: [2.52, 1.88, 1.46, 1.0], final: 3.31, shift: 0.22, up: 5700, down: 3400, split: [0, 1], lsd: 1.4,
    grip: 1.13, stab: 0.75, hood: [1.5, 0.6], man: [0.03, 0, 0.97], eye: [0.35, 1.08, -0.25], com: 0.42, front: 0.55, spring: [1.7, 1.8], damp: 0.58, roll: [12500, 7000], brake: 2620, bias: 0.6,
    drag: 0.52, aero: 0.25, travel: [0.05, 0.16], colors: ['#d9560c', '#101114', '#14507a', '#a3141a', '#2c5a3c', '#4b2a86']
  },
  impala: { // Umbau: 409er mit zwei Vierfachvergasern, gemessen rund 425 PS, Scheibenbremsen, breite Hinterreifen, Rammschild und Waffenhalter; schwerer und weicher als der Bel Air
    cls: 'nice', name: 'Chevrolet Impala SS 409', year: 1964, engine: 'v8m', drive: 'Rear-wheel drive', power: 425, mass: 1720,
    torque: 660, rpm: [750, 6000], curve: [[0, 0.72], [0.3, 0.94], [0.56, 1], [0.82, 0.9], [1, 0.72]], inertia: 0.3,
    gears: [2.54, 1.89, 1.51, 1.0], final: 3.36, shift: 0.22, up: 5750, down: 3400, split: [0, 1], lsd: 1.4,
    grip: 1.13, stab: 0.75, hood: [1.6, 0.6], man: [-0.01, 0, 0.95], eye: [0.41, 1.07, -0.17], com: 0.42, front: 0.55, spring: [1.7, 1.8], damp: 0.58, roll: [12000, 6800], brake: 2550, bias: 0.6,
    drag: 0.51, aero: 0.25, travel: [0.05, 0.16], colors: ['#1c2f8f', '#0f1013', '#a80f16', '#d8641a', '#d9d3c0', '#2f6b4a']
  },
  eldorado: { // Umbau: 390er mit drei Doppelvergasern, gemessen rund 430 PS, Scheibenbremsen, breite Hinterreifen, Rammpflug und Waffenhalter; der schwerste und weichste der Klasse
    cls: 'nice', name: 'Cadillac Eldorado Biarritz', year: 1959, engine: 'v8m', drive: 'Rear-wheel drive', power: 445, mass: 1850,
    torque: 710, rpm: [700, 5800], curve: [[0, 0.76], [0.3, 0.96], [0.54, 1], [0.8, 0.9], [1, 0.72]], inertia: 0.32,
    gears: [2.54, 1.89, 1.51, 1.0], final: 3.3, shift: 0.24, up: 5550, down: 3200, split: [0, 1], lsd: 1.4,
    grip: 1.14, stab: 0.75, hood: [1.7, 0.6], man: [0.03, 0.04, 0.98], eye: [0.4, 1.2, -0.2], airy: 0.7, com: 0.42, front: 0.54, spring: [1.65, 1.75], damp: 0.58, roll: [12500, 7000], brake: 2750, bias: 0.6,
    drag: 0.52, aero: 0.25, travel: [0.05, 0.16], colors: ['#e58fa6', '#0f1013', '#a5101a', '#7fc4bd', '#efe9d8', '#3b4f8c']
  },
  bonneville: { // Umbau: 370er mit drei Doppelvergasern (ab Werk 330 PS nach alter Norm), auf 7,0 l aufgebohrt und mit Kompressor rund 435 PS, Scheibenbremsen, breite Hinterreifen, Rammbügel und Waffe; Reserverad im Continental-Kit hinten
    cls: 'nice', name: 'Pontiac Bonneville', year: 1958, engine: 'v8m', drive: 'Rear-wheel drive', power: 435, mass: 1780,
    torque: 680, rpm: [750, 5900], curve: [[0, 0.74], [0.3, 0.95], [0.55, 1], [0.81, 0.9], [1, 0.72]], inertia: 0.31,
    gears: [2.54, 1.89, 1.51, 1.0], final: 3.36, shift: 0.23, up: 5650, down: 3300, split: [0, 1], lsd: 1.4,
    grip: 1.13, stab: 0.75, hood: [1.6, 0.6], man: [0.02, 0.02, 0.98], eye: [0.36, 1.11, -0.28], com: 0.42, front: 0.55, spring: [1.68, 1.78], damp: 0.58, roll: [12200, 6900], brake: 2650, bias: 0.6,
    drag: 0.52, aero: 0.25, travel: [0.05, 0.16], colors: ['#0f6a4b', '#101114', '#a80f1a', '#e8b13a', '#2b3f9c', '#ece5d3']
  }
};
fit(SPECS); for (const id in SPECS) SPECS[id].pace = PACE[id];   // gemessenes Tempo der KI je Strecke (ai.js real)
