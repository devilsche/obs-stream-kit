"""Race: Spielseite, Räume, Tickets, Bestenliste (Flask). Läuft im API- und im Frontend-Dienst; Betrieb: docs/race-net.md.

Seiten
  GET  /race/                    das Spiel für den angemeldeten Streamer (Dashboard, Reiter „Race“), Freischaltung „race-beta“
                                 /race/?follow=1 wechselt von selbst in den eigenen offenen Raum und danach zurück (race/js/follow.js)
  GET  /race/<code>/             offener Raum: Zuschauer („Sign in with Twitch“) und Streamer
  GET  /race/a/<datei>           Dateien des Spiels: race/, assets/textures|sounds, js/car-*, js/rubber-duck*, models/ = data/race/*.glb|webp|avif
  POST /race/a/perf              Bildraten-Meldung angemeldeter Fahrer → data/drive-logs/race-perf.jsonl
Beide Seiten sind race/index.html mit <base href="/race/a/">: alle Räume teilen sich dadurch den Zwischenspeicher des Browsers.
window.__RACE_NET__ sagt der Seite, was sie darf (race/js/lobby.js, records.js, host.js, follow.js).

Anmeldung und Räume
  GET  /race/login?code=…        zu Twitch, zurück auf /race/<code>/ (Rücksprung in webcore/auth.py; Cookie obskit_drive mit path=/race)
  GET  /race/logout?code=…       Zuschauer-Cookie löschen
  GET  /race/<code>/net/ticket   Ticket für den WebSocket-Dienst. Der Streamer (Dashboard-Login oder Twitch-ID) ist Host und fährt alles,
                                 Zuschauer fahren, was ihre Garage hergibt (race_srv/garage.py), sonst das Leihauto der Klasse
  GET  /race/lobby/<kanal>/      feste Adresse je Kanal: Lobby-Seite mit Stand (…/state), wartet auf den nächsten Raum (race/waiting.html)
  GET  /race/net/room            Stand des eigenen Raums;  POST {cmd: open|start|close, cls, laps, track} – nur Streamer mit Freischaltung
  GET  /s/<token>/api/race/gp?role=%role%&q=%rawInput%&id=%userId%&user=%user%&sub=%isSubscribed%&tier=%subscriptionTier%      Chatbefehl !gp über Streamer.bot, Antwort {ok, say, url}
  GET  /s/<token>/api/race/live  Übertragung für OBS (effects/race-live.html): {ok, open}, bei offenem Raum dazu Ticket der Rolle „view“
  GET  /s/<token>/api/race/phase Nur die Phase für Streamer.bot: {ok, phase} = none | lobby | countdown (schon ab dem Laden) | race | done (OBS verkleinert danach das Spiel)

Coins und Garage (race_srv/shop.py)
  GET  /race/<code>/shop         Guthaben und Preise des angemeldeten Zuschauers;  POST {car} kauft

Bestenliste
  GET  /race/records · /race/<code>/records?cls=&car=&track=      nur der eigene Tenant bzw. der des Raums; ?table=month|all = Wertung nach Punkten,
                                 ?solo=1 = Einzelrennen;  POST /race/records {track, car, time, cut} merkt die Runde eines Einzelrennens
"""
import json
import os
import re
import secrets
import time
import urllib.parse

from flask import Blueprint, abort, current_app, g, jsonify, make_response, redirect, request, send_file, session
from markupsafe import escape

from fx import drive_auth, race_shop
from race_srv import auth, chat, garage, gifts, notes, prefs, results, shop, track as trk
from webcore.middleware import require_session

bp_race_net = Blueprint("race_net", __name__)
FEATURE = "race-beta"
_CODE = re.compile(r"^[A-Za-z2-9]{6}$")
_LOBBY = re.compile(r"^[a-z0-9_-]{1,64}$")
_LAST = "race_room"      # Cookie: letzter Raum mit seinem Kanal, damit ein alter Link zur Lobby-Seite findet
_IMG, _SND = (".jpg", ".png", ".webp", ".hdr"), (".mp3", ".ogg", ".json", ".m4a", ".wav", ".webm", ".opus")
_MAP = (("models/", "data/race", (".glb", ".webp", ".avif")), ("assets/textures/", "assets/textures", _IMG), ("assets/sounds/", "assets/sounds", _SND),
        ("js/car-", "js", (".js",)), ("js/rubber-duck", "js", (".js",)))
_OWN = (".js", ".css", ".wasm", ".glb", ".woff2", ".txt", ".md") + _IMG      # aus race/ selbst; index.html nur über die Seiten
_TYPES = {".html": "text/html", ".js": "text/javascript", ".wasm": "application/wasm", ".glb": "model/gltf-binary", ".css": "text/css", ".json": "application/json",
          ".woff2": "font/woff2", ".hdr": "application/octet-stream", ".webp": "image/webp", ".avif": "image/avif", ".md": "text/plain", ".opus": "audio/ogg"}
_STAGE = "stage.html"      # 3D-Teil der OBS-Übertragung, läuft in einem Rahmen (race/js/live.js)
_LAZY = _IMG + (".woff2",)      # hängen an nichts anderem: einen Tag ohne Nachfrage. Alles Übrige fragt nach (304), sonst passt es nach einem Deploy nicht zusammen


def _root():
    return current_app.config.get("_PROJECT_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _base():
    return request.script_root + "/race/"


def _db(fn):
    from fx.endpoints import _with_conn
    return _with_conn(fn)


def garage_of(tid, user_id):
    """Autos eines Zuschauers als IDs aus race/js/specs.js; leer = Leihauto."""
    from fx import race_db
    try:
        return garage.cars_of(_db(lambda conn: race_db.garage(conn, tid, str(user_id))))
    except Exception:
        current_app.logger.exception("race: garage lookup failed")
        return []


def _owner(tid):
    """Twitch-ID des Streamers, dem der Tenant gehört, oder None."""
    try:
        row = _db(lambda conn: conn.execute(
            "SELECT u.twitch_user_id AS tw FROM tenants t JOIN users u ON u.id = t.owner_user_id WHERE t.id = ?", (tid,)).fetchone())
        return str(row["tw"]) if row and row["tw"] else None
    except Exception:
        current_app.logger.exception("race: owner lookup failed")
        return None


def _allowed(tid):
    """Hat der Tenant „race“ und „race-beta“? (Admin-Tenant immer, core/features.py)"""
    from core import features
    try:
        return {"race", FEATURE} <= set(_db(lambda conn: features.effective(conn, tid)))
    except Exception:
        current_app.logger.exception("race: feature lookup failed")
        return False


def _streamer():
    """Angemeldeter, freigegebener Streamer oder None. Bewusst sein eigener Tenant, nicht die Fremdsicht (?asTenant=)."""
    u = getattr(g, "user", None)
    return u if u and u.get("is_approved") and u.get("tenant_id") is not None else None


def _viewer():
    v = drive_auth.read_viewer(request.cookies.get(drive_auth.VIEWER_COOKIE))
    return None if not v or str(v["id"]).startswith("guest-") else v


def _code(code):
    if not _CODE.match(code):
        abort(404)
    return code.upper()


def _url(code):
    return request.host_url.rstrip("/") + _base() + code + "/"


def _channel(tid):
    """Name des Kanals: {"name": Anzeige, "path": Teil der festen Adresse} oder None."""
    try:
        row = _db(lambda conn: conn.execute(
            "SELECT t.slug AS slug, u.display_name AS name FROM tenants t JOIN users u ON u.id = t.owner_user_id WHERE t.id = ?", (tid,)).fetchone())
    except Exception:
        current_app.logger.exception("race: channel lookup failed")
        return None
    if not row:
        return None
    name = row["name"] or row["slug"]
    return {"name": name, "path": name.lower() if _LOBBY.match(name.lower()) else row["slug"]}


def _tenant_of(path):
    """Kanal der festen Adresse → Tenant oder None."""
    try:
        row = _db(lambda conn: conn.execute(
            "SELECT t.id AS id FROM tenants t JOIN users u ON u.id = t.owner_user_id WHERE lower(u.display_name) = ? OR t.slug = ? ORDER BY CASE WHEN lower(u.display_name) = ? THEN 0 ELSE 1 END, t.id LIMIT 1",
            (path, path, path)).fetchone())
        return row["id"] if row else None
    except Exception:
        current_app.logger.exception("race: channel lookup failed")
        return None


def _lobby(tid):
    """Feste Adresse der Lobby-Seite ohne Rechnername, None = Kanal unbekannt."""
    c = _channel(tid)
    return _base() + "lobby/" + c["path"] + "/" if c else None


def _invite(tid):
    """url_of für den Chat und „Share room“: immer die Lobby-Seite, der Raum selbst nur, falls es sie nicht gibt."""
    way = _lobby(tid)
    return (lambda code: request.host_url.rstrip("/") + way) if way else _url


def _sign(tid):
    """Schriftzug am Berg von Coast (race/js/tracks/bigsign.js): Kanalname ohne Zusätze wie _HD."""
    c = _channel(tid)
    if not c:
        return ""
    first = c["name"].split("_")[0]
    return first if len(first) > 2 else c["name"]


def _no_store(resp, status=200):
    resp.headers["Cache-Control"] = "no-store"
    return resp, status


def _json(obj, status=200):
    return _no_store(jsonify(obj), status)


# ---- Seiten ----

def _live():
    """Ausgelieferter Stand: {at: Unixzeit des letzten Deploys, rev} aus dem Git-Protokoll (git pull schreibt es), sonst None."""
    try:
        with open(os.path.join(_root(), ".git", "logs", "HEAD"), "rb") as f:
            f.seek(0, os.SEEK_END)
            f.seek(max(0, f.tell() - 4096))
            last = f.read().decode("utf-8", "replace").strip().rsplit("\n", 1)[-1]
    except OSError:
        return None
    m = re.match(r"[0-9a-f]{40} ([0-9a-f]{40}) .*?> (\d+) [+-]\d{4}", last)
    return {"at": int(m.group(2)), "rev": m.group(1)[:8]} if m else None


def _page(cfg):
    base = _base()
    with open(os.path.join(_root(), "race", "index.html"), encoding="utf-8") as f:
        html = f.read()
    # <base> gilt auch für reine Sprungmarken, die müssen auf dieser Seite bleiben
    html = html.replace('href="#', 'href="%s#' % (request.script_root + request.path))
    html = html.replace("<head>", '<head>\n  <base href="%sa/">' % base, 1)
    js = json.dumps(dict(cfg, credits="CREDITS.md", live=_live())).replace("<", "\\u003c")
    html = html.replace("</head>", "  <script>window.__RACE_NET__ = %s;</script>\n</head>" % js, 1)
    r = make_response(html)
    r.headers["Content-Type"] = "text/html; charset=utf-8"
    r.headers["Referrer-Policy"] = "same-origin"
    return _no_store(r)


_SHUT = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>%(title)s</title>
<style>
  @font-face { font-family: "DM Sans"; src: url("%(base)sa/assets/dm-sans.woff2") format("woff2"); font-weight: 100 1000; font-display: swap; }
  html { color-scheme: dark; } body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #101216; color: #f3f3f5; font: 18px/1.5 "DM Sans", system-ui, sans-serif; }
  main { max-width: 520px; margin: 24px; padding: 28px 32px; background: #171820; border-top: 4px solid #f2b705; } h1 { margin: 0 0 10px; font-size: 30px; line-height: 1.15; }
  p { margin: 0 0 20px; } a { display: inline-block; padding: 12px 20px; border-radius: 4px; background: #f2b705; color: #17131b; font-weight: 700; text-decoration: none; } a:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
</style></head><body><main><h1>%(title)s</h1><p>%(text)s</p><a href="">Try again</a></main></body></html>"""


def _shut(title, text, status):
    return _no_store(make_response(_SHUT % {"title": title, "text": text, "base": _base()}), status)


@bp_race_net.route("/race/")
@require_session
def solo():
    u = _streamer()
    if not u or not _allowed(u["tenant_id"]):
        abort(403)
    b = _base()
    cfg = {"mode": "solo", "host": b + "net/room", "records": b + "records", "lobby": _lobby(u["tenant_id"]), "sign": _sign(u["tenant_id"])}
    if u.get("is_admin"):
        cfg["notes"] = b + "net/notes"
    return _page(cfg)


@bp_race_net.route("/race/net/notes", methods=["GET", "POST"])
def car_notes():
    """Notizen aus dem Viewer (race/js/viewer.js). Nur Admin: die Ablage gilt für alle Tenants."""
    u = _streamer()
    if not u or not u.get("is_admin"):
        return _json({"ok": False, "error": "Admins only."}, 403)
    if request.method == "GET":
        return _json({"ok": True, "notes": notes.load(_root())})
    b = request.get_json(silent=True) if request.is_json else None      # nur JSON: siehe control()
    d = notes.save(_root(), b.get("car"), b.get("text")) if isinstance(b, dict) else None
    return _json({"ok": True, "notes": d}) if d is not None else _json({"ok": False, "error": "Invalid note."}, 400)


@bp_race_net.route("/race/<code>/")
def room(code):
    code = _code(code)
    info = auth.call("room", code=code)
    if not info.get("ok"):
        if "follow" in request.args and _streamer():      # Fenster fürs Streamen (race/js/follow.js): wartet im Menü auf den nächsten Raum
            return _no_store(redirect(_base() + "?follow=1"), 302)
        if info.get("error") != "room not found":
            return _shut("The race server is offline", "Please try again in a minute.", 503)
        last = (request.cookies.get(_LAST) or "").split(".", 1)
        way = _base() + "lobby/" + last[1] + "/" if len(last) == 2 and last[0] == code and _LOBBY.match(last[1]) else _lobby(_streamer()["tenant_id"]) if _streamer() else None
        if way:      # der Link von gestern: zur Lobby-Seite des Kanals, dort wartet man auf den nächsten Raum
            return _no_store(redirect(way), 302)
        return _shut("This room is closed", "Ask in the chat for a new link.", 404)
    u, v, b = _streamer(), _viewer(), _base() + code + "/"
    mine = bool(u) and u["tenant_id"] == info["tenant"]
    cfg = {"mode": "room", "code": code, "url": _invite(info["tenant"])(code), "lobby": _lobby(info["tenant"]), "sign": _sign(info["tenant"]), "ticket": b + "net/ticket", "records": b + "records", "login": _base() + "login?code=" + code}
    if mine:
        cfg["host"] = _base() + "net/room"
    elif v:
        if not u:
            cfg["ads"] = _base() + "a/net/ads?near=1"
        cfg.update(user=v.get("display") or v.get("login"), logout=_base() + "logout?code=" + code)
    r, status = _page(cfg)
    if cfg["lobby"]:
        r.set_cookie(_LAST, code + "." + cfg["lobby"].rstrip("/").rsplit("/", 1)[1], max_age=30 * 86400, path="/race", httponly=True, samesite="Lax", secure=request.is_secure)
    return r, status


@bp_race_net.route("/race/lobby/<name>/")
def lobby(name):
    """Feste Adresse je Kanal: zeigt, ob ein Raum offen ist, und wartet sonst auf den nächsten (race/js/waiting.js)."""
    tid = _tenant_of(name.lower()) if _LOBBY.match(name.lower()) else None
    if tid is None or not _allowed(tid):
        abort(404)
    u, v, b, c = _streamer(), _viewer(), _base(), _channel(tid)
    mine, way = bool(u) and u["tenant_id"] == tid, "lobby/" + c["path"]
    cfg = {"name": c["name"], "state": b + way + "/state", "login": b + "login?lobby=" + c["path"]}
    if mine:
        cfg.update(host=b + "net/room", solo=b)
    elif v:
        cfg.update(user=v.get("display") or v.get("login"), logout=b + "logout?lobby=" + c["path"])
    with open(os.path.join(_root(), "race", "waiting.html"), encoding="utf-8") as f:
        html = f.read()
    html = html.replace("{base}", b + "a/").replace("{name}", str(escape(c["name"]))).replace("{cfg}", json.dumps(cfg).replace("<", "\\u003c"))
    r = make_response(html)
    r.headers["Content-Type"] = "text/html; charset=utf-8"
    r.headers["Referrer-Policy"] = "same-origin"
    return _no_store(r)


@bp_race_net.route("/race/lobby/<name>/state")
def lobby_state(name):
    """Stand des Raums für die Lobby-Seite. Wer mitfährt, erfährt nur, wer angemeldet ist."""
    tid = _tenant_of(name.lower()) if _LOBBY.match(name.lower()) else None
    if tid is None or not _allowed(tid):
        return _json({"ok": False}, 404)
    now = auth.call("status", tenant=tid)
    r = now.get("room") if now.get("ok") else None
    if not r:
        return _json({"ok": True, "open": False} if now.get("error") == "no room open" else {"ok": False, "offline": True})
    s, data = r["settings"], trk.load()
    out = {"ok": True, "open": r["phase"] != "done" or bool(s.get("held")), "phase": r["phase"], "url": _base() + r["code"] + "/", "track": s.get("track"), "trackName": chat.TRACKS.get(s.get("track"), ""), "random": bool(s.get("random")),
           "cls": chat.NAMES.get(s["cls"], s["cls"]), "laps": s["laps"], "players": r.get("players", 0), "watching": r.get("watching", 0), "max": s.get("max")}
    if _viewer() or _streamer():
        out["drivers"] = [{"name": d["name"], "car": (data.cars.get(d["car"]) or {}).get("name", "")} for d in r.get("drivers", [])]
    return _json(out)


def _spot(b):
    """{at: [Breite, Länge]} → auf 0,1 Grad gerundet oder None"""
    at = b.get("at") if isinstance(b, dict) else None
    if not isinstance(at, list) or len(at) != 2 or any(isinstance(x, bool) or not isinstance(x, (int, float)) for x in at) or not (abs(at[0]) <= 90 and abs(at[1]) <= 180):
        return None
    return round(at[0], 1), round(at[1], 1)


@bp_race_net.route("/race/a/net/places", methods=["POST"])
def find_places():
    """Ortssuche für die Einstellung „Events near“: {q, home} → {list}. POST, damit die Eingabe nicht im Zugriffsprotokoll steht; gemerkt wird sie nur im Browser."""
    from race_srv import places
    b = request.get_json(silent=True) if request.is_json else None
    if not isinstance(b, dict) or not isinstance(b.get("q"), str):
        return _json({"ok": False, "error": "Invalid search."}, 400)
    return _json({"ok": True, "list": places.find(_root(), b["q"], str(b.get("home") or "").upper()[:2])})


@bp_race_net.route("/race/a/net/ads", methods=["GET", "POST"])
def ads():
    """Termine für die Reklametafeln. POST {at} = nur aus der Gegend, die der Fahrer selbst eingetragen hat (angemeldet, auch der Streamer).
    Geschätzt aus der IP (?near=1) nur für angemeldete Zuschauer: beim Streamer und in der OBS-Übertragung wäre sonst ungefragt sein Wohnort im Bild."""
    from race_srv import billboards, geo, places
    if request.method == "POST":
        at = _spot(request.get_json(silent=True) if request.is_json else None)
        if not at or not (_viewer() or _streamer()):
            return _json({"ok": False, "list": []}, 403 if at else 400)
        return _json({"ok": True, "near": False, "list": billboards.around(8, at, places.zone(_root(), *at))})
    near = request.args.get("near") == "1" and _viewer() and not _streamer()
    spot = geo.place(_root(), request.remote_addr) if near else None
    return _json({"ok": True, "near": bool(spot), "list": billboards.pick(8, spot)})      # near: Seite muss DB-IP nennen (Lizenz)


@bp_race_net.route("/race/a/net/ads/<eid>")
def ad_picture(eid):
    from race_srv import billboards
    p = billboards.picture(eid)
    if not p:
        abort(404)
    r = make_response(p[1])
    r.headers.update({"Content-Type": p[0], "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff"})
    return r


@bp_race_net.route("/race/a/<path:name>")
def files(name):
    """Eine Datei des Spiels. Freigegeben ist nur, was in _MAP/_OWN steht; in data/race liegen auch Schlüssel und Protokolle."""
    if "\0" in name:
        abort(404)
    if name == "net/ticket":      # Anfrage der Lobby auf der Einzelspieler-Seite: hier gibt es keinen Raum
        return _json({"ok": False})
    folder, rel, ext = "race", name, _OWN
    for pre, d, e in _MAP:
        if name.startswith(pre):
            folder, rel, ext = d, (name[len(pre):] if pre.endswith("/") else name[3:]), e
            break
    top = os.path.realpath(os.path.join(_root(), folder))
    full = os.path.realpath(os.path.join(top, rel))
    kind = os.path.splitext(full)[1].lower()
    if not full.startswith(top + os.sep) or (kind not in ext and name != _STAGE) or "/." in "/" + rel or not os.path.isfile(full):
        abort(404)
    r = send_file(full, mimetype=_TYPES.get(kind), conditional=True)
    r.headers["Cache-Control"] = "public, max-age=86400" if kind in _LAZY else "no-cache"
    r.headers["X-Content-Type-Options"] = "nosniff"
    return r


@bp_race_net.route("/race/a/perf", methods=["POST"])
def perf():
    from fx import drive_log
    if (request.content_length or 0) > 8192 or not (_streamer() or _viewer()):
        return _no_store(make_response(""), 204)
    ev = drive_log.clean_events([request.get_json(silent=True, force=True)])
    if ev:
        drive_log.write(_root(), "race-perf", {"d": ev})
    return _no_store(make_response(""), 204)


# ---- Anmeldung ----

@bp_race_net.route("/race/login")
def login():
    cfg, way = current_app.config, request.args.get("lobby")
    if way is not None and not _LOBBY.match(way):
        abort(404)
    code = "lobby/" + way if way else _code(request.args.get("code") or "")
    if not cfg.get("TWITCH_CLIENT_ID"):
        abort(503, description="Twitch sign-in is not configured")
    state = secrets.token_urlsafe(32)
    session["oauth_state"] = state
    session["oauth_drive"] = {"net": code}
    q = {"client_id": cfg["TWITCH_CLIENT_ID"], "redirect_uri": cfg["TWITCH_REDIRECT_URI"], "response_type": "code", "scope": "", "state": state}
    return redirect(cfg["TWITCH_AUTH_URL"] + "?" + urllib.parse.urlencode(q), code=302)


@bp_race_net.route("/race/logout")
def logout():
    way = request.args.get("lobby")
    if way is not None and not _LOBBY.match(way):
        abort(404)
    r = make_response(redirect(_base() + ("lobby/" + way if way else _code(request.args.get("code") or "")) + "/", code=302))
    r.delete_cookie(drive_auth.VIEWER_COOKIE, path="/race")
    return r


@bp_race_net.route("/race/<code>/net/ticket")
def ticket(code):
    code = _code(code)
    info = auth.call("room", code=code)
    if not info.get("ok"):
        return _json({"ok": False, "gone": info.get("error") == "room not found", "error": "This room is not open."}, 404)
    tid, u, v = info["tenant"], _streamer(), _viewer()
    if u and u["tenant_id"] == tid:
        who, host = {"id": u.get("twitch_user_id") or "host-%d" % tid, "display": u.get("display_name") or "Host"}, True
    elif v:
        who, host = v, _owner(tid) == str(v["id"])
    else:
        return _json({"ok": False, "signin": True, "error": "Sign in with Twitch first."}, 401)
    t = auth.make_ticket(tid, code, who, "host" if host else "viewer", None if host else garage_of(tid, who["id"]))
    return _json({"ok": True, "shop": None if host else _base() + code + "/shop", "ticket": t, "code": code, "ws": request.script_root + "/race-ws/" + code, "room": info["room"],
                  "user": {"id": str(who["id"]), "name": who.get("display") or who.get("login")}})


# ---- Räume steuern ----

def _enter(out):
    """Neben dem Link zum Weitergeben (url) die Adresse des Raums selbst."""
    return {**out, "enter": _base() + out["code"] + "/"} if out.get("code") else out


@bp_race_net.route("/race/net/room", methods=["GET", "POST"])
def control():
    u = _streamer()
    if not u:
        return _json({"ok": False, "say": "Sign in to the dashboard first."}, 401)
    tid = u["tenant_id"]
    if not _allowed(tid):
        return _json({"ok": False, "say": "This feature is not enabled for your account."}, 403)
    if request.method == "GET":
        return _json({**_enter(chat.run("link", tid, _invite(tid))), "rules": prefs.load(tid)})
    b = request.get_json(silent=True) if request.is_json else None      # nur JSON: ein fremdes Formular kann keinen Raum öffnen
    if not isinstance(b, dict) or b.get("cmd") not in ("open", "start", "close", "rules"):
        return _json({"ok": False, "say": "Unknown command."}, 400)
    if b["cmd"] == "rules":
        rule = prefs.save(tid, **{k: b[k] for k in ("open", "laps") if k in b})
        return _json({"ok": True, "say": chat.allowed(rule), "rules": rule}) if rule else _json({"ok": False, "say": "Unknown setting."}, 400)
    o = {}
    if b["cmd"] == "open":
        if b.get("cls") is not None:
            if b["cls"] not in chat.NAMES:
                return _json({"ok": False, "say": "Unknown class."}, 400)
            o["cls"] = b["cls"]
        if b.get("laps") is not None:
            if type(b["laps"]) is not int or not 1 <= b["laps"] <= 20:
                return _json({"ok": False, "say": "Laps: 1 to 20."}, 400)
            o["laps"] = b["laps"]
        if b.get("track") is not None:
            if not isinstance(b["track"], str) or b["track"] not in chat.TRACKS:
                return _json({"ok": False, "say": "Unknown track. Tracks: " + ", ".join(chat.TRACKS)}, 400)
            o["track"] = b["track"]
        if b.get("weather") is not None:
            if b["weather"] not in (*chat.SKIES, "random"):
                return _json({"ok": False, "say": "Weather: " + ", ".join(chat.SKIES) + " or random."}, 400)
            o["weather"] = b["weather"]
        if chat.clash(o):
            return _json({"ok": False, "say": chat.clash(o)}, 400)
    out = _enter(chat.run(b["cmd"], tid, _invite(tid), **o))
    return _json(out, 503 if out.get("offline") else 200)


@bp_race_net.route("/s/<token>/api/race/gp")
def gp(token):
    """Chatbefehl !gp. Antwortet immer mit 200 und say, damit Streamer.bot die Antwort auch bei Fehlern in den Chat schreibt."""
    if g.tenant_id is None:
        abort(404)
    if not _allowed(g.tenant_id):
        abort(403)
    cmd, o, err = chat.parse(request.args.get("q"))
    if err:
        return _json({"ok": False, "say": err})
    if not chat.may(cmd, request.args.get("role")):
        return _json({"ok": False, "say": "Only the streamer and mods can do that. !gp join takes a seat, !gp link shows the room."})
    tid, a = g.tenant_id, request.args
    who = chat.user(a.get("id"), a.get("user"))
    if cmd in ("join", "leave"):
        sub = race_shop.tier(a["sub"], a.get("tier")) if a.get("sub") else None
        return _json(chat.seat(cmd, tid, _invite(tid), who, lambda uid: garage_of(tid, uid), bool(who) and _owner(tid) == who["id"], o.get("q"), trk.load(), sub))
    if cmd in chat.RULES:
        return _json(chat.rules(cmd, tid, **o))
    if cmd in chat.PURSE:
        now = auth.call("status", tenant=tid) if cmd == "cars" and not o.get("q") else {}
        cls = now["room"]["settings"]["cls"] if now.get("ok") else None
        try:
            out = _db(lambda conn: chat.purse(cmd, conn, tid, trk.load(), who, o.get("q"), chat.user(a.get("target"), a.get("targetName")), cls))
        except Exception:
            current_app.logger.exception("race: %s failed", cmd)
            return _json({"ok": False, "say": "Coins and rankings are not available right now."})
        if out.get("garage") is not None:
            auth.call("garage", timeout=1.0, tenant=tid, id=who["id"], garage=",".join(out.pop("garage")))
        return _json(out)
    out = chat.run(cmd, tid, _invite(tid), host=chat.may("start", a.get("role")), boss=chat.owner(a.get("role")) or bool(who) and _owner(tid) == who["id"], rule=prefs.load(tid), **o)      # Streamer.bot meldet den Streamer als Mod (role=3): seine Twitch-ID zählt
    if cmd == "link" and not out["ok"] and not out.get("offline") and _lobby(tid):
        out.update(say=out["say"] + " – or wait here, you get in by yourself: " + _invite(tid)(""), url=_invite(tid)(""))
    return _json(out)


@bp_race_net.route("/s/<token>/api/race/gift")
def gift(token):
    """Hilfe für einen Fahrer aus Bits, Kanalpunkten oder Subs (race_srv/gifts.py). Streamer.bot schreibt say in den Chat, falls es etwas enthält,
    und gibt bei refund die Kanalpunkte zurück."""
    if g.tenant_id is None:
        abort(404)
    if not _allowed(g.tenant_id):
        abort(403)
    return _json(gifts.take(g.tenant_id, request.args))


@bp_race_net.route("/s/<token>/api/race/live")
def live(token):
    """Fragt die OBS-Quelle alle paar Sekunden: ist ein Raum offen? Wenn ja, gibt es ein Ticket zum Zusehen."""
    if g.tenant_id is None:
        abort(404)
    if not _allowed(g.tenant_id):
        abort(403)
    now = auth.call("status", tenant=g.tenant_id)
    r = now.get("room") if now.get("ok") else None
    if not r:
        return _json({"ok": True, "open": False})
    t = auth.make_ticket(g.tenant_id, r["code"], {"id": "view"}, "view", [])
    return _json({"ok": True, "open": True, "code": r["code"], "url": _url(r["code"]), "ticket": t, "ws": request.script_root + "/race-ws/" + r["code"], "sign": _sign(g.tenant_id)})


@bp_race_net.route("/s/<token>/api/race/perf", methods=["POST"])
def live_perf(token):
    """Bildrate der Übertragung in OBS, am Ende jedes Rennens; gleiche Datei wie bei den Fahrern (perf)."""
    if g.tenant_id is None:
        abort(404)
    if not _allowed(g.tenant_id):
        abort(403)
    from fx import drive_log
    if (request.content_length or 0) <= 2048:
        ev = drive_log.clean_events([request.get_json(silent=True, force=True)])
        if ev:
            drive_log.write(_root(), "race-perf", {"d": ev})
    return _no_store(make_response(""), 204)


# Takt für die Aktion in Streamer.bot, die das Spiel verkleinert. Sie fragt bei „lobby“ alle 2,5 s, bei „load“ jede Sekunde nach und holt das Spiel
# 27 s nach „done“ oder sofort bei „lobby“ zurück. Die Quelle zeigt nach dem Ziel 32,5 s lang Auslauf, Siegerehrung und Ergebnis (race/js/live.js):
# so lange bleibt das Spiel klein, auch wenn der Raum längst wieder in der Lobby oder zu ist.
RUN_OUT, HOLD, BACK = 6, 31, 10       # Sekunden: länger „race“ · dann „done“ · dann „lobby“, damit es sicher zurückkommt
_pace = {}                            # Kanal → Zeit des Ziels, None = Rennen läuft


def _paced(tid, p, now):
    if p in ("load", "countdown", "race"):
        _pace[tid] = None
        return "countdown" if p == "load" else p      # schon beim Laden verkleinern: das Spiel soll an seinem Platz sein, bevor das Rennbild kommt
    if _pace.get(tid, 0) is None:
        _pace[tid] = now if p == "done" else now - RUN_OUT - HOLD      # ohne Ziel abgebrochen: gleich zurück
    age = now - _pace.setdefault(tid, now - RUN_OUT - HOLD)
    if age < RUN_OUT:
        return "race"
    if age < RUN_OUT + HOLD:
        return "done"
    if p == "none":
        _pace.pop(tid, None)
        return p
    return "load" if p == "lobby" and age > RUN_OUT + HOLD + BACK else p


@bp_race_net.route("/s/<token>/api/race/phase")
def phase(token):
    """Fragt Streamer.bot im Sekundentakt, solange ein Raum offen ist; ohne Ticket und Teilnehmer."""
    if g.tenant_id is None:
        abort(404)
    if not _allowed(g.tenant_id):
        abort(403)
    now = auth.call("status", tenant=g.tenant_id)
    if not now.get("ok") and now.get("error") != "no room open":
        return _json({"ok": False, "phase": ""})      # Dienst gerade nicht da: nicht mit „kein Raum“ verwechseln
    return _json({"ok": True, "phase": _paced(g.tenant_id, now["room"]["phase"] if now.get("ok") else "none", time.time())})


# ---- Bestenliste ----

@bp_race_net.route("/race/<code>/shop", methods=["GET", "POST"])
def room_shop(code):
    """Guthaben, Preise und Kauf für angemeldete Zuschauer. Der Streamer fährt alles und braucht das nicht."""
    info, v = auth.call("room", code=_code(code)), _viewer()
    if not info.get("ok"):
        return _json({"ok": False, "error": "This room is not open."}, 404)
    if not v:
        return _json({"ok": False, "error": "Sign in with Twitch first."}, 401)
    tid, uid, data, status, car = info["tenant"], str(v["id"]), trk.load(), None, None
    if request.method == "POST":
        b = request.get_json(silent=True) if request.is_json else None      # nur JSON: ein fremdes Formular kann nichts kaufen
        car = b.get("car") if isinstance(b, dict) else None
        if not isinstance(car, str) or car not in data.cars:
            return _json({"ok": False, "error": "Unknown vehicle."}, 400)
    try:
        if car:
            status = _db(lambda conn: shop.buy(conn, data, tid, uid, car))[0]
        out = _db(lambda conn: shop.view(conn, data, tid, uid))
    except Exception:
        current_app.logger.exception("race: shop failed")
        return _json({"ok": False, "error": "The garage is not available right now."}, 503)
    if status == "ok":
        auth.call("garage", timeout=1.0, tenant=tid, id=uid, garage=",".join(c["id"] for c in out["cars"] if c["owned"]))
    return _json(dict(out, ok=status in (None, "ok"), status=status))


def _table(tid, user_id, scope):
    if scope not in ("month", "all"):
        return _json({"ok": False, "error": "Unknown table."}, 400)
    try:
        l = _db(lambda conn: results.ranks(conn, tid, scope, 0))
    except Exception:
        current_app.logger.exception("race: ranking failed")
        return _json({"ok": False, "error": "The ranking is not available right now."}, 503)
    rows = [{"rank": r["rank"], "name": r["display"], "points": r["points"], "races": r["races"], "wins": r["wins"], "podiums": r["podiums"], "mine": bool(user_id) and r["user_id"] == str(user_id)} for r in l]
    return _json({"ok": True, "table": scope, "list": rows[:20], "mine": next((r for r in rows if r["mine"]), None)})


def _records(tid, user_id):
    if request.args.get("table"):
        return _table(tid, user_id, request.args["table"])
    data = trk.load()
    cls, car, track = (request.args.get(k) or None for k in ("cls", "car", "track"))
    track = track or next(iter(data.tracks))
    if track not in data.tracks or (cls and cls not in data.classes()) or (car and car not in data.cars):
        return _json({"ok": False, "error": "Unknown class, vehicle or track."}, 400)
    try:
        b = _db(lambda conn: results.board(conn, tid, track, cls, car, user_id, request.args.get("solo") == "1"))
    except Exception:
        current_app.logger.exception("race: records failed")
        return _json({"ok": False, "error": "The lap records are not available right now."}, 503)

    def row(r):
        return r and {"name": r["display"], "car": r["car"], "car_name": (data.cars.get(r["car"]) or {}).get("name") or r["car"], "time": r["best_s"],
                      "at": r["at"], "mine": bool(user_id) and r["user_id"] == str(user_id)}
    return _json({"ok": True, "track": track, "cls": cls, "car": car, "drivers": [row(r) for r in b["drivers"]], "cars": [row(r) for r in b["cars"]], "mine": row(b["mine"])})


def _solo(u):
    """Runde aus einem Einzelrennen: der Browser meldet sie, geprüft wird nur, ob sie möglich ist."""
    b, data = request.get_json(silent=True) if request.is_json else None, trk.load()
    track, car, t = (b.get("track"), b.get("car"), b.get("time")) if isinstance(b, dict) else (None, None, None)
    if not isinstance(track, str) or not isinstance(car, str) or track not in data.tracks or car not in data.cars or type(t) not in (int, float) \
            or not data.min_lap(car, track) <= t < 1800:
        return _json({"ok": False, "error": "This lap cannot be saved."}, 400)
    t, cls, uid = round(t, 3), data.cars[car]["cls"], str(u.get("twitch_user_id") or "")
    if not data.fits(track, cls) or not uid:
        return _json({"ok": False, "error": "This lap cannot be saved."}, 400)
    try:
        if b.get("cut"):      # neben der Strecke: nicht speichern, aber sagen, wenn es sonst gereicht hätte
            return _json({"ok": True, "cut": bool(results.beats(_db(lambda conn: results.tops(conn, u["tenant_id"], track, cls, True)), t))})
        return _json({"ok": True, **_db(lambda conn: results.solo(conn, u["tenant_id"], uid, u.get("display_name"), track, cls, car, t))})
    except Exception:
        current_app.logger.exception("race: saving a solo lap failed")
        return _json({"ok": False, "error": "The lap could not be saved."}, 503)


@bp_race_net.route("/race/records", methods=["GET", "POST"])
def own_records():
    u = _streamer()
    if not u:
        return _json({"ok": False, "error": "Sign in to the dashboard first."}, 401)
    if not _allowed(u["tenant_id"]):
        return _json({"ok": False, "error": "This feature is not enabled for your account."}, 403)
    return _solo(u) if request.method == "POST" else _records(u["tenant_id"], u.get("twitch_user_id"))


@bp_race_net.route("/race/<code>/records")
def room_records(code):
    info = auth.call("room", code=_code(code))
    if not info.get("ok"):
        return _json({"ok": False, "error": "This room is not open."}, 404)
    u, v = _streamer(), _viewer()
    return _records(info["tenant"], u.get("twitch_user_id") if u and u["tenant_id"] == info["tenant"] else v["id"] if v else None)
