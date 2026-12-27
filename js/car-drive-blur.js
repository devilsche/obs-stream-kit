/* Car Drive: Bewegungsunschärfe aus der Kamerabewegung (Nachbearbeitung des fertigen Bilds).
 *
 *   var B = CarDriveBlur.create(THREE, renderer)
 *   B.render(cam, o)   nach renderer.render(scene, cam) aufrufen; o = { pos, look (Vector3: Kamera ohne Rütteln),
 *                      ground (Fahrbahnhöhe, m), dir (Vector3: Fahrtrichtung, waagerecht), dt (s), amount 0…1,
 *                      cars: [{ holder, len, w, height }] } – diese Autos bleiben scharf (höchstens CARS);
 *                      hood = eigenes Auto in der Haubenkamera (Motorhaube bleibt scharf)
 *   B.prepare()        Shader und Textur vorab anlegen (hinter dem Ladebalken), Bild bleibt unverändert
 *   B.reset()          Kameraschnitt: das nächste Bild ohne Unschärfe
 *   B.dispose()
 *
 * Statt eines eigenen Tiefenbilds (würde Kantenglättung und Leistung kosten) wird die Entfernung je Bildpunkt aus der
 * Strecke geschätzt: unten die Fahrbahn-Ebene, seitlich eine gedachte Wand in WALL m, darüber weit weg. Daraus folgt,
 * wohin der Punkt seit dem letzten Bild gewandert ist: Drehung der Kamera zieht alles, Fahrt zieht nahe Fahrbahn und
 * Ränder, Fluchtpunkt und Himmel bleiben ruhig. Belichtung SHUTTER s, also gleich stark bei jeder Bildrate.
 */
(function (root) {
  'use strict';
  var CARS = 6, SHUTTER = 1 / 70, WALL = 13, MAX = 0.03, TAPS = 9;
  var VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  var FRAG = [
    'varying vec2 vUv;',
    'uniform sampler2D tex; uniform mat4 inv; uniform mat4 prev; uniform vec3 eye; uniform vec3 side;',
    'uniform float ground, k, aspect; uniform vec4 car[' + CARS + '];',
    // 1 = Auto (scharf), 0 = Umgebung; weicher Rand
    'float mask(vec2 p) { float m = 0.0; for (int i = 0; i < ' + CARS + '; i++) { vec4 c = car[i]; if (c.z > 0.0) {',
    '  vec2 q = abs(p - c.xy) / c.zw; m = max(m, 1.0 - smoothstep(0.9, 1.15, pow(pow(q.x, 4.0) + pow(q.y, 4.0), 0.25))); } } return m; }',
    'void main() {',
    '  vec4 base = texture2D(tex, vUv);',
    '  vec4 h = inv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 d = normalize(h.xyz / h.w - eye);',
    '  float tG = d.y < -0.002 ? max(0.3, eye.y - ground) / -d.y : 1e4;',
    '  float tW = ' + WALL.toFixed(1) + ' / max(abs(dot(d, side)), 0.002);',
    '  float t = min(tG, tW); t = mix(t, 2000.0, smoothstep(2.5, 9.0, t * d.y));',
    '  vec4 q = prev * vec4(eye + d * min(t, 2000.0), 1.0);',
    '  if (q.w <= 0.05) { gl_FragColor = base; return; }',
    '  vec2 v = (vUv - (q.xy / q.w * 0.5 + 0.5)) * k; vec2 va = vec2(v.x * aspect, v.y); float L = length(va);',
    '  float m0 = mask(vUv);',
    '  if (L < 0.0007 || m0 > 0.99) { gl_FragColor = base; return; }',
    '  v *= min(1.0, ' + MAX.toFixed(3) + ' / L);',
    // versetzter Start je Bildpunkt: statt Streifen feines Korn
    '  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;',
    '  vec4 sum = base * 0.001; float w = 0.001;',
    '  for (int i = 0; i < ' + TAPS + '; i++) {',
    '    vec2 p = clamp(vUv + v * ((float(i) + 0.5 + n) / ' + TAPS.toFixed(1) + ' - 0.5), 0.0, 1.0);',
    '    float s = 1.0 - mask(p); sum += texture2D(tex, p) * s; w += s; }',   // Autofarbe nicht in die Umgebung ziehen
    '  gl_FragColor = mix(sum / w, base, m0);',
    '}'].join('\n');

  function create(THREE, renderer) {
    var tex = null, size = new THREE.Vector2(), zero = new THREE.Vector2(0, 0), up = new THREE.Vector3(0, 1, 0);
    var now = new THREE.PerspectiveCamera(), prevVP = new THREE.Matrix4(), vp = new THREE.Matrix4(), has = false;
    var last = new THREE.Vector3(), v = new THREE.Vector3();
    var U = { tex: { value: null }, inv: { value: new THREE.Matrix4() }, prev: { value: prevVP }, eye: { value: new THREE.Vector3() },
      side: { value: new THREE.Vector3() }, ground: { value: 0 }, k: { value: 0 }, aspect: { value: 1 }, car: { value: [] } };
    for (var i = 0; i < CARS; i++) U.car.value.push(new THREE.Vector4());
    var mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false });
    var geo = new THREE.PlaneGeometry(2, 2), quad = new THREE.Mesh(geo, mat), sc = new THREE.Scene(), oc = new THREE.Camera();
    quad.frustumCulled = false; sc.add(quad);

    // Bildschirm-Rechteck eines Autos (Mitte, halbe Größe in 0…1); hinter der Kamera → aus
    // hood: Kamera sitzt über der Haube – nur der vordere Teil, nach unten über den Bildrand hinaus
    function rect(c, cam, out, hood) {
      var x0 = 9, x1 = -9, y0 = 9, y1 = -9, front = 0;
      c.holder.updateMatrixWorld();
      for (var i = 0; i < 8; i++) {
        v.set((i & 1 ? 0.5 : hood ? 0.3 : -0.5) * c.len, i & 2 ? c.height * (hood ? 0.72 : 1) : hood ? c.height * 0.5 : 0, (i & 4 ? 0.5 : -0.5) * c.w).applyMatrix4(c.holder.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
        // Ecken hinter der Kamera (Auto direkt daneben) an die Bildebene ziehen, das Rechteck reicht dann bis zum Rand
        if (v.z > -0.2) { if (hood) return false; v.z = -0.2; } else front++;
        v.applyMatrix4(cam.projectionMatrix);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      if (!front) return false;
      if (hood) y0 = -1.6;
      x0 = Math.max(x0, -3); x1 = Math.min(x1, 3); y0 = Math.max(y0, -3); y1 = Math.min(y1, 3);
      if (x1 < -1.1 || x0 > 1.1 || y1 < -1.1 || y0 > 1.1) return false;
      out.set((x0 + x1) / 4 + 0.5, (y0 + y1) / 4 + 0.5, (x1 - x0) / 4 + 0.002, (y1 - y0) / 4 + 0.002);
      return true;
    }
    function render(cam, o) {
      now.fov = cam.fov; now.aspect = cam.aspect; now.near = cam.near; now.far = cam.far; now.updateProjectionMatrix();
      now.position.copy(o.pos); now.up.copy(up); now.lookAt(o.look); now.updateMatrixWorld(true);
      vp.multiplyMatrices(now.projectionMatrix, now.matrixWorldInverse);
      var cut = !has || last.distanceTo(o.pos) > 6 || !(o.dt > 0.001);
      last.copy(o.pos); has = true;
      if (cut || !(o.amount > 0.01)) { prevVP.copy(vp); return false; }
      U.inv.value.copy(vp).invert(); U.eye.value.copy(o.pos); U.side.value.set(-o.dir.z, 0, o.dir.x);
      U.ground.value = o.ground; U.aspect.value = cam.aspect; U.k.value = o.amount * SHUTTER / o.dt;
      var n = 0;
      if (o.hood && rect(o.hood, cam, U.car.value[0], true)) n = 1;
      for (var i = 0; i < o.cars.length && n < CARS; i++) if (rect(o.cars[i], cam, U.car.value[n])) n++;
      for (; n < CARS; n++) U.car.value[n].set(0, 0, 0, 0);
      pass();
      prevVP.copy(vp);
      return true;
    }
    // fertiges Bild kopieren (die Kantenglättung ist darin schon aufgelöst) und verwischt darüber zeichnen
    function pass() {
      renderer.getDrawingBufferSize(size);
      if (!tex || tex.image.width !== size.x || tex.image.height !== size.y) {
        if (tex) tex.dispose();
        tex = new THREE.DataTexture(new Uint8Array(size.x * size.y * 4), size.x, size.y, THREE.RGBAFormat);
        tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
        U.tex.value = tex;
      }
      var ac = renderer.autoClear;
      renderer.copyFramebufferToTexture(zero, tex);
      renderer.autoClear = false;
      try { renderer.render(sc, oc); } finally { renderer.autoClear = ac; }
    }
    function prepare() { U.k.value = 0; has = false; pass(); }
    return { render: render, prepare: prepare, reset: function () { has = false; },
      dispose: function () { if (tex) tex.dispose(); mat.dispose(); geo.dispose(); tex = null; } };
  }
  root.CarDriveBlur = { create: create };
})(window);
