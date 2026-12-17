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
| `pipeline/blendfile.py`, `geometrie.py`, `modifier.py`, `zanatomy.py` | liest Z-Anatomy (`daten/Startup.blend`) nur als Daten, Geometrie | 1200+ | **mittel:** braucht `daten/` (nicht im Repo), 77 Tests daran übersprungen |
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

---

## 4. Ablauf-Befunde je Gerät

Läufe: `lauf.mjs` (Playwright, Touch-Tipps auf Handy/iPad, Maus am Desktop, Faktor 1). **Frei** = Anteil der Bildfläche, der nicht von Leiste, Karte, Dock, Chips oder Tour-Leiste bedeckt ist (Raster 40 px). Tastatur: iPhone hoch 291 px, iPhone quer 200 px, iPad hoch 313 px, iPad quer 400 px (aus Erfahrungswerten, **nicht** vom echten Gerät).

### 4.1 Tipps bis zum Ziel (gleich auf allen Geräten)

| Ablauf | Tipps | Anmerkung |
|---|---:|---|
| Struktur suchen → Karte | **2** (Feld, Vorschlag) + Tippen | Muskelebene schaltet sich dabei **von selbst** ein |
| Ebene an/aus | **1** | Dock, immer sichtbar |
| Durchsicht ändern | **2** (Knopf „Durchsicht“, Schieber) | Schieber gilt der obersten sichtbaren Ebene |
| Isolieren / wieder zeigen | **3** / **1** (Suche 2 + Knopf; „Alles zeigen“) | Knopf in der Karte |
| Wegnehmen / zurückholen | **2 / 1** (Doppeltipp; „Alle zeigen“) | **bestätigt** |
| Ansicht zurücksetzen | **1** (Knopf 44 × 44) oder Doppeltipp leer | erscheint erst nach Drehen |
| Tour starten → erster Schritt | **2** (leere Suche, Tour) | danach **1** je Schritt; „Hüftgelenk“ = 11 Schritte |
| Quiz Antippen: eine Frage | **3** + Felder (Schalter, Struktur, Auflösen) | Muskel: 4 Felder + 2 Selbstbewertungen + Weiter ≈ **9** |
| Auto-Abfrage starten | **2** (Schalter, „Abfrage starten“) | 10er-Runde, falsche kommen wieder |
| Fortschritt zurücksetzen | **2** (Knopf, Rückfrage innerhalb 5 s) | **kein Rückgängig**, Knopf steht neben „Abfrage beenden“ |

### 4.2 iPhone 15 hoch (393 × 659)

| Ablauf | Befund | Bild |
|---|---|---|
| Start | Poster-Silhouette nach 0,25 s, „Modell wird geladen … 2,6 von 2,6 MB“; fertig nach 3–4 s (lokal). Frei 82 % | [01](2026-12-17/iphone15-hoch-01-start-poster.jpg), [02](2026-12-17/iphone15-hoch-02-start-fertig.jpg) |
| Suche | 2 Vorschläge, Liste 118 px hoch, nichts verdeckt | [03](2026-12-17/iphone15-hoch-03-suche-vorschlaege.jpg) |
| Karte (M. gluteus medius) | Karte 303 px = **46 %** Höhe, **39 % frei**; sichtbar nur Kopf + U, A, I (Rest scrollt), Funktion unter „mehr“ | [04](2026-12-17/iphone15-hoch-04-karte-muskel-erster-stand.jpg) |
| Ebenen + Durchsicht | Dock 64 px, Regler 86 px; mit allen 5 Ebenen weiter 39 % frei, Modell hinter der Karte kaum erkennbar | [06](2026-12-17/iphone15-hoch-06-ebene-muskeln-an.jpg), [07](2026-12-17/iphone15-hoch-07-durchsicht-50.jpg), [09](2026-12-17/iphone15-hoch-09-alle-ebenen.jpg) |
| Isolieren | Chip „Isoliert“ 194 × 52, frei 36 % | [10](2026-12-17/iphone15-hoch-10-isoliert.jpg) |
| Doppeltipp | „1 ausgeblendet“-Chip 317 × 52; leere Fläche → Zurücksetzen-Knopf 44 × 44 | [11](2026-12-17/iphone15-hoch-11-doppeltipp-struktur.jpg) |
| Touren | 7 Einträge in der leeren Suche (Liste 395 px); Tour-Schritt: Modell nur **28 % frei**, **Tourname abgeschnitten** („Hüftgelenk: Knochen, B…“), Karte zeigt 2 Zeilen | [12](2026-12-17/iphone15-hoch-12-leere-suche-touren.jpg), [13](2026-12-17/iphone15-hoch-13-tour-schritt1.jpg), [14](2026-12-17/iphone15-hoch-14-tour-schritt2.jpg) |
| Quiz-Leiste | 140 px (Stand, Balken, **„Fortschritt zurücksetzen“ neben dem Startknopf**, Hinweis) | [15](2026-12-17/iphone15-hoch-15-quiz-an.jpg) |
| Quiz Knochenfrage | Karte 249 px = 38 %, 1 Feld; Modell **28 % frei** | [16](2026-12-17/iphone15-hoch-16-quiz-frage.jpg) |
| **Quiz Muskelfrage** | Karte 303 px, Inhalt **503 px** (nur 60 % sichtbar), 4 Felder; **„Auflösen“ bei y = 716 > 659 → nur durch Scrollen in der Karte** | [18b](2026-12-17/iphone15-hoch-18b-quiz-muskelfrage.jpg) |
| **Quiz mit Tastatur** | Felder **Ansatz und Innervation verdeckt**; zwischen Quiz-Leiste (bis y 214) und Karte (ab y 274) bleiben **60 px Modell** (9 % der Höhe). Autofokus öffnet die Tastatur bei jeder Frage sofort | [17](2026-12-17/iphone15-hoch-17-quiz-tastatur-simuliert.jpg), [18c](2026-12-17/iphone15-hoch-18c-quiz-muskel-tastatur-simuliert.jpg) |
| Quiz Auflösung | 6 Knöpfe (4 × „doch richtig“, „Karte zeigen“, „Weiter“), Inhalt **1002 px** in 301 px Karte = **3,3 Bildschirme scrollen** | [18d](2026-12-17/iphone15-hoch-18d-quiz-muskel-aufloesung.jpg) |
| Auto-Abfrage | „Frage 1 von 10 · 0 von 367 geschafft“; frei 28 % | [19](2026-12-17/iphone15-hoch-19-quiz-runde-frage.jpg) |

### 4.3 iPhone 15 quer (734 × 343)

| Ablauf | Befund | Bild |
|---|---|---|
| Layout | Dock senkrecht links (72 px), Spalte rechts 294 px; Karte 253 px; frei 57 % | [04](2026-12-17/iphone15-quer-04-karte-muskel-erster-stand.jpg) |
| Tour | Leiste 120 px hoch von 343 → frei 45 % | [13](2026-12-17/iphone15-quer-13-tour-schritt1.jpg) |
| **Quiz (freies Üben)** | Quiz-Leiste 230 px, **Frage-Karte nur 28 px** (8 % der Höhe; Inhalt 481 px, sichtbar 26 px): **Frage nicht benutzbar** | [18b](2026-12-17/iphone15-quer-18b-quiz-muskelfrage.jpg), [16](2026-12-17/iphone15-quer-16-quiz-frage.jpg) |
| Quiz-Runde | Karte 177 px (52 %), 2 Felder; knapp, aber bedienbar | [19](2026-12-17/iphone15-quer-19-quiz-runde-frage.jpg) |
| Tastatur 200 px | Tastatur bedeckt fast die ganze Spalte (Oberkante y = 143 von 343), Feld verdeckt | [17](2026-12-17/iphone15-quer-17-quiz-tastatur-simuliert.jpg) |

### 4.4 iPad Pro 11 hoch (834 × 1194)

| Ablauf | Befund | Bild |
|---|---|---|
| Layout | Dock mittig 480 px, Karte 600 × 480 (**40 %**), Quiz-Leiste volle Breite oben (814 × 140); frei 57 % (Karte), 76 % (Quiz-Leiste) | [04](2026-12-17/ipad11-hoch-04-karte-muskel-erster-stand.jpg), [15](2026-12-17/ipad11-hoch-15-quiz-an.jpg) |
| Quiz mit Tastatur 313 px | Feld knapp verdeckt (Feldkante y 1035 > Tastatur y 881), aber **72 %** Modell oberhalb; Muskelfrage 35 % Höhe, Auflösen erreichbar | [17](2026-12-17/ipad11-hoch-17-quiz-tastatur-simuliert.jpg), [18b](2026-12-17/ipad11-hoch-18b-quiz-muskelfrage.jpg) |
| Tour | Leiste 480 × 120 über dem Dock, Karte 406 px, frei 57 % | [13](2026-12-17/ipad11-hoch-13-tour-schritt1.jpg) |

### 4.5 iPad Pro 11 quer (1194 × 834) und Desktop (1440 × 900)

| Ablauf | Befund | Bild |
|---|---|---|
| Layout | Seitenspalte 404 px rechts, Modell links; frei 65 %; **gute Aufteilung** | [04](2026-12-17/ipad11-quer-04-karte-muskel-erster-stand.jpg), [04](2026-12-17/desktop-1440-04-karte-muskel-erster-stand.jpg) |
| Quiz | Frage-Karte 592 px (71 %), 4 Felder und Auflösen sichtbar, Tastatur (400 px) verdeckt das Feld **nicht** (iPad quer) | [16](2026-12-17/ipad11-quer-16-quiz-frage.jpg), [18b](2026-12-17/ipad11-quer-18b-quiz-muskelfrage.jpg) |
| Desktop | Alles bedienbar; Quiz-Karte 658 px; Tastenkürzel vorhanden | [16](2026-12-17/desktop-1440-16-quiz-frage.jpg) |

### 4.6 Fehlerzustände (iPhone 15 hoch, `fehler.mjs`, `fehler3.mjs`)

| Zustand | Ergebnis | Bild |
|---|---|---|
| **`localStorage` wirft** | App startet, Karte und Stern funktionieren, **keine Konsolenfehler** | [fehler-1](2026-12-17/fehler-1-ohne-localstorage.jpg) |
| **Datenbank antwortet nie** (`claude.use` hängt) | „Abfrage starten“ zeigt **7 s lang nichts**, erst dann Frage 1 (Zeitlimit 10 s ab Seitenstart); Hinweis „Fortschritt wird nur bis zum Schließen gemerkt.“ | [fehler-2](2026-12-17/fehler-2-datenbank-haengt.jpg) |
| **Datenbank liest, aber `set` scheitert** | Hinweis erscheint nach dem ersten „Weiter“ (richtig): „Fortschritt wird nur bis zum Schließen gemerkt.“, Zähler zählt weiter (1 von 240) | [fehler-3](2026-12-17/fehler-3-speichern-scheitert.jpg) |
| **Kein WebGL** | Text „Dieses Gerät kann die 3D-Ansicht nicht anzeigen.“ + „Suche und Karten funktionieren trotzdem.“, Suche und Karte gehen | [fehler-4](2026-12-17/fehler-4-ohne-webgl.jpg) |
| **Ebene lädt nicht** (`muskeln.glb` abgebrochen) | Hinweis „Die Muskeln konnten nicht geladen werden.“, Schalter springt zurück auf aus | [fehler-5](2026-12-17/fehler-5-ebene-ladefehler.jpg) |
| **Laden langsam („Fast 3G“)** | Poster nach 1,3 s, dann **38 s** Ladezeichnung (7,65 MB), Modell bereit nach 41,6 s; kein Abbruch, aber lange Wartezeit (siehe 5.2) | – |
| **Zeitabhängige Tests** | siehe 5.4 | – |

**Nicht geprüft:** echtes iOS-Verhalten der Tastatur (Seitenverschiebung, `visualViewport`), Berührungsgefühl des Blatts, Apple-Pencil, VoiceOver, Safari-Eigenheiten, Artifact-Umgebung von claude.ai (echte `claude.use("db")`-Antwortzeiten).

---

## 5. Messwerte

Umgebung: Linux-Container, Chromium (Playwright), **Software-WebGL**, `dist/index.html` mit `npm run einzeldatei` neu gebaut (0,6 s).

### 5.1 Seitengröße (`dist/index.html`)

| Teil | MB | Anteil |
|---|---:|---:|
| Modell Knochen | 2,38 | 31,0 % |
| Modell Muskeln | 1,53 | 20,0 % |
| Modell Knorpel | 0,81 | 10,6 % |
| Daten (`strukturen.json`) | 0,78 | 10,1 % |
| Modell Organe | 0,72 | 9,4 % |
| Modell Bänder | 0,67 | 8,8 % |
| Modell Nerven | 0,53 | 6,9 % |
| Code (gebündelt) | 0,17 | 2,2 % |
| HTML/CSS/Poster | 0,06 | 0,8 % |
| **Gesamt** | **7,65** | **64 % von 12,0 MB** |

Frei: **4,35 MB**. three.js (≈ 1–2 MB, CDN) kommt zusätzlich und zählt nicht mit. Ein Schädel in der Dichte der Knochen (181 Knochen = 2,38 MB) wäre grob **0,3–0,6 MB** (Schätzung, nicht gemessen).

### 5.2 Ladezeit (Chromium, 393 × 659, Seite aus dem lokalen Server; three.js lokal, also **nicht** gedrosselt)

| Bedingung | Erstbild (FCP) | Seite komplett | Modell bereit |
|---|---:|---:|---:|
| ohne Drosselung | 0,08 s | 0,09 s | 3,2 s |
| „Fast 3G“ (1,6 Mbit/s ↓, 750 kbit/s ↑, 150 ms) | **1,3 s** | **38,4 s** | **41,6 s** |

Die Seite wird beim Laden schon gezeichnet (Poster + Lichtpunkt), aber **die Knochen sind erst nach dem ganzen Download da**: alle sechs Modelle stecken in der einen Datei, auch die vier Ebenen, die beim Start aus sind.

### 5.3 Bildzeit beim Drehen (`scripts/messung-bildzeit.mjs`, Muskeln + Organe, CPU 4×)

| Lauf | Bilder in 4 s | Mittel | Median | p95 | Pixelverhältnis |
|---|---:|---:|---:|---:|---:|
| 1 | 13 | 392 ms | 467 ms | 783 ms | 1,33 |
| 2 | 14 | 352 ms | 450 ms | 650 ms | 1,33 |
| 3 | 14 | 326 ms | 467 ms | 600 ms | 1,33 |

**Nur Richtung, kein Gerätewert** (Software-GL; `docs/pruefung-stufe-8b-d-bildzeit.md` nennt 256–276 ms nachher in einer anderen Umgebung). Diese Werte sind die **Ausgangsbasis für „höchstens +10 % je Paket“** in genau dieser Umgebung. Die Last ist hoch: alle 5 Ebenen = **951 Draw-Calls, 833 Geometrien, 2,11 Mio. Dreiecke**.

### 5.4 Speicher (JS-Heap, `Performance.getMetrics` nach GC) und GL-Last

| Zustand | JS-Heap | Geometrien | Dreiecke | Draw-Calls |
|---|---:|---:|---:|---:|
| Start (Knochen) | 8,4 MB | 182 | 728 000 | 182 |
| + Muskeln | 12,6 MB | | | |
| + Bänder (mit Knorpel) | 17,5 MB | | | |
| + Nerven | 21,8 MB | | | |
| + Organe (alle 5) | **22,4 MB** | **833** | **2 108 682** | **951** |

DOM: 766 Knoten, 3 Texturen. **GPU-Speicher nicht messbar** (Software-GL); die 2,1 Mio. Dreiecke sind der Wert, der auf alten iPhones zählt.

### 5.5 Tests

| Art | Anzahl | Ergebnis | Laufzeit |
|---|---:|---|---:|
| `npm test` (Node) | 128 | **128 grün** | 2,2 s |
| `pytest` | 375 | **275 grün, 100 übersprungen** (77 brauchen `daten/Startup.blend`, 23 brauchen Pipeline-Ergebnisse unter `build/`) | 45 s |
| `npm run e2e` (Playwright) | 161 | **159 grün, 2 rot** | **363 s** (während andere Messläufe liefen) |

**Wackelig / rot:**
1. `e2e/feinschliff.test.mjs:336` „7: Ausblenden dauert 280 ms mit Deckkraft und Schrumpfen“: `mitte.deckkraft < 1 && > 0` ist falsch (Messfenster verfehlt).
2. `e2e/orientierung.test.mjs:45` „Gesten-Hilfe: erscheint beim ersten Start nach 3 s …“: „auch nach 1 s noch nicht“.

Beide fielen auch **einzeln** erneut durch (21 von 23 grün in beiden Dateien, 131 s). Ursache nicht geklärt; beide messen Zeitfenster, Software-GL ist langsam. Der Masterprompt verlangt „alles grün“; **in dieser Umgebung stimmt das nicht**. Langsamste Tests: „Weggenommenes bleibt unabhängig von Isolierung …“ 59 s, „Leistung: Handy-Emulation“ 38 s.

**Lücken:** kein Unit-Test für `verlauf.js`, `tastatur.js`, `viewer.js`; Quiz-Wertung nur gegen Beispiele (`test-js/pruefen.test.mjs`, 12 Tests), nicht gegen alle 439 Fragen.

### 5.6 Barrierefreiheit

**axe-core wurde nicht ausgeführt:** der Download von `cdn.jsdelivr.net` ging (200, 553 KB), aber die Berechtigungsprüfung lehnte das Ausführen des Fremdskripts im Browser ab. Ersatz: **eigene Prüfung** (`pruefung-a11y.mjs`, ohne Fremdcode).

| Prüfung | Ergebnis |
|---|---|
| Tippflächen ≥ 44 px | Start: **0** darunter. Bei geöffneter Karte/Regler: **„Fehler melden“ 117 × 40**, **Durchsicht-Schieber 286 × 40** |
| Namen für Bedienelemente | alle haben einen Namen (Schieber über `aria-labelledby`) |
| Fokusring | `outline: solid 2px #8fd0f5` vorhanden |
| Kontrast (Tokens) | Text `#eee8dc` auf `#1b232b` **13,0:1**; „leise“ `#9aa4ad` **6,3:1**; Eis `#8fd0f5` **9,5:1**; Knopftext auf Eis **9,1:1**; Richtig `#7fd19a` **8,7:1**; Falsch `#ff8f80` **7,2:1** |
| Kontrast über hellem Knochen | **„leise“-Text auf Glas über hellem Modell ≈ 4,0–4,2:1** (Näherung aus Bildproben, Untertitel „Knochen“/„Muskel“ 15 px) → knapp unter 4,5:1 |
| `prefers-reduced-motion` | **schaltet alles ab** (`animation/transition: none`), Recherche empfiehlt weiches Einblenden statt Aus |
| `prefers-reduced-transparency` | nicht vorhanden |
| Sprache, Live-Regionen | `<html lang="de">`, 5 `role="status"`/`aria-live` |
| Screenreader im Modell | `#ansicht role="img"` mit festem Text; **keine** Auswahl-Ansage der 3D-Struktur (Karte ist erreichbar) |

Die Zahlen aus der Bildprobe haben Fehler an animierten Knöpfen (Messfehler, nicht gewertet).

---

## 6. Priorisierte Problem- und Chancenliste

**Nutzen** = Wirkung auf die mündliche Prüfung und die Bedienung (hoch/mittel/niedrig). **Aufwand** S < 1 Tag, M 1–3 Tage, L mehr. **Risiko** = was schiefgehen kann (n/m/h). **Bezug** = Paket P1–P6 aus dem Masterprompt, **Q** = Querschnitt (Qualität, Leistung, Barrierefreiheit). **Beleg** = Abschnitt dieses Dokuments oder Datei.
Reihenfolge = Vorschlag für Phase 3 (Abhängigkeiten stehen unter der Tabelle).

### A – Zuerst (Blocker und Fundament)

| # | Problem / Chance | Nutzen | Aufwand | Risiko | Bezug | Beleg |
|---:|---|---|---|---|---|---|
| 1 | **Quiz-Blatt kompakt:** iPhone quer ist **unbenutzbar** (Frage-Karte 28 px), iPhone hoch 38–46 % Höhe; Quiz-Leiste (140–230 px) frisst den Platz. Ziel ≤ 35 %, Leiste im Fragemodus auf eine Zeile | **hoch** | M | m (`index.html`, `oberflaeche.js`, `quizkarte.js`) | P1 | 4.2, 4.3, Bilder `iphone15-quer-18b`, `iphone15-hoch-18b` |
| 2 | **Tastatur:** Autofokus öffnet sie bei jeder Frage sofort; **60 px Modell** bleiben; bei Muskelfragen sind Ansatz/Innervation verdeckt. Fokus erst auf Tipp, Frage oben in die Karte, Felder einzeln statt vier untereinander | **hoch** | S–M | m (echtes iOS-Verhalten ungeprüft) | P1 | 4.2 (17, 18c); `quizkarte.js` (`felder[0]?.[1].focus()`) |
| 3 | **Antwort-Chips** für Name, Innervation, Ursprung/Ansatz, „Welche Muskeln setzen am Punkt an?“; Ablenker nur aus echten Daten (Anhang A.4) | **hoch** | M–L | m (Ablenker müssen fachlich plausibel sein; Gruppen < 4 Mitglieder brauchen Region/Plexus als Ersatz) | P1 | Anhang A.4 |
| 4 | **`claude/8b-g` retten:** 40 Commits hinter dem Hauptzweig, E2E „hängt“, Noten ohne Intervalle. Auf den Hauptzweig bringen, **bevor** daran weitergebaut wird | **hoch** | S–M | **h** (Konflikte in `quiz.js`, `quizkarte.js`, `quizsteuerung.js`, `index.html`) | P1 | 3.2 |
| 5 | **Karteikarte + Selbstbewertung + Wiederholplan** mit echten Intervallen (1/3/7/16 Tage laut Plan 8b) | **hoch** | M | m (Schema des Fortschritts ändert sich, siehe 8) | P1 | `leitner.js` (nur Noten), `docs/superpowers/plans/2026-12-14-stufe-8b-erlebnis.md` Punkt G |
| 6 | **„Zeigen im 3D“** („Tippe auf …“, falscher Tipp zeigt, was getroffen wurde) | **hoch** | M | m (Kamera/Ebenen dürfen die Antwort nicht verraten; kleine Treffer auf dem Handy) | P1 | `viewer.js:764` (`strahl`), 4.2 |
| 7 | **„Fortschritt zurücksetzen“ aus der Quiz-Leiste** in ein Einstellungsmenü, Bestätigung, **10 s Rückgängig** (heute 2 Tipps in 5 s, kein Zurück, direkt neben „Abfrage beenden“) | mittel | S | n | P1 | 4.1, Bild `iphone15-hoch-15-quiz-an` |
| 8 | **Fortschritts-Schema v2:** Zeitstempel, Fach (Leitner), Zähler richtig/falsch, Tage in Folge, letzte Position. Heute nur `{version:1, geschafft:[Schlüssel]}` mit Migration und Vereinigung über Geräte | **hoch** (Voraussetzung für P2) | M | **h** (Datenverlust bei Fehlern; Grabsteine/Vereinigung in `fortschritt.js` neu denken) | P2 | `fortschritt.js:21–110` |
| 9 | **Muskelfragen: U und A automatisch prüfbar machen.** 250 von 502 Feldern (50 %) sind Selbstbewertung; 91 von 127 Muskeln sind über Knochenpunkte verknüpft (`abfrage`) | **hoch** | M | m | P1 | Anhang A.1, A.4 |

### B – Kern der Premium-Wirkung

| # | Problem / Chance | Nutzen | Aufwand | Risiko | Bezug | Beleg |
|---:|---|---|---|---|---|---|
| 10 | **Lernzentrale „Heute“:** fällig, „Weiter, wo du warst“, Tagesziel-Ring, Streak (freundlich) als einklappbares Blatt | **hoch** | M–L | m (darf das Modell nicht verdecken: freie Fläche ist schon knapp) | P2 | 4.2 (28–39 % frei), setzt 5 und 8 voraus |
| 11 | **Kapitel statt „0 von 439“:** 20 Muskelgruppen, Knochen nach Region (Fuß 27, Hand 27, Wirbelsäule 24, Brustkorb 15 …), Fortschrittsringe | **hoch** | M | n (Daten sind da; 2 Muskeln ohne Gruppe) | P2 | Anhang B.1 |
| 12 | **Funktion der Beinmuskeln fehlt komplett:** 0 von 39 (Hüft/Gesäß, Adduktoren, Knie, Sprunggelenk). Arm, Hand, Rumpf: 100 %. Abschnitt 4 der Zusammenfassung nennt die Hauptmuskeln je Bewegung | **hoch** | M | m (fachliche Prüfung, Quellen) | P3/P5 | Anhang B.2 |
| 13 | **Klinischer Hinweis je Struktur:** Muskeln **5 von 127**, Nerven „Ausfall“ 11 von 37, „Engstelle“ 4, Knochen 17 von 105 mit klinischem Wort; Bänder/Punkte fast nichts | **hoch** | L | m (nur aus Quellen, nichts erfinden) | P3/P4/P5 | Anhang B.2 |
| 14 | **Touren und Karte verdecken das Modell:** iPhone hoch **28 % frei**, Tourname abgeschnitten, Karte zeigt 2 Zeilen. Karte in der Tour als Kurzzeile, Namen umbrechen | mittel | S–M | n | P2/P3 | 4.2 (13), 4.3 |
| 15 | **Karte auf dem Handy:** 46 % Höhe zeigt nur Kopf + U/A/I, Funktion und Klinik stehen unter „mehr“; gleiche Karte im Quiz-Auflösen ist 3,3 Bildschirme lang | mittel | M | n | P3 | 4.2 (04, 18d) |
| 16 | **Weitere Fragetiefe:** 180 von 439 Fragen (41 %) sind „nur Name“ (Knochen 105, Bänder 72, Teile 3). Möglich aus vorhandenen Feldern: Gelenkpartner (169 von 181 Knochen), Funktion der Bänder (24 von 72), Verlauf | mittel–hoch | M | m | P1/P5 | Anhang A.1, B.2 |
| 17 | **Bewegungsansicht** (Hauptmuskeln je Bewegung, Winkel) – **Alleinstellung** laut Recherche; Daten: Normwerte und Hauptmuskeln als **Text** für Hüfte, Knie, OSG, USG, Zehen; **keine Achsen**, keine Schulter/Ellenbogen | **hoch** | L | **h** (fachlich, Animation, Daten fehlen) | P4 | Anhang B.3, `docs/recherche/…` Nr. 10 |
| 18 | **Engstellen-Marker, Ausfallbilder, Fallbeispiele** | hoch | M–L | m (Marker-Koordinaten fehlen; nur aus Quellen) | P4 | Anhang B.3 |
| 19 | **Schädel und Halsmuskeln** (Z-Anatomy, Pipeline wie 6a/6b) | hoch | L | m (Pipeline braucht `daten/Startup.blend`, nur in der leitenden Sitzung; **4,35 MB** Platz) | P5 | 5.1, Anhang B.4 |
| 20 | **Gefäße** (Arterien, Venen; Text in Abschnitt 5 vorhanden, kein 3D) | mittel–hoch | L | m | P5 | Anhang B.4 |
| 21 | **Lang-Drücken-Blatt je Ebene** (Durchsicht, „nur diese Ebene“, Isolieren) und **Regions-Filter** (Region-Feld vorhanden, 11 Knochenregionen → 3 Gruppen) | mittel | M | m (Dock ist 5-fach belegt) | P3 | 4.1 (Durchsicht 2 Tipps), Anhang B.1 |
| 22 | **Aussprache:** Latein-Stimmen gibt es auf Handys kaum; **nicht geprüft**, ob eine passende Stimme existiert → nur anbieten, wenn vorhanden | niedrig–mittel | S | m (falsche Aussprache wäre schlimmer als keine) | P3 | `speechSynthesis` nicht im Code (`grep`) |
| 23 | **Touren ausbauen und mit dem Quiz verbinden** (nur 6 Touren, 4 für Bein/Arm; Tour endet laut Kommentar „mit dem Quiz“) | mittel | S–M | n | P2 | 3.1, `touren.js` |

### C – Datenschutz und Teilen

| # | Problem / Chance | Nutzen | Aufwand | Risiko | Bezug | Beleg |
|---:|---|---|---|---|---|---|
| 24 | **Info-Dialog nennt nicht, was gespeichert wird** (Artifact-DB pro Person, `localStorage` für Merken/Hinweise) | mittel | S | n | P6 | 3.3 |
| 25 | **Export/Import des Lernstands als Datei** (Recherche: „nicht nachmachen: Login-Probleme“) | mittel | S–M | n | P6 | `docs/recherche/…` Abschnitt 4 |
| 26 | **„Abfrage starten“ zeigt bis zu 7–10 s nichts**, wenn die Datenbank hängt; Ladezustand + Abbruch | mittel | S | n | P1 | 4.6 |

### D – Qualität, Leistung, Barrierefreiheit (Querschnitt)

| # | Problem / Chance | Nutzen | Aufwand | Risiko | Bezug | Beleg |
|---:|---|---|---|---|---|---|
| 27 | **Test auf echten Geräten** (iPhone, iPad): Tastatur, Blatt, Bildzeit, GPU; dieses Dokument kennt nur Software-GL | **hoch** | S (Nutzerin testet, wir werten aus) | n | Q | 4, 5.3 |
| 28 | **GPU-Last:** alle Ebenen = 2,1 Mio. Dreiecke, 951 Draw-Calls; Zusammenfassen der Netze je Ebene/Instancing, Ebene beim Quiz nur bei Bedarf an | mittel | M | **h** (Auswahl/Isolieren hängen am Netz je Struktur, `EIGENES_NETZ`) | Q | 5.4, `isolieren.js` |
| 29 | **Ladezeit auf Mobilfunk:** 38 s (Fast 3G) bis die Seite komplett ist, weil **alle 6 Modelle** in der Datei stecken (Zwang der Einzeldatei). Hebel: Modelle stärker vereinfachen (Muskeln 1,5 MB, Knorpel 0,8 MB) | mittel | M | **h** (Optik) | Q | 5.1, 5.2 |
| 30 | **2 rote E2E-Tests** (Zeitfenster), **6 Minuten** Laufzeit; feste Uhr statt Wartezeiten, Smoke- und Voll-Lauf trennen | mittel | S–M | n | Q | 5.5 |
| 31 | **`index.html` 831 Zeilen mit ~45 KB CSS inline:** jedes Paket berührt sie; CSS in Dateien (esbuild bündelt sie für die Einzeldatei) | mittel | M | m | Q | 2.1 |
| 32 | **`oberflaeche.js` (643) und `viewer.js` (1460) aufteilen** (Dock, Quiz-Leiste, Blatt; Materialien, Gesten) | mittel | M–L | m | Q | 2.1 |
| 33 | **Nervenliste in `pruefen.js` von Hand** (30 Namen) statt aus den Daten (34 Nerven); ein neuer Nerv ohne Eintrag wird falsch bewertet | mittel | S | m | P1 | `pruefen.js:6–15`, Anhang A.2 |
| 34 | **Kontrast „leise“-Text auf Glas über hellem Knochen ≈ 4,0–4,2:1**; zwei Tippflächen 40 px („Fehler melden“, Durchsicht-Schieber) | niedrig–mittel | S | n | Q | 5.6 |
| 35 | **`prefers-reduced-motion` schaltet alles ab** (Recherche: ersetzen statt abschalten), `prefers-reduced-transparency` fehlt | niedrig | S | n | Q | 5.6 |
| 36 | **Branch-Pflege:** 38 Branches auf dem Remote (rund 20 alte `*-task-*`), `claude/8c-dock` nicht auffindbar | niedrig | S | n | Q | 3.2 |
| 37 | **Quiz nur gegen Beispiele getestet** (12 Tests in `pruefen.test.mjs`); **Gegenprobe gegen alle 439 Lösungen** (jede Lösung muss sich selbst als richtig bewerten, Gleichstände listen) | mittel | S | n | P1 | 5.5, `docs/pruefung/quiz-entscheidungen.md` Rulings 9 |

### Abhängigkeiten und Reihenfolge (Vorschlag)

1. **4 → 5 → 8 → 10:** erst `8b-g` zurück in den Hauptzweig, dann Wiederholplan, dann Schema v2, dann „Heute“. Alle berühren `quiz*.js`, `fortschritt.js`, `index.html`: **nacheinander**, nicht parallel.
2. **1 + 2 vor 3 und 6:** Chips und Zeigen-Modus brauchen das neue, kompakte Blatt.
3. **9 und 16 hängen an 3** (gleiche Daten, gleiche Dateien).
4. **12, 13, 19, 20** (Inhalt) sind unabhängig vom Code und können in eigenen Chats laufen; 19/20 brauchen `daten/` und damit die leitende Sitzung.
5. **27** schon früh: ein Gerätelauf in Phase 3 spart Fehlplanung bei 1, 2, 28.

---

## 7. Offene Fragen an dich (nur Inhalt und Prioritäten)

1. **Prüfung:** Wie läuft deine mündliche Prüfung wirklich ab? (zeigen und benennen, U-A-I aufsagen, Funktion, klinischer Fall?) Das bestimmt, ob **Chips**, **Zeigen im 3D** oder **Freitext** den Vorrang bekommen.
2. **Geräte:** Lernst du eher am **iPhone** oder am **iPad**, hoch oder quer? Vom iPhone quer ist das Quiz heute nicht benutzbar.
3. **Reihenfolge:** Soll zuerst das **Quiz handytauglich** werden (P1), oder ist dir **mehr Inhalt** (Schädel, Hals, Gefäße) wichtiger?
4. **Funktion der Beinmuskeln:** Sie fehlt bei allen 39 Muskeln von Hüfte, Knie, Sprunggelenk und Adduktoren. Darf sie **aus dem Abschnitt „Bewegungen“ deiner Zusammenfassung** abgeleitet werden (Hauptmuskeln je Bewegung), oder steht sie woanders im Skript?
5. **Klinik:** Welche **10 Krankheits- oder Ausfallbilder** sind bei dir sicher Prüfungsstoff (z. B. Fallhand, Krallenhand, Trendelenburg, Fallfuß)? Daraus bauen wir die Hinweise zuerst.
6. **Nerven im Quiz:** Die Vorarbeit wertet „richtig“, wenn **mindestens die Hälfte** der versorgten Muskeln genannt ist. Passt das, oder müssen es alle sein?
7. **Chips:** Lieber **4 oder 6 Antworten**? Und bei Muskeln zuerst **Name**, **Innervation** oder **Ursprung/Ansatz**?
8. **Streak und Tagesziel:** Motivieren sie dich, oder setzen sie dich unter Druck? (Sonst nur „Heute fällig“ ohne Serie.)
9. **Kapitel:** Soll ein Kapitel eine **Gruppe aus dem Skript** sein (z. B. „Unterarm – Beuger“) oder ein **eigener Lernblock** (z. B. „Hüfte komplett“ mit Knochen, Bändern, Muskeln, Nerven)?
10. **Schädel und Hals:** Wie wichtig sind sie, und welche Teile zuerst (Kiefergelenk, Kaumuskeln, Halsmuskeln)?
11. **Klasse:** Soll jemand außer dir den **Lernstand sehen** (Lehrkraft, Lerngruppe) oder bleibt alles pro Person?
12. **Aussprache:** Brauchst du sie überhaupt, und wie sprecht ihr die lateinischen Namen im Unterricht (klassisch oder deutsch eingefärbt)?
