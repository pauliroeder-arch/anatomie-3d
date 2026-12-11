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


SEHNE = "Tendon"  # Material der Sehnenflächen in Z-Anatomy


def sehnenanteil(bf: BlendFile, objektname: str) -> np.ndarray:
    """Je Punkt (Reihenfolge wie `weltgeometrie`): Anteil der angrenzenden Flächen mit dem Material „Tendon“.

    0 im Muskelbauch, 1 in der Sehne, dazwischen am Übergang. Lose Punkte bekommen 0."""
    objekt = bf.objekte()[objektname]
    netz = bf.mesh(objekt)
    if netz is None:
        raise ValueError(f"{objektname}: kein Netz")
    sehne = np.zeros(len(netz.punkte))
    alle = np.zeros(len(netz.punkte))
    for polygon, material in zip(netz.polygone, bf.flaechenmaterial(objekt), strict=True):
        alle[polygon] += 1
        if material == SEHNE:
            sehne[polygon] += 1
    return np.divide(sehne, alle, out=np.zeros_like(sehne), where=alle > 0)


def linienenden(
    linie_welt: np.ndarray, punkte_lokal: np.ndarray, hooks: list[tuple[np.ndarray, np.ndarray, list[int]]]
) -> np.ndarray:
    """Lage der Linienpunkte in Blender-Welt. Hooks (Kraft 1, ohne Abfall) wirken wie in Blender der Reihe
    nach: ihre Punkte stehen bei ziel_welt @ parentinv @ p_lokal, die übrigen bei linie_welt @ p_lokal."""
    lokal = np.c_[np.asarray(punkte_lokal, dtype=np.float64), np.ones(len(punkte_lokal))]
    zurueck = np.linalg.inv(linie_welt)
    for ziel_welt, parentinv, indizes in hooks:
        lokal[indizes] = lokal[indizes] @ (zurueck @ ziel_welt @ parentinv).T
    return (lokal @ np.asarray(linie_welt).T)[:, :3]


def merkmal_anker(bf: BlendFile, merkmal: str) -> np.ndarray | None:
    """App-Koordinaten des anatomischen Endes (Punkt 1) der Beschriftungslinie `<merkmal>.j` (rechte Seite);
    None, wenn es die Linie nicht gibt. Hooks nur mit voller Kraft und ohne Abfall, sonst ValueError."""
    objekte = bf.objekte()
    linie = objekte.get(f"{merkmal}.j")
    if linie is None:
        return None
    netz = bf.mesh(linie)
    if netz is None or len(netz.punkte) < 2:
        raise ValueError(f"{merkmal}.j: keine Linie")
    hooks = []
    for hook in bf.hooks(linie):
        if hook.kraft != 1.0 or hook.falloff != 0.0:
            raise ValueError(f"{merkmal}.j: Hook mit Kraft {hook.kraft} und Abfall {hook.falloff} wird nicht unterstützt")
        if hook.ziel not in objekte:
            raise ValueError(f"{merkmal}.j: Hook-Ziel „{hook.ziel}“ fehlt")
        hooks.append((objekte[hook.ziel].welt, hook.parentinv, hook.indizes))
    return APP_AUS_BLENDER @ linienenden(linie.welt, netz.punkte, hooks)[1]
