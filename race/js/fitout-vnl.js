/* Race – Ergänzung im Volvo VNL: schwarzes Glas vor dem festen Bild des Kombiinstruments, damit nur die laufenden Anzeigen
 * (DIALS in dash.js) zu sehen sind, dazu ihre Ringe. Alles andere bringt das Modell mit.
 *   vnl(rim) → { body, steer } wie in fitout.js */
import * as THREE from 'three';
import { mat, slab } from './fitout.js';
import { frame } from './dash-aux.js';
import { put, stuff, ring } from './fitout-truck.js';
import { screen, map, txt, NIGHT } from './fitout-screens.js';
export function vnl() {
  const body = new THREE.Group(), steer = new THREE.Group(), M = stuff(), D = frame([0.629, 2.0475, 2.3645], [0, 0.2, -0.98]);
  body.add(D); put(D, slab(0.226, 0.096, 0.012, 0.012, 0.002), mat({ color: 0x07080a, roughness: 0.2 }), 0, 0, -0.0062); for (const x of [-0.0675, 0.0675]) ring(D, M, x, 0, 0.001, 0.0395, 0.003);
  // Bildschirm in der Mitte: im Modell nur ein schwarzes Musikbild
  screen(body, [0.1392, 2.0359, 2.1435], [0.534, 0.256, -0.806], 0.152, 0.074, (x, w, h) => { map(x, 0, 0, w, h, NIGHT, 11); x.fillStyle = 'rgba(8,10,12,.85)'; x.fillRect(0, 0, w, 76); txt(x, 'Navigation', 30, 40, 42, '#e9ecf0'); txt(x, '14:32', w - 30, 40, 42, '#e9ecf0', 600, 'right'); }, { live: { c: '#4aa8ff' } });
  return { body, steer };
}
