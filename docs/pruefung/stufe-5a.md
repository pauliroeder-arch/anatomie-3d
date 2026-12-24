# Prüfprotokoll Stufe 5a: Bänder, Hilfseinrichtungen der Gelenke, Gelenkknorpel

**Stand:** 12.12.2026 · **Geprüft von:** Claude. Bauplan §17: Claude prüft jedes Prüfbild und korrigiert Fehler vor der Freigabe. Deine Durchsicht ist freiwillig.

## Ergebnis

- **42 von 42** Strukturen der rechten Seite geprüft und freigegeben: Bänder, Menisken, Labrum acetabuli, Hoffa-Fettkörper, Membrana interossea, Syndesmose und drei Schleimbeutel. Jede liegt dort, wohin ihr Name und ihre Kartenzeilen führen, und hat ihre erwartete Form.
- **Linke Seite:** 42 Spiegelbilder, auf Prüfbildern gesehen; ein Test vergleicht jedes linke Band mit dem gespiegelten rechten (1 mm, wo Z-Anatomy selbst spiegelgleich ist).
- **Gelenkknorpel:** **29 von 29** Knorpelpaaren der rechten Seite auf Prüfbildern geprüft und freigegeben, links 29 Spiegelbilder (eigene Prüfbilder von Hüfte, Knie, Patella, Sprunggelenk und Großzehe). Erzeugt und **vereinfacht dargestellt** (Z-Anatomy hat fürs Bein keinen Gelenkknorpel); die Karten sagen das. Grenzen unten im Abschnitt Gelenkknorpel.
- **Grenzen der Quelle:** Z-Anatomy hat kein Lig. meniscofemorale posterius und keinen vorderen tibiotalaren Anteil des Lig. deltoideum (3 von 4 Anteilen). Die Karten sagen das. Die Ligg. sacroiliaca posteriora haben in der Grundform Löcher; sie sind übernommen, nicht nachgebessert.

## So wurde geprüft

- **Werkzeug:** `pipeline/pruefbilder-ebene.mjs` öffnet die App, schaltet die Ebene ein und wählt jede Struktur wie beim Antippen. Andere Strukturen der Ebene und die Knochen der anderen Seite sind ausgeblendet, die Knochen dieser Seite stehen blass zur Orientierung.
- **Zwei Ansichten je Struktur:** aus sechs Richtungen (vorne, hinten, lateral, medial, unten, oben) die mit dem meisten sichtbaren Anteil, dazu die beste quer dazu.
- **Über den Bildern:** Name, ID, Gruppe und die ersten zwei Kernzeilen der Karte.
- **Geprüft wurde:** Lage (Ursprung und Ansatz am richtigen Knochen), Form (glatt, kein flaches Papier, nicht von innen gezeichnet), beim Lig. patellae der Verlauf von der Patellaspitze zur Tuberositas tibiae.
- **Neu erzeugen:**

  ```
  EBENE=baender node pipeline/pruefbilder-ebene.mjs build/pruefbilder-baender
  EBENE=baender SEITE=links node pipeline/pruefbilder-ebene.mjs build/pruefbilder-baender-links
  EBENE=knorpel node pipeline/pruefbilder-ebene.mjs build/pruefbilder-knorpel
  .venv/bin/pytest tests/test_baendermodell.py tests/test_knorpelmodell.py
  ```

## ISG und Becken (6)

- **Ligg. sacroiliaca anteriora:** Platte vor dem ISG, vom Kreuzbein zur Darmbeinschaufel.
- **Ligg. sacroiliaca interossea:** im Spalt zwischen Kreuzbein und Darmbein, von hinten nur am Rand zu sehen.
- **Ligg. sacroiliaca posteriora:** breiter Fächer hinter dem ISG; mit Löchern aus der Grundform.
- **Lig. iliolumbale:** vom Querfortsatz L5 zum Beckenkamm.
- **Lig. sacrotuberale:** vom Kreuzbeinrand zum Tuber ischiadicum.
- **Lig. sacrospinale:** vom Kreuzbeinrand zur Spina ischiadica, vor dem sacrotuberale.

## Hüfte (6)

- **Lig. iliofemorale:** umgekehrtes Y von der Spina iliaca anterior inferior zur Linea intertrochanterica.
- **Lig. pubofemorale:** vom Schambein zum Femur, unten vorne.
- **Lig. ischiofemorale:** hinten vom Sitzbein über den Schenkelhals.
- **Zona orbicularis:** dünner Ring um den Schenkelhals.
- **Lig. capitis femoris:** von der Incisura acetabuli zur Fovea capitis, von unten durch die Incisura zu sehen.
- **Labrum acetabuli:** Ring auf dem Pfannenrand, Farbe Faserknorpel.

## Knie (13)

- **Lig. patellae:** von der Patellaspitze zur Tuberositas tibiae.
- **Retinacula patellae mediale und laterale:** Platten beiderseits der Patella.
- **Lig. collaterale tibiale:** breit, medial vom Epicondylus zur Tibia.
- **Lig. collaterale fibulare:** schmaler Strang lateral vom Epicondylus zum Fibulakopf, frei vom Meniskus.
- **Ligg. cruciata anterius und posterius:** in der Fossa intercondylaris, gekreuzt.
- **Lig. transversum genus:** vorne zwischen den Menisken.
- **Lig. popliteum obliquum und arcuatum:** hinten über der Kapselgegend, das arcuatum Y-förmig zum Fibulakopf.
- **Menisci medialis und lateralis:** auf dem Tibiaplateau, der mediale C-förmig, der laterale fast ringförmig.
- **Corpus adiposum infrapatellare:** hinter dem Lig. patellae unter der Patella, Farbe Fett.

## Unterschenkel und Sprunggelenke (9)

- **Membrana interossea cruris:** zwischen Tibia und Fibula über fast die ganze Länge.
- **Syndesmosis tibiofibularis:** vordere und hintere Platte zwischen den distalen Enden von Tibia und Fibula.
- **Ligg. talofibulare anterius und posterius, calcaneofibulare:** klein, vom Außenknöchel nach vorne, hinten und unten.
- **Lig. deltoideum:** Fächer vom Innenknöchel (3 Anteile).
- **Lig. calcaneonaviculare plantare (Pfannenband):** vom Sustentaculum tali zum Os naviculare, an der Sohle.
- **Lig. talocalcaneum interosseum:** im Sinus tarsi, von außen kaum zu sehen.
- **Lig. bifurcatum:** klein, Y-förmig vor dem Sinus tarsi.

## Fuß (5)

- **Lig. plantare longum:** vom Calcaneus zum Os cuboideum und zu den Basen der Ossa metatarsi II–V.
- **Aponeurosis plantaris:** breite Platte unter der Sohle vom Tuber calcanei nach vorn, die tiefste Struktur.
- **Lig. metatarsale transversum profundum:** zwischen den Köpfchen der Mittelfußknochen.
- **Ligg. collateralia und plantaria:** an den Zehengelenken.

## Schleimbeutel (3)

- **Bursa iliopectinea:** vor dem Hüftgelenk, durchscheinend.
- **Recessus suprapatellaris:** vor dem distalen Femurschaft oberhalb der Patella, durchscheinend.
- **Bursa m. semimembranosi:** hinten medial am Tibiakopf, durchscheinend.

## Gelenkknorpel (29)

Geprüft mit `EBENE=knorpel node pipeline/pruefbilder-ebene.mjs` (je Paar zwei Ansichten, nur die beiden Knochen des Paars, Knochen halb durchsichtig) und mit Nahaufnahmen der großen Flächen. Bläulich-weiß in der App, auf den Prüfbildern grau (Auswahlfarbe).

- **Hüfte (1):** Caput femoris bedeckt bis auf die **Fovea capitis**; Facies lunata als **Hufeisen**, **Fossa acetabuli frei**. Kein Knorpel am Schenkelhals und über dem Pfannenrand (Regel „nur an der Kopfkugel“, siehe Entscheidungen).
- **Knie (2):** Femurkondylen bis weit nach hinten bedeckt (tiefe Beugung), Tibiaplateau medial und lateral; **Patella-Rückfläche** oberhalb der Spitze bedeckt, Facies patellaris femoris an der Trochlea.
- **Tibiofibulargelenk (1):** nur oben am Fibulakopf, als Ring.
- **Sprunggelenke (4):** Trochlea tali von oben ganz bedeckt, Gegenfläche an der Tibia; Malleolengabel lateral an der Fibula; USG hinterer und vorderer Teil, Talus–Os naviculare.
- **Fußwurzel und Mittelfuß (6):** Calcaneus–Os cuboideum und die fünf Lisfranc-Paare als dünne Beläge in den engen Gelenkspalten.
- **Zehen (15):** Grundgelenke I–V und die Sesambeine der Großzehe, Mittelgelenke II–V, Endgelenke I–V; kleine Kappen an den Gelenkenden.

**Bekannte Grenzen (vereinfacht):**

- **Wo Z-Anatomy-Strukturen ineinander stecken, fehlt der Knorpel:** ein schmaler Streifen am Hüftkopf unter dem Labrum, Aussparungen am Tibiaplateau unter den Menisken, die Mitte des Tibiofibulargelenks. Von außen sind diese Stellen verdeckt.
- **Trochlea und Kondylen** sind nicht durchgehend verbunden; an der Trochlea ist der mediale Anteil schmaler als in Wirklichkeit.
- **Fibula–Talus:** ein paar kleine Inseln am Talus neben der Gelenkfläche.
- **Am Fuß** ist der Knorpel wegen der engen Spalten nur ein dünner Belag (höchstens 45 % des Spalts); in der Gesamtansicht sieht man ihn kaum, isoliert schon.
