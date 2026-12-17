# Bestandsaufnahme Phase 1 (17.12.2026)

> **Zweck:** Grundlage für Phase 2 (Produktkonzept) und Phase 3 (Plan) aus `docs/masterprompt-premium.md`. **Es wurde kein Code geändert.** Gelesen, bedient (Playwright), gemessen, geschrieben.
> **Stand des Codes:** Commit `e9d933b` (Branch `claude/premium-phase-1`, identisch mit `claude/gallant-sagan-os2tg2`).
> **Bilder:** `docs/bestandsaufnahme/2026-12-17/` (JPEG, Faktor 1, 110 Dateien, 5,5 MB).
> **Grenzen:** Chromium mit **Software-WebGL**, kein echtes iPhone/iPad. Die Bildschirmtastatur ist **nachgebaut** (graue Fläche in iOS-Höhe), Zeiten zeigen nur die Richtung. Was nicht gemessen werden konnte, steht ausdrücklich dabei.

---

## 1. Kurzfazit

**Stärken**
1. **Inhalt und Technik tragen:** 1056 Einträge (560 Schlüssel, links/rechts zusammen), jede Kartenzeile wird von der Pipeline gegen die Zusammenfassung geprüft; `npm test` 128/128 grün in 2 s, `pytest` 275 grün.
2. **Die Vitrine funktioniert:** Start mit Poster (Erstbild nach 0,08 s lokal, 1,3 s bei „Fast 3G“), Suche → Karte in **2 Tipps**, alle Haupt-Tippflächen ≥ 44 px, Fokusring da, Fehlerzustände (kein WebGL, kein Speicher, Ebene lädt nicht) fangen sich ohne Absturz.
3. **Schlanke Seite:** 7,65 MB von 12 MB erlaubt (**4,35 MB Luft** für Schädel, Hals, Gefäße).

**Größte Probleme**
1. **Quiz auf dem iPhone quer unbenutzbar:** die Frage-Karte schrumpft auf **28 px** Höhe (8 %), Eingabefelder liegen unter dem Rand (`iphone15-quer-18b-…`).
2. **Quiz auf dem iPhone hoch:** Tastatur springt sofort auf (Autofokus), von der Frage bleibt ein **60-px-Streifen Modell** sichtbar; „Auflösen“ liegt bei einer Muskelfrage **hinter** dem Bildrand (y = 716 bei 659 px Höhe).
3. **Nur Freitext:** keine Chips, kein Zeigen im 3D, keine Karteikarte. Bei Muskeln sind **250 von 502 Feldern (50 %)** Selbstbewertung (U und A).
4. **Lernstand ist nur „geschafft ja/nein“:** kein Zeitstempel, keine Fälligkeit, kein Streak, kein „Heute“. `leitner.js` (Branch `8b-g`) hat erst die vier Noten, **keine Intervalle**.
5. **Karte und Tour verdecken das Modell:** iPhone hoch zeigt bei geöffneter Karte **39 %**, mit Tour **28 %** der Fläche frei; der Tourname wird abgeschnitten.
6. **Inhaltslücken:** kein Schädel, keine Halsmuskeln, keine Gefäße im 3D; **Funktion nur bei 68 %** der Muskeln, **klinischer Hinweis bei 5 von 127**.
7. **Tests:** 2 von 161 E2E-Tests sind in dieser Umgebung **reproduzierbar rot** (beide zeitabhängig); E2E dauert **6 Minuten**.

---

## 2. Architekturübersicht

Kein Framework, ES-Module, three.js über Import-Map (CDN), Auslieferung als **eine HTML-Datei** (`scripts/einzeldatei.mjs`, esbuild bündelt `app/js/main.js`, Modelle gzip+base64 eingebettet). Python-Pipeline erzeugt Modelle und `app/data/strukturen.json` aus Z-Anatomy und `content/*.toml`.

### 2.1 App (`app/`)

| Modul | Aufgabe | Zeilen | Risiko |
|---|---|---:|---|
| `js/viewer.js` | three.js-Szene, Laden mit Fortschritt, Materialien, Kamera, Gesten, Raycast, Notbremse, `webglcontextlost` | 1460 | **hoch:** eine Klasse für alles; Materialien (Z. ~50–1300) und Gesten (Z. ~1030) hängen zusammen; fast nur über E2E getestet |
| `js/oberflaeche.js` | Ladeanzeige, Fehler, Hinweise, Karte, Dock, Quiz-Leiste, Quellen (nur `textContent`) | 643 | **mittel:** mischt Dock, Quiz-Leiste und Quellen; jede Quiz-Änderung (P1) und Ebenen-Blatt (P3) landen hier |
| `js/main.js` | Einstieg, globaler Zustand (`gewaehlt`, `isolierung`, `anzeige`), `atlas`-Objekt, Verdrahtung | 399 | **mittel:** Zustand als Modulvariablen, `window.__atlas` ist die Test-Schnittstelle |
| `js/quizsteuerung.js` | Quiz-Ablauf: freies Üben, Runde zu 10, Wertung, Fortschritt merken | 285 | **mittel:** Kern von P1; Zustandsmaschine mit Zähler `lauf` gegen Rennen |
| `js/karte.js` | Daten → Kartenmodell (rein), Modell → DOM, Merken, „Fehler melden“ | 244 | niedrig; 14 Unit-Tests |
| `js/start.js` | Ladezeichnung (Lichtpunkt zeichnet Silhouette), Zustände `html[data-start]` | 224 | niedrig; `test-js/start.test.mjs`, `e2e/start.test.mjs` |
| `js/touren.js` | 6 geführte Touren, Leiste, „Weiter“ | 194 | niedrig; Daten in `app/data/touren.json` (6 KB) |
| `js/quizkarte.js` | DOM der Frage, Wertung, Stapelende | 187 | **mittel:** nur Textfelder; ein Chip- oder Zeige-Modus braucht hier eine zweite Darstellung |
| `js/fortschritt.js` | Fortschritt in Artifact-DB (`claude.use("db")`) oder nur Speicher, Zeitlimit 10 s, Grabsteine beim Vergessen | 164 | **mittel:** Datenmodell ist `{version:1, geschafft:[Schlüssel]}`; für „Heute fällig“ muss es wachsen |
| `js/orientierung.js` | Gesten-Hilfe, Knopf „Ansicht zurücksetzen“ (`localStorage`) | 146 | niedrig |
| `js/suche.js` | Suche über Latein/Deutsch/Suchbegriffe, Damerau-Levenshtein | 113 | niedrig; 18 Tests |
| `js/pruefen.js` | Antwortprüfung: Namen, Innervation (feste Liste von 30 Nervennamen), Muskeln an Punkten | 152 | **mittel:** Nervenliste von Hand; neue Nerven ohne Eintrag = falsch bewertet |
| `js/quiz.js` | Vorrat, Fragenfelder, Wertung (rein) | 95 | niedrig; 9 Tests |
| `js/stapel.js` | Runde zu 10 mit Wiederholung (rein) | 59 | niedrig; 6 Tests |
| `js/merken.js`, `verlauf.js`, `isolieren.js`, `organe.js`, `eingebettet.js`, `tastatur.js`, `text.js`, `modell.js` | kleine Helfer | 13–37 | niedrig |
| `index.html` | Markup, **CSS inline (≈ 45 KB, ~600 Zeilen)**, Import-Map mit SRI, Poster-SVG | 831 | **mittel:** alle Schritte berühren dieselbe Datei (Merge-Konflikte), kein CSS-Modul |
| `data/strukturen.json` | 1056 Strukturen, 165 Gelenke, 76 Quellen | 975 KB | niedrig (erzeugt) |

**Abhängigkeiten (vereinfacht):** `main` → alle; `oberflaeche` → `karte`, `touren` (Symbol), `quizkarte`; `quizsteuerung` → `quiz`, `pruefen`, `stapel`; `quiz` → `pruefen`; `pruefen` → `text`, `suche`; `tastatur` → `oberflaeche` (nur Konstanten). Keine Zyklen gefunden.

### 2.2 Pipeline, Skripte, Inhalte

| Teil | Aufgabe | Zeilen | Risiko |
|---|---|---:|---|
| `pipeline/inhalte.py` | lädt `content/*.toml`, **prüft jede Kartenzeile wörtlich** gegen `zusammenfassung.md` oder eingetragene Quelle, baut `strukturen.json` | 663 | **mittel:** das Herzstück der Korrektheit; 27 Tests in `tests/test_inhalte.py` |
| `pipeline/blendfile.py`, `geometrie.py`, `modifier.py`, `zanatomy.py` | liest Z-Anatomy (`daten/Startup.blend`) nur als Daten, Geometrie | 1200+ | **mittel:** braucht `daten/` (nicht im Repo), 52 Tests daran übersprungen |
| `pipeline/build_*.py` (7) | je Ebene Modell bauen; `gltfpack` verkleinert | je 95–323 | niedrig |
| `content/*.toml` + `zusammenfassung.md` | Quelle der Inhalte, 485 KB (davon 241 KB Zusammenfassung, 1668 Zeilen) | – | Quellenlage siehe Anhang B |
| `scripts/einzeldatei.mjs` | Einzeldatei, Grenze `GROESSEN_GRENZE` 12 000 000 B | 101 | niedrig; 11+3 Tests |
| `scripts/messung-bildzeit.mjs` | Bildzeit beim Drehen, CPU 4× gedrosselt | 23 | – |
| `e2e/`, `test-js/`, `tests/` | Browser-, Node-, Python-Tests | – | siehe 5.4 |

**Gesamt:** `app/js` 4 576 Zeilen, `index.html` 831, `pipeline` 4 964, `scripts` 273; Tests: `tests/` 3 803, `test-js/` 1 447, `e2e/` 4 130 Zeilen.

---

## 3. Funktionsliste mit Status

**erledigt** = im Stand `e9d933b`; **in Arbeit** = nur auf eigenem Branch, nicht gemergt; **offen** = nirgends vorhanden.

### 3.1 Erledigt

| Funktion | Nachweis |
|---|---|
| Vitrine (dunkle Bühne, Glas mit Lichtkante, Federkurven) | `app/index.html` (Tokens Z. 24–66), `e2e/feinschliff.test.mjs`, Spec `…/2026-12-12-gestaltung-design.md` |
| Start: Lichtpunkt zeichnet Silhouette = Ladeanzeige | `app/js/start.js`, `test-js/start.test.mjs`, `e2e/start.test.mjs` |
| Dock mit 5 Ebenen + Durchsicht-Regler (oberste sichtbare Ebene) | `oberflaeche.js`, `e2e/app.test.mjs` (81 Tests) |
| Karte als natives Blatt mit Rastpunkten, Schwung | `karte.js`, `test-js/karte.test.mjs`, `e2e/feinschliff.test.mjs` |
| iPad-Blatt, Querformat (Dock links, Karte rechts) | `e2e/querformat.test.mjs` (4), `e2e/feinschliff.test.mjs` |
| Gesten-Hilfe, „Ansicht zurücksetzen“ | `orientierung.js`, `e2e/orientierung.test.mjs` (**1 Test rot**, siehe 5.4) |
| Doppeltipp: leer = zurücksetzen, Struktur = wegnehmen (+ „Zurück“/„Alle zeigen“) | `viewer.js:1033`, `e2e/rueckweg.test.mjs`; **im Lauf bestätigt** (Chip „1 ausgeblendet“) |
| Zurück-Chip mit Verlauf (max. 20) | `verlauf.js`, `e2e/rueckweg.test.mjs` (**kein** `test-js` dafür) |
| Merken-Stern (`localStorage`, mit try/catch) | `merken.js`, `test-js/merken.test.mjs`; **ohne `localStorage` im Lauf geprüft:** Karte und Stern da, keine Konsolenfehler |
| 6 Lern-Touren (Hüftgelenk 11 Schritte, N. ischiadicus, Pes anserinus, Rotatorenmanschette, Plexus brachialis, Organe Oberbauch) | `touren.js`, `app/data/touren.json`, `test-js/touren.test.mjs`, `e2e/touren.test.mjs` |
| Tastenkürzel (`/`, `R`, `1`–`5`, `Esc`) | `tastatur.js` (kein eigener Test) |
| Realistische Oberflächen (Gewebe-Materialien) | `viewer.js` ~Z. 50–1300, `scripts/bilder-oberflaechen.mjs`, Bilder `docs/pruefung/stufe-8b-r/` |
| Quiz mit Freitext, Auto-Abfrage in 10er-Runden mit Wiederholung | `quiz*.js`, `stapel.js`, `pruefen.js`, `e2e/quiz.test.mjs` (28), `test-js/quiz|stapel|pruefen.test.mjs` |
| Fortschritt in Artifact-Datenbank (Fallback nur Sitzung) | `fortschritt.js`, `test-js/fortschritt.test.mjs` (15); **im Lauf geprüft:** DB hängt → nach Zeitlimit Hinweis; `set` wirft → Hinweis „nur bis zum Schließen“ |
| Notbremse Pixelverhältnis, `webglcontextlost` | `viewer.js:86, 276`, `e2e/tempo.test.mjs` |
| Einzeldatei ≤ 12 MB | `scripts/einzeldatei.mjs`, `e2e/einzeldatei.test.mjs`, `test-js/einzeldatei.test.mjs` |
| Ebenen: Knochen 181, Muskeln 253, Bänder 137, Knorpel 114, Nerven 74, Organe 31 (je mit beiden Seiten) | `docs/pruefung/stufe-*.md` |
| Suche mit Tippfehlern, Touren in der leeren Suche (7 Einträge) | `suche.js`, `test-js/suche.test.mjs`; Lauf `iphone15-hoch-12-…` |

### 3.2 In Arbeit (Branch)

| Funktion | Stand | Nachweis |
|---|---|---|
| **Prüfungsmodus: Selbstbewertung Nochmal/Schwer/Gut/Leicht + Nerven im Quiz** | Branch `origin/claude/8b-g`: 2 Commits (`b106027` Nerven, `b2f8a6c` Selbstbewertung), **40 Commits hinter** dem Hauptzweig. Commit-Text: „e2e noch ungeprüft“, neuer E2E-Test „hängt“. `leitner.js` hat nur die 4 Noten und `vorgabe()`; **keine Intervalle, keine Fälligkeit** (Kommentar nennt sie nur). Nerven-Prüfung: richtig ab **50 %** der Muskeln (`pruefeGebiet`). | `git diff origin/claude/gallant-sagan-os2tg2...origin/claude/8b-g` (10 Dateien, +245/−42) |
| **Ladebild ohne Vorschau + Dock mit Wölbung (`claude/8c-dock`)** | **Branch auf dem Remote nicht gefunden** (`git ls-remote`: 38 Branches, keiner mit `8c`). Vermutlich lokal in einer anderen Sitzung. | – |
| Durchsichtige Organe (Pleura, 25 %) | Code ist im Hauptzweig (`organe.js:15`, `viewer.js:51`), Branch `7-task-3b` bleibt formal ungemergt | `test-js/organe.test.mjs` |

### 3.3 Offen

| Funktion | Bezug | Bemerkung |
|---|---|---|
| Antwort-Chips (Multiple Choice) | P1 | Daten dafür sind weitgehend da, Anhang A.4 |
| Zeigen im 3D als Antwortart | P1 | `viewer.strahl(x, y)` existiert (`viewer.js:764`) |
| Karteikarte mit Selbstbewertung im Hauptzweig | P1 | nur auf `8b-g` |
| Kompaktes Quiz-Blatt ≤ 35 % Höhe, Einstellungsmenü für „Zurücksetzen“, 10-s-Rückgängig | P1 | heute Karte 38–46 % (iPhone hoch), **8 % bis unbenutzbar** (iPhone quer) |
| Lernzentrale „Heute“, Tagesziel, Streak, Kapitel-Ringe | P2 | Datenmodell kennt nur `geschafft` |
| Lang-Drücken-Blatt je Ebene, Regions-Filter | P3 | – |
| Aussprache (`speechSynthesis`), Funktion/Klinik als eigene Kartenabschnitte | P3 | Funktion steckt unter „mehr“ |
| Bewegungsansicht (Gelenkachsen, Agonist/Antagonist) | P4 | Text in `zusammenfassung.md` Abschnitt 4 (nur untere Extremität); **keine Achsen als Daten** (`knorpel.toml` hat nur `bewegung = { art = "kugel" }`) |
| Engstellen-Marker, Lähmungsbilder, Fallbeispiele | P4 | Daten teils vorhanden: 11 von 37 Nerven mit „Ausfall“, 4 mit „Engstelle“ |
| Schädel, Halsmuskeln, Gefäße | P5 | Gefäße nur als Text (Abschnitt 5 der Zusammenfassung) |
| Hinweis im Info-Dialog, was gespeichert wird; Export/Import | P6 | Info-Dialog hat Quellen, Tastenkürzel, Programm, Inhalte, **nichts zum Speichern** |
