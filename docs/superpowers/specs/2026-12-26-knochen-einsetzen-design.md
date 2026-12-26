# Knochen einsetzen: Hand- und Fußwurzel (26.12.2026)

**Anlass:** Spiel 3 aus `docs/recherche/2026-12-24-apps-quizze-spiele.md`. Wunsch vom 24.12.: Verbesserungen aus der Recherche ohne Rückfrage bauen.

## Ablauf
- Drittes Spiel im Startblatt des Körper-Puzzles neben „Aufbauen“ und „Abbauen“: **„Einsetzen“**, dann „Handwurzel“ (8 Knochen) oder „Fußwurzel“ (7). Keine neue Kachel in „Quiz und Üben“.
- Rechte Hand von der Handfläche, rechter Fuß von schräg oben. Die gefragten Knochen sind nur blass da.
- „Wo sitzt das **Os lunatum**?“ Man tippt den Platz. Richtig: Der Knochen gleitet von vorn hinein, die nächste Frage steht sofort da.
- Falsch: ein Hinweis zur Richtung („Die Reihe stimmt. Weiter zum Daumen.“), ohne den angetippten Knochen zu verraten. Beim zweiten Mal falsch oder „Weiß ich nicht“: Er setzt sich ein und leuchtet, weiter mit „Weiter“. Er kommt am Ende einmal wieder.
- Zum Schluss: „7 von 8 auf Anhieb“, bei der Hand die zwei Merksprüche von den Karten (Wikipedia), Knopf zur anderen Wurzel.

## Entscheidungen
- **Tippen statt Ziehen:** Ziehen dreht das Modell.
- **Hinweise aus der Lage** (`ort` in `app/js/wurzel.js`): Reihe zuerst, dann die Seite. Ein Browsertest vergleicht die Tabelle mit den Schwerpunkten im Modell.
- **Os pisiforme** liegt vor dem Os triquetrum, **Talus** auf dem Calcaneus: eigene Hinweise (davor/dahinter, höher/tiefer).
- Zählt nur fürs Tagesziel, verändert keine Wiederholstände. Kein Zeitlimit, keine Punkte.

## Verworfen
- Eigene Kachel in „Quiz und Üben“: Die Liste wurde gerade erst verschlankt.
- Den gesuchten Knochen neben der Hand schweben lassen: Er fehlte dann an seinem Platz, die Lücke verriete ihn.
