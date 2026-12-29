import sqlite3

import pytest

from fx import race_db


@pytest.fixture
def conn():
    c = sqlite3.connect(":memory:", check_same_thread=False)
    c.row_factory = sqlite3.Row
    race_db.init_schema(c)
    yield c
    c.close()


def test_points_function():
    assert race_db.points(None, 5) == 0
    assert race_db.points(1, 3) == 3
    assert race_db.points(3, 3) == 0



def test_buy_ok_poor_owned_and_garage(conn):
    assert race_db.buy(conn, 1, "a", "golf", 150) == ("poor", 0)
    race_db.add_coins(conn, 1, "a", "Alice", 200)
    assert race_db.buy(conn, 1, "a", "e39", 400) == ("poor", 200)
    assert race_db.buy(conn, 1, "a", "golf", 150) == ("ok", 50)
    assert race_db.buy(conn, 1, "a", "golf", 150) == ("owned", 50)
    race_db.add_coins(conn, 1, "a", "Alice", 1000)
    assert race_db.buy(conn, 1, "a", "e39", 400) == ("ok", 650)
    assert race_db.garage(conn, 1, "a") == ["golf", "e39"]
    assert race_db.owns(conn, 1, "a", "golf") and not race_db.owns(conn, 2, "a", "golf")
    assert race_db.garage(conn, 2, "a") == []


def test_buy_double_insert_rolls_back_payment(conn):
    race_db.add_coins(conn, 1, "a", "a", 500)
    # parallel schon gekauft (Zeile da, owns()-Prüfung verpasst): Abzug wird zurückgerollt
    conn.execute("INSERT INTO fx_race_garage (tenant_id, user_id, car_key, bought_at) VALUES (1, 'a', 'golf', 'x')")
    conn.commit()
    real = race_db.owns
    try:
        race_db.owns = lambda *a: False
        assert race_db.buy(conn, 1, "a", "golf", 150) == ("owned", 500)
    finally:
        race_db.owns = real
    assert race_db.coins(conn, 1, "a") == 500


def test_add_coins_negative_clamps_and_keeps_display(conn):
    assert race_db.add_coins(conn, 1, "a", "Alice", -50) == 0
    assert race_db.add_coins(conn, 1, "a", "Alice", 100) == 100
    assert race_db.add_coins(conn, 1, "a", "", -30) == 70
    assert race_db.add_coins(conn, 1, "a", "Alice", -500) == 0
    row = conn.execute("SELECT display FROM fx_race_wallet WHERE tenant_id = 1 AND user_id = 'a'").fetchone()
    assert row["display"] == "Alice"


def test_coins_are_per_tenant(conn):
    race_db.add_coins(conn, 1, "a", "Alice", 45)
    race_db.add_coins(conn, 2, "a", "Alice", 35)
    assert race_db.coins(conn, 1, "a") == 45 and race_db.coins(conn, 2, "a") == 35 and race_db.coins(conn, 3, "a") == 0
