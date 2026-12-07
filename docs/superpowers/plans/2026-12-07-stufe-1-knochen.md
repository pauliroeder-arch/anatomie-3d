# Stufe 1 – Knochen, Antippen, Infokarten, Suche · Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Ziel:** Erste benutzbare Version des 3D-Lernatlas als privates claude.ai-Artefakt: die Knochen von Becken, Th12–L5 und rechtem Bein in 3D, antippbar, mit Infokarten und einer Suche nach Knochen und Knochenpunkten.

**Architektur:** Eine Python-Pipeline liest `Startup.blend` (Z-Anatomy) nur als Daten und erzeugt daraus geglättete Knochen (`knochen.glb`) und Ankerpunkte für Knochenpunkte. Eine zweite Pipeline-Stufe baut aus der von Hand gepflegten Datei `content/knochen.toml` und der exportierten Zusammenfassung die geprüfte Datei `strukturen.json`; sie bricht ab, sobald eine Angabe nicht durch die Zusammenfassung oder eine Quelle gedeckt ist. Die App ist eine statische Seite ohne Build-Schritt (ES-Module, three.js als eigene Dateien), die genau diese zwei Dateien lädt.

**Tech-Stack:** Python 3.13 (numpy, trimesh 5.2.2, pytest) · Node 22 (`node:test`, Playwright, vorinstalliert) · three.js 0.187.0 · gltfpack 1.3.0

**Spec:** `docs/superpowers/specs/2026-12-07-3d-lernatlas-design.md` (Bauplan). Für Stufe 1 gelten die Abschnitte 1–5, 8 (Ebene 1), 9, 10, 15, 16 (Schritte 1, 2, 4, 10–12), 17 und 18 (Stufe 1). Die Inhalte kommen aus `content/zusammenfassung.md` (Export von Tab 1, Revision 27).

## Global Constraints

- **Ausschnitt Ebene 1** (§8): Ossa coxae (beide), Os sacrum, Os coccygis, Th12–L5, rechts Femur, Patella, Tibia, Fibula, 26 Fußknochen, Sesambeine der Großzehe = **39 Z-Anatomy-Objekte** (Liste in Task 3).
- **Beschriftung vor Realismus** (§1, §4): „Lieber ‚noch nicht beschriftet‘ als falsch.“ Ein Knochenpunkt oder Teil erscheint in der App nur mit `status = "geprüft"` und mindestens einem Anker.
- **Quellenpflicht** (§5): Jede angezeigte Angabe stammt aus der Zusammenfassung oder hat eine eigene Quelle. Neue Inhalte kommen zuerst ins Dokument, dann in die App.
- **Namen** (§5, §9): Latein in der Schreibweise des Skripts, darunter Deutsch. Deutsche Namen nur mit Quelle, sonst nur Latein.
- **Infokarte** (§9): volle Karte nur für Inhalte der Zusammenfassung, sonst Latein + Deutsch + „nicht im Skript“. Die 3 wichtigsten Zeilen fett oben, der Rest aufklappbar. Immer nur eine Karte. „Fehler melden“ kopiert eine Zeile mit Struktur-ID.
- **Suche** (§10): oben, immer erreichbar. Findet Latein (mit oder ohne „M.“/„Musculus“), Deutsch, Abkürzungen, Wortanfänge und Tippfehler bis 2 Buchstaben. Höchstens 6 Vorschläge mit Ebenen-Symbol. Nach der Auswahl: Kamera fliegt hin, Fokus-Modus (Rest blass, Knochen bleiben sichtbar), Karte öffnet. In Stufe 1 findet sie Knochen, Teile und Knochenpunkte (§18).
- **Aussehen der Knochen** (§8): elfenbeinfarben, matt, feine Oberflächenstruktur.
- **Ruhige Oberfläche** (§15): keine Animation ohne Tipp, keine Pop-ups, große Tippflächen, höchstens eine Karte. Ebenen-Leiste einklappbar mit Regler für Durchsichtigkeit. Seite „Quellen & Lizenzen“.
- **Lizenzen** (§5): `knochen.glb` steht unter CC BY-SA 4.0, mit Namensnennung von Z-Anatomy (CC BY-SA 4.0) und BodyParts3D (CC BY-SA 2.1 JP). App-Code MIT. Keine Abbildungen aus Skripten oder dem Prometheus-Atlas.
- **Artefakt-Regeln**: je Datei ≤ 32 MiB, je Veröffentlichung ≤ 64 MiB, ≤ 256 Dateien. Eigene Dateien per relativem Pfad. Keine Abrufe fremder Server zur Laufzeit außer dem Google-Fonts-Stylesheet. Bilder nur `data:`/`blob:`. `localStorage` nur mit try/catch. Nur `#name`-Hashes. `navigator.clipboard.writeText` nur im Klick-Handler und mit Fehlerfang. `<title>` mit 2–4 Wörtern, direkt danach `<meta name="claude:search">`. Theme über `data-theme="light|dark"` am Wurzelelement oder, ohne Attribut, über `prefers-color-scheme`. 44-px-Tippziele, 16-px-Eingaben, sichtbarer Fokus, `prefers-reduced-motion`. Läuft ohne seitliches Scrollen bei 360–400 px und bei etwa 700 px Breite. Keine Emoji als Symbole. Werte aus Dateien nur per `textContent`.
- **Handy zuerst** (§5): erstes Bild nach ≤ 10 s im WLAN, ≥ 30 Bilder/s auf einem Mittelklasse-Handy. Daraus [C]: `knochen.glb` ≤ 8 MB und ≤ 350.000 Dreiecke.
- **Glätten** (§7, §16.4): 1–2 Stufen Unterteilung je nach Größe, danach Sichtprüfung.
- **Datenstand** (§7, §16.1): Z-Anatomy Commit `767f14e0a4dfc55aa7c3455685b62339a4faec99`, `Z-Anatomy.zip` SHA-256 `e029688545627bd0214b269e1063143abb580aad72b2c2445d6d8a9a0d9da736`, `Startup.blend` SHA-256 `9f08a17ea0115fed80b2a73ecdf0a1bc2ab2f6956f37c593ce23d513ea35afcd`.
- **Sicherheit** (§7): `Startup.blend` wird nur als Daten gelesen. Nichts aus der Datei wird ausgeführt. Skripte, die sie lesen, laufen mit `python -I`.
- **Keine KI zur Laufzeit** (§5).
- **Git**: Branch `claude/affectionate-heisenberg-036dd3`. Conventional Commits. Jede Commit-Nachricht endet mit den zwei Attribution-Zeilen der Sitzung.

## Review Focus

1. **Gesten auf dem Handy**: Drehen, Ziehen und Zoomen mit zwei Fingern wählen nie etwas aus. Nur ein kurzer Tipp wählt aus (ein Finger, weniger als 8 px Bewegung, kürzer als 500 ms). → Test in Task 7.
2. **Sucheingaben**: Umlaute und ß („Sitzbeinhöcker“, „sitzbeinhoecker“), Groß- und Kleinschreibung, Bindestriche, doppelte Leerzeichen und vorangestelltes „Os“ finden dieselbe Struktur. Ein einzelnes Zeichen zeigt keine Liste. → Tests in Task 8.
3. **Sandbox verweigert etwas**: Die Zwischenablage lehnt ab oder `localStorage` wirft. „Fehler melden“ zeigt dann die Zeile markiert zum Kopieren, und die App läuft weiter. → Test in Task 9.
4. **Modell lädt langsam oder gar nicht**: Fortschritt in MB, bei Fehler eine deutsche Meldung mit „Neu laden“. Suche und Karten funktionieren trotzdem. → Test in Task 6.
5. **Ungeprüfte Punkte**: Ein Punkt ohne Anker oder ohne `geprüft` erscheint nirgends, weder in der Suche noch als Marker noch in der Liste einer Knochenkarte. → Tests in Task 4 (pytest) und Task 8 (Suchindex).

## Dateistruktur

```
anatomie-3d/
├─ README.md · LICENSE (MIT) · LICENSE-DATEN.md (CC BY-SA 4.0, Namensnennung)
├─ requirements.txt · pytest.ini · package.json
├─ scripts/daten_holen.sh        lädt Z-Anatomy.zip, prüft SHA-256, legt Startup.blend nach daten/
├─ scripts/vendor.mjs            kopiert three.js-Dateien nach app/vendor/three/
├─ content/zusammenfassung.md    Export von Tab 1, die eine Quelle der Wahrheit
├─ content/knochen.toml          Knochen, Teile, Punkte, Gelenke, Quellen, Prüfstatus (von Hand)
├─ pipeline/blendfile.py         .blend lesen (nur Daten)
├─ pipeline/zusammenfassung.py   Markdown lesen: normierter Text, Tabellen je Abschnitt
├─ pipeline/inhalte.py           knochen.toml laden, prüfen, Kartenzeilen bauen
├─ pipeline/geometrie.py         Dreiecke, Glätten, Oberflächenpunkt, Extrem-Regel
├─ pipeline/zanatomy.py          Z-Anatomy-Regeln: Weltgeometrie, Merkmal-Anker mit Hooks, Achsen
├─ pipeline/build_knochen.py     → build/knochen_roh.glb, build/anker.json, build/knochen_bericht.json
├─ pipeline/build_inhalte.py     → app/data/strukturen.json (Abbruch bei jedem Verstoß)
├─ pipeline/pruefbilder.mjs      → build/pruefbilder/*.png und Übersichtsblätter
├─ tests/                        pytest
├─ app/                          wird 1:1 als Artefakt veröffentlicht
│  ├─ index.html                 Gerüst, Stil, Import-Map, Quellen-Dialog
│  ├─ js/main.js                 Start, Verdrahtung, Test-Schnittstelle window.__atlas
│  ├─ js/viewer.js               three.js: Szene, Laden, Material, Tippen, Fokus, Marker, Kameraflug
│  ├─ js/text.js                 normalisiere, fettTeile (rein, ohne DOM)
│  ├─ js/suche.js                Index, Treffer, Damerau-Abstand (rein)
│  ├─ js/karte.js                Kartenmodell, Fehlerzeile (rein)
│  ├─ js/oberflaeche.js          Suchfeld, Karte, Ebenen-Leiste, Lade- und Fehleranzeige (DOM)
│  └─ data/strukturen.json · models/knochen.glb · vendor/three/…
├─ test-js/                      node --test: text, suche, karte
├─ e2e/                          node --test + Playwright gegen lokalen Server
└─ docs/pruefung/stufe-1.md      Prüfprotokoll der Prüfbilder
```

---

### Task 1: .blend-Leser

**Files:**
- Create: `pipeline/__init__.py`, `pipeline/blendfile.py`, `tests/conftest.py`, `tests/test_blendfile.py`, `requirements.txt`, `pytest.ini`, `scripts/daten_holen.sh`

**Interfaces:**
- Produces:
  - `BlendFile(pfad)` mit `.objekte() -> dict[str, Objekt]`, `.mesh(objekt) -> Mesh | None`, `.hooks(objekt) -> list[Hook]`
  - `Objekt(name: str, typ: int, eltern: str | None, welt: np.ndarray)`; `welt` ist 4×4 in Spaltenvektor-Form: `p_welt = welt @ [x, y, z, 1]`
  - `Mesh(punkte: np.ndarray (N,3) float64 lokal, polygone: list[list[int]])`
  - `Hook(ziel: str | None, parentinv: np.ndarray 4×4, indizes: list[int], kraft: float, falloff: float)`
  - `dna_feld(name: str, zeiger: int, typgroesse: int) -> tuple[str, int]`
  - Fixture `blend` in `tests/conftest.py`: Pfad aus `ZANATOMY_BLEND`, sonst `daten/Startup.blend`; Test wird übersprungen, wenn die Datei fehlt.

- [ ] **Step 1: Failing tests schreiben**

```python
def test_dna_feld():
    assert dna_feld("*next", 8, 0) == ("next", 8)
    assert dna_feld("mat[4][4]", 8, 4) == ("mat", 64)
    assert dna_feld("(*func)()", 8, 0) == ("func", 8)
    assert dna_feld("name[66]", 8, 1) == ("name", 66)

def test_femur_mesh(blend):
    ob = blend.objekte()["Femur.r"]; m = blend.mesh(ob)
    assert ob.typ == 1 and m.punkte.shape == (1899, 3) and len(m.polygone) == 3786
    assert max(max(p) for p in m.polygone) < 1899

def test_femur_weltmatrix(blend):
    assert np.allclose(blend.objekte()["Femur.r"].welt[:3, 3], (-0.092, 0.019, 0.657), atol=1e-3)

def test_hook_trochlea_tali(blend):
    (h,) = blend.hooks(blend.objekte()["Trochlea of talus.j"])
    assert h.ziel == "Talus.r" and h.indizes == [1] and h.kraft == 1.0 and h.falloff == 0.0
```

- [ ] **Step 2:** `.venv/bin/pytest tests/test_blendfile.py -q` → FAIL (Modul fehlt)
- [ ] **Step 3: `pipeline/blendfile.py` umsetzen.** Kopf (Zeigergröße `-`=8/`_`=4, `v`=little endian), Blöcke, DNA1 (Namen, Typen, Längen, Strukturen) und Feld-Offsets je Struktur. Zeiger auf ID-Blöcke global über die alte Adresse auflösen. Zeiger auf DATA-Blöcke nur innerhalb der DATA-Blöcke, die direkt hinter dem besitzenden ID-Block stehen; die alten Adressen sind in dieser Datei nicht global eindeutig. Punkte aus der `vdata`-Schicht `position` (float3) oder Typ 0 (MVert, erste 12 Byte). Polygone aus `pdata` Typ 25 (MPoly: loopstart, totloop) und `ldata` Typ 26 (MLoop: v). Hooks aus der Modifier-Liste, Typ 9 (`object`, `parentinv`, `indexar`, `indexar_num` oder `totindex`, `force`, `falloff`). Matrizen: 16 floats, spaltenweise gespeichert → `reshape(4,4).T`.
- [ ] **Step 4: `scripts/daten_holen.sh`** lädt `https://raw.githubusercontent.com/Z-Anatomy/Models-of-human-anatomy/767f14e0a4dfc55aa7c3455685b62339a4faec99/Z-Anatomy.zip` nach `daten/`, prüft beide SHA-256 aus den Global Constraints und entpackt nur `Startup.blend` (`unzip -p`). Bricht bei abweichender Prüfsumme ab.
- [ ] **Step 5:** `ZANATOMY_BLEND=… .venv/bin/pytest tests/test_blendfile.py -q` → PASS
- [ ] **Step 6: Commit** `feat: .blend-Leser für Z-Anatomy (nur Daten)`

### Task 2: Zusammenfassung ergänzen und lesen

**Files:**
- Modify: Claude-Doc Tab 1 (Zusammenfassung), danach neuer Export nach `content/zusammenfassung.md`
- Create: `pipeline/zusammenfassung.py`, `tests/test_zusammenfassung.py`

**Interfaces:**
- Produces:
  - `normal(text: str) -> str`: entfernt `**`, Markdown-Escapes `\`, vereinheitlicht Leerraum
  - `Zusammenfassung(pfad)` mit `.enthaelt(satz: str) -> bool` (Vergleich nach `normal`) und `.tabellen(ueberschrift: str) -> list[Tabelle]` (alle Tabellen unter der Überschrift bis zur nächsten gleich hohen oder höheren)
  - `Tabelle(kopf: list[str], zeilen: list[list[str]])`, Zellen nach `normal`

- [ ] **Step 1: Inhalte recherchieren.** Für die Knochen ohne deutschen Namen in der Zusammenfassung (Os coccygis, Brust- und Lendenwirbel, Talus, Calcaneus, Os naviculare, Os cuboideum, die 3 Ossa cuneiformia, Ossa metatarsi, Phalangen der Zehen, Ossa sesamoidea) den deutschen Namen mit Quelle belegen (DocCheck Flexikon oder Kenhub). Ebenso die **Gelenkpartner**: Hüftgelenk, Kniegelenk, Art. tibiofibularis, Syndesmosis tibiofibularis, OSG, USG, Chopart- und Lisfranc-Gelenklinie, Zehengrund- und Zehengelenke, Art. sacrococcygea, Zwischenwirbelverbindungen. Gelesen über Such-Auszüge, wie bisher im Dokument vermerkt.
- [ ] **Step 2: Ins Dokument schreiben.** Am Ende von Abschnitt 2 eine Unterüberschrift `### Namen und Gelenkpartner (für die 3D-App ergänzt)` mit zwei Tabellen: `Latein | Deutsch | Quelle` und `Gelenk | Gelenkpartner | Quelle`. Die Quellen kommen zusätzlich in Abschnitt 6. Danach Tab 1 erneut als Markdown exportieren, nach `content/zusammenfassung.md` legen und die Kopfzeile mit Datum und Erwähnung durch die Export-Zeile ersetzen (wie beim ersten Export).
- [ ] **Step 3: Failing tests schreiben**

```python
def test_normal():
    assert normal("**CCD-Winkel** (Hals zu Schaft):  ca. **125°**") == "CCD-Winkel (Hals zu Schaft): ca. 125°"
    assert normal("Fossa intercondylaris\\*") == "Fossa intercondylaris*"

def test_femur_tabelle(zf):
    (t,) = zf.tabellen("Femur: Knochenpunkte und was dort ansetzt")
    assert t.kopf == ["Knochenpunkt", "Muskel / Band"]
    assert ["Trochanter minor", "A: Iliopsoas"] in t.zeilen

def test_neue_tabellen(zf):
    namen, gelenke = zf.tabellen("Namen und Gelenkpartner (für die 3D-App ergänzt)")
    assert namen.kopf == ["Latein", "Deutsch", "Quelle"] and gelenke.kopf[0] == "Gelenk"

def test_enthaelt(zf):
    assert zf.enthaelt("Gleitet bei Beugung 5–7 cm nach distal.")
    assert not zf.enthaelt("Gleitet bei Beugung 10 cm nach distal.")
```

- [ ] **Step 4:** `.venv/bin/pytest tests/test_zusammenfassung.py -q` → FAIL
- [ ] **Step 5: `pipeline/zusammenfassung.py` umsetzen** (Zeilen mit `|` unter der jeweiligen Überschrift sind eine Tabelle; die Trennzeile `| --- |` fällt weg)
- [ ] **Step 6:** Tests → PASS
- [ ] **Step 7: Commit** `feat: Zusammenfassung lesen; Namen und Gelenkpartner ergänzt`

### Task 3: Inhalte und strukturen.json

**Files:**
- Create: `content/knochen.toml`, `pipeline/inhalte.py`, `pipeline/build_inhalte.py`, `tests/test_inhalte.py`

**Interfaces:**
- Consumes: `Zusammenfassung`, `Tabelle` (Task 2)
- Produces:
  - `lade_inhalte(pfad) -> Inhalte` mit Listen `knochen`, `teile`, `punkte`, `gelenke` und dem Wörterbuch `quellen`
  - `pruefe(inhalte, zf) -> list[str]`: Fehlertexte, leer heißt in Ordnung
  - `muskelbezuege(punkt, zf) -> list[Bezug]` mit `Bezug(muskel: str, art: "U" | "A")`
  - `baue_strukturen(inhalte, zf, anker: dict[str, list[list[float]]]) -> dict` (JSON-fertig, Schema unten)
  - CLI: `.venv/bin/python -I pipeline/build_inhalte.py --anker build/anker.json --aus app/data/strukturen.json [--alle]`. `--alle` nimmt auch ungeprüfte Punkte auf (nur für Prüfbilder, nie für `app/`).

**Schema `knochen.toml`** (eine Tabelle je Eintrag; `id`: Kleinbuchstaben, ASCII, Bindestriche, Knochen mit Seitenendung `-r`/`-l`):
- `[[knochen]]` `id`, `latein`, `deutsch`, `deutsch_quelle`, `zanatomy` (Objektname), `region` (Becken · Wirbelsäule · Femur · Knie · Unterschenkel · Fuß), `merke` (Zeilen wörtlich aus der Zusammenfassung, `**fett**` erlaubt), `teile` (IDs), `im_skript` (bool)
- `[[teil]]` `id`, `latein`, `deutsch`, `deutsch_quelle`, `knochen`, `anker`, `radius_mm`, `merke`, `status`
- `[[punkt]]` `id`, `latein`, `deutsch`, `deutsch_quelle`, `aliase` (Suchbegriffe und Tabellenbegriffe, z. B. `["SIAS"]`), `knochen`, `teil`, `form` (punkt · linie · flaeche), `anker` (Liste aus `{merkmal = "…"}` oder `{regel = "extrem", knochen = "…", richtung = "…", box = {…}, nahe = "…", nahe_mm = …}`), `radius_mm`, `femur_tabelle` (Text der ersten Zelle, nur Femur), `tastbar` (nur wenn die Zusammenfassung es sagt), `status` (ungeprüft · geprüft)
- `[[gelenk]]` `id`, `latein`, `deutsch`, `partner` (Knochen-IDs), `quelle`
- `[quellen.<schluessel>]` `titel`, `url`; Schlüssel `zusammenfassung` steht für das Dokument selbst

**Die 39 Knochen** (Z-Anatomy-Name → ID): `Hip bone.r/.l` → `os-coxae-r/-l` · `Sacrum` → `os-sacrum` · `Coccyx` → `os-coccygis` · `Vertebra T12`, `Vertebra L1`…`L5` → `vertebra-th12`, `vertebra-l1`…`-l5` · `Femur.r`, `Patella.r`, `Tibia.r`, `Fibula.r`, `Talus.r`, `Calcaneus.r` → `femur-r` … · `Navicular bone.r` → `os-naviculare-r` · `Cuboid bone.r` → `os-cuboideum-r` · `Medial/Intermediate/Lateral cuneiform bone.r` → `os-cuneiforme-mediale-r` / `-intermedium-r` / `-laterale-r` · `First`…`Fifth metatarsal bone.r` → `os-metatarsi-1-r`…`-5-r` · `Proximal/Middle/Distal phalanx of <first…fifth> finger of foot.r` → `phalanx-proximalis-1-r` … (`media` nur 2–5) · `Sesamoid bones of foot.r` → `ossa-sesamoidea-r`.

**Teile und Punkte:** genau die Liste aus Anhang A der Spec. Os ilium, Os ischii und Os pubis sind `[[teil]]` des `os-coxae-r` (Anker: Z-Anatomy-Merkmale `Ilium`, `Ischium`, `Pubis`, Radius 45 mm). Der Trochanter major hat drei Punkte: ganz, Spitze, laterale Fläche. Die Mittelfußknochen haben je Basis, Corpus und Caput (15 Punkte) und dazu die Tuberositas ossis metatarsi V. Die Seitenflächen der Wirbelkörper Th12–L4 und die Procc. costales L1–L5 sind je ein Punkt mit einem Anker pro Wirbel.

**Kartenzeilen** (in `baue_strukturen`, als Text mit `**fett**`):
- Knochen: `kern` = Gelenkzeile (`**Gelenke:** Hüftgelenk (mit Os coxae), Kniegelenk (mit Tibia, Patella)`) + die ersten zwei `merke`-Zeilen. `mehr` = übrige `merke`-Zeilen. Listen „Teile“ und „Knochenpunkte“ nur mit sichtbaren Einträgen. Ohne `im_skript`: `kern = ["nicht im Skript"]`.
- Punkt: `kern` = Bezugszeile(n) (`femur_tabelle` → zweite Zelle der Femur-Tabelle wörtlich; sonst `**U:** …`/`**A:** …` aus `muskelbezuege`), `**Tastbar:** ja` (nur mit Beleg), `**Knochen:** Femur` (antippbar). Bei `form` linie oder flaeche ein Hinweis: „Die Markierung zeigt die Lage, nicht die genaue Ausdehnung.“
- `muskelbezuege`: Ein Muskel zählt als U oder A, wenn eines der `aliase` (Vorgabe: `latein`) normiert in der U- bzw. A-Zelle seiner Zeile in den Muskeltabellen von Abschnitt 3 vorkommt. Aliase so genau wählen, dass Verwechslungen ausgeschlossen sind (Femur: `Condylus lateralis femoris`; Tibia: `Condylus lateralis tibiae`). Jeder Lauf schreibt `build/bezuege.txt`; die Liste wird von Hand gegengelesen.

**Schema `strukturen.json`:** `{"version": 1, "quellen": {schluessel: {titel, url}}, "gelenke": [...], "strukturen": [{id, typ: "knochen"|"teil"|"punkt", ebene: "knochen", latein, deutsch, region, knochen?, form?, anker?: [[x,y,z]], radius?: Meter, kern: [str], mehr: [str], listen: [{titel, ids: [str]}], hinweis: str, quellen: [schluessel], suchbegriffe: [str], im_skript: bool}]}`

- [ ] **Step 1: `content/knochen.toml` schreiben** (39 Knochen, 3 Teile, alle Punkte aus Anhang A, Gelenke und Quellen aus Task 2, alle Punkte `status = "ungeprüft"`)
- [ ] **Step 2: Failing tests schreiben**

```python
ANHANG_A = {...}  # die lateinischen Namen aus Anhang A der Spec, wörtlich

def test_inhalte_ohne_fehler(inhalte, zf):
    assert pruefe(inhalte, zf) == []

def test_vollstaendig(inhalte):
    assert len(inhalte.knochen) == 39 and len({k.zanatomy for k in inhalte.knochen}) == 39
    assert ANHANG_A <= {p.latein for p in inhalte.punkte} | {t.latein for t in inhalte.teile}

def test_deutsch_nur_mit_quelle(inhalte, zf):
    for e in [*inhalte.knochen, *inhalte.teile, *inhalte.punkte]:
        if e.deutsch:
            assert e.deutsch_quelle in inhalte.quellen
            if e.deutsch_quelle == "zusammenfassung":
                assert zf.enthaelt(e.deutsch)

def test_muskelbezuege(inhalte, zf):
    p = {p.id: p for p in inhalte.punkte}
    assert {b.muskel for b in muskelbezuege(p["spina-iliaca-anterior-superior"], zf) if b.art == "U"} == {"Tensor fasciae latae", "Sartorius"}
    assert {b.muskel for b in muskelbezuege(p["tuber-ischiadicum"], zf) if b.art == "U"} == {
        "Gemellus inferior", "Quadratus femoris", "Adductor magnus",
        "Biceps femoris: Caput longum", "Semitendinosus", "Semimembranosus"}

def test_femur_tabelle_wortgetreu(inhalte, zf):
    s = baue_strukturen(inhalte, zf, {"trochanter-major-spitze": [[0, 0, 0]]})
    (e,) = [x for x in s["strukturen"] if x["id"] == "trochanter-major-spitze"]
    assert "A: Gluteus medius, Gluteus minimus, Piriformis" in normal(" ".join(e["kern"]))

def test_ungepruefte_und_ankerlose_fehlen(inhalte, zf):
    s = baue_strukturen(inhalte, zf, anker={})          # keine Anker
    ids = {x["id"] for x in s["strukturen"]}
    assert not any(x["typ"] == "punkt" for x in s["strukturen"])
    assert all(i in ids for x in s["strukturen"] for l in x["listen"] for i in l["ids"])
```

Die Tests laufen gegen eine Kopie der Inhalte, in der alle Punkte als `geprüft` markiert sind (Fixture), damit sie vor den Prüfbildern greifen.

- [ ] **Step 3:** `.venv/bin/pytest tests/test_inhalte.py -q` → FAIL
- [ ] **Step 4: `pipeline/inhalte.py` und `pipeline/build_inhalte.py` umsetzen.** `pruefe` meldet: fehlende Pflichtfelder, doppelte IDs, unbekannte Verweise (knochen, teil, gelenk, quelle), `merke`-Zeilen, die nicht wörtlich in der Zusammenfassung stehen, `femur_tabelle` ohne passende Zeile, deutsche Namen ohne Beleg, lateinische Namen weder in der Zusammenfassung noch in der Namenstabelle.
- [ ] **Step 5:** Tests → PASS; `build/bezuege.txt` gegenlesen und Aliase nachschärfen, bis jede Zeile stimmt
- [ ] **Step 6: Commit** `feat: Inhalte der Knochen und Prüfung gegen die Zusammenfassung`

### Task 4: Knochen-Geometrie und Modell

**Files:**
- Create: `pipeline/geometrie.py`, `pipeline/zanatomy.py`, `pipeline/build_knochen.py`, `tests/test_geometrie.py`, `tests/test_zanatomy.py`, `package.json`

**Interfaces:**
- Consumes: `BlendFile` (Task 1), `lade_inhalte` (Task 3)
- Produces:
  - `zanatomy.APP_AUS_BLENDER = [[1,0,0],[0,0,1],[0,-1,0]]` (Blender z-oben → glTF y-oben; Körpervorderseite zeigt nach +z, rechte Körperseite nach −x)
  - `zanatomy.weltgeometrie(bf, objektname) -> (punkte (N,3) in m, dreiecke (M,3) int32)`; Polygone als Fächer trianguliert
  - `geometrie.mittlere_kante(punkte, dreiecke) -> float` (m)
  - `geometrie.stufen_fuer(kante_mm: float) -> int`: ≤ 2,0 → 0; ≤ 4,0 → 1; sonst 2
  - `geometrie.glaetten(punkte, dreiecke, stufen) -> (punkte, dreiecke)` (Loop-Unterteilung, `trimesh.remesh.subdivide_loop`)
  - `build_knochen.schreibe_glb(teile: list[tuple[str, np.ndarray, np.ndarray]], pfad)`: ein Knoten je Knochen, Knotenname = ID, glatte Normalen
  - CLI `.venv/bin/python -I pipeline/build_knochen.py --blend daten/Startup.blend --inhalte content/knochen.toml --aus build/` und `npm run modell` (gltfpack `-kn -km`, Quantisierung ohne Kompression) → `app/models/knochen.glb`

- [ ] **Step 1: Failing tests schreiben**

```python
def test_achsen():
    assert np.allclose(APP_AUS_BLENDER @ [0, 0, 1], [0, 1, 0])    # oben bleibt oben
    assert np.allclose(APP_AUS_BLENDER @ [0, -1, 0], [0, 0, 1])   # vorne (Blender −y) → +z

def test_stufen():
    assert [stufen_fuer(x) for x in (1.5, 2.0, 3.9, 4.5)] == [0, 0, 1, 2]

def test_glaetten_tetraeder():
    p, d = glaetten(TETRA_P, TETRA_D, 1)
    assert p.shape == (10, 3) and d.shape == (16, 3)

def test_femur_weltgeometrie(blend):
    p, d = weltgeometrie(blend, "Femur.r")
    assert p.shape == (1899, 3) and d.max() < 1899
    assert 0.40 < np.ptp(p[:, 1]) < 0.50 and p[:, 0].mean() < 0

def test_glb_knoten(tmp_path):
    schreibe_glb([("a", TETRA_P, TETRA_D)], tmp_path / "t.glb")
    assert "a" in trimesh.load(tmp_path / "t.glb").graph.nodes
```

- [ ] **Step 2:** Tests → FAIL
- [ ] **Step 3: Umsetzen.** `build_knochen.py` schreibt zusätzlich `build/knochen_bericht.json` (je Knochen: Punkte, Dreiecke, mittlere Kante vorher und nachher, Stufen).
- [ ] **Step 4:** Tests → PASS; Pipeline laufen lassen; `npm run modell`
- [ ] **Step 5: Budget-Test** `test_budget`: liest den Bericht, `Summe Dreiecke ≤ 350_000` und `app/models/knochen.glb` ≤ 8 MB. Wird die Grenze gerissen, die Schwellen von `stufen_fuer` auf 2,5/5,0 mm anheben und den Test aus Step 1 anpassen.
- [ ] **Step 6: Commit** `feat: Knochen aus Z-Anatomy als geglättetes Modell`

### Task 5: Ankerpunkte

**Files:**
- Modify: `pipeline/zanatomy.py`, `pipeline/geometrie.py`, `pipeline/build_knochen.py`
- Test: `tests/test_zanatomy.py`, `tests/test_geometrie.py`

**Interfaces:**
- Consumes: Task 1, 3, 4
- Produces:
  - `zanatomy.linienenden(linie_welt, punkte_lokal, hooks: list[tuple[ziel_welt, parentinv, indizes]]) -> np.ndarray (2,3)` (Blender-Welt): Für Punkte in `indizes` gilt `p_welt = ziel_welt @ parentinv @ p_lokal`, sonst `p_welt = linie_welt @ p_lokal`
  - `zanatomy.merkmal_anker(bf, merkmal) -> np.ndarray | None`: App-Koordinaten des anatomischen Endes (Punkt 1) der Linie `<merkmal>.j`, über `linienenden`. Nur `kraft == 1` und `falloff == 0`, sonst `ValueError`.
  - `geometrie.naechster_oberflaechenpunkt(punkte, dreiecke, q) -> (np.ndarray, float)`
  - `geometrie.extrem_punkt(punkte, richtung, box=None, nahe=None) -> np.ndarray`; `richtung` ∈ oben (+y), unten (−y), vorne (+z), hinten (−z), rechts (−x), links (+x); `box` = Bruchteile der Bounding-Box je Achse, z. B. `{"y": [0.4, 0.6]}`; `nahe` = (Punkt, Radius in m)
  - `build/anker.json`: `{id: {"anker": [[x,y,z], …], "herkunft": ["zanatomy"|"regel", …], "roh_mm": [float, …]}}`. Alle Anker sind auf die geglättete Oberfläche ihres Knochens eingerastet.

**Regeln für Punkte ohne Z-Anatomy-Merkmal** [C]:

| Punkt | Regel |
|---|---|
| Trochanter major, Spitze | extrem oben, nahe `Greater trochanter` 30 mm |
| Trochanter major, laterale Fläche | extrem rechts, nahe `Greater trochanter` 30 mm |
| Vorderseite des Femurschafts | extrem vorne, box y 0,40–0,60 |
| Facies articularis patellae | extrem hinten, box x 0,3–0,7, y 0,35–0,65 |
| Seitenflächen Wirbelkörper Th12–L4 | je Wirbel extrem rechts, box z 0,55–1,0, y 0,3–0,7 |
| Procc. costales L1–L5 | je Wirbel extrem rechts |
| Tuberositas ossis metatarsi V | extrem rechts, box z 0,0–0,3 |
| Basis / Corpus / Caput ossis metatarsi I–V | extrem oben, box z 0,0–0,2 / 0,4–0,6 / 0,8–1,0 |

- [ ] **Step 1: Failing tests schreiben**

```python
def test_linienenden_mit_hook():
    # Linie steht bei x=2. Hook-Ziel stand beim Haken bei x=4 und steht jetzt bei x=5.
    enden = linienenden(T(2, 0, 0), np.array([[0., 0, 0], [0., 0, 0]]), [(T(5, 0, 0), np.linalg.inv(T(4, 0, 0)), [1])])
    assert np.allclose(enden, [[2, 0, 0], [1, 0, 0]])   # Punkt 0 folgt der Linie, Punkt 1 dem Ziel

def test_anker_auf_knochen(blend):
    p, d = weltgeometrie(blend, "Femur.r")
    q = merkmal_anker(blend, "Greater trochanter")
    assert naechster_oberflaechenpunkt(p, d, q)[1] < 0.010

def test_anker_mit_hook(blend):
    p, d = weltgeometrie(blend, "Calcaneus.r")
    q = merkmal_anker(blend, "Sustentaculum tali")
    assert naechster_oberflaechenpunkt(p, d, q)[1] < 0.010

def test_extrem_punkt_wuerfel():          # WUERFEL: 8 Ecken des Einheitswürfels
    assert extrem_punkt(WUERFEL, "oben")[1] == 1.0
    assert extrem_punkt(WUERFEL, "rechts")[0] == 0.0
    p = extrem_punkt(WUERFEL, "vorne", box={"y": [0.0, 0.5]})
    assert p[2] == 1.0 and p[1] == 0.0
    assert np.allclose(extrem_punkt(WUERFEL, "oben", nahe=(np.zeros(3), 0.1)), [0, 0, 0])

def test_regel_gegen_zanatomy_mt3(blend):
    p, d = weltgeometrie(blend, "Third metatarsal bone.r")
    regel = extrem_punkt(p, "oben", box={"z": [0.8, 1.0]})
    assert np.linalg.norm(regel - merkmal_anker(blend, "Head of metatarsal bone")) <= 0.015
```

- [ ] **Step 2:** Tests → FAIL
- [ ] **Step 3: Umsetzen.** Roh-Abstand > 15 mm zum eigenen Knochen ist ein Abbruch mit Meldung (der Punkt braucht eine Regel). Nach dem Einrasten ist der Abstand ≤ 0,5 mm (Test `test_anker_json` liest `build/anker.json`).
- [ ] **Step 4:** Tests → PASS; `build_knochen.py` und `build_inhalte.py --alle` laufen
- [ ] **Step 5: Commit** `feat: Ankerpunkte der Knochenpunkte aus Z-Anatomy und Regeln`

### Task 6: App-Gerüst und 3D-Ansicht

**Files:**
- Create: `scripts/vendor.mjs`, `app/index.html`, `app/js/main.js`, `app/js/viewer.js`, `app/js/oberflaeche.js`, `e2e/server.mjs`, `e2e/app.test.mjs`
- Modify: `package.json` (Skripte `vendor`, `test`, `e2e`)

**Interfaces:**
- Consumes: `app/models/knochen.glb`, `app/data/strukturen.json`
- Produces:
  - `erstelleViewer(container, {beiFortschritt(geladen, gesamt), beiFehler(fehler)}) -> Promise<Viewer>`
  - `Viewer`: `.objekte: Map<id, THREE.Mesh>`, `.setzeDurchsicht(wert 0…0,8)`, `.bildschirmPosition([x,y,z] | id) -> {x, y, sichtbar}`, `.kamera`, `.steuerung`
  - `window.__atlas = {bereit: Promise, viewer, daten}` (Test-Schnittstelle)
  - `e2e/server.mjs`: `starteServer(wurzel) -> {url, stop()}` (Node-HTTP, liefert `.glb` als `model/gltf-binary`)

**Gestaltung** [C], als Plan-Kommentar oben in `<style>`: VOICE alltäglich, ruhig. IDEA eine Tafel aus einem anatomischen Atlas: großes Präparat, feine Hinweislinie zum Namen, schmale Textspalte. PICTURE das 3D-Modell, bildschirmfüllend. COLOUR Grund `#ffffff` / nachts `#0f1217`, Tinte `#10131a` / `#e9e6df`, Karmin `#c1121f` für Markierungen, Preußischblau `#0b4f8a` für Links und Fokus, Knochen `#dccfb2`. TYPE Literata 600 + Literata (Google Fonts, Ausweichschrift Georgia). LAYOUT Laptop: Modell links, Karte als Spalte rechts (360 px); Handy: Suchleiste oben, Modell, Karte als Blatt unten (höchstens 50 % Höhe). `<title>Lernatlas untere Extremität</title>`.

- [ ] **Step 1:** `npm install`, `node scripts/vendor.mjs` kopiert aus `node_modules/three` nach `app/vendor/three/`: `three.module.min.js`, `three.core.min.js`, `addons/loaders/GLTFLoader.js`, `addons/controls/OrbitControls.js`, `addons/utils/BufferGeometryUtils.js`, `LICENSE`. Import-Map: `three` → `./vendor/three/three.module.min.js`, `three/addons/` → `./vendor/three/addons/`.
- [ ] **Step 2: Failing E2E-Tests schreiben** (`node --test e2e/`)
  - `zeigt Modell`: nach `__atlas.bereit` unterscheidet sich das Pixel in Bildmitte vom Hintergrund; keine Konsolenfehler
  - `Ladefortschritt`: der Ladetext enthält „MB“, solange das Modell lädt (Route verzögert die Antwort um 1 s)
  - `Modell fehlt`: Route liefert 404 → sichtbarer Text „Das Modell konnte nicht geladen werden.“ und Knopf „Neu laden“; das Suchfeld ist bedienbar
  - `kein seitliches Scrollen`: bei 360 × 740 ist `scrollWidth ≤ clientWidth`
- [ ] **Step 3:** → FAIL
- [ ] **Step 4: Umsetzen.** Renderer mit `devicePixelRatio` ≤ 2, Tone Mapping AgX, Himmel-Boden-Licht plus Hauptlicht von vorne oben rechts und Gegenlicht. Hintergrund aus der CSS-Variable `--bg`, aktualisiert bei `data-theme`-Wechsel und `prefers-color-scheme`. OrbitControls mit Dämpfung und Zoom-Grenzen 0,08–3 m. Startansicht: ganzes Modell, schräg von vorne. Material: `MeshStandardMaterial` (Knochenfarbe, Rauheit 0,8) mit `onBeforeCompile`: feine Oberflächenstruktur aus 3D-Rauschen in Weltkoordinaten (Rauheit ± 0,08, Farbe ± 3 %) und die Uniforms für Markierung und Blässe aus Task 7. Ladeanzeige zeigt „Modell wird geladen … 1,2 von 3,4 MB“ (`fetch` mit `ReadableStream`, danach `GLTFLoader.parse`).
- [ ] **Step 5:** E2E → PASS
- [ ] **Step 6: Im echten Artefakt prüfen.** Mit `publish_files` privat veröffentlichen (Titel „Lernatlas untere Extremität“, Symbol `bone`) und einmal mit dem Skill `anthropic-skills:artifact-emulator` ansehen: lädt die Import-Map, kommt das Modell, gibt es Konsolenfehler? Scheitert die Import-Map, alle Module mit esbuild zu einer eigenen Datei bündeln.
- [ ] **Step 7: Commit** `feat: App-Gerüst mit 3D-Ansicht der Knochen`

### Task 7: Antippen, Fokus, Marker und Kameraflug

**Files:**
- Modify: `app/js/viewer.js`, `app/js/main.js`, `e2e/app.test.mjs`

**Interfaces:**
- Produces (Viewer):
  - `.beiTipp(callback(id | null))`
  - `.waehle(struktur | null, {fliegen: boolean})`: Knochen → Knochen normal, alle anderen blass; Teil oder Punkt → sein Knochen normal, Markierung in Karmin um die Anker (Radius `struktur.radius`), Namensschild mit Hinweislinie am ersten Anker
  - `.zeigeMarker([{id, anker}])`: kleine Punkte für die sichtbaren Knochenpunkte des gewählten Knochens
  - `.fliegeZu({mitte, radius})`: 650 ms, ease-in-out; bei `prefers-reduced-motion` sofort
  - `__atlas.waehle(id)`, `__atlas.auswahl()`, `__atlas.bildschirmPosition(id)`

**Tipp-Regel:** Ein Tipp ist pointerdown → pointerup desselben Zeigers, während kein zweiter Zeiger aktiv war, mit < 8 px Bewegung und < 500 ms Dauer. Dann zuerst Marker prüfen (projizierte Position ≤ 22 px entfernt und sichtbar, d. h. der erste Strahltreffer liegt ≤ 6 mm vom Marker), sonst Strahl gegen die Knochen, sonst Hintergrund (Auswahl aufheben).

- [ ] **Step 1: Failing E2E-Tests**
  - `Tipp auf Femur wählt femur-r` (Bildschirmposition aus `__atlas.bildschirmPosition("femur-r")`)
  - `Ziehen wählt nicht`: pointerdown auf dem Femur, 60 px ziehen, loslassen → `__atlas.auswahl() === null`
  - `zwei Finger wählen nicht`: zwei Touch-Punkte gleichzeitig (CDP `Input.dispatchTouchEvent`) → keine Auswahl
  - `Tipp auf Hintergrund hebt auf`
  - `reduzierte Bewegung`: mit `reducedMotion: "reduce"` steht die Kamera nach `__atlas.waehle("patella-r")` im nächsten Bild am Ziel
- [ ] **Step 2:** → FAIL
- [ ] **Step 3: Umsetzen** (Markierung im Shader: minimaler Abstand des Fragments zu bis zu 8 Ankern, weicher Rand, Karmin; blass = 55 % zur Hintergrundfarbe gemischt)
- [ ] **Step 4:** → PASS
- [ ] **Step 5: Commit** `feat: Antippen, Fokus-Modus, Marker und Kameraflug`

### Task 8: Suche

**Files:**
- Create: `app/js/text.js`, `app/js/suche.js`, `test-js/text.test.mjs`, `test-js/suche.test.mjs`
- Modify: `app/js/oberflaeche.js`, `app/js/main.js`, `e2e/app.test.mjs`

**Interfaces:**
- Produces:
  - `normalisiere(text) -> string`: klein, ä→ae, ö→oe, ü→ue, ß→ss, übrige Akzente weg, Satzzeichen und Bindestriche → Leerzeichen, Leerraum zusammengefasst
  - `damerau(a, b, max) -> number` (Optimal String Alignment; über `max` → `max + 1`)
  - `baueIndex(strukturen) -> Index`; nimmt nur Knochen sowie Teile und Punkte mit Ankern auf
  - `suche(index, eingabe, max = 6) -> Treffer[]`, `Treffer = {id, latein, deutsch, typ}`

**Rangfolge:** Eingabe < 2 Zeichen → leer. Dann Stufen: gleich (100) > Name beginnt mit Eingabe (80) > jedes Eingabewort ist Anfang eines Namensworts (60) > Tippfehler: jedes Eingabewort liegt innerhalb der erlaubten Distanz zum gleich langen Anfang eines Namensworts (40 − 5 × Distanz). Erlaubt: Wortlänge ≤ 3 → 0, 4–6 → 1, ≥ 7 → 2. Verglichen wird mit Latein, Deutsch, `suchbegriffe` und Abkürzungen; vorangestellte „m“, „mm“, „musculus“, „musculi“ fallen bei Eingabe und Namen weg. Gleichstand: Typ (muskel, knochen, teil, punkt), dann kürzerer Name.

- [ ] **Step 1: Failing tests**

```js
assert.equal(normalisiere("  Sitzbeinhöcker "), "sitzbeinhoecker");
assert.equal(normalisiere("Os  naviculare-Tuberositas"), "os naviculare tuberositas");
assert.equal(damerau("trochnter", "trochanter", 2), 1);
assert.equal(damerau("ab", "ba", 2), 1);
assert.equal(damerau("femur", "tibia", 2), 3);
// Index aus kleiner Beispielliste (inkl. Punkt ohne Anker)
for (const q of ["sitzbeinhöcker", "sitzbeinhoecker", "SITZBEIN", "tuber isch"]) assert.equal(suche(i, q)[0].id, "tuber-ischiadicum");
assert.equal(suche(i, "sias")[0].id, "spina-iliaca-anterior-superior");
assert.equal(suche(i, "trochnter maj")[0].id, "trochanter-major");
assert.equal(suche(i, "os navic")[0].id, "os-naviculare-r");
assert.equal(suche(i, "t").length, 0);
assert.equal(suche(i, "ungeprüft").length, 0);
assert.ok(suche(i, "os").length <= 6);
```

- [ ] **Step 2:** `npm test` → FAIL
- [ ] **Step 3: Umsetzen**, dazu das Suchfeld: `input#suche` (16 px, `role="combobox"`, `aria-controls="vorschlaege"`), Liste `#vorschlaege` (`role="listbox"`), Pfeiltasten, Enter, Escape. Jeder Vorschlag zeigt ein SVG-Symbol der Ebene, Latein fett und Deutsch klein. Auswahl → `viewer.waehle(…, {fliegen: true})` und Karte.
- [ ] **Step 4: E2E** `Tippfehler-Suche`: „trochnter maj“ tippen → erster Vorschlag „Trochanter major“ → Enter → Kartentitel „Trochanter major“
- [ ] **Step 5:** `npm test` und `npm run e2e` → PASS
- [ ] **Step 6: Commit** `feat: Suche mit Tippfehler-Toleranz`

### Task 9: Infokarte, Fehler melden, Ebenen-Leiste, Quellen

**Files:**
- Create: `app/js/karte.js`, `test-js/karte.test.mjs`
- Modify: `app/js/oberflaeche.js`, `app/index.html`, `e2e/app.test.mjs`

**Interfaces:**
- Produces:
  - `fettTeile(text) -> {text, fett}[]` (in `text.js`)
  - `karteModell(struktur, nachId: Map) -> {titel, untertitel, kern: Zeile[], mehr: Zeile[], listen: {titel, eintraege: {id, text}[]}[], hinweis, fehlerZeile}`; `Zeile = {text, fett}[]`
  - `fehlerZeile(id) -> "Fehler bei <id>: "`
  - DOM: `zeigeKarte(element, modell, {beiAuswahl(id), beiSchliessen()})`, nur `textContent`

- [ ] **Step 1: Failing tests**

```js
assert.deepEqual(fettTeile("**A:** Gluteus medius"), [{text: "A:", fett: true}, {text: " Gluteus medius", fett: false}]);
assert.equal(fehlerZeile("trochanter-major"), "Fehler bei trochanter-major: ");
// Karte eines Punkts: Titel Latein, höchstens 3 Kernzeilen, Knochen als Link
// Karte eines Knochens ohne im_skript: Hinweis „nicht im Skript“
// Liste „Knochenpunkte“ enthält nur IDs, die in nachId vorkommen
```

- [ ] **Step 2:** → FAIL
- [ ] **Step 3: Umsetzen.** Karte: Titel (Latein), darunter Deutsch, Kernzeilen fett, Knopf „mehr“ (`aria-expanded`), Listen mit Knöpfen, Knopf „Fehler melden“, Schließen-Knopf (44 px), Escape schließt. „Fehler melden“: `navigator.clipboard.writeText(zeile)` im Klick-Handler; bei Ablehnung erscheint `textarea#fehlerzeile` mit der Zeile, markiert, und dem Satz „Kopieren und im Chat einfügen.“ Ebenen-Leiste: Knopf „Ebenen“, darin „Knochen“ (Schalter) und „Durchsichtigkeit“ (Regler 0–80 %). Dialog „Quellen & Lizenzen“: Z-Anatomy (CC BY-SA 4.0), BodyParts3D (CC BY-SA 2.1 JP), three.js (MIT), Unterrichtsskripte, alle `quellen` aus `strukturen.json`, Lizenzhinweis zur Modelldatei. `window.claude?.hot` meldet die Auswahl als Zustand (`snapshot`) und stellt sie beim Neustart wieder her.
- [ ] **Step 4: E2E**
  - `Zwischenablage verweigert`: `navigator.clipboard.writeText` wirft → `#fehlerzeile` sichtbar, Wert beginnt mit „Fehler bei trochanter-major“
  - `localStorage wirft`: Getter wirft beim Zugriff → App lädt, Suche funktioniert
  - `Karte auf dem Handy`: 390 × 844 → Kartenhöhe ≤ 50 % der Fensterhöhe, nur eine Karte im DOM
  - `Quellen`: Dialog enthält „Z-Anatomy“, „BodyParts3D“ und „CC BY-SA“
- [ ] **Step 5:** `npm test`, `npm run e2e` → PASS
- [ ] **Step 6: Commit** `feat: Infokarten, Fehler melden, Ebenen und Quellen`

### Task 10: Prüfbilder und Freigabe

**Files:**
- Create: `pipeline/pruefbilder.mjs`, `docs/pruefung/stufe-1.md`
- Modify: `content/knochen.toml` (`status`)

**Interfaces:**
- Consumes: App mit `strukturen.json` aus `build_inhalte.py --alle` (per Playwright-Route statt `app/data/strukturen.json`), `__atlas.waehle`
- Produces: `build/pruefbilder/<id>.png` (links Nahansicht entlang der Oberflächennormale, rechts der ganze Knochen) und Übersichtsblätter `build/pruefbilder/blatt-NN.png` mit je 6 Bildern und Namen; dazu ein Übersichtsbild je Knochen (Benennung, Seite, Reihenfolge der Strahlen und Zehen)

- [ ] **Step 1:** Skript schreiben und laufen lassen
- [ ] **Step 2: Jedes Blatt ansehen und gegen Zusammenfassung und Lehrbuchwissen prüfen.** Passt die Lage, wird der Punkt `geprüft`. Passt sie nicht: Merkmal oder Regel korrigieren und neu rendern, oder der Punkt bleibt `ungeprüft` (dann ist er in der App nicht zu sehen). Jede Entscheidung mit Grund ins Protokoll `docs/pruefung/stufe-1.md`.
- [ ] **Step 3:** `build_inhalte.py` ohne `--alle` → `app/data/strukturen.json`; Test `test_status_gesetzt`: kein Punkt ohne Status, Anzahl sichtbarer Punkte steht im Protokoll
- [ ] **Step 4: Commit** `feat: Knochenpunkte geprüft und freigegeben`

### Task 11: Feinschliff, Leistung, Veröffentlichung

**Files:**
- Create: `README.md`, `LICENSE`, `LICENSE-DATEN.md`
- Modify: `app/index.html` (`claude:search`), `e2e/app.test.mjs`

- [ ] **Step 1: E2E `Leistung`** misst in Chromium mit Handy-Emulation (390 × 844, DPR 3, CPU-Drosselung 4×): Zeit bis zum ersten Bild und Bilder pro Sekunde beim Drehen. Ergebnis ins Protokoll. Headless-Chromium rendert per Software; die Werte sind nur ein Anhaltspunkt, die echte Messung macht der Nutzertest auf dem Handy (§17).
- [ ] **Step 2:** Alle Tests: `.venv/bin/pytest -q`, `npm test`, `npm run e2e` → PASS
- [ ] **Step 3:** README (Zweck, Daten holen, Bauen, Testen, Lizenzen), LICENSE (MIT), LICENSE-DATEN.md (CC BY-SA 4.0, Namensnennung Z-Anatomy und BodyParts3D, Hinweis auf Änderungen: Auswahl, Glättung, Quantisierung)
- [ ] **Step 4: Veröffentlichen** mit `publish_files` (alle Dateien unter `app/`, `as` = Pfad relativ zu `app/`) und einmal mit dem artifact-emulator ansehen: Handy und Laptop, hell und dunkel, Konsole leer
- [ ] **Step 5: Commit und Push** `git push -u origin claude/affectionate-heisenberg-036dd3`

## Nicht in Stufe 1

- **Einpassen auf anatomo** (§16.3): erst mit Stufe 6, wenn anatomo-Ebenen dazukommen. Bis dahin gelten Z-Anatomy-Koordinaten. Da die Pipeline alles neu erzeugt, verschiebt die spätere Transformation Modell und Anker gemeinsam.
- **Genaue Ausdehnung von Linien und Flächen**: Stufe 2, weil „Wo ist …?“ sie braucht. Bis dahin zeigt die Markierung die Lage (Hinweis in der Karte).
- **Deutsche Namen der Knochenpunkte** und **„tastbar“** außerhalb der Zusammenfassung: Stufe 2, jeweils mit Quelle zuerst im Dokument.
- **Abfrage-Modus und Fortschritt**: Stufe 2.
