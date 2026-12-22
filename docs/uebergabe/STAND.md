# Übergabe: Lernatlas Bewegungsapparat (3D-Anatomie)

Stand: 22.12.2026, zusammengefasst aus den bisherigen Chats. Letzte Arbeit am Projekt: 19.12.2026.

## Auftrag an den neuen Chat
Du führst dieses Projekt weiter. **Lies die alten Chats nicht nach**, alles Nötige steht hier und im Repo. Lies zuerst nur `CLAUDE.md`. Weitere Dateien erst, wenn die Aufgabe sie braucht. Warte dann auf meine Aufgabe.

## So arbeitest du mit mir
- Deutsch, kurz, das Wichtige **fett**, ADHS-freundlich. Vor einem Themenwechsel fragen, ob das letzte Thema fertig ist.
- **Technik entscheidest du selbst.** Denkfragen an mich nur zur Anatomie.
- Bei jeder Änderung, die live geht: kurz sagen, **was neu ist und was ich testen soll**.
- **Guthaben sparen:** ein Thema pro Chat, keine parallelen Unter-Chats, ohne dass ich es sage. Keine Wecker setzen.

## Was es ist
Web-App mit drehbarem 3D-Modell für die **mündliche Physio-Prüfung**, für iPhone und iPad, später für die ganze Schule. Technik: three.js ohne Framework, Modelle aus Z-Anatomy.

| Was | Wo |
|---|---|
| Code | Repo `pauliroeder-arch/anatomie-3d`, **Branch `claude/gallant-sagan-os2tg2`** (Stand `e8a6a97`) |
| Webseite | https://pauliroeder-arch.github.io/lernatlas/ (Repo `lernatlas`, `main`, Stand `91f5061`) |
| Claude-Artifact | https://claude.ai/artifact/VaFkcn2ykSft8P1g7vDeJq (Version `1797709357-44da`) |

**Achtung:** Der Standard-Branch des Repos ist auf dem Stand vom 11.12. und **veraltet**. Immer vom oben genannten Branch ausgehen.

## ✅ Fertig (nicht neu bauen)
- [x] **Inhalt** (1156 Einträge, beide Seiten gezählt): 204 Knochen, 275 Knochenpunkte, 291 Muskeln/Sehnen, 137 Bänder, 114 Gelenkknorpel, 74 Nerven, 55 Organe
- [x] **Schädel, Hals, Organe in Kopf und Hals**
- [x] **ZNS:** Gehirn, Rückenmark und passende Tour
- [x] **Ansehen:** 5 Ebenen mit Durchsicht, Regions-Filter, Isolieren, Röntgenblick, Suche, 8 Lern-Touren, Engstellen der Nerven, Knochen-Relief, Drehpunkt folgt dem Zoom
- [x] **Quiz:** Zeigen im 3D, Chips, Karteikarte, Freitext
- [x] **„Heute“:** Wiederholungen, Tagesziel, Serie
- [x] **Fokus-Modus**, **mündliche Prüfung**, **Bewegungs-Modus** mit Winkelmesser
- [x] **Webseite** über GitHub Pages
- [x] **Recherche:** 66 Bewegungen, Normwerte, 34 klinische Fälle (nur Daten, siehe geplant)

Letzter Gesamttest am 19.12.: **333 von 333 grün**.

## 🟡 Angefangen (hier direkt anschließen)

### 0. Liquid Glass und kompakte Abfrage (22.12.)
- **Branch:** `claude/sleepy-sagan-jx6fj9` (neuer Arbeits-Branch, baut auf `claude/gallant-sagan-os2tg2` auf). Noch **nicht live**.
- **Fertig:** Glas-Regel für alle Flächen, Kamera hält den gefragten Knochen über dem Prüfungsblatt.
- **Läuft in eigenen Chats:** `claude/glas-pruefung`, `claude/glas-quiz`, `claude/glas-feinschliff`.
- **Nächster Schritt:** zusammenführen, siehe `docs/superpowers/plans/2026-12-22-glas-und-kompakte-abfrage.md`.

### A. Muskelfasern
- **Ziel:** glatte Fasern in anatomisch richtiger Richtung. Gluteus maximus schräg von medial oben nach lateral unten.
- **Branch:** `claude/muskelfasern`, Stand `02a2b92`. Das ist **Version 1, abgelehnt**: Treppenkanten, Holzmaserung, teils waagerechte Rillen. Nicht übernehmen.
- **Version 2:** am 19.12. am Wochenlimit abgebrochen. Änderungen sind **nicht auf GitHub**, sie liegen nur im Chat „Muskelfasern v2“ (`session_01N3Bf6NtUFCJB8PSGkmmYn2`). Betroffen: `pipeline/fasern.py`, `app/js/viewer.js`, `tests/test_fasern.py`, `app/models/muskeln.glb`. Das Modell wurde gerade neu gebaut, die Tests wurden umgeschrieben.
- **22.12.:** Chat wieder angestoßen, soll zuerst seinen Stand pushen.
- **Falls er weiter am Limit hängt:** Im Chat „Muskelfasern v2“ nur schreiben: „Committe und pushe deinen jetzigen Stand, sonst nichts.“ Danach im neuen Chat vom Branch weiterarbeiten. Ist der Stand dort verloren, von Version 1 aus neu ansetzen: Faserfeld glätten, Muster nach Pixelgröße filtern, Richtung je Muskel mit Pfeilbildern belegen.
- **Fertig, wenn:** Vorher-nachher-Bilder klar besser sind und alle Tests grün sind.
- **Entwurf:** `docs/superpowers/specs/2026-12-19-muskelfasern-design.md` auf demselben Branch.

### B. Leerer Rand unten in der iPhone-App
- **Stand:** Vierter Versuch ist live (Statusleiste „black“). Ob er hilft, ist **nicht bestätigt**.
- **Nächster Schritt (ich):** Home-Symbol löschen und neu anlegen, dann Foto von ⓘ → ganz unten → „Anzeige prüfen“ schicken.
- **Danach (Claude):** bei Erfolg abhaken, sonst mit den Werten aus dem Foto korrigieren. Vorgeschichte: `docs/bestandsaufnahme/2026-12-19-pwa-streifen.md`.

### C. Recherche tastbare Strukturen (P11)
- **Stand:** gestartet, aber **nichts geschrieben**. Der alte Chat wartet auf mein direktes Ja.
- **Nächster Schritt (ich):** im neuen Chat erlauben, Seiten von `flexikon.doccheck.com` und `de.wikipedia.org` nur lesend zu laden.
- **Danach (Claude):** `content/tasten.toml` mit Quelle je Eintrag anlegen, Branch `claude/recherche-tasten`.

## 📋 Geplant (noch nicht begonnen)
1. [ ] **Fall-Modus:** Bedienung für die 34 Fälle in `content/faelle.toml` bauen, `zeigen.js` wiederverwenden. Fälle vorher fachlich gegenlesen.
2. [ ] **Physiologie (P14):** Lektionen direkt am 3D-Modell, keine Videos. Reihenfolge: Muskel & Nerv, Herz-Kreislauf, Atmung. Zuerst mein Physiologie-Skript sichten, ich muss es noch bereitstellen.
3. [ ] **Haut-Ebene und Tast-Übung** (P11, braucht C)
4. [ ] **Leistung:** 951 Zeichenaufrufe senken, vorher am echten iPhone messen
5. [ ] **Offline-Nutzung** der Webseite (P7)
6. [ ] **Aussprache** und **Links für Lehrkräfte** (P3, P8)
7. [ ] **Gefäße**
8. [ ] **Später:** Klassenzimmer-Modus (P12), weitere Berufe und Englisch (P13)

**Kleine Punkte:**
- [ ] Schilddrüse sitzt im Ausgangsmodell etwa 2 cm zu hoch
- [ ] Filter „Kopf & Hals“ blendet Luft- und Speiseröhre aus
- [ ] Bewegungsrichtungen im Bewegungs-Modus stichprobenartig prüfen (ich)

## So bleibt die Liste aktuell
Am Ende jeder Aufgabe verschiebst du sie in die richtige Liste. Bei „Angefangen“ immer **Branch, Stand und nächster Schritt** eintragen und den Stand vorher pushen. Lege diese Datei dafür beim ersten Commit als `docs/uebergabe/STAND.md` im Arbeits-Branch ab.

## Entscheidungen, die gelten
- **Nichts erfinden:** Jede Kartenzeile stammt aus `content/zusammenfassung.md` mit Quelle.
- **Normwerte:** Mittelwert aus belegten Quellen, auf 5° gerundet, mit Spanne und Quellen.
- **Öffentlich** darf nur die Zusammenfassung sein, **nie das Schulskript**.
- Im Quiz wird ein abgefragter Knochen isoliert gezeigt, außer bei „Zeigen im 3D“.
- Design „Vitrine“ (dunkle Bühne, Glas) bleibt. iPhone und iPad sind gleich wichtig, hoch und quer.
- Modelle: Z-Anatomy, CC BY-SA 4.0, Namensnennung bleibt drin.

## Nachschlagen nur bei Bedarf
- Neue Funktion planen: `docs/masterprompt-premium.md`
- Verlauf und Fallstricke: `docs/uebergabe/2026-12-17-nachtschicht.md`
- Webseite aktualisieren: `docs/web-veroeffentlichen.md`
- Modelle bauen, Artifact veröffentlichen: `README.md` (Zahlen dort sind veraltet)
- Tests: `npm test`, `npm run e2e`, `.venv/bin/pytest -o addopts="" -q`
