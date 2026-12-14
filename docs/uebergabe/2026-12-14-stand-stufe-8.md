# Stand Stufe 8 (Gestaltung „Vitrine“) – Zwischenstand

**Gespeichert:** 14.12.2026, Credits fast leer. Entwurf: `docs/superpowers/specs/2026-12-14-stufe-8-gestaltung-design.md`.

## Fertig (gebaut, per Bildschirmfoto geprüft)
- Bühne: Vitrinenlicht, kühles Kantenlicht (Fresnel), Kontaktschatten, Vignette, eisblaue Knochenpunkte.
- Neues Stylesheet in `app/index.html` (dunkles Glas, Systemschrift für Bedienung, Literata kursiv für Latein, Federbewegungen).
- Dock unten mit eigenen Linienzeichnungen (Knochen, Bänder, Nerven, Muskeln, Organe) + „Durchsicht“-Regler (`#regler`).
- Karte als Blatt über dem Dock (Griff: tippen/ziehen, `bindeBlatt` in `oberflaeche.js`), Art-Kennzeichnung (`data-typ`, `data-art`).
- Quizleiste mit Fortschrittsbalken (`#quiz-balken`), kompakt während einer Runde.
- Modell passt in den freien Bereich (`--frei-oben/--frei-unten`, `passendeEntfernung`).

## Offen
1. **e2e-Lauf** nach dem Umbau (npm test grün: 115; e2e zuletzt vor Dock/Karte grün). Tests nutzen jetzt `name: "Durchsicht"` statt „Ebenen“.
2. Danach `npm run einzeldatei`, veröffentlichen.
3. Feinschliff-Ideen: Hinweislinie animieren, Ton der Suchvorschläge, Desktop-Panel-Breite prüfen.
