# Muskelfasern: Faserverlauf je Ecke gebacken

Stand 19.12.2026 · Nutzerbericht (iPhone): Einzelne Muskeln, z. B. der Gluteus, wirkten ohne Faserstruktur.

## Befund
Der Muskel-Shader legte Faserrauschen entlang **einer** Netzachse (Hauptachse des ganzen Muskels). Bei Fächern und schrägen
Muskeln (Glutei, Pectoralis major, Trapezius, Deltoideus, Latissimus) passte das nicht, und die Fasern waren bei normaler
Entfernung kaum zu sehen (zu fein, verblassen unter einem Pixel).

## Lösung
1. **Pipeline (`pipeline/fasern.py`, deterministisch, nur numpy):** Je Muskelteil zwei Enden (Ursprung/Ansatz): Netzpunkte um
   Ankerpunkte der Knochen (`ENDEN`, bisher Gluteus maximus: Linea glutea posterior + Kreuzbein → Tuberositas glutea +
   Trochanter major), sonst die äußeren 8 % der gewählten Achse (Länge × Verjüngung × Sehnenanteil). Ein harmonisches Feld
   (Kotangens-Laplace) zwischen den Enden liefert die Faserrichtung; Fächer ergeben sich von selbst. Daraus je Ecke die
   **Faserkoordinate** (Startpunkt der Faser am breiten Ende, flussabwärts weitergereicht).
2. **Speicherung:** `TEXCOORD_0` = Faserkoordinate (2 Zahlen), `COLOR_0` = (Sehnenanteil, Umgebungsverdeckung gegen alle
   Muskeln, Mulde). gltfpack mit `-kv -vtf`. Reine Sehnen bleiben unverändert.
3. **Shader (`viewer.js`, nur Muskelmaterial):** Rauschen über der Faserkoordinate (3 Lagen: Bündel, Faszikel, feine Fasern,
   Verblassen unter einem Pixel), Bump entlang der Rillen, AO/Mulden wie beim Knochen-Relief; Notbremse: feine Lage aus.

## Nicht-Ziele
Foto-Texturen, Laufzeit-SSAO, Änderungen an Bändern/Sehnen.
