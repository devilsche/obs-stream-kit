"""Race – Notizen aus dem Viewer: was an einem Fahrzeug noch nicht stimmt. Ablage data/race-notes.json: {id: {text, at}}; leerer Text löscht."""
import json
import os
import re
import threading
import time

FILE = os.path.join("data", "race-notes.json")
MAX = 1000
_ID = re.compile(r"^[a-z0-9]{1,20}$")
_lock = threading.Lock()


def load(root):
    try:
        with open(os.path.join(root, FILE), encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return {}
    return d if isinstance(d, dict) else {}


def save(root, car, text):
    """→ alle Notizen oder None bei ungültiger Eingabe."""
    if not isinstance(car, str) or not _ID.match(car) or not isinstance(text, str) or len(text) > MAX:
        return None
    with _lock:
        d, text = load(root), text.strip()
        d.pop(car, None)
        if text:
            d[car] = {"text": text, "at": int(time.time())}
        p = os.path.join(root, FILE)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p + ".tmp", "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
        os.replace(p + ".tmp", p)
    return d
