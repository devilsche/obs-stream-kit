"""Race Mehrspieler: Ergebnisse speichern und Bestenlisten lesen (Tabelle race_gp_result, core/schema_race_gp.sql).

Coins (r["coins"], race_srv/shop.py) werden in derselben Transaktion gutgeschrieben wie die Zeile: ein zweiter Aufruf gibt nichts mehr.
Die Wertung (ranks) rechnet mit den Punkten des alten Rennens (fx/race_db.py points), aber nur aus dieser Tabelle.

record(tenant, results) ruft der Dienst nach jedem Rennen (RaceServer(record=…), in einem Thread). Je Rennen und Person
entsteht genau eine Zeile; KI-Autos und Testfahrer stehen nicht drin. Als Bestzeit zählt eine Runde nur, wenn das Rennen gültig
war (auch nach einem Ausfall), die KI keinen Meter geholfen hat und das Auto nie ganz neben der Strecke war (r["clean"]).

Einzelrennen (solo): eine Zeile je Fahrer, Strecke und Auto mit status = 'solo'. Die Zeit meldet der Browser, sie steht deshalb in
einer eigenen Liste und zählt weder für Rekorde aus Rennen noch für die Wertung.

SQL im sqlite-Stil ('?'), auf Postgres über core.db_compat.SqliteCompatConn. Jede Abfrage filtert nach tenant_id.
"""
import datetime
import logging
import time

from fx import race_db

log = logging.getLogger("race_ws")
SCHEMA = """
CREATE TABLE IF NOT EXISTS race_gp_result (
    id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, race_id TEXT NOT NULL, at TEXT NOT NULL, user_id TEXT NOT NULL,
    display TEXT NOT NULL DEFAULT '', track TEXT NOT NULL, cls TEXT NOT NULL, car TEXT NOT NULL, laps INTEGER NOT NULL, field INTEGER NOT NULL,
    place INTEGER, status TEXT NOT NULL, helped INTEGER NOT NULL DEFAULT 0, time_s REAL, best_s REAL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_race_gp_result ON race_gp_result(tenant_id, race_id, user_id);
"""       # nur für Tests mit sqlite; Postgres: core/schema_race_gp.sql
TRIES, WAIT = 3, 2.0


def save(conn, tenant, res, at=None):
    """Ein Rennen eintragen; ein zweiter Aufruf mit derselben race_id ändert nichts. → Zahl neuer Zeilen."""
    at = at or datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")
    n = 0
    try:
        for r in res["list"]:
            uid = str(r["uid"])
            if not r["human"] or not uid.isdigit():      # echte Twitch-Konten haben Zahlen als ID
                continue
            fin = r["status"] == "finished"
            new = conn.execute(
                "INSERT INTO race_gp_result (tenant_id, race_id, at, user_id, display, track, cls, car, laps, field, place, status, helped, time_s, best_s) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (tenant_id, race_id, user_id) DO NOTHING",
                (tenant, res["race_id"], at, uid, (r.get("name") or "")[:40], res["track"], res["cls"], r["car"], res["laps"], len(res["list"]),
                 r["place"] if fin else None, r["status"], 1 if r["helped"] else 0, r["time"] if fin else None,
                 r.get("clean", r["best"]) if r["status"] in ("finished", "dnf") and not r["helped"] else None)).rowcount
            n += new
            if new == 1 and (r.get("coins") or 0) > 0:
                race_db._credit(conn, tenant, uid, (r.get("name") or "")[:40], int(r["coins"]), at)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    return n


def record(tenant, res, connect=None):
    """Für den Dienst: eigene Verbindung je Rennen, bei einem Ausfall der Datenbank noch zwei Versuche."""
    from core import db
    from core.db_compat import SqliteCompatConn
    for k in range(TRIES):
        try:
            conn = SqliteCompatConn((connect or db.connect)())
            try:
                return save(conn, tenant, res)
            finally:
                conn.close()
        except Exception:
            if k == TRIES - 1:
                raise
            log.warning("race: saving %s failed, trying again", res.get("race_id"))
            time.sleep(WAIT)


def solo(conn, tenant, uid, name, track, cls, car, t, at=None):
    """Beste Runde eines Einzelrennens merken. → {"mine": eigene Bestzeit?, "rec": "track" | "class" | None} gegen die Solo-Liste"""
    at, rec = at or datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), beats(tops(conn, tenant, track, cls, True), t)
    try:
        new = conn.execute(
            "INSERT INTO race_gp_result (tenant_id, race_id, at, user_id, display, track, cls, car, laps, field, place, status, helped, time_s, best_s) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, NULL, 'solo', 0, NULL, ?) ON CONFLICT (tenant_id, race_id, user_id) DO UPDATE "
            "SET best_s = excluded.best_s, at = excluded.at, display = excluded.display, cls = excluded.cls WHERE excluded.best_s < race_gp_result.best_s",
            (tenant, "solo:%s:%s" % (track, car), at, str(uid), (name or "")[:40], track, cls, car, t)).rowcount
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    return {"mine": new == 1, "rec": rec}


def tops(conn, tenant, track, cls, alone=False):
    """Schnellste Runde der Strecke und der Klasse darauf → {"track": s | None, "class": s | None}"""
    one = [_best(conn, tenant, track, "user_id", c, limit=1, alone=alone) for c in (None, cls)]
    return {k: r[0]["best_s"] if r else None for k, r in zip(("track", "class"), one)}


def tops_and_drivers(conn, tenant, track, cls):
    """tops() und dazu drivers = {user_id: [Auto, beste Runde der Klasse]}, auch aus Einzelrennen: danach richten sich die Gegner."""
    best = {}
    for alone in (False, True):
        for r in _best(conn, tenant, track, "user_id", cls, limit=500, alone=alone):
            if r["user_id"] not in best or r["best_s"] < best[r["user_id"]][1]:
                best[r["user_id"]] = [r["car"], r["best_s"]]
    return {**tops(conn, tenant, track, cls), "drivers": best}


def load_tops(tenant, track, cls, connect=None):
    """tops_and_drivers() mit eigener Verbindung, für den Dienst."""
    from core import db
    from core.db_compat import SqliteCompatConn
    conn = SqliteCompatConn((connect or db.connect)())
    try:
        return tops_and_drivers(conn, tenant, track, cls)
    finally:
        conn.close()


def beats(top, t):
    """Schlägt t die Bestzeiten? Streckenrekord geht vor; die erste Runde einer leeren Strecke ist nur Klassenrekord."""
    if top["track"] and t < top["track"]:
        return "track"
    return "class" if not top["class"] or t < top["class"] else None


def _best(conn, tenant, track, part, cls=None, car=None, user=None, limit=20, alone=False):
    """Beste Runde je part (user_id | car), schnellste zuerst; gleiche Zeit: wer sie zuerst fuhr."""
    where, args = "tenant_id = ? AND track = ? AND best_s IS NOT NULL AND status %s 'solo'" % ("=" if alone else "<>"), [tenant, track]
    for col, v in (("cls", cls), ("car", car), ("user_id", user)):
        if v:
            where, args = where + " AND %s = ?" % col, args + [v]
    return [dict(r) for r in conn.execute(
        "SELECT user_id, display, car, best_s, at FROM (SELECT user_id, display, car, best_s, at, id, "
        "ROW_NUMBER() OVER (PARTITION BY " + part + " ORDER BY best_s, at, id) AS n FROM race_gp_result WHERE " + where + ") AS t "
        "WHERE n = 1 ORDER BY best_s, at, id LIMIT ?", args + [limit]).fetchall()]


def board(conn, tenant, track, cls=None, car=None, user=None, alone=False):
    """Bestenliste einer Strecke, Klasse oder eines Autos, alone = nur Einzelrennen. → {drivers: beste Runde je Fahrer, cars: beste je Auto, mine: eigene beste}"""
    mine = _best(conn, tenant, track, "user_id", cls, car, str(user), 1, alone) if user else []
    return {"drivers": _best(conn, tenant, track, "user_id", cls, car, alone=alone), "cars": _best(conn, tenant, track, "car", cls, limit=120, alone=alone), "mine": mine[0] if mine else None}


def ranks(conn, tenant, scope="month", limit=20, now=None):
    """Wertung: Punkte je Fahrer im laufenden Monat (UTC) oder insgesamt. → [{user_id, display, points, races, wins, podiums, best}]"""
    sql, args = "SELECT user_id, display, place, field, at FROM race_gp_result WHERE tenant_id = ? AND status <> 'solo'", [tenant]
    if scope == "month":
        sql, args = sql + " AND at LIKE ?", args + [(now or datetime.datetime.now(datetime.timezone.utc).isoformat())[:7] + "%"]
    rows = [dict(r) for r in conn.execute(sql + " ORDER BY at, id", args).fetchall()]
    out = race_db._rank([dict(r, points=race_db.points(r["place"], r["field"])) for r in rows])
    for k, r in enumerate(out):
        r["rank"] = k + 1
    return out[:limit] if limit else out
