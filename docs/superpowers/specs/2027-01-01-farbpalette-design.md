# Farbpalette (1. Januar 2027)

**Ziel:** Start (Bauplan-Zeichnung) und App sehen aus wie aus einem Guss. Ausgangspunkt ist das Blau der Skelettzeichnung.

**Drei Farben, ein Farbton (OKLCH ≈ 268°):**

| Rolle | Wert | Wofür |
|---|---|---|
| Papier | `#fbfaf6` | Startblatt, Schrift auf Dunkel |
| Nacht | `#11182d` (`--vitrine`) | Bühne, Karten, Menüs; tief `#060a18`, Flächen `#1d263f`, `#2c3753` |
| Skelettblau (Akzent) | `#213791` auf Papier, `#8daffe` (`--voll`) auf Nacht | Linien, Hauptknopf, Auswahl, Schalter |

Kontraste: Papier/Skelettblau 10,0; Schrift/Nacht 16,9; leise/Nacht 9,4; Hellblau/Nacht 8,1; Schrift/Hauptknopf 8,7.

**Glas:** nachtblau getönt statt grau, weiter durchsichtig (Wunsch vom 25.12.). `e2e/glas.test.mjs` misst beides: Text ≥ 4,5 vor Knochen, Modell scheint mit ≥ 1,8 durch.

**Bleibt, weil es etwas bedeutet:** Gewebefarben, Markierung am Modell (`--marke`), Richtig und Falsch.

**Achtung:** `--vitrine` muss Hex oder rgb bleiben, `viewer.js` liest den Hintergrund als rgb.

**Ansätze:** nur den Film an das alte Graugrün angleichen (wenig Arbeit, aber das Blau bliebe ein Fremdkörper); helle App (bricht die Bühne fürs Modell); **gewählt: alles aus dem Skelettblau ableiten.**

**Filmprobe zum Start:** `docs/superpowers/entwuerfe/2027-01-01-start-film.mjs` (Wegwerf-Probe, nicht Teil der App).
