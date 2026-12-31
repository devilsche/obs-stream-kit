/* Selbst neu laden nach einem Deploy: OBS hält Browser-Quellen oft tagelang offen.
   SelfUpdate.watch({ files: [zusätzliche Dateien, z. B. Modelle], idle: function () { return true, wenn gerade nichts läuft; } })
   merkt sich beim Start den Stand (ETag) der Seite, ihrer Skripte und der genannten Dateien. check() – aufrufen, wenn der
   Server neu gestartet hat (neue „epoch“ beim Abfragen) – vergleicht und lädt nur neu, wenn sich wirklich etwas geändert
   hat und idle() es erlaubt. Ist der Server gerade nicht erreichbar, wird es später noch einmal versucht. ES5. */
(function (root) {
  'use strict';
  function hash(s) { var h = 5381, i; for (i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return String(h); }
  function mark(url, page) {
    return fetch(url, page ? { cache: 'no-store' } : { method: 'HEAD', cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return page ? r.text().then(hash) : (r.headers.get('ETag') || r.headers.get('Last-Modified') || '');
    });
  }
  function watch(o) {
    o = o || {};
    var own = location.origin + '/', files = (o.files || []).slice(), base = null, busy = false, again = false, reload = o.reload || function () { location.reload(); };
    Array.prototype.forEach.call(document.querySelectorAll('script[src], link[rel="stylesheet"]'), function (e) {
      var u = e.src || e.href; if (u && u.indexOf(own) === 0) files.push(u);
    });
    function state() {
      return Promise.all([mark(location.href.split('#')[0], true)].concat(files.map(function (f) { return mark(f, false); }))).then(function (a) { return a.join('|'); });
    }
    function first(left) { state().then(function (s) { base = s; }).catch(function () { if (left > 0) setTimeout(function () { first(left - 1); }, 20000); }); }
    first(10);
    function whenIdle() { if (!o.idle || o.idle()) reload(); else setTimeout(whenIdle, 1000); }
    function look(left) {
      state().then(function (s) {
        if (base !== null && s !== base) { whenIdle(); return; }   // busy bleibt an: die Seite lädt gleich neu
        busy = false; if (base === null) base = s;
        if (again) { again = false; check(); }
      }).catch(function () { if (left > 0) setTimeout(function () { look(left - 1); }, 10000); else busy = false; });
    }
    function check() { if (busy) { again = true; return; } busy = true; setTimeout(function () { look(12); }, o.delay != null ? o.delay : 5000); }   // kurz warten: die anderen Dienste starten mit neu
    return { check: check };
  }
  root.SelfUpdate = { watch: watch };
})(window);
