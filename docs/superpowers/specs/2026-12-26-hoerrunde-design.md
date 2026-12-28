# Hör-Runde: Fragen und Antworten nur zum Hören (26.12.2026)

**Herkunft:** Recherche 24.12., Idee 11. Auftrag vom 25.12.: Verbesserungen aus der Recherche ohne Rückfrage bauen. Nicht im Paket vom 26.12.

## Was man tut
- „Quiz und Üben“ → „Für die Prüfung“ → **Hör-Runde**. Kein Startblatt: Der Tipp auf die Kachel startet die Stimme (iPhones verlangen einen Tipp).
- Zehn Fragen, je ein Muskel und eine Sache: Ursprung, Ansatz, Innervation oder Funktion. Die App liest die Frage vor, lässt **8 Sekunden** zum lauten Antworten, liest die Antwort vor, wartet 4 Sekunden und macht von selbst weiter. Man muss nichts antippen.
- Wer hinsieht: „Antwort hören“ überspringt die Pause, „Saß“ und „Nochmal“ (groß) nach der Antwort, „Pause“ jederzeit. „Nochmal“ bringt die Frage am Ende der Runde einmal wieder. Ohne Tipp zählt die Frage nicht.
- Zur Antwort leuchtet der Muskel im Modell. Am Ende: „8 von 10 saßen“ (nur gezählt, was bewertet wurde) und „Weitere 10“.

## Was vorgelesen wird
- Wörtlich der Text der Karte, nur sprechbar gemacht: Quellenkürzel fallen weg, Abkürzungen werden ausgeschrieben, „L2–L4“ wird „L 2 bis L 4“. Die Karte zeigt den vollen Text.
- Nicht gefragt wird, was vorgelesen nicht verständlich ist: Texte über 170 Zeichen, mit Auslassungen („…“) oder mit Bemerkungen zu den Quellen („DC:“, „nur im bisherigen Eintrag“).
- Nur mit deutscher Stimme (wie der Aussprache-Knopf); ohne sie gibt es die Kachel nicht.

## Bildschirm
Solange die Runde läuft, bleibt der Bildschirm an (`wakeLock`, wo es das gibt). Ist die App nicht zu sehen (andere App, Anruf, Bildschirm gesperrt), hält die Runde an und wartet auf „Weiter“; sonst liefen Fragen ungehört durch.

## Lernstand
„Saß“ und „Nochmal“ zählen für das Tagesziel und die Schwächen der Region (`meldeAntwort`). Kein eigener Wiederholstand: Die Karten im Quiz fragen alle Felder zusammen ab, hier ist es nur eines.

## Teile
`hoerrunde.js` (Texte, Vorrat, Runde; ohne DOM), `hoerblatt.js` (Karte, Stimme, Zeiten) auf `uebungsbuehne.js`. „Ich lerne“ gilt wie bei den anderen Übungen.

## Nachtrag 27.12.2026: aufgenommene Stimme
**Wunsch:** Die Stimme klang „noch sehr computermäßig“. Nach zwei Hörproben gewählt: **Stimme A, ruhig** (Chatterbox Multilingual V3, Klang nach „Thorsten“, CC0; `exaggeration` und `cfg_weight` 0,5). Eine eigene Stimme kann sie später ersetzen: `daten/stimme/referenz.wav` austauschen, alles neu sprechen.

- **Vorab gesprochen:** jede Frage, jede Antwort und jedes mögliche Ergebnis der Runde (941 Sätze). `scripts/stimme/texte.mjs` schreibt sie aus (Zahlen als Wörter), `sprechen.py` spricht, `pruefen.py` hört mit einer Spracherkennung gegen (Schlechtes wird neu gesprochen), `packen.mjs` baut `app/stimme/NN.mp3` und `app/data/stimme.json`.
- **Schlüssel ist der Text.** Ändert sich eine Karte, passt die alte Aufnahme nicht mehr; diesen Satz liest dann die Stimme des Geräts, bis er neu gesprochen ist.
- **Laden:** Pakete von etwa einer halben Million Byte, nach Muskeln geordnet, erst beim Hören. Das Paket der Antwort und der nächsten Frage lädt schon während der Frage. Die Webseite behält gehörte Pakete für ohne Netz, lädt sie aber nie ungefragt.
- **Rückfall:** Kommt ein Paket nicht in 6 Sekunden, liest die Stimme des Geräts, und eine Minute lang wird es nicht neu versucht. Die Kachel gibt es damit auch ohne deutsche Stimme auf dem Gerät.
- **iPhone:** Der erste Ton beginnt noch im Tipp (kurze Stille), danach spielt dasselbe Tonelement weiter. Zieht man die Kopfhörer ab, hält die Runde an.
- **Artifact:** Die Pakete liegen als eigene Dateien neben der Seite (`dist/stimme/`), denn Ton ist als Asset nicht vorgesehen (MP3 wird abgelehnt). In Safari auf dem iPhone gibt claude.ai eigene Dateien nicht heraus (403): Dort liest die Stimme des Geräts vor, und es wird nicht wieder versucht. Auf der Webseite spielt Stimme A überall.
