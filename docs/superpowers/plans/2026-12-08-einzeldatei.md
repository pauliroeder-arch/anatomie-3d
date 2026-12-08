# Einzeldatei Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Das Artefakt als eine einzige `index.html` ausliefern, die auf dem iPhone öffnet.

**Architecture:** `app/` bleibt die mehrteilige Entwicklungsfassung. Ein Bau-Skript bündelt den Code mit esbuild, bettet Inhalte und Modell ein und schreibt `dist/index.html`. Die App liest Eingebettetes, sonst lädt sie wie bisher; three.js lädt dynamisch.

**Tech Stack:** Node (node:test), esbuild 0.28.2, Playwright (Chromium), three.js 0.187.0 vom CDN.

**Spec:** `docs/superpowers/specs/2026-12-08-einzeldatei-design.md`

## Global Constraints

- Seite höchstens 16 MiB; von der eigenen Adresse lädt sie nichts nach.
- Fremde Adressen nur: `cdn.jsdelivr.net/npm/three@0.187.0/…` (Import-Map mit SRI) und Google Fonts.
- Fällt three.js aus, bleiben Suche und Karten bedienbar.
- Kein `any`-artiges Raten: der Bau bricht ab, wenn `app/index.html` das Modul-Skript `<script type="module" src="js/main.js"></script>` nicht enthält oder das Bündel `</script` oder `<!--` enthält.

## Review Focus

1. Inhalte mit `</script>` oder `<!--` im Text: die Seite darf nicht zerbrechen (Daten mit `<` maskiert).
2. CDN fällt aus: Meldung mit „Neu laden“, Suche und Karten gehen.
3. Schwaches Handy: Dekodieren und erstes Bild unter 4-fach gedrosselter CPU messen.
4. Geändertes `app/index.html`: Bau bricht ab statt eine Seite ohne Code zu liefern.
5. Auslieferung unter einem Unterordner (`/_f/<id>/`): keine relativen eigenen Adressen in der Einzeldatei.

---

### Task 1: App nimmt Eingebettetes, three.js lädt erst bei Bedarf

**Files:**
- Create: `app/js/eingebettet.js`, `test-js/eingebettet.test.mjs`, `test-js/oberflaeche.test.mjs`
- Modify: `app/js/main.js` (ladeInhalte, ladeAnsicht), `app/js/viewer.js` (three dynamisch, `modell` als ArrayBuffer), `app/js/oberflaeche.js` (ladeText), `app/js/modell.js`, `e2e/app.test.mjs`, `e2e/server.mjs`
- Delete: `test-js/modell.test.mjs`

**Interfaces:**
- Produces: `eingebetteteDaten(dokument): object | null` (Element `#daten`), `eingebettetesModell(dokument): ArrayBuffer | null` (Element `#modell-daten`, Base64); `erstelleViewer(container, { modell: string | ArrayBuffer, … })`; `MODELL.url === "models/knochen.glb"`.

- [ ] **Step 1: Failing tests:** `eingebettet.test.mjs` mit Attrappen-Dokument: Daten werden geparst; Modell-Bytes kommen exakt zurück; ohne Element `null`. `oberflaeche.test.mjs`: `ladeText(0, 0) === "Modell wird geladen …"`, `ladeText(1.2e6, 0)` und `ladeText(1.2e6, 2.7e6)` wie bisher.
- [ ] **Step 2: Run** `npm test` — Expected: FAIL (Modul fehlt, Text mit „0,0 MB“).
- [ ] **Step 3: Implement** `eingebettet.js`, `ladeText`, main.js nimmt Eingebettetes zuerst, viewer.js lädt three per `import()` in `erstelleViewer` (BLICK als Zahlen, Vektor erst bei Gebrauch), `modell.js` auf `models/knochen.glb`, E2E-Routen von `**/_blob/**` auf `**/models/knochen.glb`, `blobs` aus Server und Tests, `modell.test.mjs` löschen.
- [ ] **Step 4: Run** `npm test` und `npm run e2e` — Expected: alles grün.
- [ ] **Step 5: Commit** `feat: App nimmt eingebettete Inhalte und Modell, three.js erst bei Bedarf`

### Task 2: Bau der Einzeldatei

**Files:**
- Create: `scripts/einzeldatei.mjs`, `test-js/einzeldatei.test.mjs`, `e2e/einzeldatei.test.mjs`
- Modify: `package.json` (Skript `einzeldatei`, esbuild), `.gitignore` (`dist/`), `e2e/server.mjs` (Option `nurSeite`)

**Interfaces:**
- Consumes: Element-IDs `daten`, `modell-daten` aus Task 1.
- Produces: `baueSeite({ html, code, daten, modell }): string`, `eigeneAdressen(html): string[]`, `baueEinzeldatei(): Promise<string>`; `starteServer(wurzel, { nurSeite })` antwortet außer auf `/` und `/index.html` mit 403.

- [ ] **Step 1: Failing tests:** Einheit: `baueSeite` ersetzt das Modul-Skript, Daten und Modell kommen unverändert zurück, `<` in Daten maskiert, Abbruch ohne Modul-Skript und bei `</script` im Code; `eigeneAdressen` findet `js/main.js`, übergeht `https:`, `data:`, `#`. Echter Bau: keine eigenen Adressen, Modell gleich `app/models/knochen.glb`, unter 16 MiB. E2E mit `nurSeite`: Modell sichtbar, Suche „Femur“ wählt `femur-r`, Karte offen, nur die Seite angefragt, keine Konsolenfehler; CDN abgebrochen: Meldung, „Neu laden“, Suche geht; gedrosselte CPU: erstes Bild als Diagnose.
- [ ] **Step 2: Run** `npm test` und `node --test e2e/einzeldatei.test.mjs` — Expected: FAIL (Skript fehlt). Zusätzlich einmal den 403-Test gegen `app/` richten — Expected: FAIL (so scheitert heute das iPhone).
- [ ] **Step 3: Implement** Bau-Skript, Server-Option, npm-Skript, `.gitignore`.
- [ ] **Step 4: Run** `npm test`, `npm run e2e` — Expected: alles grün.
- [ ] **Step 5: Commit** `feat: Einzeldatei für das Artefakt`

### Task 3: Doku und Veröffentlichen

**Files:**
- Modify: `README.md` (Abschnitt „Modell erneuern“ wird „Veröffentlichen“), Claude Doc „Bauplan 3D-App“ (eine Zeile)

- [ ] **Step 1:** README: `npm run einzeldatei`, dann `dist/index.html` als einzige Datei veröffentlichen (alte Dateien ersetzen); kein Asset mehr.
- [ ] **Step 2:** `npm run einzeldatei`, Artefakt mit `publish_files` im Modus `replace` ersetzen, Aussehen prüfen.
- [ ] **Step 3:** Commit `docs: Veröffentlichen als Einzeldatei`, push, Bauplan-Zeile.
