/* Race – Gebrauchsspuren der PUBG-Fahrzeuge: Staub von unten her, stumpfer Lack, Rost an Unterkanten und einzelne Abplatzer.
 *   wear(material, stärke 0…1, { wheel, rust, oxid })   rust 0…1 = zusätzlich großflächig abgewetzt wie die Originale im Spiel (specs.js: rust), oxid 0…1 = Lack unten und am Heck rötlich ausgeblichen; nach allen anderen Eingriffen ins Material aufrufen
 * Rechnet aus der Lage am unverformten Auto (Meter), braucht also keine Bilder; Räder nur Staub, denn sie drehen sich. */
export function wear(m, a, { wheel = false, rust = 0, oxid = 0 } = {}) {
  const role = m.userData.role; if (!a || m.userData.inner || /^(glass|clear|mirror|red|tail|orange)$/.test(role)) return m;
  const paint = role === 'paint', own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'), f = m.onBeforeCompile, k = own ? m.customProgramCacheKey.bind(m) : () => '';
  m.onBeforeCompile = (s, r) => {
    if (own) f.call(m, s, r); s.uniforms.wrA = { value: a }; if (rust) { s.uniforms.wrB = { value: rust }; s.uniforms.wrC = { value: oxid }; }   // als Zahl, nicht im Code: sonst bräuchte jedes Auto eigene Shader
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wrP; varying float wrU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwrP = position; wrU = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 wrP; varying float wrU; uniform float wrA${rust ? ', wrB, wrC' : ''}; float wrD, wrR;
      float wrH(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float wrN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(wrH(i), wrH(i + vec3(1, 0, 0)), f.x), mix(wrH(i + vec3(0, 1, 0)), wrH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(wrH(i + vec3(0, 0, 1)), wrH(i + vec3(1, 0, 1)), f.x), mix(wrH(i + vec3(0, 1, 1)), wrH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      { float n = wrN(wrP * 2.6 + 7.) * .6 + wrN(wrP * 9.) * .4, g = wrN(wrP * 34.);
        ${wheel ? 'wrD = smoothstep(.25, .85, n * .7 + g * .3) * .42 + .1; wrR = 0.;' : `wrD = clamp((1. - smoothstep(.22, .95, wrP.y + (n - .5) * .5)) * .75 + smoothstep(.55, 1., wrU) * n * .3 + n * .1, 0., 1.) * (.75 + .5 * g);
        wrR = ${paint ? 'smoothstep(.0, .07, n * .55 + g * .3 + wrN(wrP * 85.) * .15 - .72 + .13 * (1. - smoothstep(.28, .62, wrP.y)))' : '0.'};`}
        wrD *= wrA; wrR *= wrA;
        ${rust && !wheel ? `{ vec3 q = wrP * vec3(1., 1.25, .8); float e = wrN(q * 1.9 + 11.) * .46 + wrN(q * 6.3) * .3 + wrN(q * 21.) * .16 + wrN(q * 75.) * .14, lo = 1. - smoothstep(.2, .62, wrP.y), kr = wrN(wrP * vec3(140., 26., 9.));
          ${paint ? `{ float u = wrP.y + (n - .5) * .16, hk = smoothstep(-1.1, -1.75, wrP.z), vo = smoothstep(1.9, 2.15, wrP.z) * .4; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.95, .44, .3) + vec3(.03, .004, 0.), wrC * clamp((1. - smoothstep(.56, .68, u)) * max(hk, vo) + (1. - smoothstep(.4, .56, u)) * .4, 0., .9) * (1. - smoothstep(.3, .8, wrU))); }
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.66, .58, .5) + .006, smoothstep(.36, .66, e + lo * .12) * .75 * wrB);
          float ab = smoothstep(.0, .045, e - .625 + .075 * lo + .03 * smoothstep(.6, .9, kr)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.05, .034, .026), vec3(.125, .082, .056), g), ab * .84 * wrB); wrR = max(wrR * .8, ab * .7 * wrB);`
          : `if (metalnessFactor > .2) { float ab = smoothstep(.5, .72, e + .1 * (g - .5)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.11, .055, .03), vec3(.24, .17, .125), g), ab * .5 * wrB); roughnessFactor = mix(roughnessFactor, .8, ab * .6 * wrB); }`} }` : ''}
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.085, .03, .014), vec3(.19, .075, .03), g), wrR);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.235, .165, .105), wrD * ${wheel && rust ? '1.05' : paint || wheel ? '.42' : '.24'});
        roughnessFactor = mix(roughnessFactor, .88, max(wrD * ${paint ? '.6' : '.5'}, wrR)); metalnessFactor *= 1. - max(wrD * .6, wrR); }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat *= (1. - .25 * wrA) * (1. - max(wrD * .9, wrR)); material.clearcoatRoughness = mix(material.clearcoatRoughness, .22, wrA * .7);\n#endif`);
  };
  m.customProgramCacheKey = () => 'wear' + (rust ? 'b' : '') + (wheel ? 'w' : '') + (paint ? 'p' : '') + k(); return m;
}
