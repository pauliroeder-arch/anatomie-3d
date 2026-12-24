# Stufe 6a: Skelett obere Extremität und Rumpf – Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Knochen und Knochenpunkte von Schultergürtel, Arm, Hand, ganzer Wirbelsäule und Brustkorb im Lernatlas, mit Karten aus der erweiterten Zusammenfassung.

**Architecture:** Wie Stufe 1: Texte in der Zusammenfassung (Claude-Dokument Tab 1 → `content/zusammenfassung.md`), Einträge in `content/knochen.toml`, Geometrie und Anker aus Z-Anatomy (`pipeline/build_knochen.py`, `merkmal_anker` über die Beschriftungslinien `<Merkmal>.j`), Prüfbilder je Punkt, dann `app/data/strukturen.json` und `app/models/knochen.glb`.

**Tech Stack:** Python 3 + numpy (Pipeline, pytest), gltfpack, three.js, node:test, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-14-stufe-6a-skelett-design.md` (bindend).

## Global Constraints

- **Karten nur aus der Zusammenfassung.** Neue Texte kommen aus DocCheck Flexikon (`flexikon.doccheck.com`) oder Wikipedia (`de.wikipedia.org`), **vorher gelesen**, mit Link je Knochen; der neue Abschnitt sagt oben: „Aus Nachschlagewerken zusammengestellt (Skript obere Extremität/Rumpf fehlt).“
- **Latein zuerst**, deutsch mit Quelle (`deutsch_quelle`), wie bisher.
- **Neue Regionen:** `Schultergürtel`, `Oberarm`, `Unterarm`, `Hand`, `Brustkorb`; `Wirbelsäule` gilt auch für C1–Th11.
- **Seitengröße ≤ 12 MB** (bisher 6 MB für iOS < 26.2; das Gerät ist aktualisiert). Keine neuen Abhängigkeiten.
- **Quiz:** neue Knochen und Punkte kommen automatisch in den Vorrat der Knochen-Ebene.
- Python immer `.venv/bin/python -I`; Conventional Commits auf Deutsch mit den Trailer-Zeilen der Sitzung; keine Modellnamen in Code und Doku. Texte nur per `textContent`.

## Review Focus

1. **Gleichnamige Punkte an Bein und Arm** (Epicondylus medialis/lateralis, Caput, Tuberositas): Suche und Quiz müssen sie unterscheiden (Knochen in der Karte, Name eindeutig, z. B. „Epicondylus medialis humeri“). → Task 3.
2. **Startansicht:** Mit Armen und Rumpf passt das ganze Modell auf Handy und Desktop ins Bild. → Task 5.
3. **Linke Seite** jedes neuen Knochens ist das Spiegelbild der rechten. → Task 4.
4. **Kleine Handknochen** bleiben antippbar (Tipp-Ziel auf dem Handy). → Task 5.
5. **Bestehende Bein-Karten** ändern sich nicht. → Task 3/4 (alte Tests bleiben grün).

## Wellen

| Welle | Task | Wo |
|---|---|---|
| 1 | 1 Text-Entwurf des neuen Abschnitts (Recherche) | Chat |
| 2 | 2 Abschnitt ins Dokument, Export | hier |
| 3 | 3 Einträge in `knochen.toml` | Chat |
| 4 | 4 Geometrie, Anker, Prüfbilder | hier |
| 4 | 5 App: Startansicht, Größe, Suche | Chat |
| 5 | 6 Veröffentlichen | hier |

---

### Task 1: Text-Entwurf „Knochen der oberen Extremität und des Rumpfes“

**Files:** Create `docs/inhalte/6a-knochen-entwurf.md`

- [ ] Für jeden Knochen und Punkt der Spec die DocCheck- oder Wikipedia-Seite **lesen** und daraus knappe Zeilen im Stil von Abschnitt 2 der Zusammenfassung schreiben (Grundbegriffe, je Knochen eine Liste der Knochenpunkte mit deutschen Namen in Klammern, wo die Quelle sie nennt, Merkhilfen nur, wo die Quelle sie stützt).
- [ ] Gliederung: **Grundbegriffe** (Schultergürtel, Brustkorb, Abschnitte der Wirbelsäule, Costae verae/spuriae/fluctuantes) · **Clavicula** · **Scapula** · **Humerus** · **Radius** · **Ulna** · **Hand** (Ossa carpi mit Merksatz nur mit Quelle, Ossa metacarpi, Phalanges) · **Wirbelsäule** (Atlas, Axis mit Dens axis, C3–C7 mit Vertebra prominens, Brustwirbel) · **Brustkorb** (Sternum mit Manubrium, Corpus, Proc. xiphoideus, Incisura jugularis, Angulus sterni; Costae).
- [ ] Tabelle **Gelenke** (Latein, Deutsch, Partner): Art. sternoclavicularis, acromioclavicularis, humeri, cubiti (humeroulnaris, humeroradialis, radioulnaris proximalis), radioulnaris distalis, radiocarpalis, mediocarpalis, carpometacarpalis pollicis, metacarpophalangeae, interphalangeae manus, Art. atlantooccipitalis/atlantoaxialis, Wirbelbogengelenke, Artt. costovertebrales, sternocostales.
- [ ] Tabelle **Deutsche Namen** (Latein | Deutsch | Quelle-Link) für jeden Knochen und Punkt mit deutschem Namen.
- [ ] Liste **Quellen** (Titel, URL) aller gelesenen Seiten.
- [ ] Commit `docs: Entwurf Knochen obere Extremität und Rumpf`.

### Task 2: Abschnitt ins Dokument (hier)

- [ ] Den Entwurf prüfen (Stichproben gegen die Quellen), als neuen **Abschnitt 2b** in Tab 1 des Claude-Dokuments einfügen (nach Abschnitt 2), Quellen in Abschnitt 6 ergänzen, Tab 1 exportieren → `content/zusammenfassung.md`. Alle Python-Tests grün (Bein-Inhalte unverändert). Commit `docs: Zusammenfassung um obere Extremität und Rumpf erweitert`.

### Task 3: Einträge in `content/knochen.toml`

**Files:** Modify `content/knochen.toml`, `pipeline/inhalte.py` (Regionen), Tests `tests/test_inhalte.py`

**Interfaces:**
- Knochen (Z-Anatomy-Name → ID, `.r` rechts, links Zwilling): `Clavicle` → `clavicula`, `Scapula` → `scapula`, `Humerus` → `humerus`, `Radius` → `radius`, `Ulna` → `ulna`, `Scaphoid bone` → `os-scaphoideum`, `Lunate bone` → `os-lunatum`, `Triquetrum bone` → `os-triquetrum`, `Pisiform bone` → `os-pisiforme`, `Trapezium bone` → `os-trapezium`, `Trapezoid bone` → `os-trapezoideum`, `Capitate bone` → `os-capitatum`, `Hamate bone` → `os-hamatum`, `First…Fifth metacarpal bone` → `os-metacarpi-1…5`, `Proximal/Middle/Distal phalanx of first…fifth finger of hand` → `phalanx-proximalis-manus-1…5` usw. (Daumen ohne Media), `First…Eleventh rib`, `Twelfth rib`? (Namen prüfen) → `costa-1…12`; unpaarig: `Atlas (C1)` → `vertebra-c1`, `Axis (C2)` → `vertebra-c2`, `Vertebra C3…C7` → `vertebra-c3…c7`, `Vertebra T1…T11` → `vertebra-th1…th11`, `Manubrium of sternum`, `Body of sternum`, `Xiphoid process` → ein Knochen `sternum` (mehrere Objekte) oder drei Teile, nach Muster von `os-coxae`.
- Punkte mit Merkmal (`anker = [{ merkmal = "…" }]`, Name ohne `.j`): Acromion, Spine of scapula, Coracoid process, Glenoid fossa, Supraglenoid tubercle, Infraglenoid tubercle, Medial/Lateral border of scapula, Superior/Inferior angle of scapula, Supraspinous/Infraspinous/Subscapular fossa, Acromial end, Sternal end, Head of humerus, Anatomical neck of humerus, Surgical neck of humerus, Greater tubercle, Lesser tubercle, Intertubercular sulcus, Crest of greater/lesser tubercle, Deltoid tuberosity, Medial/Lateral epicondyle of humerus, Groove for ulnar nerve, Capitulum of humerus, Trochlea of humerus, Olecranon fossa, Head of radius, Radial tuberosity, Radial styloid process, Olecranon, Coronoid process of ulna, Tuberosity of ulna, Head of ulna, Ulnar styloid process, Tubercle of scaphoid bone, Hook of hamate bone, Dens axis, Sternal angle. Ohne Merkmal mit Regel `extrem`: Vertebra prominens (C7, nach hinten), Incisura jugularis (Manubrium, nach oben). Sulcus nervi radialis entfällt (kein Merkmal).
- Gleichnamige Punkte bekommen eindeutige Namen (Review Focus 1), z. B. `Epicondylus medialis humeri`, `Caput radii`, `Caput ulnae`, `Caput humeri`.
- [ ] **Tests zuerst:** neue Knochenzahl (je Seite + unpaarig) im Test; `pruefe(...) == []` mit der neuen Zusammenfassung; „Epicondylus medialis humeri“ und „Epicondylus medialis femoris“ sind verschiedene Einträge; `test_zanatomy_namen_existieren` (Fixture `blend`, ohne `daten/` übersprungen). Status der neuen Punkte `ungeprüft`.
- [ ] Run → FAIL; umsetzen; ohne `build/anker.json` den Bau nicht laufen lassen. Commit `feat: Knochen und Punkte von Arm und Rumpf (Inhalte)`.

### Task 4: Geometrie, Anker, Prüfbilder (hier)

- [ ] `build_knochen.py` neu (Knochen + Anker), Prüfbilder je neuem Punkt (`pipeline/pruefbilder.mjs`), sichten, Status `geprüft` setzen, `build_inhalte.py --anker build/anker.json`, `npm run modell`. Protokoll `docs/pruefung/stufe-6a.md`. Tests: linke Seite Spiegelbild (1 mm), alle Python-Tests grün. Commit `feat: Skelett obere Extremität und Rumpf`.

### Task 5: App (Chat)

**Files:** Modify `app/js/viewer.js` (Startansicht), `scripts/einzeldatei.mjs` (`IOS_GRENZE` → `GROESSEN_GRENZE = 12_000_000` und Test), `app/js/suche.js` (falls nötig), Tests `test-js/*.test.mjs`, `e2e/app.test.mjs`

- [ ] **Tests zuerst:** e2e Startansicht: alle Knochen-Netze liegen im Bild (Desktop 1280×800 und Handy 390×844); e2e: Tipp auf `os-pisiforme-r` (vergrößert, Knochen-Ebene) wählt ihn; Einheit Suche: „Epicondylus medialis“ zeigt beide (humeri und femoris), „Epicondylus medialis humeri“ zuerst den des Humerus; Größe ≤ 12 MB.
- [ ] Run → FAIL; umsetzen; `npm test`, `npm run e2e` grün. Commit `feat: Startansicht und Größe für den ganzen Bewegungsapparat`.

### Task 6: Veröffentlichen (hier)

- [ ] Zusammenführen, alle Tests, `npm run einzeldatei`, README (Stand, Abschnitt Skelett obere Extremität und Rumpf), veröffentlichen, Bauplan-Dokument Status. Commit `docs: Stufe 6a – README`.
