# Fallbeispiele für P4 (Recherche)

Stand 18.12.2026. Maschinenlesbar: `content/faelle.toml` (34 Fälle). Prüfung: `.venv/bin/python -I scripts/pruefe_faelle.py`.
**Nur Recherche und Inhalt, kein App-Code.**

## Quellen

1. **Hauptquelle:** `content/zusammenfassung.md`, vor allem Abschnitt **8 (Klinik)**, dazu 3/3b, 5/5b.
2. **Ergänzend gelesen (Dezember 2026):** DocCheck Flexikon [Meralgia paraesthetica](https://flexikon.doccheck.com/de/Meralgia_paraesthetica), [Tarsaltunnelsyndrom](https://flexikon.doccheck.com/de/Tarsaltunnelsyndrom), [Supinatorsyndrom](https://flexikon.doccheck.com/de/Supinatorsyndrom). Die Wikipedia-Seite zu Meralgia wurde abgerufen, aber nicht ausgewertet; sie wird nicht als Quelle genannt.
3. Alle übrigen DC-/WP-Links stehen schon in der Zusammenfassung (Abschnitt 8) und sind je Fall angegeben.

## Seitenregel für `loesung` (geprüft)

`app/data/strukturen.json` hat **keine Basis-IDs ohne Seitenendung**. Es gibt 1056 Strukturen: 496 links (immer `…-l`), 496 rechts (365 mit `…-r`, 131 **ohne** Endung, z. B. `collum-femoris`, `sulcus-nervi-ulnaris`) und 64 ohne Seite (Wirbel, Organe, `disci-intervertebrales`).
**Regel:** In `loesung` steht immer die **rechte** ID (`…-r` bzw. ohne Endung) oder die seitenlose ID. Das linke Gegenstück ist `…-l` (bei `…-r` wird `-r` durch `-l` ersetzt, sonst wird `-l` angehängt); die App spiegelt auf die linke Seite. Das Prüfskript kontrolliert für jede Lösung, dass dieses Gegenstück existiert (alle 496 Paare sind vollständig).

**Felder zusätzlich zur Vorgabe:** `modus` (`eine` = Tippen auf irgendeine ID zählt, `alle` = alle IDs müssen gezeigt werden) und optional `hinweis` (Unsicherheit, Variante, Abweichung der Quellen).

## Übersicht (34 Fälle)

| Region | Stufe 1 | Stufe 2 | Stufe 3 | gesamt |
| --- | --- | --- | --- | --- |
| obere Extremität | 1 | 4 | 7 | 12 |
| untere Extremität | 3 | 8 | 7 | 18 |
| Rumpf | 0 | 3 | 1 | 4 |
| **gesamt** | 4 | 15 | 15 | **34** |

| ID | Titel | Stufe | Lösung | Modus |
| --- | --- | --- | --- | --- |
| `oe-01-haengende-hand` | Hängende Hand nach der Parkbank | 1 | `n-radialis-r` | eine |
| `oe-02-schwurhand` | Faust schließt nicht vollständig | 2 | `n-medianus-r` | eine |
| `oe-03-krallenhand` | Klauenstellung der Finger | 2 | `n-ulnaris-r` | eine |
| `oe-04-ellenbogen-stromschlag` | Stromschlag am Ellenbogen | 3 | `sulcus-nervi-ulnaris` | eine |
| `oe-05-nachts-kribbeln` | Nachts kribbelnde Finger | 3 | `n-medianus-r`, `retinaculum-flexorum-manus-r` | alle |
| `oe-06-fallfinger` | Zwei Finger fallen beim Strecken zurück | 3 | `n-radialis-r`, `supinator-r` | alle |
| `oe-07-fluegelschulter` | Abstehendes Schulterblatt nach dem Rucksack | 2 | `serratus-anterior-r`, `n-thoracicus-longus-r` | alle |
| `oe-08-schlaffer-arm-neugeborenes` | Schlaffer Arm nach der Geburt | 3 | `plexus-brachialis-r` | eine |
| `oe-09-handmuskeln-gelaehmt` | Gelähmte kleine Handmuskeln und hängendes Lid | 3 | `plexus-brachialis-r` | eine |
| `oe-10-schulter-abduktion` | Schulterschmerz beim Armheben | 2 | `supraspinatus-r` | eine |
| `oe-11-hand-nicht-vom-ruecken` | Hand lässt sich nicht vom Rücken abheben | 3 | `subscapularis-r` | eine |
| `oe-12-aussenrotation-lag` | Arm bleibt nicht in Außendrehung stehen | 3 | `infraspinatus-r`, `teres-minor-r` | alle |
| `ue-01-haengender-fuss` | Hängender Fuß nach dem Gips | 1 | `n-fibularis-communis-r` | eine |
| `ue-02-fersengang-unmoeglich` | Fußspitze hebt sich nicht | 2 | `tibialis-anterior-r`, `extensor-digitorum-longus-r`, `extensor-hallucis-longus-r` | alle |
| `ue-03-spitzklumpfuss` | Fuß steht nach unten und innen | 3 | `n-fibularis-communis-r`, `fibularis-longus-r`, `fibularis-brevis-r` | alle |
| `ue-04-trendelenburg` | Becken sinkt beim Einbeinstand ab | 2 | `n-gluteus-superior-r` | eine |
| `ue-05-duchenne-hinken` | Watschelgang | 3 | `gluteus-medius-r`, `gluteus-minimus-r` | alle |
| `ue-06-aufstehen-treppe` | Probleme beim Aufstehen und Treppensteigen | 2 | `n-gluteus-inferior-r`, `gluteus-maximus-r` | alle |
| `ue-07-knie-knickt-ein` | Knie knickt beim Auftreten ein | 2 | `n-femoralis-r` | eine |
| `ue-08-zehengang` | Zehengang gelingt nicht | 2 | `n-tibialis-r` | eine |
| `ue-09-peitschenknall` | Peitschenknall in der Wade | 1 | `tendo-calcaneus-r` | eine |
| `ue-10-fusssohle-brennt` | Brennende Fußsohle nach Umknicken | 3 | `n-tibialis-r` | eine |
| `ue-11-meralgia` | Brennen an der Oberschenkelaußenseite | 3 | `n-cutaneus-femoris-lateralis-r` | eine |
| `ue-12-lachman` | Knie gibt beim Sport nach | 2 | `lig-cruciatum-anterius-r` | eine |
| `ue-13-steinmann` | Gelenkspaltschmerz und Blockade im Knie | 3 | `meniscus-medialis-r` | eine |
| `ue-14-unhappy-triad` | Skiunfall mit Dreifachverletzung | 3 | `meniscus-medialis-r`, `lig-collaterale-tibiale-r`, `lig-cruciatum-anterius-r` | alle |
| `ue-15-umknicken-aussen` | Krachen beim Umknicken nach außen | 2 | `lig-talofibulare-anterius-r` | eine |
| `ue-16-bein-verkuerzt-aussen` | Verkürztes, nach außen gedrehtes Bein nach Sturz | 1 | `collum-femoris` | eine |
| `ue-17-gesaessschwellung-ischias` | Ischiasschmerz bei Schwellung im Gesäß | 3 | `piriformis-r`, `n-ischiadicus-r` | alle |
| `ue-18-leistenschmerz-adduktion` | Leistenschmerz nach Richtungswechsel | 2 | `adductor-longus-r` | eine |
| `rumpf-01-ruecken-bein` | Rückenschmerz mit Ausstrahlung ins Bein | 2 | `vertebra-l4`, `vertebra-l5`, `os-sacrum` | alle |
| `rumpf-02-nacken-arm` | Nackenschmerz mit Armbeschwerden | 2 | `vertebra-c6`, `vertebra-c7` | alle |
| `rumpf-03-unterbauch-beugen` | Schmerz im Unterbauch beim Beinheben | 2 | `psoas-major-r`, `iliacus-r` | alle |
| `rumpf-04-schulter-haengt` | Hängende Schulter mit abstehendem Schulterblatt | 3 | `n-accessorius-r`, `trapezius-descendens-r`, `trapezius-transversa-r`, `trapezius-ascendens-r` | alle |

## Fälle mit Quellen

### oe-01-haengende-hand – Hängende Hand nach der Parkbank (Stufe 1, obere Extremität)

**Fall:** Ein Mann ist nachts mit dem Oberarm über einer Parkbanklehne eingeschlafen. Seitdem hängt die Hand schlaff herab, das Handgelenk lässt sich nicht mehr anheben und der Faustschluss ist kraftlos.  
**Frage:** Welcher Nerv ist betroffen? Zeige ihn.  
**Lösung (eine):** `n-radialis-r`  
**Erklärung:** Typisches Bild der Fallhand: Der Nerv liegt in der Mitte des Oberarms direkt dem Knochen auf und wird dort gedrückt (mittlere Lähmung, „Parkbanklähmung“). Die Handgelenksstrecker fallen aus; Der Ellenbogen lässt sich noch strecken, das fällt erst bei proximaler Schädigung aus.  
**Quellen:** zusammenfassung 8a Fallhand; zusammenfassung 5b N. radialis; https://flexikon.doccheck.com/de/Fallhand; https://flexikon.doccheck.com/de/Nervus_radialis

### oe-02-schwurhand – Faust schließt nicht vollständig (Stufe 2, obere Extremität)

**Fall:** Nach einer suprakondylären Humerusfraktur kann eine Patientin keine vollständige Faust mehr machen: Daumen, Zeige- und Mittelfinger bleiben gestreckt, Ring- und Kleinfinger beugen normal. Der Daumenballen ist abgemagert, die Unterarmdrehung nach innen ist geschwächt.  
**Frage:** Welcher Nerv ist betroffen? Zeige ihn.  
**Lösung (eine):** `n-medianus-r`  
**Erklärung:** Schwurhand beim Faustschluss entsteht bei proximaler Schädigung des Nerven am Ellenbogen: Flexor pollicis longus und der radiale Anteil des Flexor digitorum profundus fallen aus, dazu Pronationsschwäche und Thenaratrophie. Ring- und Kleinfinger sind nicht betroffen.  
**Hinweis/Unsicherheit:** Die Schwurhand gilt nur für die proximale Läsion; bei distaler Läsion fällt vor allem die Thenarmuskulatur aus (DocCheck: Medianusparese).  
**Quellen:** zusammenfassung 8a Schwurhand; https://flexikon.doccheck.com/de/Schwurhand; https://flexikon.doccheck.com/de/Medianusparese

### oe-03-krallenhand – Klauenstellung der Finger (Stufe 2, obere Extremität)

**Fall:** Nach einer Fraktur am inneren Knochenvorsprung des Ellenbogens stehen die Fingergrundgelenke überstreckt, Mittel- und Endgelenke gebeugt. Die Finger lassen sich nicht spreizen, der Kleinfinger und die Kleinfingerseite des Ringfingers sind gefühllos; beim Festhalten eines Blatts Papier beugt sich das Daumenendglied (Froment-Zeichen).  
**Frage:** Welcher Nerv ist betroffen? Zeige ihn.  
**Lösung (eine):** `n-ulnaris-r`  
**Erklärung:** Krallenhand: Interossei, ulnare Lumbricales und Adductor pollicis fallen aus; bei proximaler Läsion zusätzlich Flexor carpi ulnaris und ulnarer Teil des Flexor digitorum profundus. Beim Froment-Zeichen springt der Flexor pollicis longus für den ausgefallenen Adductor pollicis ein.  
**Quellen:** https://flexikon.doccheck.com/de/Froment-Zeichen; zusammenfassung 8a Krallenhand; https://flexikon.doccheck.com/de/Krallenhand; https://flexikon.doccheck.com/de/Ulnarisparese

### oe-04-ellenbogen-stromschlag – Stromschlag am Ellenbogen (Stufe 3, obere Extremität)

**Fall:** Eine Patientin stößt sich an der Ellenbogeninnenseite und spürt einen stromschlagartigen Schmerz, der in den Kleinfinger zieht. Seit Wochen kribbelt der Kleinfinger, später magern der Kleinfingerballen und die Räume zwischen den Mittelhandknochen ab.  
**Frage:** Wo liegt die Engstelle? Zeige sie.  
**Lösung (eine):** `sulcus-nervi-ulnaris`  
**Erklärung:** Der Nerv läuft hinter dem Epicondylus medialis in einer Rinne und ist dort tastbar („Musikantenknochen“). Druckschädigung dort heißt Ulnarisrinnensyndrom; ein Stoß löst Schmerz und ein stromschlagähnliches Gefühl aus.  
**Hinweis/Unsicherheit:** Beide Engstellen am Nerven (Ellenbogenrinne und Guyon-Loge am Handgelenk) nennt die Quelle; im Modell ist nur die Rinne als eigene Struktur angelegt.  
**Quellen:** zusammenfassung 2b Ulna (Sulcus nervi ulnaris); zusammenfassung 5b N. ulnaris; zusammenfassung 8c N. ulnaris; https://flexikon.doccheck.com/de/Nervus_ulnaris

### oe-05-nachts-kribbeln – Nachts kribbelnde Finger (Stufe 3, obere Extremität)

**Fall:** Eine Büroangestellte wacht nachts mit Schmerzen und Kribbeln in Mittel- und Ringfinger auf; später betrifft es auch Daumen und Zeigefinger. Ausschütteln bessert die Beschwerden, der Daumenballen ist abgemagert und das Flaschenzeichen ist positiv.  
**Frage:** Welcher Nerv wird wo eingeengt? Zeige Nerv und Engstelle.  
**Lösung (alle):** `n-medianus-r`, `retinaculum-flexorum-manus-r`  
**Erklärung:** Karpaltunnelsyndrom: Der Nerv wird unter dem Retinaculum flexorum (Lig. carpi transversum) komprimiert. Die Fingerbeuger sind nicht betroffen, weil ihre Äste vor dem Tunnel abgehen; das Flaschenzeichen prüft den Abductor pollicis brevis.  
**Hinweis/Unsicherheit:** „Karpalband = Retinaculum flexorum (Hand)“ ist die App-Bezeichnung; DocCheck nennt als Engstelle das Ligamentum carpi transversum.  
**Quellen:** zusammenfassung 8b Karpaltunnelsyndrom; zusammenfassung 2c Hand (Retinaculum flexorum); https://flexikon.doccheck.com/de/Karpaltunnelsyndrom; https://flexikon.doccheck.com/de/Medianusparese

### oe-06-fallfinger – Zwei Finger fallen beim Strecken zurück (Stufe 3, obere Extremität)

**Fall:** Nach einer Radiusfraktur kann ein Mann Mittel- und Ringfinger nicht mehr strecken, Zeige- und Kleinfinger strecken normal. Das Handgelenk lässt sich noch anheben, es gibt keine Gefühlsstörung, nur einen dumpfen Druckschmerz am Unterarm nahe dem Ellenbogen.  
**Frage:** Welcher Nerv ist betroffen und in welchem Muskel wird er eingeengt? Zeige beides.  
**Lösung (alle):** `n-radialis-r`, `supinator-r`  
**Erklärung:** Supinatortunnel-Syndrom (untere Radialislähmung): Der tiefe motorische Ast durchbohrt den Supinator und wird in der Supinatorloge eingeengt (Frohse-Arkade). Sensibilität und Extensor carpi radialis bleiben intakt, es fallen die langen Finger- und Daumenstrecker aus.  
**Hinweis/Unsicherheit:** Der Ast (R. profundus / N. interosseus posterior) hat im Modell keine eigene Struktur; als Lösung gilt der Hauptnerv.  
**Quellen:** zusammenfassung 5b N. radialis; https://flexikon.doccheck.com/de/Supinatorsyndrom; https://flexikon.doccheck.com/de/Nervus_radialis

### oe-07-fluegelschulter – Abstehendes Schulterblatt nach dem Rucksack (Stufe 2, obere Extremität)

**Fall:** Nach einer langen Wanderung mit sehr schwerem Rucksack steht das Schulterblatt flügelartig vom Brustkorb ab, besonders beim Heben des Arms. Über die Waagerechte gelingt das Anheben nicht mehr; beim Drücken gegen eine Wand wird das Abstehen deutlich.  
**Frage:** Welcher Muskel fällt aus und welcher Nerv versorgt ihn? Zeige beides.  
**Lösung (alle):** `serratus-anterior-r`, `n-thoracicus-longus-r`  
**Erklärung:** Scapula alata durch Ausfall des Serratus anterior bei Druckschädigung des N. thoracicus longus (häufigste Ursache). Seltener entsteht sie durch Ausfall des Trapezius (N. accessorius) oder der Rhomboidei und des Levator scapulae (N. dorsalis scapulae).  
**Hinweis/Unsicherheit:** Richtung des Abstehens: DocCheck nennt beim N. thoracicus longus „medial“, bei der Scapula alata „flügelartig“; beides meint den medialen Rand.  
**Quellen:** zusammenfassung 8a Scapula alata; zusammenfassung 5b N. thoracicus longus; https://flexikon.doccheck.com/de/Scapula_alata; https://flexikon.doccheck.com/de/Nervus_thoracicus_longus

### oe-08-schlaffer-arm-neugeborenes – Schlaffer Arm nach der Geburt (Stufe 3, obere Extremität)

**Fall:** Ein Neugeborenes liegt nach schwerer Geburt mit schlaff herabhängendem Arm in Pronation und Adduktion. Der Handgreifreflex ist auslösbar, der Bizepssehnenreflex fehlt, am Oberarm und an der Speichenseite des Unterarms fehlt die Empfindung.  
**Frage:** Welche große Nervenstruktur ist geschädigt? Zeige sie.  
**Lösung (eine):** `plexus-brachialis-r`  
**Erklärung:** Obere Plexuslähmung (Erb-Duchenne) mit Schaden der oberen Anteile, Segmente C5–C6: Deltoideus, Biceps brachii, Teres minor u. a. fallen aus, der Handgreifreflex bleibt erhalten, weil die Handmuskeln (C8/Th1) intakt sind. Bizepssehnenreflex und Radius-Periost-Reflex fallen aus.  
**Hinweis/Unsicherheit:** Segmente: C5–C6 (DocCheck) oder C4–C6 (Wikipedia, laut Zusammenfassung, Abschnitt 5b). Die Aussage, die Handmuskeln seien deshalb intakt, ist eine Ableitung aus „Handgreifreflex erhalten“ (DocCheck), nicht wörtlich zitiert.  
**Quellen:** zusammenfassung 8a Obere Plexuslähmung (Erb-Duchenne); https://flexikon.doccheck.com/de/Erb-L%C3%A4hmung; https://flexikon.doccheck.com/de/Plexus_brachialis

### oe-09-handmuskeln-gelaehmt – Gelähmte kleine Handmuskeln und hängendes Lid (Stufe 3, obere Extremität)

**Fall:** Ein Mann hat sich bei einem Sturz den Arm nach oben gerissen. Die kleinen Handmuskeln sind schlaff gelähmt, Kleinfingerballen und Zwischenknochenräume magern ab, die Hand steht in Krallenstellung, die Kleinfingerkante von Hand und Unterarm ist gefühllos; zusätzlich hängt das Oberlid und die Pupille ist eng (Horner-Syndrom).  
**Frage:** Welches Nervengeflecht erklärt die Lähmung der Handmuskeln? Zeige es.  
**Lösung (eine):** `plexus-brachialis-r`  
**Erklärung:** Untere Plexuslähmung (Klumpke), Segmente C8 und Th1: Lähmung der kleinen Handmuskeln mit Atrophie und Krallenhand. Das Horner-Syndrom entsteht bei Mitbeteiligung des Halssympathikus; Ursachen sind u. a. Hyperabduktion, Geburtstrauma, Pancoast-Tumor, Skalenus-Syndrom.  
**Hinweis/Unsicherheit:** Segmente: C8–Th1 (DocCheck: Klumpke-Lähmung) oder C7–Th1 (DocCheck: Plexus brachialis; Wikipedia, laut Zusammenfassung, Abschnitt 5b). Abgrenzung zur Ulnarislähmung: Horner und Ausdehnung der Sensibilität.  
**Quellen:** zusammenfassung 8a Untere Plexuslähmung (Klumpke); https://flexikon.doccheck.com/de/Klumpke-L%C3%A4hmung; https://flexikon.doccheck.com/de/Plexus_brachialis

### oe-10-schulter-abduktion – Schulterschmerz beim Armheben (Stufe 2, obere Extremität)

**Fall:** Ein älterer Mann hat seit Monaten Schmerzen in der Schulter, vor allem beim seitlichen Anheben des Arms (Abduktion und Elevation). Er erinnert sich an kein Trauma; der Jobe-Test ist positiv.  
**Frage:** Welcher Muskel ist am häufigsten betroffen? Zeige ihn.  
**Lösung (eine):** `supraspinatus-r`  
**Erklärung:** Rotatorenmanschettenruptur: meist chronisch-degenerativ ohne Trauma, am häufigsten ist die Sehne des Supraspinatus betroffen. Der Jobe-Test prüft den Supraspinatus.  
**Quellen:** zusammenfassung 8b Rotatorenmanschettenruptur; https://flexikon.doccheck.com/de/Rotatorenmanschettenruptur

### oe-11-hand-nicht-vom-ruecken – Hand lässt sich nicht vom Rücken abheben (Stufe 3, obere Extremität)

**Fall:** Eine ältere Patientin kann nach einem Sturz die Hand nicht mehr vom Rücken abheben, der Lift-Off-Test ist positiv. Auch der Belly-Press-Test gelingt nur schwach.  
**Frage:** Welcher Muskel der Rotatorenmanschette ist betroffen? Zeige ihn.  
**Lösung (eine):** `subscapularis-r`  
**Erklärung:** Lift-Off, Innenrotations-Lag-Zeichen und Belly-Press/Napoleon prüfen den Subscapularis, die vierte Sehne der Rotatorenmanschette. Die Ruptur ist meist degenerativ, im Alter oft nach einem Sturz.  
**Quellen:** zusammenfassung 8b Rotatorenmanschettenruptur; https://flexikon.doccheck.com/de/Rotatorenmanschettenruptur

### oe-12-aussenrotation-lag – Arm bleibt nicht in Außendrehung stehen (Stufe 3, obere Extremität)

**Fall:** Ein älterer Patient hat nach einem Sturz Schulterschmerzen bei Abduktion und Elevation. Das Außenrotations-Lag-Zeichen ist positiv.  
**Frage:** Welche beiden Muskeln der Rotatorenmanschette prüft dieses Zeichen? Zeige beide.  
**Lösung (alle):** `infraspinatus-r`, `teres-minor-r`  
**Erklärung:** Das Außenrotations-Lag-Zeichen prüft Infraspinatus und Teres minor; der Innenrotations-Lag prüft dagegen den Subscapularis. Die Ruptur der Rotatorenmanschette verläuft meist chronisch-degenerativ.  
**Quellen:** zusammenfassung 8b Rotatorenmanschettenruptur; https://flexikon.doccheck.com/de/Rotatorenmanschettenruptur

### ue-01-haengender-fuss – Hängender Fuß nach dem Gips (Stufe 1, untere Extremität)

**Fall:** Nach einem zu engen Gips bis unter das Knie kann ein Mann den Fuß nicht mehr heben und setzt beim Gehen mit der Fußspitze auf; Hüfte und Knie werden stark gebeugt (Steppergang). Gefühllos sind die Außenseite des Unterschenkels und der Fußrücken, am Köpfchen des Wadenbeins besteht Druckschmerz.  
**Frage:** Welcher Nerv ist betroffen? Zeige ihn.  
**Lösung (eine):** `n-fibularis-communis-r`  
**Erklärung:** Fallfuß/Steppergang: Der Nerv windet sich um das Collum fibulae und ist dort druckgefährdet (Gips, Überschlagen der Beine, Lagerung). Sensibilitätsstörung am lateralen Unterschenkel und Fußrücken, Druckschmerz und Tinel-Zeichen am Fibulaköpfchen.  
**Hinweis/Unsicherheit:** Fallfuß kann auch bei L5-Syndrom, Ischiadicus-Schaden oder Polyneuropathie vorkommen (DocCheck).  
**Quellen:** zusammenfassung 8a Fallfuß / Steppergang; zusammenfassung 5 Nerven (N. fibularis communis); https://flexikon.doccheck.com/de/Steppergang; https://flexikon.doccheck.com/de/Peroneusparese; https://flexikon.doccheck.com/de/Nervus_fibularis_communis

### ue-02-fersengang-unmoeglich – Fußspitze hebt sich nicht (Stufe 2, untere Extremität)

**Fall:** Eine Patientin kann nicht auf den Fersen gehen, die Fußspitze bleibt beim Abrollen unten und schleift. Die Fußhebung gegen Widerstand ist stark geschwächt, die Wadenmuskeln arbeiten normal.  
**Frage:** Welche drei langen Muskeln vorn am Unterschenkel, die Fuß und Zehen heben, fallen aus? Zeige alle.  
**Lösung (alle):** `tibialis-anterior-r`, `extensor-digitorum-longus-r`, `extensor-hallucis-longus-r`  
**Erklärung:** Beim Fallfuß fallen Tibialis anterior, Extensor digitorum longus und Extensor hallucis longus aus (alle vom N. fibularis profundus). Geprüft werden Fußheberkraft gegen Widerstand sowie Zehenspitzen- und Fersengang.  
**Hinweis/Unsicherheit:** Der Fibularis tertius wird ebenfalls vom N. fibularis profundus versorgt, ist hier aber nicht gefragt.  
**Quellen:** zusammenfassung 8a Fallfuß / Steppergang; https://flexikon.doccheck.com/de/Steppergang; https://flexikon.doccheck.com/de/Peroneusparese

### ue-03-spitzklumpfuss – Fuß steht nach unten und innen (Stufe 3, untere Extremität)

**Fall:** Nach einer Knieluxation steht der Fuß schlaff in Plantarflexion und Supination, ein Spitzklumpfuß. Er lässt sich weder heben noch nach außen kippen; die Gefühlsstörung betrifft den seitlichen Unterschenkel und den Fußrücken.  
**Frage:** Welcher Nerv ist komplett ausgefallen, und welche zwei Muskeln fallen zusätzlich zu den Fußhebern aus? Zeige alle drei.  
**Lösung (alle):** `n-fibularis-communis-r`, `fibularis-longus-r`, `fibularis-brevis-r`  
**Erklärung:** Fällt der ganze N. fibularis communis aus, entfallen zusätzlich zu den Fußhebern (N. fibularis profundus) auch Fibularis longus und brevis (Pronatoren/Plantarflexoren). Es entsteht ein Spitzklumpfuß; Ursachen u. a. Fibulafraktur oder Knieluxation.  
**Hinweis/Unsicherheit:** Die Funktionsrichtung der Fibularis-Muskeln (Pronation, Plantarflexion) steht in Abschnitt 3 der Zusammenfassung.  
**Quellen:** zusammenfassung 8a Fallfuß / Steppergang; zusammenfassung 8c N. fibularis communis; https://flexikon.doccheck.com/de/Nervus_fibularis_communis

### ue-04-trendelenburg – Becken sinkt beim Einbeinstand ab (Stufe 2, untere Extremität)

**Fall:** Nach einer Spritze, die versehentlich im falschen Teil des Gesäßes gesetzt wurde, sinkt das Becken beim Stand auf dem rechten Bein zur linken Seite ab.  
**Frage:** Welcher Nerv ist geschädigt? Zeige ihn.  
**Lösung (eine):** `n-gluteus-superior-r`  
**Erklärung:** Trendelenburg-Zeichen: Beim Stand auf dem erkrankten Bein sinkt das Becken zur gesunden Seite. Der Nerv versorgt Gluteus medius, Gluteus minimus und Tensor fasciae latae (Injektionslähmung); er zieht durch das Foramen suprapiriforme.  
**Hinweis/Unsicherheit:** Weitere Ursachen laut DocCheck: L5-Wurzel (dann auch Fuß- und Großzehenheberschwäche), Hüftluxation, geschädigtes Hüftgelenk.  
**Quellen:** zusammenfassung 8a Trendelenburg-Zeichen; zusammenfassung 5 Nerven (N. gluteus superior); https://flexikon.doccheck.com/de/Trendelenburg-Zeichen; https://flexikon.doccheck.com/de/Nervus_gluteus_superior

### ue-05-duchenne-hinken – Watschelgang (Stufe 3, untere Extremität)

**Fall:** Ein Mann mit Hüftdysplasie geht beidseits watschelnd. Im Gang sackt das Becken zur Spielbeinseite ab, während sich der Rumpf kompensatorisch zum Standbein neigt.  
**Frage:** Welche beiden Muskeln sind zu schwach? Zeige beide.  
**Lösung (alle):** `gluteus-medius-r`, `gluteus-minimus-r`  
**Erklärung:** Duchenne-Hinken: schwache Abduktoren (Gluteus medius und minimus), der Rumpf neigt sich zum Standbein; beidseitiger Ausfall gibt den Watschelgang. Ursachen laut DocCheck u. a. Coxa valga/vara, Hüftdysplasie, Hüftluxation, Schaden des N. gluteus superior.  
**Quellen:** zusammenfassung 8a Duchenne-Hinken; zusammenfassung 8c Gluteus medius; https://flexikon.doccheck.com/de/Duchenne-Hinken; https://flexikon.doccheck.com/de/Musculus_gluteus_medius

### ue-06-aufstehen-treppe – Probleme beim Aufstehen und Treppensteigen (Stufe 2, untere Extremität)

**Fall:** Nach einer fehlerhaften intramuskulären Injektion im Gesäß hat eine Patientin einseitig Mühe beim Aufstehen aus dem Sitzen und beim Treppensteigen. Normales Gehen gelingt weitgehend, Kribbeln besteht nicht; Streckung und Außenrotation der Hüfte sind stark geschwächt.  
**Frage:** Welcher Muskel fällt aus und welcher Nerv versorgt ihn? Zeige beides.  
**Lösung (alle):** `n-gluteus-inferior-r`, `gluteus-maximus-r`  
**Erklärung:** Der Ausfall des Gluteus maximus durch den N. gluteus inferior (Injektion, Kompression) beeinträchtigt Streckung und Außenrotation der Hüfte. Normales Gehen ist weniger betroffen, weil die ischiokruralen Muskeln kompensieren.  
**Quellen:** zusammenfassung 8a Ausfall Gluteus maximus; https://flexikon.doccheck.com/de/Nervus_gluteus_inferior; https://flexikon.doccheck.com/de/Musculus_gluteus_maximus

### ue-07-knie-knickt-ein – Knie knickt beim Auftreten ein (Stufe 2, untere Extremität)

**Fall:** Nach einer Operation mit Hämatom in der Leiste kann ein Patient das Knie nicht mehr strecken; das Bein knickt beim Auftreten ein, Treppensteigen ist unmöglich. Der Patellarsehnenreflex fehlt, vorne am Oberschenkel und an der Innenseite des Unterschenkels fehlt die Empfindung.  
**Frage:** Welcher Nerv ist betroffen? Zeige ihn.  
**Lösung (eine):** `n-femoralis-r`  
**Erklärung:** Die Femoralislähmung lähmt den Quadriceps femoris und Sartorius; bei hohem Schaden fallen zusätzlich Iliopsoas und Pectineus aus. Der Patellarsehnenreflex erlischt, der N. saphenus (Innenseite des Unterschenkels) ist sensibel mitbetroffen.  
**Quellen:** zusammenfassung 8a Lähmung N. femoralis; https://flexikon.doccheck.com/de/Nervus_femoralis; https://flexikon.doccheck.com/de/Femoralisparese

### ue-08-zehengang – Zehengang gelingt nicht (Stufe 2, untere Extremität)

**Fall:** Nach einer ausgedehnten Verletzung in der Kniekehle kann eine Patientin weder auf den Zehenspitzen stehen noch gehen. Der Fuß steht proniert und dorsalextendiert (Hackenfuß); Fußsohle und kurze Fußmuskeln sind mitbetroffen.  
**Frage:** Welcher Nerv ist betroffen? Zeige ihn.  
**Lösung (eine):** `n-tibialis-r`  
**Erklärung:** Bei Schädigung in der Kniekehle fallen Triceps surae, tiefe Flexoren und alle kurzen Fußsohlenmuskeln aus (die Äste zu den ischiokruralen Muskeln gehen schon am Oberschenkel ab); Zehenstand/Zehengang sind unmöglich, der Fuß steht als Hackenfuß.  
**Hinweis/Unsicherheit:** Die Ursache „Verletzung in der Kniekehle“ im Falltext ist aus dem Verlauf (Fossa poplitea, Zusammenfassung, Abschnitt 5) abgeleitet; die Quelle nennt für die Lähmung keine bestimmte Ursache.  
**Quellen:** zusammenfassung 8a Lähmung N. tibialis; https://flexikon.doccheck.com/de/Nervus_tibialis

### ue-09-peitschenknall – Peitschenknall in der Wade (Stufe 1, untere Extremität)

**Fall:** Ein 40-jähriger Hobbysportler hört beim Sprint am Wochenende einen peitschenknallartigen Knall an der Ferse. Die aktive Plantarflexion ist deutlich eingeschränkt, der Einbeinzehenstand gelingt nicht; der Thompson-Test ist positiv.  
**Frage:** Welche Struktur ist gerissen? Zeige sie.  
**Lösung (eine):** `tendo-calcaneus-r`  
**Erklärung:** Achillessehnenruptur: meist Vorschädigung plus akute Überlastung (Männer 30–50), Riss typischerweise 2–6 cm oberhalb des Ansatzes am Tuber calcanei, wo die Durchblutung am schlechtesten ist. Geprüft werden Thompson-Test und Einbeinzehenstand.  
**Quellen:** zusammenfassung 8b Achillessehnenruptur; https://flexikon.doccheck.com/de/Achillessehnenruptur

### ue-10-fusssohle-brennt – Brennende Fußsohle nach Umknicken (Stufe 3, untere Extremität)

**Fall:** Nach einer Sprunggelenksfraktur klagt ein Mann über Schmerzen und Kribbeln an der Fußsohle und am Innenrand des Fußes, nachts und bei Belastung. Die Zehen lassen sich schlecht spreizen; an der Stelle hinter dem Innenknöchel ist das Hoffmann-Tinel-Zeichen positiv.  
**Frage:** Welcher Nerv wird hinter dem Innenknöchel eingeengt? Zeige ihn.  
**Lösung (eine):** `n-tibialis-r`  
**Erklärung:** Hinteres Tarsaltunnelsyndrom: Der Nerv wird im Tarsaltunnel (Canalis malleolaris) unter dem Retinaculum mm. flexorum komprimiert. Folgen: Schmerzen und Sensibilitätsstörungen an medialem Fußrand und Fußsohle, bei ausgeprägtem Befund Parese der kurzen Fußmuskeln (gestörte Zehenspreizung, Krallenfuß).  
**Hinweis/Unsicherheit:** Eingeengt wird der Nerv unter dem Retinaculum mm. flexorum pedis; gesucht ist hier nur der Nerv. Das vordere Tarsaltunnelsyndrom betrifft dagegen den N. fibularis profundus (DocCheck).  
**Quellen:** zusammenfassung 5 Durchtrittsstellen (Tarsaltunnel); zusammenfassung 8c N. tibialis; https://flexikon.doccheck.com/de/Tarsaltunnelsyndrom; https://flexikon.doccheck.com/de/Nervus_tibialis

### ue-11-meralgia – Brennen an der Oberschenkelaußenseite (Stufe 3, untere Extremität)

**Fall:** Ein Patient hat brennende, stechende Missempfindungen an der Außenseite des Oberschenkels bis oberhalb des Knies, die bei längerem Stehen und Überstrecken des Beins zunehmen und bei Hüftbeugung nachlassen. Zwei Querfinger medial der Spina iliaca anterior superior besteht Druckschmerz; Kraft und Reflexe sind normal.  
**Frage:** Welcher rein sensible Nerv ist betroffen? Zeige ihn.  
**Lösung (eine):** `n-cutaneus-femoris-lateralis-r`  
**Erklärung:** Meralgia paraesthetica: Kompression des N. cutaneus femoris lateralis (L2–L3) unter dem Leistenband bzw. beim Durchtritt zwischen den Fasern der schrägen Bauchmuskeln. Der Nerv ist rein sensibel und versorgt die Haut an der Außenseite des Oberschenkels; deshalb gibt es keine Lähmung.  
**Hinweis/Unsicherheit:** Die Klinik (Meralgia paraesthetica) steht nicht in Abschnitt 8 der Zusammenfassung, sondern wurde ergänzend bei DocCheck und Wikipedia gelesen; „keine Lähmung“ folgt aus „rein sensibel“.  
**Quellen:** zusammenfassung 5 Nerven (N. cutaneus femoris lateralis); https://flexikon.doccheck.com/de/Meralgia_paraesthetica

### ue-12-lachman – Knie gibt beim Sport nach (Stufe 2, untere Extremität)

**Fall:** Eine Fußballspielerin erleidet beim Drehen im Sprint einen Knieschmerz mit Erguss. Später gibt das Knie immer wieder nach (Giving-way); der Lachman-Test ist positiv.  
**Frage:** Welche Struktur ist verletzt? Zeige sie.  
**Lösung (eine):** `lig-cruciatum-anterius-r`  
**Erklärung:** Der Lachman-Test ist der wichtigste Test für das vordere Kreuzband, das Godfrey-Zeichen prüft das hintere. Kreuzbandrisse sind meist Sportverletzungen; häufig sind Kombinationsverletzungen mit Menisken und Seitenbändern, Spätfolge ist die Kniearthrose.  
**Quellen:** zusammenfassung 8b Kreuzbandriss; https://flexikon.doccheck.com/de/Kreuzbandruptur

### ue-13-steinmann – Gelenkspaltschmerz und Blockade im Knie (Stufe 3, untere Extremität)

**Fall:** Ein junger Mann hat sich beim Drehen unter Belastung das Knie verletzt. Er hat Schmerz am Gelenkspalt, spürt ein Schnappen und das Knie lässt sich zeitweise weder beugen noch strecken. Bei Steinmann-I-Test entsteht der Schmerz bei Außenrotation.  
**Frage:** Welche Struktur ist wahrscheinlich geschädigt? Zeige sie.  
**Lösung (eine):** `meniscus-medialis-r`  
**Erklärung:** Beim Steinmann-I-Zeichen weist Schmerz bei Außenrotation auf den Innenmeniskus, bei Innenrotation auf den Außenmeniskus. Der mediale Meniskus ist häufiger betroffen, weil er weniger beweglich ist; die Einklemmung führt zur Gelenkblockade.  
**Quellen:** zusammenfassung 8b Meniskusläsion; https://flexikon.doccheck.com/de/Meniskusl%C3%A4sion

### ue-14-unhappy-triad – Skiunfall mit Dreifachverletzung (Stufe 3, untere Extremität)

**Fall:** Ein Skifahrer stürzt mit verdrehtem Knie. Es besteht Erguss, Schmerz an der Innenseite des Kniegelenks und ein Gefühl der Instabilität beim Gehen.  
**Frage:** Welche drei Strukturen bilden die „Unhappy Triad“? Zeige alle drei.  
**Lösung (alle):** `meniscus-medialis-r`, `lig-collaterale-tibiale-r`, `lig-cruciatum-anterius-r`  
**Erklärung:** Die „Unhappy Triad“ ist die Kombination aus Innenmeniskus, Innenband (Lig. collaterale tibiale) und vorderem Kreuzband. Kombinationsverletzungen sind beim Kreuzbandriss häufig; die Unhappy Triad ist ein typisches Beispiel. Ursache ist meist Valgusstress mit forcierter Außenrotation.  
**Quellen:** zusammenfassung 8b Meniskusläsion / Kreuzbandriss; https://flexikon.doccheck.com/de/Meniskusl%C3%A4sion; https://flexikon.doccheck.com/de/Kreuzbandruptur; https://flexikon.doccheck.com/de/Unhappy_Triad

### ue-15-umknicken-aussen – Krachen beim Umknicken nach außen (Stufe 2, untere Extremität)

**Fall:** Ein Mann knickt beim Laufen über den Außenrand des Fußes um (Supination und Adduktion) und hört ein Krachen. Das Sprunggelenk schwillt an, ein Bluterguss entsteht, Auftreten ist kaum möglich; der Talus lässt sich nach vorn verschieben.  
**Frage:** Welches Band reißt zuerst? Zeige es.  
**Lösung (eine):** `lig-talofibulare-anterius-r`  
**Erklärung:** Die Außenbandruptur ist die häufigste Bandverletzung; zuerst reißt das Lig. talofibulare anterius, bei schwererer Verletzung auch das Lig. calcaneofibulare, alle drei sehr selten. Zum Ausschluss einer Fraktur wird geröntgt.  
**Hinweis/Unsicherheit:** DocCheck nennt die drei Außenbänder im Text beim „unteren“ Sprunggelenk, die Untersuchung aber am „oberen“ Sprunggelenk.  
**Quellen:** zusammenfassung 8b Außenbandruptur OSG; https://flexikon.doccheck.com/de/Au%C3%9Fenbandruptur

### ue-16-bein-verkuerzt-aussen – Verkürztes, nach außen gedrehtes Bein nach Sturz (Stufe 1, untere Extremität)

**Fall:** Eine 82-jährige Frau mit Osteoporose stürzt in der Wohnung. Das rechte Bein ist verkürzt und nach außen gedreht, Stauchungsschmerz in der Leiste. Im Röntgenbild liegt die Bruchlinie zwischen Hüftkopf und Trochanteren.  
**Frage:** Welcher Knochenabschnitt ist gebrochen? Zeige ihn.  
**Lösung (eine):** `collum-femoris`  
**Erklärung:** Schenkelhalsfraktur: Das Bein steht verkürzt und außenrotiert (Zug der Glutealmuskeln am Trochanter major). Je größer die Dislokation (Garden I–IV, Pauwels I–III), desto höher das Risiko einer Femurkopfnekrose; hohes Thromboserisiko.  
**Quellen:** zusammenfassung 8b Schenkelhalsfraktur; https://flexikon.doccheck.com/de/Schenkelhalsfraktur

### ue-17-gesaessschwellung-ischias – Ischiasschmerz bei Schwellung im Gesäß (Stufe 3, untere Extremität)

**Fall:** Eine Frau hat Schmerzen im Gesäß mit Ausstrahlung ins Bein. Im Gesäß tastet man eine tennisballgroße, harte Schwellung; das Lasègue-Zeichen ist positiv.  
**Frage:** Welcher Muskel reizt welchen Nerv? Zeige beide.  
**Lösung (alle):** `piriformis-r`, `n-ischiadicus-r`  
**Erklärung:** Piriformis-Syndrom: Irritation des N. ischiadicus durch den Piriformis; eine tennisballgroße Schwellung im Gesäß kann auf eine Piriformis-Kontraktur hinweisen. Der Nerv zieht durch das Foramen infrapiriforme unter dem Gluteus maximus nach unten.  
**Hinweis/Unsicherheit:** Die tennisballgroße Schwellung nennt DocCheck im Artikel Gluteus maximus als möglichen Hinweis.  
**Quellen:** zusammenfassung 8c Piriformis, N. ischiadicus; https://flexikon.doccheck.com/de/Musculus_piriformis; https://flexikon.doccheck.com/de/Nervus_ischiadicus

### ue-18-leistenschmerz-adduktion – Leistenschmerz nach Richtungswechsel (Stufe 2, untere Extremität)

**Fall:** Ein Fußballer hat nach schnellen Richtungswechseln Leistenschmerz, der sich verstärkt, wenn er das Bein gegen Widerstand nach innen zieht. Am Schambein schmerzt die Sehne auf Druck.  
**Frage:** Welcher Muskel ist am ehesten verletzt? Zeige ihn.  
**Lösung (eine):** `adductor-longus-r`  
**Erklärung:** Der Adductor longus ist vor allem bei schnellen Richtungswechseln verletzungsanfällig (Zerrung, Muskelfaserriss, Insertionstendopathie am Os pubis); der Adductor brevis ist häufig mitbetroffen; der Leistenschmerz nimmt bei Adduktion gegen Widerstand zu.  
**Quellen:** zusammenfassung 8c Adductor longus / brevis; https://flexikon.doccheck.com/de/Musculus_adductor_longus; https://flexikon.doccheck.com/de/Musculus_adductor_brevis

### rumpf-01-ruecken-bein – Rückenschmerz mit Ausstrahlung ins Bein (Stufe 2, Rumpf)

**Fall:** Eine Frau hat Rückenschmerz mit Ausstrahlung ins Bein, dazu eine Gefühlsstörung und eine Schwäche im zugehörigen Versorgungsgebiet des Beins. Das Lasègue-Zeichen ist positiv; Blasen- und Mastdarmfunktion sind ungestört.  
**Frage:** Dieser Befund tritt zu etwa 90 % in zwei Höhen der Lendenwirbelsäule auf. Zeige die drei beteiligten Knochen.  
**Lösung (alle):** `vertebra-l4`, `vertebra-l5`, `os-sacrum`  
**Erklärung:** Bandscheibenvorfall: Nucleus pulposus komprimiert eine Nervenwurzel (Radikulopathie mit radikulärem Schmerz, Sensibilitätsstörung, Parese). An der LWS liegen 90 % in LWK 4/5 und LWK 5/SWK 1; Lasègue-, Bragard- und Neri-Zeichen sind die Tests.  
**Hinweis/Unsicherheit:** Welche Wurzel (L5, S1) welches Dermatom und welchen Kennmuskel betrifft, steht nicht in den Quellen und ist bewusst nicht Teil des Falls. Konus-Kauda-Syndrom (Reithosenanästhesie, Inkontinenz) wird in der Erklärung nicht ausgeführt.  
**Quellen:** zusammenfassung 8b Bandscheibenvorfall; https://flexikon.doccheck.com/de/Bandscheibenvorfall

### rumpf-02-nacken-arm – Nackenschmerz mit Armbeschwerden (Stufe 2, Rumpf)

**Fall:** Ein Mann hat Nackenschmerzen mit Ausstrahlung in den Arm, dazu Sensibilitätsstörung und Parese im Versorgungsgebiet. Eine Nervenwurzel ist gereizt, das Rückenmark ist nicht betroffen.  
**Frage:** An der Halswirbelsäule betrifft dieser Befund meist zwei Wirbel. Zeige sie.  
**Lösung (alle):** `vertebra-c6`, `vertebra-c7`  
**Erklärung:** Beim Bandscheibenvorfall an der HWS ist meist die Höhe HWK 6/7 betroffen. Viele Vorfälle sind symptomlos; bei Wurzelreizung entsteht eine Radikulopathie, bei Druck auf das Rückenmark kommen weitere Ausfälle hinzu.  
**Hinweis/Unsicherheit:** Die Quelle nennt nur die Höhe („meist HWK 6/7“), keine Wurzel-Zuordnung. Der Falltext ist aus dem allgemeinen Radikulopathie-Bild gebaut.  
**Quellen:** zusammenfassung 8b Bandscheibenvorfall; https://flexikon.doccheck.com/de/Bandscheibenvorfall

### rumpf-03-unterbauch-beugen – Schmerz im Unterbauch beim Beinheben (Stufe 2, Rumpf)

**Fall:** Ein Jugendlicher hat Bauchschmerzen. Beim Beugen des rechten Oberschenkels (gegen Widerstand) verstärkt sich der Schmerz im rechten Unterbauch; die Ärztin denkt an eine Blinddarmentzündung.  
**Frage:** Welche beiden Muskeln werden beim Psoas-Zeichen angespannt? Zeige beide.  
**Lösung (alle):** `psoas-major-r`, `iliacus-r`  
**Erklärung:** Psoas-Zeichen: Schmerz im rechten Unterbauch beim Beugen des Oberschenkels weist auf eine Appendizitis hin. Der Iliopsoas besteht aus Psoas major und Iliacus; weitere Klinik: Psoas-Abszess, Iliopsoas-Syndrom (Leistenschmerz), Bursitis.  
**Hinweis/Unsicherheit:** DocCheck nennt beim Psoas-Zeichen nur den Psoas major, Wikipedia den ganzen Iliopsoas. Die Zuordnung zur Appendizitis ist nicht Teil der Lösung.  
**Quellen:** zusammenfassung 8c Iliopsoas; https://flexikon.doccheck.com/de/Musculus_iliopsoas; https://de.wikipedia.org/wiki/Musculus_iliopsoas; https://flexikon.doccheck.com/de/Psoaszeichen

### rumpf-04-schulter-haengt – Hängende Schulter mit abstehendem Schulterblatt (Stufe 3, Rumpf)

**Fall:** Bei einem Patienten hängt die Schulter, das Schulterblatt steht seitlich verschoben und sein innerer Rand steht vom Brustkorb ab. Bei Armhebung wird das deutlicher, das Hochziehen der Schulter gegen Widerstand ist schwach; es besteht keine Rucksack-Anamnese.  
**Frage:** Welcher Nerv ist betroffen und welche drei Anteile des Muskels fallen aus? Zeige alle.  
**Lösung (alle):** `n-accessorius-r`, `trapezius-descendens-r`, `trapezius-transversa-r`, `trapezius-ascendens-r`  
**Erklärung:** Seltenere Ursache der Scapula alata: Ausfall des Trapezius bei Schaden des N. accessorius (Schulterblatt nach lateral, medialer Rand steht ab). Der Ramus externus (C1–C5/6) versorgt den Muskel; häufiger ist die Scapula alata durch den Serratus anterior (N. thoracicus longus).  
**Hinweis/Unsicherheit:** Eine mögliche Ursache ist die Neck Dissection (DocCheck: Accessoriusparese). Das Trapezius-Feld ist in der App in drei Teile gegliedert.  
**Quellen:** zusammenfassung 8a Scapula alata; zusammenfassung 5b N. accessorius; https://flexikon.doccheck.com/de/Scapula_alata

## Verworfen (mit Grund)

| Vorschlag | Grund |
| --- | --- |
| Eigener Fall „Hackengang-Unfähigkeit“ | Die Quelle nennt Fersengang nur als **Prüfung** beim Fallfuß; Zuordnung steckt in `ue-02` (mit Hinweis als Schlussfolgerung gekennzeichnet). |
| Eigener Fall „Kniestreckschwäche“ (Quadriceps einzeln) | Wäre vom Femoralis-Fall `ue-07` nicht unterscheidbar; Quadriceps steht in dessen Erklärung. |
| Bandscheibe **L4/L5/S1 mit Wurzel, Dermatom, Kennmuskel** | Quellen nennen nur die **Höhen** (LWK 4/5, LWK 5/SWK 1; HWS meist HWK 6/7) und das allgemeine Radikulopathie-Bild; Wurzel-Kennmuskeln fehlen. Daher nur Höhenfälle (`rumpf-01`, `rumpf-02`). |
| Hinteres Kreuzband (Godfrey) als eigener Fall | Quelle nennt nur den **Testnamen**, keinen Befund. In `ue-12` erwähnt. |
| Tarsaltunnel / Guyon-Loge / Karpaltunnel als **Engstellen-Struktur** | Retinaculum flexorum pedis und Canalis ulnaris sind im Modell **keine Strukturen**; beim Tarsaltunnel (`ue-10`) gilt der Nerv als Lösung, beim Karpaltunnel (`oe-05`) das `retinaculum-flexorum-manus-r`. |
| Fall **N. axillaris** (Deltoideus, Collum chirurgicum) | DC-Artikel ohne Klinik-Abschnitt (Abschnitt 8c „Nicht gefunden“). |
| Fall **N. musculocutaneus** | DC nennt nur den Bizepssehnenreflex (C6). |
| Fall **N. obturatorius** (Lähmung) | Nur Reizung (Ovarialprozess, TUR-Blase); eigene Lähmungsbeschreibung fehlt in DC. |
| **N. ilioinguinalis, N. iliohypogastricus, N. genitofemoralis, N. phrenicus, Nn. intercostales** | Keine Klinik in den gelesenen Quellen. |
| **Incisura-scapulae-Syndrom** (N. suprascapularis) | Quelle nennt nur den Namen und „Ausfall der Rotatorenmanschette“, keine Befundbeschreibung; Fall wäre erfunden. |
| **Skalenus-Syndrom / Thoracic outlet** (hintere Skalenuslücke) | Skalenusmuskeln sind im Modell noch nicht vorhanden (Halsmuskulatur kommt mit dem Schädel, P5). |
| **Scapula alata durch N. dorsalis scapulae** | Nach Quelle klinisch nicht vom Serratus-/Trapezius-Fall abgrenzbar; nur im Text von `oe-07` erwähnt. |
| **Wartenberg-Syndrom**, **Baxter-Neuropathie**, **Tibialis-posterior-Syndrom**, Psoas-Abszess | Ohne Befundbeschreibung in den Quellen. |

## Unsichere Angaben (in `hinweis` gekennzeichnet)

- **Erb-/Klumpke-Segmente:** DC C5–C6 bzw. C8–Th1 (DC Plexus brachialis: C7–Th1), WP laut 5b C4–C6 bzw. C7–Th1.
- **Scapula alata, Richtung des Abstehens:** DC „medial“ bzw. „flügelartig“, gemeint ist der mediale Rand.
- **Außenband OSG:** DC spricht im Text vom „unteren“, bei der Untersuchung vom „oberen“ Sprunggelenk.
- **Fersengang ↔ Fußheber:** Schlussfolgerung (siehe oben).
- **`ue-08`:** Ursache im Falltext aus dem Nervenverlauf abgeleitet; die Quelle nennt keine.

## Prüfprotokoll

`.venv/bin/python -I scripts/pruefe_faelle.py` (nur Standardbibliothek, `tomllib`):

```
Fälle: 34
  obere Extremität: 12  (Stufe 1/2/3: 1/4/7)
  untere Extremität: 18  (Stufe 1/2/3: 3/8/7)
  Rumpf: 4  (Stufe 1/2/3: 0/3/1)
  Schwierigkeit 1/2/3: 4/15/15
OK: alle Prüfungen bestanden
```

Geprüft wird: Pflichtfelder, Region/Stufe/Modus, eindeutige Fall-IDs, jede Lösungs-ID existiert und ist rechte/seitenlose ID mit vorhandenem linken Gegenstück, **kein Lateinischer oder deutscher Lösungsname im Titel oder Falltext**, Links nur auf `flexikon.doccheck.com` und `de.wikipedia.org`, Fallzahl 25–35.

**Nicht automatisch geprüft (von Hand gegen die Zusammenfassung gelesen):** Stimmen der Befunde mit Abschnitt 8; dass der Falltext nichts über die Quelle hinaus behauptet. Vor der Aufnahme in die App sollte die Nutzerin bzw. der Nutzer die Erklärungen fachlich gegenlesen (Prüfungsstoff).
