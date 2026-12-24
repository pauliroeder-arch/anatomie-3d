"""Plexus brachialis: Fasciculi, Medianusgabel und Ursprung der Armnerven, wo Z-Anatomy anders verbindet als die Quellen.

Wie `nervenlage.py`: Koordinaten in Millimetern für die rechte Seite (x negativ = rechts, y = Höhe, z = vorn); links gilt
dasselbe gespiegelt. `nervenlage.py` verschiebt einzelne Kurven, hier wechseln Stücke das Objekt oder kommen neu dazu.
Z-Anatomy hat nur für den Fasciculus posterior eine Kurve, für die beiden anderen Fasciculi keine.

Gliederung (DocCheck, Plexus brachialis): Fasciculus lateralis aus den Divisiones anteriores von Truncus superior und
medius, Fasciculus medialis aus der Divisio anterior des Truncus inferior, Fasciculus posterior „aus den drei Divisiones
posteriores aller Trunci“; „lagern sich charakteristisch um die Arteria axillaris an“.
"""

from __future__ import annotations

from collections.abc import Callable

import numpy as np

from pipeline.gefaesslage import Linie, _rechts, glatt, verschiebe
from pipeline.nervenlage import SCHRITT

RADIUS = 1.0  # wie der Fasciculus posterior in Z-Anatomy

# Fasciculus lateralis. Quelle: „verläuft lateral der Arteria axillaris“ und gibt „den Nervus musculocutaneus“ und die
# laterale „Wurzel der Medianusgabel“ ab (DocCheck, Fasciculus lateralis). Gemessen: Die beiden Divisiones anteriores
# enden bei (-110, 1399, -14); von dort läuft in Z-Anatomy die Kurve des N. axillaris weiter, 6 bis 7 mm neben der
# Arterie. Ihr oberes Stück ist jetzt der Fasciculus lateralis: bis Höhe 1390 (hinter dem M. pectoralis minor) unverändert,
# dann bis zum Ende bei 1377 bis 4 mm nach lateral und 7 mm nach vorn neben die Arterie statt schräg hinter sie.
# Spalten: Höhe, nach lateral, nach vorn.
FASCICULUS_LATERALIS = [(1400, 0, 0), (1390, 0.3, 0.3), (1386, 1.2, 2.2), (1382, 2.6, 4.8), (1377, 4, 7), (1370, 4, 7)]
LATERALIS_ENDE = 1377

# Fasciculus medialis. Quelle: „verläuft medial der Arteria axillaris“, aus ihm „entspringt der Nervus ulnaris, sowie
# Teile des Nervus medianus, welche die mediale Wurzel der Medianusgabel bilden“ (DocCheck, Fasciculus medialis).
# Gemessen: Die Kurve des N. ulnaris beginnt an der Divisio anterior des Truncus inferior und liegt 4 bis 5 mm medial der
# Arterienmitte. Die Lage stimmt; bis zum Abgang der medialen Wurzel heißt dasselbe Stück jetzt Fasciculus medialis.
MEDIALIS_ENDE = 1363.5

# N. axillaris. Quelle: „der aus dem Fasciculus posterior des Plexus brachialis entspringt“ (DocCheck, Nervus axillaris).
# Gemessen: Er beginnt in Z-Anatomy am Ende der Divisiones anteriores, 24 mm vom Ende des Fasciculus posterior entfernt.
# Neu: von diesem Ende (-122, 1379, -26), wo auch der N. radialis beginnt, 24 mm fast gerade auf die Kurve der Quelle, die
# er bei Höhe 1360 erreicht; ab da unverändert zum Collum chirurgicum.
AXILLARIS = [(-127.6, 1375, -23.8), (-133.6, 1370.4, -22.8), (-139.2, 1366, -22.7)]
AXILLARIS_AB = 1362

# Divisio posterior des Truncus inferior. Gemessen: Sie endet in Z-Anatomy bei (-110, 1400, -14) am Fasciculus lateralis.
# Quelle siehe oben: alle drei Divisiones posteriores bilden den Fasciculus posterior. Neu: dieselbe Kurve, vom Truncus an
# zunehmend nach hinten gezogen, sodass sie mit den beiden anderen am Anfang des Fasciculus posterior endet (16 mm).

# N. musculocutaneus. Quelle: „folgt zunächst dem Unterrand des Musculus pectoralis minor, durchstößt dann den Musculus
# coracobrachialis und verläuft schräg zwischen dem Musculus biceps brachii und dem Musculus brachialis von der medialen
# zur lateralen Seite des Oberarms“ (DocCheck, Nervus musculocutaneus); „nach Verlassen des Fasciculus lateralis“
# (Wikipedia). Gemessen: Er beginnt frei bei (-175, 1310, -9) mitten im Caput breve und steckt bis Höhe 1265 im M. biceps.
# Den M. coracobrachialis durchbohrt in Z-Anatomy der „N. medianus“ (Höhe 1366 bis 1345). Dieses Stück gehört jetzt zum
# N. musculocutaneus; davor schließt es 13 mm an den Fasciculus lateralis an, danach läuft er hinter dem M. biceps, vor
# M. latissimus dorsi, Humerus und M. brachialis, und ist ab 1238 wieder auf seiner Kurve in Z-Anatomy.
MUSCULOCUTANEUS_MEDIANUS = (1367.5, 1359)  # Höhen, zwischen denen die Medianuskurve der Quelle unverändert gilt
MUSCULOCUTANEUS_UNTEN = [
    (-155.5, 1352, -11.8), (-161, 1344, -14.7), (-166, 1337, -17.3), (-170, 1328, -18.9), (-172.3, 1319, -18.8),
    (-173.7, 1310, -19), (-174.4, 1302, -19.2), (-175.9, 1295.8, -19.4), (-179.3, 1287.4, -20.6), (-183.4, 1279.6, -22.2),
    (-187.6, 1272, -23.1), (-191.7, 1264.1, -21.8), (-196.3, 1255.7, -19.4), (-200.1, 1249.9, -19.6),
]
MUSCULOCUTANEUS_AB = 1238

# N. medianus. Quelle: „entspringt aus dem Fasciculus lateralis und dem Fasciculus medialis“, „Seine beiden Ursprungsarme
# umschlingen die Arteria axillaris (sogenannte ‚Medianusschlinge‘) und laufen lateral der Arteria brachialis nach
# distal“ (DocCheck, Nervus medianus); die Gabel liegt „im Bereich der Achselhöhlen“ (DocCheck, Medianusgabel). Gemessen: Er
# beginnt am Fasciculus posterior, hat keine Wurzeln und läuft 9 bis 17 mm neben der Arterie durch M. coracobrachialis und
# M. biceps brachii. In Z-Anatomy gibt es dafür keine andere Kurve; das Stück bis Höhe 1219 ist deshalb neu geführt:
# laterale Wurzel und Stamm vorn-lateral an der Arterie in der Rinne zu M. coracobrachialis und M. biceps, bei 1275 hinter
# den Biceps und lateral hinter die Arterie, wo er sie ab 1215 unterkreuzt (`nervenlage.MEDIANUS`); mediale Wurzel vom
# Fasciculus medialis zwischen A. und V. axillaris hindurch. Darunter alles wie bisher.
WURZEL_LATERAL = [(-136.4, 1371.5, -9.7), (-140, 1364.5, -8), (-143.7, 1356.5, -7.6), (-147, 1348.5, -7.6)]
GABEL = (-149.3, 1341, -7.9)
STAMM = [
    (-151, 1334, -8.8), (-152.7, 1326, -10.4), (-154.8, 1318, -12), (-157.4, 1309, -13), (-160.8, 1301, -13.7),
    (-164.2, 1293.5, -15.2), (-167.5, 1287, -17.7), (-170.7, 1281, -19.3), (-173.2, 1276, -20.8), (-174.6, 1269, -23.7),
    (-175.4, 1262, -26.6), (-176.3, 1254, -28.6), (-177.7, 1246, -29.2), (-179.4, 1237, -29), (-181, 1228, -28.5),
    (-182.2, 1219, -27.7),
]
WURZEL_MEDIAL = [(-133.7, 1358.8, -7.6), (-137.6, 1354, -6.4), (-142, 1349, -6.4), (-146, 1345, -7)]
MEDIANUS_AB = 1211


def _teile_bei(linie: Linie, hoehe: float) -> tuple[Linie, Linie]:
    """Trennt eine absteigende Linie dort, wo sie zuerst unter diese Höhe (mm) kommt; der Schnittpunkt gehört zu beiden."""
    punkte, radien = linie
    unten = np.flatnonzero(punkte[:, 1] < hoehe / 1000)
    if not len(unten) or unten[0] == 0:
        raise ValueError(f"Höhe {hoehe} liegt nicht auf der Kurve, bitte plexuslage.py prüfen")
    k = int(unten[0])
    t = (hoehe / 1000 - punkte[k - 1, 1]) / (punkte[k, 1] - punkte[k - 1, 1])
    ort, dicke = punkte[k - 1] + t * (punkte[k] - punkte[k - 1]), radien[k - 1] + t * (radien[k] - radien[k - 1])
    return (np.vstack([punkte[:k], ort]), np.r_[radien[:k], dicke]), (np.vstack([ort, punkte[k:]]), np.r_[dicke, radien[k:]])


def _fuehre(weg: list, seite: str, rest: Linie | None = None) -> Linie:
    """Neue Strecke durch die Punkte (mm, rechts), mit `rest` ohne Knick in den Rest der Kurve aus der Quelle."""
    if rest is None:
        punkte = glatt(np.asarray(weg) / 1000, SCHRITT) * _rechts(seite)
        return punkte, np.full(len(punkte), RADIUS / 1000)
    alt = rest[0][:2] * _rechts(seite) * 1000
    punkte = glatt(np.array([*weg, *alt]) / 1000, SCHRITT) * _rechts(seite)
    radien = np.linspace(RADIUS / 1000, rest[1][1], len(punkte))
    return np.vstack([punkte, rest[0][2:]]), np.r_[radien, rest[1][2:]]


def _ziehe_ende(linie: Linie, ziel: np.ndarray) -> Linie:
    """Verschiebt das Ende auf `ziel`; der Anfang bleibt, dazwischen nimmt die Verschiebung weich zu."""
    punkte, radien = linie
    weg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(punkte, axis=0), axis=1))]
    t = weg / weg[-1]
    return punkte + (t * t * (3 - 2 * t))[:, None] * (ziel - punkte[-1]), radien


def fuehre_plexus(name: str, hole: Callable[[str], list[Linie]]) -> list[Linie]:
    """Kurventeile eines Z-Anatomy-Objekts im richtig verbundenen Plexus brachialis; andere Objekte unverändert.

    `hole` liefert zu einem Objektnamen die Kurventeile mit den Korrekturen aus `nervenlage.py`."""
    basis, _, seite = name.rpartition(".")
    eigene = hole(name)
    teil = lambda objekt, nummer=0: hole(f"{objekt}.{seite}")[nummer]  # noqa: E731
    mm = lambda punkte: punkte * _rechts(seite) * 1000  # noqa: E731
    posterior = "Posterior cord of brachial plexus"
    if basis == "Anterior division of middle trunk of brachial plexus":
        return [*eigene, _fasciculus_lateralis(teil("Axillary nerve"), seite)]
    if basis == "Anterior division of inferior trunk of brachial plexus":
        return [*eigene, _teile_bei(teil("Ulnar nerve", 1), MEDIALIS_ENDE)[0]]
    if basis == "Posterior division of inferior trunk of brachial plexus":
        return [_ziehe_ende(eigene[0], teil(posterior)[0][0])]
    if basis == "Ulnar nerve":
        return [eigene[0], _teile_bei(eigene[1], MEDIALIS_ENDE)[1]]
    if basis == "Axillary nerve":
        start = mm(teil(posterior)[0][-1])
        return [_fuehre([start, *AXILLARIS], seite, _teile_bei(eigene[0], AXILLARIS_AB)[1])]
    if basis not in ("Musculocutaneous nerve", "Median nerve"):
        return eigene
    start = mm(_fasciculus_lateralis(teil("Axillary nerve"), seite)[0][-1])
    if basis == "Musculocutaneous nerve":
        oben, unten = MUSCULOCUTANEUS_MEDIANUS
        quelle = mm(teil("Median nerve", 1)[0])
        quelle = quelle[(quelle[:, 1] < oben) & (quelle[:, 1] > unten)]
        weg = [start, *quelle, *MUSCULOCUTANEUS_UNTEN]
        return [_fuehre(weg, seite, _teile_bei(eigene[0], MUSCULOCUTANEUS_AB)[1])]
    medial = mm(_teile_bei(teil("Ulnar nerve", 1), MEDIALIS_ENDE)[0][0][-1])
    return [
        eigene[0],
        _fuehre([start, *WURZEL_LATERAL, GABEL, *STAMM], seite, _teile_bei(eigene[1], MEDIANUS_AB)[1]),
        _fuehre([medial, *WURZEL_MEDIAL, GABEL], seite),
    ]


def _fasciculus_lateralis(axillaris: Linie, seite: str) -> Linie:
    punkte, radien = axillaris
    dicht = glatt(np.c_[punkte, radien][[0, *range(3, len(punkte))]], SCHRITT)  # ohne den Haken gleich hinter dem Anfang
    return _teile_bei(verschiebe((dicht[:, :3], dicht[:, 3]), FASCICULUS_LATERALIS, seite), LATERALIS_ENDE)[0]
