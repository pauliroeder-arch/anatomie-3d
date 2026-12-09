# Stufe 3a: Entscheidungen beim Bauen

Was Claude beim Bauen von Stufe 3a selbst entschieden hat, in der Reihenfolge der Entscheidungen. Jede Zeile: **was entschieden wurde** — warum — was es kostet, falls es falsch war. Der Plan dazu: `docs/superpowers/plans/2026-12-08-stufe-3a-muskeln.md`, die Prüfung: `docs/pruefung/stufe-3a.md`.

## Vor dem Bau

- **Plan ohne deine Durchsicht ausgeführt** — du hast geschrieben: „wenn das Limit es noch zulässt arbeite gleich an den nächsten ebenen weiter“ — kostet, falls falsch: Nacharbeit an einer Stufe, die du anders wolltest.
- **„nächste Ebenen“ = Ebene 3 Muskeln (Stufe 3) vor Stufe 2 Abfrage-Modus** — du hast von Ebenen gesprochen, Stufe 2 ist ein Modus, keine Ebene — kostet, falls falsch: Abfrage-Modus kommt später.
- **Stufe 3 geteilt: 3a = Muskeln sichtbar, antippbar, Karte, Suche; 3b = U/A-Flächen, Faserbild, deutsche Namen, Abkürzungen** — eine benutzbare Version früher, Limit unklar — kostet, falls falsch: U/A-Flächen fehlen bis 3b.

## Task 1: Modelle gepackt einbetten

- **baueSeite bekommt die Modelle ungepackt und packt selbst (Plan: „schon gzip“)** — Packen und Größenprüfung an einer Stelle, Test prüft den Rundweg — kostet, falls falsch: nichts, Aufrufer ist nur baueEinzeldatei.

## Task 2: Muskel-Inhalte

- **kein eigenes Feld für U/A/I in muskeln.toml, die Karte liest die Zeile der Zusammenfassung** — eine Quelle, nichts kann abweichen — kostet, falls falsch: Umbenennen einer Zeile im Skript bricht den Bau (gewollt, mit Meldung).
- **Tendo calcaneus und Tractus iliotibialis als eigene Strukturen mit Karte „Ansatz von“ aus den Ansatz-Zellen; deutsch „Achillessehne“ belegt durch die Zusammenfassung** — kostet, falls falsch: eine Karte mit wenig Inhalt.
- **region der Muskeln = Überschrift ihrer Tabelle (Gruppe), steht auch als „Gruppe“ unter „mehr“** — region wird in der App nicht angezeigt — kostet nichts.

## Task 3: Muskelmodell

- **gltfpack -si 0.4 (201 461 Dreiecke, 2,48 MB, gzip 1,51 MB) statt 0.5 (3,09 MB)** — Seite bleibt um 6 MiB, Handy rendert flüssiger — kostet, falls falsch: etwas gröbere Muskeln, später mit -si 0.5 neu bauen.
- **Muskeln aus den .l-Objekten von Z-Anatomy (wie die Knochen), Spiegelgleichheit per Test auf 1 mm geprüft** — kostet nichts.
- **Tractus iliotibialis bleibt in der Muskel-Ebene (eigener Knoten, antippbar), Faszien-Schalter erst 3b** — liegt seitlich auf dem Vastus lateralis, wie in echt — kostet, falls falsch: verdeckt den Vastus lateralis von lateral.

## Task 4: Muskel-Ebene in der Ansicht

- **nicht gewählte Muskeln werden „Geist“ (Deckkraft 0,15, schreiben keine Tiefe, nicht antippbar), Knochen nur blass** — sonst verdecken blasse Nachbarn einen tiefen Muskel wie den Vastus intermedius — kostet, falls falsch: Nachbarmuskeln im Fokus kaum zu sehen.
- **der Durchsichtigkeits-Regler wirkt auf die äußerste sichtbare Ebene (Muskeln, sonst Knochen), Titel nennt sie** — ein Regler reicht fürs Handy — kostet, falls falsch: Knochen bei eingeschalteten Muskeln nicht durchsichtig zu machen.
- **Isolieren eines Muskels zeigt nur ihn (sichtbarVon gibt [id])** — kostet nichts.
- **e2e prüft den Muskel-Schalter über #ebene-muskeln, weil getByRole im zugeklappten Ebenen-Menü nichts findet** — kostet nichts.
- **Auswahl oder Suche eines Muskels bei ausgeschalteter Ebene lädt und schaltet sie ein, dann Flug** — Review Focus 2 — kostet nichts.
- **Ladefehler der Muskeln → Hinweis „Die Muskeln konnten nicht geladen werden.“, Schalter aus, nächster Versuch lädt neu** — kostet nichts.
- **Sehnen-Strukturen tragen "sehne": true in strukturen.json (Pipeline), die Ansicht färbt sie hell** — Farbe aus Daten statt aus einer Liste im Code — kostet nichts.

## Task 5: Karte und Suche

- **Karten- und Suchtests liefen ohne Änderung grün** — Karte (fette Kernzeilen, „mehr“, „nicht im Skript“) und Suche (Vorsatz M./Musculus, Muskel-Rang 0) sind seit Stufe 1 allgemein gebaut; die Tests halten das jetzt mit echten Muskeldaten fest. Neu und rot gesehen: Ebene im Treffer, Muskel-Symbol — kostet nichts.
- **„Muskeln stehen oben“ heißt: bei gleich gutem Treffer vor Knochen, Teilen, Punkten; ein klar besserer Treffer bleibt vorn („femur“ → Femur, „caput femoris“ → Caput femoris)** — sonst schöbe die Tippfehler-Toleranz Muskeln über genaue Knochentreffer — kostet, falls falsch: ein Muskel steht unter einem besser passenden Knochen.
- **Symbol nach dem Feld ebene der Struktur (Treffer tragen ebene), nicht nach typ; unbekannte Ebene → leeres Symbol, Spalte bleibt** — spätere Ebenen brauchen nur eine Form — kostet nichts.
- **app/js/oberflaeche.js geändert, obwohl der Plan es nicht unter Files nennt** — das Symbol lebt dort — kostet nichts.
- **beide Symbole in der leisen Farbe, Unterschied über die Form** — Karmin ist laut Designnotiz der Markierung vorbehalten — kostet, falls falsch: Muskel und Knochen etwas langsamer unterscheidbar.

## Task 6: Prüfen, Doku, Veröffentlichen

- **Prüfbilder je Muskel automatisch: zwei Ansichten aus sechs Lehrbuch-Richtungen, gewählt nach sichtbarer Fläche (Bild mit und ohne Muskel verglichen), andere Muskeln ausgeblendet** — kostet, falls falsch: ein Muskel aus ungewohnter Richtung, die Prüfung bleibt möglich.
- **linke Seite per Test statt per Bild: jeder linke Muskel ist das Spiegelbild des rechten (min, max, Schwerpunkt auf 1 mm); der alte Test prüfte nur den Soleus** — kostet nichts.
- **Mm. lumbricales: Z-Anatomy hat ein einziges Netz (ein Muskel, 9,4 cm); er bleibt, die Karte sagt „nur einer der vier“ (neues optionales Feld hinweis in muskeln.toml)** — kostet, falls falsch: weiter nur einer sichtbar; vier einzelne bräuchten eine andere Quelle (3b).
- **der Stern der Zusammenfassung (Plantaris, Popliteus, Fibularis tertius) bleibt auf der Karte, ein Hinweis erklärt ihn mit dem Wortlaut aus Abschnitt 6** — fürs Lernen zählt, was nicht im Skript steht — kostet nichts.
- **22 Nachbarpaare als Lagetest in tests/test_muskelmodell.py** — fängt vertauschte Z-Anatomy-Namen — kostet 13 s Testzeit.
- **claude:search-Text und Label der 3D-Ansicht nennen die Muskeln; der Text wurde vor seiner Test-Zusicherung geändert (TDD-Abweichung bei Text, kein Verhalten), das Label RED→GREEN** — kostet nichts.
- **Quellen-Dialog und LICENSE-DATEN.md nennen jetzt die Muskeln (stand nicht im Plan, beim Prüfen der Einzeldatei gefunden), Test „Quellen nennen Knochen und Muskeln aus Z-Anatomy“ RED→GREEN** — kostet nichts.
- **Bauplan-Doc bekommt einen Absatz „Baustand 09.12.2026“ unter der Stufenliste (Abschnitt 18, rev 16), die Stufenliste selbst bleibt** — sie ist der Plan, der Absatz sagt, wo wir stehen — kostet nichts.

## Schlussprüfung

- **Task-4-Ruling „Geister nicht antippbar“ zurückgenommen: Tipps treffen den vordersten sichtbaren Körper, auch einen fast durchsichtigen Muskel; nur die Sichtprüfung der Knochenpunkte übergeht ihn** — von Muskel zu Muskel tippen ist der Hauptweg der Muskel-Ebene — kostet, falls falsch: ein Knochen hinter durchsichtigen Muskeln ist nur über die Suche oder bei ausgeschalteten Muskeln wählbar.
- **Zusicherung „durchsichtiger Muskel fängt den Strahl nicht“ aus dem alten Fokus-Test entfernt** — sie prüfte zufällig eine Stelle ohne Gluteus medius, der neue Test deckt das Verhalten richtig ab — kostet nichts.
- **per Regler durchsichtige Muskeln fangen weiter Tipps (wie die Knochen seit Stufe 1)** — gleiches Verhalten auf allen Ebenen; wer an die Knochen will, schaltet die Muskeln aus — kostet, falls falsch: Knochen unter durchsichtig gestellten Muskeln nicht antippbar.

## Bewusst aufgeschoben

Kleinigkeiten aus der Schlussprüfung, nicht behoben:

- Quellen-Dialog, zweiter Absatz: „geglättet, leicht vereinfacht“ gilt nur fürs Knochenmodell; die Muskeln sind ungeglättet und auf 40 % vereinfacht (LICENSE-DATEN.md stimmt).
- Ohne DecompressionStream (sehr alter Browser) zeigt die Seite den allgemeinen Ladefehler mit „Neu laden“; der genaue Grund „Browser aktualisieren“ steht nur in der Konsole.
