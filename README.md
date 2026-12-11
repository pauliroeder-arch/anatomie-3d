# Lernatlas untere Extremität

Ein **drehbares 3D-Modell** von Becken, Th12 bis L5 und beiden Beinen: Knochen und Muskeln, gebaut zum Lernen für die **mündliche Physio-Prüfung**.

**Stand: Stufe 3a.**
- 72 Knochen, die 6 Teile der beiden Hüftbeine und **176 geprüfte Knochenpunkte**, 88 je Seite.
- **Muskeln:** 52 Muskeln je Bein aus den Tabellen der Zusammenfassung, dazu Achillessehne und Tractus iliotibialis, alle geprüft (`docs/pruefung/stufe-3a.md`).
  - Die Ebene ist beim Start aus und wird erst beim ersten Einschalten entpackt (Menü „Ebenen“).
  - Wer einen Muskel antippt oder sucht, sieht ihn vorne. Die übrigen Muskeln werden fast durchsichtig, lassen sich aber weiter antippen. Die Knochen bleiben blass sichtbar, ihre Punkte sieht man durch die Muskeln hindurch.
  - Die Karte zeigt **U, A, I** fett, Funktion und Gruppe unter „mehr“.
  - **Sehnen** sind silbrig-weiß, der Muskelbauch rot. Welche Flächen Sehne sind, kommt aus Z-Anatomy (Material „Tendon“ je Fläche), nicht von Hand. 37 Muskeln je Bein haben Sehne und Bauch; Achillessehne und Tractus iliotibialis sind ganz Sehne. Ein Tipp auf eine Sehne wählt ihren Muskel.
  - Die Sehne des **M. rectus femoris** liegt **über der Patella** (Zusammenfassung: Patella „eingelagert in Quadricepssehne“). Z-Anatomy führt sie durch und hinter die Patella; das Netz ist dort nur nach vorn verschoben (Feld `ueber` in `muskeln.toml`).
- Antippen oder suchen öffnet eine Karte: **lateinischer Name zuerst**, darunter der deutsche. Gibt es einen Namen auf beiden Seiten, steht die Seite dabei.
- Dazu zeigt die Karte Ursprünge und Ansätze, Gelenkpartner und Merkhilfen aus der eigenen Zusammenfassung.
- **Suche:** findet Muskeln mit und ohne „M.“ oder „Musculus“. Bei gleich gutem Treffer stehen Muskeln oben. Jeder Vorschlag zeigt das Symbol seiner Ebene.
- **Isolieren:** Der Knopf auf der Karte zeigt nur die Auswahl, also die Knochen eines Punkts oder den Muskel selbst. „Alles zeigen“ oder Esc holt den Rest zurück.
- **Durchsichtigkeit:** Der Regler wirkt auf die äußerste sichtbare Ebene. Sind die Muskeln an, wirkt er auf sie, sonst auf die Knochen.
- Der Plan für alle Stufen steht in `docs/superpowers/specs/2026-12-07-3d-lernatlas-design.md`. Stufe 1b ergänzt ihn: `2026-12-08-linkes-bein-design.md` und `2026-12-08-isolieren-design.md` im selben Ordner. Der Plan von Stufe 3a: `docs/superpowers/plans/2026-12-08-stufe-3a-muskeln.md`.

**In Arbeit: Stufe 5a, die Bandebene** (noch nicht in der App). Wer weiterarbeitet, beginnt mit der Übergabe
`docs/uebergabe/2026-12-11-stand-stufe-5a.md`: Stand, nächste Schritte, Entscheidungen, Fehler und gesammelte Fakten.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `app/` | Die App zum Entwickeln: statische Dateien. Start: `app/index.html` |
| `dist/` | Die veröffentlichte **Einzeldatei** `dist/index.html`, gebaut mit `npm run einzeldatei` (nicht im Repo) |
| `content/` | Inhalte: `knochen.toml` (Knochen, Teile, Punkte, Gelenke, Quellen), `muskeln.toml` (Muskeln und Sehnen) und `zusammenfassung.md` (Spiegel von Tab 1 des Dokuments) |
| `pipeline/` | Werkzeuge: Z-Anatomy lesen, glätten, Anker setzen, `strukturen.json` bauen, Prüfbilder rendern |
| `docs/` | Bauplan, Pläne, Prüfprotokolle (`docs/pruefung/stufe-1.md`, `docs/pruefung/stufe-3a.md`), Recherche, Übergabe mit Sonden (`docs/uebergabe/`) |
| `tests/`, `test-js/`, `e2e/` | Tests: Python, Node, Browser (Playwright) |

## Voraussetzungen

- Python 3 mit `venv`
- Node.js 22
- Chromium für Playwright
- `curl` und `unzip`

## Daten holen

```
scripts/daten_holen.sh
```

- Lädt Z-Anatomy in einem **festen Stand** und prüft die Prüfsummen.
- Entpackt wird nur `daten/Startup.blend`.
- Die Datei wird **nur als Daten gelesen**. Nichts aus ihr wird ausgeführt; die Skripte, die sie lesen, laufen mit `python -I`.

## Bauen

```
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
npm install
.venv/bin/python -I pipeline/build_knochen.py --blend daten/Startup.blend --inhalte content/knochen.toml --aus build/
npm run modell
.venv/bin/python -I pipeline/build_muskeln.py --blend daten/Startup.blend --inhalte content/muskeln.toml --aus build/
npm run modell-muskeln
.venv/bin/python -I pipeline/build_inhalte.py --anker build/anker.json --aus app/data/strukturen.json
```

1. `build_knochen.py` wählt die Knochen aus, glättet sie und setzt die Anker der Punkte. Ergebnis: `build/knochen.glb` und `build/anker.json`.
   - Jeder rechte Eintrag bekommt einen linken Zwilling. Die linken Anker sind die gespiegelten rechten, auf den linken Knochen eingerastet.
   - Liegt ein gespiegelter Anker mehr als 0,1 mm neben dem Knochen, bricht der Bau ab.
2. `npm run modell` verkleinert das Modell mit gltfpack nach `app/models/knochen.glb` und vereinfacht es dabei leicht.
3. `build_muskeln.py` baut die Muskeln aus `content/muskeln.toml`: ein Knoten je Muskel, beide Seiten, ungeglättet. Ergebnis: `build/muskeln.glb`.
   - Teile, die die Zusammenfassung in einer Zeile führt (z. B. die Köpfe des Gastrocnemius), werden ein Knoten.
   - Je Punkt kommt der **Sehnenanteil** mit (`zanatomy.sehnenanteil`: Anteil der angrenzenden Flächen mit dem Material „Tendon“) und wird die Punktfarbe COLOR_0 (grau, Rot = Anteil). Die App färbt danach (`ebenenMaterial` in `app/js/viewer.js`). Bei reinen Sehnen lässt gltfpack die Farbe weg (überall weiß); die färbt die App über `sehne` in `strukturen.json`.
   - Nennt ein Eintrag `ueber` (bisher nur der M. rectus femoris: `Patella`), legt `geometrie.ueber_legen` das Netz über diesen Knochen, nur nach vorn verschoben: (1) dünne Platte 1 mm vor seiner Vorderfläche, (2) harmonischer Übergang bis 3 cm daneben, (3) Mulden der Vorderfläche mit 10 cm Halbmesser überbrückt (morphologisches Schließen). Die Normalen der verschobenen Punkte sind nach Fläche gewichtet (flachgedrückte Splitter würden nach Winkel dunkle Flecken machen).
   - `npm run modell-muskeln` vereinfacht auf 40 % nach `app/models/muskeln.glb` (rund 2,8 MB).
4. `build_inhalte.py` prüft die Inhalte und schreibt `app/data/strukturen.json`.
   - Muskeln: Ursprung, Ansatz, Innervation und Funktion kommen aus der Zeile der Zusammenfassung, die `content/muskeln.toml` nennt. Fehlt die Zeile, bricht der Bau ab.
   - Nur **geprüfte Punkte mit Anker** kommen in die App.
   - Bei einem Verstoß gegen die Regeln bricht es mit einer Meldung ab.
5. Nur nach einem Wechsel der three.js-Version: `npm run importmap`. Das schreibt die Import-Map mit SRI-Prüfsummen in `app/index.html`.

## Veröffentlichen

Das Artefakt ist **eine einzige Datei**. Grund: Auf dem iPhone (Safari) liefert claude.ai außer der Seite selbst keine eigene Datei aus, alles Weitere antwortet mit 403. Darum stecken Code, Inhalte und Modell in der Seite.

```
npm run einzeldatei
```

1. Das schreibt `dist/index.html`:
   - der Code aus `app/js/`, mit esbuild zu einem Modul gebündelt;
   - `app/data/strukturen.json` eingebettet, dazu jedes Modell aus `MODELLE` (`app/js/modell.js`), gzip-gepackt; der Browser entpackt es selbst (`DecompressionStream`).
   - three.js und die Schrift kommen weiter von ihren CDNs.
2. Der Bau bricht ab, wenn die Seite über **16 MiB** käme oder noch auf eigene Dateien zeigt.
3. `dist/index.html` als **einzige Datei** des Artefakts veröffentlichen. Die übrigen Dateien dabei entfernen (`publish_files` im Modus `replace`).

## Testen

```
.venv/bin/pytest -q
npm test
npm run e2e
```

`e2e/einzeldatei.test.mjs` prüft die Einzeldatei so, wie das iPhone sie bekommt: Jede weitere eigene Datei antwortet mit 403.

## Punkte prüfen

Jeder Punkt wird vor der Freigabe auf einem **Prüfbild** kontrolliert. Methode, Ergebnis und Gründe je Punkt stehen in `docs/pruefung/stufe-1.md`. Die Bilder entstehen mit:

```
.venv/bin/python -I pipeline/build_inhalte.py --alle --anker build/anker.json --aus build/strukturen-alle.json
node pipeline/pruefbilder.mjs build/strukturen-alle.json build/pruefbilder
SEITE=links node pipeline/pruefbilder.mjs build/strukturen-alle.json build/pruefbilder-links
```

- Die rechte Seite gibt `status` in `content/knochen.toml` frei, die linke `status_links` am selben Eintrag.
- Die letzte Zeile rendert nur die linke Seite, nummeriert L1 bis L88.

## Muskeln prüfen

Jeder Muskel wird auf einem **Prüfbild** kontrolliert: hervorgehoben, mit Namen, U und A, in den zwei Ansichten, in denen am meisten von ihm zu sehen ist. Ergebnis: `docs/pruefung/stufe-3a.md`.

```
node pipeline/pruefbilder-muskeln.mjs build/pruefbilder-muskeln
SEITE=links node pipeline/pruefbilder-muskeln.mjs build/pruefbilder-muskeln-links
```

`tests/test_muskelmodell.py` prüft dazu, dass jeder linke Muskel das Spiegelbild des rechten ist und dass 22 Nachbarpaare richtig zueinander liegen.

## Lizenzen

- **Code:** MIT, siehe `LICENSE`.
- **3D-Daten:** CC BY-SA 4.0, abgeleitet aus Z-Anatomy und BodyParts3D. Siehe `LICENSE-DATEN.md`.
- **Lerntexte:** eigene Zusammenfassung. Für sie ist hier keine Lizenz vergeben.
