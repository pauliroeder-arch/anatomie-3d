# Stufe 3a: Muskeln sichtbar, antippbar, mit Karte Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Muskel-Ebene beider Beine: einschaltbar, antippbar, mit Infokarte (U, A, I aus der Zusammenfassung) und in der Suche, als Einzeldatei.

**Architecture:** Wie bei den Knochen: Inhalte von Hand in `content/muskeln.toml`, Formen aus Z-Anatomy (`… .r` und `… .l`), `strukturen.json` und ein eigenes `muskeln.glb`. Die Einzeldatei bettet beide Modelle gzip-komprimiert ein; die Muskeln werden erst entpackt, wenn man die Ebene einschaltet.

**Tech Stack:** Python (numpy, trimesh, pytest), gltfpack, Node (node:test, esbuild), three.js 0.187.0, Playwright.

**Nicht in 3a (folgt in 3b):** Ursprungs- und Ansatzflächen am Knochen, Faserstruktur und silbrige Sehnen (anatomo), deutsche Namen mit Quelle, Abkürzungen (FHL, EDL, TFL), Faszien-Schalter.

**Spec:** `docs/superpowers/specs/2026-12-07-3d-lernatlas-design.md` (Bauplan; Abschnitte 8 Ebene 3, 9 Infokarten, 10 Muskel-Suche, 18 Reihenfolge) und Bauplan-Doc rev 15 (Einzeldatei, 16 MiB).

## Global Constraints

- Seite höchstens 16 MiB; nichts Eigenes wird nachgeladen (Einzeldatei).
- Latein zuerst; Deutsch nur mit Quelle, sonst nur Latein (Bauplan 9).
- Volle Karte nur für Muskeln aus der Zusammenfassung; alle anderen: Latein (+ Deutsch) und „nicht im Skript“.
- Karte: die 3 wichtigsten Zeilen fett oben (U, A, I), der Rest aufklappbar; immer nur eine Karte.
- Ebenen außer Knochen sind beim Start aus und werden erst beim Einschalten entpackt.
- Beide Seiten: jede Ebene kommt auf beide Beine (Bauplan 8).
- Startup.blend nur als Daten lesen, Skripte mit `python -I`.

## Review Focus

1. Muskel ohne Zeile in der Zusammenfassung: Karte mit „nicht im Skript“, kein leerer Kasten.
2. Suche nach Muskeln, solange die Ebene aus ist: Auswahl schaltet die Ebene ein und fliegt hin.
3. Muskeln verdecken Knochenpunkte: Antippen trifft den vordersten sichtbaren Körper.
4. Gzip-Entpacken fehlt (alter Browser): klare Fehlermeldung statt hängender Ladeanzeige.
5. Isolieren eines Muskels und „Alles zeigen“ stellen die Ebenen-Schalter korrekt wieder her.

---

### Task 1: Modelle gzip-komprimiert einbetten, mehrere Modelle

**Files:** Modify `scripts/einzeldatei.mjs`, `app/js/eingebettet.js`, `app/js/main.js`, `app/js/modell.js`, `test-js/einzeldatei.test.mjs`, `test-js/eingebettet.test.mjs`

**Interfaces:**
- Produces: `MODELLE = { knochen: "models/knochen.glb" }` (modell.js; Task 3 ergänzt `muskeln`); `baueSeite({ html, code, daten, modelle })` mit `modelle: Record<name, Uint8Array>` (schon gzip), Elemente `<script type="application/octet-stream" id="modell-<name>">`; `async eingebettetesModell(dokument, name): Promise<ArrayBuffer | null>` (Base64 → gunzip per `DecompressionStream`).

- [ ] Tests zuerst: Einheit `eingebettet`: gzip-Rundweg, `null` ohne Element; `einzeldatei`: jedes Modell kommt entpackt Byte für Byte zurück; echter Bau: `knochen` gleich `app/models/knochen.glb`. Run `npm test` → FAIL.
- [ ] Umsetzen; main.js wartet auf `eingebettetesModell(document, "knochen")`.
- [ ] `npm test`, `npm run e2e` → grün; Einzeldatei kleiner als vorher. Commit `feat: Modelle gzip-komprimiert in der Einzeldatei`. Neu veröffentlichen.

### Task 2: Muskel-Inhalte

**Files:** Create `content/muskeln.toml`, `pipeline/muskeln.py`, `tests/test_muskeln.py`; Modify `pipeline/build_inhalte.py`

**Interfaces:**
- Produces: `Muskel(id, latein, zanatomy, region, zeile="", deutsch="", deutsch_quelle="", seite="", zwilling_von="")`; `lade_muskeln(pfad) -> list[Muskel]` (rechte Einträge plus linke Zwillinge, IDs `…-r`/`…-l`); `muskelzeile(zf, zeile) -> dict[str, str] | None` (Spalten U, A, I, F); `muskel_strukturen(muskeln, zf, quellen) -> list[dict]` mit `typ "muskel"`, `ebene "muskeln"`, `kern` (U, A, I fett beschriftet), `mehr`, `nicht_im_skript: bool`; `pruefe_muskeln(muskeln, zf) -> list[str]`.

- [ ] Tests zuerst (pytest): Zwillinge, Zeile gefunden/fehlt, Karteninhalt, doppelte IDs gemeldet, unbekannte Zeile gemeldet, jeder Z-Anatomy-Name existiert in Startup.blend. → FAIL.
- [ ] `muskeln.toml`: ein Eintrag je Muskelzeile der Zusammenfassung (52), dazu Tendo calcaneus und Tractus iliotibialis; Latein nach Terminologia Anatomica. `zanatomy` ist eine Liste: Teile, die die Zusammenfassung in einer Zeile führt, werden ein Knoten (Gastrocnemius-Köpfe, Flexor und Adductor hallucis, Adductor magnus mit minimus, EDL mit Sehne). Nicht dabei: Beschriftungslinien `.j`, Schleimbeutel, Sehnenscheiden, Retinacula.
- [ ] `build_inhalte.py --muskeln` hängt die Muskeln an `strukturen.json`. Tests grün, Commit `feat: Muskel-Inhalte aus der Zusammenfassung`.

### Task 3: Muskelmodell

**Files:** Create `pipeline/build_muskeln.py`, `tests/test_muskelmodell.py`; Modify `package.json` (`modell-muskeln`), `app/js/modell.js`, `scripts/einzeldatei.mjs`

**Interfaces:**
- Consumes: `lade_muskeln` (Task 2), `schreibe_glb`, `weltgeometrie`, `bereinigen`.
- Produces: `build/muskeln.glb` (ein Knoten je Muskel-ID, ungeglättet), `app/models/muskeln.glb` (gltfpack, vereinfacht), `MODELLE.muskeln`.

- [ ] Tests zuerst: Knotennamen = IDs aus `muskeln.toml`; rechte Muskeln bei x < 0; Datei ≤ 3 MB; Einzeldatei mit beiden Modellen < 16 MiB. → FAIL.
- [ ] Umsetzen, `-si` so wählen, dass die Grenze hält. Commit `feat: Muskelmodell beider Beine`.

### Task 4: Ebene Muskeln in der Ansicht

**Files:** Modify `app/js/viewer.js`, `app/js/main.js`, `app/js/oberflaeche.js`, `app/js/isolieren.js`, `app/index.html`, `e2e/app.test.mjs`, `test-js/isolieren.test.mjs`

**Interfaces:**
- Produces: `viewer.ladeEbene(name, puffer)`; `viewer.zeigeEbene(name, an)` (ersetzt `zeigeKnochen`); Muskeln in `viewer.objekte` mit `userData.ebene = "muskeln"`; Schalter `#ebene-muskeln` (aus beim Start); `knochenVon` → `sichtbarVon(struktur)` (Muskel → nur er).

- [ ] Tests zuerst (E2E): Schalter an → Muskeln im Bild (roter Anteil); Tipp auf den M. gluteus maximus von hinten wählt ihn; Fokus: andere Muskeln blass; Isolieren zeigt nur ihn; „Alles zeigen“ stellt die Schalter wieder her; Suche nach einem Muskel bei ausgeschalteter Ebene schaltet sie ein. → FAIL.
- [ ] Umsetzen. Commit `feat: Muskel-Ebene einschaltbar und antippbar`.

### Task 5: Karte und Suche für Muskeln

**Files:** Modify `app/js/karte.js`, `app/js/suche.js`, `test-js/karte.test.mjs`, `test-js/suche.test.mjs`, `e2e/app.test.mjs`

- [ ] Tests zuerst: Karte zeigt U, A, I fett, Funktion unter „mehr“; ohne Zeile „Nicht im Skript“; Suche findet „gluteus max“, „M. gluteus maximus“, „Musculus gluteus maximus“; Muskeln stehen in den Vorschlägen oben (Bauplan 10); Vorschlag mit Ebenen-Symbol Muskel. → FAIL.
- [ ] Umsetzen. Commit `feat: Karte und Suche für Muskeln`.

### Task 6: Prüfen, Doku, Veröffentlichen

- [ ] Prüfbild je Muskel (hervorgehoben, mit Namen) und Abgleich Name ↔ Form; Ergebnis in `docs/pruefung/stufe-3a.md`.
- [ ] README, Bauplan-Doc, Einzeldatei bauen, veröffentlichen, Aussehen prüfen, Push.
