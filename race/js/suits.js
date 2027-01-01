/* Race – Anzüge und Helme der Rennfahrer: wer trägt was? Das Design liegt als Farbmaske in models/suit-<design>.webp (gezeichnet von
 * scripts/race_suits.mjs), die vier Farben dazu entstehen hier aus der Lackierung des Autos.
 *   dress({ id, cls, paint, tone }) → { key, design, suit: [vier Farben], helm: [vier Farben], glove, visor, mask }   tone = Nummer: 0 eigener Fahrer, 1 … Gegner
 *   ready(dress) → Promise, die Maske ist geladen (ohne sie fährt er einfarbig) */
import * as THREE from 'three';

/* ---------- Zuordnung: Klasse → Designs (das erste trägt der eigene Fahrer, die Gegner wechseln sich ab); einzelne Autos gehen vor ---------- */
export const WEAR = { classic: ['retro', 'rally'], muscle: ['retro', 'street'], sport: ['works', 'street'], super: ['works'], gt: ['works', 'rally'], tuning: ['street', 'works'], small: ['rally', 'street'], bus: ['trucker', 'retro'], truck: ['trucker'], pubg: ['dusty'], nice: ['flames'] };
export const CAR = { delta: ['rally'], evo9: ['rally'], rs2: ['rally', 'works'], p205: ['rally'], p917: ['retro'], e190: ['works', 'retro'], m3: ['works', 'retro'], f40: ['works', 'retro'], t1low: ['retro'], moon: ['retro'] };

/* ---------- Farben ---------- */
const C = (h) => new THREE.Color(h), hsl = (c) => c.getHSL({}, THREE.SRGBColorSpace), make = (h, s, l) => new THREE.Color().setHSL(h, s, l, THREE.SRGBColorSpace), pick = (l, k) => l[((k % l.length) + l.length) % l.length];
const SPARE = ['#c4161c', '#1f4fa8', '#e07a10', '#14724a', '#5e2a79', '#d9a414'];   // für weiße, graue und schwarze Autos
const WHITE = '#e9e8e4', INK = '#16171b', CREAM = '#e4dcc6';
const MIX = {
  works(c, h, t, grey) { const pale = h.l > 0.72, main = pale ? C(WHITE) : grey && h.l < 0.3 ? C('#26282e') : c, second = grey && h.l < 0.3 ? C(pick(SPARE, t)) : C(INK), print = pale ? C(pick(SPARE, t)) : C(WHITE); return { suit: [C(INK), main, second, print], helm: [pale ? C(WHITE) : main, second, pale ? C(pick(SPARE, t)) : C(WHITE), print], glove: second, visor: '#101a2c' }; },
  retro(c, h, t, grey) { const main = grey ? C(pick(SPARE, t)) : make(h.h, Math.min(0.8, h.s), Math.min(0.42, Math.max(0.26, h.l))), warm = hsl(main).h > 0.2 && hsl(main).h < 0.55 ? C('#e0a020') : make(hsl(main).h + 0.06, 0.75, 0.52), base = C(pick([CREAM, WHITE, '#c9d3dc', '#dcc48a'], t)); return { suit: [base, main, warm, base.clone().lerp(C('#ffffff'), 0.3)], helm: [base, main, warm, C(INK)], glove: C('#5a3a22'), visor: '#2c1d10' }; },
  rally(c, h, t, grey) { const main = grey ? C(pick(SPARE, t)) : c, m = hsl(main); return { suit: [C(WHITE), main, make(m.h + pick([0.09, -0.12, 0.5], t), 0.8, 0.5), C('#14213c')], helm: [C(WHITE), main, make(m.h + pick([0.09, -0.12, 0.5], t), 0.8, 0.5), C('#14213c')], glove: main, visor: '#14161c' }; },
  trucker(c, h, t, grey) { const main = C(pick(['#33465f', '#4a4d50', '#4c5138', '#6a3a24'], t)), vis = C(pick(['#c6e018', '#f07a12'], t)); return { suit: [main, C('#1d2026'), vis, C('#c9ced2')], helm: [grey ? C(WHITE) : c, C('#1d2026'), vis, C('#c9ced2')], glove: C('#8a6a40'), visor: '#15171b' }; },
  dusty(c, h, t) { const [a, b, d] = pick([['#565a3c', '#7c7550', '#2b2c20'], ['#84714e', '#a08c64', '#3a3224'], ['#4a5256', '#6c7474', '#25292b'], ['#5c4432', '#7c6248', '#2a2019']], t); return { suit: [a, b, d, '#a8946c'].map(C), helm: [c.clone().lerp(C(a), 0.55), C(WHITE), C(d), C('#a8946c')], glove: C(d), visor: '#1b160e' }; },
  flames(c, h, t, grey) { const own = !grey && t % 2, m = own ? c : C('#d8340a'), q = hsl(m); return { suit: [C('#0d0d10'), m, make(q.h + 0.09, 0.95, 0.56), C(pick([WHITE, '#f2c14a'], t))], helm: [C('#0d0d10'), m, make(q.h + 0.09, 0.95, 0.56), C(WHITE)], glove: C('#101013'), visor: '#3a1404' }; },
  street(c, h, t, grey) { const main = grey && (h.l < 0.3 || h.l > 0.75) ? C(pick(SPARE, t + 2)) : c; return { suit: [C('#131417'), main, C('#3b3e46'), C(WHITE)], helm: [C('#131417'), main, C('#3b3e46'), C(WHITE)], glove: main, visor: '#0e2230' }; },
};
let blank;   // einfarbig, bis die Maske da ist
const masks = new Map(), pixel = () => { const t = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };
function mask(design) {
  if (!masks.has(design)) { const e = { tex: null }; e.job = new THREE.TextureLoader().loadAsync(`models/suit-${design}.webp`).then((t) => { t.flipY = false; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; e.tex = t; }).catch(() => { console.warn('Anzug fehlt:', design); e.tex = pixel(); }); masks.set(design, e); }
  return masks.get(design);
}
export function dress({ id, cls, paint, tone = 0 }) {
  const list = CAR[id] || WEAR[cls] || ['works'], design = pick(list, tone), c = C(paint || '#8a2230'), h = hsl(c), t = Math.floor(tone / list.length) + tone;
  return { key: design + c.getHexString() + tone, design, ...MIX[design](c, h, t, h.s < 0.16 || h.l < 0.1), get mask() { return mask(design).tex || (blank ||= pixel()); } };
}
export const ready = (d) => mask(d.design).job;
