# Bauplan: „Üben“ aufräumen

**Entwurf:** `docs/superpowers/specs/2027-01-01-ueben-aufraeumen-design.md`

## Aufbau
- `app/js/main.js`: `atlas.setzeQuiz(an)` (ein Weg hinein und heraus), `atlas.beiQuiz(fn)` (wer weichen muss), `atlas.quizBereit()`. Der Schalter `#quiz-an` und seine Ereignisse entfallen.
- `app/js/quizsteuerung.js`: `setzeRundenEnde({ text, beiEnde })` gilt für jede Runde; Ebenen merken und zurückstellen; neue Fragen reihum (`stapel.js`).
- `app/js/heuteblatt.js`: Seiten `start`, `modell`, `spiele`, `stand`.
- `app/index.html`: Leiste im freien Üben mit „Beenden“ statt „Abfrage starten“ und „Fokus wählen“.

## Worauf besonders zu achten ist
1. Nach jeder Runde sind Startknopf, Suche und „Üben“ wieder da, auch nach Abbruch, Fehler, Zurück-Geste und Gerätedrehung.
2. Die Runde verrät keinen Namen: Karten, Schilder und Engstellen bleiben aus, solange sie läuft.
3. Halb beantwortete Fragen zählen beim Abbrechen wie bisher.
4. Vorlesehilfe und Tastatur: Der Fokus geht beim Seitenwechsel auf die Überschrift, zurück auf die Zeile.

## Schritte
- [ ] **1. Fragen vom Modell lösen**, reihum über die Ebenen, „Nur 3 Fragen“ immer.
- [ ] **2. Rückweg aus jeder Runde**, Ebenen zurückstellen.
- [ ] **3. „Abfragen“ auf allen Karten**, „Antippen und raten“, Schalter und „Fokus wählen“ weg.
- [ ] **4. Blatt „Üben“ mit Seiten**, Doppeltes weg.
- [ ] **5. „Willkommen“, Spiel am Rundenende, „Nur diese Ebene“ weg.**
- [ ] **6. Ansehen auf Handy und iPad**, Designregeln, voller Testlauf.
