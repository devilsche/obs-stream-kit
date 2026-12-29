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
    monkeypatch.setattr(chat.auth, "call", lambda cmd, **k: {"ok": cmd == "status", "msg": r.start(T0, True)[1], "room": r.info()})
    url = lambda c: "u/" + c      # noqa: E731
    monkeypatch.setattr(chat.auth, "call", lambda cmd, **k: {"ok": True, "what": "joined", "car": "BMW M3", "room": r.info()})
    who = {"id": "9", "name": "Mia"}
    assert chat.seat("join", 1, url, who)["say"].endswith("2 more viewers needed.")
    seat(r, 2, T0), seat(r, 3, T0)
    assert chat.seat("join", 1, url, who)["say"].endswith("The race starts in 60 s if nobody else joins.")
