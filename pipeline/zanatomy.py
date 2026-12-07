"""Z-Anatomy-Regeln: Weltgeometrie der Objekte und die Achsen der App.

Liest Startup.blend nur als Daten (über `BlendFile`); nichts aus der Datei wird ausgeführt.
"""

from __future__ import annotations

import math

import numpy as np

from pipeline.blendfile import BlendFile

# Blender: z oben, Körpervorderseite −y. App (glTF): y oben, Vorderseite +z, rechte Körperseite −x.
APP_AUS_BLENDER = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], dtype=np.float64)


def _kante(a: int, b: int) -> tuple[int, int]:
    return (a, b) if a < b else (b, a)


def faecher(polygone: list[list[int]], punkte: np.ndarray) -> np.ndarray:
    """Polygone als Fächer in Dreiecke, der Umlaufsinn bleibt: [a, b, c, d] → [a, b, c], [a, c, d].

    Fächerecke ist die Ecke mit den kürzesten Diagonalen, unter denen, deren Diagonalen weder Kante eines
    Polygons noch schon gewählte Diagonale sind. Z-Anatomy hat Zeltecken (zwei Polygone teilen um eine Ecke
    zwei Kanten); ein Fächer um die jeweils erste Ecke legte dort dieselbe Diagonale in beide Polygone.
    """
    lage = punkte.tolist()
    belegt = {_kante(poly[i - 1], poly[i]) for poly in polygone for i in range(len(poly))}
    dreiecke = []
    for poly in polygone:
        n = len(poly)
        bester = None
        for start in range(n if n > 3 else 1):
            ring = poly[start:] + poly[:start]
            diagonalen = [_kante(ring[0], ring[i]) for i in range(2, n - 1)]
            wert = (any(d in belegt for d in diagonalen), sum(math.dist(lage[a], lage[b]) for a, b in diagonalen))
            if bester is None or wert < bester[0]:
                bester = (wert, ring, diagonalen)
        _, ring, diagonalen = bester
        belegt.update(diagonalen)
        dreiecke.extend((ring[0], ring[i], ring[i + 1]) for i in range(1, n - 1))
    return np.array(dreiecke, dtype=np.int32).reshape(-1, 3)


def weltgeometrie(bf: BlendFile, objektname: str) -> tuple[np.ndarray, np.ndarray]:
    """Punkte in App-Koordinaten (Meter) und Dreiecke eines Objekts, Flächen nach außen."""
    objekt = bf.objekte()[objektname]
    netz = bf.mesh(objekt)
    if netz is None:
        raise ValueError(f"{objektname}: kein Netz")
    welt = objekt.welt
    punkte = (netz.punkte @ welt[:3, :3].T + welt[:3, 3]) @ APP_AUS_BLENDER.T
    dreiecke = faecher(netz.polygone, punkte)
    if np.linalg.det(welt[:3, :3]) < 0:  # gespiegelt (linke Seite): Umlaufsinn umkehren
        dreiecke = np.ascontiguousarray(dreiecke[:, ::-1])
    return punkte, dreiecke
