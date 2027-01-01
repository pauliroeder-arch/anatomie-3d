# Bauplan: Start als Bauplan

**Entwurf:** `docs/superpowers/specs/2027-01-01-start-bauplan-design.md` · **Vorlage:** `docs/superpowers/entwuerfe/2027-01-01-start-film.mjs`

## Aufbau
- `app/js/einflug.js` (rein, ohne three.js): wann, woher und mit welcher Drehung jeder Knochen kommt; Zeiten des Lichtwechsels. Testbar ohne Browser.
- `app/js/bauplan.js`: zeichnet die Knochen als Strichzeichnung (eigene Szene mit denselben Geometrien, das Modell selbst bleibt unberührt), Zustände `blatt`, `blende`, `licht`, `aus`.
- `app/js/viewer.js`: `setzeVorhang(v)` lässt den Bauplan statt des Modells oder darüber zeichnen; `rahmeBlatt()` stellt die Kamera fürs Blatt; Licht und Startansicht wie im Film.
- `app/js/start.js`: Ladeanzeige ist der Rahmen. `app/js/startseite.js`, `app/js/oeffnen.js`: Ablauf.

## Worauf besonders zu achten ist
1. Ruhendes Blatt zeichnet nicht weiter (Akku). Verlorener WebGL-Kontext: Die Zeichnung kommt von selbst wieder.
2. Der Speicher für die Zeichenflächen wird nach dem Öffnen des Modells freigegeben.
3. Tipp während des Ladens auf einen Knopf kommt an. Drehen des Geräts während des Einflugs: sofort das fertige Bild.
4. Weibliche Körperform und ausgeblendete Knochen: Das Blatt zeigt immer das ganze Skelett in der gewählten Form.
5. Modell lädt nicht: Der Fehlertext steht lesbar da, kein Blatt davor.
6. Genau ein Flackern (lichtempfindliche Menschen), nie mehr als 3 Helligkeitswechsel je Sekunde.

## Schritte
- [x] **1. Licht und Startansicht** (milder als im Film); alle Ebenen vorher/nachher ansehen.
- [x] **2. Einflug-Plan** (`einflug.js`) mit Tests.
- [x] **3. Zeichnung** (`bauplan.js`, `setzeVorhang`, `rahmeBlatt`), Bildvergleich mit dem Film.
- [x] **4. Startblatt** in HTML und CSS, Rahmen als Ladeanzeige, alle Bildschirmgrößen.
- [x] **5. Ablauf:** Einflug, Überspringen, Licht aus und an, Blenden, Haus, Bewegung reduzieren, Direktlink.
- [ ] **6. Jedes zweite Bild ansehen und benoten** (unter 8 wird neu gemacht), Designregeln, voller Testlauf.
- [x] **7. Kleine Bewegung für die Knöpfe:** „Weiterlernen“ ist beim Einflug nur gezeichnet; sitzt der letzte Knochen, läuft in 290 ms Tinte hinein und stößt „Erklärungen“ sanft an. Bei „Bewegung reduzieren“ steht beides gleich fertig da.
