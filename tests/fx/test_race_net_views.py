"""Race: Dateien, Anmeldung und Tickets (app/views_race_net.py), Dienst durch eine Attrappe ersetzt. Mit Datenbank: tests/app/test_race_gp.py."""
import json
import os
import re
import shutil
import subprocess

import pytest
from flask import Flask, session

from app import views_race_net as v
from fx import drive_auth
from race_srv import auth
from webcore import auth as web_auth

ROOM = {"code": "ABCDEF", "phase": "lobby", "settings": {"cls": "bus", "laps": 3}}


def app_with(monkeypatch):
    app = Flask(__name__)
    app.secret_key = "x"
    app.config.update(TWITCH_CLIENT_ID="cid", TWITCH_REDIRECT_URI="https://e/cb", TWITCH_AUTH_URL="https://t/auth", TESTING=True)
    app.register_blueprint(v.bp_race_net)
    monkeypatch.setattr(auth, "_secret", lambda: "s")
    monkeypatch.setattr(drive_auth, "_secret", lambda: "s")
    monkeypatch.setattr(auth, "call", lambda cmd, **k: {"ok": True, "tenant": 7, "room": ROOM} if k["code"] == "ABCDEF" else {"ok": False, "error": "room not found"})
    monkeypatch.setattr(v, "_owner", lambda tid: "42")
    monkeypatch.setattr(v, "garage_of", lambda tid, uid: ["t1"] if (tid, uid) == (7, "6") else [])
    return app


@pytest.fixture
def client(monkeypatch):
    return app_with(monkeypatch).test_client()


def sign_in(client, uid):
    client.set_cookie(drive_auth.VIEWER_COOKIE, drive_auth.make_viewer({"id": uid, "login": "u" + uid}))


def config(r):
    return json.loads(re.search(r"window\.__RACE_NET__ = (.*?);</script>", r.get_data(as_text=True)).group(1))


def test_ticket_needs_sign_in_and_only_the_owner_hosts(client):
    r = client.get("/race/abcdef/net/ticket")
    assert r.status_code == 401 and r.json["signin"] and "ticket" not in r.json
    sign_in(client, "guest-1")
    assert client.get("/race/abcdef/net/ticket").status_code == 401
    sign_in(client, "5")
    r = client.get("/race/abcdef/net/ticket?role=host&host=1")
    t = auth.read_ticket(r.json["ticket"])
    assert t["role"] == "viewer" and t["garage"] == [] and t["code"] == "ABCDEF" and t["tid"] == 7 and r.headers["Cache-Control"] == "no-store"
    sign_in(client, "6")
    assert auth.read_ticket(client.get("/race/abcdef/net/ticket").json["ticket"])["garage"] == ["t1"]
    sign_in(client, "42")
    t = auth.read_ticket(client.get("/race/abcdef/net/ticket").json["ticket"])
    assert t["role"] == "host" and t["garage"] is None
    assert client.get("/race/ZZZZZZ/net/ticket").status_code == 404


def test_room_page(client, monkeypatch):
    r = client.get("/race/abcdef/")
    page, cfg = r.get_data(as_text=True), config(r)
    assert page.index('<base href="/race/a/">') < page.index("race.css") < page.index("importmap")
    assert 'href="/race/ABCDEF/#menu"' in page.replace("/race/abcdef/", "/race/ABCDEF/")      # Sprungmarke bleibt auf der Seite
    assert cfg["login"] == "/race/login?code=ABCDEF" and cfg["ticket"] == "/race/ABCDEF/net/ticket" and "host" not in cfg and "user" not in cfg
    assert r.headers["Cache-Control"] == "no-store"
    assert client.get("/race/abcdef").status_code == 308
    r = client.get("/race/ZZZZZZ/")
    assert r.status_code == 404 and "This room is closed" in r.get_data(as_text=True)
    assert client.get("/race/x/").status_code == 404
    monkeypatch.setattr(auth, "call", lambda cmd, **k: {"ok": False, "error": "race service offline"})
    assert client.get("/race/abcdef/").status_code == 503


def test_page_says_when_it_went_live(client, tmp_path, monkeypatch):
    from app import views_race_net as v
    log = tmp_path / ".git" / "logs"
    log.mkdir(parents=True)
    monkeypatch.setattr(v, "_root", lambda: str(tmp_path))
    assert v._live() is None
    (log / "HEAD").write_text("%s %s a b <x@y> 100 +0100\tclone\n%s %s root <r@s> 1798768302 +0000\tpull --ff-only: Fast-forward\n" % ("0" * 40, "a" * 40, "a" * 40, "9a00d594" + "b" * 32))
    assert v._live() == {"at": 1798768302, "rev": "9a00d594"}


def test_names_cannot_break_out_of_the_script(client):
    client.set_cookie(drive_auth.VIEWER_COOKIE, drive_auth.make_viewer({"id": "5", "login": "x", "display_name": "</script><script>alert(1)//"}))
    r = client.get("/race/abcdef/")
    assert "<script>alert" not in r.get_data(as_text=True) and config(r)["user"].startswith("</script>")


def test_page_works_below_a_prefix(client):
    r = client.get("/race/abcdef/", environ_overrides={"SCRIPT_NAME": "/kit"})
    assert b'<base href="/kit/race/a/">' in r.data and b'href="/kit/race/abcdef/#menu"' in r.data and config(r)["ticket"].startswith("/kit/race/")


def test_files_types_and_cache(client):
    for name, mime in (("js/net.js", "text/javascript"), ("vendor/jolt-physics.wasm.wasm", "application/wasm"), ("race.css", "text/css"), ("js/audio-worklet.js", "text/javascript"),
                       ("js/car-race-sound.js", "text/javascript"), ("assets/dm-sans.woff2", "font/woff2"), ("CREDITS.md", "text/plain")):
        r = client.get("/race/a/" + name)
        assert r.status_code == 200 and r.mimetype == mime, name
    r = client.get("/race/a/js/net.js")
    assert r.headers["Cache-Control"] == "no-cache"
    assert client.get("/race/a/js/net.js", headers={"If-None-Match": r.headers["ETag"]}).status_code == 304
    assert client.get("/race/a/assets/sky.jpg").headers["Cache-Control"] == "public, max-age=86400"


def test_models_range_and_head(client, tmp_path):
    client.application.config["_PROJECT_ROOT"] = str(tmp_path)
    d = tmp_path / "data" / "race"
    d.mkdir(parents=True)
    for n in ("m3.glb", "dev-key.pem", "dev-cert.pem", "perf.jsonl", ".x.glb"):
        (d / n).write_bytes(b"0123456789")
    r = client.head("/race/a/models/m3.glb")
    assert r.status_code == 200 and r.content_length == 10 and not r.data and r.mimetype == "model/gltf-binary"
    r = client.get("/race/a/models/m3.glb", headers={"Range": "bytes=2-4"})
    assert r.status_code == 206 and r.data == b"234" and r.headers["Content-Range"] == "bytes 2-4/10"
    for bad in ("dev-key.pem", "dev-cert.pem", "perf.jsonl", ".x.glb", "../race/dev-key.pem", ""):
        assert client.get("/race/a/models/" + bad).status_code == 404, bad


def test_files_stay_inside_their_folders(client):
    for bad in ("../race_ws.py", "js/../../race_ws.py", "models/../../.secrets", "assets/sounds/../../.secrets", "js/car-../../race_ws.py", "nope.js",
                "net.json", "cars.json", "index.html", "%2e%2e/race_ws.py", "etc/passwd", "js/a%00b.js", "models/%00.glb"):
        assert client.get("/race/a/" + bad).status_code == 404, bad
    assert client.get("/race/a/net/ticket").json == {"ok": False}


def test_login_and_logout(client):
    r = client.get("/race/login?code=abcdef")
    assert r.status_code == 302 and r.headers["Location"].startswith("https://t/auth?")
    with client.session_transaction() as s:
        assert s["oauth_drive"] == {"net": "ABCDEF"} and s["oauth_state"]
    assert client.get("/race/login?code=//evil").status_code == 404
    r = client.get("/race/logout?code=abcdef")
    assert r.headers["Location"].endswith("/race/ABCDEF/") and "Path=/race" in r.headers["Set-Cookie"]


def test_return_from_twitch(client):
    info = {"id": "5", "login": "u5", "display_name": "U5"}
    with client.application.test_request_context():
        r = web_auth._finish_drive_signin({"net": "ABCDEF"}, info)
        assert r.headers["Location"] == "/race/ABCDEF/" and r.headers["Set-Cookie"].endswith("Path=/race; SameSite=Lax")
        assert web_auth._finish_drive_signin({"net": "lobby/some_one"}, info).headers["Location"] == "/race/lobby/some_one/" and web_auth._finish_drive_signin({"net": "lobby/../x"}, info).headers["Location"] == "/"
        assert web_auth._finish_drive_signin({"net": "//evil"}, info).headers["Location"] == "/"
        assert not session


def test_perf_needs_a_known_driver(client, tmp_path):
    client.application.config["_PROJECT_ROOT"] = str(tmp_path)
    log = tmp_path / "data" / "drive-logs" / "race-perf.jsonl"
    assert client.post("/race/a/perf", data='{"kind":"race"}').status_code == 204 and not log.exists()
    sign_in(client, "5")
    client.post("/race/a/perf", data='{"kind":"race"}')
    client.post("/race/a/perf", data="x" * 9000)
    assert log.read_text().count("\n") == 1


def test_viewer_notes_are_for_admins_only(client, monkeypatch, tmp_path):
    monkeypatch.setattr(v, "_root", lambda: str(tmp_path))
    put = lambda **b: client.post("/race/net/notes", json=b)
    monkeypatch.setattr(v, "_streamer", lambda: {"tenant_id": 2, "is_admin": False})
    assert client.get("/race/net/notes").status_code == 403 and put(car="t3", text="x").status_code == 403
    monkeypatch.setattr(v, "_streamer", lambda: {"tenant_id": 7, "is_admin": True})
    assert client.get("/race/net/notes").json == {"ok": True, "notes": {}}
    assert put(car="t3", text=" Räder schief ").json["notes"]["t3"]["text"] == "Räder schief"
    assert client.get("/race/net/notes").json["notes"].keys() == {"t3"}
    for bad in ({"car": "../x", "text": "a"}, {"car": "t3", "text": 5}, {"car": "t3", "text": "x" * 1001}, {}):
        assert put(**bad).status_code == 400
    assert client.post("/race/net/notes", data="car=t3&text=a").status_code == 400
    assert put(car="t3", text="").json["notes"] == {}


def test_follow_window_waits_in_the_menu_when_the_room_is_gone(client, monkeypatch):
    assert client.get("/race/ZZZZZZ/?follow=1").status_code == 404      # Zuschauer
    monkeypatch.setattr(v, "_streamer", lambda: {"tenant_id": 7})
    r = client.get("/race/ZZZZZZ/?follow=1")
    assert r.status_code == 302 and r.headers["Location"] == "/race/?follow=1"
    assert client.get("/race/ZZZZZZ/").status_code == 404
    assert client.get("/race/abcdef/?follow=1").status_code == 200


@pytest.mark.skipif(not shutil.which("node"), reason="node fehlt")
def test_follow_only_leaves_for_another_room():
    js = """globalThis.location = { search: "" }; globalThis.matchMedia = () => ({ matches: false });
    const { plan } = await import(process.argv[1]), room = { settings: { track: "ridge" } }, open = { ok: true, status: 200, code: "A", room };
    console.log(JSON.stringify([plan(null, open), plan("A", open), plan("B", open), plan("A", { ok: false, status: 200 }), plan(null, { ok: false, status: 200 }), plan("A", { offline: true }), plan("A", { ok: false, offline: true, status: 200 }), plan(null, { ok: false, status: 401 })]));"""
    p = subprocess.run(["node", "--input-type=module", "-e", js, "file://" + os.path.join(os.path.dirname(os.path.abspath(v.__file__)), "..", "race", "js", "follow.js")], capture_output=True, text=True, timeout=30)
    assert p.returncode == 0, p.stderr
    go, same, other, closed, none, off, off2, login = json.loads(p.stdout)
    assert go == other == {"to": "A", "track": "ridge"} and same is None and closed == {"to": ""} and none is None
    assert "to" not in off and "to" not in off2 and "Sign in" in login["say"]
