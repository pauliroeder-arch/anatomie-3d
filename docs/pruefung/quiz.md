# Prüfprotokoll Quiz

**Stand:** 12.12.2026 · **Geprüft von:** Claude (automatisch, siehe unten). Die Handgriffe auf iPad und iPhone kann nur die Nutzerin bzw. der Nutzer machen; sie stehen am Ende als Liste zum Abhaken.

## Ergebnis

- **Automatische Tests grün:** `npm test` (Einheiten), `npm run e2e` (Browser), `.venv/bin/pytest` (Pipeline). Zahlen im Abschnitt „Testläufe“.
- **Kein Name vor dem Auflösen:** Ein Browser-Test sammelt Text, alle Attributwerte und Feldinhalte in Spalte und Modellfläche, auch aus verborgenen Elementen. Vor „Auflösen“ steht dort weder der lateinische noch der deutsche Name, auch nicht im Namensschild eines vorher normal gewählten Knochenpunkts.
- **Größe:** Die Seite bleibt unter der iOS-Grenze (`IOS_GRENZE` in `scripts/einzeldatei.mjs`).

## Review Focus des Plans

1. **iPad/iPhone-Tastatur:** Jedes Feld hat `autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"`; Enter springt ins nächste Feld, im letzten löst es auf (`enterkeyhint` „next“ / „done“). Browser-Test „Felder: Attribute für iOS, Enter springt weiter“. Ob die iOS-Tastatur das wirklich befolgt, zeigt nur das Gerät (Liste unten).
2. **Schreibweisen:** „M. Gluteus-Medius (rechts)“, „GLUTEUS MEDIUS“ und „Mm. lumbricales“ zählen als richtig, „Nervus fibularis prof.“ als falsch (Abstand zu groß, dafür gibt es „doch richtig“). Einheitentests in `test-js/pruefen.test.mjs`, dazu ein Selbsttest über alle 20 Innervationstexte der Karten.
3. **Doppelt tippen:** Zweimal schnell „Weiter“ oder zweimal Enter macht genau einen Schritt. Browser-Test „Doppelklick auf Weiter: genau ein Schritt“; doppeltes Auflösen ist in der Frage-Karte gesperrt.
4. **Der Speicher antwortet spät:** Antwortet der Datenbereich erst nach dem Zeitlimit oder nachdem schon Antworten gegeben wurden, wird zusammengeführt, nichts geht verloren; es wird nie zweimal gleichzeitig geschrieben. Einheitentests in `test-js/fortschritt.test.mjs`.
5. **Ebene ausschalten, während ihre Frage offen ist:** Die nächste Frage dieser Ebene schaltet sie wieder ein, bevor die Struktur gewählt wird. Browser-Test „Ebene aus während der Runde: nächste Frage schaltet sie ein“.

## Bekannte Grenzen

- **Gruppennamen ohne Tippfehler-Toleranz:** „Quadricpes“ zählt nicht als „Quadriceps“; „doch richtig“ korrigiert das.
- **Seite je Frage zufällig:** Kommt eine Frage in der Runde wieder, kann sie auf der anderen Seite stehen (dieselbe Struktur).
- **Start direkt nach dem Öffnen:** Wer eine Runde startet, bevor der gespeicherte Fortschritt geladen ist (höchstens 10 s), kann schon Geschafftes gefragt bekommen.
- **„doch falsch“ in den ersten Sekunden:** Wird eine Antwort zurückgenommen, bevor der gespeicherte Stand geladen ist, kann der geladene Stand sie wieder als geschafft führen.

## Testläufe

- `npm test`: 95 bestanden, 0 fehlgeschlagen (darunter `einzeldatei.test.mjs`: Seite 3 362 901 Bytes, Grenze 6 302 014).
- `npm run e2e`: 82 bestanden, 0 fehlgeschlagen (20 davon in `e2e/quiz.test.mjs`).
- `.venv/bin/pytest -o addopts="" -q`: 244 bestanden.

## Auf dem iPad und iPhone prüfen

Bitte in der Claude-App, nicht im Browser:

- [ ] **Schalter:** „Quiz“ steht neben „Quellen“ und passt auf das Handy, ohne dass die Zeile umbricht oder seitlich scrollt.
- [ ] **Tastatur:** Beim Tippen von „gluteus medius“ ändert die Autokorrektur nichts, und der erste Buchstabe wird nicht groß.
- [ ] **Enter:** Die Taste rechts unten heißt „Weiter“ bzw. im letzten Feld „Fertig“ und springt ins nächste Feld bzw. löst auf.
- [ ] **Sichtbarkeit:** Das aktive Feld bleibt über der Tastatur sichtbar, auch im letzten Feld einer Muskelfrage.
- [ ] **Wertung:** Richtig und falsch sind auch ohne Farbe am Wort und am Symbol (✓ / ✗) zu erkennen, im hellen und dunklen Modus.
- [ ] **Runde:** „Abfrage starten“, eine Frage absichtlich falsch beantworten, die anderen richtig → die falsche kommt wieder, danach „Beim ersten Versuch richtig: 9 von 10“.
- [ ] **Fortschritt auf dem iPad,** danach den Lernatlas auf dem Handy öffnen: Die Leiste zeigt denselben Stand („… von … geschafft“).
- [ ] **Zurücksetzen:** „Fortschritt zurücksetzen“ fragt „Wirklich zurücksetzen?“ und setzt erst beim zweiten Tippen zurück.
