/* Car Drive: realistisches Licht je Strecke (nur Themen mit look in js/car-track-themes.js; alle anderen bleiben, wie sie sind).
 *
 *   var L = CarDriveLight.create(THREE, renderer, scene)      einmal, vor dem ersten Bild
 *   L.apply(trackRes, 'low' | 'medium' | 'high')   nach trackRes.applyEnv: Himmel der Strecke als Umgebungslicht und
 *                      Spiegelung, eine Sonne in Richtung der Foto-Sonne; ab medium Schatten. → true, wenn das Thema look hat
 *   L.ready            Promise: Himmel geladen
 *   L.car(holder)      Auto wirft und bekommt Schatten (je neuem Auto)
 *   L.bake(cam)        Kulissen-Schatten einmal rechnen (hinter dem Ladebalken, wenn alle Modelle stehen)
 *   L.update(x, z)     je Bild: Schattenausschnitt der Autos um das eigene Auto
 *   L.sun()            { dir, color, shaft, map() } der Sonne (js/car-drive-detail.js, js/car-drive-grass.js) oder null
 *   L.clear()          alles zurück (vor trackRes.dispose)
 *
 * Schatten in zwei Karten: die Kulisse steht still und wird je Rennen EINMAL über die ganze Strecke gerechnet, je Bild
 * nur die Autos in einem kleinen Ausschnitt. Beide wirken auf dieselbe Sonne: das zweite Licht hat Stärke 0 und liefert
 * nur seine Schattenkarte (Ergänzung in ShaderChunk.lights_fragment_begin).
 */
(function (root) {
  'use strict';
  var LEVEL = { low: null, medium: { fix: 4096, car: 1024, soft: 1 }, high: { fix: 8192, car: 2048, soft: 2 } };
  var CAR_BOX = 17, SUN_DIST = 260;

  var BASE = (function () { var s = root.document && document.currentScript && document.currentScript.src || '', m = /^(.*\/)js\/[^/]*$/.exec(s); return m ? m[1] : null; })();
  var patched = false;
  function patch(THREE) {
    if (patched) return;
    patched = true;
    var C = THREE.ShaderChunk;
    C.shadowmap_pars_fragment += '\n#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1\n' +
      'float cdTap( sampler2D m, vec2 size, vec2 uv, float z ) {\n' +
      '  vec2 p = uv * size - 0.5, f = fract( p ), b = ( floor( p ) + 0.5 ) / size, t = 1.0 / size;\n' +
      '  vec4 s = vec4( unpackRGBAToDepth( texture2D( m, b ) ), unpackRGBAToDepth( texture2D( m, b + vec2( t.x, 0.0 ) ) ),\n' +
      '    unpackRGBAToDepth( texture2D( m, b + vec2( 0.0, t.y ) ) ), unpackRGBAToDepth( texture2D( m, b + t ) ) );\n' +
      '  s = step( vec4( z ), s );\n  return mix( mix( s.x, s.y, f.x ), mix( s.z, s.w, f.x ), f.y );\n}\n' +
      'float cdShadow( sampler2D m, vec2 size, float bias, float soft, vec4 c ) {\n' +
      '  vec3 p = c.xyz / c.w; p.z += bias;\n' +
      '  if ( p.x <= 0.002 || p.x >= 0.998 || p.y <= 0.002 || p.y >= 0.998 || p.z >= 1.0 ) return 1.0;\n' +
      '  if ( soft < 1.5 ) return cdTap( m, size, p.xy, p.z );\n' +
      '  vec2 o = 0.9 / size;\n' +
      '  return 0.25 * ( cdTap( m, size, p.xy + o * vec2( -1.0, -0.4 ), p.z ) + cdTap( m, size, p.xy + o * vec2( 0.4, -1.0 ), p.z )\n' +
      '    + cdTap( m, size, p.xy + o * vec2( 1.0, 0.4 ), p.z ) + cdTap( m, size, p.xy + o * vec2( -0.4, 1.0 ), p.z ) );\n}\n#endif\n';
    var from = /directLight\.color \*= all\( bvec2\( directLight\.visible, receiveShadow \) \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/;
    if (!from.test(C.lights_fragment_begin)) { console.warn('[car-drive] shadow hook not found'); return; }
    // nur Licht 0 (Sonne) bekommt Schatten – aus beiden Karten; Licht 1 hat Stärke 0
    C.lights_fragment_begin = C.lights_fragment_begin.replace(from,
      '#if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1\n' +
      'if ( receiveShadow && dot( geometry.normal, directLight.direction ) > 0.0 ) directLight.color *= min(\n' +
      '  cdShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] ),\n' +
      '  cdShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ) );\n' +
      '#endif');
  }

  function create(THREE, renderer, scene) {
    patch(THREE);
    var pm = null, st = null, env0 = scene.environment, L = { ready: Promise.resolve(), level: null };
    renderer.shadowMap.type = THREE.PCFShadowMap;

    // Foto-Himmel → Umgebung: obere Hälfte aus dem Bild (helle Stellen über Weiß hinaus angehoben, ein JPG kennt keine
    // Sonne), untere Hälfte Boden der Strecke; daraus Spiegelung und Umgebungslicht
    // hdr = assets/textures/sky/<name>_env.png (scripts/build_sky_env.py): echte Helligkeiten, oben Mantisse, unten Exponent
    function skyEnv(img, look, rot, hdr) {
      var W = 512, H = 256, cv = root.document.createElement('canvas'); cv.width = W; cv.height = hdr ? 2 * H : H;
      var x = cv.getContext('2d'); x.drawImage(hdr || img, 0, 0, W, cv.height);
      var d = x.getImageData(0, 0, W, cv.height).data, out = new Float32Array(W * H * 4), g = new THREE.Color(look.bounce).convertSRGBToLinear();
      var sh = Math.round(rot / (2 * Math.PI) * W);       // Himmelskugel zeigt das Bild von innen = gespiegelt
      function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
      for (var j = 0; j < H; j++) for (var i = 0; i < W; i++) {
        var s = (j * W + ((W - 1 - i - sh) % W + W) % W) * 4, o = ((H - 1 - j) * W + i) * 4, r = lin(d[s]), gg = lin(d[s + 1]), b = lin(d[s + 2]);
        if (hdr) { var ex = Math.pow(2, d[s + W * H * 4] - 128) / 255; r = d[s] * ex; gg = d[s + 1] * ex; b = d[s + 2] * ex; }
        var lum = 0.21 * r + 0.72 * gg + 0.07 * b, k = look.sky * (hdr ? 1 : 1 + 5 * Math.pow(Math.max(0, lum - 0.55) / 0.45, 2));
        var dn = Math.max(0, Math.min(1, (j - H / 2 + 2) / 6));
        out[o] = r * k * (1 - dn) + g.r * dn; out[o + 1] = gg * k * (1 - dn) + g.g * dn; out[o + 2] = b * k * (1 - dn) + g.b * dn; out[o + 3] = 1;
      }
      var t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.FloatType);
      t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
      pm = pm || new THREE.PMREMGenerator(renderer);
      var rt = pm.fromEquirectangular(t); t.dispose();
      return rt;
    }

    // fehlt die Datei: null, dann wird das JPG angehoben wie bisher
    function hdrSky(name) {
      if (!BASE || !name) return Promise.resolve(null);
      return new Promise(function (r) { var i = new Image(); i.onload = function () { r(i); }; i.onerror = function () { r(null); }; i.src = BASE + 'assets/textures/sky/' + name + '_env.png'; });
    }
    L.sun = function () {
      if (!st) return null;
      var my = st, k = st.res.theme.look;
      return { dir: st.dir.clone(), color: k.sun, shaft: st.res.theme.indoor ? 0 : k.shaft != null ? k.shaft : 0.22,
        map: function () { return st === my && my.baked && my.sun.shadow.map ? { texture: my.sun.shadow.map.texture, matrix: my.sun.shadow.matrix } : null; } };
    };
    function light(size, soft, bias, nb) {
      return function (l) {
        l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.radius = soft; l.shadow.bias = bias; l.shadow.normalBias = nb;
        if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; }
      };
    }
    L.apply = function (res, level) {
      L.clear();
      var look = res.theme && res.theme.look;
      if (!look || (!res.skyImage && !res.theme.indoor)) { L.ready = Promise.resolve(); return false; }
      var dirs = scene.children.filter(function (l) { return l.isDirectionalLight; }), hemi = scene.children.filter(function (l) { return l.isHemisphereLight; });
      var sun = dirs[0], aux = dirs[1], dir;
      if (res.theme.indoor) dir = new THREE.Vector3().fromArray(look.dir).normalize();
      else {
      var u = look.sunUV[0] * 2 * Math.PI, v = look.sunUV[1] * Math.PI, rot = look.skyRot || res.theme.skyRot || 0;
      dir = new THREE.Vector3(-Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v)).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      // tief stehende Sonne: Licht etwas steiler als im Foto, sonst läge die ganze Strecke im Schatten
      if (look.minElev && dir.y < Math.sin(look.minElev)) { var hl = Math.cos(look.minElev) / Math.hypot(dir.x, dir.z); dir.set(dir.x * hl, Math.sin(look.minElev), dir.z * hl); }
      }
      var cfg = LEVEL[level] || null;
      st = { res: res, sun: sun, aux: aux, dir: dir, cfg: cfg, rt: null, cast: [], bright: dirs.concat(hemi).map(function (l) { return [l, l.visible]; }), en: renderer.shadowMap.enabled };
      sun.color.set(look.sun); sun.intensity = look.sunK; sun.position.copy(dir).multiplyScalar(SUN_DIST);
      hemi.forEach(function (l) { l.intensity = look.hemiK; });
      aux.intensity = 0;
      dirs.slice(1).forEach(function (l) { l.visible = false; });
      if (cfg) {
        renderer.shadowMap.enabled = true; aux.visible = true;
        var max = renderer.capabilities.maxTextureSize, fix = Math.min(cfg.fix, max);
        light(fix, cfg.soft, -0.0003, 0.12)(sun); light(Math.min(cfg.car, max), cfg.soft, -0.0004, 0.012)(aux);   // klein halten: sonst löst sich der Schatten vom Reifen
        sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = false;
        scene.add(sun.target); scene.add(aux.target);
        fit(sun, res);
        var c = aux.shadow.camera; c.left = c.bottom = -CAR_BOX; c.right = c.top = CAR_BOX; c.near = 10; c.far = 80; c.updateProjectionMatrix();
      }
      // Aufkleber auf dem Asphalt (Flicken, Gummi): matt, sonst spiegeln sie den hellen Himmel als blaue Flächen
      res.group.traverse(function (o) { var m = o.material; if (o.userData.surface && m && m.polygonOffset && m.roughness != null) { m.roughness = 1; m.envMapIntensity = 0.15; } });
      var my = st;
      L.level = level;
      L.ready = !res.skyImage ? Promise.resolve() : Promise.all([res.skyImage, hdrSky(res.theme.skyImage)]).then(function (im) {
        var img = im[0];
        if (st !== my || !img) return;
        my.rt = skyEnv(img, look, rot, im[1]); scene.environment = my.rt.texture;
      }, function () { /* ohne Foto: Studio-Umgebung bleibt */ });
      return true;
    };
    // Schattenkamera der Sonne genau um die Strecke legen (Rand 34 m, Höhe bis 30 m über dem Gelände)
    function fit(sun, res) {
      var P = res.P, b = new THREE.Box3(), p = new THREE.Vector3(), q = new THREE.Box3(), c = new THREE.Vector3(), cam = sun.shadow.camera;
      P.forEach(function (a) { b.expandByPoint(p.set(a.x, 0, a.z)); });
      b.getCenter(c); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(st.dir, SUN_DIST);
      var o = new THREE.Object3D(), m = new THREE.Matrix4(); o.position.copy(sun.position); m.lookAt(o.position, c, o.up); m.setPosition(o.position); m.invert();
      P.forEach(function (a) { var h = res.heightAt(a.x, a.z); [[-34, -34], [34, -34], [-34, 34], [34, 34]].forEach(function (e) { [-6, 30].forEach(function (y) { q.expandByPoint(p.set(a.x + e[0], h + y, a.z + e[1]).applyMatrix4(m)); }); }); });
      cam.left = q.min.x; cam.right = q.max.x; cam.bottom = q.min.y; cam.top = q.max.y; cam.near = Math.max(1, -q.max.z - 120); cam.far = -q.min.z + 20;
      cam.updateProjectionMatrix();
      st.texel = Math.max(cam.right - cam.left, cam.top - cam.bottom) / sun.shadow.mapSize.x;
    }
    function opaque(o) {
      var m = Array.isArray(o.material) ? o.material[0] : o.material;
      return o.isMesh && m && m.visible !== false && !m.isShaderMaterial && !m.isMeshBasicMaterial && !(m.transparent && !(m.alphaTest > 0));
    }
    L.car = function (holder) {
      if (!st || !st.cfg) return;
      holder.traverse(function (o) { if (opaque(o)) { o.castShadow = true; o.receiveShadow = true; } });
    };
    L.bake = function (cam) {
      if (!st || !st.cfg) return;
      var keep = [], size = new THREE.Vector3(), s = new THREE.Vector3(), rt = new THREE.WebGLRenderTarget(8, 8), old = renderer.getRenderTarget();
      var t0 = performance.now();
      if (st.res.lod) st.res.lod(0, 0, 0, 0, true);                      // alle Modelle, nicht nur die vor der Kamera
      scene.traverse(function (o) { if (o.castShadow && o.isMesh) { keep.push(o); o.castShadow = false; } });
      var cast = [];
      st.res.group.traverse(function (o) {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || o.renderOrder === -10) return;
        if (opaque(o)) o.receiveShadow = true; else return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        o.geometry.boundingBox.getSize(size);
        if (o.isInstancedMesh) { if (o.count) { o.getMatrixAt(0, tmpM); s.setFromMatrixColumn(tmpM, 1); size.y *= Math.max(s.length(), 0.01) || 1; } }
        // Gelände wirft keinen (Selbstschatten-Muster an Hängen); Halle: Dach läge über allem → nur die Autos werfen
        if (!(size.y > 0.6) || o.userData.ground || st.res.theme.indoor) return;                                     // Boden, Aufkleber, Halme
        var m = o.material;
        if (m.alphaTest > 0 && m.map && !o.customDepthMaterial) {         // Blätter: ausgestanzt statt als Platte
          o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: m.alphaTest, side: THREE.DoubleSide });
          st.cast.push(o.customDepthMaterial);
        }
        o.castShadow = true; cast.push(o);
      });
      rt.texture.encoding = renderer.outputEncoding;                    // sonst übersetzt three.js alle Shader noch einmal
      st.sun.shadow.needsUpdate = true; st.baked = true;
      renderer.setRenderTarget(rt);
      try { renderer.render(scene, cam); } finally {
        renderer.setRenderTarget(old); rt.dispose();
        cast.forEach(function (o) { o.castShadow = false; }); keep.forEach(function (o) { o.castShadow = true; });
      }
      L.info = { casters: cast.length, texel: +st.texel.toFixed(3), size: st.sun.shadow.mapSize.x, ms: Math.round(performance.now() - t0) };
    };
    var tmpM = new THREE.Matrix4();
    // noch keine Kulissen-Karte (Vorwärmen abgebrochen): ohne sie läge alles im Schatten
    L.missing = function () { return !!(st && st.cfg && !st.baked); };
    L.update = function (x, z, y) {
      if (!st || !st.cfg) return;
      // auf ganze Bildpunkte der Karte einrasten, sonst flimmert der Rand beim Fahren
      var t = 2 * CAR_BOX / st.aux.shadow.mapSize.x; x = Math.round(x / t) * t; z = Math.round(z / t) * t;
      st.aux.target.position.set(x, y || 0, z); st.aux.position.copy(st.aux.target.position).addScaledVector(st.dir, 45);
    };
    L.clear = function () {
      if (!st) return;
      var s = st; st = null; L.level = null;
      s.bright.forEach(function (b) { b[0].visible = b[1]; });
      [s.sun, s.aux].forEach(function (l) {
        l.castShadow = false; l.shadow.autoUpdate = true;
        if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; }
        l.target.position.set(0, 0, 0); if (l.target.parent) l.target.parent.remove(l.target);
      });
      renderer.shadowMap.enabled = s.en;
      scene.environment = env0; if (s.rt) s.rt.dispose();
      s.cast.forEach(function (m) { m.dispose(); });
    };
    return L;
  }
  root.CarDriveLight = { create: create };
})(window);
