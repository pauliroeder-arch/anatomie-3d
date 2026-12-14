# Stufe 8b D: Messung Bildzeit beim Drehen

`node scripts/messung-bildzeit.mjs <Name>`: Muskeln + Organe an, 820×1100, Skala 2, CPU 4× gedrosselt (CDP), 4 s Drehen, rAF-Zähler.
Umgebung: Chromium mit Software-GL (kein echtes iPhone) – die Bildzeit wird dort vom Zusammensetzen der Seite bestimmt, die Zahlen zeigen nur die Richtung.

| Stand | Bilder in 4 s | mittlere Bildzeit | Median | Pixelverhältnis beim Drehen |
|---|---|---|---|---|
| vorher (a0b6e48) | 14 / 13 | 335 / 365 ms | 467 ms | 2 |
| nachher | 17 / 18 | 256 / 276 ms | 317 ms | 1,33 |

Ergebnis: rund 25 % kürzere Bildzeit. Auf echter GPU-Hardware (Füllrate als Engpass) ist der Gewinn größer zu erwarten; Gegenprobe auf einem älteren iPhone/iPad steht aus.
