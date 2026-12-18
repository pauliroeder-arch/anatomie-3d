# P9 – Mündliche Prüfung üben (Prüfungssimulation)

Stand 18.12.2026 · Produktvision `docs/vision/2026-12-17-produktvision.md` (Leuchtturm 1) · Masterplan P9 · Entscheidungen 17.12.: Prüfung = zeigen/benennen, U-A-I aufsagen, Funktion erklären, klinischer Fall.

## Wozu
Die mündliche Prüfung ist ein **Gespräch**: Der Prüfer zeigt oder fragt, man antwortet frei, er hakt nach. Keine Wettbewerber-App übt das. Ziel: **so oft proben, dass die echte Prüfung sich vertraut anfühlt** – für die ganze Schule (P8).

## Ablauf
1. **Thema wählen:** Gelenk/Knochen (Fokus-Vorrat), Kapitel (Region × Ebene) oder „Querbeet“. Dauer 5 / 10 / 15 Minuten.
2. **Gespräch:** Je Struktur eine kurze Folge, wie ein Prüfer sie stellt – nur Felder, für die es Daten gibt:
   - „Zeigen Sie mir …“ → **Zeigen im 3D** (Baustein aus P1b, `app/js/zeigen.js`), oder der Prüfer markiert eine Struktur: „Was ist das?“
   - „Nennen Sie Ursprung, Ansatz und Innervation.“ → **eine freie Antwort** (getippt; auf iPhone/iPad über die **Diktiertaste der Tastatur**; Hinweis einmalig zeigen).
   - „Welche Funktion hat er?“ → freie Antwort.
   - **Nachfrage** (wenn Daten vorhanden): „Und was passiert bei Ausfall?“ (Klinik-Zeile/Fall), „Welcher Nerv, aus welchem Plexus?“, „Durch welche Engstelle?“ (P4-Daten).
3. **Rückmeldung nach jeder Antwort (kurz):** abgedeckte Kernbegriffe grün, fehlende als Lücke („Ansatz fehlt: Tuberositas radii“), Verwechslung benannt („Du hast den Ansatz des M. brachialis genannt“). Quelle der Kartenzeile antippbar.
4. **Ende:** Übersicht je Struktur (✓ sicher · ~ lückenhaft · ✗ nicht gewusst), „Diese 3 wiederholen“ → Leitner/Heute. **Keine Schulnote** (wäre vorgetäuschte Genauigkeit); stattdessen „Kernbegriffe getroffen: 78 %“.

## Bewertung (Kern, ohne KI, überall)
Neue reine Datei `app/js/bewertung.js` (Unit-getestet):
- **Kernbegriffe** einer Kartenzeile: die **fett markierten** Begriffe (`**…**`) und Fachwörter (Latein-Namen von Knochen/Knochenpunkten/Nerven aus `strukturen.json`); Füllwörter ignorieren.
- **Normalisierung:** Groß/klein, Umlaute/ß, Abkürzungen (M./Mm./N./Lig./Proc./Tub. …), Latein ↔ Deutsch über `pruefen.js`/`baueNamen` und `docs/recherche/deutsche-namen.md`-Daten, die schon in `strukturen.json` stecken (`latein`, `deutsch`, `suchbegriffe`).
- **Tippfehler-/Diktat-tolerant:** Ähnlichkeit (Damerau-Levenshtein relativ zur Länge, Schwelle getestet), Wortreihenfolge egal, Diktat-Fehler wie „Tuber ositas“ zusammenfügen.
- **Verwechslung:** genannter Begriff passt zu einem anderen Feld derselben Struktur (U statt A) oder zur Nachbarstruktur derselben Gruppe → eigener Hinweis.
- Ergebnis: `{ getroffen: [], fehlt: [], verwechselt: [], ueberzaehlig: [] }`; Feld gilt als „sicher“ ab allen Pflichtbegriffen (Schwelle je Feld begründet).

## Mit Claude-Fähigkeiten (nur wo verfügbar, nie Pflicht)
- `tts`: Prüferstimme liest die Frage (Text bleibt sichtbar); sonst `speechSynthesis` mit deutscher Stimme, wenn vorhanden; sonst nur Text. Schalter „Prüfer spricht“.
- `dictation`: Mikrofon-Knopf nur, wenn verfügbar (Chromium/Desktop; **nicht iOS**) – sonst Diktiertaste der Tastatur.
- `sample` (KI-Zweitmeinung): Knopf „Ausführliche Rückmeldung“ schickt **nur** Frage, Antwort und die Kartenzeilen mit Quellen; Anweisung: nur gegen diese Zeilen bewerten, fehlende Punkte nennen, nichts ergänzen, was nicht in den Zeilen steht, Deutsch, 3 Sätze. Bei `not_granted`/`rate_limited` ausblenden bzw. später erneut anbieten; nie in Schleife.
- Alles in `declare_capabilities` erst deklarieren, wenn der Code es nutzt (macht die leitende Sitzung).

## Gestaltung
Eigenes Blatt „Prüfung“ (Vitrine-Glas), oben Fortschrittsband der Minuten, Prüferfrage in großer Literata, Antwortfeld groß (Tastatur verdeckt das Modell nie ganz – `visualViewport`), Rückmeldung als ruhige Zeilen mit Häkchen/Lücken-Symbolen (Linienzeichnungen). Einstieg: im Lernen/Heute-Blatt „Mündliche Prüfung üben“ und in Fokus-Karten.

## Qualität
Unit: Bewertung mit echten Kartenzeilen (≥ 30 Testfälle: korrekt, Tippfehler, Diktatfehler, Latein/Deutsch gemischt, Verwechslung U/A, leer, Unsinn). e2e: Gesprächsablauf, Zeigen-Schritt, Rückmeldung, Ende-Übersicht, ohne Claude-Fähigkeiten. Bilder iPhone 15 hoch/quer, iPad → `docs/pruefung/p9/`.

## Nicht-Ziele
Sprachausgabe/-erkennung selbst bauen; Noten vergeben; Inhalte außerhalb der Kartenzeilen bewerten.
