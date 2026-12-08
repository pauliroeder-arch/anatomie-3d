# Lernatlas untere Extremität

Ein **drehbares 3D-Knochenmodell** von Becken, Th12 bis L5 und beiden Beinen, gebaut zum Lernen für die **mündliche Physio-Prüfung**.

**Stand: Stufe 1b.**
- 72 Knochen, die 6 Teile der beiden Hüftbeine und **176 geprüfte Knochenpunkte**, 88 je Seite.
- Antippen oder suchen öffnet eine Karte: **lateinischer Name zuerst**, darunter der deutsche. Gibt es einen Namen auf beiden Seiten, steht die Seite dabei.
- Dazu zeigt die Karte Ursprünge und Ansätze, Gelenkpartner und Merkhilfen aus der eigenen Zusammenfassung.
- **Isolieren:** Der Knopf auf der Karte zeigt nur die Knochen der Auswahl. „Alles zeigen“ oder Esc holt den Rest zurück.
- Der Plan für alle Stufen steht in `docs/superpowers/specs/2026-12-07-3d-lernatlas-design.md`. Stufe 1b ergänzt ihn: `2026-12-08-linkes-bein-design.md` und `2026-12-08-isolieren-design.md` im selben Ordner.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `app/` | Die App: statische Dateien, veröffentlicht als Claude-Artefakt. Start: `app/index.html` |
| `content/` | Inhalte: `knochen.toml` (Knochen, Teile, Punkte, Gelenke, Quellen) und `zusammenfassung.md` (Spiegel von Tab 1 des Dokuments) |
| `pipeline/` | Werkzeuge: Z-Anatomy lesen, glätten, Anker setzen, `strukturen.json` bauen, Prüfbilder rendern |
| `docs/` | Bauplan, Plan, Prüfprotokoll (`docs/pruefung/stufe-1.md`), Recherche |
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
.venv/bin/python -I pipeline/build_inhalte.py --anker build/anker.json --aus app/data/strukturen.json
```

1. `build_knochen.py` wählt die Knochen aus, glättet sie und setzt die Anker der Punkte. Ergebnis: `build/knochen.glb` und `build/anker.json`.
   - Jeder rechte Eintrag bekommt einen linken Zwilling. Die linken Anker sind die gespiegelten rechten, auf den linken Knochen eingerastet.
   - Liegt ein gespiegelter Anker mehr als 0,1 mm neben dem Knochen, bricht der Bau ab.
2. `npm run modell` verkleinert das Modell mit gltfpack nach `app/models/knochen.glb` und vereinfacht es dabei leicht.
3. `build_inhalte.py` prüft die Inhalte und schreibt `app/data/strukturen.json`.
   - Nur **geprüfte Punkte mit Anker** kommen in die App.
   - Bei einem Verstoß gegen die Regeln bricht es mit einer Meldung ab.
4. Nur nach einem Wechsel der three.js-Version: `npm run importmap`. Das schreibt die Import-Map mit SRI-Prüfsummen in `app/index.html`.

## Modell erneuern

Die App lädt das Modell nicht aus `app/models/`, sondern als **Asset des Artefakts**: claude.ai liefert `.glb`-Dateien nur so aus. Nach jedem neuen `npm run modell`:

1. `app/models/knochen.glb` als Asset zum Artefakt hochladen (`upload_asset`).
2. In `app/js/modell.js` eintragen:
   - `url`: die Adresse, die das Hochladen meldet (`/_blob/…`).
   - `sha256`: die Prüfsumme der Datei, zum Beispiel aus `sha256sum app/models/knochen.glb`.
3. `npm test` laufen lassen. `test-js/modell.test.mjs` prüft, ob `sha256` zur Datei passt.
4. Erst dann veröffentlichen.

## Testen

```
.venv/bin/pytest -q
npm test
npm run e2e
```

## Punkte prüfen

Jeder Punkt wird vor der Freigabe auf einem **Prüfbild** kontrolliert. Methode, Ergebnis und Gründe je Punkt stehen in `docs/pruefung/stufe-1.md`. Die Bilder entstehen mit:

```
.venv/bin/python -I pipeline/build_inhalte.py --alle --anker build/anker.json --aus build/strukturen-alle.json
node pipeline/pruefbilder.mjs build/strukturen-alle.json build/pruefbilder
SEITE=links node pipeline/pruefbilder.mjs build/strukturen-alle.json build/pruefbilder-links
```

- Die rechte Seite gibt `status` in `content/knochen.toml` frei, die linke `status_links` am selben Eintrag.
- Die letzte Zeile rendert nur die linke Seite, nummeriert L1 bis L88.

## Lizenzen

- **Code:** MIT, siehe `LICENSE`.
- **3D-Daten:** CC BY-SA 4.0, abgeleitet aus Z-Anatomy und BodyParts3D. Siehe `LICENSE-DATEN.md`.
- **Lerntexte:** eigene Zusammenfassung. Für sie ist hier keine Lizenz vergeben.
