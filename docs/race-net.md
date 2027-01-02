# Race – Mehrspieler, Webanwendung und Deploy

Lokal ausprobieren ohne Webanwendung: `python3 scripts/race_dev.py`, im Menü „Multiplayer“, zweites Fenster = zweiter Fahrer. Nur dieser
Testserver lässt ohne Anmeldung fahren.

## Teile
- `race_srv/`, `race_ws.py` – Dienst (127.0.0.1:9012): Räume, Prüfung, Runden, Wertung, Ergebnisse. Protokoll im Kopf von `race_ws.py`.
- `race/net.json` – Strecken und Grenzwerte je Auto und Strecke; **nach jeder Änderung an `specs.js`, `track.js` oder `tracks/`** `node scripts/build_race_net.mjs`
  (`--check` meldet Abweichungen). Neue Räume lesen die Datei ohne Neustart neu ein.
- `race/js/net.js` (Verbindung, Uhr, Vorhersage), `race/js/netphys.js` (Fremdautos in Jolt, Kontakt), `race/js/lobby.js`, `race/lobby.css`.
- `app/views_race_net.py` – Seiten, Dateien, Anmeldung, Tickets, Räume, Bestenliste; in `app/` und `api_app/` registriert.
- `race/js/host.js` (Raum öffnen, teilen, schließen), `race/js/records.js` (Bestenliste), `race/js/follow.js` (Fenster fürs Streamen), `race/extras.css` – nur in der Webanwendung aktiv,
  `main.js` lädt sie, wenn `window.__RACE_NET__` gesetzt ist.
- `core/schema_race_gp.sql` – Tabelle `race_gp_result`; `race_srv/results.py` schreibt und liest sie.

## Adressen
| Adresse | Wer | Was |
|---|---|---|
| `/race/` | Streamer, im Dashboard angemeldet, mit „race“ und „race-beta“ | das Spiel, „Host multiplayer“, „Records“ |
| `/race/net/notes` | nur Admin | Notizen aus dem Viewer lesen und speichern (`data/race-notes.json`) |
| `/race/<code>/` | jeder mit dem Link; fahren nur mit Twitch-Anmeldung | der Raum; ist er zu, führt der Link zur Lobby-Seite des Kanals (Cookie `race_room` merkt den Kanal zum Code), sonst kommt eine Hinweisseite |
| `/race/lobby/<kanal>/`, `…/state` | jeder; Namen der Fahrer nur angemeldet | feste Adresse je Kanal (Twitch-Name klein, sonst Kürzel des Tenants), siehe „Lobby-Seite“ |
| `/race/a/…` | öffentlich | Dateien des Spiels und `data/race/*.glb`, `*.webp`, `*.avif`, sonst nichts aus `data/race` |
| `/race/net/room`, `/race/records`, `/race/<code>/records` | wie oben | Räume steuern, Bestenliste; `?table=month` oder `all` = Wertung nach Punkten, `?solo=1` = Einzelrennen |
| `/race/<code>/shop` | angemeldete Zuschauer | Guthaben und Preise (GET), Kauf (POST `{car}`) |
| `/s/<token>/api/race/gp` | Streamer.bot | Chatbefehl |
| `/s/<token>/effects/race-live.html` | OBS | Übertragung „Race live“ |
| `/s/<token>/api/race/live` | die Übertragung | offener Raum, Link und Ticket der Rolle „view“ |
| `/s/<token>/api/race/phase` | Streamer.bot | nur die Phase: `none`, `lobby`, `countdown` (schon ab dem Laden), `race`, `done` |

Beide Seiten tragen `<base href="/race/a/">`: alle Pfade im Spiel bleiben relativ (Importmap, Worklet, wasm, Modelle), und jeder Raum benutzt
denselben Zwischenspeicher. Läuft die Anwendung unter einem Präfix (`SCRIPT_NAME`), wandern alle Adressen mit; nur die nginx-Pfade und das
Cookie (`path=/race`) sind dann anzupassen. Eine Content-Security-Policy setzt derzeit weder Anwendung noch Beispiel-nginx. Kommt eine dazu,
braucht `/race/`: `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' wss: blob: data:; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'`
(ungetestet).

## Freischaltung
`race-beta` in `core/features.py`. Der Admin-Tenant hat sie immer, andere bekommen sie einzeln unter `/admin/users`, sie brauchen zusätzlich
„race“. Karte im Dashboard: Reiter „Race“ und „Tools“ → „Race (beta)“.

## Chatbefehl (Streamer.bot, von Hand einzurichten)
Alles läuft über `!gp`; `!race` und `!drive` des früheren Spiels gibt es nicht mehr.
1. Commands → Add: `!gp`, Location „Start“, alle dürfen ihn benutzen. Neue Aktion „Race GP“ damit verbinden.
2. Eingerichtet ist eine C#-Unteraktion („Execute C# Code“), die `https://stream-overlay.com/s/<token>/api/race/gp?role=…&q=…` aufruft und
   `say` in den Chat schreibt. Ohne C# geht dasselbe mit „Core → Network → Fetch URL“ (Ergebnis `gp`, „Parse result as JSON“) und „Send Message“ `%gp.say%`.

| Chat | Wer | Wirkung |
|---|---|---|
| `!gp open <class> [laps] [track]` | alle; ändern nur Mods, Kanal | Raum öffnen und Link posten; ist schon einer offen, bekommen Zuschauer nur den Link, bei Mods ändern sich Klasse, Rundenzahl und Strecke, der Link bleibt. Strecken: `forest`, `coast`, `dustline` (nur PUBG-Klasse; ohne Klassenangabe wird sie passend gesetzt), `ridge` (auch `mountain`, `gravel`, `schotter`); mit `rain` dahinter bei Regen (`!gp open bus coast rain`), ohne Streckenname der Forest circuit |
| `!gp start` | Mods, Kanal | Rennen starten, ohne auf „Ready“ zu warten. Geht immer, auch allein; ist niemand gemeldet, fährt die KI unter sich. Es muss nur ein Rechner da sein, der das Rennen rechnet (offener Raum im Browser oder die OBS-Quelle „Race live“). Von selbst startet es ab einem Zuschauer mit Platz (der Streamer zählt nicht mit), wenn 60 s niemand dazukommt (`MIN_VIEWERS`, `AUTO_START` in `race_srv/room.py`, Umgebungsvariable `RACE_MIN_VIEWERS`, 0 = ohne Mindestzahl) |
| `!gp hold` | Mods, Kanal | offene Lobby anhalten: kein Start von selbst, kein Schließen nach 5 Minuten (erst nach 4 h ohne jede Regung, `KEEP_MAX`). Starten kann dann nur der Streamer, mit `!gp start` oder in der Lobby. Gilt, bis der Streamer loslässt: auch nach dem Rennen bleibt der Raum offen und geht nach 35 s zurück in die Lobby |
| `!gp hold off` | Mods, Kanal | wieder loslassen (eine angehaltene Lobby: nur der Streamer); die 60 s bis zum Start von selbst beginnen neu |
| `!gp again` (auch `restart`, `rematch`) | nur der Streamer | dasselbe Rennen noch einmal mit denselben Fahrern, nach dem Ziel (solange der Raum offen ist) oder mitten im Rennen. In der Lobby: „Race again“, „Restart race“ |
| `!gp close` | Mods, Kanal | Raum schließen, auch mitten im Rennen |
| `!gp viewers on` / `off` | Mods, Kanal | dürfen Zuschauer mit `!gp open` ein Rennen öffnen? Ohne Zusatz sagt die Antwort, was gerade gilt |
| `!gp maxlaps <n>` | Mods, Kanal | so viele Runden darf ein Zuschauer höchstens öffnen (1 bis 20, Vorgabe 5); für Mods und den Streamer gilt das nicht |
| `!gp items on` / `off` | Mods, Kanal | dürfen Zuschauer den Fahrern Items schenken (Abschnitt „Items von Zuschauern“)? Vorgabe aus; für ein einzelnes Rennen auch in der Lobby |
| `!gp link` oder `!gp` | alle | Link des offenen Raums; ist keiner offen, kommt der Befehl zum Öffnen |
| `!gp join` | alle | Platz in der Startaufstellung; die KI fährt unter dem eigenen Namen (eigenes Auto, sonst eins der zwei freien der Klasse) |
| `!gp join <car>` | alle | dasselbe mit Wunschauto (`m3`, `918`, `mustang mach`); gehört es einem nicht, sagt die Antwort den Preis |
| `!gp leave` | alle | Platz wieder freigeben, solange das Rennen nicht läuft |
| `!gp coins` | alle | eigenes Guthaben |
| `!gp cars [class]` | alle | Autos der Klasse mit Preis; ohne Angabe die Klasse des offenen Raums, sonst die eigene Garage |
| `!gp buy <car>` | alle | Auto kaufen, gilt sofort, auch im offenen Spiel |
| `!gp top [all]` | alle | die ersten fünf dieses Monats bzw. insgesamt |
| `!gp stats` | alle | eigene Punkte, Plätze, Siege |
| `!gp give <user> <coins>` | Mods, Kanal | Coins vergeben, mit Minus abziehen (nie unter 0). Nur genaue Namen von Leuten, die hier schon gefahren sind |

**Für `join`, `leave`, `coins`, `cars`, `buy` und `stats` muss die Aktion zusätzlich `&id=%userId%&user=%user%` mitschicken** (Werte URL-kodiert).
Fehlen sie, antwortet der Server, dass es hier nicht eingerichtet ist. Freiwillig: `&sub=%isSubscribed%&tier=%subscriptionTier%` (Subs verdienen mehr,
gilt für Plätze per Chat) und `&target=%targetUserId%&targetName=%targetUser%` (`give` an jemanden, der hier noch nie gefahren ist). Öffnet jemand später den Link und meldet sich an, übernimmt er denselben Platz: vor dem Start zählt
das Rennen voll, danach gilt es als „mit KI-Hilfe“. Chat-Plätze enden mit einem gefahrenen Rennen, ein Abbruch lässt sie stehen.

**Ein Raum, ein Rennen, außer der Streamer behält ihn** (`!gp hold`, „Keep room open“, „Back to lobby“, `!gp again`; Plätze per Chat sitzen dann wieder). Den Streamer erkennt der Server im Chat an seiner Twitch-ID (`id`), denn Streamer.bot meldet ihn wie einen Mod mit `role=3`. Nach dem Ziel (`done`) nimmt der Raum niemanden mehr an und schließt nach 35 s (`CLOSE_AFTER` in `race_srv/room.py`; nicht kürzer als
Siegerehrung und Ergebnis der Übertragung). `!gp open` öffnet auch in dieser Zeit schon einen neuen Raum mit neuem Link. Bricht der Host ab, bleibt der Raum offen.
Kommt, geht oder ändert in der Lobby 5 Minuten lang niemand etwas (`LOBBY_MAX`), schließt sie auch ohne Rennen. „Hold lobby“ in der Lobby oder `!gp hold` hält sie offen, bis der Streamer startet.
Strecke, Klasse und Runden ändert vor dem Start nur, wer den Raum leitet: der Streamer in der Lobby, Mods und Streamer mit einem weiteren `!gp open …`. Öffnen darf jeder, auch wer den Raum geöffnet hat, ändert ihn danach nicht.

**Eigenes Fenster fürs Streamen.** `/race/?follow=1` (`race/js/follow.js`) fragt alle 3 s nach dem offenen Raum des angemeldeten Streamers, wechselt hinein, nimmt einen Platz und geht nach dem Rennen zurück ins Menü.
Rennen, auch Einzelrennen, unterbricht es nie; die Ergebnistafel bleibt mindestens 20 s. Verlässt man die Lobby selbst, holt es einen nicht in denselben Raum zurück. Verknüpfung unter Windows mit eigenem Profil, damit OBS Bild und Ton nur von diesem Fenster aufnimmt:

```
"C:\Program Files\Google\Chrome\Application\chrome.exe" --app=https://stream-overlay.com/race/?follow=1 --start-fullscreen --user-data-dir="C:\RaceProfil" --autoplay-policy=no-user-gesture-required --disable-features=CalculateNativeWinOcclusion
```

Der letzte Schalter lässt Chrome auch dann weiterzeichnen, wenn ein anderes Fenster darüberliegt. Beim ersten Start einmal am Dashboard anmelden, dann das Fenster neu öffnen.

**Wer rechnet die KI-Autos?** Der Dienst hat keine Physik. Der Reihe nach: ein Fahrer mit offenem Spiel, der Streamer als Zuschauer im Raum, als
letzte Reserve die OBS-Quelle „Race live“ (beide `mode`). Mit laufender Quelle reichen also `!gp open`, `!gp join` und `!gp start`, ohne dass jemand
das Spiel öffnet. Kommt oder geht ein Browser mitten im Rennen, wechselt die Zuständigkeit nach höchstens 3 s ohne Meldung. Ist weder ein Spiel noch
die Quelle da, lehnt `!gp start` mit einem Hinweis ab; nach `!gp open` braucht die Quelle bis zu 5 s, bis sie den Raum bemerkt.

Klassen: classic, muscle, sport, super, gt (auch `gt3`, `dtm`), tuning, small (auch `mini`), bus (auch `bulli`), truck (auch `lkw`), pubg, nice (auch `chevy`; immer mit Waffen); Runden 1–20. `role` prüft der Server: ab 3 (Mod) darf man
steuern, ein nicht ersetzter Platzhalter zählt als Zuschauer. **Vor dem ersten Einsatz einmal als Zuschauer und einmal als Mod testen**, ob die
eigene Streamer.bot-Version `%role%` füllt. Antworten kommen immer als `{ok, say, url}`.

## Übertragung in OBS („Race live“)
`effects/race-live.html` als Browserquelle, 1920×1080, Hintergrund durchsichtig. Ohne Raum ist nichts zu sehen und nichts geladen.
Ablauf: Raum offen → Tafel mit Klasse, Runden, Fahrern und Link; Start → 3D-Bild mit Regie, Stand, Karte, schnellster Runde; Siegerehrung der
ersten drei auf der Zielgeraden (9 s) → Ergebnis → Ausblenden.
| Parameter | Werte | Bedeutung |
|---|---|---|
| `mode` | `full` (Standard), `panel` | `panel` zeigt nur Tafeln und Stand, ohne 3D |
| `side` | `left`, `right` | Seite der Tafeln |
| `gfx` | `low`, `mid`, `high` | Grafik; bei zu wenig Bildern sinkt die Auflösung von selbst |
| `cam` | `auto`, `leader`, `host` | engster Zweikampf, Führender oder der Streamer |
| `view` | `tv`, `film`, `top` | Fernsehkameras, Drohne schräg von oben oder senkrecht von oben |
| `pip` | `0`, `1` | Loch oben links (24, 24, 640×360) für das verkleinerte Spiel, Rangliste darunter |
| `sound`, `volume` | `0`/`1`, `0`–`1` | Ton, Standard aus |

Spiel verkleinern: Die Quelle stößt mit `pip=1` in OBS selbst die Aktion „Race GP Scene“ in Streamer.bot an (WebSocket-Server auf `ws://127.0.0.1:8080/`; andere Namen
mit `sbaction`, `sbws`), sobald ein Raum offen ist, auch ohne `!gp open`. Die Aktion fragt die Phase ab (`/s/<token>/api/race/phase`) und schaltet in OBS die Move-Filter
„Race - start“ (sobald das Rennen lädt; das Rennbild wartet mit `pip=1` knapp 4 s darauf) und „Race - end“. Siegerehrung
und Ergebnis laufen immer zu Ende, auch wenn der Raum schon wieder in der Lobby oder zu ist; so lange meldet der Server weiter „done“ (`_paced` in `app/views_race_net.py`).

- `race/js/live.js` (Verbindung, Tafeln), `live-model.js` (Stand, Abstände), `race/stage.html` + `stage.js` (3D in einem Rahmen, der nach dem
  Schließen des Raums und nach fünf Rennen verworfen wird), `director.js` (Kamerastandorte und Schnitt).
- Rolle „view“: hört nur zu, zählt nicht als Fahrer oder Zuschauer, hält keinen Raum offen, verzögert keinen Start. Höchstens 8 je Kanal.
- `carrier.js` ist die Reserve: ein Worker mit eigener Verbindung (`hello {drive: true}`), der die Physik ohne Bild rechnet. Er hängt an keiner
  Bildfrequenz und läuft in beiden `mode`. Der Raum teilt ihm Autos zu (`race_srv/room.py` helpers), alles andere nimmt der Dienst von ihm nicht an.
  Gibt es mehrere Quellen, rechnet genau eine; meldet sie sich 3 s nicht, kommt die nächste dran. Kosten: rund 13 % eines Kerns bei 8 Autos.
- `tv.js` ist dieselbe Regie im Spiel: Fernsehbild nach der eigenen Zieldurchfahrt, mit C umschaltbar. Die Zielregel steht in `race_srv/room.py`
  (`_passed`, `FINISH_LAPS`, `FINISH_AI`, `FINISH_VIEW`): gewartet wird auf alle Menschen, höchstens bis sie ein Auto überholt, das schon im Ziel war.
- `podium.js` + `podium.css` sind die Siegerehrung, auch im Spiel (dort mit „Skip to results“ oder Escape überspringbar). Es braucht mindestens
  zwei Autos und einen im Ziel. Mit „weniger Bewegung“ steht die Kamera still und das Konfetti fällt weg.
- Reißt die Verbindung ab, bleibt das Bild 12 s stehen, dann blendet es aus; ist sie wieder da, läuft es weiter.
- Deploy dazu: `obs-stream-kit`, `obs-api` und `obs-race` neu starten, nginx bleibt.

## Strecken
Neue Strecke: `race/js/tracks/<id>.js` (Punkte, Ränder, Gelände), `<id>-world.js` (Himmel, Boden, Pflanzen), `<id>-plan.js` (Bauten); eintragen in `TRACKS` in
`race/js/track.js` und in `race_srv/chat.py` (Name und Wörter für den Chat), dann `node scripts/build_race_net.mjs`. Ein Test vergleicht beide Listen.
- Beim Wechsel lädt die Seite neu (`?track=<id>`): Sonne, Dunst und Tunnel stecken fest in den Shadern, und der Speicher der alten Strecke ist sicher frei.
- Wechselt der Host die Strecke, laden alle Rechner von selbst neu und kommen zurück. Der Dienst hält ihre Plätze 45 s (`HOLD`), in den ersten 20 s lässt sich
  nicht starten, solange jemand fehlt. Wer gerade noch das Ergebnis sieht, wechselt danach.
- Die OBS-Quelle baut Karte, Stand und 3D-Rahmen für die Strecke des Raums neu auf; die Reserve (`carrier.js`) rechnet auf derselben.
- `race_gp_result.track` gibt es seit Anfang an, alte Zeilen stehen auf `forest`: keine Migration. `/race/records?track=<id>`, ohne Angabe `forest`.

### Lobby-Seite
`race/waiting.html` + `race/js/waiting.js`: zeigt, ob ein Raum offen ist, mit Strecke, Klasse, Runden und Fahrern, und fragt alle 3 s nach. Öffnet ein Raum, während jemand angemeldet wartet, geht es von selbst hinein. Der Chat (`!gp`) und „Share room“ geben immer diese Adresse weiter; der Link zum Raum selbst steht in der Antwort von `/race/net/room` als `enter`.
Ist der Raum zu, führt das Spiel nach Ergebnis und Menü hierher zurück, das Fenster fürs Streamen (`?follow=1`) wechselt weiter selbst. `race/js/onetab.js` hält je Kanal einen Tab: ein zweiter meldet „Already open in your other tab“ und kann übernehmen.

### Wetter
`sun`, `dusk`, `night`, `fog`, `rain`, `snow` oder `random` (`SKIES` in `track.js` und `race_srv/track.py`). `<id>-dusk` und `<id>-night` haben Halt und Gegnertempo der Sonnenfassung (`T.like`), `<id>-snow` gibt es nur auf Forest und Ridge mit eigenem Tempo (`build_race_pace.mjs all -snow`). Nebel ist wie Regen eine eigene Strecke `<id>-fog` (`fog()` in `track.js`) mit eigenen Rekorden, aber trockenem Halt und dem Gegnertempo der Sonnenfassung. `set` nimmt `{track, weather}`; eine Strecke ohne `weather` ist wörtlich gemeint. Bei `random` lost der Raum beim Einstellen und nach jedem Rennen neu aus, eine Wiederholung („Race again“) behält das Wetter. Vorschaubilder nach Umbauten: `scripts/build_race_clips.mjs … <id>-fog`.

### Regen
Jede Strecke gibt es zusätzlich als `<id>-rain` (`rain()` in `track.js`: `base`, `wet: 1`). Für Lobby, Rekorde und Übertragung ist das eine eigene Strecke, Bestzeiten bleiben also getrennt; `net.json` führt sie nur als `{base}`, Verlauf und Leitplanken teilt sie mit der trockenen.
- Die Reifenwahl (`tyre`: leer = Automatik, `own`, `rain`, `winter`, `offroad`) schickt jeder Spieler mit `join`, der Dienst prüft sie gegen `TYRES` in `room.py`. Automatik nimmt je Auto und Strecke den Reifen mit der schnellsten gerechneten Runde.
- Gegnertempo bei Regen nach Änderungen an Physik oder Reifen neu messen: `node scripts/build_race_pace.mjs all -rain`.

### Tempo der Gegner

Beim Start lädt der Dienst die Bestrunden der menschlichen Fahrer (`results.load_tops`, Mehrspieler und Einzelrennen, beste Runde der Klasse auf der Strecke) und schickt sie als `{"t": "form", "list": [[Platz, Auto, Sekunden]]}` an alle; wer später kommt, findet sie in `race.form`. Jede `lap`-Meldung trägt `man`: true, wenn ein Mensch die ganze Runde selbst gefahren ist. Der Rechner, der die KI-Autos fährt (Browser oder OBS-Reserve `carrier.js`), stellt sie damit auf den schnellsten Menschen ein (`createForm` in `race/js/ai.js`).

### Redzone, Kisten und Powerups (PUBG-Klasse, jede Strecke)

`race_srv/zone.py` führt je Rennen ein Protokoll aus Ereignissen (`red`, `drop`, `loot`, `use`, `oil`, fortlaufend nummeriert, Zeiten in Rennsekunden). Jedes geht als `{"t": "zone", "ev": …}` an alle; wer später dazukommt, bekommt das ganze Protokoll in `race.zone` und spielt es von vorn ab. Fahrer schicken nur `{"t": "use"}`. Ob eine Kiste geplündert ist, rechnet der Server aus den Positionsmeldungen; ein laufendes „+10 % Höchsttempo“ hebt seine Tempogrenze entsprechend an. Kisten und Redzone kommen bis zum Rennende. Die Redzone wird nicht angesagt: Die Bomben schlagen 0,4–1,1 s vor einem zufälligen Auto ein. Auf der Strecke bleiben höchstens 18 Kisten und 6 Bombardements (`keep`); für neue verschwinden alte, geplünderte zuerst, ihre Nummern stehen in `gone`. Der Host schaltet das Ganze mit `set drops` ab. Zahlen und Orte kommen aus `race/js/zone.js` über `race/net.json` (`zone`, `tracks.*.spots`): nach Änderungen `node scripts/build_race_net.mjs` ausführen und `obs-race` neu starten.

### Waffen („Have a nice day“, Klasse `nice` von sich aus, umschaltbar mit `set weapons`)

`race_srv/arms.py` führt Abholpunkte, Vorrat, Minen, Öl und Abschüsse; Regeln und Zahlen stehen in `race/js/guns.js`, Zahlen und Orte kommen über `race/net.json` (`arms`). Alles läuft als
`{"t": "arm", "k": …}`: `gun` (Feuer und Treffer, je Rechner gebündelt alle 0,14 s), `use`, `boom`, `trip`, nur vom Server `take` und `kill`. Ob ein Schuss trifft, entscheidet der Rechner des Schützen,
den Schaden rechnet der des Getroffenen. Der Dienst lässt nur durch, was möglich ist: Schussfolge, Reichweite, vorhandene Munition, eigenes Auto. Wer dazukommt oder kurz die Verbindung verliert, bekommt den
Stand in `race.arms`. Mit Waffen ist der Schaden mindestens „Light“ und die Redzone aus.

### Items von Zuschauern (Bits, Kanalpunkte, Subs)

| Item | Wirkung | Bits | Kanalpunkte (Empfehlung) |
|---|---|---|---|
| Repair | Schaden weg | 10 | 500 |
| Boost | 4 s mehr Schub (+35 %) und Höchsttempo (+6 %), rund 10 bis 25 m Gewinn | 25 | 1000 |
| Shield | der nächste Treffer macht keinen Schaden, höchstens 30 s; im Waffenrennen schluckt es mehrere Kugeln | 50 | 2000 |

`GET /s/<token>/api/race/gift` nimmt Geschenke aus Streamer.bot an, `race_srv/gifts.py` liest, prüft und verteilt sie. Antwort `{ok, say, refund}`: `say` gehört in den Chat, wenn etwas darin steht, bei `refund` gibt Streamer.bot die Kanalpunkte zurück.

| Zusatz | Bedeutung |
|---|---|
| `kind` | `bits`, `points`, `sub` (auch Resub) oder `giftsub` |
| `amount` | Bits |
| `item` | `repair`, `boost` oder `shield` (Name der Belohnung); bei Bits steht es in der Nachricht |
| `text` | Nachricht oder Textfeld, darin `@Fahrer` |
| `count` | Zahl der Gift Subs |
| `user` | wer schenkt |

- **Wer es bekommt:** der Fahrer mit `@Name`, auch ein KI-Fahrer. Ohne oder mit falschem Namen geht es bei Bits und Subs an den Letzten; Kanalpunkte kommen zurück. Reichen die Bits nicht für das genannte Item, gibt es das teuerste, für das sie reichen. Gift Subs verteilen Boosts von hinten nach vorn.
- **Gerecht:** immer gleich stark; höchstens zwei Items je Fahrer und Rennen, was zu viel ist, geht von hinten an den Nächsten; 20 s Abstand je Fahrer; nichts in den ersten 15 s und auf den letzten 300 m. Runden mit Boost zählen nicht als Rekord. Ohne Schaden wird aus Repair und Shield ein Boost.
- **Kein Rennen offen:** Bits und Subs ohne Rennen oder ohne freien Fahrer warten auf das nächste Rennen, im Speicher des Dienstes, also höchstens bis zu dessen Neustart.
- **Im Rennen:** Protokoll aus `gift`, `use`, `off` als `{"t": "gift", "ev": …}`, vollständig in `race.gifts`. Der Fahrer setzt mit F oder LB ein (`{"t": "use"}`), mit Waffen mit X oder Steuerkreuz hoch (`{"t": "use", "gift": true}`); die KI nach 1,5 bis 5 s. Hat ein Schild gehalten, meldet es der Rechner des Autos mit `{"t": "shield", "slot": n}`.

## Garage
Zuschauer behalten ihre Autos aus dem alten Spiel (`fx_race_garage`, je Kanal). `race_srv/garage.py` ordnet die alten Schlüssel den neuen
Fahrzeugen zu. Zwei Autos je Klasse darf jeder ohne Kauf fahren (`FREE` in `race_srv/garage.py`). Der Streamer fährt alles.
Neue Fahrzeuge dort eintragen; der Test prüft, dass beide Seiten existieren. Ein Auto ohne altes Gegenstück braucht keinen Eintrag.

## Coins und Kauf
Guthaben, Garage und Preise stammen aus dem früheren Chatrennen und gelten weiter (`fx_race_wallet`, `fx_race_garage`, `fx/race_shop.py`).
`race_srv/shop.py` bepreist Autos mit altem Gegenstück wie dort und speichert den alten Schlüssel.
Alle anderen bekommen einen Preis aus Klasse und Leistung und liegen als `gp:<id>` in derselben Tabelle.
- **Was ein Kauf bringt:** freie Wahl dieses Autos in Mehrspieler-Rennen, im Browser und mit `!gp join <car>`. Ohne eigenes Auto der Klasse gibt es
  die freien Autos. Der Streamer fährt alles, im Einzelrennen ist nichts gesperrt.
- **Verdienst** je Rennen wie bisher: Start 10, Ziel 5, dazu 30/20/10 für die Plätze 1–3; Subs ×1,25/1,5/2. Plätze per Chat zählen mit, KI-Autos nicht.
  Nicht gewertete Fahrer bekommen nichts; kommt niemand ins Ziel oder bricht jemand das Rennen ab, gibt es für alle nichts.
- Gutschrift und Ergebniszeile stehen in einer Transaktion, die `race_id` ist eindeutig: doppelt gemeldet zahlt nicht doppelt.
- Neue Tabellen oder Spalten braucht es nicht; `obs-race` benutzt jetzt `fx_race_wallet` mit denselben Rechten wie `obs-api`.

## Wertung
`results.ranks()` rechnet Monat (UTC) und Gesamt aus `race_gp_result`, Punkte wie früher: einer je Auto hinter einem, einer extra für den Sieg.
Die Punkte des alten Rennens (`fx_race_result`) bleiben unberührt und fließen nicht ein.

## Ergebnisse
Eine Zeile je Rennen und Mensch in `obs.race_gp_result`. Rundenzeiten misst der Dienst selbst. `best_s` bleibt leer, wenn das Rennen nicht
gewertet wurde oder die KI einen Teil gefahren ist; solche Zeiten stehen in keiner Bestenliste. Eine Runde, in der das ganze Auto neben der
Strecke war (`CUT` in `race_srv/track.py`), zählt im Rennen, aber nicht als Bestzeit. Als unmöglich gilt eine Runde unter 90 % der gerechneten
Bestrunde (`MARGIN`); dann ist das Rennen ungültig.

**Rekord-Meldung:** Beim Start liest der Dienst Strecken- und Klassenrekord (`results.tops`). Fällt einer, trägt das Ereignis `lap` `rec: track|class`;
Spiel und OBS-Übertragung zeigen „New track record“ bzw. „New class record“. `cut: true` heißt: schnell genug, aber neben der Strecke.

**Einzelrennen:** Der Browser meldet jede Runde ohne Extras und Waffen an `POST /race/records` (`{track, car, time, cut}`, nur `/race/`, nicht im Raum).
Gespeichert wird die beste je Fahrer, Strecke und Auto als Zeile mit `status = 'solo'`. Niemand prüft diese Zeiten, deshalb stehen sie in einer eigenen
Liste („Solo lap records“, `?solo=1`) und zählen nicht für Rekorde aus Rennen oder die Wertung.

## Prüfen
- `python3 -m pytest tests/fx/test_race_net_room.py tests/fx/test_race_net_arms.py tests/fx/test_race_net_server.py tests/fx/test_race_net_views.py tests/fx/test_race_net_live.py tests/fx/test_race_net_reserve.py tests/fx/test_race_gp.py tests/fx/test_race_gp_shop.py tests/app/test_race_gp.py`
  (die letzte Datei braucht `OBS_KIT_PG_DSN_TEST`, sonst wird sie übersprungen)
- `node scripts/check_race_zone.mjs [Modellordner] [Zufallsstart]` – Redzone, Kisten und Powerups: Krater, Einschlag, Schub und ein Feld aus sechs KI-Autos.
- `node scripts/check_race_guns_net.mjs [Sekunden] [Klasse]` – Waffen: startet den Testserver, zwei Rechner fahren gegeneinander und müssen am Ende dasselbe sehen.
- `node scripts/check_race_net.mjs [ping|contact|drop]` – mehrere Rechner mit eigener Physik, dazwischen 80 ms Ping, Streuung und Hänger.

## Deploy Schritt für Schritt
Erst nach ausdrücklicher Freigabe. Server `S=root@31.70.95.217`, Schlüssel `~/.ssh/obskit`, Verzeichnis `/opt/obs-stream-kit`.

1. **Lokal prüfen:** `node scripts/build_race_net.mjs --check` und die Tests oben. Committen, pushen. `assets/sounds/race/` und
   `race/assets/dm-sans.woff2` müssen im Commit sein.
2. **Modelle übertragen** (`data/` ist nicht im Repo). Am 2026-12-28 waren es 22 Dateien, rund 55 MB (20 Fahrzeuge, 2 Fahrerfiguren); Stand
   abfragen mit `du -cb data/race/*.glb | tail -1`. Nur `.glb`, `.webp` und `.avif`, nie das ganze Verzeichnis: daneben liegen Testschlüssel und Protokolle.
   `rsync -tv --chmod=F644 --chown=obskit:obskit -e "ssh -i ~/.ssh/obskit" data/race/*.glb data/race/*.webp data/race/*.avif $S:/opt/obs-stream-kit/data/race/`
   (vorher `mkdir -p data/race` auf dem Server; kein `--delete`). `-t` erhält die Zeitstempel, daran hängt der Zwischenspeicher.
3. **Tabelle anlegen**, nach dem Pull aus Schritt 4 oder mit kopierter Datei:
   `cd /opt/obs-stream-kit && LC_ALL=C sudo -u postgres psql -d obs_stream_kit -v ON_ERROR_STOP=1 -1 < core/schema_race_gp.sql`
   Die Migration ist wiederholbar, ändert keine vorhandene Tabelle und vergibt die Rechte an `obs_stream`.
4. **Code:** `git status` ansehen (auf dem Server gibt es absichtlich geänderte Dateien, nie `reset --hard`), dann `git pull --ff-only`.
5. **Dienst:** `cp docs/race-systemd.service.example /etc/systemd/system/obs-race.service && systemctl daemon-reload && systemctl enable --now obs-race`
   (braucht das Paket `websockets>=13`). `journalctl -u obs-race -n 20` muss `race service on 127.0.0.1:9012` zeigen.
6. **nginx:** die beiden Blöcke aus `docs/race-nginx.conf.example` in den server-Block von stream-overlay.com, `nginx -t && systemctl reload nginx`.
7. **Neu starten:** `systemctl restart obs-api obs-stream-kit`.
8. **Prüfen:**
   - `curl -sI https://stream-overlay.com/race/a/models/m3.glb` → 200, `model/gltf-binary`
   - `curl -s -o /dev/null -w '%{http_code}' https://stream-overlay.com/race/a/models/dev-key.pem` → 404
   - `/race/` als Admin öffnen, „Host multiplayer“, Raum betreten, 1 Runde fahren, „Records“ zeigt die Zeit
   - den Link in einem privaten Fenster öffnen und mit einem zweiten Twitch-Konto anmelden: Rücksprung in den Raum, nur freie Autos wählbar
9. Streamer.bot einrichten (oben).

**Rückweg.** Schnell und ohne Code: die beiden nginx-Blöcke entfernen, `systemctl reload nginx`, `systemctl disable --now obs-race`. Die Seiten
melden dann „The race server is offline“, `/race/` ist weiter für den Admin erreichbar. Vollständig: den Commit mit `git revert` zurücknehmen,
pushen, `git pull --ff-only`, `systemctl restart obs-api obs-stream-kit`. Tabelle und Modelle dürfen liegen bleiben, das alte Spiel benutzt
sie nicht; löschen nur bewusst: `DROP TABLE obs.race_gp_result;` und `rm data/race/*.glb`.
