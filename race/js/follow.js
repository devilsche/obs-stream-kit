/* Race – eigenes Fenster fürs Streamen: /race/?follow=1 wechselt von selbst in den offenen Raum des angemeldeten Streamers und danach zurück ins Menü.
 *   mount(game, platz)   aus main.js; ohne ?follow in der Adresse passiert nichts. Gefragt wird cfg.host (app/views_race_net.py), das kennt nur den eigenen Raum.
 * Unterbrochen wird nie ein Rennen, auch kein Einzelrennen: erst im Menü, oder wenn die Ergebnistafel RESULTS Sekunden steht. */
import { $, P, el } from './core.js';

const EVERY = 3000, RESULTS = 20000;

/** Wohin? code = Raum dieser Seite (null im Menü), r = Antwort von net/room mit status. → { to: Code } | { to: '' } = Menü | { say } | null = bleiben */
export function plan(code, r) {
  if (r.status === 401) return { say: 'Sign in to the dashboard, then open this window again.' };
  if (r.status === 403) return { say: r.say || 'This feature is not enabled for your account.' };
  if (r.offline || r.status !== 200) return { say: 'The race server does not answer.' };
  if (r.ok && r.code) return r.code === code ? null : { to: r.code, track: r.room?.settings?.track };
  return code ? { to: '' } : null;
}

export function mount(game, place) {
  const cfg = window.__RACE_NET__; if (!P.has('follow') || !cfg?.host) return;
  const base = new URL('../', new URL(cfg.host, location.href)), code = cfg.mode === 'room' ? cfg.code : null, idle = code ? '' : 'Waiting for your lobby', note = el('p', { class: 'note follow', role: 'status', text: idle }); place.append(note);
  const say = (t) => { if (note.textContent !== t) note.textContent = t; }; let shown = 0, gone = false;
  const free = () => { if (game.state === 'menu') { shown = 0; return true; } if (game.state !== 'race' || $('results').hidden) { shown = 0; return false; } shown ||= performance.now(); return performance.now() - shown > RESULTS; };
  async function look() {
    // noch im Raum: bleiben, auch nach dem Ziel, denn der Streamer kann ihn behalten oder das Rennen wiederholen
    if (!free() || (code && window.__raceNet?.room && window.__raceNet.net)) return; let r; try { const a = await fetch(cfg.host, { cache: 'no-store' }); r = { ...await a.json(), status: a.status }; } catch { r = { offline: true }; }
    const p = plan(code, r); if (!p || p.say) { say(p ? p.say : idle); return; } if (!free()) return;
    const u = new URL(p.to ? p.to + '/' : './', base); u.search = location.search; if (p.track) u.searchParams.set('track', p.track);      // gleich mit der Strecke des Raums, sonst lüde die Seite zweimal
    if (p.to) { say('Entering your lobby'); try { sessionStorage.setItem('race.back', 'seat'); } catch { /* dann von Hand */ } } gone = true; location.replace(u);
  }
  (async () => { while (!gone) { await look(); if (!gone) await new Promise((f) => setTimeout(f, EVERY)); } })();
}
