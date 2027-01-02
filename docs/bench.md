# Einstiegs-Prüfstand (`bench/`)

Testumgebung für alles, was eine Figur an einem Auto tut: ein- und aussteigen, auf Haube und Dach klettern, oben stehen, sich während der Fahrt festhalten, absteigen, abspringen. Figur und Autos kommen aus dem Spiel Pilot (`~/git/pilot`, dort wird nur gelesen); die Ergebnisse sind für Pilot gedacht.

Start: `python3 scripts/bench_dev.py` → http://127.0.0.1:8094/ (nur dieser Rechner; anderer Ordner: `PILOT_DIR=…`).

- **Abläufe:** Ein- und Ausstieg sind Pilots Clips (`ExitCar…`, `EnterCar…`), alle 0,1 s in Stützpunkte zerlegt. Klettern, Stehen, Festhalten und Springen berechnet `bench/js/plans.js` aus der gemessenen Karosserie. Autos mit offenem Dach (2CV) haben keine Dach-Abläufe.
- **Problems:** `bench/js/check.js` prüft 30 Bilder je Sekunde: Hand oder Fuß außer Reichweite, Fuß ohne Halt, Knochen durch Karosserie oder Tür, rutschender Fuß, zu schnelle Bewegung. Was schon im Sitzen im Polster steckt, zählt nicht. Die Messung kennt nur Knochen, nicht Kleidung oder Helm; ein Blick auf die Figur bleibt nötig.
- **Ändern:** Stützpunkte in der Tabelle, Urteil und Notiz darunter; „Save vehicle“ schreibt `bench/plans/<auto>.json`. „Overview“ zeigt alle Autos und Abläufe mit Urteil und Zahl der Probleme.

## Format
`scenarios.<name>`: `mark` (`open`, `good`, `rework`), `note`, `changed` (von Hand geändert), `problems` (Zeit des schlimmsten Bildes) und `plan`. Achsen wie in Pilot: x rechts, y oben, z vorne, Meter, Ursprung des Automodells.

| Feld | Inhalt |
|---|---|
| `length`, `seat`, `start`, `end` | Dauer in s, Sitz (Figurenursprung), Standplätze am Anfang und Ende |
| `hip`, `hand_l`, `hand_r`, `foot_l`, `foot_r` | `[t, x, y, z]`: Becken, Handgelenke, Knöchel |
| `yaw`, `lean` | `[t, Grad]`: Blickrichtung des Körpers (+ = rechts), Neigung (+ = nach vorn) |
| `grip_l`, `grip_r` | `[t, 0–1]`: liegt die Hand auf? 0 = hängt locker |
| `door` | `[t, 0–1]`, Scharnier und Winkel stehen oben in der Datei |

Dazwischen gilt dieselbe Kurve wie `track()` in Pilots `tools/blender/exit_clips.py`. Alle Zeiten laufen vorwärts, auch beim Einsteigen.
