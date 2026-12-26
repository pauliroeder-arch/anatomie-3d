# Film „Wie du Essen verdaust“

**Anlass:** Wunsch vom 25.12.: kurze Filme zu den Funktionen einzelner Organe. Die Bauchorgane sind im Modell, bisher erklärt sie nichts im Zusammenhang.

**Ziel:** Wer den Film gesehen hat, kann den Weg sagen und je Station eine Aufgabe: Mund (Stärke), Magen (Säure, Eiweiß), Duodenum (Galle, Pankreassaft), Dünndarm (Aufnahme, Pfortader), Dickdarm (Wasser).

**Nicht dabei:** Hormone (Sekretin, CCK), einzelne Enzyme des Pankreas, Leberstoffwechsel, Krankheiten.

## Schritte (Texte nach DocCheck, Quelle je Schritt)
1. Es beginnt im Mund (Speichel, Amylase)
2. Wellen schieben weiter (Peristaltik)
3. Sauer gemischt (Magensaft, Pepsin)
4. Nur kleine Portionen (Pylorus, 1 bis 3 Stunden)
5. Galle und Enzyme dazu (Duodenum)
6. Hinein ins Blut (Zotten; Fette vor allem in die Lymphe)
7. Erst zur Leber (Pfortader)
8. Wasser zurück (Dickdarm, Rektum)

## Bild
- Im Modell leuchtet je Schritt das Organ, dazu Schädel, Wirbelsäule oder Becken als Orientierung. Das Rektum hat keine Form im Modell und kommt nur in der Zeichnung vor.
- Zeichnungen in `app/js/physiologie-verdauung.js`: `mund`, `rohr`, `magen`, `zwoelf`, `zotte`, `leberweg`, `dickdarm`.

## Ansätze
- **Ein durchgehender Weg (gewählt):** Jede Station baut auf der vorigen auf, das merkt man sich als Geschichte.
- Ein Film je Organ: genauer, aber sechs Filme, und der Zusammenhang fehlt.
- Eine große Zeichnung, durch die der Bissen wandert: am Handy zu klein beschriftet.

## Dabei gefunden
Der Magen der Modellquelle hat vorn ein rundes Schaufenster von rund 5 cm. In der App sah das wie ein Fehler aus; die Wand ist jetzt in ihrer Wölbung geschlossen (`fenster_zu` in `content/organe.toml`).
