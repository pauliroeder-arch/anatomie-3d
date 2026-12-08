# Entscheidungen beim Bau von Stufe 1

Alle Entscheidungen, die beim Bau ohne Rückfrage getroffen wurden, im Wortlaut aus dem Arbeitsprotokoll.
Aufbau jeder Zeile: **was entschieden wurde** — warum — was es kostet, falls es falsch war.

Insgesamt **91 Entscheidungen** und **5 zurückgestellte Kleinigkeiten**.

## Vorabprüfung (Schnittstellen zwischen den Tasks)

1. build_inhalte.py reads anker.json and passes {id: entry["anker"]} to baue_strukturen — keeps T3's pure interface; T3 tests call baue_strukturen with plain lists — cost if wrong: none (adapter only).

## Task 2

1. Namenstabelle führt Grundnamen (Os metatarsi, Phalanx proximalis, Vertebra thoracica …), nummerierte Knochen (Os metatarsi III) werden in Task 3 über den Grundnamen geprüft — eine Zeile je Knochenart statt 39 Zeilen, lesbarer fürs Lernen — kostet, falls falsch: Task 3 muss die Ziffer abtrennen.
2. Gelenktabelle zusätzlich mit ISG und Symphyse (Quelle: Abschnitt 2) — sonst fehlen Becken und Kreuzbein die Gelenkzeile — kostet nichts.
3. zwei zusätzliche Tests (unbekannte Überschrift → KeyError; leerer Satz zählt nicht als „steht drin“) — schützt Task 3 vor stillen Fehlern — kostet nichts.
4. veraltete Zeile in Abschnitt 6 des Dokuments korrigiert („Entwurf, wartet auf deine Freigabe“ → „freigegeben, Bau läuft“) — Nutzer hat freigegeben — kostet nichts.

## Task 3

1. 41 Knochen statt 39 — die Aufzählung im Plan (2 Hüftbeine, Sacrum, Coccyx, Th12–L5, Femur, Patella, Tibia, Fibula, 26 Fußknochen, Sesambeine) ergibt 41, Startup.blend hat genau diese 41 Objekte (das Objekt „Proximal phalanx of 3rd finger of foot.r“ gibt es nicht, nur einen Namenstext) — kostet, falls falsch: nichts, Test prüft 41.
2. Punkte = genau Anhang A (88 Punkte, 3 Teile); weitere U/A-Punkte der Muskeltabellen (Facies glutea, Linea musculi solei …) kommen mit dem Fragenpool in Stufe 2 — Spec bindet sie an den Fragenpool (Abfrage-Modus = Stufe 2), Plan sagt „genau Anhang A“ — kostet, falls falsch: Suche findet diese Punkte erst in Stufe 2.
3. Gelenke mit zwei Seiten (`seiten = [[…], […]]`) statt einer Partnerliste; Chopart, Lisfranc, Zehengelenke und Zwischenwirbelverbindungen je Gelenk einzeln — die Gelenkzeile einer Karte nennt nur die Knochen auf der anderen Seite (MT IV → Os cuboideum, nicht MT V) — kostet nichts.
4. Lateinische Namen, die so nicht wörtlich im Skript stehen (aufgelöste Kurzformen wie „Incisura ischiadica minor“ aus „major + minor“), tragen `beleg` = wörtliche Stelle; build schreibt build/namen.txt zum Gegenlesen. Nummerierte Knochen werden über den Grundnamen der Namenstabelle geprüft — kostet, falls falsch: ein falsch aufgelöster Name fällt erst beim Gegenlesen auf.
5. getrenntes Feld `tabellenbegriffe` für den Abgleich mit den Muskeltabellen (Vorgabe: latein + aliase), Abgleich an Wortgrenzen; `aliase` bleiben reine Suchbegriffe — sonst landen Hilfsbegriffe wie „Fibula (Caput“ in der Suche — kostet nichts.
6. `bezug_text = true` zeigt bei wenigen Punkten (Lineae gluteae, Acetabulum, Foramen obturatum, Corpus ossis metatarsi) den wörtlichen Zelltext hinter dem Muskel — „Gluteus medius“ an der Linea glutea anterior wäre ohne „zwischen … und …“ ungenau — kostet nichts.
7. `radius_mm` optional mit Vorgabe je Form (punkt 10, linie 20, flaeche 25, Teil 45) — kostet nichts.
8. CLI build_inhalte.py hat zusätzlich --bericht (Ordner für bezuege.txt/namen.txt, Vorgabe build/), --inhalte und --zusammenfassung — Tests schreiben sonst in build/ — kostet nichts.
9. Gelenkzeile trennt Gelenke mit „; “ statt „, “ (Plan-Beispiel) — Gelenknamen enthalten selbst Kommas („Unteres Sprunggelenk, hinterer Teil“), mit „, “ unlesbar — kostet nichts, Test angepasst.
10. gleichnamige Gelenke einer Karte zusammengefasst („Zwischenwirbelverbindung (mit L2, L4)“), gleichnamige Partner mit Seite („Os coxae rechts, Os coxae links“) — sonst doppelte bzw. mehrdeutige Namen — kostet nichts.
11. Knochen ohne im_skript: Kern bleibt „nicht im Skript“ (Plan), die belegte Gelenkzeile (DocCheck) steht unter „mehr“ — die recherchierten Gelenkpartner wären sonst unsichtbar — wenn falsch: eine Zeile zu viel hinter „mehr“.
12. Hierarchie der Listen: Punkte eines sichtbaren Teils hängen am Teil, nicht zusätzlich am Knochen; ohne sichtbaren Teil direkt am Knochen — kürzere Listen (ADHS), Hüftbein sonst 34 Einträge — wenn falsch: ein Tipp mehr bis zum Punkt.
13. Teile bekommen denselben Hinweis wie Linien/Flächen („Die Markierung zeigt die Lage, nicht die genaue Ausdehnung.“) — Os ilium wird als Kreis um einen Anker markiert — kostet nichts.
14. suchbegriffe = aliase (Latein und Deutsch durchsucht die Suche ohnehin); Bezug hat zusätzlich `text` (ganze Zelle) für bezug_text und bezuege.txt — kostet nichts.
15. Latein wird an Wortgrenzen geprüft (Zusammenfassung.enthaelt_wort, sonst zählte „Ossa metatarsi I“ in „Ossa metatarsi II–IV“), Deutsch als Teilstring (Beugung: „Zehengrundgelenk“ in „Zehengrundgelenke“) — wenn falsch: ein deutscher Name könnte als Wortanfang durchrutschen; namen.txt wird gegengelesen.
16. lade_inhalte bricht bei unbekanntem Feld oder falschem Typ ab (ValueError, CLI meldet „Abbruch: …“) — Tippfehler in der von Hand gepflegten TOML fielen sonst still auf Vorgaben zurück — kostet nichts.
17. bezuege.txt gegengelesen, zwei Lücken geschlossen: Linea aspera + „Labium mediale/laterale“ (sonst fehlt Adductor magnus), Condylus medialis tibiae + „Pes anserinus superficialis“ (Skript: gemeinsamer Ansatz dort; sonst fehlen Sartorius, Semitendinosus) — Tests ergänzt.
18. Lisfranc-Mitte paarweise getrennt (Cun. intermedium–MT II, Cun. laterale–MT III) — als Gruppe gelesen behauptete die Karte, das mittlere Keilbein artikuliere mit MT III (falsch); paarweise ist die Dokumentzeile richtig, wenn auch nicht vollständig (MT II berührt auch Cun. mediale/laterale) — wenn falsch: ein Partner weniger auf 4 Karten.
19. Merke-Zeilen mit Zusammenhang: MT I „**Hallux valgus**: …“, MT II/III ganze Spreizfuß-Zeile (vorher Bruchstücke, die wie normale Anatomie wirkten); Strahl-Zeilen (Dorsal/Medial/Lateral) mit der Zeile „Stützstrahlen“ davor; neue Prüfung: Ausschnitt ohne seine fette Überschrift → Fehler (außer Überschrift = Eintrag selbst oder Ausschnitt beginnt fett) — wenn zu streng: eine Zeile muss länger zitiert werden.
20. „höchstens 3 Kernzeilen“ (Task 9) zählt die Zeile „**Knochen:** …“ nicht mit, sie wird dort zum Link; test_punktkarten_kurz hält das für alle Punkte fest (Trochanter major: U, A, Tastbar + Knochen) — wenn falsch: Task 9 muss eine Zeile nach „mehr“ schieben.

## Task 4

1. Fächerecke je Polygon = Ecke mit den kürzesten Diagonalen, die weder Polygonkante noch schon gewählte Diagonale sind (Plan: „Polygone als Fächer“) — Z-Anatomy hat Zeltecken (zwei Polygone teilen um eine Ecke zwei Kanten: Hüftbein 2×, Kreuzbein 2×, L4, Mittelphalanx III); der Fächer um die erste Ecke legte dort dieselbe Diagonale in beide → doppelte Dreiecke, Kanten mit 3 Flächen, Loop-Unterteilung brach ab — Kosten falls falsch: keine (gleiche Dreieckszahl, nur andere Diagonalen)
2. `bereinigen` vor dem Glätten: entartete und doppelte Flächen, an Kanten mit > 2 Flächen fällt die kleinste weg (Kreuzbein: 3 Splitter ≤ 0,06 mm²), lose Punkte (Kreuzbein 21, Steißbein 4, L3 20, Fibula 19) — trimesh-Loop verlangt ≤ 2 Flächen je Kante — Kosten falls falsch: bei anderen Netzen könnte eine echte kleine Fläche wegfallen (winziges Loch)
3. gespiegelte Objekte (Determinante −1, Hip bone.l) bekommen umgekehrten Umlaufsinn — sonst zeigten ihre Flächen nach innen — Kosten falls falsch: keine (Test: Volumen links = rechts > 0)
4. Schwellen `stufen_fuer` 3,1/6,5 mm statt 2,0/4,0 (Plan) und statt 2,5/5,0 (Plan-Ausweichwert: 407 900 > 350 000 Dreiecke) — 222 587 Dreiecke (64 % Budget), längste mittlere Kante nach dem Glätten 3,1 mm bei allen Knochen, beide Schwellen in Lücken der Verteilung (3,08|3,18 und 6,20|7,44), Reserve für spätere Schichten — Kosten falls falsch: L1, L3–L5, Kreuzbein, Grundphalanx I und alle feineren Knochen bleiben ungeglättet (Kanten ≤ 3,08 mm) und wirken nah herangezoomt leicht kantig; zwei Zahlen ändern
5. Normalen selbst gerechnet (`geometrie.punktnormalen`, winkelgewichtet wie trimesh) statt scipy als neue Abhängigkeit — ohne scipy fiel trimesh auf eine Schleife zurück (58 s, 41 Tracebacks), jetzt 2,8 s — Kosten falls falsch: keine (Test vergleicht mit trimesh)
6. `test_budget` prüft das ausgelieferte app/models/knochen.glb (Größe, Dreiecke aus dem GLB-JSON) und den Bericht nur, wenn build/ existiert (nicht eingecheckt); dazu `test_modell_knoten` (alle 41 IDs als Knotennamen) — ein Test nur auf den Bericht liefe im frischen Klon nicht — Kosten falls falsch: keine

## Task 5

1. Foramen obturatum bekommt vier Regel-Anker rund um den Rand (extrem oben/unten/vorne/hinten, nahe „Obturator foramen“ 25 mm, Radius 15 mm) statt des Z-Anatomy-Merkmals — dessen Linie zeigt in die Lochmitte, 15,8 mm vom Knochen (Plan: > 15 mm → Regel); ein einzelner eingerasteter Anker hätte nur eine Seite des Lochs gefärbt, vier färben den Rahmen (Rand von der Mitte: oben 23, unten 17, vorne 26, hinten 21 mm; Anker 32–49 mm auseinander) — Kosten falls falsch: der Ring sitzt etwas neben dem Lochrand; das Prüfbild in Task 10 zeigt es
2. `linienenden` wendet Hooks wie Blenders Modifier-Stapel der Reihe nach an (im lokalen Raum: inv(linie_welt) @ ziel_welt @ parentinv) — für einen Hook identisch mit der Plan-Formel; Z-Anatomy hat höchstens einen Hook je Linie (50 mit, 19 ohne, alle Kraft 1, Abfall 0) — Kosten falls falsch: keine
3. `build_knochen.py` sammelt alle Anker-Fehler und schreibt dann gar nichts (auch kein GLB), wie build_inhalte.py — Kosten falls falsch: keine
4. Merkmal-Anker eines Punkts mit mehreren Knochen rasten auf den nächsten dieser Knochen ein; Regel-Anker nehmen die geglätteten Punkte (Abstand vor dem Einrasten 0); Koordinaten auf 10 µm gerundet, roh_mm auf 0,01 mm — Kosten falls falsch: keine
5. `naechster_oberflaechenpunkt` rechnet mit numpy über alle Dreiecke (Lot in der Ebene, sonst nächster Kantenpunkt) statt trimesh.proximity (bräuchte rtree) — Kosten falls falsch: keine (≤ 61 000 Dreiecke je Knochen, wenige ms)

## Task 6

1. three 0.187.0 enthält keine three.*.min.js mehr (nur build/three.module.js + three.core.js) — die unminifizierten Originale werden geladen; jsDelivr komprimiert sie beim Ausliefern (Brotli) — kostet bei Fehlannahme etwa 1,5 MB mehr Download ohne Kompression.
2. three.js kommt zur Laufzeit von jsDelivr (feste Version, SRI-Prüfsumme je Datei in der Import-Map) statt als eigene Dateien unter app/vendor/ — der Bauplan erlaubt Skripte von jsdelivr ausdrücklich (Spec Z. 49), und eine Veröffentlichung eigener Kopien verlangt, jede fremde Datei vorher ganz zu lesen (2,1 MB Bibliothekscode). scripts/vendor.mjs wird zu scripts/importmap.mjs (schreibt die Import-Map samt Prüfsummen aus node_modules/three in app/index.html; --pruefen meldet Abweichungen); die Tests liefern die CDN-Adressen aus node_modules aus — kostet bei Fehlannahme: ohne jsDelivr startet die 3D-Ansicht nicht (dann erscheint die Fehlermeldung mit „Neu laden“, Suche und Karte laufen weiter).
3. Das Modell liegt als Asset beim Artefakt (/_blob/0def5c8e14252395059e5cc5501e4c06), nicht als Datei — claude.ai liefert .glb nicht als Artefakt-Datei aus (publish_files: HTTP 400); app/js/modell.js hält Adresse und sha256, test-js/modell.test.mjs vergleicht die sha256 mit app/models/knochen.glb, der Testserver bildet /_blob/<id> auf die Datei ab — kostet bei Fehlannahme: nach jedem neuen Modell neu hochladen und modell.js anpassen (der Test schlägt sonst fehl).
4. Test „zeigt Modell“ prüft statt des Mittelpixels: Anteil Nicht-Hintergrund > 2 %, Schwerpunkt höchstens 0,2 von der Bildmitte, linke obere Ecke = Hintergrund — die Bildmitte der Startansicht liegt im Leerraum zwischen den Knochen (Modell schmal und hoch), das Mittelpixel wäre Hintergrund, obwohl das Modell richtig im Bild steht — kostet nichts (prüft mehr als der Plan).
5. zusätzliche Datei e2e/hilfen.mjs (oeffneApp, bildAuswerten, CDN-Adressen aus node_modules, fremde Anfragen werden abgefangen und gemeldet) mit Option skala (deviceScaleFactor für Prüfbilder); e2e/server.mjs mit blobs — kostet nichts.
6. Preußischblau nachts #8fc3f5 (Plan nennt nur #0b4f8a; das hätte auf #0f1217 nur 2,2:1) — nachts 10,1:1 auf Grund und 9,2:1 auf Fläche, tags #0b4f8a 8,4:1 — kostet nichts.
7. test-js/ schon in Task 6 angelegt (Plan: ab Task 8) für importmap.test.mjs und modell.test.mjs; npm test läuft ab jetzt mit — kostet nichts.

## Task 7

1. Antippen im Modell wählt ohne Kameraflug (Kamera bleibt, nur Fokus); __atlas.waehle(id) fliegt standardmäßig (für Suche und Kartenlisten), {fliegen: false} nicht — Spec §15 „Ruhig: keine Animation ohne deinen Tipp“ und §10 „Kamera fliegt“ nach der Suche; wer tippt, schaut schon hin — kostet bei Fehlannahme: ein Parameter in main.js.
2. __atlas.bildschirmPosition(id) eines Knochens = Schwerpunkt seiner Netzpunkte (Viewer.schwerpunkt, Ergebnis zwischengespeichert) statt Box-Mitte; der Schwerpunkt liegt bei Röhrenknochen im Schaft, also sicher im Bild auf dem Knochen; Ziel des Kameraflugs bleibt die Box-Mitte (mitteVon) — kostet nichts.
3. Bildausschnitt beim Flug: Knochen = Hüllkugel seiner Box, Teil/Punkt = Mittel der Anker mit Radius max(6 cm, 3 × radius, Streuung + radius); Abstand = Radius / sin(halber kleinerer Bildwinkel) × 1,15, in den Zoomgrenzen; die Blickrichtung bleibt (Plan sagt nur 650 ms ease-in-out) — kostet bei Fehlannahme: ein Punkt erscheint zu nah oder zu fern, drei Zahlen.
4. Marker = runde Punkte 12 px in Preußischblau #0b4f8a mit weißem Rand (Linkfarbe, weil antippbar; Karmin bleibt der Markierung vorbehalten), 3 mm zur Kamera versetzt, Tiefentest an (verdeckte bleiben unsichtbar); ein Marker je Anker; ohne die gewählte Struktur selbst; bei Punkten mit mehreren Knochen die Punkte all dieser Knochen — kostet nichts.
5. Tipp-Regel ergänzt: nur Haupttaste (Rechtsklick dreht nie eine Auswahl um), ein neuer erster Zeiger (isPrimary) räumt liegengebliebene Zeiger weg — sonst sperrte ein verlorenes pointerup alle späteren Tipps — kostet nichts.
6. Namensschild (Latein fett lang=la, Deutsch darunter, ohne Quelle nur Latein) verschwindet nur, wenn der Anker außerhalb des Bildes liegt, nicht wenn ein Knochen ihn verdeckt (das hieße ein Strahltest je Bild) — kostet bei Fehlannahme: beim Drehen zeigt die Linie kurz auf die Rückseite.
7. zusätzliche Viewer-Methoden strahl(x, y) (alle Treffer, auch für Tests) und schwerpunkt(id), main.js: __atlas.struktur(id); e2e/hilfen.mjs: Option kontext (hasTouch, reducedMotion) und pixelBei; 10 statt 5 E2E-Tests (dazu Flugdauer, Blässe, Marker sichtbar/verdeckt, Karmin + Namensschild) — kostet nichts.

## Task 8

1. Tippfehler-Stufe vergleicht jedes Eingabewort mit Namenswort-Anfängen der Länge n − e … n + e (e = erlaubte Fehler) statt nur n — sonst kostet eine fehlende oder überzählige Taste 2 statt 1 („trochnter“ gegen „trochante“ = 2); Spec §10: „Tippfehler (bis 2 Buchstaben daneben)“; „40 − 5 × Distanz“ = Summe über die Eingabewörter — kostet bei Fehlannahme: etwas mehr Treffer auf der Tippfehler-Stufe (die Liste bleibt bei 6).
2. Gleichstand-Reihenfolge: Rang → Sprache (Latein vor Abkürzung vor Deutsch, Nutzerwunsch „Latein hat prio“) → Typ (muskel, knochen, teil, punkt) → kürzerer getroffener Name → Latein alphabetisch; Gegenprobe: vertauschte Sprachreihenfolge lässt den Test scheitern — kostet nichts.
3. baueIndex lässt nur Teile und Punkte ohne Anker weg; andere Typen (ab Stufe 3 Muskeln) kommen hinein — Plan nennt Muskeln in Vorsatz- und Typregel, „nur Knochen sowie Teile und Punkte mit Ankern“ war auf Stufe 1 gemünzt — kostet nichts.
4. Gleiche lateinische Namen (Os coxae rechts/links) zeigen im Vorschlag die Seite aus der ID („Hüftbein, links“); Treffer bekommt dann ein Feld seite — sonst zwei gleiche Zeilen „Os coxae / Hüftbein“; „rechts/links“ ist Bedientext, kein Strukturname — kostet nichts.
5. E2E „Tippfehler-Suche“ prüft Auswahl und Namensschild statt Kartentitel (die Karte kommt erst in Task 9, dort wird der Titel ergänzt) und lädt die echten Inhalte plus Trochanter major (Testdaten mit Anker aus dem heutigen Bau), weil app/data noch keine freigegebenen Punkte hat — kostet nichts.
6. Fehler aus Task 7 behoben: die SVG-Klasse .hinweis kollidierte mit der Statuszeile p#hinweis (die wäre beim Anzeigen absolut über die ganze Seite gelegt worden und hätte das Modell blockiert) → .schildlinie; Test „Inhalte fehlen: Hinweis in der Spalte, Modell bleibt bedienbar“ RED (Hinweis 1280×800) → GREEN — kostet nichts.
7. Escape schließt die Liste; auf Touch-Geräten verliert das Feld nach der Auswahl den Fokus (Tastatur geht zu, Modell und Karte sind zu sehen); Tests über den Brief hinaus: Schreibweisen, Gleichstand, Vorsatz, Tippfehler (Unit), Combobox-ARIA und Tasten, Vorschlagsinhalt und Klick (E2E) — kostet nichts.

## Task 9

1. Kartenmodell erweitert: Listeneinträge tragen `deutsch` (Latein fett, Deutsch klein darunter, Nutzerwunsch „Latein hat prio“), Listen tragen `offen` (Liste „Knochen“ sichtbar unter den Kernzeilen, alle anderen Listen im Bereich „mehr“); der Plan nannte `eintraege: {id, text}[]` — kostet nichts.
2. „nicht im Skript“ erscheint als leiser Hinweis (kursiv) statt als fette Kernzeile; die Pipeline schreibt es als Kernzeile, karteModell zieht es heraus — kostet nichts.
3. Kernzeilen: nur die mit ** markierten Teile fett (600), der Rest normal; „Kernzeilen fett“ im Brief würde sonst die Betonung aus der Zusammenfassung verwischen — kostet bei Fehlannahme: eine CSS-Zeile.
4. Schließen der Karte (Knopf oder Escape) hebt die Auswahl auf (Fokus, Marker, Namensschild weg), wie ein Tipp auf den Hintergrund; Karte und Auswahl hängen zusammen — kostet bei Fehlannahme: eine Zeile in main.js (beiSchliessen).
5. Handy: Karte als Blatt unten (eigene Rasterzeile unter dem Modell, höchstens 50 dvh, scrollt in sich), `.spalte` dort `display: contents`; Laptop: Spalte rechts wie bisher — Spec §15 (Skizze) und Layout-Kommentar — kostet bei Fehlannahme: das aside verliert in manchen Browsern auf dem Handy seine Landmark-Rolle.
6. Fehler aus der Sichtprüfung behoben: der Kameraflug rechnete auf dem Handy mit dem Modellfeld ohne Karte (Femur 148 von 332 px hoch); jetzt erst die Karte, dann der Flug, und fliegeZu liest die Containergröße neu (groesse() rechnet nur bei Änderung); Test „Handy: Kameraflug rechnet mit der offenen Karte“ RED → GREEN — kostet nichts.
7. Zustand für den Neustart: Snapshot `{auswahl, kamera: {position, ziel}}` (Kamera zusätzlich, damit eine neue Version dieselbe Ansicht zeigt); Start nach der Server-Anleitung (`hot.ready(start)`, sonst `start(hot.data ?? {})`); mit Kamera kein Flug, ohne Kamera Flug zur Auswahl; unbrauchbare Werte werden ignoriert — kostet nichts.
8. Ebenen-Leiste erscheint erst mit dem Modell (ohne Modell nutzlos); „Knochen“ aus → auch Marker und Namensschild weg, nichts antippbar (strahl liefert []); Durchsichtigkeit 0–80 % in 5er-Schritten — kostet nichts.
9. Knopf in der Kopfzeile heißt „Quellen“ (kurz fürs Handy), der Dialog „Quellen & Lizenzen“; Links nur für https-Adressen; BodyParts3D als Text ohne Link (deren Server ist von hier aus nicht erreichbar, Adresse ungeprüft), Z-Anatomy verlinkt das GitHub-Repository — kostet nichts.
10. Ohne geladene Inhalte keine Karte (der Hinweis in der Spalte sagt warum); kommen die Inhalte nach einer Auswahl, erscheint die Karte nachträglich — kostet nichts.
11. Test „localStorage wirft“ war sofort grün, weil die App localStorage nicht nutzt; er bleibt als Schutz für spätere Stufen — kostet nichts.
12. Tests über den Brief hinaus: Karte (Latein/Deutsch, 3 Kernzeilen, Knochen-Link, mehr, Schließen 44 px, Escape), Fehler melden mit erlaubter Zwischenablage, Ebenen, Zustand (snapshot, data, ready), Kameraflug auf dem Handy; der Handy-Test prüft außerdem „Karte unten“ und „scrollt in sich“ — kostet nichts.

## Deutsche Namen (Zwischenschritt vor Task 10)

1. Nutzerwunsch „Deutsch und Latein, Latein hat Prio“ als Zwischenschritt vor Task 10 umgesetzt: 43 Knochenpunkte und 3 Gelenke (Tibiofibulargelenk, tibiofibulare Syndesmose, Sakrokokzygealgelenk) bekommen deutsche Namen aus DocCheck Flexikon und Wikipedia; 31 neue Zeilen in der Namenstabelle des Dokuments (rev 30), gespiegelt in content/zusammenfassung.md — wenn falsch: ein falscher deutscher Untertitel auf einer Karte; jede Zeile hat ihre Quelle im Dokument.
2. 41 Punkte bleiben nur lateinisch (Liste in docs/recherche/deutsche-namen.md) — die gelesenen Quellen nennen keinen deutschen Namen, und ohne Quelle kommt keiner in die App — wenn falsch: diese Karten zeigen nur Latein; Nachtrag ist je eine Tabellenzeile.
3. Die geplante Umbenennung der deutsch oder gemischt benannten Punkte („Seitenflächen Wirbelkörper Th12–L4“, „Vorderseite Femurschaft“, „Trochanter major, Spitze“, „Trochanter major, laterale Fläche“) ins Lateinische ist zurückgestellt — so stehen sie im Skript, ein lateinischer Ersatz ohne TA-Beleg wäre erfunden; Frage an den Nutzer — wenn falsch: vier Titel bleiben gemischt.
4. Mittelfuß-Punkte heißen deutsch „1. Mittelfußknochen, Basis“ usw. (Tabelle: „Mittelfußknochen, Basis“; Ordnungszahl wie bei „12. Brustwirbel“) — wenn falsch: Formulierung auf 15 Karten.
5. Die Doc-Änderungen sind direkt gespeichert, nicht als Vorschlag — neue Inhalte auf einem unbeaufsichtigten Lauf, vom Nutzer ausdrücklich gewünscht — wenn falsch: der Nutzer löscht Zeilen im Dokument statt Vorschläge abzulehnen.

## Task 10

1. Prüfbild mit drei Ansichten statt zwei (nah entlang der Normale + der ganze Knochen in zwei Lehrbuch-Ansichten vorne/hinten und rechts/links), 4 Punkte je Blatt statt 6, dazu EINZELN-Modus für Zweifelsfälle — eine Gesamtansicht aus Normalenrichtung zeigt oft nicht, auf welcher Seite ein Punkt liegt — kostet bei Fehlannahme: nichts, betrifft nur das Prüfwerkzeug.
2. Claude prüft und gibt frei (Spec §17, Bauplan: „Claude prüft jedes Bild … Du bekommst eine Übersichtsseite, musst aber nicht“); 88/88 Punkte geprüft, Gründe in docs/pruefung/stufe-1.md — kostet bei Fehlannahme: ein falsch sitzender Marker, den der Nutzer über „Fehler melden“ findet.
3. Mittelfuß-Regeln korrigiert (Caput z 0,90–1,00 statt 0,80–1,00; Corpus z 0,50–0,55 statt 0,40–0,60 und radius_mm 12 statt 25) — „oben“ landet wegen des Gefälles am hinteren Boxrand: Caput II/III saß am Hals, die Corpus-Flächen reichten in die Basis; test_mittelfuss_regeln RED→GREEN, MT3-Vergleich mit Z-Anatomy auf ≤ 10 mm verschärft (neu 8,0 statt 11,8 mm) — kostet bei Fehlannahme: 10 Marker leicht verschoben.
4. Auch die 3 Teile (Os ilium, Os ischii, Os pubis) gerendert, geprüft und freigegeben, obwohl der Brief nur von Punkten spricht — die Spec verlangt eine Prüfung für alles, was sichtbar wird, und die Teile gliedern die Karte des Os coxae; test_status_gesetzt deckt sie mit ab — kostet bei Fehlannahme: drei 45-mm-Flecken am Hüftbein.
5. Tuberositas tibiae (und Caput/Collum fibulae) bei Zweifel nachgemessen statt draußen gelassen — „Bei Zweifel bleibt ein Punkt draußen“ gilt für Zweifel, die bleiben; die Messung (vorderster Höcker 35 mm unter dem Plateau, Anker 2 mm daneben) hat ihn ausgeräumt — kostet bei Fehlannahme: ein Marker etwa 1 cm neben der Mitte.
6. Drei E2E-Tests (Fokus blass, Tipp auf Marker, verdeckter Marker) und der Karmin-Test laden jetzt nur die Knochen (nurKnochen); mitPunkten/mitTrochanter ersetzen echte Einträge mit gleicher ID statt sie zu verdoppeln — die Tests schlugen fehl, weil der echte Marker „Vorderseite Femurschaft“ genau dort sitzt, wo der Probepunkt lag; die App verhielt sich richtig — kostet nichts.
7. test_ungepruefte_fehlen_trotz_anker und test_cli_schreibt_json setzen ihren Ausgangszustand selbst (sie nahmen an, dass alle Inhalte ungeprüft sind) — Verhalten unverändert geprüft — kostet nichts.
8. Die Prüfblätter (22 Punkt-, 7 Knochen-, 1 Teile-Blatt, etwa 11 MB PNG) kommen nicht ins Repo; der Nutzer bekommt sie als ein PDF zum Durchblättern, neu erzeugbar mit den Befehlen im Protokoll — kostet bei Fehlannahme: die Bilder fehlen im Repo, ein Befehl erzeugt sie neu.

## Task 11

1. WebGL-Vorprüfung mit einer Probe-Leinwand (getContext("webgl2"), danach WEBGL_lose_context) vor dem Renderer; ohne WebGL 2 eigene Meldung „Dieses Gerät kann die 3D-Ansicht nicht anzeigen.“ mit „Suche und Karten funktionieren trotzdem.“, ohne „Neu laden“, als console.warn statt console.error — Neu laden hilft dort nicht, Suche und Karten brauchen kein 3D, und three.js 0.187 braucht ohnehin WebGL 2; Plan verlangt „Konsole leer“ — kostet bei Fehlannahme: ein Gerät ohne WebGL 2 sieht eine ruhige Meldung statt eines roten Fehlers, mehr nicht.
2. Der E2E-Test „Leistung“ misst nur (Handy 390 × 844, DPR 3, CPU 4× gedrosselt) und prüft lediglich, dass beim Drehen mindestens 2 Bilder entstehen; die Werte (0,7–0,8 s bis zum ersten Bild, 12,7–12,9 Bilder/s, Software-Rendering) stehen im Protokoll — der Plan nennt sie „nur ein Anhaltspunkt“, ein fester Grenzwert würde auf Software-Rendering zufällig scheitern; die echte Messung ist der Handytest (§17) — kostet bei Fehlannahme: ein Leistungseinbruch fällt erst beim Handytest auf.
3. LICENSE (MIT) nennt „anatomie-3d contributors“ als Rechteinhaber, keinen Personennamen — keine persönlichen Daten ins Repo ohne Rückfrage — kostet bei Fehlannahme: eine Zeile in LICENSE.
4. Die Lerntexte (content/zusammenfassung.md und die Kartentexte) bekommen keine Lizenz; README und LICENSE-DATEN.md sagen das — sie kommen aus der eigenen Zusammenfassung der Unterrichtsskripte, eine Freigabe entscheidet nur der Nutzer — kostet bei Fehlannahme: nichts, eine Lizenz lässt sich jederzeit nachtragen.
5. claude:search-Beschreibung nennt jetzt den echten Umfang (88 geprüfte Knochenpunkte, Latein zuerst, Ursprünge/Ansätze, Gelenkpartner, Merkhilfen) — so findet die Suche in claude.ai das Artefakt mit den Worten, die es wirklich enthält — kostet: nichts.
6. Modell nicht neu hochgeladen — sha256 von app/models/knochen.glb ist unverändert (fb231d10…), test-js/modell.test.mjs vergleicht ihn mit modell.js; .glb lässt sich nicht als Datei veröffentlichen, nur als Asset — kostet bei Fehlannahme: nichts, ein neuer Hash ließe den Test scheitern.
7. Ansicht im echten Viewer geprüft: dort ist WebGL aus, das 3D-Bild war also nicht prüfbar; geprüft wurden Laptop hell und dunkel und Handy 390 × 844 mit offenem Quellen-Fenster: eigene Meldung sichtbar, Suche da, Konsole ohne Fehler; das 3D-Bild decken die E2E-Tests ab (Chromium mit Software-WebGL) — kostet bei Fehlannahme: ein Darstellungsfehler, der nur im claude.ai-Rahmen auftritt, fällt erst beim Nutzer auf.

## Schlussprüfung

1. Bildrate auf echten Handys (≥ 30 Bilder/s) und erstes Bild im WLAN (≤ 10 s) hier nicht messbar, nur emuliert mit Software-Rendering — bleibt der Handytest des Nutzers (§17) — kostet bei Fehlannahme: ruckelndes Drehen auf schwachen Handys; Abhilfe wäre ein kleineres Modell.
2. Anatomische Lage der 88 Punkte nicht erneut beurteilt — in Task 10 je Punkt am Prüfbild entschieden, Gründe im Protokoll — kostet bei Fehlannahme: ein falsch sitzender Marker, den „Fehler melden“ auffängt.

## Zurückgestellte Kleinigkeiten (Schlussprüfung)

- package.json ohne "type": "module" — npm test meldet dreimal MODULE_TYPELESS_PACKAGE_JSON (nur Rauschen, Tests grün).
- Die Pipeline prüft die Höchstzahl von 8 Ankern je Eintrag nicht; der Shader markiert nur die ersten 8 (heute höchstens 5).
- README sagt nicht, dass ein neu gebautes Modell als Asset hochgeladen und url/sha256 in app/js/modell.js eingetragen werden muss (steht nur im Code-Kommentar; test-js/modell.test.mjs schlägt sonst fehl).
- Browser ohne CSS light-dark() (Safari < 17.5, Chrome < 123) bekommen keine Seitenfarben: 3D-Hintergrund schwarz, Suchfeld ohne Rahmen; App bleibt bedienbar.
- normalisiere() wandelt zerlegte Umlaute (o + ¨) in „o“ statt „oe“; die Tippfehler-Toleranz findet die Struktur trotzdem meist.
