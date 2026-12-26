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
# ebenso DocCheck, Vena iliaca communis). Anfang: „von Höhe des Iliosakralgelenkes aufwärts in Richtung der Körpermitte“
# (Wikipedia, Vena iliaca communis). Gemessen: In Z-Anatomy laufen beide Venen bis Höhe 1031 (Oberrand L4) ineinander,
# der Körper von L5 reicht von 958 bis 999; aus V. iliaca externa und interna entstehen sie erst bei 981 vor L5, das
# Iliosakralgelenk reicht aber nur bis 967. Ab 960 berühren sich externa und interna. Neu: Vereinigung bei 994, Anfang bei
# 960. Rechts bleibt der Verlauf der Quelle, nur die Namensgrenzen rücken; links zieht die Vene ab 960 schräger dorthin.
# Echte Koordinaten (nicht gespiegelt), denn die Hohlvene gibt es nur einmal.
VEREINIGUNG, ILIACA_ANFANG = 994, 960
ILIACA_LINKS = [(21.5, 968.5, 8.7), (13.5, 976.5, 14.3), (4, 983.3, 19), (-5.5, 988.8, 20)]

# Rumpfgefäße, die in Z-Anatomy ineinanderstecken (Vene und Arterie decken sich ein Stück weit). Echte Koordinaten in mm.
# A. mesenterica superior, V. renalis sinistra: Zwischen Arterie und Aorta liegt die linke Nierenvene (DocCheck, Arteria
# mesenterica superior; Vena renalis). Gemessen: Der Spalt ist auf Höhe 1106 nur 0,4 mm weit, die Vene 7,6 mm dick; sie
# steckt 4,2 mm in der Aorta und 2,4 mm in der Arterie. Neu: Arterie dort 4 mm weiter vorn, die Vene im Spalt 4,4 mm dick.
# V. mesenterica superior: „schmiegt sich von rechts an die gleichnamige Arteria“ (DocCheck). Gemessen: Auf Höhe 1110 bis
# 1125 decken sich beide. Neu: bis 5,5 mm weiter rechts. Spalten: Höhe, nach rechts, nach vorn.
MESENTERICA_ARTERIE = [(1125, 0, 0), (1115, 0, 3), (1106, 0, 4.2), (1100, 0, 2.2), (1095, 0, 0)]
MESENTERICA_VENE = [(1147, 0, 0), (1138, 3, 0), (1128, 5, 0), (1118, 5.5, 0), (1108, 4.5, 0), (1098, 2, 0), (1088, 0, 0)]
RENALIS_LINKS = [  # x, y, z, Radius
    (-6.4, 1104.7, 29.5, 3.4), (-2, 1105.5, 32.8, 2.4), (3, 1106.2, 34, 2.2), (8, 1106.8, 34, 2.2), (13, 1107.3, 32.4, 2.3),
    (17.5, 1107.8, 28.8, 2.7),
]
# V. splenica: Die Arterie wird „kaudal von der gleichnamigen Vena splenica begleitet“ (DocCheck, Arteria splenica).
# Gemessen: Von x 8 bis 35 stecken beide bis 3,1 mm ineinander. Neu: die Vene dort bis 5,5 mm tiefer. Spalten: x, nach oben.
SPLENICA = [(0, 0), (8, -4), (15, -5), (22, -5.5), (30, -4), (40, -1.5), (50, 0)]
# A. thoracodorsalis: „zieht gemeinsam mit … dem Nervus thoracodorsalis zwischen der seitlichen Brustwand und dem Musculus
# latissimus dorsi nach kaudal“ (DocCheck). Gemessen: Sie endet auf Höhe 1276, 20 mm vor dem Nerv und 13 mm vor dem Muskel.
# Neu: ab dort 2 bis 4 mm neben dem seitlichen Ast des Nervs weiter bis Höhe 1230.
THORACODORSALIS = [(-141.5, 1267, -42), (-141.5, 1258, -47), (-137.5, 1249, -48), (-133, 1239, -50.5), (-129, 1230, -53)]

# A. circumflexa scapulae: durch die mediale Achsellücke, „Lateral: Musculus triceps brachii, Caput longum“ (DocCheck,
# Achsellücke). Gemessen: Zwischen Höhe 1345 und 1349 steckt die Mittellinie bis 2,1 mm im Caput longum. Neu: unter dem Ansatz des
# Caput longum medial an ihm vorbei und am Rand der Scapula unter dem M. teres minor wieder hoch auf den Verlauf der Quelle. Der
# Weg ist der freieste, den eine Suche im 1-mm-Raster zwischen den Muskeln und der Scapula findet.
CIRCUMFLEXA_SCAPULAE = [
    (-142.2, 1344.1, -45.2), (-140.4, 1341.4, -49), (-138.2, 1339.2, -52), (-137.1, 1338.1, -55), (-137, 1338.2, -57.9),
    (-137.3, 1340.1, -59.6), (-137.8, 1343, -58.7), (-138.8, 1346, -57.3), (-139.3, 1349, -56.2), (-138.4, 1352, -55.8),
    (-138.8, 1355, -55.1), (-139.3, 1357.9, -54),
]


def verschiebe_quer(linie: Linie, tabelle) -> Linie:
    """Hebt oder senkt Punkte je nach x: Zeilen (x, nach oben) in mm, dazwischen gerade, außerhalb nichts."""
    t = np.asarray(tabelle, dtype=float) / 1000
    return linie[0] + np.c_[np.zeros(len(linie[0])), np.interp(linie[0][:, 0], t[:, 0], t[:, 1], left=0, right=0), np.zeros(len(linie[0]))], linie[1]


def _naechster(punkt: np.ndarray, ziel: list[Linie]) -> np.ndarray:
    """Der Punkt auf den Mittellinien von `ziel`, der `punkt` am nächsten liegt."""
    beste, ort = np.inf, None
    for q, _ in ziel:
        s = q[1:] - q[:-1]
        t = np.clip(((punkt - q[:-1]) * s).sum(axis=1) / np.maximum((s * s).sum(axis=1), 1e-18), 0, 1)
        fuss = q[:-1] + t[:, None] * s
        d = np.linalg.norm(fuss - punkt, axis=1)
        if d.min() < beste:
            beste, ort = d.min(), fuss[d.argmin()]
    return ort


def reiche_bis(linie: Linie, ziel: list[Linie]) -> Linie:
    """Verlängert das Ende, das dem Zielgefäß näher liegt, bis auf dessen Mittellinie (kleine Lücken der Quelle)."""
    p, r = linie
    orte = [_naechster(p[i], ziel) for i in (0, -1)]
    vorn = np.linalg.norm(orte[0] - p[0]) <= np.linalg.norm(orte[1] - p[-1])
    return (np.vstack([orte[0], p]), np.r_[r[0], r]) if vorn else (np.vstack([p, orte[1]]), np.r_[r, r[-1]])


def ziehe_ende(linie: Linie, ziel: list[Linie], laenge: float = 0.02) -> Linie:
    """Biegt das Ende, das dem Zielgefäß näher liegt, auf dessen Mittellinie; nach `laenge` ist die Linie wie vorher."""
    p, r = linie
    wege = [_naechster(p[i], ziel) - p[i] for i in (0, -1)]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    vorn = np.linalg.norm(wege[0]) <= np.linalg.norm(wege[1])
    t = np.clip(1 - (s if vorn else s[-1] - s) / laenge, 0, 1)
    return p + (t * t * (3 - 2 * t))[:, None] * wege[0 if vorn else 1], r


def _entwirre_rumpf(aus: dict[str, list[Linie]]) -> None:
    if "a-mesenterica-superior" in aus:
        haupt, *rest = aus["a-mesenterica-superior"]
        aus["a-mesenterica-superior"] = [verschiebe(haupt, MESENTERICA_ARTERIE, "r"), *rest]
    if "v-mesenterica-superior" in aus:
        aus["v-mesenterica-superior"] = [verschiebe(l, MESENTERICA_VENE, "r") for l in aus["v-mesenterica-superior"]]
    if "v-renalis-l" in aus:
        p, r = _teile(aus, "v-renalis-l", 1)[0]
        a, b = int(np.abs(p[:, 0] + 0.0088).argmin()), int(np.abs(p[:, 0] - 0.0209).argmin())
        ecken = np.vstack([np.c_[p, r][a - 1:a + 1], np.asarray(RENALIS_LINKS) / 1000, np.c_[p, r][b:b + 2]])
        neu = np.vstack([np.c_[p, r][:a - 1], glatt(ecken, SCHRITT), np.c_[p, r][b + 2:]])
        aus["v-renalis-l"] = [(neu[:, :3], neu[:, 3])]
    if "v-splenica" in aus:
        haupt, *rest = aus["v-splenica"]
        aus["v-splenica"] = [verschiebe_quer(haupt, SPLENICA), *rest]
        if "v-mesenterica-inferior" in aus:
            aus["v-mesenterica-inferior"] = [ziehe_ende(l, aus["v-splenica"]) for l in aus["v-mesenterica-inferior"]]


def _ergaenze_seite(aus: dict[str, list[Linie]], seite: str) -> None:
    if (k := f"a-thoracodorsalis-{seite}") in aus:
        p, r = _teile(aus, k, 1)[0]
        weg, dicke = neuer_weg([*(p[-2:] * _rechts(seite) * 1000), *THORACODORSALIS], (r[-1] * 1000, r[-1] * 1000), seite)
        aus[k] = [(np.vstack([p[:-2], weg]), np.r_[r[:-2], dicke])]
    if (k := f"a-circumflexa-scapulae-{seite}") in aus:
        p, r = _teile(aus, k, 1)[0]
        q = p * _rechts(seite) * 1000
        a, b = (int(np.linalg.norm(q - ort, axis=1).argmin()) for ort in ((-141.9, 1346.5, -39.7), (-140, 1360, -52.7)))
        if not 0 < a < b < len(q) - 1:
            raise ValueError(f"{k}: Verlauf anders als erwartet, bitte gefaesslage.py prüfen")
        neu = glatt(np.vstack([q[a - 1:a + 1], CIRCUMFLEXA_SCAPULAE, q[b:b + 2]]), 1.0)
        neu = np.vstack([q[:a - 1], neu, q[b + 2:]]) / 1000 * _rechts(seite)
        aus[k] = [(neu, np.full(len(neu), float(np.median(r))))]
    # Lücken der Quelle: 2,1 mm am Leistenband, 1,7 mm zwischen den beiden Aa. circumflexae humeri.
    for kind, ziel in (("a-epigastrica-inferior", "a-iliaca-externa"), ("a-circumflexa-humeri-anterior", "a-circumflexa-humeri-posterior")):
        kind, ziel = f"{kind}-{seite}", f"{ziel}-{seite}"
        if kind in aus and ziel in aus:
            nah = min(range(len(aus[kind])), key=lambda i: min(
                np.linalg.norm(_naechster(aus[kind][i][0][j], aus[ziel]) - aus[kind][i][0][j]) for j in (0, -1)))
            aus[kind] = [reiche_bis(l, aus[ziel]) if i == nah else l for i, l in enumerate(aus[kind])]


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
    if {"v-cava-inferior", *(f"v-iliaca-{n}-{s}" for n in ("externa", "communis") for s in "rl")} <= linien.keys():
        _vereinige_iliacae(aus)
    _entwirre_rumpf(aus)
    for seite in ("r", "l"):
        _ergaenze_seite(aus, seite)
    return aus


def _teile_bei(linie: Linie, hoehe: float) -> tuple[Linie, Linie]:
    """Trennt eine aufsteigende Linie genau auf dieser Höhe (mm); der Schnittpunkt gehört zu beiden Stücken."""
    punkte, radien = linie
    k = int(np.flatnonzero(punkte[:, 1] < hoehe / 1000)[-1]) + 1
    t = (hoehe / 1000 - punkte[k - 1, 1]) / (punkte[k, 1] - punkte[k - 1, 1])
    ort, dicke = punkte[k - 1] + t * (punkte[k] - punkte[k - 1]), radien[k - 1] + t * (radien[k] - radien[k - 1])
    return (np.vstack([punkte[:k], ort]), np.r_[radien[:k], dicke]), (np.vstack([ort, punkte[k:]]), np.r_[dicke, radien[k:]])


def _verbinde(a: Linie, b: Linie) -> Linie:
    return np.vstack([a[0], b[0][1:]]), np.r_[a[1], b[1][1:]]


def _vereinige_iliacae(aus: dict[str, list[Linie]]) -> None:
    """V. iliaca communis von `ILIACA_ANFANG` bis `VEREINIGUNG`, ab dort V. cava inferior; Dicke an jeder Naht gleich."""
    brust, bauch = _teile(aus, "v-cava-inferior", 2)
    rechts, oben = _teile_bei(_teile(aus, "v-iliaca-communis-r", 1)[0], VEREINIGUNG)
    aus["v-cava-inferior"] = [brust, _verbinde(oben, bauch)]
    externa, anfang = _teile_bei(_teile(aus, "v-iliaca-externa-r", 1)[0], ILIACA_ANFANG)
    aus["v-iliaca-externa-r"], aus["v-iliaca-communis-r"] = [externa], [_verbinde(anfang, rechts)]
    externa, _ = _teile_bei(_teile(aus, "v-iliaca-externa-l", 1)[0], ILIACA_ANFANG)
    vorlauf = externa[0][int(np.abs(externa[0][:, 1] - (ILIACA_ANFANG - 8) / 1000).argmin())]  # gibt die Richtung vor
    weg = glatt(np.vstack([vorlauf, externa[0][-1], np.array(ILIACA_LINKS) / 1000, oben[0][0]]), SCHRITT)
    weg = weg[int(np.linalg.norm(weg - externa[0][-1], axis=1).argmin()):]
    aus["v-iliaca-externa-l"] = [externa]
    aus["v-iliaca-communis-l"] = [(weg, np.linspace(externa[1][-1], oben[1][0], len(weg)))]
