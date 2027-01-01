# Bauplan: anatomische Vollständigkeit

Wunsch vom 24.12.: „Prüfe bitte auch alle Bausteine nach Vollständigkeit, sollte noch irgendwas fehlen muss das passieren“, Maßstab: „Nicht nach Lehrstoff sondern nach anatomischer Vollständigkeit“.

**Methode:** Objektnamen aus `daten/Startup.blend` (7184, davon viele Beschriftungen und linke Zwillinge) gegen `content/*.toml` und `pipeline/*.py` abgeglichen, dazu eine Soll-Liste von rund 310 Strukturen. 969 Namen haben keinen Bezug in der App; darin stecken auch Hilfslinien, Kameras und feine Hirnteile. Vor dem Bau jedes Pakets die Namen einzeln prüfen.

**Schon vollständig:** Alle 1374 Einträge haben Kartentext und Quelle, jede rechte Struktur hat ihre linke. Ursprung, Ansatz, Innervation und Funktion stehen bei allen Muskeln (Achillessehne und Tractus iliotibialis sind keine Muskeln).

## Pakete (Reihenfolge = Bedeutung für den Bewegungsapparat)
Regeln für alle: Text nur mit Beleg in `content/zusammenfassung.md`; Form nur aus der Vorlage; beide Seiten; Suche, Quiz und Filter mitziehen; Größe und Flüssigkeit messen; eigenes Ja zum Live-Stellen.

- [x] **V1 Muskeln** (live seit 24.12.): kurze Nackenmuskeln (Mm. recti capitis, obliqui capitis), semispinalis colli/thoracis, spinalis capitis, rotatores, interspinales, intertransversarii, levatores costarum, serratus posterior superior/inferior, intercostales intimi, transversus thoracis, pyramidalis; Beckenboden (pubococcygeus, iliococcygeus, puboanalis, coccygeus, sphincter ani externus); Kaumuskeln pterygoideus medialis/lateralis; mimische Muskulatur.
- [x] **V2 Skelett und Gelenke** (live seit 24.12.): Rippenknorpel 1–10 (liegen in der Knochenebene), Membrana intercostalis externa, Lig. talocalcaneum posterius. Schambeinfuge, Retinacula und Ligg. sacrococcygea gab es schon.
  - **Ohne eigene Seite bei DocCheck, deshalb nicht gebaut** (Form wäre in der Vorlage): Bursa subcutanea acromialis, malleoli med./lat., calcanea; Bursa subtendinea iliaca, sartorii, teretis majoris, trapezii; Bursa m. bicipitis femoris superior; Lig. meniscopatellare, Lig. radiocapitatum, Membrana intercostalis interna. Das Lig. calcaneocuboideum dorsale ist laut DocCheck ein Teil des Lig. bifurcatum.
  - Gehörknöchelchen und Kehlkopfbänder: mit V6.
- [x] **V3 Nerven** (24.12.): Teil 1 live (N. trigeminus mit V1 bis V3, N. facialis, N. hypoglossus, N. pudendus, Nn. cutanei brachii und antebrachii mediales). Teil 2 gebaut, noch nicht live: alle übrigen Hirnnerven, N. cutaneus antebrachii lateralis, Truncus sympathicus. Ohne gerade Muskeläste, weil sie in Wirklichkeit gewunden verlaufen. **Fehlt in der Vorlage:** N. laryngeus recurrens, unterer Grenzstrang. Die Ganglien des Grenzstrangs gibt es dort als Netz (nicht als Kurve), noch nicht eingebaut.
- [x] **V4 Faszien und Septen** (24.12., gebaut, noch nicht live) als eigener Schalter: Fascia lata, poplitea, cruris (zwei Blätter), brachii, antebrachii, thoracolumbalis (drei Blätter), sechs Septa intermuscularia, Fascia cervicalis superficialis. **Fehlt in der Vorlage:** Lamina praetrachealis und praevertebralis der Halsfaszie, Vagina carotica, Brustteil der Fascia thoracolumbalis. Weitere Faszien der Vorlage stehen im Entwurf.
- [x] **V5 Gefäße** (26.12., `e5aed06`, 36 neue). Offen: Pulmonalgefäße (in der Vorlage keine Kurven), A. thyroidea inferior, A. transversa colli, Hirnarterien, Fingeräste. **Lymphknoten** gebaut am 31.12. (`c30d51d`, 22 Gruppen, eigene Ebene).
- [ ] **V6 Organe und Sinnesorgane:** erster Teil gebaut am 27.12. (Augen-, Zungen-, Rachen- und Kehlkopfmuskeln, Stellknorpel; Entwurf `specs/2026-12-27-augen-kehlkopfmuskeln-design.md`). Offen: Ohr, Drüsengänge, Nebenschilddrüsen, Netz, Hirnteile; Muskeln ohne Form in der Vorlage stehen im Entwurf.
- [x] **V7 Weibliches Modell** (VERLAUF.md, Punkt 9): Becken mit Uterus, Ovarien, Eileitern und Harnblase, Entwurf `docs/superpowers/specs/2026-12-25-weibliches-becken-design.md`. Offen: Rektum, Harnleiter und Beckengefäße liegen in derselben Quelle; Vagina, Beckenboden und Muskeln gibt es dort nicht.

## Fehlt auch in der 3D-Vorlage
Ligg. alaria, Lig. transversum atlantis, Membrana tectoria, Ligg. meniscofemoralia; M. palmaris brevis, M. psoas minor, M. articularis genus (nur Ansatzfläche); Ductus thoracicus; Plexus cervicalis als Ganzes, N. occipitalis major; Kapseln der Sprung-, Handwurzel- und Wirbelgelenke; weibliche Organe. **Nicht frei Hand formen.** Zuerst freie Quelle suchen; bis dahin höchstens als Text an der passenden Karte.
