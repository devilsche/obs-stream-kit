"""Race Mehrspieler (race/): Räume, Prüfung der Meldungen, Tickets, WebSocket-Dienst.

  track.py   Strecke und Grenzwerte aus race/net.json (scripts/build_race_net.mjs)
  wire.py    Binärformat der Fahrzustände
  room.py    Räume, Phasen, Runden, Wertung – reine Logik ohne Netz, alle Zeiten kommen als now herein
  auth.py    Tickets und interne Schnittstelle (Flask → Dienst)
  results.py Ergebnisse und Bestenlisten (race_gp_result)
  garage.py  Autos des alten Spiels → Fahrzeuge hier
  chat.py    Räume steuern: Dashboard und Chatbefehl !gp
  server.py  WebSocket-Dienst (Start: race_ws.py)
"""
