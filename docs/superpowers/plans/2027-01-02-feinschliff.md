# Bauplan: Feinschliff

Entwurf: [2027-01-02-feinschliff-design.md](../specs/2027-01-02-feinschliff-design.md)

- [x] **1. Rechte Spalte** (`app/index.html`, `viewer.js`, `engstellen.js`): Höhe nach Inhalt, 3D-Bild über die ganze Breite. Test: `e2e/platte.test.mjs`.
- [x] **2. Muskelnamen und Knopfnamen** (`app/index.html`): Farbe für Titel, Namen für die Sprachsteuerung. Tests: `glas`, `muskelkarte`, `ueben`.
- [x] **3. Suche auf dem Start** (`startseite.js`, `oeffnen.js`). Test: `e2e/startseite.test.mjs`.
- [x] **4. Suche findet mehr** (`suchwege.js`, `suche.js`, `main.js`, `oberflaeche.js`). Tests: `test-js/suchwege.test.mjs`, `e2e/suche-liste.test.mjs`.
- [x] **5. Ende einer Runde** (`ring.js`, `quizkarte.js`, `quizsteuerung.js`, `atlas.zeigeGeuebtes` in `main.js`). Test: `e2e/quiz-ablauf.test.mjs`.
- [x] **6. Touren bei den „Erklärungen“** (`physiologie.js`, `touren.js`). Test: `e2e/touren.test.mjs`.
- [x] **7. Acht Schriftgrößen** (`--s-…` in `:root`). Test: `test-js/schriftgroessen.test.mjs`.
- [ ] **8. Alles zusammen:** neue Inhalte abgleichen, Drehen mitten in einer Tour, voller Testlauf, Größe, Tempo, Vorher-Nachher-Bilder.
- [ ] **9. Live stellen** erst nach ausdrücklichem Ja.
