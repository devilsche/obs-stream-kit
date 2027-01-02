/* Race – Streckenwahl: Dialog mit einer Karte je Strecke (track.js TRACKS), geöffnet aus dem Menükopf.
 *   createTrackPick({ T, change }) → { picked, next, roll(), lock(grund | null), go(id) }      roll() = bei zufälligem Wetter vor dem Start eines auslosen      change(strecke) bei neuer Wahl; next = vorgemerkte Strecke, die reload(id, true) beim Start lädt
 *   sketch(T) → <svg> mit dem Streckenverlauf
 * Die Seite lädt dafür neu: Sonne, Dunst und Tunnel stecken fest in den Shadern, und so ist der Speicher der alten Strecke sicher frei. */
import { $, P, el, store, still, bus } from './core.js';
import { TRACKS, anySky, build, skyOf, under } from './track.js';
import { CLASSES } from './garage.js';

export const corners = (T) => { let n = 0, on = false, s = 0; for (let i = 0; i < T.N; i++) { const k = Math.abs(T.K[i]) > 0.006 ? Math.sign(T.K[i]) : 0; if (k && (!on || k !== s)) { n++; s = k; } on = !!k; } return n; };
export const facts = (T) => `${(T.length / 1000).toFixed(2)} km, ${corners(T)} corners`;
export function sketch(T) {
  const NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'), [x0, z0, x1, z1] = T.bounds, k = 140 / Math.max(x1 - x0, z1 - z0), at = (i) => (80 - (T.X[i] - (x0 + x1) / 2) * k).toFixed(1) + ' ' + (80 - (T.Z[i] - (z0 + z1) / 2) * k).toFixed(1); let d = '';
  for (let i = 0; i < T.N; i += 6) d += (i ? 'L' : 'M') + at(i); sv.setAttribute('viewBox', '0 0 160 160'); sv.setAttribute('aria-hidden', 'true');
  for (const [c, v] of [['road', d + 'Z'], ['line', `M${at(T.N - 9)}L${at(9)}`]]) { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', c); p.setAttribute('d', v); sv.append(p); } return sv;
}
/** Seite mit einer anderen Strecke neu laden; die Adresse behält ihre übrigen Angaben. run = danach gleich starten (der Ladebildschirm steht dann schon, splash.js) */
export function reload(id, run) {
  $('tracks').close(); if (!run) { $('clip').hidden = true; $('wait').hidden = false; $('waitT').textContent = 'Loading ' + (TRACKS[id]?.name || 'track'); $('waitBar').removeAttribute('value'); }
  const u = new URL(location.href); u.searchParams.set('track', id); if (run) u.searchParams.set('go', ''); else u.searchParams.delete('go'); location.replace(u);
}

export function createTrackPick({ T, change }) {
  const btn = $('bTrack'), dlg = $('tracks'), list = $('trackList'); let why = null; $('trackInfo').textContent = facts(T);
  let random = store.get('weather', '') === 'random', rolled = P.has('go'); const label = (t) => { $('trackName').textContent = random ? TRACKS[t.base].name + ', random weather' : t.name; }; label(T); bus.on('state', (s) => { if (s === 'race') rolled = false; });
  // Eine andere Strecke wird nur vorgemerkt (next) und als Flug gezeigt (models/track-<id>.avif über dem Standbild .webp, scripts/build_race_clips.mjs); geladen wird sie erst beim Start.
  // Bewegtes Bild statt <video>: Videos dekodiert die Grafikkarte, und stürzt sie dabei ab, ist auch das Spielbild weg
  let next = null; const clip = $('clip'), film = $('clipV'), flip = $('clipX'), hide = () => { clip.hidden = true; film.removeAttribute('src'); flip.textContent = 'Show track'; };
  const show = (t) => { $('clipT').textContent = t.name; $('clipS').src = `models/track-${t.id}.webp`; film.removeAttribute('src'); if (!still) film.src = `models/track-${t.id}.avif`; clip.hidden = false; flip.textContent = 'Show vehicle'; };
  const take = (t) => { next = t === T ? null : t; label(t); $('trackInfo').textContent = facts(t); list.replaceChildren(); if (change) change(t); if (next) show(t); else hide(); };
  const go = (id) => { random = sky === 'random'; store.set('weather', random ? 'random' : ''); rolled = false; if (random && (TRACKS[id].base || id) === (next || T).base) id = (next || T).id; if (id === (next || T).id) { label(next || T); list.replaceChildren(); dlg.close(); btn.focus(); return; } store.set('track', id); dlg.close(); take(id === T.id ? T : build(id)); btn.focus(); };
  flip.onclick = () => { if (clip.hidden) show(next || T); else hide(); }; bus.on('choice', hide);
  // Wetter über den Karten: es wählt, welche Fassung die Karten laden
  let sky = random ? 'random' : skyOf(T.id); for (const i of dlg.querySelectorAll('[name=weather]')) { i.checked = i.value === sky; i.onchange = () => { sky = i.value; fill(); }; }
  function fill() {
    const now = next || T, on = (d) => sky === 'random' ? random && d.base === now.base : !random && d.id === now.id;
    list.replaceChildren(...Object.values(TRACKS).filter((d) => skyOf(d.id) === (sky === 'random' ? 'sun' : sky)).map((d) => ({ ...d, base: d.base || d.id })).map((d) => { const t = d.id === T.id ? T : build(d.id), b = el('button', { type: 'button', class: 'tcard' }, sketch(t), el('b', { text: d.name }), el('span', { text: facts(t) }), el('span', { text: d.about + (d.only ? `. ${d.only.map((c) => CLASSES[c] || c).join(', ')} class only` : '') }), el('em', { text: on(d) ? 'Selected' : '' })); b.setAttribute('aria-pressed', String(on(d))); b.onclick = () => go(d.id); return el('li', {}, b); }));
  }
  btn.onclick = () => { if (!list.childElementCount) fill(); dlg.showModal(); list.querySelector('[aria-pressed=true]')?.focus(); };
  return { roll() { if (!random || rolled || why) return; rolled = true; const id = under((next || T).base, anySky((next || T).base)); if (id !== (next || T).id) next = id === T.id ? null : build(id); }, get picked() { return (next || T).id; }, get next() { return next; }, go, lock(t) { why = t; btn.hidden = !!why; if (why && dlg.open) dlg.close(); if (why && next) take(T); }, focus() { try { if (sessionStorage.getItem('race.focus') === 'bTrack') { sessionStorage.removeItem('race.focus'); btn.focus(); } } catch { /* ohne Speicher */ } } };
}
