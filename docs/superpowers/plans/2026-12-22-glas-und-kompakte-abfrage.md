# Liquid Glass und kompakte Abfrage – Bauplan

> **Für ausführende Chats:** nur die eigene Aufgabe bauen, Test zuerst (superpowers:test-driven-development), Häkchen (`- [ ]`) pflegt die leitende Sitzung.

**Goal:** Das Gefragte bleibt in Prüfung und Quiz sichtbar, alle Flächen sind lesbares Liquid Glass.

**Architecture:** Das Glas kommt aus einer CSS-Regel (`app/index.html`, Abschnitt „Glas und Bedienelemente“). Die Kamera kennt das Prüfungsblatt (`#pruefungOben`, `#folgePruefung` in `app/js/viewer.js`) und passt das Ziel neu ein, wenn sich das Blatt ändert. Darauf bauen zwei unabhängige Umbauten (Prüfung, Quiz) und ein Feinschliff auf.

**Tech Stack:** three.js ohne Framework, reines CSS/JS, node:test, Playwright (vorinstalliert, nichts nachinstallieren).

**Spec:** `docs/superpowers/specs/2026-12-22-glas-und-kompakte-abfrage-design.md`

## Global Constraints
- Ausgangspunkt ist `claude/sleepy-sagan-jx6fj9`, nie der Standard-Branch des Repos (veraltet). Jede Aufgabe pusht nur auf ihren eigenen Branch; kein PR, nichts veröffentlichen.
- `backdrop-filter` nur in der gemeinsamen Glas-Regel, Werte ausgeschrieben (Safari vor 18 nimmt mit `-webkit-` keine Variablen). Kein Glas im Glas: Flächen innerhalb einer Glasfläche nehmen `var(--glas-hell)` ohne Filter.
- Tippflächen ≥ 44 px, Text in Eingaben ≥ 16 px (sonst zoomt iOS), `prefers-reduced-motion` achten.
- Geräte: 393×852, 375×667, 852×393, 834×1194, 1194×834.
- Deutsch in Oberfläche, Kommentaren und Commits. Keine Lerninhalte ändern. Keine Tests abschalten; ein Test, der altes Aussehen festschreibt, wird mit Begründung im Commit angepasst.
- `app/js/viewer.js` ist gesperrt (dort arbeitet auch der Muskelfasern-Chat); Bedarf der leitenden Sitzung melden.

## Review Focus
- Tastatur offen auf 375×667: Frage, Textfeld und ein erkennbarer Teil des Knochens sichtbar (Aufgabe 2).
- Lange Rückmeldung mit fünf Feldern: Blatt scrollt innen, „Weiter“ bleibt sichtbar (Aufgabe 2).
- Handy gedreht mitten in der Frage: Ebenen-Leiste und Blatt überlappen nicht (Aufgaben 2 und 3).
- Prüfung oder Runde beendet: Ebenen-Leiste ist wieder da (Aufgaben 2 und 3).
- Antwortart mitten in der Frage gewechselt: Menü zu, Frage bleibt dieselbe (Aufgabe 3).

### Task 1: Glas-Grundlage und Kamera (leitende Sitzung)
**Files:** `app/index.html`, `app/js/engstellen.js`, `app/js/viewer.js`, `e2e/glas.test.mjs`, `e2e/pruefung.test.mjs`
- [x] Gemeinsame Glas-Regel, Kontrasttest
- [x] Knochen bleibt über dem Prüfungsblatt (Test „Der gefragte Knochen bleibt ganz über dem Blatt“)

### Task 2: Prüfungsblatt kompakt (Sonnet, Branch `claude/glas-pruefung`)
**Files:** Modify `app/js/pruefungsblatt.js`, `app/index.html` (nur Block „P9 Mündliche Prüfung üben“), Test `e2e/pruefung.test.mjs`
**Interfaces:** Consumes: Kamera folgt Größe, `hidden` und `style` von `#pruefung` selbst. Alle bestehenden ids bleiben (`pruefung-frage`, `-antwort`, `-antworten`, `-weiss-nicht`, `-rueck`, `-weiter`, `-beenden`, `-zu`, `-zeit`, `-band`).
- [ ] Test: Blatt in `data-phase="gespraech"` bei der Frage ≤ 230 px hoch (393×852, 375×667); `#pruefung-antwort` anfangs ≤ 52 px, nach fünf Zeilen Text höher als vorher und ≤ 30svh; den Test „Der gefragte Knochen …“ um `["iPhone SE", 375, 667]` erweitern.
- [ ] Test: `.ebenen` bei 393×852 im Gespräch unsichtbar, nach Beenden wieder sichtbar; bei 1194×834 immer sichtbar.
- [ ] Test Tastatur: `--pruef-tastatur: 300px`, `--pruef-hoehe: 367px` bei 375×667 gesetzt → Frage und Feld im sichtbaren Teil, über dem Blatt bleiben ≥ 110 px frei.
- [ ] Umsetzen: im Gespräch entfällt der Titel sichtbar (für Vorlesehilfen als `.nur-vorlesen` behalten), eine Kopfreihe aus Zähler, Zeit und „Beenden“ mit dem Balken darunter, ✕ nur in Wahl und Ende. Textfeld einzeilig, wächst bei `input`. Rückmeldung ohne das eigene Textfeld, „Weiter“ klebt unten ohne deckenden Kasten (`#182029` weg). Ebenen-Leiste per `body:has(#pruefung[data-phase="gespraech"]:not([hidden]))` im Hochformat unter 900 px aus, dabei `--dock-h: 0px`.
- [ ] Bilder aller fünf Größen ansehen (Frage, Rückmeldung), Tests grün, einzeln committen, pushen.

### Task 3: Quiz kompakt (Sonnet, Branch `claude/glas-quiz`)
**Files:** Modify `app/js/antwortblatt.js`, `app/js/antwortarten.js`, `app/js/quizkarte.js`, `app/js/quizsteuerung.js`, `app/index.html` (nur Quiz-Regeln), Test `e2e/quiz-mobil.test.mjs`, `e2e/antwortarten.test.mjs`
**Interfaces:** `baueArtWahl(neu, { art, beiWahl })` behält Signatur, `role="radiogroup"` und `.art-knopf[data-art]`; sie liefert künftig einen Behälter mit Knopf `.art-oeffner` (`aria-expanded`, zeigt die aktuelle Art) und der zunächst verborgenen Gruppe `.art-wahl`.
- [ ] Test: bei offener Frage ist `#quizleiste` ≤ 60 px hoch (393×852, 375×667), auch im freien Üben.
- [ ] Test: `.art-wahl` anfangs verborgen; Tipp auf `.art-oeffner` zeigt vier Arten ≥ 44 px; Wahl schließt das Menü, die Frage bleibt; Escape schließt.
- [ ] Test: falsche Chip-Antwort mit langer Rückmeldung: `.antwort-meldung` höchstens zwei Zeilen plus „Mehr“ (`aria-expanded`), kein Knopf ragt aus dem Blatt.
- [ ] Test: `.ebenen` bei 393×852 während Runde oder offener Frage unsichtbar, danach sichtbar; bei 1194×834 immer sichtbar.
- [ ] Umsetzen; dabei zwei Mängel beheben: Schritt-Knöpfe („Innervation“, „Funktion“) überlappen mit ✓/✗, und bei Muskelfragen ist „Zeigen“ als aktive Art markiert, obwohl Chips erscheinen.
- [ ] Bilder ansehen, Tests grün, einzeln committen, pushen.

### Task 4: Glas-Feinschliff (Haiku, Branch `claude/glas-feinschliff`)
**Files:** Modify `app/index.html` (nur `.gesten`, `.vorschlaege`, `.quellen`, `.hinweis`, Tour, Meldungen, Ebenen-Blatt), `app/js/engstellen.js`, `app/js/bewegungsblatt.js` (nur Stile), Test `e2e/glas.test.mjs`
- [ ] Test: Kontrastmessung aus `e2e/glas.test.mjs` läuft als Schleife über `#karte`, `#heute`, `#ebenen-blatt`, `#tour`.
- [ ] Test: in `#gesten` überlappen sich bei 393 und 375 px die Beschriftungen nicht („Zoomen · Schieben“ läuft heute in „Antippen“).
- [ ] Umsetzen: jede dort noch deckende Fläche über dem Modell in die gemeinsame Glas-Regel aufnehmen (Selektor ergänzen, keinen eigenen Filter schreiben); Flächen ohne Modell dahinter bleiben.
- [ ] Bilder aller fünf Größen ansehen, Tests grün, einzeln committen, pushen.

### Task 5: Zusammenführen (leitende Sitzung)
- [ ] Branches nacheinander mergen, Diff lesen, alle Tests, Bilder, `npm run web`, danach Freigabe zum Veröffentlichen holen.
