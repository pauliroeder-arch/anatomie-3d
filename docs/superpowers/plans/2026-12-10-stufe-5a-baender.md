# Stufe 5a: Bandebene (Bänder, Menisken, Schleimbeutel, Gelenkknorpel) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Bandebene beider Beine: die Bänder, Menisken, Membranen und Schleimbeutel aus Ebene 2 der Zusammenfassung und erzeugter hyaliner Gelenkknorpel, einschaltbar, antippbar, mit Karte aus der Zusammenfassung und in der Suche, als Einzeldatei.

**Architecture:** Wie die Muskeln: Inhalte von Hand in `content/baender.toml`, Formen aus Z-Anatomy (`… .r` und `… .l`), Einträge in `strukturen.json` und ein eigenes `baender.glb`, gzip-eingebettet und erst beim Einschalten entpackt. Neu: Die Bänder stehen in Startup.blend als grobe Grundformen (oft 4 bis 40 Punkte); sichtbar werden sie in Blender erst durch ihre Modifier (Skin, Subdivision Surface, Solidify). Die Pipeline liest diese Modifier und baut sie nach, statt eigene Werte zu erfinden.

**Tech Stack:** Python (numpy, pytest), gltfpack, Node (node:test, esbuild), three.js 0.187.0, Playwright.

**Nicht in 5a (folgt in 5b):** Verlauf und Funktion der übrigen Bänder mit Quelle (zuerst ins Dokument), Gelenkkapseln (vom Nutzer abgewählt), Bandscheiben, Bänder und Schleimbeutel außerhalb der Zusammenfassung (kleine Fußwurzelbänder, Lig. transversum acetabuli, Discus interpubicus u. a.), Retinacula am Sprunggelenk (3b, Faszien-Schalter). **Fehlen in Z-Anatomy:** Lig. meniscofemorale posterius und der vordere tibiotalare Anteil des Lig. deltoideum; die Karten sagen es.

**Spec:** `docs/superpowers/specs/2026-12-07-3d-lernatlas-design.md` (Bauplan; Abschnitte 8 Ebene 2, 9 Infokarten, 15 Oberfläche, 18 Stufe 5) und Bauplan-Doc rev 17 (Schwerpunkt Latein); für den Knorpel (Tasks 4b–4d) `docs/superpowers/specs/2026-12-11-gelenkknorpel-design.md`.

## Global Constraints

- Seite höchstens 16 MiB; nichts Eigenes wird nachgeladen (Einzeldatei). Erlaubte Ladeadressen: nur jsdelivr und Google Fonts.
- Latein zuerst; Deutsch nur mit Quelle, sonst nur Latein (Bauplan 9). Arbeit an Namen gilt zuerst den lateinischen Begriffen.
- Jede angezeigte Angabe steht wörtlich in der Zusammenfassung (nach `normal`) oder hat eine eigene Quelle. Neue Inhalte zuerst ins Dokument (Claude-Doc Tab 1), dann Export nach `content/zusammenfassung.md`.
- Aussehen (Bauplan 8, Ebene 2): „Bänder weißgrau glänzend, Knorpel bläulich-weiß, Schleimbeutel durchscheinend“.
- Ebenen außer Knochen sind beim Start aus und werden erst beim Einschalten entpackt. Reihenfolge von innen nach außen: Knochen, Bänder, Muskeln.
- Jede Ebene auf beide Beine: linke Zwillinge aus den Z-Anatomy-Objekten `.l`.
- Startup.blend nur als Daten lesen, Skripte mit `python -I`; nichts aus der Datei ausführen.
- Gelenkknorpel: Dicke höchstens 45 % des örtlichen Spalts, Obergrenze 2 mm (Patella 3 mm), Rand läuft über 2 mm aus, Innenfläche 0,2 mm im Knochen; Fovea capitis frei; Karte „vereinfacht dargestellt“; Farbe Startwert `0xc9dcef`, Rauheit 0,25, deutlich anders als faserknorpel `0xd2e0ea`. Keine Gelenkkapseln.

## Review Focus

1. Muskeln und Bänder gleichzeitig an: Das Lig. patellae ist aus dem M. rectus femoris geschnitten und liegt in ihm. Erwartet: kein Flackern, ein Tipp trifft den Muskel (außen); nur mit Bändern trifft er das Band.
2. Linke Seite: gespiegelte Bänder werden nicht „von innen“ gezeichnet. Erwartet: Flächen rechts wie links nach außen (signiertes Volumen > 0 je Knoten).
3. Durchscheinende Schleimbeutel: Erwartet: Knochenpunkte dahinter bleiben sicht- und antippbar, ein Tipp auf den Schleimbeutel selbst wählt ihn.
4. Suche mit „Lig.“, „Ligg.“, „Ligamentum“: Erwartet: der Vorsatz stört nicht, „talofibulare anterius“ findet das Band zuerst; Suchen nach Muskeln mit „M.“ bleiben gleich.
5. Band aus der Suche, solange die Ebene aus ist: Erwartet: Die Ebene geht an, der Schalter steht an, die Kamera fliegt hin (wie bei Muskeln).
6. Dünner Knorpelbelag am Fuß, Kamera weit weg: Erwartet: kein Flackern mit dem Knochen, der Knorpel zeichnet vor ihm (Tiefenversatz). Test in Task 5.
7. Regler „Durchsichtigkeit: Bänder“: Erwartet: wirkt auch auf den Knorpel. Test in Task 5.
8. Suche „Knorpel“, „Gelenkknorpel“, „Femur“: Erwartet: Knorpel werden gefunden; bei „Femur“ bleibt der Knochen der erste Treffer. Test in Task 5.
9. Linkes Bein: Erwartet: der Knorpel sitzt auf dem eigenen linken Knochen (Innenfläche im Knochen, Außenfläche in keinem Nachbarn). Test in Task 4d.

---

### Task 1: Modifier, Kanten und Hautradien aus Startup.blend lesen

**Files:** Modify `pipeline/blendfile.py`; Test `tests/test_blendfile.py`

**Interfaces:**
- Produces: `@dataclass(frozen=True) class Modifier: typ: str; name: str; werte: dict[str, float]`. `typ` ∈ `"subsurf"`, `"solidify"`, `"skin"`, `"hook"`, sonst `"typ<N>"`. `werte`: subsurf `{"stufen": renderLevels, "art": subdivType, "rand": boundary_smooth}`; solidify `{"dicke": offset, "versatz": offset_fac, "rand_fuellen": flag & 1, "modus": mode}`; sonst `{}`.
- `BlendFile.modifier(objekt) -> list[Modifier]`: in Stapelreihenfolge, nur fürs Rendern eingeschaltete (`ModifierData.mode & 2`).
- `BlendFile.kanten(objekt) -> np.ndarray` (m × 2, int) aus der Schicht `CD_MEDGE = 3` in `edata`.
- `BlendFile.hautradien(objekt) -> np.ndarray | None` (n × 2) aus `CD_MVERT_SKIN = 36` in `vdata` (`radius[0:2]`); None ohne Schicht.

- [ ] **Tests zuerst** (gegen Startup.blend, Fixture `blend`):
  - `test_modifier_eines_bandes`: „Anterior talofibular ligament.r“ → typen `["subsurf", "solidify"]`, `stufen == 2`, `art == 0`, `rand == 0`, `dicke ≈ 0.0005`, `versatz == 1.0`, `rand_fuellen == 1`, `modus == 0`.
  - `test_modifier_reihenfolge_schleimbeutel`: „Suprapatellar bursa.r“ → `["solidify", "subsurf"]`, dicke ≈ 0.002, versatz 0, stufen 1.
  - `test_modifier_nur_fuer_das_rendern_zaehlt`: „Plantar aponeurosis.r“ (Solidify nur fürs Rendern an) → `["solidify"]`.
  - `test_zona_orbicularis_ist_ein_ring_mit_haut`: typen `["skin", "subsurf"]`; `kanten` 36 × 2, jeder Punkt kommt genau zweimal vor; `hautradien` alle ≈ 0.00053.
  - `test_knochen_haben_keine_modifier`: „Tibia.r“ → `[]`; `hautradien` → None.
- [ ] Run `.venv/bin/pytest -o addopts="" -q tests/test_blendfile.py` → FAIL (AttributeError).
- [ ] Umsetzen wie `hooks()`: Felder über die SDNA (`self._strukturen`), keine festen Offsets.
- [ ] Tests grün. Commit `feat: Modifier, Kanten und Hautradien aus Startup.blend lesen`.

### Task 2: Modifier nachbauen

**Files:** Create `pipeline/modifier.py`, `tests/test_modifier.py`; Modify `pipeline/geometrie.py`, `tests/test_geometrie.py`

**Interfaces:**
- Consumes: Task 1 (`modifier`, `kanten`, `hautradien`); `zanatomy.faecher`, `zanatomy.APP_AUS_BLENDER`, `geometrie.punktnormalen`.
- Produces (`pipeline/modifier.py`):
  - `catmull_clark(punkte, polygone: list[list[int]], stufen: int) -> tuple[np.ndarray, list[list[int]]]`
  - `verdicken(punkte, polygone, dicke: float, versatz: float, rand: bool = True) -> tuple[np.ndarray, list[list[int]]]`
  - `haut(punkte, kanten: np.ndarray, radien: np.ndarray) -> tuple[np.ndarray, list[list[int]]]`
  - `modellgeometrie(bf, objektname: str) -> tuple[np.ndarray, np.ndarray]`: wie `weltgeometrie` (App-Koordinaten in Metern, Dreiecke), aber erst den Modifier-Stapel des Objekts in lokalen Koordinaten (skin, subsurf, solidify; andere Typen → `ValueError` mit Objektname). Ist das Ergebnis geschlossen, zeigen die Flächen nach außen (signiertes Volumen > 0), auch gespiegelt.
- Produces (`pipeline/geometrie.py`): `signiertes_volumen(punkte, dreiecke) -> float`; `unterhalb(punkte, dreiecke, y: float)` (Dreiecke mit allen Ecken unter y, ohne lose Punkte); `loecher_schliessen(punkte, dreiecke)` (jeder Randring als Fächer um seinen Schwerpunkt, Umlaufsinn passend); `einruecken(punkte, dreiecke, abstand: float) -> np.ndarray` (Punkte um `abstand` gegen ihre Normale).

Regeln (aus Blender, Stand der Datei):
- **Catmull-Clark:** Flächenpunkt = Mittel der Ecken. Kantenpunkt: bei genau 2 Flächen Mittel aus beiden Enden und beiden Flächenpunkten, sonst Kantenmitte. Punkt: innen `(F + 2R + (n−3)P)/n`; an genau zwei Randkanten `(a + 6P + b)/8` (a, b: die anderen Enden; Randglättung „All“, `rand == 0`); an mehr Randkanten bleibt er. Jedes n-Eck wird zu n Vierecken.
- **Solidify (einfach, `modus == 0`):** `ofs_orig = −(1 − versatz)/2 · dicke`, `ofs_neu = dicke + ofs_orig`, entlang der winkelgewichteten Punktnormalen; die neue Schale mit umgekehrtem Umlauf; bei `rand_fuellen` ein Viereck je Kante mit genau einer Fläche.
- **Skin:** je Punkt ein Quadrat (halbe Kantenlängen = Radien) quer zur Kette, zweite Achse aus der Newell-Normalen des Rings; geschlossene Ringe ergeben einen geschlossenen Schlauch, offene Ketten bekommen Deckel; Verzweigung → `ValueError("verzweigt")`.

- [ ] **Tests zuerst** (synthetisch, ohne Startup.blend):
  - `test_cc_quadrat`: Einheitsquadrat, 1 Stufe → 9 Punkte, 4 Vierecke; Ecke (0,0) → (1/8, 1/8); Kantenpunkte = Kantenmitten; Flächenpunkt (0.5, 0.5).
  - `test_cc_wuerfel`: Einheitswürfel, 1 Stufe → 26 Punkte, 24 Vierecke, Ecke (0,0,0) → (2/9, 2/9, 2/9); 2 Stufen → 98 Punkte, 96 Vierecke.
  - `test_cc_kante_mit_drei_flaechen`: läuft durch, die Kante bekommt ihre Mitte.
  - `test_verdicken`: Quadrat in z = 0 (Normale +z), dicke 0.1: versatz 1 → z ∈ {0, 0.1}; versatz 0 → {−0.05, 0.05}; versatz −1 → {−0.1, 0}; 8 Punkte, 6 Flächen, jede Kante genau zweimal; neue Schale umgekehrt.
  - `test_haut_ring_und_kette`: quadratischer Ring (Seite 2, z = 0, Radius 0.1) → 16 Punkte, 16 Vierecke, geschlossen, z-Ausdehnung [−0.1, 0.1]; offene Kette aus 3 Punkten → geschlossen; Punkt mit drei Kanten → ValueError.
  - `test_geometrie_helfer` (in `test_geometrie.py`): Würfel nach außen → `signiertes_volumen == 1`, umgedreht −1; Rohr (offener Zylinder) → `unterhalb` behält nur Dreiecke unter y; `loecher_schliessen` → keine Randkante mehr, Volumen > 0; `einruecken(…, 0.1)` am Würfel → Volumen kleiner.
- [ ] **Tests mit Startup.blend:**
  - `test_modellgeometrie_atfl`: „Anterior talofibular ligament.r“ → 50 Punkte, 96 Dreiecke, keine Randkante, Volumen > 0; „… .l“ ebenso nach außen.
  - `test_modellgeometrie_zona_orbicularis`: geschlossen, nach außen, jeder Punkt höchstens 1 mm vom Ring (`weltgeometrie` gibt hier keine Flächen: Ring aus Kanten).
  - `test_ohne_modifier_wie_weltgeometrie`: „Tibia.r“ gleich `weltgeometrie`.
  - `test_unbekannter_modifier`: Stub-Datei mit Modifier `typ5` → ValueError mit Objektname.
- [ ] Run `.venv/bin/pytest -o addopts="" -q tests/test_modifier.py tests/test_geometrie.py` → FAIL; umsetzen; grün.
- [ ] Commit `feat: Z-Anatomy-Modifier nachbauen (Skin, Subdivision, Solidify)`.

### Task 3: Band-Inhalte

**Files:** Create `content/baender.toml`, `pipeline/baender.py`, `tests/test_baender.py`; Modify `pipeline/build_inhalte.py`; Claude-Doc Tab 1 (Zusammenfassung) und danach Export nach `content/zusammenfassung.md`

**Interfaces:**
- Consumes: `muskeln.lade_muskeln`, `muskeln.muskelzeilen`, `Zusammenfassung`, `inhalte.latein_beleg`-Regeln, `zwillinge.links_id`.
- Produces: `Band(id, latein, gruppe, zanatomy: list[str], art="band", unterhalb="", beleg="", deutsch="", deutsch_quelle="", karte: list[dict[str, str]] = [], bezug: list[str] = [], suchbegriffe: list[str] = [], hinweis="", seite="", zwilling_von="")`; `GRUPPEN = ("ISG", "Hüfte", "Knie", "Sprunggelenke", "Unterschenkel", "Fuß", "Schleimbeutel")`; `ARTEN = ("band", "faserknorpel", "fett", "schleimbeutel")`; `lade_baender(pfad) -> list[Band]` (rechts, dahinter der linke Zwilling; `.r` → `.l` auch in `unterhalb`); `pruefe_baender(baender, zf) -> list[str]`; `band_strukturen(baender, zf, muskeln) -> list[dict]`.
- Eintrag in `strukturen.json`: `{id, typ: "band", ebene: "baender", latein, deutsch, region: gruppe, seite, kern, mehr, listen, hinweis, quellen, suchbegriffe, im_skript: true, aussehen: art}`.

Karte (Reihenfolge, die ersten 3 Zeilen sind die Kernzeilen): die `karte`-Zeilen `**<titel>:** <text>`; `**Ursprung von:** …` und `**Ansatz von:** …` (Muskeln derselben Seite, deren U- bzw. A-Zelle einen der Begriffe `latein`, `deutsch`, `bezug` als ganzes Wort nennt; dazu Liste „Muskeln“); `**Etage der Fußgewölbe-Verspannung:** <Etage>` (Tabelle mit Kopf „Etage | Bänder“ in Abschnitt 2, Begriff in der Spalte Bänder); zuletzt `**Gruppe:** <gruppe>`.

Prüfung: ID `…-r`, Pflichtfelder `latein`, `gruppe`, `zanatomy`; Namen enden auf `.r`; Latein steht als ganzes Wort in der Zusammenfassung, oder `beleg` steht dort wörtlich, oder Latein steht in der Namenstabelle; `gruppe` ∈ `GRUPPEN`; `art` ∈ `ARTEN`; jeder `karte`-Text steht wörtlich (`zf.enthaelt`); Deutsch nur mit Quelle oder wörtlich in der Zusammenfassung; `unterhalb` nur mit genau einem Z-Anatomy-Namen; IDs eindeutig.

**Inhalt von `content/baender.toml`** (rechte Seite; „B:“ = `beleg`, „K:“ = `karte`, „Bz:“ = `bezug`, „S:“ = `suchbegriffe`, „H:“ = `hinweis`):

| ID | Latein | Gruppe | Art | Z-Anatomy (`.r`) | Weiteres |
|---|---|---|---|---|---|
| ligg-sacroiliaca-anteriora-r | Ligg. sacroiliaca anteriora | ISG | band | Anterior sacro-iliac ligament | S: Ligg. sacroiliaca |
| ligg-sacroiliaca-interossea-r | Ligg. sacroiliaca interossea | ISG | band | Interosseous sacro-iliac ligament | B: Ligg. sacroiliaca anteriora/interossea/posteriora; S: Ligg. sacroiliaca |
| ligg-sacroiliaca-posteriora-r | Ligg. sacroiliaca posteriora | ISG | band | Posterior sacro-iliac ligament | wie oben |
| lig-iliolumbale-r | Lig. iliolumbale | ISG | band | Iliolumbar ligament | |
| lig-sacrotuberale-r | Lig. sacrotuberale | ISG | band | Sacrotuberous ligament | |
| lig-sacrospinale-r | Lig. sacrospinale | ISG | band | Sacrospinous ligament | |
| lig-iliofemorale-r | Lig. iliofemorale | Hüfte | band | Descending part of iliofemoral ligament; Transverse part of iliofemoral ligament | K: Im Skript = „stärkstes Band des Körpers“ |
| lig-pubofemorale-r | Lig. pubofemorale | Hüfte | band | Pubofemoral ligament | |
| lig-ischiofemorale-r | Lig. ischiofemorale | Hüfte | band | Ischiofemoral ligament | |
| zona-orbicularis-r | Zona orbicularis | Hüfte | band | Zona orbicularis | |
| lig-capitis-femoris-r | Lig. capitis femoris | Hüfte | band | Ligament of head of femur | K: A. obturatoria = „ein kleiner Ast im Lig. capitis femoris hilft bei der Versorgung des Femurkopfs“ |
| labrum-acetabuli-r | Labrum acetabuli | Hüfte | faserknorpel | Acetabular labrum | K: Im Skript = „Labrum acetabuli = knorpeliger Pfannenrand“ |
| lig-patellae-r | Lig. patellae | Knie | band | Rectus femoris muscle, `unterhalb = "Patella.r"` | H: „Z-Anatomy führt das Lig. patellae als unteres Ende des M. rectus femoris. Hier ist es dort herausgeschnitten, unterhalb der Patellaspitze.“ |
| retinaculum-patellae-mediale-r | Retinaculum patellae mediale | Knie | band | Medial patellar retinaculum | B: Retinacula patellae; S: Retinacula patellae |
| retinaculum-patellae-laterale-r | Retinaculum patellae laterale | Knie | band | Lateral patellar retinaculum | wie oben |
| lig-collaterale-tibiale-r | Lig. collaterale tibiale | Knie | band | Superficial part of tibial collateral ligament; Deep part of tibial collateral ligament | |
| lig-collaterale-fibulare-r | Lig. collaterale fibulare | Knie | band | Fibular collateral ligament | B: Lig. collaterale tibiale + fibulare |
| lig-cruciatum-anterius-r | Lig. cruciatum anterius | Knie | band | Anterior cruciate ligament | |
| lig-cruciatum-posterius-r | Lig. cruciatum posterius | Knie | band | Posterior cruciate ligament | B: Lig. cruciatum anterius + posterius |
| lig-transversum-genus-r | Lig. transversum genus | Knie | band | Transverse ligament of knee | |
| lig-popliteum-obliquum-r | Lig. popliteum obliquum | Knie | band | Oblique popliteal ligament | |
| lig-popliteum-arcuatum-r | Lig. popliteum arcuatum | Knie | band | Arcuate popliteal ligament | B: Lig. popliteum obliquum + arcuatum |
| meniscus-medialis-r | Meniscus medialis | Knie | faserknorpel | Medial meniscus | K: Gewebe = „Faserknorpel (Menisken, Symphyse)“ |
| meniscus-lateralis-r | Meniscus lateralis | Knie | faserknorpel | Lateral meniscus | B: Meniscus medialis + lateralis; K wie oben; H: „Das Lig. meniscofemorale posterius fehlt im 3D-Modell.“ |
| corpus-adiposum-infrapatellare-r | Corpus adiposum infrapatellare | Knie | fett | Infrapatellar fat pad | deutsch „Hoffa-Fettkörper“ (Quelle `zusammenfassung`); Latein über die Namenstabelle (neue Zeile) |
| membrana-interossea-cruris-r | Membrana interossea cruris | Unterschenkel | band | Interosseous membrane of leg | Bz: Membrana interossea; K: Im Skript = „Verbindungen: Art. tibiofibularis (Amphiarthrose), Membrana interossea cruris, Syndesmosis tibiofibularis“ |
| syndesmosis-tibiofibularis-r | Syndesmosis tibiofibularis | Unterschenkel | band | Anterior tibiofibular ligament; Posterior tibiofibular ligament; Transverse tibiofibular ligament | K: Verbindet = „distale Enden von Tibia und Fibula“; K: Im Skript wie oben; H: „Im 3D-Modell: die Bänder vorne und hinten zwischen den distalen Enden von Tibia und Fibula.“ |
| lig-talofibulare-anterius-r | Lig. talofibulare anterius | Sprunggelenke | band | Anterior talofibular ligament | |
| lig-talofibulare-posterius-r | Lig. talofibulare posterius | Sprunggelenke | band | Posterior talofibular ligament | B: Lig. talofibulare anterius + posterius |
| lig-calcaneofibulare-r | Lig. calcaneofibulare | Sprunggelenke | band | Calcaneofibular ligament | |
| lig-deltoideum-r | Lig. deltoideum | Sprunggelenke | band | Tibionavicular ligament; Tibiocalcaneal ligament; Posterior tibiotalar ligament | K: Im Skript = „Lig. deltoideum (4 Anteile)“; H: „Das 3D-Modell zeigt drei der vier Anteile; der vordere Anteil zwischen Tibia und Talus fehlt.“ |
| lig-calcaneonaviculare-plantare-r | Lig. calcaneonaviculare plantare | Sprunggelenke | band | Plantar calcaneonavicular ligament | deutsch „Pfannenband“ (`zusammenfassung`); K: Verlauf = „vom Sustentaculum tali zum Os naviculare“; K: Plattfuß = „diffuse Sohlenschmerzen am gedehnten Pfannenband“ |
| lig-talocalcaneum-interosseum-r | Lig. talocalcaneum interosseum | Sprunggelenke | band | Talocalcaneal interosseous ligament | |
| lig-bifurcatum-r | Lig. bifurcatum | Sprunggelenke | band | Calcaneonavicular ligament; Calcaneocuboid ligament | |
| lig-plantare-longum-r | Lig. plantare longum | Fuß | band | Long plantar ligament | K: Verlauf = „Calcaneus → Os cuboideum + Basen der Ossa metatarsi II–V“ |
| aponeurosis-plantaris-r | Aponeurosis plantaris | Fuß | band | Plantar aponeurosis | deutsch „Plantaraponeurose“ (`zusammenfassung`); Latein über die Namenstabelle (neue Zeile); K: Verlauf = „zieht V-förmig vom Tuber calcanei zu den Metatarsalköpfchen“; K: Funktion = „Sie hat den längsten Hebelarm und stützt das Längsgewölbe vor allem im Stand“; K: Funktion = „Ihre Querfasern (Fasciculi transversi) stützen das Quergewölbe“; K: Im Skript = „Sie ist mit der Haut verwachsen, deshalb verschiebt sich die Sohlenhaut nicht (sicherer Stand)“ |
| lig-metatarsale-transversum-profundum-r | Lig. metatarsale transversum profundum | Fuß | band | Deep transverse metatarsal ligament | K: Quergewölbe = „Vorfußbogen (passiv): Lig. metatarsale transversum profundum + Plantaraponeurose“ |
| ligg-collateralia-r | Ligg. collateralia | Fuß | band | Collateral metatarsophalangeal ligaments; Collateral interphalangeal ligaments of foot | H: „Im 3D-Modell: die Seitenbänder der Zehengrund- und Zehengelenke.“ |
| ligg-plantaria-r | Ligg. plantaria | Fuß | band | Plantar metatarsophalangeal ligaments; Plantar interphalangeal ligaments | H: „Im 3D-Modell: die plantaren Bänder der Zehengrund- und Zehengelenke.“ |
| bursa-iliopectinea-r | Bursa iliopectinea | Schleimbeutel | schleimbeutel | (Iliopectineal bursa) | |
| recessus-suprapatellaris-r | Recessus suprapatellaris | Schleimbeutel | schleimbeutel | Suprapatellar bursa | |
| bursa-m-semimembranosi-r | Bursa m. semimembranosi | Schleimbeutel | schleimbeutel | Semimembranosus bursa | |

- [ ] **Ins Dokument:** In Tab 1 zwei Zeilen in die Tabelle „Deutsche Namen“ (Abschnitt 2, „Namen und Gelenkpartner“): `Corpus adiposum infrapatellare | Hoffa-Fettkörper | <Quelle>` und `Aponeurosis plantaris | Plantaraponeurose | <Quelle>`, Quelle je ein DocCheck-Flexikon-Artikel, vorher gelesen; die Links auch in Abschnitt 6. Danach Tab 1 exportieren, nach `content/zusammenfassung.md` legen, Kopfzeile wie bei den früheren Exporten.
- [ ] **Tests zuerst** (`tests/test_baender.py`):
  - `test_zwillinge`: 84 Einträge; jeder linke hat `…-l`, `.l`-Namen und `unterhalb == "Patella.l"` beim Lig. patellae.
  - `test_alle_angaben_stehen_in_der_zusammenfassung`: `pruefe_baender(lade_baender(…), zf) == []`; jede Gruppe aus `GRUPPEN` steht als „<Gruppe>:“ in Abschnitt 1.
  - `test_verstoesse_werden_gemeldet`: erfundenes Latein, `karte`-Text nicht im Skript, unbekannte Gruppe, unbekannte Art, `unterhalb` mit zwei Namen → je eine Meldung.
  - `test_karte_lig_sacrotuberale`: Kernzeile `**Ursprung von:** M. gluteus maximus, M. biceps femoris, Caput longum`; Liste „Muskeln“ = `["gluteus-maximus-r", "biceps-femoris-caput-longum-r"]`; letzte Zeile `**Gruppe:** ISG`.
  - `test_karte_pfannenband`: deutsch „Pfannenband“; Zeilen `**Verlauf:** vom Sustentaculum tali zum Os naviculare` und `**Etage der Fußgewölbe-Verspannung:** 3. OG`.
  - `test_karte_lig_patellae_links`: `**Ansatz von:** M. rectus femoris, M. vastus medialis, M. vastus lateralis, M. vastus intermedius`, Liste mit den `…-l`-IDs; Hinweis nennt den M. rectus femoris.
  - `test_karte_aponeurose`: Etage „EG“, Ursprung von M. abductor hallucis, M. flexor digitorum brevis, M. abductor digiti minimi.
  - `test_zanatomy_namen_existieren` (Fixture `blend`): jeder Name und jedes `unterhalb` beider Seiten ist ein Objekt in Startup.blend.
- [ ] Run `.venv/bin/pytest -o addopts="" -q tests/test_baender.py` → FAIL; umsetzen.
- [ ] `build_inhalte.py --baender content/baender.toml` (Vorgabe dieser Pfad): prüft, hängt die Bänder an und zählt sie in der Ausgabe; `namen.txt` listet je Band „Latein ← Beleg“. Lauf schreibt `app/data/strukturen.json`.
- [ ] Alle Python-Tests grün. Commit `feat: Band-Inhalte aus der Zusammenfassung`.

### Task 4: Bandmodell

**Files:** Create `pipeline/build_baender.py`, `tests/test_baendermodell.py`; Modify `package.json` (Skript `modell-baender`: `gltfpack -i build/baender.glb -o app/models/baender.glb -kn -km -si 0.5`)

**Interfaces:**
- Consumes: Task 2 (`modellgeometrie`, `unterhalb`, `loecher_schliessen`, `einruecken`, `signiertes_volumen`), Task 3 (`lade_baender`), `build_knochen.schreibe_glb`, `geometrie.bereinigen`.
- Produces: `baue_baender(bf, baender) -> tuple[list[tuple[str, np.ndarray, np.ndarray]], dict]` (ein Knoten je ID, Teile eines Eintrags ein Netz); `build/baender.glb`, `build/baender_bericht.json` (`{summe_dreiecke, baender: {id: {zanatomy, punkte, dreiecke}}}`); `app/models/baender.glb`.
- `unterhalb`: Netz des Objekts (`modellgeometrie`), nur der Teil unter dem tiefsten Punkt des `unterhalb`-Objekts, Löcher geschlossen, um 0,5 mm eingerückt (liegt so im M. rectus femoris, nicht auf ihm).

- [ ] **Tests zuerst:**
  - `test_teile_eines_eintrags_werden_ein_knoten`: Lig. deltoideum = Summe seiner drei Teile.
  - `test_jeder_linke_bandknoten_ist_das_spiegelbild`: Min, Max und Mittel je Achse gespiegelt auf 1 mm; rechts bei −x.
  - `test_flaechen_nach_aussen`: `signiertes_volumen > 0` für jeden Knoten beider Seiten.
  - `test_lig_patellae`: höchster Punkt höchstens 1 mm über der Patellaspitze, tiefster auf 2 mm beim tiefsten Punkt des M. rectus femoris; keine Randkante.
  - `test_lage`: Lig. collaterale fibulare lateral (kleineres x) vom Lig. collaterale tibiale; Meniscus medialis medial vom Meniscus lateralis; Lig. talofibulare anterius vor (größeres z) dem posterius; Recessus suprapatellaris über der Patellaspitze; Aponeurosis plantaris liegt am tiefsten.
  - `test_ausgeliefertes_modell`: `app/models/baender.glb` hat genau die 84 IDs als Knotennamen und höchstens 1,5 MiB.
- [ ] Run → FAIL; umsetzen; `.venv/bin/python -I pipeline/build_baender.py` und `npm run modell-baender`; Tests grün.
- [ ] Commit `feat: Bandmodell aus Z-Anatomy, Modifier nachgebaut`.

### Task 4b: Knorpel-Inhalte

**Files:** Create `content/knorpel.toml`, `pipeline/knorpel.py`, `tests/test_knorpel.py`; Modify `pipeline/build_inhalte.py`; Claude-Doc Tab 1 (Namenstabelle) und danach Export nach `content/zusammenfassung.md`

**Interfaces:**
- Consumes: `inhalte.lade_inhalte` (`Gelenk`, `Knochen`, `Punkt`), `zwillinge.links_id`, `Zusammenfassung.enthaelt`, Task 3 (`lade_baender`: IDs für `nachbarn`).
- Produces: `Knorpelpaar(id, knochen: tuple[str, str], gelenke: list[str], fangweite_mm: float, obergrenze_mm: float, bewegung: dict = {}, frei: list[str] = [], nahe: str = "", nachbarn: list[str] = [], karte: list[dict[str, str]] = [], seite="", zwilling_von="")`; `lade_knorpel(pfad, gelenke: list[Gelenk]) -> list[Knorpelpaar]` (rechts, dahinter der linke Zwilling); `pruefe_knorpel(paare, zf, knochen_ids, punkt_ids, band_ids) -> list[str]`; `knorpel_strukturen(paare, inhalte, zf) -> list[dict]`.
- Eintrag in `strukturen.json`: `{id, typ: "knorpel", ebene: "baender", latein, deutsch: "Gelenkknorpel", region: <deutsch des ersten Gelenks>, seite, gelenke: [Gelenk-IDs], kern, mehr, listen: [{titel: "Knochen", ids: [A, B]}], hinweis, quellen, suchbegriffe: ["Knorpel", "Gelenkknorpel", "Cartilago articularis"], im_skript: true, aussehen: "knorpel"}`.

**Entscheidung (Abweichung von der Spec „eine Struktur je Gelenk“):** eine Struktur **je Gelenkflächenpaar**. Grund: Talus–Calcaneus gehört zu USG hinten und vorne, Talus–Os naviculare zu USG vorne und zur Chopart-Linie; ein Netz kann nur eine ID haben. Die Karte nennt dafür alle Gelenke des Paars, und `gelenke` trägt die IDs für die spätere Gelenkansicht.

Paare: aus jedem Gelenk außer `ohne` das Kreuzprodukt `seiten[0] × seiten[1]` in der Reihenfolge der Gelenke; ein Paar aus mehreren Gelenken entsteht einmal und nennt alle. Ergebnis **29 Paare je Seite**. ID `knorpel-<A ohne „-r“>-<B ohne „-r“>-r`, z. B. `knorpel-os-coxae-femur-r`; links über `links_id` (Knochen, `nachbarn`), Punkt-IDs in `frei`, `nahe`, `achse` + „-l“.

`content/knorpel.toml` (Werte so übernehmen):

```toml
latein = "Cartilago articularis"
ohne = ["syndesmosis-tibiofibularis", "isg", "symphyse", "art-sacrococcygea", "zwischenwirbel-*"]
hinweis = "Vereinfacht dargestellt: Z-Anatomy hat keinen Gelenkknorpel. Fläche und Dicke sind aus dem Gelenkspalt des Modells erzeugt."
[vorgabe]
fangweite_mm = 3.0
obergrenze_mm = 2.0

[[paar]]
knochen = ["os-coxae-r", "femur-r"]
fangweite_mm = 4.5
bewegung = { art = "kugel" }
frei = ["fovea-capitis"]
nachbarn = ["labrum-acetabuli-r"]
karte = [{ titel = "Gelenkfläche", text = "Caput femoris bis auf Fovea capitis" }, { titel = "Gelenkfläche", text = "Facies lunata (knorpelig)" }]

[[paar]]
knochen = ["femur-r", "tibia-r"]
fangweite_mm = 6.0
bewegung = { art = "beugen", achse = ["epicondylus-medialis", "epicondylus-lateralis"], winkel = [0, 120, 10] }
nachbarn = ["meniscus-medialis-r", "meniscus-lateralis-r"]

[[paar]]
knochen = ["femur-r", "patella-r"]
fangweite_mm = 6.0
obergrenze_mm = 3.0
bewegung = { art = "gleiten", weg_mm = 60, schritt_mm = 5, nach = [0.0, 0.0, -1.0] }
karte = [{ titel = "Gelenkfläche", text = "Facies articularis patellae" }]

[[paar]]
knochen = ["tibia-r", "fibula-r"]
nahe = "caput-fibulae"

[[paar]]
knochen = ["tibia-r", "talus-r"]
fangweite_mm = 4.0
bewegung = { art = "beugen", achse = ["malleolus-medialis", "malleolus-lateralis"], winkel = [-25, 25, 5] }
karte = [{ titel = "Gelenkfläche", text = "Trochlea tali" }]

[[paar]]
knochen = ["fibula-r", "talus-r"]
fangweite_mm = 4.0
bewegung = { art = "beugen", achse = ["malleolus-medialis", "malleolus-lateralis"], winkel = [-25, 25, 5] }
```

Karte: `latein` = `Cartilago articularis (<Latein A> – <Latein B>)`. Zeilen in dieser Reihenfolge, die ersten 3 sind Kern, der Rest `mehr`: `**Gewebe:** hyaliner Gelenkknorpel`; `**Gelenk:** <Latein> (<Deutsch>)` je Gelenk, mit „; “ verbunden (ohne Latein nur Deutsch); dann die `karte`-Zeilen `**<titel>:** <text>`. Quellen: die der Gelenke und die des lateinischen Namens.

Prüfung: `latein` steht in der Namenstabelle; jeder `karte`-Text `zf.enthaelt`; „hyaliner Gelenkknorpel“ `zf.enthaelt`; jedes `[[paar]]` trifft ein erzeugtes Paar; Knochen, Punkt-IDs (`frei`, `nahe`, `achse`) und `nachbarn` (Band-IDs) existieren; `bewegung.art` ∈ `kugel`, `beugen`, `gleiten`.

- [ ] **Latein zuerst ins Dokument:** DocCheck „Gelenkknorpel“ lesen (sonst de.wikipedia „Gelenkknorpel“); nennt die Seite „Cartilago articularis“, in Tab 1 eine Zeile der Namenstabelle `| Cartilago articularis | Gelenkknorpel | [DocCheck: Gelenkknorpel](…) |` und die Quelle `doccheck-gelenkknorpel`; exportieren, Kopfzeile wie bisher. Nennt keine Quelle den Namen: anhalten und den Nutzer fragen.
- [ ] **Tests zuerst** (`tests/test_knorpel.py`):
  - `test_paare_aus_den_gelenken`: 29 rechte Paare; das erste `knorpel-os-coxae-femur-r`; Talus–Calcaneus `gelenke == ["usg-hinten", "usg-vorne"]`; Talus–Os naviculare `["usg-vorne", "chopart-talonavicularis"]`; Tibia–Fibula nur `["art-tibiofibularis"]`; kein Paar mit Os sacrum oder Wirbel.
  - `test_linke_zwillinge`: 58 Paare; `knorpel-femur-tibia-l` hat Knochen `("femur-l", "tibia-l")`, `nachbarn` mit „-l“, `bewegung.achse == ["epicondylus-medialis-l", "epicondylus-lateralis-l"]`, `zwilling_von == "knorpel-femur-tibia-r"`.
  - `test_vorgaben`: `knorpel-calcaneus-os-cuboideum-r` → fangweite 3,0, obergrenze 2,0, keine Bewegung; Patella-Paar obergrenze 3,0.
  - `test_pruefung`: echte Datei → `[]`; erfundener Kartentext, unbekannter Knochen, unbekannte Punkt-ID, unbekannte Band-ID, `art = "drehen"` → je eine Meldung mit der Paar-ID.
  - `test_karte_hueftknorpel`: `latein == "Cartilago articularis (Os coxae – Femur)"`, `kern == ["**Gewebe:** hyaliner Gelenkknorpel", "**Gelenk:** Art. coxae (Hüftgelenk)", "**Gelenkfläche:** Caput femoris bis auf Fovea capitis"]`, `mehr == ["**Gelenkfläche:** Facies lunata (knorpelig)"]`, Liste Knochen `["os-coxae-r", "femur-r"]`, `hinweis` beginnt mit „Vereinfacht dargestellt“, `aussehen == "knorpel"`.
  - `test_karte_mehrere_gelenke`: Talus–Os naviculare → Gelenkzeile nennt „Art. talocalcaneonavicularis (Unteres Sprunggelenk, vorderer Teil); Art. talonavicularis (Chopart-Gelenklinie)“.
  - `test_karte_ohne_latein`: Os metatarsi I – Phalanx proximalis I → `**Gelenk:** Großzehengrundgelenk`.
- [ ] Run `.venv/bin/pytest -o addopts="" -q tests/test_knorpel.py` → FAIL; umsetzen.
- [ ] `build_inhalte.py --knorpel content/knorpel.toml` (Vorgabe dieser Pfad): prüft, hängt die 58 Einträge an, zählt sie; `namen.txt` listet „Cartilago articularis ← Namenstabelle“. Lauf schreibt `app/data/strukturen.json`.
- [ ] Alle Python-Tests grün. Commit `feat: Knorpel-Inhalte je Gelenkflächenpaar`.

### Task 4c: Knorpelform

**Files:** Create `pipeline/knorpelform.py`, `tests/test_knorpelform.py`

**Interfaces:**
- Consumes: `geometrie.strahltreffer`, `geometrie.punktnormalen`, `geometrie.kanten`, `geometrie.signiertes_volumen`.
- Produces (alle Längen in Metern; `Netz = tuple[np.ndarray, np.ndarray]` = Punkte n×3, Dreiecke m×3, in `knorpelform.py` definiert):
  - `spalt(punkte, normalen, nachbarn: list[tuple[np.ndarray, np.ndarray]], weite: float) -> np.ndarray`: je Punkt Abstand entlang der Normalen bis zum ersten Treffer in einem Nachbarnetz; `inf` ohne Treffer bis `weite`. Dreiecke der Nachbarn vorher auf die Box der Punkte + 1 cm beschränken.
  - `kontaktzone(punkte, normalen, partner, fangweite) -> np.ndarray[bool]` = `spalt(…, [partner], fangweite) <= fangweite`.
  - `nachruecken(bewegt, fest, richtung, ziel: float) -> np.ndarray` (Verschiebungsvektor): `bewegt` entlang `richtung` so weit, dass der kleinste Punktabstand zu `fest` gleich `ziel` ist (Bisektion auf 0,01 mm, Suche ±3 cm).
  - `drehung(achse_punkt, achse_richtung, winkel_grad) -> np.ndarray` (4 × 4), `anwenden(matrix, punkte)`.
  - `kugel_anpassen(punkte) -> tuple[np.ndarray, float]` (kleinste Quadrate).
  - `durchspielen(a: Netz, b: Netz, bewegungen: list[np.ndarray], fangweite: float, ruhespalt: float, nachruecken_richtung: Callable[[np.ndarray], np.ndarray] | None) -> tuple[np.ndarray, np.ndarray]` (Masken von a und b; die Richtung wird aus den bewegten Punkten von b berechnet): je Bewegung `b` umsetzen, bei gegebener Richtung nachrücken, Kontaktzonen beider Seiten vereinigen (die von `b` in Ruhelage zurückgerechnet).
  - `zuordnen(zonen: list[tuple[np.ndarray, np.ndarray]]) -> list[np.ndarray]`: je Punkt höchstens eine Zone (`(maske, spalt)`), die mit dem kleinsten Spalt.
  - `glatte_flaeche(punkte, dreiecke, maske, kante=0.0012, schritte=6) -> tuple[np.ndarray, np.ndarray, np.ndarray]`: Teilnetz aus Maske + 2 Ringen herauslösen; Dreiecke viergeteilt, bis die mittlere Kante ≤ `kante`; Zugehörigkeit 1/0 linear übertragen, `schritte` Jacobi-Schritte geglättet; an der 0,5-Linie geschnitten (Dreiecke mit Punkten beider Seiten werden an den Kanten geteilt). Rückgabe: Punkte, Dreiecke, Randabstand je Punkt (Kantengraph-Abstand zum Schnittrand).
  - `schale(punkte, dreiecke, dicke: np.ndarray, auslauf=0.002, innen=0.0002) -> tuple[np.ndarray, np.ndarray]`: Dicke × glatter Anstieg `smoothstep(randabstand / auslauf)`; außen `p + n·dicke`, innen `p − n·innen` mit umgekehrtem Umlauf, am Rand mit einem Streifen verbunden; geschlossen, nach außen.
  - `dicke(spalt, obergrenze) -> np.ndarray` = `min(obergrenze, 0,45 · spalt)` (bei `inf` die Obergrenze).

- [ ] **Tests zuerst** (synthetisch, `trimesh.creation.icosphere`):
  - `test_spalt_und_kontaktzone`: zwei Kugeln r = 10 mm, 3 mm Abstand auf x: Spalt am nächsten Punkt 3,0 ± 0,1 mm; Zone bei Fangweite 4 mm nur auf der zugewandten Hälfte und nicht leer; abgewandte Seite `inf`.
  - `test_nachruecken`: Kugel 10 mm entfernt, Ziel 2 mm, Richtung zur anderen → Abstand danach 2,00 ± 0,02 mm.
  - `test_drehung`: 90° um z durch (1, 0, 0) bildet (2, 0, 0) auf (1, 1, 0) ab.
  - `test_kugel_anpassen`: Punkte einer Kugel (Mitte (1, 2, 3), r = 0,024) mit Rauschen 0,05 mm → Mitte und Radius auf 0,1 mm.
  - `test_durchspielen_vergroessert`: Kugel A und kleine Platte B davor, B dreht ±60° um A's Mitte → Zone von A mindestens doppelt so groß wie in Ruhe und enthält die Ruhezone.
  - `test_zuordnen`: zwei Zonen überlappen → kein Punkt in beiden, Überlapp geht an den kleineren Spalt.
  - `test_glatte_flaeche`: Kugel-Netz, Maske z > 0,3 r: Rand ist eine geschlossene Schleife, jeder Randpunkt mit |z − 0,3 r| < 0,05 r, keine Kante länger als 1,5 · `kante`.
  - `test_schale`: Kappe aus `test_glatte_flaeche`, Dicke 1 mm: jede Kante in genau 2 Dreiecken, `signiertes_volumen > 0`, Mitte außen bei r + 1 mm (± 0,05), Rand außen bei r (± 0,05), innen bei r − 0,2 mm.
  - `test_dicke`: Spalt 1 mm → 0,45 mm; Spalt 10 mm, Obergrenze 2 mm → 2 mm; `inf` → Obergrenze.
- [ ] Run `.venv/bin/pytest -o addopts="" -q tests/test_knorpelform.py` → FAIL; umsetzen; grün.
- [ ] Commit `feat: Knorpelform (Kontaktzone, Bewegung, glatter Rand, Schale)`.

### Task 4d: Knorpelmodell

**Files:** Create `pipeline/build_knorpel.py`, `tests/test_knorpelmodell.py`; Modify `package.json` (Skript `modell-knorpel`: `gltfpack -i build/knorpel.glb -o app/models/knorpel.glb -kn -km`, **ohne** `-si`)

**Interfaces:**
- Consumes: Task 4b (`lade_knorpel`), Task 4c (alle Funktionen), `build/knochen.glb` und `build/anker.json` (aus `build_knochen.py`), `build/baender.glb` (Task 4: Menisken, Labrum), `build_knochen.schreibe_glb`.
- Produces: `baue_knorpel(knochen: dict[str, Netz], anker: dict, baender: dict[str, Netz], paare) -> tuple[list[tuple[str, np.ndarray, np.ndarray]], dict]`; `build/knorpel.glb`, `build/knorpel_bericht.json` (`{summe_dreiecke, paare: {id: {punkte, dreiecke, flaeche_mm2: [A, B], dicke_mm: {min, median, max}}}}`); `app/models/knorpel.glb`.

**Entscheidungen:** (1) Eigene Datei statt in `baender.glb`: `-si 0.5` würde die dünnen Schalen am Fuß zusammenfallen lassen. (2) **Beide Seiten auf ihren eigenen Knochen gebaut**, nicht gespiegelt: Die linken Knochen sind die Z-Anatomy-Objekte `.l`, schon 0,1 mm Versatz zeigte sich bei dünnem Belag. Dafür wird links gespiegelt gerechnet: linke Knochen und Anker an x = 0 spiegeln, wie rechts bauen, Ergebnis zurückspiegeln (Umlauf drehen).

Ablauf je Paar (A, B): Ruhe-Spalt und Kontaktzonen mit `fangweite`; `nahe`: nur Zusammenhangskomponenten mit einem Punkt ≤ 20 mm vom Anker; Bewegung: `kugel` = B dreht um die an Bs Kontaktzone angepasste Kugel (um x −10…120°, um z −20…45° je 10° als Gitter, um y ±40° je 10°), ohne Nachrücken; `beugen` = B dreht um die Achse durch die zwei Anker, Nachrücken entlang Bs Hauptachse (erste Hauptkomponente) zu A hin auf den Ruhe-Mindestabstand; `gleiten` = B um `schritt_mm` bis `weg_mm` nach −y, Nachrücken entlang `nach`. Dann `frei`: Punkte ≤ 6 mm um den Anker heraus; je Knochen `zuordnen` über alle seine Paare; Dicke aus `spalt` gegen alle Partnerknochen des Knochens und die `nachbarn`, Weite `obergrenze / 0,45`; `glatte_flaeche`, `schale`; beide Seiten eines Paars ein Knoten.

- [ ] **Tests zuerst** (brauchen `build/`; ohne Dateien `skip`):
  - `test_knoten`: `build/knorpel.glb` hat genau die 58 IDs der `typ "knorpel"`-Einträge in `strukturen.json`.
  - `test_kein_knorpel_im_nachbarn`: kein Außenpunkt liegt in einem Partnerknochen, Meniskus oder im Labrum (Strahlparität, schräge Richtung), beide Seiten.
  - `test_innen_im_eigenen_knochen`: Innenpunkte liegen im eigenen Knochen, beide Seiten (Review Focus 9).
  - `test_dicke_hoechstens_45_prozent`: je Außenpunkt Abstand zum eigenen Knochen ≤ 0,45 · Spalt + 0,02 mm und ≤ Obergrenze + 0,02 mm.
  - `test_fovea_frei`: kein Knorpelpunkt ≤ 4 mm um `fovea-capitis` und `fovea-capitis-l`.
  - `test_fossa_acetabuli_frei`: ebenso um `fossa-acetabuli` (Abstand 4 mm).
  - `test_grosse_flaechen_bedeckt` je Seite: Knorpel ≤ 3 mm um `caput-femoris`, `facies-lunata`, `facies-patellaris`, `facies-articularis-patellae`, `trochlea-tali`; hintere Kondylen (Femurpunkte unter der Epikondylenhöhe, z mehr als 10 mm hinter dem Mittel der Epikondylen, Normale nach hinten) zu mindestens 60 % bedeckt; Patella-Punkte mit Normale nach hinten (z-Anteil < −0,5) oberhalb des unteren Viertels zu mindestens 70 % bedeckt.
  - `test_tibiofibular_nur_oben`: `knorpel-tibia-fibula-r` liegt ganz in der oberen Hälfte der Tibia.
  - `test_flaechen_nach_aussen`: `signiertes_volumen > 0` je Knoten.
  - `test_links_spiegelbild`: Min, Max, Mittel je Achse gespiegelt auf 1 mm.
  - `test_ausgeliefertes_modell`: `app/models/knorpel.glb` hat die 58 Knotennamen und höchstens 1,5 MiB.
- [ ] Run → FAIL; umsetzen; `.venv/bin/python -I pipeline/build_knochen.py …`, `build_baender.py`, `build_knorpel.py`, `npm run modell-knorpel`; Tests grün. Schwellen nur nach Prüfbild ändern, mit Ruling.
- [ ] Prüfbilder der vier großen Flächen (Hüftkopf ohne Becken, Knie vorn und hinten, Patella von hinten, Trochlea tali) und eines Fußgelenks an den Nutzer schicken.
- [ ] Commit `feat: Gelenkknorpel erzeugt (Kontaktzone, Bewegung, Spalt)`.

### Task 5: Bandebene in Ansicht, Oberfläche, Suche und Karte

**Files:** Modify `app/js/modell.js` (auch Knorpel), `app/js/main.js`, `app/js/oberflaeche.js`, `app/js/viewer.js`, `app/js/suche.js`, `app/js/isolieren.js`, `app/index.html`, `pipeline/muskeln.py`; Tests `test-js/suche.test.mjs`, `test-js/oberflaeche.test.mjs`, `test-js/isolieren.test.mjs`, `tests/test_muskeln.py`, `e2e/app.test.mjs`

**Interfaces:**
- Consumes: Task 3 (`typ "band"`, `ebene "baender"`, `aussehen`), Task 4 (`app/models/baender.glb`), Task 4b (`typ "knorpel"`), Task 4d (`app/models/knorpel.glb`).
- Knorpel: `MODELLE.knorpel = "models/knorpel.glb"` und exportiertes `DATEIEN_DER_EBENE = { baender: ["baender", "knorpel"] }` (sonst je Ebene ihr eigener Name); `main.ladeEbene` lädt alle Dateien der Ebene (eingebettet oder als Datei); `viewer.ladeEbene(name, puffer: ArrayBuffer | ArrayBuffer[], …)`; `EIGENES_NETZ` zusätzlich `"knorpel"`; `TYPRANG = { muskel: 0, band: 1, knochen: 2, knorpel: 3, teil: 4, punkt: 5 }`; Aussehen `knorpel` `0xc9dcef`, Rauheit 0,25, `polygonOffset` mit Faktor −1 und Einheiten −4.
- Produces: `MODELLE.baender = "models/baender.glb"`; `EBENEN = ["knochen", "baender", "muskeln"]` und exportiertes `EBENEN_NAMEN` (`baender: "Bänder"`); Schalter `#ebene-baender` zwischen Knochen und Muskeln; `ebenenSymbol` für `baender` (zwei parallele schräge Striche); `EIGENES_NETZ = new Set(["knochen", "muskel", "band"])` in `isolieren.js`, vom Viewer und von `sichtbarVon` benutzt; `viewer.ladeEbene(name, puffer, { aussehen = {} })` mit `aussehen`: ID → `"sehne" | "band" | "faserknorpel" | "fett" | "schleimbeutel"`, Vorgabe je Ebene (knochen → Knochenfarbe, muskeln → Muskelrot, baender → band); Muskeln liefern statt `sehne: true` jetzt `aussehen: "sehne"`.
- Aussehen: band `0xe6e3dc`, Rauheit 0,3; faserknorpel `0xd2e0ea`, 0,45; fett `0xe5c46a`, 0,6; schleimbeutel `0xbcd6ea`, 0,3, Deckkraft 0,45; sehne wie bisher. `netz.userData.deckkraft` (Vorgabe 1) multipliziert die Deckkraft aus Durchsicht und Fokus; `depthWrite` nur bei voller Deckkraft und ohne Geist; Netze mit Deckkraft < 1 verdecken in `#markerFrei` nichts (wie Geister), bleiben aber antippbar.
- main.js: `anzeige = { knochen: true, baender: false, muskeln: false }`, `durchsicht` ebenso; `aeussereEbene()` = muskeln, sonst baender, sonst knochen; Fehlerhinweis `Die ${EBENEN_NAMEN[name]} konnten nicht geladen werden.`
- suche.js: `TYPRANG = { muskel: 0, band: 1, knochen: 2, teil: 3, punkt: 4 }`; `VORSATZ` zusätzlich `lig`, `ligg`, `ligamentum`, `ligamenta`.
- index.html: Meta-Beschreibung nennt die Bandebene.

- [ ] **Tests zuerst:**
  - Einheit Suche (`suche.test.mjs`, kleine Strukturliste mit Muskel, Band, Knochen): „talofibulare anterius“, „Lig. talofibulare anterius“ und „ligamentum talofibulare anterius“ → erster Treffer das Band; „Pfannenband“ → Lig. calcaneonaviculare plantare; „M. gluteus“ → unverändert der Muskel zuerst. (Review Focus 4)
  - Einheit Oberfläche: Schalter-Reihenfolge Knochen, Bänder, Muskeln; `ebenenSymbol("baender")` hat zwei `path`; `zeigeDurchsicht("baender", 30)` → Titel „Durchsichtigkeit: Bänder“.
  - Einheit Isolieren: `sichtbarVon({ id: "lig-patellae-r", typ: "band" })` → `["lig-patellae-r"]`.
  - pytest: Achillessehne hat `aussehen == "sehne"`, kein Feld `sehne` mehr; Muskeln ohne `aussehen`.
  - e2e `Bänder: einschalten, antippen, Karte`: Ebene an; Tipp auf das Lig. collaterale fibulare rechts (Knochen aus, damit es frei liegt) → Auswahl, Kartentitel „Lig. collaterale fibulare“, Kernzeile „Gruppe: Knie“.
  - e2e `Bänder und Muskeln: außen gewinnt der Muskel` (Review Focus 1): beide Ebenen an, Knochen aus; Strahl auf die Mitte des Lig. patellae von vorne → erster Treffer `rectus-femoris-r`; Muskeln aus → `lig-patellae-r`.
  - e2e `Schleimbeutel durchscheinend` (Review Focus 3): Deckkraft des Recessus suprapatellaris < 0,5; ein Probe-Punkt direkt hinter ihm (Helfer `probePunkt` wie in 3a) bleibt antippbar; ein Tipp neben den Punkt auf den Schleimbeutel wählt `recessus-suprapatellaris-r`.
  - Einheit Suche: „Gelenkknorpel“ → erster Treffer ein Knorpel; „Femur“ → erster Treffer der Knochen (Review Focus 8). Einheit Isolieren: `sichtbarVon({ id: "knorpel-femur-tibia-r", typ: "knorpel" })` → `["knorpel-femur-tibia-r"]`.
  - e2e `Knorpel: Suche, Karte, isoliert antippen`: Suche „Cartilago articularis (Os coxae – Femur)“ → Bänder an, Kernzeile „Gelenkfläche: Caput femoris bis auf Fovea capitis“, Hinweis mit „Vereinfacht dargestellt“; Isolieren; Tipp auf die Bildschirmmitte des Knorpels wählt `knorpel-os-coxae-femur-r`.
  - e2e `Knorpel zeichnet vor dem Knochen` (Review Focus 6): Material von `knorpel-calcaneus-os-cuboideum-r` hat `polygonOffset === true` und `polygonOffsetFactor < 0`.
  - e2e `Durchsicht Bänder wirkt auf Knorpel` (Review Focus 7): `setzeDurchsicht(0.5, "baender")` → Deckkraft des Hüftknorpels < 1.
  - e2e `Band aus der Suche bei ausgeschalteter Ebene` (Review Focus 5): Suche „Lig. cruciatum anterius“, Vorschlag wählen → Schalter Bänder an, Auswahl gesetzt, Netz geladen, Kamera bewegt.
- [ ] Run `npm test` und `npm run e2e` → FAIL; umsetzen; `build_inhalte` neu laufen lassen (aussehen); alle drei Suiten grün.
- [ ] Commit `feat: Bandebene in Ansicht, Suche und Karte`.

### Task 6: Prüfbilder, Doku, Einzeldatei, Veröffentlichen

**Files:** Rename `pipeline/pruefbilder-muskeln.mjs` → `pipeline/pruefbilder-ebene.mjs` (Umgebung `EBENE=muskeln|baender`, Vorgabe muskeln; bei Bändern stehen die ersten zwei Kernzeilen über den Bildern); Create `docs/pruefung/stufe-5a.md`, `docs/pruefung/stufe-5a-entscheidungen.md`; Modify `README.md`, `LICENSE-DATEN.md`, `app/index.html` (Quellen-Dialog), `test-js/texte.test.mjs`, `docs/pruefung/stufe-3a.md` (Skriptname); Bauplan-Doc (Baustand)

- [ ] **Prüfbilder** beider Seiten (`EBENE=baender node pipeline/pruefbilder-ebene.mjs build/pruefbilder-baender`, dazu `SEITE=links`; `EBENE=knorpel` zeigt jedes Paar mit seinen beiden Knochen bei Durchsicht 0,5). Je Band prüfen: Lage plausibel, glatt (kein flaches Papier), nicht von innen gezeichnet, Lig. patellae zwischen Patellaspitze und Tuberositas tibiae. Befunde beheben (mit Test) oder als Entscheidung festhalten. Protokoll `docs/pruefung/stufe-5a.md`.
- [ ] **Texte, Tests zuerst** (`texte.test.mjs`): Quellen-Dialog „Die Knochen, Bänder und Muskeln stammen aus …“ und kein „geglättet“ mehr für alles (Knochen geglättet, Bänder mit den Z-Anatomy-Modifiern, Muskeln ungeglättet); `LICENSE-DATEN.md` nennt `app/models/baender.glb` und hat einen Punkt `**Bänder:**` (Modifier nachgebaut, Lig. patellae aus dem M. rectus femoris, gltfpack-Verhältnis); dazu `app/models/knorpel.glb` und einen Punkt `**Gelenkknorpel:**` (erzeugt, nicht aus Z-Anatomy; Spalt, Bewegung, vereinfacht); Quellen-Dialog: „Der Gelenkknorpel ist erzeugt und vereinfacht dargestellt“. → FAIL; Texte ändern; grün.
- [ ] README: Bandebene und Knorpel, Befehle (`build_baender.py`, `npm run modell-baender`, `build_knorpel.py`, `npm run modell-knorpel`, Prüfbilder).
- [ ] `npm run einzeldatei`: höchstens 16 MiB, Adressen unverändert; alle Suiten grün. Commit `docs: Prüfprotokoll Stufe 5a, Texte und README`.
- [ ] Artefakt neu veröffentlichen (`dist/index.html` als `index.html`), pushen, im Bauplan-Doc den Baustand ergänzen, Entscheidungen nach `docs/pruefung/stufe-5a-entscheidungen.md`. Commit `docs: Entscheidungen von Stufe 5a zum Nachlesen`.
