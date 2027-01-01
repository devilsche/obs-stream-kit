"""Race – Reklametafeln: zufällige Termine der nächsten Tage aus Entry (myentry.info), bei jedem Rennstart neu gezogen.
Mit Ort (gerundet; geschätzt aus geo.py oder selbst eingetragen, places.py) aus dem Umkreis, sonst aus ganz Deutschland. Der Vorrat je Gegend bleibt kurz im Speicher,
Bilder laufen über diesen Server. Ist Entry nicht erreichbar, kommt eine leere Liste und die Tafeln zeigen nur Werbung für Entry."""
import random
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import requests

HOST = "https://app.myentry.info"
KINDS = ("concert", "festival", "show", "comedy", "theater")
DAYS, KEEP, RADIUS, WIDE = 14, 600, 60, 150      # Tage voraus, Sekunden im Speicher, km, km wenn es sonst zu wenige sind
HOME = ZoneInfo("Europe/Berlin")
_ID = re.compile(r"^evt_[0-9a-f]{8,40}$")
_lock, _pools, _pics, _known = threading.Lock(), {}, {}, {}


def _ask(path, **q):
    r = requests.get(HOST + "/api/v1/events/public" + path, params=q, timeout=4, allow_redirects=False, headers={"User-Agent": "race-billboards"})
    r.raise_for_status()
    d = r.json()
    return d if isinstance(d, list) else next((v for v in d.values() if isinstance(v, list)), [])


def town(text):
    """„Tempodrom, Möckernstr. 10, 10963 Berlin, Germany“ → „Berlin“, „Jazz Cafe, NW1 7PG London“ → „London“"""
    hit = re.findall(r"(?:^|[\s,])(?:\d{4} [A-Z]{2}|\d{4,5}(?:-\d{3,4})?|\d{3} \d\d|\d\d-\d{3}|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}|[A-Z]\d[A-Z] ?\d[A-Z]\d)\s+([^\d,|]+)", text or "")
    return (hit[-1] if hit else (text or "").split(",")[0]).strip()[:40]


def _clean(e, now, home=HOME):
    try:
        at = datetime.fromisoformat(e["date_time"].replace("Z", "+00:00"))
        if at.tzinfo is None:
            at = at.replace(tzinfo=timezone.utc)
        pic, name, eid = e.get("hero_url") or e.get("thumb_url") or "", " ".join(str(e["name"]).split()), str(e["id"])
        if not _ID.match(eid) or not name or e.get("category") not in KINDS or not now < at < now + timedelta(days=DAYS) or not pic.startswith(HOST + "/"):
            return None
        at = at.astimezone(home)
        when = "%s %d %s" % (at.strftime("%a"), at.day, at.strftime("%b")) + ("" if e.get("time_unknown") else at.strftime(", %H:%M"))
        return {"id": eid, "name": name[:90], "when": when, "town": town(e.get("location")), "venue": str(e.get("location") or "").split(",")[0].split("|")[0].strip()[:50],
                "kind": e["category"], "x": min(1, max(0, float(e.get("image_focal_x") or 0.5))), "y": min(1, max(0, float(e.get("image_focal_y") or 0.5)))}, pic
    except (KeyError, TypeError, ValueError, AttributeError):
        return None


def _load(spot, radius, home):
    if spot:
        asks = [("/discover", dict(limit=100, quick_filter="30-days", category=k, lat=spot[0], lng=spot[1], radius_km=radius)) for k in KINDS]
    else:
        asks = [("", {"limit": 20})] * 6      # liefert je Aufruf andere zufällige Termine aus Deutschland

    def one(a):
        try:
            return _ask(a[0], **a[1])
        except (requests.RequestException, ValueError):
            return []
    with ThreadPoolExecutor(6) as ex:
        rows = [e for l in ex.map(one, asks) for e in l if isinstance(e, dict)]
    now, out = datetime.now(timezone.utc), {}
    for e in rows:
        c = _clean(e, now, home)
        if c:
            out.setdefault(c[0]["name"].lower(), c)      # dieselbe Show an mehreren Tagen nur einmal
    return list(out.values())


def _pool(spot, radius=RADIUS, home=HOME):
    now, key = time.time(), (spot, radius)
    with _lock:
        p = _pools.get(key)
        if p and now - p[0] < (KEEP if p[1] else 60):
            return p[1]
    got = _load(spot, radius, home)
    with _lock:
        if not got and p and now - p[0] < 86400:
            got = p[1]      # Entry gerade nicht erreichbar: lieber der alte Vorrat (Vergangenes fliegt in pick raus)
        _pools[key] = (now, got)
        while len(_pools) > 40:
            _pools.pop(min(_pools, key=lambda k: _pools[k][0]))
        for e, pic in got:
            _known.pop(e["id"], None)
            _known[e["id"]] = pic
        while len(_known) > 4000:
            _known.pop(next(iter(_known)))
    return got


def around(n, spot, home=None):
    """→ bis zu n zufällige Termine nur aus dieser Gegend (Ort selbst eingetragen), Datum in der Ortszeit home. Gibt es dort zu wenige, wächst der Umkreis."""
    try:
        home = ZoneInfo(home) if home else HOME
    except (KeyError, ValueError, OSError):
        home = HOME
    got = [e for e, _ in _pool(spot, home=home)]
    if len(got) < n:
        got += [e for e, _ in _pool(spot, WIDE, home) if all(e["id"] != o["id"] for o in got)][:n - len(got)]
    return random.sample(got, min(n, len(got)))


def pick(n=8, spot=None):
    """→ bis zu n zufällige Termine; zu wenige in der Nähe werden mit anderen aufgefüllt."""
    near = [e for e, _ in _pool(spot)] if spot else []
    out = random.sample(near, min(n, len(near)))
    if len(out) < n:
        rest = [e for e, _ in _pool(None) if all(e["id"] != o["id"] for o in out)]
        out += random.sample(rest, min(n - len(out), len(rest)))
    return out


def picture(eid):
    """Bild zu einem Termin, der vorher ausgeliefert wurde → (Typ, Bytes) oder None."""
    with _lock:
        url, hit = _known.get(eid), _pics.get(eid)
    if hit or not url:
        return hit
    try:
        with requests.get(url, timeout=5, stream=True, allow_redirects=False, headers={"User-Agent": "race-billboards"}) as r:
            if r.status_code != 200:
                return None
            b = r.raw.read(1500001, decode_content=True)
    except (requests.RequestException, OSError):
        return None
    kind = "image/webp" if b[:4] == b"RIFF" and b[8:12] == b"WEBP" else "image/jpeg" if b[:3] == b"\xff\xd8\xff" else "image/png" if b[:8] == b"\x89PNG\r\n\x1a\n" else None
    if not kind or len(b) > 1500000:
        return None
    with _lock:
        _pics[eid] = (kind, b)
        while len(_pics) > 120:
            _pics.pop(next(iter(_pics)))
    return kind, b
