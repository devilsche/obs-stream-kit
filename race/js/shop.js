/* Race – Garage im Raum: Coins, Fahrzeuge der Klasse mit Preis, Kauf. Nur für angemeldete Zuschauer (der Streamer fährt alles).
 *   createShop({ game, url, cls() }) → { button, load(), earned() }     url aus dem Ticket (app/views_race_net.py room_shop)
 * Gekauft wird auf dem Server; das geöffnete Rennen erfährt es über die Nachricht „garage“. Zwei Klicks: ein Kauf lässt sich nicht zurücknehmen. */
import { el } from './core.js';
const num = (n) => n.toLocaleString('en-US'), coins = (n) => num(n) + (n === 1 ? ' coin' : ' coins');

export function createShop({ game, url, cls }) {
  const button = el('button', { type: 'button', class: 'btn', text: 'Garage' }), dlg = el('dialog', { class: 'box-d wide', id: 'shop', 'aria-labelledby': 'shTitle' }), say = el('p', { class: 'note', role: 'status' }), purse = el('p', { class: 'purse' });
  const sel = el('select', {}, ...Object.entries(game.CLASSES).map(([k, t]) => new Option(t, k))), rows = el('tbody'), table = el('div', { class: 'table', tabIndex: 0, role: 'region', 'aria-labelledby': 'shTitle' }, el('table', {}, el('thead', {}, el('tr', {}, ...['Vehicle', 'Power', 'Price', 'Garage'].map((t) => el('th', { scope: 'col', text: t, class: t === 'Power' || t === 'Price' ? 'n' : '' })))), rows));
  dlg.append(el('h2', { id: 'shTitle', text: 'Garage' }), purse, el('p', { class: 'note', text: 'Two vehicles per class are free for everyone, buy the others once and keep them. You earn coins by racing here; they have no money value.' }), el('div', { class: 'pick' }, el('label', { class: 'field' }, 'Class ', sel)), say, table, el('div', { class: 'acts' }, el('button', { type: 'button', class: 'btn gold', text: 'Done', onclick: () => dlg.close() })));
  document.body.append(dlg); let d = null, sure = null, busy = false, turn = 0;

  function draw(focus) {
    button.textContent = d ? 'Garage, ' + coins(d.coins) : 'Garage'; purse.textContent = d ? 'You have ' + coins(d.coins) : ''; table.hidden = !d; if (!d) return;
    rows.replaceChildren(...d.cars.filter((c) => c.cls === sel.value).map((c) => {
      const s = game.SPECS[c.id], b = el('button', { type: 'button', class: sure === c.id ? 'btn gold' : 'btn', disabled: busy || c.price > d.coins, text: sure === c.id ? 'Confirm' : 'Buy', 'aria-label': (sure === c.id ? 'Confirm buying ' : 'Buy ') + `${c.name} for ${coins(c.price)}` }); b.onclick = () => { if (sure === c.id) buy(c); else { sure = c.id; say.textContent = `Buy the ${c.name} for ${coins(c.price)}? Press Confirm.`; draw(c.id); } }; b.dataset.id = c.id;
      return el('tr', {}, el('th', { scope: 'row', text: c.name }), el('td', { class: 'n', text: s ? num(s.power) + ' hp' : '–' }), el('td', { class: 'n', text: c.free && !c.owned ? '–' : num(c.price) }), el('td', {}, c.owned ? 'Yours' : c.free ? 'Free' : c.price > d.coins ? `${num(c.price - d.coins)} short` : b));
    })); if (focus) (rows.querySelector(`[data-id="${focus}"]`) || table).focus();
  }
  async function ask(body) { try { return await (await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })).json(); } catch { return { ok: false, error: 'The server does not answer.' }; } }
  async function load() { const n = ++turn, r = await ask(); if (n !== turn || busy) return; if (r.cars) { d = r; if (dlg.open && say.textContent === 'Loading the garage') say.textContent = ''; } else say.textContent = r.error || ''; draw(); }
  async function buy(c) {
    busy = true; turn++; say.textContent = 'Buying'; draw(); const r = await ask({ car: c.id }); busy = false; sure = null; if (r.cars) d = r;
    say.textContent = r.ok ? `The ${c.name} is yours. ${coins(d.coins)} left.` : { poor: 'You do not have enough coins.', owned: 'You already own it.', free: 'This one is free for everyone.' }[r.status] || r.error || 'That did not work.'; draw(c.id);
  }
  sel.onchange = () => { sure = null; say.textContent = ''; draw(); }; button.onclick = () => { sel.value = cls(); sure = null; say.textContent = d ? '' : 'Loading the garage'; draw(); dlg.showModal(); load(); }; dlg.addEventListener('close', () => { sure = null; });
  load(); return { button, load, earned() { setTimeout(load, 2500); } };      // die Gutschrift wird erst nach dem Ergebnis gespeichert
}
