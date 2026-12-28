"""Race in der Webanwendung mit Postgres: Migration, Freischaltung, Räume, Chatbefehl, Garage und Bestenliste aus zwei Tenants."""
import os

import pytest

import api_app
import app as front
from core import features
from core.db_compat import SqliteCompatConn
from fx import drive_auth, race_db
from race_srv import auth, results
from tests.fx.test_race_gp import check_results, race, row
from webcore import sessions

SQL = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "core", "schema_race_gp.sql")


@pytest.fixture
def two(pg_conn_test_setup, monkeypatch):
    """Tenant A (Admin) und B (normaler Streamer) und ein Dienst, der sich Räume je Tenant merkt."""
    conn, a, tok_a, sid_a = pg_conn_test_setup
    with conn.cursor() as cur:
        cur.execute("INSERT INTO users (display_name, is_admin, is_approved, twitch_user_id) VALUES ('B', FALSE, TRUE, '777') RETURNING id")
        ub = cur.fetchone()["id"]
        cur.execute("INSERT INTO tenants (owner_user_id, slug, display_name) VALUES (%s, 'b', 'B') RETURNING id", (ub,))
        b = cur.fetchone()["id"]
        cur.execute("INSERT INTO widget_tokens (token, tenant_id, label) VALUES (%s, %s, 'x')", ("tok_" + "b" * 32, b))
        cur.execute(race_db.SCHEMA_PG)
        for _ in range(2):      # die Migration darf zweimal laufen
            with open(SQL, encoding="utf-8") as f:
                cur.execute(f.read())
    conn.commit()
    sid_b, rooms = sessions.create(conn, user_id=ub), {}

    def call(cmd, **k):
        if cmd == "room":
            r = next(((t, r) for t, r in rooms.items() if r["code"] == k["code"]), None)
            return {"ok": True, "tenant": r[0], "room": r[1]} if r else {"ok": False, "error": "room not found"}
        t = k["tenant"]
        if cmd == "open":
            rooms[t] = {"code": "AAAAAA" if t == a else "BBBBBB", "phase": "lobby", "settings": {"cls": k.get("cls", "classic"), "laps": k.get("laps", 3)}}
        if t not in rooms:
            return {"ok": False, "error": "no room open"}
        if cmd == "close":
            rooms.pop(t)
            return {"ok": True}
        return {"ok": True, "room": rooms[t]}
    monkeypatch.setattr(auth, "call", call)

    def client(make=api_app.create_app, sid=None):
        app = make(testing=True)
        app.config["_PG_CONN_FACTORY"] = lambda: conn
        c = app.test_client()
        if sid:
            c.set_cookie("obskit_sid", sid, domain="localhost")
        return c
    return {"conn": conn, "a": a, "b": b, "sid_a": sid_a, "sid_b": sid_b, "tok_a": tok_a, "tok_b": "tok_" + "b" * 32, "client": client, "rooms": rooms}


def test_migration_and_results_on_postgres(two):
    conn = SqliteCompatConn(two["conn"])
    check_results(conn, two["a"], two["b"])
    # nach einem Doppelten ist die Verbindung weiter benutzbar, mit dem Tenant verschwinden seine Ergebnisse
    conn.execute("DELETE FROM tenants WHERE id = ?", (two["b"],))
    assert conn.execute("SELECT count(*) AS n FROM race_gp_result WHERE tenant_id = ?", (two["b"],)).fetchone()["n"] == 0


def test_page_needs_login_and_both_features(two):
    for make in (api_app.create_app, front.create_app):
        assert two["client"](make).get("/race/").headers["Location"] == "/app/login"
        assert two["client"](make, two["sid_a"]).get("/race/").status_code == 200
        for feats, want in ((["race"], 403), (["race-beta"], 403), (["race", "race-beta"], 200), ([], 403)):
            features.set_enabled(two["conn"], two["b"], feats)
            c = two["client"](make, two["sid_b"])
            assert c.get("/race/").status_code == want and c.get("/race/net/room").status_code == want and c.get("/race/records").status_code == want


def test_dashboard_card_only_with_the_feature(two):
    features.set_enabled(two["conn"], two["b"], ["race"])
    c = two["client"](front.create_app, two["sid_b"])
    assert "/app/tools/race\"" not in c.get("/app/tools").get_data(as_text=True) and c.get("/app/tools/race").status_code == 403
    features._cache.clear()
    features.set_enabled(two["conn"], two["b"], ["race", "race-beta"])
    assert "/app/tools/race\"" in c.get("/app/tools").get_data(as_text=True)
    assert c.get("/app/tools/race").headers["Location"] == "/race/"


def test_rooms_stay_with_their_tenant(two):
    features.set_enabled(two["conn"], two["b"], ["race", "race-beta"])
    a, b = two["client"](sid=two["sid_a"]), two["client"](sid=two["sid_b"])
    r = a.post("/race/net/room", json={"cmd": "open", "cls": "bus", "laps": 5}).json
    assert r["ok"] and r["url"] == "http://localhost/race/AAAAAA/" and two["rooms"][two["a"]]["settings"] == {"cls": "bus", "laps": 5}
    assert not b.get("/race/net/room").json["ok"]                                  # B sieht A's Raum nicht als eigenen
    assert not b.post("/race/net/room", json={"cmd": "close"}).json["ok"] and two["a"] in two["rooms"]
    a.get("/race/net/room?asTenant=%d" % two["b"])
    a.post("/race/net/room?asTenant=%d" % two["b"], json={"cmd": "open"})
    assert two["b"] not in two["rooms"]                                            # Fremdsicht öffnet nichts bei anderen
    # Host nur im eigenen Raum; im fremden ist B ohne Twitch-Anmeldung niemand
    assert auth.read_ticket(a.get("/race/AAAAAA/net/ticket").json["ticket"])["role"] == "host"
    assert b.get("/race/AAAAAA/net/ticket").status_code == 401
    assert '"host"' in a.get("/race/AAAAAA/").get_data(as_text=True) and '"host"' not in b.get("/race/AAAAAA/").get_data(as_text=True)
    assert a.post("/race/net/room", data="cmd=close").status_code == 400
    for bad in ({"cmd": "open", "cls": "plane"}, {"cmd": "open", "laps": 99}, {"cmd": "open", "laps": True}, {"cmd": "status"}):
        assert a.post("/race/net/room", json=bad).status_code == 400
    assert a.post("/race/net/room", json={"cmd": "close"}).json["ok"] and not two["rooms"]


def test_chat_command(two):
    c = two["client"]()
    path = "/s/%s/api/race/gp"
    assert c.get(path % two["tok_b"], query_string={"q": "open bus"}).status_code == 403      # ohne Freischaltung stumm
    features.set_enabled(two["conn"], two["b"], ["race", "race-beta"])
    r = c.get(path % two["tok_b"], query_string={"q": "open bus 2", "role": "4"}).json
    assert r["say"] == "Bus race, 2 laps. Drive with us: http://localhost/race/BBBBBB/"
    assert not c.get(path % two["tok_b"], query_string={"q": "close", "role": "1"}).json["ok"] and two["b"] in two["rooms"]
    assert c.get(path % two["tok_b"], query_string={"q": "link", "role": "1"}).json["ok"]
    assert c.get(path % two["tok_a"], query_string={"q": "link"}).json["say"] == "No race room is open."
    assert c.get(path % "tok_nix", query_string={"q": "link"}).status_code == 404


def test_viewer_garage_and_records_follow_the_room(two):
    conn = SqliteCompatConn(two["conn"])
    race_db.grant(conn, two["a"], "5", "2010-bmw-m3-e92")
    race_db.grant(conn, two["b"], "5", "ural-4320-soviet-army-truck")
    results.save(conn, two["a"], race("r1", row("5", best=90.0)))
    results.save(conn, two["b"], race("r1", row("6", best=80.0)))
    for t in ("a", "b"):
        auth.call("open", tenant=two[t])
    c = two["client"]()
    c.set_cookie(drive_auth.VIEWER_COOKIE, drive_auth.make_viewer({"id": "5", "login": "five"}), path="/race")
    for code, cars in (("AAAAAA", ["e92"]), ("BBBBBB", ["ural"])):
        t = auth.read_ticket(c.get("/race/%s/net/ticket" % code).json["ticket"])
        assert t["garage"] == cars and t["role"] == "viewer"
    r = c.get("/race/AAAAAA/records?cls=bus").json
    assert [(x["name"], x["time"], x["mine"]) for x in r["drivers"]] == [("N5", 90.0, True)] and r["mine"]["car_name"].startswith("VW T1") and "user_id" not in str(r)
    r = c.get("/race/BBBBBB/records").json
    assert [x["name"] for x in r["drivers"]] == ["N6"] and r["mine"] is None
    assert c.get("/race/AAAAAA/records?cls=plane").status_code == 400
    # der Streamer eines fremden Tenants ist über seine Twitch-ID im eigenen Raum Host
    c.set_cookie(drive_auth.VIEWER_COOKIE, drive_auth.make_viewer({"id": "777", "login": "b"}), path="/race")
    assert [auth.read_ticket(c.get("/race/%s/net/ticket" % x).json["ticket"])["role"] for x in ("AAAAAA", "BBBBBB")] == ["viewer", "host"]
