# Stufe 4a: Ebene Nerven – Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eine Ebene „Nerven“: gelbe Röhren aus Z-Anatomy, eine Karte je Nerv mit Verlauf und versorgten Muskeln, Hervorheben des Versorgungsgebiets, Muskel ↔ Nerv verknüpft; N. gluteus inferior und Muskeläste konstruiert und gekennzeichnet.

**Architecture:** Wie die Bandebene (Stufe 5a): Inhalte in `content/nerven.toml` → `pipeline/nerven.py` → Einträge in `app/data/strukturen.json`; Geometrie aus den Bezier-Kurven von `daten/Startup.blend` → Röhren → `app/models/nerven.glb`; die App lädt die Ebene beim ersten Einschalten. Konstruiertes liegt je Nerv in einem eigenen Knoten `<id>__konstruiert`.

**Tech Stack:** Python 3 + numpy (Pipeline, pytest), gltfpack, three.js (reine ES-Module), node:test, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-12-nerven-design.md` (bindend), Grundlagen `docs/nerven/uebersicht.md`, `docs/nerven/quelle.md`.

## Global Constraints

- **Kartentexte nur aus `content/zusammenfassung.md`**: jeder Text nach `**<Titel>:** ` steht dort wörtlich (`Zusammenfassung.enthaelt`); Muskeln je Nerv allein aus Spalte I der Muskeltabellen.
- **Konstruiertes ist gekennzeichnet**: Karte mit Hinweis, Aussehen `konstruiert` (Farbe `0xf0db94`, Deckkraft 0,55), Knoten `<id>__konstruiert`.
- **Kein Nerv durch Knochen**: Mittellinie höchstens 1 mm im Knochen (Quelle: Liste im Prüfprotokoll; Konstruiertes: entfällt).
- **Farben:** Nerv `0xe3bd3f`, Rauheit 0,45; konstruiert wie oben.
- **Quiz aus = App wie heute**; im Quiz werden Nerven nicht abgefragt („Nerven werden noch nicht abgefragt.“).
- **Seite ≤ `IOS_GRENZE`** (6 302 014 Bytes); `app/models/nerven.glb` ≤ 0,5 MiB. Keine neuen Abhängigkeiten.
- **Python immer** `.venv/bin/python -I`; Commits Conventional Commits auf Deutsch mit den Trailer-Zeilen der Sitzung; keine Modellnamen in Code und Doku.
- **Texte nur per `textContent`.**

## Review Focus

1. **Nerv unter deckenden Muskeln:** Beide Ebenen an, Tipp genau auf den sichtbaren N. ischiadicus-Durchschein → Nerv gewählt; Tipp auf den Gluteus maximus fern jedes Nervs → Muskel. → Task 6.
2. **Doppelt versorgte Muskeln:** Pectineus-Karte listet N. femoralis und N. obturatorius; beide Nervenkarten listen den Pectineus. → Tasks 2 und 6.
3. **„oder“:** Quadratus femoris steht bei Plexus sacralis und N. tibialis unter „Versorgt (oder)“, nicht unter „Versorgt direkt“. → Task 2.
4. **Quiz an, Nerv antippen:** Nervenkarte mit Hinweis, kein Leck, der Vorrat zählt keine Nerven. → Task 6.
5. **Suche:** „ischiadicus“, „N. ischiadicus“, „Nervus ischiadicus“ → erster Treffer der Nerv; „gluteus medius“ → weiter zuerst der Muskel. → Task 6.

## Wellen

| Welle | Task | Wo |
|---|---|---|
| 1 | 1 Kurven lesen | hier (braucht `daten/`) |
| 1 | 2 Nerven-Inhalte | Chat |
| 2 | 3 Röhrenmodell | hier |
| 3 | 4 Konstruktion | hier |
| 4 | 5 Prüfbilder + Protokoll | hier |
| 4 | 6 App | Chat (erst nach dem Merge der Quiz-Nachbesserung `claude/quiz-fix`, die `quizsteuerung.js` und `main.js` ändert) |
| 5 | 7 Zusammenführen, veröffentlichen | hier |

---

### Task 1: Kurven aus Startup.blend lesen

**Files:** Modify `pipeline/blendfile.py`; Test `tests/test_blendfile.py`

**Interfaces:**
- Produces:
  - `@dataclass(frozen=True) Kurventeil: punkte: np.ndarray (n×3, Blender-lokal), radien: np.ndarray (n,), bezier: bool, links: np.ndarray | None (n×3, Bezier-Griff vorne), rechts: np.ndarray | None (n×3, Griff hinten)`
  - `BlendFile.kurve(objekt) -> tuple[list[Kurventeil], float] | None` (Teile, `ext2` = Bevel-Tiefe in m); `None`, wenn das Objekt keine Kurve (`CU`) ist.
  - `kurvenpunkte(teil: Kurventeil, aufloesung: int = 12) -> tuple[np.ndarray, np.ndarray]` (Punkte und Radien entlang der Kurve; Bezier kubisch ausgewertet, Radius linear zwischen Stützpunkten).
- Vorbild: Probe `docs/nerven/quelle.md` (Felder `Curve.nurb`, `Curve.ext2`, `Nurb.type/pntsu/bezt/bp/next`, `BezTriple.vec/radius`, `BPoint.vec/radius`).

- [ ] **Tests zuerst** (Fixture `blend`):
  - `test_kurve_ischiadicus`: `kurve(objekte()["Sciatic nerve.r"])` → 3 Teile, alle `bezier`, zusammen 20 Stützpunkte, `ext2 == pytest.approx(0.0005)`, Radien 1 bis 12.
  - `test_kurve_kein_netz`: `kurve(objekte()["Femur.r"])` (oder ein anderes Netz-Objekt) → `None`.
  - `test_kurvenpunkte_bezier`: einfacher Teil mit 2 Stützpunkten und Griffen auf einer Geraden → alle Punkte auf der Geraden, erster und letzter = Stützpunkte, Radien linear.
- [ ] `.venv/bin/pytest -o addopts="" -q tests/test_blendfile.py` → FAIL; umsetzen; grün.
- [ ] Commit `feat: Kurven aus der Blender-Datei lesen`.

### Task 2: Nerven-Inhalte

**Files:** Create `content/nerven.toml`, `pipeline/nerven.py`, `tests/test_nerven.py`; Modify `pipeline/build_inhalte.py`, `pipeline/muskeln.py` (nur `muskel_strukturen`: Liste „Nerv“), `app/js/karte.js` (Liste `offen` aus den Daten), `test-js/karte.test.mjs`

**Interfaces:**
- Consumes: `Zusammenfassung` (`enthaelt`), `lade_muskeln`, `Muskel.zeile`, Spalte I wie in `pipeline/muskeln.py`.
- Produces:
  - `@dataclass Nerv(id, latein, plexus: str, eltern: str = "", zanatomy: list[str] = [], karte: list[dict[str, str]] = [], mehr: list[dict[str, str]] = [], konstruiert: bool = False, hinweis: str = "", suchbegriffe: list[str] = [], seite: str = "", zwilling_von: str = "")`; `PLEXUS = ("Plexus lumbalis", "Plexus sacralis")`.
  - `lade_nerven(pfad) -> list[Nerv]` (rechts aus der Datei, links als Zwilling: ID `…-l`, Namen `.r` → `.l`, Eltern `…-l`).
  - `pruefe_nerven(nerven, zf) -> list[str]` (Meldungen).
  - `NERV_DES_SCHLUESSELS = {"femoralis": "n-femoralis", "obturatorius": "n-obturatorius", "gluteus superior": "n-gluteus-superior", "gluteus inferior": "n-gluteus-inferior", "tibialis": "n-tibialis", "fibularis communis": "n-fibularis-communis", "fibularis profundus": "n-fibularis-profundus", "fibularis superficialis": "n-fibularis-superficialis", "plantaris medialis": "n-plantaris-medialis", "plantaris lateralis": "n-plantaris-lateralis", "plexus lumbalis": "plexus-lumbalis", "plexus sacralis": "plexus-sacralis"}` (Schlüssel wie `NERVEN` in `app/js/pruefen.js`).
  - `innervation(text: str) -> tuple[list[str], list[str]]` (Nerv-IDs ohne Seite: direkt, „oder“). Erkennung wie `genannteNerven` in `app/js/pruefen.js` (N./Nervus/Nerv, Pl./Plexus, „Tibialis-Äste“ = N. tibialis, „direkte/ventrale Äste Pl. …“ = Plexus); ein Text mit „ oder “ ergibt alle genannten unter „oder“.
  - `versorgung(nerven, muskeln) -> dict[str, dict[str, list[str]]]`: je Nerv-ID `{"direkt": [...], "oder": [...]}` (Muskel-IDs derselben Seite).
  - `nerv_strukturen(nerven, zf, muskeln) -> list[dict]`: Eintrag `{id, typ: "nerv", ebene: "nerven", latein, deutsch: "", region: plexus, seite, kern, mehr, listen, hinweis, quellen, suchbegriffe, im_skript: true, gebiet, gebiet_schwach, konstruiert}`:
    - `kern` = die `karte`-Zeilen als `**<titel>:** <text>`; `mehr` ebenso aus `mehr`.
    - `listen`: `{"titel": "Versorgt direkt", "ids": direkt, "offen": true}`; je Kindnerv mit eigenem Gebiet `{"titel": "Über <Latein des Kinds>", "ids": …}`; `{"titel": "Versorgt (oder)", "ids": oder}`; `{"titel": "Äste", "ids": Kinder}`; leere Listen fehlen.
    - `gebiet` = direkt; `gebiet_schwach` = Gebiet aller Nachkommen + „oder“, ohne `gebiet`.
    - `hinweis` bei `konstruiert`: Text aus der Spec („Verlauf konstruiert nach der Beschreibung … in der Modellquelle nicht enthalten.“).
  - Muskeleinträge bekommen `{"titel": "Nerv", "ids": [Nerv-IDs derselben Seite, direkt dann oder], "offen": true}` vor den übrigen Listen.
  - `karte.js`: Liste offen, wenn `liste.offen` wahr ist (sonst wie heute zu).
  - Spec Ziel 5 („Nervennamen in der Zeile I antippbar“) wird als **offene Liste „Nerv“** direkt in der Muskelkarte umgesetzt: gleiche Wirkung (ein Tipp wählt den Nerv), nutzt die vorhandenen Kartenlisten statt Verweise mitten im Text.
- **Inhalt von `content/nerven.toml`** (rechte Seite; „S:“ Segmente, „V:“ Verlauf, „H:“ Haut, „M:“ mehr; jeder Text wörtlich aus Abschnitt 5):

| ID | Latein | Plexus | Eltern | Z-Anatomy (`.r`) | Karte |
|---|---|---|---|---|---|
| plexus-lumbalis-r | Plexus lumbalis | Plexus lumbalis | – | – | S: Th12–L4; V: liegt im M. psoas major; M: Versorgt vor allem Hüftbeuger, Kniestrecker und Adduktoren. |
| plexus-sacralis-r | Plexus sacralis | Plexus sacralis | – | Nerve to piriformis muscle; Nerve to quadratus femoris muscle | S: Skript: L5–S3, viele Lehrbücher: L4–S4; V: liegt an der hinteren Beckenwand vor dem M. piriformis; M: Der **Truncus lumbosacralis** (L4, L5) verbindet ihn mit dem Plexus lumbalis. |
| n-femoralis-r | N. femoralis | Plexus lumbalis | plexus-lumbalis | Femoral nerve; Anterior cutaneous branches of femoral nerve | S: L2–L4, manche Quellen L1–L4; V: durch die **Lacuna musculorum**; H: Haut vorne am Oberschenkel |
| n-saphenus-r | N. saphenus | Plexus lumbalis | n-femoralis | Saphenous nerve; Infrapatellar branch of saphenous nerve; Medial crural cutaneous branches of saphenous nerve | V: Zieht durch den **Adduktorenkanal** und verlässt ihn durch die Membrana vastoadductoria, nicht durch den Hiatus adductorius; H: Haut an der Innenseite von Knie und Unterschenkel; M: rein sensibel |
| n-obturatorius-r | N. obturatorius | Plexus lumbalis | plexus-lumbalis | Obturator nerve; Anterior branch of obturator nerve; Posterior branch of obturator nerve | S: L2–L4; V: durch den **Canalis obturatorius**; H: Kleines Hautfeld an der Innenseite des Oberschenkels |
| n-cutaneus-femoris-lateralis-r | N. cutaneus femoris lateralis | Plexus lumbalis | plexus-lumbalis | Lateral femoral cutaneous nerve | S: L2–L3; V: Zieht durch die Lacuna musculorum oder durch das Leistenband; H: rein sensibel, Haut an der Außenseite des Oberschenkels |
| n-gluteus-superior-r | N. gluteus superior | Plexus sacralis | plexus-sacralis | Superior gluteal nerve | S: L4–S1; V: durch das **Foramen suprapiriforme** |
| n-gluteus-inferior-r | N. gluteus inferior | Plexus sacralis | plexus-sacralis | – (konstruiert) | S: L5–S2; V: durch das **Foramen infrapiriforme** |
| n-cutaneus-femoris-posterior-r | N. cutaneus femoris posterior | Plexus sacralis | plexus-sacralis | Posterior femoral cutaneous nerve; Anterior root of posterior femoral cutaneous nerve; Posterior root of posterior femoral cutaneous nerve | V: durch das Foramen infrapiriforme; H: Haut an der Rückseite des Oberschenkels |
| n-ischiadicus-r | N. ischiadicus | Plexus sacralis | plexus-sacralis | Sciatic nerve | S: L4–S3; V: Durch das **Foramen infrapiriforme**, unter dem Gluteus maximus nach unten; M: dickster Nerv des Körpers; M: Teilt sich meist an der Spitze der Kniekehle (die Höhe variiert) |
| n-tibialis-r | N. tibialis | Plexus sacralis | n-ischiadicus | Tibial nerve; Medial sural cutaneous nerve | V: mittig durch die **Fossa poplitea**, unter dem Sehnenbogen des Soleus in die Tiefe; V: Hinter dem Malleolus medialis durch den **Tarsaltunnel** |
| n-plantaris-medialis-r | N. plantaris medialis | Plexus sacralis | n-tibialis | Medial plantar nerve; Common plantar digital branches of medial plantar nerve; Proper plantar digital branches of medial plantar nerve | V: Dort teilt er sich in **N. plantaris medialis + lateralis** → kurze Fußsohlenmuskeln |
| n-plantaris-lateralis-r | N. plantaris lateralis | Plexus sacralis | n-tibialis | Lateral plantar nerve; Common plantar digital branches of lateral plantar nerve; Proper plantar digital branches of lateral plantar nerve | wie medialis |
| n-fibularis-communis-r | N. fibularis communis | Plexus sacralis | n-ischiadicus | Common fibular nerve; Sural communicating branch of common fibular nerve | V: lateral an der Bizepssehne entlang, **windet sich um das Collum fibulae** (dort tastbar und druckgefährdet) |
| n-fibularis-superficialis-r | N. fibularis superficialis | Plexus sacralis | n-fibularis-communis | Superficial fibular nerve; Medial dorsal cutaneous nerve of foot; Intermediate dorsal cutaneous nerve of foot; Dorsal digital branches of superficial fibular nerve | H: Haut des Fußrückens |
| n-fibularis-profundus-r | N. fibularis profundus | Plexus sacralis | n-fibularis-communis | Deep fibular nerve; Muscular branches of deep fibular nerve; Dorsal digital branches of deep fibular nerve | H: Haut zwischen 1. und 2. Zehe |
| n-suralis-r | N. suralis | Plexus sacralis | n-tibialis | Sural nerve | V: aus Hautästen von N. tibialis und N. fibularis communis; V: Zieht mit der V. saphena parva hinter dem Malleolus lateralis; H: Haut am lateralen Fußrand |

  Titel: S = „Segmente“, V = „Verlauf“, H = „Haut“; M kommt nach `mehr` (Titel „Mehr“ entfällt, Zeile ohne Titel). Suchbegriffe je Nerv: Latein ohne „N.“ (z. B. „ischiadicus“), „Nervus <Rest>“. `n-gluteus-inferior-r`: `konstruiert = true`. Ein Z-Anatomy-Name ohne `.r` (z. B. „Common plantar digital branches of medial plantar nerve“) bleibt auf beiden Seiten gleich, falls es kein `.l`-Gegenstück gibt (Task 3 prüft das).

- [ ] **Tests zuerst** (`tests/test_nerven.py`, ohne `daten/` lauffähig):
  - `test_zwillinge`: 34 Einträge; links `…-l`, Eltern `…-l`.
  - `test_texte_stehen_in_der_zusammenfassung`: `pruefe_nerven(lade_nerven(…), zf) == []`.
  - `test_verstoesse`: erfundener Text, unbekannter Plexus, unbekannter Eltern-Nerv → je eine Meldung.
  - `test_versorgung_zaehlt_wie_die_uebersicht`: direkt je Nerv (rechts): femoralis 8, obturatorius 6, gluteus-superior 3, gluteus-inferior 1, tibialis 11, fibularis-communis 1, fibularis-profundus 6, fibularis-superficialis 2, plantaris-medialis 4, plantaris-lateralis 9, plexus-lumbalis 1, plexus-sacralis 4; „oder“: tibialis und plexus-sacralis je `["quadratus-femoris-r"]`.
  - `test_pectineus_zwei_nerven`: Muskeleintrag `pectineus-r` hat Liste „Nerv“ = `["n-obturatorius-r", "n-femoralis-r"]` (Reihenfolge der I-Zeile), `offen: true`.
  - `test_ischiadicus_ueber_aeste`: `n-ischiadicus-r` hat keine Liste „Versorgt direkt“, aber „Über N. tibialis“ (enthält `semitendinosus-r`) und „Über N. fibularis communis“ (enthält `biceps-femoris-caput-breve-r`); `gebiet_schwach` enthält `gastrocnemius-r` und `abductor-hallucis-r`.
  - `test_gluteus_inferior_konstruiert`: `konstruiert`, Hinweis enthält „konstruiert“, `gebiet == ["gluteus-maximus-r"]`.
  - `test_zanatomy_namen_existieren` (Fixture `blend`, übersprungen ohne `daten/`): jeder Name beider Seiten ist ein Objekt.
  - `test-js/karte.test.mjs`: Liste mit `offen: true` ist offen; ohne `offen` wie bisher zu.
- [ ] Run → FAIL; umsetzen. `build_inhalte.py --nerven content/nerven.toml` (Vorgabe dieser Pfad) prüft, hängt Nerven an und ergänzt die Muskel-Listen. **Im Chat ohne `build/anker.json` den Bau nicht laufen lassen**; die leitende Sitzung baut `strukturen.json` in Task 3 neu.
- [ ] `.venv/bin/pytest -o addopts="" -q` und `npm test` grün. Commit `feat: Nerven-Inhalte aus der Zusammenfassung`.

### Task 3: Röhrenmodell

**Files:** Create `pipeline/build_nerven.py`, `tests/test_nervenmodell.py`; Modify `package.json` (Skript `modell-nerven`: `gltfpack -i build/nerven.glb -o app/models/nerven.glb -kn -km -cc`), `app/data/strukturen.json` (Neubau mit Task 2)

**Interfaces:**
- Consumes: Task 1 (`kurve`, `kurvenpunkte`), Task 2 (`lade_nerven`), `APP_AUS_BLENDER`, `build_knochen.schreibe_glb`, `geometrie.bereinigen`.
- Produces:
  - `roehre(punkte: np.ndarray, radien: np.ndarray, ringe: int = 8) -> tuple[np.ndarray, np.ndarray]` (geschlossene Röhre mit Deckeln, Rahmen ohne Verdrehung (parallel transport)).
  - `nervengeometrie(bf, name) -> list[tuple[np.ndarray, np.ndarray]]` (Mittellinie in App-Koordinaten und Radien in m = `ext2 × radius`, je Teil).
  - `baue_nerven(bf, nerven) -> tuple[list[tuple[str, np.ndarray, np.ndarray]], dict]`: ein Knoten je Nerv-ID (alle Teile eines Eintrags ein Netz; Einträge ohne Z-Anatomy-Namen ohne Knoten); Bericht `build/nerven_bericht.json` `{nerven: {id: {teile, punkte, dreiecke, laenge_m}}, im_knochen: [{id, name, tiefe_mm, punkt}]}`.
  - `im_knochen(mittellinie, knochennetze, grenze=0.001) -> list[...]`: Abschnitte, deren Mittellinie mehr als 1 mm im Knochen liegt.

- [ ] **Tests zuerst** (Fixture `blend`):
  - `test_ein_knoten_je_nerv`: 30 Knoten (34 Einträge ohne Plexus lumbalis und N. gluteus inferior beider Seiten; Plexus sacralis hat Röhren), Namen = IDs.
  - `test_dicke`: N. ischiadicus dickster Knoten (größter Abstand Oberfläche–Mittellinie ≤ 6,5 mm), N. suralis ≤ 1 mm.
  - `test_links_ist_spiegelbild`: Min, Max, Mittel je Achse gespiegelt auf 2 mm.
  - `test_lage`: N. fibularis communis an der Höhe des Collum fibulae lateral vom N. tibialis; N. femoralis vor dem N. ischiadicus; tiefster Punkt der Nn. plantares unter dem Malleolus medialis.
  - `test_im_knochen_liste`: der Bericht hat das Feld `im_knochen` (Liste); jeder Eintrag hat `tiefe_mm > 1`.
  - `test_ausgeliefertes_modell`: `app/models/nerven.glb` ≤ 0,5 MiB, Knotennamen = die IDs aus `test_ein_knoten_je_nerv`.
- [ ] Run → FAIL; umsetzen; `.venv/bin/python -I pipeline/build_nerven.py`, `npm run modell-nerven`, `build_inhalte.py --anker build/anker.json`; Tests grün; `npm test` grün.
- [ ] Commit `feat: Nervenmodell aus den Kurven von Z-Anatomy`.

### Task 4: Konstruktion: N. gluteus inferior und Muskeläste

**Files:** Create `pipeline/nervenaeste.py`, `tests/test_nervenaeste.py`; Modify `pipeline/build_nerven.py`

**Interfaces:**
- Consumes: Task 2 (`versorgung`), Task 3 (`nervengeometrie`, `roehre`), Muskelnetze wie in `pipeline/build_muskeln.py`, Knochennetze, `knorpelform.spalt` für Strahl gegen Knochen.
- Produces:
  - `gluteus_inferior(ischiadicus_linie, piriformis, gluteus_maximus) -> np.ndarray` (Mittellinie): Start S = Punkt der Ischiadicus-Mittellinie mit dem kleinsten Abstand zum Unterrand des M. piriformis (Punkte des Piriformis unterhalb seines Schwerpunkts); E1 = nächster Punkt der Unterseite (zum Knochen gewandte Seite) des M. gluteus maximus; E2 = Punkt dieser Unterseite 4 cm lateral und 4 cm kaudal von E1 (nächster Netzpunkt); glatte Kurve S → E1 → E2 (Catmull-Rom); Radius 0,7 mm.
  - `muskelaeste(versorgung, nervenlinien, muskelnetze, knochennetze, laenge_max=0.08) -> list[tuple[str, str, np.ndarray]]` (Nerv-ID, Muskel-ID, Strecke P→Q): P = nächster Punkt der Mittellinie des genannten Nervs (bei Plexus sacralis: N. ischiadicus auf Höhe des Unterrands des Piriformis), Q = nächster Muskelpunkt zu P; nur wenn `|PQ| ≤ 0,08` und der Strahl P→Q keinen Knochen vor Q trifft. Ausgenommen: Piriformis und Quadratus femoris (Röhren aus der Quelle), Psoas major (Plexus lumbalis ohne Röhre), Adductor magnus (Teile im Netz nicht unterscheidbar). Radius 0,5 mm.
  - Knoten `<nerv-id>__konstruiert` je Nerv mit Konstruiertem (alle Äste des Nervs ein Netz); Bericht `konstruiert: {id: {aeste: [muskel-ids], verworfen: [{muskel, grund}]}}`.
- [ ] **Tests zuerst:**
  - `test_gluteus_inferior_lage` (Fixture `blend`): Start unterhalb des Piriformis-Schwerpunkts, Ende näher am Gluteus maximus als am Femur, ganze Linie außerhalb der Knochen.
  - `test_ast_kein_knochen`: Einheitstest mit Würfel als Knochen zwischen P und Muskel → kein Ast; ohne Würfel → Ast.
  - `test_ast_zu_lang`: Muskel 9 cm entfernt → kein Ast, Grund „zu lang“.
  - `test_aeste_im_modell` (Fixture `blend`): `n-gluteus-superior-r__konstruiert` hat Äste zu Gluteus medius, minimus und Tensor fasciae latae oder nennt für jeden fehlenden einen Grund; kein Ast-Knoten schneidet einen Knochen.
- [ ] Run → FAIL; umsetzen; Modell neu bauen und packen; `test_nervenmodell.py` anpassen (zusätzliche `__konstruiert`-Knoten); alle Python-Tests grün.
- [ ] Commit `feat: N. gluteus inferior und Muskeläste konstruiert`.

### Task 5: Prüfbilder und Prüfprotokoll

**Files:** Modify `pipeline/pruefbilder-ebene.mjs` (`EBENE=nerven`: je Nerv der Nerv mit seinen Muskeln (`gebiet`) blass, Knochen blass; Konstruiertes sichtbar); Create `docs/pruefung/stufe-4a.md`

- [ ] `EBENE=nerven node pipeline/pruefbilder-ebene.mjs build/pruefbilder-nerven`, dann links. Jedes Bild ansehen: Lage gegen Abschnitt 5 (Durchtrittsstellen, Collum fibulae, Tarsaltunnel), Äste gegen ihre Muskeln.
- [ ] Fehler beheben (sichtbar falsche Abschnitte aus `im_knochen` nach außen verschieben, falsche Äste verwerfen), neu bauen, erneut prüfen.
- [ ] Protokoll wie `docs/pruefung/stufe-5a.md`: Ergebnis je Nerv, Liste `im_knochen` mit Entscheidung, Liste der Äste und der verworfenen, Grenzen der Quelle (N. gluteus inferior, Muskeläste nur beim N. fibularis profundus).
- [ ] Commit `docs: Prüfprotokoll Stufe 4a` (mit allen Modelländerungen dieses Durchgangs).

### Task 6: Nervenebene in Ansicht, Oberfläche, Suche, Karte und Quiz

**Files:** Modify `app/js/modell.js`, `app/js/main.js`, `app/js/oberflaeche.js`, `app/js/viewer.js`, `app/js/isolieren.js`, `app/js/suche.js`, `app/js/quiz.js`, `app/js/quizsteuerung.js`, `app/index.html`; Tests `test-js/suche.test.mjs`, `test-js/oberflaeche.test.mjs`, `test-js/isolieren.test.mjs`, `test-js/quiz.test.mjs`, `e2e/app.test.mjs`, `e2e/quiz.test.mjs`

**Interfaces:**
- Consumes: Task 2 (Einträge `typ "nerv"`, `gebiet`, `gebiet_schwach`, Listen mit `offen`), Tasks 3–4 (`app/models/nerven.glb`, Knoten `<id>` und `<id>__konstruiert`).
- Produces:
  - `MODELLE.nerven = "models/nerven.glb"`; `EBENEN = ["knochen", "baender", "nerven", "muskeln"]`, `EBENEN_NAMEN.nerven = "Nerven"`, Schalter `#ebene-nerven`, `ebenenSymbol("nerven")` (eine Linie, die sich verzweigt); `anzeige`/`durchsicht` mit `nerven: false`/`0`; `aeussereEbene()` = muskeln, sonst nerven, sonst baender, sonst knochen.
  - `isolieren.js`: `EIGENES_NETZ` + `"nerv"`; `sichtbarVon(nerv)` = `[id, id + "__konstruiert", ...gebiet, ...gebiet_schwach]`.
  - `viewer.js`: Aussehen `nerv` (`0xe3bd3f`, Rauheit 0,45) und `konstruiert` (`0xf0db94`, Deckkraft 0,55); Knoten `…__konstruiert` bekommen `userData.id` = ID ohne Zusatz und `userData.teil = "konstruiert"` (`objekte` bleibt nach Knotennamen geschlüsselt). Auswahl eines Nervs: eigen = Nerv-Knoten + `gebiet` (voll) + `gebiet_schwach` (`uBlass` 0,5); Flug zum Rahmen aller vorhandenen Nerv-Knoten. **Durchschein:** Sind Nerven und Muskeln an, zeichnet jeder Nerv-Knoten zusätzlich eine Kopie ohne Tiefentest mit Deckkraft 0,35 über den Muskeln. **Tipp:** Trifft der Strahl einen Nerv-Knoten (auch hinter Muskeln), gewinnt der Nerv.
  - `main.js`: Tipp auf `…__konstruiert` wählt den Nerv; Einträge `typ "nerv"` brauchen die Ebene `nerven`.
  - `suche.js`: `TYPRANG = { muskel: 0, nerv: 1, band: 2, knochen: 3, knorpel: 4, teil: 5, punkt: 6 }`; `VORSATZ` + `n`, `nn`, `nervus`, `nervi`.
  - Quiz: `abfragbar` bleibt ohne `nerv`; Tipp auf einen Nerv im Quiz → Infokarte mit Zusatz „Nerven werden noch nicht abgefragt.“ (wie Knorpel); `vorrat` ignoriert `ebenenAn().nerven`.
- [ ] **Tests zuerst:**
  - Einheit Suche: „ischiadicus“, „N. ischiadicus“, „Nervus ischiadicus“ → erster Treffer `n-ischiadicus-r`; „gluteus medius“ → weiter der Muskel (Review Focus 5).
  - Einheit Oberfläche: Schalter-Reihenfolge Knochen, Bänder, Nerven, Muskeln; `ebenenSymbol("nerven")` vorhanden.
  - Einheit Isolieren: `sichtbarVon` des N. gluteus superior enthält `gluteus-medius-r` und `n-gluteus-superior-r__konstruiert`.
  - Einheit Quiz: `vorrat(strukturen, { knochen: false, baender: false, muskeln: false, nerven: true })` ist leer.
  - e2e `Nerven: einschalten, antippen, Karte, Gebiet`: Nerven an, Tipp auf den N. ischiadicus (Muskeln aus) → Kartentitel „N. ischiadicus“, Liste „Über N. tibialis“; `gluteus-maximus-r` nicht blass, wenn Muskeln an und Nerv „N. gluteus inferior“ gewählt.
  - e2e `Muskelkarte → Nerv` (Review Focus 2): Pectineus wählen → Liste „Nerv“ offen mit „N. femoralis“ und „N. obturatorius“; Tipp auf „N. obturatorius“ → Nervenkarte, Ebene Nerven an.
  - e2e `Nerv unter Muskeln` (Review Focus 1): beide Ebenen an; Tipp auf die Bildschirmposition des N. ischiadicus → Nerv; Tipp auf den Gluteus maximus fern jedes Nervs → Muskel.
  - e2e Quiz (Review Focus 4): Quiz an, Nerven an, Tipp auf N. femoralis → Infokarte mit „Nerven werden noch nicht abgefragt.“; Stand-Text zählt keine Nerven.
- [ ] `npm test`, `npm run e2e` → FAIL; umsetzen; grün.
- [ ] Commit `feat: Nervenebene in Ansicht, Suche, Karte und Quiz`.

### Task 7: Zusammenführen und veröffentlichen (hier)

**Files:** Modify `README.md`, `app/index.html` (Meta-Beschreibung nennt die Nerven), `dist/index.html`

- [ ] Branches zusammenführen, alle drei Testläufe grün; `npm run einzeldatei` → `node --test test-js/einzeldatei.test.mjs` grün (≤ `IOS_GRENZE`).
- [ ] README: Stand „Stufe 4a“, Abschnitt Nerven (Quelle, Konstruiertes, Prüfprotokoll); Lizenzzeile unverändert (Z-Anatomy).
- [ ] Veröffentlichen (`publish_files`, Basis aus `get_artifact`; Fähigkeiten bleiben `assets`, `db`, `user`); Bauplan-Dokument: Statusabsatz „Stufe 4a fertig“. Commit `docs: Stufe 4a – README`, Push.
