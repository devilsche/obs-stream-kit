/* Car Drive: feinere Oberflächen und Lichtstimmung (nur Car Drive, das Overlay-Rennen bleibt unverändert).
 *
 *   var D = CarDriveDetail.create(THREE, scene, { base })     base = Pfad vor assets/ (Standard: aus der Skript-Adresse)
 *   D.track(res, T, level, sun)   nach dem Streckenbau: level low | medium | high, sun = CarDriveLight.sun() oder null
 *   D.car(car)                    je Auto: Schmutz auf dem Lack, dunkler Kontaktschatten (car.holder, car.blob, len, w)
 *   D.step(car, surface, speed, dt)   Schmutz sammeln (Kies/Gras) bzw. langsam verlieren (Asphalt)
 *   D.update(cam, groundY)        je Bild vor dem Zeichnen
 *   D.dropCar(car), D.clear()     aufräumen
 *
 * low: nur Schmutz. Ab medium: Flecken, Risse und Farbunterschiede im Asphalt (berechnetes Rauschen in einer kleinen
 * Textur), Rasen mit Normal Map, Abdunklung an Leitplanken und unter den Autos, Lichtkegel in der Halle. high: Sonnen-
 * strahlen durch Bäume und Bauten (Abtastung der fertigen Kulissen-Schattenkarte, js/car-drive-light.js).
 */
(function (root) {
  'use strict';
  var BASE = (function () {
    var s = root.document && document.currentScript && document.currentScript.src || '', m = /^(.*\/)js\/[^/]*$/.exec(s);
    return m ? m[1] : null;
  })();
  var DIRT = { gravel: 0.16, grass: 0.07 }, WASH = 0.008, DIRT_MAX = 0.9;
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function rng(s) { return function () { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; }; }

  // Kachelbares Rauschen: R = grobe Flecken, G = feines Korn, B = Risse (Kämme), A bleibt 1
  function noiseData(N) {
    var out = [];
    function field(seed, octs) {
      var f = new Float32Array(N * N), r = rng(seed);
      octs.forEach(function (o) {
        var c = o[0], g = []; for (var i = 0; i < c * c; i++) g.push(r());
        for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
          var u = x / N * c, v = y / N * c, a = u | 0, b = v | 0, fx = u - a, fy = v - b; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
          var a1 = (a + 1) % c, b1 = (b + 1) % c, p = g[b * c + a] * (1 - fx) + g[b * c + a1] * fx, q = g[b1 * c + a] * (1 - fx) + g[b1 * c + a1] * fx;
          f[y * N + x] += (p * (1 - fy) + q * fy) * o[1];
        }
      });
      return f;
    }
    out.push(field(11, [[4, 0.45], [8, 0.27], [16, 0.16], [32, 0.12]]), field(29, [[32, 0.4], [64, 0.35], [128, 0.25]]), field(47, [[6, 0.55], [13, 0.27], [29, 0.18]]));
    var d = new Uint8Array(N * N * 4);
    for (var i = 0; i < N * N; i++) {
      d[i * 4] = clamp((out[0][i] - 0.2) / 0.6, 0, 1) * 255; d[i * 4 + 1] = out[1][i] * 255;
      d[i * 4 + 2] = Math.pow(1 - clamp(Math.abs(out[2][i] - 0.5) / 0.03, 0, 1), 1.5) * 255; d[i * 4 + 3] = 255;
    }
    return d;
  }

  function create(THREE, scene, o) {
    o = o || {};
    var base = o.base != null ? o.base : BASE, st = null, cars = [];
    var noise = null, grassN = null, blobTex = null;
    function noiseTex() {
      if (noise) return noise;
      noise = new THREE.DataTexture(noiseData(256), 256, 256, THREE.RGBAFormat);
      noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter;
      noise.generateMipmaps = true; noise.anisotropy = 4; noise.needsUpdate = true;
      return noise;
    }
    // Normal Map des Rasens aus dem Rasenfoto (helle Halme liegen höher); bis zum Laden flach
    function grassNormal() {
      if (grassN) return grassN;
      var N = 512, cv = root.document.createElement('canvas'); cv.width = cv.height = N;
      var x = cv.getContext('2d'); x.fillStyle = 'rgb(128,128,255)'; x.fillRect(0, 0, N, N);
      grassN = new THREE.CanvasTexture(cv); grassN.wrapS = grassN.wrapT = THREE.RepeatWrapping; grassN.anisotropy = 4;
      var img = new Image();
      img.onload = function () {
        x.drawImage(img, 0, 0, N, N);
        var im = x.getImageData(0, 0, N, N), d = im.data, h = new Float32Array(N * N), i, q;
        for (i = 0; i < N * N; i++) h[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
        for (var y = 0; y < N; y++) for (q = 0; q < N; q++) {
          i = y * N + q;
          var dx = h[y * N + (q + 1) % N] - h[y * N + (q + N - 1) % N], dy = h[((y + 1) % N) * N + q] - h[((y + N - 1) % N) * N + q];
          var nx = -dx * 2.6, ny = dy * 2.6, l = Math.sqrt(nx * nx + ny * ny + 1);
          d[i * 4] = (nx / l * 0.5 + 0.5) * 255; d[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; d[i * 4 + 2] = (0.5 / l + 0.5) * 255; d[i * 4 + 3] = 255;
        }
        x.putImageData(im, 0, 0); grassN.needsUpdate = true;
      };
      if (base) img.src = base + 'assets/textures/track/grass_lawn_diff_1k.jpg';
      return grassN;
    }
    // Shader eines vorhandenen Materials ergänzen, ohne dessen eigene Ergänzung zu verlieren
    function extend(m, tag, fn) {
      var own0 = Object.prototype.hasOwnProperty, b0 = m.onBeforeCompile, k0 = m.customProgramCacheKey, had = own0.call(m, 'onBeforeCompile'), hadK = own0.call(m, 'customProgramCacheKey');
      var key = (hadK ? k0.call(m) : had ? b0.toString() : '') + '|' + tag;
      m.onBeforeCompile = function (sh, r) { if (had) b0.call(m, sh, r); fn(sh); };
      m.customProgramCacheKey = function () { return key; };
      m.needsUpdate = true;
      return m;
    }
    function worldXZ(sh) {
      sh.uniforms.tCdNoise = { value: noiseTex() };
      sh.vertexShader = 'varying vec2 vCdP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCdP = position.xz;');
    }

    function road(m) {
      extend(m, 'cd-road', function (sh) {
        worldXZ(sh);
        sh.fragmentShader = 'uniform sampler2D tCdNoise;\nvarying vec2 vCdP;\nfloat cdRough = 0.0;\n' + sh.fragmentShader
          .replace('#include <color_fragment>', '#include <color_fragment>\n' +
            'vec3 cdA = texture2D(tCdNoise, vCdP / 61.0).rgb, cdB = texture2D(tCdNoise, vCdP.yx / 13.7 + 0.37).rgb;\n' +
            'float cdT = 0.78 + 0.34 * cdA.r + 0.16 * (cdB.r - 0.5);\n' +
            // Öl- und Wasserflecken: dunkler und glatter; Risse nur in älteren Abschnitten
            'float cdS = smoothstep(0.66, 0.86, cdB.r) * smoothstep(0.35, 0.7, cdA.r);\n' +
            'float cdC = cdB.b * smoothstep(0.5, 0.72, texture2D(tCdNoise, vCdP / 97.0 + 0.61).r);\n' +
            'diffuseColor.rgb *= cdT * (1.0 - 0.3 * cdS) * (1.0 - 0.5 * cdC) * (0.92 + 0.16 * texture2D(tCdNoise, vCdP / 3.1).g);\n' +
            'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, 1.0, 0.9), cdA.g);\n' +
            'cdRough = 0.1 * (cdA.r - 0.5) - 0.3 * cdS + 0.1 * cdC;')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + cdRough, 0.3, 1.0);');
      });
    }
    var GRASS_COL = 'vec3 cdA = texture2D(tCdNoise, vCdP / 47.0).rgb, cdB = texture2D(tCdNoise, vCdP.yx / 9.3 + 0.21).rgb;\n' +
      'vec3 cdG = diffuseColor.rgb * (0.8 + 0.28 * cdA.r + 0.2 * (cdB.r - 0.4));\n' +
      'cdG = mix(cdG, dot(cdG, vec3(0.3, 0.6, 0.1)) * vec3(1.35, 1.12, 0.58), 0.45 * smoothstep(0.55, 0.9, cdA.r * 0.6 + cdB.r * 0.5));\n';   // trockene Stellen
    function terrain(m) {
      m.normalMap = grassNormal();
      extend(m, 'cd-ground', function (sh) {
        worldXZ(sh);
        sh.fragmentShader = 'uniform sampler2D tCdNoise;\nvarying vec2 vCdP;\n' + sh.fragmentShader
          .replace('#include <color_fragment>', '#include <color_fragment>\n' + GRASS_COL + 'diffuseColor.rgb = cdG;')
          .replace('#include <normal_fragment_maps>', 'vec3 cdN = texture2D(normalMap, vCdP / 1.5).xyz * 2.0 - 1.0; cdN.xy *= 0.9;\nnormal = perturbNormal2Arb(-vViewPosition, normal, cdN, faceDirection);');
      });
    }
    function runoff(m) {      // Auslauf: vRun.y mischt Rasen ↔ Kies/Sand (js/car-track-surface.js)
      extend(m, 'cd-runoff', function (sh) {
        worldXZ(sh); sh.uniforms.tCdGrass = { value: grassNormal() };
        sh.fragmentShader = 'uniform sampler2D tCdNoise;\nuniform sampler2D tCdGrass;\nvarying vec2 vCdP;\n' + sh.fragmentShader
          .replace('#include <color_fragment>', '#include <color_fragment>\n' + GRASS_COL + 'diffuseColor.rgb = cdG;')
          .replace('mapN.xy *= normalScale', 'vec3 cdN = texture2D(tCdGrass, vCdP / 1.5).xyz * 2.0 - 1.0; cdN.xy *= 0.9;\nmapN.xy *= normalScale')
          .replace('normal = perturbNormal2Arb(-vViewPosition, normal, mapN, faceDirection);',
            'normal = perturbNormal2Arb(-vViewPosition, normal, mix(cdN, mapN, vRun.y), faceDirection);\n');
      });
    }

    // Abdunklung am Fuß der Begrenzung (Leitplanke, Mauer, Reifen): Band auf dem Boden, zur Strecke hin auslaufend
    function railAO(res, T) {
      var Ph = root.CarDrivePhys; if (!Ph || !Ph.trackInfo || !res.P) return null;
      var P = res.P, n = P.length, run = Ph.trackInfo(T).runAt, half = T.width / 2, pos = [], col = [], idx = [];
      var E = [[-1.3, 0], [-0.45, 0.2], [0.02, 0.5], [0.45, 0.32], [1.1, 0]];
      [1, -1].forEach(function (sd) {
        var b0 = pos.length / 3;
        for (var i = 0; i <= n; i++) {
          var p = P[i % n], r = half + run(i % n, sd) + 0.3;
          E.forEach(function (e) {
            var d = sd * (r + e[0]), x = p.x + p.nx * d, z = p.z + p.nz * d;
            pos.push(x, res.heightAt(x, z) + 0.06, z); col.push(0.02, 0.02, 0.03, e[1]);
          });
        }
        for (i = 0; i < n; i++) for (var j = 0; j < E.length - 1; j++) { var a = b0 + i * E.length + j, c = a + E.length; idx.push(a, a + 1, c, a + 1, c + 1, c); }
      });
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
      var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
      m.renderOrder = -1; m.frustumCulled = false;
      return m;
    }
    // Kontaktschatten unter dem Auto: dunkle Fläche unter dem Boden, weich auslaufend, Räder kräftiger
    function blob() {
      if (blobTex) return blobTex;
      var N = 128, d = new Uint8Array(N * N * 4);
      function box(u, v, a, b, s) { var dx = Math.max(Math.abs(u) - a, 0), dy = Math.max(Math.abs(v) - b, 0); return Math.exp(-(dx * dx + dy * dy) / (s * s)); }
      for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
        var u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1, a = 0.62 * box(u, v, 0.62, 0.42, 0.17);
        [-0.53, 0.53].forEach(function (cx) { [-0.5, 0.5].forEach(function (cy) { a = Math.max(a, 0.85 * box(u - cx, v - cy, 0.05, 0.06, 0.09)); }); });
        var e = Math.min(1, (1 - Math.max(Math.abs(u), Math.abs(v))) / 0.12);
        d[(y * N + x) * 4 + 3] = a * e * 255;
      }
      blobTex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); blobTex.magFilter = blobTex.minFilter = THREE.LinearFilter; blobTex.needsUpdate = true;
      return blobTex;
    }

    // ---- Lichtkegel unter den Hallenlampen + heller Fleck am Boden (je ein Zeichenaufruf) ----
    function cones(spots) {
      var top = 0; spots.forEach(function (s) { top = Math.max(top, s[1]); });
      var geo = new THREE.CylinderGeometry(0.45, 4.6, top, 20, 1, true), pg = new THREE.PlaneGeometry(1, 1), m4 = new THREE.Matrix4();
      geo.translate(0, top / 2, 0); pg.rotateX(-Math.PI / 2);
      var add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
      var cm = new THREE.ShaderMaterial(Object.assign({ uniforms: { tN: { value: noiseTex() }, uH: { value: top } },
        vertexShader: 'varying vec3 vN; varying vec3 vP; varying float vY;\nvoid main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vP = w.xyz; vY = position.y; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: 'uniform sampler2D tN; uniform float uH; varying vec3 vN; varying vec3 vP; varying float vY;\nvoid main() {\n' +
          '  vec3 d = vP - cameraPosition; float L = length(d), f = abs(dot(normalize(vec3(vN.x, 0.0, vN.z)), normalize(vec3(d.x, 0.0, d.z) + 1e-4)));\n' +
          '  float h = vY / uH, a = pow(f, 2.2) * mix(0.03, 0.24, h * h) * smoothstep(1.5, 7.0, L) * (1.0 - smoothstep(70.0, 130.0, L));\n' +
          '  a *= 0.75 + 0.5 * texture2D(tN, vP.xy / 11.0 + vP.z / 17.0).r;\n' +
          '  gl_FragColor = vec4(vec3(1.0, 0.93, 0.78) * a, 1.0);\n}' }, add));
      var pm = new THREE.ShaderMaterial(Object.assign({ uniforms: {},
        vertexShader: 'varying vec2 vU;\nvoid main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 vU;\nvoid main() { float r = length(vU), a = 0.17 * (1.0 - smoothstep(0.1, 1.0, r)); gl_FragColor = vec4(vec3(1.0, 0.93, 0.78) * a, 1.0); }' }, add,
        { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
      var a = new THREE.InstancedMesh(geo, cm, spots.length), b = new THREE.InstancedMesh(pg, pm, spots.length), g = new THREE.Group();
      spots.forEach(function (s, i) {
        a.setMatrixAt(i, m4.makeTranslation(s[0], 0.05, s[2]));
        b.setMatrixAt(i, m4.makeScale(13, 1, 13).setPosition(s[0], 0.06, s[2]));
      });
      a.frustumCulled = b.frustumCulled = false; a.renderOrder = 6; b.renderOrder = 1; g.add(a); g.add(b);
      return g;
    }

    // ---- Sonnenstrahlen: Weg vom Auge bis zum Boden (höchstens FAR m) in Schritten gegen die Schattenkarte prüfen ----
    var FAR = 70, STEPS = 12;
    function shafts(sun) {
      var U = { tS: { value: null }, mS: { value: new THREE.Matrix4() }, inv: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() },
        sun: { value: sun.dir.clone() }, col: { value: new THREE.Color(sun.color) }, ground: { value: 0 }, k: { value: sun.shaft } };
      var q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor,   // helle Stellen überstrahlen nicht
        vertexShader: 'varying vec2 vU; void main() { vU = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: '#include <packing>\nvarying vec2 vU; uniform sampler2D tS; uniform mat4 mS; uniform mat4 inv; uniform vec3 eye; uniform vec3 sun; uniform vec3 col; uniform float ground; uniform float k;\n' +
          'void main() {\n  vec4 h = inv * vec4(vU, 1.0, 1.0); vec3 d = normalize(h.xyz / h.w - eye);\n' +
          '  float c = max(dot(d, sun), 0.0), ph = 0.06 + 0.35 * c * c + 0.9 * pow(c, 8.0); ph *= 1.0 - 0.75 * smoothstep(0.02, 0.3, d.y);\n' +
          '  float t = ' + FAR.toFixed(1) + '; if (d.y < -0.002) t = min(t, max(0.0, eye.y - ground) / -d.y);\n' +
          '  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), s = 0.0;\n' +
          '  for (int i = 0; i < ' + STEPS + '; i++) {\n' +
          '    vec3 p = (mS * vec4(eye + d * t * (float(i) + n) / ' + STEPS.toFixed(1) + ', 1.0)).xyz;\n' +
          '    s += p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 ? 1.0 : step(p.z - 0.001, unpackRGBAToDepth(texture2D(tS, p.xy)));\n  }\n' +
          '  gl_FragColor = vec4(col * (k * ph * s / ' + STEPS.toFixed(1) + ' * t / ' + FAR.toFixed(1) + '), 1.0);\n}' }));
      q.frustumCulled = false; q.renderOrder = 990; q.visible = false;
      return { mesh: q, U: U, sun: sun };
    }

    var D = {
      track: function (res, T, level, sun) {
        D.clear();
        if (level === 'low') return;
        st = { add: [], shaft: null };
        res.group.traverse(function (ob) {
          var m = ob.material; if (!m || Array.isArray(m)) return;
          var k = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : '';
          if (k === 'track-road-blur') road(m);
          else if (res.theme && res.theme.indoor) return;            // Hallenboden: kein Rasen
          else if (k === 'track-runoff') runoff(m);
          else if (ob.userData.ground) terrain(m);
        });
        var ao = railAO(res, T); if (ao) st.add.push(ao);
        if (res.lightSpots && res.lightSpots.length) st.add.push(cones(res.lightSpots));
        if (level === 'high' && sun && sun.shaft > 0) { st.shaft = shafts(sun); st.add.push(st.shaft.mesh); }
        st.add.forEach(function (m) { scene.add(m); });
      },
      car: function (car) {
        var U = { uCdDirt: { value: 0 }, uCdInv: { value: new THREE.Matrix4() }, uCdCol: { value: new THREE.Color(0x76674b).convertSRGBToLinear() } }, seen = {};
        function dirty(m) {
          if (!m || !m.isMeshStandardMaterial || m.transparent || m.visible === false) return m;
          if (seen[m.uuid]) return seen[m.uuid];
          var c = seen[m.uuid] = m.clone();                           // je Auto eigene Kopie; Texturen und Shader bleiben geteilt
          ['onBeforeCompile', 'customProgramCacheKey'].forEach(function (k) { if (Object.prototype.hasOwnProperty.call(m, k)) c[k] = m[k]; });
          extend(c, 'cd-dirt', function (sh) {
            Object.keys(U).forEach(function (k) { sh.uniforms[k] = U[k]; });
            sh.uniforms.tCdNoise = { value: noiseTex() };
            sh.vertexShader = 'uniform mat4 uCdInv;\nvarying vec3 vCdC;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvCdC = (uCdInv * modelMatrix * vec4(transformed, 1.0)).xyz;');
            sh.fragmentShader = 'uniform float uCdDirt;\nuniform vec3 uCdCol;\nuniform sampler2D tCdNoise;\nvarying vec3 vCdC;\nfloat cdD = 0.0;\n' + sh.fragmentShader
              .replace('#include <color_fragment>', '#include <color_fragment>\nif (uCdDirt > 0.004) {\n' +
                '  float n = texture2D(tCdNoise, vCdC.xy / 2.3 + vCdC.z * 0.31).r * 0.6 + texture2D(tCdNoise, vCdC.xy / 0.7 + vCdC.zz * 0.5).g * 0.55;\n' +
                '  float low = 1.0 - smoothstep(0.15, 1.15, vCdC.y);\n' +
                '  cdD = clamp((low * 1.2 + 0.2) * uCdDirt * 1.5 - (1.0 - n) * 0.95, 0.0, 0.82);\n' +
                '  diffuseColor.rgb = mix(diffuseColor.rgb, uCdCol * (0.7 + 0.5 * n), cdD);\n}')
              .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, cdD);')
              .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - cdD;')
              .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef CLEARCOAT\nmaterial.clearcoat *= 1.0 - cdD;\n#endif');
          });
          car.owned.push(c);
          return c;
        }
        car.holder.traverse(function (ob) {
          if (!ob.isMesh || ob === car.blob || ob.isInstancedMesh) return;
          for (var p = ob; p && p !== car.holder; p = p.parent) if (p.userData.driver) return;
          ob.material = Array.isArray(ob.material) ? ob.material.map(dirty) : dirty(ob.material);
        });
        car.dirt = 0; car.dirtU = U; cars.push(car);
        if (st && car.blob) { car.blob.material.map = blob(); car.blob.scale.set(car.len * 1.3, car.w * 1.45, 1); }
      },
      step: function (car, surface, speed, dt) {
        if (car.dirt == null) return;
        var r = DIRT[surface];
        car.dirt = r ? Math.min(DIRT_MAX, car.dirt + r * Math.min(1.5, speed / 14) * dt * (1 - car.dirt * 0.6)) : Math.max(0, car.dirt - WASH * dt * (speed > 5 ? 1 : 0));
      },
      update: function (cam, groundY) {
        cars.forEach(function (c) {
          c.dirtU.uCdDirt.value = c.dirt;
          if (c.dirt > 0.004) { c.holder.updateMatrixWorld(); c.dirtU.uCdInv.value.copy(c.holder.matrixWorld).invert(); }
        });
        var s = st && st.shaft; if (!s) return;
        var map = s.sun.map(); s.mesh.visible = !!map; if (!map) return;
        cam.updateMatrixWorld();
        s.U.tS.value = map.texture; s.U.mS.value.copy(map.matrix); s.U.ground.value = groundY || 0;
        s.U.eye.value.copy(cam.position); s.U.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
      },
      dropCar: function (car) { cars = cars.filter(function (c) { return c !== car; }); },
      clear: function () {
        if (!st) return;
        st.add.forEach(function (g) { scene.remove(g); g.traverse(function (m) { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); if (m.isInstancedMesh) m.dispose(); }); });
        st = null;
      }
    };
    return D;
  }
  root.CarDriveDetail = { create: create };
})(window);
