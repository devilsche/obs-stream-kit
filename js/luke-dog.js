/* Luke: der echte Hund als Overlay-Freund (effects/friend.html), three r128 + GLTFLoader.
 * Gleiche Schnittstelle wie FriendDog (js/friend-dog.js): create(opt) → { ready, react, act, weather, setOutfit … }.
 *
 * Modell assets/friend/luke.glb: Körper aus „Miniature Pinscher“ von 3DChuang-Ke-Ji (CC BY), nach Fotos umgebaut
 * (Kippohren, Sichelrute, Maul, Augen, Fellzeichnung); Skelett und Bewegungen aus „Bloodhound“ von SeaDragon1 (CC BY-SA),
 * auf Lukes Maße umgerechnet. Achsen im Modell: +x vorn, y oben, +z rechts; Boden y = 0.
 *
 * Aufbau: Grundhaltung (stehen/sitzen/liegen) mit echten Übergängen aus den Clips; Gang nach Tempo (Schritt, Trab,
 * Galopp), Schrittfolge an die Geschwindigkeit gekoppelt, damit die Pfoten nicht rutschen. Kleine Zusätze (Bellen,
 * Blinzeln, Wedeln, Pfote geben …) drehen Knochen nach dem Mixer; vor dem nächsten Bild wird der Stand davor
 * wiederhergestellt, sonst addieren sie sich auf.
 */
(function (root) {
  'use strict';
  var THREE = root.THREE;
  var DEFAULT_REACTIONS = { follow: 'happy', sub: 'roll', resub: 'roll', giftsub: 'roll', raid: 'zoomies', bits: 'paw',
    donation: 'paw', welcome: 'paw', burnout: 'bark', pet: 'pet', fire: 'pee' };
  // Welche Grundhaltung ein Modus braucht (alles andere: stehen)
  var POSTURE = { sit: 'sit', beg: 'sit', shake: 'sit', lookup: 'sit', lie: 'lie', sleep: 'lie', roll: 'lie', dead: 'lie', hide: 'lie', down: 'lie' };
  // Übergänge: Clip und Tempo (negativ = rückwärts)
  var TRANS = { 'stand>sit': ['sit', 1.7], 'sit>stand': ['unsit', 1.35], 'stand>lie': ['lay', 1.6], 'lie>stand': ['lay', -2.1], 'sit>lie': ['sitlay', 1.7], 'lie>sit': ['sitlay', -2] };
  // Clips für Modi im Stehen: Name, Tempo
  var STAND_CLIP = { idle: ['smell', 0.75], stance: ['smell', 0], cower: ['sneak', 0, 0.683], shakeoff: ['shake', 1.5], pee: ['pee', 0.9], flail: ['swim', 2.4], dig: ['dig', 1], sniff: ['walksniff', 0] };
  var GAITS = [['walk', 0.70, 1.15], ['trot', 1.67, 2.35], ['run', 3.73, 99]];   // Clip, Tempo bei Originalgeschwindigkeit, bis zu diesem Tempo

  function create(opt) {
    var canvas = opt.canvas, W = canvas.width || 1920, H = canvas.height || 1080;
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: !!opt.manual });
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setClearColor(0, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, W / H, 0.05, 200);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6a5a48, 1.05));
    var key = new THREE.DirectionalLight(0xfff4e6, 1.35); key.position.set(3, 5, 4); scene.add(key);
    var rim = new THREE.DirectionalLight(0xc4d0ff, 1.1); rim.position.set(-4, 3, -3); scene.add(rim);      // löst das schwarze Fell vom dunklen Spielbild
    var fill = new THREE.DirectionalLight(0xffffff, 0.35); fill.position.set(-3, 1, 4); scene.add(fill);
    var sc = document.createElement('canvas'); sc.width = sc.height = 128;
    var sx = sc.getContext('2d'), sg = sx.createRadialGradient(64, 64, 4, 64, 64, 64);
    sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); sx.fillStyle = sg; sx.fillRect(0, 0, 128, 128);
    var shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
    var holder = new THREE.Group(), fxg = new THREE.Group(); scene.add(holder); holder.add(fxg);   // fxg: Rollen, Wirbeln
    var UP = new THREE.Vector3(0, 1, 0), TOP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(1, 0, 0), LAT = new THREE.Vector3(0, 0, -1);
    var B = {}, BONES = [], CLEAN = null, mixer = null, actions = {}, bodyMesh = null, mats = [];

    // Kamera wie beim bisherigen Hund: ~sizePx hoch, Boden 36 px über dem unteren Rand
    var sizePx = Math.max(60, Math.min(500, opt.sizePx || 170));
    var pxPerUnit = sizePx / 0.80, visH = H / pxPerUnit, halfW = visH / 2 * (W / H);
    var dist = visH / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), camY = visH / 2 - 36 / pxPerUnit;
    cam.position.set(0, camY, dist); cam.lookAt(0, camY, 0); cam.updateProjectionMatrix();
    var AREAS = { full: [-halfW + 0.6, halfW - 0.6], left: [-halfW + 0.6, -halfW * 0.25], right: [halfW * 0.25, halfW - 0.6], center: [-halfW * 0.35, halfW * 0.35] };
    var area = AREAS[opt.area] || AREAS.full, RANGE = halfW - 0.45;

    var S = { mode: 'idle', posture: 'stand', trans: 0, next: null, turning: false, face: null, dir: 1, x: opt.startX != null && isFinite(opt.startX) ? Math.max(area[0], Math.min(area[1], opt.startX)) : (area[0] + area[1]) / 2, z: 0, v: 0, target: null, vmax: 0,
      yawRate: 0, gait: null, wag: 0.4, bark: 1, growlT: 9, growlLeft: 0, growlNext: 0, w: {}, blink: 2, lid: 0, pant: 0, fly: null, rollT: 0, ear: [0, 0], earV: [0, 0], lastY: 0, lastV: 0, peeX: null, clip: null, breath: 0 };

    var ready = new Promise(function (resolve, reject) {
      new THREE.GLTFLoader().load(opt.model, function (g) {
        var dog = g.scene; fxg.add(dog);
        dog.traverse(function (o) {
          if (o.isBone) { B[o.name] = o; BONES.push(o); }
          if (o.isMesh) { o.frustumCulled = false; mats.push(o.material); if (o.material.map) { bodyMesh = o; o.material.map.anisotropy = 4; o.material.normalScale.set(0.7, 0.7); } }
        });
        // Namen, die das Outfit erwartet
        B.head = B.Head; B.neck_base = B.Neck01; B.L_ear_base = B.fLeftEar; B.R_ear_base = B.fRightEar;
        B.nose = new THREE.Object3D(); B.Head.add(B.nose);
        dog.updateMatrixWorld(true);
        B.nose.position.copy(B.Head.worldToLocal(new THREE.Vector3(0.547, 0.645, -0.085)));
        mixer = new THREE.AnimationMixer(dog);
        g.animations.forEach(function (c) { actions[c.name] = mixer.clipAction(c); });
        play('smell', { fade: 0, speed: 0.75 }); mixer.update(0); snap();
        holder.updateMatrixWorld(true); fitOutfit(); resolve();
      }, null, function (e) { console.error('[friend] model failed', e); reject(e); });
    });

    var outfit = null;
    function fitOutfit() {
      if (outfit) { outfit.dispose(); outfit = null; }
      if (opt.outfit === false || !root.FriendOutfit || !B.head) return;
      // in Grundstellung vermessen (Hund steht im Ursprung, Blick +x)
      var p = holder.position.clone(), r = holder.rotation.y; holder.position.set(0, 0, 0); holder.rotation.y = 0; holder.updateMatrixWorld(true);
      outfit = root.FriendOutfit.fit({ B: B, meshes: [bodyMesh], hat: opt.hat !== false, scarf: opt.scarf !== false, colors: opt.outfitColors });
      holder.position.copy(p); holder.rotation.y = r; holder.updateMatrixWorld(true);
    }

    // ── Clips ──
    function snap() { CLEAN = BONES.map(function (b) { return [b.quaternion.clone(), b.position.clone()]; }); }
    function unsnap() { if (CLEAN) for (var i = 0; i < BONES.length; i++) { BONES[i].quaternion.copy(CLEAN[i][0]); BONES[i].position.copy(CLEAN[i][1]); } }
    function play(name, o) {
      o = o || {}; var a = actions[name]; if (!a) return;
      var fade = o.fade == null ? 0.3 : o.fade, sp = o.speed == null ? 1 : o.speed, old = S.clip;
      if (old === name && !o.once) { a.timeScale = sp; return; }
      var phase = old && o.sync ? actions[old].time / actions[old].getClip().duration : 0;
      if (old && old !== name) { actions[old].stopFading(); actions[old].fadeOut(fade || 0.001); }
      var len = a.getClip().duration, at = a.time;
      if (old === name) { a.paused = false; a.enabled = true; a.timeScale = sp; if (sp > 0 && at >= len - 0.01) a.time = 0; }
      else { a.stopFading(); a.reset(); a.setEffectiveWeight(1); a.timeScale = sp; a.time = o.at != null ? o.at * len : sp < 0 ? len : phase * len; if (fade) a.fadeIn(fade); }
      a.setLoop(o.once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = !!o.once; a.play();
      S.clip = name;
    }
    function clipLen(n) { return actions[n] ? actions[n].getClip().duration : 1; }

    // Knochen um eine Weltachse drehen
    var tq = new THREE.Quaternion(), pq = new THREE.Quaternion(), ax = new THREE.Vector3();
    function turn(bone, axis, ang) {
      if (!bone || !ang) return;
      bone.parent.getWorldQuaternion(pq); pq.invert(); ax.copy(axis).applyQuaternion(pq).normalize();
      tq.setFromAxisAngle(ax, ang); bone.quaternion.premultiply(tq); bone.updateMatrixWorld(true);
    }

    // ── Ton ──
    var vol = (opt.volume == null ? 0.5 : opt.volume) * (typeof root.__SOUND_LEVEL__ === 'number' ? root.__SOUND_LEVEL__ : 1);
    function sound(src, v, lo, hi) {
      if (!opt.sound || vol <= 0 || !src) return;
      var a = new Audio(src); a.volume = Math.min(1, v); a.preservesPitch = false; a.mozPreservesPitch = false; a.playbackRate = lo + Math.random() * (hi - lo);
      var pr = a.play(); if (pr && pr.catch) pr.catch(function () { /* Browser ohne Klick: stumm */ });
    }
    function bark() { S.bark = 0; sound(opt.barkSound, vol, 0.94, 1.08); }
    function growl() { S.growlT = 0; sound(opt.growlSound, vol * 0.9, 0.85, 1); }

    // ── Ablauf: Schritte nacheinander ──
    // goto {x, gait} · mode {m, dur, face, growl} · bark {n, gap} · wag {v} · face {hour, dur} · wait {dur} · fly {kind, dur, dir} · call {fn}
    var plan = [], step = null, stepT = 0, lastEvent = 0, clockT = 0, t = 0, roam = opt.roam !== false;
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function clamp(x) { return Math.max(area[0], Math.min(area[1], x)); }
    function setMode(m) { if (S.mode !== m) S.rollT = 0; S.mode = m; }
    function startStep(s) {
      step = s; stepT = 0; s.settled = false;
      if (s.do === 'goto') { S.target = s.x; S.dir = s.x > S.x ? 1 : -1; S.face = null; S.vmax = s.gait === 'run' ? 3.1 : s.gait === 'trot' ? 1.7 : s.gait === 'sniff' ? 0.8 : 0.78; S.sniff = s.gait === 'sniff'; setMode('move'); }
      else if (s.do === 'mode') { if (s.face != null) S.face = s.face; setMode(s.m); if (s.growl) { S.growlLeft = s.growl; S.growlNext = 0.3; } }
      else if (s.do === 'call') { try { s.fn(); } catch (e) { console.error('[friend]', e); } }
      else if (s.do === 'fly') {
        var dir = s.dir || (S.x > 0 ? -1 : 1);
        S.fly = { kind: s.kind, t0: t, dur: s.dur || 3, x0: S.x, dir: dir, dist: s.kind === 'tsunami' ? Math.min(2.6, Math.abs((dir > 0 ? area[1] : area[0]) - S.x)) : 0 };
        setMode('flail');
      }
      else if (s.do === 'face') { S.face = s.hour; if (S.mode === 'move') setMode('idle'); }
      else if (s.do === 'wag') S.wag = s.v;
      else if (s.do === 'bark') { s.left = s.n || 1; s.wait = 0; }
    }
    function stepDone(dt) {
      var s = step;
      // Haltungswechsel und Drehen zählen nicht zur Dauer
      if ((s.do === 'mode' || s.do === 'face') && !s.settled) { stepT += dt; if ((S.trans > 0 || S.turning || S.posture !== need()) && stepT < 7) return false; s.settled = true; stepT = 0; }
      stepT += dt;
      if (s.do === 'goto') { if ((S.dir > 0 ? S.x >= s.x - 0.03 : S.x <= s.x + 0.03) || stepT > 18) { S.target = null; setMode('idle'); return true; } return false; }
      if (s.do === 'bark') { s.wait -= dt; if (s.wait <= 0 && s.left > 0) { bark(); s.left--; s.wait = s.gap || 0.45; } return s.left <= 0 && s.wait <= 0; }
      if (s.do === 'fly' && stepT >= S.fly.dur) { if (S.fly.kind === 'tsunami') S.x = S.fly.x0 + S.fly.dir * S.fly.dist; S.fly = null; fxg.rotation.set(0, 0, 0); setMode('idle'); return true; }
      return stepT >= (s.dur || 0);
    }
    function runPlan(dt) {
      clockT += dt;
      if (step && stepDone(dt)) step = null;
      var guard = 0; while (!step && plan.length && guard++ < 6) { startStep(plan.shift()); if (step.do === 'wag' && !step.dur || step.do === 'call') step = null; }
      if (!step && !plan.length && roam) wander();
    }
    // von sich aus: laufen, schnüffeln, schauen, sitzen, liegen; nach langer Ruhe schlafen
    function wander() {
      if (clockT - lastEvent > 120 && Math.random() < 0.3) { plan.push({ do: 'wag', v: 0 }, { do: 'mode', m: 'sleep', face: rnd(3.5, 8.5), dur: rnd(25, 45) }, { do: 'wag', v: 0.35 }); return; }
      var r = Math.random();
      if (r < 0.34) plan.push({ do: 'wag', v: 0.35 }, { do: 'goto', x: rnd(area[0], area[1]), gait: Math.random() < 0.25 ? 'trot' : 'walk' }, { do: 'mode', m: 'idle', dur: rnd(3, 7) });
      else if (r < 0.5) plan.push({ do: 'wag', v: 0.5 }, { do: 'goto', x: clamp(S.x + (Math.random() < 0.5 ? -1 : 1) * rnd(1, 2.5)), gait: 'sniff' }, { do: 'mode', m: 'sniff', dur: rnd(1.5, 3) }, { do: 'mode', m: 'idle', dur: rnd(2, 4) });
      else if (r < 0.72) plan.push({ do: 'mode', m: 'sit', face: rnd(4.5, 7.5), dur: rnd(7, 14) }, { do: 'mode', m: 'idle', dur: 1 });
      else if (r < 0.82) plan.push({ do: 'mode', m: 'lie', face: rnd(4, 8), dur: rnd(10, 20) }, { do: 'mode', m: 'idle', dur: 1 });
      else if (r < 0.95) plan.push({ do: 'face', hour: Math.random() < 0.5 ? rnd(3, 4.5) : rnd(7.5, 9), dur: rnd(3, 5) });
      else plan.push({ do: 'mode', m: 'dig', face: Math.random() < 0.5 ? 3.5 : 8.5, dur: 3 }, { do: 'mode', m: 'sniff', dur: 1.5 }, { do: 'mode', m: 'idle', dur: 2 });
    }
    var six = function (f) { return typeof f === 'number' ? f : 6; };
    var PRESETS = {
      happy: function () { return [{ do: 'wag', v: 1 }, { do: 'face', hour: 6, dur: 0.2 }, { do: 'bark', n: 2, gap: 0.4 }, { do: 'goto', x: clamp(S.x + (S.x > 0 ? -1.8 : 1.8)), gait: 'run' },
        { do: 'goto', x: S.x, gait: 'run' }, { do: 'mode', m: 'sit', face: 6, dur: 4 }, { do: 'wag', v: 0.4 }]; },
      roll: function () { return [{ do: 'wag', v: 1 }, { do: 'mode', m: 'roll', face: 4, dur: 4.2 }, { do: 'mode', m: 'idle', face: 6, dur: 0.6 }, { do: 'bark', n: 1 }, { do: 'wag', v: 0.4 }]; },
      zoomies: function () { return [{ do: 'wag', v: 1 }, { do: 'bark', n: 3, gap: 0.35 }, { do: 'goto', x: area[1], gait: 'run' }, { do: 'goto', x: area[0], gait: 'run' },
        { do: 'goto', x: (area[0] + area[1]) / 2, gait: 'run' }, { do: 'face', hour: 6, dur: 2.5 }, { do: 'wag', v: 0.4 }]; },
      paw: function (f) { f = six(f); return [{ do: 'wag', v: 0.9 }, { do: 'mode', m: 'sit', face: f, dur: 0.5 }, { do: 'mode', m: 'shake', face: f, dur: 4 }, { do: 'mode', m: 'sit', face: f, dur: 1 }, { do: 'wag', v: 0.4 }]; },
      bark: function (p) { var tx = p && p.x != null ? p.x : 0; return [{ do: 'wag', v: 0.7 }, { do: 'face', hour: tx > S.x ? 4 : 8, dur: 0.2 }, { do: 'bark', n: p && p.n || 6, gap: 0.6 }, { do: 'wait', dur: 1 }, { do: 'wag', v: 0.4 }]; },
      sit: function () { return [{ do: 'mode', m: 'sit', face: 6, dur: 8 }]; },
      pet: function () { return [{ do: 'wag', v: 1 }, { do: 'mode', m: 'sit', face: 6, dur: 5 }, { do: 'wag', v: 0.4 }]; },
      beg: function (f) { f = six(f); return [{ do: 'wag', v: 1 }, { do: 'mode', m: 'sit', face: f, dur: 0.4 }, { do: 'mode', m: 'beg', face: f, dur: 5 }, { do: 'mode', m: 'sit', face: f, dur: 1.5 }, { do: 'wag', v: 0.4 }]; },
      growl: function (f) { f = six(f); return [{ do: 'wag', v: 0 }, { do: 'mode', m: 'stance', face: f, dur: 4.5, growl: 4 }, { do: 'bark', n: 2, gap: 0.35 }, { do: 'mode', m: 'idle', dur: 1 }, { do: 'wag', v: 0.4 }]; },
      // Feuer löschen: neben das Feuer rennen, Bein heben. Der Clip hebt immer dasselbe Bein; je nach Seite steht er mit
      // dem Gesicht zum Zuschauer oder von ihm weg. Mehrere Feuer: das nächste, das er erreicht, ohne an einem anderen vorbeizulaufen.
      pee: function (p) {
        if (!p || p.x == null) return [];
        var toU = function (v) { return (parseFloat(v) - W / 2) / pxPerUnit; };
        var all = [parseFloat(p.x)].concat(String(p.others || '').split(',').filter(Boolean).map(parseFloat)).filter(function (v) { return !isNaN(v); });
        var near = 170 / pxPerUnit, pass = 140 / pxPerUnit, hit = null;
        all.map(function (px) { return { px: px, x: toU(px) }; }).sort(function (a, b) { return Math.abs(a.x - S.x) - Math.abs(b.x - S.x); }).some(function (f) {
          var others = all.filter(function (v) { return v !== f.px; }).map(toU);
          var ok = function (x) { var a = Math.min(S.x, x), b = Math.max(S.x, x); return x >= -RANGE && x <= RANGE && others.every(function (o) { return Math.abs(o - x) > near && (o < a - pass || o > b + pass); }); };
          var d = (S.x < f.x ? [-1, 1] : [1, -1]).filter(function (dd) { return ok(f.x + dd * 0.75); })[0];
          if (d) hit = { fire: f, side: d };
          return !!hit;
        });
        if (!hit) return [{ do: 'face', hour: 6, dur: 0.3 }, { do: 'bark', n: 3, gap: 0.3 }, { do: 'wag', v: 0.4 }];
        // PEE_LEG = +1: der Clip hebt das rechte Bein. Rechts vom Hund ist links im Bild, wenn er zum Zuschauer schaut.
        var toFire = -hit.side, away = toFire * PEE_LEG > 0;
        return [{ do: 'wag', v: 1 }, { do: 'bark', n: 1, gap: 0.3 }, { do: 'goto', x: hit.fire.x + hit.side * 0.75, gait: 'run' }, { do: 'face', hour: away ? (toFire > 0 ? 11.2 : 0.8) : (toFire > 0 ? 6.8 : 5.2), dur: 0.1 },
          { do: 'wag', v: 0 }, { do: 'mode', m: 'pee', dur: clipLen('pee') / 0.9 - 0.4 }, { do: 'call', fn: function () { S.peeX = null; if (opt.onExtinguish) opt.onExtinguish(hit.fire.px); } },
          { do: 'mode', m: 'idle', face: 6, dur: 0.3 }, { do: 'bark', n: 2, gap: 0.4 }, { do: 'wag', v: 1, dur: 2 }, { do: 'wag', v: 0.4 }].map(function (s) { if (s.m === 'pee') s.fire = hit.fire.x; return s; });
      },
      shakeoff: function (f) { return [{ do: 'mode', m: 'shakeoff', face: six(f), dur: clipLen('shake') / 1.5 - 0.3 }, { do: 'mode', m: 'idle', dur: 0.4 }]; },
      none: function () { return []; }
    };
    var PEE_LEG = 1;
    var reactions = {}; Object.keys(DEFAULT_REACTIONS).forEach(function (k) { reactions[k] = (opt.reactions && opt.reactions[k]) || DEFAULT_REACTIONS[k]; });
    function start(seq) { lastEvent = clockT; plan = seq; step = null; S.face = null; S.target = null; S.growlLeft = 0; S.peeX = null; if (S.mode === 'move') setMode('idle'); if (S.fly) { S.fly = null; fxg.rotation.set(0, 0, 0); } }
    function react(event, params) { var preset = reactions[event] || 'none', fn = PRESETS[preset]; if (fn && preset !== 'none') start(fn(params || {})); }
    function act(action, params) {
      params = params || {}; var face = params.face != null ? +params.face : null, f6 = face == null ? 6 : face, far = S.x > 0 ? area[0] : area[1];
      var map = {
        walk: [{ do: 'goto', x: far, gait: 'walk' }], run: [{ do: 'goto', x: far, gait: 'run' }], stand: [{ do: 'mode', m: 'idle', face: face, dur: 6 }],
        sit: [{ do: 'mode', m: 'sit', face: f6, dur: 10 }], lie: [{ do: 'mode', m: 'lie', face: face, dur: 20 }], down: [{ do: 'mode', m: 'down', face: f6, dur: 12 }],
        sleep: [{ do: 'wag', v: 0 }, { do: 'mode', m: 'sleep', face: face, dur: 40 }, { do: 'wag', v: 0.4 }],
        paw: PRESETS.paw(face), roll: PRESETS.roll(), bark: PRESETS.bark({ n: 3 }), wag: [{ do: 'wag', v: 1, dur: 4 }, { do: 'wag', v: 0.4 }],
        playdead: [{ do: 'wag', v: 0 }, { do: 'mode', m: 'dead', face: 4, dur: 7 }, { do: 'mode', m: 'idle', face: 6, dur: 1 }, { do: 'wag', v: 1, dur: 1.5 }, { do: 'wag', v: 0.4 }],
        hide: [{ do: 'wag', v: 0 }, { do: 'mode', m: 'hide', face: f6, dur: 6 }, { do: 'mode', m: 'idle', dur: 0.6 }, { do: 'wag', v: 0.4 }],
        beg: PRESETS.beg(face), growl: PRESETS.growl(face), shakeoff: PRESETS.shakeoff(face), dig: [{ do: 'mode', m: 'dig', face: face == null ? 4 : face, dur: 5 }], sniff: [{ do: 'mode', m: 'sniff', face: face, dur: 4 }],
        turn: [{ do: 'goto', x: clamp(S.x - S.dir * 1.2), gait: 'walk' }], come: [{ do: 'goto', x: (area[0] + area[1]) / 2, gait: 'trot' }, { do: 'mode', m: 'sit', face: 6, dur: 6 }]
      };
      var seq = (map[action] || []).slice();
      if (face != null && (action === 'walk' || action === 'run' || action === 'wag' || action === 'turn' || action === 'come')) seq.push({ do: 'face', hour: face, dur: 6 });
      start(seq);
    }
    function weather(kind, p) {
      p = p || {}; var edge = S.x > 0 ? area[1] : area[0], seq = null;
      if (kind === 'rain' || kind === 'drizzle' || kind === 'storm' || kind === 'sleet') seq = [{ do: 'wait', dur: 2.5 }].concat(PRESETS.shakeoff(), [{ do: 'wait', dur: 4 }], PRESETS.shakeoff());
      else if (kind === 'strike') seq = [{ do: 'wag', v: 0 }, { do: 'mode', m: 'cower', dur: 2 }, { do: 'mode', m: 'idle', dur: 0.8 }, { do: 'wag', v: 0.4 }];
      else if (kind === 'megabolt' || kind === 'ballbolt') seq = [{ do: 'wag', v: 0 }, { do: 'mode', m: 'hide', face: 6, dur: 6 }, { do: 'mode', m: 'idle', dur: 0.6 }, { do: 'wag', v: 0.4 }];
      else if (kind === 'hail') seq = [{ do: 'goto', x: edge, gait: 'run' }, { do: 'wag', v: 0 }, { do: 'mode', m: 'cower', face: 6, dur: 5 }, { do: 'mode', m: 'idle', dur: 1 }, { do: 'wag', v: 0.4 }];
      else if (kind === 'tornado') seq = [{ do: 'wag', v: 0 }, { do: 'mode', m: 'cower', face: 5, dur: 1.2 }, { do: 'fly', kind: 'tornado', dur: 3.6 }].concat(PRESETS.shakeoff(), [{ do: 'bark', n: 2, gap: 0.45 }, { do: 'wag', v: 0.4 }]);
      else if (kind === 'tsunami' || kind === 'avalanche') {
        // Herkunft der Welle vom Server; die Front erreicht ihn je nach Abstand (Tsunami: 1,8 s Rückzug, dann 4,6 s Lauf über das Bild)
        var from = p.side === 'right' ? -1 : p.side === 'left' ? 1 : (Math.random() < 0.5 ? 1 : -1), u = (S.x / halfW + 1) / 2, reach = from > 0 ? u : 1 - u;
        var arrive = kind === 'tsunami' ? 1.8 + 4.6 * Math.min(1, reach * 1.2) : 1.4 + 5 * reach;
        seq = [{ do: 'face', hour: from > 0 ? 8.5 : 3.5, dur: 0.1 }, { do: 'wait', dur: Math.max(0, arrive - 2.4) }, { do: 'mode', m: 'cower', dur: 1 }, { do: 'fly', kind: 'tsunami', dur: 3.2, dir: from }].concat(PRESETS.shakeoff());
      }
      else if (kind === 'snow' || kind === 'blizzard') seq = PRESETS.zoomies();
      else if (kind === 'aurora' || kind === 'rainbow') seq = [{ do: 'wag', v: 1 }, { do: 'mode', m: 'lookup', face: 6, dur: 6.5 }, { do: 'mode', m: 'sit', face: 6, dur: 1 }, { do: 'wag', v: 0.4 }];
      else if (kind === 'meteors') seq = [{ do: 'mode', m: 'lookup', face: 6, dur: 1.5 }, { do: 'bark', n: 4, gap: 0.5 }, { do: 'mode', m: 'lookup', face: 6, dur: 3 }, { do: 'mode', m: 'sit', face: 6, dur: 1 }];
      if (seq) start(seq);
    }

    // ── Haltung, Gang, Zusätze ──
    function need() { return POSTURE[S.mode] || 'stand'; }
    function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
    function body(dt) {
      var h = holder.rotation.y, moving = S.mode === 'move', aim, dy;
      if (moving) aim = (S.dir > 0 ? 0 : Math.PI) + S.dir * Math.max(-0.4, Math.min(0.4, 0.5 * S.z));   // Laufbahn z = 0
      else { var hour = S.face != null ? S.face : (S.dir > 0 ? 4 : 8); aim = -(hour - 3) * Math.PI / 6; }
      dy = wrap(aim - h); if (Math.abs(dy) > 2.6) dy = (Math.cos(h) > 0 ? -1 : 1) * Math.abs(dy);        // Kehre über die Zuschauerseite
      var still = moving || S.mode === 'flail' || S.fly;
      S.turning = !still && Math.abs(dy) > (S.turning ? 0.1 : need() === 'stand' && S.mode === 'idle' ? 0.3 : 0.35);
      var want = S.turning || moving ? 'stand' : need();
      // Haltungswechsel laufen zu Ende, dann der nächste
      if (S.trans > 0) S.trans -= dt;
      else if (S.posture !== want) {
        var tr = TRANS[S.posture + '>' + want], len = clipLen(tr[0]) / Math.abs(tr[1]);
        play(tr[0], { once: true, speed: tr[1], fade: 0.25 }); S.trans = len - 0.12; S.posture = want; S.gait = null;
      }
      var up = S.posture === 'stand' && S.trans <= 0, v = 0, rate = 0;
      if (up && moving) {
        var left = Math.abs(S.target - S.x); v = Math.min(S.vmax, Math.sqrt(2 * 3.2 * left) + 0.25);
        v *= Math.max(0.25, Math.cos(Math.min(1.4, Math.abs(dy)) * 0.8));                                 // in der Kehre langsamer
      } else if (up && S.turning) v = 0.38;
      S.v += Math.max(-4.5 * dt, Math.min(3.2 * dt, v - S.v)); if (!up) S.v = 0;
      if (up && (moving || S.turning)) { var mr = 1.5 + 0.55 * S.v; rate = Math.max(-mr, Math.min(mr, dy * 4)); }
      h += rate * dt; holder.rotation.y = h; S.yawRate += (rate - S.yawRate) * Math.min(1, dt * 7);
      S.x += Math.cos(h) * S.v * dt; S.z -= Math.sin(h) * S.v * dt * 0.3;
      if (S.v > 0.1) S.z -= S.z * Math.min(1, dt * 1.6);   // nah an der Laufbahn bleiben: weiter vorn verschwänden die Pfoten unter dem Bildrand
      S.x = Math.max(-RANGE, Math.min(RANGE, S.x));
      if (S.trans > 0 || S.posture !== 'stand') return;
      if (S.v > 0.12 || moving || S.turning) {
        var gi = S.gait == null ? 0 : S.gait;
        while (gi < 2 && S.v > GAITS[gi][2] * 1.05) gi++; while (gi > 0 && S.v < GAITS[gi - 1][2] * 0.9) gi--;
        S.gait = gi; var g = GAITS[gi], nm = S.sniff && moving && gi === 0 ? 'walksniff' : g[0], ov = nm === 'walksniff' ? 0.83 : g[1];
        play(nm, { sync: S.clip === 'walk' || S.clip === 'trot' || S.clip === 'run', fade: 0.22, speed: Math.max(0.45, (S.v + Math.abs(S.yawRate) * 0.12) / ov) });
        if (gi === 2) S.pant = 5;
      } else {
        S.gait = null; var c = STAND_CLIP[S.mode] || STAND_CLIP.idle;
        play(c[0], { speed: c[1], fade: S.mode === 'flail' ? 0.12 : 0.35, once: S.mode === 'pee' && S.clip !== 'pee', at: c[2] ? c[2] : S.mode === 'dig' ? 0.12 : 0 });
        if (S.mode === 'pee' && step && step.fire != null) S.peeX = step.fire;
      }
    }
    function ease(name, on, dt, sp) { var w = S.w[name] || 0; w += ((on ? 1 : 0) - w) * Math.min(1, dt * (sp || 5)); if (w < 0.002 && !on) w = 0; S.w[name] = w; return w; }
    var FR = ['RightShoulder02', 'RightArm', 'RightForeArm', 'RightHand'], FL = ['LeftShoulder02', 'LeftArm', 'LeftForeArm', 'LeftHand'];
    var hq = new THREE.Quaternion(), HF = new THREE.Vector3(), HL = new THREE.Vector3(), HB = new THREE.Quaternion(), hb = false;
    function extras(dt) {
      var done = S.trans <= 0 && !S.turning, m = S.mode, w, i;
      // Achsen des Körpers, auch beim Rollen und Wirbeln
      fxg.getWorldQuaternion(hq); FWD.set(1, 0, 0).applyQuaternion(hq); LAT.set(0, 0, -1).applyQuaternion(hq); TOP.set(0, 1, 0).applyQuaternion(hq);
      // Kurve: Rücken und Hals zur Innenseite, der Kopf führt
      var yr = Math.max(-2.5, Math.min(2.5, S.yawRate));
      if (Math.abs(yr) > 0.04) { turn(B.Spine1, TOP, yr * 0.05); turn(B.Spine3, TOP, yr * 0.05); turn(B.Neck01, TOP, yr * 0.08); turn(B.Neck03, TOP, yr * 0.08); turn(B.Head, TOP, yr * 0.07); turn(B.Tail01, TOP, -yr * 0.12); }
      // Atmen (im Liegen/Sitzen sichtbar), hecheln nach dem Rennen
      S.breath += dt * (S.pant > 0 ? 15 : 2.1); var br = Math.sin(S.breath);
      if (S.v < 0.1) { turn(B.Spine3, LAT, br * (S.pant > 0 ? 0.006 : 0.010)); turn(B.Neck02, LAT, -br * 0.008); }
      S.pant = Math.max(0, S.pant - dt); w = ease('pant', S.pant > 0 && m !== 'sleep' && m !== 'dead', dt, 3); if (w) turn(B.fJaw, LAT, w * (0.26 + 0.06 * br));
      // Männchen: Oberkörper aufrecht, Vorderpfoten angewinkelt
      if ((w = ease('beg', m === 'beg' && done, dt, 4.5))) {
        var bob = Math.sin(t * 3.2) * 0.03;
        turn(B.Hips, LAT, -0.22 * w); ['Right', 'Left'].forEach(function (s) { turn(B[s + 'Pelvis'], LAT, 0.22 * w); });
        turn(B.Spine1, LAT, (-0.2 + bob) * w); turn(B.Spine2, LAT, -0.14 * w); turn(B.Spine3, LAT, -0.12 * w); turn(B.Neck01, LAT, 0.2 * w); turn(B.Neck02, LAT, 0.25 * w); turn(B.Head, LAT, 0.15 * w);
        [FR, FL].forEach(function (l, k) { var q = Math.sin(t * 6.4 + k) * 0.1; turn(B[l[0]], LAT, (0.25 + q) * w); turn(B[l[1]], LAT, -1.75 * w); turn(B[l[2]], LAT, 1.5 * w); turn(B[l[3]], LAT, 0.4 * w); });
      }
      // Pfote geben: rechte Vorderpfote hoch, leicht winkend
      if ((w = ease('paw', m === 'shake' && done, dt, 5))) {
        var wv = Math.sin(t * 7) * 0.16;
        turn(B.Spine3, FWD, 0.06 * w); turn(B[FR[0]], LAT, (-0.75 + wv * 0.4) * w); turn(B[FR[1]], LAT, (-0.75 + wv) * w); turn(B[FR[2]], LAT, (0.75 - wv) * w); turn(B.Head, FWD, -0.16 * w);
      }
      if ((w = ease('look', m === 'lookup' && done, dt, 4))) { turn(B.Neck02, LAT, -0.12 * w); turn(B.Neck03, LAT, -0.14 * w); turn(B.Head, LAT, (-0.24 + 0.05 * Math.sin(t * 1.3)) * w); }
      // Drohen: Hals vor, Kopf waagrecht, Rute hoch und steif, Lefzen
      if ((w = ease('stance', m === 'stance' && done, dt, 5))) {
        var sn = S.growlT < 0.9 ? Math.sin(S.growlT / 0.9 * Math.PI) : 0;
        turn(B.Neck01, LAT, 0.05 * w); turn(B.fJaw, LAT, (0.05 + 0.13 * sn) * w); turn(B.Head, FWD, Math.sin(t * 38) * 0.012 * sn * w); turn(B.Tail01, LAT, 0.9 * w);
      }
      // Ducken: tief, Kopf runter, Rute eingezogen, zittern
      if ((w = ease('cower', m === 'cower' && done, dt, 7))) { turn(B.Neck01, LAT, 0.22 * w); turn(B.Neck03, LAT, 0.15 * w); turn(B.Spine1, FWD, Math.sin(t * 34) * 0.012 * w); turn(B.Tail01, LAT, -0.9 * w); turn(B.Tail02, LAT, -0.35 * w); }
      // Verstecken: liegt, Kopf auf dem Boden, Pfoten über der Schnauze
      if ((w = ease('hide', m === 'hide' && done, dt, 5))) {
        turn(B.Neck01, LAT, 0.65 * w); turn(B.Neck02, LAT, 0.5 * w); turn(B.Head, LAT, -0.5 * w);
        [FR, FL].forEach(function (l, k) { var s = k ? -1 : 1; turn(B[l[0]], LAT, -0.15 * w); turn(B[l[1]], LAT, -0.8 * w); turn(B[l[1]], TOP, s * 0.3 * w); turn(B[l[2]], LAT, 1.0 * w); });
        turn(B.Tail01, LAT, -0.2 * w);
      }
      if ((w = ease('sleep', m === 'sleep' && done, dt, 1.2))) { turn(B.Spine4, LAT, 0.12 * w); turn(B.Neck01, LAT, 0.6 * w); turn(B.Neck02, LAT, 0.6 * w); turn(B.Neck03, LAT, 0.1 * w); turn(B.Head, LAT, -0.75 * w); turn(B.Neck02, TOP, 0.25 * w); }
      if ((w = ease('dead', (m === 'dead' || m === 'roll') && done, dt, 3))) { [FR, FL].forEach(function (l, k) { var q = m === 'roll' ? Math.sin(t * 9 + k * 2) * 0.35 : 0; turn(B[l[0]], LAT, (0.3 + q) * w); turn(B[l[1]], LAT, (-0.35 - q) * w); }); turn(B.RightPelvis, FWD, 0.55 * w); turn(B.LeftPelvis, FWD, -0.55 * w); if (m === 'dead') turn(B.fJaw, LAT, 0.16 * w); }
      // auf dem Rücken: Hals und Kopf in Verlängerung des Rückens, sonst steckt der Kopf im Boden
      w = ease('neck', (m === 'dead' || m === 'roll' && S.rollT > 0.05 && S.rollT < 3) && done, dt, 6) * (m === 'dead' ? 0.45 : 1); if (w) { turn(B.Neck01, LAT, 0.45 * w); turn(B.Neck02, LAT, 0.45 * w); turn(B.Neck03, LAT, 0.1 * w); turn(B.Head, LAT, -0.55 * w); }
      // Bellen: Maul auf, Kopf stößt hoch
      if (S.bark < 1) { S.bark = Math.min(1, S.bark + dt / 0.32); var op = Math.sin(S.bark * Math.PI); turn(B.fJaw, LAT, op * 0.55); turn(B.Head, LAT, -op * 0.2); turn(B.Neck01, LAT, -op * 0.1); turn(B.Spine4, LAT, -op * 0.05); }
      if (S.growlLeft > 0) { S.growlNext -= dt; if (S.growlNext <= 0) { growl(); S.growlLeft--; S.growlNext = 0.95 + Math.random() * 0.3; } }
      S.growlT += dt;
      // Beinheben: der Clip streckt das Bein seitlich weg; Oberschenkel etwas vor, Knie gebeugt, Pfote eingezogen
      if (m === 'pee' || S.w.leg) { B.RightFoot.getWorldPosition(HF); w = Math.max(0, Math.min(1, (HF.y - 0.1) / 0.28)); S.w.leg = w; if (w) { turn(B.RightPelvis, TOP, 0.45 * w); turn(B.RightUpLeg, TOP, -1.35 * w); turn(B.RightLeg, TOP, 0.6 * w); } }
      // Umschauen im Stehen, Sitzen und Liegen
      if (m === 'idle' || m === 'sit' || m === 'lie' || m === 'down') { w = ease('glance', done && S.v < 0.1, dt, 2); var lk = (Math.sin(t * 0.43) * 0.6 + Math.sin(t * 1.13 + 1) * 0.4) * w; lk = lk * lk * lk * 1.1; turn(B.Neck02, TOP, lk * 0.35); turn(B.Head, TOP, lk * 0.45); turn(B.Head, FWD, Math.sin(t * 0.31) * 0.08 * w); } else ease('glance', false, dt, 4);
      // Rute: leicht gebogen getragen, Wedeln aus der Wurzel
      var wg = S.wag * (1 - 0.55 * Math.min(1, S.v / 2)), wf = 8 + 6 * S.wag, low = S.posture !== 'stand' || S.trans > 0;
      if (m !== 'sleep' && m !== 'dead') {
        turn(B.Tail01, LAT, low ? 0 : 0.22 + 0.3 * S.wag); for (i = 2; i <= 6; i++) turn(B['Tail0' + i], LAT, low ? 0.02 : 0.10);
        turn(B.Tail01, TOP, Math.sin(t * wf) * 0.6 * wg); for (i = 2; i <= 7; i++) turn(B['Tail0' + i], TOP, Math.sin(t * wf - i * 0.45) * 0.13 * wg);
        if (wg > 0.7 && S.v < 0.1) { turn(B.Hips, TOP, Math.sin(t * wf + 0.6) * 0.035); turn(B.Spine2, TOP, -Math.sin(t * wf + 0.6) * 0.05); }   // freut sich mit dem ganzen Hintern
      }
      // Ohren: federn mit Kopfbewegung nach
      B.Head.getWorldPosition(HF); var vy = (HF.y - S.lastY) / Math.max(dt, 1e-3), acc = Math.max(-25, Math.min(25, (vy - S.lastV) / Math.max(dt, 1e-3))); S.lastY = HF.y; S.lastV = vy;
      B.Head.getWorldQuaternion(hq); if (!hb) { HB.copy(hq).invert().multiply(new THREE.Quaternion().setFromAxisAngle(UP, holder.rotation.y + 0.314)); hb = true; }
      hq.multiply(HB); HF.set(1, 0, 0).applyQuaternion(hq); HL.set(0, 0, -1).applyQuaternion(hq);
      [['fRightEar', 1], ['fLeftEar', -1]].forEach(function (e, k) {
        S.earV[k] += (-S.ear[k] * 260 - S.earV[k] * 14 - acc * 1.6 - S.v * 6 + (Math.random() - 0.5) * 2) * dt; S.ear[k] = Math.max(-0.5, Math.min(0.5, S.ear[k] + S.earV[k] * dt));
        turn(B[e[0] + '2'], HF, e[1] * S.ear[k] * 0.9); turn(B[e[0] + '3'], HF, e[1] * S.ear[k] * 0.6);
        if (S.w.cower || S.w.hide) turn(B[e[0]], HL, -0.35 * Math.max(S.w.cower || 0, S.w.hide || 0));
      });
      // Lider: blinzeln, beim Schlafen zu
      S.blink -= dt; if (S.blink < -0.16) S.blink = rnd(1.8, 5.5);
      var shut = m === 'sleep' || m === 'dead' || m === 'hide' ? (done ? 1 : 0) : 0; S.lid += (shut - S.lid) * Math.min(1, dt * 5);
      var lid = Math.max(S.lid, S.blink < 0 ? Math.sin(-S.blink / 0.16 * Math.PI) : 0, 0.12 * (S.w.pant || 0));
      // Drehachse waagrecht quer zur Blickrichtung des Auges (schräg nach vorn-außen)
      if (lid > 0.01) { turn(B.fRightEye, ax2.set(0.62, 0, -0.78).applyQuaternion(hq), lid * LID); turn(B.fLeftEye, ax2.set(-0.62, 0, -0.78).applyQuaternion(hq), lid * LID); }
    }
    var LID = 1.95, ax2 = new THREE.Vector3();
    // Rollen über den Rücken / tot stellen: ganzer Körper um die Längsachse, Drehpunkt in Bauchhöhe
    function rolling(dt) {
      var a = 0;
      if (S.mode === 'roll' && S.trans <= 0 && !S.turning) {
        S.rollT += dt; var r = S.rollT;   // 0–0,9 s auf den Rücken, wälzen, weiterrollen, 3,6 s fertig
        var e = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
        a = Math.PI * e(r / 0.9) + Math.PI * e((r - 2.7) / 0.9); if (r > 0.8 && r < 2.8) a += Math.sin((r - 0.8) * 9) * 0.22 * e((r - 0.8) * 3) * e((2.8 - r) * 3);
        if (r >= 3.6) a = 0;
      }
      var d = ease('side', S.mode === 'dead' && S.trans <= 0 && !S.turning, dt, 4); if (d) a = -1.6 * d;
      if (S.fly) return;
      var py = 0.17; fxg.rotation.set(a, 0, 0);
      var lift = 0.07 * Math.abs(Math.sin(a)) - 0.03 * (1 - Math.cos(a)) / 2; if (d) lift = -0.03 * d;
      fxg.position.set(0, py - py * Math.cos(a) + lift, -py * Math.sin(a));
    }
    // Strahl beim Löschen: von der Leiste im Bogen zum Feuer
    var PEE_N = 46, peePos = new Float32Array(PEE_N * 3), peeA = new Float32Array(PEE_N), peeGeo = new THREE.BufferGeometry();
    peeGeo.setAttribute('position', new THREE.BufferAttribute(peePos, 3)); peeGeo.setAttribute('a', new THREE.BufferAttribute(peeA, 1));
    var peeMesh = new THREE.Points(peeGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { s: { value: Math.max(3, sizePx / 40) } },
      vertexShader: 'attribute float a; varying float va; uniform float s; void main(){ va = a; gl_PointSize = s * (0.6 + a); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying float va; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(1.0, 0.86, 0.25, va * (1.0 - r * 1.6)); }' }));
    peeMesh.frustumCulled = false; peeMesh.visible = false; scene.add(peeMesh);
    var P0 = new THREE.Vector3();
    function stream() {
      var a = actions.pee, on = S.mode === 'pee' && S.clip === 'pee' && S.peeX != null && a.time > 0.8 && a.time < a.getClip().duration - 0.75;
      peeMesh.visible = on; if (!on) return;
      B.Hips.getWorldPosition(P0); P0.addScaledVector(FWD, 0.13).addScaledVector(LAT, -PEE_LEG * 0.04); P0.y -= 0.17;
      var ex = S.peeX, hgt = 0.12 + Math.abs(ex - P0.x) * 0.3;
      for (var i = 0; i < PEE_N; i++) {
        var u = (i / PEE_N + t * 1.7) % 1;
        peePos[i * 3] = P0.x + (ex - P0.x) * u; peePos[i * 3 + 1] = P0.y + (0.04 - P0.y) * u + 2.4 * hgt * u * (1 - u); peePos[i * 3 + 2] = P0.z * (1 - u);
        peeA[i] = 0.75 * Math.min(1, u * 6) * Math.min(1, (1 - u) * 8 + 0.3);
      }
      peeGeo.attributes.position.needsUpdate = peeGeo.attributes.a.needsUpdate = true;
    }

    var clock = new THREE.Clock();
    function tick(dt) {
      t += dt; runPlan(dt); unsnap(); body(dt); mixer.update(dt); snap();
      holder.position.set(S.x, 0, S.z); rolling(dt); holder.updateMatrixWorld(true);
      extras(dt); stream();
      var len = S.posture === 'stand' ? 1.25 : 1.15, lift = 0;
      if (S.fly) {
        var fu = Math.min(1, (t - S.fly.t0) / S.fly.dur), arc = Math.sin(Math.PI * fu);
        if (S.fly.kind === 'tornado') { lift = Math.pow(arc, 0.8) * visH * 0.45; fxg.rotation.set(Math.sin(t * 5) * 0.5 * arc, t * 9 * arc, Math.cos(t * 4) * 0.4 * arc); holder.position.x += Math.sin(t * 3) * 0.3 * arc; }
        else { var wave = Math.sin(Math.PI * Math.min(1, fu * 1.15)); lift = wave * 0.55 + Math.sin(t * 7) * 0.06 * wave; holder.position.x += S.fly.dir * S.fly.dist * (1 - Math.pow(1 - fu, 2)); fxg.rotation.set(Math.sin(t * 6) * 0.25 * wave, 0, Math.sin(t * 5) * 0.3 * wave); }
        holder.position.y = Math.max(0, lift); holder.updateMatrixWorld(true);
      }
      var k = 1 - 0.5 * Math.min(1, lift / visH * 2), c = Math.abs(Math.cos(holder.rotation.y));
      shadow.position.set(holder.position.x, 0.004, holder.position.z); shadow.scale.set((0.55 + (len - 0.55) * c) * k, 0.5 * k, 1);
      if (outfit) outfit.update(dt);
      renderer.render(scene, cam);
    }
    function frame() { tick(Math.min(0.05, clock.getDelta())); requestAnimationFrame(frame); }
    ready.then(function () { if (!opt.manual) requestAnimationFrame(frame); }, function () {});

    // frei = letzte Reaktion lange genug her und kein Lauf/Flug: dann stört ein Neuladen der Seite nichts
    function idle() { return clockT - lastEvent > 25 && !S.fly && S.mode !== 'move'; }
    return { ready: ready, react: react, act: act, weather: weather, idle: idle, x: function () { return S.x; }, setFur: function () {}, setBody: function () {},
      setOutfit: function (o) { ['outfit', 'hat', 'scarf', 'outfitColors'].forEach(function (k) { if (o && k in o) opt[k] = o[k]; }); fitOutfit(); },
      debug: opt.manual ? { tick: tick, S: S, cam: cam, scene: scene, renderer: renderer, holder: holder, B: B, setRoam: function (v) { roam = v; } } : null };
  }
  root.LukeDog = { create: create, REACTIONS: Object.keys(DEFAULT_REACTIONS) };
})(window);
