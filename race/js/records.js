/* Race – Bestenliste: beste Runden der Mehrspieler-Rennen je Klasse oder Fahrzeug.
 *   mount(game, platz)   aus main.js; Adresse in window.__RACE_NET__.records (app/views_race_net.py), ohne sie bleibt der Knopf weg */
import { $, el, fmt } from './core.js';

export function mount(game, place) {
  const url = window.__RACE_NET__?.records; if (!url) return;
  const open = el('button', { type: 'button', class: 'btn', text: 'Lap records' }), dlg = el('dialog', { class: 'box-d wide', id: 'records', 'aria-labelledby': 'lrTitle' }), say = el('p', { class: 'note', role: 'status' }), mine = el('p', { class: 'mine' });
  const cls = el('select', {}, ...Object.entries(game.CLASSES).map(([k, t]) => new Option(t, k))), car = el('select'), rows = el('tbody'), table = el('div', { class: 'table', tabIndex: 0, role: 'region', 'aria-labelledby': 'lrTitle' }, el('table', {}, el('thead', {}, el('tr', {}, ...['Pos.', 'Driver', 'Vehicle', 'Best lap', 'Date'].map((t) => el('th', { scope: 'col', text: t, class: t === 'Best lap' || t === 'Date' ? 'n' : '' })))), rows));
  dlg.append(el('h2', { id: 'lrTitle', text: 'Lap records' }), el('p', { class: 'note', text: 'Only laps from multiplayer races count. Races where the AI drove part of the way do not.' }),
    el('div', { class: 'pick' }, el('label', { class: 'field' }, 'Class ', cls), el('label', { class: 'field' }, 'Vehicle ', car)), say, mine, table, el('div', { class: 'acts' }, el('button', { type: 'button', class: 'btn gold', text: 'Done', onclick: () => dlg.close() })));
  document.body.append(dlg); place.append(open);

  const ids = () => Object.keys(game.SPECS).filter((id) => game.SPECS[id].cls === cls.value), day = (t) => { const d = new Date(t); return isNaN(d) ? '–' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
  let turn = 0;
  async function load() {
    const n = ++turn, q = new URLSearchParams({ cls: cls.value }); let d; if (car.value && car.value !== 'each') q.set('car', car.value); say.textContent = 'Loading lap records';
    try { d = await (await fetch(url + '?' + q)).json(); } catch { d = { error: 'The server does not answer.' }; } if (n !== turn) return;
    const list = d.ok ? (car.value === 'each' ? d.cars : d.drivers) : []; say.textContent = d.ok ? (list.length ? '' : 'Nobody has set a lap here yet.') : d.error; table.hidden = !list.length;
    mine.textContent = d.ok && d.mine ? `Your best lap: ${fmt(d.mine.time)} in the ${d.mine.car_name}` : ''; mine.hidden = !mine.textContent;
    rows.replaceChildren(...list.map((r, k) => el('tr', { class: r.mine ? 'me' : '' }, el('td', { text: String(k + 1) }), el('th', { scope: 'row', text: r.name + (r.mine ? ' (you)' : '') }), el('td', { text: r.car_name }), el('td', { class: 'n', text: fmt(r.time) }), el('td', { class: 'n', text: day(r.at) }))));
  }
  function cars(want) { car.replaceChildren(new Option('All, best per driver', ''), new Option('All, best per vehicle', 'each'), ...ids().map((id) => new Option(game.SPECS[id].name, id))); car.value = want || ''; }
  cls.onchange = () => { cars(); load(); }; car.onchange = load; open.onclick = () => { cls.value = game.choice().cls; cars(); load(); dlg.showModal(); };
  // Quellenangaben der Modelle und Klänge (Bedingung der Lizenzen)
  $('settings').querySelector('.acts').before(el('p', { class: 'note' }, el('a', { class: 'credits', href: 'CREDITS.md', target: '_blank', rel: 'noopener', text: 'Model and sound credits (new tab)' })));
}
