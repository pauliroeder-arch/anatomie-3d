"""Gefäßebene: Stellen, an denen Z-Anatomy ein Gefäß anders führt als die Karte es (mit Quelle) beschreibt.

Jede Korrektur steht hier mit Messung und Beleg. Koordinaten in Millimetern für die rechte Seite (x negativ = rechts,
y = Höhe, z = vorn); links gilt dasselbe gespiegelt, die Quelle ist an diesen Stellen auf 0,1 mm spiegelgleich.
Aus dem Knochen schiebt danach wie bei allen Gefäßen `build_gefaesse.neben_knochen`.
"""

from __future__ import annotations

import numpy as np

Linie = tuple[np.ndarray, np.ndarray]  # Punkte n × 3 und Radien n, beides in m
SCHRITT = 0.0015  # Punktabstand der neu geführten Strecken


def glatt(stuetzen: np.ndarray, schritt: float) -> np.ndarray:
    """Weiche Kurve durch alle Stützpunkte (Catmull-Rom, zentripetal, daher ohne Schlaufen), beliebige Spaltenzahl."""
    p = np.asarray(stuetzen, dtype=float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    aus = [p[1][None]]
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        t = np.r_[0, np.cumsum([np.linalg.norm(q) ** 0.5 for q in (b - a, c - b, d - c)])]
        n = max(2, int(np.ceil(np.linalg.norm(c - b) / schritt)))
        s = np.linspace(t[1], t[2], n + 1)[1:, None]
        misch = lambda u, v, i, j: ((t[j] - s) * u + (s - t[i]) * v) / (t[j] - t[i])  # noqa: E731
        ab, bc, cd = misch(a, b, 0, 1), misch(b, c, 1, 2), misch(c, d, 2, 3)
        aus.append(misch(misch(ab, bc, 0, 2), misch(bc, cd, 1, 3), 1, 2))
    return np.vstack(aus)


def _rechts(seite: str) -> np.ndarray:
    """Faktor zwischen rechten Koordinaten und denen der Seite (links: x gespiegelt)."""
    return np.array([1.0 if seite == "r" else -1.0, 1.0, 1.0])


def _bei(linie: Linie, wert: float, achse: int) -> int:
    """Nummer des Punkts, der auf der Achse am nächsten bei `wert` (m) liegt."""
    return int(np.abs(linie[0][:, achse] - wert).argmin())


def verschiebe(linie: Linie, tabelle: np.ndarray, seite: str) -> Linie:
    """Schiebt Punkte je nach Höhe: Zeilen (Höhe, nach lateral, nach vorn) in mm, dazwischen weich, außerhalb nichts."""
    kurve = glatt(np.asarray(tabelle, dtype=float), 0.5) / 1000
    kurve = kurve[np.argsort(kurve[:, 0])]
    hoehe = linie[0][:, 1]
    lateral, vorn = (np.interp(hoehe, kurve[:, 0], kurve[:, i], left=0, right=0) for i in (1, 2))
    return linie[0] + np.c_[-lateral, np.zeros(len(hoehe)), vorn] * _rechts(seite), linie[1]


def neuer_weg(stuetzen, radien: tuple[float, float], seite: str) -> Linie:
    """Strecke durch die Stützpunkte (mm, rechts); der Radius (mm) geht gleichmäßig vom ersten zum zweiten Wert."""
    punkte = glatt(np.asarray(stuetzen, dtype=float) / 1000, SCHRITT)
    return punkte * _rechts(seite), np.linspace(radien[0], radien[1], len(punkte)) / 1000


# V. jugularis interna. Quelle: „lateral der Arterie“ (DocCheck, Arteria carotis communis); „im Verlauf von dorsal nach
# ventrolateral wechselnd“ (DocCheck, Vena jugularis interna). Gemessen in Z-Anatomy: von Höhe 1480 bis 1535 liegt sie
# 3 bis 5 mm medial und bis 9 mm vor der Arterie und steckt bis 2,7 mm in der A. carotis interna. Lateral der Arterie
# liegt der M. sternocleidomastoideus direkt an, Platz ist dahinter: deshalb oben nach lateral und hinten, nach unten
# weich zurück auf den Verlauf der Quelle. Spalten: Höhe, nach lateral, nach vorn.
JUGULARIS = [
    (1430, 0, 0), (1440, 1, -2), (1450, 4, -5), (1460, 8, -8), (1470, 12, -11), (1480, 14, -12), (1490, 13, -13),
    (1500, 11, -15), (1510, 10, -14), (1520, 9, -12), (1530, 8, -10), (1540, 5, -7.5), (1550, 1.5, -3), (1560, 0, 0),
]

# Namenswechsel A. axillaris → A. brachialis. Quelle: „endet am kaudalen Rand der Sehne des Musculus teres major“
# (DocCheck, Arteria axillaris). Gemessen: Z-Anatomy wechselt bei Höhe 1366, der Unterrand des M. teres major liegt
# hinter der Arterie bei 1294. Der Verlauf bleibt, nur die Grenze rückt.
TERES_UNTERRAND = 1294

# A. profunda brachii. Quelle: „entspringt distal des Unterrandes des Musculus teres major … folgt dabei eng dem Nervus
# radialis im Sulcus radialis … teilt sich etwa auf der Hälfte der Humeruslänge“ (DocCheck, Arteria profunda brachii);
# „Mit der Arteria collateralis radialis verläuft er gemeinsam im Sulcus bicipitalis lateralis“ (DocCheck, Nervus
# radialis). Gemessen: Abgang erst bei 1254, Teilung bei 1193, die Mitte des Humerus liegt bei 1246; Abstand zum Nerv 21
# bis 25 mm. Neu: Abgang bei 1286, 3 bis 5 mm medial neben dem Nerv, Teilung bei 1241; unten weiter wie in der Quelle.
PROFUNDA_STAMM = [(-165, 1286, -22), (-176, 1277, -34), (-187, 1267, -43), (-196, 1256, -46.5), (-201.5, 1241, -49)]
PROFUNDA_RADIALIS = [
    (-201.5, 1241, -49), (-206, 1230, -50.5), (-211, 1216, -51), (-219, 1201.5, -47.5), (-228, 1187.5, -41),
    (-234, 1172, -36.5), (-238.5, 1153, -29), (-240.5, 1138, -25), (-243.5, 1125, -24.5),
]
PROFUNDA_MEDIA = [(-201.5, 1241, -49), (-203.5, 1220, -52), (-208, 1195, -52.5), (-213, 1174, -52)]

# Arcus plantaris profundus. Quelle: „zur Basis des Os metatarsale V. Danach schwenkt sie in den Zwischenraum zwischen der
# Basis der ersten und zweiten Metatarsalknochens, wo sie sich mit dem Ramus plantaris profundus der Arteria dorsalis
# pedis zum Arcus plantaris profundus vereint“ (DocCheck, Arteria plantaris lateralis). Gemessen: Der Bogen liegt in
# Z-Anatomy unter Os cuboideum und Ossa cuneiformia (z 4 bis 18; die Basen I und II beginnen bei 21 und 15) und endet am
# medialen Fußrand; zur A. dorsalis pedis fehlt jede Verbindung. Neu: 1 bis 3 mm unter den Basen V bis II entlang. Zwischen
# den Basen I und II berühren sich die Knochen; erst ab z 34 sind für ein Gefäß 2 bis 3 mm nach jeder Seite frei.
BOGEN = [
    (-103.5, 22.5, -9), (-105, 24, 0), (-104.5, 25, 9), (-101.5, 28, 18), (-97, 33, 25.5), (-92, 37, 30.5),
    (-88, 39.5, 33.5), (-85, 41.5, 35),
]
TIEFER_AST = [(-82.2, 51, 39.5), (-83, 46, 38), (-85, 41.5, 35)]  # davor ein Punkt auf der A. dorsalis pedis bei z 39

# Vereinigung der Vv. iliacae communes. Quelle: „i.d.R. auf Höhe des 5. Lendenwirbelkörpers. Die Vereinigungsstelle liegt auf
# der rechten Seite der Wirbelsäule und hinter der rechten Arteria iliaca communis“ (DocCheck, Vena cava inferior; Höhe
# ebenso DocCheck, Vena iliaca communis). Gemessen: In Z-Anatomy laufen beide Venen bis Höhe 1031 (Oberrand L4)
# ineinander; der Körper von L5 reicht von 958 bis 999. Neu: Vereinigung bei 994. Die rechte Vene behält Verlauf und Dicke
# der Quelle, ihr Stück darüber heißt jetzt V. cava inferior; nur die linke zieht flacher vor L5 dorthin.
# Echte Koordinaten (nicht gespiegelt): die Hohlvene gibt es nur einmal. Der erste Punkt liegt auf der V. iliaca externa.
VEREINIGUNG = 994
ILIACA_LINKS = [(20.2, 975.5, 9.9), (18, 980.7, 12.1), (13.5, 985.5, 16.3), (6, 988.8, 19.3), (-3, 990.8, 20), (-9.5, 992.2, 18.8)]


def _teile(linien: dict, kennung: str, zahl: int) -> list[Linie]:
    if len(linien[kennung]) != zahl:
        raise ValueError(f"{kennung}: {len(linien[kennung])} Kurventeile statt {zahl}, bitte gefaesslage.py prüfen")
    return linien[kennung]


def _weiter(weg: list, rest: Linie, radius: float, seite: str) -> Linie:
    """Neue Strecke (mm, rechts), die ohne Knick in den Rest der alten Linie übergeht."""
    alt = rest[0] * _rechts(seite) * 1000
    neu, r = neuer_weg([*weg, alt[0], alt[1]], (radius, rest[1][1] * 1000), seite)
    return np.vstack([neu, rest[0][2:]]), np.r_[r, rest[1][2:]]


def korrigiere(linien: dict[str, list[Linie]]) -> dict[str, list[Linie]]:
    """Alle Korrekturen auf beiden Seiten; `linien` bleibt unverändert. IDs, die fehlen, werden übergangen."""
    aus = dict(linien)
    for seite in ("r", "l"):
        vene, achsel, arm, tief, sohle, ruecken = (
            f"{name}-{seite}" for name in ("v-jugularis-interna", "a-axillaris", "a-brachialis", "a-profunda-brachii",
                                           "a-plantaris-lateralis", "a-dorsalis-pedis"))
        if vene in linien:
            aus[vene] = [verschiebe(l, JUGULARIS, seite) for l in linien[vene]]
        if achsel in linien and arm in linien:
            (oben, ro), (unten, ru) = _teile(linien, achsel, 1)[0], _teile(linien, arm, 1)[0]
            k = _bei((unten, ru), TERES_UNTERRAND / 1000, 1)
            aus[achsel] = [(np.vstack([oben, unten[1:k + 1]]), np.r_[ro, ru[1:k + 1]])]
            aus[arm] = [(unten[k:], ru[k:])]
        if tief in linien:
            stamm, radial, media = _teile(linien, tief, 3)
            r = stamm[1][0] * 1000, stamm[1][-1] * 1000
            a, b = _bei(radial, 1.110, 1), _bei(media, 1.160, 1)
            aus[tief] = [
                neuer_weg(PROFUNDA_STAMM, r, seite),
                _weiter(PROFUNDA_RADIALIS, (radial[0][a:], radial[1][a:]), r[1], seite),
                _weiter(PROFUNDA_MEDIA, (media[0][b:], media[1][b:]), r[1], seite),
            ]
        if sohle in linien and ruecken in linien:
            hin, bogen = _teile(linien, sohle, 2)
            k = _bei(hin, -0.017, 2)  # bis hierher wie in der Quelle, der letzte Zipfel wich zu weit nach unten aus
            anfang = hin[0][:k] * _rechts(seite) * 1000
            weg, r = neuer_weg([*anfang[-2:], *BOGEN], (hin[1][k - 1] * 1000, bogen[1][-1] * 1000), seite)
            aus[sohle] = [(np.vstack([hin[0][:k - 2], weg]), np.r_[hin[1][:k - 2], r])]
            fuss = _teile(linien, ruecken, 1)[0]
            start = fuss[0][_bei(fuss, 0.039, 2)] * _rechts(seite) * 1000
            aus[ruecken] = [fuss, neuer_weg([start, *TIEFER_AST], (1.1, 1.0), seite)]
    if {"v-cava-inferior", "v-iliaca-communis-r", "v-iliaca-communis-l"} <= linien.keys():
        _vereinige_iliacae(aus)
    return aus


def _vereinige_iliacae(aus: dict[str, list[Linie]]) -> None:
    """Legt den Anfang der V. cava inferior auf die Höhe `VEREINIGUNG`, alle drei Gefäße dort mit gleicher Dicke."""
    punkte, radien = _teile(aus, "v-iliaca-communis-r", 1)[0]
    brust, bauch = _teile(aus, "v-cava-inferior", 2)
    hoehe = VEREINIGUNG / 1000
    k = int(np.searchsorted(punkte[:, 1], hoehe))
    ort = np.array([np.interp(hoehe, punkte[:, 1], punkte[:, i]) for i in range(3)])
    dicke = float(np.interp(hoehe, punkte[:, 1], radien))
    aus["v-iliaca-communis-r"] = [(np.vstack([punkte[:k], ort]), np.r_[radien[:k], dicke])]
    aus["v-cava-inferior"] = [brust, (np.vstack([ort, punkte[k:], bauch[0][1:]]), np.r_[dicke, radien[k:], bauch[1][1:]])]
    links = glatt(np.vstack([np.array(ILIACA_LINKS) / 1000, ort]), SCHRITT)
    links = links[int(np.linalg.norm(links - np.array(ILIACA_LINKS[1]) / 1000, axis=1).argmin()):]
    aus["v-iliaca-communis-l"] = [(links, np.linspace(_teile(aus, "v-iliaca-communis-l", 1)[0][1][-1], dicke, len(links)))]
