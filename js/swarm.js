/* Schwarm aus Lichtpunkten, der sich zu Formen sammelt: Alerts (alerts/follow, giftsub, raid) und Szenen (js/scene-stage.js).
 *   Swarm.create(canvas, { count }) → s       zeichnet auf ein Bild in der Größe des Elements, sonst durchsichtig; null ohne WebGL
 *   s.form(malen, { x, y, w, h, time, from })  Form annehmen: malen(ctx, w, h) zeichnet sie weiß in ein w×h-Feld, dessen Mitte bei x, y liegt. from = 'sides' | 'below' | 'around' nur beim ersten Mal
 *   s.fling(time, wohin)                       auseinander ('out') oder nach unten ins Bild ('down'), dabei verblassen
 *   s.ring(x, y, stärke)                       Druckwelle durch die Punkte
 *   s.stop()                                   anhalten und leeren
 *   Swarm.SHAPES                               heart, gift, star, cup, play, text(wort, schrift)
 * Jeder Punkt hat einen dunklen Hof, damit er auch vor hellem Himmel steht. Farben kommen aus dem Theme (--theme-accent, --theme-accent-2, --theme-text). Zum Bildrand hin verblassen alle Punkte. Bei prefers-reduced-motion steht die Form sofort da, nichts fliegt. */
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches, TAU = Math.PI * 2;
  var VS = 'attribute vec4 a, b; attribute vec4 r; uniform vec2 size; uniform float k, t, gone, calm; uniform vec3 wave; uniform vec2 way; uniform vec3 c0, c1, c2; varying vec4 vC;' +
    'void main(){ float d = clamp(k * 1.55 - r.x * .55, 0., 1.), e = d * d * (3. - 2. * d); e = mix(e, 1. - pow(1. - d, 3.), .5); vec2 p = mix(a.xy, b.xy, e), q = b.xy - a.xy; float arc = e * (1. - e) * 4.;' +
    'p += vec2(-q.y, q.x) * arc * (r.y - .5) * .5 + vec2(sin(r.z * 40. + t * 1.7), cos(r.w * 37. + t * 1.4)) * arc * 26.;' +
    'p += vec2(sin(t * (.8 + r.y) + r.z * 6.28), cos(t * (.7 + r.z) + r.y * 6.28)) * (1.1 + 3.5 * step(.93, r.w)) * (1. - calm);' +
    'vec2 w = p - wave.xy; float l = length(w), f = exp(-pow((l - wave.z * 900.) / 70., 2.)) * (1. - wave.z); p += w / max(l, 1.) * f * 20.;' +
    'float g = gone * (1. + .6 * r.x); p += (way.y > .5 ? vec2((r.y - .5) * 500., 700. + 500. * r.z) : normalize(b.xy - wave.xy + (r.yz - .5) * 60.) * (260. + 620. * r.y)) * g * g;' +
    'vec2 m = min(p, size - p); float edge = smoothstep(0., 90., min(m.x, m.y)), tw = .72 + .28 * sin(t * (2. + 4. * r.z) + r.w * 50.) * (1. - calm);' +
    'float al = edge * tw * smoothstep(0., .12, k + step(.001, a.z)) * max(0., 1. - g * 1.05) * mix(a.w, b.w, e); gl_Position = vec4(p / size * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); gl_PointSize = mix(3.4, 8.5, pow(r.w, 7.)) * (1. + .9 * arc + f * .5) * 2.6;' +
    'vec3 c = r.z < .66 ? c0 : r.z < .95 ? c1 : c2; vC = vec4(mix(c, c2, f * .3), al); }';
  var FS = 'precision mediump float; uniform vec3 ink; varying vec4 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float core = smoothstep(.5, .3, r), halo = pow(1. - r, 1.6) * .55; gl_FragColor = vec4(mix(ink * halo + vC.rgb * halo * .25, mix(vC.rgb, vec3(1.), smoothstep(.28, .0, r) * .45), core), max(core, halo)) * vC.a; }';

  function rgb(name, fall) {   // jede CSS-Farbe über die Zeichenfläche in Zahlen
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fall, c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    c.fillStyle = fall; c.fillStyle = v; c.fillRect(0, 0, 1, 1); var d = c.getImageData(0, 0, 1, 1).data; return [d[0] / 255, d[1] / 255, d[2] / 255];
  }
  function sample(draw, w, h, n) {
    var c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = Math.ceil(w); c.height = Math.ceil(h); x.fillStyle = x.strokeStyle = '#fff'; draw(x, w, h);
    var d = x.getImageData(0, 0, c.width, c.height).data, hit = [], out = new Float32Array(n * 2); for (var i = 3, k = 0; i < d.length; i += 4, k++) if (d[i] > 140) hit.push(k);
    for (i = 0; i < n; i++) { k = hit.length ? hit[Math.floor((i + Math.random()) / n * hit.length) % hit.length] : 0; out[i * 2] = k % c.width + Math.random() - w / 2; out[i * 2 + 1] = Math.floor(k / c.width) + Math.random() - h / 2; }
    return out;
  }
  function create(canvas, o) {
    var g = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!g) return null;
    var n = o.count, W = canvas.width = canvas.clientWidth || 1920, H = canvas.height = canvas.clientHeight || 1080, p = g.createProgram();
    [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]].forEach(function (s) { var h = g.createShader(s[0]); g.shaderSource(h, s[1]); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) console.error('swarm: ' + g.getShaderInfoLog(h)); g.attachShader(p, h); }); g.linkProgram(p); g.useProgram(p);
    var A = new Float32Array(n * 4), B = new Float32Array(n * 4), R = new Float32Array(n * 4), order = []; for (var i = 0; i < n * 4; i++) R[i] = Math.random(); for (i = 0; i < n; i++) order.push(i); for (i = n - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), z = order[i]; order[i] = order[j]; order[j] = z; }
    var U = {}; ['size', 'k', 't', 'gone', 'calm', 'wave', 'way', 'c0', 'c1', 'c2', 'ink'].forEach(function (u) { U[u] = g.getUniformLocation(p, u); });
    function buf(name, data) { var b = g.createBuffer(), l = g.getAttribLocation(p, name); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, data, g.DYNAMIC_DRAW); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 4, g.FLOAT, false, 0, 0); return b; }
    var ba = buf('a', A), bb = buf('b', B); buf('r', R); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.viewport(0, 0, W, H); g.uniform2f(U.size, W, H); g.uniform1f(U.calm, calm ? 1 : 0); g.uniform3fv(U.c0, rgb('--theme-accent', '#f2b705')); g.uniform3fv(U.c1, rgb('--theme-accent-2', '#c9a0dc')); g.uniform3fv(U.c2, rgb('--theme-text', '#ffffff')); g.uniform3fv(U.ink, rgb('--theme-surface', '#1a0d2e'));
    var t0 = performance.now(), k0 = 0, span = 1, gone0 = 0, goneT = 1, way = 0, wv = null, mid = [W / 2, H / 2], first = true, on = true, raf = 0;
    function put(b, d) { g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferSubData(g.ARRAY_BUFFER, 0, d); }
    function frame(now) {
      raf = 0; if (!on) return; var k = calm ? 1 : Math.min(1, (now - k0) / span), q = gone0 ? Math.min(1, (now - gone0) / goneT) : 0, w = wv ? Math.min(1, (now - wv[2]) / 900) : 1; if (wv && w >= 1) wv = null;
      g.uniform1f(U.k, k); g.uniform1f(U.t, (now - t0) / 1000); g.uniform1f(U.gone, q); g.uniform2f(U.way, 0, way); g.uniform3f(U.wave, wv ? wv[0] : mid[0], wv ? wv[1] : mid[1], calm ? 1 : w);
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.POINTS, 0, n); if (q >= 1) { stop(); return; } if (!calm || q) raf = requestAnimationFrame(frame);
    }
    function go() { if (!raf && on) raf = requestAnimationFrame(frame); }
    function stop() { on = false; cancelAnimationFrame(raf); raf = 0; g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); }
    return {
      form: function (draw, f) {
        var s = sample(draw, f.w, f.h, n), i, m, a; mid = [f.x, f.y];
        if (first) for (i = 0; i < n; i++) { m = Math.random(); a = Math.random() * TAU; A[i * 4] = f.from === 'sides' ? (i % 2 ? -60 - 500 * m : W + 60 + 500 * m) : f.from === 'below' ? f.x + (m - 0.5) * 900 : f.x + Math.cos(a) * (420 + 500 * m); A[i * 4 + 1] = f.from === 'sides' ? f.y + (Math.random() - 0.5) * 420 : f.from === 'below' ? f.y + 420 + 260 * Math.random() : f.y + Math.sin(a) * (300 + 300 * m); A[i * 4 + 3] = 1; }
        else { A.set(B); for (i = 0; i < n; i++) A[i * 4 + 2] = 1; }
        for (i = 0; i < n; i++) { m = order[i]; B[i * 4] = f.x + s[m * 2]; B[i * 4 + 1] = f.y + s[m * 2 + 1]; B[i * 4 + 3] = 1; }
        first = false; put(ba, A); put(bb, B); k0 = performance.now(); span = (f.time || 1.2) * 1000; go();
      },
      fling: function (time, to) { gone0 = performance.now(); goneT = (calm ? 0.3 : time) * 1000; way = to === 'down' ? 1 : 0; go(); },
      ring: function (x, y) { if (!calm) { wv = [x, y, performance.now()]; go(); } },
      stop: stop
    };
  }
  function path(x, w, h, pts) { x.beginPath(); pts.forEach(function (p, i) { if (i) x.lineTo(p[0] * w, p[1] * h); else x.moveTo(p[0] * w, p[1] * h); }); x.closePath(); }
  var SHAPES = {
    heart: function (x, w, h) { x.beginPath(); x.moveTo(w * 0.5, h * 0.96); x.bezierCurveTo(w * 0.1, h * 0.66, 0, h * 0.46, 0, h * 0.3); x.bezierCurveTo(0, h * 0.06, w * 0.36, -h * 0.06, w * 0.5, h * 0.24); x.bezierCurveTo(w * 0.64, -h * 0.06, w, h * 0.06, w, h * 0.3); x.bezierCurveTo(w, h * 0.46, w * 0.9, h * 0.66, w * 0.5, h * 0.96); x.fill(); },
    gift: function (x, w, h) { x.fillRect(w * 0.08, h * 0.5, w * 0.36, h * 0.48); x.fillRect(w * 0.56, h * 0.5, w * 0.36, h * 0.48); x.fillRect(0, h * 0.29, w * 0.44, h * 0.16); x.fillRect(w * 0.56, h * 0.29, w * 0.44, h * 0.16); x.lineWidth = w * 0.065; [-1, 1].forEach(function (s) { x.beginPath(); x.moveTo(w * 0.5, h * 0.27); x.bezierCurveTo(w * (0.5 + s * 0.05), h * 0.02, w * (0.5 + s * 0.38), -h * 0.02, w * (0.5 + s * 0.33), h * 0.16); x.bezierCurveTo(w * (0.5 + s * 0.29), h * 0.27, w * (0.5 + s * 0.12), h * 0.27, w * 0.5, h * 0.27); x.stroke(); }); },
    star: function (x, w, h) { var P = []; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.21 : 0.5; P.push([0.5 + Math.cos(a) * r, 0.53 + Math.sin(a) * r]); } path(x, w, h, P); x.fill(); },
    play: function (x, w, h) { x.lineWidth = w * 0.06; x.beginPath(); x.arc(w / 2, h / 2, w * 0.44, 0, TAU); x.stroke(); path(x, w, h, [[0.39, 0.28], [0.74, 0.5], [0.39, 0.72]]); x.fill(); },
    cup: function (x, w, h) { x.beginPath(); x.moveTo(w * 0.1, h * 0.42); x.lineTo(w * 0.74, h * 0.42); x.lineTo(w * 0.7, h * 0.78); x.quadraticCurveTo(w * 0.67, h * 0.9, w * 0.54, h * 0.9); x.lineTo(w * 0.3, h * 0.9); x.quadraticCurveTo(w * 0.17, h * 0.9, w * 0.14, h * 0.78); x.closePath(); x.fill(); x.lineWidth = w * 0.06; x.beginPath(); x.ellipse(w * 0.77, h * 0.6, w * 0.13, h * 0.11, 0, -Math.PI / 2, Math.PI / 2); x.stroke(); x.fillRect(w * 0.04, h * 0.94, w * 0.76, h * 0.05); x.lineWidth = w * 0.035; [0.28, 0.43, 0.58].forEach(function (a) { x.beginPath(); x.moveTo(w * a, h * 0.35); x.bezierCurveTo(w * (a - 0.09), h * 0.24, w * (a + 0.09), h * 0.16, w * a, h * 0.03); x.stroke(); }); },
    text: function (word, font) { return function (x, w, h) { var s = h; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 ' + s + 'px ' + font; s *= Math.min(1, w * 0.98 / x.measureText(word).width); x.font = '900 ' + s + 'px ' + font; x.fillText(word, w / 2, h * 0.54); }; }
  };
  window.Swarm = { create: create, SHAPES: SHAPES, calm: calm };
})();
