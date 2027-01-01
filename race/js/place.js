/* Race – Einstellung „Events near“: Postleitzahl oder Stadt, von dort kommen die Termine auf den Reklametafeln. Gespeichert nur in diesem Browser
 * (race.place = { text, name, at }); der Server bekommt die auf rund 10 km gerundete Lage erst beim Holen der Termine.
 *   createPlace(change) → { at() → [Breite, Länge] | undefined };  change(at) nach jeder Änderung */
import { $, el, store } from './core.js';
const land = (() => { try { const n = new Intl.DisplayNames(['en'], { type: 'region' }); return (c) => n.of(c) || c; } catch { return (c) => c; } })();
const home = () => { try { return new Intl.Locale(navigator.language).maximize().region || ''; } catch { return ''; } };
const label = (p) => `${p.name}, ${land(p.cc)}${p.code ? ` (${p.code})` : ''}`;
export function createPlace(change) {
  const box = $('place'), list = $('placeList'), row = $('placeRow'), said = $('placeSaid'); let now = null, found = [], run = 0;
  try { const p = JSON.parse(store.get('place', 'null')); if (p && Array.isArray(p.at) && p.at.length === 2 && p.at.every(Number.isFinite)) now = p; } catch { /* unlesbar: wie leer */ }
  const tell = (t, bad) => { said.textContent = t; box.toggleAttribute('aria-invalid', false); if (bad) box.setAttribute('aria-invalid', 'true'); }, state = () => tell(now ? `Showing events near ${now.name}.` : '');
  function set(p) { now = p; store.set('place', JSON.stringify(p)); state(); change(p?.at); }
  const keep = (p) => set({ text: box.value.trim(), name: label(p), at: [p.lat, p.lng] });
  async function find() {
    const q = box.value.trim(), my = ++run; row.hidden = true; if (!q) { if (now) { set(null); tell('Place removed.'); } else state(); return; }
    tell('Searching'); let l; try { const r = await fetch('net/places', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q, home: home() }), signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status); l = (await r.json()).list; } catch { if (my === run) tell('The search is not available right now. Your saved place stays as it was.', true); return; }
    if (my !== run) return; found = l; if (!l.length) { tell('No place found. Check the spelling or add the country code, for example CH-8001.', true); return; }
    list.replaceChildren(...l.map((p, i) => el('option', { value: i, text: label(p) }))); row.hidden = l.length < 2; keep(l[0]);
  }
  box.value = now?.text || ''; state(); $('placeForm').addEventListener('submit', (e) => { e.preventDefault(); find(); }); list.addEventListener('change', () => keep(found[list.value]));
  // ohne „Find“ geschlossen: Eingabe trotzdem übernehmen
  box.addEventListener('change', () => { if (box.value.trim() !== (now?.text || '')) find(); });
  return { at: () => now?.at };
}
