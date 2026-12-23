"""Nervenebene: Stellen, an denen Z-Anatomy einen Nerv anders führt als die Quellen es beschreiben.

Wie `gefaesslage.py`: jede Korrektur steht hier mit Messung und Beleg. Koordinaten in Millimetern für die rechte Seite
(x negativ = rechts, y = Höhe, z = vorn); links gilt dasselbe gespiegelt, die Quelle ist hier auf 0,1 mm spiegelgleich.
Alle vier Kurven treffen sich bei Höhe 862 und haben dort dieselbe Verschiebung; so bleiben die Äste ohne Lücke am Stamm.
"""

from __future__ import annotations

import numpy as np

from pipeline.gefaesslage import Linie, glatt, verschiebe

SCHRITT = 0.003  # Punktabstand der verschobenen Strecken; die Quelle hat dort nur alle 1 bis 2 cm einen Punkt

# N. femoralis im Trigonum femorale. Quelle: „von lateral nach medial verlaufen Nervus femoralis, Arteria femoralis und
# Vena femoralis“ (DocCheck, Arteria femoralis). Gemessen in Z-Anatomy: Die Arterie weicht zwischen Höhe 860 und 800 von
# x -50 auf -73 an den medialen Rand des M. sartorius aus, der Nerv bleibt bei x -61 stehen. Von 835 bis 710 liegt er
# deshalb medial der Arterie, meist mitten in der Vene. Neu: 9 bis 14 mm lateral der Arterie, oben vor dem M. iliopsoas,
# ab 820 in der Rinne zwischen M. sartorius, M. rectus femoris und M. pectineus, unten am M. vastus medialis zurück auf
# den Verlauf der Quelle. Spalten überall: Höhe, nach lateral, nach vorn.
STAMM = [
    (885, 0, 0), (873, 0.5, -0.2), (862, 2, -1), (850, 6, -3), (840, 12, -5), (830, 18, -6.5), (820, 21.5, -7.5),
    (800, 22, -7.5), (780, 20, -6.5), (760, 18, -6), (740, 15.5, -4), (720, 12, -1.5), (700, 8.5, 0), (680, 6.5, 1),
    (660, 2.5, 1), (640, 0, 0),
]

# N. saphenus. Quelle: „enthält von medial nach lateral die Vena femoralis und die Arteria femoralis, sowie den Nervus
# saphenus. Letzterer verlässt den Kanal vorzeitig … durch die Membrana vastoadductoria“ (DocCheck, Adduktorenkanal);
# „zieht … mit der Oberschenkelarterie … an die Innenseite des Oberschenkels“ (Wikipedia, Nervus saphenus). Gemessen: von
# 840 an medial der Arterie, bis 20 mm. Neu: 6 bis 8 mm lateral neben ihr bis Höhe 640, dann zwischen M. vastus medialis
# und M. sartorius vor ihr nach medial, oberhalb des Hiatus adductorius (etwa 575).
SAPHENUS = [
    (862, 2, -1), (850, 6.5, -3), (840, 13, -5), (830, 20, -7.5), (820, 24, -9.5), (800, 26.5, -10), (780, 25, -8),
    (760, 23, -6), (740, 20.5, -6), (720, 17, -5.5), (700, 14, -3), (680, 12, 2), (660, 10, 6), (640, 8.5, 8),
    (630, 7, 9.5), (620, 5, 10), (610, 3.5, 8.5), (600, 2, 5), (590, 0.5, 1.5), (580, 0, 0),
]

# Rr. cutanei anteriores: „sensible Hautäste … für die Vorderseite des Oberschenkels“ (sinngemäß DocCheck, Nervus
# femoralis). Gemessen: von 830 bis 780 in der Vene, von 730 bis 660 im M. sartorius. Neu: mit dem Stamm lateral der
# Arterie, dann vor dem M. sartorius nach unten und ab 640 wie in der Quelle.
HAUTAST = [
    (862, 2, -1), (850, 4.5, 1), (840, 8, 3.5), (830, 11.5, 5.5), (820, 14.5, 7), (800, 17.5, 7), (780, 18, 6),
    (760, 16.5, 5.5), (740, 14.5, 5.5), (720, 12.5, 6), (700, 10, 6), (680, 7, 5.5), (660, 3.5, 3.5), (640, 0, 0),
]

# Der oberste der „Rr. cutanei cruris mediales“ geht in Z-Anatomy schon hier ab, an den Gefäßen vorbei nach medial.
# Gemessen: bei 840 steckt er in der Vene. Neu: nur so weit nach vorn, dass er vor Arterie und Vene liegt.
MEDIALAST = [
    (862, 2, -1), (856, 1.5, 3.5), (850, 0.5, 7), (845, 0, 8), (840, 0, 6.5), (830, 0, 3.5), (820, 0, 1), (810, 0, 0),
]

# Objekt in Z-Anatomy (ohne Seite) → (Nummer des Kurventeils, Tabelle)
TEILE = {
    "Femoral nerve": (0, STAMM),
    "Anterior cutaneous branches of femoral nerve": (0, HAUTAST),
    "Saphenous nerve": (0, SAPHENUS),
    "Medial crural cutaneous branches of saphenous nerve": (0, MEDIALAST),
}


def _verdichtet(linie: Linie, oben: float, unten: float) -> Linie:
    """Weiche Kurve durch die Punkte der Quelle, zwischen den Höhen `unten` und `oben` (m) mit Abstand `SCHRITT`."""
    werte = np.c_[linie]
    k = np.flatnonzero((linie[0][:, 1] <= oben) & (linie[0][:, 1] >= unten))
    a, b = max(k[0] - 1, 0), min(k[-1] + 1, len(werte) - 1)
    neu = np.vstack([werte[:a], glatt(werte[a:b + 1], SCHRITT), werte[b + 1:]])
    return neu[:, :3], neu[:, 3]


def korrigiere_nerv(name: str, linien: list[Linie]) -> list[Linie]:
    """Kurventeile eines Z-Anatomy-Objekts mit belegter Lage; ohne Eintrag unverändert."""
    basis, _, seite = name.rpartition(".")
    if basis not in TEILE:
        return linien
    nummer, tabelle = TEILE[basis]
    hoehen = linien[nummer][0][:, 1] * 1000
    if not (hoehen.max() > 861 and hoehen.min() < tabelle[-1][0]):
        raise ValueError(f"{name}: Kurventeil {nummer} liegt anders als erwartet, bitte nervenlage.py prüfen")
    aus = list(linien)
    aus[nummer] = verschiebe(_verdichtet(linien[nummer], tabelle[0][0] / 1000, tabelle[-1][0] / 1000), tabelle, seite)
    return aus
