# Bauplan: anatomische Vollständigkeit

Wunsch vom 24.12.: „Prüfe bitte auch alle Bausteine nach Vollständigkeit, sollte noch irgendwas fehlen muss das passieren“, Maßstab: „Nicht nach Lehrstoff sondern nach anatomischer Vollständigkeit“.

**Methode:** Objektnamen aus `daten/Startup.blend` (7184, davon viele Beschriftungen und linke Zwillinge) gegen `content/*.toml` und `pipeline/*.py` abgeglichen, dazu eine Soll-Liste von rund 310 Strukturen. 969 Namen haben keinen Bezug in der App; darin stecken auch Hilfslinien, Kameras und feine Hirnteile. Vor dem Bau jedes Pakets die Namen einzeln prüfen.

**Schon vollständig:** Alle 1374 Einträge haben Kartentext und Quelle, jede rechte Struktur hat ihre linke. Ursprung, Ansatz, Innervation und Funktion stehen bei allen Muskeln (Achillessehne und Tractus iliotibialis sind keine Muskeln).

## Pakete (Reihenfolge = Bedeutung für den Bewegungsapparat)
Regeln für alle: Text nur mit Beleg in `content/zusammenfassung.md`; Form nur aus der Vorlage; beide Seiten; Suche, Quiz und Filter mitziehen; Größe und Flüssigkeit messen; eigenes Ja zum Live-Stellen.

- [x] **V1 Muskeln** (gebaut 24.12., noch nicht live): kurze Nackenmuskeln (Mm. recti capitis, obliqui capitis), semispinalis colli/thoracis, spinalis capitis, rotatores, interspinales, intertransversarii, levatores costarum, serratus posterior superior/inferior, intercostales intimi, transversus thoracis, pyramidalis; Beckenboden (pubococcygeus, iliococcygeus, puboanalis, coccygeus, sphincter ani externus); Kaumuskeln pterygoideus medialis/lateralis; mimische Muskulatur.
- [ ] **V2 Skelett und Gelenke** (erst nach `helfer/kapsel`, gleiche Dateien): **Rippenknorpel 1–10**, Schambeinfuge und Kreuz-Steißbein-Verbindung prüfen, Gehörknöchelchen; Lig. calcaneocuboideum dorsale, talocalcaneum posterius, meniscopatellare, Ligg. um Kehlkopf; Membranae intercostales; Retinacula am Fuß; Ringbänder (Pars cruciformis); fehlende Schleimbeutel (subcutanea acromialis, malleoli, calcanea, iliacus, sartorius, teres major, trapezius, biceps femoris superior).
- [ ] **V3 Nerven** (erst nach `helfer/plexus`): Nn. cutanei brachii/antebrachii, pudendus, facialis, trigeminus mit Ästen, übrige Hirnnerven, Truncus sympathicus.
- [ ] **V4 Faszien und Septen** als eigener Schalter: Fascia lata, cruris, brachii, antebrachii, thoracolumbalis (drei Blätter), Septa intermuscularia, Fascia cervicalis.
- [ ] **V5 Gefäße:** Kopf- und Halsgefäße, thoracica interna, coronariae, Pulmonalgefäße, V. portae, azygos/hemiazygos, V. jugularis externa, Hand- und Fußäste, Lymphknoten.
- [ ] **V6 Organe und Sinnesorgane:** Kehlkopf und Rachen mit Muskeln, Augenmuskeln, Ohr, Drüsengänge, Nebenschilddrüsen, Netz, Hirnteile.
- [ ] **V7 Weibliches Modell** (STAND.md, Punkt 9).

## Fehlt auch in der 3D-Vorlage
Ligg. alaria, Lig. transversum atlantis, Membrana tectoria, Ligg. meniscofemoralia; M. palmaris brevis, M. psoas minor, M. articularis genus (nur Ansatzfläche); Ductus thoracicus; Plexus cervicalis als Ganzes, N. occipitalis major; Kapseln der Sprung-, Handwurzel- und Wirbelgelenke; weibliche Organe. **Nicht frei Hand formen.** Zuerst freie Quelle suchen; bis dahin höchstens als Text an der passenden Karte.
