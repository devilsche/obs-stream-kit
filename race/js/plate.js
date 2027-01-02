/* Race – Bühne auf einer Strecke, die noch nicht geladen ist: das Auto steht auf ihrem Rundumbild (models/track-<id>-plate.webp, scripts/build_race_clips.mjs), mit ihrer Sonne und ihren Spiegelungen.
 *   createPlate({ T, shadow }) → { scene, on, set(strecke | null), hold(modell) }      T = geladene Strecke, auf der das Auto wirklich steht; hold() je Bild: Licht folgt dem Auto
 * Das Bild liegt auf einer Ebene am Boden und ab REACH Metern auf einer Kuppel, deshalb passt es aus jeder Richtung und die Kamera darf kreisen.
 * DRY.value = 1: keine Tropfen und Wischer, obwohl die geladene Strecke nass ist */
import * as THREE from 'three';
import { PLATES, PLATE_GAIN as GAIN, PLATE_EYE as EYE } from './plates.js';
import { DRY, WX } from './weather.js';
const REACH = 46, I = 4, Q = 0.5;   // Standplatz des Autos in Metern wie in main.js (car.place)
// Achsen der Fahrbahn am Standplatz: rechts, oben, vorn und der Punkt selbst
function spot(T) {
  const at = (q) => new THREE.Vector3(T.X[I] - T.TZ[I] * q, T.surf(I, q), T.Z[I] + T.TX[I] * q), f = new THREE.Vector3(T.TX[I], (T.surf(I + 3, Q) - T.surf(I - 3 + T.N, Q)) / (6 * T.ds), T.TZ[I]).normalize(), s = at(Q + 0.8).sub(at(Q - 0.8)).normalize(), u = s.clone().cross(f); if (u.y < 0) u.negate(); u.normalize(); s.crossVectors(u, f).normalize();
  return { m: new THREE.Matrix4().makeBasis(s, u, f), p: at(Q) };
}
export function createPlate({ T, shadow }) {
  const scene = new THREE.Scene(), home = spot(T), sun = new THREE.DirectionalLight(0xffffff, 1), dir = new THREE.Vector3(0, 1, 0), R = 15, none = new THREE.DataTexture(new Uint8Array([20, 20, 24, 255]), 1, 1); none.needsUpdate = true;
  scene.userData.plate = true; scene.fog = new THREE.FogExp2(0x888888, 0.00001); sun.castShadow = true; sun.shadow.mapSize.set(shadow, shadow); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 10, far: 420 });
  const u = { t: { value: none }, home: { value: new THREE.Matrix3() }, away: { value: new THREE.Matrix3() }, o: { value: home.p } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; uniform sampler2D t; uniform mat3 home, away; uniform vec3 o;
      void main(){ vec3 c = transpose(home) * (cameraPosition - o), d = normalize(transpose(home) * (w - cameraPosition)), e = vec3(0., ${EYE.toFixed(2)}, 0.), h; float k = d.y < -1e-4 ? -c.y / d.y : 1e9; h = c + d * min(k, 1e6);
        if (k > 1e8 || length(h.xz) > ${REACH.toFixed(1)}) { vec3 q = c - vec3(0., 0., 0.); float b = dot(q, d); h = q + d * (-b + sqrt(max(0., b * b - dot(q, q) + ${(REACH * REACH).toFixed(1)}))); }
        vec3 v = normalize(away * (h - e)); gl_FragColor = vec4(texture2D(t, vec2(atan(v.z, v.x) / 6.2831853 + .5, asin(clamp(v.y, -1., 1.)) / 3.14159265 + .5)).rgb * ${GAIN.toFixed(2)}, 1.); }` })); dome.frustumCulled = false; dome.renderOrder = -10; dome.position.copy(home.p);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(28, 28).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.5, depthWrite: false })); catcher.receiveShadow = true; catcher.renderOrder = -9; catcher.quaternion.setFromRotationMatrix(home.m); catcher.position.copy(home.p).addScaledVector(new THREE.Vector3().setFromMatrixColumn(home.m, 1), 0.012);
  // Schatten unter dem Wagenboden: das Himmelslicht kommt dort nicht hin
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; void main(){ vec2 q = max(abs(v) - vec2(.52, .74), 0.) / vec2(.48, .26); gl_FragColor = vec4(0., 0., 0., .8 * pow(max(0., 1. - length(q)), 2.)); }' })); pool.renderOrder = -8; pool.quaternion.copy(catcher.quaternion); pool.position.copy(catcher.position);
  scene.add(dome, catcher, pool, sun, sun.target); let on = false, run = 0, env = null, pic = null;
  const clear = () => { env?.dispose(); pic?.dispose(); env = pic = null; u.t.value = none; scene.environment = null; };
  return {
    scene, get on() { return on; },
    async set(t, renderer) {
      const n = ++run; if (!t || !PLATES[t.id]) { on = false; DRY.value = 0; clear(); return; }
      let p; try { p = await new THREE.TextureLoader().loadAsync(`models/track-${t.id}-plate.webp`); } catch { return; } if (n !== run) { p.dispose(); return; }
      clear(); const d = PLATES[t.id], far = spot(t), turn = home.m.clone().multiply(far.m.clone().transpose()); pic = p; p.colorSpace = THREE.SRGBColorSpace; p.mapping = THREE.EquirectangularReflectionMapping; p.generateMipmaps = false; p.minFilter = THREE.LinearFilter; p.wrapS = THREE.RepeatWrapping;
      const pm = new THREE.PMREMGenerator(renderer); env = pm.fromEquirectangular(p); pm.dispose(); scene.environment = env.texture; scene.environmentIntensity = GAIN * 0.9; scene.environmentRotation.setFromRotationMatrix(turn);
      u.t.value = p; u.home.value.setFromMatrix4(home.m); u.away.value.setFromMatrix4(far.m); dir.set(...d.sun).normalize().transformDirection(turn); sun.color.setRGB(...d.light); sun.intensity = d.power; catcher.material.opacity = t.wet ? 0.18 : 0.62; DRY.value = WX.wet && !t.wet ? 1 : 0; on = true;
    },
    hold(model) { if (model.root.parent !== scene) scene.add(model.root); const b = model.tpl.box; pool.scale.set(b.x * 2 + 0.7, 1, b.z1 - b.z0 + 0.7); sun.target.position.copy(home.p); sun.position.copy(home.p).addScaledVector(dir, 200); }
  };
}
