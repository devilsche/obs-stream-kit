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

### Starting Soon

Animierter Titel mit Glow-Effekt. Fadet ein, hält, fadet aus — loopt automatisch.

| Parameter | Default | Beschreibung |
|-----------|---------|--------------|
| `hold` | `20` | Sekunden, die der Text sichtbar bleibt |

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
| `alerts/follow.html` | Center-Stage (Gold) | 1920×1080 | `?username=X&message=Y` |
| `alerts/sub.html` | Center-Stage (Purple) | 1920×1080 | `?username=X&message=Y` |
| `alerts/resub.html` | Center-Stage (Purple) | 1920×1080 | `?username=X&months=N&message=Y` |
| `alerts/bits.html` | Center-Stage (Gold) | 1920×1080 | `?username=X&amount=N&message=Y` |
| `alerts/giftsub.html` | Fullscreen-Flash (Purple, skaliert nach Menge) | 1920×1080 | `?username=X&amount=N&tier=1\|2\|3\|prime&total=N` |
| `alerts/raid.html` | Fullscreen-Flash (Gold) | 1920×1080 | `?username=X&viewers=N` |

> **GiftSub-Skalierung:** je nach `amount` wird der Alert unterschiedlich gross:
> - **1–4 Gifts** → Standard-Alert (weisser Text, 25 Partikel)
> - **5–14 Gifts** → groesserer Text ("Multi Gift!"), 45 Partikel
> - **15+ Gifts** → **SUB BOMB!** — XL-Text, Gold-Akzent, 70 Partikel, breiter Divider
>
> **`total`**: optionaler Parameter für kumulative Gesamt-Gifts des Users. Wenn gesetzt (> 0), wird unten „Insgesamt X Subs verschenkt" angezeigt. In Streamer.bot ggf. als `%totalSubsGifted%` oder ähnliche Variable verfügbar.

> **Ton je Alert (Dashboard):** Unter Stream → Alert-Karte → **Sound** lassen sich bis zu **3 MP3** je Alert hochladen (höchstens 20 s und 2 MB, die Länge prüft der Server selbst, `overlay_app/alert_sounds.py`). Der Alert spielt beim Erscheinen zufällig einen davon, nie zweimal hintereinander denselben, und blendet ihn zum Ende (`duration`) aus (`js/alert-sound.js`). Lautstärke je Alert im Dashboard, `?volume=` in der URL wirkt als Faktor, `?sound=0` schaltet stumm. Ablage: `data/alert-sounds/<tenant>/<alert>/<id>.mp3`, Verzeichnis in `settings['alert_sounds']`, Auslieferung nur über die Token-URL (`/s/<token>/alert-sounds/<alert>/<id>.mp3`). In OBS **Audio über OBS steuern** aktivieren. Streamer.bot braucht dann kein „Play Sound“ mehr. **Eingebauter Ton:** Der Follow-Alert hat einen Standard-Ton im Projekt (`assets/alert-sounds/follow.mp3`, „followalit“), der spielt, solange kein eigener hochgeladen ist; Lautstärke „Off“ schaltet ihn ab.

### Alerts im Wartemodus (empfohlen)

**Eine** Quelle für alle Alerts: `alerts/live.html` (1920×1080), in OBS **dauerhaft sichtbar**, im Leerlauf durchsichtig. Streamer.bot setzt keine URLs mehr und blendet nichts ein oder aus, es schickt nur das Ereignis per **Fetch URL**:

`/s/<token>/api/fx/alert?cmd=follow&username=%user%` (`cmd`: `follow`, `sub`, `resub`, `giftsub`, `bits`, `raid`, `donation`, `welcome`; Parameter wie bei den einzelnen Alert-Seiten: `username`, `name`, `message`, `tier`, `amount`, `months`, `total`, `viewers`; Freitext wird bereinigt, `fx/commands.py`).

- **Warteschlange:** Mehrere Ereignisse laufen nacheinander (höchstens 25, bei einer Flut fällt das älteste raus), keins überschreibt das vorige.
- **Dauer und Ton je Alert im Dashboard** (Stream → Alert → *Sound & timing*): Die Dauer zählt ab dem Erscheinen des Alerts. Eine Regel für längere Töne: Häkchen „keep the alert on screen until the sound ends“ verlängert den Alert auf die Tonlänge, ohne Häkchen blendet der Ton mit dem Alert aus (Standard: verlängern). Ton und Animation starten immer gemeinsam. Gilt im Wartemodus, in der einzelnen Alert-Quelle und in der Dashboard-Vorschau gleich (`js/alert-sound.js` läuft als erstes Skript im `<body>` und setzt `?duration=`, bevor die Seite ihren Ausblende-Zeitpunkt liest). Der Host wählt den Ton aus und kennt dessen Länge (`overlay_app/alert_sounds.py`, `window.__ALERT_CFG__`), zeigt den Alert (`alerts/<typ>.html`) in einem Rahmen und hält ihn offen, bis der Ton zu Ende ist. OBS schließt nichts mehr, also wird nichts abgeschnitten.
- Dashboard-Änderungen erreicht eine laufende Quelle innerhalb von 20 s (`/s/<token>/alert-config.json`), ohne Neuladen.
- **Dashboard:** Unter Stream gibt es nur noch die Karte „All alerts (live)“ (die eine OBS-Quelle). Darin Reiter je Alert (Follow, Sub, Resub, Gift Sub, Bits, Raid, Donation, Welcome) mit Ton & Dauer, schaltbaren Teilen, Vorschau und „Send test to OBS“ (schickt ein Beispiel-Ereignis an die laufende Quelle). Die einzelnen Alert-Seiten bleiben als Bausteine, die der Wartemodus anzeigt, und für alte OBS-Setups erreichbar.
- **Memes blockieren keine Alerts:** In Streamer.bot laufen Alerts in der Warteschlange „Automatics“, Memes in „Effects“; in OBS sind Memes eigene Quellen.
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
| Car Race (Endpoints) | Chat-Autorennen, Overlay folgt: `!race` meldet an (3–10 Fahrer, ab dem 3. Countdown 60 s, beim 10. sofort; danach schließt die Startaufstellung und die Phase `intro` (8 s + 2,2 s je Fahrer, `!race` bekommt „grid closed, race starting“) stellt die Fahrer vor, dann startet das Rennen (2 Runden, ≈ 2:20 auf den langen Strecken, Kart ≈ 1:15; Zielfrist 25 s nach dem Sieger, Rennen spätestens nach 200 s, Ergebnis bis 260 s nach dem Start); Streamer.bot → `GET /s/<token>/api/fx/car-race?cmd=join&id=%userId%&user=%user%&color=%color%`, Antwort enthält `say`). Weitere `cmd`: `mycar&id=%userId%&user=%user%` (`!drive`: „@Name you're driving the <Auto> (grid n/m)“ bzw. Hinweis, wenn nicht im Rennen), `board&scope=month\|all`, `cancel`, `start`, `remove&id=`, `void` (letztes Rennen ungültig), `join&test=1` (Testfahrer). `GET …/car-race/state` für das Overlay, `POST …/car-race/result` mit `{race_id, places}` (Startreihenfolge, Platz oder `null` = DNF). Punkte: geschlagene Fahrer + 1 Siegbonus, DNF = 0; Rangliste je Monat und ewig. Testfahrer (`join&test=1`) bekommen nie Zeilen oder Punkte und erscheinen in keiner Rangliste; mit mindestens 2 echten Fahrern zählt das Rennen trotzdem, die echten Zielplätze werden ohne Testfahrer neu vergeben (Feldgröße = echte Fahrer, DNF bleibt DNF), mit weniger als 2 echten Fahrern wird nichts gespeichert. Pause 2 min nach dem Rennen. Autos mit „Needs rework“ fahren nicht mit. **Garage (Race Coins):** je gewertetem Rennen bekommt jeder echte Fahrer 10 Coins, dazu Platz 1/2/3 +30/+20/+10 und Ziel +5 (DNF nur die Teilnahme); Subs ×1,25/×1,5/×2 (Tier 1000/2000/3000, mit der Anmeldung über `sub=%isSubscribed%&tier=%subscriptionTier%` übergeben und nur für dieses Rennen gespeichert; unaufgelöste `%…%` = kein Sub). Die Gutschrift läuft in derselben Transaktion wie die Ergebniszeilen (doppelte Meldungen schreiben nichts, Testfahrer und Rennen mit weniger als 2 echten Fahrern nie), `void` bucht die Coins wieder ab (nicht unter 0). Tabellen je Tenant `fx_race_wallet` (Stand) und `fx_race_garage` (gekaufte Autos), Spalte `coins` in `fx_race_result`. Preise nach Klasse (`fx/race_shop.py`, Zuordnung je Katalog-Schlüssel aus der Wertetabelle von `js/car-race-stats.js`, sonst nach Namen): Kleinwagen/Oldies 150, Limousinen 400, Sportwagen 900, Supersportwagen 2.000, Rennwagen 3.500, W14 6.000, Spaß-Fahrzeuge 250. Befehle (Antwort `say` englisch mit `@Name`): `join&…&car=%rawInput%` (`!race <auto>`: nur gekaufte Autos, unscharfe Namenssuche wie `!outfit`; nicht besessen → Absage mit Preis, ohne Angabe Zufallsauto; schon in der Lobby → Auto wird getauscht), `join&…&pick=%rawInput%&reward=1` (Kanalpunkt-Belohnung „Choose your car for the next race“: genau dieses Auto einmalig, auch ohne Besitz; Antwort `refund: true`, wenn es nicht geklappt hat – Streamer.bot erstattet dann die Punkte), `coins&id=%userId%&user=%user%` (`!coins`), `garage&id=…&user=…` (`!garage`), `buy&id=…&user=…&q=%rawInput%` (`!buy <auto>`, atomar: kein Minus, kein Doppelkauf; offene Car-Drive-Seiten `/drive/<code>` des Käufers bekommen das Auto sofort in die Auswahl – WS-Nachricht `garage`, in der Lobby mit Hinweis „leave the grid and join again“), `reroll&id=…&user=…` (`!reroll`, nur Subs, einmal pro Rennen in Lobby/Countdown, anderes Zufallsauto derselben Klasse), `nitro&id=%userId%&user=%user%` (`!nitro`, 50 Coins, einmal pro Rennen, nur laufendes Rennen für echte Fahrer; atomar abgezogen) und `bump&id=%userId%&user=%user%` (`!bump`, 100 Coins, einmal pro Rennen, ohne Ziel – der Fahrer ist 8 s „scharf“ und rempelt das nächste Auto direkt voraus oder daneben an, sobald er nah genug ist, sonst verpufft es; `q` wird ignoriert; Ereignisse landen mit `t = Sekunden seit Start + 1,5` im `state` als `race_events: [{t, type, id, target?}]`), `paint&id=…&user=…&q=%rawInput%&sub=…&tier=…` (`!paint gold|purple|carbon|off`, nur Subs; gilt ab sofort in der Lobby und für die nächsten Rennen, nur im Speicher), `givecoins&id=%targetUserId%&user=%targetUser%&n=<Zahl>` (Streamer, ±100.000, nicht unter 0), `givecar&id=%targetUserId%&user=%targetUser%&q=<auto>` (`!givecar <name> <auto>`, Streamer/Mods: Auto ohne Coins in die Garage schenken, unscharfe Namenssuche wie `!buy`; schon besessen → „already owns“; offene Car-Drive-Seiten des Beschenkten bekommen es sofort wie nach `!buy`). `state` liefert je Fahrer zusätzlich `sub` (0/1000/2000/3000) und `sub_paint` (`null`/`gold`/`purple`/`carbon`); `paint` bleibt der Farbset-Index. Strecke + Fahrsimulation: `js/car-race-sim.js` (deterministisch aus Seed, Strecke = `CarRaceSim.TRACKS[track % TRACKS.length]` – fünf kuratierte Kurse – lange Strecken mit 1,1–1,3 km je Runde: Speedway (1209 m, 310-m-Gerade, Schikane, Senke, 17 Kurven), Twister (1084 m, 20 Kurven, Esses), Hairpin (1148 m, drei Kehren/Serpentinen, Schikane), Coast (1333 m, weite Bögen, Kap-Kehre, Schikane); Kart kurz (450 m), 8 m schmal, Kehren ab R 8 m, wo Fahrzeuggröße zählt (`CarRaceSim.agility`: Radstand, Breite, Wendekreis aus Länge + Einschlag `steer` und Drift kosten bzw. bringen Kurventempo in Kurven unter R 17 m – lange/breite Supersportwagen verlieren, wendige Kleine wie Krabby Patty 55° gewinnen) – mit Links- und Rechtskurven und Auslaufzonen (Gras/Kies bis 12 m, dahinter Leitplanke); Werte je Auto als echte Fahrzeugwerte aus `js/car-race-stats.js` – km/h, 0–100 km/h, PS, kg, Kurven-g, Brems-g, dazu die echte Länge (`CarRaceStats.LEN`, Herstellerangaben; vorher hatten fast alle 4,5 m) –, das Modell wird auf die Karosserie-Länge skaliert (Punkte unter 55 % der Höhe, ein überstehender Heckflügel zählt nicht mit; `ToyCars.dims(key).B`), die `CarRaceSim.stats()` mit dem Realismus-Faktor `CarRaceSim.REAL` (Standard 0,5; 0 = alle gleich, 1 = volle Verhältnisse) um ein Bezugsauto staucht: Kurvenhaftung und Bremsen wirken stark, vmax wenig; ein Bus ist ~10 % langsamer als ein Lamborghini, ein Golf Mk1 ~4 % hinter Supersportwagen – kleine Außenseiter-Chance; `CarRaceSim.lapTime()` = berechnete Rundenpace). Im Rennen: Windschatten, Überholen, Kontakte (das schwerere Auto schubst das leichtere zur Seite, ein Bus räumt Kleinwagen ab), Abflüge ins Kiesbett mit Rückkehr (selten Leitplanke = DNF), Ölflecken (in ~60 % der Rennen einer vor/in einer Kurve, dazu ggf. nach Unfällen, höchstens 3); fürs Overlay `cars[i].draft`/`off`, `sim.events` (overtake, spin, crash, off, oil, push, dnf) und `sim.hazards`. Prüfung `node scripts/check_car_race_sim.js` (Strecken-Eigenschaften: lange Strecken 1000–1400 m, Kart 380–500 m/8 m breit/Kehre ≤ 10 m, Siegerzeit Durchschnittsfeld 2 Runden 120–155 s bzw. Kart 60–90 s; Determinismus, Ereignisse, Bilanz über 1000 Rennen à 2 Runden mit Katalogautos aus der Tabelle: Rundenpace Bus 8–16 % hinter Countach/Diablo, Golf GTI Mk1 3–6 % hinter und W14 ≥ 8 % vor den Supersportwagen; Bus gegen 9 Zufallsautos ≥ 0,2 %, stärkstes Auto (schnellste Rundenpace) 25–60 %, W14 gegen 9 Straßensportwagen 45–85 %, Golf GTI Mk1 gegen 9 Supersportwagen ≥ 0,2 %, Kart: Vorsprung großer Supersportwagen vor wendigen Kleinen schrumpft ≥ 2 Prozentpunkte und die Kleinen landen im Rennen ≥ 0,4 Plätze weiter vorn, Crashs ≤ 1,2 je Rennen, Abflüge, Öl, Kontakt-Asymmetrie; `--tracks` nur Strecken, `--seed N` andere Stichprobe; dauert ~4,5 min) | Rennen ≤ 200 s |
| `effects/questionmarks.html` | **Fragezeichen** (`!wtf`): Fragezeichen steigen von unten auf und werden dichter, zum Schluss zieht ein großes durch die Mitte; dazu die Akte-X-Musik (`assets/stingers/xfiles.mp3`, blendet am Ende aus). Schrift und Farben aus dem Theme, Wechsel ohne Neuladen. URL: `duration` (Standard 9 s), `count` (Dichte 0.3–2), `sound=0`, `volume`. Ersetzt das alte Greenscreen-Video. | ~9.6s |
| `effects/burst.html` | **Burst**: Explosionen in WebGL (`js/burst.js`), durchsichtig, beliebig viele gleichzeitig, an jeder Stelle. Arten: `explosion` (Unity-Labs-Flipbook mit Rauch), `fireball`, `comic` (KABOOM), `pixel`. Jede Explosion hat Lichtblitz, Druckwelle, Funken mit Schwerkraft (prallen unten ab, Rand weich ausgeblendet), Glut, Rauch und einen im Browser erzeugten Knall. Die Funkenfarbe kommt aus dem Theme. Streamer.bot: `/s/<token>/api/fx/burst?cmd=fire&kind=…&at=center\|random\|topleft…\|x,y&size=0.2–3&count=1–12&name=…`. Mit `name` fliegt der Name mit der Druckwelle mit. URL: `kind`, `size`, `sound`, `volume`, `flash`, `ring`, `sparks`, `smoke`, `demo=1`. Ersetzt das alte Explosions-Video. | – |
| `effects/swirl.html` | **Swirl**: Hintergrund-Wirbel in WebGL (`js/swirl.js`) für Alerts, liegt in OBS **unter** der Alert-Quelle. Ein Komet fliegt eine Spirale um die Bildmitte und zieht ein Lichtband, von seiner Bahn lösen sich Partikel, die wie Rauch verwirbeln (Curl-Noise). Wenn die Alert-Box aufpoppt, blitzt dahinter ein Lens Flare auf (waagerechter Lichtstreif, Kern, Schein, Reflexe; `flare=0` schaltet ihn ab, ersetzt die alten Lens-Flare-Videos). Die Mitte bleibt frei, damit der Alert-Text lesbar bleibt; Farben aus dem Theme (`--theme-accent`, `--theme-primary`), Rand weich ausgeblendet. Streamer.bot, zeitgleich mit dem Alert: `/s/<token>/api/fx/swirl?cmd=play&preset=follow&duration=6`. Mehrere Aufrufe laufen nacheinander ab (höchstens 4 in der Warteschlange). URL: `preset` (vorerst `follow`, weitere Alerts folgen), `duration` (2–15 s), `density` (0.2–2), `flare` (1/0), `sound` (Standard aus, `1` = leises Rauschen), `volume`, `demo=1`. Ersetzt das alte Video `particle-swirl.html`; in OBS liegt die Quelle „Browser - Effects - Swirl“ ganz unten in `[G] Alerts`. | 2–15s |
| `effects/car-race.html` | Car Race Overlay (`js/car-race.js`, Strecke + Simulation `js/car-race-sim.js`, Werte `js/car-race-stats.js`, Modelle über `js/toy-cars.js`): Chat-Autorennen mit echten 3D-Autos auf einer spielzeughaft kompakten Strecke (fünf Kurse Speedway/Twister/Hairpin/Coast/Kart; Fahrbahn und Rand aus `js/car-track-surface.js`: Asphalt mit Körnung, Normalen und Rauheit (UV nach Bogenlänge, keine Naht/Dehnung), dunklere Ideallinie, Gummispuren in Bremszonen und Kurvenausgängen, Flicken, Vergussnähte, weiße Randlinien, Schachbrett und gemalte Startplätze; erhabene Curbs mit Sägezahn-Rippen in Kurven (Farben je Thema: rot/weiß, Küste blau/weiß, Kart blau/gelb), Wurst-Curbs an Schikanen (Wald/Alpen/Küste); Auslauf mit Mähstreifen und Saum, Kiesbett (3D-Körnung, Wellen, Kieselsteine) an Kurven-Außenseiten, auf der Küste Sand, auf dem Kart Asphalt, weich ineinander übergehend; Begrenzung am Rand des Auslaufs: doppelte W-Leitplanke auf Pfosten, Reifenstapel mit Gurt an Kurven-Außenseiten mit Kies, Stadion Betonmauer mit Werbeflächen (frei erfundene Sponsoren, 3-m-Felder, derselbe Sponsor mehrere Felder lang) und Fangzaun, Kart Reifenstapel mit Gurt; Streckenposten, Countdown-Tafeln (Streifen statt Zahlen, 50/25 m vor Kurven mit langer Anfahrt), Startampel am Start/Ziel-Portal, Boxengassen-Markierung am Speedway; Kulisse `js/car-track-scene.js` mit einem Thema je Strecke aus `js/car-track-themes.js` – eigener Himmel (Kuppel mit Verlauf), Licht, Nebel, Bodenfarbe und Deko: Speedway = Stadion (Tribünen mit Zuschauern, Flutlichtmasten, Werbebanden mit wechselnden Fantasie-Sponsoren, wehende Fahnen, Boxengebäude, Oberrang ringsum; flach, heller Tag), Twister = Wald (Nadelbäume, Felsen, Holzzaun, Bach mit Holzbrücke, bewaldete Hügelketten im Hintergrund; sanfte Hügel), Hairpin = Alpen (Bergketten in drei Tiefen-Schichten aus Grat-Rauschen mit Fels nach Neigung, Schnee nach Höhe und Wald an den unteren Hängen, im Dunst, Felswände, Schneereste, Almhütten; Kehren am Hang, deutliches Auf und Ab, kühles Licht), Coast = Küste (Meer als eigener Wasser-Shader ohne zweiten Render-Durchgang: zwei gegenläufige Wellen-Normalen `assets/textures/water/waternormals.jpg` (three.js-Beispieltextur, MIT), Spiegelung des Foto-Himmels nach Fresnel, Sonnenglitzern, Farbe nach Wassertiefe von türkis bis tiefblau, Schaum an der Küste; Strand näher an der Strecke, trockenes Küstengras mit Sandflecken, bunte Strandhütten, Liegen, Rettungstürme, Strandbar, Ruderboote, Holzsteg mit Trawler/Fischkutter/Yacht, Segelboote draußen, Felsbrocken an der Wasserlinie, Holztribünen mit Publikum an der Start/Ziel-Geraden; Modelle von Sketchfab: Lifeguard Tower (Sololopenko), Trawler (JasperTobias), Fishing Ship (Dominik Biały), Yacht (Sergei), Wooden Boat (donnichols), Sharky's Beach Bar (Vin L), Simple Wooden Pier (Jungle Jim), alle CC BY; Strand mit Sonnenschirmen, Palmen, Leuchtturm auf der Klippe mit drehendem Lichtkegel, Hügel im Hinterland, Inseln mit Strand, Fels und Gipfel am Horizont; leichtes Auf und Ab, warme Abendstimmung), Zuschauer (Stadion-Tribünen, Holztribünen an der Küste, Galerie in der Kart-Halle) sind Bild-Figuren: `assets/textures/crowd/people.png` (32 Figuren à 128×256 px, einmal von vorn gerendert aus „Low Detail Animated Crowd“ von Shahriar Shahrabi, CC BY), ein InstancedMesh für alle Tribünen, jede Figur dreht sich um die Hochachse zur Kamera (Shader in `js/car-track-scene.js` buildCrowd), Figur und Größe je Platz zufällig; Tribünen geben ihre Plätze als `people` an `ctx.kind`, steht dort ein Kulissen-Modell, fallen die Figuren weg; Werbetafeln (Banden, Hallen-/Brückenbanner, Großbildschirm) zeigen kommende öffentliche Events von Entry (myentry.info) statt Fantasie-Sponsoren: `fx/track_ads.py` sammelt über `app.myentry.info/api/v1/events/public` (ohne Anmeldung, je Aufruf 20 zufällige) einen Vorrat (10 min), `GET …/api/fx/track-ads.json` gibt jedem Laden eine eigene Zufallsauswahl von 12, Titelbilder über `…/api/fx/track-ads/<id>.webp` (Zwischenspeicher `data/track-ads/`, höchstens 400); `Art.setAds` zeichnet sie als Plakat (Bild, „UPCOMING ON ENTRY“, Name, Datum · Ort, myentry.info) in die Atlas-Kacheln, ohne Events bleiben die Sponsoren; Kart = Halle mit Zuschauer-Galerie (Stahlbühne auf 3,2 m, Publikum in 2 Reihen), Spielautomaten und Picknick-Tischen darunter, Kart-Box mit geparkten Karts und Werkzeugwagen auf farbiger Bodenfläche, Lichtband in Vereinsfarbe rundum, Sponsor-Bannern und Wimpelketten unter den Fachwerkträgern (Modelle von Sketchfab, CC BY: Go Kart (Samuel Thomas), Mechanic Tool Cart (dinoxwave), Drawer Tool Cart (Robert Prispilović), arcade machine (Logotyp), Claw Machine (Victoria Reinhold), Picnic Tables (Caboose3d)); früher: Industrie (Reifenstapel statt Leitplanke, Container mit Graffiti, freistehende Graffiti-Mauern, Lagerhallen mit Asphalthöfen, Lampenmasten, Schornsteine/Silos im Hintergrund mit Blech-/Beton-Textur; flach, bedecktes Licht); Fassaden, Werbung und Graffiti kommen aus einem Atlas (`CarTrackThemes.Art`, 2048 × 1024, zur Laufzeit gezeichnet – keine Datei, keine echten Marken; Kachel je Ecke bzw. je Instanz, keine zusätzlichen Zeichenaufrufe je Haus); alles prozedural im Low-Poly-Stil, je Deko-Art ein Instanzen-Zeichenaufruf (Kulisse 21–26 Zeichenaufrufe, ~40–100 k Dreiecke inkl. Gelände); dazu **Kulissen-Modelle** von Sketchfab (60 Einträge aus 46 Sketchfab-Modellen – Baum-Pakete in einzelne Bäume zerlegt –, Quellen im Car overview unter „Track credits“), die nach dem Aufbau nachladen und je Platz die prozedurale Deko ersetzen (fehlt eine Datei, bleibt die prozedurale; im Overlay nie während des Rennens): Speedway 7 Tribünen-/Sitzreihen-Typen (kleine nebeneinander), Boxenreihe aus F1-Garagen am Boxengebäude-Platz (Tor zur Boxengasse), Oberrang ringsum aus 8 Tribünen-Typen (dieselben Dateien wie die Tribünen plus eine Eck-Tribüne; keine grauen Klötze mehr), Laubbäume am Rand und im Hintergrund (Eichen einzeln und als Dreier-Reihe; Speedway ~297 k Dreiecke, 39 Zeichenaufrufe), Flutlichtmasten, mobile Lichtmasten, Strahler auf Pfosten und auf 7-m-Masten; Twister nahe Bäume aus 13 Modellen (Nadelbäume, Birken, Eichen, Pack-Bäume; ferne bleiben prozedural), 3 Brücken über dem Bach (mittig und weitere am Bach entlang) und ein japanischer Brückengarten am anderen Ufer; Hairpin nahe Bäume (Kiefer, Pappel, Nadelbäume aus dem Wald) und 2 Chalets als Almhütten; Coast alle Palmen aus 9 Modellen, Leuchtturm auf der Klippe (Lichtkegel wandert mit), Leuchttürme auf den Inseln am Horizont und eine Felseninsel mit Leuchtturm im Meer; Kart 4 Lagerhallen (bis zu 4 Hallenplätze an der Strecke, dazu die Fabrikhallen im Hintergrund – keine grauen Klötze mehr; Kart ~282 k Dreiecke), 3 Container-Typen in den Stapeln, 2 Container-Gruppen und ein paar Laubbäume am Rand; mit Modellen 19–76 Zeichenaufrufe und ~172–297 k Dreiecke je Thema; einfarbige Modelle (Katalog-Feld `paint`: Tribünen, Lagerhalle, Boxen) bekommen beim Laden Atlas-Kacheln – Publikum, Werbung auf der Rückseite, Beton, Wellblech, Dach; 2,1–8,5 MB je Thema, einmal geladen für alle weiteren Rennen der Seite; **Foto-Himmel** (Poly Haven, CC0, `assets/textures/sky/`, `theme.skyImage`): Speedway „Kloofendal 48d Partly Cloudy“, Twister „Kloppenheim 06“, Hairpin „Kloofendal 43d Clear“, Coast „Belfast Sunset“ (reine Himmel, 4096 × 2048); Nebel/Hintergrund in der Horizontfarbe. Früher: **Himmel aus Panoramen** (slot `sky`, Sketchfab „FREE – SkyBox“ von Paul, CC BY): Speedway/Twister/Hairpin „In The Cloud“, Coast „Basic Sky“ („Sunroof in the City“ verworfen: die Stadt im Panorama ragt riesig und unscharf über die Strecke) – Kugel um die Streckenmitte statt der Farbverlauf-Kuppel (die bleibt als Ersatz), Nebel und Hintergrund bekommen die mittlere Farbe des Panorama-Horizonts. **Speedway wie eine echte Rennstrecke** (im Bild geprüft): lange überdachte Haupttribüne an Start/Ziel gegenüber den Boxen (Plätze à 26 m, 10 Reihen, Zuschauer mit Körper und Kopf, ~12 % freie Sitze, Dach in Primärfarbe), Kurventribünen (6 Reihen, ohne Dach, auf Erdwall) außen an den längsten Kurven, Boxenturm mit Glasband, Fahrerlager hinter den Boxen (Team-Lkw in Teamfarben, Zelte), Großbildschirm, Brücke mit Sponsor-Banner über einer Geraden; die durchgehende Ring-Schüssel (Motodrom) ist wieder raus; Stadion-Gras in Car Drive 22–42 cm (vorher 7–12 cm, unsichtbar). **Stadt am Speedway** (seit 2026-11-24, im Bild geprüft): bis zu 7 Parkplätze auf der Wiese zwischen Strecke und Oberrang (72 × 44 m, Markierungen, ~75 % belegt mit einfachen Autos in Instanzfarben); hinter dem Oberrang drei Viertel als dichtes Raster aus Blöcken (34-m-Zellen, 9 m Straße) auf grauem Stadtboden, innen niedrige Häuser, nach außen und zur Viertelmitte Hochhäuser bis ~170 m mit Absätzen und Antennen (Fassaden aus dem Atlas), Ringstraße um den Oberrang, je Viertel eine Allee mit Bäumen, ~1400 Laubbäume als Wald zwischen den Vierteln; Flächen 0,6 m über dem Boden (flach flackern sie auf Entfernung); ein Zeichenaufruf plus Baum-Instanzen. **Kart in der Halle** (Thema `hall`, seit 2026-11-24): die Kartbahn steht in einer alten Industriehalle (Ausdehnung der Strecke + 26 m Rand, 16 m hoch) – Wellblech über Betonsockel, Fensterband, Stahlstützen alle 12 m, Fachwerkträger mit Pfetten, leuchtende Oberlichter und Hallenstrahler, Rolltore, Graffiti, Container (Modelle aus dem Industrie-Katalog, `propTheme`), Fässer, Paletten, Reifenstapel als Begrenzung; Wände und Dach nur von innen sichtbar (nach innen gerichtete Flächen – Kameras außerhalb schauen hinein), kein Himmel (`indoor`), Licht steil von oben; Kulissen-Modelle (Runde 2): Hängelampen aus „Abandoned Warehouse – Interior Scene“ (slot `hallLamp`, Kabel und Leuchtfläche bleiben prozedural), Ölfässer in Gruppen (`drum`), Reifenhaufen (`tyrePile`), Sicherungskästen an den Wänden (`fuseBox`), liegende Tanks (`tank`) aus dem „Industrial asset pack“, Betonwände 5 m (`jersey`, ohne die Marken-Banner des Pakets) und Pylonen (`cone`) aus dem „Race Track Assets Pack“; Modelle mit `theme: hall` und die Container aus `industrial` (`propTheme`) gelten beide; das Außen-Thema `industrial` bleibt im Code, ist aber keiner Strecke mehr zugeordnet. **Berge und Felsen als Modelle** (seit 2026-11-24, im Prop search vom User gewählt): Hairpin bekommt statt der Grat-Rauschen-Ketten zwei Ringe aus Berg-Modellen (slot `mountain`: „Mountain Range 01“ und „Hero Mountain“ von solararchitect, „Snowy Mountain – Terrain“ von artfromheath, „Mountain low poly“ von Mehdi Shahsavan; innen 12 Kacheln ≤ 900 m nah am Tal (Höhe ×1,35), außen 12 Kacheln ≤ 1400 m (×1,4); jede Kachel wird genau um die gemessene Höhe ihres abgeschnittenen Randes versenkt (`prop.sinkEdge`, `edgeH` = 95 % der Randpunkte), so liegen die Ränder unter dem Boden und die Berge dürfen nah an die Strecke; Hänge dichter bewachsen (480 + 130 Bäume bis 360 m, 140 Felsen bis 300 m, Gras/Büsche bis 160 m); `prop.cull`: hinter der Kamera nicht gezeichnet); Felsbrocken auf Wald/Alpen nur noch als Modelle (slot `rock`: je 4 Steine aus „Lowpoly Rocks“ Free/1/3 von Loïc Norgeot, „Rock 17“ von Kless), Felswände (slot `rockWall`: „Stránská rock 1“), vereinzelte Felsnadeln (slot `rockSpire`: „Free_cliff_rock“, „Rockcliff“); flache Gelände-Platten (Big Terrain, Haytor) aussortiert; `scripts/build_track_props.py` entfernt jetzt ungenutzte Bilder aus Paket-Teilen (ein Stein trug sonst alle 168 Bilder seines Pakets, 8 MB → 0,03 MB). **Zieldurchfahrt** (Car Drive): über die Ziellinie schaltet die Kamera auf die TV-Kamera (verstellter Blick wird zurückgesetzt), `C`/`Y` schaltet danach wie gewohnt weiter. **Umsehen bleibt** (Car Drive): ein per Maus/Touch/rechtem Stick verstellter Blick bleibt stehen (kein automatisches Zurückschwenken mehr), bis `C`/`Y` gedrückt wird – das holt die vorherige Kamera zurück, statt weiterzuschalten; ohne verstellten Blick schaltet `C`/`Y` wie gewohnt durch. **Sitz-Ente** (`RubberDuck.build({ seated: true })`, Fahrer in Chatrennen, Car Drive und Car editor): kürzerer Bauch, Schwanz eingezogen und tiefer – das Hinterteil ragt nicht mehr hinten aus dem Sitz (Länge ~2,4 → ~1,9); Kopf, Hals und Brust wie bisher, alle Outfits passen; die schwimmende/fallende Ente bleibt unverändert. **Eingelenkte Räder im Modell** (`trueAxles` in `js/toy-cars.js`): die Achs-Anpassung sucht bis 30° Abweichung (vorher 10°) und stellt eingelenkte Räder samt Lenkteilen um die Hochachse gerade, Sturz bleibt (abschaltbar mit „Set turned front wheels straight“); Porsche 911 930: Vorderräder waren ~20° eingelenkt und taumelten 8 mm, jetzt 0,5 mm; alle Autos verglichen, keines schlechter. **Radteile finden** (Car editor, Abschnitt Wheels): „Hide picked parts while picking“ blendet beim Wählen die schon gewählten Teile aus (verdeckte Stücke hinter Reifen/Felge werden anklickbar); „Undo last pick“ (bis 50 Schritte), „Clear rolling parts“ und „Clear steering parts“ setzen die Auswahl zurück; „Add missing pieces“ nimmt Stücke eines Teils dazu (gleicher Name bis auf `/N` hinten oder `polySurfaceN_` vorn), von dem schon Stücke rollen bzw. lenken und die im selben Rad liegen (Ferrari 488 Pista: je ein Viertel der hinteren Lauffläche stand still, das Rad eierte). **Fahrhöhe je Achse** (Car editor, Abschnitt „Ride height“, `vehicle.ride = {f, r}` in cm, −20…+30): hebt oder senkt die Karosserie an Vorder- und Hinterachse (unterschiedliche Werte neigen sie), die Räder bleiben auf dem Boden – samt Teilen im Rad, die weder rollen noch lenken (z. B. hintere Bremssättel, beim Aufbau als `unsprung` markiert und nicht zusammengefasst; im Editor auch beim Wählen der Radteile; selbst wählbar mit „Pick axle parts“ unter „Axle parts“, `vehicle.axleParts` ersetzt dann die automatische Erkennung, „Automatic axle parts“ zurück, „Clear axle parts“ leert die Liste, „Undo“ nimmt den letzten Schritt zurück); jede Teile-Liste (Räder, Lenkung, Achse, Farbbereiche) fasst bis 4000 Einträge (GT3 RS Tribute: Felgen aus 2126 Einzelstücken); „Pick radius“ (0–60 cm, Pinsel) wählt mit einem Klick alle Stücke im Umkreis des Klickpunkts (Farbbereiche, Roll-, Lenk- und Achsteile), „Same material only“ beschränkt auf das Material des geklickten Stücks, mit „Same part on all wheels“ dieselbe Stelle an jedem Rad (GT3 RS: 40 cm = ganzes Rad, ~20 cm = Felge ohne Reifen) –, die Ente fährt mit; die Karosserie hängt dafür in einer eigenen Ebene `Body` (`ToyCars.applyRide`, `bodyOf`), gilt im Chatrennen und in Car Drive. **Räder nicht mehr in der Straße**: Autos liegen an Vorder-/Hinterachse und linker/rechter Spur auf (`restAt` in `js/car-track-scene.js` statt nur Höhe der Wagenmitte), Wanken und Nicken heben das Auto so weit an, dass das tiefere Rad auf dem Boden bleibt. **Fern-Fassungen der Bäume**: `scripts/build_track_props.py` baut für Bäume/Palmen ab 900 Dreiecken zusätzlich `<id>-lod.glb` (gltfpack, Ziel 600 Dreiecke, Katalog-Feld `lod`); ab 400 m steht dieselbe Baumart vereinfacht statt eines anderen Modells – vorher sprangen die Bäume beim Fahren (User: flackert). **Twister-Hintergrund**: statt der gezeichneten Hügelketten grüne Berg-Modelle ohne Schnee (Haytor, Big Terrain; `mountainRings`, Höhe ×2,2/×2,6); Hängebrücke über dem Bach aussortiert (schwebte). **Unterwuchs** (seit 2026-11-24, Prop search vom User gewählt): um jeden Baum in Wald/Alpen Büsche (slot `bush`, dazu „Small Stylised Bush“, „Low Poly Shrub“), Grasbüschel, gelegentlich ein Stein und Farne (slot `fern`: 9 Farn-Modelle von POLYSCAN, adam127, SanForge, 3D Environment Artist Shop, zvanstone, evolveduk, PlantCatalog, dazu Farne/Pilz aus „Low poly vegetation for games“ und Blattbüschel aus „Low Poly Foliage Pack 01“); Blumen in Gruppen auf den Wiesen (slot `flower`: Löwenzahn und Blumenflecken aus „Stylized Flowers and Dandelions“, 6 Blumen aus „flowers_pack_4“, Rose/weiße/gelbe Blume aus „Stylized Plant Pack“); Farne nur bis 55 m, Blumen bis 45 m gezeichnet (`prop.cut`), sonst kosteten sie 2,5 Mio. Dreiecke. **Kompass und Debug-Panel** (Car Drive): oben mittig die Blickrichtung der Kamera (N = −z der Szene, Osten = +x) als Himmelsrichtung und Grad; Taste `I` blendet rechts ein Debug-Panel ein (Strecke/Thema, Richtung, Auto-Position und Geländehöhe, Rundenposition, Kamera, Bildrate, Zeichenaufrufe, Dreiecke, Gras-Büschel und Dichtefaktor). **Bäume nur als Modelle** (seit 2026-11-24, vom User gewünscht: „die selber gebauten Bäume sollen weg“): alle Baum-Plätze (Wald, Alpen, Park-/Reihen-/Allee-/Waldbäume am Speedway, Palmen) haben `prop.noProc` – die prozedurale Ersatzform wird nie gezeichnet, bis zum Laden steht dort nichts; nah die Modelle im Wechsel, ab 400 m an allen fernen Plätzen das leichteste Modell der Art (Fern-Satz, z. B. „Low Poly Forest Tree Pack“ p4 mit 285 Dreiecken, gilt dafür auch für Alpen und Speedway); Dreier-Baumreihen als nebeneinander gekachelte Modelle; Auswahl im Tree picker (`/admin/tree-picker`); das Chatrennen ruft die Detailstufen jetzt ebenfalls auf. **Dichtes Gras** (vom User gewählt: „Grass Pack LP“ von Nicothin, Vergleichsseite `/admin/grass-preview`): je Büschel ein Teil, grün für Stadion/Wald/Alpen, gelb für Coast, ~7× so dicht hinter der Planke und ~5× im Gelände, Normalen nach oben (Licht wie der Boden); Halm-Gras von Car Drive auf den Grünflächen deutlich dichter (Stadion 16, Wald 14, Alpen 12, Küste 4 Büschel je m², Umkreis 60 m, volle Dichte bis 28 m, Halme werden mit dem Abstand breiter und bleiben so auch fern als Rasen sichtbar; bis 110 000 Büschel, passt sich der Bildrate an); Parkbänke mit Mülleimer im Gelände. **Gras und Büsche** (seit 2026-11-24, `greenery` in `js/car-track-themes.js`, `ctx.scatterRail` in `js/car-track-scene.js`): Büschel dicht hinter der Leitplanke (je Meter und Seite, zur Planke hin dichter) und locker im Gelände, Büsche dazwischen – Gras prozedural (Büschel aus 9 Halmen, unten dunkel, oben hell, Grünton je Instanz; die Sketchfab-Gras-Modelle wirkten wie dunkle Krümel und sind aussortiert), Büsche slot `bush` (Stylized Bush), Ersatz eine Kugel; an der Küste nur an Land, im Wald nicht im Bach; dazu ein Low-Poly-Füllbaum; Realistic Trees Collection (4 Bäume) und Eukalyptus schonend vereinfacht (≤ 13 k Dreiecke, Laub bleibt; im Bild geprüft), im Wald 110 nahe Modell-Bäume; aussortiert: europäische Eiche, Birken und Eichen mit Blatt-Karten, Low-Poly-Füllbaum – vereinfacht zerrupft, passen nicht zum Low-Poly-Stil. aufbereitet mit `scripts/build_track_props.py` (Auswahl/Maße `assets/track-props/candidates.json`, Dateien nur auf dem Server unter `data/track-props/`, ausgeliefert über `…/api/fx/track-props/catalog.json` und `…/api/fx/track-props/<uid>.glb`, auch unter `/drive/a/`), Platzierung aus dem Strecken-Seed (jede Instanz gleich), Deko nie im Auslauf (≥ 14 m neben der Fahrbahn; Banden/Zaun/Reifenstapel direkt hinter der Leitplanke) und bei Kamerafahrten (Vorstellung, Podest) aus dem Blick geräumt; Höhe ist nur Optik – Sim und Ergebnisse bleiben 2D und deterministisch: Fahrbahn, Curbs, Kies, Leitplanken, Gelände und Deko folgen dem Höhenprofil, die Fahrbahn ist quer fast eben, Autos fahren auf Geländehöhe und neigen sich mit (Steigung bis ~8°), Kameras halten Abstand zum Gelände, Podest steht eben auf einem Sockel; Fahnen, Wellen und Leuchtturm stehen bei `prefers-reduced-motion` still). Unsichtbar in Lobby/Leerlauf; ab dem 3. Fahrer blendet es ein: Startaufstellung in 2er-Reihen (Pole vorn), Kamera nah, Countdown mit „!race to join · n/10“, Neuzugänge rollen von hinten auf ihren Platz; danach Fahrervorstellung (Phase `intro`, 8 s + 2,2 s je Fahrer): erst Überflug von der ganzen Strecke hinunter auf die Startaufstellung (~3,5 s) mit der Begrüßung „WELCOME TO <Strecke>“ (schräges Band in Theme-Farben, kursive Versalien, Akzentlinie und Lichtstreif; `js/car-race-welcome.js` + `widgets/components/car-race-welcome.css`, nur Klassen, bei `prefers-reduced-motion` stehend), hält die Totale (~2,5 s, alle Autos und Namen), dann fliegt die Kamera tief von hinten nach vorn und fliegt immer je Startreihe (2 Autos nebeneinander) von der letzten Reihe zur Pole, gleitet weich (ease-in-out) und hält, eine kompakte Karte je Fahrer der Reihe nebeneinander (Startplatz, Name mit Chatfarbe, Automodell), Restzeit gleichmäßig auf die Reihen verteilt; kompakte Bauchbinde – Startplatz 2,2 vh, Name 2,6 vh, Modell 1,8 vh –, ruhig eingeblendet, die letzte endet vor der Ampel; Schlagzeilen und Schilder höchstens ~3,5 vh, der Zeitenturm erscheint erst 4 s nach dem Start), zum Schluss ~3 s Totale mit Startampel 3-2-1; im Vollbild-Layout blendet die 3D-Bühne 0,4 s nach Beginn in 0,4 s ein (bei `prefers-reduced-motion` stehende Totale mit Fahrerliste); Modelle laden während des Countdowns (bis dahin eine Kiste in Lackfarbe), Lack = Farbset-Index vom Server (`ToyCars.paintAt`); am Steuer sitzt eine Gummiente (`ToyCars.addDriver`, `js/rubber-duck.js`) im `!outfit` des Zuschauers (Vorschau: zufällig; ohne Enten-Freischaltung die gelbe Standard-Ente; Ersatz-Kisten ohne Ente, je Outfit einmal gebaut und kopiert), sie wackelt bei Stößen, Crash und Dreher, verkohlt im Wrack mit und sitzt auf dem Podest ruhig im Auto; Sub-Lackierungen aus dem State (`paint` = `gold` glänzend metallic, `purple` Kanal-Lila glänzend, `carbon` Carbon glänzend) ersetzen nur den Lack (automatischer Lack bzw. Farbbereich „Paint“, über `ToyCars.build(…, { sub: {c, f} })`); Subs (`sub` = Tier) tragen einen Stern in Tier-Farbe (T1 Silber, T2 Gold, T3 Lila mit Goldrand) an Namensschild, Rangliste, Lobby-Karte, Fahrerkarte und Podest; die Vorschau würfelt Sub-Stern und -Lackierung für die Testfahrer. Piloten im Chatrennen können die KI fahren lassen und wieder übernehmen (`race_events` takeover/release); das Namensschild wechselt zwischen KI und Mensch, das Overlay rechnet weiter deterministisch aus Seed + Ereignissen. Rennen deterministisch aus dem Seed – Neuladen mitten im Rennen zeigt dieselbe Situation (Serverzeit aus `state.now`). Seitenführung der KI ohne Pendeln: Ideallinie als glatter Bogen je Kurve (außen anfahren, Scheitel innen, Kurvenkombinationen in einem Zug), Spurwechsel weich mit begrenzter Seitenbeschleunigung, ein Überholmanöver behält seine Seite, bis das Auto vorbei ist (vorher wechselte die Seitenrichtung 80–160× je Auto-Minute, jetzt ~15–20; geprüft in `scripts/check_car_race_sim.js`). Nach einem Deploy lädt sich das Overlay selbst neu (State-Feld `build` = Stand der Overlay-Dateien, alle 20 s geprüft), aber nur im Leerlauf oder in der Lobby – nie in Countdown, Vorstellung, Rennen oder Siegerehrung; OBS behält sonst alten Code im Speicher. Kamera folgt dem Feld und zoomt so, dass Erster und Letzter ins Bild passen (Autos 20–60 px lang), sonst der Spitzengruppe; weich gedämpft, bei `prefers-reduced-motion` ruhiger. Namensschild über jedem Auto („Platz Name“, kompakt, ohne Automodell – das steht in Lobby-Karte und Fahrerkarte; Rangliste zeigt das Modell immer gedämpft hinter dem Namen; Katalogname ohne Anhängsel wie „| www.vecarz.com“/„FREE“; Rand in Chatfarbe, bei Gedränge kleiner/blasser, ausgeschieden grau mit „DNF“), Rangliste als Zeitenturm links oben (Kopfzeile mit Runde, Plätze tauschen gleitend, Abstand zum Führenden, DNF – als HTML, Aussehen komplett in `effects/car-race-hud.css` mit erklärten CSS-Variablen, Farben/Schrift aus dem Kanal-Theme (`--theme-*` mit festen Rückfallwerten); alle Car-Race-Einblendungen (Lobby-Karte, Fahrerkarten, Schilder, Podest, Rahmen ums Bild-im-Bild bzw. Renn-Rechteck, Portal/Podest in der Szene) folgen dem Theme; Vorschau mit Theme-Auswahl; Gestaltungsvorschau `tools/car-race-hud-preview.html`, Admin `/app/tools/car-race-hud-preview`), Rand-Fade. Im Browser (nicht in OBS) lässt sich mit dem Mausrad auf den Punkt unter dem Zeiger zoomen, mit gedrückter linker Taste verschieben, mit `+`/`-` zur Bildmitte zoomen und mit `Esc` zurück; nach 3 s ohne Eingabe übernimmt wieder die automatische Kamera (nur im Countdown und Rennen, nicht in Vorstellung und Siegerehrung). Zuschauer-Aktionen (State `race_events`, vom Server 1,5 s im Voraus): Nitro = +25 % Tempo auf Geraden und Beschleunigung für 3,5 s, sichtbar als Auspuffflammen und Fahrtwind-Streifen mit Schild „NITRO! Name“; Anrempeln = 8 s scharf (rot-oranger Ring unter dem Auto, fährt 5 % dichter auf), trifft das nächste Auto voraus oder daneben mit seitlichem Stoß nach Massenverhältnis, Tempoverlust und Dreher-Chance, Funken, Ruck, Schild „BUMP! A → B“, ohne Treffer „MISSED Name“ (bei `prefers-reduced-motion` nur die Schilder). Kommt ein Ereignis erst an, wenn die Sim es schon hinter sich hat, rechnet das Overlay das Rennen aus dem Seed neu (alle Instanzen gleich); Vorschau-Knöpfe „Nitro“/„Bump“. Klänge (`js/car-race-sound.js`, mit Web Audio erzeugt): Pling bei Anmeldung, drei Pieps der Startampel + Startton, Motorbrummen des Feldes (Tonhöhe folgt dem Tempo, beim Unfall-Zoom lauter), Nitro-Zischen mit Turbopfeifen, metallischer Schlag bei Rempler/Crash, Reifenquietschen, Kies, Vorbeirauschen beim Überholen, Knistern brennender Wracks, Jubel + Fanfare bei der Siegerehrung; dazu Motorstimmen aus echten Aufnahmen (`js/car-race-engines.js` auf `js/car-engine-audio.js`): höchstens drei Autos, auf die die Kamera schaut (Führender, Nahaufnahme, Unfall-Zoom, Podest), mit Gangwechseln, Abstand und Doppler, Vorbeifahrt-Aufnahme an der TV-Kamera, Gasstöße in der Startaufstellung (zum Start hin dichter); Master-Kompressor/Begrenzer, insgesamt dezent; nach Vorspulen keine Geräuschflut (nur Ereignisse der letzten 0,3 s). `?sound=0` aus, `?volume=0..1` (Standard 0,5), im Dashboard „Sound“/„Volume“; in OBS sofort hörbar, im Browser-Tab nach dem ersten Klick/Tastendruck. Unfall-Highlights: bei Ausfall, Crash oder Dreher zoomt die Kamera ~2,5 s auf das Geschehen (Auto ~35 % der Bildbreite) mit Schild „OUT!“/„CRASH!“/„SPIN!“ und Fahrername, dann zurück; Vorrang Ausfall > Crash > Dreher, höchstens eins alle 6 s, keins kurz vor dem Zieleinlauf oder während der Zielfrist, entschieden je Simulationsschritt (nach Neuladen gleich; bei `prefers-reduced-motion` nur das Schild). Sichtbare Ereignisse aus der Simulation: Überholen (Schild des Überholenden leuchtet kurz in Akzentfarbe mit Pfeil, Zeile in der Rangliste hinterlegt), Windschatten (helle Luftschlieren zwischen Vorder- und Hintermann), Ölflecken (dunkler glänzender Fleck, blendet ab seinem Zeitpunkt ein), Abflug in Gras/Kies (Staubwolke), Dreher/Crash (Reifenqualm, Leitplanke mit Funken), Kontakt (Funken, kurzer Ruck). Partikel blenden am Bildrand aus; bei `prefers-reduced-motion` nur wenige Partikel, kein Ruck, Rangliste ohne Gleiten. Nach dem Ende einmal `POST …/car-race/result`, dann Siegerehrung (~15 s): Kamerafahrt auf ein Podest neben der Ziellinie (Blöcke 2 · 1 · 3 in Silber/Gold/Bronze, Autos darauf, Goldfunken über dem Sieger), Schild „Platz Name“ je Auto, darunter „+Punkte → Monatssumme pts · #Rang this month“ (für jeden Fahrer mit Punkten in der Server-Antwort; Rennen mit Testfahrern zählen für die echten Fahrer, sobald mindestens 2 echte dabei sind – Testfahrer selbst und die Vorschau bekommen keine Punkte-Zeile), DNF-Liste klein unten; dann ausblenden. Ist niemand im Ziel, wird nur der Endstand ~5 s gehalten. Dashboard: Knöpfe „Add test racer“ (`cmd=join&test=1`), „Start now“, „Cancel lobby“, „Void last race“; Chat-Befehle für Streamer.bot `!race` (`cmd=join&id=%userId%&user=%user%&color=%color%`), `!drive` (`cmd=mycar&id=%userId%&user=%user%`), `!racestats` (`cmd=board&scope=month`/`all`), für Mods `start`, `cancel`, `remove&id=%targetUserId%` (nur als URL; in Streamer.bot braucht die Aktion davor die Sub-Action „Get User Info for Target“, sonst bleibt `%targetUserId%` unaufgelöst und nichts passiert), `void`; die Dashboard-Vorschau öffnet die Seite mit `preview=1`. Ohne Rennen bleibt das Fenster leer (Konsole: „Car Race: waiting for !race …“). Vor der Startampel „START YOUR ENGINES“ (2,2 s Totale), dabei gibt das Feld hörbar Gas (Motorstimmen `js/car-race-engines.js`: je Stimme ein Hochdrehen + dichte Gasstöße). Lange Runde: liegt der Führende allein vorn (> 30 m), zeigt die Kamera den ersten Zweikampf unter den ersten fünf (Wahl hält 8 s; im Finale und bei reduzierter Bewegung immer die Spitze); Unfall-Highlights höchstens alle 9 s. Nachlauf nach dem Sieger gibt der Server vor (25 s); `?finish=<s>` (5–40) nur in der Vorschau. `?preview=1` (im Dashboard „Preview with test racers“, in OBS aus) lokale Testlobby ohne Server (3 Testfahrer, Knöpfe „Add test racer“ bis 10 und „Start now“, startet danach neu), `?track=<n>` Strecke in der Vorschau (sonst wechselt sie jede Vorschau-Runde; Auswahl „Track“ und Knopf „Next track“ in der Vorschau-Leiste). OBS-Größe 16:9, Standard 640×360 (bis 960×540). `?layout=stage` (Dashboard „Layout: Full-screen race stage“): Rennbühne als Vollbild-Hintergrund 1920×1080, das Spiel liegt als Bild-im-Bild darüber (OBS Move-Filter verkleinert die Spielgruppe); in Lobby und Countdown nur eine Anmeldetafel unten rechts (~480 px breit bei 1080p, halbtransparent dunkel mit dünnem Akzentrand; groß der Countdown, „Type !race to join“ mit Platzzahl, Startliste mit Startplatz, Name fast weiß, Chatfarbe als Balken, Automodell darunter; Textkontrast ≥ 4,5:1, neue Fahrer gleiten herein), ab der Fahrervorstellung die 3D-Bühne; alle Kameras zielen auf den freien Bereich rechts neben dem Bild-im-Bild; die Rangliste steht als Zeitenturm im TV-Stil direkt unter dem Bild-im-Bild (Kopfzeile mit Runde, je Fahrer Platz im Kasten – P1–P3 Gold/Silber/Bronze –, Chatfarben-Strich, Sub-Stern, NAME fett in Großbuchstaben, rechts Abstand zum Führenden „+1.2s“/„+1 LAP“/„LEADER“/„WINNER“, DNF gedimmt; Zeilen ~20 px bei 1080p, passt er nicht bis ~560 px, zwei Türme nebeneinander; das Automodell steht auf den Schildern); `?pip=x,y,w,h` Lage des Bild-im-Bild (Standard 24,24,640,360); `?view=x,y,w,h` (z. B. `688,24,1208,680`, Dashboard „Race area“): das Rennen nur in diesem Rechteck mit 3-px-Goldrahmen, alles andere durchsichtig – OBS zeigt dahinter das Spiel unscharf und abgedunkelt; Kameras, Schilder und Lobby-Karte liegen im Rechteck, der Zeitenturm bleibt unter dem Bild-im-Bild; die Source liegt über allem: im Bild-im-Bild-Bereich bleibt die Bühne durchsichtig (eckiger 3-px-Rahmen in Kanal-Gold #f2b705 mit leichtem Schatten), die 3D-Bühne blendet erst 0,8 s nach Beginn der Vorstellung ein (Spiel ist dann verkleinert) und am Ende der Siegerehrung vor dem Zurückwachsen aus; Pixelverhältnis 1 für die Leistung. **Detailstufen der Kulisse** (Car Drive, `lod` in `js/car-track-scene.js`, alle 200 ms mit Kamera-Lage und Blickrichtung): schwere Modelle (≥ 1500 Dreiecke) werden ab 400 m durch ihre Fern-Fassung ersetzt (zurück unter 380 m; vorher 130 m – der Wechsel fiel auf, Wald jetzt ~6–9 Mio. statt ~3,6 Mio. Dreiecke je Bild), Modelle mit ≥ 200 Instanzen (Gras, Büsche) ab 400 m ausgeblendet (vorher 120 m), alles hinter der Kamera (mehr als 100° neben der Blickrichtung, außer im Umkreis von 25 m) weggelassen – die sichtbaren Instanzen rücken nach vorn, gezeichnet wird nur deren Anzahl; gemessen Wald 2,1 → ~1,1 Mio. Dreiecke, Speedway 1,2 → ~0,9 Mio., Hairpin 1,3 → ~0,8 Mio.; so bleibt das Halm-Gras dicht (es wird erst bei niedriger Bildrate dünner). Leistung allgemein: Modelle werden für das Rennen je Material und bewegter Radgruppe zusammengefasst (`ToyCars.mergeForRace`, gemessen an 20 Renn-Modellen: Zeichenaufrufe je Auto Median 170 → 43, Maximum 1095 → 120), nacheinander geladen und nie während des Rennens (Ersatz-Kiste bis zur Siegerehrung), höchstens 60 Bilder/s, Render-Auflösung passt sich an (1 → 0,75 → 0,66 bei Bildabständen über 20 ms), Partikel aus einem Pool Gras, Kies und Sand ebenfalls als Foto (CC0: ambientCG „Grass 001“ als Helligkeits-Struktur unter den Themenfarben, Poly Haven „Gravel“ 2 m und „Coast Sand 03“ 3 m mit Normalen; jeweils nachgeladen, fehlt eine Datei, bleibt die berechnete Textur). Fahrbahn: Foto-Asphalt „Asphalt Track“ von Poly Haven (CC0, 2 × 2 m, 1k: Farbe, Normalen, Rauheit in `assets/textures/track/`, Auslieferung neben dem Skript bzw. `/drive/a/assets/textures/…`), lädt nach dem Aufbau und ersetzt die berechnete Textur (fehlt die Datei, bleibt sie); Ideallinie und Bremszonen bleiben als Abdunklung darüber. | Rennen ≤ 200 s |
| `effects/car-burnout.html` | Burnout mit einem echten 3D-Auto (`js/car-burnout.js`, Modelle über `js/toy-cars.js`, Lack/Felgen/Fahrtrichtung aus dem Car editor, Bühne `js/car-stage.js`): fährt von links rein und bremst, dreht einen 360°-Donut um die Vorderachse (Heck schwenkt aus, Vorderräder eingeschlagen, Hinterräder drehen durch, Reifenqualm, schwarze Gummispuren auf dem Boden), heult auf (Wackeln, Abgaswolken, Auspuffflammen), Burnout (Hinterräder drehen auf der Stelle, Qualmwolke), schießt mit leicht gehobener Front rechts raus; Lenkeinschlag und Raddrehung laufen weich an und aus (keine Sprünge); Gummispuren verblassen, Qualm wird am Bildrand ausgeblendet. `?model=mix` (zufällig aus dem Mix), `brand:<Marke>` oder ein Schlüssel aus der Car overview, im Dashboard als Auswahl „Car“. **Theme:** Reifenqualm leicht in den Theme-Farben getönt (`tint=0` aus) und Unterbodenlicht in der Akzentfarbe (`glow=0` aus), wechselt ohne Neuladen mit (`js/theme-colors.js`). Startet beim Laden – in OBS „Shutdown source when not visible“ an | ~15s |
| `effects/item-rain.html` | Party-Regen in echtem 3D (WebGL, `js/item-rain-3d.js` mit three.js r128 aus `js/vendor/`, kein CDN): `?kind=sushi` – Maki als Zylinder (Nori-Wand mit Fasern und Naht, Stirnseiten mit Reiskörnern und Füllung aus Lachs, Gurke oder Tamago) und Nigiri (Reisballen, gebogene glänzende Fischscheibe, Lachs mit Fettlinien oder Garnele mit Schwanz); dazu die **Fress-Ente** (nur wenn der Admin sie für den Tenant freigeschaltet hat, siehe unten „Freischaltungen“): eine Gummiente watschelt unten herein, läuft von liegendem Sushi zu liegendem Sushi (die Stücke bleiben dafür nach dem Aufditschen 5–8 s liegen) und schnappt es mit Nicken und Schnabelklappen, fallende Stücke direkt vor dem Schnabel auch im Flug; mit jedem Stück wird sie runder und langsamer, rülpst bei drei Vierteln, und bei `eat` Stücken (Standard 25, spätestens bei 80 % der Dauer) bläht sie sich auf, glüht rot, zittert und platzt – Puff-Wolke, Gummifetzen in den Farben ihres Outfits, die gefressenen Sushi und der Schnabel fliegen heraus, ditschen auf und schrumpfen weg (auch zum Bildrand hin, nichts poppt ab); hat sie bis dahin nichts erwischt, geht sie wieder. Outfit: `?eater=<Outfit>` oder `?eater=<Chat-Name>` (dessen `!outfit`, z. B. der Zuschauerin, die den Sushi-Regen auslöst), sonst das `!outfit` des Auslösers (`?by=`), sonst des Kanalinhabers (`window.__TWITCH_CHANNEL__`), sonst ohne; `?eater=0` schaltet sie ab; bei reduzierter Bewegung kein Zittern und statt der Explosion nur die Wolke – oder `?kind=duck` – Gummientchen (Modell aus `js/rubber-duck.js`, ab und zu rosa; `&outfit=thw|police|fire|batman|superman` für alle oder `&outfit=mix` zufällig je Ente, `random` einmal je Aufruf ein Outfit für alle Enten; landet eine Ente aufrecht, bleibt sie kurz sitzen und verschwindet dann nach hinten, Umhänge flattern im Fall). Etwas größer als die hängenden Weihnachtskugeln, taumeln um alle Achsen, ditschen unten auf, kippen etwas kleiner nach hinten weg und fallen unten aus dem Bild. Autos regnen nicht mehr (`kind=car` fällt auf Sushi zurück, `kind=mix` ist Sushi und Enten): die echten 3D-Modelle sind für viele auf einmal zu schwer und kommen in einen eigenen Burnout-Effekt. **Saug-Ente** (Freischaltung `duck-vacuum` und `ducks`, bei allen Sorten außer Ballons): Alles Gelandete bleibt liegen, bis sie kommt – sobald der Regen durch ist (und Fress-/Fahrer-Ente fertig sind), fährt eine Gummiente auf dem Kehrroboter („Autonomous Robot Sweeper“ von Zeps3D, Sketchfab, CC BY 4.0, `assets/vacuum/sweeper.glb`; bis er geladen ist bzw. falls nicht, ein runder Saugroboter) unten durchs Bild und saugt vorn ein, von der Seite mit weniger Kram; alles vor der Düse wirbelt spiralförmig hinein, ihr Bauch bläht sich, an einem Auto verschluckt sie sich ab und zu (stockt, hustet es in hohem Bogen wieder aus und saugt es nochmal), am Ende rülpst sie und rollt raus. Outfit: `?vacuum=<Outfit>` oder `?vacuum=<Chat-Name>`, sonst wie Fahrer- bzw. Fress-Ente (`driver=`/`eater=`), sonst `by=`, sonst Kanalinhaber; `?vacuum=0` aus. `?kind=mix`: Sushi, Enten und Autos gemischt – Streamer.bot `!saugen` setzt „Browser - Effects - Duck Rain“ auf `kind=mix&count=40&duration=8000&vacuum=%userName%` und blendet sie 17 s ein. Streamer.bot: `!bmw` blendet die Quelle „Browser - Effects - BMW Rain“ für 27 s ein (wegen der Saug-Ente), `!sushi` ebenso den Sushi-Regen. Dazu die **Fahrer-Ente** (nur mit Freischaltung `bmw-driver` und `ducks`): Die Autos landen auf den Rädern und bleiben 4–7 s stehen, eine Gummiente watschelt vom näheren Bildrand zu einem (das Auto wächst dabei auf doppelte Größe und kommt nach vorn, alle anderen Autos blenden auf 15 % ab, bis es weg ist), springt durchs Fenster hinein und lehnt sich mit Kopf und Schultern heraus (der Rest ist per Clipping im Auto verborgen), der Motor heult auf (Wackeln, Abgaswolken) und das Auto rast mit drehenden Felgen und leicht hochgezogener Front aus dem Bild; Staubwolken verblassen zum Rand hin. Outfit wie bei der Fress-Ente: `?driver=<Outfit>` oder `?driver=<Chat-Name>` (Streamer.bot trägt den Auslöser ein), sonst `by=`, sonst Kanalinhaber; `?driver=0` schaltet sie ab. **Theme** (`js/theme-colors.js`, live): Ballons in den Theme-Farben (Akzent, zweiter Akzent, aufgehellte Primärfarbe, Weiß) und Streiflicht in der Akzentfarbe (`tint=0` aus), Glitzer in der Akzentfarbe, wo etwas landet (`glitter=0` aus); Sushi, Enten und Autos behalten ihre echten Farben. `?kind=balloon`: Luftballons (Latex-Glanz, Theme-Farben bzw. ohne Theme acht Farben, Knoten, Schnur aus drei Gliedern, die zeitversetzt pendelt) steigen von unten auf, pendeln leicht und verschwinden oben. Jedes Teil liegt in eigener Tiefe, nichts durchdringt sich. `duration` (ms, Standard 22000), `count` (Standard 120, Ballons 60). Startet beim Laden – in OBS „Shutdown source when not visible“ an; braucht die Hardwarebeschleunigung für Browser-Sources. Im Dashboard (Sources → Effects → Item Rain) gibt es Schalter für Sorte, Auto-Modell, Menge, Dauer; Outfit, Auslöser, Fress-, Fahrer- und Saug-Ente nur bei Tenants mit der jeweiligen Freischaltung (`feature` am Schalter in `overlay_app/overlay_catalog.py`) | ~22s |
| `effects/knife-duck.html` | Messer-Ente für `!ente` im Stil der Telegram-„Utya“-Sticker (`js/knife-duck.js`, three.js r128): Toon-Shading in zwei Gelbtönen, dicke dunkelorange Kontur, ein Blob aus großem Kopf und Körper, böse Brauen, Kochmesser mit hellblauer Klinge. Ablauf wie das Vorlage-GIF, gekürzt: einblenden → Messer ruckt hoch vor das Gesicht → Glanzstern an der Spitze → der andere Flügel setzt am Hals an, kurze Starre, zieht langsam quer rüber (Cut-Throat, mit Kratzen der Klinge) und bleibt am Kinn → blauer Ring pulsiert → Messer runter → ausblenden; animiert „auf Zweien“. Ton aus `assets/sounds/knife-draw|glint|swipe.mp3` (CC0, Quellen in `assets/sounds/CREDITS.md`). Das Messer liegt vor dem Flügel, der die Geste macht. `?style=rubber`: stattdessen die sitzende 3D-Gummiente aus `js/rubber-duck.js` (schräg zur Kamera, Vinyl, Stahlklinge mit Spiegelung, aufgemalte böse Brauen, `&outfit=` wie im Party-Regen, `mix` bzw. `random` wählt je Auftritt ein zufälliges Outfit; Requisiten, die das Outfit in der Flügelspitze hält – Schwert, Schild, Tablett, Keule … –, fallen weg, Build-Option `noProps`), gleicher Ablauf. Steht (Sticker) auf kleinen Watschelfüßen bzw. sitzt (Gummiente) 50 px über dem unteren Bildrand und wird weich ein- und ausgeblendet. `x` Mitte (960), `y` Mitte (ohne: unten), `height` (430), `volume` (0..1, Standard 0.7), `t` hält zum Prüfen an einer Sekunde an. Startet beim Laden – in OBS „Shutdown source when not visible“ an | ~4,7s |
| `effects/duck-assembly.html` | Enten-Versammlung, **Vollbild** (`js/duck-assembly.js` mit der gemeinsamen Bühne `js/duck-stage.js`, three.js r128, Gummienten aus `js/rubber-duck.js`): lila Saal mit Banner „DUCK ASSEMBLY – called by …“, Podest mit der Anführer-Ente (`by`), Namensschilder und Sprechblasen als Sprites, Töne per WebAudio erzeugt (keine Dateien). Abläufe über `mode`: **`vote`** (~16 s, Abstimmung: Frage `q` in der Sprechblase, Antworten aus „X oder Y?“ bzw. „X or Y?“, sonst Yes/No, `a`/`b` überschreiben; jede Stimme aus `yes`/`no` watschelt als Ente mit Namen auf ihre Seite, Trommelwirbel, Auszählung, Ergebnis-Plakette „PIZZA WINS 7 : 3“ bzw. Unentschieden/„NOBODY VOTED“, Konfetti und Jubel bei den Gewinnern, die Verlierer lassen die Köpfe hängen), **`king`** (~13 s, Wahl zum Enten-König: bis zu 9 Kandidaten etwas kleiner in zwei versetzten Reihen, Scheinwerfer springt immer langsamer von Ente zu Ente, Krone schwebt herab, „LONG LIVE …!“, die anderen verbeugen sich), **`mutiny`** (~13 s, Meuterei: Rede, Buhrufe, Tomaten fliegen und kleben an der Anführerin, sie flieht, alle hinterher), **`conga`** (~14 s, Polonaise um das Podest mit Disco-Kugel, Lichtflecken und Melodie), **`photo`** (~13 s, Gruppenfoto: „Say quack!“, Blitz, das Bild friert als Polaroid mit Datum ein), **`speech`** (~12,5 s, Rede, Nicken, Jubel), `random` (einer der letzten fünf); ohne `mode` mit `q` → `vote`, sonst `speech`. Weitere Parameter: `names` (Chat-Namen, auch „@a @b“), `count`, `outfit`, `leader` (`king`), `text` (eigener Satz), `volume`, `t` hält zum Prüfen an. Streamer.bot: `!assembly <Frage>` öffnet 30 s die Abstimmung (`!aye` / `!nay`, eine Stimme je Person, globale Variablen `duckVoteOpen/Yes/No`, Ankündigung und Ergebnis im Chat) und zeigt danach `vote`; `!assembly` ohne Frage bzw. nur mit `@Namen` zeigt einen zufälligen anderen Ablauf; ist das erste Wort ein Szenen-Name, kommt genau die: `king`/`könig`, `mutiny`/`meuterei`, `conga`/`polonaise`, `photo`/`foto`, `speech`/`rede` (Rest des Satzes wird die Rede), `vote`/`abstimmung` (z. B. `!assembly könig Hans Huber Horst` – nach dem Szenen-Wort zählen alle Wörter als Namen, auch ohne `@` –, `!assembly rede Ich bin der Boss`) (C#-Aktionen „Duck Assembly“ und „Duck Vote“). Startet beim Laden – in OBS „Shutdown source when not visible“ an | ~13–16s |
| `effects/duck-court.html` | Enten-Gericht, **Vollbild** (`js/duck-court.js`, `js/duck-stage.js`): holzvertäfelter Saal mit Schild „DUCK COURT“ und Waage, Richterpult, Richter-Ente mit Perücke (Outfit `judge`, Bausteine `judgewig`, `gavel`); drei Hammerschläge („Order in the court!“, Bild wackelt), Urteil („Name: Guilty!“) mit rotem Licht unter der Verurteilten, die zittert, Gemurmel; Pfiff, zwei Polizei-Enten watscheln vor der Anklagebank herein, nehmen sie in die Mitte und führen sie nach rechts ab, die anderen schauen hinterher; „Next!“ mit Hammerschlag. `names=a,b,c` (Angeklagte aus dem Chat, 3 bis 5; ohne Namen 3 ohne Schild), `guilty` (Nummer, 1 = erste, oder Name; sonst zufällig unter den Genannten, bei nur einem Namen – etwa wer `!court` allein tippt – unter allen drei auf der Bank), `verdict` (Urteil, „Guilty!“), `judge` (Name am Richterpult), `by` (wer den Befehl gab: mit Namen wird er Richter, ohne Namen steht er selbst vor Gericht), `outfit`, `volume`, `t`. Namen auch durch Leerzeichen getrennt und mit `@`. Streamer.bot: `!court [@a @b …]` und `!assembly [@a @b …]` setzen die URL (`by=%user%&names=%rawInputUrlEncoded%`) und blenden die Quelle ein. Startet beim Laden | ~15s |
| `effects/duck-greet.html` | Begrüßungs-Ente (`js/duck-greet.js`, `js/duck-stage.js`): wer sich mit `!outfit` ein Outfit ausgesucht hat, bekommt bei der **ersten Chat-Nachricht im Stream** eine kleine Ente in diesem Outfit – fällt unten herein, federt, nickt zweimal mit Namensschild, quakt (WebAudio), hüpft und fällt unten wieder aus dem Bild – ohne seitlich zu laufen, damit sie keiner anderen Ente in die Quere kommt. Läuft unten die Outfit-Parade (sie meldet sich über `/api/fx/ducks/parade?sec=`, auch die Dauerschleife in BRB/Start), landen neue Enten auf einem Sims oberhalb des Laufbands (`shelf`, 330 px) und ploppen dort weg, statt durch die Parade zu fallen. Bis zu drei nebeneinander auf festen Plätzen, der Rest wartet; ab fünf Wartenden geht es schneller. Zuschauer ohne Outfit bekommen keine Ente. Dauerhafte Browser-Source 1920×1080, holt die Begrüßungen selbst ab (`/api/fx/duckgreet/poll`); Streamer.bot-Aktion „Duck Greet“ mit Trigger „First Words“ ruft `/api/fx/ducks/greet?user=%user%` (je Zuschauer höchstens alle 3 h). Wer mit `!outfit` ein neues Outfit wählt, wird sofort im neuen Outfit begrüßt (höchstens alle 15 s). `x` Mitte der ersten Ente (220; über 960 reihen sich weitere nach links), `size` Höhe in px (180), `volume` (0.5), `shelf` (330), `test=Name:outfit,…` spielt sofort ab (`parade=1`: als liefe die Parade), `t` hält an | ~4,4s |
| `effects/duck-parade.html` | Outfit-Parade (`js/duck-parade.js`), Leinwand **1920×400**: alle Gummienten-Outfits (auch die aus dem Duck-Editor) watscheln als Laufband von rechts nach links, jede mit Schild „Name“ und darunter `!outfit <name>` in Gold, vorneweg ein Schild „Pick your duck – type !outfit <name> in chat“; an den Rändern weich ausgeblendet. Ohne `loop`: einmal alle Outfits in `t` Sekunden (60), danach leer – Streamer.bot `!outfits` zeigt die Quelle so lange und schreibt den Hinweis in den Chat. `loop=1`: endlos in gemischter Reihenfolge, nach jeder Runde wieder das Schild, `speed` px/s (70). `size` Höhe der Enten (110; kleinere Enten laufen bei `!outfits` auch langsamer, weil die Strecke für dieselben 60 s kürzer ist), `at` hält zum Prüfen an | 60s / endlos |
| `tools/duck-viewer.html` (Admin, `/app/tools/duck-viewer`) | Testseite: die neue 3D-Gummiente (`js/rubber-duck.js`: ein durchgehender, glatter Körper aus weich verschmolzenen Formen für Bauch, Brust, Hals, Kopf und Schwanz, Schnabel wie ein echter offener Entenschnabel – zwei gewölbte Schalen, die hinten im Mundwinkel zusammenhängen, am Kopf gleich breit aufeinanderliegend und nur zur Spitze hin leicht geöffnet, mit schmalen, gerundeten Lippen und einer zusammenhängenden Mundhöhle bis zum Kopf, am Kopf etwas breiter (von vorn kein Gelb im Mund) vom Gaumen über den Rachen zum Schnabelboden –, angelegte Flügel, aufgemalte Augen weit vorn am Kopf, Vinyl; Rumpf etwas breiter als hoch) groß und frei drehbar, mit Outfit-Auswahl: `none`, `thw` (blaue Uniform mit gelben Reflexstreifen, gelber Schutzhelm mit Kamm und THW-Schild, liegt eng auf dem Kopf), `police` (Uniform, Mütze mit Schirm und Stern, Stern auf der Brust), `fire` (Uniform mit gelb-silbernen Streifen, Silberhelm mit Kamm und Nackenschutz), `batman` (graues Kostüm, Maske mit Ohren, Umhang, Gürtel, Brust-Emblem), `superman` (blaues Kostüm, roter Umhang und Höschen, Gürtel, S-Schild), kurzer Umhang mit Kragen am Nacken (dort, wo die Maske endet) über den Rücken, auch in der Mitte direkt am Kragen ansetzend und vor der Schwanzspitze endend, flattert im Wind (`RubberDuck.flutter`: im Party-Regen je nach Fallgeschwindigkeit, in der Messer-Ente leicht, im Viewer per Wind-Regler); Uniformen und Brust-Embleme als Farbzonen bzw. Projektion direkt auf dem Körper (liegen auf, folgen der Wölbung) – ziehen, Pfeiltasten, Mausrad bzw. +/−, Knöpfe „Reset view“, „Auto-rotate“, „Pink duck“, Outfit-Auswahl, Wind-Regler für den Umhang | — |
| `tools/car-gallery.html` (Admin, `/app/tools/car-gallery`) | **Model gallery**: jedes 3D-Modell auf dem Server (Autos im Regen und Rennen, Kulissen der Strecken, heruntergeladene Kandidaten, Modelle aus den Sketchfab-Notizen), mit Filter nach Art und „Keep“. Eigene Gruppe „PUBG vehicles“ für die in der PUBG vehicle search angehakten Vorbilder. Jede Kachel zeigt ein Vorschaubild, das die Seite einmal aus dem Original rendert und unter `data/model-thumbs/` ablegt. Danach lädt sie schnell. Ein Klick öffnet das Original zum Drehen. „Delete all not kept“ verschiebt alles ohne Haken nach `data/model-trash/<Zeit>/` (wiederherstellbar), nimmt Autos aus Katalog und Car-Picker-Auswahl und Kulissen aus dem Katalog (plus `off.json`). API `/app/api/models…`, Logik `fx/model_sort.py`. Darunter die Quellen von Strecken-Modellen und Motorklängen. |
| `tools/explosion-preview.html` (Admin, `/app/tools/explosion-preview`) | **Explosion preview**: Vorarbeit für die neue WebGL-Explosion „Burst“. 25 fertige Animationen liegen als Bild-Atlanten in `assets/effects/flipbooks/` (Liste `manifest.json`): 14 realistische Explosionen, Feuerbälle, Flammen und Rauch von Unity Labs sowie 11 Pixel-Effekte von CodeManu und BenHickling, alle CC0. Ein Klick auf die Bühne löst das gewählte Effekt an der Stelle aus, Leertaste in der Mitte. „Play all“ zeigt alle nebeneinander in Schleife. Größe, Tempo und Hintergrund sind einstellbar, die WebGL-Extras (Lichtblitz, Druckwelle, Funken, Rauch, Wackeln) einzeln abschaltbar. Gezeichnet wird mit vormultipliertem Alpha, damit es auch auf durchsichtigem OBS-Grund leuchtet. |
| `tools/car-picker.html` (Admin, `/app/tools/car-picker`) | Auswahl der Auto-Modelle für den Regen: Kandidaten je Marke (BMW, Porsche, Volkswagen, Audi, Mercedes-Benz, Ferrari, Lamborghini, dazu Wunsch-Modelle wie Koenigsegg, Mitsubishi und andere) aus der Sketchfab-Suche, nur frei herunterladbare ohne „NoDerivatives“, die 30 beliebtesten je Marke, ohne weiße Rohmodelle, Texturen-Pakete und Druckmodelle (Sketchfab-Details: mindestens 4 Materialien, Texturen oder viele Materialien, Kategorie Autos) (`assets/cars/candidates.json`), mit Vorschaubild, Urheber, Lizenz (nicht-kommerzielle gelb), Dreiecken und Link zur 3D-Ansicht auf Sketchfab. „Preview“ öffnet ein Modal mit der 3D-Ansicht in unserer Darstellung (Glas-Korrektur wie im Regen; drehen, zoomen, Kamera-Knöpfe, „Keep“ direkt im Modal): der Server holt das Original beim ersten Mal von Sketchfab (`fx/sketchfab.py`, Token `Sketchfab API Token` in `.secrets` oder `SKETCHFAB_API_TOKEN`, Cache `data/car-cache/<uid>.glb`, GET `/app/api/cars/preview/<uid>.glb`, nur Admins). „Keep“ speichert sofort (`data/car-picks.json`, GET/POST `/app/api/cars/picks`, nur Admins); schon eingebaute BMW gelten als behalten, bis man sie abwählt. Filter je Marke, „Only kept“ und „Only with interior“; je Kachel Hinweis Innenraum ja/nein aus der Vermessung (`scripts/scan_car_candidates.py` lädt jeden Kandidaten einmal und misst mit `fx/glb_scan.py` ohne Zusatzpakete: Innenraum an Namen oder ≥ 4 % der Punkte im Kabinenkern; dazu die Räder: Reifen-Material gefunden, vier Räder trennbar, im Modell eingeschlagen oder nur auf einer Seite (halbes Spiel-Modell); Ergebnis `data/car-scan.json`, GET `/app/api/cars/scan`) Aufbereiten der behaltenen Modelle lokal mit `python3 scripts/build_car_rain.py [--only <uid> …] [--tris <max>] [--race-only]` (Standard: volle Originalgeometrie, Texturen bis 2048 px; `--tris <max>` nur, falls ein Modell bewusst vereinfacht werden soll; beim Neubau bleibt die Fahrtrichtung erhalten; je Auto entsteht zusätzlich `<uid>.race.glb` mit Texturen ≤ 256 px und unveränderter Geometrie für Car Race, Katalogfeld `raceBytes`, URL `api/fx/cars/model/<uid>.race.glb` mit Rückfall auf das volle Modell; `--race-only` baut nur diese Renn-Versionen für alle Katalog-Autos nach). | — |
| `tools/car-viewer.html` (Admin, `/app/tools/car-viewer?model=<Modell>`) | Großansicht eines Auto-Modells in voller Qualität (Original von Sketchfab über `/app/api/cars/preview/<uid>.glb`, sonst die leichte Fassung aus `assets/cars/` für den Regen) bildschirmfüllend: Modell wählen, ziehen dreht, Mausrad bzw. zwei Finger zoomen, Pfeiltasten und +/−, Kamera 3/4, Seite, Front, Heck, oben; Urheber und Lizenz unten; aus der Übersicht über „View large“; Beleuchtung aus `js/car-stage.js` (Studio-Raum `js/vendor/three-r128-RoomEnvironment.js` als Spiegelumgebung, ACES-Belichtung, wie der model-viewer), gilt auch für Car-Picker-Vorschau und Übersicht | — |
| `tools/car-editor.html` (Admin, `/app/tools/car-editor?car=<Schlüssel>`) | Car editor je echtem Modell: Anzeigename, „In the random mix“, Farbsets mit Gewicht (kompakte Liste mit Farbfeldern, ein Klick zeigt das Set, „Edit“ öffnet einen Dialog über der Vorschau, in dem Lack, Felge, Gewicht und Bereichsfarben live mitfärben; je Set Lack oder „Original colour“, eigene Bereichsfarben; `paints: [{c, w, z?}]`; Felgen sind der Farbbereich „Rims“ (id `rim`) wie jeder andere – ältere Einstellungen `rimParts`/`rim`/Felge je Set rechnet der Editor beim Laden um, aus Felgen gebaute Räder werden dabei als `wheelParts` übernommen), Farbbereiche („Colour zones“: Name, Grundfarbe, Oberfläche Matte/Satin/Gloss/Shiny/Chrome/Glass/Carbon matt/Carbon glänzend (Carbon: Köper-Gewebe 2×2 als erzeugtes Muster in Autogröße, ~3 mm Bündel, unabhängig von den Modell-UVs; die Farbe tönt das Gewebe, ohne Farbe fast schwarz; „Carbon (shiny)“ mit Klarlack-Glanz; alle Oberflächen außer Glass sind deckend, auch auf Scheiben; deckungsgleiche Doppel-Teile werden mitgefärbt; Glass bleibt durchsichtig, Deckkraft per Regler „Opacity“ 5–100 % (`o`), die Farbe tönt: getönte Scheiben, farbige Lampengläser; Schalter „Click through glass“ aus = durchsichtige Teile wählbar) – bei Chrome ist die Farbe nur die Tönung, sie wird aufgehellt, sonst spiegelt das Metall schwarz; die Textur bleibt als Struktur erhalten (Graustufen, auf mittlere Helligkeit normiert, mal Bereichsfarbe), „Flat colour“ ersetzt sie durch reine Farbe (`flat`), „Pick parts“ – z. B. Innenraum schwarz, Zierleisten Chrom; ein Teil gehört zu genau einem Bereich, Bereiche gewinnen gegen Lack und Felge; „Same part on all wheels“ (Standard an): ein Klick auf ein Radteil nimmt an jedem anderen Rad das baugleiche Teil an derselben Stelle mit (Gegenseite gespiegelt); `zones: [{id, name, c, f, parts}]`), Burnout und Car overview ziehen ein ganzes Set, Vorschau mit Lenkeinschlag der Vorderräder, Kamera-Knöpfe; links ziehen dreht, rechts/Mitte oder Shift + links ziehen verschiebt die Ansicht (auch im Car viewer und in der Picker-Vorschau), Mausrad zoomt (bis dicht ans Auto heran); Drehen und Zoomen beziehen sich auf die Stelle am Auto in der Bildmitte, die Kamera-Knöpfe holen die Gesamtansicht zurück, „Bottom“ schaut unters Auto (Boden wird dann ausgeblendet, auch per Drehen nach unten); gewählt wird nur mit Linksklick, auch durch Scheiben hindurch. Lack geht automatisch ans erkannte Lack-Material, einzelne Teile färbt man über Farbbereiche; ältere eigene Lackteile (`paintParts`) rechnet der Editor beim Laden in den Farbbereich „Paint“ (id `paint`) um (Lackfarbe je Set wird dessen Bereichsfarbe); „Split a part“: ein zu grob zusammenhängendes Teil anklicken (z. B. Felge samt Nabe), es zerfällt an harten Kanten in seine Stücke – hat das Teil keine Nähte oder ist jedes Dreieck einzeln gespeichert (Trolza-Bus), wird nach Flächenrichtung getrennt (Knick über 35°: Seitenwand, Dach, Front, einzelne Scheibenfelder); scheitert auch das (sehr große Netze wie der Caterpillar-Rahmen), zerfällt es in seine zusammenhängenden Stücke (bis 1000) (`splitParts`, Stücke `<Teil>.<n>`; Auswahlen auf dem ganzen Teil gelten für alle Stücke), „Join split parts“ macht es rückgängig; findet „Split a part“ keine Nähte, sagt der Editor warum (eine glatte zusammenhängende Fläche) – vorher wird noch fein getrennt (Knick ab 15°, Textur-Inseln), nur wenn alle bisherigen Stufen scheitern; „Cut a part“: Teil anklicken, dann zwei Punkte – das Teil wird gerade entlang dieser Linie (so wie die Kamera sie sieht) zerschnitten, rote Punkte/Linie zeigen den Schnitt, Esc bricht ab; Stücke heißen `<Teil>|a`/`<Teil>|b` und lassen sich weiter schneiden (`cutParts: [{key, p: [nx, ny, nz, d]}]`, Ebene in Modell-Koordinaten, Auswahlen auf dem ganzen Teil gelten für alle Stücke; „Join split and cut parts“ nimmt Splits und Schnitte zurück); Plaketten, deren Motiv nur in der Textur steckt (z. B. das Pferd hinten am SF90 Spider), lassen sich nicht zerlegen – ihr Rand wird automatisch ausgeschnitten; Teile werden in zusammenhängende Stücke zerlegt (bei über 400 Stücken, z. B. Profilklötzen, werden sich berührende zusammengefasst – so sind die sechs Ural-Reifen einzeln wählbar; Auswahlen auf das ganze Netz gehen auf alle Teile über), Low-Poly-Modelle mit einem Netz und Atlas-Textur zusätzlich nach Textur-Inseln (Scheinwerfer, Kennzeichen einzeln wählbar); **Räder** werden nach ihrer Form erkannt, ohne Teilenamen (`GlbFix.findWheels` in `js/glb-fix.js`: rundes Teil am Boden mit Gegenrad auf der anderen Seite; was mittig sitzt oder einen Kranz bildet, rollt; Bremssättel und Fahrwerk stehen; die vorderste Achse lenkt; Ersatzräder am Heck zählen nicht), gilt überall als Standard, solange keine Teile von Hand gewählt sind; findet die Form nichts, greift die Suche nach Namen. „Detect wheels“ zeigt das Ergebnis farbig (orange = rollt, grün = rollt und lenkt, blau = lenkt nur, pink = steht im Rad, gelb = unsicher), ein Klick schaltet ein Teil an allen Rädern zwischen rollt und steht um, „Done – use these wheels“ übernimmt (unverändert = bleibt automatisch, es werden keine Teile gespeichert). „Wheel check“ → „Check all cars“ prüft alle Autos und listet Good/Check/No wheels mit Grund, Auffällige zuerst. „Find rims“ bei den Farbbereichen füllt „Rims“ mit den erkannten Felgen (ohne Reifen und Bremsscheiben; Teile anderer Bereiche bleiben dort). Unter „Pick wheels by hand“ (startet mit dem erkannten Stand; vergessene Bremsscheiben drehen automatisch mit, außer sie stehen in den Achsteilen) gibt es zwei getrennte Auswahlen, ein Teil darf in beiden sein: „Pick rolling parts“ (dreht beim Fahren: Reifen, Felgen; `wheelParts`) und „Pick steering parts“ (geht beim Lenken mit: Vorderreifen, -felgen und Bremssättel; `steerParts`); ein Rad lenkt, sobald eines seiner Teile lenkt, nur lenkende Teile drehen nicht mit; ohne lenkende Teile lenkt die vorderste Achse; Farben grün = rollt und lenkt, orange = rollt, blau = lenkt; „Smooth wheel shading“ (`smoothWheels`) schattiert alle Radteile weich (Normalen gleich liegender Ecken gemittelt, Kanten über 50° bleiben) – für flach schattierte Räder, die jede Facette zeigen; sie werden nach Lage zu Rädern gruppiert (Seite, dann Achse) und drehen/lenken allein (`wheelParts`, automatische Räder dann aus; „Automatic wheels“ zurück) – für Trucks mit mehreren Achsen oder wenn Haube/Kotflügel mitdrehen; in der Rückfallstufe nach Namen werden Räder je Seite an den Lücken entlang der Länge getrennt (jede Achse einzeln), gelenkt wird nur die vorderste; automatisch hängen nur ganze Teile am Rad, die überwiegend im Rad liegen oder Reifen/Felge heißen (keine Schnitte durch Karosserie, Haube, Radkasten; nur Modelle aus 1–3 Netzen werden geschnitten, und dann nur das Rad-Netz); gewählte Felgen (`rimParts`) färben nur und bilden die Räder erst, wenn die Form-Erkennung nichts findet; im Editor werden Teile dafür nicht zusammengefasst, „Paint replaces the original paint texture“ (`texOff`), „Set turned front wheels straight“ abschaltbar (`straight`; stellt nur im Modell sichtbar eingeschlagene Räder gerade, ohne Haken bleiben sie wie modelliert – Räder werden in beiden Fällen erkannt, drehen und lenken). „Needs rework“ markiert ein Auto zum Nacharbeiten, mit ankreuzbaren Problemen (fährt rückwärts, Scheiben, Räder, zu dunkel, Logo, Teile fehlen, zu grob, Größe, Lack nicht färbbar, raus aus dem Regen) und einer Notiz; gespeichert im Fahrzeug (`rework`, `issues`, `note`), in der Car overview als Hinweis und Filter „Needs rework“. Lack = erkanntes Lack-Material (Name paint/body/… oder flächengrößtes farbiges Material), Felgen = Felgen-Materialien oder Lack-Stücke in den Rädern. Abschnitt „Race stats“ (`race`: `on`, echte Werte als Zahlenfelder `vmax` km/h 30–420, `acc` 0–100 km/h in s 1,5–60, `hp` 20–2000, `kg` 300–40000, `grip` Kurvenhaftung in g 0,2–5, `brake` Bremsverzögerung in g 0,3–6, `drive` FWD/RWD/AWD, `len` 0,5–20 m, `engine` Motorklang – „Engine sound“ mit „Play“ (Anlassen, zwei Gasstöße, einmal durch die Gänge, Leerlauf), Arten i4/t4/i6/f6/v6t (Biturbo-V6: Ferrari 296 GT3, RS5)/v8m/v8f/v8t (Biturbo-V8: RS6, AMG, M5)/v10/v12/f1/dsl/ev, geschätzt je Katalog-Schlüssel bzw. Name; Klangbank neu bauen: `python3 scripts/build_engine_sounds.py` (Freesound CC0/CC BY, Quellen in `assets/sounds/engines/CREDITS.md`, Hintergrund `docs/engine-sound-research.md`, Prüfung `node scripts/check_engine_audio.js`; Abhören in der Engine sound lab), „Takes part in races“, „Reset to estimate“): ohne gespeicherte Werte zeigt der Editor die Schätzung – je Katalog-Schlüssel aus der abgesegneten Tabelle, sonst nach Fahrzeugklasse (`js/car-race-stats.js`) –, neben jedem Feld steht „est. …“; leere/ungültige Felder fallen auf die Schätzung zurück; alte 1–10-Felder (`power`, `speed`, …) werden beim Lesen verworfen; gespeichert werden nur Abweichungen von der Schätzung (plus `on: false`), ohne Abweichung entfällt `race`. Abschnitt „Sound“ (`js/car-sound-editor.js`; die Automatik schneidet Bereiche oft falsch): „Recording“ wählt eine Quell-Aufnahme (zuerst die der Motorart, dann „Other engine types“; „(automatic)“ = die, die das Auto sonst bekommt; Titel/Autor/Lizenz darunter), „Play recording“/„Stop“, Wellenform + gemessene Drehzahl (pinke Linie) auf einem Canvas mit Zoom und „View“-Regler; Abschnitte „Idle loop“, „Rev-up (on throttle)“ (mit „RPM at start/end“), „Lift off / overrun“ (dito), „Start-up“ und optional „Rev limiter“ je mit Haken, Start/End in s und „Play“ (Leerlauf/Begrenzer als nahtlose Schleife 3 s), Marker ziehen (Drehzahl an der Marke wird aus der Messung übernommen, danach von Hand änderbar) oder per Tastatur (Canvas fokussieren: ↑/↓ Marker wählen, ←/→ 0,01 s, Shift 0,1 s, +/− zoomen); Vorschläge der Automatik aus `assets/sounds/engines/src/<id>.json`; „Engine and gears“: Leerlauf, Begrenzer, Gänge, Schaltdrehzahl (folgt dem Begrenzer, solange nicht geändert), Gangsprünge je Gang (1,00–3,00), Begrenzer Hard cuts/Soft/Off + Schnitte je s, daneben „auto …“; „Gear simulator“ mit den Race stats des Autos (Endtempo, 0–100) und der Laufzeit-Stimme samt Entwurf: Accelerate 0–100 (dann bremsen), Accelerate to top speed, Hold throttle (Gang bleibt → Begrenzer), Lift off, Shift up/down (Gang bleibt dann von Hand), Rev in neutral, Stop engine, Anzeige Drehzahl (Balken), Gang, km/h; „Reset to automatic“. Gespeichert nur Abweichungen als `sound: {src, idle: [t0, t1], sweep: {t0, t1, rpm0, rpm1}, lift: {…}, start: [t0, t1], limiter: [t0, t1], idleRpm, redline, gears, shiftRpm, steps: [Gänge − 1], limitStyle: off|hard|soft, limitHz}` (Zeiten in s der Quell-Aufnahme; Aufnahme + Abschnitte erst, wenn man dort etwas tut; ein abgewählter Vorschlag = `null`; geprüft in `fx/car_models.py`); `js/car-engine-audio.js` nimmt es für das Auto überall (Car Drive eigenes Auto + Gegner, Overlay, Engine sound lab, „Play“ bei Race stats): markierter Hochlauf/Abfall granular wie die Bank-Stücke (Drehzahl-Zuordnung aus der Messung, auf die eingegebenen Drehzahlen gestreckt), Leerlauf/Begrenzer als Schleife (Begrenzer-Aufnahme übernimmt, solange er arbeitet), Anlassen als Einmal-Klang; Quell-Aufnahmen (≤ 30 s, Mono-MP3 64 kbit/s, 22 Stück, ~5 MB) baut `python3 scripts/build_engine_sources.py`. Abschnitt „Driver“: Gummiente (`js/rubber-duck.js`) als Fahrer im Auto – „Show driver“ zeigt sie in der Vorschau, „Place driver (click the seat)“ setzt sie auf die angeklickte Stelle, Regler mit Zahlenfeldern (0,5 cm / 1°) für Forward/back, Left/right, Height, Size, Turn, Tilt (±30°) und Lean (±30°), „Move“/„Rotate“ zum Ziehen der Ente im 3D-Bild (Kamera steht dabei still; Tastatur: Pfeile vor/zurück und seitlich, Shift = 5×, Bild auf/ab Höhe, Q/E drehen, Esc beendet), „Auto place“ nimmt wieder die Schätzung (Lenkrad, sonst Frontscheibe: linker Sitz dahinter, Ente füllt die Kabine: Kopf knapp unters Dach und mittig ins Seitenfenster, mindestens ~0,55 m, zur Tür in der Hülle; offenes Cockpit: Kopf über dem Rand); gespeichert als `seat: {x, y, z, s, r, p, l}` in Auto-Koordinaten (p = Neigung, l = seitlich; ältere Sitze ohne p/l gelten weiter); „Walls“: linke/rechte Wand, Rückwand, Frontwand, Dach je mit Haken und Regler (cm) – jenseits davon wird die Ente nicht gezeichnet (guckt nicht seitlich, hinten oder oben heraus), die Wände sind als farbige Flächen zu sehen, solange im Abschnitt gearbeitet wird; „Auto walls“ setzt sie aus der Kabine (Türinnenseiten, Frontscheibe, Rückwand, Dach); gespeichert als `seat.clip: {l, r, b, f, t}` (Auto-Koordinaten). Effekte, die Fahrer zeigen: `renderer.localClippingEnabled = true` und je Bild `ToyCars.updateDriverClips(scene)` (oder `ToyCars.updateDriverClip(ente)`) nach dem Bewegen der Autos (Front +x, links −z). Für Effekte: `ToyCars.seatOf(key)` → Sitz, `ToyCars.addDriver(car, key, {color, outfit})` → Ente als Kind des Autos (Kopie aus `ToyCars.build`), ändert weder Teile noch Radgruppen. Speichern global, sofort live (`data/car-vehicles.json`, POST/DELETE `/app/api/cars/vehicles`, Script `/api/fx/cars/custom.js`) Farbsets haben einen Namen (Feld `n`, bis 30 Zeichen, im Dialog oben; leer = „Set n“), angezeigt in der Liste, in der Farbset-Auswahl von Car Drive und als Tooltip in der Galerie. Abschnitt „Wheels (preview)“: Schalter „Wheels turn (driving)“ lässt alle Radgruppen rollen (auch falsch gebaute, damit man sieht, was mitdreht), dazu der Regler für den Lenkeinschlag. Jedes Rad dreht um seine echte Achse: Mitte und Richtung kommen aus dem äußeren Reifenring (schmalste Richtung, auch bei modelliertem Sturz wie beim E30 M3/M2), überall gleich (Editor, Car Race, Car Drive, Burnout); Bremssättel („Caliper“/„Calliper“) drehen nicht mit; gewählte Radteile, die weder rund sind noch in einem Rad liegen, bilden kein eigenes Rad mehr. In Car Drive dreht das Rad im Bild höchstens ~17° je Bild (sonst Wagenrad-Effekt bei Tempo). Race stats: Feld „Steering lock (°)“ (10–60°, gilt für Car Drive und den Wendekreis in engen Kehren des Chatrennens; die Lenkvorschau reicht bis zu diesem Winkel); Feld „Drift (0–1)“ (Driftfreude, Schätzung aus Antrieb – Heck 0,6, Allrad 0,4, Front 0,2 –, Leistungsgewicht ±0,25, Radstand ±0,1, Rennwagen mit Abtrieb −0,25, F1/Bus/Lkw 0,1, Spaß-Autos hoch; gespeichert nur als Abweichung; Car Drive: Heck, Handbremse, Gegenlenken; Chatrennen: etwas schneller durch Kehren, etwas mehr Abfluggefahr). | — |
| `tools/engine-sound-lab.html` (Admin, `/app/tools/engine-sound-lab`) | Engine sound lab: Motorklänge (`js/car-engine-audio.js`) abhören – Motorart oder Auto (Katalog-Schlüssel, wählt Art und Aufnahme wie im Rennen) und Aufnahme (Hochlauf) wählen; „Manual“: Drehzahl + Gas per Regler, „Gearbox“: Tempo + Gas mit Gangmodell; Knöpfe Rev (Gasstoß im Stand), Accelerate 0–100 (Vollgas durch die Gänge), Lift off (Schub mit Knallen), Shift up (Drehzahlsprung + kurze Lastpause), Hold throttle (Vollgas bis Höchsttempo – im obersten Gang bei 90–95 % des Begrenzers, ohne Begrenzer), Hit limiter (Vollgas ausgekuppelt: Begrenzer; im Manual-Modus auch Drehzahl-Regler ganz oben mit Gas über 50 %); Vergleich „Old sound“ (nur Drehzahl-Schleifen) und „Background car“ (leichtere Stimme); Anzeige Drehzahl/Gang/Last, Ebenen-Anteile (Leerlauf, Hochlauf, Schub, Ladedruck) und gespielte Dateien/Aufnahme. Klangaufbau: Gasgeben spielt einen echten Hochlauf-Mitschnitt granular ab (Position folgt der Drehzahl, Körner zyklus-synchron), Gas weg einen Abfall-Mitschnitt, unten eine Leerlauf-Schleife; Begrenzer (Kraftstoff-Schnitte je Motorart 10–20 / s, Diesel weicher Regler 5 / s: Pegel-Einbruch + kurz tiefere Tonhöhe, manche Arten knistern) nur, wenn er hingehört (Stand/ausgekuppelt, Gang gehalten, Übertempo) – beim Beschleunigen wird vorher hochgeschaltet (92–97 % je Art); bei gleichbleibender Drehzahl langes Fenster mit zufälligen Sprüngen, Drehzahl-Wackeln und Ansaug-/Auspuffrauschen gegen hörbare Wiederholung; Anzeige „Rev limiter“ (`v.info().limiter`); Übergabe zwischen Aufnahmen: oben wird das eigene Stück gestreckt (bis 1,35 ×, Flat-6 1,75 ×, Klangfarbe per Filter ausgeglichen), statt eine fremde Motorart zu leihen – wo die Aufnahme doch wechselt, über ±15 % Drehzahl überblendet, Pegel und Helligkeit an der Übergabe angeglichen; Flat-6 (Porsche) nur aus Porsche-Aufnahmen, Diesel mit tiefem, leisem Lader-Rauschen statt Turbo-Pfeifen (Hintergrund `docs/engine-sound-research.md`); „Automatic (by car …)“ nimmt auch den im Car editor („Sound“) gespeicherten Motorklang des Autos (über `/api/fx/cars/custom.js`), eine gewählte Aufnahme spielt ohne ihn | — |
| `tools/car-drive.html` (Admin, `/app/tools/car-drive`) | Car Drive – das Car Race selbst fahren, im Browser (Vollbild-Knopf), Logik `js/car-drive.js`, Fahrphysik `js/car-drive-phys.js`, Strecken-Kulisse `js/car-track-scene.js` + Themen `js/car-track-themes.js` (dieselbe Kulisse wie im Overlay: Stadion/Wald/Alpen/Küste/Industrie mit Himmel, Licht, Nebel und optischem Höhenprofil; gleiche Fahrbahn, Curbs, Auslauf und Begrenzung aus `js/car-track-surface.js`, gleiche Kiesbett-/Leitplanken-Regeln; Autos fahren auf Geländehöhe und neigen sich mit, die Fahrphysik bleibt 2D; Verfolger-, TV- und Umschau-Kamera bleiben über dem Gelände; Bremsspuren und Qualm liegen auf dem Gelände). Menü: Auto aus dem Katalog (Suche), Farbset aus dem Car editor, Strecke (die fünf Car-Race-Kurse), Gegner 0–7, Runden 1–5 (Standard 2), Gummienten-Fahrer an/aus; letzte Auswahl bleibt gemerkt. Vor dem Start lädt ein Fortschrittsbalken die vollen Modelle (`api/fx/cars/model/<uid>.glb`, je Auto `ToyCars.mergeForRace`; Gegner bevorzugt kleinere Dateien, ein Modell je Gegner; scheitert ein Modell, fährt eine Kiste). Steuerung Tastatur: `W`/`S` bzw. Pfeile Gas/Bremse, Rückwärtsgang wie im Rennspiel (vorwärts bremst `S` bis zum Stand, `S` gehalten fährt dann rückwärts bis 5 m/s ohne Nitro – auch aus Kies/Gras; rückwärts bremst `W` bis zum Stand, dann geht es vorwärts; HUD zeigt „R“; Gamepad genauso mit LT/RT), `A`/`D` bzw. Pfeile lenken (weich), `Leertaste` Handbremse, `Shift` Nitro (ein kurzer Schub je Runde), `R` zurück auf die Strecke, `C` Kamera, `M` Ton an/aus, `Esc` Pause (Weiter, Neustart, Menü, Ton an/aus + Lautstärke); Gamepad (Standard-Belegung): RT Gas, LT Bremse, linker Stick lenken (Totzone, feinfühlig um die Mitte), A Handbremse, B Nitro, Y Kamera, Start Pause; in Menüs Steuerkreuz + A. Fahrphysik: Einspurmodell ohne Physik-Engine – Antrieb, Endtempo, Bremse, Haftung und Masse aus den Race stats (`CarRaceStats.of` → `CarRaceSim.stats`, gleiche Spielzeug-Größen wie die Gegner, Runde ~65–75 s, Kart ~35 s), Lastwechsel, Heckantrieb übersteuert unter Gas, Frontantrieb untersteuert, Handbremsen-Drift, Driftfreude je Auto (Race stats `drift`: hoch = Heck etwas lockerer, Seitenkraft hinten fällt über dem Maximum nur sanft ab – Rutschen lässt sich halten –, Handbremse dreht williger, mehr Einschlag fürs Gegenlenken; niedrig = Heck hält mehr; kein automatisches Einfangen oder Gegenlenken – das macht der Spieler), Kies/Gras bremsen und holpern, Leitplanke federt weich zurück (Tempoverlust), Wanken/Nicken, Räder lenken und drehen. Gegner fahren in der Car-Race-Simulation (Ideallinie, `opts.maxTime` für bis zu 5 Runden), der Spieler nicht; Kontakte Auto ↔ Auto wie ein Crash statt Flipper: Grundfläche je Auto als Rechteck aus Modell-Länge/-Breite (Trennachsen-Test, `CarDrivePhys.collide`/`stepContacts`, Teilschritte ≤ 0,3 m – man fährt nie durch einen Bus/Laster, auch langsam oder rückwärts nicht), kaum Rückprall, Tempoverlust nach Aufprall und Massenverhältnis (schwere Autos bewegen sich kaum, leichte werden geschoben), Stoß im Kontaktpunkt dreht das Auto (Treffer hinten außermittig = Dreher), danach kurz weniger Haftung/Lenkung; flaches Schrammen gleitet mit Reibung ab; kein Ausfall. Es reagiert nur das eigene Auto (solo bekommt die KI den Gegenstoß über `sim.hit(i, dv, dLat, spin)` ab – Tempoverlust, Seitenschub, ein harter Treffer kann sie drehen –, und die Solo-KI sieht das Spielerauto als Hindernis über `sim.setObstacles([{s, d, v, len, w}])`: sie fährt nicht auf, lenkt nicht seitlich hinein und überholt außen herum; ohne Hindernisse rechnet die Sim bitgleich wie im Overlay. Schiebt ein Auto auf fester Bahn mich an, wirkt höchstens die halbe Haftung seiner Reifen und nur gut ein Drittel des Drehstoßs – ein Anstupser drängt, dreht aber nicht aus der Kurve; ein leichterer Schieber überträgt je Kontakt höchstens den Schwung eines echten Stoßes (reduzierte Masse × Anfahrtempo × (1 + e), danach nur noch weiches Drängen), dreht mich auch beim Crash nur zu gut einem Drittel, und die kurze Benommenheit nach einem Treffer (weniger Haftung/Lenkung) skaliert mit dem Massenverhältnis – ein Golf bringt einen Bus nicht mehr ins Driften; in Räumen/Chatrennen rechnet jeder Client sein Auto, auch gegen übernommene Autos; ausgeschiedene Autos (DNF) werden durchscheinend und sind kein Hindernis mehr – man fährt hindurch). Drängt oder rammt ein Auto auf fester Bahn (KI im Chatrennen, Fremdauto) das eigene, drückt es höchstens mit Masse × Haftung: ein leichteres bewegt einen Bus/Lkw kaum (keine Lagekorrektur, nur der begrenzte Stoß) und fährt, sobald es tiefer drinsteckt (> 0,45 m), durch (wie im Overlay); gleich schwere/schwerere drängen weich nach Massenanteil über mehrere Bilder ab (kein Ruck; Prüfung: Lkw von leichtem Auto 0,2 m statt 1,8 m, größter Versatz je Bild 3 cm). Kameras: Verfolger (Standard), Motorhaube, TV (Streckenkameras wechseln mit dem Auto); vor dem Start (Countdown, auch in Räumen und im Chatrennen) Umschauen: Maus/Touch ziehen kreist um das eigene Auto, Mausrad/Pinch zoomt (begrenzt), rechter Stick dreht, Hinweis „Drag to look around“; beim Start holt die Verfolgerkamera weich zurück (reduzierte Bewegung: sofort). Effekte (`js/car-drive-fx.js`): Bremsspuren der Hinterräder beim Rutschen/Handbremse (Ringpuffer 900 Stücke, verblassen in 14 s), Reifenqualm bzw. Staub im Kies/Gras (Sprite-Pool, Rand-Fade, bei reduzierter Bewegung kaum), auch bei Gegnern/Fremdautos (Rutschen aus Fahrt- gegen Blickrichtung geschätzt); Crash: Funkenregen + Splitter am Kontaktpunkt und Kamera-Ruck nach Aufprall/Masse, Schrammen: Funkenstrom (reduzierte Bewegung: kein Ruck, nur wenige Teilchen). Tempogefühl (nur Optik/Klang – Fahrphysik, Sim, Rundenzeiten unverändert; alles nach Tempo / Endtempo des eigenen Autos): Verfolgerkamera bei Tempo tiefer und näher, bleibt beim Beschleunigen etwas zurück und rückt beim Bremsen heran, Sichtfeld weitet sich bis +20° (Motorhaube +16°, Nitro etwas mehr), leichtes Neigen in Kurven, feines Rütteln nach Untergrund (Asphalt kaum, Randstein/Kies/Gras deutlich, Motorhaube etwas stärker); ab ~60 % Endtempo Fahrtwind-Streifen am Bildrand (ein Bildschirm-Viereck, weich zum Rand ausgeblendet) und eine Tempo-Vignette, Asphalt längs der Fahrtrichtung leicht verwischt, keine verwischten Felgen mehr (die Scheibe je Rad wirkte wie eine Platte, seit 2026-11-24 aus); an der Strecke Leitpfosten im Takt 12–20 m und Chevron-Tafeln an den Kurven-Außenseiten (hinter der Begrenzung, auch im Overlay; ohne zusätzliche Zeichenaufrufe); Fahrtwind- und Abrollgeräusch steigen mit dem Tempo (`CarRaceSound.wind`/`tyres`). Reduzierte Bewegung: kein Rütteln, Neigen, keine Streifen, keine Asphalt-Unschärfe, Kamera-/Sichtfeld-Änderungen deutlich schwächer. Ton (`js/car-race-sound.js`, Web Audio, startet nach der ersten Eingabe): Motor aus echten Aufnahmen je Motorart (`js/car-engine-audio.js`, Race stats `engine`; Drehzahl aus Tempo, Gas und Gangmodell, Anlassen in der Startaufstellung, Gasstöße im Stand mit W/Gas), die drei nächsten Fremdautos leiser nach Abstand mit Doppler (ohne Klangbank: erzeugter Motor wie bisher), Reifenquietschen, Kies-Rumpeln, Schlag an der Leitplanke, Blech-Crash nach Aufprallstärke (ab hartem Treffer mit Splittern), Schleifgeräusch beim Schrammen, Countdown-Piepen + Startton, Nitro, Runden-/Rekord-Jingle; Knopf unten rechts, Pause-Menü und `M`, Lautstärke/stumm in `localStorage` (`carDrive.sound`, `carDrive.volume`). HUD (Theme-Farben): Position, Runde x/n, aktuelle/letzte/beste Runde, Rundenrekorde (Klassen-Rekord je Strecke: schnellste Runde unter den Autos derselben Klasse – Everyday cars, Sports cars, Supercars, Race cars, SUVs & pickups, Buses & trucks, Fun cars; geschätzt aus Name, PS, Endtempo und Gewicht, im Car editor unter „Record class“ änderbar; solo: „Local record“ = lokaler Streckenrekord aus `carDrive.trackBest2.<Strecke>` mit Auto, dazu der Server-Streckenrekord nur zum Vergleich – Solo-Runden schreiben nie Server-Rekorde; Mehrspieler/Chatrennen: „Car record“ = Server-Bestzeit dieses Autos, „Track record“ mit Fahrer + Auto, „Your best“ = eigene Bestzeit der Strecke mit jedem Auto (angemeldet), Einblendung „NEW TRACK RECORD“ / „NEW CAR RECORD“ bei eigener geprüfter Rekordrunde), km/h (Spielzeug-Tempo auf die echte Höchstgeschwindigkeit hochgerechnet), Nitro-Anzeige; vor dem Countdown „WELCOME TO <Strecke>“ und „START YOUR ENGINES“ (wie im Overlay, das Feld gibt Gas; solo, Räume und Chatrennen), dann 3-2-1, Zielbildschirm mit Ergebnis; Streckenkameras (TV) im Abstand Länge/20 (40–60 m); Bestzeit je Auto + Strecke im Browser (`localStorage` `carDrive.best2.<Auto>.<Strecke>` (Schlüssel „2“ seit den langen Strecken, alte Zeiten zählen nicht)). Prüfung `node scripts/check_car_drive.js` (Beschleunigen, Bremsen, Runde je Strecke mit Autopilot, Kies, Leitplanke, Handbremse, Drift je Auto (Handbremse, Heck fängt sich bzw. bleibt quer, Schätzung), Nitro, Rückwärtsgang S/W inkl. aus dem Kiesbett, KI über 5 Runden auf der langen Coast, Kontakte: nie durch einen Bus quer/längs/rückwärts, Tempo weg, Stoßzahl < 0,2, Schrammen ohne Crash, außermittiger Hecktreffer dreht, schwer gegen leicht) Umschauen (Maus/Touch ziehen, Mausrad/Pinch, rechter Stick) geht in der Startaufstellung und im Rennen; ohne Eingabe pendelt die Kamera nach 2,5 s sanft zurück hinter das Auto (reduzierte Bewegung: sofort), der Hinweis steht nur in der Startaufstellung. Lenkung: Einschlagwinkel je Auto (Race stats `steer`, Grad; Schätzung Pkw 38°, Rennwagen 30°, F1 24°, Bus 56°, Lkw 48°, Krabby Patty 55°), im Stand voller Einschlag, mit Tempo so viel, wie die Haftung nutzen kann (kinematischer Winkel für den Grenzradius plus Schräglauf vorn) – nutzt in schnellen Kurven ~95 % der Kurvenhaftung; Haftungsverteilung leicht vorn; Lenkhilfe: die Vorderräder schlagen nie weiter ein als bis zum Haftungsmaximum über die Fahrtrichtung der Vorderachse (zu viel Einschlag würde nur rutschen) – sie begrenzt nur, lenkt nie selbst gegen (ohne Eingabe bleiben die Räder gerade), Gierdämpfung nach Radstand – auch lange Busse/Lkw untersteuern nicht (Prüfung: voller Einschlag nutzt ≥ 70 % der Haftung bei 8 und 14 m/s); schwere Fahrzeuge (Masse > 10) quietschen und qualmen erst bei deutlich mehr Schräglauf. Grashalme nah an der Kamera (`js/car-drive-grass.js`): gebogene Halme nur auf Gras (nicht auf Fahrbahn, Curbs, Kies, Sand, Asphalt, Höfen, Strand), Höhe und Dichte je Thema, wiegen im Wind und ducken sich unter dem Auto; die Dichte passt sich der Bildrate an. Minimap unten links (`js/car-drive-minimap.js`, Taste `N` / Gamepad Back): mitdrehend mit Ausschnitt um das eigene Auto, ganze Strecke oder aus – die Wahl wird gemerkt. Bewegungsunschärfe (`js/car-drive-blur.js`, Taste `B` oder im Menü, gemerkt; bei reduzierter Bewegung von sich aus aus): Ränder und Fahrbahn ziehen bei Tempo, Autos, Fluchtpunkt und Himmel bleiben ruhig. Vor dem Start werden Shader und Texturen hinter dem Ladebalken vorgewärmt (kein Hänger im Countdown). Realistisches Licht (`js/car-drive-light.js`, alle Strecken, Werte je Thema in `look`): Himmelsfoto als Umgebungslicht und Spiegelung, echte Sonnenschatten (Kulisse einmal je Rennen, Autos je Bild), natürlicher Rasen, Dunst; Grafikstufe im Menü „Graphics“ (Auto/Low/Medium/High, Auto passt die Stufe fürs nächste Rennen an die Bildrate an). In Mehrspieler-Räumen und im Chatrennen öffnet `Esc`/Start ein Menü ohne Pause; im Chatrennen lässt „Let AI drive“ (Taste `P`) die KI fahren, „Take the wheel“ übernimmt wieder – auch nach einem Verbindungsabbruch; Runden mit KI zählen nicht als Rekord, laufen aber im HUD weiter (Rundenzähler, Ziel, Ergebnis – Car Drive bleibt mit dem Overlay gleichauf). | — Treffer (`js/car-drive-phys.js`): echte Trägheit, Reifen greifen nach dem Stoß weiter, der Fahrer fängt das Auto ab (kein Komplettdreher bei normalen Remplern), Leitplanke drückt an der getroffenen Ecke, KI-Autos werden am Heck versetzt statt einen fertigen 360°-Dreher abzuspielen; Turbolader in Car Drive: Luftgeräusch mit träger Laderwelle (`CarEngineAudio` `Model.charger`) statt Sinus-Pfeifen, berechnetes Abblasen beim Gaswegnehmen (Vierzylinder manchmal mit Flattern), beim Schalten nur ein kurzes Pusten; Nitro als Gasstoß ohne Pfeifton; KI-Autos geben beim Kontakt sichtbar nach (Lage nach Masse geteilt, `giveHit`/`offStep`), statt hinter den Spieler gesetzt zu werden, Bild und Kontakt nutzen dieselbe Lage (`aiPose`), und jede neue Berührung ist hör- und sichtbar (`contactFx`: sanft = dumpfer Stoß, hart = Crash mit Splittern; auch KI gegen KI und Treffer von Mitspielern); Prüfung KI-Kontakte `node scripts/check_car_drive_ai.js`; Prüfung `node scripts/check_car_drive_contact.js`. Fahrgeräusche (`js/car-drive-sounds.js`): Crash, Leitplanke, Quietschen, Schrammen, Kies/Gras, Wind und Abrollen aus echten Aufnahmen in `assets/sounds/drive/` (CC0/CC BY, `CREDITS.md`, gebaut mit `scripts/build_drive_sounds.py`), Hall in der Kart-Halle; fehlen die Dateien, laufen die erzeugten Klänge weiter. Feine Oberflächen (`js/car-drive-detail.js`): Flecken und Risse im Asphalt, Normal Map im Rasen, Schmutz am Auto nach Ausritten, Abdunklung an Leitplanken und unter Autos, Lichtkegel in der Halle (ab Medium), Sonnenstrahlen (High); Staub, Steinchen und Halme an allen vier Rädern; HDR-Himmel für Licht und Spiegelung (`scripts/build_sky_env.py`). Motorklang der Verbrenner berechnet (`js/car-engine-synth.js` als AudioWorklet, Klangfarbe `assets/sounds/engines/synth-eq.json` aus `scripts/render_engine_synth.js`); Elektro, Autos mit eigener Aufnahme und Browser ohne AudioWorklet nutzen weiter die Aufnahmen. **Speicher und Bildrate:** Vor jedem Rennen werden die Autos früherer Rennen aus dem (Grafik-)Speicher entfernt (`ToyCars.release`). Bricht die Bildrate im Rennen unter 15 fps und unter die Hälfte des besten Werts ein, hält das Spiel Grafikkarte, Speicherzähler, Rechenzeit und den Zustand davor fest: Browser-Konsole, Debug-Panel (Taste I) und auf der Seite des Streamers `data/drive-logs/perf-<Tenant>.jsonl` (`POST …/api/fx/car-drive?cmd=perf`). |
| Car Drive Mehrspieler (`/drive/<code>`, Dienst `drive_ws.py`) | Zuschauer fahren gegen den Streamer. **Raum öffnen:** Knopf „Host multiplayer“ in Car Drive (Strecke + Runden aus dem Menü; der Streamer fährt als normaler Teilnehmer, Lobby zeigt Code, Link zum Kopieren, Fahrerliste, „Start race“, „Close room“) oder Streamer.bot: `GET /s/<token>/api/fx/car-drive?cmd=open&track=random&laps=3` (Antwort `say` = „Race me in Car Drive: https://stream-overlay.com/drive/<CODE> (…)“, `track` 0–4 oder `random`, `laps` 1–5; ein neuer Raum schließt den alten), `cmd=start` (Countdown 15 s; Strecke, Kulissen-Modelle und Autos laden hinter dem Ladebalken, Shader werden vorab übersetzt – sonst ruckelte der Start), `cmd=close`, `cmd=status`. Chat (Streamer.bot-Aktion „Car Race“, Befehl `!drive`): `!drive open [Strecke] [Runden]` (Strecke per Namensanfang `speedway`/`twister`/`hairpin`/`coast`/`kart`, sonst zufällig; Runden 1–5, Standard 2), `!drive start`, `!drive close` – nur Kanal/Mods; `!drive link` für alle (Link des offenen Raums); `!drive` ohne Zusatz bleibt „welches Auto fahre ich im Chat-Rennen“. Ein Raum je Tenant, Code aus 6 Zeichen, max. 8 Fahrer. **Testraum:** `/drive/TESTME` ist immer offen und ohne Anmeldung fahrbar (Gast „Guest 1234“ mit Cookie, id `guest-…`, alle Autos wählbar; gilt nur im Testraum – andere Räume und das Chatrennen verlangen weiter den Twitch-Login) (Admin-Tenant, Speedway, 2 Runden – umstellbar mit `GET /internal/test?track=0–4&laps=1–5` am WS-Dienst, nur in Lobby/Ergebnis –, unabhängig vom normalen Raum, auch nach einem Neustart des Dienstes): startet von selbst 10 s nach dem letzten Beitritt bzw. 20 s nach dem Ergebnis, solange jemand verbunden ist, und speichert weder Ergebnis noch Coins noch Rundenrekorde. **Zuschauer:** `/drive/<code>` = dieselbe Seite im Zuschauer-Modus (ohne Widget-Token; Skripte/Katalog/Modelle über `/drive/a/…`), „Sign in with Twitch“ ohne Scope (nur ID + Name, signiertes Cookie `obskit_drive`, getrennt vom Streamer-Login; Callback über `/app/oauth/callback`), Auto aus der eigenen Garage (`fx_race_garage`) oder ein ausgelostes Zufallsauto; die Liste zeigt alle übrigen fahrbaren Autos gesperrt mit Preis („locked · !buy for 900 coins“, Preise kommen mit dem Ticket als `prices`); der Streamer selbst (Twitch-ID = Owner des Tenants) darf auf der Seite jedes Auto fahren (`all: true`, Ticket ohne Garage-Grenze), immer volle Grafik (Originalmodelle, volle Auflösung; die frühere Stufe „Light“ ist weg). **Netz:** WebSocket `wss://…/drive-ws/<code>` (`js/car-drive-net.js`), Ticket von Flask (signiert, `fx/drive_auth.py`); jeder Client rechnet sein Auto selbst und sendet 30 Hz Zustand mit eigenem Zeitstempel (`ts` = abgeglichene Server-Uhr beim Senden, `fx/drive_room.stamp`; Netz-Zittern verschiebt so nur die Ankunft, nicht die Bewegung) und eigenem Ping (`pg`); der Server leitet jeden neuen Zustand sofort an alle anderen weiter und schickt einmal pro Sekunde die volle Liste mit den Pings aller Fahrer (`S {d, pg}`, in der Lobby nur `pg`); Annahme im Mittel 80 Zustände/s je Client (eigene + als Träger übernommener Autos) mit Puffer für gebündelte Pakete. Fremdautos werden mit einem Puffer gezeigt, der sich dem gemessenen Zittern anpasst (Paketabstand + Streuung der Ankunft, 60–350 ms, Start 100 ms); fehlen Daten, fahren sie bis 3 s mit dem letzten Tempo entlang der Strecke weiter (gleicher Seitenabstand); kommen wieder Daten, wird der Versatz über 0,3 s ausgeglichen statt zu springen. Anzeige: HUD oben links „Ping 42 ms · jitter 8 ms“ und die anderen Fahrer mit Ping, „lag“, solange von einem über 0,4 s Daten fehlen, ab 150 ms „high“; in der Lobby steht der Ping neben jedem Namen. **KI-Übernahme:** 3 s ohne Zustand im Rennen (Verbindung weg oder Tab im Hintergrund) → `takeover {ev}` an alle (`fx/drive_room.Room._takeovers`, `ev = {t, type, id, x, z, yaw, speed, prog, lap}` = letzte Meldung, nie gefahren: vom Startplatz mit `d`); alle fahren das Auto mit `CarRaceSim.follower` ab dieser Lage weiter (Übergang vom Weiterfahren über 0,5 s ausgeglichen), der Träger (`carrier {id}`: verbundener Fahrer ohne Übernahme, bevorzugt noch im Rennen, dann Host, dann vorderer Startplatz) meldet die Lage als `s {for: id, …}` (5 Hz, nur vom Träger angenommen, nicht weitergeleitet), damit Runden und Ziel zählen – das Auto bekommt seinen Zielplatz, KI-Runden sind als `ai` markiert und zählen nie als Rundenrekord (keine Mindestrundenzeit). Kommt der Fahrer zurück, steht „Connection lost – the AI took over your car. Press P to take the wheel“; `P` bzw. „Take the wheel“ im `Esc`-Menü übernimmt ab der Lage des Nachfahrers (`release {x, z, yaw, speed, prog, rt}`, höchstens 25 m von der letzten KI-Meldung, sonst `ai_denied`). Ist niemand mehr verbunden, endet das Rennen. HUD-Liste zeigt übernommene Fahrer mit „AI“. Über jedem fremden Auto steht klein der Name (Sprite in der Szene, dreht sich zur Kamera, hinter Wänden verdeckt, blendet ab 40 m aus, ab 65 m weg) – Mitspieler, KI im Solo, Fahrer im Chatrennen. **Kontakte:** Umriss je Auto aus dem Modell (Grundriss von oben aus den Karosserie-Vertices zwischen 8 und 50 % der Höhe, ohne Räder/Ente, konvexe Hülle mit ≤ 16 Ecken, `CarDrivePhys.outline`), ohne Modell ein Rechteck mit runden Ecken; Kontakt Polygon gegen Polygon (`CarDrivePhys.overlap`). Mitspieler stehen für Kontakt und Anzeige in der Nähe (unter 8 m voll, bis 14 m überblendet) auf der Gegenwart statt im Puffer (`net.predict`: letzter Zustand + Tempo × Alter entlang der Strecke, höchstens 0,6 s; Sprünge über 0,15 s ausgeglichen) – man rammt keinen Geist mehr. Jeder Client nimmt nur seinen Massenanteil, weich (30 % der Überlappung je Teilschritt, höchstens 4 m/s), ein Stoß je Berührung, danach nur Anlehnen; jeder Kontakt (auch Schrammen am Kotflügel) geht als `bump {to, jx, jz, imp}` an den Getroffenen (Stöße je Gegner gesammelt, ab 0,4 N·s, höchstens alle 0,12 s; Server leitet nur an ihn weiter, ≤ 10/s), der den Gegenstoß samt Drehstoß im mitgeschickten Kontaktpunkt (`px`, `pz`, `CarDrivePhys.impulse`) anwendet, wenn er den Kontakt nicht selbst gerechnet hat – ein Treffer hinten außermittig dreht das Auto. Kommt man nach einer Übernahme in den Tab zurück (Tab im Hintergrund = keine Zustände = KI fährt), bekommt man das Steuer automatisch wieder. **Kontakt-Logs:** im Rennen schickt jede Seite ihre Kontakt-Ereignisse gebündelt (~1/s, `clog`) an den WS-Dienst, der sie je Rennen nach `data/drive-logs/<race_id>.jsonl` schreibt (`fx/drive_log.py`, höchstens 80 Dateien à 30 MB) – `hit` (eigene Lage/Tempo, Gegner wie gesehen samt Datenalter, Stoß, Kontaktpunkt, Überlappung), `bumpOut`/`bumpIn` (mit Entscheidung), `dv` (Tempo-Sprung > 3 m/s in einem Bild), `gap` (Bildlücke > 250 ms), `net` (Ping/Puffer alle 2 s); dazu vom Server `relay-bump`, `takeover`, `release`. Prüfung `node scripts/check_car_drive_contact.js` (Umriss, Anlehnen, Auffahren, Mehrspieler mit 150 ms Laufzeit). Countdown/Start/Ergebnis vom Server. **Plausibilität** (`fx/drive_room.py`): Tempo ≤ Endtempo des Autos × Nitro × 1,15, Sprungweite, kumulativer Fortschritt, Rundenzeit ≥ 75 % der Sim-Rundenzeit des Autos (nie unter der globalen Untergrenze der neuen Strecken – veraltete Werte der alten, kurzen Strecken zählen nicht), Rennuhr nicht vor der Server-Uhr, kein Frühstart; Grenzwerte je Auto schreibt die Car-Drive-Seite beim Öffnen nach `data/car-rain/drive-limits.json` (sonst globale Grenzen). Ungültige Runde → Fahrer „Not counted“, keine Punkte/Coins. **Wertung:** wie das Chat-Rennen (`race_db.record`, einmal je `race_id`, ab 2 gewerteten Fahrern; Ziel offen bis alle durch sind oder 30 s nach dem Ersten). **Rundenrekorde:** jede geprüfte Runde (Räume und Chatrennen) schreibt der WS-Dienst in `fx_race_lap_record` (je Tenant, Strecke 0–4, Auto und Fahrer nur die beste Runde, mit Name und Datum; `race_db.lap_submit`) und meldet Bestzeit/Rekord als `rec {id, name, car, track, time, personal, car_rec, track_rec, best_car, best_track}` an alle im Raum. Lesen: `GET /s/<token>/api/fx/car-race?cmd=records&track=<0–4|speedway|twister|hairpin|coast|kart>[&car=<key>][&id=<userId>]` → `{ok, track, track_name, record, car, cars (Bestzeit je Auto, bis 200 – daraus die Klassen-Rekorde), mine, mine_all, say}`; eigene Bestzeiten je Strecke für den Chat: `cmd=records&track=me&id=%userId%&user=%user%` (Streamer.bot-Aktion „Car Race“, Befehl `!records`: `!records` = Streckenrekorde, `!records <Strecke>` = Rekord der Strecke, `!records me` = eigene Bestzeiten; Fehlertexte wie „Unknown track“ kommen trotz HTTP 400 in den Chat) → „@Name best laps: Twister 25.00 s (Auto), …“; die Car-Drive-Seiten liefern `mine`/`mine_all` für den angemeldeten Zuschauer (Zeilen `{user_id, display, car_key, car_name, time, at}`, `say` z. B. „Track record Coast: Name 21.34 s (Auto)“; ohne `track` alle Strecken als `tracks` + „Lap records: …“), für die Seiten `/drive/<code>/records` und `/drive/race/<kanal>/records` (gleiche Antwort). Tabelle auf Prod von Hand anlegen (`race_db.SCHEMA_PG`, als postgres mit `search_path = obs`). Prüfung: `pytest tests/fx/test_drive_room.py tests/fx/test_drive_endpoints.py`, Rauchtest `python3 scripts/smoke_drive_ws.py 3` (Dienst lokal + 3 Node-Clients, einer schummelt; mit `4` verliert zusätzlich einer nach 4 s das Signal und muss per KI ins Ziel kommen). Betrieb: Unit `docs/drive-systemd.service.example` (`obs-drive`, Port 9010), nginx-Block in `docs/stream-overlay-nginx.conf.example`, Paket `websockets` ≥ 13. Netz: jeder Client meldet 30×/s Lage, Fahrtrichtung und Drehrate; fremde Autos werden in der Nähe auf „jetzt“ vorausgesagt, Berührungen rechnet jeder für sein Auto. Prüfung `node scripts/check_car_drive_net.js` (Senderate, Uhr, Voraussage) und `node scripts/check_car_drive_contact.js` (Kontakte). | Rennen ≤ Runden × 150 s + 60 s |
| Chatrennen steuerbar (`/drive/race/<kanal>`, Dienst `drive_ws.py`) | `car-race/state` liefert `go_at` = erwarteter Rennstart (im Countdown inklusive Fahrervorstellung, danach `starts_at`); die Fahrerseite zählt danach herunter, zieht Uhr und Sim bei Verschiebung (neue Fahrer, „Start now“) nach und gibt erst frei, wenn der Server in `intro`/`race` ist. Alle `/drive/…`-Seiten liefert der API-Dienst (:9002, nginx `location /drive/`), weil der Chatrennen-Zustand nur in dessen Speicher liegt. Jeder Fahrer des Chat-Autorennens kann sein Auto selbst steuern, wer es nicht tut, fährt wie bisher als KI. **Link:** `stream-overlay.com/drive/race/<kanal>` (`<kanal>` = Twitch-Kanal des Tenants aus den Zugangsdaten, sonst Tenant-Slug); `!race` und `!drive` (`cmd=mycar`) hängen ihn an die Chat-Antwort an („… · steer your own car: <url>“). **Seite:** Car Drive im Modus „race“ (`tools/car-drive.html`, `js/car-drive.js`): „Sign in with Twitch“, wer nicht im Rennen steht, sieht „Type !race in chat to join“; Teilnehmer sitzen ab Countdown/Vorstellung sofort im zugeteilten Auto (Zufall/Garage/Kanalpunkte/Reroll/Sub-Lack) auf ihrem Startplatz, Countdown nach Server-Uhr, Start mit allen, gleiche Runden; danach Ergebnis + „Next race: !race“; Grafik Light/Full. Wer im Countdown dazukommt (auch Testfahrer) oder Auto/Lack tauscht, erscheint sofort in der 3D-Startaufstellung (Neuaufbau, Kamera/Umschauen bleiben, Modelle werden nachgeladen). Position: wer im Ziel ist, behält seinen Platz (Zielzeit bzw. Reihenfolge des Zieleinlaufs, wie im Overlay), nach dem Ziel zeigt die Seite den Platz aus dem Server-Ergebnis; Rundenrekorde wie bei den Räumen. **Piloten:** beim Schließen der Startaufstellung (Beginn `intro`) friert der Server ein, wer mit dem WS-Dienst verbunden ist – `pilots: [user_id, …]` in `car-race/state`. Die Sim rechnet Piloten als Geister (keine Kontakte/kein Windschatten mit ihnen – alle Overlays rechnen dasselbe), Piloten schubsen sich selbst an KI-Autos und anderen Piloten ab. **KI-Übernahme:** 2 s ohne Zustand im Rennen (oder nie verbunden) → `race_events` `{t, type: "takeover", id, x, z, yaw, speed: 0, prog, lap}` bzw. `{…, grid: 1}`; ab dann fährt `CarRaceSim.follower` das Auto bis ins Ziel, kein Zurück. Ist der WS-Dienst weg, übernimmt die KI im Rennen alle Piloten. **Chat:** `!nitro` eines Piloten wirkt in seinem Browser, `!bump` gibt es nur für KI-Autos (Piloten: Absage ohne Coins), nach Übernahme kein `!nitro`. **Overlay:** `effects/car-race.html` holt ein Zuschauer-Ticket (`GET /s/<token>/api/fx/car-race/spectate`, nie fahren) und zeigt Piloten aus dem Live-Takt (`/drive-ws/race`, Puffer und Weiterfahren wie in den Räumen, Neuaufbau mit Pause), Übernommene aus dem Nachfahrer; Namensschild + Rangliste zeigen, wer steuert (Controller-Symbol = Mensch, „AI“ = KI, wechselt bei Übernahme). **Treffer auf KI-Autos:** rammt ein Pilot ein KI-Auto, schickt Car Drive den Stoß (`hit {id, rt, dv, dl, spin}`, je Bild gesammelt, je KI-Auto höchstens alle 0,5 s; ob es sich dreht, entscheidet der Treffer, nicht der Zufall der Sim) an den WS-Dienst; `fx/drive_race.Room.hit` prüft (nur Pilot → Nicht-Pilot im laufenden Rennen, Werte begrenzt, höchstens 4/s, Aufprall höchstens 1 s alt) und verteilt `hit {ev}` mit `t = Aufprall + 0,25 s` sofort an Overlay und alle Fahrer; über `ai_events` → `fx/race.add_ai_events` landet es in `race_events` (`{t, type: hit, id, by, dv, dl, spin}`). Jede Instanz wendet es in der Sim (`CarRaceSim`, Ereignistyp `hit`) zur selben Rennsekunde an – Tempoverlust, Seitenschub, ggf. Dreher; kommt es zu spät an, rechnet die Instanz das Rennen wie bei Nitro/Bump neu nach. Wertung: das Overlay meldet `places` + `times` (KI/Nachfahrer), der Server nimmt die Zielzeiten der Piloten vom WS-Dienst (Plausibilitätsprüfung wie in den Räumen, ungültig = DNF ohne Punkte), Sieger + 25 s Zielfrist, Antwort mit `result` (Podest). Ohne Piloten ändert sich nichts. Vorschau: `?preview=1&pilot=1` (Knopf „Drop pilot“). Rauchtest: `python3 scripts/smoke_drive_race.py` (inkl. `rec`-Meldung). |
| `tools/duck-gallery.html` (Admin, `/app/tools/duck-gallery`) | Galerie aller Gummienten-Outfits als drehende 3D-Kacheln mit Name, Kategorie und URL-Parameter, Filter nach Kategorie und Suche, Links in den Viewer (`duck-viewer?outfit=…`) und den Editor. Neben den Klassikern 63 weitere Outfits aus `js/rubber-duck-outfits.js` (muss nach `js/rubber-duck.js` geladen werden): Helden & Schurken (Hulk, Spider-Man, Iron Man, Captain America, Thor, Wolverine, Flash, Wonder Woman, Deadpool, Black Panther, Robin, Groot, Joker, Lucky Luke mit weißem Hut, Stirnlocke, offener Weste, Revolvergürtel und Grashalm), Halloween & Horror (Vampir, Hexe, Zombie, Mumie, Frankenstein, Skelett, Kürbiskopf, Geist, Teufel, Werwolf, Sensenmann, Alien, Zyklop mit einem Auge, Lendentuch und Keule, Gothic Reaper ganz in Schwarz mit Kapuze, Glutaugen, Stahlkette quer über die Brust und rostiger Sense mit zwei aufgespießten Maki, Henker mit Spitzkapuze, Augenlöchern und Beil), Berufe & Comedy (Pirat, Koch, Cowboy, Astronaut, Ninja, Ritter mit Schwert und Wappenschild, Richter mit Perücke und Hammer, Wikinger, König, Häftling, Arzt, Clown, Weihnachtsmann, Bayer, Fußballfan, Butler mit Frack (Schöße farbig abgesetzt, Option `color`), Hemdbrust, weißen Handschuhen und Tablett), Spaß (Biene, Einhorn, Engel, Zauberer, Hippie, PUBG-Spieler mit Pfanne, Streamer mit Headset, BDSM mit Ledermaske, Reißverschluss am Schnabel, Nietenhalsband, Brustgurten und Peitsche, Rennfahrer mit Helm, Visier, drei Rennstreifen und Lenkrad, Amor mit Locken, kleinen Flügeln und Bogen mit Herzpfeil, Tutu mit Ballettröckchen, Dutt und Krönchen, Mucki-Ente mit Brustmuskeln, Sixpack, Bizeps und Hantel, fette Ente mit Bauch, Doppelkinn, Pausbacken und Donut, Pochinki-Ente mit PUBG-Shirt und Pfanne, Spitzen-Dessous mit BH, Höschen, Strapsgürtel, Federboa, Wimpern und rotem Schnabel, Industrial Goth – schwarze Ente mit Gasmaske über dem Schnabel (zwei rostige Filter), Schweißerbrille mit grün leuchtenden Gläsern, neongrünen Cyber-Dreads, Nietenhalsband und Stahlkette, Victorian Goth – aschgraue Ente mit Zylinder (Samtband, Rosen, Feder), Samt-Choker mit Kamee, Korsett-Schnürung im V-Ausschnitt und violettem Schnabel) und Berühmtheiten (Elvis, Einstein, Bob Ross, Freddie Mercury). Körperform je Outfit: `girth` (Körperbreite, 1 normal, größer = fett mit Bauch vorn, Doppelkinn und Pausbacken, kleiner = schlanker; Flügel und gehaltene Requisiten wandern mit) und `muscles` (Brustmuskeln), beides als Teil der glatten Körperfläche, im Editor als Feld. Bausteine im Körper-Shader: Hautfarbe, Muster (Streifen, Punkte, Spinnennetz, Fell, Bandagen, Rippen, Batik, Tarnung, Hosenträger, Sixpack `abs`), Augenbinde, Haar mit Ansatz, Gesichtsplatte, Embleme; dazu Zubehör (`RubberDuck.ACC`: Hüte, Helme, Haare, Brillen, Bärte, Requisiten) und Augenarten (`lens`, `glow`, `big`, `sockets`, `x`, `sleepy`, `one` = ein großes Zyklopen-Auge, farbige Iris). Alle Outfits gelten auch für `outfit=` im Party-Regen und in der Messer-Ente (`mix`/`random` schließen sie ein) | — |
| `tools/duck-editor.html` (Admin, `/app/tools/duck-editor`) | Editor für die Gummienten: Outfit wählen (oder „Copy as new outfit“ / „New plain duck“), Teile in der 3D-Ansicht anklicken (Schnabel, Flügel, Augen, Helm, Mütze, Ohren, Umhang, jedes Zubehörteil) und per Anfasser verschieben (W), drehen (E), skalieren (R) – oder über Zahlenfelder, Gesamtgrößen-Regler, Farbe, Ausblenden. Zubehör hinzufügen/entfernen (alle Bausteine aus `RubberDuck.ACC`) mit seinen Optionen; der aufgemalte Look (Körper-/Anzugfarbe, Maske, Gürtel, Höschen, Haaransatz, Emblem, Augen, Muster, Helm …) über Felder. Rückgängig/Wiederherstellen (Strg+Z/Strg+Y). „Save and go live“ speichert global für alle Kanäle in `data/duck-outfits.json` (`fx/duck_outfits.py`, POST/DELETE `/app/api/ducks/outfits`, nur Admins); Party-Regen, Messer-Ente, Galerie und Viewer laden die Datei als Script `/s/<token>/api/fx/ducks/custom.js` (`RubberDuck.applyCustom`) beim Start – ein umgebautes Outfit ersetzt das aus dem Code, ein eigenes kommt unter „Custom“ dazu und ist in `mix`/`random` dabei. „Reset to original“ bzw. „Delete outfit“ verwirft die gespeicherte Fassung. **Unterteile:** Ist ein Teil gewählt, lassen sich seine Stücke einzeln bearbeiten (Liste „Pieces“ oder Doppelklick in der Ansicht), z. B. bei der Polizeimütze Band, Deckel, Schirm, Stern, beim Schnabel Ober- und Unterschnabel (Drehpunkt am Mundwinkel, Drehen klappt ihn auf): Lage, Winkel, Größe je Achse (Schirm breiter), Farbe, Ausblenden und Biegung („Bend front/back“, „Bend sides“: Ränder heben/senken, z. B. Schirm stärker wölben). **Part workshop:** zweiter Modus (`?part=cap`, `?part=acc:crown`): ein Teil allein bearbeiten, die Ente nur blass dahinter; „Show on“ wählt das Outfit, an dem es gezeigt wird (manche Outfits geben einem Teil zusätzliche Stücke, z. B. Nackenschutz am Feuerwehrhelm, Schild am THW-Helm); „Save and go live“ ändert es global in **jedem** Outfit, das dieses Teil trägt (`data/duck-parts.json`, POST/DELETE `/app/api/ducks/parts`, nur Admins, `RubberDuck.applyParts` im selben Script). Ein Outfit kann darauf noch eigene Änderungen setzen. **Form-Regler („Shape“):** Bausteine mit `RubberDuck.FORMS`-Eintrag werden beim Ziehen neu gebaut; bisher der Stehkragen (High collar, Vampir): ein Rechteck, hinten am Hals angelegt und nach vorn eingerollt – „Roll up“ (0 flach bis 1 ganz rund; bei gleicher Länge wird er dabei enger), Länge, Höhe, nach oben aufweiten, Dicke, vordere Spitzen, Neigung; immer spiegelgleich, ein Stück „Collar“ (außen Kragenfarbe, innen Futter `inner`). **Maße der Grundformen („Measurements“):** Stücke aus Quader, Zylinder/Kegel, Kugel oder Ring (rund 80 % aller Stücke, automatisch erkannt) bekommen Regler und werden daraus neu gebaut – Quader: Länge/Höhe/Tiefe, runde Ecken, Biegen als Bogen entlang der längsten Seite; Zylinder: Radius oben/unten, Länge, Bogen mit Richtung, Feder (Windungen, Drahtdicke, wie beim Stoßdämpfer); Kugel: Radius, oben abschneiden; Ring: Radius, Dicke, wie weit geschlossen. **Baustein „Shape“** (Add part): freie Form als Quader, Zylinder, Kugel, Ring oder **Schlauch**; der Schlauch läuft durch Knickpunkte („Show hose points“, ziehen, „Add point“/„Remove point“, per Tastatur über Punkt-Auswahl und Zahlenfelder), mit Dicke, dünnerem Ende, runden oder scharfen Knicken und optional als Spiralkabel (Windungen, Weite); „Flatness“ drückt ihn zum Band flach, „Turn the band“ dreht die flache Seite. **Bänder und Schläuche aus dem Code** sind ebenfalls Schläuche mit Knickpunkten: alle Träger (`strap`: BH-Träger und Strapse der Dessous-Ente, Brustgurte der BDSM-Ente) als flachgedrücktes Band, das am Körper anliegt – die Punkte bleiben beim Ziehen auf der Haut, Regler für Breite, Flachheit und „Distance from body“; dazu jedes über `tube()` gebaute Stück (Brillenbügel, Peitschenschnur, Grashalm …) als weiche Kurve. Bei Paaren (linker/rechter Träger, Strapse 1/4 und 2/3) macht „Mirror left/right“ das Gegenstück bei jeder Änderung zum exakten Spiegelbild (Punkte, alle Regler, Lage, Drehung, Größe, Biegung, „Reset“); „Copy to other side“ spiegelt den aktuellen Stand einmalig hinüber, z. B. wenn beide Seiten vorher getrennt bearbeitet wurden. Zwei Punkte ergeben eine Gerade, erst ab drei Punkten eine Kurve; anliegende Bänder werden nur dort nach außen geschoben, wo sie in den Körper tauchen würden. „Mirror to the other side“ (Option `mirror`) legt ein Spiegelbild an der Mittelebene der Ente an, das jeder Änderung folgt (Punkte, Maße, Farbe; wandert die Form zur Seite, geht das Bild gegenläufig). **Aufgemalte Teile:** Brust-Emblem, Kragen (Ausschnitt des Anzugs), Gürtel, Höschen, Streifen, Haaransatz und Gesichtsplatte stehen gestrichelt unter „Parts“ und lassen sich auch per Klick auf die Stelle am Körper wählen; ein gelber Punkt-Anfasser verschiebt sie (Emblem frei über den Körper, Linien nur hoch/runter, Gesichtsplatte vor/zurück), Regler und Farbe im Panel, live ohne Neubau (`RubberDuck.updatePaint`). Neue Felder: `chestZ` (Emblem seitlich, Richtung wie `chestY`), `chestRot` (Grad; das Emblem wird entlang der waagrechten Körpernormale projiziert), `collarDip` (Kragen vorn tiefer), `collarV` (0 rund bis 1 V-Ausschnitt), `beltW`, `stripeW` (Breite). **Umhang:** Form-Regler (Länge, Breite am Hals, Weite unten, Kragenhöhe, wie weit um den Hals, Anlegen an die Seiten, Bauschen; `xf.cape.form`) und Griffpunkte wie bei anderen Teilen – verformt wird die Ruheform, das Flattern läuft darauf weiter. **Griffpunkte („Shape handles“):** 3×3×3 Punkte um das ganze Teil bzw. ein gewähltes Stück, Ziehen verformt es weich (quadratische Interpolation, der gezogene Punkt nimmt die Fläche genau mit); „Mirror left/right“ zieht den Gegenpunkt gespiegelt mit, Punkte auf der Mittellinie bleiben darauf; per Tastatur über „Handle“-Auswahl und Zahlenfelder. Technisch steckt jedes Teil in einer eigenen Gruppe mit Drehpunkt in seiner Mitte (darin eine innere Gruppe für den globalen Umbau); Anpassungen stehen als `xf` (`p` Verschiebung, `r` Drehung in Grad, `s` Maßstab, `c` Farbe, `hide`, `sub` = dasselbe je Unterteil plus `b` Biegung, `l` = 81 Zahlen Griffpunkt-Verschiebung je Teil bzw. Unterteil, `form` = Form-Regler, `sub.<Stück>.geo` = Maße der Grundform bzw. Schlauch-Punkte `pts`) im Outfit bzw. in der Zubehör-Option. Unterteile mit Namen (Schnabel, Flügel, Augen, Helm, Mütze, Ohren, Umhang) werden über den Namen angesprochen, Zubehör-Stücke über ihre Reihenfolge im Code – wird ein Zubehörteil im Code umgebaut, können dort gespeicherte Unterteil-Änderungen verrutschen | — |

**Race (`race/`)** – Neubau des Autorennens mit aktuellem Three.js (r188) und Jolt-Physik (Federung, Getriebe, Reifen, Kollisionen nach Masse).

- **Fahrzeuge:** neun Klassen mit 77 Fahrzeugen – Classics (BMW M3 Sport Evo, Mercedes 190E Evo II, BMW 2002 turbo, Nissan Fairlady Z, Ford Capri Group B, Lancia Delta HF Integrale Evo 2, Alfa Romeo GTV6), Muscle (Mustang Fastback '67, Mustang Mach 1, Corvette Grand Sport, Pontiac Firebird Trans Am, Dodge Charger R/T, Chevrolet Camaro Z28, Plymouth Hemi 'Cuda), Sports (Porsche 911 Carrera S, BMW M3 E92, BMW M2 Competition, BMW M3 Touring, Nissan GT-R Nismo, Porsche 718 Cayman GT4, Nissan Z), Supercars (Ferrari SF90 XX, Porsche 918 Spyder, Ferrari 849 Testarossa, Koenigsegg One:1, Lamborghini Revuelto, Ferrari F40 LM), Tuning (VW Golf 1 VR6 Turbo, BMW E36 Turbo, Honda Civic Type R Turbo, Nissan 180SX, Nissan 350Z, VW 1303 Wide Body, VW T1 Low Turbo, dazu als Breitbau BMW E30 und E34 M5, VW Golf 2, Golf 3 VR6 und Passat Variant, Mercedes 190E und 500 TE, Audi RS2 Avant), Small tuning (Fiat 126 Turbo, Mini Cooper, Seat Ibiza Cupra, Trabant 601, Fiat 500, Opel Corsa A GSi, Peugeot 205 GTI Rally, alle verbreitert und auf ähnliche Rundenzeiten abgestimmt), Bus race (VW T1, T2, T3, Mercedes Sprinter, VW ID. Buzz mit E-Antrieb, Iveco Daily, alle fürs Rennen getunt), Trucks (Volvo FH Racing, Actros „Naftal“, Caterpillar CT680, Ural-4320, DAF XF 95; Begrenzer 160 km/h, Scania R 440, Volvo VNL 860), PUBG (Zima, Mirado, Buggy, Rony, Dacia, Food Truck, Coupe RB, Blanc mit E-Antrieb, Pickup Truck, UAZ, Pony Coupe, Porter, BRDM-2 mit eigenem Fahrerraum, Pico Bus mit E-Antrieb, Tukshai mit Lenker und einem Vorderrad – Nachbauten nach den realen Vorbildern, alle auf rund 112 s je Waldrunde abgestimmt). Gegner sind gemischte Fahrzeuge der gewählten Klasse und rücken in die Nähe des eigenen Autos; 60 % des echten Abstands bleiben, schnellere Autos sind also auch als Gegner schneller. **Stufen:** Allein gegen die KI merkt sich das Spiel die beste Runde je Strecke und Auto (im Browser): Easy fährt knapp 4 % langsamer, Medium gut 1 % langsamer, Hard gut 1 % schneller als diese Runde, notfalls mit mehr Leistung. Ohne gemerkte Runde und in Mehrspieler-Räumen gelten feste Stufen (`match`, `level` in `race/js/ai.js`). Auf Geraden hält jeder Gegner seine Spur und zieht erst vor der Kurve auf die Ideallinie. Mit der KI am Steuer liegen die Fahrzeuge einer Klasse im Wald höchstens 2,5 s je Runde auseinander, auf der Küste bis gut 4 s (Busse); dafür angepasste Werte sind in `race/js/specs.js` begründet. Ohne Modelldatei in `data/race/` erscheint ein Fahrzeug nicht im Menü.
- **Strecken:** Auswahl im Menü („Change track“), im Mehrspieler-Raum durch den Host, im Chat mit `!gp open <class> [laps] [forest|coast|dustline]`; Rundenrekorde gelten je Strecke. **Coast circuit** (4,18 km, 18 Kurven, 63 m Höhenunterschied): Küstenstraße in der Abendsonne mit Hafen und Promenade, Serpentinen, beleuchtetem Tunnel (eigenes Licht, Nachhall, Augen gewöhnen sich) und Kuppe mit Meerblick. Eine Strecke besteht aus `race/js/tracks/<id>.js` (Verlauf, Gelände), `<id>-world.js` (Aussehen) und `<id>-plan.js` (Bauten), dazu ein Eintrag in `race/js/track.js`, `race_srv/chat.py` und `node scripts/build_race_net.mjs`; geladen wird nur die gewählte. Bilder und Felsen der Küste: `scripts/build_race_coast.py`, `RACE_SET=coast node scripts/build_race_props.mjs`.
  - **Dustline** (4,01 km, 15 Kurven, nur PUBG-Klasse): Wüstenstadt mit Hauptstraße, lange Gerade mit Tankstelle und Schrottplatz, 750 m Schotterfahrbahn (weniger Halt, lange Staubfahnen; Geländewagen kommen besser zurecht, `loose` in `race/js/specs.js`), Schlucht mit Felsbogen, Sprungkuppe, Stahlbrücke. Dazu ein Frachtflugzeug mit Fallschirmkisten, Leuchtraketen neben der Strecke und ein Sandsturm, der etwa alle 2,5 Minuten für knapp eine halbe Minute hinter dem Führenden herzieht: allein bremst er Nachzügler leicht, im Mehrspieler ist er nur Optik (abschaltbar unter Settings, „Sandstorm“). Alles davon ist zu hören (`race/js/audio-show.js`, berechnet statt aufgenommen): Propellerbrummen mit Doppler, Raketen mit verzögertem Knall, zischende Leuchtfackeln, landende Kisten, Sturmtosen und Sand auf dem Blech. Dateien: `race/js/tracks/dustline*.js`, Texturen `RACE_SET=dustline scripts/build_race_coast.py`. Strecken nur für bestimmte Klassen: Feld `only` in der Streckendatei, dazu `ONLY` in `race_srv/chat.py`.
- **Forest circuit:** Waldstrecke, 3,78 km, Start-/Zielgerade 1026 m, Tribüne mit Publikum, Boxengebäude mit eingerichteten Boxen, Startampel, Brücken, Streckenposten und Zuschauerbereiche an sieben Kurven. Fahnen und Zuschauer bewegen sich (bei „Bewegung reduzieren“ nicht). Bauten in `race/js/scenery.js` und `stand.js`, Dichte je nach Grafikeinstellung. Neu berechnen: `python3 scripts/build_race_turf.py race/assets` (Rasen), `scripts/build_race_scenery.mjs` (Boxen).
- **Modelle bauen:** Alle Regeln stehen im Kopf von `scripts/build_race_cars.mjs` (u. a. `hinge` offene Klappen schließen, `art` Lackbild neu zeichnen, `wide`/`lower`/`camber`/`size` für Tuning, `relief`/`fine` für Fugen und Verschattung, `away` Teile aus Fahreraugen ausblenden, `thin`/`fuse` gegen zu viele Dreiecke). Die Innenräume von T2 und T3 sind nach Fotos der Originale modelliert (`scripts/race_bus_cabins.mjs`, Skalen `race/js/fitout-bus.js`, gemeinsame Maße `race/js/bus-lage.js`; wer Instrumente verschiebt, ändert auch die Zeile in `DIALS` und baut neu), Teile für T1 und Käfer in `scripts/race_kits_vw.mjs`. `body: 'bus'` in `race/js/specs.js` gibt das Bus-Verhalten auch außerhalb der Bus-Klasse, Motorart `ev` = E-Antrieb (`race/js/engine-ev.js`, Anzeige `race/js/dash-ev.js`).
- **Tiefe und Räder:** Fahrzeuge haben eine beim Bau berechnete Umgebungsverschattung (`scripts/race_ao.mjs`, Anzeige `race/js/ao.js`); Räder werden beim Bau gerade ausgerichtet, der Sturz steht als `cam` im Modell. Regeln in `race/cars.json`: `track` (Räder nach außen), `pump` (Reifen rund), `lift` (flackernde Teile abrücken), `lean` (sparsame Verschattung). `RACE_NOAO=1` baut zur Probe ohne Verschattung.
- **Fahrer:** Racing driver, Hippie (Standard im Busrennen) oder Duck (alle Enten-Outfits), dazu wahlweise ein Enten-Aufkleber auf der Haube. **Designs** (Menü „Design“, `race/js/livery.js`): gezeichnete Folierungen über Seiten, Haube und Dach auf der gewählten Lackfarbe – LuCKoR HD, Entry, Luke, Sunset, Surf, Flower power, Racing stripes, Flames, dezent Two-tone und Pinstripes. Lackfarbe und Design sind getrennt wählbar, die Farbe bleibt sichtbar; Standard ist „Plain paint“. Gegner (und „Surprise“) lost das Spiel je Rennen aus: gut die Hälfte auffällig, der Rest dezent oder einfarbig. Das Bild für „Luke“ liegt nicht im Repo (`data/race/sticker_luke.webp`), ohne es bleibt nur der Hintergrund. Im Cockpit drehen Hände und Lenkrad mit, Instrumente und Spiegel sind echt. Die Ente misst Dach, Lehne, Sitz und Tür des Autos aus und drückt sich in den Platz, statt hindurchzuragen. Gegner im gleichen Modell bekommen deutlich verschiedene Lackfarben (`race/js/paint.js`, im Mehrspieler `race_srv/room.py`).
- **Bedienung:** W A S D oder Pfeile bzw. Gamepad, `C` Kamera, `R` Auto holen und reparieren, umsehen mit `Q`/`E`, zurück mit `B`, rechtem Stick oder gedrückter rechter Maustaste, `I` Bildrate und Grafikspeicher. Über anderen Fahrzeugen stehen bis 110 m die Fahrernamen; ganz nah werden sie durchsichtig (Settings → „Driver names above vehicles“). Schäden im Menü „Damage“ (Full/Light/Off); Banden verzeihen mehr als Zusammenstöße, Anlehnen kostet fast nichts, quer hinein mit 90 km/h ist das Ende. Einzelrennen pausieren, wenn der Tab in den Hintergrund geht oder das Gamepad getrennt wird (Gamepads mit Standard-Belegung). Bei zu niedriger Bildrate sinkt die Auflösung schrittweise bis auf 55 %; für integrierte Grafik empfiehlt sich „Low“ (Settings → Graphics). Spuren, Rauch und Staub entstehen an jeder Achse, Zwillingsreifen der Trucks ziehen doppelte Spuren.
- **Ton:** Motoren werden im Browser berechnet (`race/js/engines.js`, AudioWorklet, braucht https oder localhost), abgeglichen mit echten Aufnahmen; Gegner mit Doppler, im Cockpit gedämpft.
- **Lokal starten:** `python3 scripts/race_dev.py` → `https://<Rechner>:8099/` (selbst ausgestelltes Zertifikat einmal bestätigen). „Multiplayer“ öffnet dort einen Testraum ohne Anmeldung; jedes weitere Fenster oder Gerät ist ein weiterer Fahrer (bis 10). Bricht eine Verbindung ab, fährt die KI weiter. Nach einem Abbruch in der Lobby bleibt der Platz erhalten; steigen alle Fahrer aus oder lädt niemand fertig, kehrt der Raum von selbst zur Lobby bzw. zum Ergebnis zurück.
- **Viewer:** Knopf „Viewer“ im Menü oder `/race/?viewer` (Dashboard-Kachel „Race vehicle viewer“): jedes Fahrzeug mit der Grafik des Rennens ansehen – ziehen dreht, Mausrad zoomt, feste Ansichten (vorn, Seite, hinten, oben, innen, Vorder- und Hinterrad), Lenkung und Raddrehung zum Prüfen, Lack/Design/Fahrer umschalten, `H` blendet die Leisten aus. Admins hinterlegen je Fahrzeug eine Notiz (`data/race-notes.json`). Der alte Car Viewer und der Car Editor kennen nur die Autos des alten Rennens.
- **Tuning-Bausätze:** Umbauten stehen je Auto in `scripts/race_kit_<id>.mjs`, gemeinsame Teile (Felgen, Verbreiterungen, Diffusor, Flügel, Hauben, Lampen) in `scripts/race_kit_tune.mjs`. Endrohre immer mit `pipe()` setzen: Schürze, Blech und Diffusor bekommen dann von selbst einen Ausschnitt mit 20 mm Luft.
- **Windschatten:** Bis 45 m dicht hinter einem anderen Auto sinkt der Luftwiderstand um bis zu 42 %, hinter Lastwagen und Bussen am stärksten (`TOW` in `race/js/physics.js`); am Tacho leuchtet dann „Slipstream“. Gilt auch für die KI.
- **Redzone, Kisten, Powerups** (PUBG-Klasse, auf jeder Strecke, abschaltbar in den Einstellungen bzw. vom Host in der Lobby; Regeln und Zahlen in `race/js/zone.js`, `RULES`): Ein- bis zweimal je Runde schlagen ohne Ansage Bomben knapp vor einem zufälligen Auto ein, bis zum Rennende. Ein Einschlag in der Nähe wirft das Auto und verbeult es, zerstört es aber nicht; die Krater bleiben, eine Fahrbahnhälfte bleibt immer frei. Das Flugzeug wirft bis zum Schluss Kisten auf die Straße, sie bleiben als festes Hindernis liegen; erst wenn es eng wird (18 Kisten, 6 Bombardements), machen die ältesten Platz, geplünderte zuerst. Wer mit weniger als rund 1 m Abstand vorbeifährt, plündert sie (jede nur einmal, danach offen und ohne Rauch). Eingesetzt wird mit `F` bzw. LB: ab Platz 2 bis zu 15 s mit bis zu 50 % mehr Beschleunigung oder 10 % mehr Höchsttempo, weiter hinten länger und stärker; der Führende bekommt eine Ölspur oder eine Reparatur. Wer durch das Öl fährt, dem bricht das Heck aus, und knapp zwei Sekunden lang fehlt Grip beim Lenken und Bremsen (`OIL` in `race/js/physics.js`). Im Mehrspieler entscheidet der Server (`race_srv/zone.py`), alle sehen dasselbe.
- **Hupe:** Taste H, am Gamepad X; je Fahrzeugart anders (`HORN` in `race/js/audio.js`), alle im Raum hören sie. Auch die KI hupt, wenn sie länger festhängt.
- **Gegner:** Easy, Medium und Hard fahren 96, 103 und 110 % des gerechneten Tempos; über Medium bekommt die KI zusätzlich etwas Leistung und Grip (`boost` in `race/js/ai.js`). Im Einzelrennen richtet sie sich nach der eigenen Bestzeit.
- **Schalten und Bremsen:** Fahrer mit Schaltknauf greifen beim Gangwechsel danach und treten die Kupplung, der rechte Fuß wechselt zwischen Gas und Bremse (Lage der Knäufe in `race/js/shifter.js`; neue Autos dort eintragen). Das ABS regelt jedes Rad für sich.
- **Cockpit Fiat 126:** digitales Display nach eigenem Entwurf (`race/js/dash-f126.js`): Tempo, Drehzahl, Gang, Temperaturen, Öldruck, Lambda, Verbrauch, Tank und Warnzeile laufen mit der Fahrt mit; der Kilometerstand bleibt im Browser gespeichert (`race.f126.km`).
- **Rennoptionen im Menü** (Opponents, Laps, Level, Damage) gelten nur fürs Einzelrennen; im Mehrspielerraum sind sie ausgeblendet, dort stellt der Host alles in der Lobby ein.
- **Lenken:** Tastatur, Blick und Lenkrad laufen über gedämpfte Federn (`ease` in `race/js/core.js`), damit im Cockpit nichts ruckt.
- **Digitale Instrumente:** SF90, F849, Revuelto, One:1 und M3 Touring haben je eine eigene Anzeige mit Tempo, Gang, Drehzahl und Rundenzeit (`race/js/dash-gt.js`); im Revuelto läuft auch das Beifahrerdisplay mit.
- **In der Webanwendung (Beta):** `/race/` (Dashboard, Reiter „Race“, Freischaltungen „race“ und „race-beta“). „Host multiplayer“ öffnet einen Raum unter `/race/<code>/`; Zuschauer melden sich mit Twitch an und fahren zwei freie Autos je Klasse (`FREE` in `race_srv/garage.py`) sowie alle selbst gekauften; andere sind im Menü gesperrt. Chat über Streamer.bot: `!gp open <class> [laps] [track]`, `!gp start`, `!gp close` (Mods, Kanal), `!gp link` (alle). „Records“ zeigt die besten Runden (Rennen mit KI-Hilfe zählen nicht) und die Wertung nach Punkten, Monat und insgesamt. **Coins:** Guthaben und Garage des alten Rennens gelten weiter; je Mehrspieler-Rennen gibt es Coins nach Platz, gekauft wird in der Lobby („Garage“) oder im Chat. Ein gekauftes Auto ist in Mehrspieler-Rennen frei wählbar. Chat: `!gp coins`, `!gp cars [class]`, `!gp buy <car>`, `!gp join <car>`, `!gp top [all]`, `!gp stats`, `!gp give <user> <coins>` (Mods). Dienst `race_ws.py` (127.0.0.1:9012); Einrichtung, Deploy und Rückweg: `docs/race-net.md`.
- **Übertragung für OBS („Race live“, `effects/race-live.html`):** unsichtbar, bis ein Raum offen ist (`!gp open`), dann Tafel mit Fahrern und Link, beim Start das Rennen als Fernsehbild mit Regie (Streckenkameras, Verfolger, Hubschrauber, engster Zweikampf, Ziel), Stand, Karte und Ergebnis; blendet danach aus. Parameter `mode=full|panel`, `side`, `gfx=low|mid|high`, `cam=auto|leader|host`, `view=tv|film|top` (`film` = Drohne schräg von oben, `top` = immer senkrecht von oben; im Tunnel und bei der Siegerehrung andere Kameras), `pip=1` (Loch oben links für das verkleinerte Spiel, Rangliste darunter), `sound=0|1`, `volume`. **Mitfahren per Chat:** `!gp join` / `!gp leave` (alle), die KI fährt unter dem Chatnamen, wer den Link öffnet, übernimmt seinen Platz. Die KI-Autos rechnet ein offenes Spiel; ist keins da, springt die OBS-Quelle selbst ein, `!gp open`, `!gp join` und `!gp start` genügen also. Der Streamer startet jederzeit per Klick oder `!gp start`, auch allein oder nur mit KI. Von selbst geht es los, sobald ein Zuschauer Platz genommen hat und 60 s niemand mehr dazukommt. Nach dem Rennen Siegerehrung der ersten drei auf der Zielgeraden mit Konfetti, in OBS und im Spiel (dort überspringbar). Läuft das Bild unter 50 Bildern je Sekunde, senkt die Übertragung ihre Auflösung stufenweise; die gemessene Bildrate steht nach jedem Rennen in `data/drive-logs/race-perf.jsonl` (`kind: overlay`). Einzelheiten: `docs/race-net.md`.
- **Bauen:** Autos `scripts/build_race_cars.mjs` (Regeln in `race/cars.json`, Erklärung im Kopf des Skripts), Bulli-Innenräume `scripts/race_bus_parts.mjs`, Fahrer `scripts/build_race_driver.mjs` und `scripts/build_race_hippie.mjs`, Klänge `scripts/build_race_sounds.py`. Ausgabe in `data/race/` (nicht im Repo). Fehlende Einbauten ergänzt `race/js/fitout*.js`. Nach Änderungen an `specs.js` oder `track.js`: `node scripts/build_race_net.mjs`.
- **Prüfen:** `node scripts/check_race.mjs` (Fahrverhalten, `TRACK=coast` für die Küste), `scripts/check_race_zone.mjs` (Redzone, Kisten, Powerups), `scripts/check_race_fit.mjs` (sitzt der Fahrer richtig? `--solve` schlägt Werte vor), `scripts/check_race_net.mjs` (Mehrspieler mit Verzögerung), `scripts/check_race_sound.mjs` (Klang), `python3 -m pytest tests/fx/test_race_net_*.py`.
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
- **Winter-Outfit:** Strickmütze mit Bommel und Schal (`js/friend-outfit.js`), standardmäßig an. `outfit=1|hat|scarf|0` (beides, nur Mütze, nur Schal, ohne), `outfit_colors=<hex>,<hex>` (Grund- und Streifenfarbe ohne `#`, Standard `5e2a79,f2b705`; im Dashboard als Auswahl). Die Maße kommen aus dem Modell selbst: Kopfbreite und Schädeldecke aus der Haut am Kopfknochen, der Schal aus dem Querschnitt des Halses. Deshalb passt beides auch auf ein eigenes Modell aus dem Rig-Editor. Mütze und Schalring hängen am Kopf- bzw. Halsknochen und machen jede Haltung mit, die Schalenden pendeln mit Schwerkraft und Trägheit über die Brust.
- **Modell Luke:** Körper aus „Miniature Pinscher“ von 3DChuang-Ke-Ji (Sketchfab, CC BY), Skelett und Bewegungen aus „Bloodhound“ von SeaDragon1 (Sketchfab, CC BY-SA), beides stark umgebaut; nur privat, nicht kommerziell genutzt.
- **Modell Classic:** „Animated Dog, Shiba Inu“ von quander (Sketchfab), Lizenz CC BY 4.0 – umgefärbt und im Körperbau angepasst (`assets/friend/dog.glb`). Bellen: „Dog Bark“ von Dragon Studio (Pixabay, Pixabay-Lizenz), gekürzt auf ein Bellen (`assets/friend/bark.mp3`), Tonhöhe je Bellen leicht variiert; ohne Datei ein synthetisches „Wuff“. Knurren: „Dog Growl“ von bonebrah (OpenGameArt, CC0, `assets/friend/growl.mp3`).

### Freischaltungen je Tenant

Manche Extras bekommt ein Tenant nur, wenn der Admin sie freischaltet: In `/admin/users` hat jeder Tenant die Spalte „Features“ mit Häkchen und „Save“ (`POST /admin/tenants/<id>/features`, nur Admins). Gespeichert als JSON-Liste in `settings['features']` (`core/features.py`, dort auch die Liste aller Extras); die Browser-Sources unter `/s/<token>/…` bekommen sie als `window.__FEATURES__`. Der Tenant eines Admins hat immer alle Extras (Spalte zeigt „All (admin)“).

**Dashboard-Hierarchie:** Die Hauptpunkte **Stream** und **Steam** hat jeder. Die Sonderpunkte **PUBG, Gothic 1, Race, Ducks, Weather und Friend** (`EXTRAS` in `core/features.py`) erscheinen in dieser Reihenfolge als goldene Reiter hinter einem Trenner, nur mit Freischaltung. PUBG ist derzeit für alle frei (`DEFAULT_ON`): Solange der Admin für einen Tenant nichts gespeichert hat, gilt `pubg` als angehakt. Ohne `?d=` öffnet `/app/urls` den Reiter Stream. Ohne Freischaltung fehlen die Widget-Karten und Werkzeuge des Sonderpunkts. Für Weather, Race und Ducks gilt zusätzlich: Alles davon ist unsichtbar und gesperrt: kein Reiter, keine Karten unter `/app/urls`, keine Werkzeuge (`/app/tools/<key>` → 403). Die OBS-Quellen (`SOURCE_FEATURE`) liefern dann eine leere, durchsichtige Seite, und die Endpunkte (`API_FEATURE`) antworten mit 403, sodass Chat-Befehle stumm bleiben.
- `weather`: `weather`, `rain`, `snow`, `xmas`, `autumn`, `winter`, `spring`, `summer`, `/api/fx/<diese>/…` und das Wetter-Dock `/app/dock/weather`.
- `race`: `car-race`, `car-burnout`, `item-rain`, `/api/fx/car-race…`, `car-drive`, `cars/…`, `track-props/…`, `track-ads…` und der Fahrer-Link.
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

> **WebGL-Stinger** (`js/stinger-gl.js`): **Start je Übergang** – OBS lädt die Übergangsseiten (Browser Transition) einmal und hält sie geladen, auch mit „restart when active“ (gemessen: kein Neuladen je Szenenwechsel). Beim Übergang meldet OBS „sichtbar“ oder „aktiv“ (`obsSourceVisibleChanged`/`obsSourceActiveChanged`, mal das eine, mal das andere); darauf startet die gemeinsame Bildschleife (`S.loop`/`S.run`) die Animation neu, höchstens einmal je Übergang. Frisch geladen zählt die Uhr ab Ladebeginn. Nach Code-Änderungen die Übergänge in OBS neu laden (Eigenschaften öffnen oder OBS neu starten). Den Cut nicht zu knapp wählen (≥ 800 ms), Transition Point in OBS = cut. **Logo-Pool statt Name** – im Dashboard auf der Karte eines WebGL-Stingers **Show** auf Logo stellen; darunter erscheint der Pool (bis zu 10 Bilder, PNG/JPG/WebP bis 6 MB, kein GIF – der Stinger zeichnet das Bild einmal, es bliebe stehen; am besten breit mit transparentem Hintergrund). Der Pool gilt für alle Stinger, jeder Stinger hakt seine Logos an (URL-Parameter `logos=<id>,<id>`, leer = alle) und zeigt bei jedem Übergang eines davon per Zufall, nie zweimal dasselbe hintereinander. Der Server gibt den Pool der Seite als `window.__STINGER_LOGOS__` (`[{id, url}]`) mit (`overlay_app/stinger_logo.py`, Ablage `data/stinger-logo/<tenant>/`, `settings['stinger_logo']` als Liste; ein altes Einzel-Logo wird weiter gelesen); ohne Upload erscheint der Name. Name und Schrift samt Vorschau sind nur bei Show = Name sichtbar. **Zeiten**: `cut` = bis das Bild zu ist (Transition Point in OBS), `hold` = so lange bleibt es danach zu (Standard 0), `dur` = Dauer des Öffnens danach (Standard 1100); in OBS gehört **Duration = cut + hold + dur**, das Dashboard rechnet es vor. Kein SVG, weil es unter der Overlay-Domain Skript ausführen könnte. Die Uhr läuft ab Skriptstart, nicht ab dem Laden der Schrift, damit die Abdeckung pünktlich zum Schnitt steht. Ohne WebGL deckt ein einfacher Fade in der Theme-Hintergrundfarbe ab. Bei „Bewegung reduzieren“ drehen sich die Splitter nicht und der Wirbel läuft langsamer.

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

**Navigation / Domain-Tabs:** `/app/urls?d=…` hat je Domain einen Tab in der Top-Nav: PUBG, Steam, Gothic 1, Stream, **Race**, **Ducks**. Race sammelt die Effects `car-race.html` und `car-burnout.html`, eine Info-Box mit dem Chat-Fahrerlink (`/drive/race/<kanal>`) und dem Rekord-Endpoint (`/s/<token>/api/fx/car-race?cmd=records`) sowie Link-Karten zu den Race-Tools (Car Drive, Car editor inkl. Enten-Fahrer, Car picker, Car gallery, Car viewer, Race HUD preview). Ducks sammelt `duck-greet`, `duck-parade`, `duck-assembly`, `duck-court`, `knife-duck` plus Duck editor/gallery/viewer. Die Zuordnung ist datengetrieben: Schlüssel `"domain"` je Effect in `EFFECT_META` (`overlay_app/overlay_catalog.py`, Standard `stream`, Item Rain bleibt dort) und je Tool in `TOOLS` (`app/views_app.py`). Die Tools stehen zusätzlich weiter unter `/app/tools`; die Suche auf `/app/urls` findet die Karten domainübergreifend.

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
| `/admin/car-list` (`tools/car-list.html`) | **Car list**: alle Autos des Katalogs mit Haken „In races“ (= `vehicles[key].race.on` wie im Car editor, sofort gespeichert), dazu Länge/PS/kg/km/h aus `js/car-race-stats.js`; abgewählte fahren weder im Chatrennen noch in Car Drive mit | Browser-Tab (admin) |
| `/admin/tree-picker` (`tools/tree-picker.html`) | **Tree picker**: alle Baum- und Palmen-Modelle der Strecken-Kulisse in 3D nebeneinander (nummeriert, „Show“ fliegt hin), je Baum Haken „Keep“ – abgewählte landen in `data/track-props/off.json` (GET/POST `/admin/api/track-props`, `fx/track_props.py`) und fehlen sofort im ausgelieferten Katalog; dort stehen dann die übrigen Modelle bzw. der prozedurale Baum | Browser-Tab (admin) |
| `/admin/prop-search` (`tools/prop-search.html`) | **Prop search**: Sketchfab-Treffer für neue Kulissen-Modelle (zuerst Berge und Felsen, `assets/track-props/search-*.json`) als Kacheln mit Vorschaubild, Urheber, Lizenz (eingeschränkte gelb), Dreiecken und Link zur 3D-Ansicht; Haken „Want“ merkt vor (`data/track-props/picks.json`, GET/POST `/admin/api/prop-search`), danach Einbau mit `scripts/build_track_props.py` | Browser-Tab (admin) |
| `/admin/prop-search?set=pubg` | **PUBG vehicle search**: kostenlose Sketchfab-Modelle für jedes PUBG-Fahrzeug, je Fahrzeug gruppiert (Liste `docs/pubg-vehicles.md`, Treffer `assets/cars/search-pubg.json`). Unter den offiziellen Modellen stehen je Fahrzeug die beliebtesten frei ladbaren Modelle des echten Vorbilds (CC BY, CC0 oder Free Standard; 4k bis 1,5 Mio. Dreiecke). PUBG-Nachbauten aus dem Spiel sind wegen der Lizenz bewusst nicht dabei. „3D“ lädt das Modell direkt auf der Seite (`/app/api/cars/preview/<uid>.glb`, beim ersten Mal von Sketchfab). Der Haken „Want“ landet in `data/pubg-vehicle-picks.json`. Ganz oben stehen die 12 offiziellen PUBG-Fahrzeuge von Lionsharp Studios, dem Studio hinter den Spielmodellen. Sie sind nur ansehbar, weil Sketchfab sie nicht zum Download freigibt; „3D“ öffnet dafür den Sketchfab-Viewer. In beiden Listen gibt es jetzt „3D“. |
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
  - `obs-api`, `obs-overlays`, `obs-drive`: je 1 GB.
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
