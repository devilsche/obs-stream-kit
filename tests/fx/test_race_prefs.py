"""Race: was Zuschauer mit !gp open dürfen (race_srv/prefs.py) – Schalter und Rundenlimit je Kanal."""
import json

import pytest

from race_srv import chat, prefs
from tests.fx.test_race_gp import fake, room


def url(code):
    return "http://x/race/%s/" % code


@pytest.fixture(autouse=True)
def store(tmp_path, monkeypatch):
    monkeypatch.setattr(prefs, "PATH", str(tmp_path / "data" / "race-chat.json"))
    return tmp_path / "data" / "race-chat.json"


def test_defaults_and_each_tenant_has_its_own(store):
    assert prefs.load(1) == {"open": True, "laps": 5, "items": False}
    assert prefs.save(1, open=False) == {"open": False, "laps": 5, "items": False} and prefs.save(1, laps=8) == {"open": False, "laps": 8, "items": False}
    assert prefs.load(1) == {"open": False, "laps": 8, "items": False} and prefs.load(2) == {"open": True, "laps": 5, "items": False}
    for bad in ({"laps": 0}, {"laps": 21}, {"laps": True}, {"laps": "3"}, {"open": 1}):
        assert prefs.save(1, **bad) is None
    assert prefs.load(1) == {"open": False, "laps": 8, "items": False}
    store.write_text(json.dumps({"1": {"open": "nein", "laps": 99}, "2": 7}))      # von Hand verdorben: Vorgaben
    assert prefs.load(1) == prefs.load(2) == {"open": True, "laps": 5, "items": False}
    store.write_text("kaputt")
    assert prefs.load(1) == {"open": True, "laps": 5, "items": False}


@pytest.mark.parametrize("text,cmd,opts", [("viewers off", "viewers", {"on": False}), ("viewers on", "viewers", {"on": True}), ("viewers", "viewers", {}), ("maxlaps 8", "maxlaps", {"laps": 8}), ("maxlaps", "maxlaps", {})])
def test_parse(text, cmd, opts):
    assert chat.parse(text) == (cmd, opts, None)


@pytest.mark.parametrize("text", ["viewers maybe", "maxlaps 0", "maxlaps 21", "maxlaps many"])
def test_parse_errors(text):
    assert chat.parse(text)[0] is None and chat.parse(text)[2]


def test_only_mods_and_the_streamer():
    for cmd in ("viewers", "maxlaps"):
        assert not chat.may(cmd, "1") and not chat.may(cmd, "2") and chat.may(cmd, "3") and chat.may(cmd, "4")


def test_rules_say_what_holds_now():
    assert chat.rules("viewers", 1)["say"] == "Viewers can open races with up to 5 laps."
    assert chat.rules("maxlaps", 1, laps=1)["say"] == "Viewers can open races with up to 1 lap."
    r = chat.rules("viewers", 1, on=False)
    assert r["ok"] and r["say"] == "Only the streamer and mods can open races." and prefs.load(1) == {"open": False, "laps": 1, "items": False}


def test_viewers_keep_to_the_rules_and_mods_do_not(monkeypatch):
    seen = fake(monkeypatch, {"ok": False, "error": "no room open"}, open={"ok": True, "room": room()})
    r = chat.run("open", 1, url, host=False, rule={"open": True, "laps": 5, "items": False}, cls="bus", laps=8)
    assert not r["ok"] and r["say"] == "Viewers can open races with up to 5 laps." and seen[-1][0] == "status"
    assert chat.run("open", 1, url, host=False, rule={"open": True, "laps": 5, "items": False}, laps=5)["ok"] and seen[-1][1]["laps"] == 5
    assert chat.run("open", 1, url, host=False, rule={"open": True, "laps": 2})["ok"] and seen[-1][1]["laps"] == 2      # ohne Angabe gälten sonst 3
    n = len(seen)
    r = chat.run("open", 1, url, host=False, rule={"open": False, "laps": 5})
    assert not r["ok"] and r["say"] == "Only the streamer and mods can open races." and len(seen) == n + 1
    assert chat.run("open", 1, url, host=True, rule={"open": False, "laps": 5}, laps=20)["ok"] and seen[-1][1]["laps"] == 20


def test_closed_to_viewers_still_shows_an_open_room(monkeypatch):
    fake(monkeypatch, {"ok": True, "room": room()})
    assert "already open" in chat.run("open", 1, url, host=False, rule={"open": False, "laps": 5})["say"]
