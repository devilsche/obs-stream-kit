"""Merkliste der Modellsuche."""
from fx import model_picks

UID = "0123456789abcdef0123456789abcdef"


def test_search_picks(tmp_path):
    p = str(tmp_path / "data" / "picks.json")
    assert model_picks.picks(p) == set()
    assert model_picks.set_pick(p, UID, True) is True
    assert model_picks.set_pick(p, "nope", True) is False          # nur Sketchfab-uids
    assert model_picks.picks(p) == {UID}
    assert model_picks.set_pick(p, UID, False) is True and model_picks.picks(p) == set()
    (tmp_path / "data" / "picks.json").write_text("kaputt")
    assert model_picks.picks(p) == set()
