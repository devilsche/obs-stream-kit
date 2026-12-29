"""Gemeinsam für tests/fx."""
import pytest


@pytest.fixture(autouse=True)
def _all_extras(monkeypatch):
    """Endpunkt-Tests laufen wie beim Admin-Tenant mit allen Extras; tests/fx/test_extras_gate.py prüft die Sperre."""
    from core import features
    from fx import endpoints
    monkeypatch.setattr(endpoints, "_feats", lambda: sorted(features.FEATURES))
    yield


@pytest.fixture(autouse=True)
def _race_without_viewer_limit(monkeypatch):
    """Die meisten Renntests fahren zu zweit oder allein; die Mindestzahl prüft test_race_net_viewers.py."""
    from race_srv import room
    monkeypatch.setattr(room, "MIN_VIEWERS", 0)
