/* Race – Bestenliste: beste Runden der Mehrspieler-Rennen und der Einzelrennen je Strecke, Klasse oder Fahrzeug, dazu die Wertung nach Punkten (Monat, insgesamt).
 *   mount(game, platz)   aus main.js; Adresse in window.__RACE_NET__.records (app/views_race_net.py), ohne sie bleibt der Knopf weg */
import { $, bus, el, fmt, nth } from './core.js';
import { TRACKS } from './track.js';

export function mount(game, place) {
  const url = window.__RACE_NET__?.records; if (!url) return;
  const open = el('button', { type: 'button', class: 'btn', text: 'Records' }), dlg = el('dialog', { class: 'box-d wide', id: 'records', 'aria-labelledby': 'lrTitle' }), say = el('p', { class: 'note', role: 'status' }), mine = el('p', { class: 'mine' });
  const track = el('select', {}, ...Object.values(TRACKS).map((d) => new Option(d.name, d.id, d.id === game.T.id, d.id === game.T.id))), cls = el('select', {}, new Option('All classes', ''), ...Object.entries(game.CLASSES).map(([k, t]) => new Option(t, k))), car = el('select'), rows = el('tbody'), view = el('select', {}, new Option('Lap records', ''), new Option('Solo lap records', 'solo'), new Option('Ranking this month', 'month'), new Option('All-time ranking', 'all')), head = el('tr'), HEADS = [['Pos.', 'Driver', 'Vehicle', 'Best lap', 'Date'], ['Pos.', 'Driver', 'Points', 'Races', 'Wins', 'Podiums']], hint = el('p', { class: 'note' }), table = el('div', { class: 'table', tabIndex: 0, role: 'region', 'aria-labelledby': 'lrTitle' }, el('table', {}, el('thead', {}, head), rows));
  const fTrack = el('label', { class: 'field' }, 'Track ', track), fCls = el('label', { class: 'field' }, 'Class ', cls), fCar = el('label', { class: 'field' }, 'Vehicle ', car);
  dlg.append(el('h2', { id: 'lrTitle', text: 'Records' }), hint,
    el('div', { class: 'pick' }, el('label', { class: 'field' }, 'Show ', view), fTrack, fCls, fCar), say, mine, table, el('div', { class: 'acts' }, el('button', { type: 'button', class: 'btn gold', text: 'Done', onclick: () => dlg.close() })));
  document.body.append(dlg); place.append(open);

  const ids = () => Object.keys(game.SPECS).filter((id) => !cls.value || game.SPECS[id].cls === cls.value), day = (t) => { const d = new Date(t); return isNaN(d) ? '–' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
  let turn = 0; const ranked = () => view.value === 'month' || view.value === 'all';
  function frame() {
    const p = ranked(); fTrack.hidden = fCls.hidden = fCar.hidden = p; head.replaceChildren(...HEADS[+p].map((t, k) => el('th', { scope: 'col', text: t, class: k > (p ? 1 : 2) ? 'n' : '' }))); rows.replaceChildren(); table.hidden = mine.hidden = true;
    hint.textContent = p ? 'Multiplayer races only: one point for every vehicle behind you, one more for the win. Seats taken by chat count too.' : (view.value === 'solo' ? 'Your laps against the AI, without pickups or weapons.' : 'Only laps from multiplayer races count. Races where the AI drove part of the way do not.') + ' Laps with the whole vehicle off the track are left out.';
  }
  async function points(n) {
    let d; say.textContent = 'Loading the ranking'; try { d = await (await fetch(url + '?' + new URLSearchParams({ table: view.value }))).json(); } catch { d = { error: 'The server does not answer.' }; } if (n !== turn) return;
    const list = d.ok ? d.list : [], m = d.mine; say.textContent = d.ok ? (list.length ? '' : 'Nobody has scored yet.') : d.error; table.hidden = !list.length; mine.hidden = !m; mine.textContent = m ? `You: ${nth(m.rank)} place with ${m.points} ${m.points === 1 ? 'point' : 'points'}` : '';
    rows.replaceChildren(...list.map((r) => el('tr', { class: r.mine ? 'me' : '' }, el('td', { text: String(r.rank) }), el('th', { scope: 'row', text: r.name + (r.mine ? ' (you)' : '') }), ...['points', 'races', 'wins', 'podiums'].map((k) => el('td', { class: 'n', text: String(r[k]) })))));
  }
  async function load() {
    if (ranked()) { points(++turn); return; } const n = ++turn, q = new URLSearchParams({ track: track.value }); if (cls.value) q.set('cls', cls.value); if (view.value) q.set('solo', '1'); let d; if (car.value && car.value !== 'each') q.set('car', car.value); say.textContent = 'Loading lap records';
    try { d = await (await fetch(url + '?' + q)).json(); } catch { d = { error: 'The server does not answer.' }; } if (n !== turn) return;
    const list = d.ok ? (car.value === 'each' ? d.cars : d.drivers) : []; say.textContent = d.ok ? (list.length ? '' : 'Nobody has set a lap here yet.') : d.error; table.hidden = !list.length;
    mine.textContent = d.ok && d.mine ? `Your best lap: ${fmt(d.mine.time)} in the ${d.mine.car_name}` : ''; mine.hidden = !mine.textContent;
    rows.replaceChildren(...list.map((r, k) => el('tr', { class: r.mine ? 'me' : '' }, el('td', { text: String(k + 1) }), el('th', { scope: 'row', text: r.name + (r.mine ? ' (you)' : '') }), el('td', { text: r.car_name }), el('td', { class: 'n', text: fmt(r.time) }), el('td', { class: 'n', text: day(r.at) }))));
  }
  function cars(want) { car.replaceChildren(new Option('All, best per driver', ''), new Option('All, best per vehicle', 'each'), ...ids().map((id) => new Option(game.SPECS[id].name, id))); car.value = want || ''; }
  cls.onchange = () => { cars(); load(); }; car.onchange = track.onchange = load; view.onchange = () => { frame(); load(); }; open.onclick = () => { track.value = game.track; frame(); cls.value = game.choice().cls; cars(); load(); dlg.showModal(); };
  // Einzelrennen auf der eigenen Seite: Runde melden, der Server sagt, ob es ein Rekord ist
  if (window.__RACE_NET__.mode === 'solo' && !new URLSearchParams(location.search).has('auto')) bus.on('solo', async (c, t, cut) => {
    let d; try { d = await (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ track: game.T.id, car: c.kind, time: +t.toFixed(3), cut }) })).json(); } catch { return; }
    if (d.rec) game.message(`New solo ${d.rec} record\n${fmt(t)}`, 4); else if (d.cut) game.message('Off the track: this lap is no record', 4);
  });
  // Quellenangaben der Modelle und Klänge (Bedingung der Lizenzen)
  $('settings').querySelector('.acts').before(el('p', { class: 'note' }, el('a', { class: 'credits', href: 'CREDITS.md', target: '_blank', rel: 'noopener', text: 'Model and sound credits (new tab)' })));
}
