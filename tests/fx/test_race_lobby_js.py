"""Race Mehrspieler: Verhalten von race/js/lobby.js nach einem Verbindungsabbruch und beim Ende durch den Host (Node, ohne Browser)."""
import json
import os
import shutil
import subprocess

import pytest

HARNESS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "race_lobby_harness.mjs")


@pytest.mark.skipif(not shutil.which("node"), reason="node fehlt")
def test_lobby_takes_its_seat_again_and_stops_when_the_host_ends_the_race():
    p = subprocess.run(["node", HARNESS], capture_output=True, text=True, timeout=60)
    assert p.returncode == 0, p.stderr
    seat, watch, cut, end = [json.loads(x) for x in p.stdout.splitlines()]
    assert seat == {"first": 1, "back": 1}                 # nach dem Abbruch wieder am Start
    assert watch == {"watcher": 0}
    assert cut == {"running": True, "calls": ["stop"], "state": "menu", "S": False, "dlg": True}
    assert end == {"end": ["finish"]}
