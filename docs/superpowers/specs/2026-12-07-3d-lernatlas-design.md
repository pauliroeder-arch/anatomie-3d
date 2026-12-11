# Bauplan: 3D-Lernatlas untere Extremität

Stand 07.12.2026 · **Entwurf, wartet auf deine Freigabe** · Inhalte kommen aus der **Zusammenfassung** (Tab 1 dieses Dokuments) · **[C]** = Entscheidung von Claude, bitte gegenlesen (Liste in Abschnitt 22) · Abschnittsnummern ohne Zusatz meinen diesen Bauplan

## 1. Worum es geht

- **Was**: eine Web-App mit einem 3D-Modell von **Becken und beiden Beinen**. Man kann Schichten ein- und ausblenden, Strukturen antippen, Muskeln suchen, Bewegungen abspielen, die **Reizleitung** verfolgen und sich Knochenpunkte abfragen lassen.
- **Wofür**: Lernen für die **mündliche Physio-Prüfung**. Ziel ist **Verstehen**: Aufbau, Innervation und welche Muskeln bei welcher Bewegung arbeiten.
- **Für wen**: eine Person, die mit ADHS lernt. Deshalb eine **ruhige Oberfläche**: wenig gleichzeitig, kurze Texte, das Wichtigste fett.
- **Probelauf**: erst die untere Extremität. Wenn das klappt, folgen weitere Regionen mit demselben Aufbau.
- **Grundsatz**: **Richtige Beschriftung geht vor Realismus.** Trotzdem soll es echt aussehen: Faserverlauf der Muskeln, glänzende Sehnen, Knochenoberfläche.

## 2. Ziele: Das kann die App am Ende

1. **6 Ebenen**, einzeln schaltbar: Knochen · Bänder, Menisken, Knorpel, Schleimbeutel · Muskeln und Sehnen · Leitungsbahnen (Nerven, Arterien, Venen je einzeln) · Organe · Haut.
2. **Antippen** einer Struktur zeigt Namen (Latein, darunter Deutsch) und eine **Infokarte**.
3. **Muskel-Suche**: Namen eintippen, das Modell fliegt zum Muskel, hebt ihn hervor, zeigt Ursprung und Ansatz am Knochen und die Infokarte.
4. **Bewegungs-Modus**: jede Bewegung aus Abschnitt 4 der Zusammenfassung von der Anfangsstellung bis zum Normwert abspielen. Die arbeitenden Muskeln leuchten nach Rang.
5. **Abfrage-Modus Knochenpunkte**: „Was ist das?“ und „Wo ist …?“ direkt am Modell, mit Filtern und sofortiger Auflösung.
6. **Schnitt-Modus**: eine Schnittebene durch das Modell schieben, um Lagebeziehungen zu sehen (z. B. Muskellogen am Unterschenkel).
7. **Reizleitung-Modus**: den Weg eines Signals sehen, vom Gehirn bis zum Muskel, vom Reiz bis zum Gehirn und bei Reflexen.
8. Läuft im **Browser** auf Handy, Tablet und Laptop. Kein Login, keine Installation.

## 3. Nicht-Ziele im Probelauf

- Andere Körperregionen. (Das linke Bein ist seit Stufe 1b dabei, siehe `2026-12-08-linkes-bein-design.md`.)
- Echte Schnittfotos (Visible Human): Der Server ist von hier aus gesperrt. Vielleicht später.
- Hautareale je Rückenmarksegment als Flächen auf der Haut: Das bleibt deine Lücke zum Selbst-Ausfüllen in Abschnitt 1 der Zusammenfassung.
- Fußdeformitäten als 3D-Varianten: nur als Text in der Infokarte.
- Berechnete Biomechanik (Kräfte, Muskelaktivität): Der Rang der Muskeln kommt aus dem Skript, nicht aus einer Simulation.
- **Eigene Schäden frei setzen** im Reizleitung-Modus: Es gibt nur zwei feste Schalter (Pyramidenbahn, Nerv). Freie Läsionen vielleicht später.
- Bahnen für Arm und Rumpf, Hirnnerven.
- Konten, Mehrspieler, Teilen mit anderen: Du entscheidest später selbst, ob du den Link teilst.

## 4. Anti-Ziele: Das wäre ein Fehlschlag, auch wenn alles läuft

- **Ein falsch beschrifteter** Muskel, Knochenpunkt oder Nerv. Lieber „noch nicht beschriftet“ als falsch.
- Eine Angabe, die **vom Skript abweicht, ohne Hinweis**.
- Bewegungen, bei denen **Muskeln sichtbar durch Knochen schneiden** oder Gelenke unnatürlich auseinandergehen.
- So **langsam oder ruckelig** auf dem Handy, dass man es nicht zum Lernen nimmt.
- Eine **überladene Oberfläche**: viele Knöpfe, lange Texte, alles blinkt.
- Nur englische oder französische Namen.

## 5. Rahmenbedingungen

- **Korrektheit**: Jede angezeigte Angabe stammt aus der Zusammenfassung oder hat eine eigene Quelle. Weicht das Skript von der Literatur ab, zeigt die App den **Skriptwert** und einen **⚠️-Hinweis** mit dem Literaturwert. [C]
- **Neue Inhalte zuerst ins Dokument**: Braucht die App Inhalte, die noch nicht in der Zusammenfassung stehen (z. B. Funktion einzelner Bänder), kommen sie mit Quelle zuerst dorthin und erst dann in die App. So bleibt das Dokument die eine Quelle der Wahrheit. [C]
- **Lizenzen**: Die 3D-Daten stehen unter CC BY-SA (BodyParts3D: 2.1 JP; Open3DModel, Z-Anatomy, anatomo-models: 4.0). Pflicht: **Namensnennung** in der App und die daraus erzeugten Modelldateien wieder unter CC BY-SA 4.0. Der App-Code bekommt eine eigene Lizenz (MIT). **Keine Abbildungen** aus den Skripten oder dem Prometheus-Atlas. Skripttexte werden nicht wörtlich übernommen, sondern die Stichpunkte aus der Zusammenfassung.
- **Hosting**: privates claude.ai-Artefakt aus mehreren Dateien. Grenzen: je Datei höchstens 32 MiB, je Veröffentlichung höchstens 64 MiB, höchstens 256 Dateien. Skripte nur aus eigenen Dateien oder von cdnjs, jsdelivr, unpkg. Zur Laufzeit keine Abrufe von fremden Servern. Bilder nur als `data:` oder `blob:`. Lokaler Browserspeicher ist nicht verlässlich.
- **Geräte**: **Handy zuerst**, weil es am meisten begrenzt. Ziele: erstes Bild nach höchstens 10 s im WLAN, mindestens 30 Bilder pro Sekunde auf einem Mittelklasse-Handy. [C]
- **Sprache**: Oberfläche Deutsch. Strukturnamen **Latein in der Schreibweise des Skripts**, darunter Deutsch.
- **Keine KI zur Laufzeit**: Alle Texte sind fest hinterlegt und geprüft.

## 6. Ansätze

Drei Wege standen zur Wahl. **Du hast Weg A gewählt.**

| Weg | Idee | Vorteil | Nachteil |
|---|---|---|---|
| **A: Lernatlas** ✅ | beschriftete Open-Source-Modelle aus der BodyParts3D-Familie als Basis-Körper | kostenlos, beschriftet, Nerven dabei, später erweiterbar | sieht nach sehr gutem Modell aus, nicht nach Präparat |
| B: Echter Mensch | Visible-Human-Bein als Basis | echte Formen | Nerven, Gefäße, Haut und Beschriftung fehlen |
| C: Kaufen | kommerzielle Modelle | fotorealistisch | teuer, Lizenz schränkt ein |

**Was sich innerhalb von Weg A seit deiner Wahl geändert hat** (Ergebnis der Datenprüfung) [C]:

1. **Basis-Körper**: nicht das Open3DModel-Bein, sondern **Z-Anatomy + anatomo-models**. Grund: Das Open3DModel-Bein enthält nur Nerven (65 Objekte), keine Knochen und Muskeln. Diese Nerven stecken schon in anatomo-models.
2. **Knie-Lupe entfällt**: Z-Anatomy hat Menisken, Kreuzbänder und Schleimbeutel **im selben Körper**. Ein zweites Knie aus einem anderen Körper passt nicht sauber dazu.
3. **Schnitt-Modus ohne echte Fotos**: Der Server mit den Fotos ist gesperrt. Stattdessen eine Schnittebene durch das Modell.
4. **Haut**: wird nicht mehr selbst aus CT-Daten gebaut. anatomo-models bringt eine Haut mit.
5. **ZNS für die Reizleitung**: Gehirn aus Z-Anatomy. Ein Rückenmark in voller Länge gibt es in keiner Quelle, deshalb wird es vereinfacht erzeugt (Abschnitt 8).

## 7. Datenbasis

| Quelle | Fester Stand | Was wir daraus nehmen |
|---|---|---|
| **anatomo-models** ([Release v1.9.0](https://github.com/AnatomoOrg/anatomo-models/releases/tag/v1.9.0)) | `full_body.glb` SHA-256 `aa7299b4…b84627c`, `full_body.json` `3adaf341…`, `full_body.landmarks.json` `ba4bf429…` | Nerven (aus Open3DModel, vom Plexus bis zu den Zehennerven), Arterien, Venen, Haut, Beckenorgane, Skelett-Rig (Hüfte, Knie, Patella, Sprunggelenk), 773 Landmarken, Faserrichtung, Sehnenmaske und Kontraktionsform der Muskeln, FMA-Nummern, Nervenwurzeln L1–S5, Haut des ganzen Körpers als Umriss |
| **Z-Anatomy** ([Repository](https://github.com/Z-Anatomy/Models-of-human-anatomy), Commit `767f14e`) | `Z-Anatomy.zip` SHA-256 `e0296885…9da736`, darin `Startup.blend` | Knochen und Muskeln in besserer Auflösung, Bänder, Kapseln, Menisken, Schleimbeutel, Retinacula, Faszien, Plantaraponeurose, Membrana interossea, Flächen für Knochenmerkmale, Ursprungs- und Ansatzflächen, lateinische Namen (TA), Gehirnteile, Rückenmark-Querschnitt, Wirbelsäule |

**Was die Prüfung der Daten ergeben hat** (wichtig für den Bau):

- **anatomo full_body ist stark vereinfacht**: Femur 315 Punkte, Tibia 169, eine Beckenhälfte 239. Für Knochenpunkte wie die Linea aspera zu grob. Deshalb kommen **Knochen und Muskeln aus Z-Anatomy**. [C]
- **Z-Anatomy speichert Grundformen**, die geglättet werden müssen: Femur 1.899 Punkte, Hüftbein 1.894, M. rectus femoris 4.136, Meniscus medialis nur 36, Lig. collaterale fibulare nur 8. → Glätten (1–2 Stufen Unterteilung), danach Sichtprüfung.
- **Z-Anatomy liegt anders im Raum** (BodyParts3D, etwa 1,02-fach vergrößert und verschoben). → Auf die Knochen von anatomo einpassen (Abschnitt 16, Schritt 3). anatomo selbst erreicht mit Feinanpassung je Knochen 2,1 mm mittlere Abweichung. **Ziel an den Beinknochen: höchstens 3 mm.**
- **Kein hyaliner Gelenkknorpel** in beiden Quellen → wird erzeugt (Abschnitt 8).
- **Haut**: Z-Anatomy hat keine. Die anatomo-Haut ist grob (rund 20.500 Punkte für den ganzen Körper) → glätten und prüfen, dass keine Muskeln durchstechen.
- **Organe**: Das Ausgangsmodell ist **männlich** (Prostata, Samenbläschen, äußeres Genitale).
- **ZNS**: Gehirnteile gibt es in beiden Quellen (u. a. Gyrus praecentralis und postcentralis, Thalamus, Hirnstamm mit Pyramiden). **Kein Rückenmark in voller Länge**: Z-Anatomy hat nur eine 5 mm dicke **Querschnitt-Scheibe** auf Höhe des Brustmarks. Darin sind weiße Substanz, Vorder- und Hinterhorn und die Bahnen eigene Objekte. Nervenwurzeln L1–S5 hat anatomo. Spinalganglien hat Z-Anatomy nur bis etwa Höhe L2.
- **Rig**: Fußwurzel, Mittelfuß und Zehen hängen alle am Sprunggelenk. **USG und Zehengelenke fehlen** → werden ergänzt (Abschnitt 11).
- **Landmarken** von anatomo: geometrisch berechnet, französisch benannt, laut Hersteller **noch nicht validiert**. Am rechten Bein: 33 Knochenpunkte, 115 Ursprungs- und Ansatzpunkte, 4 Pulspunkte.
- **Bekannte Lücke**: zwischen V. poplitea und V. tibialis posterior fehlen 3,5 cm. → Aus Z-Anatomy schließen oder in der Infokarte kennzeichnen.
- **Nicht gebraucht**: die BodyParts3D-Originale. Ihr Server ist von hier aus gesperrt.
- **Sicherheit**: `Startup.blend` enthält 3.839 eingebettete Textblöcke. Die Datei wird **nur als Daten gelesen**, nichts darin wird ausgeführt. Code aus fremden Repositories (z. B. die MIT-lizenzierte anatomo-Pipeline) wird erst gelesen und dann gezielt übernommen.

## 8. Die Ebenen im Detail

**Ausschnitt** [C]: ganzes Becken (beide Hüftbeine, Os sacrum, Os coccygis), **Th12 bis L5**, **beide Beine vollständig**. Zuerst war es nur das rechte Bein, weil das Skript ein Bein beschreibt. Seit Stufe 1b ist auf deinen Wunsch das linke dabei, als exaktes Spiegelbild (`2026-12-08-linkes-bein-design.md`). Jede weitere Ebene kommt auf beide Seiten. Th12 bis L5 sind dabei, weil der **M. psoas major** dort entspringt (laut Zusammenfassung: Wirbelkörper Th12–L4, Procc. costales L1–L5). Im Reizleitung-Modus kommen Gehirn, Rückenmark, die übrige Wirbelsäule und ein blasser Körperumriss dazu.

| Ebene | Inhalt | Quelle | Aussehen |
|---|---|---|---|
| 1 Knochen | Ossa coxae, Os sacrum, Os coccygis, Th12–L5; je Seite Femur, Patella, Tibia, Fibula, 26 Fußknochen, Sesambeine der Großzehe | Z-Anatomy, geglättet | elfenbeinfarben, matt, feine Oberflächenstruktur |
| 2 Passiver Apparat | Gelenkkapseln, Bänder von ISG, Hüfte, Knie, Sprunggelenken und Fuß, Menisken, Schleimbeutel, Membrana interossea, Retinacula, Plantaraponeurose, Gelenkknorpel, Bandscheiben Th12/L1 bis L5/S1 als Kontext | Z-Anatomy + erzeugter Knorpel | Bänder weißgrau glänzend, Knorpel bläulich-weiß, Schleimbeutel durchscheinend |
| 3 Muskeln + Sehnen | alle Muskeln von Becken und Bein, Tractus iliotibialis; Fascia lata und Fascia cruris als eigener Schalter | Form aus Z-Anatomy, Faserrichtung und Sehnenmaske aus anatomo übertragen | Muskel rot mit Faserstruktur, Sehnen silbrig-weiß |
| 4a Nerven | Plexus lumbalis und sacralis bis zu den Zehennerven | anatomo | gelb |
| 4b Arterien | A. iliaca communis bis Arcus plantaris | anatomo | rot |
| 4c Venen | tiefe und oberflächliche Venen | anatomo | blau |
| 5 Organe | Harnblase, Rektum, Darmschlingen im Becken, männliche Geschlechtsorgane | anatomo | beim Start aus, zweitrangig |
| 6 Haut | Haut von Becken und Bein | anatomo, geglättet | halbtransparent schaltbar |
| 7 ZNS (nur im Reizleitung-Modus) | Gehirn mit Gyrus praecentralis und postcentralis (Rest blass), Thalamus, Hirnstamm mit Pyramiden, Kleinhirn blass; Rückenmark, Cauda equina, Wurzeln, Spinalganglien; Wirbelsäule und Körperumriss blass | Gehirn und Querschnitt-Scheibe: Z-Anatomy; Wurzeln und Umriss: anatomo; Rückenmark, Cauda equina und fehlende Spinalganglien: erzeugt | Gehirn grau-rosa, Rückenmark weißlich, Bahnen als leuchtende Linien |

- **Gelenkknorpel** [C]: als 2–4 mm dicke Schicht auf den Gelenkflächen erzeugt: Caput femoris (ohne Fovea capitis), Facies lunata, Femurkondylen und Facies patellaris, Rückfläche der Patella, Tibiaplateau, Trochlea tali, Gelenkflächen am Fuß. Die Infokarte sagt „vereinfacht dargestellt“.
- **Rückenmark** [C]: als Röhre im Wirbelkanal erzeugt, vom Foramen magnum bis zum Conus medullaris (Höhe L1/L2, laut Abschnitt 5 der Zusammenfassung), mit Lendenanschwellung, Filum terminale und Cauda equina bis zu den anatomo-Wurzeln. Höhen der Segmente nach Lehrbuch, mit Quelle. Die Segmente Th12 bis S5 sind beschriftet. Die Lage der Bahnen in der Röhre folgt der Z-Anatomy-Scheibe. Die Infokarte sagt „vereinfacht dargestellt“.
- **Schnittkante**: Haut und Muskeln enden oben am Becken. Die Kante wird sauber geschlossen oder ausgeblendet.

## 9. Namen und Infokarten

- **Eine Namensdatei** `strukturen.json`. Je Struktur: feste ID, Ebene, Name Latein (Schreibweise wie im Skript), Name Deutsch, Synonyme und Abkürzungen (z. B. FHL, TFL), Region, Typ, Inhalte der Infokarte, Quellen, Status (geprüft / ungeprüft), Zuordnung zum 3D-Objekt.
- **Zuordnung**: Z-Anatomy-Name ↔ FMA-Nummer (anatomo) ↔ lateinischer Name ↔ deutscher Name. Jede Zuordnung wird einmal von Hand bestätigt.
- **Schwerpunkt Latein** (dein Wunsch vom 09.12.2026): Arbeit an Namen gilt zuerst den lateinischen Begriffen, also Synonymen (M. peroneus = M. fibularis, Tendo Achillis = Tendo calcaneus), Gruppennamen (M. quadriceps femoris, M. triceps surae, Pes anserinus) und Abkürzungen. Deutsche Namen werden nicht weiter recherchiert; vorhandene mit Quelle bleiben als zweite Zeile.
- **Deutsche Namen nur mit Quelle** (z. B. DocCheck Flexikon, Kenhub). Ohne Quelle zeigt die App nur den lateinischen Namen. [C]
- **Volle Infokarte** für alles, was in der Zusammenfassung steht. Alle anderen Strukturen zeigen nur Latein + Deutsch und „nicht im Skript“. [C]
- **Inhalt der Infokarten**:
  - **Muskel**: Ursprung, Ansatz, Innervation (Nerv + Segmente), Funktion, Bewegungen mit Rang, Stolpersteine, Quelle.
  - **Knochen**: Teile und Knochenpunkte (antippbar), Gelenkpartner.
  - **Knochenpunkt**: was hier ansetzt oder entspringt, tastbar ja/nein.
  - **Band, Meniskus, Schleimbeutel**: Verlauf (von → nach), Funktion, Quelle.
  - **Nerv**: Segmente, Verlauf, Durchtrittsstellen, versorgte Muskeln (antippbar), Hautgebiet in Worten.
  - **Gefäß**: Verlauf, Äste, Pulstastpunkt.
  - **Durchtrittsstelle** (z. B. Tarsaltunnel): Lage und Inhalt (antippbar).
  - **Bahn** (z. B. Pyramidenbahn): Weg, Kreuzung, Qualität.
  - **Reflex**: Auslösung, Antwort, Nerv, Segmente, Art.
- **Aufbau einer Karte** (ADHS): die 3 wichtigsten Zeilen fett oben (bei Muskeln U, A, I), der Rest aufklappbar. Immer nur **eine Karte** offen.
- **„Fehler melden“** an jeder Karte: kopiert eine Zeile (Struktur-ID + was falsch ist) zum Einfügen in den Chat.
- **Isolieren** an jeder Karte: zeigt nur die Knochen der Auswahl, alles andere ist ausgeblendet; später auch für Muskeln, Bänder und Ähnliches. Einzelheiten in `2026-12-08-isolieren-design.md`.
- **Ausblenden** (dein Wunsch vom 11.12.2026) an jeder Muskelkarte, nach Stufe 5a auch bei Bändern: Der Muskel verschwindet ganz, die Muskulatur darunter liegt frei und lässt sich antippen. So lässt sich Schicht für Schicht abtragen; „Rückgängig“ und „Alle einblenden“ holen Muskeln zurück. Gebaut nach der Bandebene, Einzelheiten in `2026-12-11-ausblenden-design.md`.
- **Durchtrittsstellen und Pulspunkte** haben kein eigenes 3D-Objekt. Sie erscheinen als **Markierungsnadeln** mit Namen, sobald die Ebene Leitungsbahnen an ist: die 10 Durchtrittsstellen aus Abschnitt 5 der Zusammenfassung und die 4 Pulspunkte. Antippen öffnet die Karte und hebt den Inhalt hervor (z. B. alles, was durch den Tarsaltunnel zieht). Die Lage jeder Nadel wird aus den umgebenden Strukturen bestimmt und auf einem Prüfbild kontrolliert. [C]

## 10. Muskel-Suche

- **Suchfeld** oben, immer erreichbar.
- **Findet**: Latein mit oder ohne „M.“ / „Musculus“, Deutsch, Abkürzungen (FHL, EDL, TFL …), Wortanfänge, **Tippfehler** (bis 2 Buchstaben daneben).
- **Vorschläge**: höchstens 6, mit Ebenen-Symbol.
- **Nach der Auswahl**:
  1. Die Kamera fliegt zum Muskel.
  2. Der Muskel wird hervorgehoben, alles andere wird blass (**Fokus-Modus**). Knochen bleiben zur Orientierung sichtbar.
  3. **Ursprungs- und Ansatzflächen** leuchten am Knochen, beschriftet mit „U“ und „A“, in zwei gut unterscheidbaren Farben.
  4. Die **Infokarte** öffnet sich.
  5. Knöpfe: **„Bewegung zeigen“** (startet eine Bewegung, bei der dieser Muskel arbeitet; arbeitet er bei mehreren, erscheint eine kurze Liste, sortiert nach Rang [C]) und **„Nerv zeigen“** (blendet den versorgenden Nerv ein).
- Die Suche findet auch Knochen, Knochenpunkte, Bänder, Nerven und Gefäße. Muskeln stehen in der Liste oben. [C]
- **Ursprungs- und Ansatzflächen**: aus Z-Anatomy (eigene Objekte je Muskel). Fehlt eine Fläche, wird sie aus der Muskelform an der Knochenkontaktstelle erzeugt und als „ungeprüft“ markiert, bis sie geprüft ist.

## 11. Bewegungs-Modus

- **Bewegungsliste**: genau die **11 Bewegungspaare aus Abschnitt 4** der Zusammenfassung (Hüfte 3, Knie 2, OSG 1, USG/Fuß 1, Zehen 4). Dieser Abschnitt der Zusammenfassung ist die Quelle für Anfangsstellung, Normwert und Hauptmuskeln. Die App liest das aus einer Datei `bewegungen.json`, die daraus erzeugt und dagegen geprüft wird.
- **Ablauf**: Bewegung wählen → Modell steht in der **Anfangsstellung** → Schieberegler oder Abspielen → bis zum **Normwert** des Skripts. Die Gradzahl läuft live mit, die NNM-Schreibweise (z. B. 10/0/130) steht daneben.
- **Achse**: als Linie mit Namen eingeblendet.
- **Muskeln nach Rang**: 1. Rang kräftig gefärbt, 2. Rang heller, weitere blass. Gegenspieler auf Wunsch in einer zweiten Farbe.
- **Muskelform**: Muskelbäuche verdicken sich bei Verkürzung (Kontraktionsform aus anatomo), Sehnen bleiben gleich. Auf Wunsch **Zuglinien** von Ursprung zu Ansatz.
- **Messposition** [C]: Das Modell steht in anatomischer Nullstellung. Ein Schalter „in Messposition legen“ kippt es in Rücken- oder Bauchlage, wie in Abschnitt 4 der Zusammenfassung angegeben.
- **Skript gegen Literatur** [C]: Gezeigt wird der Skriptwert. Gibt es einen Konflikt (Großzehe, Zehen II–V), erscheint ein ⚠️ mit dem Literaturwert.
- **USG und Fuß** [C]: Als Endstellung gilt der **NNM-Wert** aus Abschnitt 4 der Zusammenfassung. Die Werte des Anatomie-Skripts (USG allein, ganzer Fuß) stehen in der Infokarte. Grund: Das Rig bekommt ein USG-Gelenk, aber kein eigenes Gelenk für die Chopart-Linie, also lässt sich „ganzer Fuß“ nicht sauber zeigen.
- **Rig ergänzen**:
  - **USG**: Calcaneus und der Fuß davor drehen gegen den Talus um eine **schräge Achse** (Henke-Achse, von hinten-unten-lateral nach vorne-oben-medial). Richtwerte für die Achse aus der Literatur.
  - **Zehengelenke**: Grundgelenk I, Endgelenk I, Grundgelenke II–V, Mittelgelenke II–V. Endgelenke II–V bewegen sich gekoppelt mit.
  - **Weichteile am Fuß** neu an diese Gelenke binden.
  - Die Bewegungen im Rig von anatomo (z. B. Hüftflexion 110°) werden **nicht** übernommen. Es gelten die Werte aus Abschnitt 4 der Zusammenfassung.
- **Qualitätsschwelle**: In Anfangs- und Endstellung schneidet **kein Muskel sichtbar durch Knochen**. Wird das an einer Stelle nicht erreicht, wird dieser Muskel in dieser Bewegung halb durchsichtig gezeigt und markiert, statt falsch auszusehen.

## 12. Abfrage-Modus Knochenpunkte

- **Fragenpool** [C]: alle Knochenpunkte aus **Abschnitt 2 der Zusammenfassung** und der **Femur-Tabelle in Abschnitt 3**, dazu alle Knochenpunkte, die in den Muskeltabellen von Abschnitt 3 als Ursprung oder Ansatz vorkommen (auch bei den kurzen Fußmuskeln). Liste: siehe Anhang A. Keine Zusatzpunkte, die nicht im Skript stehen.
- **Form der Punkte**: Punkt (z. B. SIAS), Linie (z. B. Linea aspera) oder Fläche (z. B. Facies medialis tibiae). Linien und Flächen leuchten als Fläche auf.
- **Lage der Punkte**: aus Z-Anatomy (Flächen und Ankerpunkte für Knochenmerkmale) und den anatomo-Landmarken. **Jeder Punkt wird vor der Freigabe auf einem Prüfbild kontrolliert.** Nur geprüfte Punkte kommen in den Pool. Bei Zweifel bleibt ein Punkt draußen.
- **Tastbar**: Jeder Punkt bekommt „tastbar ja/nein“ **mit Quelle** (z. B. Palpations-Lernziele der Charité, Lehrbücher zur Palpation). Ohne Quelle steht er nicht im Filter „nur tastbare“.
- **Fragetypen**:
  1. **„Was ist das?“**: Ein Punkt leuchtet. Antwort in Stufe 1 aus 4 Vorschlägen, in Stufe 2 eintippen (tippfehlertolerant). Die 3 falschen Vorschläge stammen aus derselben Region, damit Raten nicht hilft. [C]
  2. **„Wo ist …?“**: Der Name steht da, du tippst aufs Modell. Richtig ist ein Treffer auf der Fläche oder höchstens 1,5 cm daneben. [C]
  3. **„Was setzt hier an?“** (Stufe 3): Ein Punkt leuchtet, du wählst die Muskeln oder Bänder aus.
- **Stufe** wählst du zu Beginn einer Runde. Start ist Stufe 1. [C]
- **Antworten**: Latein und Deutsch zählen beide als richtig. Die Auflösung zeigt immer den lateinischen Namen zuerst. [C]
- **Filter**: Region (Becken, Femur, Knie, Unterschenkel, Fuß), nur tastbare Punkte, nur meine Fehler.
- **Mit Haut**: Die Abfrage geht auch mit eingeschalteter Haut. Dann findest du den Punkt unter der Haut, wie beim Tasten.
- **Runde**: 10 Fragen. Nach jeder Antwort sofort grün oder rot, die Lösung leuchtet am Modell, dazu **ein Satz** Merkhilfe aus der Zusammenfassung (z. B. was hier ansetzt), nichts frei Erfundenes. [C] Am Ende: Ergebnis und „Fehler nochmal üben“.
- **Fortschritt**: wird gespeichert, im Browser oder im Datenspeicher des Artefakts, je nachdem, was dort zuverlässig geht. Geht er verloren, funktioniert die App trotzdem. [C]

## 13. Schnitt-Modus

- **Schnittebene** quer oder längs, per Schieberegler verschiebbar.
- **Schnittflächen gefüllt** in der Farbe ihrer Ebene, damit man Logen und Lagen erkennt.
- **Vorgegebene Schnitte** zum Antippen [C]: Oberschenkel Mitte, Unterschenkel Mitte, Höhe Kniegelenkspalt, Höhe Malleolen.

## 14. Reizleitung-Modus

Zeigt, **wie ein Signal läuft**. Die Inhalte stehen in Abschnitt 5 der Zusammenfassung, Teil „Reizleitung und Reflexe“. Daraus wird die Datei `reizleitung.json` erzeugt und dagegen geprüft.

- **Drei Wege zur Auswahl**:
  1. **Willkürbewegung** (Motorik): Du wählst eine Bewegung aus Abschnitt 4 der Zusammenfassung. Der Impuls startet in der Beinregion des **linken Gyrus praecentralis**, läuft durch die Capsula interna und den Hirnstamm zur Pyramide, **kreuzt** in der Pyramidenkreuzung und zieht im Tractus corticospinalis lateralis abwärts. Im **Vorderhorn** der passenden Segmente wird umgeschaltet. Dann geht es über Vorderwurzel, Spinalnerv, Plexus und Nerv zu den Muskeln mit Rang 1. Sie leuchten, und das Bein bewegt sich wie im Bewegungs-Modus.
  2. **Reizaufnahme** (Sensibilität): Du wählst einen Reizort am Bein und eine Qualität, **Berührung/Vibration** oder **Schmerz/Temperatur**. Der Impuls läuft über Hautnerv, Spinalganglion und Hinterwurzel ins Rückenmark. Dann geht es im **Hinterstrang** weiter (Kreuzung in der Medulla oblongata) oder im **Tractus spinothalamicus** (Kreuzung auf Segmenthöhe), weiter zum Thalamus und zum **Gyrus postcentralis**.
  3. **Reflexe**: PSR, ADR, ASR, Babinski-Zeichen und Fluchtreflex. Der Reflexhammer tippt, der Impuls läuft über den Reflexbogen (Eigenreflex: eine Synapse; Fremdreflex: Interneurone), und das Bein antwortet: Kniestreckung, Adduktion, Plantarflexion, Zehenbeugung oder Wegziehen.
- **Schalter bei den Reflexen** [C]:
  - **Jendrassik-Handgriff**: Der Reflex wird stärker.
  - **„Pyramidenbahn geschädigt“**: Eigenreflexe stärker, Babinski positiv.
  - **„Nerv geschädigt“**: Der Reflex wird schwach oder fällt aus.
- **Darstellung** [C]: durchgehend 3D vom Gehirn bis zum Fuß, die Kamera folgt dem Impuls. Bahnen im Rückenmark sind leuchtende Linien. An jeder **Umschaltstelle** (Kortex, Kreuzung, Vorder- oder Hinterhorn, Synapse) hält der Impuls an. Eine **Querschnitt-Lupe** zeigt dann, wo im Rückenmark-Querschnitt er gerade ist.
- **Tempo** [C]: Zeitlupe mit **Weiter-Knopf**, Schritt für Schritt. Zu jedem Schritt erscheint **ein Satz**.
- **Reizorte** [C]: nur vorgegebene Punkte im Hautgebiet eines Hautnervs aus Abschnitt 5 der Zusammenfassung (z. B. Außenseite des Oberschenkels: N. cutaneus femoris lateralis). Der Impuls tritt über die Hinterwurzeln der **Segmente dieses Nervs** ein, so wie sie in der Zusammenfassung stehen. Hautareale je Segment zeigt die App nicht (Abschnitt 3).
- **Gegenseite** [C]: Beim gekreuzten Streckreflex zeigt ein **Pfeil** „Gegenseite streckt“. Seit Stufe 1b ist das linke Bein im Modell. Ob es sich dabei sichtbar streckt, klären wir vor dem Bau dieses Modus.
- **Prüfung**: Prüfbilder für jeden Weg. Kreuzt die Bahn auf der richtigen Höhe und Seite? Leuchten die richtigen Segmente?

## 15. Oberfläche

```
┌───────────────────────────────────┐
│ 🔍 Muskel oder Struktur suchen …   │
├───────────────────────────────────┤
│                         Ebenen ▾  │
│                         ☑ Knochen │
│          3D-Modell      ☐ Bänder  │
│     (drehen, zoomen,    ☑ Muskeln │
│      antippen)          ☐ Nerven  │
│                         …         │
├───────────────────────────────────┤
│ M. gluteus medius                 │
│ mittlerer Gesäßmuskel             │
│ U: … · A: Trochanter major · I: … │
│ ▸ mehr                            │
├───────────────────────────────────┤
│ Erkunden │Bewegung│Abfrage│ ⚡ │ ✂ │
└───────────────────────────────────┘
```

- **5 Modi** unten als große Knöpfe: Erkunden, Bewegung, Abfrage, Reizleitung (⚡), Schnitt (✂). Die Suche ist immer oben.
- **Ebenen-Leiste** einklappbar, mit Regler für Durchsichtigkeit.
- **Ruhig** [C]: keine Animation ohne deinen Tipp, keine Pop-ups, große Tippflächen, höchstens eine Karte gleichzeitig.
- **Seite „Quellen & Lizenzen“** mit allen Namensnennungen.

## 16. Datenaufbereitung

1. **Herunterladen und prüfen**: anatomo-Release v1.9.0 und Z-Anatomy-Commit `767f14e`, jeweils mit SHA-256.
2. **Z-Anatomy lesen**: Objekte von Becken, Th12–L5 und beiden Beinen (Knochen, Muskeln, passiver Apparat, Merkmalsflächen, Ursprungs- und Ansatzflächen) als reine Daten auslesen, samt Lage im Raum. Seiten (`.r`/`.l`) beachten. Für den Reizleitung-Modus zusätzlich: Gehirnteile, die Rückenmark-Scheibe und die Wirbel C1–Th11.
3. **Einpassen** [C]: Z-Anatomy **als Ganzes** mit einer Transformation (verschieben, drehen, gleichmäßig skalieren) auf die anatomo-Knochen einpassen. So passen Knochen und Muskeln von Z-Anatomy weiter genau zueinander. Danach die Abweichung je Beinknochen messen. Liegt sie über 3 mm, werden Nerven, Gefäße und Haut von anatomo **örtlich an Z-Anatomy angepasst**, nicht umgekehrt.
4. **Glätten** der Grundformen, je nach Größe 1 oder 2 Stufen.
5. **Ausschneiden** aus anatomo: Nerven, Gefäße, Haut und Organe für Becken und beide Beine. Dazu die Nervenwurzeln L1–S5 und die ganze Haut als Körperumriss.
6. **Übertragen**: Faserrichtung, Sehnenmaske, Kontraktionsform und Gewichte für das Rig von den anatomo-Muskeln auf die Z-Anatomy-Muskeln, über die nächstgelegenen Punkte.
7. **Knorpel erzeugen** (Abschnitt 8).
8. **Rig erweitern** um USG und Zehengelenke (Abschnitt 11).
9. **ZNS erzeugen** (Abschnitt 8): Rückenmark als Röhre im Wirbelkanal, Cauda equina als Linien zu den Wurzeln, fehlende Spinalganglien als kleine Körper, Bahnen als Linien. Wirbelsäule und Körperumriss stark vereinfacht.
10. **Namen und Inhalte**: `strukturen.json`, `bewegungen.json`, `knochenpunkte.json` und `reizleitung.json` aus der Zusammenfassung erzeugen und gegen sie prüfen.
11. **Verkleinern und aufteilen**: eine Datei je Ebene, jede unter 32 MiB, zusammen möglichst unter 25 MB. Ebenen werden erst geladen, wenn man sie einschaltet; die ZNS-Ebene erst im Reizleitung-Modus. Komprimierung nur, wenn der Entpacker im Artefakt läuft (zuerst testen), sonst nur verkleinerte Zahlenformate.
12. **Prüfbilder** erzeugen (Abschnitt 17).

## 17. Prüfen, bevor es fertig ist

- **Automatisch**: Jede Struktur in `strukturen.json` hat ein 3D-Objekt, jedes 3D-Objekt hat einen Namen, jede Infokarte hat eine Quelle, jede Bewegung hat Anfangsstellung, Normwert und Muskeln.
- **Prüfbilder**: je Knochenpunkt, je Muskel (mit U- und A-Fläche), je Bewegung (Anfangs- und Endstellung). **Claude prüft** jedes Bild gegen die Beschreibung in der Zusammenfassung und der Literatur und korrigiert Fehler vor der Freigabe. Du bekommst eine Übersichtsseite zum Durchblättern, musst aber nicht. [C]
- **Durchdringungstest**: Muskeln gegen Knochen in Anfangs- und Endstellung jeder Bewegung.
- **Reizleitung**: Jede Bahn kreuzt auf der richtigen Höhe und Seite, und die richtigen Segmente leuchten (Prüfbilder).
- **Technik**: im echten Artefakt ansehen (Bildschirmfoto), Ladezeit, Bilder pro Sekunde in Handy-Simulation, keine Fehler in der Konsole.
- **Dein Test**: eine Abfrage-Runde und 3 Muskelsuchen auf deinem Handy. Deine Rückmeldung fließt in die nächste Version.

## 18. Reihenfolge und Lieferung [C]

Gebaut wird in **Stufen**. Nach jeder Stufe gibt es eine **benutzbare Version**:

1. Knochen + Antippen + Infokarten + Suche (findet in dieser Stufe Knochen und Knochenpunkte, Muskeln ab Stufe 3)
2. Abfrage-Modus Knochenpunkte
3. Muskeln und Sehnen + Ursprungs- und Ansatzflächen
4. Bewegungs-Modus
5. Bänder, Menisken, Knorpel, Schleimbeutel
6. Leitungsbahnen + Durchtrittsstellen
7. Reizleitung-Modus (Motorik, Sensibilität, Reflexe)
8. Schnitt-Modus, Haut, Organe

Du musst nicht nach jeder Stufe antworten. Du bekommst den Link und schaust rein, wann du willst.

## 19. Speicherort und Hosting

- **App**: privates claude.ai-Artefakt. Nur du siehst es. Ob du den Link teilst, entscheidest du.
- **Code und Datenaufbereitung**: privates GitHub-Repository `anatomie-3d` in deinem Konto (Abschnitt 21).
- **Dieser Bauplan**: Tab „Bauplan 3D-App“ in diesem Dokument.

## 20. Dem Builder überlassen

- Bibliotheken und Versionen (z. B. three.js), Format der 3D-Dateien und Komprimierung (nach Test im Artefakt).
- Genaue Farben, Materialien, Lichter und Kamerasteuerung.
- Wie viele Punkte jede Struktur nach dem Verkleinern behält.
- Genaue Richtwerte der USG-Achse (aus Literatur).
- Aussehen des Impulses (Farbe, Tempo) und Form der Querschnitt-Lupe.
- Speicherung des Fortschritts (Browser oder Datenspeicher des Artefakts, nach Prüfung der Möglichkeiten).

## 21. Deine Entscheidung: GitHub-Repository

- **Privates GitHub-Repository für Code und Datenaufbereitung: ja** (deine Antwort vom 07.12.2026). Name `anatomie-3d`, in deinem GitHub-Konto, nur du siehst es. Claude legt es beim Baustart an. So lässt sich das Modell jederzeit neu bauen und für weitere Körperregionen wiederverwenden.

## 22. Claudes Entscheidungen zum Gegenlesen

Alles mit [C] im Text, hier auf einen Blick. Passt etwas nicht, sag es einfach.

1. **Ausschnitt**: ganzes Becken, Th12 bis L5 und das rechte Bein; das linke kam auf deinen Wunsch dazu (Weg B, Abschnitt 8)
2. **Datenbasis**: Knochen und Muskeln aus Z-Anatomy; Nerven, Gefäße, Haut, Organe und Rig aus anatomo (Abschnitte 6 und 7)
3. **Einpassen**: Z-Anatomy als Ganzes, anatomo passt sich bei Bedarf an (Abschnitt 16)
4. **Handy zuerst**, mit Zielwerten für Ladezeit und Bildrate (Abschnitt 5)
5. **Skriptwert zuerst**, Literatur als ⚠️-Hinweis (Abschnitte 5 und 11)
6. **Neue Inhalte erst ins Dokument**, deutsche Namen nur mit Quelle (Abschnitte 5 und 9)
7. **Volle Infokarte** nur für Inhalte der Zusammenfassung (Abschnitt 9)
8. **Durchtrittsstellen und Pulspunkte** als Nadeln (Abschnitt 9)
9. **Suche** findet alle Strukturen, Muskeln zuerst; „Bewegung zeigen“ mit Liste nach Rang (Abschnitt 10)
10. **Messposition** als Schalter; USG mit NNM-Wert (Abschnitt 11)
11. **Abfrage**: Pool nur aus der Zusammenfassung, 1,5 cm Toleranz, Latein und Deutsch zählen, Stufen, falsche Vorschläge aus derselben Region, Merkhilfe aus der Zusammenfassung, Fortschritt wird gespeichert (Abschnitt 12)
12. **Knorpel** erzeugt und als „vereinfacht“ gekennzeichnet (Abschnitt 8)
13. **Vorgegebene Schnitte** (Abschnitt 13)
14. **Ruhige Oberfläche** (Abschnitt 15)
15. **Prüfbilder prüft Claude**, die Übersicht für dich ist freiwillig (Abschnitt 17)
16. **Lieferung in 8 Stufen** (Abschnitt 18)
17. **Reizleitung in 3D** vom Gehirn bis zum Fuß, Rückenmark vereinfacht erzeugt, Querschnitt-Lupe (Abschnitte 8 und 14)
18. **Reflex-Schalter**: Jendrassik, Pyramidenbahn, Nerv (Abschnitt 14)
19. **Reizorte** nur mit Hautnerv aus der Zusammenfassung, Eintritt über dessen Segmente (Abschnitt 14)
20. **Gegenseite als Pfeil** beim gekreuzten Streckreflex (Abschnitt 14)
21. **Schritt für Schritt** mit Weiter-Knopf (Abschnitt 14)

## Anhang A: Knochenpunkte für die Abfrage

Vorschau aus Abschnitt 2 und 3 der Zusammenfassung. Beim Bau wird die Liste aus der Zusammenfassung erzeugt. Dabei kommen alle weiteren Ursprungs- und Ansatzpunkte aus den Muskeltabellen von Abschnitt 3 dazu.

- **Wirbelsäule**: Wirbelkörper Th12–L4 (Seitenflächen), Procc. costales L1–L5 (Ursprung M. psoas major)
- **Os ilium**: Crista iliaca, SIAS, SIAI, SIPS, SIPI, Linea glutea anterior/posterior/inferior, Fossa iliaca, Facies auricularis, Tuberositas iliaca, Linea arcuata
- **Os ischii**: Tuber ischiadicum, Spina ischiadica, Incisura ischiadica major + minor, Corpus + Ramus ossis ischii
- **Os pubis**: Tuberculum pubicum, Pecten ossis pubis, Ramus superior + inferior, Facies symphysialis
- **Hüftbein gemeinsam**: Acetabulum mit Facies lunata, Fossa acetabuli, Incisura acetabuli, Limbus acetabuli; Foramen obturatum
- **Femur**: Caput femoris, Fovea capitis, Collum femoris, Trochanter major (Spitze, laterale Fläche), Fossa trochanterica, Trochanter minor, Linea intertrochanterica, Crista intertrochanterica, Linea pectinea, Tuberositas glutea, Linea aspera (Labium mediale + laterale), Vorderseite des Schafts, Condylus medialis + lateralis, Epicondylus medialis + lateralis, Facies patellaris, Fossa intercondylaris
- **Patella**: Facies articularis patellae
- **Tibia**: Condylus medialis + lateralis, Area intercondylaris anterior + posterior, Eminentia intercondylaris, Tuberositas tibiae, Facies medialis, Margo anterior, Malleolus medialis, Facies articularis inferior
- **Fibula**: Caput fibulae, Collum fibulae, Corpus, Malleolus lateralis
- **Fuß**: Trochlea tali, Tuber calcanei, Sustentaculum tali, Os naviculare (Tuberositas), Ossa cuneiformia, Os cuboideum, Ossa metatarsalia I–V (Basis, Corpus, Caput; Tuberositas ossis metatarsi V), Phalangen, Sesambeine der Großzehe
