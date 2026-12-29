/* Reifenqualm für js/car-burnout.js (three r128): verwirbelte Wolken aus einzelnen Rauchfetzen, die am Boden kriechen, aufquellen und
 * ausfransen. Jeder Fetzen wird im Shader beleuchtet (Führungslicht von oben, dazu bewegte Lichter am Auto: Rückleuchten, Scheinwerfer,
 * Unterbodenlicht, Auspuffflammen) – eine einzige Zeichnung für alle, von hinten nach vorn sortiert.
 *
 *   var S = BurnoutSmoke.create(scene, cam, { max, width, height });
 *   S.emit(pos, vel, { size, grow, life, a, tint, dark })   Fetzen losschicken (Vektoren in Weltmaßen, tint = THREE.Color)
 *   S.light(i, pos, color, power, range)                    Licht i (0–5) setzen; power 0 = aus
 *   S.step(dt), S.count(), S.fade(0–1) blendet allen Qualm gemeinsam aus
 * Am Bildrand und am Boden läuft der Qualm weich aus (nie harte Kanten).
 */
(function (root) {
  'use strict';
  var THREE = root.THREE, LIGHTS = 6;
  function rand(a, b) { return a + Math.random() * (b - a); }

  // Vier Rauchfetzen in einem Bild: Dichte (R) und Neigung der Oberfläche (G, B) aus verzerrtem Wolkenrauschen
  function atlas() {
    var N = 192, W = N * 2, P = new Uint8Array(512), i, c = document.createElement('canvas'); c.width = c.height = W;
    for (i = 0; i < 512; i++) P[i] = Math.random() * 256;
    function h(x, y) { return P[(P[x & 255] + y) & 255] / 255; }
    function noise(x, y) { var X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h(X, Y) * (1 - u) + h(X + 1, Y) * u) * (1 - v) + (h(X, Y + 1) * (1 - u) + h(X + 1, Y + 1) * u) * v; }
    function fbm(x, y, o) { var s = 0, a = 0.5; for (var k = 0; k < o; k++) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= 0.5; } return s; }
    var x2 = c.getContext('2d'), img = x2.createImageData(W, W), D = new Float32Array(N * N);
    for (var q = 0; q < 4; q++) {
      var ox = q * 37.7, x, y;
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
        var u = x / N, v = y / N, wx = fbm(u * 4 + ox, v * 4, 3) - 0.45, wy = fbm(u * 4 + ox + 50, v * 4 + 8, 3) - 0.45;
        var r = Math.hypot(u - 0.5 + wx * 0.28, v - 0.5 + wy * 0.28) * 2.25, edge = Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2.02);
        // geballte Struktur: umgeklapptes Rauschen ergibt runde Kuppen statt Schlieren
        var b = 1 - Math.abs(fbm(u * 3.6 + ox + wx * 1.3, v * 3.6 + wy * 1.3 + 30, 3) * 2 - 0.95) * 1.5;
        D[y * N + x] = Math.max(0, Math.min(1, (1 - r * r) * 0.75 + b * 0.38)) * Math.min(1, edge * 3.2);
      }
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
        var a = D[y * N + x], E = 7, dx = (D[y * N + Math.min(N - 1, x + E)] - D[y * N + Math.max(0, x - E)]) * 0.42 - (x / N - 0.5) * 0.5, dy = (D[Math.min(N - 1, y + E) * N + x] - D[Math.max(0, y - E) * N + x]) * 0.42 - (y / N - 0.5) * 0.5;
        var k = ((y + (q >> 1) * N) * W + x + (q & 1) * N) * 4;
        img.data[k] = a * 255; img.data[k + 1] = 127.5 - Math.max(-1, Math.min(1, dx * 1.7)) * 127; img.data[k + 2] = 127.5 + Math.max(-1, Math.min(1, dy * 1.7)) * 127; img.data[k + 3] = 255;
      }
    }
    x2.putImageData(img, 0, 0);
    var t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
  }

  function create(scene, cam, o) {
    var MAX = o.max || 420, live = [], time = 0;
    var g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    function att(n, s) { var a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }
    var aP = att('iPos', 4), aA = att('iAge', 4), aC = att('iCol', 3);
    var lp = [], lc = []; for (var i = 0; i < LIGHTS; i++) { lp.push(new THREE.Vector4(0, 0, 0, 1)); lc.push(new THREE.Vector3()); }
    var m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      uniforms: { map: { value: atlas() }, res: { value: new THREE.Vector2(o.width, o.height) }, fade: { value: 1 }, key: { value: new THREE.Vector3(-0.45, 0.8, 0.4).normalize() }, lp: { value: lp }, lc: { value: lc } },
      vertexShader: [
        'attribute vec4 iPos, iAge; attribute vec3 iCol; varying vec2 vUv, vRot; varying vec3 vW, vCol; varying vec2 vK;',
        'void main() {',
        '  float s = sin(iAge.x), c = cos(iAge.x); vec2 q = position.xy; vRot = vec2(s, c); vec2 p = vec2(q.x * c - q.y * s, q.x * s + q.y * c) * iPos.w;',
        '  vec4 mv = viewMatrix * vec4(iPos.xyz, 1.); mv.xy += p;',
        '  vW = iPos.xyz + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * p.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * p.y;',
        '  float n = iAge.w; vUv = (q * .5 + .5) * .496 + .002 + vec2(mod(n, 2.), floor(n / 2.)) * .5; vCol = iCol; vK = iAge.yz; gl_Position = projectionMatrix * mv; }'].join('\n'),
      fragmentShader: [
        'uniform sampler2D map; uniform vec2 res; uniform float fade; uniform vec3 key; uniform vec4 lp[' + LIGHTS + ']; uniform vec3 lc[' + LIGHTS + ']; varying vec2 vUv, vRot; varying vec3 vW, vCol; varying vec2 vK;',
        'void main() {',
        '  vec3 t = texture2D(map, vUv).rgb; float e = vK.x * .62, a = smoothstep(e, e + .55, t.r) * vK.y; vec2 b = min(gl_FragCoord.xy, res - gl_FragCoord.xy);',
        '  a *= fade * smoothstep(-.03, .3, vW.y) * smoothstep(0., 150., min(b.x, b.y)); if (a < .004) discard;',
        '  vec2 n2 = t.gb * 2. - 1.; n2 = vec2(n2.x * vRot.y - n2.y * vRot.x, n2.x * vRot.x + n2.y * vRot.y); vec3 n = normalize(vec3(n2 * 1.25, .75)), L = normalize((viewMatrix * vec4(key, 0.)).xyz);',
        '  float d = clamp(dot(n, L) * .62 + .42, 0., 1.), h = clamp(vW.y * .42 + .34, .3, 1.); d *= h;',
        '  vec3 col = vCol * mix(vec3(.3, .3, .345), vec3(1.04, 1.03, 1.), d);',
        '  for (int i = 0; i < ' + LIGHTS + '; i++) { vec3 q = lp[i].xyz - vW; float r = dot(q, q) / (lp[i].w * lp[i].w); vec3 v = normalize((viewMatrix * vec4(q, 0.)).xyz); col += lc[i] * (.35 + .65 * max(0., dot(n, v))) * (1. / (1. + r * 6.)) * (vCol * .6 + .4); }',
        '  gl_FragColor = vec4(col / (1. + max(0., max(col.r, max(col.g, col.b)) - 1.)), a); }'].join('\n')
    });
    var mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 10; scene.add(mesh); g.instanceCount = 0;
    var dir = new THREE.Vector3(), white = new THREE.Color(1, 1, 1);
    function emit(p, v, q) {
      if (live.length >= MAX) return;
      q = q || {}; var c = q.tint || white, dk = q.dark || 1;
      live.push({ x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, s: q.size || 0.3, g: q.grow || 1.3, life: q.life || rand(1.8, 3), age: 0, a: q.a || 0.8, rot: rand(0, 6.28), w: rand(-0.7, 0.7), n: Math.floor(Math.random() * 4), k: rand(0, 6.28), r: c.r * dk, gg: c.g * dk, b: c.b * dk, d: 0 });
    }
    function step(dt) {
      time += dt; var i, p;
      for (i = live.length - 1; i >= 0; i--) {
        p = live[i]; p.age += dt; if (p.age >= p.life) { live[i] = live[live.length - 1]; live.pop(); continue; }
        var k = p.age / p.life, sz = p.s + p.g * (1 - Math.pow(1 - k, 2.2)), drag = Math.exp(-dt * 1.9);
        // Wirbel: langsames, ortsabhängiges Drehfeld; heißer Qualm steigt erst, wenn er langsam geworden ist
        p.vx = p.vx * drag + (Math.sin(p.y * 1.9 + time * 1.3 + p.k) + Math.cos(p.z * 1.4 - time * 0.9)) * 0.55 * dt; p.vz = p.vz * drag + (Math.cos(p.x * 1.5 + time) - Math.sin(p.y * 2.1 + p.k)) * 0.5 * dt;
        p.vy = p.vy * drag + (0.62 + 0.4 * Math.sin(p.x * 1.7 + p.k - time * 1.1)) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; var lo = sz * 0.42; if (p.y < lo) { p.y += (lo - p.y) * Math.min(1, dt * 9); if (p.vy < 0) p.vy = 0; }
        p.rot += p.w * dt * (1 - k * 0.6); p.sz = sz; p.o = p.a * Math.min(1, p.age / 0.1) * Math.pow(1 - k, 0.8);
      }
      cam.getWorldDirection(dir); for (i = 0; i < live.length; i++) { p = live[i]; p.d = p.x * dir.x + p.y * dir.y + p.z * dir.z; } live.sort(function (a, b) { return b.d - a.d; });
      for (i = 0; i < live.length; i++) { p = live[i]; aP.setXYZW(i, p.x, p.y, p.z, p.sz); aA.setXYZW(i, p.rot, p.age / p.life, p.o, p.n); aC.setXYZ(i, p.r, p.gg, p.b); }
      g.instanceCount = live.length; aP.needsUpdate = aA.needsUpdate = aC.needsUpdate = true;
    }
    return { emit: emit, fade: function (k) { m.uniforms.fade.value = k; }, step: step, count: function () { return live.length; }, light: function (i, p, c, power, range) { lp[i].set(p.x, p.y, p.z, range || 1.5); lc[i].set(c.r * power, c.g * power, c.b * power); } };
  }
  root.BurnoutSmoke = { create: create };
})(typeof window !== 'undefined' ? window : this);
