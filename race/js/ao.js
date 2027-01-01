/* Race – Tiefe der Automodelle zur Laufzeit: liest die beim Bauen gerechnete Verschattung (Punktattribut _AO, zwei Bytes für Vorder- und
 * Rückseite, scripts/race_ao.mjs) und dämpft damit Himmelslicht und Spiegelung stark, die Sonne nur leicht.
 *   ao(mat, geo, { wheel, bus })   ohne Attribut im Netz bleibt das Aussehen, wie es ist
 * Rad, Innenraum und „ohne Attribut“ sind Schalterwerte (aoK), keine eigenen Fassungen: jeder zusätzliche Shader verlängert das Laden.
 * wheel: Räder drehen sich, darum kommt der Radlauf über ihrer oberen Hälfte aus der Lage in der Welt dazu.
 * bus:   Unilack der Bullis – leicht welliges Blech und Straßenstaub an der Unterkante statt glatter Kunststoffhaut. */
import { windowLight } from './cablight.js';
export function ao(m, geo, { wheel = false, bus = false } = {}) {
  const has = !!geo.attributes._ao; if (/^(glass|clear|mirror)$/.test(m.userData.role)) return m;
  const paint = m.userData.role === 'paint', skin = has && bus && paint && !wheel, lit = !paint && !wheel && windowLight(m), inner = !!m.userData.inner, f = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'), k = own ? m.customProgramCacheKey.bind(m) : () => '';
  if (skin) { m.metalness = 0.06; m.roughness = 0.42; m.clearcoat = 0.85; m.clearcoatRoughness = 0.07; }
  m.onBeforeCompile = (s, r) => {
    if (own) f.call(m, s, r); s.uniforms.aoK = { value: [has ? 1 : 0, wheel ? 1 : 0, inner ? 1 : 0] };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 _ao; varying vec2 vAo; uniform vec3 aoK;${skin ? ' varying vec3 aoP;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvAo = mix(vec2(1.), _ao, aoK.x);${skin ? ' aoP = position;' : ''}`);
    // Räder: oben im Radlauf dunkel, unten am Boden ein schmaler Rand
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nif (aoK.x * aoK.y > .5) { float h = ((modelMatrix * vec4(transformed, 1.)).y - (modelMatrix * vec4(0., 0., 0., 1.)).y) / .33; vAo *= (1. - .5 * smoothstep(-.1, .95, h)) * mix(.45, 1., smoothstep(-1.02, -.8, h)); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vAo; uniform vec3 aoK;${skin ? ' varying vec3 aoP;' : ''}${lit ? '' : ' float cabA;'}`)
      .replace('#include <aomap_fragment>', `
        { float a = clamp(gl_FrontFacing ? vAo.x : vAo.y, 0., 1.); cabA = a; if (aoK.z > .5) a = mix(.16, 1., a);
          reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion(a, material.diffuseContribution);
          reflectedLight.indirectSpecular *= computeMultiBounceOcclusion(computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), a, material.roughness), material.specularColorBlended);
          #ifdef USE_CLEARCOAT
            clearcoatSpecularIndirect *= computeSpecularOcclusion(saturate(dot(geometryClearcoatNormal, geometryViewDir)), a, material.clearcoatRoughness);
          #endif
          float sun = mix(.5, 1., smoothstep(0., .55, a)); reflectedLight.directDiffuse *= sun; reflectedLight.directSpecular *= sun; }`);
    if (skin) s.fragmentShader = s.fragmentShader
      // Straßenstaub: unten matter und eine Spur grauer
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat aoD = (1. - smoothstep(.3, .78, aoP.y + .05 * sin(aoP.z * 7.) * sin(aoP.z * 2.3 + 1.))) * .5; roughnessFactor = mix(roughnessFactor, .8, aoD); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .115, .095), aoD * .42);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat *= 1. - aoD * .8;\n#endif')
      // Blech ist nie ganz eben: das Spiegelbild wellt sich, die Farbe darunter kaum
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\n { vec3 q = aoP; vec3 g = vec3(cos(q.y * 23. + q.z * 5.) + .6 * cos(q.x * 41. + 2.), cos(q.y * 17. - q.z * 9. + 1.) + .7 * cos(q.y * 47. + q.x * 13.), cos(q.z * 13. + q.y * 11.) + .7 * cos(q.z * 37. - q.y * 19.)); clearcoatNormal = normalize(clearcoatNormal + (viewMatrix * vec4(g, 0.)).xyz * .0055); }\n#endif');
  };
  m.customProgramCacheKey = () => 'ao' + (skin ? 'b' : '') + k(); return m;
}
