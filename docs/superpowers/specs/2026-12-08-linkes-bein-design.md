# Linkes Bein: Design (Ergänzung zum Bauplan)

**Stand:** 08.12.2026 · **Gehört zu:** `2026-12-07-3d-lernatlas-design.md` · **Ändert:** §2 (Nicht-Ziele: „das linke Bein“ entfällt) und §8 (Ausschnitt).

## Wunsch und Entscheidung

Der Nutzer will das zweite Bein im Modell und hat **Weg B** gewählt: linkes Bein mit allen Knochen **und** allen Knochenpunkten. Ab jetzt kommt **jede Ebene auf beide Seiten** (Muskeln, Bänder, Leitungsbahnen …).

Verworfen: A (linkes Bein nur als Knochen, Punkte nur rechts) und C (linkes Bein als blasser Umriss).

## Befund

- Z-Anatomy hat alle **31 Knochen des linken Beins**.
- Links ist das **exakte Spiegelbild** von rechts an der Ebene x = 0. Gemessen an Hüftbein, Femur, Tibia, Fibula, Talus und Calcaneus: **0,0 mm** Abweichung. Ohne Spiegeln liegen die beiden Femora 147 mm auseinander, die Messung funktioniert also. Auch die Wirbel sind in sich spiegelgleich.
- Die Beschriftungslinien von Z-Anatomy gibt es **nur rechts**. Darum entstehen die linken Anker nicht aus Beschriftungen, sondern **durch Spiegeln der geprüften rechten Anker**.
- Alle **88 Punkte** liegen seitlich, auch die beiden an der Wirbelsäule (Seitenflächen Th12–L4, Procc. costales L1–L5). Jeder Punkt bekommt also einen linken Zwilling.

## Umfang

- **31 Knochen** links (Femur bis Endphalangen, Sesambeine).
- **88 Knochenpunkte** links und die **3 Teile** des linken Os coxae.
- **27 Gelenke** links. ISG und Symphyse gibt es schon für beide Seiten, sie bleiben einfach.

## So wird gebaut

1. **Zwillinge statt Abschreiben.** `content/knochen.toml` bleibt die eine Quelle. Die Pipeline erzeugt aus jedem rechten Eintrag einen linken:
   - ID mit Endung `-l`. Rechte Punkt-IDs bleiben, wie sie sind.
   - Knochen `-r` → `-l`, Z-Anatomy-Name `.r` → `.l`. Mittellinien-Knochen (Wirbel, Kreuzbein) bleiben.
   - Teil `x` → `x-l`.
   - Alle Inhalte gleich (Latein, Deutsch, Karten, Suchbegriffe).
   - Neu in `knochen.toml`:
     - `status_links` je Punkt und Teil. Er startet mit `"ungeprüft"`.
     - `mittig = true` für künftige Punkte auf der Mittellinie, zum Beispiel das Promontorium: Sie bekommen keinen Zwilling. Heute gibt es keinen solchen Punkt.
2. **Anker links = Spiegelbild** der rechten Anker (x → −x). Ein Test beweist, dass jeder linke Anker auf der linken Knochenoberfläche liegt (Abstand < 0,1 mm).
3. **Prüfung** wie in Stufe 1 (§17):
   - Prüfblätter für links rendern und Blatt für Blatt ansehen.
   - Freigabe mit `status_links = "geprüft"`.
   - Protokoll in `docs/pruefung/stufe-1.md` ergänzen.
   - Ein linker Punkt erscheint nur, wenn er geprüft ist und einen Anker hat.
4. **Seite sichtbar machen.**
   - Die Daten bekommen ein Feld `seite` („rechts“ oder „links“).
   - Gibt es einen Namen zweimal, zeigen der Suchvorschlag und die Karte die Seite.
   - Die Startansicht zeigt beide Beine.
   - Texte, die nur das rechte Bein nennen, werden angepasst: Quellen-Dialog, `claude:search`, Beschreibung der 3D-Ansicht, README, LICENSE-DATEN.md.
5. **Dateigröße und Tempo.**
   - Mit beiden Beinen hat das Modell etwa 367.000 Dreiecke, die Grenze liegt bei 350.000.
   - gltfpack vereinfacht deshalb beim Packen leicht (Verhältnis etwa 0,94). Das ist nicht sichtbar.
   - Die Anker entstehen vorher auf der ungepackten Oberfläche. Die geprüften Lagen bleiben also gleich.
   - Die Datei wird etwa 4,3 MB groß, die Grenze liegt bei 8 MB.
6. **Tests.**
   - pytest: Zwillinge, Spiegelung, Gelenke, Status-Filter, Budget.
   - node: Seite in Suche und Karte.
   - E2E: das linke Femur antippen; „Femur“ suchen zeigt rechts und links; ungeprüfte linke Punkte bleiben unsichtbar.

## Nicht dabei

- Die nächste Ebene oder der Abfrage-Modus. Die Reihenfolge klären wir danach.
- Umbenennen der rechten Punkt-IDs.

## Was es kostet, falls etwas falsch ist

- Ein linker Marker sitzt falsch. Das ist nur möglich, wenn schon der rechte falsch sitzt, denn die Spiegelung ist exakt. „Fehler melden“ fängt das auf.
- Das Modell ruckelt auf schwachen Handys. Dann wird stärker vereinfacht, oder wir prüfen die 350.000-Grenze mit dem Handytest neu.
