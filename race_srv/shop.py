"""Race: Coins, Preise und Kauf. Guthaben und Garage sind die des alten Rennens (fx_race_wallet, fx_race_garage über fx/race_db.py).

Preis: Hat ein Auto ein Gegenstück im alten Spiel (race_srv/garage.py MAP), gilt dessen Preis und gekauft wird der alte Schlüssel – das Auto
steht dann in beiden Garagen. Alle anderen Autos werden als „gp:<id>“ gespeichert und nach Klasse und Leistung bepreist; ein neues Auto in
race/js/specs.js hat damit ohne weiteres Zutun einen Preis. Nichts davon kann mit Geld bezahlt werden.

Verdienst wie im alten Spiel (fx/race_shop.py coins): Start 10, Ziel 5, Plätze 1–3 zusätzlich 30/20/10, Subs mehr. Nicht gewertete Fahrer und
Rennen, in denen niemand ankommt (Abbruch), geben nichts.
"""
from fx import race_db, race_shop
from race_srv import garage

BASE = {"classic": (400, 220), "muscle": (600, 390), "sport": (900, 420), "tuning": (900, 450), "small": (250, 180), "super": (2000, 950), "gt": (2400, 580), "bus": (250, 180), "truck": (250, 1150), "pubg": (250, 180), "nice": (600, 390)}      # Klasse → (Preis, PS dazu)
OTHER = (900, 400)      # Klasse, die hier noch fehlt
_OLD = {}
for _k, _v in garage.MAP.items():
    _OLD.setdefault(_v, _k)


def key_of(car):
    """Schlüssel, unter dem der Kauf in fx_race_garage steht."""
    return _OLD.get(car, garage.NEW + car)


def price(data, car):
    if car in _OLD:
        return race_shop.price(_OLD[car])
    c = data.cars[car]
    base, hp = BASE.get(c["cls"], OTHER)
    f = min(1.8, max(0.6, (c.get("power") or hp) / hp))
    return int(round(base * f / 10.0)) * 10


def earn(status, place, sub=0, anyone=True):
    """Coins eines Fahrers für ein Rennen. anyone = ist überhaupt jemand gewertet angekommen?"""
    return race_shop.coins(place if status == "finished" else None, sub) if anyone and status in ("finished", "dnf") else 0


def find(data, query, cls=None):
    """Auto nach Namen oder ID. → (ID, []) oder (None, Vorschläge als IDs)"""
    cat = [{"key": k, "name": c["name"].replace(" (race-tuned)", ""), "brand": c["name"].split()[0]} for k, c in data.cars.items() if cls in (None, c["cls"])]
    hit, near = race_shop.find_car(query, cat)
    return (hit["key"], []) if hit else (None, [c["key"] for c in near])


def owned(conn, tenant, uid):
    return garage.cars_of(race_db.garage(conn, tenant, str(uid)))


def view(conn, data, tenant, uid):
    """→ {coins, cars: [{id, name, cls, price, owned, free}]}, je Klasse die freien zuerst, dann nach Preis."""
    have = set(owned(conn, tenant, uid))
    cars = [{"id": k, "name": c["name"], "cls": c["cls"], "price": price(data, k), "owned": k in have, "free": k in data.free(c["cls"])} for k, c in data.cars.items()]
    order = data.classes()
    return {"coins": race_db.coins(conn, tenant, str(uid)), "cars": sorted(cars, key=lambda c: (order.index(c["cls"]), not c["free"], c["price"], c["name"]))}


def buy(conn, data, tenant, uid, car):
    """→ (ok | owned | free | poor, Guthaben, Preis)"""
    uid, cost = str(uid), price(data, car)
    if car in data.free(data.cars[car]["cls"]):
        return "free", race_db.coins(conn, tenant, uid), cost
    if car in owned(conn, tenant, uid):      # auch über ein anderes altes Auto derselben Baureihe
        return "owned", race_db.coins(conn, tenant, uid), cost
    status, left = race_db.buy(conn, tenant, uid, key_of(car), cost)
    return status, left, cost


def people(conn, tenant):
    """Alle, die hier schon Coins haben oder gefahren sind. → {ID: Name}"""
    out = {r["user_id"]: r["display"] for r in conn.execute("SELECT user_id, display FROM race_gp_result WHERE tenant_id = ? ORDER BY at, id", (tenant,)).fetchall()}
    out.update({r["user_id"]: r["display"] for r in conn.execute("SELECT user_id, display FROM fx_race_wallet WHERE tenant_id = ? AND display <> ''", (tenant,)).fetchall()})
    return out
