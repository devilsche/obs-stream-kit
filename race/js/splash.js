/* Race – Ladebildschirm zwischen „Start race“ und Startampel: links die Strecke (Standbild models/track-<id>.webp), rechts das eigene Auto, so wie es eben auf der Bühne stand.
 *   splash.show({ t, car, cls, shot }) · text(t) · bar(0…1 | undefined) · hide() · keep() vor dem Neuladen der Seite · läuft nach dem Neuladen (?go) beim Laden dieser Datei von selbst weiter; index.html holt sie deshalb vor main.js
 * shot = Bild der Bühne (data:image/jpeg). Ohne Bild füllt die Strecke die ganze Fläche. */
import { $, P } from './core.js';
const KEY = 'race.splash'; let now = null;
const put = (o) => { now = o; $('spTrack').textContent = o.name; $('spFacts').textContent = o.facts; $('spCar').textContent = o.car; $('spCls').textContent = o.cls; $('spT').src = `models/track-${o.id}.webp`; if (o.shot) $('spC').src = o.shot; else $('spC').removeAttribute('src'); $('loading').classList.toggle('solo', !o.shot); $('loading').hidden = false; };
export const splash = {
  get on() { return !$('loading').hidden; },
  show({ t, facts, car, cls, shot }) { put({ id: t.id, name: t.name, facts, car, cls, shot: shot || (now && now.car === car ? now.shot : null) }); splash.text('Loading vehicles'); splash.bar(); },
  text(t) { if ($('loadT').textContent !== t) $('loadT').textContent = t; },
  bar(k) { const b = $('loadBar'); if (k === undefined) b.removeAttribute('value'); else b.value = k; },
  hide() { $('loading').hidden = true; },
  keep() { try { sessionStorage.setItem(KEY, JSON.stringify(now)); } catch { /* ohne Speicher: nach dem Laden eben ohne Bild */ } },
  resume() { let o = null; try { o = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch { /* ohne Speicher */ } if (!o) return false; put(o); splash.text('Loading ' + o.name); splash.bar(); return true; }
};
if (P.has('go')) splash.resume();
