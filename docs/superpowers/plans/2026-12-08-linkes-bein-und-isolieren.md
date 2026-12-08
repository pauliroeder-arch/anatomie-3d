# Stufe 1b – Linkes Bein und Isolieren · Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Ziel:** Das Modell bekommt das linke Bein mit allen Knochen, Teilen, Punkten und Gelenken als geprüfte Zwillinge der rechten Seite. Dazu kommt die Funktion „Isolieren“: Eine Auswahl lässt sich allein ansehen.

**Architektur:** `content/knochen.toml` bleibt die eine Quelle. Ein neues Modul `pipeline/zwillinge.py` erzeugt beim Bauen aus jedem rechten Eintrag den linken. Die linken Anker sind gespiegelte rechte Anker, und der Bau bricht ab, wenn einer mehr als 0,1 mm neben der linken Oberfläche liegt. Die App bekommt das Feld `seite`. Ein reines Modul `app/js/isolieren.js` bestimmt, was isoliert sichtbar ist. Der Viewer blendet aus, und Karte und Leiste bieten Isolieren und „Alles zeigen“.

**Tech-Stack:** Python 3.13 (numpy, trimesh, pytest) · Node 22 (`node:test`, Playwright, vorinstalliert) · three.js 0.187.0 · gltfpack 1.3.0

**Spec:**
- `docs/superpowers/specs/2026-12-08-linkes-bein-design.md`
- `docs/superpowers/specs/2026-12-08-isolieren-design.md`
- Beide ergänzen `docs/superpowers/specs/2026-12-07-3d-lernatlas-design.md`.

## Global Constraints

- **Latein hat Vorrang:** Latein zuerst, Deutsch darunter. Die Seite steht auf Deutsch („rechts“, „links“) hinter dem deutschen Namen, wie bisher im Suchvorschlag („Hüftbein, links“).
- **Nur Geprüftes erscheint:** Ein linker Teil oder Punkt erscheint nur mit `status_links = "geprüft"` in seinem Original und mit Anker.
- **Linke Anker:** Spiegelbild der rechten (x → −x). Höchstens **0,1 mm** neben der linken Knochenoberfläche, sonst bricht der Bau ab.
- **Budget:** `app/models/knochen.glb` hat höchstens **350.000 Dreiecke** und **8 MB**. gltfpack vereinfacht mit `-si 0.94`. Die Anker entstehen vorher auf dem ungepackten Modell.
- **Isolieren:** Mindestabstand der Kamera ist isoliert **0,03 m**, sonst **0,08 m**. Esc schließt zuerst die Karte und beendet erst danach die Isolierung.
- **Sicherheit:** `daten/Startup.blend` wird nur als Daten gelesen, Skripte laufen mit `python -I`. `Anatomy-shortcuts.py` wird nie ausgeführt.
- **Texte der Seite** nur per `textContent`. Tippziele mindestens 44 px. Kein seitliches Scrollen bei 320–400 px.
- **Git:**
  - Branch `claude/affectionate-heisenberg-036dd3`, Conventional Commits auf Deutsch (`feat:`, `test:`, `docs:`).
  - Jede Nachricht endet mit:
    ```
    Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
    Claude-Session: https://claude.ai/code/session_01N3Bf6PDdAhxYJgUJDjzzEg
    ```
- **Befehle:**
  - pytest: `.venv/bin/pytest -q`
  - Node: `npm test`
  - E2E: `npm run e2e`, einzeln mit `node --test --test-name-pattern="…" e2e/app.test.mjs`

## Review Focus

1. **Daten und Modell passen nicht zusammen:**
   - Eine Auswahl nennt nur Knochen, die nicht im Modell sind, zum Beispiel neue Daten mit altem Modell.
   - Erwartung: Die isolierte Ansicht bleibt stehen und wird nicht leer.
   - → Test in Task 4.
2. **Ebenen-Schalter während der Isolierung:**
   - Knochen aus- und wieder einblenden.
   - Erwartung: Danach ist weiter nur die isolierte Auswahl zu sehen.
   - → Test in Task 4.
3. **Kleines Handy (320 × 568):**
   - Erwartung: Die Leiste „Isoliert“ und der Knopf „Ebenen“ überlappen nicht, und der Knopf „Isolieren“ ist ohne Scrollen zu sehen.
   - → Test in Task 4.
4. **Esc mit offener Vorschlagsliste während der Isolierung:**
   - Erwartung: Esc schließt nur die Liste, die Isolierung bleibt.
   - → Test in Task 4.
5. **Ein rechter Punkt ohne sichtbaren linken Zwilling** (noch nicht geprüft oder durchgefallen):
   - Erwartung: Suche und Karte zeigen keine Seite. Das linke Gegenstück erscheint nirgends.
   - → Tests in Task 1 (pytest) und Task 3 (node).

## Entscheidungen im Plan

Diese Punkte legt der Plan fest, wo die Specs schweigen oder etwas anderes nahelegen:

1. **`os-coxae-l` als Zwilling:** Der handgeschriebene Eintrag `os-coxae-l` fällt aus `knochen.toml` weg und wird wie die anderen linken Knochen erzeugt. Nur so bekommt er seine drei Teile.
2. **Erzeugte Felder:** `seite` und `zwilling_von` werden erzeugt. In `knochen.toml` sind sie verboten.
3. **E2E-Fall „ungeprüfte linke Punkte unsichtbar“:** Er wird in pytest geprüft, denn die App bekommt ungeprüfte Punkte gar nicht erst (Task 1 und Task 5).
4. **Seite in Listeneinträgen:** Die Seite steht auch in Listeneinträgen einer Karte, wenn derselbe lateinische Name in der Liste zweimal vorkommt, zum Beispiel bei den Punkten an L3.
5. **Modell-Prüfsumme und Adresse:** `MODELL.sha256` wird in Task 2 erneuert, `MODELL.url` erst beim Hochladen nach dem Plan.
6. **Kamera nach „Alles zeigen“:** Gilt wieder der Mindestabstand 0,08 m, rückt eine nähere Kamera auf 0,08 m zurück. Sonst bleibt sie, wo sie ist.
7. **Test der 3-cm-Grenze:** Der Test „klein, aber groß genug“ nimmt die **Phalanx distalis V**, den kleinsten Knochen (Kugelradius 7,3 mm). Die Sesambeine (11,7 mm) liegen auch mit 8 cm Abstand schon groß im Bild.

## Dateistruktur

```
pipeline/zwillinge.py        NEU  links_id, mit_zwillingen
pipeline/inhalte.py          Felder status_links, mittig, seite, zwilling_von; pruefe; seite in strukturen.json
pipeline/build_inhalte.py    mit_zwillingen; Berichte nur über Originale
pipeline/build_knochen.py    mit_zwillingen; spiegle_anker
pipeline/pruefbilder.mjs     Filter SEITE=links
content/knochen.toml         ohne os-coxae-l; status_links je Teil und Punkt
app/js/isolieren.js          NEU  knochenVon, AUS, nachAuswahl
app/js/suche.js · karte.js · oberflaeche.js · main.js · viewer.js · modell.js
app/index.html               Leiste #isoliert, Texte beide Beine
app/data/strukturen.json · app/models/knochen.glb   erzeugt
tests/test_zwillinge.py      NEU
tests/conftest.py · test_inhalte.py · test_geometrie.py
test-js/isolieren.test.mjs   NEU
test-js/texte.test.mjs       NEU
test-js/suche.test.mjs · karte.test.mjs · e2e/app.test.mjs
docs/pruefung/stufe-1.md · README.md · LICENSE-DATEN.md · docs/superpowers/specs/2026-12-07-3d-lernatlas-design.md
package.json                 "modell" mit -si 0.94
```

---

### Task 1: Linke Zwillinge in den Daten

**Files:**
- Create: `pipeline/zwillinge.py`, `tests/test_zwillinge.py`
- Modify: `pipeline/inhalte.py`, `pipeline/build_inhalte.py`, `content/knochen.toml`, `tests/conftest.py`, `tests/test_inhalte.py`

**Interfaces:**
- Produces:
  - `links_id(kennung: str) -> str`: `"femur-r"` → `"femur-l"`. Eine ID ohne Endung `-r` bleibt unverändert.
  - `mit_zwillingen(inhalte: Inhalte) -> Inhalte`: neue Listen, jeder Zwilling direkt hinter seinem Original. Die Eingabe bleibt unverändert.
  - Neue Dataclass-Felder:
    - `Knochen`: `seite: str = ""`, `zwilling_von: str = ""`
    - `Teil`: `status_links: str = ""`, `seite: str = ""`, `zwilling_von: str = ""`
    - `Punkt`: `status_links: str = ""`, `mittig: bool = False`, `seite: str = ""`, `zwilling_von: str = ""`
    - `Gelenk`: `zwilling_von: str = ""`
  - `strukturen.json`: Jede Struktur mit Seite hat den Schlüssel `"seite": "rechts" | "links"`. Bei Strukturen ohne Seite fehlt der Schlüssel.

**Regeln von `mit_zwillingen`:**

| Eintrag | Zwilling entsteht | Felder des Zwillings | Original |
|---|---|---|---|
| Knochen mit ID-Endung `-r` | immer | `id = links_id(id)`; `zanatomy` mit `.l` statt `.r` (endet es nicht auf `.r`: `ValueError`); `teile = [t + "-l"]`; `seite = "links"`; `zwilling_von` | `seite = "rechts"` |
| andere Knochen | nie | – | unverändert |
| Teil | immer | `id + "-l"`; `knochen = links_id(...)`; `anker = [{"spiegel": t.id}]` je Anker-Angabe; `status = t.status_links`; `status_links = ""`; `seite = "links"`; `zwilling_von` | `seite = "rechts"` |
| Punkt, nicht `mittig` | immer | wie Teil; dazu `knochen = [links_id(k)]` je Knochen (Wirbel bleiben) und `teil = teil + "-l"`, wenn gesetzt | `seite = "rechts"` |
| Punkt mit `mittig = true` | nie | – | `seite` bleibt `""` |
| Gelenk | wenn ein Knochen auf `-r` endet und keiner auf `-l` | `id + "-l"`; Seiten per `links_id`; `zwilling_von` | unverändert |

ISG, Symphyse und die Gelenke auf der Mittellinie bleiben einfach.

- [ ] **Step 1: `content/knochen.toml` anpassen**
  - Den Block `[[knochen]] id = "os-coxae-l"` löschen. Die Gelenke `isg` und `symphyse` nennen ihn weiter.
  - Hinter jede Zeile `status = …` (nur in `[[teil]]` und `[[punkt]]`) die Zeile `status_links = "ungeprüft"` einfügen.
  - Prüfen: `grep -c '^status_links = "ungeprüft"' content/knochen.toml` → `91`.

- [ ] **Step 2: Fehlschlagende Tests in `tests/test_zwillinge.py` schreiben**

  Fixture-Basis ist `inhalte_roh` und `mit_zwillingen` (siehe Step 4).

  - `test_links_id`: `links_id("femur-r") == "femur-l"`, `links_id("vertebra-l3") == "vertebra-l3"`.
  - `test_knochen_zwillinge`:
    - 72 Knochen, 72 verschiedene `zanatomy`.
    - `femur-l` hat `zanatomy == "Femur.l"`, Latein, Deutsch, Region und Merke wie `femur-r`, `seite == "links"` und `zwilling_von == "femur-r"`. `femur-r.seite == "rechts"`.
    - `vertebra-l3.seite == ""`.
    - Jeder Zwilling steht direkt hinter seinem Original.
  - `test_teil_und_punkt_zwillinge`:
    - `os-coxae-l.teile == ["os-ilium-l", "os-ischii-l", "os-pubis-l"]`.
    - `crista-iliaca-l`: `knochen == ["os-coxae-l"]`, `teil == "os-ilium-l"`, `anker == [{"spiegel": "crista-iliaca"}] * len(Original.anker)`.
    - `seitenflaechen-wirbelkoerper-th12-l4-l` behält die fünf Wirbel.
    - Der Status jedes Zwillings ist der `status_links` des Originals.
  - `test_gelenk_zwillinge`:
    - 27 Zwillinge, `hueftgelenk-l.seiten == [["os-coxae-l"], ["femur-l"]]`.
    - `isg`, `symphyse`, `art-sacrococcygea` und `zwischenwirbel-l3-l4` haben keinen Zwilling.
  - `test_mittig_ohne_zwilling`: Ein Punkt mit `mittig=True` hat keinen Zwilling, und seine `seite` ist `""`.
  - `test_erzeugte_felder_verboten`: Eine TOML mit `seite = "links"` in einem `[[punkt]]` → `lade_inhalte` wirft `ValueError` mit „seite“.
  - `test_pruefe_status_links`:
    - Fehlt einem Original-Punkt `status_links` → Meldung mit der ID und „status_links“.
    - Ein `mittig`-Punkt mit `status_links` → Meldung.
    - Ein handgeschriebener Punkt mit `{"spiegel": …}`-Anker → Meldung „Spiegel-Anker“.
  - `test_linker_punkt_erst_nach_pruefung`:
    - Original `geprüft`, `status_links = "ungeprüft"`, Anker für beide → in `baue_strukturen` erscheint der rechte Punkt ohne den linken.
    - Mit `status_links = "geprüft"` erscheint auch der linke, mit `seite == "links"` und `knochen == ["femur-l"]`.
  - `test_seite_in_strukturen`:
    - `femur-r` hat `"seite": "rechts"`, `femur-l` hat `"links"`. `vertebra-l3` hat keinen Schlüssel `seite`.
    - Mit Ankern für die Teile: `os-coxae-l.listen[0] == {"titel": "Teile", "ids": ["os-ilium-l", "os-ischii-l", "os-pubis-l"]}`.
  - `test_gelenkzeile_links`:
    - `femur-l.kern[0] == "**Gelenke:** Hüftgelenk (mit Os coxae); Kniegelenk (mit Tibia, Patella)"`.
    - `"Symphyse (mit Os coxae rechts)"` steht in `os-coxae-l.kern[0]`.

- [ ] **Step 3: Rot sehen**
  - Run: `.venv/bin/pytest tests/test_zwillinge.py -q`
  - Expected: FAIL. `pipeline.zwillinge` fehlt.

- [ ] **Step 4: Umsetzen**
  - `pipeline/zwillinge.py` nach den Regeln oben.
  - `pipeline/inhalte.py`:
    - Felder ergänzen.
    - `_eintrag` wirft `ValueError` bei `seite` oder `zwilling_von` in der TOML („wird erzeugt“).
    - `pruefe` (Docstring: erwartet Inhalte nach `mit_zwillingen`):
      - Für Original-Teile und Original-Punkte ohne `mittig` ist `status_links` Pflicht und muss in `STATUS` liegen.
      - Bei `mittig` ist `status_links` verboten.
      - `_pruefe_anker` erlaubt `{"spiegel": id}` nur bei einem Zwilling mit `id == zwilling_von`.
      - Namen und Merke-Zeilen werden nur an Originalen geprüft.
    - `baue_strukturen` schreibt `seite` für Knochen, Teile und Punkte, wenn gesetzt.
  - `tests/conftest.py`: Die Fixture `inhalte` setzt `status` und `status_links` auf „geprüft“ und gibt `mit_zwillingen(…)` zurück. `inhalte_roh` bleibt die rohe Datei.
  - `pipeline/build_inhalte.py`: `inhalte = mit_zwillingen(lade_inhalte(...))`. `bezuege.txt` und `namen.txt` nennen nur Originale.
  - `tests/test_inhalte.py`:
    - `test_vollstaendig`: 72 Knochen.
    - `test_cli_schreibt_json`: 72 Knochen.
    - `test_ungepruefte_fehlen_trotz_anker` baut mit `mit_zwillingen`. Status und `status_links` sind „ungeprüft“, Anker gibt es für alle IDs. Mit `alle=True` sind es `2 * 88` Punkte.

- [ ] **Step 5: Grün sehen**
  - Run: `.venv/bin/pytest -q`
  - Expected: alle grün. `test_status_gesetzt` bleibt grün, denn `app/data` ist noch die alte Datei.

- [ ] **Step 6: Commit** `feat: linke Zwillinge für Knochen, Teile, Punkte und Gelenke`

---

### Task 2: Modell mit beiden Beinen und gespiegelte Anker

**Files:**
- Modify: `pipeline/build_knochen.py`, `tests/test_geometrie.py`, `package.json`, `app/js/modell.js`
- Erzeugt: `app/models/knochen.glb`, `app/data/strukturen.json`

**Interfaces:**
- Consumes: `mit_zwillingen`, `Teil.zwilling_von`, `Punkt.zwilling_von` (Task 1).
- Produces:
  - `spiegle_anker(anker: dict[str, dict], zwillinge: list[Teil | Punkt], flaechen: dict[str, tuple[np.ndarray, np.ndarray]]) -> tuple[dict, list[str]]`:
    - Für jeden Zwilling, dessen Original einen Eintrag in `anker` hat: jeden Anker spiegeln (x → −x) und auf den nächsten der eigenen Knochen einrasten.
    - Eintrag: `{"anker": [...], "herkunft": ["spiegel", …], "roh_mm": [Abstand vor dem Einrasten in mm, 2 Stellen]}`.
    - Liegt ein Anker mehr als `GRENZE_SPIEGEL_MM = 0.1` daneben, gibt es eine Meldung mit der ID und den mm statt eines Eintrags.
  - `build/anker.json` hat 182 Einträge: 91 Originale und 91 Zwillinge.

- [ ] **Step 1: Fehlschlagende Tests in `tests/test_geometrie.py`**
  - `test_spiegle_anker`:
    - Rechter Tetraeder `TETRA_P - [2, 0, 0]` als `b-r`, linker als Spiegelbild (x → −x) als `b-l`.
    - Anker `q` = Mitte einer Fläche von `b-r`; Zwilling `Punkt(id="p-l", knochen=["b-l"], anker=[{"spiegel": "p"}], zwilling_von="p")`.
    - Ergebnis: Anker `≈ [-q[0], q[1], q[2]]` (1e-9), `herkunft == ["spiegel"]`, `roh_mm == [0.0]`, keine Meldung.
    - Mit einem um 1 mm verschobenen `b-l`: kein Eintrag, eine Meldung mit „p-l“.
  - `test_linke_knochen_wie_rechte`:
    - Nach einem Bau: Für jeden Knochen `x-r` in `build/knochen_bericht.json` gibt es `x-l` mit gleich vielen Dreiecken, und `zanatomy` endet auf `.l`.
    - Ohne Bericht: skip.
  - Anpassen:
    - `test_alle_knochen_glaettbar` und `test_modell_knoten` arbeiten mit `mit_zwillingen(inhalte_roh).knochen` (72).
    - `test_anker_json`:
      - Einträge aus den Inhalten nach `mit_zwillingen`.
      - `herkunft ⊆ {"zanatomy", "regel", "spiegel"}`.
      - Bei `spiegel` sind alle `roh_mm ≤ 0.1`.
    - `test_budget`: statt Gleichheit `0.9 * summe <= dreiecke <= summe`. Die Grenzen 350.000 und 8 MB bleiben.

- [ ] **Step 2: Rot sehen**
  - Run: `.venv/bin/pytest tests/test_geometrie.py -q`
  - Expected: FAIL. `spiegle_anker` fehlt, das Modell hat 41 Knoten statt 72.

- [ ] **Step 3: Umsetzen**
  - `spiegle_anker` schreiben.
  - `main` baut aus `mit_zwillingen(lade_inhalte(...))` alle Knochen.
  - Die Anker kommen so zustande: `baue_anker` für Einträge ohne `zwilling_von`, `spiegle_anker` für die Zwillinge. Jede Meldung bricht ab.
  - Die Ausgabe nennt zusätzlich den größten Spiegelabstand.
  - `package.json`: `"modell": "gltfpack -i build/knochen.glb -o app/models/knochen.glb -kn -km -si 0.94"`.

- [ ] **Step 4: Bauen**
  ```
  .venv/bin/python -I pipeline/build_knochen.py --blend daten/Startup.blend --inhalte content/knochen.toml --aus build/
  npm run modell
  .venv/bin/python -I pipeline/build_inhalte.py --anker build/anker.json --aus app/data/strukturen.json
  ```
  Expected:
  - `72 Knochen, 366777 Dreiecke` (± einige hundert).
  - `182 Einträge`, größter Spiegelabstand ≤ 0,1 mm.
  - `app/models/knochen.glb` ≤ 350.000 Dreiecke, etwa 4,2 MB.
  - `strukturen.json`: 72 Knochen, 3 von 6 Teilen, 88 von 176 Punkten.

- [ ] **Step 5: Prüfsumme eintragen**
  - `sha256sum app/models/knochen.glb` → in `app/js/modell.js` als `sha256` eintragen.
  - `url` bleibt bis zum Hochladen.

- [ ] **Step 6: Grün sehen**
  - Run: `.venv/bin/pytest -q && npm test`
  - Expected: alle grün.

- [ ] **Step 7: Commit** `feat: Modell mit beiden Beinen, linke Anker gespiegelt`

---

### Task 3: Seite in Suche und Karte, linkes Bein in der App

**Files:**
- Modify: `app/js/suche.js`, `app/js/karte.js`, `test-js/suche.test.mjs`, `test-js/karte.test.mjs`, `e2e/app.test.mjs`

**Interfaces:**
- Consumes: Feld `seite` in `strukturen.json` (Task 1), Modell mit `femur-l` usw. (Task 2).
- Produces:
  - `baueIndex`: `seite` kommt aus `struktur.seite` und erscheint nur, wenn der lateinische Name unter den sichtbaren Strukturen mehrfach vorkommt. Die ID-Regel `-r`/`-l` fällt weg.
  - `karteModell`:
    - `untertitel = [deutsch, seite].filter(Boolean).join(", ")`. Die Seite kommt nur dazu, wenn `nachId` den lateinischen Namen mehrfach enthält.
    - Listeneinträge: `deutsch` bekommt `", " + seite`, wenn derselbe lateinische Name in derselben Liste mehrfach vorkommt.

- [ ] **Step 1: Fehlschlagende Node-Tests**
  - `suche.test.mjs`:
    - „Seite aus dem Feld seite, rechts vor links“:
      - Index `[femur-r {seite: "rechts"}, femur-l {seite: "links"}, tuber-ischiadicum]`.
      - `suche(i, "femur")` → genau `[{id: "femur-r", …, seite: "rechts"}, {id: "femur-l", …, seite: "links"}]`.
      - `suche(i, "tuber isch")[0]` hat keinen Schlüssel `seite`.
    - Ein Punktpaar ohne Endung: `trochanter-major` (rechts) und `trochanter-major-l` (links) → beide mit Seite.
    - Ein rechter Punkt ohne sichtbaren Zwilling (der linke ohne Anker) → ohne Seite.
  - `karte.test.mjs`:
    - „Seite im Untertitel nur bei doppeltem Namen“:
      - `FEMUR` mit `seite: "rechts"` und `FEMUR_L = {...FEMUR, id: "femur-l", seite: "links"}` in `nachId`.
      - `karteModell(FEMUR_L, nachId).untertitel === "Oberschenkelknochen, links"`.
      - `karteModell(TROCHANTER, …).untertitel === "Großer Rollhügel"`.
    - „Listeneinträge mit Seite bei gleichem Namen“:
      - Eine Wirbelkarte listet zwei Punkte namens „Seitenflächen Wirbelkörper Th12–L4“ (rechts, links, `deutsch: ""`).
      - Die Einträge haben `deutsch` „rechts“ und „links“.

- [ ] **Step 2: Rot sehen**
  - Run: `npm test`
  - Expected: FAIL in den neuen Fällen.

- [ ] **Step 3: Umsetzen** in `suche.js` und `karte.js` (Interfaces oben).

- [ ] **Step 4: E2E ergänzen** in `e2e/app.test.mjs`
  - „Startansicht zeigt beide Beine“: Für `femur-r` und `femur-l` ist `bildschirmPosition(...).sichtbar` wahr. Der Test „zeigt Modell“ bleibt.
  - „Tipp auf das linke Femur wählt femur-l“:
    - Klick auf die Position von `femur-l` → `auswahl() === "femur-l"`.
    - `#karte .untertitel` hat den Text „Oberschenkelknochen, links“.
  - „Suche Femur zeigt rechts und links“:
    - `#suche` mit „femur“ füllen.
    - Die ersten zwei Vorschläge sind `[["Femur", "Oberschenkelknochen, rechts"], ["Femur", "Oberschenkelknochen, links"]]`.
  - Anpassen: Im Test „Karte: Latein, Deutsch, Kernzeilen, …“ erwartet `.untertitel` des Femur jetzt „Oberschenkelknochen, rechts“.

- [ ] **Step 5: Grün sehen**
  - Run: `npm test && npm run e2e`
  - Expected: alle grün.

- [ ] **Step 6: Commit** `feat: Seite in Suche und Karte, linkes Bein antippbar`

---

### Task 4: Isolieren

**Files:**
- Create: `app/js/isolieren.js`, `test-js/isolieren.test.mjs`
- Modify: `app/js/viewer.js`, `app/js/main.js`, `app/js/karte.js`, `app/js/oberflaeche.js`, `app/index.html`, `e2e/app.test.mjs`

**Interfaces:**
- `app/js/isolieren.js` (rein, ohne DOM):
  - `knochenVon(struktur) -> string[]`: Knochen → `[id]`, sonst `[...(struktur.knochen ?? [])]`, `null` → `[]`.
  - `AUS = Object.freeze({ an: false, knochen: [] })`
  - `nachAuswahl(isolierung, struktur) -> isolierung`:
    - `isolierung` ist aus, `struktur` ist `null` oder `knochenVon(struktur)` ist leer → unverändert.
    - Sonst → `{ an: true, knochen: knochenVon(struktur) }`.
- `Viewer`:
  - `isoliere(ids: string[] | null) -> boolean`:
    - `null` → alle Netze sichtbar, `steuerung.minDistance = 0.08`, Rückgabe `true`.
    - Liste → nur IDs, die es in `objekte` gibt. Gibt es keine, ändert sich nichts und die Rückgabe ist `false`.
    - Sonst ist genau diese Liste sichtbar, `minDistance = 0.03`, Rückgabe `true`.
  - `rahmenVonKnochen(ids: string[]) -> {mitte, radius} | null`: Kugel um die gemeinsame Box.
  - `strahl` und die Verdeckungsprobe der Marker berücksichtigen nur sichtbare Netze.
- `main.js` (auf `window.__atlas`):
  - `atlas.isoliere() -> boolean`: isoliert die Knochen der aktuellen Auswahl und fliegt zu `rahmenVonKnochen`.
  - `atlas.allesZeigen()`
  - `atlas.isoliert() -> string[] | null`: sichtbare Knochen-IDs, wenn isoliert, sonst `null`.
  - `atlas.waehle` wendet `nachAuswahl` an.
  - Marker zeigen bei Auswahl deren Knochen, ohne Auswahl die isolierten Knochen, sonst keine.
- `karte.js`:
  - `zeigeKarte(element, modell, { beiAuswahl, beiSchliessen, beiIsolieren, isoliert })`
  - Der Knopf `.isolieren-knopf` steht im Kartenkopf unter dem Untertitel. Text „Isolieren“, wenn `isoliert` falsch ist, sonst „Alles zeigen“.
- `oberflaeche.js`:
  - `ui.zeigeKarte(modell, rueckrufe)` reicht `beiIsolieren` und `isoliert` durch.
  - `ui.verbindeIsolieren({ allesZeigen })`
  - `ui.setzeIsoliert(an: boolean)`: zeigt oder verbirgt die Leiste und setzt den Text des Kartenknopfs.
  - Esc: Bei offener Karte → schließen. Sonst bei sichtbarer Leiste → `allesZeigen()`. Bereits verbrauchte Tasten (Vorschlagsliste, Dialog) zählen nicht.
- `index.html`:
  - In `<main id="buehne">` nach `#ansicht`:
    ```html
    <div id="isoliert" class="isoliert" role="group" aria-label="Isolierte Ansicht" hidden><span>Isoliert</span><button type="button" id="alles-zeigen">Alles zeigen</button></div>
    ```
  - CSS:
    - `.isoliert`: oben links (`top: .75rem; left: .75rem`), `z-index: 3`, Hintergrund `var(--bg)`, Rahmen und Schatten wie `.ebenen-feld`.
    - Knopf mindestens 44 px hoch.

- [ ] **Step 1: Fehlschlagende Tests**
  - `test-js/isolieren.test.mjs`:
    - `knochenVon` für Knochen, Teil, Punkt, Punkt über fünf Wirbel und `null`.
    - `nachAuswahl`:
      - aus bleibt aus.
      - `null` behält die Knochen.
      - Eine Struktur ohne Knochen behält sie.
      - Eine neue Auswahl wechselt.
  - E2E (für Isolieren die Kartenknöpfe per Rolle und Name, sonst `window.__atlas`):
    1. „Isolieren zeigt nur die Auswahl, ausgeblendete Knochen fangen keine Tipps“:
       - `femur-r` wählen, „Isolieren“ klicken.
       - `atlas.isoliert()` ist `["femur-r"]`, und alle anderen Netze sind `visible === false`.
       - `#isoliert` ist sichtbar.
       - Der erste `viewer.strahl`-Treffer an der Position von `patella-r` ist `femur-r`. Ein Klick dort wählt `femur-r`.
    2. „Isoliert: Marker hinter ausgeblendetem Knochen antippbar, Tipp ins Leere behält die Isolierung“:
       - Mit `nurKnochenOeffnen` einen Probepunkt `probe-knie` am Femur anlegen, und zwar dort, wo der Strahl durch die Position von `patella-r` das Femur trifft. Die Patella verdeckt ihn also.
       - `femur-r` wählen und isolieren. Klick auf den Marker → `probe-knie`.
       - Klick in die Ecke → Auswahl `null`. Weiter `atlas.isoliert()` gleich `["femur-r"]` und `viewer.marker.length > 0`.
    3. „Isolierung folgt der Suche“: Femur isoliert → „tibia“ suchen und wählen → `atlas.isoliert()` ist `["tibia-r"]`.
    4. „Alles zeigen, Esc, Ebenen“:
       - Isoliert: Ebenen-Schalter Knochen aus und an → weiter nur `femur-r` sichtbar.
       - „tib“ tippen und Esc → Vorschläge zu, weiter isoliert.
       - Esc → Karte zu, weiter isoliert.
       - Esc → `atlas.isoliert() === null`, alle Netze sichtbar, `#isoliert` verborgen.
       - Erneut isolieren und „Alles zeigen“ in der Leiste klicken → `null`.
    5. „Isoliert: Phalanx distalis V groß im Bild“:
       - `reducedMotion`, `phalanx-distalis-5-r` wählen und isolieren.
       - Kameraabstand zum Ziel < 0,05 m.
       - Projizierte Höhe der Box ≥ 30 % der Höhe von `#ansicht`.
    6. „Isoliert: Auswahl ohne Knochen im Modell lässt die Ansicht stehen“:
       - Probepunkt mit `knochen: ["gibt-es-nicht"]`.
       - Femur isoliert, Probepunkt wählen → `femur-r` bleibt sichtbar, `atlas.isoliert()` gleich `["femur-r"]`.
    7. „Kleines Handy: Leiste und Ebenen überlappen nicht, Knopf ohne Scrollen“:
       - Bei 320 × 568 isolieren.
       - Die Boxen von `#isoliert` und dem Knopf „Ebenen“ schneiden sich nicht.
       - Der Knopf „Alles zeigen“ der Karte liegt ganz im Fenster.

- [ ] **Step 2: Rot sehen**
  - Run: `npm test` und `node --test --test-name-pattern="Isol|Kleines Handy" e2e/app.test.mjs`
  - Expected: FAIL. Das Modul und der Knopf fehlen.

- [ ] **Step 3: Umsetzen** nach den Interfaces. In `atlas.isoliere` erst `viewer.isoliere`, dann den Kameraflug, damit der neue Mindestabstand gilt.

- [ ] **Step 4: Grün sehen**
  - Run: `npm test && npm run e2e`
  - Expected: alle grün.

- [ ] **Step 5: Commit** `feat: Auswahl isoliert ansehen`

---

### Task 5: Linke Seite prüfen und freigeben

**Files:**
- Modify: `pipeline/pruefbilder.mjs`, `content/knochen.toml`, `docs/pruefung/stufe-1.md`, `tests/test_inhalte.py`
- Erzeugt: `app/data/strukturen.json`

**Interfaces:**
- Consumes: `seite` in den Daten (Task 1), Anker mit Herkunft `spiegel` (Task 2).
- Produces: Protokollzeilen `Sichtbare linke Punkte in der App: **N**` und `Sichtbare linke Teile in der App: **N**` sowie eine Tabelle mit Zeilen `| L<n> | **Name** | …`.

- [ ] **Step 1: Fehlschlagenden Test schreiben**
  - `test_status_gesetzt` in `tests/test_inhalte.py` erweitern:
    - Die IDs der linken Punkte und Teile in `app/data/strukturen.json` sind genau die Zwillinge mit `status_links = "geprüft"` im Original.
    - Ihre Zahlen stehen in den neuen Protokollzeilen.
    - `re.findall(r"^\| L\d+ \| \*\*(.+?)\*\* \|", protokoll, re.M)` liefert 88 Namen.
  - Run: `.venv/bin/pytest tests/test_inhalte.py -q`
  - Expected: FAIL. Die Protokollzeile fehlt.

- [ ] **Step 2: Prüfblätter nur für links**
  - `pruefbilder.mjs`: Mit der Umgebungsvariable `SEITE` kommen nur Punkte, Teile und Knochen mit `s.seite === SEITE` auf die Blätter.
  - Dann:
    ```
    .venv/bin/python -I pipeline/build_inhalte.py --alle --anker build/anker.json --aus build/strukturen-alle.json
    SEITE=links node pipeline/pruefbilder.mjs build/strukturen-alle.json build/pruefbilder-links
    ```
  - Expected: `88 Punkte, 22 Blätter, 3 Teile, 32 Knochen` und keine Konsolenfehler.

- [ ] **Step 3: Blatt für Blatt prüfen**
  - Was geprüft wird:
    - 22 Punktblätter, `teile.png` und die 6 Knochenblätter.
    - Je Punkt: Die Markierung sitzt am linken Gegenstück derselben Stelle wie rechts. Die seitliche Ansicht heißt „von links“.
    - Je Knochen: Benennung, Seite und Reihenfolge der Strahlen und Zehen.
  - Was mit dem Ergebnis passiert:
    - Bestanden → `status_links = "geprüft"` in `content/knochen.toml`.
    - Nicht bestanden → bleibt „ungeprüft“, mit Grund im Protokoll.

- [ ] **Step 4: Daten neu bauen** mit dem Befehl aus Task 2, Step 4, letzte Zeile.
  - Expected: `176 von 176 Punkten`, wenn alle bestehen.

- [ ] **Step 5: Protokoll ergänzen** in `docs/pruefung/stufe-1.md`, neuer Abschnitt `## Linke Seite (Stufe 1b)`:
  - Ergebnis mit den zwei Zahlenzeilen.
  - So wurde geprüft:
    - Spiegelung und 0,1-mm-Beweis.
    - Der größte Abstand aus dem Bau.
    - Die Prüfblätter.
  - Die 32 linken Knochen.
  - Die Tabelle `| L1 | **Name** | Entscheidung | Grund |` … `| L88 |`.
  - Die Messung „Leistung“ nach drei Läufen von `node --test --test-name-pattern="Leistung" e2e/app.test.mjs` neu eintragen: Modellgröße, erstes Bild, Bilder pro Sekunde.

- [ ] **Step 6: Grün sehen**
  - Run: `.venv/bin/pytest -q && npm test`
  - Expected: alle grün.

- [ ] **Step 7: Commit** `feat: linke Knochenpunkte geprüft und freigegeben`

---

### Task 6: Texte und Bauplan

**Files:**
- Create: `test-js/texte.test.mjs`
- Modify: `app/index.html`, `README.md`, `LICENSE-DATEN.md`, `docs/superpowers/specs/2026-12-07-3d-lernatlas-design.md`

- [ ] **Step 1: Fehlschlagender Test** `test-js/texte.test.mjs`:
  - `claude:search` nennt „beiden Beinen“ und „isoliert“.
  - Das `aria-label` von `#ansicht` endet auf „und beide Beine“.
  - Keine der Dateien `app/index.html`, `README.md` und `LICENSE-DATEN.md` enthält „rechtem Bein“ oder „rechtes Bein“.
  - Run: `npm test` → FAIL.

- [ ] **Step 2: Texte schreiben**
  - `index.html`:
    - `claude:search`: beide Beine, die Zahl der geprüften Punkte aus Task 5, Antippen, Suchen, Isolieren.
    - `aria-label`: „3D-Modell der Knochen: Becken, Lendenwirbelsäule und beide Beine“.
    - Quellen-Dialog: „Auswahl von Becken, Th12 bis L5 und beiden Beinen“.
  - `README.md`:
    - Zahlen: 72 Knochen, 6 Teile, Punkte aus Task 5.
    - Isolieren.
    - Abschnitt „Modell erneuern“: `build_knochen.py` → `npm run modell` → als Asset hochladen → `url` und `sha256` in `app/js/modell.js`.
  - `LICENSE-DATEN.md`: Auswahl mit beiden Beinen.
  - Haupt-Spec:
    - §2: Das Nicht-Ziel „linkes Bein“ fällt weg.
    - §8 Ausschnitt: beide Beine.
    - §9: ein Satz mit Verweis auf `2026-12-08-isolieren-design.md`.

- [ ] **Step 3: Grün sehen**
  - Run: `npm test && .venv/bin/pytest -q`
  - Expected: alle grün.

- [ ] **Step 4: Commit** `docs: Texte und Bauplan für beide Beine und Isolieren`

---

## Nach dem Plan (nach der Schlussprüfung, kein Task)

1. Das Modell `app/models/knochen.glb` mit `upload_asset` beim Artefakt `e76484a4-ed4d-4964-b374-49102f0145ee` hochladen.
2. `MODELL.url` in `app/js/modell.js` eintragen, dann `npm test`.
3. Alle Tests laufen lassen: `.venv/bin/pytest -q`, `npm test` und `npm run e2e`.
4. Veröffentlichen:
   - Erst `list_files` aufrufen.
   - Dann `publish_files` im Modus patch: `index.html`, die geänderten `js/*.js` und `data/strukturen.json`.
   - Danach das Aussehen prüfen: hell, dunkel und Handy. Die 3D-Ansicht zeigt die Prüfung nicht.
5. Commit, dann Push auf den Branch.
6. Im Claude-Doc, Tab „Bauplan 3D-App“: Das Nicht-Ziel „linkes Bein“ streichen, den Ausschnitt in §8 anpassen und Isolieren erwähnen.
