/* Race – Einbauten der Tuning-Klasse: Honda Civic Type R (das Modell bringt Armaturenbrett und Lenkrad ohne jede Beschriftung mit) – Radio,
 * Klimabedienung, Fassungen der Uhren, Titan-Schaltknauf, rotes Emblem, Plakette; BMW E36 – Achsen der Zeiger vor den Uhren des Modells.
 *   civic(), e36() → { body, steer } wie in fitout.js */
import * as THREE from 'three';
import { mat, slab } from './fitout.js';
import { screen, txt } from './fitout-screens.js';
const TAU = Math.PI * 2;
const at = (g, m, p, n, to) => { const o = new THREE.Mesh(g, m); o.position.set(...p); if (n) o.lookAt(p[0] + n[0], p[1] + n[1], p[2] + n[2]); o.receiveShadow = true; to.add(o); return o; };
export function civic() {
  const body = new THREE.Group(), steer = new THREE.Group(), N = [0, 0.448, -0.894], ring = mat({ color: 0xa9adb2, metalness: 0.95, roughness: 0.26 }), ti = mat({ color: 0xc3bcae, metalness: 0.95, roughness: 0.3 });
  // Radio mit Bandanzeige, Drehknopf und Stationstasten
  screen(body, [-0.0025, 0.7603, 0.4746], N, 0.188, 0.05, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#26282c'); g.addColorStop(1, '#101114'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = '#4a4d54'; x.lineWidth = 5; x.strokeRect(6, 6, w - 12, h - 12);
    x.fillStyle = '#07090c'; x.fillRect(230, 34, 540, 116); txt(x, 'FM1', 254, 66, 30, '#ff8a2a', 700); txt(x, '98.2 MHz', 254, 114, 56, '#ffb14a', 700); txt(x, '14:32', 748, 66, 30, '#ff8a2a', 700, 'right'); for (let i = 0; i < 14; i++) { x.fillStyle = i < 9 ? '#ff8a2a' : '#4a2a10'; x.fillRect(560 + i * 14, 132 - i * 3.2, 9, 8 + i * 3.2); }
    x.fillStyle = '#17181b'; x.strokeStyle = '#8d9196'; x.lineWidth = 6; x.beginPath(); x.arc(116, 118, 66, 0, TAU); x.fill(); x.stroke(); x.strokeStyle = '#ff8a2a'; x.beginPath(); x.moveTo(116, 112); x.lineTo(116, 62); x.stroke(); txt(x, 'VOL', 116, 216, 24, '#c9ccd1', 600, 'center'); txt(x, 'PUSH PWR', 116, 244, 17, '#8d9196', 600, 'center');
    for (let i = 0; i < 6; i++) { x.fillStyle = '#2f3238'; x.beginPath(); x.roundRect(232 + i * 91, 178, 82, 58, 8); x.fill(); txt(x, String(i + 1), 273 + i * 91, 208, 30, '#e6e8eb', 700, 'center'); } ['AM/FM', 'TAPE', 'SCAN'].forEach((t, i) => { x.fillStyle = '#2f3238'; x.beginPath(); x.roundRect(798, 34 + i * 70, 190, 58, 8); x.fill(); txt(x, t, 893, 64 + i * 70, 27, '#e6e8eb', 700, 'center'); });
  }, { glow: 0x9a9a9a });
  // Klimabedienung: Tasten oben, zwei Schieber unten
  screen(body, [-0.042, 0.7205, 0.4488], [0, 0.44, -0.898], 0.196, 0.02, (x, w, h) => { x.fillStyle = '#17181b'; x.fillRect(0, 0, w, h); ['A/C', 'FACE', 'BI', 'FEET', 'MIX', 'DEF', 'REAR'].forEach((t, i) => { x.fillStyle = '#2c2f35'; x.beginPath(); x.roundRect(12 + i * 145, 12, 132, h - 24, 10); x.fill(); txt(x, t, 78 + i * 145, h / 2 + 8, 32, '#e6e8eb', 700, 'center'); x.fillStyle = i === 0 || i === 5 ? '#ffb02a' : '#4b4e55'; x.fillRect(52 + i * 145, 22, 52, 7); }); }, { glow: 0x8c8c8c });
  screen(body, [-0.042, 0.7012, 0.4345], [0, 0.4, -0.917], 0.18, 0.015, (x, w, h) => { x.fillStyle = '#101114'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(60, 0, 480, 0); g.addColorStop(0, '#2b7bd6'); g.addColorStop(1, '#d6342b'); x.fillStyle = g; x.fillRect(60, h / 2 - 7, 420, 14); x.fillStyle = '#d9dbde'; x.fillRect(560, h / 2 - 5, 400, 8); for (const X of [230, 720]) { x.fillStyle = '#e9ebee'; x.fillRect(X, 10, 26, h - 20); } txt(x, 'OFF', 530, h - 14, 20, '#c9ccd1', 700, 'center'); txt(x, 'HI', 984, h / 2, 24, '#c9ccd1', 700, 'center'); }, { glow: 0x8c8c8c });
  // Fassungen der Uhren
  const F = [0, 0.366, -0.931]; for (const [p, r] of [[[0.4239, 0.7985, 0.6545], 0.0368], [[0.3276, 0.808, 0.6565], 0.0452], [[0.2321, 0.7985, 0.6555], 0.0368]]) at(new THREE.TorusGeometry(r, 0.0017, 12, 72), ring, p, F, body);
  // Titan-Schaltknauf mit rotem Schaltschema
  const knob = new THREE.Group(); knob.position.set(-0.017, 0.548, 0.326); knob.rotation.x = -0.2; body.add(knob); at(new THREE.LatheGeometry([[0, -0.03], [0.0125, -0.03], [0.0145, -0.022], [0.0165, -0.006], [0.0245, 0.012], [0.0252, 0.02], [0.022, 0.0295], [0.013, 0.0345], [0, 0.0355]].map(([a, b]) => new THREE.Vector2(a, b)), 48), ti, [0, 0, 0], null, knob);
  // Plakette mit Fertigungsnummer, Mitte des Lenkrads in Rot
  screen(body, [-0.151, 0.7222, 0.4508], [0, 0.44, -0.898], 0.03, 0.016, (x, w, h) => { x.fillStyle = '#b9bcc1'; x.fillRect(0, 0, w, h); x.strokeStyle = '#6d7076'; x.lineWidth = 12; x.strokeRect(20, 20, w - 40, h - 40); txt(x, 'TYPE R', w / 2, h * 0.4, 190, '#b3121a', 700, 'center'); txt(x, 'No. 01898', w / 2, h * 0.75, 100, '#26282c', 700, 'center'); }, { glow: 0x9a9a9a, res: 512 });
  const nn = new THREE.Vector3(0, 0.5, -0.866), e = [0, 0.8365 - 0.81727, 0.3345 - 0.35358].map((v, i) => v + nn.getComponent(i) * 0.0015);
  screen(steer, e, nn.toArray(), 0.046, 0.046, (x, w, h) => { x.fillStyle = '#b3121a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d9dbde'; x.lineWidth = 26; x.beginPath(); x.roundRect(56, 56, w - 112, h - 112, 90); x.stroke(); x.fillStyle = '#e6e8ea'; x.beginPath(); for (const s of [-1, 1]) { const X = (v) => w / 2 + s * v; x.moveTo(X(150), 118); x.lineTo(X(88), 118); x.lineTo(X(64), 250); x.lineTo(X(40), 394); x.lineTo(X(102), 394); x.lineTo(X(118), 280); } x.fill(); x.fillRect(w / 2 - 78, 226, 156, 54); }, { r: 0.012, glow: 0xa8a8a8, res: 512 });
  body.position.y = -0.0488;   // Karosserie nach dem Umbau tiefer
  const all = new THREE.Group(); all.add(body); return { body: all, steer };
}
export function e36() {
  const body = new THREE.Group(), cap = mat({ color: 0x141518, roughness: 0.45 });
  for (const p of [[0.4251, 0.8803, 0.4675], [0.3138, 0.881, 0.4675]]) at(new THREE.CylinderGeometry(0.0062, 0.007, 0.004, 32).rotateX(Math.PI / 2), cap, p, [0, 0.125, -0.992], body);
  return { body, steer: new THREE.Group() };
}
