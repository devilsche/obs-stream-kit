"""Race: Zuschauer-Cookie aus „Sign in with Twitch“.

Cookie `obskit_drive`: signiert (Flask-SECRET_KEY, itsdangerous) {id, login, display} – getrennt vom Streamer-Login
(keine Session in der DB, kein Tenant). Gesetzt in webcore/auth.py, gelesen in app/views_race_net.py. Name und Salz stammen
vom früheren Car Drive und bleiben, damit angemeldete Zuschauer angemeldet bleiben. Tickets des WS-Dienstes: race_srv/auth.py.
"""
import os

from itsdangerous import BadSignature, URLSafeTimedSerializer

VIEWER_SALT = "car-drive-viewer"
VIEWER_AGE = 30 * 86400
VIEWER_COOKIE = "obskit_drive"


def _secret():
    from webcore.config import Config
    return Config.SECRET_KEY


def _ser(salt, secret=None):
    return URLSafeTimedSerializer(secret or _secret(), salt=salt)


def make_viewer(info, secret=None):
    return _ser(VIEWER_SALT, secret).dumps({"id": str(info["id"]), "login": info.get("login") or "",
                                            "display": info.get("display_name") or info.get("login") or ""})


def read_viewer(cookie, secret=None):
    if not cookie:
        return None
    try:
        data = _ser(VIEWER_SALT, secret).loads(cookie, max_age=VIEWER_AGE)
    except (BadSignature, TypeError, ValueError):
        return None
    return data if isinstance(data, dict) and data.get("id") else None
