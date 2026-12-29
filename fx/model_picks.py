"""Merkliste der Modellsuche (tools/prop-search.html, /admin/prop-search): angehakte Sketchfab-uids in einer JSON-Datei."""
import json
import os
import threading

from fx.sketchfab import UID_RE

_lock = threading.Lock()


def picks(path) -> set:
    """Angehakte uids; Datei kaputt oder fehlend → leer."""
    try:
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return set()
    p = d.get("picks") if isinstance(d, dict) else None
    return {u for u in p if isinstance(u, str)} if isinstance(p, list) else set()


def set_pick(path, uid, on) -> bool:
    """Such-Kandidat an-/abhaken. Nur gültige Sketchfab-uids → True."""
    if not isinstance(uid, str) or not UID_RE.match(uid):
        return False
    with _lock:
        cur = picks(path)
        (cur.add if on else cur.discard)(uid)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path + ".tmp", "w", encoding="utf-8") as f:
            json.dump({"picks": sorted(cur)}, f, indent=1)
        os.replace(path + ".tmp", path)
    return True
