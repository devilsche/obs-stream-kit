# obs-stream-kit

Komplettes OBS Stream-Overlay-Set als statische HTML/CSS/JS Browser-Sources.

Purple/Gold Entry-Style — generisch nutzbar für jeden Twitch-Streamer mit
PUBG-Stats-Backend. Trage deine Daten in `.secrets` und `config/pubg.json`
ein, und das Repo läuft sofort für deinen Account.

---

## Schnellstart

1. Repo klonen
2. **Twitch + PUBG konfigurieren:**
   - `.secrets.example` → `.secrets` kopieren, ausfüllen
     (Twitch Client-ID/Secret, Twitch-Channel, PUBG-API-Key)
   - `config/pubg.example.json` → `config/pubg.json` kopieren, eigenen
     PUBG-Nickname + Plattform eintragen
3. PUBG-DB initialisieren + Cold-Start:
   ```bash
   python serve.py --init-pubg-db
   python serve.py --pubg-cold-start
   ```
4. Server starten: `python serve.py`
5. `assets/logo.png` mit deinem Logo ersetzen
6. In OBS: **Browser-Source** hinzufügen → URL `http://localhost:8080/widgets/...`
7. Browser-Source-Größe wie unten angegeben einstellen
8. Alerts/Widgets: Streamer.bot konfigurieren für URL-Parameter + Source-Sichtbarkeit

---

## Szenen

Alle Szenen sind **1920×1080 Fullscreen-Overlays**. In OBS einfach als Browser-Source mit diesen Maßen anlegen.

| Datei | Beschreibung | OBS Browser-Source |
|-------|-------------|--------------------|
| `overlays/starting-soon.html` | Animierte Warteszene (looped) | 1920×1080 |
| `overlays/brb-pause.html` | Pause mit automatischem Twitch Clip-Player | 1920×1080 |
| `overlays/stream-ending.html` | Animierte Abschlussszene | 1920×1080 |
| `overlays/gameplay.html` | Gameplay Overlay (transparenter Hintergrund mit Sparkles) | 1920×1080 |
| `overlays/just-chatting.html` | Fullscreen-Kamera mit Chat-Bereich, Blitz-Arcs und Sparkles. `frame=depth`: statt des Blitz-Rahmens der Depth Frame (3D, Komet, Chat-Emotes; gleiche Befehle wie die Webcam-Frame-Karte, Emotes knallen hier seitlich an den Rahmen, weil oben kein Platz ist), dazu `comet`, `emotes`, `alerts`, `demo`, `border`, `layer` (`under` = nur Hinteres + Rahmen; dann die Seite unter die Kamera legen und eine zweite Quelle `widgets/webcam-frame-depth.html?x=58&y=54&width=972&height=972&layer=front` deckungsgleich darüber – so fliegt der Komet hinter dir). `frame=none`: kein Rahmen, z. B. für den Depth Frame als drei eigene Quellen (`x=58&y=54&width=972&height=972`) | 1920×1080 |

Starting Soon, BRB und Ending teilen sich eine Kulisse (`js/scene-stage.js`, WebGL): eine Landschaft aus Lichtpunkten, am Horizont Licht in den Farben des Themes. In Starting Soon geht es langsam auf, in Ending unter; über dem Titel sammelt sich ein Zeichen aus Punkten (Play, Tasse, Herz). Gezeichnet werden 30 Bilder je Sekunde, `?fps=` ändert das. Ohne WebGL bleibt der Farbverlauf.

### Starting Soon

Animierter Titel mit Glow-Effekt. Fadet ein, hält, fadet aus — loopt automatisch.

| Parameter | Default | Beschreibung |
|-----------|---------|--------------|
| `hold` | `20` | Sekunden, die der Text sichtbar bleibt |
| `start` | — | Countdown bis zu einer Uhrzeit am OBS-Rechner, z. B. `start=20:00` („Stream starts in 12:34“, danach „Starting any second now“) |
| `in` | — | Countdown in Minuten ab dem Laden der Szene, z. B. `in=10`; `start` geht vor |
| `pause` | `10` | Sekunden zwischen zwei Clips (gleichbedeutend mit `countdown`; gilt für alle drei Szenen) |

### BRB / Pause

Automatischer Twitch Clip-Player mit Countdown-Overlay und BRB-Animation.

> **Wichtig:** Benötigt einen lokalen Server (`python3 -m http.server 8080`) — funktioniert NICHT als lokale Datei. Siehe [docs/brb-setup.md](docs/brb-setup.md) für die vollständige Anleitung.

| Parameter | Pflicht | Default | Beschreibung |
|-----------|---------|---------|--------------|
| `clips` | nein | — | Manuelle Clip-Slugs (kommagetrennt); überschreibt den Server-Abruf |
| `count` | nein | `100` | Anzahl Clips (max 100) |
| `countdown` | nein | `5` | Countdown-Sekunden zwischen Clips |
| `endHold` | nein | `1.5` | Sekunden, die der letzte Frame nach Clip-Ende stehen bleibt, bevor ausgeblendet wird |
| `sound` | nein | – | `0` = Clips immer stumm. Ohne den Parameter laufen sie mit Ton; scheitert das Audiogerät (Fehler oder Hänger), spielen sie stumm weiter |

Im Server-Betrieb werden die Clips server-seitig über `/s/<token>/api/twitch/clips` geladen — der Twitch-Channel und die App-Credentials des Tenants bleiben am Server, das Client-Secret landet **nie** im Browser. Der `clips`-Parameter schränkt den Abruf auf die genannten Slugs ein (`?slugs=…` am selben Endpoint); auch dieser Modus braucht den Server, weil nur er die abspielbaren Clip-URLs holen kann.

**Features:**
- Clips werden automatisch von der Twitch API geladen und zufällig abgespielt
- Wiedergabe als natives `<video>` (kein Twitch-iframe) — dadurch kein
  „Start Watching"-Interstitial bei Kanälen mit Content Classification Labels
- Weitergeschaltet wird am tatsächlichen Clip-Ende (`ended`), nicht per Timer —
  kein zu früher Countdown mehr, wenn ein Clip verzögert startet
- Läuft Autoplay mit Ton in einem normalen Browser-Tab nicht an, spielt der Clip
  stumm weiter statt zu warten; in OBS bleibt der Ton erhalten
- Meta-Bar unter dem Video zeigt Clip-Titel, Datum und Views
- Countdown-Overlay mit Boom-Drop-Effekt (3/2/1) zwischen Clips
- BRB-Text mit Wave-Pulse-Animation + BE/RIGHT/BACK Stamp-Wechsel

### Szenen-Setup in OBS

- Jede Szene als eigene OBS-Szene anlegen
- Browser-Source: `Breite: 1920`, `Höhe: 1080`
- Hintergrund ist transparent — Szenen liegen über Game-Capture oder Kamera
- BRB-Szene: **Audio über OBS steuern** aktivieren für Clip-Sound

---

## Widgets

Widgets sind kleinere Elemente, die unabhängig positioniert werden können. Die Browser-Source muss **größer als der sichtbare Inhalt** sein, damit Effekte (Glow, Sparkles) nicht abgeschnitten werden.

### Logo

| | |
|-|-|
| **Datei** | `widgets/logo.html` |
| **Beschreibung** | Animiertes Logo mit Streifen-Animation (Aufbau → Abbau → Knight Rider → Loop) |
| **Interner Canvas** | 400×152 |
| **OBS Browser-Source** | Frei wählbar — OBS skaliert automatisch |

> **Skalierung:** Der interne Canvas ist 400×152px. Die **OBS Browser-Source-Größe** bestimmt, wie groß das Logo auf dem Stream erscheint. OBS skaliert den Inhalt proportional runter. Für ein kleines Sender-Logo in der Ecke z.B. **200×76** oder **150×57** einstellen. Für ein großes Logo **400×152** oder mehr.

| Gewünschte Logo-Höhe | OBS Browser-Source |
|-----------------------|--------------------|
| ~60px | **158×60** |
| ~76px | **200×76** |
| ~100px | **263×100** |
| ~152px (Original) | **400×152** |

**URL-Parameter:**

| Parameter | Default | Beschreibung |
|-----------|---------|-------------|
| `width` | `400` | Interner Canvas-Breite in px (ändert Rendering-Auflösung, nicht OBS-Größe) |
| `pause` | `10` | Pause zwischen Loops in Sekunden |
| `speed` | `200` | Millisekunden pro Streifen-Step |
| `lines` | `logo_lines_blue_t.png` | Streifen-Bild in `assets/` — austauschbar für andere Logos |
| `text` | `logo_text_luckor_hd.png` | Text-Bild in `assets/` — austauschbar für andere Logos |
| `glow` | *(lila↔gold)* | Glow-Farbe: `purple`, `gold`, oder Hex-Code (`#ff0000`) |

**Beispiele:**
- `widgets/logo.html?pause=15` → Standard-Logo, 15s Pause
- `widgets/logo.html?glow=purple` → nur lila Glow
- `widgets/logo.html?glow=#00ccff&lines=sponsor_lines.png&text=sponsor_text.png` → anderes Logo mit eigenem Glow

**Logo 3D** (`widgets/logo-3d.html`, WebGL/three.js): dasselbe Logo in Teilen – das Streifenbild wird beim Laden in zusammenhängende Flächen zerlegt und jede Fläche als eigener 3D-Körper mit Fase und Metallglanz neu gebaut (Form aus den Pixelkanten, Farbe aus dem Kern), das Textbild in Buchstaben. Die Buchstaben werden nach zusammenhängenden Flächen getrennt (nicht nach Spalten, damit kursive, sich überlappende Buchstaben nicht angeschnitten werden), ihr Umriss samt Löchern (o, R, D) wird nachgezeichnet und als Chromkörper (Tiefe ≈ 12 % der Buchstabenhöhe, weiche Normalen bis 40°) direkt hinter die Vorderseite gelegt. Die Vorderseite ist exakt das Originalbild, die Schrift sieht von vorn also aus wie im Logo; beim Drehen und Fallen sieht man die Flanken. Gerendert wird in zwei Durchgängen (erst Streifen, dann Buchstaben), damit die Buchstaben immer vorn liegen. Klappt die Trennung nicht, gibt es die alten flachen Buchstaben nach Spalten. **Logo-Cut-Editor** (`tools/logo-cut.html`, Admin, unter Tools): Umrisse der Buchstaben und Streifen über dem Bild von Hand bearbeiten – Punkte ziehen, Doppelklick auf eine Kante fügt einen Punkt ein, `Entf` löscht, Pfeiltasten schieben, Teile neu zeichnen, Löcher (o, R, D), „Fewer points“, Rückgängig. Gespeichert global in `data/logo-cuts.json` je Bilddatei (`POST /app/api/logo-cuts`, `DELETE /app/api/logo-cuts/<datei>`); Logo 3D holt sie über `/s/<token>/api/fx/logo/cuts.json` und nimmt sie statt der Automatik (`?cuts=0` erzwingt die Automatik). Die Zerlegung steckt für beide in `js/logo-split.js`. Der weiche Schlagschatten im Textbild (reines Schwarz, halbdeckend) wird herausgelöst und dient nur noch als Vorlage (Versatz, Deckkraft): Jeder Buchstabe bekommt einen eigenen Schatten aus seiner eigenen Form (schwarz, weichgezeichnet), der hinter ihm hängt, nach der Landung einblendet und deckungsgleich mitdreht und mithüpft. Buchstaben und Schatten liegen immer vor den Streifen, auch wenn die sich drehen. Die Streifen sind dicke Körper (Tiefe ≈ 16 % der Logohöhe); das Logo steht fest und kaum geneigt. Ablauf: Die Streifen stellen sich einzeln von links nach rechts aus dem Liegen auf, die Buchstaben fallen beim Start mit Salto herein, wippen kurz, ein Glanz läuft durch. Die Streifen bleiben `pause` s stehen (Standard 10), kippen dann einzeln rückwärts von rechts nach links nach hinten weg und bauen sich nach kurzer Lücke (0,6 s) gleich wieder auf – also meist da, nur kurz weg. Kein Lauflicht, kein Drehen der Streifen um sich selbst. Das Logo steht fest, ohne Hin- und Herwippen. Bei Alerts startet alles neu. Parameter: `lines`, `text` (wie oben), `pause` (Standard 10), `speed` (ms je Streifen, Standard 200), `idle` (`loop`|`off` – off: nach dem ersten Aufbau stehen bleiben), `intro` (1|0), `alerts` (1|0), `glow` (Standard `off`; `theme`|`purple`|`gold`|Hex für einen ovalen Schein dahinter). Größe = Browser-Source (z. B. 800×304), das Logo passt sich ein. Lässt sich ein Bild nicht zerlegen, wird es als Ganzes animiert; bei „Bewegung reduzieren“ nur Einblenden.

### Webcam-Rahmen

| | |
|-|-|
| **Datei** | `widgets/webcam-frame.html` |
| **Beschreibung** | Standalone Cam-Rahmen mit Blitz-Arcs und Sparkles auf transparentem Hintergrund |
| **Standard-Cam** | 400×225 |

**OBS Browser-Source Größe berechnen:**
Die Browser-Source muss ca. **100px breiter** und **100px höher** als die Cam-Größe sein, damit die Blitz-Arcs und Sparkles Platz haben.

| Cam-Größe (Parameter) | OBS Browser-Source |
|------------------------|--------------------|
| 400×225 (Default) | **500×325** |
| 425×240 | **525×340** |
| 500×280 | **600×380** |
| 640×360 | **740×460** |

**URL-Parameter:**

| Parameter | Default | Beschreibung |
|-----------|---------|-------------|
| `width` | `400` | Breite des Cam-Bereichs in px |
| `height` | `225` | Höhe des Cam-Bereichs in px |

**OBS-Setup:**
1. Webcam-Source in OBS anlegen (z.B. 400×225) und positionieren
2. Browser-Source mit `webcam-frame.html` **darüber** legen (Größe = Cam + 100×100)
3. Rahmen-Source so ausrichten, dass das Cam-Cutout (50px Innenabstand) exakt über der Cam liegt

**Beispiel:** `widgets/webcam-frame.html?width=500&height=280` → Browser-Source auf **600×380** setzen


### Webcam-Rahmen Energie (WebGL)

`widgets/webcam-frame-energy.html` – Energierand um die Kamera: fließendes Plasma in Theme-Farben, zwei Lichtkometen laufen um den Rahmen, die Kamera selbst bleibt frei. Bei jedem Alert (liest dieselben Befehle wie die Alert-Sources mit) flammt der Rand auf und eine Lichtwelle läuft von oben Mitte einmal herum; Raid, Giftsub, Bits und Tips stärker. Theme-Wechsel ohne Neuladen. Browser-Source = Kamera + 2 × `pad` (Standard 50 px wie beim alten Rahmen), der Schein endet weich vor dem Rand. URL: `width`/`height` (Kamera, Standard: Quelle minus Rand), `pad`, `radius` (Ecken, Standard 10), `speed` (0.2–3), `alerts=0` (keine Reaktion), `demo=1` (alle 6 s ein Test-Alert). Bei „Bewegung reduzieren“ fließt es langsamer.


### Webcam-Rahmen Depth (WebGL, 3D, Chat-Emotes)

**Eine Karte für alle Rahmen:** Im Dashboard gibt es nur noch „Webcam Frame“ mit dem Schalter **Style** (Classic, Energy, Depth); die Schalter passen sich dem Style an. `widgets/webcam-frame.html?style=energy|depth` leitet auf `webcam-frame-energy.html` bzw. `webcam-frame-depth.html` weiter (Parameter bleiben), alte URLs funktionieren weiter.

`widgets/webcam-frame-depth.html` – 3D-Rahmen (Metall in Theme-Farbe, Akzentkante) als **Vollbild-Quelle** in Szenengröße; die Kamera liegt bei `x`, `y`, `width`, `height` (leer = unten rechts, 29 % breit, 16:9). Ein Lichtkomet kreist um den Rahmen, mal hinter, mal vor dir. **Chat-Emotes** fliegen vom Bildrand heran, knallen an den Rahmen (Funken, Lichtblitz, der Rahmen federt), bleiben auf der Oberkante liegen; `stack` begrenzt den Stapel (das älteste rutscht ab), `max` die Zahl auf dem Bildschirm. `!shake` wirft alle ab, Alerts lassen den Rahmen aufleuchten.

**Tiefe (du ragst aus dem Rahmen):** dieselbe URL dreimal mit `layer=back`, `layer=frame`, `layer=front`; in OBS von unten nach oben: Back → Kamera (aufs Fenster zugeschnitten) → Frame → Kopie der Kamera mit NVIDIA-Hintergrundentfernung (weniger zugeschnitten, damit der Kopf über den Rahmen ragt) → Front. Alle Ebenen rechnen mit der Serverzeit und denselben Befehlen (Start 1,3 s nach dem Befehl), deshalb passen Komet und Emotes zusammen. `layer=all` (Standard) zeigt alles in einer Quelle. `layer=under` = Back + Frame in einer Quelle unter der Kamera, dann nur noch Front darüber (praktisch, wenn die Kamera in einer OBS-Gruppe liegt – per WebSocket lassen sich keine Quellen in Gruppen anlegen).

**Befehle** (`/s/<token>/api/fx/frame`): `cmd=emotes&urls=<Bild-URLs>` (oder `ids=<Twitch-Emote-IDs>`; höchstens 5 je Nachricht, nur Twitch/7TV/FFZ – BTTV erlaubt kein CORS) und/oder `emoji=<Text mit Emojis>` (Windows-Emojis aus der Nachricht; ZWJ-Folgen, Hautton und Flaggen bleiben zusammen, gezeichnet mit der Emoji-Systemschrift). Emotes liegen sichtbar auf (Kontakt 3 px außerhalb ihres Radius, sie werden 2R+4 groß gezeichnet). In OBS gehört die Front-Ebene (Emotes, vorderer Komet) über die Wetter-Ebene, sonst verschwinden liegende Emotes hinter Schnee und Blumen. Bewegte Emotes (animierte Twitch-GIFs, 7TV-/FFZ-WebP) laufen mit: `ImageDecoder` zerlegt sie in Einzelbilder (höchstens 120), die im Takt ihrer Bilddauer auf die Textur gemalt werden; ohne `ImageDecoder` bleibt es beim Standbild. Weiter: `cmd=shake`, `cmd=flash`. Streamer.bot: Aktion auf **Chat Message** mit „Execute C# Code“ (Code auf der Dashboard-Karte, setzt `%emoteUrls%` und `%emojiText%`, Nachrichten ohne beides brechen ab) und danach **Fetch URL** `…/api/fx/frame?cmd=emotes&urls=%emoteUrls%&emoji=%emojiText%`.

Parameter: `layer`, `frame` (1|0 – ohne Rahmen: Komet kreist um die Kamera, Emotes landen auf dem Bildboden, z. B. für eine Kamera „am Boden“), `x`, `y`, `width`, `height`, `border` (26), `radius` (14), `comet` (1|0), `emotes` (1|0), `max` (40), `stack` (14), `alerts` (1|0), `speed`, `demo=1` (Emotes zum Ausprobieren). Emotes und Komet blenden am Bildrand weich aus. Ist über der Kamera kein Platz (Kamera reicht bis an den oberen Bildrand), knallen die Emotes seitlich an den Rahmen und fallen herunter.
### Welcome-Widget

| | |
|-|-|
| **Datei** | `alerts/welcome.html` |
| **Beschreibung** | Fullscreen-Alert für Erstbesucher im Chat — Name-Box mittig, Sparkles, Pop-Burst; dazu die **Disco**: Spiegelkugel in WebGL (`js/disco-ball.js`, Kacheln mit Studio-Spiegelung, farbige Lichter in den Theme-Farben, Funkeln; fährt an der Schnur herein und am Ende wieder hoch), Lichtpunkte über das Bild und glänzendes Konfetti in Theme-Farben (Rand weich ausgeblendet). Ersetzt die früheren OBS-Quellen „Discokugel“ (GIF), „Konfetti“ (1-GB-Video mit Chroma-Key) und „Magic Beat“. |
| **Interner Canvas** | 1920×1080 |
| **OBS Browser-Source** | 1920×1080 (Fullscreen) |

**URL-Parameter:**

| Parameter | Default | Beschreibung |
|-----------|---------|--------------|
| `name` | `NewViewer42` | Angezeigter Username |
| `duration` | `10` | Sekunden bis zum Ausblenden (Kugel fährt hoch, alles blendet aus) |
| `disco` / `lights` / `confetti` | `1` | Disco-Kugel, Lichtpunkte, Konfetti einzeln abschalten (`0`); im Wartemodus als Häkchen im Dashboard (Stream → Welcome → *Show*) |

**Ton:** eingebaut „Magic Beat“ (`assets/alert-sounds/welcome.mp3`, 20 %, blendet mit dem Alert aus), eigene MP3 wie bei allen Alerts im Dashboard.

**Streamer.bot:** „Welcome - Effect“ schickt nur `…/api/fx/alert?cmd=welcome&name=%user%` an den Wartemodus (`alerts/live.html`); kein Ein-/Ausblenden einzelner Quellen mehr.

**Beispiel:** `alerts/welcome.html?name=NeuerChatter`

### Info-Widgets

Kompakte Browser-Sources, die frei in OBS positioniert werden können. Die Widgets zeigen sich sofort an — **Ein-/Ausblenden über OBS-Source-Transitions** (Slide, Fade, etc.) steuern.

| Datei | Beschreibung | Farbe | Interner Canvas | OBS Browser-Source |
|-------|-------------|-------|-----------------|---------------------|
| `widgets/latest-follower.html` | Name-Box | Gold | 500×100 | **500×100** |
| `widgets/latest-sub.html` | Name-Box | Lila | 500×100 | **500×100** |
| `widgets/latest-tip.html` | Name + Betrag | Gold | 500×100 | **500×100** |
| `widgets/subgoal.html` | Fortschrittsbalken | Lila | 500×120 | **500×120** |

> **Dimensionen:** Die Widget-Box ist ~450×70px (Subgoal ~450×90px). Der Canvas ist etwas größer (500×100/120), damit Glow-Effekte und Sparkles nicht abgeschnitten werden. Du kannst die OBS-Source auch kleiner machen, um die Widgets zu verkleinern — OBS skaliert proportional.

**OBS-Setup:**
1. Browser-Source hinzufügen → Größe wie oben einstellen
2. Source frei auf dem Canvas positionieren (z.B. linker Rand, untere Ecke, etc.)
3. **Show Transition** auf der Source einstellen: Rechtsklick → Show Transition → z.B. *Slide* oder *Fade*
4. Source per Streamer.bot ein-/ausblenden — OBS übernimmt die Animation

**URL-Parameter:**

| Widget | Parameter | Default | Beschreibung |
|--------|-----------|---------|-------------|
| latest-follower | `name` | `GamerDude42` | Angezeigter Name |
| latest-sub | `name` | `SubHero99` | Angezeigter Name |
| latest-tip | `name` | `GenPlayer` | Angezeigter Name |
| latest-tip | `amount` | `5,00 €` | Betrag |
| subgoal | `title` | `Sub Goal` | Angezeigter Titel (z.B. „Next Stream-Goal") |
| subgoal | `current` | `23` | Aktuelle Subs |
| subgoal | `goal` | `50` | Ziel-Subs |
| tipgoal | `title` | `Tip Goal` | Angezeigter Titel (z.B. „Neuer Gaming-Stuhl") |
| tipgoal | `current` | `0` | Aktueller Betrag (Komma oder Punkt als Dezimaltrenner) |
| tipgoal | `goal` | `100` | Ziel-Betrag |
| tipgoal | `currency` | `€` | Währungssymbol |
| tipgoal-banner | `title` / `current` / `goal` / `currency` / `dock` | wie oben | 600×180: Karte in Theme-Farben mit Spardose, Betrag und Prozent, darunter eine Glasröhre mit Flüssigkeit (WebGL: wackelnde Front, Bläschen, Glanz). Beim Laden zählt der Betrag hoch; ab 100 % schimmert die Röhre und die Spardose wird zum Konfetti-Symbol. Ohne WebGL bleiben Karte und Zahlen. |

---

## Alerts

Alerts sind **1920×1080 Fullscreen-Overlays** mit einmaliger Animation.

| Datei | Typ | OBS Browser-Source | Parameter |
|-------|-----|--------------------|-----------|
| `alerts/follow.html` | Herz aus Lichtpunkten über schmaler Tafel | 1920×1080 | `?username=X&message=Y` |
| `alerts/sub.html` | Center-Stage (Purple) | 1920×1080 | `?username=X&message=Y` |
| `alerts/resub.html` | Center-Stage (Purple) | 1920×1080 | `?username=X&months=N&message=Y` |
| `alerts/bits.html` | Center-Stage (Gold) | 1920×1080 | `?username=X&amount=N&message=Y` |
| `alerts/giftsub.html` | Paket aus Lichtpunkten, platzt zur Anzahl (ein einzelnes wird ein Stern; ab 5 „Multi gift!“, ab 15 „Sub bomb!“) | 1920×1080 | `?username=X&amount=N&tier=1\|2\|3\|prime&total=N` |
| `alerts/raid.html` | Punkte strömen von beiden Seiten herein und bilden die Zuschauerzahl | 1920×1080 | `?username=X&viewers=N` |

> **GiftSub-Skalierung:** je nach `amount` wird der Alert unterschiedlich gross:
> - **1–4 Gifts** → Standard-Alert (weisser Text, 25 Partikel)
> - **5–14 Gifts** → groesserer Text ("Multi Gift!"), 45 Partikel
> - **15+ Gifts** → **SUB BOMB!** — XL-Text, Gold-Akzent, 70 Partikel, breiter Divider
>
> **`total`**: optionaler Parameter für kumulative Gesamt-Gifts des Users. Wenn gesetzt (> 0), wird unten „Insgesamt X Subs verschenkt" angezeigt. In Streamer.bot ggf. als `%totalSubsGifted%` oder ähnliche Variable verfügbar.

> **Follow, Gift Sub, Raid:** gemeinsamer Ablauf in `js/alert-swarm.js`, Lichtpunkte in `js/swarm.js` (WebGL, 1.500 bis 6.000 Punkte), Aussehen in `alerts/_swarm.css`. Das Spiel wird nicht abgedunkelt, zum Bildrand verblassen alle Punkte, Farben und Schrift folgen dem Theme. `?pos=center` setzt den Alert in die Bildmitte. Bei „Bewegung reduzieren“ steht die Form sofort da.
>
> **Ton je Alert (Dashboard):** Unter Stream → Alert-Karte → **Sound** lassen sich bis zu **3 MP3** je Alert hochladen (höchstens 20 s und 2 MB, die Länge prüft der Server selbst, `overlay_app/alert_sounds.py`). Der Alert spielt beim Erscheinen zufällig einen davon, nie zweimal hintereinander denselben, und blendet ihn zum Ende (`duration`) aus (`js/alert-sound.js`). Lautstärke je Alert im Dashboard, `?volume=` in der URL wirkt als Faktor, `?sound=0` schaltet stumm. Ablage: `data/alert-sounds/<tenant>/<alert>/<id>.mp3`, Verzeichnis in `settings['alert_sounds']`, Auslieferung nur über die Token-URL (`/s/<token>/alert-sounds/<alert>/<id>.mp3`). In OBS **Audio über OBS steuern** aktivieren. Streamer.bot braucht dann kein „Play Sound“ mehr. **Eingebauter Ton:** Der Follow-Alert hat einen Standard-Ton im Projekt (`assets/alert-sounds/follow.mp3`, „followalit“), der spielt, solange kein eigener hochgeladen ist; Lautstärke „Off“ schaltet ihn ab.

### Alerts im Wartemodus (empfohlen)

**Eine** Quelle für alle Alerts: `alerts/live.html` (1920×1080), in OBS **dauerhaft sichtbar**, im Leerlauf durchsichtig. Streamer.bot setzt keine URLs mehr und blendet nichts ein oder aus, es schickt nur das Ereignis per **Fetch URL**:

`/s/<token>/api/fx/alert?cmd=follow&username=%user%` (`cmd`: `follow`, `sub`, `resub`, `giftsub`, `bits`, `raid`, `donation`, `welcome`; Parameter wie bei den einzelnen Alert-Seiten: `username`, `name`, `message`, `tier`, `amount`, `months`, `total`, `viewers`; Freitext wird bereinigt, `fx/commands.py`).

- **Warteschlange:** Mehrere Ereignisse laufen nacheinander (höchstens 25, bei einer Flut fällt das älteste raus), keins überschreibt das vorige.
- **Dauer und Ton je Alert im Dashboard** (Stream → Alert → *Sound & timing*): Die Dauer zählt ab dem Erscheinen des Alerts. Eine Regel für längere Töne: Häkchen „keep the alert on screen until the sound ends“ verlängert den Alert auf die Tonlänge, ohne Häkchen blendet der Ton mit dem Alert aus (Standard: verlängern). Ton und Animation starten immer gemeinsam. Gilt im Wartemodus, in der einzelnen Alert-Quelle und in der Dashboard-Vorschau gleich (`js/alert-sound.js` läuft als erstes Skript im `<body>` und setzt `?duration=`, bevor die Seite ihren Ausblende-Zeitpunkt liest). Der Host wählt den Ton aus und kennt dessen Länge (`overlay_app/alert_sounds.py`, `window.__ALERT_CFG__`), zeigt den Alert (`alerts/<typ>.html`) in einem Rahmen und hält ihn offen, bis der Ton zu Ende ist. OBS schließt nichts mehr, also wird nichts abgeschnitten.
- Dashboard-Änderungen erreicht eine laufende Quelle innerhalb von 20 s (`/s/<token>/alert-config.json`), ohne Neuladen.
- **Dashboard:** Unter Stream gibt es nur noch die Karte „All alerts (live)“ (die eine OBS-Quelle). Darin Reiter je Alert (Follow, Sub, Resub, Gift Sub, Bits, Raid, Donation, Welcome) mit Ton & Dauer, schaltbaren Teilen, Vorschau und „Send test to OBS“ (schickt ein Beispiel-Ereignis an die laufende Quelle). Die einzelnen Alert-Seiten bleiben als Bausteine, die der Wartemodus anzeigt, und für alte OBS-Setups erreichbar.
- **Memes blockieren keine Alerts:** In Streamer.bot laufen Alerts in der Warteschlange „Automatics“, Memes in „Effects“; in OBS sind Memes eigene Quellen.
- **Platz:** Follow, Sub, Resub, Bits und Donation stehen oben (`alerts/_alerts.css`), damit das Fadenkreuz frei bleibt; `?pos=center` setzt sie in die Bildmitte. Raid und Gift Sub sind bildfüllend.
- `?demo=1` spielt alle 8 s einen Beispiel-Alert.

### Alerts mit Streamer.bot einrichten

Die Alert-Dateien sind statisches HTML — sie brauchen **Streamer.bot** als Brücke zwischen Twitch-Events und OBS.

**So funktioniert der Ablauf:**

```
Twitch Event (Follow, Sub, Bits, ...)
  → Streamer.bot empfängt das Event mit Daten (Username, Betrag, etc.)
  → Streamer.bot setzt die URL der OBS Browser-Source mit den richtigen Parametern
  → Streamer.bot blendet die Source ein
  → Alert-Animation spielt ab
  → Streamer.bot blendet die Source nach X Sekunden wieder aus
```

**Schritt für Schritt:**

1. **OBS vorbereiten:**
   - Eine Browser-Source `Alert` anlegen (1920×1080)
   - Lokale Datei erstmal auf irgendeinen Alert setzen (z.B. `alerts/follow.html`)
   - Source auf **unsichtbar** stellen (Auge-Icon aus)

2. **Streamer.bot → OBS verbinden:**
   - In Streamer.bot unter *Stream Apps* → *OBS* die WebSocket-Verbindung einrichten

3. **Action pro Alert-Typ erstellen:**
   Für jeden Alert (Follow, Sub, Bits, etc.) eine Streamer.bot Action anlegen mit diesen Sub-Actions:

   | # | Sub-Action | Was sie tut |
   |---|-----------|-------------|
   | 1 | **OBS Set Browser Source URL** | URL auf den Alert setzen, z.B.: `file:///pfad/zum/repo/alerts/follow.html?username=%user%` |
   | 2 | **OBS Set Source Visibility** | Source `Alert` → **Sichtbar** |
   | 3 | **Delay** | 4–6 Sekunden warten (je nach Alert-Dauer) |
   | 4 | **OBS Set Source Visibility** | Source `Alert` → **Unsichtbar** |

   > `%user%`, `%amount%`, `%message%` etc. sind Streamer.bot Variablen die automatisch aus dem Twitch-Event befüllt werden.

4. **Trigger zuweisen:**
   - Action mit dem passenden Twitch-Event verknüpfen (z.B. *Twitch → Follow* triggert die Follow-Action)

**Beispiel-URLs die Streamer.bot setzt:**

```
alerts/follow.html?username=CoolViewer42
alerts/sub.html?username=SubHero99&message=Hype!
alerts/resub.html?username=OldFan&months=12&message=Ein%20Jahr!
alerts/bits.html?username=CheerKing&amount=500&message=Take%20my%20bits
alerts/giftsub.html?username=GiftGod&amount=5&tier=2&total=42
alerts/raid.html?username=BigStreamer&viewers=150
```

> **Tipp:** Du kannst auch eine eigene Browser-Source pro Alert-Typ anlegen statt eine einzige zu recyclen. Vorteil: mehrere Alerts können gleichzeitig angezeigt werden.

---

## Stingers / Meme-Overlays

Fullscreen-Overlays zum manuellen Auslösen (z.B. per Streamer.bot Hotkey oder Chat-Command). Spielen einmal ab, blenden sich selbst aus.

| Datei | Trigger-Idee | Dauer | OBS Browser-Source |
|-------|--------------|-------|--------------------|
| `stingers/trap.html` | Hotkey bei Bait-Situation | ~3s | 1920×1080 |
| `stingers/crash.html` | Ingame-Unfall / Tod | ~2s | 1920×1080 |
| `stingers/nani.html` | Überraschender Move | ~3s | 1920×1080 |
| `stingers/gg.html` | End-of-Match / Sieg | ~3.3s | 1920×1080 |
| `stingers/noice.html` | Gelungener Play | ~2s | 1920×1080 |
| `stingers/luke.html` | Hund im Bild / Shoutout | ~3.5s | 1920×1080 |
| `stingers/smort.html` | B99-Deadpan-Approval (Holt-Style) | ~2s | 1920×1080 |
| `stingers/cool.html` | B99 nervöse Zustimmung (Jake-Style) | ~3s | 1920×1080 |
| `stingers/over-9000.html` | DBZ-Reaktion (Vegeta-Scouter, mit MP3) — `?level=X` setzt POWER LVL | ~3.5s | 1920×1080 |
| `stingers/kamehameha.html` | DBZ-Energy-Blast (Kame-Hame-HA) | ~4s | 1920×1080 |
| `stingers/super-saiyan.html` | DBZ-Transformation (Goku-Aura-Schrei) | ~3.5s | 1920×1080 |
| `stingers/indeed.html` | Stargate-Deadpan (Teal'c-Twin zu Noice/Smort) | ~3.3s | 1920×1080 |
| `stingers/chevron-locked.html` | Stargate-Aktivierung (Gate-Ring + Kawoosh) | ~4.4s | 1920×1080 |
| `stingers/crying-out-loud.html` | Stargate-Frustration (O'Neill-Catchphrase) | ~3.1s | 1920×1080 |
| `stingers/khan.html` | Star-Trek-Drama (Kirk-Scream, mit MP3) | ~4.1s | 1920×1080 |
| `stingers/make-it-so.html` | Star-Trek-Befehl (Picard + LCARS) | ~3.2s | 1920×1080 |
| `stingers/engage.html` | Star-Trek-Warp-Hype (Picard) | ~3.1s | 1920×1080 |
| `stingers/resistance-futile.html` | Star-Trek-Borg (CRT-Terminal-Look) | ~3.8s | 1920×1080 |
| `stingers/heart.html` | Geheimer Herzschlag (Sparkle-Heart); `?name=%user%&to=%targetUser%&avatar=%targetUserProfileImageUrl%&msg=%rawInput%` (in Streamer.bot vorher „Get User Info for Target“): „<3 @Tim“ zeigt unten Tims Profilbild und Namen, „<3 Text“ den Text, darüber jeweils klein „from Absender“; „<3“ allein wie bisher den Absender | ~5.4s | 1920×1080 |
| `stingers/kickers-remake.html` | Kickers-Intro CSS-Nachbau (Fußballfeld + Ball-Swarm + 2× HURRA + Titel „Die tollen Superzocker") — `?tune=1` fürs Tune-Panel | ~7.7s | 1920×1080 |
| `stingers/sad.html` | `!sad` — Regenwolke mit traurigem Gesicht + Sad Trombone, Titel „sad.“ — `?left=30` linke Wolkenkante in px (Standard 30, 740 = Mitte) | ~4.6s | 1920×1080 |
| `stingers/you-died.html` | `!sad` Souls-Style: schwarzer Balken, roter Serifentext, Gong — `?text=HOPE%20DIED` eigener Text | ~4.7s | 1920×1080 |
| `stingers/motivation.html` | `!sad` Statusbalken fällt 100 → 64 → 21 → 3 %, Stempel „sad.“ — `?label=Skill` eigener Name | ~4.3s | 1920×1080 |

> **Audio:** Stinger mit eigener MP3 binden die Datei via `<audio autoplay>` ein — OBS Browser-Sources spielen das automatisch ab (stelle sicher dass **Audio über OBS steuern** aktiviert ist). Weitere Sounds: Datei in `assets/stingers/` ablegen und im Stinger-HTML per `<audio autoplay src="...">` referenzieren.

> **`?sound=0`:** Stinger ohne eigenen Ton, etwa wenn Streamer.bot den Sound abspielt. Videos (Trap, Kickers) laufen dann stumm und sofort. Ohne Parameter gilt: Hängt die Audio-Ausgabe von OBS, lädt ein Video-Stinger nach spätestens 1,2 s stumm neu und blendet ein.

> **Synthetischer Sound:** `sad`, `you-died` und `motivation` erzeugen ihren Ton per Web Audio im Browser (keine MP3, `js/stinger-kit.js`). `?volume=0.8` (0–1) regelt die Lautstärke, `?sound=0` schaltet stumm, `?tune=1` öffnet das Timing-Panel. Im normalen Browser startet der Ton erst nach einem Klick, OBS spielt ihn direkt. Derselbe Ton liegt fertig als `assets/stingers/sad.wav`, `you-died.wav` und `motivation.wav` — für Streamer.bot: Stinger mit `?sound=0` (Dashboard: Sound → Off) einbinden und in der Action **Play Sound** mit der WAV direkt neben dem Einblenden der Source starten. Die WAVs beginnen beim Stinger-Start, laufen also synchron.

> **Tipp für `!sad`:** Eine Browser-Source sieht das Spiel dahinter nicht und kann es daher nicht entsättigen. Dafür auf der Game-Capture-Source einen Filter **Farbkorrektur** mit Sättigung −1 anlegen (deaktiviert) und in der Streamer.bot-Action per **OBS Set Source Filter State** für die Dauer des Stingers ein- und wieder ausschalten.

### Setup in Streamer.bot

1. Pro Stinger eine Browser-Source in OBS anlegen (1920×1080), **unsichtbar**
2. Streamer.bot Action pro Stinger:
   - **OBS Set Source Visibility** → Source sichtbar
   - **Delay** → Dauer des Stingers (siehe Tabelle)
   - **OBS Set Source Visibility** → Source unsichtbar
3. Action per **Hotkey** oder **Chat-Command** (`!trap`, `!crash`, etc.) triggern

> **Gesamtlautstärke (Dashboard → Settings → Sound):** zwei Regler, „Memes & effects“ und „Alerts“ (Standard 50 %, `core/sound_levels.py`). Der Server injiziert den Wert als `window.__SOUND_LEVEL__`, alle Abspielstellen multiplizieren ihn auf ihre eigene Lautstärke. Die OBS-Regler bleiben auf 100 %, es gibt nichts mehr einzeln in OBS einzustellen.

> **Ton kommt aus dem Meme selbst** (seit 25.11.2026, die Tonprobleme von OBS-Browser-Sources sind behoben): Jedes Meme spielt seine Datei per `<audio data-stinger-autoplay>` synchron zur Animation (`js/stinger-ready.js`). Zeitpunkt über `data-delay` (ms), Lautstärke je Datei über `data-volume` (0–1); `?volume=` in der URL wirkt als Faktor obendrauf. In OBS steht die Quelle auf Lautstärke 100 %, **Audio über OBS steuern** an, Abhören „Monitor und Ausgabe“. Streamer.bot blendet nur noch ein und aus, ohne „Play Sound“.
>
> **Ton-Timing je Meme** (Dashboard-Karte, nur Memes mit Tondatei): `snd=<ms>` verschiebt den Ton gegenüber der Animation (+ = später, − = früher, dann wartet die Animation; −3000 bis 3000), `trim=<ms>` schneidet den Anfang der Tondatei ab (Stille vor der Pointe). Umgesetzt in `js/stinger-ready.js`; Videos zählen zum Bild und laufen mit der Animation. Ein später gelegter Ton muss noch in die OBS-Duration passen. Die synthetischen Memes (Sad, You Died, Motivation) haben keine Tondatei und keine Regler.

---

## Effects

Overlays mit transparentem Hintergrund (1920×1080), liegen in `effects/`. Alle stumm — Ton kommt über Streamer.bot.

| Datei | Beschreibung | Dauer |
|-------|-------------|-------|
| `effects/weather.html` | Wetter: echtes Wetter am eigenen Ort, gefärbt von der K/D der laufenden Session, per Chat zeitweise übersteuerbar, dazu Spektakel (Tsunami, Mega-Blitze, Kugelblitz, Lawine) | Dauerhaft |
| `effects/rain.html`, `effects/snow.html` | alte URLs, leiten auf `weather.html` um (Regen bzw. Schnee fest) — im Dashboard ausgeblendet | — |
| `effects/xmas.html` | Weihnachtsschmuck: Lichterkette, Baum mit Stern, hängende Kugeln, Schneehaufen — alles einzeln schalt- und einstellbar; Follower-Kugeln und Geschenke (Sub, Bits, Raid …) per Streamer.bot, dauerhaft gespeichert | Dauerhaft |
| `effects/autumn.html` | Herbstdeko: Blätterranke mit Lichtern, Ast in der Ecke, fallendes Laub, Laubhaufen, Follower-Kürbisse mit Namen — der Chat recht das Laub weg (Rangliste) oder springt hinein | Dauerhaft |
| `effects/winter.html` | Winterdeko ohne Weihnachten: Eiszapfen, Raureif, Schneedecke, Schneemann (wächst mit Subs), Follower-Mini-Schneemänner — schippen, kratzen, Eiszapfen abbrechen, Schneebälle | Dauerhaft |
| `effects/spring.html` | Frühlingsdeko: Blumenwiese mit Follower-Blumen, Kirschblütenzweig, Bienen und Schmetterlinge — gießen, Unkraut zupfen | Dauerhaft |
| `effects/summer.html` | Sommerdeko: Sonne, Strand mit Follower-Sandburgen, Hitzeflimmern, Abend mit Glühwürmchen — Hitzewelle abkühlen, Eis schmilzt | Dauerhaft |
| `effects/questionmarks.html` | **Fragezeichen** (`!wtf`): Fragezeichen steigen von unten auf und werden dichter, zum Schluss zieht ein großes durch die Mitte; dazu die Akte-X-Musik (`assets/stingers/xfiles.mp3`, blendet am Ende aus). Schrift und Farben aus dem Theme, Wechsel ohne Neuladen. URL: `duration` (Standard 9 s), `count` (Dichte 0.3–2), `sound=0`, `volume`. Ersetzt das alte Greenscreen-Video. | ~9.6s |
| `effects/burst.html` | **Burst**: Explosionen in WebGL (`js/burst.js`), durchsichtig, beliebig viele gleichzeitig, an jeder Stelle. `auto=1`–`12` zündet so viele beim Laden (für Quellen, die OBS nur einblendet). Arten: `explosion` (Unity-Labs-Flipbook mit Rauch), `fireball`, `comic` (KABOOM), `pixel`. Jede Explosion hat Lichtblitz, Druckwelle, Funken mit Schwerkraft (prallen unten ab, Rand weich ausgeblendet), Glut, Rauch und einen im Browser erzeugten Knall. Die Funkenfarbe kommt aus dem Theme. Streamer.bot: `/s/<token>/api/fx/burst?cmd=fire&kind=…&at=center\|random\|topleft…\|x,y&size=0.2–3&count=1–12&name=…`. Mit `name` fliegt der Name mit der Druckwelle mit. URL: `kind`, `size`, `sound`, `volume`, `flash`, `ring`, `sparks`, `smoke`, `demo=1`. Ersetzt das alte Explosions-Video. | – |
| `effects/swirl.html` | **Swirl**: Hintergrund-Wirbel in WebGL (`js/swirl.js`) für Alerts, liegt in OBS **unter** der Alert-Quelle. Ein Komet fliegt eine Spirale um die Bildmitte und zieht ein Lichtband, von seiner Bahn lösen sich Partikel, die wie Rauch verwirbeln (Curl-Noise). Wenn die Alert-Box aufpoppt, blitzt dahinter ein Lens Flare auf (waagerechter Lichtstreif, Kern, Schein, Reflexe; `flare=0` schaltet ihn ab, ersetzt die alten Lens-Flare-Videos). Die Mitte bleibt frei, damit der Alert-Text lesbar bleibt; Farben aus dem Theme (`--theme-accent`, `--theme-primary`), Rand weich ausgeblendet. Streamer.bot, zeitgleich mit dem Alert: `/s/<token>/api/fx/swirl?cmd=play&preset=follow&duration=6`. Mehrere Aufrufe laufen nacheinander ab (höchstens 4 in der Warteschlange). URL: `preset` (vorerst `follow`, weitere Alerts folgen), `duration` (2–15 s), `density` (0.2–2), `flare` (1/0), `sound` (Standard aus, `1` = leises Rauschen), `volume`, `demo=1`. Ersetzt das alte Video `particle-swirl.html`; in OBS liegt die Quelle „Browser - Effects - Swirl“ ganz unten in `[G] Alerts`. | 2–15s |
| `effects/car-burnout.html` | Burnout mit einem echten 3D-Auto (`js/car-burnout.js`, Modelle über `js/toy-cars.js`, Lack/Felgen/Fahrtrichtung aus dem Car editor, Bühne `js/car-stage.js`): bremst von links ins Bild (Nase taucht ein), dreht zwei Donuts um die Vorderachse, heult auf (Aufbau verdreht sich, Auspuffflammen), Burnout auf der Stelle, schießt rechts raus. Qualm als beleuchtete, verwirbelte Wolken (`js/burnout-smoke.js`), die am Boden kriechen und Licht von Rückleuchten, Scheinwerfern, Unterbodenlicht und Flammen annehmen; Räder mit Bewegungsunschärfe, Gummifetzen, Funken, Gummispuren mit Profil, echter Schatten, Rück- und Bremslichter, Kamera geht leicht mit. Der Aufbau federt über den Rädern. Ablauf 14 s nach der echten Uhr; bei wenig Leistung weniger Qualm, am Bildrand läuft alles weich aus. `?model=mix` (zufällig aus dem Mix), `brand:<Marke>` oder ein Schlüssel aus der Car overview, im Dashboard als Auswahl „Car“. **Ton:** Motor passend zum Auto, Reifenquietschen, Auspuffknallen (`sound=0` aus, `vol=0–100`, Standard 70; in OBS „Audio über OBS steuern“ anhaken). **Name:** `plate=NAME` bleibt am Ende als Gummispur auf dem Boden; je Auto fest hinterlegt über `plate` in `data/car-vehicles.json` (`{"text": Kennzeichen, "name": Schriftzug, "rear": [Höhe, Breite], "front": [Höhe, Breite]}`, Anteile von Autohöhe und -breite), dann auch auf den Kennzeichen. **Theme:** Reifenqualm leicht in den Theme-Farben getönt (`tint=0` aus) und Unterbodenlicht in der Akzentfarbe (`glow=0` aus), wechselt ohne Neuladen mit (`js/theme-colors.js`). Startet beim Laden – in OBS „Shutdown source when not visible“ an | ~15s |
| `effects/item-rain.html` | Party-Regen in echtem 3D (WebGL, `js/item-rain-3d.js` mit three.js r128 aus `js/vendor/`, kein CDN): `?kind=sushi` – Maki als Zylinder (Nori-Wand mit Fasern und Naht, Stirnseiten mit Reiskörnern und Füllung aus Lachs, Gurke oder Tamago) und Nigiri (Reisballen, gebogene glänzende Fischscheibe, Lachs mit Fettlinien oder Garnele mit Schwanz); dazu die **Fress-Ente** (nur wenn der Admin sie für den Tenant freigeschaltet hat, siehe unten „Freischaltungen“): eine Gummiente watschelt unten herein, läuft von liegendem Sushi zu liegendem Sushi (die Stücke bleiben dafür nach dem Aufditschen 5–8 s liegen) und schnappt es mit Nicken und Schnabelklappen, fallende Stücke direkt vor dem Schnabel auch im Flug; mit jedem Stück wird sie runder und langsamer, rülpst bei drei Vierteln, und bei `eat` Stücken (Standard 25, spätestens bei 80 % der Dauer) bläht sie sich auf, glüht rot, zittert und platzt – Puff-Wolke, Gummifetzen in den Farben ihres Outfits, die gefressenen Sushi und der Schnabel fliegen heraus, ditschen auf und schrumpfen weg (auch zum Bildrand hin, nichts poppt ab); hat sie bis dahin nichts erwischt, geht sie wieder. Outfit: `?eater=<Outfit>` oder `?eater=<Chat-Name>` (dessen `!outfit`, z. B. der Zuschauerin, die den Sushi-Regen auslöst), sonst das `!outfit` des Auslösers (`?by=`), sonst des Kanalinhabers (`window.__TWITCH_CHANNEL__`), sonst ohne; `?eater=0` schaltet sie ab; bei reduzierter Bewegung kein Zittern und statt der Explosion nur die Wolke – oder `?kind=duck` – Gummientchen (Modell aus `js/rubber-duck.js`, ab und zu rosa; `&outfit=thw|police|fire|batman|superman` für alle oder `&outfit=mix` zufällig je Ente, `random` einmal je Aufruf ein Outfit für alle Enten; landet eine Ente aufrecht, bleibt sie kurz sitzen und verschwindet dann nach hinten, Umhänge flattern im Fall). Etwas größer als die hängenden Weihnachtskugeln, taumeln um alle Achsen, ditschen unten auf, kippen etwas kleiner nach hinten weg und fallen unten aus dem Bild. Autos regnen nicht mehr (`kind=car` fällt auf Sushi zurück, `kind=mix` ist Sushi und Enten): die echten 3D-Modelle sind für viele auf einmal zu schwer und kommen in einen eigenen Burnout-Effekt. **Saug-Ente** (Freischaltung `duck-vacuum` und `ducks`, bei allen Sorten außer Ballons): Alles Gelandete bleibt liegen, bis sie kommt – sobald der Regen durch ist (und Fress-/Fahrer-Ente fertig sind), fährt eine Gummiente auf dem Kehrroboter („Autonomous Robot Sweeper“ von Zeps3D, Sketchfab, CC BY 4.0, `assets/vacuum/sweeper.glb`; bis er geladen ist bzw. falls nicht, ein runder Saugroboter) unten durchs Bild und saugt vorn ein, von der Seite mit weniger Kram; alles vor der Düse wirbelt spiralförmig hinein, ihr Bauch bläht sich, an einem Auto verschluckt sie sich ab und zu (stockt, hustet es in hohem Bogen wieder aus und saugt es nochmal), am Ende rülpst sie und rollt raus. Outfit: `?vacuum=<Outfit>` oder `?vacuum=<Chat-Name>`, sonst wie Fahrer- bzw. Fress-Ente (`driver=`/`eater=`), sonst `by=`, sonst Kanalinhaber; `?vacuum=0` aus. `?kind=mix`: Sushi, Enten und Autos gemischt – Streamer.bot `!saugen` setzt „Browser - Effects - Duck Rain“ auf `kind=mix&count=40&duration=8000&vacuum=%userName%` und blendet sie 17 s ein. Streamer.bot: `!bmw` blendet die Quelle „Browser - Effects - BMW Rain“ für 27 s ein (wegen der Saug-Ente), `!sushi` ebenso den Sushi-Regen. Dazu die **Fahrer-Ente** (nur mit Freischaltung `bmw-driver` und `ducks`): Die Autos landen auf den Rädern und bleiben 4–7 s stehen, eine Gummiente watschelt vom näheren Bildrand zu einem (das Auto wächst dabei auf doppelte Größe und kommt nach vorn, alle anderen Autos blenden auf 15 % ab, bis es weg ist), springt durchs Fenster hinein und lehnt sich mit Kopf und Schultern heraus (der Rest ist per Clipping im Auto verborgen), der Motor heult auf (Wackeln, Abgaswolken) und das Auto rast mit drehenden Felgen und leicht hochgezogener Front aus dem Bild; Staubwolken verblassen zum Rand hin. Outfit wie bei der Fress-Ente: `?driver=<Outfit>` oder `?driver=<Chat-Name>` (Streamer.bot trägt den Auslöser ein), sonst `by=`, sonst Kanalinhaber; `?driver=0` schaltet sie ab. **Theme** (`js/theme-colors.js`, live): Ballons in den Theme-Farben (Akzent, zweiter Akzent, aufgehellte Primärfarbe, Weiß) und Streiflicht in der Akzentfarbe (`tint=0` aus), Glitzer in der Akzentfarbe, wo etwas landet (`glitter=0` aus); Sushi, Enten und Autos behalten ihre echten Farben. `?kind=balloon`: Luftballons (Latex-Glanz, Theme-Farben bzw. ohne Theme acht Farben, Knoten, Schnur aus drei Gliedern, die zeitversetzt pendelt) steigen von unten auf, pendeln leicht und verschwinden oben. Jedes Teil liegt in eigener Tiefe, nichts durchdringt sich. `duration` (ms, Standard 22000), `count` (Standard 120, Ballons 60). Startet beim Laden – in OBS „Shutdown source when not visible“ an; braucht die Hardwarebeschleunigung für Browser-Sources. Im Dashboard (Sources → Effects → Item Rain) gibt es Schalter für Sorte, Auto-Modell, Menge, Dauer; Outfit, Auslöser, Fress-, Fahrer- und Saug-Ente nur bei Tenants mit der jeweiligen Freischaltung (`feature` am Schalter in `overlay_app/overlay_catalog.py`) | ~22s |
| `effects/knife-duck.html` | Messer-Ente für `!ente` im Stil der Telegram-„Utya“-Sticker (`js/knife-duck.js`, three.js r128): Toon-Shading in zwei Gelbtönen, dicke dunkelorange Kontur, ein Blob aus großem Kopf und Körper, böse Brauen, Kochmesser mit hellblauer Klinge. Ablauf wie das Vorlage-GIF, gekürzt: einblenden → Messer ruckt hoch vor das Gesicht → Glanzstern an der Spitze → der andere Flügel setzt am Hals an, kurze Starre, zieht langsam quer rüber (Cut-Throat, mit Kratzen der Klinge) und bleibt am Kinn → blauer Ring pulsiert → Messer runter → ausblenden; animiert „auf Zweien“. Ton aus `assets/sounds/knife-draw|glint|swipe.mp3` (CC0, Quellen in `assets/sounds/CREDITS.md`). Das Messer liegt vor dem Flügel, der die Geste macht. `?style=rubber`: stattdessen die sitzende 3D-Gummiente aus `js/rubber-duck.js` (schräg zur Kamera, Vinyl, Stahlklinge mit Spiegelung, aufgemalte böse Brauen, `&outfit=` wie im Party-Regen, `mix` bzw. `random` wählt je Auftritt ein zufälliges Outfit; Requisiten, die das Outfit in der Flügelspitze hält – Schwert, Schild, Tablett, Keule … –, fallen weg, Build-Option `noProps`), gleicher Ablauf. Steht (Sticker) auf kleinen Watschelfüßen bzw. sitzt (Gummiente) 50 px über dem unteren Bildrand und wird weich ein- und ausgeblendet. `x` Mitte (960), `y` Mitte (ohne: unten), `height` (430), `volume` (0..1, Standard 0.7), `t` hält zum Prüfen an einer Sekunde an. Startet beim Laden – in OBS „Shutdown source when not visible“ an | ~4,7s |
| `effects/duck-assembly.html` | Enten-Versammlung, **Vollbild** (`js/duck-assembly.js` mit der gemeinsamen Bühne `js/duck-stage.js`, three.js r128, Gummienten aus `js/rubber-duck.js`): lila Saal mit Banner „DUCK ASSEMBLY – called by …“, Podest mit der Anführer-Ente (`by`), Namensschilder und Sprechblasen als Sprites, Töne per WebAudio erzeugt (keine Dateien). Abläufe über `mode`: **`vote`** (~16 s, Abstimmung: Frage `q` in der Sprechblase, Antworten aus „X oder Y?“ bzw. „X or Y?“, sonst Yes/No, `a`/`b` überschreiben; jede Stimme aus `yes`/`no` watschelt als Ente mit Namen auf ihre Seite, Trommelwirbel, Auszählung, Ergebnis-Plakette „PIZZA WINS 7 : 3“ bzw. Unentschieden/„NOBODY VOTED“, Konfetti und Jubel bei den Gewinnern, die Verlierer lassen die Köpfe hängen), **`king`** (~13 s, Wahl zum Enten-König: bis zu 9 Kandidaten etwas kleiner in zwei versetzten Reihen, Scheinwerfer springt immer langsamer von Ente zu Ente, Krone schwebt herab, „LONG LIVE …!“, die anderen verbeugen sich), **`mutiny`** (~13 s, Meuterei: Rede, Buhrufe, Tomaten fliegen und kleben an der Anführerin, sie flieht, alle hinterher), **`conga`** (~14 s, Polonaise um das Podest mit Disco-Kugel, Lichtflecken und Melodie), **`photo`** (~13 s, Gruppenfoto: „Say quack!“, Blitz, das Bild friert als Polaroid mit Datum ein), **`speech`** (~12,5 s, Rede, Nicken, Jubel), `random` (einer der letzten fünf); ohne `mode` mit `q` → `vote`, sonst `speech`. Weitere Parameter: `names` (Chat-Namen, auch „@a @b“), `count`, `outfit`, `leader` (`king`), `text` (eigener Satz), `volume`, `t` hält zum Prüfen an. Streamer.bot: `!assembly <Frage>` öffnet 30 s die Abstimmung (`!aye` / `!nay`, eine Stimme je Person, globale Variablen `duckVoteOpen/Yes/No`, Ankündigung und Ergebnis im Chat) und zeigt danach `vote`; `!assembly` ohne Frage bzw. nur mit `@Namen` zeigt einen zufälligen anderen Ablauf; ist das erste Wort ein Szenen-Name, kommt genau die: `king`/`könig`, `mutiny`/`meuterei`, `conga`/`polonaise`, `photo`/`foto`, `speech`/`rede` (Rest des Satzes wird die Rede), `vote`/`abstimmung` (z. B. `!assembly könig Hans Huber Horst` – nach dem Szenen-Wort zählen alle Wörter als Namen, auch ohne `@` –, `!assembly rede Ich bin der Boss`) (C#-Aktionen „Duck Assembly“ und „Duck Vote“). Startet beim Laden – in OBS „Shutdown source when not visible“ an | ~13–16s |
| `effects/duck-court.html` | Enten-Gericht, **Vollbild** (`js/duck-court.js`, `js/duck-stage.js`): holzvertäfelter Saal mit Schild „DUCK COURT“ und Waage, Richterpult, Richter-Ente mit Perücke (Outfit `judge`, Bausteine `judgewig`, `gavel`); drei Hammerschläge („Order in the court!“, Bild wackelt), Urteil („Name: Guilty!“) mit rotem Licht unter der Verurteilten, die zittert, Gemurmel; Pfiff, zwei Polizei-Enten watscheln vor der Anklagebank herein, nehmen sie in die Mitte und führen sie nach rechts ab, die anderen schauen hinterher; „Next!“ mit Hammerschlag. `names=a,b,c` (Angeklagte aus dem Chat, 3 bis 5; ohne Namen 3 ohne Schild), `guilty` (Nummer, 1 = erste, oder Name; sonst zufällig unter den Genannten, bei nur einem Namen – etwa wer `!court` allein tippt – unter allen drei auf der Bank), `verdict` (Urteil, „Guilty!“), `judge` (Name am Richterpult), `by` (wer den Befehl gab: mit Namen wird er Richter, ohne Namen steht er selbst vor Gericht), `outfit`, `volume`, `t`. Namen auch durch Leerzeichen getrennt und mit `@`. Streamer.bot: `!court [@a @b …]` und `!assembly [@a @b …]` setzen die URL (`by=%user%&names=%rawInputUrlEncoded%`) und blenden die Quelle ein. Startet beim Laden | ~15s |
| `effects/duck-greet.html` | Begrüßungs-Ente (`js/duck-greet.js`, `js/duck-stage.js`): wer sich mit `!outfit` ein Outfit ausgesucht hat, bekommt bei der **ersten Chat-Nachricht im Stream** eine kleine Ente in diesem Outfit – fällt unten herein, federt, nickt zweimal mit Namensschild, quakt (WebAudio), hüpft und fällt unten wieder aus dem Bild – ohne seitlich zu laufen, damit sie keiner anderen Ente in die Quere kommt. Läuft unten die Outfit-Parade (sie meldet sich über `/api/fx/ducks/parade?sec=`, auch die Dauerschleife in BRB/Start), landen neue Enten auf einem Sims oberhalb des Laufbands (`shelf`, 330 px) und ploppen dort weg, statt durch die Parade zu fallen. Bis zu drei nebeneinander auf festen Plätzen, der Rest wartet; ab fünf Wartenden geht es schneller. Zuschauer ohne Outfit bekommen keine Ente. Dauerhafte Browser-Source 1920×1080, holt die Begrüßungen selbst ab (`/api/fx/duckgreet/poll`); Streamer.bot-Aktion „Duck Greet“ mit Trigger „First Words“ ruft `/api/fx/ducks/greet?user=%user%` (je Zuschauer höchstens alle 3 h). Wer mit `!outfit` ein neues Outfit wählt, wird sofort im neuen Outfit begrüßt (höchstens alle 15 s). `x` Mitte der ersten Ente (220; über 960 reihen sich weitere nach links), `size` Höhe in px (180), `volume` (0.5), `shelf` (330), `test=Name:outfit,…` spielt sofort ab (`parade=1`: als liefe die Parade), `t` hält an | ~4,4s |
| `effects/duck-parade.html` | Outfit-Parade (`js/duck-parade.js`), Leinwand **1920×400**: alle Gummienten-Outfits (auch die aus dem Duck-Editor) watscheln als Laufband von rechts nach links, jede mit Schild „Name“ und darunter `!outfit <name>` in Gold, vorneweg ein Schild „Pick your duck – type !outfit <name> in chat“; an den Rändern weich ausgeblendet. Ohne `loop`: einmal alle Outfits in `t` Sekunden (60), danach leer – Streamer.bot `!outfits` zeigt die Quelle so lange und schreibt den Hinweis in den Chat. `loop=1`: endlos in gemischter Reihenfolge, nach jeder Runde wieder das Schild, `speed` px/s (70). `size` Höhe der Enten (110; kleinere Enten laufen bei `!outfits` auch langsamer, weil die Strecke für dieselben 60 s kürzer ist), `at` hält zum Prüfen an | 60s / endlos |
| `tools/duck-viewer.html` (Admin, `/app/tools/duck-viewer`) | Testseite: die neue 3D-Gummiente (`js/rubber-duck.js`: ein durchgehender, glatter Körper aus weich verschmolzenen Formen für Bauch, Brust, Hals, Kopf und Schwanz, Schnabel wie ein echter offener Entenschnabel – zwei gewölbte Schalen, die hinten im Mundwinkel zusammenhängen, am Kopf gleich breit aufeinanderliegend und nur zur Spitze hin leicht geöffnet, mit schmalen, gerundeten Lippen und einer zusammenhängenden Mundhöhle bis zum Kopf, am Kopf etwas breiter (von vorn kein Gelb im Mund) vom Gaumen über den Rachen zum Schnabelboden –, angelegte Flügel, aufgemalte Augen weit vorn am Kopf, Vinyl; Rumpf etwas breiter als hoch) groß und frei drehbar, mit Outfit-Auswahl: `none`, `thw` (blaue Uniform mit gelben Reflexstreifen, gelber Schutzhelm mit Kamm und THW-Schild, liegt eng auf dem Kopf), `police` (Uniform, Mütze mit Schirm und Stern, Stern auf der Brust), `fire` (Uniform mit gelb-silbernen Streifen, Silberhelm mit Kamm und Nackenschutz), `batman` (graues Kostüm, Maske mit Ohren, Umhang, Gürtel, Brust-Emblem), `superman` (blaues Kostüm, roter Umhang und Höschen, Gürtel, S-Schild), kurzer Umhang mit Kragen am Nacken (dort, wo die Maske endet) über den Rücken, auch in der Mitte direkt am Kragen ansetzend und vor der Schwanzspitze endend, flattert im Wind (`RubberDuck.flutter`: im Party-Regen je nach Fallgeschwindigkeit, in der Messer-Ente leicht, im Viewer per Wind-Regler); Uniformen und Brust-Embleme als Farbzonen bzw. Projektion direkt auf dem Körper (liegen auf, folgen der Wölbung) – ziehen, Pfeiltasten, Mausrad bzw. +/−, Knöpfe „Reset view“, „Auto-rotate“, „Pink duck“, Outfit-Auswahl, Wind-Regler für den Umhang | — |
| `tools/car-gallery.html` (Admin, `/app/tools/car-gallery`) | **Model gallery**: jedes 3D-Modell auf dem Server (Autos im Regen, heruntergeladene Kandidaten, Modelle aus den Sketchfab-Notizen), mit Filter nach Art und „Keep“. Eigene Gruppe „PUBG vehicles“ für die in der PUBG vehicle search angehakten Vorbilder. Jede Kachel zeigt ein Vorschaubild, das die Seite einmal aus dem Original rendert und unter `data/model-thumbs/` ablegt. Danach lädt sie schnell. Ein Klick öffnet das Original zum Drehen. „Delete all not kept“ verschiebt alles ohne Haken nach `data/model-trash/<Zeit>/` (wiederherstellbar), nimmt Autos aus Katalog und Car-Picker-Auswahl. API `/app/api/models…`, Logik `fx/model_sort.py`. Darunter die Quellen der Motorklänge. |
| `tools/explosion-preview.html` (Admin, `/app/tools/explosion-preview`) | **Explosion preview**: Vorarbeit für die neue WebGL-Explosion „Burst“. 25 fertige Animationen liegen als Bild-Atlanten in `assets/effects/flipbooks/` (Liste `manifest.json`): 14 realistische Explosionen, Feuerbälle, Flammen und Rauch von Unity Labs sowie 11 Pixel-Effekte von CodeManu und BenHickling, alle CC0. Ein Klick auf die Bühne löst das gewählte Effekt an der Stelle aus, Leertaste in der Mitte. „Play all“ zeigt alle nebeneinander in Schleife. Größe, Tempo und Hintergrund sind einstellbar, die WebGL-Extras (Lichtblitz, Druckwelle, Funken, Rauch, Wackeln) einzeln abschaltbar. Gezeichnet wird mit vormultipliertem Alpha, damit es auch auf durchsichtigem OBS-Grund leuchtet. |
| `tools/car-picker.html` (Admin, `/app/tools/car-picker`) | Auswahl der Auto-Modelle für den Regen: Kandidaten je Marke (BMW, Porsche, Volkswagen, Audi, Mercedes-Benz, Ferrari, Lamborghini, dazu Wunsch-Modelle wie Koenigsegg, Mitsubishi und andere) aus der Sketchfab-Suche, nur frei herunterladbare ohne „NoDerivatives“, die 30 beliebtesten je Marke, ohne weiße Rohmodelle, Texturen-Pakete und Druckmodelle (Sketchfab-Details: mindestens 4 Materialien, Texturen oder viele Materialien, Kategorie Autos) (`assets/cars/candidates.json`), mit Vorschaubild, Urheber, Lizenz (nicht-kommerzielle gelb), Dreiecken und Link zur 3D-Ansicht auf Sketchfab. „Preview“ öffnet ein Modal mit der 3D-Ansicht in unserer Darstellung (Glas-Korrektur wie im Regen; drehen, zoomen, Kamera-Knöpfe, „Keep“ direkt im Modal): der Server holt das Original beim ersten Mal von Sketchfab (`fx/sketchfab.py`, Token `Sketchfab API Token` in `.secrets` oder `SKETCHFAB_API_TOKEN`, Cache `data/car-cache/<uid>.glb`, GET `/app/api/cars/preview/<uid>.glb`, nur Admins). „Keep“ speichert sofort (`data/car-picks.json`, GET/POST `/app/api/cars/picks`, nur Admins); schon eingebaute BMW gelten als behalten, bis man sie abwählt. Filter je Marke, „Only kept“ und „Only with interior“; je Kachel Hinweis Innenraum ja/nein aus der Vermessung (`scripts/scan_car_candidates.py` lädt jeden Kandidaten einmal und misst mit `fx/glb_scan.py` ohne Zusatzpakete: Innenraum an Namen oder ≥ 4 % der Punkte im Kabinenkern; dazu die Räder: Reifen-Material gefunden, vier Räder trennbar, im Modell eingeschlagen oder nur auf einer Seite (halbes Spiel-Modell); Ergebnis `data/car-scan.json`, GET `/app/api/cars/scan`) Aufbereiten der behaltenen Modelle lokal mit `python3 scripts/build_car_rain.py [--only <uid> …] [--tris <max>] [--race-only]` (Standard: volle Originalgeometrie, Texturen bis 2048 px; `--tris <max>` nur, falls ein Modell bewusst vereinfacht werden soll; beim Neubau bleibt die Fahrtrichtung erhalten; je Auto entsteht zusätzlich `<uid>.race.glb` mit Texturen ≤ 256 px und unveränderter Geometrie für Car Race, Katalogfeld `raceBytes`, URL `api/fx/cars/model/<uid>.race.glb` mit Rückfall auf das volle Modell; `--race-only` baut nur diese Renn-Versionen für alle Katalog-Autos nach). | — |
| `tools/car-viewer.html` (Admin, `/app/tools/car-viewer?model=<Modell>`) | Großansicht eines Auto-Modells in voller Qualität (Original von Sketchfab über `/app/api/cars/preview/<uid>.glb`, sonst die leichte Fassung aus `assets/cars/` für den Regen) bildschirmfüllend: Modell wählen, ziehen dreht, Mausrad bzw. zwei Finger zoomen, Pfeiltasten und +/−, Kamera 3/4, Seite, Front, Heck, oben; Urheber und Lizenz unten; aus der Übersicht über „View large“; Beleuchtung aus `js/car-stage.js` (Studio-Raum `js/vendor/three-r128-RoomEnvironment.js` als Spiegelumgebung, ACES-Belichtung, wie der model-viewer), gilt auch für Car-Picker-Vorschau und Übersicht | — |
| `tools/car-editor.html` (Admin, `/app/tools/car-editor?car=<Schlüssel>`) | Car editor je echtem Modell: Anzeigename, „In the random mix“, Farbsets mit Gewicht (kompakte Liste mit Farbfeldern, ein Klick zeigt das Set, „Edit“ öffnet einen Dialog über der Vorschau, in dem Lack, Felge, Gewicht und Bereichsfarben live mitfärben; je Set Lack oder „Original colour“, eigene Bereichsfarben; `paints: [{c, w, z?}]`; Felgen sind der Farbbereich „Rims“ (id `rim`) wie jeder andere – ältere Einstellungen `rimParts`/`rim`/Felge je Set rechnet der Editor beim Laden um, aus Felgen gebaute Räder werden dabei als `wheelParts` übernommen), Farbbereiche („Colour zones“: Name, Grundfarbe, Oberfläche Matte/Satin/Gloss/Shiny/Chrome/Glass/Carbon matt/Carbon glänzend (Carbon: Köper-Gewebe 2×2 als erzeugtes Muster in Autogröße, ~3 mm Bündel, unabhängig von den Modell-UVs; die Farbe tönt das Gewebe, ohne Farbe fast schwarz; „Carbon (shiny)“ mit Klarlack-Glanz; alle Oberflächen außer Glass sind deckend, auch auf Scheiben; deckungsgleiche Doppel-Teile werden mitgefärbt; Glass bleibt durchsichtig, Deckkraft per Regler „Opacity“ 5–100 % (`o`), die Farbe tönt: getönte Scheiben, farbige Lampengläser; Schalter „Click through glass“ aus = durchsichtige Teile wählbar) – bei Chrome ist die Farbe nur die Tönung, sie wird aufgehellt, sonst spiegelt das Metall schwarz; die Textur bleibt als Struktur erhalten (Graustufen, auf mittlere Helligkeit normiert, mal Bereichsfarbe), „Flat colour“ ersetzt sie durch reine Farbe (`flat`), „Pick parts“ – z. B. Innenraum schwarz, Zierleisten Chrom; ein Teil gehört zu genau einem Bereich, Bereiche gewinnen gegen Lack und Felge; „Same part on all wheels“ (Standard an): ein Klick auf ein Radteil nimmt an jedem anderen Rad das baugleiche Teil an derselben Stelle mit (Gegenseite gespiegelt); `zones: [{id, name, c, f, parts}]`), Burnout und Car overview ziehen ein ganzes Set, Vorschau mit Lenkeinschlag der Vorderräder, Kamera-Knöpfe; links ziehen dreht, rechts/Mitte oder Shift + links ziehen verschiebt die Ansicht (auch im Car viewer und in der Picker-Vorschau), Mausrad zoomt (bis dicht ans Auto heran); Drehen und Zoomen beziehen sich auf die Stelle am Auto in der Bildmitte, die Kamera-Knöpfe holen die Gesamtansicht zurück, „Bottom“ schaut unters Auto (Boden wird dann ausgeblendet, auch per Drehen nach unten); gewählt wird nur mit Linksklick, auch durch Scheiben hindurch. Lack geht automatisch ans erkannte Lack-Material, einzelne Teile färbt man über Farbbereiche; ältere eigene Lackteile (`paintParts`) rechnet der Editor beim Laden in den Farbbereich „Paint“ (id `paint`) um (Lackfarbe je Set wird dessen Bereichsfarbe); „Split a part“: ein zu grob zusammenhängendes Teil anklicken (z. B. Felge samt Nabe), es zerfällt an harten Kanten in seine Stücke – hat das Teil keine Nähte oder ist jedes Dreieck einzeln gespeichert (Trolza-Bus), wird nach Flächenrichtung getrennt (Knick über 35°: Seitenwand, Dach, Front, einzelne Scheibenfelder); scheitert auch das (sehr große Netze wie der Caterpillar-Rahmen), zerfällt es in seine zusammenhängenden Stücke (bis 1000) (`splitParts`, Stücke `<Teil>.<n>`; Auswahlen auf dem ganzen Teil gelten für alle Stücke), „Join split parts“ macht es rückgängig; findet „Split a part“ keine Nähte, sagt der Editor warum (eine glatte zusammenhängende Fläche) – vorher wird noch fein getrennt (Knick ab 15°, Textur-Inseln), nur wenn alle bisherigen Stufen scheitern; „Cut a part“: Teil anklicken, dann zwei Punkte – das Teil wird gerade entlang dieser Linie (so wie die Kamera sie sieht) zerschnitten, rote Punkte/Linie zeigen den Schnitt, Esc bricht ab; Stücke heißen `<Teil>|a`/`<Teil>|b` und lassen sich weiter schneiden (`cutParts: [{key, p: [nx, ny, nz, d]}]`, Ebene in Modell-Koordinaten, Auswahlen auf dem ganzen Teil gelten für alle Stücke; „Join split and cut parts“ nimmt Splits und Schnitte zurück); Plaketten, deren Motiv nur in der Textur steckt (z. B. das Pferd hinten am SF90 Spider), lassen sich nicht zerlegen – ihr Rand wird automatisch ausgeschnitten; Teile werden in zusammenhängende Stücke zerlegt (bei über 400 Stücken, z. B. Profilklötzen, werden sich berührende zusammengefasst – so sind die sechs Ural-Reifen einzeln wählbar; Auswahlen auf das ganze Netz gehen auf alle Teile über), Low-Poly-Modelle mit einem Netz und Atlas-Textur zusätzlich nach Textur-Inseln (Scheinwerfer, Kennzeichen einzeln wählbar); **Räder** werden nach ihrer Form erkannt, ohne Teilenamen (`GlbFix.findWheels` in `js/glb-fix.js`: rundes Teil am Boden mit Gegenrad auf der anderen Seite; was mittig sitzt oder einen Kranz bildet, rollt; Bremssättel und Fahrwerk stehen; die vorderste Achse lenkt; Ersatzräder am Heck zählen nicht), gilt überall als Standard, solange keine Teile von Hand gewählt sind; findet die Form nichts, greift die Suche nach Namen. „Detect wheels“ zeigt das Ergebnis farbig (orange = rollt, grün = rollt und lenkt, blau = lenkt nur, pink = steht im Rad, gelb = unsicher), ein Klick schaltet ein Teil an allen Rädern zwischen rollt und steht um, „Done – use these wheels“ übernimmt (unverändert = bleibt automatisch, es werden keine Teile gespeichert). „Wheel check“ → „Check all cars“ prüft alle Autos und listet Good/Check/No wheels mit Grund, Auffällige zuerst. „Find rims“ bei den Farbbereichen füllt „Rims“ mit den erkannten Felgen (ohne Reifen und Bremsscheiben; Teile anderer Bereiche bleiben dort). Unter „Pick wheels by hand“ (startet mit dem erkannten Stand; vergessene Bremsscheiben drehen automatisch mit, außer sie stehen in den Achsteilen) gibt es zwei getrennte Auswahlen, ein Teil darf in beiden sein: „Pick rolling parts“ (dreht beim Fahren: Reifen, Felgen; `wheelParts`) und „Pick steering parts“ (geht beim Lenken mit: Vorderreifen, -felgen und Bremssättel; `steerParts`); ein Rad lenkt, sobald eines seiner Teile lenkt, nur lenkende Teile drehen nicht mit; ohne lenkende Teile lenkt die vorderste Achse; Farben grün = rollt und lenkt, orange = rollt, blau = lenkt; „Smooth wheel shading“ (`smoothWheels`) schattiert alle Radteile weich (Normalen gleich liegender Ecken gemittelt, Kanten über 50° bleiben) – für flach schattierte Räder, die jede Facette zeigen; sie werden nach Lage zu Rädern gruppiert (Seite, dann Achse) und drehen/lenken allein (`wheelParts`, automatische Räder dann aus; „Automatic wheels“ zurück) – für Trucks mit mehreren Achsen oder wenn Haube/Kotflügel mitdrehen; in der Rückfallstufe nach Namen werden Räder je Seite an den Lücken entlang der Länge getrennt (jede Achse einzeln), gelenkt wird nur die vorderste; automatisch hängen nur ganze Teile am Rad, die überwiegend im Rad liegen oder Reifen/Felge heißen (keine Schnitte durch Karosserie, Haube, Radkasten; nur Modelle aus 1–3 Netzen werden geschnitten, und dann nur das Rad-Netz); gewählte Felgen (`rimParts`) färben nur und bilden die Räder erst, wenn die Form-Erkennung nichts findet; im Editor werden Teile dafür nicht zusammengefasst, „Paint replaces the original paint texture“ (`texOff`), „Set turned front wheels straight“ abschaltbar (`straight`; stellt nur im Modell sichtbar eingeschlagene Räder gerade, ohne Haken bleiben sie wie modelliert – Räder werden in beiden Fällen erkannt, drehen und lenken). „Needs rework“ markiert ein Auto zum Nacharbeiten, mit ankreuzbaren Problemen (fährt rückwärts, Scheiben, Räder, zu dunkel, Logo, Teile fehlen, zu grob, Größe, Lack nicht färbbar, raus aus dem Regen) und einer Notiz; gespeichert im Fahrzeug (`rework`, `issues`, `note`), in der Car overview als Hinweis und Filter „Needs rework“. Lack = erkanntes Lack-Material (Name paint/body/… oder flächengrößtes farbiges Material), Felgen = Felgen-Materialien oder Lack-Stücke in den Rädern. Abschnitt „Driver“: Gummiente (`js/rubber-duck.js`) als Fahrer im Auto – „Show driver“ zeigt sie in der Vorschau, „Place driver (click the seat)“ setzt sie auf die angeklickte Stelle, Regler mit Zahlenfeldern (0,5 cm / 1°) für Forward/back, Left/right, Height, Size, Turn, Tilt (±30°) und Lean (±30°), „Move“/„Rotate“ zum Ziehen der Ente im 3D-Bild (Kamera steht dabei still; Tastatur: Pfeile vor/zurück und seitlich, Shift = 5×, Bild auf/ab Höhe, Q/E drehen, Esc beendet), „Auto place“ nimmt wieder die Schätzung (Lenkrad, sonst Frontscheibe: linker Sitz dahinter, Ente füllt die Kabine: Kopf knapp unters Dach und mittig ins Seitenfenster, mindestens ~0,55 m, zur Tür in der Hülle; offenes Cockpit: Kopf über dem Rand); gespeichert als `seat: {x, y, z, s, r, p, l}` in Auto-Koordinaten (p = Neigung, l = seitlich; ältere Sitze ohne p/l gelten weiter); „Walls“: linke/rechte Wand, Rückwand, Frontwand, Dach je mit Haken und Regler (cm) – jenseits davon wird die Ente nicht gezeichnet (guckt nicht seitlich, hinten oder oben heraus), die Wände sind als farbige Flächen zu sehen, solange im Abschnitt gearbeitet wird; „Auto walls“ setzt sie aus der Kabine (Türinnenseiten, Frontscheibe, Rückwand, Dach); gespeichert als `seat.clip: {l, r, b, f, t}` (Auto-Koordinaten). Effekte, die Fahrer zeigen: `renderer.localClippingEnabled = true` und je Bild `ToyCars.updateDriverClips(scene)` (oder `ToyCars.updateDriverClip(ente)`) nach dem Bewegen der Autos (Front +x, links −z). Für Effekte: `ToyCars.seatOf(key)` → Sitz, `ToyCars.addDriver(car, key, {color, outfit})` → Ente als Kind des Autos (Kopie aus `ToyCars.build`), ändert weder Teile noch Radgruppen. Speichern global, sofort live (`data/car-vehicles.json`, POST/DELETE `/app/api/cars/vehicles`, Script `/api/fx/cars/custom.js`) Farbsets haben einen Namen (Feld `n`, bis 30 Zeichen, im Dialog oben; leer = „Set n“), angezeigt in der Liste und als Tooltip in der Galerie. Abschnitt „Wheels (preview)“: Schalter „Wheels turn (driving)“ lässt alle Radgruppen rollen (auch falsch gebaute, damit man sieht, was mitdreht), dazu der Regler für den Lenkeinschlag. Jedes Rad dreht um seine echte Achse: Mitte und Richtung kommen aus dem äußeren Reifenring (schmalste Richtung, auch bei modelliertem Sturz wie beim E30 M3/M2), überall gleich (Editor, Burnout); Bremssättel („Caliper“/„Calliper“) drehen nicht mit; gewählte Radteile, die weder rund sind noch in einem Rad liegen, bilden kein eigenes Rad mehr. | — |
| `tools/duck-gallery.html` (Admin, `/app/tools/duck-gallery`) | Galerie aller Gummienten-Outfits als drehende 3D-Kacheln mit Name, Kategorie und URL-Parameter, Filter nach Kategorie und Suche, Links in den Viewer (`duck-viewer?outfit=…`) und den Editor. Neben den Klassikern 63 weitere Outfits aus `js/rubber-duck-outfits.js` (muss nach `js/rubber-duck.js` geladen werden): Helden & Schurken (Hulk, Spider-Man, Iron Man, Captain America, Thor, Wolverine, Flash, Wonder Woman, Deadpool, Black Panther, Robin, Groot, Joker, Lucky Luke mit weißem Hut, Stirnlocke, offener Weste, Revolvergürtel und Grashalm), Halloween & Horror (Vampir, Hexe, Zombie, Mumie, Frankenstein, Skelett, Kürbiskopf, Geist, Teufel, Werwolf, Sensenmann, Alien, Zyklop mit einem Auge, Lendentuch und Keule, Gothic Reaper ganz in Schwarz mit Kapuze, Glutaugen, Stahlkette quer über die Brust und rostiger Sense mit zwei aufgespießten Maki, Henker mit Spitzkapuze, Augenlöchern und Beil), Berufe & Comedy (Pirat, Koch, Cowboy, Astronaut, Ninja, Ritter mit Schwert und Wappenschild, Richter mit Perücke und Hammer, Wikinger, König, Häftling, Arzt, Clown, Weihnachtsmann, Bayer, Fußballfan, Butler mit Frack (Schöße farbig abgesetzt, Option `color`), Hemdbrust, weißen Handschuhen und Tablett), Spaß (Biene, Einhorn, Engel, Zauberer, Hippie, PUBG-Spieler mit Pfanne, Streamer mit Headset, BDSM mit Ledermaske, Reißverschluss am Schnabel, Nietenhalsband, Brustgurten und Peitsche, Rennfahrer mit Helm, Visier, drei Rennstreifen und Lenkrad, Amor mit Locken, kleinen Flügeln und Bogen mit Herzpfeil, Tutu mit Ballettröckchen, Dutt und Krönchen, Mucki-Ente mit Brustmuskeln, Sixpack, Bizeps und Hantel, fette Ente mit Bauch, Doppelkinn, Pausbacken und Donut, Pochinki-Ente mit PUBG-Shirt und Pfanne, Spitzen-Dessous mit BH, Höschen, Strapsgürtel, Federboa, Wimpern und rotem Schnabel, Industrial Goth – schwarze Ente mit Gasmaske über dem Schnabel (zwei rostige Filter), Schweißerbrille mit grün leuchtenden Gläsern, neongrünen Cyber-Dreads, Nietenhalsband und Stahlkette, Victorian Goth – aschgraue Ente mit Zylinder (Samtband, Rosen, Feder), Samt-Choker mit Kamee, Korsett-Schnürung im V-Ausschnitt und violettem Schnabel) und Berühmtheiten (Elvis, Einstein, Bob Ross, Freddie Mercury). Körperform je Outfit: `girth` (Körperbreite, 1 normal, größer = fett mit Bauch vorn, Doppelkinn und Pausbacken, kleiner = schlanker; Flügel und gehaltene Requisiten wandern mit) und `muscles` (Brustmuskeln), beides als Teil der glatten Körperfläche, im Editor als Feld. Bausteine im Körper-Shader: Hautfarbe, Muster (Streifen, Punkte, Spinnennetz, Fell, Bandagen, Rippen, Batik, Tarnung, Hosenträger, Sixpack `abs`), Augenbinde, Haar mit Ansatz, Gesichtsplatte, Embleme; dazu Zubehör (`RubberDuck.ACC`: Hüte, Helme, Haare, Brillen, Bärte, Requisiten) und Augenarten (`lens`, `glow`, `big`, `sockets`, `x`, `sleepy`, `one` = ein großes Zyklopen-Auge, farbige Iris). Alle Outfits gelten auch für `outfit=` im Party-Regen und in der Messer-Ente (`mix`/`random` schließen sie ein) | — |
| `tools/duck-editor.html` (Admin, `/app/tools/duck-editor`) | Editor für die Gummienten: Outfit wählen (oder „Copy as new outfit“ / „New plain duck“), Teile in der 3D-Ansicht anklicken (Schnabel, Flügel, Augen, Helm, Mütze, Ohren, Umhang, jedes Zubehörteil) und per Anfasser verschieben (W), drehen (E), skalieren (R) – oder über Zahlenfelder, Gesamtgrößen-Regler, Farbe, Ausblenden. Zubehör hinzufügen/entfernen (alle Bausteine aus `RubberDuck.ACC`) mit seinen Optionen; der aufgemalte Look (Körper-/Anzugfarbe, Maske, Gürtel, Höschen, Haaransatz, Emblem, Augen, Muster, Helm …) über Felder. Rückgängig/Wiederherstellen (Strg+Z/Strg+Y). „Save and go live“ speichert global für alle Kanäle in `data/duck-outfits.json` (`fx/duck_outfits.py`, POST/DELETE `/app/api/ducks/outfits`, nur Admins); Party-Regen, Messer-Ente, Galerie und Viewer laden die Datei als Script `/s/<token>/api/fx/ducks/custom.js` (`RubberDuck.applyCustom`) beim Start – ein umgebautes Outfit ersetzt das aus dem Code, ein eigenes kommt unter „Custom“ dazu und ist in `mix`/`random` dabei. „Reset to original“ bzw. „Delete outfit“ verwirft die gespeicherte Fassung. **Unterteile:** Ist ein Teil gewählt, lassen sich seine Stücke einzeln bearbeiten (Liste „Pieces“ oder Doppelklick in der Ansicht), z. B. bei der Polizeimütze Band, Deckel, Schirm, Stern, beim Schnabel Ober- und Unterschnabel (Drehpunkt am Mundwinkel, Drehen klappt ihn auf): Lage, Winkel, Größe je Achse (Schirm breiter), Farbe, Ausblenden und Biegung („Bend front/back“, „Bend sides“: Ränder heben/senken, z. B. Schirm stärker wölben). **Part workshop:** zweiter Modus (`?part=cap`, `?part=acc:crown`): ein Teil allein bearbeiten, die Ente nur blass dahinter; „Show on“ wählt das Outfit, an dem es gezeigt wird (manche Outfits geben einem Teil zusätzliche Stücke, z. B. Nackenschutz am Feuerwehrhelm, Schild am THW-Helm); „Save and go live“ ändert es global in **jedem** Outfit, das dieses Teil trägt (`data/duck-parts.json`, POST/DELETE `/app/api/ducks/parts`, nur Admins, `RubberDuck.applyParts` im selben Script). Ein Outfit kann darauf noch eigene Änderungen setzen. **Form-Regler („Shape“):** Bausteine mit `RubberDuck.FORMS`-Eintrag werden beim Ziehen neu gebaut; bisher der Stehkragen (High collar, Vampir): ein Rechteck, hinten am Hals angelegt und nach vorn eingerollt – „Roll up“ (0 flach bis 1 ganz rund; bei gleicher Länge wird er dabei enger), Länge, Höhe, nach oben aufweiten, Dicke, vordere Spitzen, Neigung; immer spiegelgleich, ein Stück „Collar“ (außen Kragenfarbe, innen Futter `inner`). **Maße der Grundformen („Measurements“):** Stücke aus Quader, Zylinder/Kegel, Kugel oder Ring (rund 80 % aller Stücke, automatisch erkannt) bekommen Regler und werden daraus neu gebaut – Quader: Länge/Höhe/Tiefe, runde Ecken, Biegen als Bogen entlang der längsten Seite; Zylinder: Radius oben/unten, Länge, Bogen mit Richtung, Feder (Windungen, Drahtdicke, wie beim Stoßdämpfer); Kugel: Radius, oben abschneiden; Ring: Radius, Dicke, wie weit geschlossen. **Baustein „Shape“** (Add part): freie Form als Quader, Zylinder, Kugel, Ring oder **Schlauch**; der Schlauch läuft durch Knickpunkte („Show hose points“, ziehen, „Add point“/„Remove point“, per Tastatur über Punkt-Auswahl und Zahlenfelder), mit Dicke, dünnerem Ende, runden oder scharfen Knicken und optional als Spiralkabel (Windungen, Weite); „Flatness“ drückt ihn zum Band flach, „Turn the band“ dreht die flache Seite. **Bänder und Schläuche aus dem Code** sind ebenfalls Schläuche mit Knickpunkten: alle Träger (`strap`: BH-Träger und Strapse der Dessous-Ente, Brustgurte der BDSM-Ente) als flachgedrücktes Band, das am Körper anliegt – die Punkte bleiben beim Ziehen auf der Haut, Regler für Breite, Flachheit und „Distance from body“; dazu jedes über `tube()` gebaute Stück (Brillenbügel, Peitschenschnur, Grashalm …) als weiche Kurve. Bei Paaren (linker/rechter Träger, Strapse 1/4 und 2/3) macht „Mirror left/right“ das Gegenstück bei jeder Änderung zum exakten Spiegelbild (Punkte, alle Regler, Lage, Drehung, Größe, Biegung, „Reset“); „Copy to other side“ spiegelt den aktuellen Stand einmalig hinüber, z. B. wenn beide Seiten vorher getrennt bearbeitet wurden. Zwei Punkte ergeben eine Gerade, erst ab drei Punkten eine Kurve; anliegende Bänder werden nur dort nach außen geschoben, wo sie in den Körper tauchen würden. „Mirror to the other side“ (Option `mirror`) legt ein Spiegelbild an der Mittelebene der Ente an, das jeder Änderung folgt (Punkte, Maße, Farbe; wandert die Form zur Seite, geht das Bild gegenläufig). **Aufgemalte Teile:** Brust-Emblem, Kragen (Ausschnitt des Anzugs), Gürtel, Höschen, Streifen, Haaransatz und Gesichtsplatte stehen gestrichelt unter „Parts“ und lassen sich auch per Klick auf die Stelle am Körper wählen; ein gelber Punkt-Anfasser verschiebt sie (Emblem frei über den Körper, Linien nur hoch/runter, Gesichtsplatte vor/zurück), Regler und Farbe im Panel, live ohne Neubau (`RubberDuck.updatePaint`). Neue Felder: `chestZ` (Emblem seitlich, Richtung wie `chestY`), `chestRot` (Grad; das Emblem wird entlang der waagrechten Körpernormale projiziert), `collarDip` (Kragen vorn tiefer), `collarV` (0 rund bis 1 V-Ausschnitt), `beltW`, `stripeW` (Breite). **Umhang:** Form-Regler (Länge, Breite am Hals, Weite unten, Kragenhöhe, wie weit um den Hals, Anlegen an die Seiten, Bauschen; `xf.cape.form`) und Griffpunkte wie bei anderen Teilen – verformt wird die Ruheform, das Flattern läuft darauf weiter. **Griffpunkte („Shape handles“):** 3×3×3 Punkte um das ganze Teil bzw. ein gewähltes Stück, Ziehen verformt es weich (quadratische Interpolation, der gezogene Punkt nimmt die Fläche genau mit); „Mirror left/right“ zieht den Gegenpunkt gespiegelt mit, Punkte auf der Mittellinie bleiben darauf; per Tastatur über „Handle“-Auswahl und Zahlenfelder. Technisch steckt jedes Teil in einer eigenen Gruppe mit Drehpunkt in seiner Mitte (darin eine innere Gruppe für den globalen Umbau); Anpassungen stehen als `xf` (`p` Verschiebung, `r` Drehung in Grad, `s` Maßstab, `c` Farbe, `hide`, `sub` = dasselbe je Unterteil plus `b` Biegung, `l` = 81 Zahlen Griffpunkt-Verschiebung je Teil bzw. Unterteil, `form` = Form-Regler, `sub.<Stück>.geo` = Maße der Grundform bzw. Schlauch-Punkte `pts`) im Outfit bzw. in der Zubehör-Option. Unterteile mit Namen (Schnabel, Flügel, Augen, Helm, Mütze, Ohren, Umhang) werden über den Namen angesprochen, Zubehör-Stücke über ihre Reihenfolge im Code – wird ein Zubehörteil im Code umgebaut, können dort gespeicherte Unterteil-Änderungen verrutschen | — |

**Race (`race/`)** – Neubau des Autorennens mit aktuellem Three.js (r188) und Jolt-Physik (Federung, Getriebe, Reifen, Kollisionen nach Masse).

- **Fahrzeuge:** elf Klassen mit 90 Fahrzeugen – Classics (BMW M3 Sport Evo, Mercedes 190E Evo II, BMW 2002 turbo, Nissan Fairlady Z, Ford Capri Group B, Lancia Delta HF Integrale Evo 2, Alfa Romeo GTV6), Muscle (Mustang Fastback '67, Mustang Mach 1, Corvette Grand Sport, Pontiac Firebird Trans Am, Dodge Charger R/T, Chevrolet Camaro Z28, Plymouth Hemi 'Cuda), Sports (Porsche 911 Carrera S, BMW M3 E92, BMW M2 Competition, BMW M3 Touring, Nissan GT-R Nismo, Porsche 718 Cayman GT4, Nissan Z, Mitsubishi Lancer Evo IX), Supercars (Ferrari SF90 XX, Porsche 918 Spyder, Ferrari 849 Testarossa, Koenigsegg One:1, Lamborghini Revuelto, Ferrari F40 LM, LaFerrari), Race cars (`gt`, im Chat `!gp open gt`, `gt3` oder `dtm`: Porsche 911 GT3 R, Audi A4 DTM, Ferrari 296 GT3, Porsche 917K; Slicks, viel Abtrieb, knapp schneller als die Supercars), Tuning (VW Golf 1 VR6 Turbo, BMW E36 Turbo, Honda Civic Type R Turbo, Nissan 180SX, Nissan 350Z, VW 1303 Wide Body, VW T1 Low Turbo, dazu als Breitbau BMW E30 und E34 M5, VW Golf 2, Golf 3 VR6 und Passat Variant, Mercedes 190E und 500 TE, Audi RS2 Avant), Small tuning (Fiat 126 Turbo, Mini Cooper, Seat Ibiza Cupra, Trabant 601, Fiat 500, Opel Corsa A GSi, Peugeot 205 GTI Rally, alle verbreitert und auf ähnliche Rundenzeiten abgestimmt), Bus race (VW T1, T2, T3, Mercedes Sprinter, VW ID. Buzz mit E-Antrieb, Iveco Daily, alle fürs Rennen getunt), Trucks (Volvo FH Racing, Actros „Naftal“, Caterpillar CT680, Ural-4320, DAF XF 95; Begrenzer 160 km/h, Scania R 440, Volvo VNL 860), PUBG (Zima, Mirado, Buggy, Rony, Dacia, Food Truck, Coupe RB, Blanc mit E-Antrieb, Pickup Truck, UAZ, Pony Coupe, Porter, BRDM-2 mit eigenem Fahrerraum, Pico Bus mit E-Antrieb, Tukshai mit Lenker und einem Vorderrad – Nachbauten nach den realen Vorbildern, alle auf rund 112 s je Waldrunde abgestimmt). Gegner sind gemischte Fahrzeuge der gewählten Klasse und rücken in die Nähe des eigenen Autos; 60 % des echten Abstands bleiben, schnellere Autos sind also auch als Gegner schneller. **Stufen:** Allein gegen die KI merkt sich das Spiel die beste Runde je Strecke und Auto (im Browser): Easy fährt knapp 4 % langsamer, Medium gut 1 % langsamer, Hard gut 1 % schneller als diese Runde, notfalls mit mehr Leistung. Ohne gemerkte Runde und in Mehrspieler-Räumen gelten feste Stufen (`match`, `level` in `race/js/ai.js`). Auf Geraden hält jeder Gegner seine Spur und zieht erst vor der Kurve auf die Ideallinie. Mit der KI am Steuer liegen die Fahrzeuge einer Klasse im Wald höchstens 2,5 s je Runde auseinander, auf der Küste bis gut 4 s (Busse); dafür angepasste Werte sind in `race/js/specs.js` begründet. Ohne Modelldatei in `data/race/` erscheint ein Fahrzeug nicht im Menü.
- **Überschlag:** Autos können sich überschlagen. Wer schnell quer in Kies oder Gras rutscht, dessen Räder graben sich ein (`DIG` in `race/js/physics.js`): Bis etwa 80 km/h bremst das nur, darüber kippen zuerst hohe Fahrzeuge, ab etwa 150 km/h auch Pkw; flache Supersportwagen fast nie. Kommt das Auto wieder auf die Räder, geht es weiter, sonst wird es nach knapp 3 s geborgen („Rolled over“). Prüfung: `node scripts/check_race.mjs data/race roll`.
- **Strecken:** Auswahl im Menü („Change track“), im Mehrspieler-Raum durch den Host, im Chat mit `!gp open <class> [laps] [forest|coast|dustline|ridge] [sunny|sunset|night|foggy|rainy|snow|random]`; Rundenrekorde gelten je Strecke: „Records“ zeigt sie über alle Klassen, je Klasse oder je Auto, Einzelrennen stehen in einer eigenen Liste („Solo lap records“). Einen neuen Strecken- oder Klassenrekord melden Spiel und Stream-Overlay sofort; Runden mit dem ganzen Auto neben der Strecke zählen dafür nicht. **Coast circuit** (4,18 km, 18 Kurven, 63 m Höhenunterschied): Küstenstraße in der Abendsonne mit Hafen und Promenade, Serpentinen, beleuchtetem Tunnel (eigenes Licht, Nachhall, Augen gewöhnen sich) und Kuppe mit Meerblick. Eine Strecke besteht aus `race/js/tracks/<id>.js` (Verlauf, Gelände), `<id>-world.js` (Aussehen) und `<id>-plan.js` (Bauten), dazu ein Eintrag in `race/js/track.js`, `race_srv/chat.py` und `node scripts/build_race_net.mjs`; geladen wird nur die gewählte. Bilder und Felsen der Küste: `scripts/build_race_coast.py`, `RACE_SET=coast node scripts/build_race_props.mjs`.
  - **Dustline** (4,01 km, 15 Kurven, nur PUBG-Klasse): Wüstenstadt mit Hauptstraße, lange Gerade mit Tankstelle und Schrottplatz, 750 m Schotterfahrbahn (weniger Halt, lange Staubfahnen; Geländewagen kommen besser zurecht, `loose` in `race/js/specs.js`), Schlucht mit Felsbogen, Sprungkuppe, Stahlbrücke. Dazu ein Frachtflugzeug mit Fallschirmkisten, Leuchtraketen neben der Strecke und ein Sandsturm, der etwa alle 2,5 Minuten für knapp eine halbe Minute hinter dem Führenden herzieht: allein bremst er Nachzügler leicht, im Mehrspieler ist er nur Optik (abschaltbar unter Settings, „Sandstorm“). Alles davon ist zu hören (`race/js/audio-show.js`, berechnet statt aufgenommen): Propellerbrummen mit Doppler, Raketen mit verzögertem Knall, zischende Leuchtfackeln, landende Kisten, Sturmtosen und Sand auf dem Blech. Dateien: `race/js/tracks/dustline*.js`, Texturen `RACE_SET=dustline scripts/build_race_coast.py`. Strecken nur für bestimmte Klassen: Feld `only` in der Streckendatei, dazu `ONLY` in `race_srv/chat.py`.
    - **Gefechte am Rand:** an vier Stellen neben der Straße (je Seite ein Trupp hinter Sandsäcken und ein Kampfpanzer), an drei Stellen auf den Felsabsätzen der Schlucht und auf Dächern und Hotelbalkonen der Hauptstraße beschießen sich zwei Trupps: Feuerstöße, Granaten, Nachladen, Stellungswechsel. Über der Schlucht kreist ein Hubschrauber und feuert auf die Felskanten, alle 20 bis 30 Sekunden jagen zwei Jets im Tiefflug über die Strecke und werfen Bomben weit neben die Straße, dazu Flak. Reine Kulisse, Autos nehmen keinen Schaden. Abschaltbar im Menü („Firefights beside the track“); Code in `race/js/tracks/dustline-war.js`, Soldaten und Fahrzeuge aus `dustline-army.js` (Modelldatei `data/race/war.glb`, ohne sie bleibt der Rand leer).
    - **Panzerschlacht hinter der Stadt:** fünf Kampfpanzer rollen mit Infanterie innen neben der langen Kurve her und beschießen eine Stellung mit T-90, Wall und Panzersperren; zwei Hubschrauber fliegen über die Straße an und feuern Raketen. Beginnt, wenn man in die Nähe kommt, und fängt von vorn an, wenn man weit weg ist. Reine Kulisse, gleicher Schalter wie die Gefechte. Modelle in `data/race/war.glb` (gitignored wie die Autos, gebaut mit `scripts/build_race_war.mjs`; fehlt die Datei, bleibt die Ebene leer), Code in `race/js/tracks/dustline-battle.js`.
    An zwei Stellen stehen Häuser im Stil von PUBG (`data/race/village.glb`); daraus kommt auch die Versorgungskiste mit der blauen Plane, die in der PUBG-Klasse auf jeder Strecke landet. Fehlt die Datei, läuft alles mit einfachen Kisten.
  - **Ridge pass** (4,47 km, alle Klassen): Bergstraße mit rund 3 km Schotter in drei Abschnitten, sechs Kehren und 100 m Höhenunterschied. Vom See durch den Wald hinauf, Sprungkuppe, in den Fels gesprengter Tunnel, Holzbrücke über die Klamm mit Bach, wieder hinunter. Holzgeländer, Bruchsteinmauern und Felsanschnitte statt Leitplanken; Almhütten, Seilbahn, Bootssteg, Schneegipfel. Auf Schotter weniger Halt und graue Staubfahnen (`dust` in der Streckendatei). Der Schotter hat echtes Relief (`relief` in `ridge.js`: Wellen, Fahrspuren, Schlaglöcher, Pfützen, Kieswall am Rand), das Bild und Physik gemeinsam nutzen; Räder werfen Steine, Pfützen spritzen, Staub leuchtet im Gegenlicht. Hinter einem ganzen Feld wird er dünner, damit man die Strecke noch sieht (`VEIL` in `race/js/fx.js`). Der See spiegelt Berge und Wald und glitzert, dazu Taldunst und Sonnenstrahlen (`air`, `bloom` in `ridge-world.js`; Dunst und Strahlen entfallen auf niedriger Grafik). Die Berge haben Erosionsrinnen, Felsbänder, Schnee in Rinnen und auf Absätzen, Geröll, eigenen Schattenwurf und ziehende Wolkenschatten; die Reliefkarte dafür rechnet `ridge-relief.js` beim Laden auf der Grafikkarte. Dazu Leben (`ridge-life.js`, alles selbst gebaut): Kuhherden auf den Wiesen, kreisende Greifvögel, ein Dohlenschwarm am Gipfelkreuz, ein Wasserfall am Kopf der Klamm (von der Holzbrücke links zu sehen) und einer von der Bergwand in den See. Texturen kommen von den anderen Strecken, es wird nichts extra geladen. Dateien: `race/js/tracks/ridge.js` (Verlauf, Gelände), `ridge-world.js` (Aussehen), `ridge-plan.js` (Bauten) Über die Straße spannen sich zwei Felsbögen, in den Felsanschnitten liegen sieben Höhlen (`ridge-rocks.js`). In der Luft schweben Pollen, unter Bäumen fallen Nadeln (`ridge-air.js`; nicht auf niedriger Grafik und nicht bei `prefers-reduced-motion`).
- **Wetter:** „Change track“, Lobby und Chat kennen Sunny, Foggy, Rainy und Random. Nebel nimmt nur die Sicht (rund 200 m), die Fahrbahn bleibt trocken. Random lost im Einzelrennen bei jedem Start, in der Lobby nach jedem Rennen.
- **Schriftzug auf Coast:** Auf der Bergkette steht der Kanalname in 54 m hohen Buchstaben (`race/js/tracks/bigsign.js`), ohne Zusätze wie `_HD`; auf dem Testserver mit `?sign=Name`.
- **Regen:** Jede Strecke lässt sich unter „Change track“ auf „Rainy“ stellen (Chat: `!gp open <class> <track> rain`). Nasse, spiegelnde Fahrbahn, Gischt hinter den Autos, Tropfen auf den Scheiben, eigene Geräusche. Pfützen stehen in Senken und an den Rändern, die Ideallinie bleibt meist frei; wer schnell durchfährt, schwimmt auf. Regenrekorde zählen getrennt. Reifen wählt man im Menü unter „Tyres“ (Automatic, Standard, Rain, Off-road); Automatic nimmt den schnellsten für Strecke und Wetter. Forest und Ridge haben bei Regen Nebelbänke in den tiefen Lagen (`mist` in `race/js/tracks/*-world.js`, gezeichnet in `race/js/shade.js`), Coast und Dustline nicht. Pfützen auf festem Boden kosten Halt und bei hohem Tempo etwas Fahrt, nur echter Matsch bremst stark (`T.mud` in `race/js/track.js`).
- **Abendrot, Nacht, Schnee (`race/js/hours.js`):** Ebenfalls unter „Change track“, in der Lobby oder im Chat (`sunset`, `night`, `snow`). Abends steht die Sonne tief, nachts fahren alle mit Scheinwerfern unter Mond und Sternen; der Halt ist wie bei Sonne. Schnee gibt es auf Forest und Ridge: festgefahrene Decke mit freigefahrenen Spuren, Eisplatten, Schneefall und Pulver hinter den Rädern, rund ein Drittel weniger Halt; dafür gibt es Winterreifen (die Automatik nimmt sie von selbst). Jede Fassung hat eigene Rekorde.
- **Reifen, Federung, Untergründe (`race/js/tyres.js`):** Jedes Auto hat einen eigenen Reifentyp („Standard“ in der Auswahl „Tyres“): Semi-slick (Supercars, Tuning), Sport, Road, Off-road (UAZ, BRDM, Zima, Rony, Pickup, Ural), Mud-terrain (nur der Buggy: hält auch in nassem Matsch und in Pfützen) und Truck. Auf Asphalt ändert sich fast nichts, daneben viel: festgefahrener Schotter, loser Schotter am Rand, Matsch und Wasserlöcher (Ridge pass), Sandzungen (Dustline), jeweils mit eigenem Halt, eigener Bremswirkung, Spur mit Profil und Geräusch. Matsch- und Sandstellen stehen als `patches` in der Streckendatei und liegen immer gegenüber der Ideallinie; Bild und Physik nutzen dieselbe Form. Geländewagen haben weiche Federn mit langem Weg. Beim Buggy und beim Hot Rod sieht man das Fahrwerk arbeiten: Lenker, Schraubenfedern, Dämpfer, Blattfedern und Starrachse gehen mit den Rädern (`race/js/linkage.js`, neue Autos dort als Regel eintragen). Prüfung: `node scripts/check_race.mjs data/race ground`.
- **Forest circuit:** Waldstrecke, 3,78 km, Start-/Zielgerade 1026 m, Tribüne mit Publikum, Boxengebäude mit eingerichteten Boxen, Startampel, Brücken, Streckenposten und Zuschauerbereiche an sieben Kurven. Fahnen und Zuschauer bewegen sich (bei „Bewegung reduzieren“ nicht). Bauten in `race/js/scenery.js` und `stand.js`, Dichte je nach Grafikeinstellung. Neu berechnen: `python3 scripts/build_race_turf.py race/assets` (Rasen), `scripts/build_race_scenery.mjs` (Boxen).
- **Modelle bauen:** Alle Regeln stehen im Kopf von `scripts/build_race_cars.mjs` (u. a. `hinge` offene Klappen schließen, `art` Lackbild neu zeichnen, `wide`/`lower`/`camber`/`size` für Tuning, `relief`/`fine` für Fugen und Verschattung, `away` Teile aus Fahreraugen ausblenden, `thin`/`fuse` gegen zu viele Dreiecke). Die Innenräume von T2 und T3 sind nach Fotos der Originale modelliert (`scripts/race_bus_cabins.mjs`, Skalen `race/js/fitout-bus.js`, gemeinsame Maße `race/js/bus-lage.js`; wer Instrumente verschiebt, ändert auch die Zeile in `DIALS` und baut neu), Teile für T1 und Käfer in `scripts/race_kits_vw.mjs`. `body: 'bus'` in `race/js/specs.js` gibt das Bus-Verhalten auch außerhalb der Bus-Klasse, Motorart `ev` = E-Antrieb (`race/js/engine-ev.js`, Anzeige `race/js/dash-ev.js`).
- **Tiefe und Räder:** Fahrzeuge haben eine beim Bau berechnete Umgebungsverschattung (`scripts/race_ao.mjs`, Anzeige `race/js/ao.js`); Räder werden beim Bau gerade ausgerichtet, der Sturz steht als `cam` im Modell. Regeln in `race/cars.json`: `track` (Räder nach außen), `pump` (Reifen rund), `lift` (flackernde Teile abrücken), `lean` (sparsame Verschattung). `RACE_NOAO=1` baut zur Probe ohne Verschattung.
- **Fahrer:** Racing driver und Racing driver (woman) mit sieben Anzug-Designs je nach Auto und Lackfarbe (`race/js/suits.js`; Modelle `data/race/driver.glb`, `driver-f.glb`, `suit-*.webp`, gebaut von `scripts/build_race_racer.mjs`), Hippie (Standard im Busrennen) oder Duck (alle Enten-Outfits), dazu wahlweise ein Enten-Aufkleber: er sucht sich die größte freie, glatte Lackfläche auf der Haube (`race/js/deck.js`), weicht Hutzen, Motoraufbauten und Waffen aus und geht sonst aufs Dach. **Designs** (Menü „Design“, `race/js/livery.js`): gezeichnete Folierungen über Seiten, Haube und Dach auf der gewählten Lackfarbe – LuCKoR HD, Entry, Luke, Sunset, Surf, Flower power, Racing stripes, Flames, Skull (Tür und Haube, immer auf freiem Blech), vier Renn-Designs mit Startnummer und erfundenen Sponsoren (Heritage stripe, Works team, Endurance, Shards), My duck (eigene Ente groß auf der Tür), Duck squad (acht Enten auf der Welle, die eigene vorn), dezent Two-tone und Pinstripes. Lackfarbe und Design sind getrennt wählbar, die Farbe bleibt sichtbar; Standard ist „Plain paint“. Gegner (und „Surprise“) lost das Spiel je Rennen aus: gut die Hälfte auffällig, der Rest dezent oder einfarbig. Das Bild für „Luke“ liegt nicht im Repo (`data/race/sticker_luke.webp`), ohne es bleibt nur der Hintergrund. Im Cockpit drehen Hände und Lenkrad mit, Instrumente und Spiegel sind echt. Die Ente misst Dach, Lehne, Sitz und Tür des Autos aus und drückt sich in den Platz, statt hindurchzuragen. Gegner im gleichen Modell bekommen deutlich verschiedene Lackfarben (`race/js/paint.js`, im Mehrspieler `race_srv/room.py`).
- **Bedienung:** W A S D oder Pfeile bzw. Gamepad, `C` Kamera, `R` Auto holen und reparieren, umsehen mit `Q`/`E`, zurück mit `B` oder Druck auf den rechten Stick, frei umsehen mit dem rechten Stick oder gedrückter rechter Maustaste (von außen ganz herum bis 180°, im Cockpit knapp 100°), `I` Bildrate und Grafikspeicher. Über anderen Fahrzeugen stehen bis 110 m die Fahrernamen; ganz nah werden sie durchsichtig (Settings → „Driver names above vehicles“). Im Einzelrennen lässt sich eine durchscheinende Hilfslinie einschalten (Settings → „Racing line“, `race/js/guide.js`): sie führt vom eigenen Auto weich auf die Ideallinie. Rote Pfeile erscheinen nur, wenn das Auto für die nächste Kurve gerade zu schnell ist, gerechnet mit seinem Grip, Abtrieb, Gewicht, seinen Reifen und Schäden. Schäden im Menü „Damage“ (Full/Light/Off); Banden verzeihen mehr als Zusammenstöße, Anlehnen kostet fast nichts, quer hinein mit 90 km/h ist das Ende. Einzelrennen pausieren, wenn der Tab in den Hintergrund geht oder das Gamepad getrennt wird (Gamepads mit Standard-Belegung). Bei zu niedriger Bildrate sinkt die Auflösung schrittweise bis auf 55 %; für integrierte Grafik empfiehlt sich „Low“ (Settings → Graphics). Spuren, Rauch und Staub entstehen an jeder Achse, Zwillingsreifen der Trucks ziehen doppelte Spuren.
- **Bildrate begrenzen:** in den Einstellungen unter „Frame rate limit“ (None, 120, 90, 60, 45). Das spart Strom und Hitze, zum Beispiel neben OBS; die automatische Auflösung richtet sich nach der Grenze.
- **Zuschauer und Siegerehrung:** acht Figuren mit echten Bewegungen (Mesh2Motion, CC0; `race/assets/folk.glb`, gebaut von `scripts/build_race_folk.mjs`, gezeichnet von `race/js/folk.js`). Sie sitzen, reden und telefonieren; kommt das Feld auf 40 bis 80 m heran, klatschen und jubeln sie. Bei der Siegerehrung steigen die ersten drei Fahrer aus und jubeln vor ihrem Auto: Rennfahrer ohne Helm (sechs Köpfe, Overall in der Farbe wie im Auto), Hippie oder Ente mit ihrem Outfit (`race/js/crew.js`; Modell `data/race/crew.glb`, gebaut mit `STAND=…` von `scripts/build_race_hippie.mjs` und `scripts/build_race_crew.mjs`). Fehlt das Modell, feiert die Boxencrew.
- **Ton:** Motoren werden im Browser berechnet (`race/js/engines.js`, AudioWorklet, braucht https oder localhost), abgeglichen mit echten Aufnahmen; Gegner mit Doppler, im Cockpit gedämpft; in offenen Autos (`airy` in `race/js/specs.js`: Buggy, Eldorado) klingt es wie draußen, und es regnet hinein. Aufprall und Schrammen klingen je nach Hindernis (Leitplanke, Stein, Holz, Stahlträger, Erde, Reifenstapel, Auto); welches wo steht, sagt `solid` in `race/js/tracks/<id>.js`. Kugeltreffer: Blech, Querschläger, Boden, dicht vorbei. Auf Regenstrecken kommen echte Aufnahmen dazu (`assets/sounds/rain/`, nur dann geladen): Prasseln, Tropfen auf dem Autodach im Cockpit, Rollen auf nasser Straße nach Tempo. Pfützen werden berechnet: dumpfer Schlag beim Eintauchen, dann Wasserdruck und Spritzen im Radkasten, genau so lange, wie Räder im Wasser sind, nach Tempo und Tiefe, auch von Gegnern.
- **Scheibenwischer** (`race/js/wipers.js`): laufen bei Regen von selbst, bei Tempo schneller, und machen die Scheibe dort frei, wo das Blatt gerade war; im Cockpit leise zu hören. Ihre Lage misst `scripts/build_race_wipers.mjs` an den Modellen (nach jedem Neubau eines Autos mit dessen id laufen lassen), die starren Wischer der Modelle fallen dabei weg. Ohne Wischer: Buggy und Hotrod. Bei „Bewegung reduzieren“ stehen sie, die Scheibe bleibt trotzdem klarer.
- **Explosionen und Treffer** (`race/js/blast.js`): Blitz, Druckwelle, Feuerball, der zu Rauch erkaltet, Brocken und Brandfleck; Kugeln hinterlassen Löcher im Blech und Sprünge im Glas (weg nach `R` oder Reparatur), daneben spritzen Erde, Stein, Holz oder Funken. Bei „Bewegung reduzieren“ ohne Blitz und Druckwelle.
- **Bewegungsunschärfe im Cockpit:** Das eigene Auto bleibt aus dem Cockpit scharf (Armaturen, Federn, Reifen), nur die Umgebung verwischt (`opts.sharp` in `race/js/post.js`).
- **Kleine Fenster:** Unter 1100 px Breite bleibt oben ein freies Feld für Auto und Streckenflug, das Menü rollt darunter; auf dem quer gehaltenen Telefon steht das Auto links. „Start race“ bleibt immer sichtbar. Die Grenzen stehen in `race/race.css` („Kleine Fenster“) und `stagebox()` in `race/js/main.js`.
- **Laden:** „Start when ready“ lässt sich schon beim Laden drücken, das Rennen beginnt dann von selbst. Die Shader werden vorbereitet, ohne die Seite lange einzufrieren (`settle` in `race/js/post.js`). Beim Fahrzeugwechsel im Menü bleibt das alte Auto stehen, bis das neue fertig ist; dauert es länger, erscheint ein Balken. Einmal übersetzte Shader bleiben behalten, der zweite Wechsel geht sofort. In der Mitte stehen Kreisel, Text und Balken, beim Autowechsel der Name des Autos. Ein neues Auto wird unsichtbar Teil für Teil gezeichnet, bevor es erscheint (`ready`/`breakin` in `race/js/post.js`), und das Modell lädt schon, wenn der Zeiger auf seinem Eintrag steht (`peek` in `race/js/garage.js`). Eine andere Strecke lädt erst beim Start. Bis dahin schaltet ein Knopf („Show track“/„Show vehicle“) zwischen fünf kurzen Flügen über die Strecke (`data/race/track-<id>.avif`, bei reduzierter Bewegung nur das Standbild `.webp`) und dem Auto um, das schon auf der gewählten Strecke steht: auf einem Rundumbild vom Startplatz mit deren Sonne und Spiegelungen (`track-<id>-plate.webp`, `race/js/plate.js`). Alles baut `scripts/build_race_clips.mjs` (`--clips` nur Flüge, `--plates` nur Rundumbilder); nach Umbauten an einer Strecke neu laufen lassen. Nach „Start race“ zeigt ein Ladebildschirm Strecke und eigenes Auto mit Balken, auch über das Neuladen der Seite hinweg (`race/js/splash.js`).
- **Lokal starten:** `python3 scripts/race_dev.py` → `https://<Rechner>:8099/` (selbst ausgestelltes Zertifikat einmal bestätigen). „Multiplayer“ öffnet dort einen Testraum ohne Anmeldung; jedes weitere Fenster oder Gerät ist ein weiterer Fahrer (bis 10). Bricht eine Verbindung ab, fährt die KI weiter. Nach einem Abbruch in der Lobby bleibt der Platz erhalten; steigen alle Fahrer aus oder lädt niemand fertig, kehrt der Raum von selbst zur Lobby bzw. zum Ergebnis zurück.
- **Viewer:** Knopf „Viewer“ im Menü oder `/race/?viewer` (Dashboard-Kachel „Race vehicle viewer“): jedes Fahrzeug mit der Grafik des Rennens ansehen – ziehen dreht, Mausrad zoomt, feste Ansichten (vorn, Seite, hinten, oben, innen, Vorder- und Hinterrad), Lenkung und Raddrehung zum Prüfen, Lack/Design/Fahrer umschalten, `H` blendet die Leisten aus. Admins hinterlegen je Fahrzeug eine Notiz (`data/race-notes.json`). Der alte Car Viewer und der Car Editor kennen nur die Autos des alten Rennens.
- **Tuning-Bausätze:** Umbauten stehen je Auto in `scripts/race_kit_<id>.mjs`, gemeinsame Teile (Felgen, Verbreiterungen, Diffusor, Flügel, Hauben, Lampen) in `scripts/race_kit_tune.mjs`. Endrohre immer mit `pipe()` setzen: Schürze, Blech und Diffusor bekommen dann von selbst einen Ausschnitt mit 20 mm Luft.
- **Driften:** Der Fahrer lenkt selbst gegen, das Auto hilft nicht. Beim Gegenlenken gibt es mehr Einschlag, im Drift sind Stabilisierung und Traktionskontrolle weitgehend offen (`race/js/physics.js`, `loose`). Nur die KI behält ihre Hilfen. Die Handbremse löst das Heck sofort, der Winkel wächst danach gebremst und bleibt fangbar (`DRIFT` in `race/js/physics.js`).
- **Have a nice day** (Fahrmodus mit Waffen, im Menü unter „Race“ → „Mode“, allein und im Mehrspieler, jede Klasse und Strecke; Regeln und Zahlen in `race/js/guns.js`, `ARMS`, Bild in `race/js/guns-view.js`): Jedes Auto trägt seine eigene Waffe, z. B. Zwillings-MG, Gatling, Kanone, Granatwerfer, Spulenkanone, Waffenbehälter, MG hinter Schild, Dachturm oder Läufe am Rammbügel. Alle schießen gleich stark, nur das Aussehen ist verschieden. Zuordnung, Lack, Größe und Platz stehen in `GUNS` in `race/js/gun-types.js`; `race/js/gun-seat.js` sucht am Blech eine freie Stelle und baut die Stützen, `race/js/gun-model.js` liefert Grundformen und Werkstoffe. Je Schuss rückt der Gurt eine Patrone weiter und eine Hülse fliegt aus dem Auswurf (`belts`, `out`). Die Vorschau im Menü zeigt die Waffe an jedem Auto, sobald der Modus gewählt ist. Motoraufbauten sitzen knapp hinter der Vorderachse, über dem Motor. F oder LB halten feuert, nach gut 3 s Dauerfeuer überhitzt es. Ringe auf der Strecke geben Reparatur, Schnellfeuer, Raketen, Minen oder Öl; G oder RB setzt die zweite Waffe ein (die Handbremse liegt dann nur auf Leertaste und A). Zerstörte Autos stehen nach 3,5 s wieder auf der Bahn. Schaden ist immer an (mindestens leicht), die Redzone aus, Rundenzeiten zählen nicht für das Lerntempo der Gegner. Prüfen: `node scripts/check_race_guns.mjs`.
  - **Klasse „Armed cruisers“** (`nice`, im Chat `!gp open nice` oder `chevy`): Chevrolet Bel Air, Impala SS 409, Chevelle SS, El Camino SS, Cadillac Eldorado, Pontiac Bonneville '58 und Ford Hot Rod mit Totenkopf-Design und Motoraufbau in Chrom auf der Haube (Kompressor mit drei Einlässen, Doppelturbo, Ansaugtrichter oder breiter Einlass; `plus` in `GUNS`). Die Klasse beginnt mit Waffen; mit „Mode: Race“ im Menü oder „Weapons: Off“ in der Lobby fährt sie ein normales Rennen, die Motoraufbauten bleiben. Sie rütteln mit der Drehzahl. Der Motoraufbau schaukelt mit dem Motor um die Kurbelwelle (`race/js/rock.js`): im Leerlauf ungleichmäßig, beim Gasgeben kippt er zur Seite und federt zurück, bei gehaltener Drehzahl steht er fast still.
  - **Im Mehrspieler** schaltet der Host sie für andere Klassen mit „Weapons (Have a nice day)“ ein, die Redzone ist dann aus. Technik in `docs/race-net.md`.
- **Altes Metall (`race/js/patina.js`):** Modelle ohne eigene Bilder bekommen mit `patina: true` in `race/js/specs.js` abgeplatzten Lack, Rost und angelaufenen Stahl aus Fotos (`race/assets/metal_*.webp`, Poly Haven, CC0), bisher der Buggy.
- **Nichts schwebt:** `scripts/check_race_attach.mjs` sucht Teile, die mehr als gut 1 cm Luft zur Karosserie haben (Flügel, Spiegel, Lampen, Auspuff), und läuft nach jedem Bau automatisch mit. Gemeldete Teile anbauen, Höhen von Stützen immer mit `sonde().top()` am Blech messen.
- **Windschatten:** Bis 45 m dicht hinter einem anderen Auto sinkt der Luftwiderstand um bis zu 42 %, hinter Lastwagen und Bussen am stärksten (`TOW` in `race/js/physics.js`); am Tacho leuchtet dann „Slipstream“. Gilt auch für die KI.
- **Redzone, Kisten, Powerups** (PUBG-Klasse, auf jeder Strecke, abschaltbar in den Einstellungen bzw. vom Host in der Lobby; Regeln und Zahlen in `race/js/zone.js`, `RULES`): Ein- bis zweimal je Runde schlagen ohne Ansage Bomben knapp vor einem zufälligen Auto ein, bis zum Rennende. Ein Einschlag in der Nähe wirft das Auto und verbeult es, zerstört es aber nicht. Die Bombe reißt ein echtes Loch in die Straße (`race/js/crater.js` Form, `race/js/crater-view.js` Bild, `W.hole` in `race/js/physics.js`): Belag, Randstein und Boden werden aufgeschnitten, die Schollen daraus fliegen mit ihrer eigenen Oberfläche weg, bleiben liegen und lassen sich wegstoßen; im Trichter liegt Erde mit weniger Halt. Jedes PUBG-Auto kommt auch aus dem Stand wieder heraus. Die Krater bleiben, eine Fahrbahnhälfte bleibt immer frei. Das Flugzeug wirft bis zum Schluss Kisten an zufälligen Stellen auf die Straße (`RULES.drop`), sie bleiben als festes Hindernis liegen; erst wenn es eng wird (18 Kisten, 6 Bombardements), machen die ältesten Platz, geplünderte zuerst. Wer mit weniger als rund 1 m Abstand vorbeifährt, plündert sie (jede nur einmal, danach offen und ohne Rauch). Eingesetzt wird mit `F` bzw. LB: ab Platz 2 bis zu 15 s mit bis zu 50 % mehr Beschleunigung oder 10 % mehr Höchsttempo, weiter hinten länger und stärker; der Führende bekommt eine Ölspur oder eine Reparatur. Wer durch das Öl fährt, dem bricht das Heck aus, und knapp zwei Sekunden lang fehlt Grip beim Lenken und Bremsen (`OIL` in `race/js/physics.js`). Im Mehrspieler entscheidet der Server (`race_srv/zone.py`), alle sehen dasselbe.
- **Items von Zuschauern** (Mehrspieler, Vorgabe aus; `!gp items on` oder „Viewer items“ in der Lobby): Zuschauer schenken einem Fahrer mit Bits, Kanalpunkten oder Subs Repair, Boost oder Shield, z. B. `Cheer25 boost @Ben`. Einsetzen mit F oder LB (mit Waffen X oder Steuerkreuz hoch), die OBS-Übertragung nennt Absender und Fahrer. Regeln, Preise und Adresse für Streamer.bot in `docs/race-net.md`, Prüfung `scripts/check_race_gifts.mjs`.
- **Auspuffflammen:** Jeder Boost schlägt an den echten Endrohren des Autos heraus, auch an Sidepipes, Lkw-Kaminen und den Motoraufbauten der Cruiser (`PIPES` in `race/js/pipes.js`); Elektroautos leuchten blau. Neue Autos dort eintragen.
- **Hupe:** Taste H, am Gamepad X; je Fahrzeugart anders (`HORN` in `race/js/audio.js`), alle im Raum hören sie. Auch die KI hupt, wenn sie länger festhängt.
- **Nach dem Ziel:** Solange noch jemand fährt, steht im Feld oben links und im Stand der OBS-Übertragung grün mit Häkchen, wer schon im Ziel ist; die Ergebnistafel bleibt ohne Grün. Danach zeigt das Spiel ein Fernsehbild der Autos, die noch fahren (dieselbe Regie wie in OBS, Menschen zuerst); C schaltet durch die eigenen Kameras und zurück. Im Mehrspieler läuft das Rennen, bis alle Menschen im Ziel sind, höchstens bis sie ein Auto überholt, das schon im Ziel war (spätestens zwei Mindestrunden nach dem Sieger).
- **Motorklang je Auto:** 14 Motorbauarten (`race/js/engines.js`), daraus eine eigene Stimme für jedes Auto (`race/js/voices.js`): weicher, dumpfer, kerniger oder offener Auspuff, Nachblubbern (`boom` = dumpf statt knallig, z. B. Ferrari 296 GT3), Turbopfeifen, Kompressor, VR6, Fünfzylinder, Zweitakter. Nach Änderungen `node scripts/build_race_voices.mjs` (Lautheit angleichen) und mit `--check` prüfen. In der Startaufstellung dreht der Motor beim Gasgeben hoch.
- **Gegner:** Sie fahren die Ideallinie (außen anfahren, innen am Scheitel, nach außen tragen lassen), mit demselben Auto wie ein Mensch und ohne Zuschlag; Easy, Medium und Hard unterscheiden sich im Kurventempo. Fährt jemand neben ihnen, lassen sie ihm Platz und fahren die Kurve auf ihrer Seite, statt auf die Ideallinie zu drängen. Maßstab ist immer der beste Mensch: Hard fährt 1 %, Medium 3 %, Easy 5 % langsamer als dessen Bestrunde, allein (`match` in `race/js/ai.js`) wie im Mehrspieler (`createForm`; der Server schickt die gespeicherten Bestrunden mit, im Rennen gefahrene Runden zählen zur Hälfte). Autos, die gerade die KI für jemanden fährt, zählen nicht. Liegt der beste Mensch mehr als 2,5 s zurück, werden die Gegner vor ihm immer gemütlicher (ab 8 s 10 % weniger Kurventempo, auf Hard 8 %), auch im Mehrspieler (`patience`). Sie machen Fahrfehler: zu spät gebremst, zu vorsichtig, verschaltet; im Kampf selten, bei großem Vorsprung etwa alle 25 s (`blunders`). Grundlage ist das gemessene Tempo der KI je Auto und Strecke (`race/js/ai-pace.js`); nach Änderungen an Physik, Fahrdaten oder KI `node scripts/build_race_pace.mjs` ausführen.
- **Schalten und Bremsen:** Je Auto ist die Getriebeart hinterlegt. Bei Handschaltern greift der Fahrer beim Gangwechsel zum Knauf und tritt die Kupplung; bei Automatik, Doppelkupplung und Elektro bleiben beide Hände am Lenkrad und der linke Fuß auf der Stütze. Der rechte Fuß wechselt zwischen Gas und Bremse, die Sohlen liegen auf den Pedalen des Modells. Fehlen sie oder sind sie außer Reichweite, baut das Spiel eigene. Neue Autos in `race/js/pedals.js` eintragen (Getriebe, Bodenhöhe, Pedale), Handschalter zusätzlich in `race/js/shifter.js` (Knauf). Das ABS regelt jedes Rad für sich.
- **Cockpit Fiat 126:** digitales Display nach eigenem Entwurf (`race/js/dash-f126.js`): Tempo, Drehzahl, Gang, Temperaturen, Öldruck, Lambda, Verbrauch, Tank und Warnzeile laufen mit der Fahrt mit; der Kilometerstand bleibt im Browser gespeichert (`race.f126.km`).
- **Mediasysteme:** Bildschirme im Cockpit zeigen im Rennen Karte mit Strecke und Gegnern, nächste Kurve, Platz, Runde und Schaden, mit Waffen zusätzlich MG und zweite Waffe (`race/js/media.js`; ein Schirm wird mit `{ live: { c, k } }` in `race/js/fitout-*.js` angemeldet, `k`: `info`, `map`, `lcd` für Radiozeilen, `lamps` für das Warnfeld im BRDM-2).
- **Rennoptionen im Menü** (Opponents, Laps, Level, Damage) gelten nur fürs Einzelrennen; im Mehrspielerraum sind sie ausgeblendet, dort stellt der Host alles in der Lobby ein.
- **Lenken:** Tastatur, Blick und Lenkrad laufen über gedämpfte Federn (`ease` in `race/js/core.js`), damit im Cockpit nichts ruckt.  Die Räder hängen im Bild am Lenkrad (1:7 bei kleinen, 1:3 bei großen Ausschlägen), im Viewer wie im Rennen.
- **Schaltung:** Die Automatik schaltet auch dann hoch, wenn die Antriebsräder durchdrehen. Passt das Tempo zum nächsten Gang, hängt der Motor nicht mehr im Begrenzer (`upshift` in `race/js/physics.js`).
- **Infofeld (Taste I):** Bildrate, Grafikspeicher und Fahrwerte, oben dazu, seit wann die geladene Version live ist (Zeitpunkt des letzten `git pull` auf dem Server).
- **Reklametafeln:** 6 bis 8 große Tafeln je Strecke werben für [Entry](https://myentry.info) und [Hoxbox](https://hoxbox.de) (dazu Hoxbox-Banden an allen Strecken und das Design „Hoxbox“) und zeigen zufällige Termine der nächsten 14 Tage (Konzert, Festival, Show, Comedy, Theater, nur mit Bild). Bei jedem Rennstart kommen neue (`race_srv/billboards.py`); ist Entry nicht erreichbar, bleibt nur die eigene Werbung. Angemeldete Zuschauer sehen Termine aus ihrer Umgebung, der Streamer und die OBS-Übertragung immer aus ganz Deutschland, damit sein Wohnort nicht ins Bild kommt. Wer unter Settings → „Events near“ eine Postleitzahl oder Stadt einträgt (weltweit, `race/js/place.js`, bleibt im Browser), sieht nur Termine von dort, auch der Streamer; die OBS-Übertragung hat keine solche Einstellung. Den groben Ort und die Ortssuche liefern zwei lokale Datenbanken (DB-IP und GeoNames, `scripts/fetch_geo.sh`, rund 220 MB nach `data/geo/`; `scripts/systemd/obs-geo.timer` erneuert sie jeden Monat); ohne sie gibt es überall bundesweite Termine. IPs werden nicht gespeichert und nicht weitergegeben.
- **Cockpit-Optik:** Rundinstrumente sind körperlich gebaut (`race/js/gauge.js`): beleuchtetes Blatt, Ring mit Tiefe, Zeiger mit Nabe, Schatten und Trägheit, spiegelndes Glas; Schaltlampen sind erhaben. Licht durch Front- und Seitenscheiben (`race/js/cablight.js`) macht Düsen, Tasten und Nähte sichtbar, im Tunnel fällt es weg. Glatter Kunststoff ohne eigenes Relief bekommt eine feine Narbung (`race/js/cars.js`).
- **Digitale Instrumente:** SF90, F849, Revuelto, One:1 und M3 Touring haben je eine eigene Anzeige mit Tempo, Gang, Drehzahl und Rundenzeit (`race/js/dash-gt.js`); im Revuelto läuft auch das Beifahrerdisplay mit.
- **In der Webanwendung (Beta):** `/race/` (Dashboard, Reiter „Race“, Freischaltungen „race“ und „race-beta“). „Host multiplayer“ öffnet einen Raum unter `/race/<code>/`; weitergegeben wird immer die feste Lobby-Seite `/race/lobby/<kanal>/`, auf der Zuschauer sehen, ob ein Raum offen ist, und sonst warten; `/race/?follow=1` wechselt von selbst in den eigenen offenen Raum und danach zurück (eigenes Fenster für OBS, Verknüpfung in `docs/race-net.md`); Zuschauer melden sich mit Twitch an und fahren zwei freie Autos je Klasse (`FREE` in `race_srv/garage.py`) sowie alle selbst gekauften; andere sind im Menü gesperrt. Chat über Streamer.bot: `!gp open <class> [laps] [track]` (alle; eine schon offene Lobby ändern damit nur Mods und Kanal), `!gp start`, `!gp hold` (Raum offen halten, auch nach dem Rennen, bis der Streamer startet; auch als Knopf „Hold lobby“), `!gp again` (nur Streamer: Rennen wiederholen oder neu starten; Knöpfe „Race again“, „Restart race“), `!gp close` (Mods, Kanal), `!gp link` (alle). Was Zuschauer öffnen dürfen, stellen Mods und Kanal ein: `!gp viewers on|off` (dürfen sie überhaupt) und `!gp maxlaps <n>` (höchstens so viele Runden, Vorgabe 5), oder im Dialog „Host multiplayer“; gespeichert in `data/race-chat.json`. „Records“ zeigt die besten Runden (Rennen mit KI-Hilfe zählen nicht) und die Wertung nach Punkten, Monat und insgesamt. **Coins:** Guthaben und Garage des alten Rennens gelten weiter; je Mehrspieler-Rennen gibt es Coins nach Platz, gekauft wird in der Lobby („Garage“) oder im Chat. Ein gekauftes Auto ist in Mehrspieler-Rennen frei wählbar. Chat: `!gp coins`, `!gp cars [class]`, `!gp buy <car>`, `!gp join <car>`, `!gp top [all]`, `!gp stats`, `!gp give <user> <coins>` (Mods). Dienst `race_ws.py` (127.0.0.1:9012); Einrichtung, Deploy und Rückweg: `docs/race-net.md`.
- **Einstiegs-Prüfstand (`bench/`, nur lokal):** `python3 scripts/bench_dev.py` – Ein- und Aussteigen, Klettern und Stehen auf den Autos aus dem Spiel Pilot ansehen, messen, ändern und als JSON festhalten (`docs/bench.md`).
- **Übertragung für OBS („Race live“, `effects/race-live.html`):** unsichtbar, bis ein Raum offen ist (`!gp open`), dann Tafel mit Fahrern und Link, beim Start das Rennen als Fernsehbild mit Regie (Streckenkameras, Verfolger, Hubschrauber, engster Zweikampf, Ziel; im engen Duell auch Blick aus dem Cockpit oder Vogelperspektive, bei drei Autos dicht zusammen Fernsehkameras, die alle drei zeigen, `race/js/director.js`), Stand, Karte und Ergebnis; blendet danach aus. Parameter `mode=full|panel`, `side`, `gfx=low|mid|high`, `cam=auto|leader|host`, `view=tv|film|top` (`film` = Drohne schräg von oben, `top` = immer senkrecht von oben; im Tunnel und bei der Siegerehrung andere Kameras), `pip=1` (Loch oben links für das verkleinerte Spiel, Rangliste darunter; die Quelle stößt dafür selbst die Streamer.bot-Aktion `sbaction`, Standard „Race GP Scene“, über `sbws` an, auch wenn der Raum ohne `!gp open` aufging), `sound=0|1`, `volume`. **Mitfahren per Chat:** `!gp join` / `!gp leave` (alle), die KI fährt unter dem Chatnamen, wer den Link öffnet, übernimmt seinen Platz. Drückt ein Fahrer 5 s nichts, fährt die KI für ihn weiter, bis er wieder lenkt oder Gas gibt (`REST` in `race/js/main.js`); bei einem Verbindungsabbruch übernimmt sie nach 3 s. Die KI-Autos rechnet ein offenes Spiel; ist keins da, springt die OBS-Quelle selbst ein, `!gp open`, `!gp join` und `!gp start` genügen also. Der Streamer startet jederzeit per Klick oder `!gp start`, auch allein oder nur mit KI. Von selbst geht es los, sobald ein Zuschauer Platz genommen hat und 60 s niemand mehr dazukommt. Ein Raum gilt für ein Rennen: 35 s nach dem Ende (Siegerehrung und Ergebnis laufen noch durch) schließt er, das nächste Rennen braucht ein neues `!gp open`; nur ein abgebrochenes Rennen führt zurück in die Lobby. Siegerehrung und Ergebnis zeigt OBS immer bis zum Ende, auch wenn der Raum vorher schließt oder wieder in der Lobby ist. Tut sich in der Lobby 5 Minuten nichts, schließt sie ebenfalls. Nach dem Rennen Siegerehrung der ersten drei auf der Zielgeraden mit Konfetti, in OBS und im Spiel (dort überspringbar). Läuft das Bild unter 50 Bildern je Sekunde, senkt die Übertragung ihre Auflösung stufenweise; die gemessene Bildrate steht nach jedem Rennen in `data/drive-logs/race-perf.jsonl` (`kind: overlay`). Einzelheiten: `docs/race-net.md`.  Vorrang der Regie: Unfälle, dann Überholmanöver und Zweikämpfe, dann die schnellste Runde; die Zielkamera steht fest hinter der Linie und schwenkt gedämpft.
- **Bauen:** Autos `scripts/build_race_cars.mjs` (Regeln in `race/cars.json`, Erklärung im Kopf des Skripts), Bulli-Innenräume `scripts/race_bus_parts.mjs`, Fahrer `scripts/build_race_driver.mjs` und `scripts/build_race_hippie.mjs`, Klänge `scripts/build_race_sounds.py`. Ausgabe in `data/race/` (nicht im Repo). Fehlende Einbauten ergänzt `race/js/fitout*.js`. Nach Änderungen an `specs.js` oder `track.js`: `node scripts/build_race_net.mjs`.
- **Prüfen:** `node scripts/check_race.mjs` (Fahrverhalten, `TRACK=coast` für die Küste), `scripts/check_race_zone.mjs` (Redzone, Kisten, Powerups), `scripts/check_race_fit.mjs` (sitzt der Fahrer auf dem Polster statt darin, stehen die Füße auf den Pedalen? `--solve` schlägt Werte vor, `--feet` prüft nur die Füße), `scripts/check_race_net.mjs` (Mehrspieler mit Verzögerung), `scripts/check_race_sound.mjs` (Klang), `python3 -m pytest tests/fx/test_race_net_*.py`.
- **Quellen und Lizenzen:** `race/CREDITS.md`. Mehrere Modelle stehen unter CC BY-NC-SA (nicht kommerziell).

### Enten-Outfit je Zuschauer (`!outfit`)

Zuschauer suchen sich einmal ein Gummienten-Outfit aus; es gilt danach überall, wo ihre Ente auftaucht:

- `!outfit <name>` speichert es (`fx/duck_viewers.py`, je Tenant `data/duck-viewers-<tenant>.json`). Erkannt werden Schlüssel (`luckyluke`), Anzeigename („Lucky Luke“, Groß-/Kleinschreibung, Leerzeichen und Bindestriche egal) und deutsche Namen (Ritter, Henker, Richter, König, Kürbis …, Liste `DE`), außerdem ein eindeutiger Anfang („frank“ → Frankenstein); selbst gebaute Outfits aus dem Duck-Editor zählen mit. Bei Tippfehlern schlägt der Bot bis zu vier ähnliche vor. `!outfit` allein zeigt das aktuelle, `!outfit random` löscht die Wahl. Welche Outfits es gibt, liest der Server aus `js/rubber-duck.js` und `js/rubber-duck-outfits.js` – keine zweite Liste.
- Endpunkte: `GET /s/<token>/api/fx/ducks/outfit?user=<name>&q=<text>` → `{say, outfit}` (Streamer.bot „Fetch URL“, `say` geht in den Chat); `GET /s/<token>/api/fx/ducks/greet?user=<name>` → Begrüßungs-Ente, falls ein Outfit gewählt ist. Die Zuordnung kommt mit `/api/fx/ducks/custom.js` in die Effekte (`RubberDuck.setViewers`, `RubberDuck.viewerOutfit(name)`).
- Wo sie gilt: `!ente` (Messer-Ente als Gummiente im Outfit, Quelle bekommt `by=%user%`), `!court` (Angeklagte mit Namen; Richter und Polizei behalten ihre Rolle), `!assembly` (genannte Enten, Abstimmende und die einberufende Anführer-Ente), Enten-Regen bei `!party` (`by=`: ein Drittel der Enten im Outfit des Auslösers), Begrüßungs-Ente.
- Der Kanalinhaber: Hat er im eigenen Kanal nichts gewählt, gilt seine neueste Wahl aus einem anderen Kanal (z. B. als Zuschauer bei einem anderen Streamer); dafür muss beim Tenant der Twitch-Kanal eingetragen sein.
- `!outfits` zeigt die Outfit-Parade (`effects/duck-parade.html`) einmal komplett – nur dann, keine Dauerschleife mehr in BRB/Starting Soon.
- Streamer.bot-Aktionen: „Duck Outfit“ (`!outfit`, Fetch URL + Chat), „Duck Outfits“ (`!outfits`, Parade 60 s + Chat), „Duck Greet“ (Trigger „First Words“, Fetch URL).


### Animated Friend (`friend.html`)

Ein animierter 3D-Hund (three.js), der über den unteren Bildrand läuft, sich hinsetzt, hinlegt, umschaut und auf Alerts und Chat-Befehle reagiert. Eine OBS-Quelle `effects/friend.html` (1920×1080, durchsichtig, dauerhaft sichtbar). Nur mit Freischaltung `friend`.

- **Aussehen:** `size` (Höhe in px, Standard 170), `fur` (`pinscher` Schwarz-Loh, `red`, `dark`, `natural` = Original-Textur), `body` (`pinscher` schlank, `jack` großer Jack Russell) – beide mit dünner, runder Rute und Kippohren; `ears` (0–100, Standard 85) stellt ein, wie weit die obere Ohrhälfte nach vorne knickt (0 = Stehohren), `area` (`full`, `left`, `right`, `center`), `roam=0` bleibt stehen, `sound=0` ohne Bellen, `volume=0–1`. `demo=1` spielt alle 14 s eine Reaktion.
- **Reaktionen auf Alerts:** Jedes Ereignis an `/api/fx/alert` (follow, sub, resub, giftsub, bits, raid, donation, welcome) geht automatisch auch an den Hund. Die Reaktion je Ereignis ist im Dashboard einstellbar (`on_follow=happy` usw.; `happy`, `roll`, `zoomies`, `paw`, `beg`, `bark`, `growl`, `sit`, `pet`, `none`). Standard: Follow freut sich, Subs rollen sich, Raid rennt Runden, Bits/Donation/Welcome geben Pfote. Bei `!burnout` steht er auf und bellt das Auto an.
- **Hund:** `dog=luke` (Standard, `js/luke-dog.js`, `assets/friend/luke.glb`): Luke nach Fotos – schwarz-lohfarbenes Kurzfell, Kippohren, Sichelrute, Augen mit Lidern – mit echten Hundebewegungen (Schritt, Trab, Galopp, Schnüffeln, Hinsetzen, Hinlegen, Schütteln, Buddeln, Beinheben). `dog=classic` (`js/friend-dog.js`): der bisherige umgeformte Shiba; nur für ihn gelten `fur`, `body`, `ears` und das Modell aus dem Rig-Editor.
- **Befehle:** `GET /s/<token>/api/fx/friend?cmd=react&event=<ereignis>&name=<user>` oder `?cmd=act&action=<walk|run|stand|sit|down|lie|paw|roll|bark|wag|turn|come|sleep|playdead|beg|growl|shakeoff|hide|dig|sniff>` (`down` = Platz: aus dem Sitzen auf den Bauch, Vorderbeine flach nach vorn); `face=1–12` gibt die Blickrichtung nach Uhrzeit (12 = nach hinten, 3 = rechts, 6 = zum Zuschauer, 9 = links). Chatbefehle in Streamer.bot (englisch, die deutschen bleiben als Zusatz-Auslöser): `!pet`, `!sit`/`!sitz`, `!paw`/`!pfote`, `!come`/`!komm`, `!bark`/`!bell`, `!roll`, `!playdead`, `!beg`, `!down`/`!platz`, `!growl`.
- **Tricks am Skelett** (über den Clips): Männchen (`beg`) und Verstecken (`hide`: flach, Kopf zwischen den Vorderpfoten – bei Megablitz und Kugelblitz), beide auf der gemerkten Sitzhaltung (der Sitz-Clip ist ein Standbild), Kampfstellung mit Knurren (`growl`), Ducken, Wasser abschütteln (`shakeoff`), Strampeln in der Luft. Ohren knicken bei etwa 20 % ihrer Länge nah am Kopf (der Spitzen-Knochen wird beim Laden an diese Stelle umgehängt). Clips ohne Ohrspuren (Totstellen) bekommen den Knick nur einmal, nicht jedes Bild obendrauf. Beim Männchen liegen die Oberarme dicht am Körper, die Ellbogen knicken nach hinten, die Pfoten hängen stark abgeknickt vor der Brust. Haltungen im Stand setzen jedes Bild alle Knochen aus der Grundstellung zurück (sonst addieren sie sich auf).
- **Wetter wirkt auf den Hund** (`weather=0` aus; ist das Wetter per `!weatheroff`/`cmd=power` aus, reagiert er auf nichts davon, auch kein Feuer): Die Seite liest die Wetter-Befehle mit (`/api/fx/weather/poll`): Regen/Sturm/Schneeregen → schüttelt sich, Blitz → duckt sich, Megablitz/Kugelblitz → legt sich flach und versteckt den Kopf unter den Pfoten, Hagel → rennt zur Seite und duckt sich, Tornado → wird hochgewirbelt und fällt zurück, Tsunami/Lawine → wird von der Welle weggespült, und zwar weg von ihrer Herkunftsseite, sobald die Front ihn erreicht (die Seite legt der Server fest, `spectacle&side=left|right`, damit Wetter und Hund dieselbe sehen), Schnee → Zoomies, Aurora/Regenbogen → setzt sich und schaut hoch, Meteore → schaut hoch und bellt. Haltungen nach Hundesprache (VCA, ASPCA, Tufts): Drohen = groß, steif, Gewicht vorn, Rute hoch; Angst = klein, Gewicht hinten, Kopf tief, Rute eingezogen. **Heldentat:** Brennt im Herbst der Laubhaufen, meldet `weather.html` das Feuer samt Position an den Hund (`react&event=fire&x=…`, nur in OBS, höchstens alle 8 s); er rennt hin und stellt sich wie ein Rüde am Pfosten mit der Flanke daneben (Rücken schräg zum Zuschauer), hebt das Bein auf der Feuerseite (Strahl aus der Leiste im Bogen) und löscht genau dieses Feuer über `weather?cmd=extinguish&name=Friend&x=…`. Brennen mehrere, schickt das Wetter die anderen mit (`others=x1,x2`); er nimmt das nächste Feuer, das er erreicht, ohne an einem anderen vorbeizulaufen, und eine Seite ohne Nachbarfeuer – geht nichts davon, bellt er nur. Beim Beinheben (etwa 130°, Knie gebeugt) kippt das Becken mit hoch, das Standbein bleibt senkrecht – zählt in der Feuerwehr-Rangliste. Einstellbar mit `on_fire` (`pee`|`bark`|`none`). Zum Ausprobieren: `?try=beg`, `?try=weather:tornado`, `?try=fire:1400`, Gelenke einzeln prüfen mit `?try=test&pt=L_knee:0.6,…`.
- **Wer darf:** Chatbefehle schicken `user=%user%` mit und gelten nur für Namen auf der Erlaubnisliste (Dashboard → Friend → Setup → „Allowed chatters“, gespeichert in `settings['friend_allow']`, `fx/friend_allow.py`) und für den Kanalinhaber; alle anderen werden ohne Antwort ignoriert (`{"ok": false, "denied": true}`). Ohne `user` (Test-Knöpfe im Dashboard, weitergereichte Alerts) gilt der Befehl immer. API: `GET/POST /app/api/friend-allow`.
- **Eigenes Modell (Rig-Editor):** `tools/friend-rig.html` (Admin, unter Tools „Friend dog rig editor“) setzt ein eigenes 3D-Modell (GLB, z. B. aus Fotos mit Hunyuan3D erzeugt) auf das vorhandene Skelett, alle Bewegungen bleiben. Schritte: **1 Model** – Datei laden; die Längsachse wird automatisch nach vorn gedreht, die Blickrichtung aus dem besten Überdecken mit dem eingebauten Hund gewählt, „Auto-fit“ passt Höhe und Lage an, dazu Drehen/Spiegeln/Größe/Versatz. **2 Joints** – Gelenke direkt auf das Modell setzen: Gelenk in der Liste wählen (Hüfte, Rücken, Brust, Hals, Kopf, Kiefer, Nase, Ohrwurzel, Ohrknick, Schulter, Ellbogen, Handgelenk, Pfoten, Hüftgelenk, Knie, Sprunggelenk, Rutenwurzel, Rutenspitze) und auf das Modell klicken – das Gelenk kommt in die Körpermitte an dieser Stelle (Mitte zwischen Ein- und Austritt des Strahls), „Guided“ geht alle der Reihe nach durch, rechts wird gespiegelt mitgesetzt; der eingebaute Hund ist in diesem Schritt ausgeblendet, hier nur Position (Drehen unter Poses). Feinarbeit: Gelenkpunkte ziehen oder anklicken und mit den Pfeilen des 3D-Griffs entlang einer Achse verschieben, auch in die Tiefe (Seite, Vorne, Oben, 3/4; links blau, rechts orange, Punkte hinter der Körpermitte blass, gespiegelt mitziehen; „All joints“ zeigt zusätzlich alle übrigen Knochen, die das Fell bewegen – Zehen, Schlüsselbein, Kiefer, Lefzen, Brauen, Halsglieder; nach dem Binden zeigt dieser Schritt das Modell unverformt und bindet beim Verlassen automatisch neu), „Straighten stance“ richtet die leicht schiefe Stehhaltung des eingebauten Hunds gerade (Kopf geradeaus, Ohren gleich hoch, Pfoten symmetrisch zur Körpermitte; als Korrektur der Stehhaltung, wirkt gespeichert auch beim eingebauten Hund und ist die Grundlage beim Binden), „Auto-place joints“ macht das zuerst, streckt dann das Skelett und schiebt zum Schluss jedes Hauptgelenk ins Innere des Modells (seitlich in die Mitte des Querschnitts, oben/unten und vorn/hinten knapp hinein) auf die Maße des Modells und schiebt jedes Bein in die Pfote am Boden (Pfoten bleiben dabei am Boden, Beingelenke werden nur mittig ins Bein geschoben, wenn der Strahl wirklich nur das Bein trifft); Regler für Kippohr, Rutenwinkel und Einrollen der Rute; die Rute wird jedes Bild gerade gerichtet, ihre Punkte biegen sie deshalb beim Ziehen (gilt in allen Haltungen), Auto-place misst Rutenwinkel und -länge am Modell. **3 Bind** – Gewichte standardmäßig aus dem Skelett (Abstand jedes Punkts zu den Knochenstücken, 1/d⁴, nur Stücke nahe am nächsten – wie die automatischen Gewichte in 3D-Programmen), wahlweise vom eingebauten Hund kopiert; die Black-&-Tan-Farbe kommt vom nächsten Punkt des eingebauten Hunds derselben Körperregion (Vorder-/Hinterbein links/rechts, Kopf, Rute, Rumpf), die Bind-Matrizen kommen aus der Stehhaltung. **4 Shape** – das gebundene Modell wie Ton formen: Grab (Stelle ziehen, weicher Übergang), Inflate/Deflate (dicker/dünner), Smooth; Größe, Stärke, beide Seiten gespiegelt, Rückgängig (Strg+Z); Gewichte bleiben. **5 Poses** – „All poses“ (gilt immer), Stehen, Sitz, Platz, Männchen, Pfote, Totstellen festhalten, Gelenkpunkt anklicken: 3D-Griff wie im Enten-Editor – Move (W, Pfeile) schwenkt den Knochen davor zum Punkt, Turn (E oder Strg gedrückt halten, Ringe) dreht den Knochen am Punkt samt allem dahinter; Becken, Rücken (spine_1) und Körpermitte werden mit Move nicht gedreht, sondern je Haltung verschoben (z. B. Hüfte tiefer im Platz, gespeichert als `moves`), jede Korrektur gehört nur zu dieser Haltung, „Copy fixes here“ übernimmt die Korrekturen einer anderen Haltung (z. B. Hinterbeine von Männchen nach Sitz); die Korrektur wird immer eingeblendet, wenn der Hund diese Haltung einnimmt (auch ohne eigenes Modell). **6 Paint** – Fell anmalen (Farbfelder, eigene Farbe, Pinselgröße, Weichheit; linke Maus malt, rechte dreht). **7 Test** – Gehen, Rennen, Sitz, Platz, Männchen, Pfote, Rollen, Feuer löschen. Gespeichert global in `data/friend-rig.json` (`fx/friend_rig.py`, `GET/POST/DELETE /app/api/friend-rig`): Mesh, Gewichte, Farben, Bind-Matrizen (Base64), Gelenk-Versatz, Haltungs-Korrekturen, Kippohr, Rutenwinkel, Einrollen. `effects/friend.html` holt es über `/s/<token>/api/fx/friend/rig.json` und nimmt es statt des eingebauten Modells (`?rig=0` erzwingt den eingebauten Hund).
- **Lädt nach einem Deploy selbst neu** (`js/self-update.js`): Startet der Server neu, vergleicht die Seite sich, ihre Skripte und das Modell mit dem Stand beim Laden. Hat sich etwas geändert, lädt sie neu, sobald der Hund gerade nichts vorführt, und er macht an derselben Stelle weiter.
- **Winter-Outfit:** Strickmütze mit Bommel und Schal (`js/friend-outfit.js`), standardmäßig an. `outfit=1|hat|scarf|0` (beides, nur Mütze, nur Schal, ohne), `outfit_colors=<hex>,<hex>` (Grund- und Streifenfarbe ohne `#`, Standard `5e2a79,f2b705`; im Dashboard als Auswahl). Die Maße kommen aus dem Modell selbst: Kopfbreite und Schädeldecke aus der Haut am Kopfknochen, der Schal aus dem Querschnitt des Halses. Deshalb passt beides auch auf ein eigenes Modell aus dem Rig-Editor. Mütze und Schalring hängen am Kopf- bzw. Halsknochen und machen jede Haltung mit, die Schalenden pendeln mit Schwerkraft und Trägheit über die Brust.
- **Modell Luke:** Körper aus „Miniature Pinscher“ von 3DChuang-Ke-Ji (Sketchfab, CC BY), Skelett und Bewegungen aus „Bloodhound“ von SeaDragon1 (Sketchfab, CC BY-SA), beides stark umgebaut; nur privat, nicht kommerziell genutzt.
- **Modell Classic:** „Animated Dog, Shiba Inu“ von quander (Sketchfab), Lizenz CC BY 4.0 – umgefärbt und im Körperbau angepasst (`assets/friend/dog.glb`). Bellen: „Dog Bark“ von Dragon Studio (Pixabay, Pixabay-Lizenz), gekürzt auf ein Bellen (`assets/friend/bark.mp3`), Tonhöhe je Bellen leicht variiert; ohne Datei ein synthetisches „Wuff“. Knurren: „Dog Growl“ von bonebrah (OpenGameArt, CC0, `assets/friend/growl.mp3`).

### Freischaltungen je Tenant

Manche Extras bekommt ein Tenant nur, wenn der Admin sie freischaltet: In `/admin/users` hat jeder Tenant die Spalte „Features“ mit Häkchen und „Save“ (`POST /admin/tenants/<id>/features`, nur Admins). Gespeichert als JSON-Liste in `settings['features']` (`core/features.py`, dort auch die Liste aller Extras); die Browser-Sources unter `/s/<token>/…` bekommen sie als `window.__FEATURES__`. Der Tenant eines Admins hat immer alle Extras (Spalte zeigt „All (admin)“).

**Dashboard-Hierarchie:** Die Hauptpunkte **Stream** und **Steam** hat jeder. Die Sonderpunkte **PUBG, Gothic 1, Race, Ducks, Weather und Friend** (`EXTRAS` in `core/features.py`) erscheinen in dieser Reihenfolge als goldene Reiter hinter einem Trenner, nur mit Freischaltung. PUBG ist derzeit für alle frei (`DEFAULT_ON`): Solange der Admin für einen Tenant nichts gespeichert hat, gilt `pubg` als angehakt. Ohne `?d=` öffnet `/app/urls` den Reiter Stream. Ohne Freischaltung fehlen die Widget-Karten und Werkzeuge des Sonderpunkts. Für Weather, Race und Ducks gilt zusätzlich: Alles davon ist unsichtbar und gesperrt: kein Reiter, keine Karten unter `/app/urls`, keine Werkzeuge (`/app/tools/<key>` → 403). Die OBS-Quellen (`SOURCE_FEATURE`) liefern dann eine leere, durchsichtige Seite, und die Endpunkte (`API_FEATURE`) antworten mit 403, sodass Chat-Befehle stumm bleiben.
- `weather`: `weather`, `rain`, `snow`, `xmas`, `autumn`, `winter`, `spring`, `summer`, `/api/fx/<diese>/…` und das Wetter-Dock `/app/dock/weather`.
- `race`: `car-burnout`, `item-rain` und `cars/…`; das Rennspiel selbst zusätzlich mit `race-beta`.
- `friend`: `friend` und `/api/fx/friend…`; Alerts werden nur mit Freischaltung an den Hund weitergereicht.

Die Freischaltungen werden je Tenant 10 s gemerkt. Nach einer Änderung im Admin wirkt sie also spätestens nach 10 s. Weitere Extras: `ducks` – aller Entenkram: ohne Freischaltung liefern `knife-duck`, `duck-greet`, `duck-parade`, `duck-assembly` und `duck-court` eine leere, durchsichtige Seite, `!outfit`, Begrüßung, Parade und `duckgreet` antworten mit 403, `custom.js` ist leer und der Party-Regen zeigt bei `kind=duck` Sushi; `sushi-eater` – Fress-Ente beim Sushi-Regen (braucht zusätzlich `ducks`; Streamer.bot trägt beim Sushi-Regen `eater=<Chat-Name>` ein). `bmw-driver` – Fahrer-Ente beim BMW-Regen (braucht zusätzlich `ducks`; Streamer.bot trägt `driver=<Chat-Name>` ein). `duck-vacuum` – Saug-Ente nach jedem Regen (braucht zusätzlich `ducks`).

### Wetter (`weather.html`)

**Wetter an/aus:** `/api/fx/weather?cmd=power&state=off|on|toggle` blendet das ganze Wetter-Overlay weich aus bzw. ein (Ton aus); der Stand wird je Tenant gespeichert (`settings["weather_power"]`) und kommt beim Neuladen mit dem ersten Poll zurück. Im Dashboard „Weather off/on“ unter Live, für Mods `!weatheroff` (toggle).

Drei Schichten, die oberste gewinnt:

1. **Echtes Wetter** am Ort aus `place` (Open-Meteo, ohne Key, alle 10 min, Ortssuche 24 h im Cache). Der Server schickt den Ort nie ans Overlay zurück — er steht aber in der OBS-URL, wer die Source-Einstellungen sieht, sieht ihn also auch. Ein größerer Nachbarort reicht. Ohne Ort oder wenn der Dienst nicht antwortet, gilt die **Fallback-Lage**; die letzte gute Antwort gilt bis zu 60 min weiter.
2. **K/D-Stimmung** der laufenden Session (nur BR-Runden, alle verfolgten Accounts, ab 3 Runden, Session = letzte Runde < 4 h her). Unter der unteren Grenze (Standard 1,5) wird es trüb mit Niesel, ab drei Vierteln davon (≈ 1,1) Regen — nie Gewitter. Über der oberen Grenze (Standard 2,5) kommt Sonne durch, auch bei Regen oder Schnee. Dazwischen verläuft es stufenlos, bei 2,0 neutral. Regen aus schlechter K/D kühlt eine Hitzewelle fast ganz ab, schon eine mäßige K/D dämpft sie. Gute K/D lichtet Nebel; bei Gewitter und Schneesturm kommt höchstens ein Hauch Sonne durch, bei Regen und Schnee ein Sonnenregen. Abdunklung und Nebel liegen nur am Rand, die Bildmitte bleibt frei; mit `veil=1` kommt ein leichter Grauschleier (höchstens 10 %) übers ganze Bild.
3. **Chat-Übersteuerung** per `cmd=weather&to=<lage>` für 2,5 min (`hold` in Sekunden, `0` = bis `cmd=auto`). Mehrere Befehle innerhalb von 15 s: der jüngste wartet, bis die 15 s um sind — kein Flackern. Bestelltes Wetter mischt sich: Nebel legt sich über Regen, Niesel, Gewitter, Schnee, Schneeregen und Wolken (in beiden Reihenfolgen), Regen und Schnee ergeben Schneeregen; Schneesturm, Hitze und Klar ersetzen. Erzwungenes Wetter überlebt einen Server-Neustart.

Lagen (Nebel und Schneesturm liegen vor der Deko, Blumen und Kürbisse stehen also im Nebel): `clear`, `cloudy`, `fog`, `drizzle`, `rain`, `storm`, `sleet`, `snow`, `sleet` (Schneeregen: nasse, schwere, grau-weiße Flocken, fallen schneller und tauen nach unten hin zu Tropfen), `blizzard` (Schneesturm: fast waagerechter Schnee, Whiteout an den Rändern, Treibschnee am Boden, beides vor der Deko und den Spektakeln, kalter Ton – auch bei echtem Schneefall mit Sturm ab etwa 40 km/h), `heat`, dazu `night` (Sternenhimmel), `dawn` (Sonnenaufgang, Sonne tief im Osten) und `dusk` (Abenddämmerung, Sonne tief im Westen) für feste Lage und Chat. Live kommen Nacht und Dämmerung aus Sonnenauf- und -untergang am Ort: ±45 min um Auf-/Untergang färbt sich der Rand orange-rosa, nachts gibt es statt Sonne Sterne oben am Rand und ab und zu eine Sternschnuppe (bei Wolken weniger, bei Niederschlag keine). Teilweise bewölkt zählt als klar; der Wolkenanteil bestimmt, wie viel Sonne durchkommt. Sonne und Mond stehen dort am oberen Rand, wo sie am Ort gerade am Himmel stehen (Osten links, Westen rechts; Südhalbkugel gespiegelt), und erscheinen nur über dem Horizont; der Mond mit echter Phase. Abends zeigt die K/D sich an Mond und Sternen: schlechte K/D = Wolken und Niesel, gute = heller Mond, mehr Sterne und Sternschnuppen, sehr gute (`aurorakd`) = Polarlicht. Sonnenzeiten und genaue Stände bleiben auf dem Server, das Overlay bekommt nur grob gerundete Bildpositionen. Übergänge: echtes Wetter/Stimmung 25 s, Übersteuerung und Änderungen aus dem Dashboard 4 s, Regen geht über Schneeregen in Schnee über.

**Parameter (URL und `cmd=set`):**

| Parameter | Werte | Standard |
|-----------|-------|----------|
| `place` | Ort fürs Live-Wetter, z. B. `Hamburg`; eingrenzen mit Komma (`St. Helena, ZA`, `Jamestown, SH` – Ländercode, Land oder Region) oder Koordinaten (`-15.93, -5.72`). Die Karte zeigt den gefundenen Ort, Wetter, Ortszeit, Sonnenzeiten und bei mehreren Treffern die Alternativen zum Anklicken | — |
| `lock` | feste Lage statt Live-Wetter (ersetzt nur das echte Wetter, K/D-Stimmung, Tageszeit und Chat wirken weiter), `off` = live | `off` |
| `fallback` | Lage ohne Ort oder bei Ausfall | `clear` |
| `mood` | `0` … `1`, Stärke der K/D-Stimmung | `1` |
| `kdlow` / `kdhigh` | Grenzen schlechte/gute K/D | `1.5` / `2.5` |
| `kdtest` | Test-K/D statt der echten, `off` = echt — zum Ausprobieren im Dashboard, nicht in OBS stehen lassen | `off` |
| `aurorakd` | ab dieser K/D zieht nachts ein ruhiges Polarlicht auf, `0` = aus | `3` |
| `veil` | `1` Grauschleier übers ganze Bild bei mieser Stimmung | `0` |
| `testbg` | Bild-URL als Testhintergrund (z. B. ein Gameplay-Screenshot), nur in Vorschau und Browser-Tab — in OBS ignoriert | — |
| `wind` | `auto` = Wind der Lage (live: echter Wind), `random` = wechselt alle 6–15 s weich, mal von links, mal von rechts, oder fest `-1` … `1` | `auto` |

**Frost:** Bei echter Temperatur ≤ 0 °C oder im Schneesturm wachsen Eisblumen von den Ecken über die Ränder ins Bild (Mitte bleibt frei): (2 + Kältegrade) % pro Minute, im Schneesturm mindestens 10 %; über 0 °C taut es langsam ((1 + Temperatur/2) % pro Minute), bei Hitze – auch eingestellt – schmilzt er mit 25 % pro Minute. Der Stand liegt auf dem Server und überlebt Reload und Neustart. `!scrape` kratzt 6 % frei (Kratzer fährt eine Bahn), `!warm` haucht 10 % frei (Atemwolke, Dampf); beides wirkt nur an der Stelle, die übrige Scheibe bleibt; freie Stellen frieren in etwa 90 s wieder zu. Beide zählen für die Rangliste „Top frost fighters“; ist die Scheibe ganz frei, funkelt es. Schalter `frost` (`1`/`0`) und `frostrate` (`0.25`–`4`).

**Deko-Themen:** Schalter `theme` (`auto` = kalendarisch: `spring` ab 20.3., `summer` ab 21.6., `autumn` ab 22.9., `winter` ab 21.12. und während der Xmas-Zeit; oder fest, `none` = nur Wetter). `cmd=season&to=next` (Knopf „Start next season now“) startet die nächste Jahreszeit sofort und hält, bis der Kalender sie erreicht; `to=winter|spring|summer|autumn` wählt gezielt, `to=auto` hebt den Frühstart auf. Ein per Knopf aufgebauter Weihnachtsbaum zeigt immer Winter, auch bei fest gewähltem Herbst, bis zum Abschied; Aufbau und Abschied spielen dabei immer zu Ende, erst danach wechselt das Thema. Es ist immer genau ein Thema aktiv; die Mechaniken laufen auf dem Server und folgen dem wirksamen Wetter:

- **Herbst:** Erntedeko komplett am rechten Bildrand (links sitzt die Kamera): gestapelte Strohballen, ein Ballen und eine Maisgarbe mit Kolben neben der Vogelscheuche (die trockenen Maisblätter rascheln im Wind); nach Regen wachsen nach und nach Fliegenpilze und Steinpilze aus dem Laub (bis zu 7; in ~7 s schiebt sich jeder mit geschlossenem Hut von unten durch die Laubdecke, die Blätter um seinen Fuß heben sich an, ein Blatt auf dem Hut rutscht ab, dann öffnet sich der Hut), nach dem Abtrocknen vergehen sie in 2–4 min, ein Feuer oder der Tsunami lässt sie welken (Schalter `pile`). Laub nach echten Blättern – Spitzahorn (fünf gezähnte Lappen, strahlenförmige Adern), Stieleiche (runde Lappen, Öhrchen am Grund), Buche/Birke (eiförmig, gesägter Rand, parallele Seitenadern) – mit dunklerem Rand, leichtem Glanz und Herbstfarben von Gold über Bernstein und Orange bis Ahornrot und Eichenbraun; Blätterranke (nachts gedimmt wie der Ast; im Lichtkreis ihrer Lämpchen fällt das Dunklerwerden weg – Ranke und Ast darunter zeigen dort ihre echten Farben, weich zum Rand auslaufend), Ast (Eichenrinde mit Rissen und Knoten, Blätter in lockeren Büscheln, dazwischen Eicheln und Ahorn-Propeller; schwingt gestaffelt mit dem echten Wind, nasses Laub hängt schwer, im Schneesturm Raureif; Böen lassen Eicheln fallen und Propeller drehend herabtrudeln, sie wachsen später nach), fallendes Laub (ein Blitz entzündet Blätter in der Luft nahe dem Einschlag und am Ast: sie glühen, verkohlen und zerfallen zu Asche, landet eins glühend auf dem Haufen, entsteht dort manchmal ein Feuer; im Regen qualmen sie nur; Regen löscht auch ein laufendes Feuer nach ein paar Sekunden mit Dampf, dann ist für `!extinguish` nichts mehr übrig), Laubhaufen (wächst stetig, bei Wind schneller, `leafrate`), Follower-Kürbisse in sieben Sorten je Name – Gartenkürbis (am häufigsten), Hokkaido, Bischofsmütze (bunte Kappe), Butternut, Warzen-Zierkürbis, gestreifter Zierkürbis, weißer Ghost; Bodenschatten, nächtlicher Lichtschein und der Tiefenschleier der hinteren Kürbisse folgen der Form der Sorte (Butternut schmal, Bischofsmütze breit); `!whereiam` nennt die Sorte („@Tim Du bist die Bischofsmütze.“) – aus zehn Wülsten rund um den Stiel (nachts bekommen sie Kürbis für Kürbis ihr Gesicht: ein Viertel glimmt weich auf, ein Viertel dreht sich um die eigene Achse, bis das Gesicht vorn ist – die Wülste wandern dabei mit, der Stiel schwingt herum, Licht und Schatten bleiben stehen; –, 40 % rollen zur Kante hinaus und kommen mit Gesicht zurückgerollt, selten platzt einer und ein geschnitzter fällt an seinen Platz; morgens erlöschen sie nacheinander weich). `!rake` (−5, „Top rakers“), `!extinguish` (eigene Rangliste „Top firefighters“, `!board` zeigt sie im Herbst nach den Laubrechern), Mods `!leafstorm` (Knopf „Leaf storm“: +25 % Laub auf den Haufen, z. B. damit ein Blitz wieder etwas zum Anzünden hat; zählt für keine Rangliste), `!jump`, Mods `sweep`.
- **Frühling:** Blumenwiese mit Follower-Blumen (sechs Sorten: Margerite, Tulpe, Mohn, Glockenblume, kleine Sonnenblume, Gänseblümchen-Büschel; Höhe, Neigung und Kopfgröße je Blume verschieden), Kirschblütenzweig, Bienen, Schmetterlinge. Die Erde trocknet (2 %/min, bei Hitze 6), Regen gießt (30 %/min), unter 30 % sinken die Köpfe der Blumen, bei 15 % hängen sie ganz; Unkraut wächst 1 %/min. Das alles läuft nur, während gestreamt wird: In OBS meldet die Source ohne laufenden Stream (oder wenn sie nicht im Programm ist) `live=0`, dann steht die Zeit für Garten, Laub und Strand still; ist OBS ganz zu, zählt die Lücke bis zum nächsten Abruf höchstens 2 min. Über Nacht geht also nichts ein. `!water` (Gießkanne, gießt **eine** Blume: +25 % Wasser für sie; die eigene – höchstens alle 5 min –, sonst bzw. danach alle 10 s eine zufällige, die noch nicht ausgewachsen oder eingegangen ist; ohne Namen (Dashboard-Knopf) immer eine zufällige ohne Sperre; die gegossene Blume wächst sofort eine Stufe: Stufe 1 – größer, mit Knospe am Seitentrieb –, beim nächsten Gießen Stufe 2 – noch größer, die Knospe blüht; die Stufe bleibt nach Neuladen und im nächsten Stream, auch wenn Tornado oder Blitz die Blüte abreißen). **Wasser je Blume:** jede trocknet für sich (2 %/min, Hitze 6), Regen gießt alle (30 %/min, die Köpfe richten sich mit dem steigenden Wasser langsam auf), `cmd=sprinkler` (Rasensprenger, Mods/Dashboard) gibt allen +30 % – vier Sprenger fahren aus der Wiese und schwenken 5 s; während Kanne oder Sprenger gießen, genießen die Blumen erst, danach richten sie sich langsam auf (höchstens 3 %/s); ab 30 % Wasser sinkt der Kopf einer Blume, der Stiel biegt sich über, bei 15 % ist sie eingegangen (Blüte, Blätter und Stiel braun); kommt sie wieder über 30 % (Gießen, Regen, Sprenger), lebt sie auf Stufe 0 wieder auf, das Gießen dabei lässt sie nicht wachsen; Regen und Sprenger lassen nichts wachsen. Bienen und Falter meiden eingegangene Blumen, ist mehr als die Hälfte eingegangen, kommen keine Falter), `!weed` (−3, 3 Leute in 20 s ziehen die Hälfte; „Top gardeners“), `!bee`.
- **Sommer:** Strand mit Follower-Sandburgen, Sonnenschirm, abends Glühwürmchen. Die Hitze steigt bei Hitzewelle (20 %/min) und Sonne (2 %/min), sinkt bei Regen (10 %/min), Schnee (25 %/min), nachts (3 %/min), ohne Sonne (4 %/min) und an kalten Orten unter 15 °C (8 %/min). Schnee auf heißem Sand dampft, und sobald Schnee liegt, glüht der Sand nicht mehr. Die Follower-Sandburgen haben vier Bauformen (Klassiker, Eimerburg, breite Mauer, Doppelturm mit Spitzdächern), drei Sandtöne, teils gespiegelt oder mit Muschel. `!splash` (−5, „Top coolers“), `!ice` (Eis schmilzt mit der Hitze), Mods `cool`.
- **`!fries` und die Möwe:** `!ice` steckt schräg (10–25°) mit der Waffel im Sand; etwa jedes dritte Eis klaut nach ein paar Sekunden eine Möwe („A seagull stole …'s ice cream!“), die leere Waffel verblasst. `!fries` (`cmd=fries&name=%user%`) stellt eine rot-weiße Pommesschale an den Rand („… got fries!“); nach 15–40 s holt die Möwe die Pommes in 2–4 Flügen oder einem großen Griff, dann verblasst die Schale.
- **Winter:** siehe unten.

**Deko reagiert auf Wetter und Spektakel** (nur das sichtbare Thema, alles vorübergehend, kein Follower verschwindet):

- **Regen/Gewitter (Sommer):** Der stehende Sonnenschirm hält Regen und Schnee ab (Tropfen zerplatzen auf ihm, an den Rändern tropft es ab, Flocken bleiben liegen); Burgen direkt darunter bleiben trocken und ohne Schneehaube, der Sand darunter bleibt fast schneefrei. Fliegt der Schirm weg (Sturm, Blizzard, Windhose), ist der Schutz weg. Sandburgen sacken je nach Regenmenge zusammen (Türme flacher, Fahnen hängen, Sand rutscht vor den Fuß), der Sandpalast etwas; nach dem Regen bauen sie sich in 1–2 min nach und nach wieder auf.
- **Schnee/Schneesturm (jedes Thema):** Liegen bleibt erst etwas, wenn die ersten Flocken unten ankommen (nach etwa 8 s). Am Boden legt sich Schnee hin (erst Puder, bei viel Schnee eine Decke mit Verwehungen vor den Sandburgen; der Laubhaufen wird überzuckert, die Wiese weiß, Grashalme schauen heraus), nach dem Schnee taut er weg. Im Sommer bekommen Sandburgen, Sandpalast und Sonnenschirm Schneehauben, im Herbst Kürbisse und der Hut der Vogelscheuche; im Schneesturm dicker, nach dem Schnee in etwa 1 min weggeschmolzen. Im Frühling lassen die Blumen und die Sonnenblume die Köpfe hängen. Im Winter schneien die Mini-Schneemänner im Schneesturm bis zum Hut ein und graben sich danach in etwa 1 min frei.
- **Tsunami:** Im Sommer spült die Welle die Sandburgen flach, sobald sie sie erreicht; danach Wiederaufbau. Im Herbst schwimmen die Kürbisse auf dem Wasser auf und setzen sich wieder.
- **Wind und Windhose (Herbst):** Die Vogelscheuche biegt sich bei Sturm und schwankt bei Böen; naht die Windhose, wird sie durchgeschüttelt, Hut und Krähe fliegen davon und kommen danach zurück, Stroh und Laub wirbeln mit. Sie schwingt danach weich aus.
- **Windhose (Sommer, Sandpalast):** Der Palast bebt, sobald die Windhose naht, verliert Türme und Fahnen (etwa die Hälfte sackt zusammen) und baut sich danach wieder auf.
- **Schneesturm (Herbst):** pustet den Laubhaufen weg (25 %/min), die Blätter fliegen mit dem Wind seitlich aus dem Bild.
- **Windhose:** Im Herbst wirbelt sie Laub auf und reißt 2–4 Kürbisse mit, die zurückfallen; im Frühling zerrt sie an den Blumen, Blütenblätter fliegen; im Sommer reißt sie die Sandburgen auf ihrem Weg ein (Sand und Fahnen fliegen, flacher Haufen bleibt; Wiederaufbau 0–60 s danach in je ~25 s), der Sandpalast verliert nur seine Fahnen und etwas Höhe.
- **Blitz trifft Deko:** Ein naher Blitz, der höchstens 70–90 px neben einem Kürbis (Herbst), einem Mini-Schneemann (Winter) oder einer Sandburg (Sommer, nicht unter dem Schirm) endet, trifft ihn mit 35 %: Der Kürbis platzt in Brocken, der Mini zerstiebt zu Schnee, die Burg zerbröselt mit Funken und Sand. Kürbis und Mini wachsen nach 8–14 s mit der Aufbau-Animation nach und zeigen dann kurz ihren Namen (solange sie fehlen, wählt der Namens-Scheinwerfer sie nicht aus), die Burg baut sich wie nach Regen wieder auf; der Follower bleibt.
- **Sturm im Winter:** Weihnachtsbaum und großer Schneemann biegen sich bei Sturm, Böen und naher Windhose und schwingen gedämpft aus (wie der Baum am Strand); nur der Baum, nicht Wehe und Geschenke. Zieht eine Windhose durchs Bild, zittern die Minis.
- **Blitzfeuer im Laub (Herbst):** Jeder nahe Blitz, der in den Laubhaufen fährt (Laub über 5 %), zündet ihn; ein naher Blitz bis 250 px neben dem Haufen springt hinein. Bis zu 5 Feuer brennen gleichzeitig: Ein Blitz in ein brennendes Feuer facht es neu an, trockene Feuer springen nach 8–14 s mit 70 % auf eine Nachbarstelle über (mit dem Wind eher in seine Richtung, im Regen nie). Flammen, Funken, Rauch und warmer Schein brennen nur an ihrer Stelle ein Loch in den Haufen, das sich in ~4 min wieder füllt; der gemeinsame Laubstand beider Haufen bleibt. Trocken ~30 s, bei Regen nur Zischen, Dampf und ~8 s Glut. `!extinguish` löscht je Aufruf das älteste Feuer mit Wasser und Dampf („… put out the fire! 2 left“) und zählt für die Herbst-Rangliste; ohne Feuer nur ein kleiner Spritzer.
- **Sonnenschirm nachts (Sommer):** Bei Nacht (über 60 %, wieder auf unter 40 %) klappt der Schirm zu: die Kuppel schrumpft und geht in eine schlanke, gestreifte Hülle mit Halteband über, die entlang der Stange hängt, kein Regen- und Schneeschutz mehr, die Burgen darunter werden nass; ein Blitz kann den zugeklappten Schirm nicht anzünden, wegwehen kann er weiterhin.
- **Sonnenschirm (Sommer):** Ein naher Blitz in den Schirm setzt die Bespannung in Brand, sie brennt in ~6 s bis auf Speichen und Stange ab, die Stange qualmt, nach ~60 s steht ein neuer. Sturm (Wind ≥ 0,8), Gewitter, Schneesturm oder eine nahe Windhose wehen ihn weg; ist es ~20 s ruhig, fällt er zurück und steckt sich in den Sand. Solange der Weihnachtsbaum am Strand davor steht, passiert beides nicht.
- **Nasses Laub (Herbst):** Bei Regen werden Haufen, Ranke, Ast und fallende Blätter dunkler und glänzen leicht, Wind löst nur noch ~30 % so viel Laub; danach trocknet es in ~2 min.
- **Mega-Blitz (jedes Thema):** Während des Spektakels dunkelt eine Gewitter-Trübung das Bild ab und die Deko wird gedimmt; die Blitze hellen weiter auf.
- **Lawine (Winter):** Die Minis in der Ecke, in der sie aufschlägt, sind kurz begraben.
- **Hagel (Frühling):** Ein paar Blumen knicken um und richten sich nach 20–30 s wieder auf.

Der Strand lässt in der Bildmitte (Lebensbalken) nur einen flachen Streifen frei.

**Ansturm im Chat:** Der Server hebt je Source die letzten 100 Befehle auf (Abfrage jede Sekunde), auch 50 Schneebälle in wenigen Sekunden gehen nicht verloren. Höchstens 6 Schneeflecken stehen gleichzeitig im Bild, weitere Bälle zerstäuben nur in Flocken; höchstens 8 Eis und 4 Pommesschalen stehen am Strand. Namensschilder werden gesammelt: das erste sofort, was in den nächsten 2,5 s nachkommt, als ein Schild („Tim, Anna and 23 others threw snowballs too!“); gilt für Schneeball, Eis, Pommes, Rechen, Springen und Bienen.

**Gemeinsame Follower:** Alle Jahreszeiten teilen eine Follower-Liste. `cmd=follow&name=%user%` trägt den Namen einmal ein (doppelte Namen zählen nicht), und er erscheint in jedem Thema in dessen Form (in der Weather-Source 5 s nach dem Befehl, damit der Wechsel nicht unter dem Follow-Alert untergeht): Kürbis, Blume, Sandburg, im Winter Kugel am Baum (Xmas-Zeit) bzw. Mini-Schneemann (sonst; in der Xmas-Zeit ausgeblendet, damit jeder Follower nur einmal im Bild ist). Beim Umschalten des Themas sind also gleich viele Follower zu sehen. Das Aussehen kommt fest aus dem Namen (Kürbis-Sorte, Größe und Form; Blumensorte, Farbe und Höhe; Sandburg-Form, Sandton und Fahne; Mützenfarbe des Minis; Baumschmuck), der Platz bestimmt nur Lage und Tiefe; so sieht ein Follower nach einem Platzwechsel und beim `!whereiam`-Besuch gleich aus. Kürbisse haben eine dunkle Kontur und einen weichen Kontaktschatten, damit sie sich vom gleichfarbigen Laub abheben. Kürbisse und Mini-Schneemänner stehen in die Tiefe gestaffelt: je Platz fest zwischen vorn (unterer Rand) und hinten (oben auf Laub bzw. Schneedecke); je höher Laub oder Schnee, desto weiter liegen vorn und hinten auseinander, bei flachem Laub oder wenig Schnee steht mal einer halb vor dem Nachbarn. Zeigt der Namens-Scheinwerfer einen Follower, hebt sich Kürbis bzw. Mini etwas an und wackelt (der Kürbis-Schatten bleibt am Boden und wird kleiner, auch beim Hüpfen und Feiern; beim Rollen dreht er nicht mit, sondern wandert flach mit und wird je nach Drehlage breiter oder schmaler), der Blütenkopf nickt, die Sandburg wackelt. Winter-Befehle (`shovel`, `icicle`, `snowball`, `snowboard`) wirken nur, solange der Winter zu sehen ist. Zu sehen sind je Thema die neuesten **12** (dichter an den Ecken, die Mitte bleibt frei), gespeichert bleiben alle. Kommt ein 13. dazu, macht der älteste Platz: Kürbis, Mini-Schneemann und Sandburg rollen zur nächsten Kante hinaus, die Blume purzelt davon, und etwa jedes vierte Mal holt ihn stattdessen ein Vogel ab (Krähe, im Frühling eine Amsel, am Strand eine Möwe); danach fällt bzw. wächst der Neue an seinem Platz. Die bisher gesammelten Kugeln, Kürbisse, Blumen, Sandburgen und Mini-Schneemänner wurden zusammengeführt. **Import:** Auf der Weather-Karte im Tab **Chat commands** holt „Import last 60 Twitch followers“ per einmaligem Twitch-Login (Recht `moderator:read:followers`) die letzten 60 Follower; der Token wird nicht gespeichert. Daneben holt „Import current subscribers as gifts“ (Recht `channel:read:subscriptions`) die aktuellen Abonnenten als Geschenke unter den Baum: Tier 2/3 zählen mehr, Geschenk-Subs zählen für den Schenkenden, wer schon ein Geschenk hat, wird übersprungen. Twitch liefert nur aktuelle Abonnenten ohne Datum. Namen, die nach einer nicht ersetzten Streamer.bot-Variable aussehen (`latestFollower.user`, `%user%`, `user`), lehnt der Server ab.

**Sub-Projekt:** Jeder Sub (`cmd=build&name=%user%`) baut ein Teil am gemeinsamen Projekt (8 Teile, gleicher Fortschritt in allen Themen): Winter Schneemann, Herbst Vogelscheuche, Frühling Sonnenblume, Sommer Sandpalast. Zurückgesetzt wird nur per Knopf „Start a new sub project“ (`cmd=snowmanreset`).

`cmd=celebrate`, `cmd=seasonboard` (Rangliste des aktiven Themas), `cmd=clear&kind=pumpkins|leaves|flowers|garden|castles|heat`.

**Winter mit Xmas-Zeit:** Winter: Schneedecke mit Schneebergen in den Ecken (wächst, solange es schneit: Blizzard 25 %/min, Schnee 10, Schneeregen 6, jeweils × `snowrate`; eine Lawine lässt 20 % liegen; Hitze und Tauwetter lassen sie schmelzen), Eiszapfen, Schneemann (ein Teil pro Sub, in der Xmas-Zeit mit Mütze und Lichterkette) und Mini-Schneemänner der Follower. Die Kugeln sind aus gerolltem Schnee: leicht klumpig, dort abgeplattet, wo sie aufeinandersitzen, mit Kern- und Kontaktschatten, Rollspuren und Körnung; Kohlestücke statt Punkte, eine gerillte Möhre, Zweige als Arme, Strickschal und schräger Zylinder. Jeder Mini sieht je Name anders aus (fest, in jedem Stream gleich): acht Kopfbedeckungen – Strickmütze mit Bommel, Zipfelmütze, kleiner Zylinder, Eimer, Ohrenschützer, Baskenmütze, Inka-Mütze mit Ohrenklappen, Schirmmütze – in acht Farben, tief übergestülpt (Krempe je nach Form bis knapp über die Augen), dazu verschieden große Kugeln, bei gut der Hälfte ein Schal, bei der Hälfte Knöpfe, unterschiedlich lange Möhren und Zweigärmchen. Der Baum ist eine Tanne aus hängenden Ästen mit Nadelspitzen über dunklem Innenschatten, der Stamm hat Rinde; Eiszapfen wachsen in Wülsten, leicht krumm, mit Glanzlinie und Tropfen an der Spitze; Geschenke haben Seitenschatten und Schlaufen mit Innenschatten. Adventskranz und Schneedecke: Kranz und Baumscheibe sind wie Baum und Schneedecke fast von der Seite gezeichnet (flacher Blickwinkel) und liegen immer auf der Schneeoberfläche – bei wenig Schnee rutschen sie mit nach unten, bei viel steigen sie mit. Xmas-Zeit von `xmasfrom` (`advent` = 1. Advent oder `MM-DD`) bis `xmasto` (`MM-DD`, Standard `12-26`): Lichterkette, Baum mit Follower-Kugeln, hängende Kugeln, Geschenke. Links vom Baum steht ein **Adventskranz** mit vier roten Kerzen auf einer Baumscheibe (Jahresringe, Riss, Rinde, im Winter Schnee auf dem freien Rand): An jedem Adventssonntag brennt eine mehr, und jede brennt nach dem Kalender Tag für Tag ein Stück herunter (der Server liefert die Brenntage je Kerze als `advent`, unabhängig davon, wie lange gestreamt wird). Wind neigt die Flammen; eine starke Böe (ab Stärke 1,1), Sturm, Blizzard oder eine Windhose in der Nähe pusten sie aus, sie rauchen kurz und zünden ein paar Sekunden später wieder an. Nachts wirft der Kranz einen warmen Schein und bleibt heller als die übrige Deko. Beim Aufbau rutscht er von links herein und die Kerzen gehen nacheinander an, beim Abschied werden sie ausgepustet. Der **Aufbau** ist ab dem Beginn fällig und spielt beim ersten Stream, sobald die Source 2 min live im Programm ist; der **Abschied** ebenso nach dem Ende (Kugeln fallen nacheinander ab und zerbersten am Boden in Scherben, Baum geht, Geschenke-Rangliste ein letztes Mal); beim Aufbau fliegt jede Kugel einzeln von der Seite im Bogen an ihren Platz. `cmd=setup` / `cmd=farewell` (Knöpfe „Set up Christmas“ / „Christmas farewell“) lösen jederzeit sofort aus und machen den automatischen Schritt der Saison hinfällig. Einzelteile per Schalter `lights`, `tree`, `baubles`, `gifts`, `wreath`, `snowman`, `minis`, `icicles`, `cover`. Kugeln, Geschenke, Mini-Schneemänner und Schneemann aus `xmas.html`/`winter.html` werden übernommen.

**Weihnachten am Strand:** Die Jahreszeiten richten sich nach dem Ort. Auf der Südhalbkugel sind sie um ein halbes Jahr versetzt; bis 25° um den Äquator oder bei tropischem Klima (kältester Monat ≥ 18 °C) ist immer Sommer, wo selbst der wärmste Monat unter 10 °C bleibt, immer Winter. Fällt Weihnachten so in den Sommer, steht die Deko am Strand: Lichterkette oben, ein Tannenbaum im Sand rechts neben der Bildmitte (Sandhügel mit Seestern und Muschel am Fuß, der Sonnenschirm steht dahinter) mit den Follower-Kugeln und den Geschenken darunter. Aufbau und Abschied laufen wie im Winter (automatisch fällig oder per `cmd=setup` / `cmd=farewell`), Geschenke und `cmd=celebrate` ebenso; Schalter `lights`, `tree`, `gifts` gelten auch hier. Solange der Baum steht, treten die Follower-Sandburgen zur Seite (jeder Follower ist genau einmal im Bild, als Kugel), der Sandpalast bleibt; nach dem Abschied kommen die Burgen zurück. Ein Follow erscheint dann als Kugel am Baum, die Sandburg wird still mitgeführt. Sturm und Windhose biegen den Baum (nur den Baum, bei naher Windhose kräftig, die Kugeln wackeln; danach schwingt er weich aus), Böen lassen Baum und Sonnenschirm kurz wackeln; der Schirm fliegt auch bei stehendem Baum weg. Bei Hitze färbt sich auch der Hügel unter dem Baum, bei Schnee bekommen Hügel, Baum, Geschenke und Lichterkette Schnee ab wie im Winter.

| Befehl | Wirkung |
|--------|---------|
| `cmd=whereami&name=%user%` | `!whereiam`: die eigene Figur (Kürbis, Blume, Sandburg, Mini oder Kugel) leuchtet im sichtbaren Thema auf und hüpft dreimal, eine Kugel am Baum wackelt („… is right here!“; im Frühling mit der Sorte, „Tim is a pink tulip!“, und `say` nennt sie im Chat: „@Tim Du bist die rosa Tulpe, schon gewachsen.“). Wer nicht unter den neuesten 12 steht (im Frühling 24 Blumen in Grüppchen, solange der Weihnachtsbaum steht: 30), bekommt einen **Kurzbesuch**: Kürbis und Mini rollen von der nächsten Kante herein, Blume und Sandburg wachsen auf, am Baum schwebt die Kugel groß daneben; „… drops by!“, nach gut 5 s geht die Figur wieder (rollt hinaus, Krähe bzw. Möwe holt sie, die Kugel fliegt davon). Solange ein Besuch läuft, pausiert der Namens-Scheinwerfer; ein Name, den er gerade zeigt, blendet beim Start sofort aus. Antwort `visible` und `say`: Satz für den Chat, wenn sie nicht im Bild ist, noch kein Follower ist oder der Streamer selbst fragt (Gastgeber; Kanal aus den Zugangsdaten) |
| `cmd=follow&name=%user%` | Follow: in alle Themen (Winter: Kugel am Baum in der Xmas-Zeit, sonst Mini-Schneemann; Strand: Kugel am Baum in der Xmas-Zeit, sonst Sandburg) |
| `cmd=build&name=%user%` | Sub: nächstes Teil des Sub-Projekts (8 Teile, alle Themen) |
| `cmd=gift&name=%user%&type=sub\|resub\|giftsub\|bits\|raid&amount=…` | Geschenk unter dem Baum |
| `cmd=shovel&name=%user%` | 5 % Schnee schippen (Rangliste „Top snow shovelers“) |
| `cmd=shake&name=%user%` | Schnee abschütteln, gelingt bei 5 Leuten in 20 s (`&force=1` sofort) |
| `cmd=icicle&name=%user%` / `cmd=snowball&name=%user%` | Eiszapfen abbrechen (zählt) / Schneeball werfen |
| `cmd=celebrate[&name=…]`, `cmd=snowboard` | Feiern / Rangliste zeigen |
| `cmd=setup` / `cmd=farewell` | Xmas-Aufbau / -Abschied sofort |
| `cmd=clear&kind=followers\|gifts\|snow\|snowman` | Mods: dauerhaft löschen (`followers` leert die gemeinsame Liste aller Themen) |

**Befehle** an `https://stream-overlay.com/s/<token>/api/fx/weather?cmd=…` (Streamer.bot **Fetch URL**):

| Befehl | Wirkung |
|--------|---------|
| `cmd=weather&to=storm` | Gewitter für 2,5 min, danach zurück; `&hold=60` = 60 s, `&hold=0` = bis `auto` |
| `cmd=auto` | zurück zum Live-Wetter |
| `cmd=spectacle&type=tsunami` | Spektakel: `tsunami` (erst zieht sich das Wasser zurück, dann rollt eine schäumende Flutwand heran, das Land steht unter Wasser, es läuft wieder ab), `megabolt` (Gewitterwand mit vielen Blitzen), `ballbolt` (nach einem Einschlag glimmt eine gelb-orange Kugel auf, schwebt taumelnd und erlischt lautlos oder platzt — Event für ein Knall-WAV), `avalanche` (Staublawine: Abriss oben in der Ecke, Druckwelle mit Schneestaub und Böe, die brodelnde Wolke rauscht schräg aus der Ecke den Hang hinunter, kurz fast weiß, danach sinkt feiner Schnee aus der Wolke), `aurora` (Polarlicht), `rainbow` (Regenbogen wie in echt: blendet langsam ein, steht 25 s, unscharf, Farben verlaufen ineinander, innen heller Himmel, außen das dunklere Alexander-Band, Helligkeit schwankt entlang des Bogens), `hail` (Hagelschauer), `meteors` (Sternschnuppenregen), `tornado` (Windhose; im Winter, bei liegendem Schnee über 15 % oder kräftigem Schneefall eine Schneehose: hell, halb durchsichtig, wirbelt Schnee statt Staub), `fogwall` (Nebelwand, 2,5 Bildbreiten tief, zieht etwa 19 s durchs Bild), `apocalypse` (alle zehn auf einmal); ohne `type` zufällig. Spektakel reichen bis an die Bildränder und passen sich nachts an (dunkleres Wasser, mondbeschienener Schnee, Mondregenbogen, Blitze in der Windhose), Regen, Schnee und Blitze blenden am Rand weich aus. Bis zu 15 laufen gleichzeitig (auch mehrmals dasselbe, z. B. fünf Tornados plus Tsunami und Megabolt), weitere warten, bis Platz ist. Bei mehreren Windhosen heult nur eine Sirene auf einmal; jede Windhose zerrt an der Deko in ihrer Nähe, im Herbst übernimmt eine Windhose Kürbisse, die eine andere im Wirbel hat oder fallen lässt, und schnappt sich als Wasserhose Kürbisse, die auf dem Tsunami treiben; Blitze treffen Kürbisse auch auf dem Wasser und im Wirbel (dort öfter); das Namensschild folgt dem Kürbis und verschwindet, wenn er platzt. Im Winter schnappt jede Windhose 2–4 Mini-Schneemänner (der Hut fliegt davon und sitzt nach der Landung wieder), im Frühling reißt sie 2–4 Blüten ab (der Stiel bleibt geknickt, nach 20–30 s wächst eine neue), im Sommer fliegen die Fähnchen der Sandburgen und des Palasts samt Stab davon (beim Wiederaufbau steckt ein neues); auch dabei kann eine andere Windhose übernehmen, Namen fliegen mit. Der Tsunami reißt Mini-Schneemänner in Kugeln auseinander, die samt Hut auf dem Wasser treiben und zerfallen (nach dem Ablaufen bauen sie sich in 10–20 s wieder auf, Treibgut kann eine Windhose schnappen); der große Schneemann verliert Hut, Nase und Knöpfe und holt sie sich danach zurück; Geschenke unter dem Weihnachtsbaum schwimmen auf und setzen sich wieder hin. Über dem Tsunami wird die Windhose allmählich zur Wasserhose: erst steigt Gischt am Fuß auf, dann zieht das Wasser im Trichter von unten nach oben hoch, Staub und Trümmer werden nach und nach zu Tropfen; am Ende hell-grau durchscheinend, endet an der Wasseroberfläche in einem Gischtring, wirbelt kein Laub. Verlässt sie das Wasser, läuft es umgekehrt ab. Feuer (Laub, Sonnenschirm) liegen hinter den Spektakeln; der Tsunami löscht sie, sobald das Wasser darüber steht, und unter Wasser zündet kein Blitz. Der Tornado bringt Sturmrauschen mit (mit `siren=1` auch eine Sirene) und biegt Bäume, Schirm, Vogelscheuche und Schneemann |
| `cmd=strike` | Blitz (`&dist=near` / `&dist=far`, passend zum Donner-WAV) |
| `cmd=gust` | Windböe, Richtung und Stärke zufällig (bei kräftigem Wind meist mit dem Wind; `dir=left|right` und `strength=0.4…2` geben sie vor, gilt für Partikel, Ton und Deko): im Herbst fliegt Laub vom Haufen, Kürbisse wackeln, die Krähe flattert auf; im Frühling biegen sich alle Blumen und federn nach, Blütenblätter fliegen ab; im Sommer weht Sand über den Strand und von den Burgen, Fähnchen flattern wild; im Winter weht Pulverschnee von der Schneedecke und den Minis, die wackeln, Hüte sitzen kurz schief |
| `cmd=scrape&name=%user%` / `cmd=warm&name=%user%` | Frost kratzen / warm anhauchen, zählt für die Rangliste |
| `cmd=leaders` | Rangliste „Top frost fighters“ zeigen (10 s) |
| `cmd=frostclear` / `cmd=frostreset` | Mods: allen Frost entfernen / Rangliste leeren |
| `cmd=set&…` / `cmd=reset` | Parameter live ändern / zurück auf die URL |

Beispiele für Chat-Befehle: `!gewitter` → `cmd=weather&to=storm`, `!schneesturm` → `cmd=weather&to=blizzard`, `!tsunami` → `cmd=spectacle&type=tsunami`. Abklingzeiten laufen über Streamer.bot. **Ton** gibt es optional direkt in der Source (`sound=1`, Standard aus): Regen und Wind folgen der Lage und blenden weich über (leichter Wind bleibt still), jeder Blitz bekommt einen Donner (`assets/stingers/thunder-124463.mp3`; setzt mit dem Blitz ein, ferne Blitze leiser und tiefer), Böen rauschen; `volume` (0–1, Standard 0,6), `thunder` (0–1) und `ambient` (Regen, Wind und Böen relativ zur Gesamtlautstärke, 0–1, Standard 0,3, damit das Spiel hörbar bleibt). Ein Tornado bringt eigenes Sturmrauschen mit (lauter, je näher er der Bildmitte kommt, unabhängig von `ambient`); `siren=1` lässt dazu eine ferne Warnsirene heulen (Standard aus). In OBS „Audio über OBS steuern“ aktivieren. Der ganze Ton läuft über Web Audio, weil OBS `<audio>`-Elemente einer Browser-Source stumm lässt (bis 10.11.2026 waren deshalb Regen, Wind, Böen und das Tornado-Rauschen in OBS nicht zu hören, nur der Donner). Wer den Ton lieber über Streamer.bot abspielt, lässt `sound` aus und nutzt die WAVs unten.

**Wetter gegen Bits oder Freigabe:** `/s/<token>/api/fx/weather/paid?kind=bits|money&amount=…&name=…&msg=…` (in Streamer.bot beim Cheer bzw. bei der Spende aufrufen, `msg` als letzten Parameter). Spenden (`kind=money`) lösen selbst nichts aus: steht „@name“ in der Nachricht und sind es mindestens 1 €, bekommt dieser Zuschauer den Betrag als Freigabe (1 € = 100), ein Befehl dazu („@Tim !tornado“) wird gleich eingelöst; ohne „@name“ gibt der Streamer von Hand frei. **Freigaben:** `/weather/grant?to=@name&level=l3` (Streamer.bot-Befehl `!grant`, nur Mods; l1 = 100 = 1 kleines Spektakel, l2 = 150, l3 = 250 = 1 großes oder 2 kleine, l4 = 400, l5 = 500 = Apokalypse, l0 nimmt alles weg; Freigaben addieren sich und verfallen 12 h nach der letzten), `/weather/redeem?name=%user%&role=%role%&msg=!tornado` (die bezahlten Chat-Befehle, zieht den Preis vom Guthaben ab, sonst Hinweis auf Bits; für Mods und den Kanal – `role` 3/4 – kostenlos), `/weather/credit?name=%user%` (`!credit`). Alle antworten mit `say` für den Chat. Bei Bits: steht ein Befehl in der Nachricht (z. B. „cheer250 !tornado“), gilt genau der, sonst wählt der Betrag zufällig aus der höchsten erreichten Stufe: Wetter für 2,5 min (`!thunderstorm`, `!blizzard`, `!rain`, `!snow`, `!fog`, `!heatwave`, `!night`) ab 50 Bits bzw. 0,50 €, kleine Spektakel (`!rainbow`, `!aurora`, `!meteors`, `!hail`, `!fogwall`, `!ballbolt`) ab 100 Bits bzw. 1 €, große (`!tornado`, `!megabolt`, `!tsunami`, `!avalanche`) ab 250 Bits bzw. 2,50 €, `!apocalypse` (alle Spektakel auf einmal) ab 500 Bits bzw. 5 €. Reicht der Betrag für den gewünschten Befehl nicht, passiert nichts, die Antwort nennt den Preis. `kind=raid&amount=%viewers%` begrüßt Raids ab 20 Zuschauern mit Sternschnuppen, Regenbogen oder Polarlicht, ab 50 mit einem Unwetter. Antwort `{"offer", "say"}`: `say` ist ein fertiger Satz für den Chat (leer = nichts sagen). **Chat-Sätze:** `/s/<token>/api/fx/weather/info?what=weather|project|top|tip|commands|rotate[&place=…]` (`commands` = nur die kostenlosen Befehle, die in der aktuellen Jahreszeit wirken, Frost-Befehle nur bei Frost) liefert `{"say"}` für `!weather` („Live aus Berlin: Regen, 3 °C. Im Stream ist Winter, die Schneedecke liegt 20 % hoch.“; „Live aus …“ nur bei echtem Wetter, der Ort kommt aus `place`; bei bestelltem Wetter „Im Bild gerade: Regen (bestellt von Tim, noch 2 min)“, bei bestellter Tageszeit „Tageszeit: Nacht (…)“, bei fester Lage „Wetter im Stream: Schnee (fest eingestellt)“, in der Xmas-Zeit „Weihnachtszeit“; den Besteller nennt `&name=` am Befehl `cmd=weather`, bei Bits/Spenden automatisch; gerechnet wird mit den Einstellungen, mit denen die Source zuletzt gefragt hat, also Thema und feste Lage wie im Stream), den Stand des Sub-Projekts, die Rangliste des Themas, einen Befehls-Tipp; `rotate` wechselt reihum (für eine Erinnerung per Timer, leere Ranglisten werden übersprungen). `cmd=build` antwortet zusätzlich mit `project`, `left`, `completed` und `say` („Danke X! Noch 3 Subs bis zur fertigen Vogelscheuche.“).

**Ereignisse an Streamer.bot:** Mit `sbaction=<Action-Name>` startet die Source in OBS bei Ereignissen eine Streamer.bot-Action über dessen lokalen WebSocket-Server (`sbws`, Standard `ws://127.0.0.1:8080/`, nur lokale Adressen, ohne Passwort; in Streamer.bot unter Servers/Clients → WebSocket Server starten). Argumente: `event` (`fire`, `fireOut` = von selbst ausgebrannt, `extinguished`, `struck` = Blitz trifft Deko, mit `target` = `pumpkin`/`snowman`/`castle`/`umbrella` und `name` = Follower, `spectacle` = ein Spektakel beginnt, mit `type` wie bei `cmd=spectacle` und `snow` = 1 bei der Schneehose; wartende Spektakel melden sich erst, wenn sie starten), `fires` (brennen noch), `wet`, `cause` (`lightning`/`spread`), `side` (`left`/`right`), `name` (wer gelöscht hat) und `theme`. Nur in OBS, Vorschauen im Browser lösen nichts aus. Die Source hält die Verbindung offen und baut sie nach einem Neustart von Streamer.bot von selbst wieder auf (Versuche alle 2–30 s, ohne aufzugeben; ein hängender Aufbau wird nach 8 s verworfen); Meldungen älter als 30 s verfallen.

**OBS-Dock:** `https://stream-overlay.com/app/dock/weather?place=Berlin` in OBS unter Docks → Benutzerdefinierte Browser-Docks eintragen (einmal im Dock anmelden, der Login bleibt). Schmale Steuerseite ohne Menü: oben die Statuszeile wie `!weather` (Live-Wetter am Ort, bestelltes Wetter mit Besteller und Restzeit, Jahreszeit; alle 20 s und nach jedem Knopf neu), darunter die Knöpfe der Weather-Source in aufklappbaren Gruppen. Wetter und Tageszeit aus dem Dock laufen unter dem eigenen Namen. `place` wie in der Overlay-URL.

**Testseite Kürbisdrehung:** Im Dashboard unter Tools (nur Admin) „Pumpkin turn preview“: fünf Kürbisse mit denselben Styles wie die Source, Regler für Dauer, Kurve und Zeitlupe, Knöpfe für Drehen, Wegrollen, Aufglimmen und Erlöschen; die eingestellten Werte stehen als CSS darunter (`--pk-turn-dur`, `--pk-turn-ease`).

**Tageszeit:** `day`, `dawn`, `dusk` und `night` (eigene Knopfgruppe „Time of day for 2.5 min“ bzw. `cmd=weather&to=day`) übersteuern nur die Tageszeit, nicht das Wetter: Nach „Night“ bleibt es bei „Rain“ Nacht, „Day“ macht es mitten in der Nacht hell, ohne das Wetter zu ändern. `cmd=auto` setzt Wetter und Tageszeit zurück. Die Deko dunkelt in etwa 4 s weich ab bzw. auf.

**Testen:** Die Knöpfe auf der Karte wirken wie Chat-Befehle 2,5 min lang, dauerhaft geht über `Fixed weather`. Unter **Location** zeigt die Karte den gefundenen Ort, das Wetter dort und die Sonnenzeiten. Im Dashboard **Stream → Weather** „Apply setting changes live“ einschalten, dann `Fixed weather`, `Test K/D` und `Grey veil` durchschalten und die Knöpfe (Thunderstorm, Tsunami, …) drücken — wirkt sofort auf die Source in OBS.

**Alte Rain-/Snow-URLs:** `rain.html?intensity=…&wind=…` (auch `wind=random`) leitet auf `weather.html` mit fester Lage um (`light` → Niesel, `medium`/`heavy` → Regen, `storm` → Gewitter) und hört weiter auf `/api/fx/rain` (`strike`, `gust`, `start`, `stop`, `set&intensity=…`, `reset`). `snow.html` zeigt festen Schnee. Farbe, Spritzer und Browser-Ton der alten Rain-Source gibt es nicht mehr.

#### Live control im Dashboard (ohne Streamer.bot)

Weather, Xmas, Autumn, Winter, Spring und Summer haben im Dashboard (**Stream → <Effekt>**) eine Box **Live control**. Sie wirkt auf die Source, die gerade in OBS läuft, wie ein Streamer.bot-Befehl innerhalb von etwa einer Sekunde:

- **Knöpfe** für das, was man von Hand auslöst (dieselben im Dashboard-Reiter „Live control“ und im OBS-Dock): Wetter für 2,5 min (alle Lagen inkl. Cloudy, Drizzle, Sleet, Heat wave), Tageszeit für 2,5 min (Day, Dawn, Dusk, Night), Jahreszeit (Winter, Spring, Summer, Autumn, Next season, Back to calendar; nur bei Theme „auto“), Blitz, Böe, alle Spektakel und ein zufälliges, Frost, Deko (Weihnachtsaufbau/-abschied, Sub-Projekt), je Jahreszeit ihre Aktionen (z. B. Fries, Ice cream, Rake, Shovel). Knöpfe schicken keinen Namen und zählen deshalb nicht für Ranglisten (im Dock laufen Wetter und Tageszeit unter dem eigenen Namen). Dauerhaftes Löschen (`cmd=clear`) gibt es bewusst nicht als Knopf.
- **Shake off** und **Pull weeds** gelingen sofort, ohne auf weitere Chatter zu warten (`&force=1`, auch als Mod-Befehl für Streamer.bot nutzbar).
- **Apply setting changes live**: jede Änderung an einem Schalter geht sofort per `cmd=set` an die laufende Source. Beim Einschalten wird einmal der komplette Stand der Schalter geschickt.
- **Back to OBS URL** (`cmd=reset`): die Source nimmt wieder die Werte aus ihrer URL; das Live-Setzen schaltet sich dabei aus.

Live-Einstellungen speichert der Server nicht. Lädt OBS die Source neu (Szenenwechsel mit Refresh, OBS-Neustart), gilt wieder die URL — dauerhaft wird eine Einstellung erst, wenn die neue URL in OBS steht.

### Weihnachtsschmuck (`xmas.html`)

Eine Source für alles; jedes Element einzeln an/aus. Alle Werte stehen im Dashboard unter **Stream → Xmas** als Schalter und lassen sich live per Streamer.bot ändern.

| Parameter | Werte | Standard |
|-----------|-------|----------|
| `lights` | `top` (oben), `frame` (oben + Seiten), `off` | `top` |
| `pattern` | `steady`, `twinkle`, `chase` (Lauflicht), `wave` | `twinkle` |
| `colors` | `classic`, `warm` (Warmweiß), `theme` (Lila/Gold), `icy` — gilt für Lichter und hängende Kugeln | `classic` |
| `lightsy` | 0–400 px — Lichterkette tiefer setzen (z. B. unter einen Kompass) | `0` |
| `sag` | 0–160 px — Durchhang der Bögen | `74` |
| `baubles` | `both`, `left`, `right`, `off` — hängende Kugeln in den oberen Ecken | `both` |
| `blen` | 0.3–2 — Fadenlänge (Faktor), kurz z. B. über einer Minimap | `1` |
| `bsize` | 0.5–1.6 — Kugelgröße (Faktor) | `1` |
| `tree` | `1` / `0` | `1` |
| `treepos` | `right`, `left` | `right` |
| `treex` | 0–1500 px Abstand zum Rand (`460` = neben einer 400-px-Cam) | `40` |
| `tsize` | 0.5–1.5 — Baumgröße (Faktor) | `1` |
| `treesnow` | `1` / `0` — Schnee auf den Ästen | `1` |
| `snow` | `1` / `0` — Schneehaufen unten | `1` |
| `ground` | `1` / `0` — Schneedecke über die ganze Breite unten, wächst ab ~25 % Schnee bis 60 px (aus, wenn sie das Spiel-HUD verdeckt) | `1` |

**Befehle** (`https://stream-overlay.com/s/<token>/api/fx/xmas?cmd=…`, Streamer.bot **Fetch URL**):

| Befehl | Wirkung |
|--------|---------|
| `cmd=set&…` | beliebige Parameter von oben live ändern, z. B. `cmd=set&lights=off` oder `cmd=set&tree=0&snow=0` |
| `cmd=celebrate` | 4 s Lauflicht, alles heller, Kugeln wackeln, Stern dreht schnell — z. B. bei Sub |
| `cmd=ornament&name=%user%` | Follow: Kugel an den Baum, Name kurz sichtbar. Pro Name nur eine Kugel (Refollow zählt nicht doppelt) |
| `cmd=gift&type=…&name=%user%&amount=…` | Geschenk unter den Baum, Name kurz sichtbar. Typen und Streamer.bot-Variablen siehe unten |
| `cmd=clear` | **alles dauerhaft löschen**; `&kind=ornaments` bzw. `&kind=gifts` nur eine Sorte |
| `cmd=reset` | zurück auf die Werte aus der Source-URL |

| Ereignis (Streamer.bot-Trigger) | Befehl | Aussehen |
|---------------------------------|--------|----------|
| Follow | `cmd=ornament&name=%user%` | Kugel |
| Sub | `cmd=gift&type=sub&name=%user%` | rotes Paket, goldene Schleife |
| Resub | `cmd=gift&type=resub&name=%user%&amount=%cumulative%` | grünes Paket, ab 12 Monaten größer |
| Gift Sub / Gift Bomb | `cmd=gift&type=giftsub&name=%user%&amount=%gifts%` | lila Paket, wächst mit der Anzahl |
| Cheer | `cmd=gift&type=bits&name=%user%&amount=%bits%` | kleines blaues Paket, ab 1000 / 10000 Bits größer |
| Raid | `cmd=gift&type=raid&name=%user%&amount=%viewers%` | großes oranges Paket, ab 50 Zuschauern größer |

**Dauerhaft:** Kugeln und Geschenke liegen in der Datenbank (Tabelle `fx_xmas_item`) und überstehen Neuladen, Szenenwechsel und Server-Neustarts — geleert wird nur per `cmd=clear`. Sichtbar sind die neuesten **30 Kugeln** (Weather-Source; früher 60, das wurde zu voll); in der Weather-Source hängt jeder Follower als eigener Baumschmuck: Glaskugel (40 %, Farbe je Name), Nussknacker, Tannenzapfen, Zuckerstange, Strohstern, Glocke oder Lebkuchenherz (je 10 %). Typ und Farbe kommen fest aus dem Namen, wer am Baum hängt, sieht in jedem Stream gleich aus und behält seinen Platz und **15 Geschenke**, ältere bleiben gespeichert; unter dem Baum zählt eine Zeile, was hängt („30 ornaments · 23 gifts“). Ist der Baum voll, fällt zuerst die älteste Kugel wie beim Abbau zur Erde und zerbirst in Scherben; dann blendet der neue Follower 2,5-fach vergrößert neben dem Baum ein (auf der Seite seines Platzes, sonst auf der Seite mit freiem Bildschirm), fliegt in flachem Bogen hin, schrumpft auf Baumgröße und pendelt am Faden aus; danach leuchtet an der Stelle ein goldener Lichtkranz mit Funken auf, und sein Name steht rund 6 s am Baum, während die Kugel ab und zu am Faden schwingt. Auch wenn das Spotlight zufällig einen Namen am Baum zeigt oder jemand `!whereiam` schreibt, wackelt die gemeinte Kugel kurz am Faden (statt zu hüpfen).

**Spotlight:** Alle 8 s leuchtet eine zufällige Kugel oder ein Geschenk auf und zeigt kurz den Namen — so kommt im Lauf des Streams jeder mal dran.

**Einschneien, Schippen, Rütteln:** `!snow` lässt den Schmuck einschneien, der Chat muss ihn wieder freiräumen.

| Befehl | Wirkung |
|--------|---------|
| `cmd=snowtoggle` | Schneefall an/aus — in die `!snow`-Action, die das Schneefall-Video ein- und ausblendet. Solange es schneit, wächst der Schnee um `snowrate` % pro Minute. Schon nach wenigen Prozent liegt eine sichtbare Schneelinie auf Draht und Baumkanten, ab ~10 % Kappen auf den Kugeln, ab ~60 % Mütze auf dem Stern, ab 70 % gedämpfte Lichter; vor dem Baum steigt eine Schneewehe, die bei 100 % alle Geschenke begräbt und die unterste Baumstufe halb verschluckt |
| `cmd=snowfall` / `cmd=snowstop` | Schneefall gezielt an bzw. aus; `cmd=snowfall&secs=120` hört nach 120 s von selbst auf |
| `cmd=shovel&name=%user%` | −`shovel` %, Schaufel wirft einen Brocken weg, Name kurz sichtbar; zählt für die Rangliste (nur wenn es etwas zu schippen gab). Cooldown pro User in Streamer.bot setzen, z. B. 10 s |
| `cmd=shake&name=%user%` | einzeln nur ein Wackeln; `shakeneed` verschiedene Leute innerhalb `shakewin` s schütteln den ganzen Schnee ab. Oben zeigt „Shake it off! 3/5“ mit Zeitbalken den Stand. Schneit es noch, schneit es danach wieder zu. `cmd=shake&force=1` schüttelt sofort ab (Dashboard-Knopf, Mod-Befehl) |
| `cmd=leaders` | Rangliste „Top shovelers“ (Top 5) für 10 s (Spitzenreiter erscheinen nicht mehr von selbst in der Bildmitte, nur auf Abruf) |
| `cmd=melt` | Schnee weg, Rangliste bleibt (ein laufender Schneefall geht weiter) |
| `cmd=clear&kind=snow` | Schnee **und** Rangliste dauerhaft löschen (`cmd=clear` ohne `kind` löscht alles) |

| Parameter | Werte | Standard |
|-----------|-------|----------|
| `snowrate` | 1–300 % pro Minute Schneefall (20 = nach 5 min eingeschneit) | `20` |
| `shovel` | 1–50 % pro Schippe | `5` |
| `shakeneed` | 1–20 verschiedene Chatter | `5` |
| `shakewin` | 5–120 s Zeitfenster | `20` |

Der Schnee taut nicht von selbst. Der Server speichert nur die Ereignisse (Schneefall an/aus, Schippen, Rütteln, Tauen) dauerhaft und kennt so auch den Stand des Umschalters; Schneehöhe und Rangliste rechnet die Source beim Laden mit ihren Regeln nach — Neuladen (auch mitten im Schneefall) und Server-Neustarts verlieren also nichts, und geänderte Regeln gelten rückwirkend.

`?tune=1` zeigt Verbindungsstatus; Tasten **C** = Celebrate, **O** = Test-Kugel, **G** = Test-Geschenk, **S** = Schneefall an/aus, **V** = Schippen, **K** = Rütteln, **L** = Rangliste (nur lokal, nicht gespeichert).

### Herbstdeko (`autumn.html`)

Gleiches Prinzip wie der Weihnachtsschmuck: eine Source, jedes Element einzeln an/aus, alle Werte im Dashboard unter **Stream → Autumn** und live per Streamer.bot. Ein bisschen Laub liegt immer in den Ecken, damit die Kürbisse nie in der Luft stehen.

| Parameter | Werte | Standard |
|-----------|-------|----------|
| `garland` | `1` / `0` — Blätterranke mit Eicheln oben | `1` |
| `fairy` | `1` / `0` — warme Lichter an der Ranke | `1` |
| `garlandy` | 0–400 px — Ranke tiefer setzen (z. B. unter einen Kompass) | `0` |
| `branch` | `left`, `right`, `off` — Ast in der oberen Ecke; verliert beim Laubfall Blätter, die nachwachsen | `left` |
| `falling` | `1` / `0` — ständig ein paar fallende Blätter (beim Laubfall fallen immer welche) | `1` |
| `density` | `light`, `medium`, `heavy` — Menge der fallenden Blätter | `medium` |
| `pile` | `1` / `0` — Laubhaufen | `1` |
| `spread` | `corners` (Ecken), `full` (ganze Breite) — Form des Haufens, verteilt auch die Kürbisse | `corners` |
| `pumpkins` | `1` / `0` | `1` |
| `faces` | `1` / `0` — geschnitzte, flackernd leuchtende Gesichter | `0` |
| `colors` | `classic`, `golden`, `maple` (Rotahorn), `theme` (Lila/Gold) | `classic` |
| `leafrate` | 0–300 % pro Minute Laubfall (`0` = aus: kein Laub fällt, der Haufen wächst nicht; 20 = nach 5 min voll) | `20` |
| `rake` | 1–50 % pro Rechenzug | `5` |

**Befehle** (`https://stream-overlay.com/s/<token>/api/fx/autumn?cmd=…`, Streamer.bot **Fetch URL**):

| Befehl | Wirkung |
|--------|---------|
| `cmd=pumpkin&name=%user%` | Follow: ein Kürbis fällt auf den Haufen, Name kurz sichtbar. Pro Name nur ein Kürbis |
| `cmd=celebrate&name=%user%` | Laubfontäne aus beiden Ecken, Lichter blinken schnell, Kürbisse hüpfen, „Thank you, …!“ — für Sub, Resub, Gift Sub, Cheer, Raid (`name` optional) |
| `cmd=leaftoggle` | Laubfall an/aus (`!leaves`). Solange Laub fällt, wächst der Haufen um `leafrate` % pro Minute und deutlich mehr Blätter fallen |
| `cmd=leaffall` / `cmd=leafstop` | Laubfall gezielt an bzw. aus; `cmd=leaffall&secs=120` hört nach 120 s von selbst auf |
| `cmd=rake&name=%user%` | `!rake`: −`rake` %, ein Rechen fährt durch den Haufen, zählt für die Rangliste (nur wenn es etwas zu rechen gab). Cooldown pro User in Streamer.bot setzen, z. B. 10 s |
| `cmd=jump&name=%user%` | `!jump`: jemand springt in den Haufen, das Laub spritzt hoch — nur Show, ändert nichts |
| `cmd=gust` | Windböe: wirbelt Laub von den Haufen und weht die fallenden Blätter zur Seite (passt zur `wind-gust`-WAV) |
| `cmd=leaders` | Rangliste „Top rakers“ (Top 5) für 10 s; das Spotlight zeigt den Ersten zwischendurch auch von selbst |
| `cmd=sweep` | ein Sturm fegt alles Laub weg, Rangliste bleibt |
| `cmd=clear` | **alles dauerhaft löschen**; `&kind=pumpkins` nur Kürbisse, `&kind=leaves` Laub **und** Rangliste |
| `cmd=set&…` / `cmd=reset` | Parameter live ändern / zurück auf die Source-URL |

**Dauerhaft:** Kürbisse und das Laub-Protokoll liegen in der Tabelle `fx_autumn_item`. Sichtbar sind die neuesten **12 Kürbisse** (in der Weather-Source; der älteste rollt weg oder eine Krähe holt ihn); alle 8 s leuchtet einer auf und zeigt seinen Namen. Wie beim Schnee rechnet die Source Laubhöhe und Rangliste beim Laden aus den Ereignissen nach — Neuladen und Server-Neustarts verlieren nichts.

`?tune=1` zeigt Verbindungsstatus und Laubstand; Tasten **C** = Celebrate, **P** = Test-Kürbis, **F** = Laubfall an/aus, **R** = Rechen, **J** = Reinspringen, **W** = Böe, **X** = Wegfegen, **L** = Rangliste (nur lokal, nicht gespeichert).

### Winter, Frühling, Sommer (`winter.html`, `spring.html`, `summer.html`)

Gleiches Prinzip wie Herbst und Weihnachten: eine Source pro Jahreszeit, alles einzeln an/aus im Dashboard unter **Stream → Winter / Spring / Summer** und live per Streamer.bot (`https://stream-overlay.com/s/<token>/api/fx/<jahreszeit>?cmd=…`). Follower hinterlassen etwas mit ihrem Namen (pro Name einmal, alle 8 s leuchtet eins mit Namen auf), der Chat spielt ein kleines Aufräum-Spiel mit Rangliste. Alles liegt dauerhaft in der Tabelle `fx_season_item`; Stände und Ranglisten rechnet die Source beim Laden aus den gespeicherten Ereignissen nach. Geleert wird nur per `cmd=clear`. Alle drei teilen sich `js/season-kit.js` und `js/season-kit.css`.

**Winter** — Eiszapfen oben, Raureif aus den Ecken, Schneedecke, Schneemann, Mini-Schneemänner, fallender Schnee.

| Ereignis / Befehl | Wirkung |
|-------------------|---------|
| Follow: `cmd=mini&name=%user%` | Mini-Schneemann mit bunter Mütze (sichtbar die neuesten 12) |
| Sub: `cmd=build&name=%user%` | nächstes Teil am großen Schneemann: Kugel, Bauch, Kopf, Gesicht, Karotte, Knöpfe und Arme, Schal, Zylinder (8 Teile, dann zieht er den Hut). `cmd=snowmanreset` beginnt einen neuen |
| `cmd=celebrate&name=%user%` | Schneefontäne, Schneemann winkt, „Thank you, …!“ |
| `!snow` → `cmd=snowtoggle` | Schneefall an/aus: Schnee wächst um `snowrate` % pro Minute, Raureif halb so schnell, Eiszapfen mit dem Schnee (bei 70 % voll lang) |
| `!shovel` / `!scrape` / `!icicle` → `cmd=shovel` / `cmd=scrape` / `cmd=icicle` `&name=%user%` | Schnee schippen (−`shovel` %), Raureif freikratzen (−`scrape` %), Eiszapfen abbrechen — alles zählt für „Top helpers“ |
| `!shake` → `cmd=shake&name=%user%` | `shakeneed` verschiedene Leute in `shakewin` s schütteln allen Schnee ab; `cmd=shake&force=1` sofort (Dashboard-Knopf, Mod-Befehl) |
| `!snowball` → `cmd=snowball&name=%user%` | Schneeball klatscht an den Bildschirm und rutscht ab (nur Show) |
| `cmd=leaders` / `cmd=melt` | Rangliste 10 s zeigen / Schnee und Raureif tauen (Rangliste bleibt) |
| `cmd=clear&kind=snow\|minis\|snowman` | Schnee + Rangliste / Mini-Schneemänner / Schneemann dauerhaft löschen |

Parameter: `icicles`, `frost`, `cover`, `minis`, `snowman`, `falling` (je `1`/`0`), `density` (`light`/`medium`/`heavy`), `smpos` (`left`/`right`), `smx` (0–1500 px vom Rand, Standard 260), `snowrate` (20), `shovel` (5), `scrape` (5), `shakeneed` (5), `shakewin` (20). Testtasten mit `?tune=1`: **C** **M** **B** **S** **V** **K** **X** **I** **N** **L**.

**Frühling** — Blumenwiese im Wind (24 Blumen, anderthalbmal so hoch wie das Gras; Gras in Horsten aus spitz zulaufenden Halmen, hohe dunklere hinter den Blumen, kurze helle Büschel vorn auf der Kante, dazwischen Klee und winzige Gänseblümchen; jede Blume schwingt als Feder: hohe langsam und weit, kurze zittern schnell, Kopf nickt nach, Blätter flattern; Böenwellen laufen in Windrichtung über Blumen und Gras, Stärke aus dem echten Wind; Blüten mit Farbverlauf und Formen je Sorte, Blätter mit Mittelrippe am gebogenen Stiel), Kirschblütenzweig (rotbraune Rinde mit hellen Lentizellen, Blüten in Büscheln an Kurztrieben mit gekerbten Blättern und Staubblättern, Knospen, junge Blätter; Hauptast schwingt langsam, Zweige schneller, Büschel zittern) mit rieselnden Blüten (nachts dunkler und seltener, im Regen nass: fallen schneller und fast senkrecht), Schmetterlinge (Tagpfauenauge, Zitronenfalter, Bläuling, jeweils mit eigener Tarn-Unterseite: dunkel gebändert, blass mit Rostpunkt, graubeige mit weiß umrandeten Punkten und oranger Randreihe; vier Flügel, schräg von oben gesehen, langsamer Schlag mit Auf und Ab, Haken und Gleitstrecken, rasten ab und zu auf einer Blüte und sonnen sich; höchstens drei gleichzeitig, im Hintergrund-Tab kommen keine neuen; nachts, bei Regen, Schneefall, Schneesturm und liegendem Schnee kommen keine, schlägt das Wetter um, fliegen sie schnell zur nächsten Kante davon). Windhosen reißen Schmetterlinge und Bienen mit, Böen treiben sie ab. Blitze treffen etwa jedes zweite Mal die Blume nächst dem Einschlag: der Kopf zerstiebt in Asche, der Stiel bleibt verkohlt und geknickt mit kurz glimmender Spitze, nach 20–30 s wächst eine neue Blüte (die Wachstumsstufe bleibt); Falter und Bienen in der Nähe werden durchgeschüttelt, taumeln ein Stück und fliegen davon. Im Schneesturm schockgefrieren Blumen und Kirschzweig: Eiskristalle in ~6 s, Farben blass und bläulich, steif im Wind, einzelne Kristalle glitzern; danach taut es in etwa einer Minute ab, Tropfen fallen.

| Ereignis / Befehl | Wirkung |
|-------------------|---------|
| Follow: `cmd=flower&name=%user%` | Blume wächst aus der Wiese und blüht auf (Margerite, Tulpe, Mohn; sichtbar die neuesten 40) |
| `cmd=celebrate&name=%user%` | alle Blumen tanzen, Blütenregen, „Thank you, …!“ |
| `!rain` → `cmd=raintoggle` | Regen gießt mit `rainrate` % pro Minute — in die bestehende `!rain`-Action mit aufnehmen |
| `!water` → `cmd=water&name=%user%` | Gießkanne, +`waterpct` %, zählt für „Top gardeners“ |
| `!weed` → `cmd=weed&name=%user%` | zupft etwas Unkraut (−3 %, zählt); `pullneed` Leute in `pullwin` s ziehen die Hälfte raus; `cmd=weed&force=1` sofort |
| `!bee` → `cmd=bee&name=%user%` | Biene (pelzige Brust, gestreifter Hinterleib, Pollenhöschen, flimmernde Flügel) fliegt im Zickzack eine Blume an, schwebt davor, landet mit gestreckten Beinen und summt weiter (nur Show) |
| `cmd=leaders` / `cmd=clear&kind=garden\|flowers` | Rangliste / frischer Garten (volles Wasser, kein Unkraut, Rangliste leer) bzw. Blumen dauerhaft löschen |

Die Erde trocknet mit `dryrate` % pro Minute aus (Standard 2 = in 50 min leer), Unkraut wächst mit `weedrate` % pro Minute (Standard 1) — **ab dem ersten Ereignis und auch, während du offline bist**: nach einer Nacht ist der Garten trocken und verwildert, der Chat muss beim Streamstart erst gießen und zupfen. Unter 30 % Wasser lassen die Blumen die Köpfe hängen und das Gras wird gelb. Wer das nicht will, stellt `dryrate=0` und `weedrate=0`. Weitere Parameter: `meadow`, `petals`, `bugs` (`1`/`0`), `branch` (`left`/`right`/`off`), `colors` (`bright`/`pastel`/`cherry`/`theme`), `waterpct` (10), `rainrate` (30), `pullneed` (3), `pullwin` (20). Testtasten: **C** **F** **R** **W** **P** **B** **L**.

**Sommer** — Sonne mit Sonnenbrille, Strand mit Sandburgen und Sonnenschirm, Hitzeflimmern, abends Glühwürmchen.

| Ereignis / Befehl | Wirkung |
|-------------------|---------|
| Follow: `cmd=castle&name=%user%` | Sandburg mit Fahne (sichtbar die neuesten 24) |
| `cmd=celebrate&name=%user%` | Wasserball hüpft über den Strand, Konfetti, „Thank you, …!“ |
| `!sun` → `cmd=heattoggle` | Hitzewelle an/aus: Hitze steigt um `heatrate` % pro Minute — Sonne wird größer, das Bild wärmer, ab 15 % flimmert die Luft |
| `!splash` → `cmd=splash&name=%user%` | Wasserfontäne, −`splash` % Hitze, zählt für „Top coolers“ |
| `!ice` → `cmd=ice&name=%user%` | Eis im Sand, schmilzt in 40 s (kühl) bis 12 s (volle Hitze) — nur Show |
| `cmd=leaders` / `cmd=cool` / `cmd=clear&kind=heat\|castles` | Rangliste / alles abkühlen (Rangliste bleibt) / Hitze + Rangliste bzw. Sandburgen dauerhaft löschen |

Parameter: `sun`, `beach`, `umbrella`, `shimmer` (`1`/`0`), `sunpos` (`left`/`right`), `evening` (`1` = Abend mit Glühwürmchen), `heatrate` (20), `splash` (5). Testtasten: **C** **B** **H** **S** **I** **L**.

#### Wetter-Sound über Streamer.bot (WAV)

Fällt unter Windows das Audiogerät kurz weg, öffnet die OBS-Browser-Source ihre Tonausgabe nicht neu und bleibt stumm. Deshalb hat die Weather-Source keinen eigenen Ton; Streamer.bot spielt fertige WAVs:

| Datei | Inhalt | Einsatz |
|-------|--------|---------|
| `assets/effects/rain-loop-light.wav` | 20 s Nieselregen, nahtlos | OBS **Media Source** mit „Loop“ |
| `assets/effects/rain-loop-medium.wav` | 20 s Regen, nahtlos | OBS **Media Source** mit „Loop“ |
| `assets/effects/rain-loop-storm.wav` | 20 s Sturmregen mit Wind, nahtlos | OBS **Media Source** mit „Loop“ |
| `assets/effects/wind-loop-light.wav` | 20 s leichter, schwankender Wind, nahtlos | OBS **Media Source** mit „Loop“ |
| `assets/effects/wind-loop-strong.wav` | 20 s starker, schwankender Wind, nahtlos | OBS **Media Source** mit „Loop“ |
| `assets/effects/wind-gust.wav` | einzelne Böe (~3 s) | Streamer.bot **Play Sound** zusammen mit `cmd=gust` |
| `assets/effects/thunder-near-1.wav`, `-2` | naher Einschlag mit Knall, ~0,5 s Verzögerung eingebaut | Streamer.bot **Play Sound** zusammen mit `cmd=strike&dist=near` |
| `assets/effects/thunder-far-1.wav`, `-2` | fernes Grollen, ~2–2,6 s Verzögerung eingebaut | Streamer.bot **Play Sound** zusammen mit `cmd=strike&dist=far` |

Die Verzögerung zwischen Blitz und Donner steckt schon in der WAV (Stille am Anfang) — Fetch URL und Play Sound also gleichzeitig auslösen. Regen-Loop: eigene Media Source pro Stärke, per Streamer.bot sichtbar/unsichtbar schalten (z. B. `!storm` → Storm-Loop an, Medium aus). Download über `https://stream-overlay.com/s/<token>/assets/effects/<datei>.wav`.

---

## Transition

| Datei | Beschreibung | OBS-Setup |
|-------|-------------|-----------|
| `transitions/stinger.html` | Partikel/Geometrie mit Name (3 s) | Browser Transition Plugin, Duration: 3000ms, Transition Point: 2000ms |
| `transitions/stinger-warp.html` | **WebGL-Entwurf „Warp“** (2 s): Ein Lichtwirbel aus Sternstreifen und Plasma in Theme-Farben wächst von der Mitte über das Bild, Name oder Logo kommt als gekippte Tafel aus der Tiefe, dreht sich gerade und schlägt mit Farbversatz ein, Tunnelringe ziehen heran, nach dem Schnitt reißt ein leuchtendes Loch auf und gibt die neue Szene frei. Ein Shader ohne Bibliothek. URL: `name`, `font` (wie beim Stinger), `show` (`name`, `logo` oder `none`), `dur` und `cut` in ms (Standard 2000 / 900, müssen zu OBS passen). Ab `cut` × 0,85 ist das Bild ganz abgedeckt. `at=1.2` hält die Zeit zum Prüfen an. | Browser Transition Plugin, Duration: 2000ms, Transition Point: 900ms |
| `transitions/stinger-shards.html` | **WebGL-Entwurf „Shards“** (2 s): rund 290 dicke Glassplitter (Prismen mit Glaskanten) fliegen aus der Tiefe heran und setzen sich von der Mitte aus zur Wand mit dem Namen zusammen, ein Lichtstreif läuft drüber, die Fugen reißen glühend auf, nach dem Schnitt zerspringt die Wand, die Splitter taumeln teils zur Kamera, teils in die Tiefe. three.js r128, ein Mesh, Bewegung im Vertex-Shader. Parameter wie Warp; alle Splitter liegen ab `cut` − 0,1 s. | Browser Transition Plugin, Duration: 2000ms, Transition Point: 900ms |
| `transitions/stinger-cubes.html` | **WebGL „Cubes“** (2 s): 16 × 9 Würfel fliegen in einer schrägen Welle taumelnd aus der Tiefe heran und klappen zur Wand mit Name oder Logo, die Fugen leuchten vor dem Schnitt, danach wirbeln die Würfel um alle Achsen davon, teils zur Kamera, teils in die Tiefe. Parameter wie Warp. | wie Warp |
| `transitions/stinger-hex.html` | **WebGL „Hex“** (2 s): Energieschild aus Waben (sechseckige Prismen mit Glaskante) baut sich Ring für Ring von der Mitte auf (mit Überschwingen und leuchtenden Kanten), ein Puls läuft durchs Gitter, nach dem Schnitt flackern die Waben und taumeln teils zur Kamera, teils in die Tiefe. Parameter wie Warp. | wie Warp |
| `transitions/stinger-slam.html` | **WebGL „Slam“** (2 s): zwei Metallplatten mit Zickzack-Naht, Nieten und sichtbarer Plattenkante schwingen wie Türen (Drehpunkt am Bildrand) aus Richtung Kamera zu (Einschlag bei `cut` − 0,2 s, Rückprall nur ineinander), Kamerawackeln, Funken an der Naht, Name/Logo setzt sich aus beiden Hälften zusammen; die Naht glüht, dann schwingen die Platten durchgehend beschleunigt ganz auf und verlassen das Bild (Ausblenden nur als Absicherung ganz am Ende). Parameter wie Warp. | wie Warp |
| `transitions/pet.html` | Haustier-Stinger (4 s): Name, Spitzname, Schrift, Emojis über URL-Parameter. **Bild und Ton** lädt man im Dashboard auf der Karte hoch („Image & sound“: ein Bild PNG/JPG/WebP/GIF bis 6 MB, bis zu 3 MP3 bis 15 s, zufällig gespielt, Lautstärke × Settings → Sound). Der Server gibt sie der Seite als `window.__PET_MEDIA__` mit (`overlay_app/pet_media.py`, Ablage `data/pet-media/<tenant>/`, Verzeichnis `settings['pet_media']`); keine URL nötig, ein `img=` in alten OBS-URLs hat Vorrang. Der Ton startet mit dem Bild (0,3 s), die Seite blendet erst aus, wenn er zu Ende ist – die Move-Action-Dauer der OBS-Quelle muss so lang sein wie 0,3 s + Tonlänge + 0,5 s. | Browser-Source 1920×1080, Ton über OBS |

> **WebGL-Stinger** (`js/stinger-gl.js`): **Start je Übergang** – OBS lädt die Übergangsseiten (Browser Transition) einmal und hält sie geladen, auch mit „restart when active“ (gemessen: kein Neuladen je Szenenwechsel). Beim Übergang meldet OBS „sichtbar“ oder „aktiv“ (`obsSourceVisibleChanged`/`obsSourceActiveChanged`, mal das eine, mal das andere); darauf startet die gemeinsame Bildschleife (`S.loop`/`S.run`) die Animation neu, höchstens einmal je Übergang. Frisch geladen zählt die Uhr ab Ladebeginn. Das Logo für den nächsten Übergang wird direkt nach dem vorigen gezogen und vorbereitet; ein Theme-Wechsel lädt die Seite neu, aber nie mitten im Übergang. Der klassische `stinger.html` startet genauso je Übergang neu. Nach Code-Änderungen die Übergänge in OBS neu laden (Eigenschaften öffnen oder OBS neu starten). Den Cut nicht zu knapp wählen (≥ 800 ms), Transition Point in OBS = cut. **Logo-Pool statt Name** – im Dashboard auf der Karte eines WebGL-Stingers **Show** auf Logo stellen; darunter erscheint der Pool (bis zu 10 Bilder, PNG/JPG/WebP bis 6 MB, kein GIF – der Stinger zeichnet das Bild einmal, es bliebe stehen; am besten breit mit transparentem Hintergrund). Der Pool gilt für alle Stinger, jeder Stinger hakt seine Logos an (URL-Parameter `logos=<id>,<id>`, leer = alle) und zeigt bei jedem Übergang eines davon per Zufall, nie zweimal dasselbe hintereinander. Der Server gibt den Pool der Seite als `window.__STINGER_LOGOS__` (`[{id, url}]`) mit (`overlay_app/stinger_logo.py`, Ablage `data/stinger-logo/<tenant>/`, `settings['stinger_logo']` als Liste; ein altes Einzel-Logo wird weiter gelesen); ohne Upload erscheint der Name. Name und Schrift samt Vorschau sind nur bei Show = Name sichtbar. **Zeiten**: `cut` = bis das Bild zu ist (Transition Point in OBS), `hold` = so lange bleibt es danach zu (Standard 0), `dur` = Dauer des Öffnens danach (Standard 1100); in OBS gehört **Duration = cut + hold + dur**, das Dashboard rechnet es vor. Kein SVG, weil es unter der Overlay-Domain Skript ausführen könnte. Die Uhr läuft ab Skriptstart, nicht ab dem Laden der Schrift, damit die Abdeckung pünktlich zum Schnitt steht. Ohne WebGL deckt ein einfacher Fade in der Theme-Hintergrundfarbe ab. Bei „Bewegung reduzieren“ drehen sich die Splitter nicht und der Wirbel läuft langsamer.

---

## Übersicht Browser-Source-Größen

| Typ | Größe | Grund |
|-----|-------|-------|
| Szenen | **1920×1080** | Fullscreen |
| Alerts | **1920×1080** | Fullscreen |
| Info-Widgets | **500×100** (Subgoal: 500×120) | Kompakt, frei positionierbar, OBS-Transition |
| Welcome-Widget | **1920×1080** | Fullscreen, Name-Box mittig + Sparkles überall |
| Logo | **400×152** (oder kleiner, z.B. 158×60) | OBS skaliert proportional |
| Webcam-Rahmen | **Cam + 100×100** | Platz für Blitz-Arcs und Sparkles |

---

## Design

- **Farben:** Purple `#5e2a79` / Gold `#f2b705`
- **Font:** DM Sans (`assets/DM-Sans.woff2`)
- **Dark Theme:** `#0d0d1a` / `#1a0d2e`
- Animationen: CSS `@keyframes` + Web Animations API + `requestAnimationFrame`
- Keine externen Abhängigkeiten — alles Vanilla HTML/CSS/JS
- Meiste Szenen `file://`-kompatibel — BRB-Szene benötigt lokalen Server (Twitch Embed)
- **Theme ohne Neuladen:** Der Server setzt `data-theme` beim Ausliefern jeder Token-Quelle (`/s/<token>/…`) und hängt ein kleines Skript an (`THEME_LIVE_JS` in `webcore/serving.py`). Es fragt alle 3–5 s `/s/<token>/theme.json` ab (2 s Zwischenspeicher je Tenant), ein Wechsel kommt also nach spätestens ~7 s an und schaltet bei einem Wechsel im Dashboard `data-theme` um. Alles, was über `--theme-*`-Tokens gestaltet ist, wechselt damit sofort. Das gilt für Overlays, Alerts, Effekte und Stinger (`webcore/serving.py`) ebenso wie für PUBG- und Steam-Widgets (`app/views_widgets.py`). Die Memes nutzen für ihre Gold/Lila-Rolle `--theme-accent`/`--theme-primary` (Motivfarben wie Dragonball-Gelb bleiben), „You died“ bleibt bewusst im eigenen Look. Seiten, die Farben per JS lesen (WebGL-Effekte wie Burst und Swirl, Konfetti bei GG), lesen sie beim Abfeuern bzw. hören auf das Event `themechange`. Ein festes `?theme=` in der URL schaltet den Live-Wechsel ab.

---

## PUBG Session Stats

**Zustand des PUBG-Keys** (`pubg/key_health.py`): Der Poller ordnet nach jedem Durchlauf seine Fehler ein und merkt sich den Zustand in `settings['pubg_key_health']`. Bei **401** ist der Key ungültig oder abgelaufen. Dashboard und Admin-Status sagen dann klar, dass ein neuer Key auf developer.pubg.com nötig ist, und der Session-Report zeigt für Zeiträume nach dem Ausfall (auch die laufende Session) nur diesen Hinweis. Ältere Reports, die vorher endeten, bleiben lesbar. Fremde Keys springen nicht ein. Bei **429** ist der Key gültig, aber das Kontingent von 10 Abfragen pro Minute ist leer. Dann heißt es nur, dass Matches verzögert kommen können. Funktionierende Keys arbeiten weiter auch für andere (Lobby-K/D-Nachladen).

Modulares PUBG-Stats-Set mit lokaler SQLite-Persistenz und Live-Polling der offiziellen
PUBG-Developer-API. Always-on-Backend (`serve.py` + `pubg/`-Modul) liefert JSON-Endpoints,
HTML-Widgets als Browser-Sources rendern.

### Der `range`-Parameter

Alle Zeitraum-Endpoints kennen genau vier Werte:

| Wert | Zeitraum |
|---|---|
| `session` | seit Session-Start (automatisch erkannt oder per `sessionStartedAt` gesetzt) |
| `day` | seit heute 00:00 UTC |
| `week` | letzte 7 Tage |
| `all` | alles |

Alles andere wird mit **HTTP 400** `range must be session|day|week|all`
abgelehnt. Das ist wichtiger, als es klingt: Intern faellt ein
unbekannter Wert auf den Stichtag 1970 zurueck — ein Tippfehler wie
`range=month` haette also nicht etwa nichts geliefert, sondern
**alles**, ohne dass es jemandem auffaellt.

Ein paar Endpoints nehmen zusaetzlich `from=`/`to=` als ISO-Zeitstempel;
wo beides gesetzt ist, gewinnt `from`/`to`.

### Setup

1. **API-Key** unter [developer.pubg.com](https://developer.pubg.com) holen (kostenlos, 10 RPM Default).
2. Key unter **`/app/settings` → PUBG API key** eintragen. Er wird
   verschlüsselt in der DB gespeichert (`tenant_credentials`); `.secrets`
   wird dafür nur noch beim einmaligen Admin-Seed (`core/seed_admin.py`)
   gelesen. Beim Speichern wird der Key geprüft — Format (`eyJ…`, JWT) und
   ein Live-Aufruf; ein Steam-Key im PUBG-Feld oder ein abgelehnter Key wird
   mit Hinweis abgewiesen, und es wird **nichts** gespeichert.
3. **`config/pubg.json`** aus dem Template anlegen:
   ```bash
   cp config/pubg.example.json config/pubg.json
   ```
   Dann `playerName` (dein PUBG-Nickname) + `platform` (steam / kakao /
   xbox / psn) eintragen. Das File ist gitignored — bleibt lokal.
4. **DB initialisieren + Cold-Start** (zieht die letzten 30 Matches):
   ```bash
   python serve.py --init-pubg-db
   python serve.py --pubg-cold-start
   ```
5. **`serve.py` als Always-on-Service**: siehe `docs/pubg-systemd.service.example`.
6. **Browser-Sources** in OBS einfügen (Tabelle unten).

### Mehrere Accounts

Unter **Settings → PUBG-Accounts** lassen sich beliebig viele eigene In-game-Namen
hinterlegen. Alle werden gepollt; einer davon ist der **primäre** und die
Standardquelle für Widgets ohne `account`-Parameter.

Der Poller löst sämtliche Accounts in **einem** `/players`-Request auf (PUBG erlaubt
10 Namen je Filter) — zusätzliche Accounts kosten also keinen weiteren Request des
10-RPM-Budgets. Match-Details und Telemetrie sind bei PUBG ohnehin limitfrei; ein
gemeinsam gespieltes Match wird nur einmal geladen.

| Parameter | Wirkung |
|---|---|
| `?account=<name>` | Widget zeigt diesen Account (gilt für alle PUBG-Widgets) |
| `?account=<accountId>` | dasselbe, über die PUBG-Account-ID |
| `?account=all` | Summe über alle Accounts — `api/pubg/session` und die Report-Routen (siehe unten) |

**Ein Spieler, mehrere Steam-Accounts.** Die eigenen Accounts sind derselbe Mensch.
Der Session-Report zählt deshalb ohne `account`-Parameter **alle** Accounts als „ich“:
Matches, Phasen, Match-Detail, Lobby, Top Speed, Fahrzeuge, Landungen, Hot Drop,
Payday und Achievements. Je Match spielt man nur mit einem Account. Dort steht der
Name, mit dem gespielt wurde, und der Zweit-Account erscheint nie als Mitspieler.
Verknüpft wird über die Account-ID, nicht über den Namen. Mit `?account=<name>`
zeigt der Report weiterhin nur einen Account.

Auch als **Mitspieler** zählt so ein Spieler einmal. Ist ein Account bei irgendeinem
Tenant zusammen mit weiteren hinterlegt, rechnet `co-player` die gemeinsamen Matches
über alle diese Accounts: seine K/D mit dir, deine K/D mit ihm, Wins, Rauswürfe aus
Fahrzeugen und gleiche Lobby. Lifetime und Season bleiben beim gesuchten Account.
Die übrigen Widgets folgen schrittweise.

`account=all` addiert Matches, Kills, Damage, Wins und die übrigen additiven Werte;
K/D, Kills/Match und Kopftreffer-Quote werden aus den Summen neu berechnet (nicht
gemittelt). **Season-Rang und RP lassen sich nicht summieren** — sie gehören zu genau
einem Account und tauchen in der Summenansicht nicht auf.

Neue Accounts liefern nur Matches der letzten **14 Tage** — ältere gibt die PUBG-API
nicht mehr heraus, lediglich Season-Aggregate reichen weiter zurück.

### Browser-Source-Komponenten

Alle URLs unter `http://localhost:8080/widgets/pubg/<datei>.html`.

| Datei | Zweck | URL-Parameter |
|---|---|---|
| `live-bar.html` | Slim-Counter Gameplay | `stats` (Werte + Reihenfolge, z.B. `kills,kd,dmg,wins,top10,matches`; Default `kills,dmg,wins,matches`; möglich: `kills dmg wins matches kd kpm hs top10 best longest assists knocks heals boosts healed` — `healed` = geheilte HP aus den Heal-Events der Telemetrie; im Konfigurator `/app/urls` per Drag & Drop, Alt+Pfeiltasten oder Pfeil-Buttons sortierbar), `refreshMs` |
| `flyout-full.html` | Großes Detail-Panel mit Filter-Slider und Reset-Button | — |
| `mates.html` | Squad-Mates der Range | `layout=carousel\|stack\|fold\|mosaic`, `range=session\|week` |
| `top-mates.html` | Top-5-Liste | `sortBy=avgPlace\|kd\|winRate\|mostPlayed`, `limit`, `minMatches` |
| `post-match-card.html` | 10s-Pop-up nach Match-Ende | `durationMs` |
| `map-distribution.html` | Map-Häufigkeits-Bars | `range=session\|day\|week\|all` — nur BR-Karten, ohne Camp Jackal und Safe House |
| `first-fight.html` | Survival-% mit Sparkline | `range` |
| `session-summary.html` | Vollformat Stream-Ending | `hideMaps=1`, `hideMates=1` |
| `session-report.html` | After-Session-Report mit Phasen, Match-Liste und Match-Detail | `from`, `to` (ISO, sonst laufende Session) |
| `career-card.html` | Lifetime-Anzeige | `player`, `mode=all\|squad-fpp\|...` |
| `performance-history.html` | K/D-Verlauf pro Session / Tag / Monat | `groupBy=session\|day\|month`, `metric`, `limit`, `player` |
| `news-ticker.html` | Marquee-Bar mit rotierenden Snippets (Session-Stats, Maps, Mates, Hot Drops, Achievements, Top Speed der Session + in dieser Session gebrochene Tempo-Rekorde je Fahrzeug-Gruppe) | `rotateMs`, `focus=session\|lifetime\|mix` |
| `squad-compare.html` | Vergleich über die letzten **gemeinsamen** Squad-Matches | `players=A,B,C,D`, `matches` |
| `chat-stats-popup.html` | Streamer.bot-driven Pop-up | `player`, `duration` (Sek) |
| `milestone-celebrate.html` | Vollbild-Feier bei jedem 100. Career-Win | `n`, `wait`, `force`, `mute` |
| `weapon-milestone.html` | Vollbild-Feier für Waffen- und Karriere-Meilensteine | `wait`, `poll`, `tag=plain\|ghost`, `design=b\|d`, `demo=<anlass>\|1\|all`, `value`, `subject` |
| `weapon-milestone-bar.html` | Dieselben Meilensteine als Leiste am Bildrand | `wait`, `poll`, `pos=bottom\|top`, `confetti=0`, `demo=<anlass>\|1\|all`, `value`, `subject` |

Cross-Player-Web-View: `http://localhost:8080/widgets/pubg/coplayer.html?player=NAME`
(alte URL `overlays/stats.html?player=NAME` leitet weiter)

`/api/pubg/co-player/NAME` liefert zusätzlich `together` (gemeinsame Matches, 0 bei unbekanntem Namen oder ohne gemeinsames Spiel). Streamer.bot prüft das bei `!coplayer`, bevor es die Karte zeigt; ohne Namen antwortet der Bot mit einer kurzen Anleitung.

**Fremdsicht (`?asTenant=`)**: Admins können jedes Tool und Widget in der Sicht eines
anderen Tenants öffnen — `?asTenant=2` oder `?asTenant=<slug>`. Der Parameter wird von
`_pubg.js` an alle API-Calls angehängt. Datei-servierte Tools bekommen dabei ein
Banner „Viewing as … (Tenant #N)" mit Rücksprung-Link (die Dashboard-Seiten haben es
über `base.html` schon); der Link behält alle übrigen Query-Parameter. Damit das
Banner auch auf Seiten mit eigenem `body`-Padding randlos oben sitzt, läuft es
über `100vw` + `overflow-x: clip`.

Voraussetzung für die Fremdsicht: die Seite muss ihre API-Calls über
`PubgUI.fetchJson` schicken — nur dort wird `asTenant` angehängt. Ein roher
`fetch()` landet stumm im eigenen Tenant.

Widgets über ihre Token-URL (`/s/<token>/widgets/…?asTenant=3`) zeigen die
Fremdsicht nur, wenn der Browser einen **Admin-Login** mitschickt — also im
selben Browser, in dem man auf stream-overlay.com eingeloggt ist. Ohne Login
(OBS-Browser-Source), mit Nicht-Admin-Login oder bei unbekanntem Tenant gilt
weiter allein der Tenant des Tokens; im Stream erscheint deshalb nie ein Banner.

#### Anlass „Hardest Lobby"

`career_hardest_lobby` feiert eine Lobby, die härter war als jede zuvor —
gemessen an der **Karriere-K/D der Mitspieler**, nicht an der Todesrate der
Runde. Quelle ist `pubg/lobby_kd.py`, dieselbe Zahl, die der Session-Report je
Match zeigt.

Eine eigene Rechnung wäre falsch und war es auch: das Modul nimmt den
**modusspezifischen** Wert mit einer Fallback-Kette (gleicher Modus → gleiche
Perspektive → Season → Lifetime). Wer stattdessen über alle Modi und Seasons
summiert, landet deutlich zu niedrig — 1,83 statt 2,46 als Bestwert.

Drei Fallstricke, alle im Code festgehalten:

* **Untergrenze 1,8.** Der Median liegt bei 1,35; darunter ist jede Runde
  gewöhnlich. Bei 2,0 wäre der bisherige Bestwert von 2,46 knapp über der
  Schwelle und der Anlass praktisch tot.
* **Beim ersten Mal werden alle Matches gerechnet**, danach nur die jüngsten
  25 (`LOBBY_RECORD_WINDOW`). Wer immer nur das Fenster ansieht, hält das
  Maximum der letzten Woche für den Alltime-Rekord und feiert beim nächsten
  guten Match einen Rekord, der keiner ist.
* **`counts_for_average` filtert mit**: mindestens 20 Spieler und 25 %
  Abdeckung. Ohne das gewinnt eine Arcade-Runde mit vier Spielern und K/D 8,3.
  Achtung, `coverage` ist ein **Prozentwert**, kein Anteil.

Die Kennzahl trägt zwei Dezimalstellen (`decimals: 2`) — auf eine ganze Zahl
gerundet wäre aus 2,46 eine 2 und damit keine Nachricht mehr. Der
Meilenstein-Schlüssel behält sie ebenfalls, sonst gälten 2,46 und 2,44 als
derselbe Meilenstein.

**Die Feier zeigt die Verteilung, nicht nur den Schnitt**: Top-5-Ø, Median,
Bottom-5-Ø und die K/D des eigenen Squads. Fehlt der Squad-Wert — solo
unterwegs, oder kein Mitspieler mit bekannter K/D —, rückt der härteste Gegner
mit Namen nach. Eine **0,00 wäre dort falsch**: sie hieße „Squad mit K/D 0"
statt „kein Squad". Erst beide Ränder trennen „fünf Haie
oben, fünf Anfänger unten" von einem durchgehend starken Feld — der Mittelwert
ist in beiden Fällen derselbe.

Diese Zahlen kommen aus **`lobby_detail`**, derselben Funktion, hinter der im
Report das Lobby-Modal hängt; nachgebaut wäre doppelt und würde abweichen. Sie
werden **im Moment des Rekords** in der Spalte `extra` festgehalten: später
geholt wären es andere Werte, weil die Karriere-K/D der Mitspieler weiterläuft.

Stand: Bestwert **2,46** (03.05., Rondo, 80 von 80 Spielern bekannt), eigene
K/D 1,66 — in 11 % der Matches war die Lobby stärker.

#### Waffennamen: deutscher Schlüssel, englische Anzeige

`WEAPON_NAMES` in `pubg/aggregations.py` ist **deutsch gepflegt und ist der
Datenschlüssel** — die Werte stehen so in `match_weapon_stats.weapon`. Daran
wird nichts geändert; eine Umbenennung hieße migrieren (siehe oben, 51.553
Zeilen).

Übersetzt wird deshalb **erst beim Ausliefern**, über `weapon_display(name)`
und `weapon_name_en(roh_id)`. Ohne diese Schicht stand in der durchgehend
englischen Oberfläche „Rauchbombe", „Blendgranate", „Blauzonen-Granate" und
„Pfanne (Wurf)". Betroffen waren zwei Anzeige-Pfade — `thrown[].weapon` im
Shot-Quality-Tool und `weaponName` im Match-Detail. `_weapon_label` selbst
übersetzt **nicht**, weil sein Rückgabewert der DB-Schlüssel ist.

Prüfen lässt sich das nur live: die deutschen Namen stehen an vielen Stellen
auch als Objekt*schlüssel* im JSON, was kein Anzeigefehler ist. Ein reiner
Textvergleich meldet deshalb falsche Treffer — es braucht den Abgleich der
JSON-Pfade.

#### Visiere, Leuchtpistole, Airdrops (Stand 2026-09-11)

**Visier-Sektion im Shot-Quality-Tool.** Quelle ist `attachments` bei
Kill-Ereignissen — die Telemetrie legt dort die komplette Aufsatzliste ab,
184.847 Zeilen lagen dafür ungenutzt in der Datenbank.

Die internen Namen täuschen, und das ist die eigentliche Falle:
**`CQBSS` ist das 8×**, nicht das 4× — das heißt `ACOG_01`. Das 15× läuft als
`PM2_01`, das 2× als `Aimpoint`. Ein `Scope4x` oder `Scope8x` existiert
**nicht**; wer darauf filtert, verliert beide und beschriftet das 8× als 4×.
Die Zuordnung steht als `SCOPES` in `pubg/shot_quality.py`, ein Test hält jeden
einzelnen Namen fest.

Gemessen am eigenen Konto: Red Dot 782 Kills auf Ø 25 m, 8× 199 auf Ø 161 m
(27,6 % davon jenseits 200 m), 4× 123 auf Ø 117 m, 15× nur 5. „Ohne Visier"
meint Kimme und Korn und ist nicht dasselbe wie fehlende Daten — die stehen
getrennt als Hinweis.

**Drei neue Anlässe.** `flare_gun` (selten, mit der Waffe aus dem gerufenen
Paket im Label), `airdrop_looted` und `career_suicides` („Own Goals", alle 25).
Die Leuchtpistole sucht das Paket im Zeitfenster von zwei Minuten nach dem
Schuss — ohne das wäre jedes Paket des Matches ein Kandidat.

**Airdrop-Sektion im Match-Analysis-Tool**: welches Paket fiel, was lag drin,
wer war dran. Dafür liest der Import jetzt drei bisher verworfene Log-Typen
mit (`LogCarePackageLand`, `LogItemPickupFromCarepackage`,
`LogPlayerUseFlareGun`). Das Tool selbst arbeitet ohnehin auf der
Rohtelemetrie und kommt daher **auch für alte Matches** an die Zahlen; die
Achievements brauchen neue Matches.

**Zugeordnet wird über die Position**, nicht über eine Paket-Id:
`carePackageUniqueId` steht in den gemessenen Daten auf 0 oder 1, nicht je
Paket verschieden. Der Pakettyp allein ist zu grob — ein Match hatte 44
Landungen bei einer Handvoll Typen, wodurch jede Entnahme an drei Pakete
gleichzeitig gezählt wurde. Wer ein Paket ausräumt, steht daran: die
gemessenen Abstände liegen bei einem bis zwei Metern, die Toleranz bei 50 m.

Als „erwähnenswert" gelten nicht nur die Drop-Waffen, sondern auch Level-3-
Ausrüstung und die großen Visiere — sonst stand bei einem Paket mit Weste Lv3
und 8×-Visier „nichts Besonderes", obwohl das der häufigste Inhalt überhaupt
ist und der Grund, warum Leute hinlaufen.

#### Red Zone: drei Achievements (Stand 2026-09-11)

Von der Zonen-Bombardierung erwischt zu werden ist jetzt ein Highlight — in
drei getrennten Fällen, weil sie sich deutlich unterscheiden:

| ID | Label | wann | rare |
|---|---|---|---|
| `redzone_vehicle_death` | Bombed While Driving | im Fahrzeug erwischt | ja |
| `redzone_death` | Red Zone Victim | zu Fuß **getötet** | ja |
| `redzone_knock` | Red Zone Shockwave | zu Fuß niedergestreckt | nein |

Jeder Treffer zählt in genau einen der drei — zwei Meldungen für dasselbe
Ereignis wären Lärm. Im Fahrzeug wird nicht weiter nach Kill und Knock
getrennt: dort ist das Fahren der Anlass, und man sieht die Bombardierung zu
spät, um noch auszusteigen.

**`redzone_death` war jahrelang blind.** Die Bedingung lautete nur
`event_type='Kill'`, und die Red Zone erzeugt in den Daten **ausschließlich
Knocks** — 74 Ereignisse über alle Tenants, kein einziger Kill. Das Achievement
war vollständig registriert (Label, Priorität, Icon-Platzhalter) und konnte
trotzdem nie auslösen.

**Zweiter Fehler, zweimal an verschiedenen Stellen:** das Waffen-Muster
`LIKE '%Bomb%'` fing auch `Bluezonebomb_EffectActor_C` ein — die *geworfene*
Blauzonen-Granate, die mit der Zonen-Bombardierung nichts zu tun hat (siehe
oben). In der Todesursachen-Zuordnung des Match-Details stand sie sogar
namentlich als `kill_redzone`, während die echte Bombardierung
(`RedZoneBombingField_*`) im Waffen-Fallback gar nicht vorkam. Als
Umgebungstod gezählt verlor die Granate außerdem ihren Verursacher.

Icons: `widgets/pubg/assets/achievements/redzone_*.png` (seit 2026-10-28).

#### Luft-Kills und Kimme und Korn (Stand 2026-10-28)

Fünf seltene Achievements, alle unter 1 % der Matches je Tenant und deshalb
auch in der Sektion „Special Achievements" des Session-Reports:

| ID | Label | wann |
|---|---|---|
| `skeet_shooter` | Skeet Shooter | Opfer noch am Fallschirm getroffen (Knock oder Kill) |
| `glider_down` | Glider Down | Opfer saß im Motorgleiter |
| `welcome_committee` | Welcome Committee | Treffer bis 3 s nach der Landung des Opfers |
| `iron_sights_100` | Iron Sights | Kill ab 100 m ohne Visier-Aufsatz |
| `iron_sights_200` | Iron Sights | Kill ab 200 m ohne Visier-Aufsatz (ersetzt die 100er) |

Das Label nennt Waffe und Distanz, bei Skeet Shooter auch die Höhe über
Grund, wenn sie deutlich ist: „Skeet Shooter · Kar98k · 204 m · 22 m up".

**Wie „in der Luft" erkannt wird.** Die Telemetrie hat keinen Luft-Zustand.
Wird jemand am Fallschirm getroffen, beendet das Spiel den Flug und schreibt
dafür ein `LogParachuteLanding` 0–20 ms vor dem Knock. Maßgeblich ist nur die
**erste** Landung nach dem Verlassen von Flugzeug, Redeploy-Flugzeug oder
Emergency Pickup: dasselbe Event feuert auch bei Knocks am Boden, bis zu
sechsmal je Spieler und Match. Über alle Daten gemessen: 148 Treffer 0–20 ms
nach der ersten Landung, 685 bis 3 s danach, 561.196 später. Die Höhe über
Grund ist der Median der Landungen anderer Spieler im 150-m-Umkreis — grob,
Dach oder Straße machen schnell 10 m aus, deshalb nur Anzeige, keine Bedingung.

Im Emergency Pickup getroffen bleibt **Sky Snipe** (`em_pickup_kill`).

**Iron Sights** nutzt die Aufsätze der Killerwaffe (`killerDamageInfo.
additionalInfo`): kein `Upper_`-Teil = kein Rotpunkt, Holo oder Zielfernrohr.
Ein echter No-Scope (aus der Hüfte) ist nicht erkennbar — ob anvisiert wurde,
steht nicht in der Telemetrie. Ausgenommen: Waffen mit eingebautem Visier
(VSS) und Knocks, die keine Aufsätze tragen.

Je Opfer zählt ein Anlass nur einmal; die Erkennung läuft in einem eigenen
`try`-Block je Match. Icons: `widgets/pubg/assets/achievements/<id>.png`,
im selben Medaillon-Stil wie die übrigen (Goldring, Lila/Orange, gemalt).

#### Wurfgeräte: vier fehlende Mappings (Stand 2026-09-11)

Vier Wurfgeräte tragen `Item_Weapon_`-Präfix statt `Proj` und fehlten
deshalb in `WEAPON_NAMES`. Folge: Klasse „other", `is_thrown = false`, und
sie tauchten in **keiner** Wurf-Wertung auf — obwohl die Rauchbombe mit
1.560 Würfen das meistgeworfene Gerät überhaupt ist.

| rohe Id | Name | Zeilen (alle Tenants) |
|---|---|---|
| `Item_Weapon_SmokeBomb_C` | Rauchbombe | 30.179 |
| `Item_Weapon_FlashBang_C` | Blendgranate | 14.266 |
| `Item_Weapon_BluezoneGrenade_C` | Blauzonen-Granate | 6.155 |
| `Item_Weapon_StunGun_C` | Taser | 677 |

**Die Blauzonen-Granate war zweifach falsch.** Unter ihrem eigenen Namen
stehen nur die Würfe; Schaden und Tötung laufen über den Effekt-Aktor
`Bluezonebomb_EffectActor_C`, und der war als **„Red Zone"** beschriftet.
Eigene Granaten-Kills landeten damit in der Umgebungs-Spalte statt bei der
Waffe — 302 Kills bei null Würfen in derselben Zeile. Das ist dieselbe
Trennung wie beim Molotov, wo das Feuer tötet und nicht der Aufschlag, und
wird mit demselben Mittel gelöst: einem Alias in `_WEAPON_ALIASES`.

Dass es Granaten-Kills sein *müssen*, folgt aus der Spielmechanik: die echte
Red Zone (`RedZoneBombingField_*`) schreibt niemandem einen Kill zu und
steht gar nicht in `match_weapon_stats`.

**`is_thrown` war zusätzlich in 67.712 Zeilen falsch** — die Spalte wurde
erst ab August 2026 mitgeschrieben, obwohl ihr Wert eine reine Funktion des
Waffennamens ist (`class_of_weapon_name(...) == "throwable"`).

Korrigiert wird das mit `scripts/remap_throwables.py --apply`. Es **legt
zusammen statt umzubenennen**: ein Match hat oft beide Zeilen (Würfe unter
`BluezoneGrenade`, Kills unter `Red Zone`), ein reines `UPDATE` liefe in den
Primärschlüssel. Ein Re-Backfill wäre der sauberere Weg — `upsert_weapon_stats`
ersetzt den kompletten Satz eines Matches —, erreicht aber nur Matches mit
vorliegender Telemetrie; die Lobby-Referenz umfasst 23.000 Spieler, deren
Zeilen über Monate gewachsen sind.

#### Meilenstein-Feiern (Waffen und Karriere)

Zwei Browser-Sources feiern erreichte Marken, eingestellt wird das im Tool
**Milestone Celebrations** (`/app/tools/milestones`):

* `weapon-milestone.html` — Vollbild, für seltene Anlässe. Bei einem als
  `huge` gemeldeten Meilenstein schaltet es auf die große Fassung um:
  Größenordnung statt Zählerstand („2.5 M"), die Zahl in Worten, Lichtring
  und ein zweiter Konfetti-Burst.
* `weapon-milestone-bar.html` — eine Leiste am Bildrand, für Anlässe die oft
  fallen. Ein Vollbild-Overlay bei jedem 25.000er Waffenschaden würde den
  Stream zudecken.

Beide fragen `/api/pubg/milestone-pending?widget=big|bar` und führen **je
einen eigenen Anzeige-Marker**. Deshalb können beide gleichzeitig laufen,
ohne sich Anlässe wegzunehmen; welcher Anlass wohin geht (`big`, `bar` oder
`both`), steht in der Konfiguration.

**Drei Datenquellen, je nach Anlass:**

| Quelle | was sie liefert | Reichweite |
|---|---|---|
| `weapon_mastery` (API) | Schaden, Kills, Kopftreffer, weiteste Tötung, Match-Kill-Rekord und Level je Waffe | ganze Karriere |
| `seasons/lifetime` (API) | kontoweite Summen über **alle** Modi, plus Strecke, Zeit, Heilung und die Karriere-Rekorde | ganze Karriere |
| `match_weapon_stats` (DB) | Match-Schadensrekord je Waffe und Wurfzahlen je Wurfgerät | ab Beginn der Aufzeichnung |

**Tempo-Rekord je Fahrzeug-Gruppe** (`vehicle_top_speed`, seit 2026-10-28):
gefeiert wird, wenn du **deinen eigenen** Bestwert in einer Gruppe schlägst (am
Steuer, ab 100 km/h). Die Feier nennt das konkrete Fahrzeug („Coupe RB ·
Porsche 911"), die Karte und — nur als Info — den Lobby-Bestwert der Gruppe.

Gruppen = Basisfahrzeug plus die Skins, die daraus entstehen
(`aggregations.FAHRZEUG_GRUPPEN`). Ein Skin ändert laut PUBG nur das Aussehen,
HP, Tempo und Fahrverhalten bleiben die der Basis (pubg.com/news/6546):

| Gruppe | Basis | Skins |
|---|---|---|
| Coupe RB | Coupe RB | Porsche 911, Aston Vantage, Bugatti Chiron, Lambo Countach, McLaren GT, Bentley Continental GTC |
| Sedan | Dacia, Mirado | Sedan 01/02, Porsche Panamera, Bentley Flying Spur |
| SUV | UAZ (Erangel, Taego), Niva/Zima (Vikendi), Pickup (Miramar, Deston), Blanc (Rondo) | Porsche Cayenne, Aston DBX, Lambo Urus, Classic Car |
| Motorbike | Motorrad | Ducati Panigale, Harley Road Glide, FBR Bike, El Solitario |

Alles andere (Rony, Buggy, Pony Coupe, …) ist eine eigene Gruppe. Belegt über
die Umwandlung in den Daten: wo ein Skin zum ersten Mal bestiegen wird, ist kurz
davor an derselben Stelle jemand aus dem Basisfahrzeug gestiegen. Die
Telemetrie selbst nennt die Basis nirgends — weder ein Feld noch ein Event.
Die frühere Zuordnung „Sedan 01 = Dacia, Sedan 02 = Mirado" war aus dem Tempo
geschlossen und falsch; beide entstehen überwiegend aus dem Dacia.

Im Report zeigt die Tempo-Box je Gruppe den besten Wert, darunter aufklappbar
jede Variante mit eigenem Wert und dem Lobby-Wert — alle Gruppen, nicht nur
die ersten sechs. Der frühere Gesamt-Rekord
(`career_top_speed`) ist standardmäßig aus, sonst feierte ein neuer Bestwert
zweimal; im Tool lässt er sich wieder einschalten.

Warum: seit `maxSpeed` (2026-10-26) kennt die Lobby-Wertung die echte Spitze
**jedes** Fahrers. Vorher stand das Tempo nur als Stichprobe an Events —
eigene Fahrten hatten im Schnitt 5,8 davon, fremde 2,1, deren Spitzen fehlten
also fast immer. Jetzt stehen dort 180+-Werte, fast alle Motorräder und
vermutlich mit Sprung oder bergab. Eigene Werte haben sich nicht verändert
(Stichprobe 163,7 gegen `maxSpeed` 163,4): wer lange auf Höchsttempo fährt,
wird von der Stichprobe gut getroffen.

Zwei Eigenheiten der API, die im Code festgehalten sind:

* Die **ingame sichtbare Zahl ist `OfficialStatsTotal` + `CompetitiveStatsTotal`**
  — am Konto belegt an der M416 (3156 + 23 = 3179) und der Mk12 (1962 + 11 =
  1973). Der dritte Block `StatsTotal` ist eine ältere, eigene Zählung und
  *keine* Teilmenge; er bleibt außen vor.
* **Level, Tier und XP sind drei Ebenen.** Das Level läuft innerhalb eines Tiers
  und endet bei 99 — danach steigt man ins nächste Tier auf und beginnt wieder
  bei 1. **Level 100 gibt es nur in Tier 6 („Master")**, weil dort kein Aufstieg
  mehr möglich ist. Ohne Tier heißt es ingame „Basic". Innerhalb eines Levels
  zählt das Spiel den Fortschritt zum nächsten mit (etwa „9.334/12.500" bei
  Level 70), und jedes Level hat seinen eigenen, mit dem Level wachsenden Bedarf.

  `LevelCurrent` zählt **ab null**: roh 99 ist ingame 100. Die Messwerte
  bestätigen das von der anderen Seite — rohe 99 kommt ausschließlich in Tier 6
  vor, in allen anderen Tiers ist 98 der Höchstwert.

* **`XPTotal` ist die XP im laufenden Tier**, nicht die der Laufbahn. Belegt
  daran, dass bei *gleichem Level dieselbe XP-Summe* steht, egal in welchem Tier:
  Level 13 kommt in Tier 2 und Tier 5 vor (40.259 gegen 42.337 XP), Level 60 in
  Tier 0 und Tier 5 (435.027 gegen 442.079). Ein voller Satz kostet **952.500 XP**
  — exakt der Wert, auf dem alle ausgelevelten Waffen sitzen, Streuung null.

  Gegenprobe über den XP-Verbrauch pro Kill, der nicht von der Waffe abhängen
  darf: mit dieser Rechnung streuen die Werte um Faktor 9, bei kumulativer XP um
  Faktor 72 (MP5K 202 gegen Vector 14.591 XP/Kill).

* **Das Level allein sagt deshalb nichts.** Eine Waffe in Tier 5 auf Level 14 ist
  weiter als eine in Tier 1 auf Level 98 — was die Kills bestätigen (1.344 gegen
  143). Zum Vergleichen gibt es `progress(tier, level)`. **Ausgelevelt ist
  `Tier == 6`**, nicht ein bestimmtes Level; darauf triggert `weapon_mastered`.
  Der Tier-Aufstieg ist ein eigener Anlass (`weapon_tier`), vorbelegt nur für die
  Leiste. Die Rangnamen zwischen Basic und Master sind nicht bekannt und werden
  als Zahl gezeigt.

Der Match-Schadensrekord kommt bewusst aus der eigenen Aufzeichnung: die API
führt `MostDamagePlayerInAGame` nur im alten Block und meldet dort 682 Schaden
für die M416, wo `match_weapon_stats` 976 belegt — ein Rekord-Celebrate darauf
löste an einer längst überbotenen Marke aus.

**Ein fehlender Vorwert ist keine Null.** Kommt eine Metrik im alten Stand gar
nicht vor — weil der Anlass neu ist oder seine Metrik gewechselt hat —, wird
sie übernommen und **nicht** gefeiert. Ohne diese Sperre holt jeder neue Anlass
den gesamten Bestand nach: `career_suicides` feierte 150 Selbsttode auf einmal,
und `weapon_mastered` meldete nach dem Wechsel von Level auf Tier sieben Waffen
gleichzeitig als frisch gemeistert. Die Rekord-Anlässe waren nie betroffen, weil
sie schon immer einen Vorwert über null verlangen — bei den Stufen fehlte das.

**Erkennung** läuft im Poller (`refresh_milestones`), aber nur nach neuen
Matches — die Mastery-Werte bewegen sich sonst nicht. Der **erste Lauf legt den
Ausgangsstand an und feiert nichts**, sonst wäre die ganze bisherige Karriere
auf einmal fällig. Erkannte Meilensteine landen in `pubg_milestones_seen`; der
Schlüssel trägt den Wert (`weapon_damage:M416:450000`), womit dieselbe Marke
nie zweimal gefeiert wird.

**Ohne Wartezeit ansehen**, auf zwei Wegen:

* **`?demo=<anlass>` an der Source** — z. B. `?demo=weapon_mastered`. Der Wert
  kommt aus dem letzten Stand, die gezeigte Marke ist also die, die wirklich
  als nächste fällt; bei Waffen-Anlässen wird die Waffe genommen, die ihrer
  nächsten Marke am nächsten ist. `?demo=1` nimmt den ersten Anlass, der zu
  dieser Fassung gehört, `?demo=all` spielt alle der Reihe nach durch.
  `?value=` und `?subject=` erzwingen Wert bzw. Waffe. Eine Vorschau wird
  **nicht eingereiht** und blockiert daher keinen echten Meilenstein — sie
  lässt sich beliebig wiederholen. In der Widget-Übersicht steht die
  Anlass-Liste als Auswahlfeld, direkt aus der Registry erzeugt.
* **„Preview" im Config-Tool** legt einen Probelauf in dieselbe
  Warteschlange, die auch der Poller benutzt — das testet den ganzen Weg
  einschließlich Marker und Quittierung, nicht nur die Darstellung; eine
  laufende Source greift ihn innerhalb eines Poll-Takts. Die Einstellungen
  gehen **aus dem Formular** mit, ohne gespeichert zu werden: eine geänderte
  Schrittweite lässt sich so ausprobieren, ohne sie festzuschreiben. Der
  Umschalter **„Preview at"** wählt den Wert — *Current value*, *Next mark*
  oder *Next loud one*; ohne die dritte Stufe bekäme man die große Fassung
  nie zu sehen, denn die nächste echte Marke ist fast immer eine
  gewöhnliche. Probeläufe sind über `is_test` getrennt und wegwerfbar.
  Oben an jeder Source-URL stehen **Copy** und **Preview** (letzteres
  öffnet sie mit `?demo=all`).

**Navigation / Domain-Tabs:** `/app/urls?d=…` hat je Domain einen Tab in der Top-Nav: PUBG, Steam, Gothic 1, Stream, **Race**, **Ducks**. Race sammelt die Effects `race-live.html` und `car-burnout.html` sowie Link-Karten zu den Race-Tools (Race, Race vehicle viewer, Car editor inkl. Enten-Fahrer, Car picker, Car gallery, Car viewer, Race HUD preview). Ducks sammelt `duck-greet`, `duck-parade`, `duck-assembly`, `duck-court`, `knife-duck` plus Duck editor/gallery/viewer. Die Zuordnung ist datengetrieben: Schlüssel `"domain"` je Effect in `EFFECT_META` (`overlay_app/overlay_catalog.py`, Standard `stream`, Item Rain bleibt dort) und je Tool in `TOOLS` (`app/views_app.py`). Die Tools stehen zusätzlich weiter unter `/app/tools`; die Suche auf `/app/urls` findet die Karten domainübergreifend.

Die angezeigten Source-URLs tragen den Widget-Token (`/s/<token>/widgets/...`).
Ohne ihn antwortet die Widget-Route mit **404** — eine URL ohne Token sieht
richtig aus und ist unbrauchbar, deshalb reicht `_serve_tool` den Token als
`window.__WIDGET_TOKEN__` an Tools durch, die Source-URLs zum Kopieren zeigen.

Die Leiste ist gegenüber dem ersten Entwurf um ein Fünftel geschrumpft: mit
92-px-Ziffern brach sie bei „22,000 km" um — nicht wegen der Breite, sondern
am Leerzeichen vor der Einheit. Dagegen hilft `white-space: nowrap`; die
Staffelung nach Zeichenzahl greift erst ab zehn Zeichen.

**Am Ende wird ausgeblendet, nicht abgerissen.** Die Dauer steht als
`--ms-fade` im Stylesheet (1.200 ms im Vollbild, 600 ms in der Leiste, die nur
wenige Sekunden steht); das JS setzt lediglich `data-leaving` und wartet
dieselbe Spanne ab. So bleibt der Wert an einer Stelle und es braucht kein
`style`-Attribut — die bestehende Career-Wins-Feier löst dasselbe über
`style.setProperty`, was hier nicht erlaubt ist. Wer `prefers-reduced-motion`
gesetzt hat, bekommt kein Ausblenden: dann wäre die Bühne eine Sekunde reglos
sichtbar, was schlechter ist als ein sofortiges Ende.

#### Zwei Werte je Bedeutung: Fläche und Text

Die Tokens `--theme-accent`, `--theme-accent-2`, `--theme-ok`,
`--theme-danger`, `--theme-warn` und `--theme-primary` sind für **Flächen**
gewählt: Ränder, Balken, Füllungen. Als Textfarbe tragen sie in hellen Themes
nicht — `swiss` hat mit `accent: #4be39a` auf Weiß einen Kontrast von 1,37,
und ein knalliger Akzent lässt sich in einem hellen Theme nicht lesbar machen,
ohne seinen Charakter zu verlieren.

Darum hat jedes dieser Tokens eine **`-text`-Variante**:

```css
.foo  { color: var(--theme-accent-text); }   /* Text auf der Karte  */
.bar  { border-color: var(--theme-accent); } /* Fläche, Rand, Balken */
```

Wo beide gleich taugen — alle dunklen Themes — fällt die Text-Variante per
Default in `themes/_alias.css` auf den Basiswert zurück; dort gibt es keinen
Unterschied zu pflegen. Eigene Werte haben nur `barrier`, `editorial`,
`oldcamp`, `sect` und `swiss`, zusammen 20 Definitionen.

**Graphite** (`themes/graphite.css`, seit 2026-11-26): dezentes Theme – neutrales Anthrazit (`#111/#1a1a1a`), ein einziger gedämpfter Messington (`#c2a46a`), Manrope/Inter, Radius 6 px, feine 1-px-Linien, kaum Schatten. Im Dashboard unter Settings → Theme „Graphite“.

**Regel für neuen Code:** `color:` nimmt die `-text`-Form, alles andere den
Basiswert. `scripts/check_contrast.py` meldet jeden Verstoß, auch wenn der
Kontrast im aktuellen Theme zufällig reicht — sonst kippt es beim nächsten
hellen Theme.

Ausnahme sind Regeln, die ihren **eigenen** Hintergrund einfärben: dort gehört
`--theme-on-primary` hin, nicht die Text-Variante. `color-mix(… 15%,
var(--theme-surface))` zählt dabei nicht als eigener Grund — das ist eine
leicht getönte Karte.

`--theme-text-faint` ist dagegen von Haus aus eine Textfarbe und wurde direkt
angehoben: sie lag in allen acht Themes unter 4,5 (2,46 bis 3,69).

#### Kontrast prüfen (scripts/check_contrast.py)

```
python3 scripts/check_contrast.py [--min 4.5] [--all] [pfad …]
```

Rechnet jede `color:`-Deklaration in `widgets/`, `tools/` und `app/static/`
gegen **alle zehn Themes** und meldet, was unter WCAG 1.4.3 fällt. Die Fehler
tauchen nicht beim Schreiben auf, sondern erst wenn jemand ein helles Theme
wählt: ein festes Hell-Grün sieht auf dem dunklen Standard gut aus und ist auf
`editorial` mit Kontrast 1,5 unsichtbar. Niemand testet acht Themes von Hand.

Der Check liest den **eigenen Hintergrund derselben Regel** — ein Badge, das
`background: var(--theme-primary)` setzt, wird gegen primary geprüft, nicht
gegen die Karte. Durchscheinende Gründe (`transparent`, `color-mix(… 10%,
transparent)`, `rgba(…, 0.1)`) gelten als „Fläche darunter": ohne diese
Unterscheidung meldet der Check jeden korrekten Akzent-Knopf als Fehler — bei
der ersten Fassung waren es 933 Treffer, davon der Großteil falsch.

#### Lobby-Modal: Zeitraum statt Match-IDs

`/api/pubg/lobby-detail` nimmt zwei Wege:

* `matches=id1,id2` — für eine einzelne Zelle oder eine Phase, begrenzt auf
  250 IDs, weil sie in der URL stehen.
* `from=`/`to=` (ISO) — für einen Zeitraum. Der Server sucht die Matches
  selbst (BR-Modi, dieser Tenant), die URL bleibt kurz und **es wird nicht
  gekürzt**.

Der zweite Weg entstand aus einem Widerspruch: der Report zeigte für 30 Tage
einen Top-5-Schnitt von 14,10, das Modal daneben 11,28. Die Rechnung war
identisch (`phase_top5` und `totals.topAvg` liefern denselben Wert), nur die
Menge nicht — gekürzt wurde an **zwei** Stellen, im Frontend mit
`slice(0, 60)` und im Endpoint mit `[:60]`, und die Kopfzeile schrieb dazu
die ungekürzte Zahl.

Gemessen: 60 IDs ergeben 11,28, 120 ergeben 11,50, alle 220 ergeben 14,10. Der
Grund für die Grenze war nicht die Laufzeit (220 Matches rechnen in 1,1 s),
sondern die URL-Länge — eine Match-ID ist 37 Zeichen, 1134 wären 41 KB.

Der Endpoint liefert `matchesRequested`, `matchesUsed` und `byRange`, damit
eine Kürzung nie unbemerkt bleibt. Die Phasen-Buttons nutzen weiter ID-Listen
(eine Phase hat selten mehr als 250 Matches) und weisen eine Kürzung in der
Kopfzeile aus.

#### Auswahl im session-report

Zeitraum und Session stehen in **einer Leiste**, mit demselben `switch`-Element
wie in `shot-quality` und `landing-spots`:

```
Range     [Current][Today][7 days][30 days][All][Custom…]
Session   ◀  Sat 06 Sep 21:14 · 19 matches · 3 W  ▾  ▶     89 sessions
Squad K/D [After match][Before match]
```

**Squad K/D** wählt, welcher eingefrorene K/D-Stand je Match gilt: *After
match* (Standard) rechnet das Match selbst mit ein, *Before match* zeigt, wie
stark jemand in die Runde ging. Gilt für Match-Zeile, Team-Kacheln, Lobby-Modal
und Match-Detail; die Wahl merkt sich der Browser. Die API nimmt dafür
`?kd=before` an `session-report`, `lobby-detail`, `lobby-kd` und
`match-detail` — ohne Parameter gilt *after*. Gespeichert werden beide Stände
in `match_player_kd` (`kd` / `kd_nach`); alte Einträge ohne Nach-Stand fallen
auf den Vor-Stand zurück. Nachfüllen: `python -m pubg.cli kd-backfill --all
--neu-ab 2026-01-01`.

**Phasen** trennt der Report, wenn der Stamm-Squad wechselt, zwischen Battle
Royale und Event, zwischen Ranked und Normal — und zwischen Solo, Duo und
Squad, auch mit demselben Mate.

**Timelog im Match-Detail:** „killed" heißt direkter Kill ohne Knock,
„finished" erledigt einen Knock (eigenen oder vom Mate), „stole the knock"
holt sich den Knock eines anderen Teams — auch wenn dabei weder Täter noch
Opfer zum Squad gehören. Redeploys (Bluechip, Comeback) zählen: ein
zurückgeholter Mate lebt wieder. Bei Platz 1 schließt „Winner Winner Chicken
Dinner" ab. Airdrops nennen, wer das Paket vorher schon geplündert hat und
was er mitnahm; dafür speichert das Einlesen seit 2026-10-21 alle Griffe ins
Paket. Für ältere Matches: `python -m pubg.cli airdrop-backfill` (aus dem
Archiv, sonst vom CDN; wiederholbar).

Seit 2026-10-26 speichert das Einlesen außerdem die Knock-Id (`dBNOId`), die
den Tod eindeutig seinem Knock zuordnet, die Todesursache vom Finish statt
vom Knock (`Damage_DBNO` = ausgeblutet), das Spitzentempo jeder Fahrt
(`maxSpeed`) und die Mitfahrer beim Ein- und Aussteigen (`fellowPassengers`).
Damit trennt die Karte zwei gleiche Autos ohne Positions-Schätzung, und der
Tempo-Rekord nennt, wer mitfuhr. Für ältere Matches:
`python -m pubg.cli felder-backfill` (gleiche Quellen, wiederholbar).

Vorher waren es zwei Tabs — *Sessions* mit Monats-Akkordeons und *Custom
Range* mit fünf Presets. Zwei Wege zum selben Ziel, und „Yesterday" stand als
Knopf **und** als Session in der Liste. Der Sprung zur Session davor, die
häufigste Aktion, kostete Monat-aufklappen plus Scrollen; jetzt ist es ein
Klick auf `◀`.

Weggefallen: die Tabs, die Monats-Akkordeons samt ihrem localStorage-Zustand,
das Sortier-Dropdown (fünf Optionen — ein Überrest aus dem Akkordeon-Baum) und
das Preset *Yesterday*. Dazugekommen: *30 days* und die Pfeile. Der
`view`-URL-Parameter steuerte die Tabs und wird beim Wechsel entfernt.

Die Monatsköpfe in der Liste sind **Trenner**, keine Akkordeons — nichts zum
Aufklappen. Ein gewählter Zeitraum, der keiner Session entspricht, lässt den
Schalter auf *Custom* und die Session-Zeile sagt das ausdrücklich, statt eine
fremde Session als gewählt auszugeben.

Die drei verworfenen Entwürfe stehen als klickbares Mockup in
`docs/design-proposals/session-picker.html` (mit den echten 89 Sessions).

**TopScorer** im `session-report` ist der beste Einzelspieler der **ganzen Lobby** —
eigener Squad eingeschlossen, im Gegensatz zum "Stärksten Gegner" in
`session-lobbies.html`. Er steht jetzt in drei Auflösungen da: je Match (eigene
Spalte in der Match-Liste), je Phase und für die Session als Ganzes. Format
`16K / 3A` (Kills / Assists); bei Gleichstand in den Kills entscheiden die
Assists. Die Assists der Lobby kamen erst mit der `assists`-Spalte in
`match_team_mapping` dazu — Matches, die vorher eingelesen wurden, zeigen nur
`16K`. Für alles, was noch im API-Fenster liegt, lädt

```bash
python -m pubg.cli assists-backfill [--tenant N|--all] [--days 14] [--limit N]
```

die Match-Payloads erneut und schreibt die Assists nach — `/matches/{id}` zählt nicht
gegen das Rate-Limit, der Lauf braucht also keine Drosselung. Ältere Matches bleiben
ohne Assists: die Payloads sind nach rund 14 Tagen endgültig weg.

**performance-history** zeichnet den Verlauf über die eigenen Matches — K/D (Default),
Win-Rate, Ø DMG, Kills oder Matches, gruppiert nach `session`, `day` oder `month`.
`session` nutzt dieselbe Gap-Regel wie der session-report: eine Pause länger als
`sessionGapHours` (Default 4h) beginnt eine neue Session, hier aber über die ganze
Historie statt nur bis zum letzten Cutoff. K/D ist `kills / (matches - wins)`, identisch
zum session-report. Abgrenzung zu `season-history.html`: das zeigt PUBG-Season-Aggregate
aus der API, dieses Widget rechnet aus den gespeicherten Match-Zeilen — die beiden
Grundgesamtheiten sind nicht identisch.

**squad-compare** zeigt die letzten `matches` Partien, in denen **alle** unter `players`
genannten Spieler gemeinsam in **einem Squad** waren — es sucht dafür so weit zurück wie
nötig, statt die letzten eigenen Matches zu nehmen. Der eigene Account wird nicht
erzwungen: zwei Mates lassen sich auch vergleichen, wenn man selbst nicht dabei war.
Gegner-Begegnungen in derselben Lobby zählen nicht (dafür wäre ein eigenes
„Lobby Compare" nötig). Unbekannte Namen werden als solche gemeldet.

### Browser-Tools

Werden im normalen Browser-Tab geöffnet — **nicht** als OBS-Source. Schreib-/Lese-Zugriff
auf das Backend; kein Streaming nötig.

| Datei | Zweck | Größe |
|---|---|---|
| `tools/match-replay.html` | Animierter Replay eines PUBG-Matches auf der Karte | Browser-Tab |
| `/admin/prop-search?set=pubg` (`tools/prop-search.html`) | **PUBG vehicle search**: kostenlose Sketchfab-Modelle für jedes PUBG-Fahrzeug, je Fahrzeug gruppiert (Liste `docs/pubg-vehicles.md`, Treffer `assets/cars/search-pubg.json`). Unter den offiziellen Modellen stehen je Fahrzeug die beliebtesten frei ladbaren Modelle des echten Vorbilds (CC BY, CC0 oder Free Standard; 4k bis 1,5 Mio. Dreiecke). PUBG-Nachbauten aus dem Spiel sind wegen der Lizenz bewusst nicht dabei. „3D“ lädt das Modell direkt auf der Seite (`/app/api/cars/preview/<uid>.glb`, beim ersten Mal von Sketchfab). Der Haken „Want“ landet in `data/pubg-vehicle-picks.json`. Ganz oben stehen die 12 offiziellen PUBG-Fahrzeuge von Lionsharp Studios, dem Studio hinter den Spielmodellen. Sie sind nur ansehbar, weil Sketchfab sie nicht zum Download freigibt; „3D“ öffnet dafür den Sketchfab-Viewer. In beiden Listen gibt es jetzt „3D“. |
| `/admin/sketchfab` (`app/templates/admin_sketchfab.html`) | **Sketchfab notes**: ein oder mehrere Modell-Links plus Notiz, wofür sie gedacht sind (Auto, Kulisse, Enten-Outfit …); offen/erledigt, bearbeiten, löschen. Ablage `data/sketchfab-notes.json` (global, `app/sketchfab_notes.py`, je Eintrag `{id, urls, uids (Sketchfab-UID je Link), note, at, done}`) – daraus liest Claude die Aufträge | Browser-Tab (admin) |
| `tools/landing-spots.html` | **Landing Spot Analyzer**: Tabelle je Landeplatz mit eigenem Ergebnis gegen die Lobby, Karte auf Klick | Browser-Tab |
| `tools/g1r-database.html` | Vollständiger G1R-Item-Katalog aus dem Object-Dump (Nah-/Fernkampf, Runen, Schriftrollen) mit Live-Suche | Browser-Tab (admin) |
| `tools/match-analysis.html` | Telemetrie-Auswertung eines Matches: Accuracy, Trefferzonen, Kill-Timeline, Auffälligkeiten | Browser-Tab |
| `tools/weapon-performance.html` | Dieselben Kennzahlen über einen **Zeitraum** — je Waffe oder je Spieler | Browser-Tab |
| `tools/squad-playstyle.html` | Spielstil je Squad-Mate: wer eröffnet die Gefechte, wie gehen sie aus, wer hängt zu weit weg | Browser-Tab |
| `tools/shot-quality.html` | Schussqualität, Todesbild und Perzentil-Rang gegen Lobby und Squad | Browser-Tab |

#### tools/landing-spots.html — Landing Spot Analyzer

Karte und Bewertung an einem Ort. **Links die Tabelle** — eine Zeile je
Landeplatz mit Lobby-Landungen, eigenen Drops, *Squad held*, *You died*,
*Died alone*, Lobby-Quote, Differenz, Überlebenszeit und Platzierung, alle
zehn Spalten sortierbar mit Richtungspfeil. **Rechts die Karte** mit Heatmap
und Scatter je Spieler. Dieselben Größen und Richtungen wie in
`shot-quality`, damit man nicht zwei Sprachen lernt.

Umschalter **View: Mine / Lobby** steuert Tabelle **und** Karte gemeinsam.
Bei *Mine* färbt die Heatmap nach den Landungen der gewählten Spieler und
Plätze ohne eigene Landung verschwinden ganz (auf Erangel 40 statt 100
Blobs, 350 statt 34.776 Landungen) — vorher standen dort Marker und Namen
ohne Inhalt. Bei *Lobby* färbt sie nach allen und die Tabelle listet jeden
Platz.

Die Lobby-Gesamtsicht bleibt in beiden Fällen ablesbar: die Zeile über der
Tabelle nennt immer beides („44 of 99 spots · 31.966 lobby landings · 344
yours"), und die Lobby-Spalte je Zeile ändert sich nicht mit dem Schalter.

Spieler-Modi: **Same squad** nimmt nur Matches, in denen alle Genannten im
selben Team waren, **Any of them** jedes Match mit mindestens einem und
zählt deren Landungen kumuliert. An echten Daten: mit `PEX_LuCKoR` und
`original_Hat3` sind das 118 gegen 349 Matches und 236 gegen 468 Landungen.
Der Schalter erscheint erst ab zwei Spielern, weil beide Modi bei einem
dasselbe liefern; der Flugrouten-Filter erst mit mindestens einem, weil er
ohne Referenzspieler stillschweigend ignoriert wird.

Kein festes 1920×1080 mehr — das Tool füllt das Fenster. Unter 68 rem
rutscht die Karte unter die Tabelle und die Seite darf scrollen.

Hat ein Unterbereich keine eigenen Landungen, aber der Oberplatz welche,
steht dort **nicht** „nichts hier", sondern ein Verweis: „Your landings here
are counted under **Bootyard** — 86 drops there", als Knopf, der hinspringt
und den Ort auf der Karte hervorhebt. Auf Erangel betrifft das 21 der 100
Regionen (`Bootyard - Warehouses`, `Bootyard - Shop`, `Pochinki - B` …) —
ohne den Verweis las sich eine Polygon-Grenze wie „hier war ich nie".

**Klick auf einen Landeplatz zentriert ihn auf der Karte** (Zoom mindestens
3×, eine höhere bleibt erhalten) — das war der fehlende Weg zwischen Zahl
und Ort. Hover hebt ihn wie zuvor nur hervor.

Zwei Quellen, ein Zeitraum: die Heatmap kommt aus
`/api/pubg/landing-heatmap` (alle Spieler der Lobby, eine Karte), die
Bewertung aus `/api/pubg/shot-quality` (eigener Account, alle Karten).
Beide bekommen denselben `range`, und dafür hat `landing-heatmap` einen
`range`-Parameter bekommen — ohne Angabe weiterhin der ganze Bestand, damit
bestehende Aufrufe unverändert bleiben. Eine Karte aus allen Matches neben
einer Tabelle aus der Session wäre schlimmer als zwei getrennte Tools. Die
beiden Aufrufe laufen parallel, weil `shot-quality` auf dem vollen Bestand
rund 2,5 s braucht.

Fällt `shot-quality` aus, bleibt die Karte nutzbar und die Zahlen fehlen
still — die Heatmap ist die Hauptsache des Tools.

#### tools/shot-quality.html

Beantwortet „wie gut sitzt jede Kugel, wann sterbe ich, und wo stehe ich damit" —
nicht „wie viele Kills habe ich". Parameter: `?range=session|day|week|all`,
`player=` (Default: eigener Account), `minMatches=` (Kohorten-Schwelle, Default 20).

Neun Sektionen:

*Shot quality* — Trefferquote, **Schaden je 100 Schuss** (bündelt Quote und
Trefferwucht in eine Zahl), **Anteil der Schüsse im Gefecht**, Kopftreffer-Anteil,
Schüsse und Schaden je Match. Jeder Wert mit dem Delta der letzten 20 Matches
gegen die 20 davor.

*Where you rank* — Perzentil je Metrik gegen zwei Referenzgruppen, umschaltbar:

* **Lobby** — jeder Gegner, dem man begegnet ist, aus `match_weapon_stats`
  (fünfstellig viele Accounts, davon rund 800 mit ≥ 5 Matches). Breit, aber nur
  Schuss-Metriken: Fremde stehen nicht in `participants`, also gibt es dort kein
  K/D und keine Überlebenszeit.
* **Squad & regulars** — eigene Accounts und Mates aus `participants`
  (Größenordnung 25 Spieler mit ≥ 20 Matches). Klein, dafür mit vollem Bild
  inklusive K/D, Überlebenszeit, Heals und Boosts.

Perzentil heißt „Anteil der Referenzgruppe, der schlechter ist als du"; bei
*Deaths before 5 min* zählt ein niedriger Wert als besser. Der eigene Account
fällt aus dem Vergleich, sonst schlägt man sich selbst.

**Eigene Werte und Referenz kommen aus demselben Fenster.** Wird ein Zeitraum
gewählt, wandert die Referenz mit — sonst landet ein Session-Ausschlag zu weit
außen, weil Lifetime-Werte fremder Spieler über hunderte Matches gemittelt
sind und darum viel enger streuen als Session-Werte.

Die **Mindest-Matchzahl** muss dafür mitwandern. Mit den Lifetime-Schwellen
bliebe bei einer Session fast niemand übrig; gemessen an Prod-Daten:

| Zeitraum | ≥ 1 Match | ≥ 2 | ≥ 5 |
|---|---|---|---|
| Session (19 Matches) | 1.533 | 73 | 5 |
| 7 Tage (64 Matches) | 4.930 | 438 | 11 |
| alltime (1.132) | 53.467 | 13.435 | 850 |

Bei gewähltem Zeitraum gilt darum **ein** Match, sonst die Lifetime-Schwelle.
Welche galt, steht im Untertitel und als `scoped` bzw. `lobbyMinMatches` in
der Antwort — sonst vergleicht man unbemerkt gegen eine Handvoll Leute.

Die Gruppengrößen zählen den **eigenen Account nicht mit**: `rank_me` lässt
ihn aus dem Vergleich, also darf die Anzeige ihn nicht mitzählen. Bei 850
Spielern fällt das nicht auf, bei drei schon.

*By round phase* — dieselben Schusswerte getrennt nach Überlebenszeit
(early < 5 min, mid 5–15 min, late > 15 min). Eine Trefferquote, die zur späten
Phase hin abfällt, zeigt auf Feuerdisziplin auf Distanz, nicht auf das Zielen.

*Deaths* — wann in der Runde, auf welche Distanz, durch welche **Waffenklasse**
(trennt „ich sterbe an SMGs im Nahkampf" von „ich werde gesnipert") und durch
welche Waffe. Quelle sind `Kill`-Events mit `target_account = ich`.

„Durch wen" ist bewusst keine Kachel: von 1099 Gegnern, die den Nutzer erledigt
haben, kamen 1083 auf genau einen Kill und 16 auf zwei — keiner auf drei. Eine
nach Häufigkeit sortierte Namensliste liest sich wie „das sind deine
Angstgegner", zeigt aber nur, wer alphabetisch vorne steht. Wiederholungstäter ab
`REPEAT_KILLER_MIN` (3) Toden stehen als Fußnote; gibt es keine, sagt die Zeile
genau das.

**Datenlage wird ausgewiesen, nicht verschwiegen.** Unter 20 Matches mit
Telemetrie erscheint eine *Thin data*-Warnung (die Trefferquote ist dann vom
Zufall einzelner Gefechte dominiert), unter 10 Referenzspielern eine
*Small reference group*-Warnung. Tenant 2 hat etwa 640 Matches, aber nur 95 mit
archivierter Telemetrie — die Schusswerte ruhen auf diesen 95.

*Burst discipline* — der **Index des ersten Treffers im Feuerstoß**, je
Waffenklasse. Die Trefferquote sagt, wie viele Schüsse ankommen, aber nicht wann:
zwei Spieler mit derselben Quote können sehr verschieden zielen — einer setzt den
Eröffnungsschuss ins Ziel, der andere zieht drei Schüsse lang nach. Das ist der
messbare Anteil von Crosshair-Placement.

Getrennt nach **Rolle**, weil die Zahl sonst mindestens so viel Spielweise misst
wie Zielverhalten: wer aus dem Hinterhalt eröffnet, hat den Erstschuss-Treffer
leichter als wer auf einen schon schießenden Gegner antwortet. Ein Stoß gilt als
*answered*, wenn in den 10 s davor Feuerschaden eintraf, sonst als *opened*. Die
Lücke zwischen beiden Zeilen sagt mehr als jede einzeln.

Waffenklassen sind **nicht untereinander vergleichbar**: eine Repetierbüchse
trifft mit dem ersten Schuss fast immer, SMG-Dauerfeuer fast nie (gemessen: 98 %
gegen 20 %). Verglichen wird darum nur innerhalb der Klasse, gegen zwei Größen —
den **Pool** (alle Feuerstöße aller anderen zusammengeworfen, robust) und ein
**Perzentil** (nur Spieler mit ≥ 10 eigenen Treffer-Stößen, einordnend). Raten
unter 20 Treffer-Stößen stehen kursiv.

Die Zahlen kommen aus acht Spalten in `match_weapon_stats`, berechnet in
`pubg/burst_analysis.py` aus der **rohen** Telemetrie im Poller — an derselben
Stelle wie die Accuracy und aus demselben Grund: `telemetry_events` enthält nur
Squad-Events (siehe `filter_squad_events`) und damit rund zwei Schützen je Match,
die Rohtelemetrie alle ~90. Rückwirkend trägt `scripts/backfill_bursts.py` sie
aus dem SFTP-Archiv nach:

```
python3 scripts/backfill_bursts.py --tenant 1 [--limit N] [--dry-run] [--redo]
```

Nicht jedes Archiv-File ist roh — ältere wurden aus der DB rekonstruiert und
haben wieder nur Squad-Events. Die erkennt das Skript an der Zahl verschiedener
Schützen und lässt sie aus, statt Zahlen zu schreiben, die aus zwei Spielern
statt neunzig kommen. Standard tastet nur die Feuerstoß-Spalten an; `--rebuild`
schreibt die ganze Zeile neu und wird für Korrekturen außerhalb dieser Spalten
gebraucht. Der Endpoint liefert den Block nur mit `withBursts=1`, weil er die
ganze Lobby liest.

Drei Zahlen stehen in der Sektion nebeneinander, weil sie verschiedene Dinge
messen:

* **Hit nothing** — Anteil der Feuerstöße, die überhaupt nichts trafen. Die
  Signatur wahllosen Feuers, mit dem größten Nenner (alle Stöße).
* **1st shot lands** — Visierlage. Nenner sind nur die Stöße *mit* Treffer:
  ein Stoß ohne jeden Treffer sagt nichts darüber, wo das Visier stand.
* **After 1st hit** — Trefferquote der Schüsse *nach* dem ersten Treffer. Das
  Ziel ist gefunden und im Visier; was hier fehlt, ist Rückstoßkontrolle und
  Nachführen, nicht Zielen.

Unter fünf Treffer-Stößen wird **keine Quote** gebildet, sondern die Rohzahl
gezeigt: „1 von 1" ergäbe 100 % und läse sich als Befund.

*Utility* — Wurfgeräte, getrennt von den Schusswaffen, weil die Kennzahlen
andere sind. Granaten, Molotov, C4 und Panzerfaust richten echten Schaden an
und standen vorher mit Würfen und null Treffern in der Tabelle, weil ihr
Schaden keine Gun-Kategorie trägt.

Der aussagekräftige Wert ist **Schaden je getroffenem Wurf**: er trennt die
Wirkung eines guten Wurfs davon, wie oft einer gelingt, während Schaden je
Wurf beides mischt und damit weder das eine noch das andere zeigt — genau wie
bei den Schusswaffen, wo dafür `avgDamagePerLandedShot` steht. Nenner ist der
getroffene **Wurf**, nicht der getroffene Gegner: eine Granate in eine
Dreiergruppe ist ein guter Wurf, kein dreifacher. Die getroffenen Gegner
stehen als eigene Spalte daneben.

Ob ein Schadensereignis einem Wurfgerät gehört, entscheidet die **Waffenklasse
des Verursachers** (`throwable` oder `melee`), nicht eine Liste von
Kategorienamen. Eine solche Liste veraltet bei jeder neuen Waffe, und genau das
ist passiert: geraten war `Damage_Explosion_StickyGrenade`, die Klebebombe
meldet `Damage_Explosion_StickyBomb` — 927 Würfe lobbyweit standen mit null
Treffern da, bei 0,5 Kills je 100 Würfen. Zwei Kategorien bleiben explizit
(`Damage_Molotov`, `Damage_MeleeThrow`), weil Molotov-Schaden überwiegend über
den Feuer-Controller läuft, der als eigene Waffenzeile geführt wird.

Blauzone, Rotzone, Fahrzeug, Benzinkanister und Gaspumpe bleiben ganz draußen:
das richtet die Umgebung an, nicht ein Spieler — der Kanister explodiert auch,
wenn ihn jemand anders anschießt.

Wurfgeräte tragen `is_thrown` und werden aus **allen** Ziel-Metriken
gefiltert: eine Granate, die drei Gegner erwischt, wäre sonst ein Schuss mit
drei Treffern.

*Cohort bands* — Mittelwerte je K/D-Band, die eigene Zeile nach K/D
einsortiert. Bewusst über den ganzen Bestand statt über den gewählten Zeitraum,
damit die Referenz beim Range-Wechsel nicht springt.

*Deaths* enthält auch die **Karten-Ebene**: Matches, Tode und Todesrate je
Karte. Rohe Todeszahlen sagen nur, wo man viel spielt — Erangel führt die
Liste immer an; erst die Rate pro Match trennt „viel gespielt" von „läuft
dort schlecht". Karten unter 20 Matches sind als `thin` markiert und aus der
Markierung der schlechtesten Rate ausgenommen.

Einzelne **Landeplätze zeigt dieses Tool nicht** — die gehören zum
[Landing Spot Analyzer](#toolslanding-spotshtml--landing-spot-analyzer), wo
die Karte danebensteht. `landing_stats` bleibt im Modul und wird über
`?withLandings=1` geliefert; ohne den Parameter entfällt der Aufruf und
`shot-quality` spart die rund zwei Sekunden.

*Trend* — die letzten 20 / 50 / 100 Matches gegen die gleich langen davor.
**Nicht** an `range` gekoppelt: eine Session hat zu wenige Matches, um eine
Trefferquote zu tragen; 20 Matches sind das Minimum für ein lesbares Signal.

Zur Tenant-Trennung: `telemetry_events` führt **keine** `tenant_id`. Jede Abfrage
dort joint auf `matches` und filtert erst da — ein direkter Zugriff würde Tode aus
fremden Tenants mitziehen. `tests/pubg/test_shot_quality.py` hält das fest.

#### tools/squad-playstyle.html

Zwei Tabellen je Squad-Mate über `?range=session|day|week|all`, dazu
`players=A,B,C` (nur Matches, in denen **alle** Genannten dabei waren),
`minMatches=` und `includeBots=1`.

*Fights* — je Mate, der ein Gefecht eröffnet: Eröffnungen pro Match, **Target down %**
(er trifft zuerst — geht genau dieser Gegner zu Boden?), davon selbst erledigt,
Eröffnungsdistanz, „Any down" (irgendwer aus dem gegnerischen Team fällt),
gewonnen / verloren / wirkungslos, Downs je Eröffnung für das ganze Squad und davon
selbst, eigene Verluste je Eröffnung. Die Oberfläche ist englisch wie die übrigen
Widgets.
Ein Gefecht ist „unser Squad gegen ein gegnerisches Team"; nach 45 s Ruhe beginnt
gegen dasselbe Team ein neues. Ein Down ist **ein umgelegter Spieler**, nicht ein
Event: Knock und der spätere Finisher sind derselbe Vorgang, auch wenn Minuten und
ein Gefechtswechsel dazwischen liegen. Ein `Revive` stellt den Gegner wieder hin —
dann zählt der nächste Knock erneut. Ein Kill ohne vorherigen Knock zählt normal,
denn der letzte Spieler eines Teams stirbt ohne DBNO; das sind an Prod-Daten
gemessen rund 27 % aller Kills. Bots bleiben per Vorgabe draußen, sonst schönen
Bot-Kills jede Quote.

*Playstyle* — **Loot-Tempo**: Items je Minute, aber der Nenner ist die Zeit IN den
Loot-Phasen, nicht die Lebenszeit. Pickups werden gebündelt, eine Pause über 20 s
beginnt eine neue Phase; wer in 20 s dreißig Items nimmt und dann zehn Minuten
läuft, lootet schnell — über die Lebenszeit gerechnet sähe er aus wie ein Trödler.
Einzel-Pickups ohne Nachbarn haben keine messbare Dauer und stehen als *grabbed on
the way* daneben, statt die Rate zu sprengen. Kein pauschaler Zeitaufschlag je
Item: drei Items in einer Sekunde sind gutes Multi-Pickup und müssen dreimal so
schnell herauskommen wie drei in drei Sekunden. Daneben die **Loot-Zeit je Match**
als zweite Achse (schnell UND lang ist der Geier) und das Box-Verhalten getrennt
(**Sekunden je Leiche**, Items je Leiche — im Endgame ist das Festhängen an der Box
ein Todesurteil). Alle Raten aus Summen, nicht als Mittelwert von Match-Raten.
Weiter: Loot in den ersten zehn Minuten, **spätes Sammeln ab Minute 15** als eigene Rate
(wer da noch wühlt, hält das Squad auf), Lebenszeit, Median-Abstand zum
nächsten Mate, Zeitanteil über 100 m weg, Abstand zum Team beim eigenen Knock
(aus den 25 s davor gemessen — mit einem Fenster um den Knock herum misst man den
Mate, der zur Rettung rennt), Anteil der Matches als Erster unten, Standzeit in der
zweiten Lebenshälfte.

Datenquelle ist `telemetry_events`, also rückwirkend für alles in der DB und ohne
Roh-Blob. Zu beachten: Position-Events liegen dort **nur fürs eigene Squad**, und
Schadensereignisse nur mit Squad-Beteiligung — für eine Squad-Auswertung reicht das
genau, für Aussagen über fremde Teams untereinander nicht. Zwei Eingabefelder, die bewusst
Verschiedenes tun: **Matches with** wählt die *Runden* (nur Matches, in denen alle
genannten dabei waren), **Show only** wählt die *Zeilen* — die Matchmenge und damit
alle Nenner bleiben gleich, es wird nur ausgeblendet. Anteile zweier Spieler
summieren sich deshalb nicht auf 100 %: „First to drop" gehört in einem Vierer-Squad
dem, der tatsächlich zuerst umkippt, der Rest verteilt sich auf die anderen Mates
(gemessen über 263 gemeinsame Runden: 37,6 % + 20,2 % für zwei feste Spieler, die
übrigen 42 % auf dritte und vierte Mitspieler). Werte aus weniger als
fünf Matches bzw. Eröffnungen zeigt die Ansicht blass und nimmt sie von den
Spitzenreiter-Markierungen aus.

**Lobby-Stärke** steht im **Session-Report** (Spaltenbreiten dort in `fr`, erste und
letzte Spalte doppelt: mit festen Pixeln sammelte sich der freie Platz vor der
Lobby-Spalte). Fehlt der Wert noch, zeigt die Zelle einen Ring statt eines Strichs —
ein Strich hieße „gibt es nicht", tatsächlich sammelt der Hintergrund-Dienst nur noch
(rund 15 Minuten je frischer Lobby, der Tooltip nennt den Stand). Auf den Report
wartet dabei nichts: die Werte kommen aus der DB, gemessen 0,7 ms je Match: je Match-Zeile der Ø-Alltime-K/D der
Gegner (eigener Squad herausgerechnet) und dahinter der Vorsprung des eigenen Squads
als Differenz, in den Totals der Schnitt über die Session. Dort geht man die Runden
durch — „war die Lobby hart" liest sich neben Platz und Kills, nicht in einem eigenen
Tool. Der Endpoint `/api/pubg/lobby-kd` bleibt für Abfragen über Zeiträume.

Die Zahl ist die **Alltime-K/D, gemessen am Modus des Matches** — in drei Stufen,
jede erst wenn die vorige zu dünn ist: der Modus selbst, dann dieselbe Perspektive
(alle FPP bzw. alle TPP), zuletzt die ganze Karriere. Eine Stufe zählt nur ab
**50 Runden** und wenn sie mindestens **10 % der gespielten Runden** ausmacht; reicht
auch die letzte Stufe nicht, gibt es keinen Wert statt eines erfundenen. Der Dialog
schreibt hinter jeden Wert, worauf er beruht.

Vorher wurde immer sofort über alle Modi summiert. Das erzeugte Zerrbilder in beide
Richtungen: ein Account mit 20 Kills aus **zwei** Solo-Runden stand als „20er K/D" an
der Spitze einer squad-fpp-Lobby (dort hatte derselbe Spieler 0,43 aus 49 Runden), und
im eigenen Solo-Match fiel die Rechnung auf 25 Third-Person-Runden zurück (4,74),
obwohl daneben 10.663 Runden squad-fpp mit 1,50 lagen. Gemessen an 40 Prod-Matches
stammen jetzt 76 % der Rand-Werte direkt aus dem gespielten Modus, 18 % aus derselben
Perspektive, 6 % aus der Gesamtkarriere — bei 96,5 % Abdeckung.

Der Grund für die Rückfall-Stufen bleibt bestehen: wer nur Duo spielt, hätte in
`squad-fpp` keine Zahl, und ein Lifetime-Abruf liefert ohnehin alle Modi mit. Spieler, die die API
wirklich nicht kennt, bekommen einen Negativ-Eintrag; ein Rate-Limit (429) oder
Serverfehler dagegen **nicht** — sonst brennt sich eine Fehlanzeige dauerhaft ein.
Ebenso wenig bekommt einen Negativ-Eintrag, wer irgendwo schon Zahlen hat: auf prod
stand ein Spieler mit frischen `solo-fpp`-Werten 14 Minuten später mit einer leeren
`squad-fpp`-Zeile da und galt dem Sammler danach als erledigt — die API kannte ihn
sehr wohl (21 Kills, 49 Tode, 49 Runden).
`python -m pubg.cli lobby-kd-reset-unknown` räumt solche Altlasten weg.

Der Langläufer `lobby-kd-backfill` läuft als Template-Unit **je Tenant**
(`obs-lobby-backfill@1`, `@2`, …): jeder Tenant hat einen eigenen PUBG-API-Key mit
eigenem Rate-Limit, vier Läufe konkurrieren also nicht miteinander. Ist der eigene
Tenant durch, sammelt der Lauf für die anderen weiter — `player_season_snapshot` ist
global, ein Account gehört niemandem, und ein untätiger Key wäre verschenktes Budget
(`--no-share` schaltet das ab).

Datenbeschaffung (`/api/pubg/lobby-kd`): Season-K/D aller
Spieler einer Lobby, gemittelt je Match, gegen den Schnitt des **eigenen Squads**
gehalten. Der eigene Squad ist dabei aus der Lobby-Seite herausgerechnet — sonst
misst man sich zum Teil gegen sich selbst.
Lifetime-Zahlen gibt die API nur einzeln heraus — 93 Requests je Match bei einem
Budget von 10 pro Minute; Season-Zahlen kommen im Zehnerpack
(`/seasons/{id}/gameMode/{mode}/players?filter[playerIds]=…`), also rund zehn
Requests je Lobby. Der Poller sammelt pro Tick ein Zehnerpack in
`player_season_snapshot` (global, nicht pro Tenant — die Zahlen gehören dem
Spieler); Spieler, die die API im Modus nicht kennt, bekommen einen Negativ-Eintrag,
damit sie nicht endlos erneut angefragt werden. Die Abdeckung steht an jedem Match,
und Matches unter 25 % fallen aus dem Gesamtschnitt. Ebenso Mini-Lobbys unter
20 echten Gegnern: TDM und Heist haben 13 bzw. 3 Spieler statt 96 und wögen im
Phasen-Schnitt sonst genauso schwer wie eine volle Runde. Der Wert ist ein
Schnappschuss von heute, nicht vom Match-Tag — die API hat keine Historie.

**Ranked-Matches** tragen ein Abzeichen hinter dem Map-Namen (`is_ranked` aus
`matchType == "competitive"`). Normal-Matches bleiben unmarkiert — ein „Normal"-Label
an jedem zweiten Match wäre Rauschen. Rückwirkend lässt sich das nicht nachtragen: die
Match-Payloads der API sind nach rund 14 Tagen weg, ältere Matches stehen deshalb alle
auf „nicht ranked".

**Harte Lobbys sind markiert:** Maßstab ist der Schnitt der stärksten Fünf, nicht der
Gesamtschnitt — der liegt fast immer um 1,3 und sagt nichts darüber, ob oben Haie
sassen. Ab 3,0 bekommt die Zahl den Highlight-Effekt, ab 4,0 deutlicher; in der
Match-Zeile wie im Phasen-Kopf.

**Aufschlüsselung per Klick:** Die Lobby-Zahl in der Match-Zeile und die im
Phasen-Header sind Buttons; dahinter öffnet ein Dialog mit Ø, Median, härtestem
Gegner sowie den fünf stärksten und fünf schwächsten Spielern namentlich
(`/api/pubg/lobby-detail?matches=id1,id2`). Der Median steht daneben, weil K/D
bei 0 endet und nach oben offen ist — an Prod-Daten sind das allerdings nur 0,05
bis 0,10 Unterschied zum Ø; die Aussage steckt in Top gegen Low (2,87 gegen 0,32
in einer typischen Lobby). Dieselbe Mechanik hängt an der **Squad-K/D**-Zahl: dort listet der Dialog die
eigenen Leute mit ihrem Karriere-Schnitt (im Phasen-Dialog dazu, wer wie viele
Runden dabei war) — ohne Top/Low, bei vier Leuten wäre das Unsinn. Beim
Phasen-Dialog werden die Match-Werte gemittelt
statt alle Spieler in einen Topf geworfen: sonst wögen volle Lobbys schwerer als
kurze Matches, und „die stärksten Fünf" wären immer dieselben Ausreißer.

#### tools/match-replay.html

Quellen-Kette für die Roh-Telemetrie, in dieser Reihenfolge:

1. **SFTP-Archiv** — das Blob ändert sich nie, der Griff ins Archiv spart jeden
   externen Call. Jeder Tenant kann unter `/app/settings` seinen **eigenen**
   SFTP-Speicher hinterlegen (Host/Port/User/Passwort/Verzeichnis, verschlüsselt
   im Vault, mit „Verbindung testen"-Knopf); ohne eigenen Zugang gilt der
   geteilte aus `.secrets` — und der nur für Admin-Tenants, sonst würden fremde
   Streamer in den Bucket des Betreibers schreiben. Ist ein Archiv hinterlegt,
   lädt der Poller jedes neue Match dorthin.
2. **PUBG-CDN** über `matches.telemetry_url` — kein API-Key nötig, reicht rund
   14 Tage zurück. Fehlt die URL in der DB, wird das Match einmal frisch von
   `/matches/{id}` geholt (nicht rate-limitiert) und die URL daraus genommen.
3. **`telemetry_events` aus der DB** — wenn kein Roh-Blob mehr zu bekommen ist.
   Die flachen Rows werden zu Pseudo-Roh-Events zurückgebaut und durch dieselbe
   `extract_events()`-Pipeline geschickt, damit es nur einen Renderer gibt.

Stufe 3 ist bewusst ein Teil-Replay: `telemetry_events` speichert Position-Events
**nur für das eigene Squad** und `LogGameStatePeriodic` gar nicht. Gegner erscheinen
also an ihren Lande-, Knock- und Kill-Punkten, haben aber keine Bewegungsspur, und
es gibt keine Bluezone. Das Ergebnis sagt das selbst: `replaySource` ist `hidrive`,
`api`, `api-live` oder `db-squad`, und `coverage` nennt die Lücken
(`positions: squad-only|all`, `zones: true|false`, `hits: squad-only|all`,
`flightPath: true|false` — die Flugroute hängt an Position-Events oberhalb
150000 cm, die je Match in der DB liegen oder nicht). Das Tool
zeigt daraufhin einen Hinweis und sperrt den Bluezone-Schalter.

#### tools/weapon-performance.html

Waffen-Kennzahlen über einen **Zeitraum** statt über ein einzelnes Match: `?range=session|day|week|all`.
Zwei Blickrichtungen über `groupBy`:

- `weapon` — „womit treffe ich am besten", eine Zeile je Waffe
- `player` — „wer trifft womit am besten", eine Zeile je Spieler

Dazu Filter `player=` und `weapon=`. Also etwa `range=session&player=Nipplz` für „letzte Session
von Nipplz" oder `range=all&weapon=Kar98k&groupBy=player` für „was macht die Kar98k, über alle
Spieler". Ein Klick auf eine Zeile setzt den passenden Filter und dreht die Sicht um.

Clan-Tags der Lobby holt ein Hintergrund-Worker nach (`player_clans`), aber nur für
Spieler, die es wert sind: eigener Squad oder mindestens fünf gesehene Matches. Die
PUBG-API erlaubt 10 Requests pro Minute — geteilt mit dem Match-Polling —, und von
76.416 einmal gesehenen Lobby-Spielern bringt ein Clan-Tag nichts. Altbestand räumt

```bash
python -m pubg.cli clan-queue-prune [--min-seen 5] [--dry-run]
```

auf; schon aufgelöste Einträge bleiben.

**Was als Treffer zählt:** `Acc %` ist *getroffene Schüsse / abgegebene Schüsse* —
jeder Schuss zählt im Nenner, auch Rumballern in die Landschaft. Ein Schrotschuss
ist dabei ein Schuss, nicht neun Einschläge (Deduplizierung über `attackId`).
Daneben steht in der Match-Analyse `Acc in fight %`: dieselbe Quote, aber nur über
Schüsse, die **während eines laufenden Gefechts** fielen — also im Zeitfenster von
±20 s um ein Schadensereignis, an dem der Spieler **oder sein Squad** beteiligt war
(in beide Richtungen: zurückschießen zählt). `Idle shots %` ist der Rest.

Die Squad-Fenster sind nötig, weil ein Fehlschuss **kein Ereignis erzeugt**: Wer sein
Team auf Distanz unterstützt und dabei nicht trifft, stünde sonst als „ballert ins
Leere" da. An Prod-Daten gemessen war genau das der Grund, warum Kar98k (39,5 %) und
M24 (38,7 %) die höchsten Idle-Quoten hatten, während SMGs unter 10 % lagen — ein
Artefakt der Messung, keine Eigenschaft der Waffe. Beides steht auch in der Zeitraum-Ansicht
(`weapon-performance`): `shots_in_fight` wird beim Telemetrie-Fetch je Waffe
mitgespeichert, sonst müsste man für eine Quote über Wochen jedes Match neu
durchrechnen (gemessen: 1.063 Matches = 18 Minuten).

Warum zeitlich und nicht räumlich: `LogPlayerAttack` enthält **weder Richtung noch
Einschlagpunkt** — nur Schützen-Position, Waffe und `attackId`. Wo eine verfehlte
Kugel landet, steht nirgends in der Telemetrie. Eine Prüfung „war ein Gegner in X m"
misst deshalb nur den Abstand *Schütze↔Gegner* und sagt nichts darüber, ob überhaupt
in seine Richtung gezielt wurde. Der Zeitpunkt ist die einzige belastbare Auskunft.

**Nachschüsse auf liegende Gegner** zählen nicht mit: Die Telemetrie meldet für
Treffer auf einen Spieler im DBNO **0 Schaden**, weil dort kein normales HP-Konto
mehr läuft. Zählte man sie mit, sähe jede Sniper-Statistik aus wie ein Fehlschlag —
gemessen an einem echten Match: M24, drei Treffer, davon zwei Finisher, Ø-Schaden
33 statt 100. Sie stehen deshalb getrennt in Klammern hinter Schüssen und
Einschlägen (`(+2)`), und der zugehörige Schuss fällt auch aus dem
Accuracy-Nenner — sonst zählte der Schuss unten, der Treffer aber nicht oben.
Ein `Revive` stellt den Gegner wieder her, danach zählt er normal.

Datenquelle ist die Tabelle `match_weapon_stats`, gefüllt beim Telemetrie-Fetch. Für die Historie:

```bash
python -m pubg.cli weapon-stats-backfill [--tenant N] [--limit N]
```

Rund 0,9 s je Match (Download aus dem Archiv plus Analyse). Was nicht im HiDrive-Archiv liegt und
älter als die API-Retention ist, lässt sich nicht nachrechnen und wird übersprungen. Wie viele
Matches im gewählten Zeitraum noch fehlen, steht unter der Tabelle.

#### tools/match-analysis.html

Wertet die **Roh-Telemetrie** eines Matches aus — unabhängig davon, ob wir seine Events
je in die DB eingelesen haben. Aufruf mit `?matchId=<uuid>`, optional `&player=<name>`.

Datenquelle in dieser Reihenfolge:

1. **HiDrive-Archiv** (`pubg/hidrive_telemetry.py`) — Telemetrie ist unveränderlich, ein
   archiviertes Match ändert sich nie. Kein externer Call, kein Rate-Limit.
2. **PUBG-API** — nur solange die CDN-Datei existiert. Gemessen am 2026-08-26: Matches ab
   dem 09.08. abrufbar, alles davor `403`. Das sind rund **17 Tage**, nicht 14.
3. Was von der API kommt, wird direkt ins Archiv hochgeladen — sonst ist es nach Ablauf
   der Retention endgültig weg.

Pro Spieler: Schüsse, getroffene Schüsse, Accuracy, komplette Trefferzonen-Verteilung,
Headshot-Rate, Wallbangs, Schaden, Treffer auf Bots vs. Menschen, Waffen und
Distanzverteilung. Dazu eine Kill-Timeline mit Zeit, Ort, Waffe, Distanz und Trefferzone.

**Auffälligkeiten** (`flag_anomalies`) suchen nach dem *Muster*, nicht nach hohen Werten:
Beim Sprayen streut der Rückstoß über den ganzen Körper, Arm-, Bein- und Beckentreffer
sind unvermeidlich. Fehlen sie fast völlig, passt das nicht zu menschlichem Zielen.
Geprüft wird per Binomialtest gegen die Referenz **desselben Matches** — kein fester
Schwellwert, der je nach Map und Spielweise driftet. Weil dabei viele Spieler gleichzeitig
getestet werden, steht die Bonferroni-Schwelle im Ergebnis; ohne sie findet man in jedem
großen Feld einen scheinbaren Ausreißer.

Gegen Manipulation abgesichert: Wer seine Accuracy drücken will, kann ins Leere schießen.
Deshalb wird pro Schuss geprüft, ob überhaupt ein lebender Gegner in 300 m war
(`emptyShotPct`, aus den Positions-Events im 10-Sekunden-Raster). Das Kernsignal — die
Zonenverteilung — ist ohnehin immun, weil es nur Treffer kennt.

> Auffälligkeiten sind statistische Muster, **kein Beweis**. Bei kleinen Stichproben
> können sie täuschen. Ein hoher Einzelwert allein sagt fast nichts — sehr gute Spieler
> haben hohe Accuracy *und* normale Streuung.

#### tools/match-replay.html

Zeigt einen aufgezeichneten PUBG-Match als animierten Replay aller Teams auf der
Karte. Lädt Raw-Telemetrie on-demand von HiDrive (gecached im Server-Memory).

**Features:**
- Spieler-Pins mit Teamnummer + Teamfarbe; Kill/Knock-Marker (×); Bullet-Streaks (200 ms)
- Sidebar: Match-Dropdown + Teamliste — Klick auf ein Team fokussiert es, die anderen werden grau
- Toggles: Kills / Knocks / Streaks / Namen ein-/ausblenden
- Wiedergabe: Play/Pause, Timeline-Scrubber, Speed 0,5×–8×
- Zoom (Scrollwheel), Pan (Drag), Hover-Tooltips auf Pins und Markern

| Parameter | Beschreibung |
|-----------|-------------|
| `match` | PUBG-Match-ID — öffnet direkt das angegebene Match |

**Endpoints:**
- `GET /api/pubg/last-match` — Match-Liste für das Dropdown
- Telemetrie-Blob wird on-demand über HiDrive geladen (`.secrets`: `HiDrive-*`)

#### tools/landing-spots.html

Zeigt pro Karte, wo Spieler landen — kombinierte Heatmap (alle Daten) und
per-Spieler-Scatter-Overlay. Auch als 1920×1080-Vollbild-Tab nutzbar.

**Features:**
- Karten-Selektor im Header wechselt die angezeigte Map
- 4 Spieler-Eingabefelder mit Autocomplete — leer = beliebig; alle ausgefüllten
  Felder müssen im selben Squad gewesen sein (Konstellations-Filter)
- Optionaler Flugrouten-Filter: nur Matches mit ≤ 1,5 km Querdistanz zur Cruise-Route
- POI-Liste rechts mit per-Spieler-Aufschlüsselung (z.B. `Pochinki — LuCKoR 8×, Mate1 3×`)
- Player-Chips schalten Scatter-Punkte pro Spieler ein/aus

| Parameter | Beschreibung |
|-----------|-------------|
| *(keine URL-Parameter — alles über UI steuerbar)* | |

**Endpoints:**
- `GET /api/pubg/landing-heatmap` — Heatmap-Daten gefiltert nach Karte + Spieler-Konstellation
- `GET /api/pubg/player-search` — Autocomplete für Spielernamen

### Streamer.bot-Setup für `!mypubgstats`

```
Trigger: Twitch Chat Command "!mypubgstats"
Action 1: $pubgName = User-Argument oder gespeichertes Mapping
Action 2: OBS Browser-Source URL setzen:
          http://localhost:8080/widgets/pubg/chat-stats-popup.html?player={pubgName}
Action 3: Source einblenden
Action 4: 12 Sekunden warten
Action 5: Source ausblenden
```

### Status-Monitoring

```
GET http://localhost:8080/api/pubg/status
```
Liefert `{polling, lastPollAt, errors, newMatches, lifetimeRefreshed,
telemetryProcessed, achievementsDetected, rateLimitRemaining}`. Der Poller
erkennt PUBG-Session-Milestones serverseitig automatisch — nach jedem neuen
Match bzw. nachgelieferter Telemetrie (`achievementsDetected` = Anzahl neu
erkannter). Brauchbar für ein internes Dashboard
oder zum Debuggen.

### Live-Detection für Szenen-Automation

```
GET http://localhost:8080/api/pubg/active
```

Zwei **unabhängige** Signale, gedacht für sekündliches Streamer.bot-Polling
(z.B. automatischer Szenen-Wechsel):

- **`active`** — läuft PUBG laut Steam? (`gameid == 578080`)
  `true` / `false` / `null` (wenn Steam nicht abfragbar ist). Unabhängig vom
  letzten Match.
- **`matchRecent`** — ist das letzte Match vor weniger als `thresholdMin`
  (Default 30) Minuten **zu Ende** gegangen (Start + Dauer)? Wird **immer**
  aus der DB berechnet, auch wenn PUBG geschlossen ist.

Weitere Felder: `pubgOpen` (Alias für `active`, rückwärtskompatibel),
`lastMatchAt` (Matchstart), `lastMatchEndAt` (Matchende),
`lastMatchAgeMin` (Minuten seit Matchende), `thresholdMin`, `steamChecked`.

| Parameter | Beschreibung |
|-----------|-------------|
| `thresholdMin` | Schwelle für `matchRecent` in Minuten (Default 30) |
| `thresholdSec` | Schwelle in Sekunden (überschreibt `thresholdMin`) |
| `noSteam=1` | Steam-Abfrage überspringen → `active: null` |
| `fakePubgOpen=0\|1` | Steam-Status für Tests/Debug erzwingen |

### Rate-Limit

Default 10 RPM reicht für 1-2 Matches/Min steady-state. Bei häufigen
`!mypubgstats`-Triggern oder vielen Stamm-Mates: Higher-Tier-Key unter
[developer.pubg.com](https://developer.pubg.com) beantragen (bis 60+ RPM).

## Steam-Integration

Live-Now-Playing-Card, Achievement-Popup mit Rare-Highlight, Library-
Ticker (alle / Co-op / Multiplayer) und Achievement-Feed. Optional —
nur aktiv wenn Steam-Key + SteamID64 unter `/app/settings` hinterlegt sind.

### Setup

1. Steam-Key holen: <https://steamcommunity.com/dev/apikey>.
2. SteamID64 ermitteln: <https://steamid.io/>.
3. Beides unter **`/app/settings` → Steam** eintragen (Feld „Steam Web API
   key"). Geprüft wird wie beim PUBG-Key: 32 Zeichen Hex + Live-Aufruf;
   ein PUBG-Key im Steam-Feld oder ein von Steam abgelehnter Key wird
   abgewiesen, nichts wird gespeichert.
4. Der Poller holt sich die neuen Credentials beim nächsten Durchlauf.

### Polling-Layer

| Layer | Intervall | Zweck |
|---|---|---|
| 1 | 10 s | `GetPlayerSummaries` — was läuft grad |
| 1 | 1×/h | `GetOwnedGames` — Library + Playtime |
| 2 | 5 s | `GetPlayerAchievements` (nur wenn Spiel läuft) — neue Unlocks erkennen |
| 2 | 1×/d | `GetGlobalAchievementPercentagesForApp` — Rare-Threshold |
| 3 | 12 s | Storefront `appdetails` (1 App/Tick) — Co-op/Multiplayer-Flag + Header-Image |

Bilder werden lokal in `data/steam-cache/images/` gecached — bleibt
auch nach Storefront-Delisting verfügbar (z.B. UT2004).

### Browser-Sources

Alle URLs unter `http://localhost:9000/widgets/steam/<datei>.html`.

| Datei | Zweck | URL-Parameter |
|---|---|---|
| `now-playing.html` | Bottom-Left-Card mit Avatar + Spiel + Live-Counter | `pollMs`, `livePlayers=0\|1`, `playersPollMs` |
| `popup.html` | Combined slide-in (Now-Playing + Achievement) mit Rare-Glow | `nowPollMs`, `achPollMs`, `durationMs`, `gapMs`, `rarePct` |
| `achievement-popup.html` | Pop-up nur für Achievements, separat von Now-Playing | `duration`, `gap`, `pollMs`, `rarePct` |
| `achievement-feed.html` | Rotierender Feed der letzten N Unlocks; ohne Unlocks (z. B. keiner in den letzten `sinceDays` Tagen) komplett unsichtbar, auch die Überschrift | `limit`, `sinceDays`, `rotateMs`, `refreshMs`, `rarePct`, `header` |
| `games-ticker.html` | Library/Co-op/Multiplayer-Rotator inkl. "Wanna play?"-Modus | `kind=all\|coop\|multiplayer`, `sort=playtime\|recent\|random\|name`, `playedSinceDays`, `rotateMs`, `cyclePauseMs`, `minPlaytime`, `limit`, `headerTitle` |

Demo + Größenempfehlungen: `http://localhost:9000/widgets/steam/index.html`

**Achievement Browser** (`/app/tools/achievement-browser`, Steam + PUBG gemeinsam):
Schalter **Show** mit `All`, `Latest drop` (nur was mit dem letzten Match bzw.
dem letzten Steam-Freischalt-Schub kam; bleibt stehen, bis etwas Neueres
kommt), `This session`, `Last 7 days`, `Latest 50`. **Dim older** nimmt in den
anderen Ansichten alles außer dem neuesten Schub zurück und markiert diesen mit
„Just in". Steam-Freischaltungen gelten als ein Schub, solange zwischen ihnen
höchstens 10 Minuten liegen. Die Wahl merkt sich der Browser; per URL
vorbelegbar mit `?show=all|drop|session|7d|latest`.

### API-Endpoints

| Route | Liefert |
|---|---|
| `/api/steam/now-playing` | Aktive Session inkl. Achievement-Progress |
| `/api/steam/current-players` | Live-Spielerzahl für aktuelle App |
| `/api/steam/recent-unlocks` | Noch nicht angezeigte Unlocks (`?markDisplayed=1` markiert) |
| `/api/steam/achievement-feed` | Letzte N Unlocks (auch alte, für Feed-Ticker) |
| `/api/steam/owned-games` | Library, gefiltert + sortiert |
| `/api/steam/recently-played` | Letzte ~10 Spiele |
| `/api/steam/status` | Poller-Health |

### Rare-Unlock-Effekt

Pro Achievement wird der globale Unlock-Prozentsatz (1×/Tag) gepullt.
Unlocks ≤ `rarePct%` (Default 5 %) bekommen im Popup einen pulsenden
Gold-Glow + geänderten Ribbon-Text ("Rare Achievement Unlocked"). Im
Feed wird ein **Rare**-Badge angezeigt.

---

## Deployment (Prod-Server)

**Schutz gegen Speicher-Hänger und Scanner** (seit 2026-11-25, nur auf dem Server, nicht im Repo):
- **Speichergrenzen** als systemd-Drop-ins `/etc/systemd/system/<dienst>.d/memory.conf`:
  - Grafana und Prometheus: je 1 GB.
  - `obs-api`, `obs-overlays`: je 1 GB.
  - Lobby- und Ranked-Nachlader: je 512 MB.
  - Exporter: je 200 MB.
- **Notbremse `systemd-oomd`:** Bleibt der Speicherdruck 20 s über 60 % oder ist der Auslagerungsspeicher zu 80 % voll, wird der schuldige Dienst beendet, statt dass der ganze Server hängt.
- **`atop`** zeichnet jede Minute pro Prozess auf (`/var/log/atop/`). Damit lässt sich nach einem Vorfall sehen, wer den Speicher belegt hat: `atop -r /var/log/atop/atop_<datum> -b <hh:mm>`.
- **nginx:** Die Grafana-Adresse ist auf 10 Anfragen/s je IP gebremst (Stoßreserve 60).
- **fail2ban:** Die Sperre `nginx-secretscan` blockt eine IP für 7 Tage, wenn sie dreimal in 10 Minuten nach `.env`, `wp-config`, `.git` oder AWS-Schlüsseln fragt. Prüfen mit `fail2ban-client status nginx-secretscan`.


Der Dienst läuft auf `stats-overlay.info` und wird als zwei getrennte systemd-Services
betrieben. Beide laufen unter dem Service-User `obskit`, lesen ihre Credentials aus
`/etc/obs-stream-kit.env` und liegen unter `/opt/obs-stream-kit`.

### Service 1 — stats-overlay.info (API + Dashboard + Widgets/Tools)

| | |
|-|-|
| **Einstiegspunkt** | `serve.py` |
| **Port** | `:9000` |
| **systemd-Unit** | `obs-stream-kit.service` |
| **Domain** | `stats-overlay.info` |

Stellt die PUBG-/Steam-API-Endpoints, das Haupt-Dashboard, alle Widgets und die
Browser-Tools bereit. **Login läuft ausschließlich über diese Domain.** Das
Session-Cookie gilt cross-subdomain, da in `/etc/obs-stream-kit.env` gesetzt ist:

```
OBS_KIT_COOKIE_DOMAIN=.stats-overlay.info
```

### Service 2 — overlays.stats-overlay.info (Overlay-Service)

| | |
|-|-|
| **Einstiegspunkt** | `serve_overlays.py` |
| **Port** | `:9001` |
| **systemd-Unit** | `obs-overlays.service` |
| **Domain** | `overlays.stats-overlay.info` |

Liefert die Produktions-Overlays (`starting-soon`, `brb-pause`, `stream-ending`,
`just-chatting`, `gameplay`) aus dem Verzeichnis `overlays/`. Die Dateien werden
token-scoped unter dem Pfad `overlays.stats-overlay.info/s/<token>/overlays/<datei>`
ausgeliefert; der Twitch-Channel des Tenants und die Twitch-Client-ID werden
server-seitig in jede Seite injiziert — kein Credential landet im Browser.

Der BRB-Clip-Player ruft server-seitig den Endpoint
`/s/<token>/api/twitch/clips` ab (kein Client-Secret im Browser-Quelltext).
Der Endpoint liefert zu jedem Clip eine direkte, signierte MP4-URL (`mp4`) mit;
die Overlays spielen den Clip damit in einem eigenen `<video>`-Element statt im
`clips.twitch.tv`-iframe. Grund: Kanäle mit **Content Classification Labels**
bekommen im iframe ein „Start Watching"-Interstitial vorgeschaltet, das auf
einen Klick wartet — im Overlay klickt niemand, der Clip bliebe stehen.
Mit `?slugs=A,B,C` liefert derselbe Endpoint gezielt einzelne Clips (nutzt der
`clips`-Parameter der Overlays).

Weil das Session-Cookie cross-subdomain gilt, ist kein separater Login auf der
Overlay-Domain nötig.

### DNS + TLS

1. A/AAAA-Record `overlays.stats-overlay.info` → IP des Servers anlegen.
2. TLS-Zertifikat um die neue Subdomain erweitern:
   ```bash
   certbot --expand -d stats-overlay.info -d overlays.stats-overlay.info
   ```
3. nginx-Proxy-Block aktivieren (Vorlage: `docs/overlays-nginx.conf.example`).

### systemd-Units aktivieren

```bash
# Service 2 (Overlay)
cp docs/overlays-systemd.service.example /etc/systemd/system/obs-overlays.service
systemctl daemon-reload
systemctl enable --now obs-overlays.service
systemctl status obs-overlays.service --no-pager -l

# Service 1 (Hauptservice, falls noch nicht aktiv)
# Vorlage: docs/pubg-systemd.service.example
```

Vorlagen-Dateien:
- `docs/overlays-systemd.service.example` — systemd-Unit für Service 2
- `docs/overlays-nginx.conf.example` — nginx Server-Block für `overlays.stats-overlay.info`
