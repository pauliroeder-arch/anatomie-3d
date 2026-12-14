# Prüfung Stufe 6c – Bänder, Bandscheiben und Gelenkknorpel von Arm und Rumpf

**Stand:** 14.12.2026

## Inhalt
- Abschnitt **2c** der Zusammenfassung: 32 Strukturen aus DocCheck Flexikon (35 Seiten) und Wikipedia (12 Seiten), Link je Band.
- **30 neue Bänder** (23 paarig, 7 unpaarig an der Wirbelsäule), Bandebene jetzt 137 Knoten.
- **Gelenkknorpel** an 28 neuen Gelenkpaaren je Seite (Schulter, AC, SC, Ellenbogen, Radioulnargelenke, Handgelenke, Daumensattelgelenk, Finger), gesamt 114 Knoten.

## Prüfbilder (von Claude gesichtet)
- Bänder: `build/pruefbilder-6c-baender`, Blätter 11–18 (Nr. 43–72). Alle an der richtigen Stelle. Verdeckt, aber vorhanden (Hinweis in der Karte): Lig. longitudinale posterius, Ligg. flava, Lig. capitis costae radiatum, Lig. costotransversarium. Bandscheiben liegen zwischen den Wirbelkörpern; Labrum glenoidale am Pfannenrand.
- Knorpel: `build/pruefbilder-6c-knorpel`, Blätter 8–15 (Nr. 30–57). Alle Kappen in den Gelenkspalten, keine ragt in den Nachbarknochen.

## Korrekturen beim Prüfen
- Handwurzel: 7 Knochenpaare aus seiten[0] × seiten[1] ohne gemeinsame Gelenkfläche (z. B. Radius–Os triquetrum, Os triquetrum–Os trapezium) über `ohne_paare` in `content/knorpel.toml` entfernt.
- Fangweite Humeroradialgelenk 6 mm, Radius–Os lunatum 5 mm.
- Karten Ligg. glenohumeralia: Gestaltangaben unter „Form“, Funktion aus 2c ergänzt.
- Prüfbild-Skript: unpaarige Strukturen und das Manubrium (ohne Seite) werden mit gezeigt.

## Tests
pytest 329, npm test 108, e2e 98, einzeldatei 10 – alle grün. Seite 6,1 MiB.

## Offen
- Daumen-Endgelenk (Art. interphalangea pollicis) fehlt in den Gelenken von Stufe 6a, daher kein Knorpel.
- Die Retinacula der Hand sind in Z-Anatomy als breite Manschette modelliert.
