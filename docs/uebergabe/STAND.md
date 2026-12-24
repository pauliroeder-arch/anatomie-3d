# Übergabe: Lernatlas Bewegungsapparat (3D-Anatomie)

Stand: 24.12.2026, 0:40 Uhr (Korrekturen und Bedienung live).

## Auftrag an den neuen Chat
Du führst dieses Projekt weiter. **Lies die alten Chats nicht nach**, alles Nötige steht hier und im Repo. Lies zuerst nur `CLAUDE.md`. Weitere Dateien erst, wenn die Aufgabe sie braucht. Warte dann auf meine Aufgabe.

## So arbeitest du mit mir
- Deutsch, kurz, das Wichtige **fett**, ADHS-freundlich. Vor einem Themenwechsel fragen, ob das letzte Thema fertig ist.
- **Technik entscheidest du selbst.** Keine Lern- oder Denkfragen im Chat, auch nicht zur Anatomie (siehe `CLAUDE.md`).
- Bei jeder Änderung, die live geht: kurz sagen, **was neu ist und was ich testen soll**.
- **Guthaben sparen:** ein Thema pro Chat, keine parallelen Unter-Chats, ohne dass ich es sage. Keine Wecker setzen.

## Was es ist
Web-App mit drehbarem 3D-Modell für die **mündliche Physio-Prüfung**, für iPhone und iPad, später für die ganze Schule. Technik: three.js ohne Framework, Modelle aus Z-Anatomy.

| Was | Wo |
|---|---|
| Code | Repo `pauliroeder-arch/anatomie-3d`, **Branch `claude/sleepy-sagan-jx6fj9`** (live gebaut aus `a9627df`) |
| Webseite | https://pauliroeder-arch.github.io/lernatlas/ (Repo `lernatlas`, `main`, Stand `532c6ba`, aus `a9627df`) |
| Claude-Artifact | https://claude.ai/artifact/VaFkcn2ykSft8P1g7vDeJq (Version `1798068697-0641`) |

**Achtung:** Der Standard-Branch des Repos ist auf dem Stand vom 11.12. und **veraltet**. Immer vom oben genannten Branch ausgehen.

## 🌙 Gerade in Arbeit (Nachtschicht 24.12.)
- **Lernweg** (Entwurf `docs/superpowers/specs/2026-12-23-lernweg-design.md`): „Heute“ mit Hauptknopf (`helfer/heute2`), kürzere Muskelfragen (`helfer/fragen`), Muskelkarte und Tipp-Durchschlag am Handy (`helfer/karte`, enthält `helfer/tipp`). Danach prüfen, zusammenführen, voll testen, **eigenes Ja zum Live-Stellen einholen**.
- **Bänder und Kapsel** (Wunsch 24.12.): **fertig und zusammengeführt, noch nicht live.** Je Seite 43 Strukturen mit der Kapsel verwachsen oder sie verstärkend (violett, Legende „Kapselbänder“), 9 innerhalb, 1 außerhalb (Knieaußenband, laut DocCheck nicht verwachsen). Strittig und deshalb ohne Farbe: Lig. calcaneofibulare, Plantaraponeurose. Lig. patellae setzt jetzt glatt am unteren Patellapol an. Weitere Lücken zur Kapsel aus der Vorlage (Lig. quadratum 7–14 mm, Zona orbicularis bis 8 mm, Retinacula patellae bis 15 mm, Lig. popliteum obliquum 3–5 mm): Entscheidung offen.
- **Anatomische Vollständigkeit** (Wunsch 24.12.): Bauplan `docs/superpowers/plans/2026-12-24-vollstaendigkeit.md`, Pakete V1–V7. V1 (Muskeln) läuft in `helfer/muskeln2`; V2 erst nach `helfer/kapsel`, V3 erst nach `helfer/plexus`.
- Danach `helfer/plexus` (Nerven am richtigen Faszikel) und `helfer/tempo2` (flüssiger); Sicherung in `docs/uebergabe/pausiert/`.
- Abgleich mit dem ZNS-Chat erledigt: dort läuft nichts, sein Code ist ganz enthalten. Offen: Wo liegt das **Physiologie-Skript**? Fall `ue-06` (N. gluteus inferior) im Modell antippbar?
- Normwerte: Mittelwert gilt weiter; **Ausnahme Großzehengrundgelenk** mit Literaturwerten 75°/45° (Wunsch vom 23.12.).

## 🚀 Zuletzt live (24.12., 0:35 Uhr)
Quiz-Leiste ohne Überlappung · Auflösung mit festen Knöpfen · „So geht’s“ im „i“ · „Durchsicht“ schließt „Heute“ und passt auf kleine Handys · Touren heben die gewählte Region auf · Frage-Schritte in einer Reihe · Suchfeld in „Fokus wählen“ im App-Stil. Geprüft: 546 Grundtests, 504 Browsertests in 40 Gruppen, Offline 11, Einzeldatei/Web 13.

### Davor (23.12.)
**Paket `32a0758`** (Webseite `lernatlas` `c39bddd`, Artifact-Version `1798062428-ff6c`):
- **Gefäße** als eigener Schalter unter „Durchsicht“, mit Karten, Suche und Direktlinks; **zehn Pulsstellen** in der Tast-Übung; 23 weitere Tastpunkte.
- **Nerven** N. femoralis, saphenus, ulnaris, medianus, tibialis, ischiadicus in richtiger Lage zu den Gefäßen.
- **Suche** mit R/L je Struktur, Alltagsbegriffen und Tippfehlern; **Aussprache** und **Direktlinks**.
- **Lernstand sichern und laden**, **Offline-Nutzung** der Webseite (Notausgang: `docs/web-veroeffentlichen.md`).
- **Kapseln violett**, 23 weitere Gelenkhilfen, Schilddrüse und Filter „Kopf & Hals“ berichtigt, viele Karten gegen DocCheck und Wikipedia geprüft.
- **Physiologie-Lektion** Patellarsehnenreflex nur hinter `?physio` (Entscheidung offen).
- **Tests:** npm 546/546, pytest 485 grün und 6 übersprungen, e2e 503/503 (Offline-Test „Speicher voll schon beim Einrichten“ war ein Messfehler des Tests, behoben und nachgelaufen).

**Unterbrochen:** `helfer/tempo2` (flüssiger), wird nach dem Lernweg fortgesetzt.

### Davor (22.12.)
- **Neues Layout am Handy:** Kartenknöpfe in einer Reihe, Gelenkwahl hinter „Abfragen“, Dock tiefer, Gesten-Hilfe unten.
- **Leerer Balken in der Home-Bildschirm-App:** behoben, am iPhone bestätigt.
- **Muskelfasern Version 3** (`docs/superpowers/specs/2026-12-22-muskelfasern-v3-design.md`), **Trapezius-Teile** richtig zugeordnet.
- **Fall-Modus, Haut-Ebene, Tast-Übung** (Branch `claude/gallant-sagan-os2tg2`, hier zusammengeführt).

**Tastpunkte (22.12., live):** Malleolus medialis und lateralis ergänzt, jetzt 28.

**Bekannt rot, auch in älteren Ständen:** „Abfrage starten: sofort Ladezustand“, „7: Weggenommenes bleibt“.

**Helleres Glas (22.12., live):** Schimmer von Eisblau nach Warm, Werte in `app/index.html` (`--glas` und der Filter), Lesbarkeit misst `e2e/glas.test.mjs`.

**Gelenkhilfen am ganzen Körper (22.12., live; Entwurf `docs/superpowers/specs/2026-12-22-gelenkhilfen-design.md`):**
- 172 neue Einträge: Kapseln, Schleimbeutel, Haltebänder, Sehnenscheiden, Becken-, Hand- und Kieferbänder; Texte in Abschnitt 2d und 2e der Zusammenfassung, alle belegt. Beinbänder haben jetzt Verlauf und Funktion.
- Kapseln und Sehnenscheiden sind durchscheinend und beim Start aus; Schalter „Kapseln und Sehnenscheiden“ im Ebenen-Blatt. Gewählt oder isoliert sind sie immer zu sehen.
- Alles aus 2e (`skript = false`) wird nicht abgefragt.
- Fehler in den Quelldaten umgangen: Lig. laterale des Kiefergelenks (rechts/links vertauscht), Y-förmiges Retinaculum extensorum inferius (heißt dort „Superior fibular retinaculum“).
- Ergänzung (live 23.12.): 23 weitere Karten je Seite (Abschnitt 2f am Dateiende der Zusammenfassung): Bänder von Hand- und Fußwurzel, Lig. transversum humeri, Bursa ischiadica m. glutei maximi, Bursae gluteofemorales und andere.
- **Keine passende Form in Z-Anatomy:** Retinacula der Fibularismuskeln, Kapsel des oberen Sprunggelenks, Bursa olecrani, Bursa subtendinea m. subscapularis, Lig. meniscofemorale posterius; Bursa des Teres major (liegt dort fälschlich im Humerus).
- **Form vorhanden, aber kein Beleg in DocCheck oder Wikipedia:** Schleimbeutel an beiden Knöcheln, Ferse (Haut), Acromion (Haut), Sartorius, Trapezius, Iliacus, Ursprung des Biceps femoris.
- **Bei jeder Änderung vor dem Live-Stellen:** neues `baender.glb` ins Artifact laden und `scripts/modell-assets.json` anpassen (solange ist ein Test in `npm test` rot).

Zwei Browsertests schwanken unter Last, auch auf älteren Ständen: „Speicher hängt“ und „Notbremse: lange Bildzeit“.

## ✅ Fertig (nicht neu bauen)
- [x] **Inhalt** (1374 Einträge, beide Seiten gezählt): 204 Knochen, 275 Knochenpunkte, 291 Muskeln/Sehnen, 355 Bänder, Kapseln, Schleimbeutel und Sehnenscheiden, 114 Gelenkknorpel, 74 Nerven, 55 Organe
- [x] **Schädel, Hals, Organe in Kopf und Hals**
- [x] **ZNS:** Gehirn, Rückenmark und passende Tour
- [x] **Ansehen:** 5 Ebenen mit Durchsicht, Regions-Filter, Isolieren, Röntgenblick, Suche, 8 Lern-Touren, Engstellen der Nerven, Knochen-Relief, Drehpunkt folgt dem Zoom
- [x] **Quiz:** Zeigen im 3D, Chips, Karteikarte, Freitext
- [x] **„Heute“:** Wiederholungen, Tagesziel, Serie
- [x] **Fokus-Modus**, **mündliche Prüfung**, **Bewegungs-Modus** mit Winkelmesser
- [x] **Webseite** über GitHub Pages
- [x] **Recherche:** 66 Bewegungen, Normwerte, 34 klinische Fälle (nur Daten, siehe geplant)

- [x] **Liquid Glass und kompakte Abfrage** (live 22.12.): gemeinsame Glas-Regel in `app/index.html`, Prüfungsblatt und Quiz kompakt, Kamera hält das Gefragte über dem Blatt, auch in der Auflösung

Letzter Gesamttest am 22.12.: npm **379/379**, e2e **358/361**. Rot, aber schon vor dem Umbau (`e8a6a97`) in dieser Umgebung rot: `e2e/feinschliff.test.mjs` „7: Weggenommenes bleibt unabhängig von Isolierung“ (Timeout) und `e2e/quiz-mobil.test.mjs` „Abfrage starten: sofort Ladezustand“. „Notbremse … Obergrenze auf 1,5“ (`e2e/tempo.test.mjs`) scheitert nur unter Last, einzeln grün.

## 🟡 Angefangen (hier direkt anschließen)

### 0. Glas am echten iPhone prüfen (wartet auf mich)
- Mündliche Prüfung mit offener Tastatur (hier nur nachgestellt), Lesbarkeit auf Glas, Flüssigkeit beim Drehen und Zoomen.
- Bekannt: Bei Knochen**punkten** kann der Rand eines großen Knochens abgeschnitten sein. SE und Handy quer: nach „Mehr“ im Quiz liegt „Weiter“ teils erst nach dem Scrollen frei.

### A. Muskelfasern
- **Ziel:** glatte Fasern in anatomisch richtiger Richtung. Gluteus maximus schräg von medial oben nach lateral unten.
- **Branch:** `claude/muskelfasern`, Stand `4f036f7` (**Version 2**, alles gepusht, Bilder in `docs/pruefung/muskelfasern/`).
- **Befund 22.12.:** Gesäß oben besser, aber Holzmaserung an der Brust, Zickzack an Schulter und unterem Gesäß. **Nicht übernommen.** Offene Entscheidung (ich): jetzige Fasern behalten oder Version 3.
- **Beim Übernehmen:** Branch ändert auch `app/js/viewer.js` (Konflikte möglich); `muskeln.glb` als Artifact-Asset hochladen und `scripts/modell-assets.json` anpassen.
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
5. [x] **Offline-Nutzung** der Webseite (P7), live 23.12.
6. [x] **Aussprache** und **Direktlinks** (P3, P8), live 23.12.
7. [x] **Gefäße**, live 23.12.
8. [ ] **Später:** Klassenzimmer-Modus (P12), weitere Berufe und Englisch (P13)
9. [ ] **Weibliches Modell zum Umschalten** (Wunsch vom 23.12.): in der App zwischen männlich und weiblich wechseln.
   - **Ausgangslage:** Z-Anatomy ist ein männlicher Körper. In `daten/Startup.blend` gibt es Prostata, Hoden und Penis, aber kein Objekt für Uterus, Ovar oder Vagina (Suche in den Objektnamen am 23.12.).
   - **Zuerst:** 3D-Quelle für das weibliche Becken und die Organe suchen, mit freier Lizenz, die zu CC BY-SA 4.0 passt. Keine Formen erfinden und das männliche Becken nicht einfach verziehen.
   - **Danach entscheiden:** Umfang (nur Becken und Organe, oder ganzer Körper mit Haut), Platz des Schalters, Verhalten in Quiz und Karten.
   - **Inhalte:** Unterschiede (z. B. Beckenform, Discus interpubicus) nur mit Beleg in `content/zusammenfassung.md`.

**Kleine Punkte:**
- [x] Schilddrüse sitzt im Ausgangsmodell etwa 2 cm zu hoch
- [x] Filter „Kopf & Hals“ blendet Luft- und Speiseröhre aus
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
