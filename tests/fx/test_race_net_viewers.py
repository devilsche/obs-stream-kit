"""Race Mehrspieler: der Host startet jederzeit, von selbst geht es erst ab genug Zuschauern los."""
import pytest

from race_srv import chat, room as rm, track

DATA = track.load()
T0 = 1000.0


@pytest.fixture
def r(monkeypatch):
    monkeypatch.setattr(rm, "MIN_VIEWERS", 3)
    x = rm.Room("ABCDEF", 1, DATA, T0)
    x.enter({"id": "h", "display": "Host", "role": "host"}, T0)
    x.join("h", {}, T0)
    return x


def seat(r, n, now):
    return r.seat({"id": str(n), "display": "V%s" % n, "garage": None}, now)[0]


def test_host_starts_alone(r):
    assert r.auto_at() is None and r.start(T0 + 1, True)[0] and r.phase == "load"


def test_empty_grid_is_filled_by_ai_if_someone_can_run_it():
    r = rm.Room("ABCDEF", 1, DATA, T0)
    assert r.start(T0, True) == (False, "nobody to run the race")
    r.help_in("obs")
    assert r.start(T0, True)[0] and len(r.cars) >= 4 and not any(c.human for c in r.cars.values())


def test_starts_by_itself_needs_three_viewers_and_the_host_does_not_count(r):
    seat(r, 1, T0)
    seat(r, 2, T0)
    assert r.auto_at() is None
    assert seat(r, 3, T0 + 5) == "joined"
    assert r.lobby_msg()["viewers"] == 3 and r.lobby_msg()["auto_at"] == T0 + 5 + rm.AUTO_START
    assert r.start(T0 + 6, True)[0]      # ab jetzt darf der Streamer sofort


def test_starts_by_itself_after_a_quiet_minute(r):
    for k in (1, 2, 3):
        seat(r, k, T0 + k)
    assert not r.tick(T0 + 62) and r.phase == "lobby"
    seat(r, 4, T0 + 62)      # jemand kommt dazu: die Minute beginnt neu
    assert not r.tick(T0 + 121) and r.phase == "lobby"
    out = r.tick(T0 + 122.5)
    assert r.phase == "load" and [m["t"] for m in out] == ["race", "lobby"]


def test_no_countdown_below_the_limit_or_after_a_race(r):
    for k in (1, 2, 3):
        seat(r, k, T0)
    r.unseat("3", T0 + 10)
    assert r.auto_at() is None and not r.tick(T0 + 200) and r.phase == "lobby"
    seat(r, 3, T0 + 200)
    r.start(T0 + 201, True)
    r.back_to_lobby(T0 + 210)
    assert r.auto_at() is None and not r.tick(T0 + 900)      # nächstes Rennen erst, wenn wieder jemand beitritt


def test_waits_for_a_machine_that_can_run_it(monkeypatch):
    monkeypatch.setattr(rm, "MIN_VIEWERS", 3)
    r = rm.Room("ABCDEF", 1, DATA, T0)
    for k in (1, 2, 3):
        seat(r, k, T0)
    assert not r.tick(T0 + 70) and r.phase == "lobby"
    r.help_in("obs")
    assert r.tick(T0 + 71) and r.phase == "load"


def test_chat_says_what_is_missing(r, monkeypatch):
    seat(r, 1, T0)
    url = lambda c: "u/" + c      # noqa: E731
    monkeypatch.setattr(chat.auth, "call", lambda cmd, **k: {"ok": True, "what": "joined", "car": "BMW M3", "room": r.info()})
    who = {"id": "9", "name": "Mia"}
    assert chat.seat("join", 1, url, who)["say"].endswith("2 more viewers needed.")
    seat(r, 2, T0), seat(r, 3, T0)
    assert chat.seat("join", 1, url, who)["say"].endswith("The race starts in 60 s if nobody else joins.")


def test_held_lobby_waits_for_the_host_and_stays_open(r):
    for k in (1, 2, 3):
        seat(r, k, T0)
    assert r.configure({"held": True}, T0 + 10) and r.settings()["held"]
    assert r.auto_at() is None and not r.tick(T0 + 500) and r.phase == "lobby"
    assert not r.stale(T0 + 10 + rm.LOBBY_MAX) and r.stale(T0 + 10 + rm.KEEP_MAX)
    assert r.configure({"held": False}, T0 + 600) and r.auto_at() == T0 + 600 + rm.AUTO_START      # die Minute beginnt neu
    r.configure({"held": True}, T0 + 610)
    assert r.start(T0 + 620, True)[0] and r.held      # bleibt auch nach dem Rennen offen


def test_hold_by_chat(monkeypatch):
    assert chat.parse("hold") == ("hold", {"on": True}, None) and chat.parse("hold off")[1] == {"on": False} and chat.parse("hold on me")[1] == {"on": True} and chat.parse("hold it")[0] is None
    assert not chat.may("hold", "1") and chat.may("hold", "3") and not chat.owner("3") and chat.owner("4") and chat.owner(None) and not chat.owner("%role%")
    x, calls = rm.Room("ABCDEF", 1, DATA, T0), []

    def call(cmd, **k):
        calls.append(cmd)
        if cmd == "set":
            x.configure({"held": k["held"] == 1}, T0)
        return {"ok": True, "room": x.info()}
    monkeypatch.setattr(chat.auth, "call", call)
    run = lambda cmd, boss, **o: chat.run(cmd, 1, lambda c: "u", host=True, boss=boss, **o)
    assert run("hold", False, on=True)["ok"] and x.held
    assert "Only the streamer" in run("start", False)["say"] and "start" not in calls
    assert not run("hold", False, on=False)["ok"] and x.held
    assert run("start", True)["ok"] and "start" in calls
    assert run("hold", True, on=False)["ok"] and not x.held


def finish(r, now):
    r.help_in("obs")
    r.help_loaded("obs", r.race_id)
    r.loaded("h", r.race_id, now)
    for m in [x for x in r.members.values() if x.online]:
        r.loaded(m.id, r.race_id, now)
    r.tick(now + 1)
    r.tick(r.start_at)
    for c in r.cars.values():
        c.finish = 100.0
    end = r.start_at + 1
    r.tick(end)
    assert r.phase == "done"
    return end


def test_host_runs_the_race_again_with_the_same_drivers(r):
    seat(r, 1, T0)
    r.start(T0 + 1, True)
    first, end = r.race_id, finish(r, T0 + 1)
    assert "1" not in r.members
    assert r.again(end + 5)[0] and r.phase == "load" and r.race_id != first and {"h", "1"} <= {c.uid for c in r.cars.values()}
    second = r.race_id
    assert r.again(end + 9)[0] and r.race_id != second and "1" in {c.uid for c in r.cars.values()}      # mitten im Rennen: neu starten


def test_held_room_goes_back_to_the_lobby_after_the_race(r):
    seat(r, 1, T0)
    r.configure({"held": True}, T0)
    r.start(T0 + 1, True)
    end = finish(r, T0 + 1)
    assert not r.spent(end + 999)
    out = r.tick(end + rm.CLOSE_AFTER)
    assert r.phase == "lobby" and r.held and out[-1]["t"] == "lobby" and r.members["1"].chat and r.auto_at() is None
    r.start(end + 100, True)
    assert r.configure({"held": False}, end + 101) and not r.configure({"laps": 9}, end + 101)      # im Rennen geht nur das Loslassen
    end = finish(r, end + 101)
    assert r.spent(end + rm.CLOSE_AFTER)


def test_again_by_chat_is_for_the_streamer(monkeypatch):
    assert chat.parse("restart")[0] == chat.parse("again")[0] == "again" and not chat.may("again", "1")
    calls, room = [], {"code": "ABCDEF", "phase": "done", "settings": {"cls": "bus", "laps": 1, "held": False}}

    def call(cmd, **k):
        calls.append(cmd)
        return {"ok": True, "room": room}
    monkeypatch.setattr(chat.auth, "call", call)
    run = lambda cmd, boss=True, **o: chat.run(cmd, 1, lambda c: "u", host=True, boss=boss, **o)
    assert "Only the streamer" in run("again", False)["say"] and calls == ["status"]
    assert run("again")["ok"] and calls[-1] == "again"
    assert run("start")["say"].startswith("No race room is open.")
    room["settings"]["held"] = True
    assert not run("open")["ok"] and run("start")["ok"] and calls[-1] == "again" and not run("start", False)["ok"]
