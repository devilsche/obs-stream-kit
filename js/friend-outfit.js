/* Friend-Outfit: Strickmütze mit Bommel und Schal für den Hund (js/friend-dog.js), three r128.
 *
 *   var o = FriendOutfit.fit({ B: knochen, meshes: [sichtbare SkinnedMeshes], hat: true, scarf: true, colors: ['#5e2a79', '#f2b705'] });
 *   o.update(dt);   // jedes Bild (Schalenden schwingen nach)
 *   o.dispose();
 *
 * Maße kommen aus dem Modell selbst (Ecken der Haut, die am Kopf- bzw. Halsknochen hängen), daher passt es auf das
 * Shiba-/Pinscher-Mesh genauso wie auf ein eigenes Modell aus dem Rig-Editor. Mütze und Schalring hängen fest am
 * Kopf- bzw. Halsknochen und machen jede Haltung mit; die Schalenden pendeln mit Schwerkraft und Trägheit.
 */
(function (root) {
  'use strict';
  var THREE = root.THREE;
  var UP = new THREE.Vector3(0, 1, 0);

  // Strickmuster als Textur: Rippen (senkrecht) + Querstreifen in der Zweitfarbe
  function knitTexture(c1, c2, stripes) {
    var cv = document.createElement('canvas'); cv.width = 128; cv.height = 256;
    var x = cv.getContext('2d');
    x.fillStyle = c1; x.fillRect(0, 0, 128, 256);
    (stripes || []).forEach(function (s) { x.fillStyle = c2; x.fillRect(0, s[0] * 256, 128, (s[1] - s[0]) * 256); });
    // Maschen: schmale helle/dunkle Rippen
    for (var i = 0; i < 128; i += 8) {
      x.fillStyle = 'rgba(255,255,255,0.10)'; x.fillRect(i, 0, 3, 256);
      x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(i + 5, 0, 2, 256);
    }
    for (var j = 0; j < 256; j += 6) { x.fillStyle = 'rgba(0,0,0,0.08)'; x.fillRect(0, j, 128, 1); }
    var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  function fuzzTexture(c) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 64;
    var x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 64, 64);
    for (var i = 0; i < 400; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)'; x.fillRect(Math.random() * 64, Math.random() * 64, 2, 2); }
    var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t;
  }

  // Hautpunkte in Weltkoordinaten, gruppiert nach dem Knochen mit dem größten Gewicht
  function skinPoints(meshes, want) {
    var out = [], v = new THREE.Vector3();
    meshes.forEach(function (m) {
      var pos = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
      if (!pos || !si || !sw) return;
      var bones = m.skeleton.bones, n = pos.count, step = n > 40000 ? 2 : 1;
      for (var i = 0; i < n; i += step) {
        var bi = si.getX(i), bw = sw.getX(i);
        if (sw.getY(i) > bw) { bi = si.getY(i); bw = sw.getY(i); }
        if (sw.getZ(i) > bw) { bi = si.getZ(i); bw = sw.getZ(i); }
        if (sw.getW(i) > bw) { bi = si.getW(i); }
        var b = bones[bi]; if (!b || !want(b)) continue;
        v.fromBufferAttribute(pos, i); m.boneTransform(i, v); v.applyMatrix4(m.matrixWorld);
        out.push(v.clone());
      }
    });
    return out;
  }
  function under(b, top) { while (b) { if (b === top) return true; b = b.parent; } return false; }
  function pct(arr, p) { if (!arr.length) return 0; var a = arr.slice().sort(function (x, y) { return x - y; }); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; }

  // Objekt an einen Knochen hängen und dabei die Weltlage behalten
  function attachAt(bone, obj, pos, quat, scale) {
    obj.position.copy(pos); obj.quaternion.copy(quat); obj.scale.setScalar(scale || 1);
    bone.parent.updateMatrixWorld(true); bone.add(obj);
    var inv = new THREE.Matrix4().copy(bone.matrixWorld).invert();
    obj.matrix.compose(pos, quat, new THREE.Vector3(scale || 1, scale || 1, scale || 1)).premultiply(inv);
    obj.matrix.decompose(obj.position, obj.quaternion, obj.scale);
  }
  function basisQuat(xAx, yAx, zAx) { return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAx, yAx, zAx)); }

  function fit(o) {
    var B = o.B, meshes = o.meshes.filter(function (m) { return m.isSkinnedMesh && m.visible !== false; });
    var c1 = (o.colors && o.colors[0]) || '#5e2a79', c2 = (o.colors && o.colors[1]) || '#f2b705';
    var parts = [], mats = [], swing = [];
    if (!B.head || !meshes.length) return { update: function () {}, dispose: function () {} };
    meshes.forEach(function (m) { m.updateMatrixWorld(true); });

    // Kopfrichtungen: vorne = Kopf → Nasenlöcher (waagrecht), quer = vorne × oben
    var hp = B.head.getWorldPosition(new THREE.Vector3()), nose = new THREE.Vector3(), nn = 0;
    ['L_nostril', 'R_nostril', 'nose'].forEach(function (k) { if (B[k]) { nose.add(B[k].getWorldPosition(new THREE.Vector3())); nn++; } });
    var fwd = nn ? nose.multiplyScalar(1 / nn).sub(hp) : new THREE.Vector3(1, 0, 0);
    fwd.y = 0; if (fwd.lengthSq() < 1e-8) fwd.set(1, 0, 0); fwd.normalize();
    var lat = new THREE.Vector3().crossVectors(fwd, UP).normalize();

    if (o.hat !== false) {
      // Mitte zwischen den Ohransätzen; Kopfbreite und Schädeldecke aus der Haut am Kopf (ohne Ohren/Kiefer)
      var mid = hp.clone(), eb = [B.L_ear_base, B.R_ear_base].filter(Boolean);
      if (eb.length === 2) mid = eb[0].getWorldPosition(new THREE.Vector3()).add(eb[1].getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
      var skull = skinPoints(meshes, function (b) { return under(b, B.head) && !/ear|jaw|tongue|teeth|lip|nostril|nose|eye/i.test(b.name); });
      var d = new THREE.Vector3(), wide = [], ups = [];
      var span = 0; skull.forEach(function (p) { span = Math.max(span, 2 * Math.abs(d.subVectors(p, mid).dot(lat))); });
      skull.forEach(function (p) { d.subVectors(p, mid); if (Math.abs(d.dot(fwd)) < 0.25 * Math.max(1e-3, span)) wide.push(Math.abs(d.dot(lat))); });
      var halfW = Math.max(pct(wide, 0.92), 1e-3);
      skull.forEach(function (p) { d.subVectors(p, mid); if (Math.abs(d.dot(lat)) < halfW * 0.45 && Math.abs(d.dot(fwd)) < halfW * 0.6) ups.push(d.y); });
      var top = ups.length ? pct(ups, 0.97) : halfW;
      var R = halfW * 0.92;                                   // Mützenradius: knapp die Kopfbreite
      var hat = new THREE.Group();
      var knit = knitTexture(c1, c2, [[0.30, 0.42], [0.55, 0.62]]); knit.repeat.set(3, 1);
      var mKnit = new THREE.MeshStandardMaterial({ map: knit, roughness: 0.95, metalness: 0 });
      var brimTex = knitTexture(c2, c1, []); brimTex.repeat.set(6, 1);
      var mBrim = new THREE.MeshStandardMaterial({ map: brimTex, roughness: 0.95, metalness: 0 });
      var mPom = new THREE.MeshStandardMaterial({ map: fuzzTexture(o.pomColor || '#f4efe6'), roughness: 1, metalness: 0 });
      mats.push(mKnit, mBrim, mPom);
      // Kuppel (Halbkugel, nach oben etwas gestreckt), Umschlag als Wulst, Bommel obendrauf
      var dome = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mKnit);
      dome.scale.set(1, 1.05, 0.92); hat.add(dome);
      var brim = new THREE.Mesh(new THREE.TorusGeometry(R * 1.0, R * 0.2, 10, 32), mBrim);
      brim.rotation.x = Math.PI / 2; brim.scale.set(1, 0.92, 1); brim.position.y = R * 0.05; hat.add(brim);
      // Boden im Umschlag: von hinten und unten sieht man sonst in die leere Mütze
      var mIn = new THREE.MeshStandardMaterial({ color: 0x1a1016, roughness: 1, metalness: 0, side: THREE.DoubleSide }); mats.push(mIn);
      var inner = new THREE.Mesh(new THREE.CircleGeometry(R, 28), mIn); inner.rotation.x = -Math.PI / 2; inner.position.y = R * 0.05; inner.scale.y = 0.92; hat.add(inner);
      var pom = new THREE.Mesh(new THREE.IcosahedronGeometry(R * 0.46, 2), mPom);
      pom.position.y = R * 1.22; hat.add(pom);
      hat.traverse(function (m) { if (m.isMesh) m.frustumCulled = false; });
      // Sitz: auf der Schädeldecke, etwas eingesunken, leicht nach hinten gekippt; x = vorne, z = quer
      var pos = mid.clone().addScaledVector(UP, top - R * 0.28).addScaledVector(fwd, -R * 0.12);
      // Basis (vorne, oben, quer) muss rechtshändig sein: z = x × y; Drehung um z kippt die Spitze nach hinten
      var q = basisQuat(fwd, UP, new THREE.Vector3().crossVectors(fwd, UP)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.22));
      attachAt(B.head, hat, pos, q);
      parts.push(hat);
    }

    var neckBone = B.neck_base || B.neck_mid;
    if (o.scarf !== false && neckBone) {
      // Halsachse: Halsansatz → Kopf; Schal sitzt im unteren Drittel des Halses
      var np = neckBone.getWorldPosition(new THREE.Vector3()), ax = hp.clone().sub(np), len = ax.length(); ax.normalize();
      var down = UP.clone().negate(); down.addScaledVector(ax, -down.dot(ax)); if (down.lengthSq() < 1e-6) down.copy(fwd); down.normalize();   // Kehle
      var side = new THREE.Vector3().crossVectors(ax, down).normalize();
      // Querschnitt: alle Hautpunkte in einer dünnen Scheibe quer zur Halsachse (ohne Kopf, Beine, Rute) – nur die
      // Halsknochen reichen nicht, die Haut im Nacken hängt am Rücken. Ausreißer (Schulter/Brust) über den Abstand weg.
      var at = 0.32 * len, band = 0.12 * len, cen = new THREE.Vector3(), dv = new THREE.Vector3(), org = np.clone().addScaledVector(ax, at);
      var cut = skinPoints(meshes, function (b) { return !under(b, B.head) && !/toe|leg|arm|hand|foot|knee|elbow|tail|ankle|wrist|thigh/i.test(b.name); })
        .filter(function (p) { return Math.abs(dv.subVectors(p, org).dot(ax)) < band; });
      var rad = cut.map(function (p) { dv.subVectors(p, org); dv.addScaledVector(ax, -dv.dot(ax)); return dv.length(); }), rMed = pct(rad, 0.5);
      cut = cut.filter(function (p, k) { return rad[k] < rMed * 1.7; });
      var ss = [], dd = [];
      cut.forEach(function (p) { dv.subVectors(p, org); ss.push(dv.dot(side)); dd.push(dv.dot(down)); });
      var s0 = pct(ss, 0.03), s1 = pct(ss, 0.97), d0 = pct(dd, 0.03), d1 = pct(dd, 0.97);
      if (cut.length < 8) { s0 = d0 = -len * 0.3; s1 = d1 = len * 0.3; }
      cen.copy(org).addScaledVector(side, (s0 + s1) / 2).addScaledVector(down, (d0 + d1) / 2);
      var ru = Math.max((s1 - s0) / 2, len * 0.12) * 1.06, rw = Math.max((d1 - d0) / 2, len * 0.12) * 1.05;
      var tube = Math.min(ru, rw) * 0.26;
      var ring = new THREE.Group();
      var sk = knitTexture(c2, c1, [[0, 0.18], [0.36, 0.5], [0.68, 0.82]]); sk.repeat.set(1, 1);
      var mScarf = new THREE.MeshStandardMaterial({ map: sk, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
      var skEnd = knitTexture(c2, c1, [[0, 0.14], [0.28, 0.42], [0.56, 0.70], [0.84, 0.98]]);
      var mEnd = new THREE.MeshStandardMaterial({ map: skEnd, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
      mats.push(mScarf, mEnd);
      // Ring als Ellipse in der Ebene (quer = x, Kehle = y); Wulst leicht platt gedrückt
      var curve = new THREE.EllipseCurve(0, 0, ru, rw, 0, Math.PI * 2, false, 0);
      var pts = curve.getPoints(48).map(function (p) { return new THREE.Vector3(p.x, p.y, 0); });
      var band3 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 64, tube, 10, true), mScarf);
      band3.scale.z = 1.5; ring.add(band3);
      // Knoten an der Kehle, leicht zur Seite
      var knotAt = new THREE.Vector3(ru * 0.35, rw * 0.95, 0);
      var knot = new THREE.Mesh(new THREE.SphereGeometry(tube * 1.25, 14, 10), mScarf);
      knot.position.copy(knotAt); knot.scale.set(1.1, 0.9, 1.3); ring.add(knot);
      ring.traverse(function (m) { if (m.isMesh) m.frustumCulled = false; });
      attachAt(neckBone, ring, cen, basisQuat(side, down, ax.clone().negate()));   // rechtshändig: side × down = −ax
      parts.push(ring);
      // zwei Enden am Knoten: flache, leicht gewölbte Streifen, hängen nach unten (lokal −y) und pendeln
      [[ru * 2.3, 0.18, -0.05], [ru * 1.8, -0.22, 0.05]].forEach(function (e, i) {
        var L = e[0], W = tube * 2.6;
        var g = new THREE.PlaneGeometry(W, L, 1, 8); g.translate(0, -L / 2, 0);
        var pa = g.attributes.position; for (var k = 0; k < pa.count; k++) pa.setZ(k, Math.sin((pa.getX(k) / W + 0.5) * Math.PI) * W * 0.15);
        g.computeVertexNormals();
        var strip = new THREE.Mesh(g, mEnd); strip.frustumCulled = false;
        // Fransen am Ende
        for (var f = -2; f <= 2; f++) {
          var fr = new THREE.Mesh(new THREE.BoxGeometry(W * 0.08, L * 0.12, W * 0.06), mEnd);
          fr.position.set(f * W * 0.2, -L - L * 0.05, 0); strip.add(fr);
        }
        var pivot = new THREE.Group(); pivot.position.copy(knotAt).add(new THREE.Vector3(0, 0, i ? tube * 0.6 : -tube * 0.6));
        pivot.add(strip); ring.add(pivot);
        swing.push({ pivot: pivot, dir: null, vel: new THREE.Vector3(), last: null, spread: e[1], twist: e[2] });
      });
    }

    var wp = new THREE.Vector3(), pq = new THREE.Quaternion(), tq = new THREE.Quaternion(), dn = new THREE.Vector3(), Y = new THREE.Vector3(0, -1, 0), th = new THREE.Vector3();
    function update(dt) {
      if (!dt) return;
      swing.forEach(function (s) {
        s.pivot.getWorldPosition(wp);
        if (!s.last) { s.last = wp.clone(); s.dir = new THREE.Vector3(0, -1, 0); s.prevV = new THREE.Vector3(); }
        // Pendel: zieht nach unten, Beschleunigung des Aufhängepunkts lenkt aus (Trägheit), gedämpft
        var v = wp.clone().sub(s.last).divideScalar(dt); s.last.copy(wp);
        var acc = v.clone().sub(s.prevV).divideScalar(dt); s.prevV.copy(v);
        if (acc.length() > 60) acc.setLength(60);
        s.pivot.parent.getWorldQuaternion(pq); th.set(0, 1, 0).applyQuaternion(pq);   // Ring-y = Richtung Kehle
        dn.set(0, -1, 0).addScaledVector(th, 0.75).addScaledVector(acc, -0.012).normalize();
        s.vel.addScaledVector(dn.sub(s.dir), 40 * dt).multiplyScalar(Math.exp(-5 * dt));
        s.dir.addScaledVector(s.vel, dt * 6).normalize();
        if (s.dir.y > 0.2) { s.dir.y = 0.2; s.dir.normalize(); }
        // Weltdrehung: lokal −y → s.dir, dann in Elternraum umrechnen
        tq.setFromUnitVectors(Y, s.dir);
        s.pivot.parent.getWorldQuaternion(pq);
        s.pivot.quaternion.copy(pq.invert().multiply(tq));
        s.pivot.rotateZ(s.spread); s.pivot.rotateY(s.twist);
      });
    }
    function dispose() {
      parts.forEach(function (p) {
        if (p.parent) p.parent.remove(p);
        p.traverse(function (m) { if (m.geometry) m.geometry.dispose(); });
      });
      mats.forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
      parts = []; swing = [];
    }
    return { update: update, dispose: dispose };
  }

  root.FriendOutfit = { fit: fit };
})(window);
