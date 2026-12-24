# Stufe 5a: Entscheidungen beim Bauen

Was Claude beim Bauen von Stufe 5a (Bandebene und Gelenkknorpel) selbst entschieden hat, in der Reihenfolge der Entscheidungen. Jede Zeile: **was entschieden wurde** — warum — was es kostet, falls es falsch war. Der Plan dazu: `docs/superpowers/plans/2026-12-10-stufe-5a-baender.md`, der Entwurf zum Knorpel: `docs/superpowers/specs/2026-12-11-gelenkknorpel-design.md`.

## Von dir entschieden

- **Zuerst eine Ebene mit Bändern und Gelenk-Hilfseinrichtungen**, dann Gelenkansicht, Kartenverknüpfung, Nerven.
- **Ohne Gelenkkapsel, mit Gelenkknorpel.**
- **Entwurf zum Knorpel freigegeben** („Ja passt, fang an“).

## Task 1–2: Bänder aus den Z-Anatomy-Modifiern

- **Kantenschärfe (Creases) wird mitgelesen und wie in Blender gerechnet** — alle Subsurf-Modifier der Bänder nutzen sie; ohne sie würden Menisken und Labrum rund statt keilförmig — kostet, falls falsch: nichts fürs Lesen.
- **Creases nach OpenSubdiv** (gleichmäßiges Abklingen, Mischung beim Übergang) — folgt aus dem Punkt davor — kostet, falls falsch: Menisken, Labrum, Lig. sacrotuberale weichen leicht von Blender ab.
- **Solidify wie Blender: die neue Schale ist umgekehrt** — nur so zeigen beide Seiten nach außen; ein Volumentest legt es fest — kostet nichts.
- **Creases überstehen das Verdicken** (Retinacula patellae, Schleimbeutel behalten scharfe Plattenkanten) — kostet, falls falsch: Kanten etwas runder oder schärfer.
- **„Use Limit Surface“ nicht nachgebaut** — Unterschied höchstens etwa 0,5 mm, in der App unsichtbar — kostet, falls falsch: Bänder um Bruchteile eines Millimeters voller als in Blender.

## Task 3: Inhalte der Bänder

- **Test „erfundenes Latein“ leert auch den Beleg** — sonst trüge der Beleg beim Lig. collaterale fibulare jedes Latein — kostet nichts.
- **„Cartilago articularis | Gelenkknorpel | DocCheck“ schon in Task 3 in die Namenstabelle** — ein Export für Bänder und Knorpel — kostet nichts.

## Task 4: Bandmodell

- **Lig. patellae aus dem schon über die Patella gelegten M. rectus femoris geschnitten** — so liegt das Band im Muskel, wie die App ihn zeigt — kostet, falls falsch: Band und Muskel lägen um Millimeter versetzt.
- **Spiegeltest „auf 1 mm“ nur, wo Z-Anatomy selbst spiegelgleich ist**; Lig. sacrotuberale (3,9 mm), Lig. sacrospinale (4,7 mm) und Hoffa-Fettkörper (1,6 mm) weichen schon in Z-Anatomy ab — kostet, falls falsch: links und rechts um wenige Millimeter verschieden, wie in Z-Anatomy.
- **„Aponeurosis plantaris liegt am tiefsten“ = tiefster Punkt**, nicht Mittelwert — kostet nichts.

## Task 4b: Inhalte des Knorpels

- **Knorpelpaare tragen Latein, Quelle und Hinweis aus dem Kopf von `knorpel.toml`**; dafür eine Zeile `quelle` mehr als im Plan — kostet, falls falsch: eine Zeile umbenennen.
- **Ein Paar ohne passendes Gelenk bricht schon beim Laden ab** — kostet nichts, der Bau bricht so oder so ab.

## Task 4c–4d: Knorpel erzeugen

- **Ein Punkt, der schon im Nachbarknochen liegt, hat Spalt 0** — sonst fiele gerade die engste Stelle eines Gelenks aus der Kontaktzone — kostet, falls falsch: Nachbarnetze müssen nach außen zeigen (tun sie).
- **Punkte, die nur in der Bewegung berührt werden, bleiben in ihrer Zone** — sonst verlören die hinteren Femurkondylen ihren Knorpel.
- **Kantenlänge der Knorpelfläche 1,6 mm statt 1,2 mm** — bei 1,2 mm wäre die Datei größer als die erlaubten 1,5 MiB — kostet, falls falsch: etwas gröbere Ränder an kleinen Zehenflächen.
- **Patella-Rückfläche nach der Formregel des Entwurfs**: nach hinten zeigende Punkte oberhalb der Spitze (unteres Viertel frei) — beim reinen Gleiten berührte immer derselbe schmale Streifen das Femur, nur 40 % der Rückfläche bekamen Knorpel; in Wirklichkeit kippt die Patella beim Beugen — kostet, falls falsch: die Grenze ist eine Höhenlinie statt der echten Kontur.
- **Kein Knorpel, wo die Fläche schon im Partnerknochen, im Labrum oder in einem Meniskus steckt**: diese Punkte fallen nach dem Glätten mit ihren Dreiecken weg — die Knochen von Z-Anatomy überlappen an fast jedem Gelenk; von außen sind diese Stellen ohnehin verdeckt. Ein erster Versuch mit 0,5 mm Abstand plus Sicherheitsring ließ an den dicht gepackten Zehengelenken nichts übrig — kostet, falls falsch: in der Isolierung schmale knorpelfreie Streifen, z. B. am Hüftkopf unter dem Labrum.
- **Fossa acetabuli frei wie die Fovea capitis** — ihr Anker lag im Knorpel, obwohl der Spalt dort 6,5 mm ist (Facies lunata ≈ 4 mm); die Zusammenfassung nennt nur die „Facies lunata (knorpelig)“ — kostet nichts.
- **Hüfte: Knorpel nur an der Kopfkugel** — in Ruhe und Bewegung zählt an der Pfanne nur, was höchstens 6 mm, am Kopf nur, was höchstens 3 mm außerhalb der Kugel liegt (vorher 20 mm Zuschnitt in der Bewegung, in Ruhe keine Grenze) — bei Flexion 120° mit Abduktion stieß der Schenkelhals an den vorderen-oberen Pfannenrand; das ist Anschlag (Impingement), keine Gelenkfläche, und ergab einen Knorpelring am Hals und einen Fleck über dem Pfannenrand. Ein Test prüft den Abstand zur Kopfkugel (höchstens 8 mm) — kostet, falls falsch: der Knorpel am Rand des Kopfes endet etwas früher.
- **Größenbudget der Knorpeldatei 3 MiB statt 1,5 MiB** — die Knorpelflächen am Femur übernehmen dessen feines Netz, eine gröbere Fläche spart dort nichts, und Vereinfachen beim Packen könnte die dünne Schicht unter die Knochenoberfläche drücken; die ganze Seite bleibt mit gut 9 MiB weit unter 16 MiB — kostet, falls falsch: gut 1 MB mehr Ladezeit.
- **Schubrichtung beim Durchspielen = mittlere Normale der Gelenkfläche**, mit dem Knochen mitgedreht (statt Hauptachse) — die Hauptachse kippt bei flachen Flächen um 90° — kostet, falls falsch: Zonen in der Bewegung zu klein.
- **Beugen dreht so, dass der bewegte Knochen nach hinten wandert; Hüfte: Flexion und Abduktion** — der Plan nannte nur Achse und Winkel; ein Test prüft, dass die hinteren Kondylen bedeckt sind.
- **Beim Durchspielen nur Ausschnitte der Knochen rechnen** — ganze Femurnetze kosteten Minuten je Stellung — kostet nichts, außerhalb liegt nichts in Reichweite.
- **Jede Insel der Zone wird vor dem Glätten auf ihr Maximum gehoben** — sonst glättete das Mitteln winzige Zehenflächen weg und der Bau brach ab — kostet, falls falsch: Zehenkappen etwas größer als die rohe Zone.
- **Dicke gegen alle Partnerknochen, nicht nur den des Paares; erst Minimum-, dann Mittelwertfilter** — so bleibt die 45-%-Grenze auch am Rand eines anderen Gelenks — kostet, falls falsch: dünnerer Knorpel an Rändern.
- **Der Bericht nennt je Paar die Knochen und die Kappen** — die Modelltests teilen damit das Netz — kostet nichts.
- **Eigener Innen-Test (Strahl-Parität)** für „kein Knorpel im Nachbarn“ — kostet nichts, eigener Test.

## Nachtrag: iOS

- **Modelle mit meshopt gepackt (`gltfpack -cc`), Seite 3,2 statt 9,0 MiB** — in der Claude-App auf iOS vor 26.2 kam mit 9,0 MiB „This browser isn't supported“, die Version mit 6,0 MiB lief. Der Viewer lässt dort nur Seiten zu, die claude.ai ohne Anmelde-Cookie ausliefert („page ticket alone“); welche das sind, entscheidet der Server, die Grenze liegt zwischen 6,0 und 9,0 MiB. Ein Test hält die Seite bei höchstens 6,0 MiB. Im Browser verglichen: alle 423 889 Punkte an derselben Stelle, alle 322 Netze vollständig — kostet, falls falsch: ein Decoder mehr vom CDN (three.js).

## Task 5: Bandebene in der App

- **Der Titel „Durchsichtigkeit: Bänder“ wird im Browser-Test geprüft**, nicht als Einheitstest — er braucht die Seite — kostet nichts.
- **Ob ein Netz den Tiefenpuffer beschreibt, hängt an seiner eigenen Deckkraft** (Schleimbeutel 0,45), nicht am Regler — sonst verdeckte ein Schleimbeutel Knochenpunkte — kostet nichts.
- **Schleimbeutel-Test prüft den Tiefenpuffer** (Schleimbeutel schreibt nicht hinein, Marker dahinter bleiben sichtbar) und einen Knochenpunkt auf dem Femur hinter dem Recessus — eine Gegenprobe zeigte, dass das Antippen schon über den Fokus geht (gewählter Knochen: alle Bänder sind „Geister“) — kostet nichts.
