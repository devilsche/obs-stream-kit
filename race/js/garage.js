/* Race – Fuhrpark: Fahrzeugklassen, was ladbar ist, Leihautos, Modelle im Speicher, wer am Steuer sitzt.
 *   scan()                      welche Modelle gibt es? (ein Auto ohne Datei taucht nirgends auf)
 *   cars(cls)                   ladbare Autos der Klasse;  loaner(cls, id, seed) → id oder ein Leihauto der Klasse, null = Klasse leer
 *   take(id)                    Modell laden;  trim(ids) wirft lange nicht benutzte Modelle aus dem Grafikspeicher
 *   board(model, tpl, spec, crew, tone, renderer, env, ok)   Fahrer, Aufkleber und Folierung, crew = { who: man | woman | hippie | duck, outfit, stick, deco };
 *                               tauscht nur, was sich seit dem letzten Mal geändert hat. ok() = false nach dem Laden: Auftrag überholt, nichts anfassen
 *   DECOS                                 Folierungen: Schlüssel → Beschriftung (livery.js) */
import { SPECS } from './specs.js';
import { load, unload } from './cars.js';
import * as DR from './driver.js';
import { DESIGNS, DUCKS, deal, seedOf, wrap } from './livery.js';
import { dress, ready as dressed } from './suits.js';
export const CLASSES = { classic: 'Classics', muscle: 'Muscle', sport: 'Sports', super: 'Supercars', gt: 'Race cars', tuning: 'Tuning', small: 'Small tuning', bus: 'Bus race', truck: 'Trucks', pubg: 'PUBG', nice: 'Armed cruisers' };
export const ARMED = 'nice';   // Klasse, die mit Waffen beginnt (Fahrmodus „Have a nice day“); ohne Waffen bleibt der Motoraufbau
export const DRIVERS = { man: 'Racing driver', woman: 'Racing driver (woman)', hippie: 'Hippie', duck: 'Duck' };
export const homeCrew = (cls, she) => (cls === 'bus' ? 'hippie' : she ? 'woman' : 'man');   // wer in der Klasse von sich aus fährt

const have = new Set(), used = new Map(); let tick = 0;
export async function scan() { await Promise.all(Object.keys(SPECS).map(async (id) => { if (!(SPECS[id].cls in CLASSES)) return; try { const r = await fetch('models/' + id + '.glb', { method: 'HEAD' }); if (r.ok) have.add(id); } catch { /* fehlt */ } })); return have.size; }
export const cars = (cls) => Object.keys(SPECS).filter((id) => have.has(id) && (!cls || SPECS[id].cls === cls));
export const loaner = (cls, id, seed = 0) => { const l = cars(cls); return l.includes(id) ? id : l.length ? l[Math.abs(Math.floor(seed)) % l.length] : null; };

export async function take(id) { used.set(id, ++tick); try { return await load(id); } catch (e) { have.delete(id); used.delete(id); unload(id); throw e; } }
/** Modell schon einmal holen und auspacken, weil der Zeiger darauf steht; Fehler meldet erst die echte Wahl */
export function peek(id) { if (used.has(id) || !have.has(id)) return; used.set(id, ++tick); load(id).catch(() => { used.delete(id); unload(id); }); }
export function trim(keep, max = 5) { const old = [...used].filter(([id]) => !keep.includes(id)).sort((a, b) => a[1] - b[1]); while (used.size > Math.max(max, keep.length) && old.length) { const [id] = old.shift(); used.delete(id); unload(id); } }
export const held = () => used.size;

/* ---------- Fahrer ---------- */
let RD = null;
export async function outfits() { RD = await DR.loadDuck(); return RD.OUTFITS.map((k) => [k === 'none' ? 'Plain duck' : RD.def(k)?.label || k, k]).sort((a, b) => a[0].localeCompare(b[0])); }
const hippie = () => (DR.loadHippie ? DR.loadHippie().catch((e) => { console.warn('Hippie fehlt:', e.message); return null; }) : null);
const woman = () => DR.loadWoman().catch((e) => { console.warn('Fahrerin fehlt:', e.message); return null; });
export async function crewReady(crew) { if (crew.who === 'duck' || crew.stick) RD ||= await DR.loadDuck(); if (crew.who === 'hippie') await hippie(); if (crew.who === 'woman') await woman(); await DR.loadDriver(); }
export const DECOS = DESIGNS;
// Bilder für die Enten-Designs: vorn die eigene Ente, bei der Bande sieben weitere, je Startplatz andere
function gang(key, own, no, pic) {
  const L = [own]; if (key === 'ducks') { const R = RD.OUTFITS.filter((k) => k !== own && k !== 'none'); for (let i = 0; i < 7 && R.length; i++) L.push(R.splice((no * 5 + i * 11) % R.length, 1)[0]); }
  return { id: L.join(), pics: L.map(pic) };
}
export async function board(model, tpl, spec, crew, tone, renderer, env, ok = () => true) {
  await crewReady(crew); let key = crew.deco === 'mix' ? deal([{ cls: spec.cls }], seedOf(spec.name))[0] : crew.deco || 'none'; if (key === 'none' && spec.skin) { const [a, b] = [spec.skin].flat(); key = (crew.paint || crew.color) === spec.colors[0] ? a : b || 'none'; }   // Werkslackierung: a auf der ersten Farbe, b auf den übrigen
  const art = DUCKS.has(key); if (art) RD ||= await DR.loadDuck();
  const outfit = RD && RD.OUTFITS.includes(crew.outfit) ? crew.outfit : art && !crew.outfit ? RD.OUTFITS[(crew.no || 0) * 7 % RD.OUTFITS.length] : 'none', T = dress({ id: tpl.id, cls: spec.cls, paint: crew.paint || crew.color, tone }), worn = (model.worn ||= {});
  const H = crew.who === 'hippie' && await hippie(), D = crew.who !== 'duck' && ((crew.who === 'woman' && await woman()) || await DR.loadDriver()), film = await wrap(key, model.skin, crew.no, crew.paint || crew.color, art && gang(key, outfit, crew.no || 0, (o) => DR.sticker(renderer, o, env).image));
  if (D && !H) await dressed(T);
  if (!ok()) return; const who = crew.who + (crew.who === 'duck' ? outfit : H ? '' : T.key) + tone, stick = crew.stick || art ? outfit : null;
  if (worn.who !== who) { model.drive(crew.who === 'duck' ? DR.seatDuck(tpl, spec, outfit) : H ? (DR.seatHippie || DR.seatMan)(H, tpl, spec, T, tone) : DR.seatMan(D, tpl, spec, T)); worn.who = who; }
  if (worn.stick !== stick) { model.sticker(stick ? DR.sticker(renderer, outfit, env) : null); worn.stick = stick; }
  model.wrap(film);
}
