"""Race: Chatbefehl „!gp …“ lesen und Räume steuern. Dashboard (POST /race/net/room) und Chat nutzen dieselbe Funktion run().

run()   open, start, again, hold, close, link    seat()  join, leave    purse()  coins, cars, buy, give, top, stats (Coins, Garage, Wertung: Datenbank)
rules() viewers, maxlaps, items (was Zuschauer öffnen dürfen: race_srv/prefs.py)
"""
from fx import race_db, race_shop
from race_srv import auth, gifts, prefs, results, room as rm, shop
from race_srv.track import SKIES

NAMES = {"classic": "Classics", "muscle": "Muscle", "sport": "Sports", "super": "Supercars", "gt": "Race cars", "tuning": "Tuning", "small": "Small tuning", "bus": "Bus race", "truck": "Trucks", "pubg": "PUBG", "nice": "Armed cruisers"}      # wie CLASSES in race/js/garage.js
_WORDS = {"classic": "classic classics oldtimer old", "muscle": "muscle", "sport": "sport sports", "super": "super supercar supercars hypercar",
          "gt": "gt gt3 dtm racecar racecars racing lemans", "tuning": "tuning tuner tuned stance jdm", "small": "small smalltuning mini minis tiny kleinwagen",
          "bus": "bus buses busses bulli bullis vw van vans", "truck": "truck trucks lkw lorry", "pubg": "pubg battlegrounds", "nice": "nice niceday armed cruiser cruisers chevy"}
TRACKS = {"forest": "Forest circuit", "coast": "Coast circuit", "dustline": "Dustline", "ridge": "Ridge pass"}      # wie TRACKS in race/js/track.js
NO_SNOW = ("coast", "dustline")      # am Meer und in der Wüste schneit es nicht
TRACKS.update({k + e: v + n for e, n in (("-rain", ", rain"), ("-fog", ", fog"), ("-dusk", ", sunset"), ("-night", ", night"), ("-snow", ", snow")) for k, v in list(TRACKS.items()) if "-" not in k and not (e == "-snow" and k in NO_SNOW)})      # jede Strecke auch bei anderem Wetter, mit eigenen Rekorden
_SKY = {"rain": "rain rainy wet regen nass", "fog": "fog foggy mist nebel neblig", "dusk": "dusk sunset evening abend abendrot sonnenuntergang", "night": "night dark moon nacht nachts dunkel", "snow": "snow snowy winter ice icy schnee eis", "sun": "sun sunny dry sonne sonnig trocken", "random": "random zufall zufällig"}
SKY_OF = {w: s for s, ws in _SKY.items() for w in ws.split()}
_TRACK_WORDS = {"forest": "forest wood woods wald", "coast": "coast coastal sea seaside beach harbour harbor", "dustline": "dustline desert dust canyon wüste", "ridge": "ridge mountain mountains alps gravel berg berge schotter"}
ONLY = {k: ("pubg",) for k in TRACKS if k.startswith("dustline")}      # Strecken nur für bestimmte Klassen, wie only in race/js/tracks/<id>.js
TRACK_OF = {w: t for t, ws in _TRACK_WORDS.items() for w in ws.split()}
CLASS_OF = {w: c for c, ws in _WORDS.items() for w in ws.split()}
HOST_ROLE, OWNER_ROLE = 3, 4          # Streamer.bot %role%: 1 Zuschauer, 2 VIP, 3 Mod, 4 Kanal
RULES = ("viewers", "maxlaps", "items")
PURSE = ("coins", "cars", "buy", "give", "top", "stats")
ANYONE = ("open", "link", "join", "leave", "coins", "cars", "buy", "top", "stats")      # Befehle für alle; eine offene Lobby umstellen darf mit open nur ein Mod (run)
_SAME = {"garage": "cars", "shop": "cars", "wallet": "coins", "points": "top", "ranking": "top", "me": "stats", "cancel": "leave", "wait": "hold", "restart": "again", "rematch": "again", "repeat": "again"}
GIVE_MAX = 100000
HELP = "Use !gp open <class> [laps] [track] [sunny|sunset|night|foggy|rainy|snow|random], join [car], leave, link, coins, cars, buy <car>, top or stats. Mods: !gp start, hold, close (streamer: again), viewers on/off, maxlaps <n>, items on/off, give <user> <coins>. Classes: " + ", ".join(NAMES) + ". Tracks: " + ", ".join(_TRACK_WORDS)
BUSY = ("load", "countdown", "race")


def parse(text):
    """„open bus 3 coast“ → (cmd, {cls, laps, track}, Fehler). Was bei join, cars, buy, give und top hinter dem Befehl steht, kommt als q."""
    w = (text or "").lower().replace("%rawinput%", "").split()       # Streamer.bot lässt den Platzhalter ohne Zusatz stehen
    cmd, o = (w[0] if w else "link"), {}
    cmd = _SAME.get(cmd, cmd)
    if cmd not in ("start", "again", "hold", "close", "give") + RULES + ANYONE:
        return None, {}, HELP
    if cmd in ("join", "cars", "buy", "give", "top") and len(w) > 1:
        o["q"] = " ".join(w[1:])[:80]
    if cmd == "hold":
        if len(w) > 1 and w[1] not in ("on", "off"):
            return None, {}, "Use !gp hold or !gp hold off."
        o["on"] = len(w) < 2 or w[1] == "on"
    if cmd in ("viewers", "items") and len(w) > 1:
        if w[1] not in ("on", "off"):
            return None, {}, "Use !gp %s on or !gp %s off." % (cmd, cmd)
        o["on"] = w[1] == "on"
    if cmd == "maxlaps" and len(w) > 1:
        if not w[1].isdecimal() or len(w[1]) > 4 or not rm.LAPS_MIN <= int(w[1]) <= rm.LAPS_MAX:
            return None, {}, "Laps: %d to %d." % (rm.LAPS_MIN, rm.LAPS_MAX)
        o["laps"] = int(w[1])
    sky = None
    for x in w[1:] if cmd == "open" else []:
        if x in CLASS_OF:
            o["cls"] = CLASS_OF[x]
        elif x in TRACK_OF:
            o["track"] = TRACK_OF[x]
        elif x in SKY_OF:
            sky = SKY_OF[x]
        elif x in ("circuit", "track"):      # „coast circuit“
            continue
        elif x.isdecimal():
            if len(x) > 4 or not rm.LAPS_MIN <= int(x) <= rm.LAPS_MAX:
                return None, {}, "Laps: %d to %d." % (rm.LAPS_MIN, rm.LAPS_MAX)
            o["laps"] = int(x)
        else:
            return None, {}, "I do not know \"%s\". Classes: %s. Tracks: %s" % (x[:20], ", ".join(NAMES), ", ".join(_TRACK_WORDS))
    if sky == "random":
        o["weather"] = sky
    elif sky:
        o["track"] = o.get("track", "forest") + SKIES[sky]
        if o["track"] not in TRACKS:
            return None, {}, "No snow on %s. Try forest or ridge." % TRACKS[o["track"].rsplit("-", 1)[0]]
    return cmd, o, clash(o)


def clash(o):
    """Klasse und Strecke zusammen verlangt, die nicht zusammen gehen → Meldung, sonst None."""
    only = ONLY.get(o.get("track"))
    if only and o.get("cls") and o["cls"] not in only:
        return "%s is for the %s class only." % (TRACKS[o["track"]], ", ".join(NAMES[c] for c in only))
    return None


def may(cmd, role, least=HOST_ROLE):
    """Darf diese Rolle den Befehl? Ohne Angabe (eigener Aufruf der Token-Adresse) ja, mit unlesbarer Angabe nein."""
    if cmd in ANYONE or role is None:
        return True
    role = role.strip()
    return role.isdecimal() and len(role) < 4 and int(role) >= least


def owner(role):
    """Ist das der Streamer selbst? Eine angehaltene Lobby startet nur er. Ohne Angabe wie bei may()."""
    return may("start", role, OWNER_ROLE)


def no_room(hint=False):
    """Antwort, wenn kein Raum offen ist. hint = dazu sagen, wie man einen öffnet."""
    return {"ok": False, "say": "No race room is open." + (" Open one with !gp open pubg 3 dustline" if hint else "")}


def user(uid, name):
    """Wer schreibt? → {id, name} oder None (Streamer.bot hat %userId% nicht ersetzt)."""
    uid, name = (uid or "").strip(), "".join(c for c in name or "" if c.isprintable()).strip().lstrip("@")[:40]
    if not (uid.isascii() and uid.isdigit() and len(uid) <= 20):
        return None
    return {"id": uid, "name": name if name and "%" not in name else "Driver " + uid[-4:]}


def _miss(data, q, near):
    return "I do not know the car \"%s\"." % q[:30] + (" Did you mean %s?" % " or ".join(data.cars[k]["name"] for k in near[:3]) if near else " !gp cars shows them.")


def seat(cmd, tenant, url_of, who, garage=None, host=False, q=None, data=None, sub=None):
    """!gp join [Auto] | leave. who = user(…), garage(id) → Autos der Person, sub = Sub-Stufe für die Coins. Antwort wie run()."""
    if not who:
        return {"ok": False, "say": "Joining by chat is not set up here. Use !gp link."}
    p = {"tenant": tenant, "id": who["id"]}
    if cmd == "join":
        p.update(name=who["name"], garage="*" if host else ",".join(garage(who["id"]) if garage else ()), role="host" if host else None, sub=sub)
        if q and data:
            want, near = shop.find(data, q)
            if not want:
                return {"ok": False, "say": who["name"] + ", " + _miss(data, q, near)}
            p["car"] = want
    r = auth.call(cmd, **p)
    if r.get("error"):
        return no_room(cmd == "join") if r["error"] == "no room open" else {"ok": False, "offline": True, "say": "The race server is offline."}
    if r.get("what") == "over":          # Rennen vorbei, der Raum schließt gerade
        if r["room"].get("settings", {}).get("held"):
            return {"ok": False, "say": "The race just finished. The lobby opens again in a few seconds."}
        return no_room(cmd == "join")
    url, what, n = url_of(r["room"]["code"]), r.get("what"), who["name"]
    want = p.get("car")
    if want and what in ("joined", "changed", "already") and r.get("id") != want and not r.get("online"):      # Platz ja, Wunschauto nein: sagen, warum
        c, cls = data.cars[want], r["room"]["settings"]["cls"]
        hint = "The %s is not in this race (%s)." % (c["name"], NAMES.get(cls, cls)) if c["cls"] != cls else "You do not own the %s yet: !gp buy %s (%d coins)." % (c["name"], want, shop.price(data, want))
        return {"ok": bool(r.get("ok")), "say": "%s, you are on the grid in a %s. %s" % (n, r["car"], hint), "code": r["room"]["code"], "url": url, "room": r["room"]}
    if cmd == "leave":
        say = {"left": "%s left the grid." % n, "running": "%s, the race is running. The AI finishes it for you." % n}.get(what, "%s, you are not on the grid." % n)
    elif what == "changed":
        say = "%s switched to a %s." % (n, r["car"])
    elif what == "joined":
        say = "%s is on the grid in a %s." % (n, r["car"])
        more = [k for k in r["room"].get("settings", {}).get("free", ()) if k != r.get("id")] if r.get("loan") and not want else []
        say += " Also free: !gp join %s." % " or ".join(more) if more else ""
        say += "" if r.get("online") else " The AI drives for you. Take the wheel yourself: " + url
        k = r["room"].get("need", 0) - r["room"].get("viewers", 0)
        say += " The streamer starts the race." if r["room"].get("settings", {}).get("held") else " %d more %s needed." % (k, "viewer" if k == 1 else "viewers") if k > 0 else " The race starts in %d s if nobody else joins." % rm.AUTO_START if r["room"].get("auto") else ""
    else:
        say = {"already": "%s, you are already on the grid%s. Drive yourself: %s" % (n, " in a " + r["car"] if r.get("car") else "", url),
               "running": "%s, a race is running. Join again after the finish." % n, "full": "%s, the grid is full. Watch here: %s" % (n, url)}.get(what, "That did not work.")
    return {"ok": bool(r.get("ok")), "say": say, "code": r["room"]["code"], "url": url, "room": r["room"]}


def purse(cmd, conn, tenant, data, who, q=None, target=None, cls=None):
    """coins | cars | buy | give | top | stats. target = user(…) des Beschenkten, falls Streamer.bot ihn auflöst; cls = Klasse des offenen Raums.
    → {ok, say, …}; nach einem Kauf garage = alle Autos der Person."""
    if cmd == "top":
        scope = "all" if (q or "").split(" ")[0] in ("all", "ever", "total") else "month"
        l = results.ranks(conn, tenant, scope, 5)
        head = "All-time ranking: " if scope == "all" else "Ranking this month: "
        return {"ok": True, "say": head + ", ".join("%d. %s %d" % (r["rank"], r["display"], r["points"]) for r in l) + " points" if l else "Nobody has scored yet. !gp join is all it takes."}
    if cmd == "give":
        w = (q or "").split()
        try:
            n = int(w[-1])
        except (IndexError, ValueError):
            n = 0
        name = " ".join(w[:-1]).lstrip("@")
        if not n or abs(n) > GIVE_MAX or not name:
            return {"ok": False, "say": "Usage: !gp give <user> <coins>, up to %d." % GIVE_MAX}
        if not target or race_shop.norm(target["name"]) != race_shop.norm(name):
            known = shop.people(conn, tenant)
            ids = list(known)
            hit = [i for i in ids if race_shop.norm(known[i]) == race_shop.norm(name)]
            if len(hit) != 1:      # nur genaue Treffer: Coins sollen nie bei jemand anderem landen
                near = [] if hit else race_shop.find_name(name, [known[i] for i in ids])
                near = ([near[0]] if near[0] is not None else near[1]) if near else []
                return {"ok": False, "say": "I do not know %s here yet. They have to race once first." % name + (" Did you mean %s?" % " or ".join(known[ids[k]] for k in near[:3]) if near else "")}
            target = {"id": hit[0], "name": known[hit[0]]}
        left = race_db.add_coins(conn, tenant, target["id"], target["name"], n)
        return {"ok": True, "coins": left, "say": "%s %s %d race coins and has %d now." % (target["name"], "got" if n > 0 else "lost", abs(n), left)}
    if not who:
        return {"ok": False, "say": "That is not set up here yet: the chat command does not say who you are."}
    uid, n = who["id"], who["name"]
    if cmd == "stats":
        a, m = ([r for r in results.ranks(conn, tenant, s, 0) if r["user_id"] == uid] for s in ("all", "month"))
        if not a:
            return {"ok": True, "say": "%s, you have not raced yet. !gp join is all it takes." % n}
        a = a[0]
        now = "this month %d points (place %d), " % (m[0]["points"], m[0]["rank"]) if m else ""
        return {"ok": True, "say": "%s: %sall time %d points (place %d), %d %s, %d %s, %d on the podium." % (n, now, a["points"], a["rank"], a["races"], "race" if a["races"] == 1 else "races", a["wins"], "win" if a["wins"] == 1 else "wins", a["podiums"])}
    if cmd == "coins":
        c = race_db.coins(conn, tenant, uid)
        return {"ok": True, "coins": c, "say": "%s, you have %d race coins. !gp cars shows what they buy." % (n, c)}
    if cmd == "cars":
        first = (q or "").split(" ")[0]
        c = CLASS_OF.get(first)
        if first and not c:
            return {"ok": False, "say": "Unknown class. Classes: " + ", ".join(NAMES)}
        v = shop.view(conn, data, tenant, uid)
        c = c or cls
        if not c:      # kein Raum offen: die eigene Garage
            mine = [x["name"] for x in v["cars"] if x["owned"]]
            return {"ok": True, "coins": v["coins"], "say": "%s, %s Two cars per class are free. You have %d coins. Prices: !gp cars <class>" % (n, "your garage: " + ", ".join(mine[:10]) + "." if mine else "your garage is empty.", v["coins"])}
        l = [x["name"] + (" (yours)" if x["owned"] else " (free)" if x["free"] else " %d" % x["price"]) for x in v["cars"] if x["cls"] == c]
        return {"ok": True, "coins": v["coins"], "say": ("%s: %s. You have %d coins." % (NAMES[c], ", ".join(l), v["coins"]))[:450]}
    if not q:
        return {"ok": False, "say": "Usage: !gp buy <car>. !gp cars shows them."}
    car, near = shop.find(data, q)
    if not car:
        return {"ok": False, "say": n + ", " + _miss(data, q, near)}
    status, left, cost = shop.buy(conn, data, tenant, uid, car)
    name = data.cars[car]["name"]
    say = {"owned": "%s, you already own the %s." % (n, name), "free": "%s, the %s is free for everyone: !gp join %s" % (n, name, car), "poor": "%s, the %s costs %d coins, you have %d." % (n, name, cost, left),
           "ok": "%s bought the %s for %d coins, %d left. Race it: !gp join %s" % (n, name, cost, left, car)}[status]
    return {"ok": status == "ok", "status": status, "coins": left, "car": car, "say": say, **({"garage": shop.owned(conn, tenant, uid)} if status == "ok" else {})}


def allowed(rule):
    """Was Zuschauer gerade öffnen dürfen, als Satz."""
    return "Viewers can open races with up to %d %s." % (rule["laps"], "lap" if rule["laps"] == 1 else "laps") if rule["open"] else "Only the streamer and mods can open races."


def rules(cmd, tenant, **o):
    """viewers [on] | maxlaps [laps] | items [on]: ändern oder, ohne Angabe, nur sagen, was gilt."""
    if cmd == "items":
        rule = prefs.save(tenant, items=o["on"]) if "on" in o else prefs.load(tenant)
        if "on" in o:
            auth.call("set", tenant=tenant, items=int(o["on"]))      # ein offener Raum übernimmt es
        return {"ok": True, "say": "Race items are on. Bits: %s. Write the item and @driver, for example: Cheer25 boost @name" % gifts.price_list() if rule["items"] else "Race items are off.", "rules": rule}
    rule = prefs.save(tenant, open=o["on"]) if cmd == "viewers" and "on" in o else prefs.save(tenant, laps=o["laps"]) if cmd == "maxlaps" and "laps" in o else prefs.load(tenant)
    return {"ok": True, "say": allowed(rule), "rules": rule}


def run(cmd, tenant, url_of, host=None, boss=True, rule=None, **o):
    """open | start | again | hold | close | link für einen Tenant. url_of(code) → Adresse. host: True = Mod oder Streamer, False = Zuschauer (öffnen ja, eine offene Lobby ändern nein), None = Dashboard. boss: der Streamer selbst (chat.owner), nur er startet oder löst eine angehaltene Lobby. rule: was Zuschauer öffnen dürfen (prefs.load). → dict mit ok, say, bei offenem Raum code, url, room."""
    now = auth.call("status", tenant=tenant)
    room = now.get("room") if now.get("ok") else None
    if not room and now.get("error") != "no room open":
        return {"ok": False, "offline": True, "say": "The race server is offline."}
    over = bool(room) and room["phase"] == "done"
    if over and not room["settings"].get("held") and cmd not in ("close", "again", "hold"):      # gefahren: der Raum schließt gleich, open macht einen neuen auf
        room = None

    def out(ok, say, r):
        return {"ok": ok, "say": say, "code": r["code"], "url": url_of(r["code"]), "room": r}

    def invite(r):
        s = r["settings"]
        return "%s, %s, %d %s. Type !gp join to take part or drive yourself: %s" % (TRACKS.get(s.get("track"), s.get("track") or "Forest circuit"), NAMES.get(s["cls"], s["cls"]), s["laps"], "lap" if s["laps"] == 1 else "laps", url_of(r["code"]))
    if room and over and cmd == "open":
        return out(False, "The race just finished. The lobby opens again in a few seconds.", room)
    if cmd == "open":
        if room and room["phase"] in BUSY:
            return out(False, "A race is running. Wait for the finish%s." % ("" if host is False else " or use !gp close"), room)
        if room and host is False:
            return out(False, "A room is already open, only mods can change it. " + invite(room), room)
        if host is False and rule:
            if not rule["open"] or o.get("laps", 0) > rule["laps"]:
                return {"ok": False, "say": allowed(rule)}
            o.setdefault("laps", min(rm.LAPS_START, rule["laps"]))
        # Ein offener Raum bekommt nur neue Einstellungen: der Link im Chat bleibt gültig
        r = auth.call("set" if room else "open", tenant=tenant, **o, **({"keep": 1} if host is False else {}))
        if r.get("error") == "room open":      # jemand war im selben Moment schneller
            return out(False, "A room is already open, only mods can change it. " + invite(r["room"]), r["room"])
        return out(True, invite(r["room"]), r["room"]) if r.get("ok") else {"ok": False, "say": "The room could not be opened."}
    if not room:
        return no_room(host is not None and cmd != "close")
    if cmd == "link":
        return out(True, invite(room), room)
    if cmd == "close":
        r = auth.call("close", tenant=tenant)
        return {"ok": bool(r.get("ok")), "say": "The race room is closed." if r.get("ok") else "The room could not be closed."}
    held = bool(room["settings"].get("held"))
    if cmd == "hold":
        if held and not o["on"] and not boss:
            return out(False, "The lobby is on hold. Only the streamer can release it.", room)
        r = auth.call("set", tenant=tenant, held=int(o["on"]))
        if not r.get("ok") or r["room"]["settings"].get("held") is not o["on"]:
            return out(False, "The lobby could not be changed.", room)
        return out(True, ("The room stays open after this race." if room["phase"] != "lobby" else "The lobby is on hold. It stays open until the streamer starts the race.") if o["on"] else
                   "The room closes after this race." if room["phase"] != "lobby" else "The hold is off. The race can start by itself again.", r["room"])
    if cmd == "start" and held and not boss and room["phase"] in ("lobby", "done"):
        return out(False, "The lobby is on hold. Only the streamer can start the race.", room)
    if cmd == "again" and not boss:
        return out(False, "Only the streamer can run the race again.", room)
    r = auth.call("again" if cmd == "again" or over else "start", tenant=tenant)
    why = r.get("msg") or r.get("error") or ""
    say = "Drivers, take your seats. The race starts in a few seconds." if r.get("ok") else \
        {"nobody to run the race": "Nobody can run the race yet. Show the \"Race live\" source in OBS or open the room in a browser: " + url_of(room["code"]), "race already running": "The race is already running.", "drivers are loading the track": "The drivers are still loading the new track. Try again in a few seconds."}.get(why, "The race could not be started.")
    return out(bool(r.get("ok")), say, r.get("room") or room)
