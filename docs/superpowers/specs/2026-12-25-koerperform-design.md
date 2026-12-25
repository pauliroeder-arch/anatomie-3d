# Schalter Männlich | Weiblich für das ganze Modell

Ersetzt die Ansicht „Weibliches Becken“ (`2026-12-25-weibliches-becken-design.md`, dort „Kein ganzer Frauenkörper“).

## Wunsch (25.12.)
- Schalter für das ganze Modell statt nur für das Becken.
- Knochen und Organe vom vorhandenen Modell übernehmen, nur Fehlendes ergänzen; alles soll aussehen wie das vorhandene Modell.
- Muskeln schmaler, Brustbereich weiblich, „die weiblichen Charaktermerkmale“.
- Belegte anatomische Unterschiede recherchieren und ins Modell übernehmen.

## Wege
1. **Eigenes Frauenmodell** aus freien Vorlagen: für Rumpf- und Armmuskeln gibt es keine; anderer Stil, doppelte Dateigröße. Verworfen (Nutzervorgabe).
2. **Vorhandenes Modell verformen** (gewählt): ein gemeinsames Verschiebungsfeld für alle Ebenen. Knochen, Muskeln, Bänder, Nerven und Gefäße bleiben zusammen, Farben, Karten und Übungen gelten weiter, dazu kommt nur eine Datei unter 1 MB.
3. Nur Becken tauschen: Muskeln und Bänder sitzen dann nicht mehr am Knochen. Verworfen.

## Maße
Beide Körper sind **gleich groß** gezeichnet, damit man vergleichen kann. Gemessene Werte werden dafür mit dem Verhältnis der Körperhöhen (162,6 : 175,5 cm = 0,926) umgerechnet.

| Merkmal | Quelle (Frau : Mann) | im Modell |
|---|---|---|
| Becken, Form | Visible Human Female im Human Reference Atlas, CC BY 4.0 | vorhandene Beckenknochen auf diese Form gelegt; Abstand danach im Mittel 0,3–0,8 mm |
| Becken, Größe | Abstand der Hüftpfannen 169,9 : 169,3 mm, kein Unterschied ([Joint Preservation Institute, Tabelle](https://www.jointpreservationinstitute.com/pdf/multilevel-measurement-of-acetabular-version-using-3-d-ct-generated-models.pdf)) | Hüftabstand 181 statt 167 mm (bei gleicher Körperhöhe) |
| Schulterbreite | 36,6 : 40,9 cm (ANSUR-II-Vorstudie, [ADA498172](https://apps.dtic.mil/sti/tr/pdf/ADA498172.pdf)); Frauen 36,7 cm auch in NHANES III | 3,4 % schmaler |
| Brustkorb | Volumen etwa 10 % kleiner bei gleicher Körperhöhe (Bellemare u. a. 2003 und 2005, Zusammenfassungen) | Breite und Tiefe je 5 % kleiner |
| Muskelmasse | Oberkörper −40 %, Unterkörper −33 % (Janssen u. a. 2000, MRT, 468 Personen, [PubMed](https://pubmed.ncbi.nlm.nih.gov/10904038/)) | umgerechnet Ziel 75 % und 84 %; gemessen Arme 76 %, Rumpf und Hals 79 %, Beine 84 % |
| Brustdrüse | Human Reference Atlas v1.10, CC BY 4.0 | Form der Vorlage, an die Brustwand angelegt; reicht wie bei DocCheck („Mamma“) von etwa der 3. bis zur 7. Rippe |

Die Zahlen stammen aus Suchergebnissen und Zusammenfassungen, die Volltexte waren von hier nicht zu öffnen. **Vor Kartentexten in der App an der Quelle nachlesen** oder nur DocCheck/Wikipedia zitieren.

**Nicht ins Modell** (kein belastbares Maß oder zu klein): Schädelform, Kehlkopfwinkel (Lehrbuch 90° : 120°, Messungen weichen stark ab), Armwinkel, Hüftkopf (−4 %), steilere Rippen. **Q-Winkel:** bei gleicher Körperhöhe kaum verschieden ([Studie](https://pubmed.ncbi.nlm.nih.gov/16260666/)), also keine Behauptung dazu.

## Aufbau
- `pipeline/build_koerperform.py`: Becken einpassen, Stützpunkte auf allen Knochen, daraus das Feld (Raster, rechte Hälfte, links gespiegelt), dazu ein Anteil, der Weichteile zum nächsten Knochen rückt. Ergebnis `app/models/koerperform.glb`.
- `build_weiblich.py`: Organe auf dieselbe Größe und Lage; neu Brustdrüse. Eigene weibliche Beckenknochen entfallen im Modell, ihre Texte erscheinen auf den Karten der Beckenknochen als „Bei der Frau“.
- App: `app/js/koerperform.js` rechnet Punkte und Normalen einer Ebene um (beim Umschalten, für später geladene Ebenen beim Laden) und einzelne Punkte (Marker, Tastpunkte, Kamerafahrten). Die Prostata ist bei „Weiblich“ aus, Uterus, Ovarien, Tuben, Blase und Brustdrüse sind an; die Brustdrüse nur zusammen mit Muskeln oder Haut.
- Schalter „Männlich | Weiblich“, gespeichert. Quiz, Prüfung und Fortschritt ändern sich nicht.
- Hinweis in „Info“ und am Schalter: angepasst nach Durchschnittswerten, keine Aufnahme einer einzelnen Frau.

## Prüfen
Volumen je Muskelgruppe, Beckenabstand, keine umgeklappten Dreiecke, Symmetrie, Hin- und Zurückschalten ergibt exakt das alte Modell, Umschaltzeit am Handy, Antippen trifft auch im verformten Modell, Marker sitzen.

Vorschau: `bilder/2026-12-25-koerperform-vorschau.jpg`; Versuchscode: `prototyp/koerperform/`.
