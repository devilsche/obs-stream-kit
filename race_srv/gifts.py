"""Race: Hilfen, die Zuschauer einem Fahrer schenken (Bits, Kanalpunkte, Subs): Repair, Boost, Shield.

Flask (/s/<token>/api/race/gift) liest mit read(), was jemand haben will; der Dienst (race_ws.py) nimmt es mit Room.gift() an, legt es in die
Warteschlange des Kanals und verteilt sie im Rennen (Gifts.tick). Alle Rechner spielen dasselbe Protokoll ab (race/js/gifts.js):
  { e, k: 'gift', slot, w, by, at }           geschenkt, liegt beim Fahrer bereit; w = boost | fix | shield
  { e, k: 'use', slot, w, by, at, end }       gezündet, wirkt bis end
  { e, k: 'off', slot, at }                   Schild verbraucht
Gerecht bleibt es so: immer gleich stark, egal was gezahlt wurde; höchstens MOST je Fahrer und Rennen, was zu viel ist, geht von hinten an den
Nächsten; GAP Sekunden Abstand je Fahrer; nichts in den ersten START Sekunden und auf den letzten LAST Metern; Runden mit Boost sind kein Rekord.
Was Bits und Subs bringen, wartet ohne Empfänger auf das nächste Rennen (im Speicher, bis zum Neustart des Dienstes). Kanalpunkte gibt es bei einem falschen Namen zurück.
"""
import unicodedata

PRICES = {"fix": 10, "boost": 25, "shield": 50}      # Bits
POINTS = {"fix": 500, "boost": 1000, "shield": 2000}      # Kanalpunkte: Empfehlung, den Preis legt Twitch bei der Belohnung fest
LABEL = {"fix": "Repair", "boost": "Boost", "shield": "Shield"}
WORDS = {w: k for k, ws in {"fix": "repair fix heal wrench", "boost": "boost turbo nitro nos speed", "shield": "shield armor armour protect"}.items() for w in ws.split()}
MOST, GAP, START, LAST, PAUSE = 2, 20.0, 15.0, 300.0, 1.5
DUR, GAIN, TOP = {"boost": 4.0, "shield": 30.0, "fix": 0.0}, 0.35, 0.06      # mehr Schub, mehr Höchsttempo (wie GIFT in race/js/gifts.js)
KEEP, BULK = 200, 20      # Warteschlange je Kanal · höchstens so viele auf einmal (Gift Subs)
KINDS = ("bits", "points", "sub", "giftsub")


def norm(name):
    return "".join(c for c in unicodedata.normalize("NFKC", str(name or "")).casefold() if c.isalnum() or c == "_")


def clean(v, n=25):
    """Fremder Text für die Anzeige; Platzhalter, die Streamer.bot nicht ersetzt hat, zählen als leer."""
    v = "".join(c for c in str(v or "") if c.isprintable()).strip()
    return "" if v.startswith("%") and v.endswith("%") else v.lstrip("@").strip()[:n]


def read(kind, text="", amount=None, item=None):
    """Nachricht lesen → (w, to, Fehler). Bits: das genannte Ding, wenn es reicht, sonst das teuerste, für das es reicht."""
    words = [w for w in str(text or "")[:500].split()]
    to = next((clean(w.rstrip(".,!?:;")) for w in words if w.startswith("@") and len(w) > 1), None) or None
    said = WORDS.get(norm(item)) or next((WORDS[norm(w)] for w in words if norm(w) in WORDS), None)
    if kind == "points":
        if not said:
            return None, to, "item"
        if not to and len(words) == 1 and not clean(words[0]) == "":      # das Textfeld verlangt nur den Namen, das @ vergisst man leicht
            to = clean(words[0]) if norm(words[0]) not in WORDS else None
        return said, to, None
    if kind != "bits":
        return said or "boost", to, None
    try:
        n = int(amount)
    except (TypeError, ValueError):
        n = 0
    if said and n >= PRICES[said]:
        return said, to, None
    fits = [w for w, p in PRICES.items() if p <= n]
    return (max(fits, key=PRICES.get), to, None) if fits else (None, to, "bits" if said else "silent")


def find(names, want):
    """Genau ein Fahrer mit diesem Namen, sonst ein eindeutiger Anfang (ab drei Zeichen). names = {Schlüssel: [Namen]} → Schlüssel oder None"""
    w = norm(want)
    if not w:
        return None
    hit = [k for k, l in names.items() if any(norm(n) == w for n in l)] or ([k for k, l in names.items() if any(norm(n).startswith(w) for n in l)] if len(w) > 2 else [])
    return hit[0] if len(hit) == 1 else None


def price_list():
    return ", ".join("%s %d" % (LABEL[w], p) for w, p in PRICES.items())


def say(what, w=None, by="", to=None, n=1, err=None):
    """Antwort für den Chat; leer = nichts schreiben."""
    if err:
        return {"item": "That reward has no item set up.", "bits": "%s, that is not enough bits for that. Race items: %s bits." % (by, price_list()), "silent": ""}[err]
    it = "%d x %s" % (n, LABEL[w]) if n > 1 else LABEL[w]
    return {"ok": "%s from %s is on its way to %s." % (it, by, to or ("the drivers at the back" if n > 1 else "the last driver")),
            "last": "%s from %s goes to the last driver, %s cannot take it." % (it, by, to),
            "later": "%s from %s is saved for the next race." % (it, by),
            "off": "%s, race items are off right now." % by,
            "closed": "%s, no race is taking items right now. Your points are back." % by,
            "noname": "%s, write the driver as @name. Your points are back." % by,
            "unknown": "%s, there is no driver called %s in this race. Your points are back." % (by, to),
            "full": "%s, %s cannot take more items in this race. Your points are back." % (by, to),
            "nodamage": "%s, damage is off in this race, only a Boost helps. Your points are back." % by,
            "queue": "%s, too many items are waiting already." % by}.get(what, "")


def take(tenant, a):
    """Aufruf aus Streamer.bot annehmen (a = Adresszusätze kind, amount, item, count, text, user). → {ok, say, refund}"""
    from race_srv import auth
    kind, by = a.get("kind"), clean(a.get("user")) or "A viewer"
    if kind not in KINDS:
        return {"ok": False, "say": "", "refund": False}
    w, to, err = read(kind, a.get("text"), a.get("amount"), a.get("item"))
    if err:
        return {"ok": False, "say": say(None, by=by, err=err), "refund": kind == "points"}
    r = auth.call("gift", tenant=tenant, kind=kind, w=w, by=by, to=to, n=a.get("count") if kind == "giftsub" else None)
    if "say" not in r:
        return {"ok": False, "say": "The race server is offline." + (" Your points are back." if kind == "points" else ""), "refund": kind == "points"}
    quiet = r["what"] == "off" and kind != "points"      # ein gewöhnlicher Cheer oder Sub, während nichts läuft
    return {"ok": r["ok"], "say": "" if quiet else r["say"], "refund": r["refund"]}


class Gifts:
    """Ein laufendes Rennen."""

    def __init__(self, length, laps, damage, rng):
        self.total, self.damage, self.rng = length * laps, damage, rng
        self.log, self.held, self.got, self.last, self.live, self.plan = [], {}, {}, {}, {}, {}      # held: Startplatz → Ereignisse, live: → {w: Ende}, plan: Zeit, zu der die KI zündet
        self.next = START

    def _put(self, ev):
        ev = {"e": len(self.log), **ev}
        self.log.append(ev)
        return ev

    def room_for(self, c):
        """Kann dieses Auto in diesem Rennen noch etwas bekommen?"""
        return c.finish is None and self.got.get(c.slot, 0) < MOST and self.total - (c.prog or 0.0) > LAST

    def tick(self, t, cars, queue):
        """Höchstens ein Geschenk je Takt; queue = Warteschlange des Kanals, wird hier kürzer. → Ereignisse"""
        out, cars = [], list(cars)
        if t >= self.next and queue:
            run = sorted((c for c in cars if c.last and c.prog is not None and self.room_for(c)), key=lambda c: c.prog)
            for g in queue if run else ():
                k = find({c.slot: [c.name, c.login] for c in cars}, g.get("to"))
                c = next((c for c in run if c.slot == k), None)
                if c is None:
                    c = next((c for c in run if t - self.last.get(c.slot, -GAP) >= GAP), None)
                elif t - self.last.get(c.slot, -GAP) < GAP:
                    continue
                if c is None:
                    continue
                queue.remove(g)
                w = g["w"] if self.damage else "boost"      # ohne Schaden helfen Reparatur und Schild nicht
                e = self._put({"k": "gift", "slot": c.slot, "w": w, "by": g["by"], "at": round(t, 2)})
                self.held.setdefault(c.slot, []).append(e)
                self.got[c.slot], self.last[c.slot], self.next = self.got.get(c.slot, 0) + 1, t, t + PAUSE
                out.append(e)
                break
        for c in cars:
            if not c.ai or not self.held.get(c.slot) or c.finish is not None:
                self.plan.pop(c.slot, None)
            elif c.slot not in self.plan:
                self.plan[c.slot] = t + 1.5 + self.rng.random() * 3.5
            elif t >= self.plan[c.slot]:
                del self.plan[c.slot]
                if self.held[c.slot][0]["w"] == "fix" and not (c.dmg and c.dmg[0] > 0.05) and self.total - (c.prog or 0.0) > 600:
                    continue      # heil: später noch einmal schauen
                out += self.use(t, c)
        return out

    def use(self, t, c):
        l = self.held.get(c.slot)
        if not l or c.finish is not None or not c.last or t <= 0:
            return []
        g = l.pop(0)
        end = round(t + DUR[g["w"]], 2)
        if g["w"] == "fix":
            c.dents, c.dmg = [], None
        else:
            self.live.setdefault(c.slot, {})[g["w"]] = end
        if g["w"] == "boost":
            c.lap_gift = True
        return [self._put({"k": "use", "slot": c.slot, "w": g["w"], "by": g["by"], "at": round(t, 2), "end": end})]

    def broken(self, t, slot):
        """Der Rechner des Autos meldet: das Schild hat einen Treffer abgefangen. → Ereignisse"""
        if t > self.live.get(slot, {}).get("shield", -9.0) + 1:
            return []
        del self.live[slot]["shield"]
        return [self._put({"k": "off", "slot": slot, "at": round(t, 2)})]

    def boosted(self, slot, t):
        return t < self.live.get(slot, {}).get("boost", -9.0)

    def faster(self, slot, t):
        """Um wie viel das Auto gerade über sein Höchsttempo darf (danach noch 5 s zum Ausrollen)."""
        return TOP if t < self.live.get(slot, {}).get("boost", -9.0) + 5 else 0.0
