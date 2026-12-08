# Prüfprotokoll Stufe 1: Knochenpunkte

**Stand:** 08.12.2026 · **Geprüft von:** Claude. Bauplan §17: Claude prüft jedes Prüfbild und korrigiert Fehler vor der Freigabe. Deine Durchsicht ist freiwillig.

## Ergebnis

- **88 von 88 Punkten geprüft und freigegeben.** Kein Punkt musste draußen bleiben.
- Sichtbare Punkte in der App: **88**
- **3 von 3 Teilen** des Os coxae geprüft und freigegeben (Os ilium, Os ischii, Os pubis).
- Sichtbare Teile in der App: **3**
- **41 Knochen:** Benennung, Seite und Reihenfolge stimmen.
- **Korrigiert:** 10 Mittelfuß-Punkte. Die Regel lag falsch (siehe „Korrekturen“).
- **Nachgemessen:** 3 Zweifelsfälle (Tuberositas tibiae, Caput und Collum fibulae). Alle drei liegen richtig.
- **Linke Seite (Stufe 1b):** 88 von 88 Punkten und 3 von 3 Teilen geprüft und freigegeben, siehe „Linke Seite“ am Ende.

## So wurde geprüft

- **Werkzeug:** `pipeline/pruefbilder.mjs` öffnet die App selbst. Jeder Punkt und jeder Teil wird genau wie in der App markiert (Karmin). Die Daten dafür baut `build_inhalte.py --alle`, mit allen Punkten, auch den ungeprüften.
- **Drei Ansichten je Punkt:**
  - **Ansicht 1, nah:** entlang der Oberflächennormale am Punkt.
  - **Ansicht 2 und 3, ganzer Knochen:** zwei Lehrbuch-Ansichten (von vorne oder hinten, von rechts oder links). So sind Seite und Höhe eindeutig.
- **Ein Bild je Knochen:** im ganzen Modell und in seiner Gegend. Geprüft werden Benennung, Seite und die Reihenfolge der Strahlen und Zehen.
- **Woher die Lage kommt:**
  - 65 Punkte: Ende einer Z-Anatomy-Beschriftungslinie.
  - 23 Punkte: aus einer Regel, also dem äußersten Punkt eines Knochenabschnitts in einer Richtung.
  - Alle Anker sind auf die geglättete Knochenoberfläche eingerastet.
- **Maßstab:** die Zusammenfassung (Tab 1) und Lehrbuchwissen. Bei Zweifel wurde nachgemessen, an der Geometrie des Modells. Bleibt der Zweifel, bleibt der Punkt draußen.
- **Achsen im Modell:** +z vorne, −x lateral (rechtes Bein), +y oben.
- **Neu erzeugen:**

  ```
  .venv/bin/python -I pipeline/build_inhalte.py --alle --anker build/anker.json --aus build/strukturen-alle.json
  node pipeline/pruefbilder.mjs build/strukturen-alle.json build/pruefbilder
  EINZELN="tuberositas-tibiae:0,0,1:0.08" node pipeline/pruefbilder.mjs build/strukturen-alle.json build/pruefbilder
  ```

  Die letzte Zeile rendert nur Einzelansichten für Zweifelsfälle. Angegeben werden Punkt, Blickrichtung und Ausschnitt in Metern.

## Knochen (41)

- **Becken:** Das rechte Os coxae liegt auf der Seite des Beins, das linke gegenüber.
- **Wirbelsäule:**
  - Os sacrum.
  - Os coccygis am unteren Ende des Kreuzbeins. Von vorne ist es fast ganz hinter der Symphyse verdeckt. Es trägt keine Punkte.
  - Th12, darunter L1 bis L5 in richtiger Reihenfolge.
- **Bein:**
  - Femur.
  - Patella vorne am Knie.
  - Tibia medial, Fibula lateral.
- **Fußwurzel:**
  - Talus auf dem Calcaneus.
  - Os naviculare medial, Os cuboideum lateral.
  - Ossa cuneiformia von medial nach lateral: mediale, intermedium, laterale.
- **Strahlen und Zehen:**
  - Ossa metatarsi I–V und die Phalangen I–V in Reihenfolge.
  - Großzehe medial, ohne Phalanx media.
- **Ossa sesamoidea:** zwei unter dem Köpfchen von Os metatarsi I.

## Teile des Os coxae (3)

Die Teile gliedern die Punkte des Hüftbeins: Os coxae → Os ilium, Os ischii, Os pubis → Punkte. Ihr Marker (Radius 45 mm) zeigt die Lage, nicht die Ausdehnung. Das sagt auch der Hinweis auf ihrer Karte.

| Teil | Lage aus | Entscheidung | Grund |
|---|---|---|---|
| **Os ilium – Darmbein** | Z-Anatomy | geprüft | Normale nach lateral-hinten; Außenfläche der Darmbeinschaufel, von lateral und hinten oben im Flügel. |
| **Os ischii – Sitzbein** | Z-Anatomy | geprüft | Normale nach unten; unten hinten am Sitzbeinhöcker, hinter und unter dem Foramen obturatum. |
| **Os pubis – Schambein** | Z-Anatomy | geprüft | Normale nach vorne-medial; vorne unten am Schambeinkörper nahe der Symphyse. |

## Korrekturen

**Mittelfuß, Regel „oben“:** Der Mittelfuß fällt nach vorne ab. Der höchste Punkt eines Abschnitts liegt deshalb immer an dessen hinterem Rand.

- **Caput I–V:**
  - Vorher: Abschnitt z 0,80–1,00. Der Punkt lag bei 80 % der Länge, bei II und III sichtbar **am Hals**.
  - Jetzt: z 0,90–1,00. Der Punkt liegt **auf dem Köpfchen**.
  - Bei Os metatarsi III liegt er damit auch näher am Z-Anatomy-Etikett „Head of metatarsal bone“: 8 statt 12 mm.
- **Corpus I–V:**
  - Vorher: Abschnitt z 0,40–0,60. Der Punkt lag bei 40 %, und die Fläche (Radius 25 mm) reichte **bis in die Basis**.
  - Jetzt: z 0,50–0,55 und Radius 12 mm. Die Fläche ist ein **Band in der Schaftmitte**.
- **Test dafür:** `test_mittelfuss_regeln` in `tests/test_zanatomy.py`. Er verlangt:
  - das Köpfchen ab 85 % der Länge,
  - den Körper bei 45–60 %,
  - dass die Körperfläche weder die Basis noch das Köpfchen erreicht.

## Zweifelsfälle (nachgemessen, alle richtig)

- **Tuberositas tibiae:**
  - **Zweifel:** In der Vorderansicht wirkte der Punkt zu weit lateral. Verdacht: Gerdy-Höcker.
  - **Messung:** Der Anker sitzt 2 mm neben dem vordersten Höcker der Tibia, 35 mm unter dem Plateau. Der laterale Rand liegt 17 mm weiter außen.
  - **Warum er seitlich der Mitte liegt:** Das ist normal. Die Tuberositas liegt leicht lateral, und der mediale Kondylus macht den Knochen dort medial breiter.
- **Caput und Collum fibulae:**
  - Der Kopf ist 12–18 mm unter der Spitze am breitesten. Darunter verjüngt sich der Knochen bis etwa 45 mm.
  - Der Caput-Anker liegt bei 19 mm, der Collum-Anker bei 37 mm.

## Hinweise für die Abfrage (Stufe 2)

Diese Punkte stimmen, liegen aber dicht beieinander. Die Abfrage muss sie auseinanderhalten. Sie darf sie zum Beispiel nicht gegenseitig als falsche Antwort anbieten, oder die Trefferfläche wird kleiner.

- **Pecten ossis pubis** und **Ramus superior ossis pubis**
- **Trochanter major** und **Trochanter major, laterale Fläche**
- **Collum fibulae** und **Caput fibulae**: Das Collum-Band reicht bis an den unteren Kopfrand.

## Leistung (Anhaltspunkt)

Test „Leistung“ in `e2e/app.test.mjs`, zuletzt gemessen am 08.12.2026 mit beiden Beinen, in drei Läufen.

| Messung | beide Beine (Stufe 1b) | nur rechts (Stufe 1) |
|---|---|---|
| Modellgröße | **4,2 MB** | 2,7 MB |
| Zeit bis zum ersten Bild | **0,9–1,0 s** | 0,7–0,8 s |
| Bilder pro Sekunde beim Drehen | **8,4–8,6** | 12,7–12,9 |

So wurde gemessen:
- Headless-Chromium mit Handy-Emulation: 390 × 844 Pixel, Pixeldichte 3, CPU 4-fach gedrosselt.
- Die App rendert mit höchstens doppelter Pixeldichte.
- Gerendert wird per Software, ohne Grafikkarte.
- Das Modell kommt vom lokalen Server. Die Ladezeit übers Netz ist also nicht enthalten.

**Warum es hier langsamer ist:** Das Modell hat jetzt fast doppelt so viele Knochen. Ohne Grafikkarte rechnet der gedrosselte Prozessor jedes Dreieck selbst, deshalb sinkt die Bildrate fast im gleichen Maß. Auf dem Handy rechnet die Grafikkarte.

Die echte Messung ist der Test auf deinem Handy (Bauplan §17).

## Alle Punkte

| Nr | Punkt | Knochen | Lage aus | Entscheidung | Grund |
|---:|---|---|---|---|---|
| 1 | **Seitenflächen Wirbelkörper Th12–L4** | Vertebra thoracica XII bis Vertebra lumbalis IV | Regel | geprüft | Von rechts: die rechten Seitenflächen der Wirbelkörper Th12 bis L4 leuchten, fünf Wirbel, L5 nicht. |
| 2 | **Procc. costales L1–L5 – Rippenfortsätze L1–L5** | Vertebra lumbalis I bis Vertebra lumbalis V | Regel | geprüft | Von rechts: je ein Fleck an den rechten Rippenfortsätzen von L1 bis L5. |
| 3 | **Crista iliaca – Darmbeinkamm** | Os coxae | Z-Anatomy | geprüft | Am oberen Rand der Darmbeinschaufel (Linie: der Fleck zeigt eine Stelle, nicht den ganzen Kamm). |
| 4 | **Spina iliaca anterior superior – oberer, vorderer Darmbeinstachel** | Os coxae | Z-Anatomy | geprüft | Von vorne und seitlich: vorderes Ende des Darmbeinkamms. |
| 5 | **Spina iliaca anterior inferior – unterer, vorderer Darmbeinstachel** | Os coxae | Z-Anatomy | geprüft | Vorderrand unter der SIAS, über dem Acetabulum. |
| 6 | **Spina iliaca posterior superior – oberer, hinterer Darmbeinstachel** | Os coxae | Z-Anatomy | geprüft | Von hinten und von medial: hinteres Ende des Darmbeinkamms. |
| 7 | **Spina iliaca posterior inferior – unterer, hinterer Darmbeinstachel** | Os coxae | Z-Anatomy | geprüft | Hinterrand unter der SIPS, über der Incisura ischiadica major. |
| 8 | **Linea glutea anterior** | Os coxae | Z-Anatomy | geprüft | Von seitlich: Mitte der Facies glutea im oberen Drittel, im Verlauf der vorderen Linie (Linie: eine Stelle). |
| 9 | **Linea glutea posterior** | Os coxae | Z-Anatomy | geprüft | Von seitlich: hinterer oberer Teil der Facies glutea nahe dem Hinterrand (Linie: eine Stelle). |
| 10 | **Linea glutea inferior** | Os coxae | Z-Anatomy | geprüft | Von seitlich: knapp über dem Acetabulum (Linie: eine Stelle). |
| 11 | **Fossa iliaca** | Os coxae | Z-Anatomy | geprüft | Von vorne und von medial: Innenfläche der Darmbeinschaufel, vorderer Teil. |
| 12 | **Facies auricularis** | Os coxae | Z-Anatomy | geprüft | Von medial: hinterer Teil der Innenseite des Darmbeins, gegenüber dem Os sacrum. |
| 13 | **Tuberositas iliaca** | Os coxae | Z-Anatomy | geprüft | Von medial und hinten: rauer Bereich hinten oben an der Innenseite, über der Facies auricularis. |
| 14 | **Linea arcuata** | Os coxae | Z-Anatomy | geprüft | Von medial und vorne: Innenseite am Übergang Darmbeinschaufel zum kleinen Becken (Linie: eine Stelle). |
| 15 | **Tuber ischiadicum – Sitzbeinhöcker** | Os coxae | Z-Anatomy | geprüft | Von seitlich und hinten: tiefster hinterer Teil des Sitzbeins. |
| 16 | **Spina ischiadica – Sitzbeindorn** | Os coxae | Z-Anatomy | geprüft | Von medial: spitzer Fortsatz am Hinterrand zwischen großer und kleiner Incisura ischiadica. |
| 17 | **Incisura ischiadica major – große Sitzbeineinziehung** | Os coxae | Z-Anatomy | geprüft | Von hinten und medial: große Einziehung am Hinterrand zwischen SIPI und Spina ischiadica. |
| 18 | **Incisura ischiadica minor – kleine Sitzbeineinziehung** | Os coxae | Z-Anatomy | geprüft | Von hinten und medial: kleine Einziehung zwischen Spina ischiadica und Tuber ischiadicum. |
| 19 | **Corpus ossis ischii – Sitzbeinkörper** | Os coxae | Z-Anatomy | geprüft | Von seitlich: unter und hinter dem Acetabulum, Übergang zum Tuber. |
| 20 | **Ramus ossis ischii – Sitzbeinast** | Os coxae | Z-Anatomy | geprüft | Von vorne und seitlich: unterer Rahmen des Foramen obturatum vor dem Tuber (Linie: eine Stelle). |
| 21 | **Tuberculum pubicum** | Os coxae | Z-Anatomy | geprüft | Von vorne und seitlich: Höcker am Oberrand des Schambeins nahe der Symphyse. |
| 22 | **Pecten ossis pubis – Schambeinkamm** | Os coxae | Z-Anatomy | geprüft | Von vorne: Oberseite des oberen Schambeinasts (Linie: eine Stelle). Liegt dicht am Fleck für Ramus superior ossis pubis; beide stimmen, für die Abfrage später auseinanderhalten. |
| 23 | **Ramus superior ossis pubis – oberer Schambeinast** | Os coxae | Z-Anatomy | geprüft | Von vorne und medial: oberer Schambeinast zwischen Acetabulum und Symphyse. |
| 24 | **Ramus inferior ossis pubis – unterer Schambeinast** | Os coxae | Z-Anatomy | geprüft | Von vorne und seitlich: unterer Rahmen des Foramen obturatum auf der Schambeinseite. |
| 25 | **Facies symphysialis** | Os coxae | Z-Anatomy | geprüft | Von vorne und medial: mediale Endfläche des Schambeins. |
| 26 | **Acetabulum – Hüftpfanne** | Os coxae | Z-Anatomy | geprüft | Von seitlich: in der Hüftpfanne. |
| 27 | **Facies lunata – halbmondförmige Gelenkfläche** | Os coxae | Z-Anatomy | geprüft | Von seitlich: oberer Teil der Pfanne (Pfannendach), wo die halbmondförmige Gelenkfläche am breitesten ist; die Fovea-Region in der Mitte ist nicht gemeint. |
| 28 | **Fossa acetabuli** | Os coxae | Z-Anatomy | geprüft | Von seitlich: Mitte und unterer Teil der Pfanne, tiefer als die Facies lunata. |
| 29 | **Incisura acetabuli** | Os coxae | Z-Anatomy | geprüft | Von seitlich: Lücke im unteren Pfannenrand zum Foramen obturatum hin. |
| 30 | **Limbus acetabuli – knöcherner Pfannenrand** | Os coxae | Z-Anatomy | geprüft | Von seitlich: auf dem knöchernen Pfannenrand, hinten unten (Linie: eine Stelle). |
| 31 | **Foramen obturatum** | Os coxae | Regel | geprüft | Von vorne und medial: vier Flecken am Rahmen der Öffnung (oben, unten, vorne, hinten). |
| 32 | **Caput femoris – Oberschenkelkopf** | Femur | Z-Anatomy | geprüft | Auf dem Oberschenkelkopf. |
| 33 | **Fovea capitis – Hüftkopfgrube** | Femur | Z-Anatomy | geprüft | Von medial: kleine Grube auf dem Hüftkopf, etwas unter und hinter der Mitte. |
| 34 | **Collum femoris – Oberschenkelhals** | Femur | Z-Anatomy | geprüft | Von medial und vorne: Hals zwischen Kopf und Trochanteren. |
| 35 | **Trochanter major – großer Rollhügel** | Femur | Z-Anatomy | geprüft | Von seitlich: Außenfläche des großen Rollhügels. Liegt dicht an „Trochanter major, laterale Fläche“; beide stimmen, für die Abfrage später auseinanderhalten. |
| 36 | **Trochanter major, Spitze – Spitze des großen Rollhügels** | Femur | Regel | geprüft | Nah von oben und von vorne: oberste Spitze des großen Rollhügels. |
| 37 | **Trochanter major, laterale Fläche – seitliche Fläche des großen Rollhügels** | Femur | Regel | geprüft | Von seitlich und vorne: Außenfläche des großen Rollhügels. |
| 38 | **Fossa trochanterica** | Femur | Z-Anatomy | geprüft | Nah von oben-medial: Grube an der Innenseite des großen Rollhügels hinter dem Hals; in den Lehrbuch-Ansichten verdeckt. |
| 39 | **Trochanter minor – kleiner Rollhügel** | Femur | Z-Anatomy | geprüft | Von medial und hinten: kleiner Höcker hinten-medial unter dem Hals. |
| 40 | **Linea intertrochanterica** | Femur | Z-Anatomy | geprüft | Von vorne: Vorderseite zwischen großem und kleinem Rollhügel (Linie: eine Stelle). |
| 41 | **Crista intertrochanterica** | Femur | Z-Anatomy | geprüft | Von hinten: Knochenleiste hinten zwischen großem und kleinem Rollhügel (Linie: eine Stelle). |
| 42 | **Linea pectinea** | Femur | Z-Anatomy | geprüft | Von hinten: medial unter dem kleinen Rollhügel, Richtung Linea aspera (Linie: eine Stelle). |
| 43 | **Tuberositas glutea** | Femur | Z-Anatomy | geprüft | Von hinten und seitlich: hinten-lateral am oberen Schaft unter dem großen Rollhügel. |
| 44 | **Linea aspera** | Femur | Z-Anatomy | geprüft | Von hinten: Mitte der Schaftrückseite (Linie: eine Stelle). |
| 45 | **Linea aspera, Labium mediale** | Femur | Z-Anatomy | geprüft | Von hinten und medial: medialer Rand der Schaftrückseite im unteren Drittel, wo die Lippen auseinanderlaufen (Linie: eine Stelle). |
| 46 | **Linea aspera, Labium laterale** | Femur | Z-Anatomy | geprüft | Von hinten und seitlich: Schaftrückseite im unteren Drittel, lateral vom Fleck der medialen Lippe (Linie: eine Stelle). |
| 47 | **Vorderseite Femurschaft** | Femur | Regel | geprüft | Von vorne: Mitte der Schaftvorderseite. |
| 48 | **Condylus medialis femoris** | Femur | Z-Anatomy | geprüft | Von hinten und nah von unten: der mediale der beiden Femurkondylen. |
| 49 | **Condylus lateralis femoris** | Femur | Z-Anatomy | geprüft | Von hinten und seitlich: der laterale der beiden Femurkondylen. |
| 50 | **Epicondylus medialis** | Femur | Z-Anatomy | geprüft | Von medial: Vorsprung an der Innenseite des distalen Femurs über dem Kondylus. |
| 51 | **Epicondylus lateralis** | Femur | Z-Anatomy | geprüft | Von seitlich: Vorsprung an der Außenseite des distalen Femurs über dem Kondylus. |
| 52 | **Facies patellaris** | Femur | Z-Anatomy | geprüft | Von vorne: Gleitrinne vorne zwischen den Kondylen. |
| 53 | **Fossa intercondylaris** | Femur | Z-Anatomy | geprüft | Von hinten: Grube zwischen den beiden Kondylen. |
| 54 | **Facies articularis patellae** | Patella | Regel | geprüft | Von hinten und medial: Rückfläche der Kniescheibe (Gelenkfläche zum Femur). |
| 55 | **Condylus medialis tibiae** | Tibia | Z-Anatomy | geprüft | Von medial und hinten: medialer Teil des Tibiakopfes. |
| 56 | **Condylus lateralis tibiae** | Tibia | Z-Anatomy | geprüft | Von seitlich und vorne: lateraler Teil des Tibiakopfes. |
| 57 | **Area intercondylaris anterior** | Tibia | Z-Anatomy | geprüft | Von medial: vorderer Teil der Mitte des Tibiaplateaus, vor dem Höcker. |
| 58 | **Area intercondylaris posterior** | Tibia | Z-Anatomy | geprüft | Von hinten und medial: hinterer Teil der Mitte des Tibiaplateaus. |
| 59 | **Eminentia intercondylaris** | Tibia | Z-Anatomy | geprüft | Nah von oben: Mitte des Plateaus zwischen den beiden Gelenkflächen. |
| 60 | **Tuberositas tibiae** | Tibia | Z-Anatomy | geprüft | Zuerst Zweifel (Vorderansicht wirkt lateral). Nachgemessen: vorderster Höcker der Tibia 30–35 mm unter dem Plateau, Anker 2 mm daneben; lateraler Rand (Gerdy-Höcker) 17 mm weiter außen. Liegt seitlich der Mitte, weil der mediale Kondylus breiter ist. |
| 61 | **Facies medialis tibiae** | Tibia | Z-Anatomy | geprüft | Normale zeigt nach vorne-medial; von vorne an der medialen Seite, von medial vorn am oberen Schaft – die tastbare Innenfläche. |
| 62 | **Margo anterior tibiae** | Tibia | Z-Anatomy | geprüft | Normale zeigt nach vorne; von vorne in der Mittellinie, von medial genau an der Vorderkante (Schienbeinkante). |
| 63 | **Malleolus medialis – Innenknöchel** | Tibia | Z-Anatomy | geprüft | Normale zeigt nach medial; distales Ende der Tibia, von vorne rechts (medial) und von medial unten. |
| 64 | **Facies articularis inferior** | Tibia | Z-Anatomy | geprüft | Normale zeigt nach unten; Gelenkfläche an der Unterseite der distalen Tibia (zum Talus). |
| 65 | **Caput fibulae – Wadenbeinköpfchen** | Fibula | Z-Anatomy | geprüft | Normale zeigt nach lateral; oberes Ende der Fibula, 19 mm unter der Spitze an der breitesten Stelle des Kopfes (nachgemessen). |
| 66 | **Collum fibulae – Fibulahals** | Fibula | Z-Anatomy | geprüft | Nachgemessen: Kopf am breitesten 12–18 mm unter der Spitze, Verjüngung bis etwa 45 mm; Anker bei 37 mm, also im Hals. Für die Abfrage: das Band reicht bis an den unteren Kopfrand. |
| 67 | **Corpus fibulae – Wadenbeinschaft** | Fibula | Z-Anatomy | geprüft | Band im oberen Drittel des Schafts, von lateral und hinten gleich hoch; als Fläche ein Ausschnitt des ganzen Schafts. |
| 68 | **Malleolus lateralis – Außenknöchel** | Fibula | Z-Anatomy | geprüft | Normale zeigt nach lateral; distales Ende der Fibula, von vorne unten links (lateral). |
| 69 | **Trochlea tali – Sprungbeinrolle** | Talus | Z-Anatomy | geprüft | Normale zeigt nach oben; obere Gelenkrolle des Talus, von hinten und lateral oben auf dem Körper (Kopf und Hals vorne frei). |
| 70 | **Tuber calcanei – Fersenhöcker** | Calcaneus | Z-Anatomy | geprüft | Normale nach hinten; hinterer Fersenhöcker, untere mediale Partie (Processus medialis). Der Achillessehnen-Ansatz liegt etwas darüber, gehört aber zum selben Höcker. |
| 71 | **Sustentaculum tali** | Calcaneus | Z-Anatomy | geprüft | Normale nach medial; von vorne ein Vorsprung oben auf der medialen Seite, von medial im vorderen oberen Teil – das Stützregal unter dem Talus. |
| 72 | **Tuberositas ossis navicularis** | Os naviculare | Z-Anatomy | geprüft | Von hinten unten medial, von medial an der Unterseite: plantar-mediale Ecke des Kahnbeins (Ansatz Tibialis posterior). |
| 73 | **Basis ossis metatarsi I – 1. Mittelfußknochen, Basis** | Os metatarsi I | Regel | geprüft | Regel (oben, hinteres Fünftel): Oberseite des proximalen Endes, von lateral und vorne eindeutig. |
| 74 | **Corpus ossis metatarsi I – 1. Mittelfußknochen, Körper** | Os metatarsi I | Regel | geprüft | Korrigiert: Regel „oben“ in z 0,40–0,60 lag bei 40 % und die Fläche (25 mm) reichte bis in die Basis; jetzt z 0,50–0,55 und Radius 12 mm. Neu gerendert: Band in der Schaftmitte, Basis und Kopf frei. |
| 75 | **Caput ossis metatarsi I – 1. Mittelfußknochen, Köpfchen** | Os metatarsi I | Regel | geprüft | Lag schon auf dem Kopf (81 %). Mit der korrigierten Regel (z 0,90–1,00, siehe Korrekturen) jetzt mittiger: Oberseite des Köpfchens. |
| 76 | **Basis ossis metatarsi II – 2. Mittelfußknochen, Basis** | Os metatarsi II | Regel | geprüft | Regel: Oberseite des proximalen Endes, von medial und hinten eindeutig. |
| 77 | **Corpus ossis metatarsi II – 2. Mittelfußknochen, Körper** | Os metatarsi II | Regel | geprüft | Korrigiert: Regel „oben“ in z 0,40–0,60 lag bei 40 % und die Fläche (25 mm) reichte bis in die Basis; jetzt z 0,50–0,55 und Radius 12 mm. Neu gerendert: Band in der Schaftmitte. |
| 78 | **Caput ossis metatarsi II – 2. Mittelfußknochen, Köpfchen** | Os metatarsi II | Regel | geprüft | Korrigiert: Regel „oben“ in z 0,80–1,00 traf wegen des Gefälles nach vorne den Hals; jetzt z 0,90–1,00. Neu gerendert: auf dem Köpfchen, nicht mehr am Hals. |
| 79 | **Basis ossis metatarsi III – 3. Mittelfußknochen, Basis** | Os metatarsi III | Regel | geprüft | Regel: Oberseite des proximalen Endes. |
| 80 | **Corpus ossis metatarsi III – 3. Mittelfußknochen, Körper** | Os metatarsi III | Regel | geprüft | Korrigiert: Regel „oben“ in z 0,40–0,60 lag bei 40 % und die Fläche (25 mm) reichte bis in die Basis; jetzt z 0,50–0,55 und Radius 12 mm. Neu gerendert: Band in der Schaftmitte. |
| 81 | **Caput ossis metatarsi III – 3. Mittelfußknochen, Köpfchen** | Os metatarsi III | Regel | geprüft | Korrigiert: Regel „oben“ in z 0,80–1,00 traf wegen des Gefälles nach vorne den Hals; jetzt z 0,90–1,00. Neu gerendert: auf dem Köpfchen, nicht mehr am Hals. |
| 82 | **Basis ossis metatarsi IV – 4. Mittelfußknochen, Basis** | Os metatarsi IV | Regel | geprüft | Regel: Oberseite des proximalen Endes. |
| 83 | **Corpus ossis metatarsi IV – 4. Mittelfußknochen, Körper** | Os metatarsi IV | Regel | geprüft | Korrigiert: Regel „oben“ in z 0,40–0,60 lag bei 40 % und die Fläche (25 mm) reichte bis in die Basis; jetzt z 0,50–0,55 und Radius 12 mm. Neu gerendert: Band in der Schaftmitte (vorher lag die Fläche fast über dem ganzen Knochen). |
| 84 | **Caput ossis metatarsi IV – 4. Mittelfußknochen, Köpfchen** | Os metatarsi IV | Regel | geprüft | Lag schon auf dem Kopf (85 %). Mit der korrigierten Regel (z 0,90–1,00) jetzt mittiger auf dem Köpfchen. |
| 85 | **Basis ossis metatarsi V – 5. Mittelfußknochen, Basis** | Os metatarsi V | Regel | geprüft | Regel: Oberseite des proximalen Endes. |
| 86 | **Corpus ossis metatarsi V – 5. Mittelfußknochen, Körper** | Os metatarsi V | Regel | geprüft | Korrigiert: Regel „oben“ in z 0,40–0,60 lag bei 40 % und die Fläche (25 mm) reichte bis in die Basis; jetzt z 0,50–0,55 und Radius 12 mm. Neu gerendert: Band in der Schaftmitte, Tuberositas frei. |
| 87 | **Caput ossis metatarsi V – 5. Mittelfußknochen, Köpfchen** | Os metatarsi V | Regel | geprüft | Lag schon auf dem Kopf (88 %). Mit der korrigierten Regel (z 0,90–1,00) auf dem Köpfchen. |
| 88 | **Tuberositas ossis metatarsi V** | Os metatarsi V | Regel | geprüft | Regel (am weitesten lateral im hinteren Drittel): Höcker an der Außenseite der Basis, von lateral und hinten eindeutig (Ansatz Fibularis brevis). |

## Linke Seite (Stufe 1b)

**Stand:** 08.12.2026 · **Geprüft von:** Claude.

### Ergebnis

- **88 von 88 linken Punkten geprüft und freigegeben.** Kein Punkt musste draußen bleiben.
- Sichtbare linke Punkte in der App: **88**
- **3 von 3 linken Teilen** des Os coxae geprüft und freigegeben.
- Sichtbare linke Teile in der App: **3**
- **32 linke Knochen:** Benennung, Seite und Reihenfolge stimmen.
- **Zusammen** zeigt die App jetzt 176 Punkte und 6 Teile an 72 Knochen.

### So wurde geprüft

- **Spiegelung:** Das Modell ist an der Mittelebene (x = 0) spiegelgleich. Jeder linke Anker ist der rechte mit umgedrehtem x, danach auf den linken Knochen eingerastet (`spiegle_anker` in `pipeline/build_knochen.py`).
- **0,1-mm-Beweis:** Liegt ein gespiegelter Anker mehr als 0,1 mm neben dem linken Knochen, bricht der Bau ab. Ein linker Marker kann also nur falsch sitzen, wenn schon der rechte falsch sitzt.
- **Größter Abstand aus dem Bau:** **0,02 mm** bei 91 gespiegelten Einträgen mit 102 Ankern (im Mittel 0,001 mm).
- **Prüfblätter:** dieselben drei Ansichten je Punkt wie rechts, nur für die linke Seite, nummeriert L1 bis L88. Die schrägen Knochenansichten kommen gespiegelt von vorne links.
- **Je Punkt geprüft:**
  - Die Markierung sitzt am linken Gegenstück derselben Stelle wie rechts.
  - Die Seite stimmt: Laterale Punkte zeigen sich „von links“, mediale „von rechts“.
- **Achsen:** Am linken Bein liegt lateral bei +x.
- **Neu erzeugen:**

  ```
  .venv/bin/python -I pipeline/build_inhalte.py --alle --anker build/anker.json --aus build/strukturen-alle.json
  SEITE=links node pipeline/pruefbilder.mjs build/strukturen-alle.json build/pruefbilder-links
  ```

### Linke Knochen (32)

- **Becken:** Os coxae links. Es war schon in Stufe 1 im Modell, jetzt mit Punkten und Teilen.
- **Bein:**
  - Femur.
  - Patella vorne am Knie.
  - Tibia medial, Fibula lateral.
- **Fußwurzel:**
  - Talus auf dem Calcaneus.
  - Os naviculare medial, Os cuboideum lateral.
  - Ossa cuneiformia von medial nach lateral: mediale, intermedium, laterale.
- **Strahlen und Zehen:**
  - Ossa metatarsi I–V und die Phalangen I–V in Reihenfolge.
  - Großzehe medial, ohne Phalanx media.
- **Ossa sesamoidea:** zwei unter dem Köpfchen von Os metatarsi I.
- **Seite im Bild:** Von oben liegt die Großzehe des linken Fußes rechts im Bild, von unten links. Beides stimmt.

### Linke Teile des Os coxae (3)

| Teil | Entscheidung | Grund |
|---|---|---|
| **Os ilium – Darmbein** | geprüft | Von links und von hinten: Außenfläche der linken Darmbeinschaufel. |
| **Os ischii – Sitzbein** | geprüft | Von hinten und von links: unten hinten am Sitzbeinhöcker. |
| **Os pubis – Schambein** | geprüft | Von vorne und von medial: vorne unten am Schambeinkörper nahe der Symphyse. |

### Alle linken Punkte

L*n* ist das Spiegelbild von Nr. *n* der rechten Liste oben.

| Nr | Punkt | Entscheidung | Grund |
|---:|---|---|---|
| L1 | **Seitenflächen Wirbelkörper Th12–L4** | geprüft | Von links: die linken Seitenflächen von Th12 bis L4 leuchten, fünf Wirbel, L5 nicht. Von hinten liegen die Flecken auf der linken Seite. |
| L2 | **Procc. costales L1–L5 – Rippenfortsätze L1–L5** | geprüft | Von links und von hinten: je ein Fleck an den linken Rippenfortsätzen von L1 bis L5. |
| L3 | **Crista iliaca – Darmbeinkamm** | geprüft | Von vorne und von links: oberer Rand der linken Darmbeinschaufel (Linie: eine Stelle). |
| L4 | **Spina iliaca anterior superior – oberer, vorderer Darmbeinstachel** | geprüft | Von vorne: vorderes Ende des Kamms, lateral. Von medial: vorne oben am Flügel. |
| L5 | **Spina iliaca anterior inferior – unterer, vorderer Darmbeinstachel** | geprüft | Von vorne und von links: Vorderrand unter der SIAS, über dem Acetabulum. |
| L6 | **Spina iliaca posterior superior – oberer, hinterer Darmbeinstachel** | geprüft | Von medial und von hinten: hinteres Ende des Darmbeinkamms. |
| L7 | **Spina iliaca posterior inferior – unterer, hinterer Darmbeinstachel** | geprüft | Von hinten und von medial: Hinterrand unter der SIPS, über der Incisura ischiadica major. |
| L8 | **Linea glutea anterior** | geprüft | Von links: Mitte der Facies glutea im oberen Drittel (Linie: eine Stelle). |
| L9 | **Linea glutea posterior** | geprüft | Von links: hinterer oberer Teil der Facies glutea nahe dem Hinterrand (Linie: eine Stelle). |
| L10 | **Linea glutea inferior** | geprüft | Von links: knapp über dem Acetabulum (Linie: eine Stelle). |
| L11 | **Fossa iliaca** | geprüft | Von vorne und von medial: Innenfläche der Darmbeinschaufel, vorderer Teil. |
| L12 | **Facies auricularis** | geprüft | Von medial: hinterer Teil der Innenseite, gegenüber dem Os sacrum. |
| L13 | **Tuberositas iliaca** | geprüft | Von medial und von hinten: hinten oben an der Innenseite, über der Facies auricularis. |
| L14 | **Linea arcuata** | geprüft | Von medial und von vorne: Übergang der Schaufel zum kleinen Becken (Linie: eine Stelle). |
| L15 | **Tuber ischiadicum – Sitzbeinhöcker** | geprüft | Von links und von hinten: tiefster hinterer Teil des Sitzbeins. |
| L16 | **Spina ischiadica – Sitzbeindorn** | geprüft | Von medial und von hinten: Fortsatz am Hinterrand zwischen großer und kleiner Incisura. |
| L17 | **Incisura ischiadica major – große Sitzbeineinziehung** | geprüft | Von hinten und von medial: große Einziehung zwischen SIPI und Spina ischiadica. |
| L18 | **Incisura ischiadica minor – kleine Sitzbeineinziehung** | geprüft | Von hinten und von medial: kleine Einziehung zwischen Spina ischiadica und Tuber. |
| L19 | **Corpus ossis ischii – Sitzbeinkörper** | geprüft | Von links: unter und hinter dem Acetabulum, Übergang zum Tuber. |
| L20 | **Ramus ossis ischii – Sitzbeinast** | geprüft | Von links und von vorne: unterer Rahmen des Foramen obturatum vor dem Tuber (Linie: eine Stelle). |
| L21 | **Tuberculum pubicum** | geprüft | Von links und von vorne: Höcker am Oberrand des Schambeins nahe der Symphyse. |
| L22 | **Pecten ossis pubis – Schambeinkamm** | geprüft | Von vorne: Oberseite des oberen Schambeinasts (Linie: eine Stelle). Liegt wie rechts dicht am Fleck für Ramus superior. |
| L23 | **Ramus superior ossis pubis – oberer Schambeinast** | geprüft | Von vorne und von medial: oberer Schambeinast zwischen Acetabulum und Symphyse. |
| L24 | **Ramus inferior ossis pubis – unterer Schambeinast** | geprüft | Von vorne und von links: unterer Rahmen des Foramen obturatum auf der Schambeinseite. |
| L25 | **Facies symphysialis** | geprüft | Von vorne und von medial: mediale Endfläche des Schambeins. |
| L26 | **Acetabulum – Hüftpfanne** | geprüft | Von links: in der Hüftpfanne. |
| L27 | **Facies lunata – halbmondförmige Gelenkfläche** | geprüft | Von links: oberer Teil der Pfanne (Pfannendach). |
| L28 | **Fossa acetabuli** | geprüft | Von links: Mitte und unterer Teil der Pfanne. |
| L29 | **Incisura acetabuli** | geprüft | Von links: Lücke im unteren Pfannenrand zum Foramen obturatum hin. |
| L30 | **Limbus acetabuli – knöcherner Pfannenrand** | geprüft | Von links: auf dem knöchernen Pfannenrand, hinten (Linie: eine Stelle). |
| L31 | **Foramen obturatum** | geprüft | Von vorne und von medial: Flecken am Rahmen der Öffnung. |
| L32 | **Caput femoris – Oberschenkelkopf** | geprüft | Von vorne und von medial: auf dem Oberschenkelkopf. |
| L33 | **Fovea capitis – Hüftkopfgrube** | geprüft | Von medial: kleine Grube auf dem Hüftkopf. |
| L34 | **Collum femoris – Oberschenkelhals** | geprüft | Von medial und von vorne: Hals zwischen Kopf und Trochanteren. |
| L35 | **Trochanter major – großer Rollhügel** | geprüft | Von links: Außenfläche des großen Rollhügels. Liegt wie rechts dicht an der lateralen Fläche. |
| L36 | **Trochanter major, Spitze – Spitze des großen Rollhügels** | geprüft | Nah von oben und von vorne: oberste Spitze des großen Rollhügels. |
| L37 | **Trochanter major, laterale Fläche – seitliche Fläche des großen Rollhügels** | geprüft | Von links und von vorne: Außenfläche des großen Rollhügels. |
| L38 | **Fossa trochanterica** | geprüft | Nah von oben-medial: Grube hinter dem Hals; in den Lehrbuch-Ansichten verdeckt, wie rechts. |
| L39 | **Trochanter minor – kleiner Rollhügel** | geprüft | Von medial und von hinten: Höcker hinten-medial unter dem Hals. |
| L40 | **Linea intertrochanterica** | geprüft | Von vorne: Vorderseite zwischen den Rollhügeln (Linie: eine Stelle). |
| L41 | **Crista intertrochanterica** | geprüft | Von hinten: Leiste zwischen den Rollhügeln (Linie: eine Stelle). |
| L42 | **Linea pectinea** | geprüft | Von hinten: medial unter dem kleinen Rollhügel (Linie: eine Stelle). |
| L43 | **Tuberositas glutea** | geprüft | Von hinten und von links: hinten-lateral am oberen Schaft. |
| L44 | **Linea aspera** | geprüft | Von hinten: Mitte der Schaftrückseite (Linie: eine Stelle). |
| L45 | **Linea aspera, Labium mediale** | geprüft | Von hinten und von medial: medialer Rand im unteren Drittel (Linie: eine Stelle). |
| L46 | **Linea aspera, Labium laterale** | geprüft | Von hinten und von links: lateral vom Fleck der medialen Lippe (Linie: eine Stelle). |
| L47 | **Vorderseite Femurschaft** | geprüft | Von vorne: Mitte der Schaftvorderseite. |
| L48 | **Condylus medialis femoris** | geprüft | Von hinten und nah von unten: der mediale der beiden Kondylen. |
| L49 | **Condylus lateralis femoris** | geprüft | Von hinten und von links: der laterale der beiden Kondylen. |
| L50 | **Epicondylus medialis** | geprüft | Von medial: Vorsprung an der Innenseite über dem Kondylus. |
| L51 | **Epicondylus lateralis** | geprüft | Von links: Vorsprung an der Außenseite über dem Kondylus. |
| L52 | **Facies patellaris** | geprüft | Von vorne: Gleitrinne zwischen den Kondylen. |
| L53 | **Fossa intercondylaris** | geprüft | Von hinten: Grube zwischen den Kondylen. |
| L54 | **Facies articularis patellae** | geprüft | Von hinten und von medial: Rückfläche der Kniescheibe. |
| L55 | **Condylus medialis tibiae** | geprüft | Von medial und von hinten: medialer Teil des Tibiakopfes. |
| L56 | **Condylus lateralis tibiae** | geprüft | Von links und von vorne: lateraler Teil des Tibiakopfes. |
| L57 | **Area intercondylaris anterior** | geprüft | Nah von oben: vorderer Teil der Plateaumitte. |
| L58 | **Area intercondylaris posterior** | geprüft | Nah von oben und von hinten: hinterer Teil der Plateaumitte. |
| L59 | **Eminentia intercondylaris** | geprüft | Nah von oben: Mitte des Plateaus zwischen den Gelenkflächen. |
| L60 | **Tuberositas tibiae** | geprüft | Von vorne und von links: Höcker unter dem Plateau, leicht lateral wie rechts. |
| L61 | **Facies medialis tibiae** | geprüft | Von medial und von vorne: tastbare Innenfläche am oberen Schaft. |
| L62 | **Margo anterior tibiae** | geprüft | Von vorne: in der Mittellinie, auf der Schienbeinkante. |
| L63 | **Malleolus medialis – Innenknöchel** | geprüft | Von medial und von vorne: distales Ende der Tibia. |
| L64 | **Facies articularis inferior** | geprüft | Von hinten: Unterseite der distalen Tibia (zum Talus). |
| L65 | **Caput fibulae – Wadenbeinköpfchen** | geprüft | Von links und von vorne: oberes Ende der Fibula. |
| L66 | **Collum fibulae – Fibulahals** | geprüft | Band unter dem Kopf. Reicht wie rechts bis an den unteren Kopfrand. |
| L67 | **Corpus fibulae – Wadenbeinschaft** | geprüft | Band im oberen Drittel des Schafts, von links und hinten gleich hoch. |
| L68 | **Malleolus lateralis – Außenknöchel** | geprüft | Von links und von vorne: distales Ende der Fibula. |
| L69 | **Trochlea tali – Sprungbeinrolle** | geprüft | Von hinten und von links: obere Gelenkrolle des Talus. |
| L70 | **Tuber calcanei – Fersenhöcker** | geprüft | Von hinten und von medial: untere mediale Partie des Fersenhöckers. |
| L71 | **Sustentaculum tali** | geprüft | Von medial und von vorne: Stützregal oben auf der medialen Seite. |
| L72 | **Tuberositas ossis navicularis** | geprüft | Von hinten und von medial: plantar-mediale Ecke des Kahnbeins. |
| L73 | **Basis ossis metatarsi I – 1. Mittelfußknochen, Basis** | geprüft | Von links und von vorne: Oberseite des proximalen Endes. |
| L74 | **Corpus ossis metatarsi I – 1. Mittelfußknochen, Körper** | geprüft | Band in der Schaftmitte, Basis und Kopf frei. |
| L75 | **Caput ossis metatarsi I – 1. Mittelfußknochen, Köpfchen** | geprüft | Von vorne und von medial: Oberseite des Köpfchens. |
| L76 | **Basis ossis metatarsi II – 2. Mittelfußknochen, Basis** | geprüft | Von medial und von hinten: Oberseite des proximalen Endes. |
| L77 | **Corpus ossis metatarsi II – 2. Mittelfußknochen, Körper** | geprüft | Band in der Schaftmitte. |
| L78 | **Caput ossis metatarsi II – 2. Mittelfußknochen, Köpfchen** | geprüft | Von vorne und von medial: auf dem Köpfchen. |
| L79 | **Basis ossis metatarsi III – 3. Mittelfußknochen, Basis** | geprüft | Von medial und von vorne: Oberseite des proximalen Endes. |
| L80 | **Corpus ossis metatarsi III – 3. Mittelfußknochen, Körper** | geprüft | Band in der Schaftmitte. |
| L81 | **Caput ossis metatarsi III – 3. Mittelfußknochen, Köpfchen** | geprüft | Von medial und von vorne: auf dem Köpfchen. |
| L82 | **Basis ossis metatarsi IV – 4. Mittelfußknochen, Basis** | geprüft | Von hinten und von links: Oberseite des proximalen Endes. |
| L83 | **Corpus ossis metatarsi IV – 4. Mittelfußknochen, Körper** | geprüft | Band in der Schaftmitte. |
| L84 | **Caput ossis metatarsi IV – 4. Mittelfußknochen, Köpfchen** | geprüft | Von medial und von vorne: auf dem Köpfchen. |
| L85 | **Basis ossis metatarsi V – 5. Mittelfußknochen, Basis** | geprüft | Von hinten und von links: Oberseite des proximalen Endes. |
| L86 | **Corpus ossis metatarsi V – 5. Mittelfußknochen, Körper** | geprüft | Band in der Schaftmitte, Tuberositas frei. |
| L87 | **Caput ossis metatarsi V – 5. Mittelfußknochen, Köpfchen** | geprüft | Von links und von vorne: auf dem Köpfchen. |
| L88 | **Tuberositas ossis metatarsi V** | geprüft | Von links und von hinten: Höcker an der Außenseite der Basis. |
