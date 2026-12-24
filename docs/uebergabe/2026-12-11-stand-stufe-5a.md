# Übergabe: Stand der Bandebene (Stufe 5a), 11.12.2026

Für alle, die hier weiterarbeiten. Dieses Dokument sammelt den Stand, die nächsten Schritte, alle
Entscheidungen, die Fehler und Korrekturen beim Programmieren und die gesammelten Fakten über die Daten.

## 1. Kurzfassung

- **Projekt:** 3D-Lernatlas der unteren Extremität für die mündliche Physio-Prüfung. Eine Web-App als
  **eine einzige HTML-Datei** (läuft auch am Handy), veröffentlicht als Claude-Artefakt.
- **Fertig und veröffentlicht:** Stufe 1 (Knochen, Punkte, Suche, Karte), linkes Bein und Isolieren,
  Einzeldatei, Stufe 3a (Muskelebene, 52 Muskeln je Bein).
- **In Arbeit: Stufe 5a, die Bandebene** (Bänder, Menisken, Membranen, Schleimbeutel aus Ebene 2 der
  Zusammenfassung; 42 Einträge je Seite, 84 insgesamt).
  - Plan: fertig (`docs/superpowers/plans/2026-12-10-stufe-5a-baender.md`).
  - **Task 1 fertig:** Modifier, Kanten, Creases und Skin-Radien aus `Startup.blend` lesen.
  - **Task 2 fertig:** Modifier nachbauen (Skin, Subdivision mit Creases, Solidify) und Geometrie-Helfer.
  - **Task 3 begonnen**, aber noch **kein Code** geschrieben (Vorarbeit und Testentwurf: Abschnitt 5).
  - Tasks 4 bis 6 offen.
- **Tests:** alle grün, gemessen am 11.12.2026 beim Schreiben dieser Übergabe: pytest 150 (mit
  `Startup.blend`), `npm test` 55, `npm run e2e` 52. Seit Stufe 3a ist kein JavaScript geändert worden.
- Die Bandebene ist **noch nicht** in der App und **nicht** veröffentlicht. Das Artefakt zeigt Stand 3a.

## 2. Wo was liegt

| Was | Wo |
|---|---|
| Repo | `pauliroeder-arch/anatomie-3d`, einziger Branch `claude/affectionate-heisenberg-036dd3` (zugleich Standard-Branch, kein `main`) |
| Bauplan (Spec) | `docs/superpowers/specs/2026-12-07-3d-lernatlas-design.md` ist eine **Kopie** des Bauplan-Dokuments (unten). **Führend ist das Dokument:** Die Kopie wurde zuletzt am 08.12. ganz abgeglichen, §9 am 11.12.; die Baustand-Absätze stehen nur im Dokument. Daneben liegen die Specs der Zwischenschritte (Einzeldatei, Isolieren, linkes Bein) und der geplanten Funktion „Ausblenden“ |
| Plan Stufe 5a | `docs/superpowers/plans/2026-12-10-stufe-5a-baender.md` (Tasks, Tests, Inhaltstabelle der 42 Bänder); die früheren Pläne liegen im selben Ordner |
| Ledger 5a | `docs/uebergabe/stufe-5a-ledger.md` (Kopie; das Original liegt git-ignoriert unter `.superpowers/sdd/…`) |
| Sonden und Messdaten | `docs/uebergabe/sonden/` (Skripte und `daten/`) |
| Frühere Entscheidungen | `docs/entscheidungen-stufe-1.md`, `docs/pruefung/stufe-1.md`, `docs/pruefung/stufe-3a.md`, `docs/pruefung/stufe-3a-entscheidungen.md` |
| Recherche deutsche Namen | `docs/recherche/deutsche-namen.md` |
| Zusammenfassung (Inhalt) | Claude-Dokument „Anatomie-Modell: Untere Extremität (Zusammenfassung)“, **Tab 1 ist das Original**; `content/zusammenfassung.md` ist sein Export (Revision 29). Neue Inhalte zuerst in Tab 1, dann neu exportieren und die Kopfzeile wie bisher setzen. |
| Bauplan-Dokument | Claude-Dokument `797178da-05b0-46cf-b5b0-e9d2cc1cf64c` (Abschnitt 9 „Schwerpunkt Latein“, Absatz „Baustand“) |
| Artefakt | Slug `e76484a4-ed4d-4964-b374-49102f0145ee`, live Version `1796794884-6ec3` (Stand 3a), Lesemodus „owner“, Contract 0.2.106 |
| Blender-Datei | `daten/Startup.blend` (Z-Anatomy, git-ignoriert; Herkunft und Abruf: README „Daten holen“) |

## 3. Einrichten und Arbeitsregeln

- Einrichten wie in der README (Voraussetzungen, Daten holen, Bauen, Testen).
- **`Startup.blend` nur als Daten lesen.** Nichts aus der Datei wird ausgeführt. Skripte, die sie lesen,
  laufen mit `python -I`. `Anatomy-shortcuts.py` aus Z-Anatomy nie ausführen.
- Testbefehl (bricht ab, sobald eine Suite fehlschlägt):

  ```bash
  bash -c 'set -o pipefail; npm test 2>&1 | grep -E "^# (pass|fail)" && npm run e2e 2>&1 | grep -E "^# (pass|fail)" && .venv/bin/pytest -o addopts="" -q 2>&1 | tail -n 1'
  ```

- Kein Linter in diesem Repo (oxlint/oxfmt gehören zu einem anderen Projekt).
- Commits im Stil `feat:`, `fix:`, `docs:`; nur auf den Branch oben pushen.
- Arbeitsweise bisher: Plan aus `superpowers:writing-plans`, Ausführung mit `superpowers:executing-plans`
  (TDD: Test zuerst, rot sehen, umsetzen, grün; je Task ein Ledger-Eintrag; jede Abweichung vom Plan als
  „Ruling“ mit Begründung und Kosten). Zum Fortsetzen das Ledger zurückkopieren (siehe Kopfzeile von
  `docs/uebergabe/stufe-5a-ledger.md`) und mit Task 3 beginnen.
- Inhaltsregeln (Bauplan, für alle Stufen):
  - **Latein zuerst.** Deutsch nur mit Quelle oder wörtlich in der Zusammenfassung, sonst nur Latein.
    Keine weitere Recherche deutscher Namen (Wunsch der Nutzerin bzw. des Nutzers).
  - Jede angezeigte Angabe steht **wörtlich in der Zusammenfassung** oder hat eine eigene Quelle.
  - **Neue Inhalte zuerst ins Dokument** (Tab 1, mit Quelle), dann Export, dann App.
  - Volle Karte nur für Inhalte aus der Zusammenfassung; sonst „nicht im Skript“.
- **Einzeldatei:** `dist/index.html` höchstens 16 MiB. Von außen lädt die Seite nur von `cdn.jsdelivr.net`
  (Bibliotheken wie three.js) und von Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`). Grund für
  die Einzeldatei: Auf dem iPhone (Safari) liefert claude.ai außer der Seite selbst keine Datei des Artefakts
  aus, alles Weitere antwortet mit 403 (README „Veröffentlichen“). Ebenen außer Knochen sind beim Start aus;
  ihr Modell wird erst beim Einschalten entpackt (`ladeEbene` in `app/js/main.js`, `app/js/eingebettet.js`).

## 4. Stand der Tasks von Stufe 5a

| Task | Inhalt | Stand | Commits |
|---|---|---|---|
| Plan | Stufe 5a planen | fertig | `c290a35` |
| 1 | Modifier, Kanten, Creases, Skin-Radien lesen (`pipeline/blendfile.py`) | **fertig** | `b09ba1b` |
| 2 | Modifier nachbauen (`pipeline/modifier.py`), Geometrie-Helfer (`pipeline/geometrie.py`) | **fertig** | `773c3b4` |
| 3 | Band-Inhalte (`content/baender.toml`, `pipeline/baender.py`, `tests/test_baender.py`, `build_inhalte --baender`, zwei Zeilen in der Namenstabelle) | begonnen, kein Code | – |
| 4 | Bandmodell (`pipeline/build_baender.py`, `baender.glb`) | offen | – |
| 5 | Bandebene in Ansicht, Oberfläche, Suche und Karte | offen | – |
| 6 | Prüfbilder, Texte, README, Einzeldatei, Veröffentlichen | offen | – |
| Schluss | Prüfung des ganzen Branches, Bericht | offen | – |

Neu im Code (Tasks 1 und 2):

- `BlendFile.modifier(objekt) -> list[Modifier]`: nur fürs Rendern eingeschaltete Einträge, in
  Stapelreihenfolge. `Modifier(typ, name, werte)`; `typ` ∈ `subsurf`, `solidify`, `skin`, `hook`,
  sonst `typ<N>`. Werte: subsurf `stufen`, `art`, `rand`, `falten`; solidify `dicke`, `versatz`,
  `rand_fuellen`, `modus`.
- `BlendFile.kanten(objekt)` (m × 2), `BlendFile.falten(objekt)` (Crease 0–1 je Kante),
  `BlendFile.hautradien(objekt)` (n × 2 oder `None`). `hooks()` nutzt jetzt denselben Stapel-Leser.
- `pipeline/modifier.py`: `catmull_clark(punkte, polygone, stufen, schaerfe=None)`,
  `verdicken(punkte, polygone, dicke, versatz, rand=True)`, `haut(punkte, kanten, radien)`,
  `modellgeometrie(bf, objektname)` (wie `weltgeometrie`, aber mit Modifier-Stapel; geschlossene Ergebnisse
  zeigen nach außen, auch gespiegelt).
- `pipeline/geometrie.py`: `signiertes_volumen`, `unterhalb`, `loecher_schliessen`, `einruecken`.
- Tests: `tests/test_blendfile.py` (+6), `tests/test_modifier.py` (neu, 16), `tests/test_geometrie.py` (+1).

## 5. So geht es weiter

### Task 3: Band-Inhalte

Der Plan (Task 3) enthält die vollständige Inhaltstabelle der 42 Bänder. Vorarbeit, die schon erledigt ist:

- **Alle Z-Anatomy-Namen der Plantabelle existieren auf beiden Seiten** (Sonde `plan_pruefen.py`), auch
  `(Iliopectineal bursa).r` und `.l` mit Klammern im Namen.
- **Lateinbelege geprüft** (gegen `content/zusammenfassung.md`, nach `normal`):
  - wörtlich als ganzes Wort vorhanden: alle außer den folgenden;
  - brauchen `beleg` (steht so im Plan): Ligg. sacroiliaca interossea/posteriora
    („Ligg. sacroiliaca anteriora/interossea/posteriora“), Retinaculum patellae mediale/laterale
    („Retinacula patellae“), Lig. collaterale fibulare, Lig. cruciatum posterius, Lig. popliteum arcuatum,
    Meniscus lateralis, Lig. talofibulare posterius (jeweils die „+“-Schreibweise der Zusammenfassung);
  - brauchen **eine neue Zeile in der Namenstabelle**: Corpus adiposum infrapatellare, Aponeurosis plantaris.
- **Karten-Texte geprüft:** Alle `K:`-Texte der Plantabelle stehen wörtlich in der Zusammenfassung
  (`Zusammenfassung.enthaelt`, Sonde `plan_pruefen.py`).
- **Deutsche Namen** mit Quelle `zusammenfassung` stehen wörtlich drin: Pfannenband (Z. 15, 108, 117, 131),
  Plantaraponeurose (Z. 104 ff.), Hoffa-Fettkörper (Z. 14).
- **Gruppen-Beschriftungen** in Abschnitt 1 (Z. 12–20) stehen als `- **ISG**: …` usw. da, nach `normal`
  (entfernt `**`) also „ISG:“, „Hüfte:“, „Knie:“, „Sprunggelenke:“, „Unterschenkel:“, „Fuß:“, „Schleimbeutel:“.
  Dazwischen steht auch **„Knorpel:“** (hyaliner Gelenkknorpel, Faserknorpel). Der Plan macht daraus mit
  Absicht **keine** Gruppe: Gelenkknorpel kommt erst in 5b, und „Faserknorpel (Menisken, Symphyse)“ ist der
  Karten-Text der Menisken. Die Knie-Zeile nennt auch das Lig. meniscofemorale posterius; es fehlt in
  Z-Anatomy, darum der Hinweis beim Meniscus lateralis.
- **Etagen-Tabelle** (Kopf „Etage | Bänder | …“, Z. 114–120) liegt unter `## 2. Knochen der unteren
  Extremität` ohne eigene Unterüberschrift: `zf.tabellen("2. Knochen der unteren Extremität")` und nach
  `kopf[:2] == ["Etage", "Bänder"]` filtern. Erwartet: 4. OG Lig. metatarsale transversum profundum,
  3. OG Pfannenband und Lig. plantare longum, EG Plantaraponeurose.
- **Muskelbezüge**, berechnet mit der Regel des Plans (Latein, Deutsch oder `bezug` als ganzes Wort in der
  U- bzw. A-Zelle; Muskeln der rechten Seite aus `content/muskeln.toml`, in deren Reihenfolge; Sonde
  `plan_pruefen.py`, Ergebnis `sonden/daten/plan-pruefung.txt`). Nur diese sieben Bänder haben Bezüge:
  - Lig. sacrotuberale: Ursprung von M. gluteus maximus, M. biceps femoris, Caput longum;
  - Lig. patellae: Ansatz von M. rectus femoris, M. vastus medialis, M. vastus lateralis, M. vastus intermedius;
  - Lig. popliteum obliquum: Ansatz von M. semimembranosus;
  - Membrana interossea cruris (über `bezug` „Membrana interossea“): Ursprung von M. tibialis anterior,
    M. extensor hallucis longus, M. extensor digitorum longus, M. tibialis posterior, M. flexor hallucis longus;
  - Lig. plantare longum: Ursprung von M. flexor digiti minimi brevis, M. opponens digiti minimi;
  - Aponeurosis plantaris (über „Plantaraponeurose“): Ursprung von M. abductor hallucis,
    M. flexor digitorum brevis, M. abductor digiti minimi;
  - Lig. metatarsale transversum profundum: Ursprung von M. adductor hallucis.
- Wiederverwendbar:
  - `inhalte.latein_beleg(eintrag, zf)` prüft in dieser Reihenfolge: Latein als ganzes Wort in der
    Zusammenfassung, dann Namenstabelle, dann `beleg` wörtlich. `inhalte.deutsch_beleg(eintrag, zf)` prüft
    Deutsch. Beide lesen nur `latein`, `beleg` (optional), `deutsch`, `deutsch_quelle`; ein `Band` mit diesen
    Feldern passt, nur die Typangabe nennt bisher `Knochen | Teil | Punkt`.
  - `inhalte._kommt_vor(begriff, zelle)` prüft ganze Wörter, ohne Groß- und Kleinschreibung.
  - `muskeln.muskelzeilen(zf)` gibt „erste Zelle → `Zeile`“ zurück, mit `zeile.zellen["U"]`, `["A"]` usw.;
    ein `Muskel` hat `zeile` (dieser Schlüssel) und `seite` („rechts“ oder „links“).
- Testentwurf für `test_verstoesse_werden_gemeldet`: ein gültiges Band mit `dataclasses.replace`
  einzeln verändern (erfundenes Latein, Karten-Text nicht im Skript, Gruppe „Schulter“, Art „knochen“,
  `unterhalb` bei zwei Z-Anatomy-Namen) und je **genau eine** Meldung mit passendem Stichwort erwarten.
  Für die Gruppen-Beschriftungen in Abschnitt 1 hat `Zusammenfassung` nur die private Methode
  `_abschnitt(…)`; entweder sie im Test nutzen oder eine kleine öffentliche Methode ergänzen.

**Offener Blocker in Task 3: Quellen für die zwei neuen Namenstabellen-Zeilen.**
Die Zeilen `Corpus adiposum infrapatellare | Hoffa-Fettkörper | <Quelle>` und
`Aponeurosis plantaris | Plantaraponeurose | <Quelle>` brauchen je eine Quelle, die **vorher gelesen**
wurde. Geplant waren die DocCheck-Flexikon-Artikel `https://flexikon.doccheck.com/de/Hoffa-Fettk%C3%B6rper`
und `https://flexikon.doccheck.com/de/Plantaraponeurose`. Am 11.12.2026 antworteten beide zweimal mit
**HTTP 503**; der Inhalt ist also **nicht geprüft**. Erneut versuchen; bleibt DocCheck aus, eine andere
lesbare Quelle nehmen (z. B. Kenhub oder ein Lehrbuch-Auszug), die beide Namen zusammen nennt. Die Zeilen
kommen zuerst in Tab 1 (Tabelle „Deutsche Namen“ in „Namen und Gelenkpartner (für die 3D-App ergänzt)“,
die Links auch in Abschnitt 6), danach Export nach `content/zusammenfassung.md`.

### Task 4: Bandmodell

- Trockenlauf von `modellgeometrie` für alle 50 Objekte beider Seiten: **2,5 s, keine Fehler**
  (`docs/uebergabe/sonden/daten/modellgeometrie-trockenlauf.txt`). **96 296 Dreiecke je Seite**
  (192 592 für beide) vor `gltfpack`; `-si 0.5` behält etwa die Hälfte. Grenze laut Plan: `baender.glb`
  höchstens 1,5 MiB.
- **Drei Problemfälle** (je Seite), die der Plan-Test „signiertes Volumen > 0 je Knoten“ sonst nicht besteht:
  - Posterior sacro-iliac ligament: 3 Randkanten, 91 Kanten mit mehr als 2 Flächen, Volumen negativ
    (schon das Ausgangsnetz hat 11 solche Kanten);
  - Ligament of head of femur: offen (196 Randkanten), 28 Kanten mit mehr als 2 Flächen, Volumen negativ;
  - Anterior cruciate ligament: offen (96 Randkanten), ohne Modifier. Sein Volumen ist positiv, sagt bei
    einem offenen Netz aber nichts.
  Vorschlag: erst `geometrie.bereinigen`, dann `loecher_schliessen`, dann Ausrichtung prüfen. Bei der
  Bewertung Prüfbilder ansehen (Enden liegen im Knochen).
- **Lig. patellae:** Z-Anatomy hat kein eigenes Netz. Die vier Quadrizeps-Netze reichen unter die
  Patellaspitze. M. rectus femoris (Objekt „Rectus femoris muscle.r“) liegt bei y 370,5–915,8 mm, 259 Punkte
  unter der Spitze, dort 28 × 53 × 10 mm. Patella.r: y 423,8–464,7 mm. Ansatzfläche
  „Patellar ligament.er“: y 371,3–408,3; Ursprungsfläche „Patellar ligament.or“: y 423,8–433,8.
  Plan: Teil des Rectus femoris unter dem tiefsten Patellapunkt, Löcher schließen, 0,5 mm einrücken.
  **Achtung:** Auch die drei Vasti reichen unter die Patellaspitze (bis y 383,6 bis 398,6; 113 bis 184 Punkte
  darunter). Beim e2e-Test „außen gewinnt der Muskel“ (Task 5) prüfen, welcher Muskel vorne auf der Mitte
  des Lig. patellae wirklich zuerst getroffen wird. Messwerte: `sonden/daten/lig-patellae.txt`.
- Ein Knoten je ID; Teile eines Eintrags werden ein Netz (z. B. Lig. deltoideum aus drei Objekten).

### Tasks 5 und 6

Wie im Plan. Zu beachten:

- Prüfen, ob die Materialien der Ebenen einseitig sind (`side`). Offene Flächen wären von hinten
  unsichtbar; nach Task 4 sollten alle Bandnetze geschlossen sein.
- Durchscheinende Schleimbeutel (Deckkraft 0,45) dürfen Knochenpunkte dahinter nicht verdecken
  (`#markerFrei`), müssen selbst aber antippbar bleiben.
- In Task 6 den alten Text „geglättet“ im Quellen-Dialog korrigieren (Kleinigkeit aus 3a).

## 6. Entscheidungen (Rulings) mit Kosten

Beim Planen (Stufe 5a):

- **Umfang:** die Strukturen aus Ebene 2 der Zusammenfassung, 42 je Seite. Nicht in 5a: Verlauf und
  Funktion mit Quelle (5b), Gelenkkapseln, Knorpel, Bandscheiben, Bänder außerhalb der Zusammenfassung,
  Retinacula am Sprunggelenk (kommen mit dem Faszien-Schalter in 3b).
- **Modifier nachbauen** statt eigene Glättungswerte zu erfinden.
- **Lig. patellae** aus dem M. rectus femoris unter der Patellaspitze schneiden.
- **Zusammengelegt:** Lig. iliofemorale (2 Teile), Lig. collaterale tibiale (2), Lig. deltoideum (3 von 4),
  Lig. bifurcatum (2), Syndesmosis tibiofibularis (3 Bänder), Ligg. collateralia (Zehengrund- und
  Zehengelenke), Ligg. plantaria (ebenso).
- **Fehlen in Z-Anatomy:** Lig. meniscofemorale posterius, der vordere tibiotalare Anteil des Lig. deltoideum;
  die Karten sagen es.
- `gltfpack` beginnt bei `-si 0.5`; ändern nur mit Begründung nach Prüfbildern.

Task 1:

- **Zusätzlich `falten()` und der Subsurf-Wert `falten`.** Alle 88 Subsurf-Modifier der Kandidaten
  (44 je Seite) haben `flags = 20` (UseCrease + ControlEdges); 952 Kanten der rechten Kandidaten haben Creases, bei Menisken,
  Labrum, Lig. capitis femoris, Lig. transversum genus, Hoffa-Fettkörper, Lig. sacrotuberale und Ligg.
  plantaria auch im Inneren. Kosten, falls falsch: keine beim Lesen; ohne Creases wären Menisken und Labrum
  rund statt keilförmig.

Task 2:

- **Creases nach OpenSubdiv** (Schärfe = 10 · Crease², sinkt je Stufe um 1; Kantenpunkt anteilig unter 1;
  Punktregel glatt/Falte/Ecke, beim Übergang gemischt). Kosten, falls falsch: Menisken, Labrum und
  Lig. sacrotuberale weichen leicht von Blender ab.
- **Solidify-Schalen wie Blender:** Die Schale auf `ofs_neu` (Punkte 0…n−1) behält den Umlauf, die auf
  `ofs_alt` (n…2n−1) ist umgekehrt. Nur so zeigen beide nach außen. Kosten, falls falsch: keine, der
  Volumentest legt es fest.
- **Creases überstehen Solidify** (auf beide Schalen kopiert; `crease_inner/outer/rim` sind überall 0).
  Dadurch behalten Solidify→Subsurf-Objekte (Retinacula patellae, Schleimbeutel) scharfe Plattenkanten.
  Kosten, falls falsch: Kanten etwas runder oder schärfer.
- **„Use Limit Surface“ nicht nachgebaut** (in Blender vermutlich an): Die Punkte bleiben die
  Kontrollpunkte der letzten Stufe. Unterschied geschätzt bis etwa 0,5 mm (nicht gemessen).
  Kosten, falls falsch: Bänder um Bruchteile eines Millimeters voller als in Blender.

## 7. Fehler, Fehlversuche und Korrekturen beim Programmieren

Stufe 5a:

- **Objekt-Liste brach ab** bei „Mucosa of stomach“ (`ValueError: keine Punkte gefunden`). Fix in der
  Sonde: Fehler abfangen, Punktzahl −2 eintragen.
- **scipy fehlt** in der Umgebung (trimesh ist da). Zusammenhangskomponenten deshalb mit einem kleinen
  Union-Find in numpy gezählt.
- **`KeyError: Patellar ligament.r`**: Das Objekt gibt es nicht. Ursache: Das Lig. patellae ist Teil der
  Quadrizeps-Netze; es gibt nur die Flächen-Objekte `.er`/`.or`. Daraus entstand die `unterhalb`-Lösung.
- **Falsche Typnummer in einer frühen Sonde:** Skin stand dort als 41 (das ist Remesh). Richtig ist **42**;
  `MODIFIER_TYPEN` in `blendfile.py` nutzt 42, der Test mit der Zona orbicularis bestätigt es.
- **Plan-Lücke:** Creases kamen im Plan nicht vor. Beim Prüfen der Flags in Task 1 gefunden (siehe
  Entscheidungen). Blender-Quelltext dazu gelesen: `crease_to_sharpness(c) = c · c · 10` (wörtlich aus
  `source/blender/blenkernel/intern/subdiv_inline.hh`), `SUBSURF_BOUNDARY_SMOOTH_ALL = 0`,
  `eSubsurfModifierFlag_UseRecursiveSubdivision = 1 << 6` (wörtlich aus `DNA_modifier_types.h`).
  Nicht wörtlich bestätigt: dass `use_limit_surface` die Verneinung dieses Flags ist (die Datei
  `rna_modifier.cc` war zu lang zum Lesen).
- **Plan-Mehrdeutigkeit:** „neue Schale mit umgekehrtem Umlauf“ beim Solidify. Wörtlich genommen wäre der
  Körper innen nach außen. Geklärt über Blenders Logik (siehe Entscheidungen).
- **Eigener Testfehler, vor der Umsetzung korrigiert:** Der erste Entwurf von
  `test_cc_falten_werden_weitergegeben` erwartete den Punkt (0, 0, 0,25). Das ist falsch, weil die Ecke
  (0, 0, 0) schon in Stufe 1 glatt nach (2/9, 2/9, 2/9) wandert. Richtig: Kindkanten-Mitte
  (1/9, 1/9, 13/36) und Falte (1/18, 1/18, 0,5).
- **DocCheck nicht erreichbar** (HTTP 503, zweimal je Seite): Quellen für die Namenstabelle noch offen.
- **Arbeitsordner der Shell springt** gelegentlich nach `/home/user` zurück: immer absolute Pfade oder
  `cd /home/user/anatomie-3d && …` benutzen.
- **Falscher Objektname in der Sonde `lig_patellae.py`** (erster Lauf, `KeyError: 'Patellar ligament.o.r'`):
  Die Flächen-Objekte heißen `Patellar ligament.or`, die Seite hängt ohne zweiten Punkt an `.o`/`.e`.
- **Diese Übergabe selbst gegengeprüft** (11.12.): Der erste Entwurf enthielt Angaben aus dem Gedächtnis, die
  beim Prüfen gegen Code und Messdaten nicht stimmten und korrigiert sind: ein Solidify-Versatz −1 (gibt es
  nicht), ein wörtlicher Safari-Fehlertext (nicht belegt), 17 statt 16 Tests in `test_modifier.py`, eine
  unvollständige Muskelliste der Membrana interossea (M. flexor hallucis longus fehlte), geschätzte statt
  gemessene Punktzahlen. Alle Zahlen hier stammen jetzt aus den Sonden oder aus `pytest`.

Frühere Stufen (Details in den Dokumenten unter `docs/pruefung/` und im Git-Verlauf):

- **iPhone:** In Safari liefert claude.ai außer der Seite selbst keine Datei des Artefakts aus, alles Weitere
  antwortet mit 403; die nachgeladenen Modelle kamen also nicht an. Lösung: **Einzeldatei**, Modelle als
  gzip und Base64 eingebettet (`scripts/einzeldatei.mjs`; Begründung in README „Veröffentlichen“ und
  `docs/superpowers/specs/2026-12-08-einzeldatei-design.md`).
- Stufe 3a: Nach einer Auswahl ließ sich kein anderer Muskel mehr antippen. Behoben in `1fae563`.
- Kleinigkeiten aus 3a, bewusst aufgeschoben: Der Quellen-Text nennt das Modell „geglättet“ (gilt nur für
  Knochen; Fix in 5a Task 6). Sehr alte Browser ohne `DecompressionStream` sehen nur eine allgemeine
  Fehlermeldung. Warnung `MODULE_TYPELESS_PACKAGE_JSON` beim Testen. Alter, ungenutzter Asset-Blob im
  Artefakt.
- **Nicht bestätigt:** Ob Stufe 3a auf dem iPhone der Nutzerin bzw. des Nutzers läuft, wurde nie
  zurückgemeldet. In der eigenen Prüfung startet die Seite ohne Fehler, die 3D-Ansicht ließ sich dort
  aber nicht anzeigen (kein WebGL in der Prüfumgebung).

## 8. Gesammelte Fakten

### Z-Anatomy (`Startup.blend`)

- 7184 Objekte (Liste: `docs/uebergabe/sonden/daten/objekte-startup-blend.txt`).
- Endungen, soweit hier gebraucht: `.r`/`.l` Seiten; `.or`/`.ol` Ursprungs- und `.er`/`.el` Ansatzflächen
  (z. B. `Patellar ligament.or`, ohne zweiten Punkt); `.g` (kein Netz) und `.j` (Netz mit 2 Punkten) bei
  Markern.
- 46 der 50 Objekte sind **grobe Grundformen** (4 bis 240 Punkte, Median 30), die erst ihre Modifier zur
  Form machen:
  - **Subsurf** Catmull-Clark, Render-Stufen 2 (Schleimbeutel 1), Randglättung „All“, `flags = 20`.
  - **Solidify** einfach, `flag = 1` (nur Rand füllen; kein Even, Flip oder NoShell). Je Seite: Dicke
    0,5 mm mit Versatz 1 (22 Objekte) oder 0,5 (11), Dicke 1 mm (3) und 2 mm (3) mit Versatz 0.
    `offset_clamp` und `crease_inner/outer/rim` sind überall 0.
  - **Reihenfolge** meist Subsurf→Solidify; Solidify→Subsurf bei Retinacula patellae und Schleimbeuteln.
  - Plantar aponeurosis: Solidify mit `mode = 6` (Rendern an, Ansicht aus); zählt.
  - **Skin** nur bei der Zona orbicularis: 36 Punkte, keine Flächen, 36 Kanten als geschlossener Ring
    (jeder Punkt Grad 2), Radien 0,53 mm, dann Subsurf Stufe 2.
  - Ohne Modifier: Lig. cruciatum anterius (840 Punkte, offen), Lig. cruciatum posterius (396, geschlossen),
    Membrana interossea cruris (6321 Punkte, 12 642 Dreiecke, geschlossen), Lig. plantare longum (1741,
    3486 Dreiecke, geschlossen).
  - Vollständig: `docs/uebergabe/sonden/daten/stapel.txt`, `details.txt`, `flags.txt`, `falten.txt`.
- **Creases** (`sonden/daten/falten.txt`): 36 der 50 Objekte haben welche, meist 1,0 auf Randkanten.
  Im Inneren: Menisken (35 bzw. 45 Kanten, alle 1,0), Labrum (106, 1,0), Lig. capitis femoris (6 von 38),
  Lig. transversum genus (14 von 18; Werte 1,0 und 0,54), Hoffa-Fettkörper (14 × 0,31), Lig. sacrotuberale
  (15: 6 × 0,36 und 9 × 0,37), Ligg. plantaria der Zehengrundgelenke (6 von 66; Werte teils unter 1, ab 0,37).
  Die Seitenbänder der Zehengelenke haben 0,93 auf Randkanten. Keine Vertex-Creases.
- Weltmaßstab überall 1, außer bei den Teilen des Lig. collaterale tibiale (y 1,207). Modifier wirken in
  lokalen Koordinaten, danach die Weltmatrix (auch die Dicke wird mit skaliert, wie in Blender).
- Alle 50 Kandidaten haben einen `.l`-Zwilling. `modellgeometrie` dreht die Flächen um, wenn die
  Weltmatrix spiegelt (Determinante < 0), damit auch links alles nach außen zeigt.
- Kanten mit mehr als zwei Flächen schon im Ausgangsnetz: Posterior sacro-iliac ligament 11,
  Ligament of head of femur 7. N-Ecke kommen vor.
- „Medial collateral ligament of ankle“ und „Tibiofibular syndesmosis“ gibt es nur als Marker (`.g` ohne
  Netz, `.j` mit 2 Punkten), nicht als Band-Netz. Darum setzt der Plan Lig. deltoideum und Syndesmosis
  tibiofibularis aus ihren Einzelbändern zusammen.

### Blender-Format (Datei-Version dieser `Startup.blend`)

- CustomData-Typen: `CD_MVERT = 0`, `CD_MEDGE = 3`, `CD_MPOLY = 25`, `CD_MLOOP = 26`, `CD_CREASE = 30`
  (in `edata`, float je Kante), `CD_PAINT_MASK = 34`, `CD_MVERT_SKIN = 36` (`radius[3]`, `flag`; 16 Byte),
  `CD_PROP_BOOL = 50` (`sharp_edge`).
- `MEdge`: `v1`, `v2` (int), `crease`, `bweight` (char), `flag` (short); 12 Byte. Bei allen 36 Kandidaten
  mit Creases enthalten `crease` (÷ 255) und `CD_CREASE` dieselben Werte.
- Modifier-Typnummern: Subsurf 1, Hook 9, Solidify 33, Remesh 41, Skin 42.
- `ModifierData.mode`: Wert 1 Ansicht, **2 Rendern**, 4 Bearbeiten (Kandidaten: 7; Solidify der
  Plantar aponeurosis: 6).
- SubsurfModifierData: `subdivType` (0 = Catmull-Clark), `levels`, `renderLevels`, `flags`
  (4 ControlEdges, 16 UseCrease, 64 UseRecursiveSubdivision; hier überall 20), `boundary_smooth` (0 = All).
- SolidifyModifierData: `offset` (Dicke), `offset_fac` (Versatz), `flag` (Bit 0 Rand füllen),
  `mode` (char, 0 = einfach), `offset_clamp`, `crease_inner/outer/rim`.
- Solidify in Blender: `ofs_orig = −(1 − offset_fac)/2 · offset`, `ofs_new = offset + ofs_orig`; der erste
  Punktsatz bekommt `ofs_new`, die kopierten Flächen werden umgedreht. Unser Nachbau nimmt die Normalen aus
  `geometrie.punktnormalen` (gewichtet mit Fläche × Winkel); Blenders genaue Gewichtung ist nicht geprüft.

### Zusammenfassung und App

- Wörtliche Stellen für die Bandkarten: siehe Abschnitt 5 und die Plantabelle (Task 3).
- App-Aufbau (für Task 5): Ebenen sind Gruppen in `viewer.ebenen`; `#nimmEbene(name, gruppe, {sehnen})`
  setzt die Farben (Knochen `0xdccfb2`, Muskel `0x9e3b35`, Sehne `0xd9d5ca`) über
  `ebenenMaterial(grund, farbe, rauheit)`; `#materialien()` rechnet die Deckkraft aus Durchsicht und Fokus.
  `waehle`, `#markiere` und `#rahmenVon` in `viewer.js` sowie `sichtbarVon` in `isolieren.js` prüfen
  `typ === "knochen" || typ === "muskel"`; der Plan ersetzt das durch ein gemeinsames `EIGENES_NETZ` mit `"band"`. `main.js`: `anzeige`, `durchsicht`, `ladeEbene(name)`, `aeussereEbene()`.
  `oberflaeche.js`: `EBENEN`, `EBENEN_NAMEN`, `ebenenSymbol`. `suche.js`: `VORSATZ`, `TYPRANG`.
  `karte.js`: `KERN_MAX = 3`. `isolieren.js`: `sichtbarVon`. `modell.js`: `MODELLE`;
  `scripts/einzeldatei.mjs` bettet jeden Eintrag von `MODELLE` automatisch ein.
- Größen (Stand 3a): `app/models/knochen.glb` 4 178 772 B, `muskeln.glb` 2 481 300 B,
  `dist/index.html` 6 280 685 B (Grenze 16 MiB).

## 9. Offene Punkte

1. Quellen für die zwei Namenstabellen-Zeilen (DocCheck 503, siehe Task 3).
2. Tasks 3 bis 6 und die Schlussprüfung von Stufe 5a.
3. Rückmeldung, ob Stufe 3a auf dem iPhone läuft.
4. Später, nicht in 5a:
   - **Ausblenden** (geplant am 11.12.2026, nach 5a und vor 3b): bestimmte Muskeln entfernen, damit die darunter
     liegenden frei liegen; Spec `docs/superpowers/specs/2026-12-11-ausblenden-design.md`;
   - **3b:** Ursprungs- und Ansatzflächen am Knochen, lateinische Synonyme und Gruppennamen in der Suche
     (z. B. M. peroneus longus → M. fibularis longus, Tendo Achillis → Tendo calcaneus, M. quadriceps
     femoris, M. triceps surae, Pes anserinus), Abkürzungen wie FHL und EDL, Faserbild,
     Faszien-Schalter mit den Retinacula am Sprunggelenk, Mm. lumbricales (Modell zeigt nur einen von vier);
   - **5b:** Verlauf und Funktion der übrigen Bänder mit Quelle (erst ins Dokument), Gelenkkapseln,
     Knorpel, Bandscheiben, weitere Bänder.

## 10. Nachtrag (11.12.2026): Sehnen in der Muskelebene

Auf Wunsch der Nutzerin bzw. des Nutzers nach dieser Übergabe ergänzt, außerhalb der Stufe-5a-Tasks, auf
Branch `claude/gallant-sagan-os2tg2` (von `b98a9ea` abgezweigt) und veröffentlicht: Artefakt-Version
`1796981658-3d5e` (Stand 3a mit Sehnen). Die Tabelle in Abschnitt 2 nennt noch die Version davor.

- **Fakt:** Z-Anatomy färbt die Sehnen der Muskeln über ein eigenes Material je Fläche (`MATendon`, Name
  „Tendon“) neben dem Muskelmaterial (z. B. „Biarticular“, „Flexion“). Keine Objekt-Materialien
  (`Object.matbits`) bei den Muskeln. 37 Muskeln je Seite haben Sehne und Bauch; ohne Sehnenflächen u. a.
  M. gluteus maximus, M. gluteus minimus, M. piriformis, M. quadratus femoris und die meisten kurzen Fußmuskeln.
- **Code:**
  - `BlendFile.flaechenmaterial(objekt)`: Materialname je Polygon (ohne „MA“).
  - `zanatomy.sehnenanteil(bf, name)`: je Punkt der Anteil angrenzender Flächen mit „Tendon“ (0 bis 1).
  - `geometrie.bereinigen(punkte, dreiecke, *je_punkt)`: nimmt weitere Werte je Punkt mit.
  - `build_muskeln.baue_muskeln` liefert `(ID, Punkte, Dreiecke, Sehnenanteil)`; `schreibe_glb` schreibt
    einen vierten Eintrag als COLOR_0 (grau, Rot = Anteil). gltfpack behält COLOR_0, nur bei reinen Sehnen
    (überall weiß) nicht; die färbt die App wie bisher über `sehne`.
  - `viewer.js`: `ebenenMaterial(grund, farbe, rauheit, { sehnenanteil })` mischt die Grundfarbe nach
    `vColor.r` zur Sehnenfarbe und die Rauheit zu 0,4. Das `#include <color_fragment>` wird dabei ganz ersetzt
    (die Punktfarbe färbt nie direkt). Reine Sehnen haben jetzt ebenfalls Rauheit 0,4 statt 0,55.
- **Für Stufe 5a wichtig:** Die Quadrizeps-Netze unter der Patella sind Sehnenflächen und erscheinen jetzt
  schon silbrig-weiß. Das geplante Lig. patellae (Task 4, aus dem Rectus femoris geschnitten) liegt genau dort.
- **Größen:** `app/models/muskeln.glb` 2 812 440 B (vorher 2 481 300), `dist/index.html` 6 301 551 B.
- **Tests:** pytest 156 (+8), `npm test` 55, `npm run e2e` 53 (+1: „Muskeln: Sehnen silbrig-weiß, Muskelbauch rot“).

## 11. Nachtrag (11.12.2026): Sehne des M. rectus femoris über der Patella

Rückmeldung der Nutzerin bzw. des Nutzers: Der Rectus femoris lief unter der Patella; sein sehniger Anteil
gehört über die Patella gespannt. Gleicher Branch wie Abschnitt 10; veröffentlicht als Artefakt-Version
`1796983898-6f9e`.

- **Befund (Sonde):** Z-Anatomy führt die Sehne durch und hinter die Patella. In Patellahöhe liegen von
  495 Punkten des Rectus femoris 245 in der Patella, 111 dahinter, 119 daneben, 20 davor. Zusammenfassung,
  Abschnitt 2: Patella „eingelagert in Quadricepssehne“.
- **Code:**
  - `muskeln.toml`: neues Feld `ueber` (Z-Anatomy-Knochen mit `.r`, links gespiegelt); bisher nur
    `rectus-femoris-r` mit `["Patella.r"]`. `pruefe_muskeln` verlangt `.r`.
  - `geometrie.ueber_legen(punkte, dreiecke, hindernis_p, hindernis_d, nach, abstand, dicke, weite, radius)`:
    verschiebt nur entlang `nach` (+z), nie zurück. (1) Auflage: jeder Punkt mit dem Knochen auf seiner
    Geraden kommt `abstand` + λ·`dicke` vor dessen Vorderfläche (λ = Lage in der Sehnenschicht, 0 hinten,
    1 vorn, `lage_im_netz`). (2) Übergang: Verschiebung der übrigen Punkte bis `weite` daneben harmonisch
    (Jacobi). (3) Mulden der Vorderfläche durch morphologisches Schließen mit einem Paraboloid vom
    Halbmesser `radius` überbrückt; Punkte mit Normale nach vorn kommen genau auf die geschlossene Fläche.
    Werte in `build_muskeln.UEBER`: 1 mm, 2 mm, 3 cm, 10 cm.
  - `geometrie.strahltreffer` (Möller-Trumbore, blockweise), `geometrie.lage_im_netz`.
  - `punktnormalen(…, nach_flaeche=…)`: diese Punkte nach Fläche statt nach Winkel gewichtet.
    `baue_muskeln` liefert dafür einen fünften Eintrag je Teil (verschobene Punkte); `schreibe_glb` reicht
    ihn durch. Grund: Flachgedrückte Stufendreiecke haben fast 180° an einer Ecke und machten nach Winkel
    dunkle Flecken auf der Platte. Für alle Muskeln nach Fläche wären die Faserrillen der übrigen Sehnen
    flauer geworden (verglichen auf Prüfbildern), deshalb nur dort.
- **Fehlversuche (nicht wiederholen):**
  - „Zelt“ (Boden fällt mit fester Steigung vom Knochen ab): Stufe am Patellarand.
  - Nur harmonischer Übergang: V-Kerbe über der Patellabasis (bis 4,8 mm), weil die Sehne dort in
    Z-Anatomy abtaucht und die Basis nach hinten gewölbt ist.
  - Hebung nach der Normalen statt nach der Lage in der Schicht: Zacken, weil die Sehnenoberfläche
    Längsrillen hat.
  - Vorderschicht „nur nach vorn glätten“: neue Dellen auf der Platte.
- **Rest:** Am Patellaoberrand bleibt eine feine Haarlinie. Dort hat schon das Z-Anatomy-Netz eine Stufe
  (fast senkrechte Flächen, wo die Sehne in die Basis taucht); nur in z verschoben bleibt deren Lage in der
  Draufsicht. Ganz weg nur mit Neuvernetzen. Sichtbare, nach hinten gekehrte Fläche im verschobenen Bereich:
  5,5 mm² (vorher im selben Bereich 6,1 mm²).
- **Für Stufe 5a wichtig:**
  - Task 4 (Lig. patellae aus dem Rectus femoris unter der Patellaspitze schneiden) muss aus dem
    **verschobenen** Netz schneiden (nach `ueber_legen`), sonst passt es nicht mehr: bis 3 cm unter der
    Patella ist die Sehne jetzt nach vorn gehoben.
  - Die drei Vasti laufen in Z-Anatomy ebenfalls hinter der Patella (in Patellahöhe dahinter: intermedius
    194, medialis 115, lateralis 93 Punkte). Noch nicht geändert; mit `ueber` möglich, erst nachfragen.
- **Tests:** pytest 163 (+7, u. a. `test_rectus_femoris_sehne_liegt_ueber_der_patella`: jeder Punkt vor der
  Patella mit 1 mm Abstand, keine Kerbe über 2 mm zwischen ihrem vordersten Punkt und 3 cm darüber),
  `npm test` 55 (Texttest: Seite und LICENSE-DATEN nennen die Änderung), `npm run e2e` 54 (+1: „Muskeln: Die
  Sehne des M. rectus femoris liegt über der Patella“, gegen das alte Modell rot).
- **Größen:** `app/models/muskeln.glb` 2 812 452 B, `dist/index.html` 6 302 014 B.
