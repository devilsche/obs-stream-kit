/* Race – Einbauten für den PUBG Pony Coupe: schwarze Instrumententafel mit sechs Uhren in schmalen Metallringen anstelle der
 * Tafel des Ausgangsmodells.  ponyc() → { body, steer } wie in fitout.js; die Zeiger liegen in DIALS (dash.js) */
import * as THREE from 'three';
import { mat, slab } from './fitout.js';
import { put } from './fitout-truck.js';
export function ponyc() {
  const body = new THREE.Group(), steer = new THREE.Group(), black = mat({ color: 0x111314, roughness: 0.7 }), alu = mat({ color: 0xaeb2b5, metalness: 1, roughness: 0.32 });
  const D = new THREE.Group(); D.position.set(0.3695, 0.7765, 0.3945); D.rotation.y = Math.PI; body.add(D);   // x nach rechts, z zum Fahrer
  put(D, slab(0.446, 0.108, 0.006, 0.01, 0.0015), black, 0, 0, 0);
  for (const [x, y, r] of [[0.4295, 0, 0.0482], [0.3255, 0, 0.0482], [0.5, 0.0215, 0.0212], [0.5, -0.0225, 0.0212], [0.255, 0.0215, 0.0212], [0.255, -0.0225, 0.0212]]) put(D, new THREE.TorusGeometry(r, 0.0011, 8, 56), alu, 0.3695 - x, y - 0.004, 0.0045);
  const L = new THREE.Group(); L.position.set(0.0369, 0.6613, 0.3452); L.lookAt(0.0369, 0.6613 + 0.16, 0.3452 - 0.99); body.add(L); put(L, new THREE.BoxGeometry(0.029, 0.0042, 0.0006), mat({ color: 0x1d1212, roughness: 0.6 }), 0, 0, 0);   // Blende über dem Schriftzug am Radio
  body.scale.setScalar(0.955);   // Endmaß des Autos (real in race/cars.json)
  return { body, steer };
}
