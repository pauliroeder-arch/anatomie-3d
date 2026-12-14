# Prüfprotokoll Stufe 6a: Skelett obere Extremität und Rumpf

**Stand:** 14.12.2026 · **Geprüft von:** Claude (jedes Prüfbild angesehen).

## Ergebnis

- **65 neue Knochen** rechts bzw. unpaarig (Clavicula, Scapula, Humerus, Radius, Ulna, 8 Ossa carpi, 5 Ossa metacarpi, 14 Phalangen, 12 Costae, C1–C7, Th1–Th11, Manubrium, Corpus sterni, Proc. xiphoideus), links als Zwilling: zusammen **181 Knochen** im Modell.
- **44 neue Knochenpunkte** rechts bzw. mittig, alle auf Prüfbildern geprüft und freigegeben: Schultergürtel (15), Humerus (15), Radius und Ulna (8), Hand (2), Wirbelsäule (2), Brustkorb (2). Die 40 linken Zwillinge sind Spiegelbilder (größter Abstand 0,02 mm) und damit mitgeprüft.
- Jeder Punkt liegt dort, wo die Zusammenfassung (Abschnitt 2b) ihn beschreibt, z. B. Tuberculum supraglenoidale über, infraglenoidale unter der Cavitas glenoidalis; Sulcus nervi ulnaris hinter dem Epicondylus medialis; Angulus sterni zwischen Manubrium und Corpus; Vertebra prominens am Dornfortsatz von C7.
- Anker: 38 über die Beschriftungslinien von Z-Anatomy, 2 über Regeln (Vertebra prominens, Incisura jugularis), 4 Linien/Flächen.

## Grenzen

- Sulcus nervi radialis ohne Punkt (kein Merkmal in Z-Anatomy).
- Linien- und Flächenpunkte (z. B. Crista tuberculi majoris, Margo medialis) markieren einen Abschnitt, nicht die ganze Länge.
- Kein Os occipitale im Modell, daher kein Gelenkpartner für die Art. atlantooccipitalis.

## Neu erzeugen

```
.venv/bin/python -I pipeline/build_knochen.py && npm run modell
.venv/bin/python -I pipeline/build_inhalte.py --alle --anker build/anker.json --aus build/strukturen-alle.json
node pipeline/pruefbilder.mjs build/strukturen-alle.json build/pruefbilder-6a
```
