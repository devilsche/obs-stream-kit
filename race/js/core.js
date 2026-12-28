/* Race – Kleinigkeiten, die alle Teile brauchen: Elemente, Adresszeile, Speicher im Browser, Zeiten, Ereignisse. */
export const $ = (id) => document.getElementById(id);
export const P = new URLSearchParams(location.search);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const store = {
  get(k, d) { try { return localStorage.getItem('race.' + k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('race.' + k, v); } catch { /* privater Modus */ } }
};
// 83.4567 → 1:23.457
export const fmt = (t) => { if (!t) return '–'; const ms = Math.round(t * 1000), m = Math.floor(ms / 60000); return m + ':' + ((ms - m * 60000) / 1000).toFixed(3).padStart(6, '0'); };
export const nth = (p) => p + (p % 100 > 10 && p % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][p % 10] || 'th');
export const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const k in o) if (k === 'class') e.className = o[k]; else if (k === 'text') e.textContent = o[k]; else if (k in e) e[k] = o[k]; else e.setAttribute(k, o[k]); e.append(...kids); return e; };

const subs = new Map();
export const bus = {
  on(name, f) { if (!subs.has(name)) subs.set(name, new Set()); subs.get(name).add(f); return () => subs.get(name).delete(f); },
  emit(name, ...a) { const s = subs.get(name); if (s) for (const f of [...s]) { try { f(...a); } catch (e) { console.error(e); } } }
};
