/* Burnout: ein echtes Auto (js/toy-cars.js, Lack/Felgen aus dem Car editor) bremst sich ins Bild, dreht zwei Donuts um die
 * Vorderachse, heult auf, verqualmt die Bühne und schießt aus dem Bild. three r128; Bühne js/car-stage.js, Qualm js/burnout-smoke.js;
 * Räder drehen und lenken über die Gruppen „Wheel …“/„Spin“ (js/glb-fix.js).
 *
 *   var B = CarBurnout.start({ canvas, model, reduceMotion, onDone, tint, glow, sound, volume, plate, manual })
 *
 * - Theme (js/theme-colors.js, falls geladen): Qualm in Theme-Farben getönt (tint, Standard an), Unterbodenlicht in der Akzentfarbe (glow).
 * - Ton (sound, Standard an, falls js/car-race-sound.js, car-engine-audio.js, car-drive-sounds.js geladen sind): Motor passend zum Auto,
 *   Reifen, Auspuffknallen.
 * - Name (plate): steht auf den Kennzeichen und bleibt am Ende als Gummispur auf dem Boden. Ohne Angabe zählt „plate“ aus der
 *   Fahrzeugdatei: { text, name, rear: [Höhe, Breite], front: [Höhe, Breite] } (Anteile der Autohöhe bzw. -breite; text = Kennzeichen, name = Schriftzug).
 * - Bewegung reduzieren: kein Wackeln, ruhige Kamera, wenig Qualm. manual: Bilder nur über B.step(dt) (Prüfstand).
 *
 * Ablauf (s): 0–2,2 rein · 2,2–6,4 Donuts · 6,4–7,5 aufheulen · 7,5–9,3 Burnout · 9,3–10,8 raus · Schriftzug bis 13,9
 */
(function (root) {
  'use strict';
  var THREE = root.THREE, PI = Math.PI, T1 = 2.2, T2 = 6.4, T3 = 7.5, T4 = 9.3, TURNS = 2;
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // Licht dazugeben, ohne die Deckkraft der durchsichtigen Quelle zu ändern (sonst dunkeln Funken und Schein das Spielbild ab)
  function glowing(o) { o.blending = THREE.CustomBlending; o.blendEquation = THREE.AddEquation; o.blendSrc = THREE.SrcAlphaFactor; o.blendDst = THREE.OneFactor; o.blendSrcAlpha = THREE.ZeroFactor; o.blendDstAlpha = THREE.OneFactor; o.transparent = true; o.depthWrite = false; o.toneMapped = false; return o; }
  // Motorart für den Klang (Liste: js/car-engine-audio.js)
  var ENGINES = [[/trolza|bus|ct680|ural|c170|truck/, 'dsl'], [/w14|f1/, 'f1'], [/e39|m3-e92|mustang|corvette|chevrolet|camaro|patty/, 'v8m'], [/rs-?6|g63|gtc4|sf90|gemera/, 'v8t'], [/ferrari|458|488/, 'v8f'], [/lamborghini|countach|diablo/, 'v12'], [/porsche|911|917|918/, 'f6'], [/turbo|2002|gti|golf|passat|audi|lancer|a45/, 't4'], [/m3-e30|sport-evolution|190e/, 'i4'], [/bmw|mercedes|benz/, 'i6']];
  function engineOf(key) { for (var i = 0; i < ENGINES.length; i++) if (ENGINES[i][0].test(key)) return ENGINES[i][1]; return 'i4'; }

  function start(opts) {
    var cv = opts.canvas, W = 1920, H = 1080, reduce = !!opts.reduceMotion;
    var renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, premultipliedAlpha: true });
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    var scene = new THREE.Scene(); if (root.CarStage) root.CarStage.setup(renderer, scene, { exposure: 1.1 });
    var cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 200), camAt = new THREE.Vector3(0, 1.55, 0), camPos = new THREE.Vector3(0, 3.4, 11.5);
    var smoke = root.BurnoutSmoke.create(scene, cam, { max: reduce ? 70 : 560, width: W, height: H });
    var i, sun = scene.children.filter(function (o) { return o.isDirectionalLight; })[0];
    if (sun) { sun.castShadow = true; sun.position.set(-4, 9, 5); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5; var sc = sun.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 7; sc.bottom = -7; sc.near = 1; sc.far = 24; }

    /* ---------- Theme ---------- */
    var TC = root.ThemeColors, tintOn = opts.tint !== false && !!TC, glowOn = opts.glow !== false, glow = null, glowCol = new THREE.Color('#f2b705'), tints = [new THREE.Color(1, 1, 1)];
    function readTheme() {
      if (!TC) return; var p = TC.palette(), w = new THREE.Color(1, 1, 1);
      if (tintOn) tints = [w, new THREE.Color(p.primary).lerp(w, 0.5), new THREE.Color(p.accent).lerp(w, 0.55), w, new THREE.Color(p.primary).lerp(w, 0.35), new THREE.Color(p.accent2).lerp(w, 0.55)];
      glowCol.set(p.accent); if (glow) glow.material.color.copy(glowCol);
    }

    /* ---------- Boden: Schatten, Kontaktschatten, Unterbodenlicht ---------- */
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.ShadowMaterial({ opacity: 0.38 })); ground.rotation.x = -PI / 2; ground.receiveShadow = true; ground.renderOrder = 0; scene.add(ground);
    function radial(stops) { var c = canvas(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 2, 64, 64, 64); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }
    function flat(map, o) { o.map = map; o.transparent = true; o.depthWrite = false; var m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(o)); m.rotation.x = -PI / 2; scene.add(m); return m; }
    var shadow = flat(radial([[0, 'rgba(0,0,0,.72)'], [0.55, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]), {}); shadow.renderOrder = 1;
    var haloTex = radial([[0, 'rgba(255,255,255,1)'], [0.12, 'rgba(255,255,255,.55)'], [0.4, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]);
    if (glowOn) { glow = flat(radial([[0, 'rgba(255,255,255,.9)'], [0.45, 'rgba(255,255,255,.38)'], [1, 'rgba(255,255,255,0)']]), glowing({ color: glowCol })); glow.renderOrder = 3; }
    readTheme(); if (TC) TC.onChange(readTheme);

    /* ---------- Gummispuren: ein Band je Hinterrad, Profil und Körnung im Shader ---------- */
    var SEG = 900, bands = {}, skidMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { fade: { value: 1 } },
      vertexShader: 'attribute vec3 k; varying vec3 vK; void main() { vK = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: ['uniform float fade; varying vec3 vK; float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }',
        'float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }',
        'void main() { float x = abs(vK.x), s = smoothstep(1., .86, x) * (.62 + .38 * smoothstep(.25, .8, x)); float g = .55 + .45 * smoothstep(.2, .7, abs(fract(vK.x * 2.5 + .5) - .5) * 2.);',
        '  float r = .62 + .5 * n(vec2(vK.x * 9., vK.y * 5.)) * n(vec2(vK.x * 31., vK.y * 60.) ) * 1.6; gl_FragColor = vec4(.022, .021, .024, clamp(s * g * r * vK.z, 0., .93) * fade); }'].join('\n') });
    function band(id) {
      var g = new THREE.BufferGeometry(), I = []; for (var q = 0; q < SEG; q++) I.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 1, q * 4 + 3, q * 4 + 2);
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG * 12), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(SEG * 12), 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(I); g.setDrawRange(0, 0);
      var m = new THREE.Mesh(g, skidMat); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return (bands[id] = { g: g, n: 0, last: null, s: rand(0, 50) });
    }
    // Band bis zum Aufstandspunkt weiterziehen, quer zur Bewegung: rollt der Reifen, so breit wie er; rutscht er seitlich, so breit wie seine Aufstandsfläche lang ist
    function skid(w, alpha) {
      var b = bands[w.id] || band(w.id), p = contact(w), l = b.last, ax = 0, az = 1, hw = w.w * 0.5;
      if (l) { var d = Math.hypot(p.x - l.x, p.z - l.z); if (d < 0.05) return; var ux = (p.x - l.x) / d, uz = (p.z - l.z) / d, yw = car.rotation.y, along = Math.abs(ux * Math.cos(yw) - uz * Math.sin(yw)); ax = -uz; az = ux; hw = w.w * 0.5 * along + 0.2 * (1 - along); if (l.first) { l.ax = ax; l.az = az; l.hw = hw; } if (b.n < SEG && d < 1.5) { var P = b.g.attributes.position, K = b.g.attributes.k, o = b.n * 4, y = 0.006; P.setXYZ(o, l.x - l.ax * l.hw, y, l.z - l.az * l.hw); P.setXYZ(o + 1, l.x + l.ax * l.hw, y, l.z + l.az * l.hw); P.setXYZ(o + 2, p.x - ax * hw, y, p.z - az * hw); P.setXYZ(o + 3, p.x + ax * hw, y, p.z + az * hw); K.setXYZ(o, -1, b.s, l.a); K.setXYZ(o + 1, 1, b.s, l.a); b.s += d; K.setXYZ(o + 2, -1, b.s, alpha); K.setXYZ(o + 3, 1, b.s, alpha); P.needsUpdate = K.needsUpdate = true; b.n++; b.g.setDrawRange(0, b.n * 6); } }
      b.last = { x: p.x, z: p.z, ax: ax, az: az, hw: hw, a: alpha, first: !l };
    }
    function lift() { Object.keys(bands).forEach(function (k) { bands[k].last = null; }); }

    /* ---------- Funken, Gummifetzen, Flammen ---------- */
    var CH = 70, chunks = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0x0b0b0c, toneMapped: false }), CH), cl = [], O3 = new THREE.Object3D(), NIL = new THREE.Matrix4().makeScale(0, 0, 0);
    chunks.castShadow = true; chunks.frustumCulled = false; for (i = 0; i < CH; i++) chunks.setMatrixAt(i, NIL); scene.add(chunks); var ci = 0;
    function chunk(p, v) { cl[ci] = { p: p.clone(), v: v.clone(), r: rand(0, 6), w: rand(-14, 14), s: rand(0.014, 0.04), t: rand(1.2, 2.4) }; ci = (ci + 1) % CH; }
    var SP = 90, sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SP * 6), 3)); sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SP * 6), 3)); var sparkL = new THREE.LineSegments(sg, new THREE.LineBasicMaterial(glowing({ vertexColors: true }))), sl = [], si = 0; sparkL.frustumCulled = false; sparkL.renderOrder = 12; scene.add(sparkL);
    function spark(p, v) { sl[si] = { p: p.clone(), v: v.clone(), t: rand(0.25, 0.7), a: 0 }; si = (si + 1) % SP; }
    function halo(color, order) { var s = new THREE.Sprite(new THREE.SpriteMaterial(glowing({ map: haloTex, color: color, opacity: 0 }))); s.renderOrder = order || 11; scene.add(s); return s; }
    var flames = [], fi = 0; for (i = 0; i < 40; i++) flames.push({ s: halo(0xffffff, 12), age: 9, life: 1 });
    var HOT = [new THREE.Color(0.55, 0.7, 1), new THREE.Color(1, 0.85, 0.5), new THREE.Color(1, 0.45, 0.12)], flash = 0;
    function backfire(k) {
      flash = Math.max(flash, k); tails.pipes.forEach(function (l) {
        var p = car.localToWorld(l.clone()), d = new THREE.Vector3(-1, 0.06, 0).applyQuaternion(car.quaternion), n = Math.round(9 * k);
        for (var j = 0; j < n; j++) { var f = flames[fi]; fi = (fi + 1) % flames.length; f.age = -j * 0.007; f.life = rand(0.1, 0.17); f.p = p.clone().addScaledVector(d, j * 0.055 * k); f.v = d.clone().multiplyScalar(rand(1.5, 3.2)); f.z = (0.42 - j * 0.028) * (0.7 + 0.5 * k); f.s.material.color.copy(j < 2 ? HOT[0] : j < 5 ? HOT[1] : HOT[2]); }
        for (j = 0; j < 5 * k; j++) spark(p, d.clone().multiplyScalar(rand(3, 7)).add(new THREE.Vector3(rand(-1, 1), rand(0, 2), rand(-1, 1))));
        smoke.emit(p, d.clone().multiplyScalar(1.6), { size: 0.08, grow: 0.7, life: 0.9, a: 0.35, dark: 0.45 });
      }); if (snd.v) snd.v.oneShot('pop', 0.9 * k);
    }
    function parts(dt) {
      cl.forEach(function (c, n) { if (!c) return; c.t -= dt; if (c.t <= 0) { chunks.setMatrixAt(n, NIL); cl[n] = null; return; } c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); if (c.p.y < 0.02) { c.p.y = 0.02; c.v.y *= -0.35; c.v.x *= 0.6; c.v.z *= 0.6; c.w *= 0.5; } c.r += c.w * dt; O3.position.copy(c.p); O3.rotation.set(c.r, c.r * 0.7, 0); O3.scale.set(c.s * 1.8, c.s * 0.7, c.s).multiplyScalar(Math.min(1, c.t * 4)); O3.updateMatrix(); chunks.setMatrixAt(n, O3.matrix); }); chunks.instanceMatrix.needsUpdate = true;
      var P = sg.attributes.position, C = sg.attributes.color; for (var n = 0; n < SP; n++) { var s = sl[n], k = 0; if (s) { s.a += dt; if (s.a >= s.t) sl[n] = null; else { s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < 0.01) { s.p.y = 0.01; s.v.y *= -0.45; } k = 1 - s.a / s.t; P.setXYZ(n * 2, s.p.x, s.p.y, s.p.z); P.setXYZ(n * 2 + 1, s.p.x - s.v.x * 0.022, s.p.y - s.v.y * 0.022, s.p.z - s.v.z * 0.022); } } C.setXYZ(n * 2, k, k * 0.72, k * 0.35); C.setXYZ(n * 2 + 1, k * 0.5, k * 0.18, 0); } P.needsUpdate = C.needsUpdate = true;
      flames.forEach(function (f) { if (f.age >= f.life) { f.s.material.opacity = 0; return; } f.age += dt; if (f.age < 0) return; var k = clamp(f.age / f.life, 0, 1); f.p.addScaledVector(f.v, dt); f.s.position.copy(f.p); f.s.scale.setScalar(Math.max(0.02, f.z * (0.7 + k * 0.7))); f.s.material.opacity = (1 - k) * 0.95; }); flash = Math.max(0, flash - dt * 7);
    }

    /* ---------- Auto ---------- */
    var car = null, body = null, B0 = null, dims = null, wheels = [], rears = [], tails = { rear: [], front: [], pipes: [], mats: [] }, plate = null, letters = null, name = '', FX = 0, FZ = -0.7, Rw = 0.36, tmp = new THREE.Vector3(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4();
    function contact(w) { var p = new THREE.Vector3(); w.pivot.getWorldPosition(p); p.y = 0; return p; }

    // Unscharfes Rad: das Rad einmal von der Seite aufnehmen und im Kreis verwischen; die Scheibe liegt außen davor
    function blurDisc(w) {
      var S = 256, box = w.box, r = w.r * 1.02, oc = new THREE.OrthographicCamera(-r, r, r, -r, 0.01, 3), side = w.side, rt = new THREE.WebGLRenderTarget(S, S), raw = new Uint8Array(S * S * 4), c = new THREE.Vector3(); w.pivot.getWorldPosition(c); rt.texture.encoding = THREE.sRGBEncoding;
      oc.position.set(c.x, c.y, (side > 0 ? box.max.z : box.min.z) + side * 0.4); oc.lookAt(c.x, c.y, c.z); oc.layers.set(5); w.pivot.traverse(function (o) { o.layers.enable(5); }); scene.traverse(function (o) { if (o.isLight) o.layers.enable(5); });
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, oc); renderer.readRenderTargetPixels(rt, 0, 0, S, S, raw); renderer.setRenderTarget(null); rt.dispose(); w.pivot.traverse(function (o) { o.layers.disable(5); });
      var cc = canvas(S, S), x = cc.getContext('2d'), im = x.createImageData(S, S), N = 26, ARC = 0.95;
      for (var y = 0; y < S; y++) for (var u = 0; u < S; u++) { var dx = u - S / 2 + 0.5, dy = y - S / 2 + 0.5, q = Math.hypot(dx, dy), k = (y * S + u) * 4; if (q > S / 2) continue; var a = Math.atan2(dy, dx), R = 0, G = 0, B = 0, A = 0; for (var j = 0; j < N; j++) { var b = a + (j / (N - 1) - 0.5) * ARC, e = ((S / 2 + Math.sin(b) * q | 0) * S + (S / 2 + Math.cos(b) * q | 0)) * 4, al = raw[e + 3]; R += raw[e] * al; G += raw[e + 1] * al; B += raw[e + 2] * al; A += al; } if (!A) continue; im.data[k] = R / A; im.data[k + 1] = G / A; im.data[k + 2] = B / A; im.data[k + 3] = Math.min(255, A / N) * clamp((S / 2 - q) / 3, 0, 1); }
      x.putImageData(im, 0, 0); var t = new THREE.CanvasTexture(cc); t.flipY = false; t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
      var m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); m.position.set(c.x, c.y, (side > 0 ? box.max.z : box.min.z) + side * 0.004); if (side < 0) m.rotation.y = PI; m.renderOrder = 4; scene.add(m); m.updateMatrixWorld(true); w.pivot.attach(m); w.disc = m;
    }

    function plateTex(text) {
      var c = canvas(512, 110), x = c.getContext('2d'); x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 512, 110); x.strokeStyle = '#16161a'; x.lineWidth = 5; x.strokeRect(4, 4, 504, 102); x.fillStyle = '#1b3f94'; x.fillRect(7, 7, 46, 96); x.fillStyle = '#f3c614'; for (var a = 0; a < 12; a++) { x.beginPath(); x.arc(30 + Math.cos(a * PI / 6) * 13, 36 + Math.sin(a * PI / 6) * 13, 2.2, 0, 7); x.fill(); }
      x.fillStyle = '#141416'; x.textAlign = 'center'; x.textBaseline = 'middle'; var s = 84; do { x.font = '700 ' + s + 'px "DIN Alternate", "Bahnschrift", "Roboto Condensed", "Arial Narrow", Arial, sans-serif'; s -= 2; } while (x.measureText(text).width > 432 && s > 20); x.fillText(text, 282, 60); var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
    }
    // Kennzeichen am Blech: Lage und Neigung mit zwei Strahlen messen
    function mountPlate(tex, dir, yRel, wRel) {
      var ray = new THREE.Raycaster(), y = -dims.H / 2 + dims.H * yRel, w = dims.W * wRel, h = w * 110 / 512, hit = [y - h * 0.42, y + h * 0.42].map(function (yy) { ray.set(car.localToWorld(new THREE.Vector3(dir * dims.L, yy, 0)), new THREE.Vector3(-dir, 0, 0)); var r = ray.intersectObject(car, true)[0]; return r ? car.worldToLocal(r.point.clone()) : null; }); if (!hit[0] || !hit[1]) return;
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.012), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.1 })), xo = (dir > 0 ? Math.max : Math.min)(hit[0].x, hit[1].x); m.position.set(xo * 0.8 + (hit[0].x + hit[1].x) * 0.1 + dir * 0.012, y, 0); m.rotation.order = 'YXZ'; m.rotation.y = dir * PI / 2; m.rotation.x = -clamp(Math.atan2((hit[0].x - hit[1].x) * dir, h * 0.84), -0.3, 0.3) * 0.9; m.castShadow = true; car.add(m); car.updateMatrixWorld(true); body.attach(m);
    }
    // Schriftzug aus Gummi: Buchstaben mit Profilrillen und ausgefranstem Rand
    function rubberName(text) {
      var c = canvas(2048, 512), x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; var s = 400; do { x.font = 'italic 900 ' + s + 'px "DM Sans", "Arial Black", Arial, sans-serif'; s -= 8; } while (x.measureText(text).width > 1880 && s > 60); x.fillStyle = '#fff'; x.fillText(text, 1024, 268);
      var im = x.getImageData(0, 0, 2048, 512), d = im.data; for (var y = 0; y < 512; y++) { for (var u = 0; u < 2048; u++) { var k = (y * 2048 + u) * 4, a = d[k + 3]; if (!a) continue; var tread = 0.66 + 0.34 * Math.min(1, Math.abs(((y + u * 0.12) % 46) - 23) / 8), g = 0.72 + 0.28 * Math.random(), st = 0.8 + 0.2 * Math.sin(u * 0.05 + Math.sin(y * 0.03) * 3); d[k] = d[k + 1] = d[k + 2] = 10; d[k + 3] = a * tread * g * st * 0.94; } } x.putImageData(im, 0, 0);
      var t = new THREE.CanvasTexture(c); t.anisotropy = 16; var m = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 3.3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { map: { value: t }, k: { value: 0 }, fade: { value: 1 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D map; uniform float k, fade; varying vec2 u; void main() { vec4 c = texture2D(map, u); gl_FragColor = vec4(c.rgb, c.a * fade * smoothstep(u.x - .02, u.x + .06, k * 1.1)); }' })); m.rotation.x = -PI / 2; m.position.set(0, 0.012, 1.35); m.renderOrder = 2; m.visible = false; scene.add(m); return m;
    }

    function setup(key) {
      var p = root.ToyCars.pickPaint(key), def = (root.ToyCars.vehicle && root.ToyCars.vehicle(key)) || {}; car = root.ToyCars.build(key, p.c, p); dims = root.ToyCars.dims(key); scene.add(car); car.position.set(0, dims.H / 2, 0); car.updateMatrixWorld(true);
      // Aufbau ohne Räder in eine eigene Gruppe: nur er federt, die Räder bleiben auf dem Boden
      var loose = []; car.traverse(function (o) { if (!o.isMesh) return; for (var q = o; q && q !== car; q = q.parent) if (/^Wheel /.test(q.name || '') || (q !== o && q.isMesh)) return; loose.push(o); });
      body = new THREE.Group(); body.name = 'Sprung'; car.add(body); body.updateMatrixWorld(true); loose.forEach(function (o) { body.attach(o); });
      car.traverse(function (o) {
        if (o.isMesh) { o.castShadow = !(o.material && o.material.transparent); o.receiveShadow = false; }
        if (!/^Wheel /.test(o.name || '')) return;
        var w = new THREE.Vector3(), spin = o.getObjectByName('Spin'), sgn = 1; o.getWorldPosition(w);
        // Drehrichtung: Achse der Drehgruppe in Weltrichtung; vorwärts rollen = Drehung um −z der Welt
        if (spin) { var q = new THREE.Quaternion(); spin.getWorldQuaternion(q); sgn = new THREE.Vector3(spin.userData.ax === 'z' ? 0 : 1, 0, spin.userData.ax === 'z' ? 1 : 0).applyQuaternion(q).z >= 0 ? 1 : -1; }
        var bx = new THREE.Box3().setFromObject(spin || o); wheels.push({ id: o.name + wheels.length, pivot: o, spin: spin, x: w.x, side: w.z > 0 ? 1 : -1, sgn: sgn, flag: o.userData.front, box: bx, r: (bx.max.y - bx.min.y) / 2, w: Math.min(0.42, bx.max.z - bx.min.z) });
      });
      // vorn = vorderste Achse (Truck/Bus: mehrere Hinterachsen); im Car editor gewählte Vorderräder haben Vorrang
      var maxX = Math.max.apply(null, wheels.map(function (w) { return w.x; }).concat([-1e9])), flagged = wheels.some(function (w) { return w.flag != null; });
      wheels.forEach(function (w) { w.front = flagged ? !!w.flag : w.x > 0 && w.x > maxX - dims.L * 0.08; }); rears = wheels.filter(function (w) { return !w.front; });
      if (!rears.length) [-1, 1].forEach(function (sd) { var o = new THREE.Object3D(); o.position.set(-dims.L * 0.32, 0, sd * dims.W * 0.38); car.add(o); rears.push({ id: 'w' + sd, pivot: o, side: sd, r: 0.36, w: 0.26 }); });
      var fronts = wheels.filter(function (w) { return w.front; }); FX = fronts.length ? fronts[0].x : dims.L * 0.3; if (rears[0].r) Rw = rears[0].r;
      wheels.slice(0, 6).forEach(function (w) { if (w.spin && w.box.max.z - w.box.min.z < 1) try { blurDisc(w); } catch (e) { w.disc = null; } });
      shadow.scale.set(dims.L * 1.12, dims.W * 1.3, 1); if (glow) glow.scale.set(dims.L * 1.35, dims.W * 2.1, 1);
      M1.copy(car.matrixWorld).invert(); B0 = new THREE.Matrix4().multiplyMatrices(M1, body.matrixWorld);
      lamps(); if (root.ToyCars.has(key)) { plate = opts.plate ? { text: opts.plate, name: opts.plate } : def.plate || null; if (plate && opts.plate && def.plate) { plate.rear = def.plate.rear; plate.front = def.plate.front; } }
      if (plate && plate.text) { var tx = plateTex(String(plate.text).toUpperCase().slice(0, 12)); if (plate.rear) mountPlate(tx, -1, plate.rear[0], plate.rear[1]); if (plate.front) mountPlate(tx, 1, plate.front[0], plate.front[1]); name = String(plate.name || plate.text).slice(0, 18); letters = rubberName(name); }
      sound(key);
    }
    // Leuchten: Materialnamen des Modells, sonst übliche Stellen an den Ecken
    function lamps() {
      var L = dims.L / 2, H0 = dims.H, find = function (re, dir) { var b = new THREE.Box3(), any = false; car.traverse(function (o) { if (!o.isMesh || !o.material || !re.test(o.material.name || '')) return; var c = new THREE.Box3().setFromObject(o), x = (c.min.x + c.max.x) / 2; if (x * dir < L * 0.4 || c.max.z - c.min.z < dims.W * 0.4) return; b.union(c); any = true; if (dir < 0) tails.mats.push(o); }); return any ? b : null; };
      var r = find(/tail|brake_?light|rear_?light|stop_?light/i, -1), f = find(/head_?light|front_?light/i, 1), zr = r ? Math.min(dims.W * 0.42, r.max.z - 0.13) : dims.W * 0.37, zf = f ? Math.min(dims.W * 0.42, f.max.z - 0.16) : dims.W * 0.34, yr = r ? (r.min.y + r.max.y) / 2 : H0 * 0.55, yf = f ? (f.min.y + f.max.y) / 2 : H0 * 0.45;
      [-1, 1].forEach(function (s) { tails.rear.push({ l: new THREE.Vector3(-L - 0.02, yr - H0 / 2, s * zr), h: halo(0xff1408) }); tails.front.push({ l: new THREE.Vector3(L - 0.1, yf - H0 / 2, s * zf), h: halo(0xfff2d8) }); tails.pipes.push(new THREE.Vector3(-L - 0.04, -H0 / 2 + H0 * 0.15, s * dims.W * 0.27)); });
      var seen = {}; tails.mats = tails.mats.map(function (o) { if (!seen[o.material.uuid]) { var m = seen[o.material.uuid] = o.material.clone(); if (m.emissive) m.emissive.setRGB(1, 0.02, 0.01); } o.material = seen[o.material.uuid]; return o.material; });
    }
    var RED = new THREE.Color(1, 0.05, 0.02), WARM = new THREE.Color(1, 0.94, 0.8), FIRE = new THREE.Color(1, 0.6, 0.2), brake = 0;
    function shine(b) {
      brake += (b - brake) * 0.35; var fwd = tmp.set(1, 0, 0).applyQuaternion(car.quaternion).clone(), on = car.visible ? 1 : 0;
      tails.rear.forEach(function (t, n) { var p = car.localToWorld(t.l.clone()), v = cam.position.clone().sub(p).normalize(), see = smoothstep(-0.05, 0.5, -v.dot(fwd)); t.h.position.copy(p).addScaledVector(v, 0.3); t.h.scale.setScalar(0.55 + 0.75 * brake); t.h.material.opacity = on * see * (0.35 + 0.6 * brake); smoke.light(n, p.addScaledVector(fwd, -0.35), RED, on * (0.3 + 0.55 * brake), 1.15); });
      tails.front.forEach(function (t, n) { var p = car.localToWorld(t.l.clone()), v = cam.position.clone().sub(p).normalize(), see = smoothstep(0, 0.6, v.dot(fwd)); t.h.position.copy(p).addScaledVector(v, 0.1); t.h.scale.setScalar(0.4 + 0.8 * see); t.h.material.opacity = on * see * 0.7; if (n === 0) smoke.light(2, car.localToWorld(new THREE.Vector3(dims.L / 2 + 1, -dims.H * 0.15, 0)), WARM, on * 0.7, 1.7); });
      smoke.light(3, car.position.clone().setY(0.1), glowCol, glow ? on * 0.75 : 0, 2.1); smoke.light(4, car.localToWorld(tails.pipes[0].clone().setZ(0).add(new THREE.Vector3(-0.35, 0, 0))), FIRE, flash * 3, 1.6);
      tails.mats.forEach(function (m) { m.emissiveIntensity = 0.5 + 2.2 * brake; });
    }

    /* ---------- Ton ---------- */
    var snd = { v: null, s: null };
    // Aufnahmen laden schon, während das Modell noch lädt; die Stimme entsteht, sobald das Auto feststeht
    function openSound() {
      if (opts.sound === false || !root.CarRaceSound || !root.CarEngineAudio) return;
      var s = root.CarRaceSound.create({ enabled: true, volume: opts.volume == null ? 0.7 : opts.volume }); if (!s) return; s.resume(); snd.s = s; if (root.CarDriveSounds) root.CarDriveSounds.create(s); snd.E = root.CarEngineAudio.create(s);
    }
    function sound(key) {
      var E = snd.E, type = engineOf(key); if (E) E.ready.then(function (ok) { if (!ok || done) return; var sp = E.spec(type) || {}; snd.red = sp.red || 6500; snd.idle = sp.idle || 800; snd.v = E.voice(type, { seed: key, gain: 1 }); if (snd.v) { snd.v.manual(true); snd.v.neutral(true); } });
    }
    function hear(dt, rev, load, skidL, on) { var pan = clamp(car.position.x / 9, -0.8, 0.8); if (snd.v) snd.v.update(dt, { speed: 0.2, throttle: load, load: load, rpm: snd.idle + (snd.red - snd.idle) * rev, pan: pan, on: on }); if (snd.s) snd.s.skid(on ? skidL : 0); }

    /* ---------- Bewegung ---------- */
    var cur = { steer: 0, rear: 0, front: 0, pitch: 0, pv: 0, roll: 0, rv: 0, rev: 0.2 }, tgt = { pitch: 0, roll: 0 }, yaw = 0, shakeK = 0, emitAcc = 0, quality = 1;
    function ease(v, target, tau, dt, maxRate) { var d = (target - v) * (1 - Math.exp(-dt / tau)); if (maxRate) d = clamp(d, -maxRate * dt, maxRate * dt); return v + d; }
    function place(x, z, y) { car.position.set(x, dims.H / 2, z); car.rotation.set(0, y, 0); shadow.position.set(x, 0.004, z); shadow.rotation.z = y; if (glow) { glow.position.set(x, 0.018, z); glow.rotation.z = y; } }
    // Aufbau federt über den Rädern: gedämpfte Schwingung um die Rollachse knapp über dem Boden
    function spring(dt, buzz) {
      var n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (var j = 0; j < n; j++) { cur.pv += ((tgt.pitch - cur.pitch) * 130 - cur.pv * 9) * h; cur.pitch += cur.pv * h; cur.rv += ((tgt.roll - cur.roll) * 110 - cur.rv * 8) * h; cur.roll += cur.rv * h; }
      var b = reduce ? 0 : buzz, py = -dims.H / 2 + 0.3; M1.makeRotationFromEuler(new THREE.Euler(cur.roll + rand(-b, b), 0, cur.pitch + rand(-b, b) * 0.5)); M2.makeTranslation(0, py + rand(0, b * 0.5), 0); M3.makeTranslation(0, -py, 0); M2.multiply(M1).multiply(M3).multiply(B0);
      car.updateMatrixWorld(true); M1.copy(body.parent.matrixWorld).invert().multiply(car.matrixWorld).multiply(M2); M1.decompose(body.position, body.quaternion, body.scale);
    }
    function spin(rear, front, steer, dt) {
      cur.steer = ease(cur.steer, steer, 0.1, dt, 2.6); cur.rear = ease(cur.rear, rear, rear > cur.rear ? 0.16 : 0.2, dt); cur.front = ease(cur.front, front, 0.15, dt);
      wheels.forEach(function (w) { var r = w.front ? cur.front : cur.rear; if (w.spin) w.spin.rotation[w.spin.userData.ax] -= r * dt * w.sgn; if (w.front) w.pivot.rotation.y = cur.steer; if (w.disc) { w.disc.material.opacity = smoothstep(9, 26, Math.abs(r)); w.disc.visible = w.disc.material.opacity > 0.01; w.disc.rotateZ(-w.side * r * dt * 0.23); } });
    }
    // Farbe des Qualms wandert langsam durch die Theme-Töne, statt Fetzen für Fetzen zu springen
    var mix = new THREE.Color(); function hue() { var n = tints.length; if (n < 2) return tints[0]; var f = (t * 0.9 + rand(-0.35, 0.35) + n) % n, a = Math.floor(f), k = smoothstep(0.2, 0.8, f - a); return mix.copy(tints[a]).lerp(tints[(a + 1) % n], k); }
    // Qualm vom Hinterrad: der Reifen schleudert ihn nach hinten und zur Seite, je Sekunde rate Fetzen über alle Räder
    function burn(rate, dt, throwV, extra) {
      emitAcc += rate * dt * (reduce ? 0.12 : quality); var back = tmp.set(-1, 0, 0).applyQuaternion(car.quaternion).clone(), out = new THREE.Vector3(0, 0, 1).applyQuaternion(car.quaternion);
      while (emitAcc >= 1) { emitAcc--; var w = rears[Math.floor(Math.random() * rears.length)], p = contact(w), slow = Math.random() < 0.36, v = back.clone().multiplyScalar(slow ? rand(-0.5, 0.6) : throwV * rand(0.35, 1.15)).addScaledVector(out, w.side * rand(-0.1, 1) * (slow ? 1.7 : throwV * 0.42)); v.y = rand(0.05, 0.55) * (0.5 + throwV * 0.18); if (extra) v.add(extra); p.addScaledVector(back, rand(0, 0.3)).addScaledVector(out, rand(-0.12, 0.12)); p.y = rand(0.06, 0.2); smoke.emit(p, v, { size: rand(0.16, 0.3), grow: rand(0.75, 1.5), life: rand(1.7, 3.3), a: rand(0.5, 0.85), tint: hue() }); }
      if (!reduce && Math.random() < dt * rate * 0.12) { var w2 = rears[Math.floor(Math.random() * rears.length)], c = contact(w2); c.y = 0.08; chunk(c, back.clone().multiplyScalar(rand(1.5, 5)).add(new THREE.Vector3(rand(-1, 1), rand(1, 3.4), rand(-1, 1)))); }
    }

    // Ende der Ausblendung. Streamer.bot blendet die Quelle 16 s nach dem Einblenden aus: hat das Auto lange geladen, wird entsprechend früher ausgeblendet
    var OUT = 13.9, t = 0, done = false, dead = false, revs = [6.45, 6.8, 7.15], shots = 0;
    function step(dt, blind) {
      t += dt;
      if (car && !dead) {
        var x0 = -FX, u, a, rev = 0.12, load = 0, sk = 0, br = 0; car.visible = t < T4 + 2;
        if (t < T1) {                                    // rein: schnell heran, voll in die Eisen, die Nase taucht ein
          u = t / T1; a = 1 - Math.pow(1 - u, 2.6); var v = (11 / T1) * 2.6 * Math.pow(1 - u, 1.6); place(x0 - 11 + 11 * a, FZ, 0); br = u > 0.12 ? 1 : 0; tgt.pitch = -0.05 * br * (1 - smoothstep(0.85, 1, u)); tgt.roll = 0; var lock = u > 0.35 && u < 0.86; spin(lock ? v / Rw * 0.2 : v / Rw, v / Rw * 0.9, 0, dt); spring(dt, 0);
          rev = 0.22 + 0.4 * (1 - u); sk = lock ? 0.55 : 0; if (lock) { rears.forEach(function (w) { skid(w, 0.5); }); burn(26, dt, 0.8, new THREE.Vector3(v * 0.18, 0, 0)); } else lift();
        } else if (t < T2) {                             // Donuts um die Vorderachse, Heck drückt nach außen
          u = (t - T1) / (T2 - T1); var e = (u < 0.16 ? 3.125 * u * u : u < 0.86 ? u - 0.08 : 0.85 - (1 - u) * (1 - u) / 0.28) / 0.85; var y0 = yaw; yaw = clamp(e, 0, 1) * PI * 2 * TURNS; var om = (yaw - y0) / Math.max(dt, 1e-4);
          var wan = 0.42 * Math.sin(PI * u); place(-Math.cos(yaw) * FX + wan, FZ + Math.sin(yaw) * FX + wan * 0.5, yaw); tgt.roll = 0.018 * om; tgt.pitch = 0.022; spin(46, 5, u > 0.93 ? 0 : 0.6, dt); spring(dt, 0.0035); burn(120 * smoothstep(0, 0.12, u), dt, 2.3); rears.forEach(function (w) { skid(w, 0.8); });
          rev = 0.68 + 0.09 * Math.sin(t * 7) + 0.05 * Math.sin(t * 17); load = 1; sk = 0.9; if (u > 0.95) br = 1;
        } else if (t < T3) {                             // aufheulen: Gasstöße, der Motor verdreht den Aufbau, Flammen
          yaw = 0; place(x0, FZ, 0); lift(); br = 1; var g = 0; revs.forEach(function (r) { var k = (t - r) / 0.3; if (k > 0 && k < 1) g = Math.max(g, Math.sin(k * PI)); }); tgt.roll = 0.05 * g; tgt.pitch = 0.01 * g; spin(0, 0, 0, dt); spring(dt, 0.0015 + 0.004 * g); rev = 0.14 + 0.74 * g; load = g > 0.3 ? 1 : 0;
          while (shots < revs.length && t > revs[shots] + 0.24) { backfire(0.75 + 0.15 * shots); shots++; }
        } else if (t < T4) {                             // Burnout: Vorderräder stehen, das Heck setzt sich und tänzelt
          u = (t - T3) / (T4 - T3); var sw = 0.035 * Math.sin(u * 15) * smoothstep(0, 0.3, u); place(x0 + 0.06 * u, FZ, sw); br = 0; tgt.pitch = 0.035; tgt.roll = 0.02 + 0.015 * Math.sin(t * 9); spin(85, 0, -sw * 3, dt); spring(dt, 0.006); burn(250 * smoothstep(0, 0.2, u), dt, 2.7);
          rears.forEach(function (w) { skid(w, 0.92); }); rev = 0.93 + 0.05 * Math.sin(t * 40); load = 1; sk = 1; if (shots < 4 && u > 0.6) { shots = 4; backfire(0.8); }
        } else if (car.visible) {                        // raus: Gas stehen lassen, Front hebt sich
          u = t - T4; var x = x0 + 0.06 + 6.6 * u * u + 0.6 * u; place(x, FZ, 0.05 * Math.exp(-u * 5) * Math.sin(u * 16)); tgt.pitch = 0.06 * Math.exp(-u * 1.1); tgt.roll = 0; spin(95 - u * 18, (13.2 * u + 0.6) / Rw, 0, dt); spring(dt, 0.004); if (u < 0.75) { rears.forEach(function (w) { skid(w, 0.92 * (1 - u)); }); burn(130 * (1 - u), dt, 4.2); } else lift();
          if (shots < 5) { shots = 5; backfire(1); for (var j = 0; j < 26 && !reduce; j++) spark(car.localToWorld(new THREE.Vector3(-dims.L * 0.42, -dims.H / 2 + 0.05, rand(-0.5, 0.5))), new THREE.Vector3(rand(-6, -2), rand(0.4, 2.6), rand(-1.6, 1.6))); shakeK = 1; } if (shots < 6 && u > 0.55) { shots = 6; backfire(0.9); }
          rev = u < 0.5 ? 0.62 + 0.7 * u : 0.6 + 0.35 * clamp(u - 0.55, 0, 1); load = 1; sk = clamp(1 - u, 0, 1);
        } else { car.visible = false; shadow.visible = false; if (glow) glow.visible = false; }
        cur.rev = ease(cur.rev, rev, rev > cur.rev ? 0.05 : 0.12, dt); hear(dt, clamp(cur.rev, 0, 1), load, sk, car.visible); if (glow) glow.material.opacity = 0.8 + 0.12 * Math.sin(t * 6); car.updateMatrixWorld(true); shine(br);
        if (letters && t > T4 + 0.15) { letters.visible = true; letters.material.uniforms.k.value = clamp((t - T4 - 0.15) / 0.8, 0, 1.2); letters.material.uniforms.fade.value = 1 - smoothstep(OUT - 0.8, OUT, t); }
        skidMat.uniforms.fade.value = letters ? 1 - 0.75 * smoothstep(T4 + 0.3, T4 + 1.2, t) - 0.25 * smoothstep(OUT - 1.2, OUT - 0.2, t) : 1 - smoothstep(OUT - 2, OUT, t);
        smoke.fade(1 - smoothstep(OUT - 1, OUT, t));
        // Kamera: leicht mit dem Auto, näher beim Burnout, Stoß beim Losschießen
        shakeK = Math.max(0, shakeK - dt * 1.6); var near = reduce ? 0 : smoothstep(T3 - 0.6, T4 - 0.4, t) * (1 - smoothstep(T4, T4 + 1, t)), fx = reduce ? 0 : clamp(car.position.x, -5, 5) * 0.1, k = 1 - Math.exp(-dt * 5), rum = reduce ? 0 : 0.05 * shakeK * shakeK + (t > T3 && t < T4 ? 0.006 : 0); camPos.lerp(tmp.set(fx * 1.4 - near * 0.7, 3.4 - near * 0.7, 11.5 - near * 1.7), k); camAt.lerp(tmp.set(fx - near * 0.6, 1.55 - near * 0.25, 0), k); cam.position.copy(camPos).add(tmp.set(rand(-rum, rum), rand(-rum, rum), 0)); cam.lookAt(tmp.copy(camAt).add(new THREE.Vector3(rand(-rum, rum), rand(-rum, rum), 0)));
      }
      cam.updateMatrixWorld(true); parts(dt); smoke.step(dt); if (!blind) renderer.render(scene, cam);
      if (t >= OUT + 0.15) finish();
    }
    function finish() { if (done) return; done = true; renderer.clear(); if (snd.v) snd.v.stop(); if (snd.s) snd.s.silence(); if (opts.onDone) opts.onDone(); }
    // Reicht die Leistung nicht, kommt weniger Qualm (quality 1 … 0,35)
    var last = null, slowT = 0.016; function frame(ts) { if (done) return; var dt = last === null ? 0.001 : Math.min(0.5, (ts - last) / 1000); last = ts; slowT += (dt - slowT) * 0.08; quality = ease(quality, slowT > 0.03 ? 0.35 : slowT > 0.022 ? 0.65 : 1, 0.4, dt);
      // Ablauf nach der echten Uhr: lange Bilder in Schritten nachholen, gezeichnet wird nur der letzte (die Quelle wird nach fester Zeit ausgeblendet)
      var n = Math.ceil(dt / 0.04); for (var j = 1; j <= n && !done; j++) step(dt / n, j < n); requestAnimationFrame(frame); }
    openSound(); root.ToyCars.ready({ model: opts.model, count: 1 }).then(function (keys) {
      var key = opts.model && root.ToyCars.has(opts.model) ? opts.model : keys[Math.floor(Math.random() * keys.length)]; if (!key) { if (opts.onDone) opts.onDone(); return; }
      setup(key); if (!opts.manual && root.performance) OUT = clamp(15.4 - performance.now() / 1000, 11.9, 13.9); api.ready = true; if (!opts.manual) requestAnimationFrame(frame);
    });
    var api = { done: function () { return done; }, step: step, ready: false, time: function () { return t; }, count: smoke.count }; return api;
  }
  root.CarBurnout = { start: start };
})(typeof window !== 'undefined' ? window : this);
