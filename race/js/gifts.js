/* Race – Hilfen, die Zuschauer einem Fahrer schenken (Bits, Kanalpunkte, Subs). Nur im Mehrspieler: der Server verteilt und führt das Protokoll (race_srv/gifts.py).
 * Ohne DOM und three.js, läuft auch im Worker (carrier.js).
 *   { e, k: 'gift', slot, w, by, at }  liegt bereit (w = boost | fix | shield) · { e, k: 'use', slot, w, by, at, end }  gezündet · { e, k: 'off', slot, at }  Schild verbraucht
 *   createGifts({ log, send, tell(ev, alt) }) → { on(ev), step(clock, cars, zone), item(slot), live(slot), clear() }
 * Setzt c.boost und c.fleet (nach zone.js, das sie je Schritt neu setzt) und c.shield; physics.js meldet einen abgefangenen Treffer mit c.saved. */
export const GIFT = { gain: 0.35, top: 0.06 };   // wie GAIN, TOP in race_srv/gifts.py
export const GIFTS = { boost: 'Boost', fix: 'Repair', shield: 'Shield' };

export function createGifts({ log = [], send = () => {}, tell = () => {} }) {
  const held = new Map(), live = new Map(); let last = -1, clock = -9, cars = [];
  const of = (slot) => live.get(slot) || (live.set(slot, {}), live.get(slot));
  function on(ev) {
    if (ev.e <= last) return; last = ev.e; const l = held.get(ev.slot) || [], c = cars.find((x) => x.slot === ev.slot);
    if (ev.k === 'gift') held.set(ev.slot, [...l, ev]);
    else if (ev.k === 'use') { held.set(ev.slot, l.slice(1)); if (ev.w === 'fix') { if (c && !c.dmg.wreck) { c.repair(); if (c.model) c.model.heal(); } } else of(ev.slot)[ev.w] = ev; }
    else if (ev.k === 'off') of(ev.slot).shield = null;
    tell(ev, clock > ev.at + 2);
  }
  function step(t, list, zone) {
    cars = list; clock = t;
    for (const c of cars) {
      const o = live.get(c.slot), b = !!o?.boost && t < o.boost.end && !c.done, s = !!o?.shield && t < o.shield.end && !c.done; if (!zone) c.boost = c.fleet = 0;
      if (b) { c.boost = Math.max(c.boost, GIFT.gain); c.fleet = Math.max(c.fleet, GIFT.top); c.perked = true; }
      if (!s) { c.shield = false; if (o) o.shield = null; } else if (c.saved && !c.remote) { c.shield = false; o.shield = null; send({ t: 'shield', slot: c.slot }); } else { if (!c.shield) c.soak = 0; c.shield = true; } c.saved = false;
    }
  }
  function clear() { for (const c of cars) { c.boost = c.fleet = 0; c.shield = c.saved = false; } held.clear(); live.clear(); }
  for (const e of log) on(e);
  return { on, step, clear, item: (slot) => held.get(slot)?.[0] || null, more: (slot) => Math.max(0, (held.get(slot)?.length || 0) - 1), live: (slot) => { const o = live.get(slot); return o?.boost && clock < o.boost.end ? o.boost : o?.shield || null; }, get clock() { return clock; } };
}
