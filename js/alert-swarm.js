/* Ablauf der Schwarm-Alerts (alerts/follow, giftsub, raid): Parameter lesen, Form und Takt, Ende nach ?duration= Sekunden.
 *   AlertSwarm.run(bau(a), anzahl | (a) → anzahl)
 *   a = { q(name, sonst), set(id, text), form(malen, { w, h, time, from }), word(text), ring(), at(sekunde, tun), dur, leave } */
(function () {
  'use strict';
  window.AlertSwarm = { run: function (build, count) {
    var P = new URLSearchParams(location.search), box = document.getElementById('form'), dur = Math.max(2, parseInt(P.get('duration') || '6', 10) || 6), font = getComputedStyle(document.querySelector('.name')).fontFamily, s = null, mid;
    var a = { dur: dur, leave: 'out', q: function (k, d) { return P.get(k) || d; }, set: function (id, t) { document.getElementById(id).textContent = t; },
      word: function (t) { var f = Swarm.SHAPES.text(t, font); f.word = t; return f; },
      form: function (draw, o) { if (s) { o.x = mid[0]; o.y = mid[1]; s.form(draw, o); } else if (draw.word) { box.className = 'form plain'; box.textContent = draw.word; } },
      ring: function () { if (s) s.ring(mid[0], mid[1]); }, at: function (t, f) { setTimeout(f, t * 1000); } };
    function go() {
      var r = box.getBoundingClientRect(); mid = [r.left + r.width / 2, r.top + r.height / 2]; try { s = Swarm.create(document.getElementById('swarm'), { count: typeof count === 'function' ? count(a) : count }); } catch (e) { console.error('swarm', e); }
      build(a); a.at(dur, function () { document.body.classList.add('end'); if (s) s.fling(0.9, a.leave); else box.textContent = ''; });
    }
    // Die Schrift muss da sein, bevor aus ihr Punkte werden; kommt sie nicht, geht es nach einer Sekunde ohne sie weiter
    Promise.race([document.fonts.load('900 100px ' + font, '0123456789×,'), new Promise(function (ok) { setTimeout(ok, 1000); })]).then(go, go);
  } };
})();
