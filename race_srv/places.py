"""Ortssuche für die Reklametafeln: Postleitzahl oder Ort weltweit → Lage, aus einer lokalen Datei ohne Anfrage nach außen.
Datei: data/geo/places.db, gebaut von scripts/fetch_geo.sh aus GeoNames (https://www.geonames.org, CC BY 4.0). Fehlt sie, findet die Suche nichts.
    find(root, "60311" | "SW1A 1AA" | "CH-8001" | "Zürich", home="DE") → [{name, cc, code, lat, lng}], wahrscheinlichste zuerst (home = eigenes Land)
    zone(root, lat, lng) → Zeitzone des nächsten Ortes
Bau:  python3 -m race_srv.places <allCountries.zip> <cities1000.zip> <ziel.db>"""
import io
import math
import os
import re
import sqlite3
import sys
import unicodedata
import zipfile
from contextlib import closing

FILE = os.path.join("data", "geo", "places.db")
CAR = {"D": "DE", "A": "AT", "F": "FR", "I": "IT", "B": "BE", "L": "LU", "E": "ES", "P": "PT", "S": "SE", "N": "NO", "H": "HU", "UK": "GB"}      # Autokennzeichen vor der Postleitzahl
# Länder, für die die Liste nur den vorderen Teil kennt: (Muster des ganzen Codes, Teil davon)
_PART = ((re.compile(r"^([A-Z]{1,2}\d[A-Z\d]?)\d[A-Z]{2}$"), "GB"), (re.compile(r"^([A-Z]\d[A-Z])\d[A-Z]\d$"), "CA"), (re.compile(r"^(\d{4})[A-Z]{2}$"), "NL"), (re.compile(r"^([A-Z]\d[\dW])[A-Z\d]{4}$"), "IE"), (re.compile(r"^([A-Z]{3})\d{4}$"), "MT"))


def fold(t):
    t = unicodedata.normalize("NFKD", str(t).casefold().replace("ß", "ss"))
    return " ".join(re.sub(r"[^\w]+", " ", "".join(c for c in t if not unicodedata.combining(c))).split())


def code(t):
    return re.sub(r"[^A-Z0-9]", "", str(t).upper())


def _db(root):
    path = os.path.join(root, FILE)
    return sqlite3.connect("file:%s?mode=ro&immutable=1" % path, uri=True, timeout=2) if os.path.exists(path) else None


def _codes(db, text, home):
    cc, m = "", re.match(r"^\s*([A-Za-z]{1,2})\s*-\s*(?=\d)|^\s*([A-Za-z]{2})\s+(?=\d)|^\s*([DAFILBE])\s+(?=\d)", text)
    if m:
        cc, text = (m[1] or m[2] or m[3]).upper(), text[m.end():]
        cc = CAR.get(cc, cc)
    words = [w for w in re.split(r"[\s,]+", text) if w]
    name, key = fold(" ".join(w for w in words if w.isalpha() and len(w) > 2)), code("".join(w for w in words if not (w.isalpha() and len(w) > 2)))
    if not 2 <= len(key) <= 10:
        return []
    get = "SELECT name, cc, code, lat, lng FROM zip WHERE "
    rows = db.execute(get + "code = ?", (key,)).fetchall()
    for rx, land in _PART:
        hit = rx.match(key)
        if hit:
            rows += db.execute(get + "code = ? AND cc = ?", (hit[1], land)).fetchall()
    if not rows and len(key) > 2:      # nur der Anfang getippt („1000“ Lissabon), sonst zu genau („10001-1234“ New York)
        rows = db.execute(get + "code >= ? AND code < ? GROUP BY cc LIMIT 20", (key, key + "~")).fetchall()
        if not rows and len(key) == 9 and key.isdigit():
            rows = db.execute(get + "code = ? AND cc = 'US'", (key[:5],)).fetchall()
    rows = [r for r in rows if not cc or r[1] == cc]
    rows = [r for r in rows if name in fold(r[0])] or rows if name else rows
    big = lambda r: db.execute("SELECT max(pop) FROM city WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ? AND cc = ?", (r[3] - .1, r[3] + .1, r[4] - .1, r[4] + .1, r[1])).fetchone()[0] or 0
    return [(*r, 0 if r[1] == home else 1, -big(r)) for r in rows]      # eigenes Land zuerst, dann die größere Stadt


def _names(db, text, home):
    text, _, land = text.partition(",")
    key, land = fold(text), land.strip().upper()
    if len(key) < 2:
        return []
    get = "SELECT c.name, c.cc, '', c.lat, c.lng, c.pop FROM name n JOIN city c ON c.id = n.id WHERE n.key %s ORDER BY c.pop DESC LIMIT 40"
    rows = db.execute(get % "= ?", (key,)).fetchall() or (db.execute(get % ">= ? AND n.key < ?", (key, key + "\U0010ffff")).fetchall() if len(key) > 2 else [])
    rows = [r for r in rows if r[1] == land] or rows if len(land) == 2 else rows
    return [(*r[:5], 0, -r[5] * (10 if r[1] == home else 1)) for r in rows]      # große Städte zuerst, eigenes Land zählt mehr


def find(root, text, home="", n=12):
    text, db = str(text or "").strip()[:80], _db(root)
    if not db or not text:
        return []
    with closing(db):
        rows = (_codes if any(c.isdigit() for c in text) else _names)(db, text, home)
    out, seen = [], set()
    for name, cc, zc, lat, lng, *_ in sorted(rows, key=lambda r: r[5:]):
        if (fold(name), cc, zc, round(lat), round(lng)) not in seen:
            seen.add((fold(name), cc, zc, round(lat), round(lng)))
            out.append({"name": name, "cc": cc, "code": zc, "lat": round(lat, 1), "lng": round(lng, 1)})
    return out[:n]


def zone(root, lat, lng):
    db = _db(root)
    if not db:
        return None
    with closing(db):
        for d in (0.3, 1.5, 6):
            rows = db.execute("SELECT lat, lng, tz FROM city WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?", (lat - d, lat + d, lng - d, lng + d)).fetchall()
            if rows:
                k = math.cos(math.radians(lat))
                return min(rows, key=lambda r: (r[0] - lat) ** 2 + ((r[1] - lng) * k) ** 2)[2]
    return None


def _lines(path):
    with zipfile.ZipFile(path) as z:
        name = next(n for n in z.namelist() if n.endswith(".txt") and "readme" not in n.lower())
        with z.open(name) as f:
            for line in io.TextIOWrapper(f, "utf-8"):
                yield line.rstrip("\n").split("\t")


def build(zips, cities, target):
    if os.path.exists(target):
        os.remove(target)
    with closing(sqlite3.connect(target)) as db:
        db.executescript("PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF; CREATE TABLE zip(code TEXT, cc TEXT, name TEXT, lat REAL, lng REAL, PRIMARY KEY(code, cc)) WITHOUT ROWID;"
                         "CREATE TABLE city(id INTEGER PRIMARY KEY, name TEXT, cc TEXT, lat REAL, lng REAL, pop INTEGER, tz TEXT); CREATE TABLE name(key TEXT, id INTEGER, PRIMARY KEY(key, id)) WITHOUT ROWID;")
        # je Code der Ort mit dem kürzesten Namen („Paris“ statt „Paris 01“)
        db.executemany("INSERT INTO zip VALUES(?,?,?,?,?) ON CONFLICT DO UPDATE SET name = excluded.name, lat = excluded.lat, lng = excluded.lng WHERE length(excluded.name) < length(name)",
                       ((code(r[1]), r[0], r[2].split(" (")[0], float(r[9]), float(r[10])) for r in _lines(zips) if len(r) > 10 and r[9] and r[10] and code(r[1])))
        for r in _lines(cities):
            db.execute("INSERT INTO city VALUES(?,?,?,?,?,?,?)", (int(r[0]), r[1], r[8], float(r[4]), float(r[5]), int(r[14] or 0), r[17]))
            db.executemany("INSERT OR IGNORE INTO name VALUES(?,?)", ((k, int(r[0])) for k in {fold(x) for x in [r[1], r[2], *r[3].split(",")]} if k))
        db.executescript("CREATE INDEX city_lat ON city(lat, lng);")
        db.commit()
        count = [db.execute("SELECT count(*) FROM " + t).fetchone()[0] for t in ("zip", "city")]
    if count[0] < 500000 or count[1] < 50000:
        raise SystemExit("Ortsliste unvollständig: %s" % count)
    print("%d Postleitzahlen, %d Orte" % tuple(count))


if __name__ == "__main__":
    build(*sys.argv[1:4])
