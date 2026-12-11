# Gelenkknorpel: Design (Ergänzung zu Stufe 5a)

**Stand:** 11.12.2026 · **Gehört zu:** `2026-12-07-3d-lernatlas-design.md` §8 („Gelenkknorpel [C]“) · **Ergänzt:** Plan `docs/superpowers/plans/2026-12-10-stufe-5a-baender.md`. Der Knorpel war dort unter „Nicht in 5a“ eingeordnet und kommt jetzt mit in diese Runde.

## Wunsch

Der Nutzer will zuerst die Ebene mit **Bändern und den Hilfseinrichtungen der Gelenke**, und zwar **„ohne Kapsel jedoch mit Knorpel“**. Er lernt für die Anatomieprüfung. Am Modell soll er sehen, **welche Flächen eines Gelenks überknorpelt sind**: am Hüftkopf alles bis auf die Fovea capitis, an der Patella die Rückfläche, am Fuß die vielen kleinen Gelenkflächen. Später kommt eine **Gelenkansicht** dazu, die alle Hilfseinrichtungen eines Gelenks zeigt. Der Knorpel muss dafür schon als eigene Struktur je Gelenk vorliegen.

## Ziele

- **Hyaliner Gelenkknorpel** liegt als eigene, antippbare Struktur in Ebene 2 („Bänder“). Er ist bläulich-weiß, wie im Bauplan §8 festgelegt, und hebt sich klar von Knochen, Bändern und Menisken ab.
- **Eine Struktur je Gelenk und Seite**, nach der Liste `gelenke` in `app/data/strukturen.json`.
  - Dabei sind: Hüftgelenk, Kniegelenk (femorotibial und femoropatellar), Art. tibiofibularis, OSG, USG hinten und vorne, Chopart, Lisfranc, Zehengrund-, Zehenmittel- und Zehenendgelenke.
  - Die Struktur umfasst die Knorpelflächen **beider** Gelenkpartner.
- **Karte** mit „vereinfacht dargestellt“. Alles, was die Karte zeigt, steht wörtlich in der Zusammenfassung oder hat eine eigene Quelle.
  - Aus der Zusammenfassung: „hyaliner Gelenkknorpel“; „Caput femoris bis auf Fovea capitis“; „Facies lunata (knorpelig)“; „Facies articularis patellae“.
  - Den lateinischen Namen (Cartilago articularis) trägt der Builder vorher mit Quelle in Tab 1 ein.
- **Rechts gebaut, links gespiegelt**, wie bei Knochen und Muskeln.

## Nicht-Ziele (diese Runde)

- **Gelenkkapseln.** Der Nutzer hat sie bewusst abgewählt.
- **Knorpel an ISG, Symphyse, Wirbeln, Sakrokokzygealgelenk** und an Gelenken, die nicht in `gelenke` stehen (z. B. zwischen den Keilbeinen). Für keines davon nennt der Bauplan §8 Knorpel.
- **Faserknorpel.** Menisken und Labrum kommen schon aus Z-Anatomy (Plan 5a, Task 3).
- **Gelenkansicht**, Karten-Verknüpfung (Punkte ↔ Muskeln), Nerven, die **Vasti** an der Patella. Das kommt in späteren Runden.

## Was nicht passieren darf

- Knorpel, der **in den Partnerknochen, einen Meniskus oder das Labrum ragt**.
- **Treppenränder**, die dem 3-mm-Dreiecksnetz des Knochens folgen.
- **Zu viel Fläche:** Knorpel, der wie blaue Farbe über den ganzen Knochen läuft, statt die Gelenkfläche nachzuzeichnen.
- Kartentext ohne Beleg.

## Was die Daten vorgeben (Sonden vom 11.12.2026)

- **Z-Anatomy hat keinen hyalinen Knorpel für das Bein.** Die benannten Gelenkflächen dort (z. B. „Head of femur“, „Trochlea of talus“) sind nur Beschriftungslinien. `merkmal_anker` liefert daraus **einen Punkt je Fläche**, aber keine Fläche.
- **Gelenkspalt im Modell** (Ecke zu Ecke, rechts; Minimum / 5-%-Wert):

  | Gelenk | Minimum | 5-%-Wert |
  | --- | --- | --- |
  | Hüfte | 1,7 mm | 3,9 mm |
  | Femur–Tibia | 1,8 mm | 5,0 mm |
  | Femur–Patella | 3,6 mm | 5,3 mm |
  | OSG | 1,7 mm | 2,9 mm |
  | Fibula–Talus | 0,8 mm | 2,0 mm |
  | Fuß | 0,3–1,0 mm | 1,0–2,3 mm |

  Die **2–4 mm** aus Bauplan §8 passen also nur an Hüfte und Knie. **Am Fuß** würde Knorpel dieser Dicke in den Nachbarknochen ragen.
- **Haltung:** Das Bein ist gestreckt. In den unteren 6 cm des Femurs liegt nur gut **jeder zehnte Punkt** näher als 8 mm an Tibia oder Patella. Von den **hinteren Kondylen** liegt **kein einziger** Punkt so nah.
- **Netzauflösung nach der Glättung:** Kanten im Mittel bis 3,1 mm (`stufen_fuer`). Die Patella hat roh nur 140 Punkte.

## Ansätze

1. **Spalt füllen:** Knorpel überall dort, wo der Partner entlang der Normalen nah ist. Er füllt höchstens knapp den halben Spalt.
   - ➕ Deckt alle Fußgelenke automatisch ab; die Ränder folgen der Kontaktfläche.
   - ➖ Erfasst nur, was **in dieser Haltung** anliegt. An den großen Gelenken fehlt viel.
2. **Jede Fläche von Hand umreißen.**
   - ➕ Genau an den großen Gelenken.
   - ➖ Am Fuß Dutzende kleine Flächen, viel Handarbeit und fehleranfällig.
3. **Gewählt: Kombination.** Ansatz 1 als Grundlage. Dazu werden **vier große Flächen gezielt ergänzt**, die in Streckhaltung nicht anliegen: **Caput femoris** (ohne Fovea), **Femurkondylen + Facies patellaris**, **Patella-Rückfläche**, **Trochlea tali**.
   - Gewählt hat das der Assistent: Der Nutzer hat das „Wie“ überlassen.

## Bauweise

1. **Gelenkfläche finden.**
   - **Grundlage:** Ein Punkt des geglätteten Knochens gehört zur Fläche, wenn der Strahl entlang seiner Normalen den Partnerknochen innerhalb der **Fangweite** trifft (`strahltreffer`).
     - Startwerte: 6 mm an Hüfte, Knie und OSG; 3 mm am Fuß.
     - Wie die Fangweiten am Ende stehen, entscheidet der Builder nach Prüfbildern.
   - **Ergänzung der vier großen Flächen:** Methode je Fläche entscheidet der Builder. Mögliche Wege:
     - **Bewegung durchspielen:** den Partner um das Gelenk drehen und alle Kontaktzonen vereinigen. Hüfte: um den Mittelpunkt einer Kugel, die an den Hüftkopf angepasst ist. OSG: um die Achse durch die Malleolen. Knie: um die Achse durch die Epikondylen, 0–120°.
     - **Einfache Formregel**, z. B. Patella-Rückfläche: nach hinten zeigende Punkte oberhalb der Spitze.
     - Die Z-Anatomy-Anker (`merkmal_anker`) dienen als Prüfpunkte.
   - **Fovea capitis bleibt frei.** Prüfpunkt ist der Anker „Fovea for ligament of head of femur“; das Lig. capitis femoris setzt dort an.
2. **Dicke.**
   - Die Dicke ist **höchstens 45 % des örtlichen Spalts**: entlang der Normalen bis zum nächsten Nachbarn, also Partnerknochen, Meniskus oder Labrum. Zwei Knorpelschichten zusammen füllen damit höchstens 90 % des Spalts.
   - Obergrenze 2 mm. An der Patella 3 mm, weil dort der Spalt am größten ist.
   - Wo kein Nachbar erreichbar ist (die ergänzten Flächen), gilt die Obergrenze.
   - Zum Rand hin läuft die Dicke über etwa 2 mm auf null aus.
   - Ergebnis: Am Fuß bleibt ein **dünner Belag**. Abweichung vom Bauplan §8 („2–4 mm“), hier begründet.
3. **Glatter Rand.**
   - Das Netz im Bereich der Fläche wird auf Kanten von höchstens etwa 1 mm verfeinert.
   - Eine geglättete Zugehörigkeit (0…1) wird an der 0,5-Linie geschnitten.
   - Der Rand folgt damit nicht den Dreiecken des Knochens.
4. **Geschlossene Schale.**
   - Außen liegt die Fläche um die Dicke nach außen versetzt, innen 0,2 mm im Knochen. Beide sind am Rand verbunden.
   - So sieht der Knorpel auch ohne Knochenebene richtig aus.
   - Der Knochen verdeckt nichts davon; ob dafür ein Tiefenversatz nötig ist, entscheidet der Builder.
5. **Einbau in Plan 5a:**
   - **Neuer Task 4b „Knorpel“** nach Task 4. Er braucht Menisken und Labrum für die Spaltmessung.
   - Die Teile kommen in `baender.glb` mit `art = "knorpel"`, Kennung `knorpel-<gelenk-id>`.
   - Task 5 bekommt die Farbe: bläulich-weiß, glänzender als die Menisken (Startwert `0xc9dcef`, Rauheit 0,25), deutlich unterscheidbar von `faserknorpel 0xd2e0ea`.
   - Größenbudget wie in Plan 5a; die Einzeldatei bleibt unter 16 MiB.

## Prüfungen (Mindestumfang)

- **Pytest:**
  - Kein Außenpunkt liegt im Partnerknochen, in einem Meniskus oder im Labrum.
  - Die Dicke ist überall höchstens 45 % des Spalts.
  - Im Umkreis von 4 mm um den Fovea-Anker liegt kein Knorpel.
  - Die hinteren Femurkondylen, die Patella-Rückfläche und die Trochlea tali sind zum größten Teil bedeckt. Die Schwellen legt der Builder nach Prüfbild fest.
  - Links ist rechts gespiegelt.
- **E2E:** Ebene „Bänder“ an, auf den Hüftkopf tippen. Es öffnet sich die Knorpelkarte des Hüftgelenks mit „vereinfacht dargestellt“.
- **Texte:** Jeder Kartensatz steht in der Zusammenfassung oder in Tab 1.
- **Prüfbilder** von Hüfte, Knie (vorn, hinten, Patella von hinten), OSG und Fuß gehen an den Nutzer.

## Dem Builder überlassen

- Fangweiten, die Methode zum Ergänzen je großer Fläche und die Schwellen der Bedeckungstests.
- Wie fein das Netz verfeinert wird und wie stark die Zugehörigkeit geglättet wird.
- Der genaue Farbton (in der App gegen Knochen und Menisken prüfen).
- Wie die Karte aufgebaut ist, im Rahmen von `karteModell`.
