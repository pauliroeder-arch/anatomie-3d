"""Nervenebene: Stellen, an denen Z-Anatomy einen Nerv anders führt als die Quellen es beschreiben.

Wie `gefaesslage.py`: jede Korrektur steht hier mit Messung und Beleg. Koordinaten in Millimetern für die rechte Seite
(x negativ = rechts, y = Höhe, z = vorn); links gilt dasselbe gespiegelt, die Quelle ist hier auf 0,1 mm spiegelgleich.
Wo Kurven zusammentreffen, haben sie dieselbe Verschiebung (N. femoralis und seine Äste bei Höhe 862, die beiden
Kurventeile des N. ischiadicus überall); so bleiben die Äste ohne Lücke am Stamm.
"""

from __future__ import annotations

import numpy as np

from pipeline.gefaesslage import Linie, _rechts, glatt, verschiebe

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

# N. ulnaris am Oberarm. Quelle: „An seinem Ursprung liegt er medial der Arteria axillaris und begleitet die aus ihr
# hervorgehende Arteria brachialis im Sulcus bicipitalis medialis bis etwa zur Mitte des Oberarms. Dort durchstößt er das
# Septum intermusculare brachii mediale, überquert den mittleren Kopf des Musculus triceps brachii und läuft zum Sulcus
# nervi ulnaris“ (DocCheck, Nervus ulnaris); „Auf halber Oberarmlänge“ (Wikipedia, Oberarm). Gemessen in Z-Anatomy: Bei
# 1360 kreuzt er vor der Arterie nach lateral, liegt von 1355 bis 1225 lateral (bis 16 mm bei 1310) und steckt dabei in
# M. coracobrachialis und M. biceps brachii. Neu: 2 bis 6 mm medial der Arterie, hinter der Vene und vor dem
# M. latissimus dorsi; ab der Mitte des Humerus (1246) weicht er nach hinten auf den M. triceps brachii aus und liegt ab
# 1190 wie in der Quelle. Der Sulcus n. ulnaris (um 1095) bleibt unberührt.
ULNARIS = [
    (1385, 0, 0), (1370, -0.5, 0), (1360, -6, -3.5), (1350, -10, -6), (1340, -13.5, -6), (1330, -17.5, -5.5),
    (1320, -20, -5.5), (1310, -21, -5.5), (1300, -20.5, -5), (1290, -18.5, -3), (1280, -16.5, -0.5), (1270, -15, 2.5),
    (1265, -14, 3.2), (1260, -12.9, 2.2), (1255, -13, 0), (1248, -12.5, -2.5), (1240, -10.5, -3.5), (1230, -7, -3.5),
    (1220, -4.5, -3), (1210, -1.5, -1.5), (1200, 0, -0.5), (1190, 0, 0),
]

# N. medianus am Oberarm. Quelle: „laufen lateral der Arteria brachialis nach distal. Etwa auf der Höhe der
# Insertionsstelle des Musculus coracobrachialis über- oder unterkreuzt er die Arteria brachalis im Sulcus bicipitalis
# medialis und liegt dann medial des Gefäßes“ (DocCheck, Nervus medianus); „zieht er an der Armarterie … nach hinten;
# dabei windet er sich um die Arterie herum“ (Wikipedia, Oberarm). Gemessen: Die Reihenfolge stimmt, beim Kreuzen (1205
# bis 1185) geht er aber mitten durch die Arterie, bis 2,6 mm. Vor der Arterie liegt der M. biceps brachii an, dahinter
# ist Platz: Neu unterkreuzt er sie zwischen A. brachialis und V. basilica.
MEDIANUS = [
    (1230, 0, 0), (1220, 0, -1), (1210, -1, -3), (1200, -2, -3.9), (1195, -2.6, -3), (1190, -2.6, -2.2),
    (1180, -0.9, -0.4), (1170, 0, 0),
]

# N. tibialis in der Kniekehle. Quelle: „angeordnet von der Oberfläche in die Tiefe“ Nervus tibialis, Nervus fibularis
# communis, Vena poplitea, Arteria poplitea (DocCheck, Fossa poplitea); er zieht zwischen die beiden Köpfe des
# M. gastrocnemius (Wikipedia, Kniekehle). Gemessen: von 450 bis 430 lateral der Vene am M. plantaris, bei 430 schon
# etwas vor ihr, bei 420 mitten in ihr (3,6 mm). Neu: hinter der Vene in der Rinne zwischen M. plantaris und den Köpfen
# des M. gastrocnemius.
TIBIALIS = [
    (490, 0, 0), (480, 0, 0), (470, 0, 0), (460, 0, -1), (450, -1, -3), (440, -1.3, -5.8), (435, -2, -7),
    (430, -2.4, -7.8), (425, -3.2, -7.2), (420, -3.6, -6.2), (410, -2.5, -2.5), (400, -0.5, -1), (390, 0, 0),
]

# N. ischiadicus im Gesäß. Quelle: Die A. glutea inferior „steigt zwischen dem Trochanter major des Femur und dem Tuber
# ischiadicum weiter nach unten ab und wird dabei vom Nervus ischiadicus und vom Nervus cutaneus femoris posterior
# begleitet“ (DocCheck, Arteria glutea inferior). Gemessen: von 888 bis 860 läuft sie im Nerv (bis 4,7 mm). Eine Seite
# nennt die Quelle nicht; die Lage von Z-Anatomy bleibt deshalb: oben medial, unten vor dem Nerv. Neu weicht der Nerv nur
# so weit nach lateral und hinten aus, dass sie sich nicht mehr berühren, und kehrt bis 828 ohne Bogen zurück. Oberhalb
# von 900 laufen die Wurzeln wie bisher.
ISCHIADICUS = [
    (900, 0, 0), (895, 0.8, 0), (890, 2.3, -0.5), (885, 3.9, -1.7), (880, 4.8, -2.9), (875, 4.8, -2.9),
    (870, 4.6, -2.7), (865, 4.3, -2.4), (860, 3.8, -1.9), (855, 3.2, -1.4), (850, 2.5, -0.9), (840, 1.1, -0.3),
    (828, 0, 0),
]

# Objekt in Z-Anatomy (ohne Seite) → Nummer des Kurventeils: Tabelle
TEILE = {
    "Femoral nerve": {0: STAMM},
    "Anterior cutaneous branches of femoral nerve": {0: HAUTAST},
    "Saphenous nerve": {0: SAPHENUS},
    "Medial crural cutaneous branches of saphenous nerve": {0: MEDIALAST},
    "Ulnar nerve": {1: ULNARIS},
    "Median nerve": {1: MEDIANUS},
    "Tibial nerve": {0: TIBIALIS},
    "Sciatic nerve": {0: ISCHIADICUS, 2: ISCHIADICUS},
}


# N. vagus im hinteren Mediastinum. Quelle: „Im Bereich des hinteren Mediastinums lagern sich der rechte und der linke
# Vagusnerv dem Ösophagus an“; der Truncus vagalis posterior liegt „hinter dem Ösophagus“ (DocCheck, Nervus vagus).
# Gemessen: Von 1350 bis 1280 läuft der rechte Nerv im Wirbelkörper von Th5 bis Th7, bis 10 mm hinter dessen
# Vorderfläche; der linke endet bei 1347 ebenfalls darin. Die Speiseröhre liegt dort dem Wirbel an, dahinter ist kein
# Platz. Neu: seitlich an ihr entlang, der rechte kreuzt erst um 1270 hinter ihr, wo der Spalt offen ist, und liegt ab
# 1249 wie in der Quelle. Der linke endet an der Wand der Speiseröhre (Plexus oesophageus).
# Je Seite: Höhe, ab der die Quelle verlassen wird, Höhe, ab der sie wieder gilt (None: Ende), Stützpunkte in mm.
VAGUS = {
    "r": (1353, 1249, [(-9.8, 1346, -31), (-9.4, 1330, -32), (-9, 1310, -31), (-8, 1295, -29.5), (-4.5, 1280, -28.5),
                       (2, 1270, -26.9), (10, 1262, -23.5), (18.5, 1254.5, -17.5)]),
    "l": (1353, None, [(10.6, 1346, -30), (9.4, 1336, -31.5)]),
}
VAGUS_TEIL = 2  # Kurventeil des Stamms auf beiden Seiten


def _vagus(linie: Linie, seite: str) -> Linie:
    oben, unten, weg = VAGUS[seite]
    hoehe = linie[0][:, 1] * 1000
    a = int(np.flatnonzero(hoehe < oben)[0])
    b = len(hoehe) if unten is None else int(np.flatnonzero(hoehe < unten)[0])
    radius = float(linie[1][a])
    ersatz = np.c_[np.array(weg) / 1000, np.full(len(weg), radius)]
    ecken = np.vstack([np.c_[linie][a - 1:a], ersatz, np.c_[linie][b:b + 1]])
    neu = np.vstack([np.c_[linie][:a - 1], glatt(ecken, SCHRITT), np.c_[linie][b + 1:]])
    return neu[:, :3], neu[:, 3]


# N. pudendus. Quelle: „windet sich um die Spina ischiadica … und zieht durch das Foramen ischiadicum minus in den Canalis
# pudendalis“ (Abschnitt „Hirnnerven im Gesicht, N. pudendus …“); dort läuft er mit der A. pudenda interna (DocCheck, Arteria
# pudenda interna). Gemessen: Auf Höhe der Spina ischiadica (−42, 866, −51) liegt er 21 mm von ihr entfernt, im Kanal 16 bis 24 mm
# medial der Arterie, frei im Becken. Neu: ab dem gemeinsamen Stamm (Höhe 879) zur Spina, dann 3 bis 4 mm medial der Arterie an
# der Innenseite des M. obturatorius internus entlang; ab z 12 wieder wie in der Quelle.
PUDENDUS = [
    (-33, 870, -61.5), (-38, 860, -58), (-41, 850, -56), (-44, 840, -55), (-44, 831, -51), (-39.5, 822, -42), (-33, 816.5, -32),
    (-24.5, 816, -16), (-15.5, 817.5, 3),
]


def _pudendus(linie: Linie, seite: str) -> Linie:
    p = linie[0] * _rechts(seite) * 1000
    a = int(np.linalg.norm(p - (-25, 879, -67), axis=1).argmin())
    b = int(np.linalg.norm(p - (-12, 818, 12), axis=1).argmin())
    if np.linalg.norm(p[a] - (-25, 879, -67)) > 2 or np.linalg.norm(p[b] - (-12, 818, 12)) > 4 or a >= b:
        raise ValueError("Pudendal nerve: Verlauf anders als erwartet, bitte nervenlage.py prüfen")
    ecken = np.vstack([p[a - 1:a + 1], np.asarray(PUDENDUS, dtype=float), p[b:b + 1]])
    neu = np.vstack([p[:a - 1], glatt(ecken, SCHRITT * 1000), p[b + 1:]]) / 1000 * _rechts(seite)
    return neu, np.full(len(neu), float(np.median(linie[1])))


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
    if basis == "Vagus nerve (X)":
        return [_vagus(teil, seite) if i == VAGUS_TEIL else teil for i, teil in enumerate(linien)]
    if basis == "Pudendal nerve":
        return [_pudendus(teil, seite) if i == 0 else teil for i, teil in enumerate(linien)]
    if basis not in TEILE:
        return linien
    aus = list(linien)
    teile = TEILE[basis]
    for nummer, tabelle in teile.items():
        punkte = linien[nummer][0] if nummer < len(linien) else np.zeros((1, 3))
        ganz = punkte[:, 1].max() * 1000 > tabelle[0][0] - 1 and punkte[:, 1].min() * 1000 < tabelle[-1][0]
        # Eine Kurve darf in der Tabelle enden, wenn sie dort in einen Teil mit derselben Tabelle mündet (sonst Lücke).
        partner = [linien[n][0] for n, t in teile.items() if n != nummer and t is tabelle and n < len(linien)]
        muendet = any(np.linalg.norm(p - punkte[-1], axis=1).min() < 0.0005 for p in partner)
        if not (ganz or muendet):
            raise ValueError(f"{name}: Kurventeil {nummer} liegt anders als erwartet, bitte nervenlage.py prüfen")
        dicht = _verdichtet(linien[nummer], tabelle[0][0] / 1000, tabelle[-1][0] / 1000)
        aus[nummer] = verschiebe(dicht, tabelle, seite)
    return aus
