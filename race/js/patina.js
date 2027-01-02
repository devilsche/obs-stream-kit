/* Race – altes Metall für Modelle ohne Bilder (Buggy) und abgenutzten Lack (UAZ): abgeplatzter Lack mit Rost darunter und blanker, angelaufener Stahl aus Fotos (Poly Haven, CC0),
 * aus drei Richtungen aufgelegt wie die Stoffe in cabin.js. assets/metal_flake.webp: R, G = Relief, B = Rang 0…1, ab wann eine Stelle rostet; assets/metal_rust.webp = Farbe des Rosts.
 *   ready()         Bilder laden (einmal, nur für Autos mit spec.patina)
 *   patina(mat, art)     nach allen anderen Eingriffen ins Material aufrufen; Werkstoffe nach Namen, übrige bleiben, wie sie sind */
import * as THREE from 'three';
// [Kachel in m, Anteil Rost 0…1, zusätzlich unten, Rauheit und Metall des heilen Teils, Helligkeit des Rosts, Relief]
const LOOK = [[/lack/, [0.95, 0.13, 0.2, 0.34, 0.25, 0.9, 0.8]], [/auspuff/, [0.34, 0.5, 0, 0.42, 0.85, 0.85, 1]], [/rohr|bruecke|lenker/, [0.42, 0.2, 0.12, 0.5, 0.3, 0.75, 1]], [/motor2?$|guss|topf|boden|fass/, [0.5, 0.16, 0.08, 0.55, 0.6, 0.6, 0.9]], [/schale|innen|daempfer|felge|stern/, [0.45, 0.22, 0.05, 0.5, 0.5, 0.7, 0.8]]];
// 'worn' (UAZ): ein altes Dienstfahrzeug, kein Wrack – abgeplatzt vor allem unten und an wenigen Stellen oben; Radschrauben und Felgen angelaufen
const WORN = [[/lack|Paint_body/, [1.15, 0.055, 0.24, 0.5, 0.15, 0.62, 0.5]], [/Pain_bump|stossstange/, [0.5, 0.2, 0.05, 0.42, 0.5, 0.6, 0.8]], [/leiter|^material$|Chrome/, [0.4, 0.26, 0.1, 0.6, 0.35, 0.6, 0.7]]];
const T = {}; let job;
export const ready = () => (job ||= Promise.all(['flake', 'rust'].map(async (k) => { const t = await new THREE.TextureLoader().loadAsync(`assets/metal_${k}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (k === 'rust') t.colorSpace = THREE.SRGBColorSpace; T[k] = t; })));
export function patina(m, kind) {
  const L = (kind === 'worn' ? WORN : LOOK).find(([r]) => r.test(m.name))?.[1]; if (!L || !T.flake || m.userData.cabin) return m;
  const own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'), f = m.onBeforeCompile, k = own ? m.customProgramCacheKey.bind(m) : () => '';
  m.onBeforeCompile = (s, r) => {
    if (own) f.call(m, s, r); s.uniforms.ptF = { value: T.flake }; s.uniforms.ptR = { value: T.rust }; s.uniforms.ptA = { value: new THREE.Vector4(1 / L[0], L[1], L[2], L[3]) }; s.uniforms.ptB = { value: new THREE.Vector3(L[4], L[5], L[6]) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 ptP, ptN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nptP = position; ptN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D ptF, ptR; uniform vec4 ptA; uniform vec3 ptB; uniform mat3 normalMatrix; varying vec3 ptP, ptN; vec3 ptD; float ptK;')
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      { vec3 w = pow(abs(normalize(ptN)), vec3(6.)); w /= w.x + w.y + w.z; vec3 q = ptP * ptA.x + vec3(.13, .37, .71), a = texture2D(ptF, q.zy).rgb, b = texture2D(ptF, q.xz).rgb, c = texture2D(ptF, q.xy).rgb;
        float h = a.z * w.x + b.z * w.y + c.z * w.z, big = sin(ptP.x * 3.1 + ptP.z * 2.3 + 1.) * sin(ptP.y * 4.3 - ptP.z * 3.7) * .5 + .5, need = clamp(ptA.y * (.35 + 1.3 * big) + ptA.z * (1. - smoothstep(.25, .6, ptP.y)), 0., .95), e = fwidth(h) + .025;
        ptK = smoothstep(1. - need - e, 1. - need + e, h); float rim = smoothstep(1. - need - .09, 1. - need, h) * (1. - ptK);
        vec3 ro = texture2D(ptR, q.zy * 1.7).rgb * w.x + texture2D(ptR, q.xz * 1.7).rgb * w.y + texture2D(ptR, q.xy * 1.7).rgb * w.z;
        diffuseColor.rgb = mix(diffuseColor.rgb * (.86 + .28 * h) * (1. - .35 * rim), ro * ptB.y * (.55 + .7 * h), ptK);
        roughnessFactor = mix(ptA.w + (h - .5) * .16 + rim * .15, .86, ptK); metalnessFactor = mix(ptB.x, .15, ptK);
        ptD = (vec3(0., a.y - .5, a.x - .5) * w.x + vec3(b.x - .5, 0., b.y - .5) * w.y + vec3(c.x - .5, c.y - .5, 0.) * w.z) * ptB.z * (.35 + .9 * ptK + rim); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + normalMatrix * ptD * 1.6);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat *= 1. - ptK;\n#endif');
  };
  m.customProgramCacheKey = () => 'patina' + k(); return m;
}
