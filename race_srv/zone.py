"""Race Mehrspieler: Redzone, Kisten und Powerups der PUBG-Klasse, auf jeder Strecke (mögliche Orte: "spots" in race/net.json).

Der Server entscheidet, wann und wo etwas fällt, wer eine Kiste plündert und was darin ist; alle Rechner spielen dasselbe Protokoll (log) ab.
Ereignisse und Regeln stehen in race/js/zone.js (createReferee dort = Zone hier, für das Einzelrennen), die Zahlen kommen von dort über
race/net.json "zone". Zeiten in Rennsekunden, Orte in Metern ab Start und seitlich der Mitte.

Geplündert wird im Vorbeifahren: Der Server rechnet aus zwei Meldungen, in welchem Abstand das Auto die Kiste passiert hat.
"""
HALF_CAR = 0.95          # halbe Wagenbreite, falls race/net.json keine nennt


def mix(ab, f):
    return ab[0] + (ab[1] - ab[0]) * f


class Zone:
    def __init__(self, track, rules, laps, rng):
        self.tr, self.r, self.laps, self.rng = track, rules, laps, rng
        self.length = track.length
        self.log, self.reds, self.drops = [], [], []
        self.items, self.plan, self.perks = {}, {}, {}      # Startplatz → Ereignis | Zeit, zu der die KI es einsetzt | Ende
        self.red = self.length * self._pick(rules["red"]["first"])
        self.drop = self._pick(rules["drop"]["first"])
        self.n = 0

    def _pick(self, ab):
        return mix(ab, self.rng.random())

    def _put(self, ev):
        ev = {"e": len(self.log), **ev}
        self.log.append(ev)
        return ev

    def _num(self):
        self.n += 1
        return self.n - 1

    def _ahead(self, a, b):
        return self.tr.step(a, b)

    def _site(self, kind, start, reach, ok):
        """Nächster möglicher Ort ab start, höchstens reach Meter weiter. → Meter oder None"""
        l = sorted(((s - start) % self.length, s) for s in self.tr.spots[kind])
        return next((s for d, s in l if d < reach and ok(s, d)), None)

    def _anywhere(self, kind, start, ok):
        """Zufälliger möglicher Ort irgendwo auf der Runde; d = Meter ab start. Die Orte liegen 10 m auseinander, dazwischen ist auch alles frei. → Meter oder None"""
        l = [s for s in self.tr.spots[kind] if ok(s, (s - start) % self.length)]
        return round(l[int(self.rng.random() * len(l))] + 10 * self.rng.random() - 5, 2) if l else None

    def _take(self, l, f):
        """Nimmt alles aus der Liste, worauf f passt. → Nummern"""
        gone = [x for x in l if f(x)]
        l[:] = [x for x in l if not f(x)]
        return [x["n"] for x in gone]

    def _bombs(self, s, t, d, v):
        """Krater: je Gruppe nur eine Fahrbahnhälfte; die zweite Gruppe liegt gegenüber, mit Platz zum Wechseln.
        Die Bomben schlagen knapp vor dem Auto ein, das d Meter vor s mit v m/s kommt."""
        r, two = self.r["red"], self.rng.random() < 0.4
        side, x, hits = -1 if self.rng.random() < 0.5 else 1, s, []
        for _ in range(2 if two else 1):
            for k in range(3 if two else 4):
                size = self._pick((1.6, 2.3))
                hits.append([round(x, 2), round(side * (6.1 - size * 0.7 if k % 2 else 0.9 + size), 2), round(size, 2)])
                x += self._pick((9, 14))
            side, x = -side, s + 78
        return [h + [round(t + max(r["warn"] + self.rng.random() * 0.4, (d + h[0] - s) / v - self._pick(r["close"])), 2)] for h in hits]

    def tick(self, t, cars):
        """cars = Car-Liste (room.py). → neue Ereignisse"""
        run = sorted((c for c in cars if c.finish is None and c.last and c.prog is not None), key=lambda c: -c.prog)
        if t <= 0 or not run:
            return []
        out, R, D, end = [], self.r["red"], self.r["drop"], self.laps * self.length
        lead = run[0]
        if lead.prog > self.red:        # knapp vor irgendein Auto; alte Krater und geplünderte Kisten dort verschwinden, volle Kisten und frische Krater nicht
            c = run[int(self.rng.random() * len(run))]
            v = max(20.0, (c.vel[0] ** 2 + c.vel[1] ** 2) ** 0.5)
            go, wide, opened = v * R["lead"], R["len"] + 40, self._open()

            def ok(s, d):
                return (c.prog + go + d + R["len"] < end
                        and not any(x["n"] not in opened and -40 < self._ahead(s, x["s"]) < wide for x in self.drops)
                        and not any(t < x["end"] + R["old"] and abs(self._ahead(s, x["s"])) < wide for x in self.reds))
            s = self._site("red", c.last[3] + go, 220, ok)
            if s is None:
                self.red = lead.prog + 60
            else:
                hits = self._bombs(s, t, go + (s - c.last[3] - go) % self.length, v)
                gone = self._take(self.drops, lambda x: -40 < self._ahead(s, x["s"]) < wide) + self._take(self.reds, lambda x: abs(self._ahead(s, x["s"])) < wide)
                if len(self.reds) >= R["keep"]:
                    gone.append(self.reds.pop(0)["n"])
                e = self._put({"k": "red", "n": self._num(), "s": s, "len": R["len"], "at": round(t, 2), "end": max(h[3] for h in hits), "hits": hits, "gone": gone})
                self.reds.append(e)
                out.append(e)
                self.red = lead.prog + self.length * self._pick(R["every"])
        if t >= self.drop:
            self.drop = t + 5
            half = len(run) / 2
            who = [run[min(len(run) - 1, int(half + self.rng.random() * half))]]      # eher für die hintere Hälfte
            if len(run) > 4:
                who.append(run[int(self.rng.random() * len(run))])
            for c in who:
                go = D["fall"] * D["pace"] + 30

                opened = self._open()

                def free(s, d, full=False):
                    return (c.prog + go + d + 40 < end
                            and not any((not full or x["n"] not in opened) and abs(self._ahead(s, x["s"])) < D["near"] for x in self.drops)
                            and not any(-45 < self._ahead(x["s"], s) < R["len"] + 45 for x in self.reds))      # 5 m mehr: _anywhere verschiebt noch
                s = self._anywhere("crate", c.last[3] + go, free)
                if s is None:       # kein freier Platz: dann dort, wo schon eine geplünderte steht
                    s = self._anywhere("crate", c.last[3] + go, lambda s, d: free(s, d, True))
                if s is None:
                    continue
                gone = self._take(self.drops, lambda x: abs(self._ahead(s, x["s"])) < D["near"])
                if len(self.drops) >= D["keep"]:        # die älteste geplünderte Kiste macht Platz
                    old = next((x for x in self.drops if x["n"] in opened), self.drops[0])
                    gone += self._take(self.drops, lambda x: x is old)
                e = self._put({"k": "drop", "n": self._num(), "s": s, "q": round((-1 if self.rng.random() < 0.5 else 1) * self._pick(D["side"]), 2), "at": round(t + D["fall"], 2), "gone": gone})
                self.drops.append(e)
                out.append(e)
                self.drop = t + self._pick(D["every"])
        for slot in [k for k, when in self.plan.items() if t >= when]:
            del self.plan[slot]
            c = next((c for c in run if c.slot == slot), None)
            if c and c.ai:
                out += self.use(t, c)
        return out

    def passed(self, t, c, cars, s0, q0, q, speed, half=HALF_CAR):
        """Auto c ist von (s0, q0) nach (c.last, q) gefahren: im richtigen Abstand an einer vollen Kiste vorbei? → Ereignisse"""
        if c.finish is not None or speed < self.r["slow"]:
            return []
        out = []
        for d in self.drops:
            if d["n"] in self._open() or t < d["at"]:
                continue
            a, b = self._ahead(d["s"], s0), self._ahead(d["s"], c.last[3])
            if not (a < 0 <= b and b - a < 20):
                continue
            gap = abs(q0 + (q - q0) * a / (a - b) - d["q"]) - self.r["half"] - half
            if not -0.15 <= gap <= self.r["reach"]:
                continue
            n = len(cars)
            front = sum(x is not c and (x.finish is not None or (x.prog or 0) > c.prog) for x in cars)
            f = min(1.0, max(0.0, (front - 1) / (n - 2))) if n > 2 else front if n > 1 else 0.5
            if front or n < 2:
                w = "power" if self.rng.random() < 0.5 else "speed"
                dur, gain = round(mix(self.r["dur"], f), 1), round(mix(self.r[w], f), 3)
            else:           # der Erste bekommt nichts, was ihn schneller macht
                w, dur, gain = "fix" if c.dmg and c.dmg[0] > 0.05 and self.rng.random() < 0.5 else "oil", 0, 0
            e = self._put({"k": "loot", "n": d["n"], "slot": c.slot, "w": w, "dur": dur, "gain": gain, "at": round(t, 2)})
            self.items[c.slot] = e
            if c.ai:
                self.plan[c.slot] = t + 1.5 + self.rng.random() * 4
            out.append(e)
        return out

    def _open(self):
        return {e["n"] for e in self.log if e["k"] == "loot"}

    def use(self, t, c):
        """Powerup einsetzen. → Ereignisse"""
        i = self.items.get(c.slot)
        if not i or c.finish is not None or not c.last or t <= 0:
            return []
        del self.items[c.slot]
        self.plan.pop(c.slot, None)
        out = [self._put({"k": "use", "slot": c.slot, "w": i["w"], "dur": i["dur"], "gain": i["gain"], "at": round(t, 2)})]
        if i["dur"]:
            self.perks[c.slot] = (t + i["dur"], i["gain"] if i["w"] == "speed" else 0.0)
        if i["w"] == "fix":
            c.dents, c.dmg = [], None
        if i["w"] == "oil":
            out.append(self._put({"k": "oil", "slot": c.slot, "s": round((c.last[3] - 5.5) % self.length, 2), "q": round(min(5.4, max(-5.4, c.q)), 2),
                                  "at": round(t, 2), "end": round(t + self.r["oil"], 2)}))
        return out

    def faster(self, slot, t):
        """Um wie viel das Auto gerade über sein Höchsttempo darf (danach noch 5 s zum Ausrollen)."""
        end, gain = self.perks.get(slot, (-9.0, 0.0))
        return gain if t < end + 5 else 0.0
