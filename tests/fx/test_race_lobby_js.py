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


def test_modules_do_not_redeclare_what_they_import():
    """Ein zweites „known“ in lobby.js verdeckte das aus track.js: die Streckenwahl im Raum verschwand, ohne Fehlermeldung."""
    import re
    root = os.path.join(os.path.dirname(HARNESS), "..", "..", "race", "js")
    for name in ("lobby.js", "host.js", "carrier.js", "live.js", "main.js", "race.js", "trackpick.js", "waiting.js"):
        with open(os.path.join(root, name), encoding="utf-8") as f:
            src = f.read()
        names = {x.strip().split(" as ")[-1].strip() for m in re.findall(r"import \{([^}]*)\} from", src) for x in m.split(",") if x.strip()}
        again = {n for n in names if re.search(r"^\s*(?:const|let|var|function|async function) %s\b" % re.escape(n), src, re.M)}
        assert not again, (name, again)
