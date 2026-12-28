"""Race Mehrspieler: Tickets und interne Schnittstelle Flask → Dienst.

Ticket (signiert mit dem Flask-SECRET_KEY, eigenes Salz, 12 h gültig): {tid, code, id, login, display, role host|viewer|view,
garage (Liste der Auto-IDs aus race/js/specs.js | None = alle)}. Flask stellt es aus, der Dienst prüft es; der Browser
sieht nur die signierte Zeichenkette. „view“ ist die Übertragung in OBS (über den Tenant-Token): sieht zu und rechnet höchstens KI-Autos, die ihr der Raum als Reserve zuteilt. Das Zuschauer-Cookie aus „Sign in with Twitch“ (fx/drive_auth.py) gilt hier mit.
Einen Schalter für anonyme Räume gibt es hier bewusst nicht: den Testraum bietet allein scripts/race_dev.py an, mit einem
Schlüssel, der nur in diesem Prozess existiert.
"""
import hashlib
import hmac
import json
import os
import urllib.error
import urllib.parse
import urllib.request

from itsdangerous import BadSignature, URLSafeTimedSerializer

SALT = "race-net-ticket"
TICKET_AGE = 12 * 3600
DEFAULT_URL = "http://127.0.0.1:9012"


def _secret():
    from webcore.config import Config
    return Config.SECRET_KEY


def make_ticket(tid, code, user, role="viewer", garage=None, secret=None):
    return URLSafeTimedSerializer(secret or _secret(), salt=SALT).dumps(
        {"tid": tid, "code": code, "id": str(user["id"]), "login": user.get("login") or "", "display": user.get("display") or user.get("login") or "",
         "role": role if role in ("host", "view") else "viewer", "garage": garage})


def read_ticket(ticket, secret=None, max_age=TICKET_AGE):
    try:
        d = URLSafeTimedSerializer(secret or _secret(), salt=SALT).loads(ticket, max_age=max_age)
    except (BadSignature, TypeError, ValueError):
        return None
    return d if isinstance(d, dict) and d.get("id") and d.get("code") and d.get("tid") is not None else None


def internal_key(secret=None):
    return hmac.new((secret or _secret()).encode(), b"race-net-internal", hashlib.sha256).hexdigest()


def call(cmd, timeout=3.0, **params):
    """Interner Aufruf beim Dienst (open, status, start, close, join, leave, garage, room). → dict; bei Fehler {"ok": False, "error": …}."""
    base = os.environ.get("OBS_KIT_RACE_URL") or DEFAULT_URL
    url = "%s/internal/%s?%s" % (base.rstrip("/"), cmd, urllib.parse.urlencode({k: v for k, v in params.items() if v is not None}))
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"X-Race-Key": internal_key()}), timeout=timeout) as r:
            return json.loads(r.read().decode("utf-8") or "{}")
    except urllib.error.HTTPError as e:
        return {"ok": False, "error": "race service error %d" % e.code}
    except (OSError, ValueError):
        return {"ok": False, "error": "race service offline"}
