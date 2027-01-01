/* Race – Streckenwahl: Dialog mit einer Karte je Strecke (track.js TRACKS), geöffnet aus dem Menükopf.
 *   createTrackPick({ T, change }) → { name, lock(grund | null), go(id) }      change() läuft kurz vor dem Neuladen
 *   sketch(T) → <svg> mit dem Streckenverlauf
 * Die Seite lädt beim Wechsel neu: Sonne, Dunst und Tunnel stecken fest in den Shadern, und so ist der Speicher der alten Strecke sicher frei. */
import { $, P, el, store } from './core.js';
import { TRACKS, build } from './track.js';
import { CLASSES } from './garage.js';

export const corners = (T) => { let n = 0, on = false, s = 0; for (let i = 0; i < T.N; i++) { const k = Math.abs(T.K[i]) > 0.006 ? Math.sign(T.K[i]) : 0; if (k && (!on || k !== s)) { n++; s = k; } on = !!k; } return n; };
export const facts = (T) => `${(T.length / 1000).toFixed(2)} km, ${corners(T)} corners`;
export function sketch(T) {
  const NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'), [x0, z0, x1, z1] = T.bounds, k = 140 / Math.max(x1 - x0, z1 - z0), at = (i) => (80 - (T.X[i] - (x0 + x1) / 2) * k).toFixed(1) + ' ' + (80 - (T.Z[i] - (z0 + z1) / 2) * k).toFixed(1); let d = '';
  for (let i = 0; i < T.N; i += 6) d += (i ? 'L' : 'M') + at(i); sv.setAttribute('viewBox', '0 0 160 160'); sv.setAttribute('aria-hidden', 'true');
  for (const [c, v] of [['road', d + 'Z'], ['line', `M${at(T.N - 9)}L${at(9)}`]]) { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', c); p.setAttribute('d', v); sv.append(p); } return sv;
}
/** Seite mit einer anderen Strecke neu laden; die Adresse behält ihre übrigen Angaben. */
export function reload(id) { const u = new URL(location.href); u.searchParams.set('track', id); location.replace(u); }

export function createTrackPick({ T, change }) {
  const btn = $('bTrack'), dlg = $('tracks'), list = $('trackList'); let why = null; $('trackName').textContent = T.name; $('trackInfo').textContent = facts(T);
  const go = (id) => { if (id === T.id) { dlg.close(); return; } store.set('track', id); try { sessionStorage.setItem('race.focus', 'bTrack'); } catch { /* ohne Speicher */ } if (change) change(); reload(id); };
  // Wetter über den Karten: es wählt, welche Fassung die Karten laden
  let wet = !!T.wet; for (const i of dlg.querySelectorAll('[name=weather]')) { i.checked = (i.value === 'rain') === wet; i.onchange = () => { wet = i.value === 'rain'; fill(); }; }
  function fill() {
    list.replaceChildren(...Object.values(TRACKS).filter((d) => !!d.wet === wet).map((d) => { const t = d.id === T.id ? T : build(d.id), b = el('button', { type: 'button', class: 'tcard' }, sketch(t), el('b', { text: d.name }), el('span', { text: facts(t) }), el('span', { text: d.about + (d.only ? `. ${d.only.map((c) => CLASSES[c] || c).join(', ')} class only` : '') }), el('em', { text: d.id === T.id ? 'Selected' : '' })); b.setAttribute('aria-pressed', String(d.id === T.id)); b.onclick = () => go(d.id); return el('li', {}, b); }));
  }
  btn.onclick = () => { if (!list.childElementCount) fill(); dlg.showModal(); list.querySelector('[aria-pressed=true]')?.focus(); };
  return { name: T.name, go, lock(t) { why = t; btn.hidden = !!why; if (why && dlg.open) dlg.close(); }, focus() { try { if (sessionStorage.getItem('race.focus') === 'bTrack') { sessionStorage.removeItem('race.focus'); btn.focus(); } } catch { /* ohne Speicher */ } } };
}
