"""Race Mehrspieler: Ergebnisse speichern und Bestenlisten lesen (Tabelle race_gp_result, core/schema_race_gp.sql).

record(tenant, results) ruft der Dienst nach jedem Rennen (RaceServer(record=…), in einem Thread). Je Rennen und Person
entsteht genau eine Zeile; KI-Autos und Testfahrer stehen nicht drin. Als Bestzeit zählt eine Runde nur, wenn das Rennen
gewertet wurde und die KI keinen Meter geholfen hat.

SQL im sqlite-Stil ('?'), auf Postgres über core.db_compat.SqliteCompatConn. Jede Abfrage filtert nach tenant_id.
"""
import datetime
import logging
import time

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
            n += conn.execute(
                "INSERT INTO race_gp_result (tenant_id, race_id, at, user_id, display, track, cls, car, laps, field, place, status, helped, time_s, best_s) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (tenant_id, race_id, user_id) DO NOTHING",
                (tenant, res["race_id"], at, uid, (r.get("name") or "")[:40], res["track"], res["cls"], r["car"], res["laps"], len(res["list"]),
                 r["place"] if fin else None, r["status"], 1 if r["helped"] else 0, r["time"] if fin else None,
                 r["best"] if fin and not r["helped"] else None)).rowcount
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


def _best(conn, tenant, track, part, cls=None, car=None, user=None, limit=20):
    """Beste Runde je part (user_id | car), schnellste zuerst; gleiche Zeit: wer sie zuerst fuhr."""
    where, args = "tenant_id = ? AND track = ? AND best_s IS NOT NULL", [tenant, track]
    for col, v in (("cls", cls), ("car", car), ("user_id", user)):
        if v:
            where, args = where + " AND %s = ?" % col, args + [v]
    return [dict(r) for r in conn.execute(
        "SELECT user_id, display, car, best_s, at FROM (SELECT user_id, display, car, best_s, at, id, "
        "ROW_NUMBER() OVER (PARTITION BY " + part + " ORDER BY best_s, at, id) AS n FROM race_gp_result WHERE " + where + ") AS t "
        "WHERE n = 1 ORDER BY best_s, at, id LIMIT ?", args + [limit]).fetchall()]


def board(conn, tenant, track, cls=None, car=None, user=None):
    """Bestenliste einer Klasse oder eines Autos. → {drivers: beste Runde je Fahrer, cars: beste je Auto, mine: eigene beste}"""
    mine = _best(conn, tenant, track, "user_id", cls, car, str(user), 1) if user else []
    return {"drivers": _best(conn, tenant, track, "user_id", cls, car), "cars": _best(conn, tenant, track, "car", cls, limit=60), "mine": mine[0] if mine else None}
