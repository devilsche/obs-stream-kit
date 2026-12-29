/* Race – Oberflächen im Innenraum: Leder, Kunststoff, Stoff, Teppich, Holz. Manche Modelle haben innen weder Bilder noch
 * Texturkoordinaten; hier legt der Shader die Kachel nach der Lage im Auto auf (aus drei Richtungen, nach der Normale gemischt).
 *   ready()       Kacheln laden (einmal)
 *   cabin(mat)    Material mit userData.cabin = { s: Oberfläche } bekommt Relief und Zeichnung */
import * as THREE from 'three';
// Kachelgröße in Metern, Stärke des Reliefs, Anteil der Zeichnung, Rauheit
export const KIND = { leather: [0.3, 1.0, 0.7, 0.55], plastic: [0.13, 0.8, 0.5, 0.62], check: [0.2, 0.7, 1, 0.95], wool: [0.24, 0.7, 0.9, 1], carpet: [0.42, 1.3, 1, 1], wood: [0.5, 0.15, 1, 0.24] };
KIND.perf = [0.1, 0.8, 1, 0.9];   // gelochter Dachhimmel
KIND.grain = [0.13, 0.75, 0.12, 0.6]; KIND.tweed = [0.085, 0.6, 0.75, 1];   // Armaturenpolster und feines Karo: Kacheln von Leder und Karo, enger gelegt
const SAME = { suit: 'wool', grain: 'leather', tweed: 'check' };
KIND.suit = [0.085, 1.1, 0.6, 0.92];   // Overall des Fahrers: feine Webart, gleiche Kachel wie Wolle
const T = {}; let job;
export const ready = () => (job ||= Promise.all(Object.keys(KIND).filter((k) => !SAME[k]).map(async (k) => { const t = await new THREE.TextureLoader().loadAsync(`assets/cabin_${k}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; T[k] = t; for (const o in SAME) if (SAME[o] === k) T[o] = t; })));
export function cabin(m, still) {
  const s = m.userData.cabin?.s; if (!KIND[s]) return m; const [size, bump, tone] = KIND[s], f = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'), k = own ? m.customProgramCacheKey.bind(m) : () => '';
  m.onBeforeCompile = (p, r) => {
    if (own) f.call(m, p, r); p.uniforms.cbT = { value: T[s] }; p.uniforms.cbF = { value: still ? 0 : 1 }; p.uniforms.cbS = { value: new THREE.Vector3(1 / size, bump, tone) };
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 cbP, cbN;').replace('#include <begin_vertex>', '#include <begin_vertex>\ncbP = position; cbN = normal;');
    p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D cbT; uniform vec3 cbS; uniform float cbF; uniform mat3 normalMatrix; varying vec3 cbP, cbN; vec3 cbD; float cbL;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 w = pow(abs(normalize(cbN)), vec3(5.)); w /= w.x + w.y + w.z; vec3 q = cbP * cbS.x, a = texture2D(cbT, q.zy).rgb, b = texture2D(cbT, q.xz).rgb, c = texture2D(cbT, q.xy).rgb;
          cbD = vec3(0., a.y - .5, a.x - .5) * w.x + vec3(b.x - .5, 0., b.y - .5) * w.y + vec3(c.x - .5, c.y - .5, 0.) * w.z; cbL = a.z * w.x + b.z * w.y + c.z * w.z;
          diffuseColor.rgb *= mix(1., cbL * 2., cbS.z) * mix(1., mix(.7, 1., smoothstep(.2, .85, cbP.y)), cbF); }`)   // Fußraum liegt im Dunkeln (den Rest macht ao.js)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (.5 - cbL) * .35, .08, 1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (normalMatrix * cbD) * cbS.y * 2.);');
  };
  m.customProgramCacheKey = () => 'cabin' + k(); return m;
}
