"""Race – was Zuschauer mit „!gp open“ dürfen, je Tenant. Ablage data/race-chat.json: {tenant: {open, laps, items}}.

open = dürfen Zuschauer überhaupt einen Raum öffnen, laps = höchstens so viele Runden. Für Mods und den Streamer gilt beides nicht.
items = dürfen Zuschauer den Fahrern Hilfen schenken (gifts.py)? Vorgabe aus.
"""
import json
import os
import threading

PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "race-chat.json")
DEFAULT = {"open": True, "laps": 5, "items": False}
LAPS = (1, 20)      # wie LAPS_MIN, LAPS_MAX in race_srv/room.py
_lock = threading.Lock()


def _good(k, v):
    return type(v) is bool if k != "laps" else type(v) is int and LAPS[0] <= v <= LAPS[1]


def _all():
    try:
        with open(PATH, encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return {}
    return d if isinstance(d, dict) else {}


def _of(d, tenant):
    own = d.get(str(tenant))
    return {k: own[k] if isinstance(own, dict) and k in own and _good(k, own[k]) else v for k, v in DEFAULT.items()}


def load(tenant):
    return _of(_all(), tenant)


def save(tenant, **new):
    """→ neuer Stand oder None bei ungültiger Eingabe."""
    if not all(k in DEFAULT and _good(k, v) for k, v in new.items()):
        return None
    with _lock:
        d = _all()
        d[str(tenant)] = out = {**_of(d, tenant), **new}
        os.makedirs(os.path.dirname(PATH), exist_ok=True)
        tmp = "%s.%d.tmp" % (PATH, os.getpid())      # Dashboard und Chat laufen in verschiedenen Prozessen
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(d, f, indent=1)
        os.replace(tmp, PATH)
    return out
