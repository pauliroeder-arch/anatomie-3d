# Lizenz der 3D-Daten

Die 3D-Daten dieser App stehen unter **[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.de)**. Das betrifft:

- das Knochenmodell `app/models/knochen.glb`,
- das Muskelmodell `app/models/muskeln.glb`,
- die Lage der Anker in `app/data/strukturen.json` (Feld `anker`).

## Herkunft

- **Z-Anatomy**: [Models of human anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy), Lizenz [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.de). Verwendet wird der Stand von Commit `767f14e0a4dfc55aa7c3455685b62339a4faec99` (siehe `scripts/daten_holen.sh`).
- **BodyParts3D**: Z-Anatomy baut darauf auf. BodyParts3D, © The Database Center for Life Science, Lizenz [CC BY-SA 2.1 JP](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.de).

## Änderungen gegenüber Z-Anatomy

- **Auswahl:** nur Becken (beide Hüftbeine, Kreuzbein, Steißbein), Th12 bis L5 und beide Beine mit Fuß.
- **Bereinigung und Glättung:** lose Punkte und überzählige Flächen entfernt, die Oberfläche geglättet.
- **Quantisierung:** Zahlenformate mit gltfpack verkleinert (ohne Kompression).
- **Vereinfachung:** gltfpack lässt beim Packen etwa 6 % der Dreiecke weg (Verhältnis 0,94).
- **Muskeln:** 52 Muskeln je Bein, dazu Achillessehne und Tractus iliotibialis. Mehrere Z-Anatomy-Teile eines Muskels sind zu einem Netz zusammengefügt, lose Punkte und überzählige Flächen entfernt, nicht geglättet. Je Punkt ist der Sehnenanteil als Punktfarbe gespeichert (Anteil der angrenzenden Flächen mit dem Z-Anatomy-Material „Tendon“). gltfpack lässt beim Packen etwa 60 % der Dreiecke weg (Verhältnis 0,4). Die Lage ist auf Prüfbildern kontrolliert (`docs/pruefung/stufe-3a.md`).
- **Anker:** Die Lage der Knochenpunkte stammt von den Enden der Z-Anatomy-Beschriftungslinien oder aus Regeln am Knochen. Die Anker der linken Seite sind die gespiegelten rechten. Alle Anker sind auf die geglättete Oberfläche eingerastet und auf Prüfbildern kontrolliert (`docs/pruefung/stufe-1.md`).

## Nicht unter dieser Lizenz

- **Code:** MIT, siehe `LICENSE`.
- **Lerntexte** (`content/zusammenfassung.md` und die Texte in `app/data/strukturen.json`): eigene Zusammenfassung, hier ohne Lizenz.
- **three.js** (MIT-Lizenz) wird zur Laufzeit von jsDelivr geladen. Die Schrift Literata kommt über Google Fonts (SIL Open Font License).
