"""Race: Chatbefehl „!gp …“ lesen und Räume steuern. Dashboard (POST /race/net/room) und Chat nutzen dieselbe Funktion run()."""
from race_srv import auth, room as rm

NAMES = {"classic": "Classics", "muscle": "Muscle", "sport": "Sports", "super": "Supercars", "bus": "Bus race", "truck": "Trucks"}      # wie CLASSES in race/js/garage.js
_WORDS = {"classic": "classic classics oldtimer old", "muscle": "muscle", "sport": "sport sports", "super": "super supercar supercars hypercar",
          "bus": "bus buses busses bulli bullis vw van vans", "truck": "truck trucks lkw lorry"}
CLASS_OF = {w: c for c, ws in _WORDS.items() for w in ws.split()}
HOST_ROLE = 3          # Streamer.bot %role%: 1 Zuschauer, 2 VIP, 3 Mod, 4 Kanal
HELP = "Use !gp open <class> [laps], !gp start, !gp close or !gp link. Classes: " + ", ".join(NAMES)
BUSY = ("load", "countdown", "race")


def parse(text):
    """„open bus 3“ → (cmd, {cls, laps}, Fehler)."""
    w = (text or "").lower().replace("%rawinput%", "").split()       # Streamer.bot lässt den Platzhalter ohne Zusatz stehen
    cmd, o = (w[0] if w else "link"), {}
    if cmd not in ("open", "start", "close", "link"):
        return None, {}, HELP
    for x in w[1:] if cmd == "open" else []:
        if x in CLASS_OF:
            o["cls"] = CLASS_OF[x]
        elif x.isdecimal():
            if len(x) > 4 or not rm.LAPS_MIN <= int(x) <= rm.LAPS_MAX:
                return None, {}, "Laps: %d to %d." % (rm.LAPS_MIN, rm.LAPS_MAX)
            o["laps"] = int(x)
        else:
            return None, {}, "Unknown class. Classes: " + ", ".join(NAMES)
    return cmd, o, None


def may(cmd, role):
    """Darf diese Rolle den Befehl? Ohne Angabe (eigener Aufruf der Token-Adresse) ja, mit unlesbarer Angabe nein."""
    if cmd == "link" or role is None:
        return True
    role = role.strip()
    return role.isdecimal() and len(role) < 4 and int(role) >= HOST_ROLE


def run(cmd, tenant, url_of, **o):
    """open | start | close | link für einen Tenant. url_of(code) → Adresse. → dict mit ok, say, bei offenem Raum code, url, room."""
    now = auth.call("status", tenant=tenant)
    room = now.get("room") if now.get("ok") else None
    if not room and now.get("error") != "no room open":
        return {"ok": False, "offline": True, "say": "The race server is offline."}

    def out(ok, say, r):
        return {"ok": ok, "say": say, "code": r["code"], "url": url_of(r["code"]), "room": r}

    def invite(r):
        s = r["settings"]
        return "%s, %d %s. Drive with us: %s" % (NAMES.get(s["cls"], s["cls"]), s["laps"], "lap" if s["laps"] == 1 else "laps", url_of(r["code"]))
    if cmd == "open":
        if room and room["phase"] in BUSY:
            return out(False, "A race is running. Wait for the finish or use !gp close.", room)
        # Ein offener Raum bekommt nur neue Einstellungen: der Link im Chat bleibt gültig
        r = auth.call("set" if room else "open", tenant=tenant, **o)
        return out(True, invite(r["room"]), r["room"]) if r.get("ok") else {"ok": False, "say": "The room could not be opened."}
    if not room:
        return {"ok": False, "say": "No race room is open."}
    if cmd == "link":
        return out(True, invite(room), room)
    if cmd == "close":
        r = auth.call("close", tenant=tenant)
        return {"ok": bool(r.get("ok")), "say": "The race room is closed." if r.get("ok") else "The room could not be closed."}
    r = auth.call("start", tenant=tenant)
    why = r.get("msg") or r.get("error") or ""
    say = "Drivers, take your seats. The race starts in a few seconds." if r.get("ok") else \
        {"nobody on the grid": "Nobody is on the grid yet.", "race already running": "The race is already running."}.get(why, "The race could not be started.")
    return out(bool(r.get("ok")), say, r.get("room") or room)
