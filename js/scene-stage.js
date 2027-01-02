/* Kulisse der drei Szenen (overlays/starting-soon, brb-pause, stream-ending): eine Landschaft aus Lichtpunkten unter dunklem Himmel, am Horizont Licht in den Farben des Themes.
 * Einbinden:  <canvas id="stage" data-mood="soon | brb | end" aria-hidden="true"></canvas>  und dieses Skript; mit <canvas id="sign"> davor sammelt sich dort ein Zeichen aus Punkten (js/swarm.js).
 *   soon  Flug auf den Horizont zu, das Licht geht auf · brb  die Wellen liegen ruhig · end  die Landschaft zieht davon, das Licht geht langsam unter
 * Höchstens 30 Bilder je Sekunde, damit neben dem Spiel Leistung bleibt; ?fps= ändert das. Bei prefers-reduced-motion steht das Bild. Ohne WebGL bleibt der Farbverlauf der Seite. */
(function () {
  'use strict';
  var cv = document.getElementById('stage'), sign = document.getElementById('sign'); if (!cv) return;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches, mood = cv.dataset.mood, g = cv.getContext('webgl', { alpha: false, antialias: false }); if (!g) return;
  var W = cv.width = 1920, H = cv.height = 1080, css = getComputedStyle(document.documentElement), pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function rgb(n, f) { pen.fillStyle = f; pen.fillStyle = css.getPropertyValue(n).trim() || f; pen.fillRect(0, 0, 1, 1); var d = pen.getImageData(0, 0, 1, 1).data; return [d[0] / 255, d[1] / 255, d[2] / 255]; }
  function prog(v, f) { var p = g.createProgram(); [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]].forEach(function (s) { var h = g.createShader(s[0]); g.shaderSource(h, s[1]); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) console.error('scene-stage: ' + g.getShaderInfoLog(h)); g.attachShader(p, h); }); g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); var U = {}; for (var i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < n; i++) { var u = g.getActiveUniform(p, i).name; U[u] = g.getUniformLocation(p, u); } return { p: p, U: U }; }
  var COL = 'uniform vec3 bg, deep, tint, soft, gold; ', HZ = 0.69;   // Horizont: Anteil der Höhe von oben
  var sky = prog('attribute vec2 a; varying vec2 v; void main(){ v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }',
    'precision highp float; varying vec2 v; uniform float t, up; ' + COL + 'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }' +
    'void main(){ float y = 1. - v.y, hz = ' + HZ.toFixed(2) + ', d = hz - y, x = (v.x - .5) * 1.78; vec3 c = mix(deep * .9, bg * .55, smoothstep(0., .6, abs(d)));' +
    'float s = length(vec2(x * .62, (d - up) * 1.5)); if (d > 0.) { float band = n(vec2(x * 1.6 + t * .012, d * 9. - t * .01)) * .6 + n(vec2(x * 3.7 - t * .02, d * 21.)) * .4; c += tint * exp(-s * 3.1) * (.75 + .5 * band) + soft * exp(-s * 6.) * .16 + gold * exp(-s * 9.) * .5; c += tint * smoothstep(.45, .8, band) * .16 * smoothstep(.0, .12, d) * smoothstep(.5, .1, d);' +
    'vec2 q = vec2(v.x * 1920., y * 1080.) / 7., i = floor(q); float r = h(i); vec2 o = vec2(h(i + 7.), h(i + 13.)) * .6 + .2; c += mix(soft, vec3(1.), r) * step(.985, r) * smoothstep(.16, .0, length(fract(q) - o)) * (.45 + .4 * sin(t * (1. + 2. * h(i + 3.)) + r * 90.)) * smoothstep(.02, .3, d); }' +
    'else { c += tint * exp(d * 9.) * exp(-abs(x) * 1.1) * .34 + gold * exp(d * 26.) * exp(-abs(x) * 3.) * .2; }' +
    'c += gold * exp(-abs(d) * 420.) * exp(-abs(x) * 1.7) * .55; c *= 1. - .45 * smoothstep(.5, 1.1, length((v - .5) * vec2(1.25, 1.05)) * 1.3); gl_FragColor = vec4(c + (h(v * 971. + fract(t)) - .5) / 255. * 1.6, 1.); }');
  var NX = 270, NZ = 118, pts = new Float32Array(NX * NZ * 2), i = 0; for (var z = 0; z < NZ; z++) for (var x = 0; x < NX; x++) { pts[i++] = x / (NX - 1) - 0.5; pts[i++] = z; }
  var land = prog('attribute vec2 a; uniform float t, run; varying vec4 v; ' + COL + 'void main(){ float f = fract(run), z = (a.y + 1. - f) * .46, far = z / ' + (NZ * 0.46).toFixed(2) + ', X = a.x * 58., k = a.y + floor(run);' +
    'float hi = sin(X * .31 + t * .33) * cos(k * .17 - t * .21) * .62 + sin(X * .13 - k * .09 + t * .12) * .9 + sin(X * .83 + k * .41 + t * .5) * .16; float side = smoothstep(3., 24., abs(X)); hi *= .35 + 1.5 * side; hi += side * 1.1;' +
    'float d = z + 2.2, yy = (hi - 2.5) / d; vec2 p = vec2(X / d * 1.12, ' + (1 - 2 * HZ).toFixed(3) + ' + yy * 1.5); gl_Position = vec4(p, 0., 1.); gl_PointSize = clamp(40. / d, 2.4, 13.);' +
    'float crest = smoothstep(.35, 1.9, hi), fade = smoothstep(1., .55, far) * smoothstep(0., .07, far) * smoothstep(1.02, .86, max(abs(p.x), abs(p.y))); v = vec4(mix(mix(tint * 2.2, soft, .3 + .6 * smoothstep(-.6, 1.4, hi)), gold, crest * .85), fade * (.42 + .9 * smoothstep(-.9, 1.6, hi)) * (.75 + .25 * sin(t * 1.3 + X * 3. + k * 5.))); }',
    'precision mediump float; varying vec4 v; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(v.rgb * (smoothstep(.5, .2, r) + pow(1. - r, 2.) * .4) * v.a, 1.); }');
  var quad = g.createBuffer(), grid = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.bindBuffer(g.ARRAY_BUFFER, grid); g.bufferData(g.ARRAY_BUFFER, pts, g.STATIC_DRAW); g.enableVertexAttribArray(0); g.viewport(0, 0, W, H);
  [sky, land].forEach(function (o) { g.useProgram(o.p); [['bg', '--theme-bg', '#0d0d1a'], ['deep', '--theme-surface', '#1a0d2e'], ['tint', '--theme-primary', '#5e2a79'], ['soft', '--theme-accent-2', '#c9a0dc'], ['gold', '--theme-accent', '#f2b705']].forEach(function (c) { if (o.U[c[0]]) g.uniform3fv(o.U[c[0]], rgb(c[1], c[2])); }); });
  function draw(s) {
    var k = 1 - Math.exp(-s / 240), up = mood === 'soon' ? -0.05 + 0.13 * k : mood === 'end' ? 0.07 - 0.13 * k : 0.02, run = mood === 'soon' ? s * 1.5 : mood === 'end' ? 4000 - s * 0.9 : 500 + s * 0.16;
    g.disable(g.BLEND); g.useProgram(sky.p); g.bindBuffer(g.ARRAY_BUFFER, quad); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.uniform1f(sky.U.t, s); g.uniform1f(sky.U.up, up); g.drawArrays(g.TRIANGLES, 0, 3);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.useProgram(land.p); g.bindBuffer(g.ARRAY_BUFFER, grid); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.uniform1f(land.U.t, s); g.uniform1f(land.U.run, run); g.drawArrays(g.POINTS, 0, NX * NZ);
  }
  var gap = 1000 / (Number(new URLSearchParams(location.search).get('fps')) || 30), last = -1e9, t0 = performance.now(); cv.classList.add('on'); draw(0);
  if (!calm) (function loop(now) { requestAnimationFrame(loop); if (now - last < gap - 4) return; last = now; draw((now - t0) / 1000); })(t0);
  // Zeichen aus Punkten über dem Titel; alle 14 s läuft eine Welle hindurch, in „soon“ und „end“ wechselt es die Form
  if (!sign || !window.Swarm) return; var S = Swarm.SHAPES, L = { soon: [S.play, S.star], brb: [S.cup], end: [S.heart, S.star] }[mood] || [S.star], w = Swarm.create(sign, { count: 1700 }), n = 0; if (!w) return;
  var cx = sign.clientWidth / 2, cy = sign.clientHeight / 2, put = function (time) { w.form(L[n++ % L.length], { x: cx, y: cy, w: 210, h: 200, time: time, from: 'around' }); }; put(2.4); if (!calm) setInterval(function () { if (L.length > 1) put(1.6); else w.ring(cx, cy); }, 14000);
})();
