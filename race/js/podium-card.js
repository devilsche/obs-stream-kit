/* Race – Siegerehrung ohne 3D: Gewinner auswählen, Namen und Konfetti. Eigene Datei, weil live.js in der OBS-Quelle ohne three.js läuft.
 *   winners(liste)                       aus Ergebniszeilen die ersten drei Gewerteten; [] = keine Ehrung (niemand im Ziel oder nur ein Auto am Start)
 *   card(eltern) → { show(liste), hide() }   Namen und Konfetti (podium.css). Das Konfetti läuft hinter einer Maske: am Bildrand ist es immer schon durchsichtig */
import { el, still } from './core.js';
export const LENGTH = 9;
const ORD = ['1st', '2nd', '3rd'];

export const winners = (list) => (list.length < 2 ? [] : list.filter((r) => r.place >= 1 && r.place <= 3 && r.time > 0).sort((a, b) => a.place - b.place).slice(0, 3));

export function card(parent, names) {
  const list = el('ol'), sky = el('canvas', { class: 'confetti', width: 960, height: 540 }), box = el('section', { class: 'podium', 'aria-label': 'Podium' }, el('h2', { text: 'Podium' }), list); sky.setAttribute('aria-hidden', 'true'); parent.append(sky, box); let g = null, run = 0, bits = [], last = 0;
  const INK = ['#f2b705', '#ffd95e', '#8a4bb0', '#c79be0', '#ffffff'];
  const born = (b, y) => Object.assign(b, { x: Math.random() * 960, y, v: 70 + Math.random() * 70, w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, a: Math.random() * 7, r: 1 + Math.random() * 3, f: Math.random() * 7, c: INK[Math.floor(Math.random() * INK.length)] });
  function fall(now, id) {
    if (id !== run) return; const dt = Math.min(0.05, (now - last) / 1000) || 0.016; last = now; g.clearRect(0, 0, 960, 540);
    for (const b of bits) { b.y += b.v * dt; b.f += b.r * dt; b.a += b.r * 0.7 * dt; if (b.y > 552) born(b, -12); g.save(); g.translate(b.x + Math.sin(b.f) * 16, b.y); g.rotate(b.a); g.scale(1, Math.cos(b.f * 2.3)); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore(); }
    requestAnimationFrame((t) => fall(t, id));
  }
  return {
    box, show(rows) {
      list.replaceChildren(...rows.map((r) => el('li', { class: 'p' + r.place }, el('b', { text: ORD[r.place - 1] }), el('strong', { text: r.driver || r.name }), el('span', { text: names(r.car) })))); box.classList.add('on'); if (still) return;
      g ||= sky.getContext('2d'); const id = ++run; bits = Array.from({ length: 150 }, () => born({}, -12 - Math.random() * 600)); last = 0; sky.classList.add('on'); requestAnimationFrame((t) => fall(t, id));   // fällt von oben ins Bild, nichts erscheint mitten darin
    },
    hide() { box.classList.remove('on'); sky.classList.remove('on'); const id = run; setTimeout(() => { if (id === run && g) { run++; g.clearRect(0, 0, 960, 540); } }, 900); }
  };
}
