# Bauplan: Feinschliff

Entwurf: [2027-01-02-feinschliff-design.md](../specs/2027-01-02-feinschliff-design.md)

- [x] **1. Rechte Spalte** (`app/index.html`, `viewer.js`, `engstellen.js`): Höhe nach Inhalt, 3D-Bild über die ganze Breite. Test: `e2e/platte.test.mjs`.
- [x] **2. Muskelnamen und Knopfnamen** (`app/index.html`): Farbe für Titel, Namen für die Sprachsteuerung. Tests: `glas`, `muskelkarte`, `ueben`.
- [x] **3. Suche auf dem Start** (`startseite.js`, `oeffnen.js`). Test: `e2e/startseite.test.mjs`.
- [x] **4. Suche findet mehr** (`suchwege.js`, `suche.js`, `main.js`, `oberflaeche.js`). Tests: `test-js/suchwege.test.mjs`, `e2e/suche-liste.test.mjs`.
- [x] **5. Ende einer Runde** (`ring.js`, `quizkarte.js`, `quizsteuerung.js`, `atlas.zeigeGeuebtes` in `main.js`). Test: `e2e/quiz-ablauf.test.mjs`.
- [x] **6. Touren bei den „Erklärungen“** (`physiologie.js`, `touren.js`). Test: `e2e/touren.test.mjs`.
- [x] **7. Acht Schriftgrößen** (`--s-…` in `:root`). Test: `test-js/schriftgroessen.test.mjs`.
- [x] **7b. Handy quer** (`app/index.html`, `suchknopf.js`, `viewer.js`, `dock.js`): Skelett frei in der Mitte, Lupe statt Suchfeld, Knöpfe eng rechts oben, „Üben“ neben dem Modell, runde Ecken der Ebenen-Leiste. Tests: `e2e/querformat.test.mjs`, `e2e/kopf-handy.test.mjs`, `test-js/dock.test.mjs`.
- [x] **8. Alles zusammen:** neue Inhalte abgleichen, Drehen mitten in einer Tour, voller Testlauf, Größe, Tempo, Vorher-Nachher-Bilder.
- [x] **9. Live gestellt** am 02.01.2027 nach ausdrücklichem Ja (Stand 04c8811, `lernatlas` e17bc41).
- [x] **10. Ebenen-Leiste mit rundem Kreis** (Wunsch nach dem Live-Stellen; `dock.js`): Statt der Wölbung mit Kanten schaut über jeder eingeschalteten Ebene ein kleiner Kreis heraus, Nachbarn bleiben einzeln, Gegenbögen an Ecken und Füßen. Tests: `test-js/dock.test.mjs`, `e2e/dock.test.mjs`. Live seit 02.01.2027 nach ausdrücklichem Ja (`lernatlas` d56d5d0).
- [x] **11. Abstände** (`app/index.html`, 18 Dateien in `app/js`): alle Abstände auf sechs Stufen, ein Rand zum Bildschirm, ✕ und Nachbarknöpfe auf einer Linie. Test: `test-js/abstaende.test.mjs`. Danach voller Testlauf und Vorher-Nachher-Bilder. Getestet mit Stand 6d66fbb (alle 74 Dateien grün); wartet auf das Ja zum Live-Stellen.
