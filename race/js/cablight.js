/* Race – Licht im Innenraum: Himmel durch Front- und Seitenscheiben. Die Umgebungskarte weiß nichts vom Dach und die Verschattung (ao.js) nimmt
 * innen fast alles weg; ohne dieses Licht bleiben von Schaltern, Düsen und Nähten nur die hellen Aufdrucke übrig.
 *   windowLight(mat, anteil)  Material empfängt das Fensterlicht (nur nahe der Kamera, also im eigenen Cockpit)
 *   setWindow(wurzel, stärke) je Bild: Lage des Autos, Stärke 0..1 (Tunnel, Außenansicht = 0) */
import * as THREE from 'three';
const U = { cabK: { value: 0 }, cabF: { value: new THREE.Vector3(0, 0, 1) }, cabU: { value: new THREE.Vector3(0, 1, 0) } };
export function setWindow(root, k) { U.cabK.value = k; if (root && k > 0) { U.cabF.value.set(0, 0, 1).applyQuaternion(root.quaternion); U.cabU.value.set(0, 1, 0).applyQuaternion(root.quaternion); } }
export function windowLight(m, gain = 1) {
  if (m.userData.cabLit) return m; m.userData.cabLit = true; const f = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'), k = own ? m.customProgramCacheKey.bind(m) : () => '';
  m.onBeforeCompile = (s, r) => {
    if (own) f.call(m, s, r); Object.assign(s.uniforms, U, { cabG: { value: gain } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float cabK, cabG; uniform vec3 cabF, cabU; float cabA = 1.;')
      .replace('vec3 totalDiffuse =', `
        { float near = cabK * cabG * (1. - smoothstep(1.25, 1.9, length(vViewPosition))); if (near > 0.) {
          vec3 F = (viewMatrix * vec4(cabF, 0.)).xyz, Up = (viewMatrix * vec4(cabU, 0.)).xyz, R = cross(F, Up), W = normalize(F * .72 + Up * .7), N = normalize(normal), E = normalize(vViewPosition), H = reflect(-E, N);
          float front = pow(saturate((dot(N, W) + .35) / 1.35), 1.6), side = pow(abs(dot(N, R)), 2.) * .3, low = -dot(-vViewPosition, Up), open = mix(.22, 1., sqrt(saturate(cabA))) * mix(1., .3, smoothstep(.34, .85, low));   // unter dem Armaturenbrett kommt kaum etwas an
         
          // auch schwarzer Kunststoff wirft gut drei Prozent zurück, viele Modelle liegen weit darunter
          vec3 body = max(material.diffuseContribution, vec3(.034) * (1. - material.metalness)); body /= 1. + 3.2 * dot(body, vec3(.3, .5, .2));   // helle Flächen überstrahlen sonst
          reflectedLight.indirectDiffuse += body * RECIPROCAL_PI * vec3(.93, .98, 1.06) * (front + side + .1) * open * near * 7.;
          // breiter Glanz der Scheibe auf Kunststoff und Leder, scharf auf Glas und Chrom
          float q = mix(90., 3., sqrt(material.roughness)), g = pow(saturate(dot(H, W)), q) + .35 * pow(abs(dot(H, R)), q + 4.), fr = pow(1. - saturate(dot(N, E)), 5.);
          reflectedLight.indirectSpecular += min(vec3(.55), (material.specularColorBlended + (1. - material.roughness) * fr * .5) * vec3(.95, .99, 1.05) * g * open * near * mix(1.6, 2., material.roughness)); } }
        vec3 totalDiffuse =`);
  };
  m.customProgramCacheKey = () => 'cab' + k(); return m;
}
