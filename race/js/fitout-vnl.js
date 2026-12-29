/* Race – Ergänzung im Volvo VNL: schwarzes Glas vor dem festen Bild des Kombiinstruments, damit nur die laufenden Anzeigen
 * (DIALS in dash.js) zu sehen sind, dazu ihre Ringe. Alles andere bringt das Modell mit.
 *   vnl(rim) → { body, steer } wie in fitout.js */
import * as THREE from 'three';
import { mat, slab } from './fitout.js';
import { frame } from './dash-aux.js';
import { put, stuff, ring } from './fitout-truck.js';
export function vnl() {
  const body = new THREE.Group(), steer = new THREE.Group(), M = stuff(), D = frame([0.629, 2.0475, 2.3645], [0, 0.2, -0.98]);
  body.add(D); put(D, slab(0.226, 0.096, 0.012, 0.012, 0.002), mat({ color: 0x07080a, roughness: 0.2 }), 0, 0, -0.0062); for (const x of [-0.0675, 0.0675]) ring(D, M, x, 0, 0.001, 0.0395, 0.003);
  return { body, steer };
}
