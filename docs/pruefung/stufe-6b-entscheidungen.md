# Stufe 6b – Entscheidungen

- **Z-Anatomy-Namen in der leitenden Sitzung korrigiert:** 29 vom Recherche-Chat geschätzte Objektnamen gab es nicht; mit der Liste der vorhandenen Objekte ersetzt (nur hier liegt `daten/`).
- **Zwerchfell ungepaart:** neues Feld `mittig = true` (ein Eintrag ohne `-r`/`-l`); `zanatomy_links` für Muskeln, deren linkes Objekt keinen `.l`-Namen hat (Iliocostalis colli).
- **Muskelmodell:** Vereinfachung `-si 0.4 → 0.25`, damit das Modell unter 400 000 Dreiecken bleibt (Seite ~5,8 MB).
- **Nadel-Filter für Knochen:** lange, dünne Dreiecke aus dem Glätten (Th8 bis 47 cm) werden entfernt (`ohne_nadeln`), sichtbar als Striche in Prüfbildern.
- **Keine Schlussprüfung der ganzen Stufe:** alle 73 neuen Muskeln einzeln in Prüfbildern gesichtet; Tests grün (pytest 319, npm 108, e2e 98).
