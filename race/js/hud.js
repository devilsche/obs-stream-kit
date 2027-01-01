/* Race – Anzeige während der Fahrt: Platz, Runde, Zeiten, Feld mit Abständen, Karte, Tacho, Schaden, große Meldungen. */
import { $, clamp, fmt } from './core.js';
import { GIFTS } from './gifts.js';
export function createHud(T, W, PERK = {}) {
  const put = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; }; let bigT = 0, slow = 0, quick = 0;
  function big(t, small = false, s = 0) { put('hBig', t); $('hBig').classList.toggle('small', small); bigT = s; }

  /* Streckenkarte: Norden oben, so groß wie es die Fläche hergibt */
  const cv = $('map'), map = cv.getContext('2d'), S = cv.width, C = S / 2, [x0, z0, x1, z1] = T.bounds, ms = (S - 36) / Math.max(x1 - x0, z1 - z0), mp = (x, z) => [C - (x - (x0 + x1) / 2) * ms, C - (z - (z0 + z1) / 2) * ms]; let img = null;
  function minimap(cars, me, zone, arms) {
    if (!img) { img = document.createElement('canvas'); img.width = img.height = S; const c = img.getContext('2d'); c.lineJoin = 'round'; for (const [w, s] of [[9, 'rgba(0,0,0,.65)'], [4.5, '#f3f3f5']]) { c.beginPath(); for (let i = 0; i <= T.N; i += 3) c.lineTo(...mp(T.X[i % T.N], T.Z[i % T.N])); c.closePath(); c.lineWidth = w; c.strokeStyle = s; c.stroke(); } c.fillStyle = '#f2b705'; const [x, y] = mp(T.X[0], T.Z[0]); c.fillRect(x - 7, y - 1.5, 14, 3); }
    map.clearRect(0, 0, S, S); map.drawImage(img, 0, 0);
    if (zone) {
      for (const c of zone.crates.values()) { const [x, y] = mp(c.x, c.z); map.fillStyle = c.open ? '#8d8f98' : '#ff8a3c'; map.fillRect(x - 4, y - 4, 8, 8); map.lineWidth = 1.5; map.strokeStyle = '#101216'; map.strokeRect(x - 4, y - 4, 8, 8); } }
    if (arms) for (const p of arms.pickups) if (arms.clock >= p.at) { const [x, y] = mp(p.x, p.z); map.fillStyle = p.w === 'fix' ? '#4fe07a' : '#ff8a3c'; map.fillRect(x - 3, y - 3, 6, 6); }
    for (const c of [...cars].sort((a) => (a === me ? 1 : -1))) { const [x, y] = mp(c.cur.x, c.cur.z); map.beginPath(); map.arc(x, y, c === me ? 7 : 5, 0, 7); map.fillStyle = c === me ? '#f2b705' : c.remote ? '#7fb6ff' : '#d2374a'; map.fill(); map.lineWidth = 2; map.strokeStyle = '#101216'; map.stroke(); }
  }

  // Powerup: bereit (mit Taste) oder läuft (mit Restzeit)
  function perk(me, zone, gifts, armed) {
    const i = me.mine && zone?.item(me.slot), p = me.mine && zone?.perk(me.slot), e = i || p, g = me.mine && !i && gifts?.item(me.slot), l = me.mine && !e && gifts?.live(me.slot);
    // Geschenk eines Zuschauers: bereit, sonst läuft es gerade
    if (g || l) { $('hPerk').hidden = false; $('hKey').hidden = !g; put('hKey', armed ? 'X' : 'F'); const n = gifts.more(me.slot); put('hItem', g ? `${GIFTS[g.w]} from ${g.by}${n ? `, ${n} more` : ''}` : `${GIFTS[l.w]}  ${Math.max(0, Math.ceil(l.end - gifts.clock))} s`); $('hPerk').classList.toggle('on', !g); return; } put('hKey', 'F');
    $('hPerk').hidden = !e; if (!e) return; $('hKey').hidden = !i; put('hItem', i ? PERK[i.w](i) + (i.dur ? `, ${Math.round(i.dur)} s` : '') : `${PERK[p.w](p)}  ${Math.max(0, p.end - zone.clock).toFixed(0)} s`); $('hPerk').classList.toggle('on', !i);
  }

  // Waffen (guns.js): MG mit Hitze, zweite Waffe mit Vorrat, eigene Abschüsse
  const SEC = { rocket: 'Rockets', mine: 'Mines', oil: 'Oil' }; function guns(me, arms) { $('hArms').hidden = !arms || !me.mine; if (!arms || !me.mine) return; const a = arms.arm(me); $('hHeat').value = a.belt ? 0 : a.heat; $('hGun').classList.toggle('hot', a.hot); put('hGunT', a.hot ? 'Overheated' : a.belt ? `Rapid fire ${a.belt}` : 'Machine gun'); $('hSec').classList.toggle('none', !a.item); put('hSecT', a.item ? `${SEC[a.item.w]} x ${a.item.n}` : 'Empty'); put('hKills', String(a.kills)); }

  const rows = []; function field(st, me) {
    const box = $('hField'); while (rows.length < st.length) { const li = document.createElement('li'), a = document.createElement('b'), b = document.createElement('span'), c = document.createElement('span'); li.append(a, b, c); rows.push([li, a, b, c]); box.append(li); }
    rows.forEach(([li, a, b, c], k) => { const s = st[k]; li.hidden = !s; if (!s) return; li.classList.toggle('me', s.c === me); li.classList.toggle('bot', !!s.c.bot); li.classList.toggle('in', !!s.time && st.some((o) => !o.time)); const g = !k && s.time ? 'Finish' : !k || !s.time && !s.c.marks?.length ? '' : s.laps ? '+' + s.laps + (s.laps > 1 ? ' laps' : ' lap') : '+' + s.gap.toFixed(1); for (const [e, t] of [[a, String(s.place)], [b, s.name], [c, g]]) if (e.textContent !== t) e.textContent = t; });
  }

  function update(dt, me, race) {
    if (bigT > 0 && (bigT -= dt) <= 0) big('');
    const r = clamp((me.rpm - 500) / (me.spec.rpm[1] - 500), 0, 1), rv = $('hRev'); rv.value = r; rv.classList.toggle('red', me.rpm > me.spec.up * 0.95); if ((quick -= dt) > 0) return; quick = 0.066;
    const { clock, opt } = race; put('hSpeed', String(Math.round(Math.abs(me.fwd) * 3.6))); put('hGear', me.held ? 'N' : me.gear < 0 ? 'R' : me.gear === 0 ? 'N' : String(me.gear)); put('hTime', fmt(me.done ? me.last : Math.max(0.001, clock - me.t0)));
    $('hTow').classList.toggle('on', me.tow > ($('hTow').classList.contains('on') ? 0.15 : 0.25)); $('hTc').classList.toggle('on', me.tc < 0.8 && me.gas > 0.2); $('hAbs').classList.toggle('on', me.abs < 0.8 && me.brake > 0.2);
    if (W.damage) { put('hDmg', Math.round(me.dmg.total * 100) + ' %'); me.dmg.zone.forEach((z, n) => { const l = z > 0.6 ? '3' : z > 0.25 ? '2' : z > 0.02 ? '1' : '0', e = $('z' + n); if (e.dataset.l !== l) e.dataset.l = l; }); } $('hCar').toggleAttribute('hidden', !W.damage); minimap(race.cars, me, race.zone, race.arms); perk(me, race.zone, race.gifts, !!race.arms); guns(me, race.arms);
    if ((slow -= 0.066) > 0) return; slow = 0.25; const st = race.standings(); put('hPos', String(st.findIndex((s) => s.c === me) + 1)); put('hOf', '/ ' + st.length); put('hLap', `${clamp(me.lap, 1, opt.laps)} / ${opt.laps}`); put('hBest', fmt(me.best)); field(st, me);
  }
  return { update, big, fresh() { quick = slow = 0; big(''); } };
}
