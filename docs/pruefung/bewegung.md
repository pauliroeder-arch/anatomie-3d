# Bewegungs-Modus mit Gelenkmessung: Stand und Entscheidungen

Entwurf: `docs/superpowers/specs/2026-12-18-bewegung-design.md`. Daten: `content/bewegungen.toml` → `app/data/bewegungen.json` (`scripts/baue_bewegungen.py`, Prüfung `scripts/pruefe_bewegungen.py`). Bilder: `docs/pruefung/bewegung/` (Faktor 1, `node scripts/bilder-bewegung.mjs`).

## Was gebaut ist
| Datei | Aufgabe |
|---|---|
| `app/js/bewegung.js` | **Rein, getestet:** Daten lesen, Rollen (Rang 1/2, Synergist, Antagonist), Wertung (`bewerteMuskeln`), Ebene und Winkel-Geometrie je Bewegung (`ebeneVon`), Drehpunkt (`drehpunktVon`), Gelenk → Bewegungen, Suche, Normwert-Chips, Kapitel |
| `app/js/winkelmesser.js` | Geometrie (Bogen, Teilstriche, Affin-Abbildung Ebene → Bildschirm, rein) und das Overlay: SVG folgt der Kamera, Zeiger und Bogen laufen von 0° zum Normwert (Feder, ohne Bewegung sofort) |
| `app/js/bewegungsblatt.js` | Oberfläche in der Karte: Liste, Ansehen, Üben (Zeigen „alle“ + „Aus Liste wählen“), Ergebnis, Folgefragen (Rolle, Normwert), Runde, Daten laden |
| `viewer.js` | `zeigeRollen(Map)` (Shader: Farbe, Stärke, Streifenmuster), `beruehrpunkt(A, B)` (Gelenkmitte), `beiBildZusatz`, `fliegeZuAus` |

Kleine Anknüpfungen: `main.js` (Laden, Suche, Knopf „Bewegungen“ in Knochen-, Knorpel- und Muskelkarten), `oberflaeche.js` (`bewegungKarte`), `heuteblatt.js` (Gruppe „Bewegungen üben“), `scripts/einzeldatei.mjs` und `scripts/web.mjs` (Daten einbetten).

## Entscheidungen
- **Rolle nie nur als Farbe:** Hauptmuskel kräftig Eis-Blau (Rang 1 heller als Rang 2), Mitspieler zart, Gegenspieler warm **mit Streifenmuster**; dazu Legende mit Wort und Zahl, und Antippen eines Muskels nennt die Rolle als Text.
- **Drehpunkt:** das Wahrzeichen aus den Daten (Trochanter major, SIAS, Malleolus lateralis), sonst die **Gelenkmitte** (Berührpunkt der beiden Knochen). Winkelmesser nur mit Normwert; sonst Hinweis „Kein belegter Normwert“.
- **Ebene:** aus der Bewegung abgeleitet (Tabelle in `bewegung.js`); die Kamera blickt senkrecht auf die Ebene (sagittal von lateral, frontal von vorn, transversal von oben). Rechte Seite; „beidseitig“ färbt beide.
- **Wertung:** alle Agonisten nötig; Synergisten nur Bonus („+2 Mitspieler gefunden“); Gegenspieler ist Fehler mit Erklärung; nicht Gelistetes ist Fehler. Seite egal (Schlüssel `typ:latein`). Nur Muskeln sind antippbar.
- **Leitner:** Schlüssel `bewegung:<id>`; „Gut“ merkt die Bewegung als geschafft. Kapitel „Bewegungen · <Gelenk>“ stehen in Heute unter „Bewegungen üben“ (Runde zu höchstens 10: fällige, neue, Rest). Folgefragen zählen für das Tagesziel, nicht für den Plan.
- **Spanne ohne Breite** (z. B. 30–30°): nur „Normwert (Mittel)“, kein Spannenbogen.
- In zwei Listen (Bewegungen, Ersatzweg „Aus Liste wählen“) dürfen lange Namen umbrechen, sonst gilt „kein Umbruch in Knöpfen“.

## Nicht gebaut
Geriggte Gelenkbewegung, konzentrisch/exzentrisch, HWS-Flexion (nicht belegt).

## Tests
`test-js/bewegung.test.mjs` (Daten, Rollen, Wertung, Ebene, Drehpunkt, Suche, Chips), `test-js/winkelmesser.test.mjs`, `test-js/einzeldatei.test.mjs` (Einbettung); `e2e/bewegung.test.mjs` (iPhone 15 hoch/quer, iPad Pro 11: Karte → Bewegungen → Ansicht; Suche; Üben mit Zeigen, Ergebnis, Folgefragen, Leitner; ohne Normwert; Zurück-Geste; Heute).
