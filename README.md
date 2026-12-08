# Lernatlas untere Extremität

Ein **drehbares 3D-Knochenmodell** von Becken, Th12 bis L5 und rechtem Bein, gebaut zum Lernen für die **mündliche Physio-Prüfung**.

**Stand: Stufe 1.**
- 41 Knochen, die 3 Teile des Hüftbeins und **88 geprüfte Knochenpunkte**.
- Antippen oder suchen öffnet eine Karte: **lateinischer Name zuerst**, darunter der deutsche.
- Dazu zeigt die Karte Ursprünge und Ansätze, Gelenkpartner und Merkhilfen aus der eigenen Zusammenfassung.
- Der Plan für alle Stufen steht in `docs/superpowers/specs/2026-12-07-3d-lernatlas-design.md`.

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
2. `npm run modell` verkleinert das Modell mit gltfpack nach `app/models/knochen.glb`.
3. `build_inhalte.py` prüft die Inhalte und schreibt `app/data/strukturen.json`.
   - Nur **geprüfte Punkte mit Anker** kommen in die App.
   - Bei einem Verstoß gegen die Regeln bricht es mit einer Meldung ab.
4. Nur nach einem Wechsel der three.js-Version: `npm run importmap`. Das schreibt die Import-Map mit SRI-Prüfsummen in `app/index.html`.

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
```

## Lizenzen

- **Code:** MIT, siehe `LICENSE`.
- **3D-Daten:** CC BY-SA 4.0, abgeleitet aus Z-Anatomy und BodyParts3D. Siehe `LICENSE-DATEN.md`.
- **Lerntexte:** eigene Zusammenfassung. Für sie ist hier keine Lizenz vergeben.
