# P5 Schädel, Zungenbein und Halsmuskulatur: Protokoll

Stand 18.12.2026, Branch `claude/p5-schaedel`. Alles hier steht **außerhalb des Skripts** (`im_skript = false`):
die Karten zeigen den Hinweis „nicht im Skript“ und tragen als Quelle **nur** eine Seite von `flexikon.doccheck.com`
oder `de.wikipedia.org` (die Pipeline prüft den Host, `pipeline/inhalte.py`: `QUELLEN_HOSTS`). Kartentexte sind
**wörtliche Ausschnitte** der Quellseite (Abruf am 18.12.2026); mehrere Ausschnitte einer Karte stehen mit „ … “ verbunden.
Nichts ist ergänzt, übersetzt oder umformuliert. Deutsche Namen stammen aus der Synonymzeile bzw. dem Text derselben Seite.

## Neue Pipeline-Regel (keine bestehende abgeschwächt)

- `Knochen`/`Punkt`: Felder `quelle` (Schlüssel in `[quellen]`) und `beschreibung`. Mit `quelle` entfällt der Abgleich
  von Name und Text gegen die Zusammenfassung; stattdessen prüft die Pipeline: `im_skript = false` (nur Knochen),
  Quelle bekannt, Host erlaubt, Beschreibung nicht leer. `beschreibung` ohne `quelle` ist ein Fehler.
- `Muskel`: Felder `quelle`, `karte_ursprung`, `karte_ansatz`, `karte_innervation`, `karte_funktion` (alle vier Pflicht),
  nur ohne `zeile`/`bezug`. Dazu `knochen` (Liste „Knochen“ auf der Karte), `nerven` (Liste „Nerv“, nur Nerven, die es in
  der App gibt: hier N. accessorius), `karte_ursprung_punkte`/`karte_ansatz_punkte` (Knochenpunkte, auf deren Karte der
  Muskel als „U:“ bzw. „A:“ steht und die das Quiz prüft).
- Knochenanker: `gespiegelt = true` (Z-Anatomy beschriftet einzelne Knochen nur auf der linken Seite).
- Knochen `links_gespiegelt = true`: das Os parietale links entsteht aus dem gespiegelten rechten Objekt, denn Z-Anatomys
  `Parietal bone.l` weicht bis 4 mm vom Spiegelbild ab (Test „linke Knochen wie rechte“).

## Knochen (15 Einträge, 23 Knochen mit linken Zwillingen)

| ID | Z-Anatomy-Objekt | Latein / Deutsch | Quelle |
|---|---|---|---|
| os-frontale | Frontal bone | Os frontale / Stirnbein | [DocCheck Flexikon: Os frontale](https://flexikon.doccheck.com/de/Os_frontale) |
| os-parietale-r | Parietal bone.r | Os parietale / Scheitelbein | [DocCheck Flexikon: Os parietale](https://flexikon.doccheck.com/de/Os_parietale) |
| os-occipitale | Occipital bone | Os occipitale / Hinterhauptbein | [DocCheck Flexikon: Os occipitale](https://flexikon.doccheck.com/de/Os_occipitale) |
| os-temporale-r | Temporal bone.r | Os temporale / Schläfenbein | [DocCheck Flexikon: Os temporale](https://flexikon.doccheck.com/de/Os_temporale) |
| os-sphenoidale | Sphenoid bone | Os sphenoidale / Keilbein | [DocCheck Flexikon: Os sphenoidale](https://flexikon.doccheck.com/de/Os_sphenoidale) |
| os-ethmoidale | Ethmoid bone | Os ethmoidale / Siebbein | [DocCheck Flexikon: Os ethmoidale](https://flexikon.doccheck.com/de/Os_ethmoidale) |
| maxilla-r | Maxilla.r | Maxilla / Oberkiefer | [DocCheck Flexikon: Maxilla](https://flexikon.doccheck.com/de/Maxilla) |
| mandibula | Mandible | Mandibula / Unterkiefer | [DocCheck Flexikon: Mandibula](https://flexikon.doccheck.com/de/Mandibula) |
| os-zygomaticum-r | Zygomatic bone.r | Os zygomaticum / Jochbein | [DocCheck Flexikon: Os zygomaticum](https://flexikon.doccheck.com/de/Os_zygomaticum) |
| os-nasale-r | Nasal bone.r | Os nasale / Nasenbein | [DocCheck Flexikon: Os nasale](https://flexikon.doccheck.com/de/Os_nasale) |
| os-lacrimale-r | Lacrimal bone.r | Os lacrimale / Tränenbein | [DocCheck Flexikon: Os lacrimale](https://flexikon.doccheck.com/de/Os_lacrimale) |
| os-palatinum-r | Palatine bone.r | Os palatinum / Gaumenbein | [DocCheck Flexikon: Os palatinum](https://flexikon.doccheck.com/de/Os_palatinum) |
| vomer | Vomer | Vomer / Pflugscharbein | [DocCheck Flexikon: Vomer](https://flexikon.doccheck.com/de/Vomer) |
| concha-nasalis-inferior-r | Inferior nasal concha bone.r | Concha nasalis inferior / untere Nasenmuschel | [DocCheck Flexikon: Concha nasalis inferior](https://flexikon.doccheck.com/de/Concha_nasalis_inferior) |
| os-hyoideum | Hyoid bone | Os hyoideum / Zungenbein | [DocCheck Flexikon: Os hyoideum](https://flexikon.doccheck.com/de/Os_hyoideum) |

Os frontale, occipitale, sphenoidale, ethmoidale, Mandibula, Vomer und Os hyoideum sind in Z-Anatomy ein Objekt (unpaarig).
Einteilung: Neurocranium = Os frontale, Ossa parietalia, Os occipitale, Ossa temporalia, Os sphenoidale; Viscerocranium =
Maxilla, Mandibula, Os zygomaticum, Os nasale, Os lacrimale, Os palatinum, Vomer, Concha nasalis inferior. **Abweichung bei
Os ethmoidale:** der Auftrag zählt es zum Neurocranium, das Flexikon schreibt „Er gehört zum Viszerokranium“ (die Wikipedia
„Hirnschädel“). Die Karte gibt die Quelle wörtlich wieder; die Region der App ist für alle „Kopf“, es gibt keine Gruppierung nach
Hirn-/Gesichtsschädel.

## Knochenpunkte (9, 15 mit linken Zwillingen)

Anker: Z-Anatomy-Beschriftungslinie (`<Merkmal>.j`), eingerastet auf den Knochen (Abstand 0,0 mm). Geprüft per Bild
(Nahansicht mit Markierung, rechts und links).

| ID | Z-Anatomy-Merkmal | Latein / Deutsch | Quelle der Karte |
|---|---|---|---|
| processus-mastoideus | Mastoid process | Processus mastoideus / Warzenfortsatz | [DocCheck Flexikon: Os temporale](https://flexikon.doccheck.com/de/Os_temporale) |
| protuberantia-occipitalis-externa (mittig) | External occipital protuberance | Protuberantia occipitalis externa / – | [DocCheck Flexikon: Os occipitale](https://flexikon.doccheck.com/de/Os_occipitale) |
| linea-nuchae-superior | Superior nuchal line (gespiegelt) | Linea nuchae superior / obere Nackenlinie | [Wikipedia: Hinterhauptbein](https://de.wikipedia.org/wiki/Hinterhauptbein) |
| processus-styloideus | Styloid process of temporal bone | Processus styloideus / Griffelfortsatz | [DocCheck Flexikon: M. stylohyoideus](https://flexikon.doccheck.com/de/Musculus_stylohyoideus) |
| linea-mylohyoidea | Mylohyoid line (gespiegelt) | Linea mylohyoidea / – | [DocCheck Flexikon: Mandibula](https://flexikon.doccheck.com/de/Mandibula) |
| fossa-digastrica | Digastric fossa (gespiegelt) | Fossa digastrica / – | [DocCheck Flexikon: Mandibula](https://flexikon.doccheck.com/de/Mandibula) |
| spina-mentalis-inferior (mittig) | Inferior mental spine | Spina mentalis inferior / – | [DocCheck Flexikon: M. geniohyoideus](https://flexikon.doccheck.com/de/Musculus_geniohyoideus) |
| corpus-ossis-hyoidei (mittig) | Body of hyoid bone | Corpus ossis hyoidei / Zungenbeinkörper | [DocCheck Flexikon: M. sternohyoideus](https://flexikon.doccheck.com/de/Musculus_sternohyoideus) |
| cornu-majus-ossis-hyoidei | Greater horn of hyoid bone (gespiegelt) | Cornu majus / großes Zungenbeinhorn | [DocCheck Flexikon: M. thyrohyoideus](https://flexikon.doccheck.com/de/Musculus_thyrohyoideus) |

Zusätzlich stehen auf den Punktkarten „U:“/„A:“ aus Abschnitt 3b der Zusammenfassung, wo sie den Punkt nennen
(Protuberantia occipitalis externa und Linea nuchae superior: M. trapezius, Pars descendens; Processus mastoideus:
M. longissimus capitis) und die Hals-/Kaumuskeln dieser Karten.

## Muskeln (19 Einträge, 38 mit linken Zwillingen)

Z-Anatomy-Objekt je Muskel (die Sehnenanteile kommen wie bei allen Muskeln aus dem Material „Tendon“ der Objekte;
die kleinen Hilfsobjekte `.e…`/`.o…` werden wie bei den übrigen Muskeln nicht benutzt):

| ID | Z-Anatomy-Objekte | Region | Quelle |
|---|---|---|---|
| sternocleidomastoideus-r | Sternocleidomastoid muscle.r | Hals | [DocCheck Flexikon: M. sternocleidomastoideus](https://flexikon.doccheck.com/de/Musculus_sternocleidomastoideus) |
| scalenus-anterior-r | Scalenus anterior muscle.r | Hals | [DocCheck Flexikon: M. scalenus anterior](https://flexikon.doccheck.com/de/Musculus_scalenus_anterior) |
| scalenus-medius-r | Scalenus medius muscle.r | Hals | [DocCheck Flexikon: M. scalenus medius](https://flexikon.doccheck.com/de/Musculus_scalenus_medius) |
| scalenus-posterior-r | Scalenus posterior muscle.r | Hals | [DocCheck Flexikon: M. scalenus posterior](https://flexikon.doccheck.com/de/Musculus_scalenus_posterior) |
| platysma-r | Platysma.r | Hals | [DocCheck Flexikon: Platysma](https://flexikon.doccheck.com/de/Platysma) |
| digastricus-r | Anterior belly of digastric muscle.r, Intermediate tendon of digastric muscle.r, Posterior belly of digastric muscle.r | Hals | [DocCheck Flexikon: M. digastricus](https://flexikon.doccheck.com/de/Musculus_digastricus) |
| stylohyoideus-r | Stylohyoid muscle.r | Hals | [DocCheck Flexikon: M. stylohyoideus](https://flexikon.doccheck.com/de/Musculus_stylohyoideus) |
| mylohyoideus-r | Mylohyoid muscle.r | Hals | [DocCheck Flexikon: M. mylohyoideus](https://flexikon.doccheck.com/de/Musculus_mylohyoideus) |
| geniohyoideus-r | Geniohyoid muscle.r | Hals | [DocCheck Flexikon: M. geniohyoideus](https://flexikon.doccheck.com/de/Musculus_geniohyoideus) |
| sternohyoideus-r | Sternohyoid muscle.r | Hals | [DocCheck Flexikon: M. sternohyoideus](https://flexikon.doccheck.com/de/Musculus_sternohyoideus) |
| omohyoideus-r | Omohyoid muscle.r | Hals | [DocCheck Flexikon: M. omohyoideus](https://flexikon.doccheck.com/de/Musculus_omohyoideus) |
| sternothyroideus-r | Sternothyroid muscle.r | Hals | [DocCheck Flexikon: M. sternothyroideus](https://flexikon.doccheck.com/de/Musculus_sternothyroideus) |
| thyrohyoideus-r | Thyrohyoid muscle.r | Hals | [DocCheck Flexikon: M. thyrohyoideus](https://flexikon.doccheck.com/de/Musculus_thyrohyoideus) |
| longus-colli-r | Longus colli muscle.r | Hals | [DocCheck Flexikon: M. longus colli](https://flexikon.doccheck.com/de/Musculus_longus_colli) |
| longus-capitis-r | Longus capitis muscle.r | Hals | [DocCheck Flexikon: M. longus capitis](https://flexikon.doccheck.com/de/Musculus_longus_capitis) |
| splenius-capitis-r | Splenius capitis muscle.r | Hals | [DocCheck Flexikon: M. splenius capitis](https://flexikon.doccheck.com/de/Musculus_splenius_capitis) |
| splenius-cervicis-r | Splenius colli muscle.r | Hals | [DocCheck Flexikon: M. splenius cervicis](https://flexikon.doccheck.com/de/Musculus_splenius_cervicis) |
| masseter-r | Superficial part of masseter.r, Deep part of masseter.r | Kopf | [DocCheck Flexikon: M. masseter](https://flexikon.doccheck.com/de/Musculus_masseter) |
| temporalis-r | Temporalis muscle.r | Kopf | [DocCheck Flexikon: M. temporalis](https://flexikon.doccheck.com/de/Musculus_temporalis) |

Die Zeilen U, A, I und Funktion jeder Karte stehen wörtlich in `content/muskeln.toml` (Felder `karte_*`).
Das Platysma ist ein sauberes Objekt und deshalb dabei; die Digastricus-Karte fasst beide Bäuche und die
Zwischensehne zu einem Knoten zusammen (wie die Quelle: ein Muskel mit zwei Bäuchen). Die Splenii teilen sich eine
Flexikon-Seite (Musculus splenius); die Quelle nennt Ursprung und Ansatz für Kopf- und Halsteil getrennt, Innervation und
Funktion gemeinsam – so stehen sie auch auf beiden Karten.

**Verknüpfungen:** Knochenliste auf jeder Muskelkarte (`knochen`); Ursprung/Ansatz-Punkte (Warzenfortsatz, Linea nuchae
superior, Processus styloideus, Linea mylohyoidea, Fossa digastrica, Spina mentalis inferior, Zungenbeinkörper, Cornu majus);
N. accessorius beim M. sternocleidomastoideus (die Quelle nennt zusätzlich direkte Äste des Plexus cervicalis, den es in der App nicht gibt: bleibt Text).
Nerven ohne eigenen Eintrag (Hirnnerven V3/VII, Ansa cervicalis, Spinalnerven) stehen nur als Text. Im Quiz bewertet die Person die
Innervation dieser Muskeln selbst (`app/js/quiz.js`: automatisch nur, wenn die Lösung einen bekannten Nerv nennt).

## Weggelassen und warum

- **Zähne:** Z-Anatomy führt sie als 32 Einzelobjekte (`Upper/Lower … tooth`), kein Objekt für „Zähne“; laut Auftrag nur als ein Objekt.
- **Gehörknöchelchen** (Malleus, Incus, Stapes): nicht verlangt.
- **Mm. pterygoidei, Kopfgelenkmuskeln (Mm. recti/obliqui capitis), Mimische Muskulatur:** nicht im Auftrag; Objekte gibt es (`Medial pterygoid muscle.l` usw.).
- **Arcus zygomaticus, Fossa mandibularis, Processus coronoideus, Tuberositas masseterica als Punkte:** Z-Anatomy hat dafür keine Beschriftungslinie; eine selbst gebaute Regel wäre geraten.
- **Skelettbänder des Kopfes (Lig. stylohyoideum, Kiefergelenkbänder):** nicht im Auftrag.
- **Kiefergelenk als Gelenkeintrag:** Gelenke brauchen einen Namen in der Zusammenfassung; hier gibt es keinen.

## Organe-Ebene: fehlt für Kopf und Hals (nicht hinzugefügt)

Vorhanden sind nur Brust- und Bauchorgane (Cor … Glandula vesiculosa; Trachea und Oesophagus beginnen am Hals). Es fehlen u. a.
Larynx, Glandula thyroidea, Pharynx, Glandulae salivariae (Parotis, Submandibularis), Zunge, Gehirn, Augen, Ohr. Z-Anatomy hat Objekte dafür.

## Messungen

- **Bildzeit** (`scripts/messung-bildzeit.mjs`, Muskeln + Organe an, CPU 4× gedrosselt, Software-Rendering, stark streuend): vorher mittel 324 ms / Median 433 ms, nachher 317 / 383 ms. Kein messbarer Unterschied.
- **GLB:** knochen.glb 2 609 424 → 2 957 140 Bytes (+23 Knochen, rund +55 000 Dreiecke), muskeln.glb 1 669 844 → 1 812 568 Bytes. Übrige Modelle byte-gleich nachgebaut.
- **Startansicht:** die Kamera rahmt die Modellbox; sie wächst mit dem Kopf, eine Anpassung war nicht nötig. Prüfbilder: `docs/pruefung/p5-schaedel/`.
- **Offen:** `scripts/modell-assets.json` (sha256 und Adresse von knochen.glb und muskeln.glb) nach dem Neuhochladen; bis dahin schlagen die Einzeldatei-Tests absichtlich fehl.
