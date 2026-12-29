/* Race – Bausatz passat: VW Passat Variant (B5) als sehr breiter, sehr tiefer Kombi. Geschraubte Verbreiterungen in Wagenfarbe (2,0 m), Splitter mit Streben,
 * Schweller, Haubeneinlässe, Dachkantenflügel, Heckschürze mit Diffusor und vier Endrohren, 19-Zoll-Tiefbettfelgen, dunkle Leuchten; innen Schalensitze,
 * Sportlenkrad, Uhren und Zusatzuhren. Anhängerkupplung, Antenne, Serienlenkrad und -vordersitze fallen weg.
 * Maße in Autoachsen: +x links, +y oben, +z vorn, Ursprung am Boden zwischen den Achsen, Meter. */
import * as THREE from '../race/vendor/three.module.js';
import * as B from './race_bus_parts.mjs';
import * as T from './race_kit_tune.mjs';
import * as W from './race_kit_wide.mjs';
import { split } from './race_kit_split.mjs';
import { slash } from './race_kit_shape.mjs';
import { bucket, helm } from './race_kit_small.mjs';
const { Kit, V, box, tube, torus, cyl, ball, wells, skinOf, lerp } = B;
const RIM = '#b98a3e';

export function build(name, env) {
  const K = new Kit(name); T.looks(K, { leder: ['leather', '#1a1a1c'], marke: [null, '#c9a227', 0, 0.5], sitz: ['wool', '#2b2c30'], wange: ['leather', '#1a1a1d'], schale: ['plastic', '#1a1b1e'], keder: ['leather', '#b98a3e'], gurt: ['wool', '#8c1a1a'], pult: ['plastic', '#2a2b2f'], anzeige: [null, '#d8741f', 0, 0.4], blende: [null, '#141518', 0.2, 0.45], himmel: ['wool', '#77787c'] });
  const paint = (g) => g.role === 'paint', body = (g) => !g.inn && g.role !== 'mirror';
  // Weg: Antenne, Anhängerkupplung, Schmutzfänger-Kleinteile, Serienlenkrad, Vordersitze mit Kopfstützen
  split(K, env, (g) => !paint(g), ({ lo, hi, g, c }) => {
    if (g.role === 'mirror') return Math.abs(c[0]) > 0.7 && c[1] < 0.8 ? 'rauch' : null;
    if (hi[1] > 1.45 && hi[0] - lo[0] < 0.08) return false; if (hi[2] < -2.1 && hi[1] < 0.45 && hi[0] - lo[0] < 0.08) return false;
    if (!/Interior/.test(g.full)) return null;
    if (lo[0] > 0.2 && hi[0] < 0.6 && lo[1] > 0.66 && hi[1] < 1.02 && lo[2] > 0.3 && hi[2] < 0.56) return false;
    if (Math.min(Math.abs(lo[0]), Math.abs(hi[0])) > 0.1 && lo[0] * hi[0] > 0 && lo[2] > -0.42 && hi[2] < 0.45 && Math.abs(lo[0] + hi[0]) > 0.6 && hi[1] < 1.16 && !(lo[1] > 0.68 && lo[2] > 0.3)) return false;
    return null;
  });
  // Räder: R wie Serie, Felge 19 Zoll, hinten breiter
  for (const k in env.W) { const v = k[0] === 'F', R = 0.313, x = v ? 0.838 : 0.84; W.stand(env, k, R, x); T.alloy(env, k, { R, rim: 0.243, w: v ? 0.262 : 0.29, x, dish: v ? 0.05 : 0.085, cone: 0.012, spokes: 10, twin: 0, wide: 0.036, bow: 0.008, bolts: 30, hub: 0.058, cal: '#c3161a', colors: { face: RIM, metal: 0.7, rough: 0.32, lip: '#dfe2e5', lipMetal: 1, lipRough: 0.12, cap: '#17181a' } }); }
  // Radläufe kreisrund ausschneiden (Blech vorher verfeinern), Kante unter der Verbreiterung
  const L = Object.values(env.wheels), arch = (x, y, z, m = 0.04) => { let d = 9; for (const w of L) if (w.x * x > 0) d = Math.min(d, Math.hypot(y - w.y, z - w.z) - w.r - m); return d; }, near = (x, y, z) => Math.abs(x) > 0.5 && y < 0.9 && Math.abs(Math.abs(z) - 1.35) < 0.6;
  W.dense(env, body, near, 0.07, 4); for (const g of env.body) if (body(g)) slash(g, env, (x, y, z) => (Math.abs(x) > 0.5 ? arch(x, y, z) : 1));
  split(K, env, body, ({ c: [x, y, z] }) => (Math.abs(x) > 0.5 && arch(x, y, z) < 0 ? false : null));
  const S = T.sonde(env), A = T.sonde(env, body), skin = skinOf(env, paint);
  for (const k in env.wheels) { const v = k[0] === 'F'; T.flare(K, 'lack', env, { side: (...a) => { const x = S.side(...a); return x > 0.7 ? x : null; } }, k, { r: 0.022, h: v ? 0.105 : 0.115, out: v ? 0.978 : 0.994, a: v ? [34, 20] : [20, 32], bolts: 9, role: 'paint', bulge: 0.75 }); }
  // Front: Splitter mit Aufkante, Endscheiben und Streben; Weg folgt der Stoßfängerkante, Enden bis vor das Rad
  const way = (P, n) => new THREE.CatmullRomCurve3([...P, ...P.slice(0, -1).reverse().map(([x, z]) => [-x, z])].map(([x, z]) => V(x, 0, z)), false, 'centripetal').getSpacedPoints(n).map((p) => [p.x, p.z]);
  const fz = (x) => Math.max(...[0.16, 0.2, 0.24, 0.28].map((y) => A.front(x, y) ?? -9)), rz = (x) => Math.min(...[0.18, 0.22, 0.26, 0.3].map((y) => A.rear(x, y) ?? 9)); console.log('Front', [0, 0.2, 0.4, 0.55, 0.7, 0.78].map((x) => fz(x).toFixed(3)).join(' '), 'Heck', [0, 0.2, 0.4, 0.55, 0.7, 0.78].map((x) => rz(x).toFixed(3)).join(' '));
  const F = way([[0.945, 1.7], [0.92, 1.79], [0.87, 1.88], [0.79, fz(0.7) - 0.09], [0.68, fz(0.68)], [0.55, fz(0.55)], [0.4, fz(0.4)], [0.2, fz(0.2)], [0, fz(0)]], 80);
  T.trail(K, 'carbon', F, (t) => { const e = Math.sin(t * Math.PI) ** 0.5, o = 0.03 + 0.055 * e, d = -0.03 - 0.2 * Math.min(1, Math.min(t, 1 - t) * 6); return [[d, 0.093], [o, 0.091], [o + 0.006, 0.098], [o + 0.002, 0.106], [d, 0.11]]; });
  T.trail(K, 'lack', F, (t) => { const d = -0.03 - 0.12 * Math.min(1, Math.min(t, 1 - t) * 6); return [[d, 0.107], [0.016, 0.107], [0.02, 0.118], [0.012, 0.16], [-0.006, 0.18], [d, 0.185]]; }, { role: 'paint', deg: 40 });
  for (const s of [1, -1]) {
    K.add('carbon', box(0.008, 0.13, 0.2, 0.004, [4, 6, 6]), [s * 0.965, 0.156, 1.765], [0, s * -0.22, 0]); const x = 0.4, z = fz(x); K.add('titan', tube([[s * x, 0.27, z - 0.02], [s * x, 0.19, z + 0.035], [s * x, 0.102, z + 0.07]], 0.0055, 12, 10));
    // Schweller: breit, zwischen den Verbreiterungen, mit Schwert
    const c = Array.from({ length: 41 }, (_, i) => [s * 0.862, lerp(0.955, -0.955, i / 40)]), soft = (t) => Math.sqrt(Math.min(1, Math.min(t, 1 - t) * 9 + 0.03));
    T.trail(K, 'lack', s > 0 ? c : [...c].reverse(), (t) => { const e = 0.45 + 0.55 * soft(t); return [[-0.08, 0.125], [0.076 * e, 0.125], [0.085 * e, 0.134], [0.074 * e, 0.158], [0.045 * e, 0.176], [0.02 * e, 0.2], [0.004, 0.236], [-0.08, 0.24]]; }, { role: 'paint', deg: 40 });
    T.trail(K, 'carbon', s > 0 ? c : [...c].reverse(), (t) => { const e = 0.6 + 0.4 * soft(t); return [[-0.1, 0.096], [0.114 * e, 0.093], [0.121 * e, 0.1], [0.114 * e, 0.108], [0.06 * e, 0.128], [-0.1, 0.13]]; }, { deg: 36 });
    T.vent(K, S, { x: s * 0.36, z: 1.34, w: 0.075, l: 0.46, rot: -s * 0.12, slats: 9, taper: 0.85 }); if (s > 0) { T.dome(K, S, { z: [1.84, 1.08], w: [0.34, 0.5], h: 0.022 }); }
    for (const x of [0.52, 0.405]) T.pipe(K, [s * x, 0.195, -1.95], [s * x, 0.204, rz(0.45) - 0.075], 0.05);
  }
  // Heck: Schürze in Wagenfarbe, Diffusor, Flügel an der Dachkante mit Abrisskante
  const H = way([[-0.885, -1.7], [-0.875, -1.8], [-0.848, -1.92], [-0.785, rz(0.7) + 0.075], [-0.68, rz(0.68)], [-0.55, rz(0.55)], [-0.4, rz(0.4)], [-0.2, rz(0.2)], [0, rz(0)]], 80);
  T.trail(K, 'lack', H, (t) => { const m = Math.abs(t - 0.5) * 2, y = 0.15 + 0.095 * (1 - THREE.MathUtils.smoothstep(m, 0.55, 0.85)); const d = -0.1 - 0.07 * THREE.MathUtils.smoothstep(m, 0.5, 0.8); return [[d, y], [0.002, y], [0.012, y + 0.01], [0.013, y * 0.4 + 0.171], [0.006, 0.285], [-0.006, 0.305], [d, 0.335]]; }, { role: 'paint', deg: 40 });
  T.diffuser(K, { w: 1.3, y: [0.1, 0.225], z: [-1.72, rz(0) - 0.045], fins: 7 }); K.add('matt', box(1.3, 0.13, 0.02, 0.004), [0, 0.18, -1.76]);
  W.lid(K, 'lack', S, { x: 0.535, z: -1.72, len: 0.27, up: 0.036, role: 'paint' });
  // dunkle Kennzeichen ohne Aufschrift
  T.plate(K, [0, 0.43, S.front(0, 0.43) + 0.008], 0.44, 0.1, 0); T.plate(K, [0, 0.66, (S.rear(0.1, 0.66) ?? -2.2) - 0.008], 0.46, 0.11, 0);
  // Scheinwerfer: je Kammer ein Linsenrohr auf dem Boden der Kammer, mittig, Blick genau nach vorn, links und rechts gespiegelt; der Lichtring sitzt auf dem Rohr
  split(K, env, (g) => /Light_wht/.test(g.full), ({ c }) => (c[2] > 1.85 && c[1] > 0.5 ? false : null)); const glas = T.sonde(env, (g) => g.role === 'glass' && /Shades/.test(g.full));
  for (const [x, y, z0, z1, r] of [[0.53, 0.594, 1.91, 1.988, 0.037], [0.656, 0.594, 1.925, 1.955, 0.038]]) for (const s of [1, -1]) {
    if (s > 0) console.log('Linse', x, 'Luft zum Glas (cm)', [-1, 0, 1].map((k) => ((glas.front(x + k * (r + 0.004), y) - z1) * 100).toFixed(1)).join(' '));
    K.add('glanz', cyl(r + 0.003, r + 0.003, z1 - z0, 40).rotateX(Math.PI / 2), [s * x, y, (z0 + z1) / 2]); K.add('led', torus(r + 0.001, 0.003, 8, 48), [s * x, y, z1]); K.add('glanz', torus(r * 0.8, 0.004, 8, 40), [s * x, y, z1]); K.add('linse', ball(r * 0.76, 28).scale(1, 1, 0.42), [s * x, y, z1 - 0.002]);
  }
  wells(K, env, skin, 0.46, 0.66, 0.5, [0.64, 0.9], 0.2);
  // Innenraum: Schalensitze, Lenkrad mit Säule, Uhren, drei Zusatzuhren im Schacht der Mittelkonsole
  for (const s of [1, -1]) bucket(K, s * 0.4, 0.375, -0.19, { w: 0.48, lean: 19, tall: 0.78, deep: 0.46, belt: 'gurt', piping: 'keder' });
  // Sitzböcke: Füße von den Laufschienen bis zum Boden, Querrohre; Bremspedal am Pedalbock
  for (const s of [1, -1]) for (const z of [-0.12, 0.17]) { for (const x of [0.208, 0.592]) { K.add('matt', box(0.04, 0.108, 0.05, 0.005, [4, 4, 4]), [s * x, 0.234, z]); K.add('matt', box(0.07, 0.01, 0.08, 0.003, [4, 4, 4]), [s * x, 0.189, z]); } K.add('matt', tube([[s * 0.208, 0.27, z], [s * 0.4, 0.27, z], [s * 0.592, 0.27, z]], 0.011, 8, 12)); }
  K.add('matt', tube([[0.344, 0.49, 1.03], [0.344, 0.512, 1.015], [0.344, 0.53, 1.0]], 0.008, 8, 10));
  const c = [0.4, 0.85, 0.42], a = [0, 0.342, -0.94], w = helm(K, c, a, 0.17, { rim: 'leder', metal: 'glanz', spokes: [[0, 0.032], [Math.PI, 0.032], [Math.PI / 2, 0.036]], hub: 0.046, horn: 'black', drop: 0.05 });
  K.mats.lenk_marke = K.mats.marke; K.add('lenk_marke', torus(0.17, 0.0141, 12, 8, 0.12).rotateZ(-Math.PI / 2 - 0.06), 0, w.M); K.add('blende', tube([w.at(-0.065), w.at(-0.13), w.at(-0.2)], 0.036, 8, 20));
  for (const [x, r] of [[0.319, 0.045], [0.423, 0.045], [0.247, 0.0175], [0.495, 0.0175]]) B.gauge(K, [x, r > 0.03 ? 0.879 : 0.85, r > 0.03 ? 0.628 : 0.62], [0, 0.257, -0.966], r, 'titan', 0.02);
  for (const x of [-0.055, 0, 0.055]) B.gauge(K, [x, 0.806, 0.571], [0, 0.26, -0.966], 0.025, 'titan', 0.03, 'blende');
  // Mittelkonsole vor dem leeren Schacht: Radio, Tastenreihe, drei Regler, Ablage
  K.add('pult', box(0.244, 0.256, 0.016, 0.006, [8, 8, 4]), [0, 0.618, 0.566]); K.add('glanz', box(0.188, 0.054, 0.014, 0.004), [0, 0.7, 0.556]); K.add('matt', box(0.108, 0.026, 0.003, 0.001, [4, 4, 4]), [0, 0.707, 0.5485]);
  for (const [x, w] of [[0.034, 0.014], [0.014, 0.012], [-0.004, 0.012], [-0.028, 0.02]]) K.add('anzeige', box(w * 0.7, 0.011, 0.002, 0.0005, [4, 4, 4]), [x, 0.707, 0.5468]);
  for (const s of [1, -1]) K.add('titan', cyl(0.0105, 0.012, 0.014, 28), [s * 0.075, 0.703, 0.545], [Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) K.add('blende', box(0.0165, 0.008, 0.005, 0.0015, [4, 4, 4]), [-0.05 + i * 0.02, 0.683, 0.5485]);
  for (let i = 0; i < 5; i++) K.add('glanz', box(0.034, 0.02, 0.01, 0.003, [4, 4, 4]), [-0.08 + i * 0.04, 0.648, 0.556]); K.add('rot', box(0.012, 0.004, 0.002, 0.0005, [4, 4, 4]), [0, 0.65, 0.5505]);
  for (const x of [-0.072, 0, 0.072]) { K.add('glanz', cyl(0.021, 0.024, 0.02, 36), [x, 0.6, 0.55], [Math.PI / 2, 0, 0]); K.add('titan', torus(0.0245, 0.0016, 8, 40), [x, 0.6, 0.557]); K.add('hell', box(0.003, 0.015, 0.002, 0.0005, [4, 4, 4]), [x, 0.609, 0.5392]); }
  K.add('matt', box(0.19, 0.05, 0.004, 0.0015, [4, 4, 4]), [0, 0.536, 0.557]); K.add('glanz', box(0.2, 0.007, 0.026, 0.003, [6, 4, 4]), [0, 0.51, 0.55]);
  K.mats.rot = [null, '#c3161a', 0, 0.4]; K.mats.hell = [null, '#e6e6e2', 0, 0.5];
  // Lüftungsdüsen: zwei neben den Zusatzuhren, je eine außen; Ebene der Tafel n = (0, 0,26, −0,966)
  for (const x of [0.142, -0.142, 0.607, -0.6]) { const y0 = 0.812, w = 0.088, h = 0.046, rx = 0.263, at = (y, d) => [x, y0 + y * 0.966 + d * 0.26, 0.59 + (y0 - 0.817) * 0.27 + y * 0.26 - d * 0.966]; K.add('glanz', box(w, h, 0.014, 0.005, [6, 6, 4]), at(0, 0), [rx, 0, 0]); K.add('matt', box(w - 0.012, h - 0.012, 0.003, 0.001, [4, 4, 4]), at(0, 0.0065), [rx, 0, 0]);
    for (let i = -1.5; i < 2; i++) K.add('pult', box(w - 0.014, 0.0026, 0.011, 0.001, [4, 4, 4]), at(i * 0.0088, 0.009), [rx + 0.45, 0, 0]); K.add('titan', box(0.007, 0.011, 0.009, 0.002, [4, 4, 4]), at(0, 0.013), [rx, 0, 0]); }
  return K.out(env);
}
