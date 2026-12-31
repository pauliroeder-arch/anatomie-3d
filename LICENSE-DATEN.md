# Lizenz der 3D-Daten

Die 3D-Daten dieser App stehen unter **[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.de)**. Das betrifft:

- das Knochenmodell `app/models/knochen.glb`,
- das Muskelmodell `app/models/muskeln.glb`,
- das Bandmodell `app/models/baender.glb`,
- das Knorpelmodell `app/models/knorpel.glb` (aus den Knochen abgeleitet),
- das Nervenmodell `app/models/nerven.glb`,
- das Organmodell `app/models/organe.glb`,
- das Gefäßmodell `app/models/gefaesse.glb`,
- die Ursprungs- und Ansatzflächen `app/models/ansaetze.glb`,
- das Faszienmodell `app/models/faszien.glb`,
- das Lymphknotenmodell `app/models/lymphknoten.glb`,
- Arm und Rumpf (Knochen, Muskeln und Bänder in den Modellen oben, soweit enthalten),
- die Lage der Anker in `app/data/strukturen.json` (Feld `anker`).

## Herkunft

- **Z-Anatomy**: [Models of human anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy), Lizenz [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.de). Verwendet wird der Stand von Commit `767f14e0a4dfc55aa7c3455685b62339a4faec99` (siehe `scripts/daten_holen.sh`).
- **BodyParts3D**: Z-Anatomy baut darauf auf. BodyParts3D, © The Database Center for Life Science, Lizenz [CC BY-SA 2.1 JP](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.de).

## Änderungen gegenüber Z-Anatomy

- **Auswahl:** nur Becken (beide Hüftbeine, Kreuzbein, Steißbein), Th12 bis L5 und beide Beine mit Fuß.
- **Bereinigung und Glättung:** lose Punkte und überzählige Flächen entfernt, die Oberfläche geglättet.
- **Quantisierung:** Zahlenformate mit gltfpack verkleinert und mit meshopt gepackt (die Lage der Punkte bleibt dabei unverändert).
- **Vereinfachung:** gltfpack lässt beim Packen etwa 6 % der Dreiecke weg (Verhältnis 0,94).
- **Muskeln:** 52 Muskeln je Bein, dazu Achillessehne und Tractus iliotibialis. Mehrere Z-Anatomy-Teile eines Muskels sind zu einem Netz zusammengefügt, lose Punkte und überzählige Flächen entfernt, nicht geglättet. Je Punkt ist der Sehnenanteil als Punktfarbe gespeichert (Anteil der angrenzenden Flächen mit dem Z-Anatomy-Material „Tendon“). Beim M. rectus femoris ist die Sehne über die Patella gelegt (Z-Anatomy führt sie hindurch und dahinter): Punkte dort nur nach vorn verschoben, als dünne Platte 1 mm vor der Patella, mit Übergang bis 3 cm daneben und überbrückten Mulden (`pipeline/geometrie.py`: `ueber_legen`); die Normalen der verschobenen Punkte sind nach Fläche statt nach Winkel gewichtet. gltfpack lässt beim Packen etwa 60 % der Dreiecke weg (Verhältnis 0,4). Die Lage ist auf Prüfbildern kontrolliert (`docs/pruefung/stufe-3a.md`).
- **Bänder:** 42 Bänder, Menisken, Labrum, Fettkörper und Schleimbeutel je Bein. In Z-Anatomy stehen sie als grobe Grundformen; ihre Form ist wie in Blender aus dem Modifier-Stapel nachgebaut (`pipeline/modifier.py`), danach bereinigt, Löcher geschlossen und nach außen ausgerichtet. Das Lig. patellae ist der Teil des M. rectus femoris unterhalb der Patella (Z-Anatomy hat dafür kein eigenes Objekt), 0,5 mm eingerückt. gltfpack lässt beim Packen etwa die Hälfte der Dreiecke weg (Verhältnis 0,5).
- **Gelenkknorpel:** nicht aus Z-Anatomy, das für das Bein keinen Gelenkknorpel hat. Je Gelenk ist eine Schicht auf den Knochen erzeugt (`pipeline/build_knorpel.py`): Wo die Partner über einen engen Gelenkspalt nah beieinander liegen und wo sie sich in einer durchgespielten Bewegung berühren, liegt Knorpel; seine Dicke füllt höchstens 45 % des Spalts (höchstens 2 mm, an der Patella 3 mm). Die Darstellung ist vereinfacht.
- **Arm, Rumpf, Nerven, Organe:** ebenfalls aus Z-Anatomy ausgewählt und wie oben bereinigt, mit gltfpack gepackt (Nerven und Organe mit eigenem Vereinfachungsverhältnis, siehe `package.json`). Nerven sind teils aus Z-Anatomy-Linien als Röhren konstruiert (`pipeline/`), Organe vereinfacht dargestellt. Die Lizenz ist dieselbe: CC BY-SA 4.0.
- **Ursprungs- und Ansatzflächen:** aus Z-Anatomy, rechte Seite; den Muskeln neu zugeordnet (`content/ansatzflaechen.toml`), feiner unterteilt, auf die geglätteten Knochen gelegt, 0,4 mm abgehoben und vereinfacht (Verhältnis 0,4). Die App spiegelt sie nach links.
- **Gefäße:** Auswahl großer Arterien und Venen aus Z-Anatomy, aus den Kurven als Röhren gebaut. Wo ein Gefäß durch einen Knochen lief, ist es weich an dessen Oberfläche geschoben; ausgenommen sind Gefäße, die wirklich durch Knochenöffnungen ziehen (`pipeline/build_gefaesse.py`). Mit gltfpack gepackt. Die Lizenz ist dieselbe: CC BY-SA 4.0.
- **Faszien:** Auswahl von Hüllen und Septen aus Z-Anatomy, rechte Seite, bereinigt, nicht geglättet und nicht vereinfacht (`pipeline/build_faszien.py`). Mit gltfpack gepackt. Die App spiegelt sie nach links. Die Lizenz ist dieselbe: CC BY-SA 4.0.
- **Lymphknoten:** Auswahl von 22 Gruppen aus Z-Anatomy, paarige nur rechts. Jeder Knoten ist um seine Mitte von 2,6 auf 6 mm vergrößert, die Lage unverändert (`pipeline/build_lymphknoten.py`). Mit gltfpack gepackt. Die App spiegelt paarige Gruppen nach links. Die Lizenz ist dieselbe: CC BY-SA 4.0.
- **Anker:** Die Lage der Knochenpunkte stammt von den Enden der Z-Anatomy-Beschriftungslinien oder aus Regeln am Knochen. Die Anker der linken Seite sind die gespiegelten rechten. Alle Anker sind auf die geglättete Oberfläche eingerastet und auf Prüfbildern kontrolliert (`docs/pruefung/stufe-1.md`).

## Nicht unter dieser Lizenz

- **Code:** MIT, siehe `LICENSE`.
- **Lerntexte** (`content/zusammenfassung.md` und die Texte in `app/data/strukturen.json`): eigene Zusammenfassung, hier ohne Lizenz.
- **three.js** (MIT-Lizenz) wird zur Laufzeit von jsDelivr geladen. Die Schrift Literata kommt über Google Fonts (SIL Open Font License). Im Info-Dialog der App stehen diese Lizenzen ebenfalls, dazu der Versionsstand (Commit-Kurz-ID beim Bau der Einzeldatei).
