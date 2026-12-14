# Prüfung Stufe 7 – Ebene „Organe“

**Stand:** 14.12.2026

## Inhalt
- Abschnitt **7** der Zusammenfassung: 24 Organeinträge aus DocCheck Flexikon (30 Seiten) und Wikipedia (27 Seiten), mit Lage, Skeletotopie, Nachbarn, Peritoneum, Funktion, Head-Zone; Tabelle der Head-Zonen; Liste der Abweichungen DC/WP.
- **31 Organ-Strukturen** (29 mit 3D, Caecum und Rectum nur als Karte), neue Ebene „Organe“ in der App, Farben je Organsystem, Pleura dauerhaft durchscheinend. `app/models/organe.glb` 0,70 MB (1,15 Mio. → ~0,17 Mio. Dreiecke).

## Prüfbilder (von Claude gesichtet)
`build/pruefbilder-7-organe`, Blätter 1–7: Herz hinter dem Sternum, Lungen bis über die Clavicula mit Lappenspalten, Pleura umhüllt beide Lungen, Magen links unter dem Zwerchfell, Milz an der 9.–11. Rippe, Pankreas quer auf L1–L2, Duodenum C-förmig um den Pankreaskopf, Dünndarmschlingen vom Colon eingerahmt, Nieren/Nebennieren retroperitoneal, Ureter am Psoasrand ins Becken, Harnblase hinter der Symphyse, Prostata unter der Blase.

## Tests
pytest 375, npm test 115, e2e 101, einzeldatei 10 – alle grün. Seite 7,2 MiB.

## Entscheidungen
- Pleura `durchsichtig` (25 % Deckkraft), sonst verdeckt sie die Lunge.
- Spiegeltest der paarigen Organe: Größe auf 2 cm (Nebennieren sind rechts und links verschieden geformt).
- Organe werden im Quiz nicht abgefragt; Omentum, Schilddrüse, Hoden nicht aufgenommen.
- Keine Schlussprüfung der ganzen Stufe: alle Organe in Prüfbildern gesichtet, Tests grün.
