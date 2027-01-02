/* Race – Bildschirme im Innenraum: Modelle bringen nur schwarze Flächen mit, hier kommt ein Bild davor (Karte, Fahrzeugdaten).
 *   SCREENS = { auto: () → { body, steer } }, Aufruf über fit() in fitout.js; Lage in Autoachsen (Meter), knapp vor dem Glas */
import * as THREE from 'three';
const TAU = Math.PI * 2, F = '"DM Sans", Arial, sans-serif', px = 1024;
const txt = (x, t, X, Y, s, c, w = 600, al = 'left') => { x.font = `${w} ${s}px ${F}`; x.fillStyle = c; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(t, X, Y); };
// Ebene mit Bild: at = Mitte, n = Blickrichtung, w/h in Metern, up = Hochachse (Vorgabe y), r = Eckenradius in Metern
function screen(to, at, n, w, h, paint, { up, r = 0, glow = 0xb4b4b4, res = px, live = null } = {}) {
  const c = document.createElement('canvas'); c.width = w >= h ? res : Math.round(res * w / h); c.height = w >= h ? Math.round(res * h / w) : res; const x = c.getContext('2d'); if (r) { x.beginPath(); x.roundRect(0, 0, c.width, c.height, r / w * c.width); x.clip(); } paint(x, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: glow, fog: false, alphaTest: r ? 0.5 : 0 })), N = new THREE.Vector3(...n).normalize(), U = new THREE.Vector3(...(up || [0, 1, 0])), X = new THREE.Vector3().crossVectors(U, N).normalize(), Y = new THREE.Vector3().crossVectors(N, X);
  m.position.set(...at).addScaledVector(N, 0.002); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, N)); to.add(m); if (live) m.userData.live = { w, h, ...live }; return m;
}
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
// Straßenkarte mit Route und Standort, füllt das Rechteck
function map(x, X, Y, w, h, c, seed = 7) {
  const r = rnd(seed), g = Math.max(w, h); x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.fillStyle = c.land; x.fillRect(X, Y, w, h);
  for (let i = 0; i < 9; i++) { x.fillStyle = i % 3 ? c.wood : c.water; x.beginPath(); const a = X + r() * w, b = Y + r() * h, q = g * (0.05 + r() * 0.1); for (let k = 0; k < 9; k++) { const t = k / 9 * TAU, l = q * (0.7 + r() * 0.6); x[k ? 'lineTo' : 'moveTo'](a + Math.cos(t) * l * 1.5, b + Math.sin(t) * l); } x.fill(); }
  const road = (b, col) => { x.strokeStyle = col; x.lineWidth = b; x.lineCap = x.lineJoin = 'round'; }, P = Array.from({ length: 16 }, () => { const a = X + r() * w * 1.2 - w * 0.1, b = Y + r() * h * 1.2 - h * 0.1, t = r() * TAU; return [a, b, a + Math.cos(t) * g * 0.35, b + Math.sin(t) * g * 0.35, (r() - 0.5) * g * 0.2]; });
  for (const [k, col] of [[0.0075, c.edge], [0.0045, c.road]]) { road(g * k, col); for (const [a, b, d, e, o] of P) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + d) / 2 + o, (b + e) / 2 - o, d, e); x.stroke(); } }
  const way = () => { x.beginPath(); x.moveTo(X + w * 0.36, Y + h * 1.05); x.bezierCurveTo(X + w * 0.4, Y + h * 0.7, X + w * 0.52, Y + h * 0.75, X + w * 0.5, Y + h * 0.5); x.bezierCurveTo(X + w * 0.48, Y + h * 0.3, X + w * 0.66, Y + h * 0.32, X + w * 0.72, Y - h * 0.05); x.stroke(); }; road(g * 0.017, c.edge); way(); road(g * 0.012, c.way); way();
  x.translate(X + w * 0.5, Y + h * 0.52); x.scale(g / 1024, g / 1024); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -30); x.lineTo(20, 24); x.lineTo(0, 12); x.lineTo(-20, 24); x.closePath(); x.fill(); x.fillStyle = c.me; x.beginPath(); x.moveTo(0, -21); x.lineTo(13, 16); x.lineTo(0, 7); x.lineTo(-13, 16); x.closePath(); x.fill(); x.restore();
}
const NIGHT = { land: '#171b21', wood: '#19261d', water: '#152634', road: '#77808d', edge: '#0c0e12', way: '#2f8bff', me: '#e0402a' };
const bar = (x, X, Y, w, h, v, c, bg = '#232830') => { x.fillStyle = bg; x.fillRect(X, Y, w, h); x.fillStyle = c; x.fillRect(X, Y, w * v, h); };
const group = (f) => () => { const body = new THREE.Group(); f(body); return { body, steer: new THREE.Group() }; };
export { screen, map, txt, NIGHT };
export const SCREENS = {
  // BMW M2: Bildschirm oben auf der Mittelkonsole – links Karte, rechts Fahrzeugwerte
  m2: group((b) => screen(b, [-0.0135, 0.9895, 0.474], [0.13, 0.26, -0.955], 0.216, 0.066, (x, w, h) => {
    map(x, 0, 0, w * 0.64, h, NIGHT); x.fillStyle = '#0a0c10'; x.fillRect(w * 0.64, 0, w * 0.36, h); x.fillStyle = 'rgba(8,10,14,.86)'; x.fillRect(0, 0, w, 44); x.fillStyle = '#e8662a'; x.fillRect(0, 44, w, 3);
    txt(x, 'Navigation', 24, 23, 25, '#e9ecf0'); txt(x, '14:32', w * 0.32, 23, 25, '#e9ecf0', 600, 'center'); txt(x, 'Sport displays', w * 0.67, 23, 25, '#e9ecf0'); const X = w * 0.67, B = w * 0.3;
    [['Power', '410 hp', 0.74, '#e8662a'], ['Torque', '550 Nm', 0.62, '#e8662a'], ['Oil temp', '98 °C', 0.55, '#58b5ff']].forEach(([a, v, k, c], i) => { const y = 84 + i * 84; txt(x, a, X, y, 26, '#9aa3b0'); txt(x, v, X + B, y, 28, '#ffffff', 700, 'right'); bar(x, X, y + 22, B, 9, k, c); });
    x.fillStyle = 'rgba(8,10,14,.8)'; x.fillRect(18, 66, 250, 76); x.strokeStyle = '#fff'; x.lineWidth = 8; x.lineCap = 'round'; x.beginPath(); x.moveTo(46, 126); x.lineTo(46, 98); x.quadraticCurveTo(46, 86, 60, 86); x.lineTo(78, 86); x.moveTo(68, 75); x.lineTo(80, 86); x.lineTo(68, 97); x.stroke(); txt(x, '350 m', 104, 92, 30, '#fff', 700); txt(x, 'Forest Road', 104, 122, 22, '#aab2be');
  }, { live: { c: '#e8662a' } })),
  // Porsche 918: oben die Karte, auf der Mittelkonsole das Bedienfeld (Medien, Hybridantrieb, Klima)
  p918: group((b) => {
    screen(b, [0.0005, 0.709, 0.8315], [0.27, 0.17, -0.947], 0.158, 0.078, (x, w, h) => { map(x, 0, 0, w, h, { ...NIGHT, way: '#8df03c' }, 23); x.fillStyle = 'rgba(8,10,12,.85)'; x.fillRect(0, 0, w, 74); x.fillRect(0, h - 84, w, 84); txt(x, 'Track route', 34, 38, 38, '#fff', 700); txt(x, '14:32', w - 34, 38, 38, '#fff', 600, 'right'); txt(x, '3.5 km', 34, h - 42, 42, '#fff', 700); txt(x, 'Lap record 1:21.4', w - 34, h - 42, 36, '#8df03c', 700, 'right'); }, { live: { c: '#8df03c', k: 'map' } });
    screen(b, [0, 0.6622, 0.5452], [0, 0.89, -0.456], 0.094, 0.158, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#12151a'); g.addColorStop(1, '#07080a'); x.fillStyle = g; x.fillRect(0, 0, w, h); const c = w / 2; txt(x, 'Race Hybrid', c, 62, 50, '#fff', 700, 'center'); x.fillStyle = '#8df03c'; x.fillRect(40, 104, w - 80, 5);
      // Energiefluss: Akku, Motoren, Räder
      x.lineWidth = 10; x.strokeStyle = '#3b424c'; x.beginPath(); x.roundRect(c - 150, 150, 300, 330, 46); x.stroke(); for (const [X, Y] of [[-190, 170], [150, 170], [-190, 360], [150, 360]]) { x.fillStyle = '#565e6a'; x.beginPath(); x.roundRect(c + X, Y, 40, 100, 12); x.fill(); } x.strokeStyle = '#8df03c'; x.lineWidth = 12; for (const Y of [220, 410]) { x.beginPath(); x.moveTo(c - 145, Y); x.lineTo(c + 145, Y); x.stroke(); } x.beginPath(); x.moveTo(c, 220); x.lineTo(c, 410); x.stroke(); x.fillStyle = '#0a0c0f'; x.strokeStyle = '#8df03c'; x.lineWidth = 6; x.beginPath(); x.roundRect(c - 74, 276, 148, 80, 14); x.fill(); x.stroke(); txt(x, '84 %', c, 318, 44, '#fff', 700, 'center');
      [['Engine', '608 hp', 0.88], ['E-motors', '279 hp', 0.62]].forEach(([a, v, k], i) => { const y = 548 + i * 92; txt(x, a, 44, y, 36, '#a3abb6'); txt(x, v, w - 44, y, 38, '#fff', 700, 'right'); bar(x, 44, y + 30, w - 88, 12, k, '#8df03c'); });
      x.fillStyle = '#1a1e24'; for (let i = 0; i < 4; i++) { x.beginPath(); x.roundRect(40 + (i % 2) * (w / 2 - 25), 736 + (i >> 1) * 128, w / 2 - 55, 108, 18); x.fill(); } ['Radio', 'Phone', 'Car', 'Map'].forEach((t, i) => txt(x, t, 40 + (i % 2) * (w / 2 - 25) + (w / 2 - 55) / 2, 792 + (i >> 1) * 128, 38, '#dfe3e8', 600, 'center'));
    }, { live: { c: '#8df03c' } });
  }),
  // Nissan GT-R: Bildschirm in der Mittelkonsole, im Modell nur ein festes Ladedruckbild
  r35: group((b) => screen(b, [-0.003, 0.9035, 0.3362], [-0.1115, 0.423, -0.899], 0.176, 0.108, (x, w, h) => { map(x, 0, 0, w, h, NIGHT, 5); x.fillStyle = 'rgba(8,10,12,.85)'; x.fillRect(0, 0, w, 84); txt(x, 'Navigation', 34, 44, 46, '#e9ecf0'); txt(x, '14:32', w - 34, 44, 46, '#e9ecf0', 600, 'right'); }, { live: { c: '#ff3a24' } }))
};
