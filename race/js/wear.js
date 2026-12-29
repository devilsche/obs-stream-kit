/* Race – Gebrauchsspuren der PUBG-Fahrzeuge: Staub von unten her, stumpfer Lack, Rost an Unterkanten und einzelne Abplatzer.
 *   wear(material, stärke 0…1, { wheel })   nach allen anderen Eingriffen ins Material aufrufen
 * Rechnet aus der Lage am unverformten Auto (Meter), braucht also keine Bilder; Räder nur Staub, denn sie drehen sich. */
export function wear(m, a, { wheel = false } = {}) {
  const role = m.userData.role; if (!a || m.userData.inner || /^(glass|clear|mirror|red|tail|orange)$/.test(role)) return m;
  const paint = role === 'paint', own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'), f = m.onBeforeCompile, k = own ? m.customProgramCacheKey.bind(m) : () => '';
  m.onBeforeCompile = (s, r) => {
    if (own) f.call(m, s, r); s.uniforms.wrA = { value: a };   // als Zahl, nicht im Code: sonst bräuchte jedes Auto eigene Shader
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wrP; varying float wrU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwrP = position; wrU = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 wrP; varying float wrU; uniform float wrA; float wrD, wrR;
      float wrH(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float wrN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(wrH(i), wrH(i + vec3(1, 0, 0)), f.x), mix(wrH(i + vec3(0, 1, 0)), wrH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(wrH(i + vec3(0, 0, 1)), wrH(i + vec3(1, 0, 1)), f.x), mix(wrH(i + vec3(0, 1, 1)), wrH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      { float n = wrN(wrP * 2.6 + 7.) * .6 + wrN(wrP * 9.) * .4, g = wrN(wrP * 34.);
        ${wheel ? 'wrD = smoothstep(.25, .85, n * .7 + g * .3) * .42 + .1; wrR = 0.;' : `wrD = clamp((1. - smoothstep(.22, .95, wrP.y + (n - .5) * .5)) * .75 + smoothstep(.55, 1., wrU) * n * .3 + n * .1, 0., 1.) * (.75 + .5 * g);
        wrR = ${paint ? 'smoothstep(.0, .07, n * .55 + g * .3 + wrN(wrP * 85.) * .15 - .72 + .13 * (1. - smoothstep(.28, .62, wrP.y)))' : '0.'};`}
        wrD *= wrA; wrR *= wrA;
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.085, .03, .014), vec3(.19, .075, .03), g), wrR);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.235, .165, .105), wrD * ${paint || wheel ? '.42' : '.24'});
        roughnessFactor = mix(roughnessFactor, .88, max(wrD * ${paint ? '.6' : '.5'}, wrR)); metalnessFactor *= 1. - max(wrD * .6, wrR); }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat *= (1. - .25 * wrA) * (1. - max(wrD * .9, wrR)); material.clearcoatRoughness = mix(material.clearcoatRoughness, .22, wrA * .7);\n#endif`);
  };
  m.customProgramCacheKey = () => 'wear' + (wheel ? 'w' : '') + (paint ? 'p' : '') + k(); return m;
}
