# Race – Mehrspieler, Webanwendung und Deploy

Lokal ausprobieren ohne Webanwendung: `python3 scripts/race_dev.py`, im Menü „Multiplayer“, zweites Fenster = zweiter Fahrer. Nur dieser
Testserver lässt ohne Anmeldung fahren.

## Teile
- `race_srv/`, `race_ws.py` – Dienst (127.0.0.1:9012): Räume, Prüfung, Runden, Wertung, Ergebnisse. Protokoll im Kopf von `race_ws.py`.
- `race/net.json` – Strecke und Grenzwerte je Auto; **nach jeder Änderung an `specs.js` oder `track.js`** `node scripts/build_race_net.mjs`
  (`--check` meldet Abweichungen). Neue Räume lesen die Datei ohne Neustart neu ein.
- `race/js/net.js` (Verbindung, Uhr, Vorhersage), `race/js/netphys.js` (Fremdautos in Jolt, Kontakt), `race/js/lobby.js`, `race/lobby.css`.
- `app/views_race_net.py` – Seiten, Dateien, Anmeldung, Tickets, Räume, Bestenliste; in `app/` und `api_app/` registriert.
- `race/js/host.js` (Raum öffnen, teilen, schließen), `race/js/records.js` (Bestenliste), `race/extras.css` – nur in der Webanwendung aktiv,
  `main.js` lädt sie, wenn `window.__RACE_NET__` gesetzt ist.
- `core/schema_race_gp.sql` – Tabelle `race_gp_result`; `race_srv/results.py` schreibt und liest sie.

## Adressen
| Adresse | Wer | Was |
|---|---|---|
| `/race/` | Streamer, im Dashboard angemeldet, mit „race“ und „race-beta“ | das Spiel, „Host multiplayer“, „Lap records“ |
| `/race/<code>/` | jeder mit dem Link; fahren nur mit Twitch-Anmeldung | der Raum; ist er zu, kommt eine Hinweisseite |
| `/race/a/…` | öffentlich | Dateien des Spiels und `data/race/*.glb`, sonst nichts aus `data/race` |
| `/race/net/room`, `/race/records`, `/race/<code>/records` | wie oben | Räume steuern, Bestenliste |
| `/s/<token>/api/race/gp` | Streamer.bot | Chatbefehl |

Beide Seiten tragen `<base href="/race/a/">`: alle Pfade im Spiel bleiben relativ (Importmap, Worklet, wasm, Modelle), und jeder Raum benutzt
denselben Zwischenspeicher. Läuft die Anwendung unter einem Präfix (`SCRIPT_NAME`), wandern alle Adressen mit; nur die nginx-Pfade und das
Cookie (`path=/race`) sind dann anzupassen. Eine Content-Security-Policy setzt derzeit weder Anwendung noch Beispiel-nginx. Kommt eine dazu,
braucht `/race/`: `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' wss: blob: data:; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'`
(ungetestet).

## Freischaltung
`race-beta` in `core/features.py`. Der Admin-Tenant hat sie immer, andere bekommen sie einzeln unter `/admin/users`, sie brauchen zusätzlich
„race“. Karte im Dashboard: Reiter „Race“ und „Tools“ → „Race (beta)“.

## Chatbefehl (Streamer.bot, von Hand einzurichten)
`!race` und `!drive` gehören dem alten Spiel, hier heißt es `!gp`.
1. Commands → Add: `!gp`, Location „Start“, alle dürfen ihn benutzen. Neue Aktion „Race GP“ damit verbinden.
2. Sub-Action „Core → Network → Fetch URL“, Ergebnis in `gp`, „Parse result as JSON“ an:
   `https://stream-overlay.com/s/<token>/api/race/gp?role=%role%&q=%rawInput%`
3. Sub-Action „Twitch → Chat → Send Message“: `%gp.say%`

| Chat | Wer | Wirkung |
|---|---|---|
| `!gp open <class> [laps]` | Mods, Kanal | Raum öffnen und Link posten; ist schon einer offen, ändert sich nur Klasse und Rundenzahl, der Link bleibt |
| `!gp start` | Mods, Kanal | Rennen starten, ohne auf „Ready“ zu warten |
| `!gp close` | Mods, Kanal | Raum schließen, auch mitten im Rennen |
| `!gp link` oder `!gp` | alle | Link des offenen Raums |

Klassen: classic, muscle, sport, super, bus (auch `bulli`), truck (auch `lkw`); Runden 1–20. `role` prüft der Server: ab 3 (Mod) darf man
steuern, ein nicht ersetzter Platzhalter zählt als Zuschauer. **Vor dem ersten Einsatz einmal als Zuschauer und einmal als Mod testen**, ob die
eigene Streamer.bot-Version `%role%` füllt. Antworten kommen immer als `{ok, say, url}`.

## Garage
Zuschauer behalten ihre Autos aus dem alten Spiel (`fx_race_garage`, je Kanal). `race_srv/garage.py` ordnet die alten Schlüssel den neuen
Fahrzeugen zu. Besitzt jemand nichts Passendes in der Klasse, fährt er das Leihauto (das langsamste der Klasse). Der Streamer fährt alles.
Neue Fahrzeuge dort eintragen; der Test prüft, dass beide Seiten existieren.

## Ergebnisse
Eine Zeile je Rennen und Mensch in `obs.race_gp_result`. Rundenzeiten misst der Dienst selbst. `best_s` bleibt leer, wenn das Rennen nicht
gewertet wurde oder die KI einen Teil gefahren ist; solche Zeiten stehen in keiner Bestenliste. Einzelrennen werden nicht gespeichert, weil
niemand sie prüft. Coins gibt es im neuen Spiel noch nicht.

## Prüfen
- `python3 -m pytest tests/fx/test_race_net_room.py tests/fx/test_race_net_server.py tests/fx/test_race_net_views.py tests/fx/test_race_gp.py tests/app/test_race_gp.py`
  (die letzte Datei braucht `OBS_KIT_PG_DSN_TEST`, sonst wird sie übersprungen)
- `node scripts/check_race_net.mjs [ping|contact|drop]` – mehrere Rechner mit eigener Physik, dazwischen 80 ms Ping, Streuung und Hänger.

## Deploy Schritt für Schritt
Erst nach ausdrücklicher Freigabe. Server `S=root@31.70.95.217`, Schlüssel `~/.ssh/obskit`, Verzeichnis `/opt/obs-stream-kit`.

1. **Lokal prüfen:** `node scripts/build_race_net.mjs --check` und die Tests oben. Committen, pushen. `assets/sounds/race/` und
   `race/assets/dm-sans.woff2` müssen im Commit sein.
2. **Modelle übertragen** (`data/` ist nicht im Repo). Am 2026-12-28 waren es 22 Dateien, rund 55 MB (20 Fahrzeuge, 2 Fahrerfiguren); Stand
   abfragen mit `du -cb data/race/*.glb | tail -1`. Nur `.glb`, nie das ganze Verzeichnis: daneben liegen Testschlüssel und Protokolle.
   `rsync -tv --chmod=F644 --chown=obskit:obskit -e "ssh -i ~/.ssh/obskit" data/race/*.glb $S:/opt/obs-stream-kit/data/race/`
   (vorher `mkdir -p data/race` auf dem Server; kein `--delete`). `-t` erhält die Zeitstempel, daran hängt der Zwischenspeicher.
3. **Tabelle anlegen**, nach dem Pull aus Schritt 4 oder mit kopierter Datei:
   `cd /opt/obs-stream-kit && LC_ALL=C sudo -u postgres psql -d obs_stream_kit -v ON_ERROR_STOP=1 -1 < core/schema_race_gp.sql`
   Die Migration ist wiederholbar, ändert keine vorhandene Tabelle und vergibt die Rechte an `obs_stream`.
4. **Code:** `git status` ansehen (auf dem Server gibt es absichtlich geänderte Dateien, nie `reset --hard`), dann `git pull --ff-only`.
5. **Dienst:** `cp docs/race-systemd.service.example /etc/systemd/system/obs-race.service && systemctl daemon-reload && systemctl enable --now obs-race`
   (Paket `websockets>=13` ist durch Car Drive schon da). `journalctl -u obs-race -n 20` muss `race service on 127.0.0.1:9012` zeigen.
6. **nginx:** die beiden Blöcke aus `docs/race-nginx.conf.example` in den server-Block von stream-overlay.com, `nginx -t && systemctl reload nginx`.
7. **Neu starten:** `systemctl restart obs-api obs-stream-kit`. Das beendet ein laufendes altes Chatrennen (dessen Zustand liegt im Speicher von
   `obs-api`), also nicht während des Streams. `obs-drive` bleibt unberührt.
8. **Prüfen:**
   - `curl -sI https://stream-overlay.com/race/a/models/m3.glb` → 200, `model/gltf-binary`
   - `curl -s -o /dev/null -w '%{http_code}' https://stream-overlay.com/race/a/models/dev-key.pem` → 404
   - `/race/` als Admin öffnen, „Host multiplayer“, Raum betreten, 1 Runde fahren, „Lap records“ zeigt die Zeit
   - den Link in einem privaten Fenster öffnen und mit einem zweiten Twitch-Konto anmelden: Rücksprung in den Raum, Leihauto
   - `/drive/TESTME` und `!race` des alten Spiels noch einmal antesten
9. Streamer.bot einrichten (oben).

**Rückweg.** Schnell und ohne Code: die beiden nginx-Blöcke entfernen, `systemctl reload nginx`, `systemctl disable --now obs-race`. Die Seiten
melden dann „The race server is offline“, `/race/` ist weiter für den Admin erreichbar. Vollständig: den Commit mit `git revert` zurücknehmen,
pushen, `git pull --ff-only`, `systemctl restart obs-api obs-stream-kit`. Tabelle und Modelle dürfen liegen bleiben, das alte Spiel benutzt
sie nicht; löschen nur bewusst: `DROP TABLE obs.race_gp_result;` und `rm data/race/*.glb`.
