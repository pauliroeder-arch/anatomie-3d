# Prüfprotokoll Stufe 6b: Muskeln von Schulter, Arm, Hand und Rumpf

**Stand:** 14.12.2026 · **Geprüft von:** Claude (jedes Prüfbild der rechten Seite angesehen).

## Ergebnis

- **73 neue Muskeln** (72 paarig, dazu das unpaarige Diaphragma), aus Abschnitt 3b der Zusammenfassung; zusammen mit dem Bein **253 Muskeln und Sehnen** im Modell.
- Alle 72 paarigen Muskeln der rechten Seite auf Prüfbildern geprüft: Lage, Ursprung und Ansatz passen zu den Kartenzeilen (z. B. Trapezius in drei Teilen, Rotatorenmanschette an Tuberculum majus und minus, Biceps-Sehne durch den Sulcus intertubercularis, Fingerbeuger durch den Karpaltunnel, Thenar und Hypothenar, Bauchmuskeln in drei Schichten, Rückenstrecker in seinen Teilen, Mm. intercostales). Linke Seite: Zwillinge aus den `.l`-Objekten von Z-Anatomy.
- Sehnen silbrig aus dem Z-Anatomy-Material „Tendon“ wie am Bein.

## Grenzen

- **Mm. interossei palmares:** Z-Anatomy führt sie als ein Objekt, das Modell zeigt einen der drei (Hinweis auf der Karte).
- **Diaphragma** unpaarig (Karte ohne Seite).
- **Vereinfachung:** Das Muskelmodell ist stärker vereinfacht als vorher (gltfpack `-si 0.25` statt 0.4, gilt auch für das Bein), damit es mit Arm und Rumpf auf dem Handy flüssig bleibt (351 000 Dreiecke).
- **Knochen:** Beim Glätten entstanden an Th8 und am Humerus lange Fehl-Dreiecke (feine Striche im Bild); sie werden jetzt entfernt (`ohne_nadeln` in `pipeline/build_knochen.py`).

## Neu erzeugen

```
.venv/bin/python -I pipeline/build_muskeln.py && npm run modell-muskeln
EBENE=muskeln node pipeline/pruefbilder-ebene.mjs build/pruefbilder-6b
```
