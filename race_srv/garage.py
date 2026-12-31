"""Race: gekaufte Autos aus dem alten Spiel (fx_race_garage, Schlüssel aus fx/race_shop.py) → Fahrzeuge des neuen Spiels.

Es gilt dasselbe Auto oder die nächste Verwandte derselben Baureihe. Was hier nicht steht, hat noch kein Gegenstück: wer nur
solche Autos besitzt, fährt eins der freien Autos der Klasse (FREE). Neues Auto in race/js/specs.js → hier eine Zeile.
Ohne altes Gegenstück: t1, t2, t3, fhr, naftal; solche Autos kauft man im neuen Spiel, sie stehen als „gp:<id>“ in derselben Tabelle (race_srv/shop.py).
"""
NEW = "gp:"
# Darf jeder ohne Kauf fahren, zwei je Klasse, das erste ist die Vorgabe. Neue Klasse → hier eine Zeile, sonst gelten ihre zwei schwächsten Autos
FREE = {"classic": ("b2002", "e190"), "muscle": ("stang", "firebird"), "sport": ("m2", "c911"), "super": ("f40", "one1"), "gt": ("a4dtm", "gt3r"), "tuning": ("golf1", "civic"),
        "small": ("f126", "mini"), "bus": ("t2", "sprinter"), "truck": ("ct680", "xf95"), "pubg": ("dacia", "tukshai"), "nice": ("belair", "hotrod")}
MAP = {
    "1990-bmw-m3-sport-evolution": "m3",
    "1990-mercedes-benz-190e-2-5": "e190", "mercedes-190e-evo-1982-3d-mo": "e190", "1984-mercedes-190e": "e190",
    "1973-bmw-2002-turbo": "b2002",
    "67-mustang-high-poly": "stang", "ford-mustang-1965": "stang",
    "ford-mustang-shelby-gt500": "mach1",
    "1962-chevrolet-corvette-gran": "vette",
    "2010-bmw-m3-e92": "e92", "bmw-m3-competition": "e92",
    "bmw-m2-competition-f87": "m2",
    "2015-porsche-911-carrera-s": "c911", "porsche-911-turbo-996-2000-b": "c911", "1992-porsche-911-964-turbo-s": "c911",
    "1982-porsche-930-911-turbo-3": "c911", "free-1975-porsche-911-930-tu": "c911", "porsche-911-rauh-welt-free": "c911",
    "2023-ferrari-sf90-xx-stradal": "sf90", "2021-ferrari-sf90-spider": "sf90",
    "porsche-918-free": "p918",
    "2026-ferrari-849-testarossa": "f849",
    "trolza-5265-00-megapolis": "sprinter",
    "caterpillar-ct680": "ct680",
    "ural-4320-soviet-army-truck": "ural",
    "2024-porsche-992-gt3-r": "gt3r", "audi-a4-r9-dtm-a": "a4dtm", "ferrari-296-gt3-verstappen": "f296", "porsche-917k-lm-red": "p917",
    "ferrari-laferrari": "laferrari", "mitsubishi-lancer-evo-ix": "evo9",
}


def cars_of(keys):
    """Alte Schlüssel → neue IDs, ohne Doppelte, in der Reihenfolge des Kaufs."""
    return list(dict.fromkeys(MAP.get(k) or k[len(NEW):] for k in keys if k in MAP or k.startswith(NEW)))
