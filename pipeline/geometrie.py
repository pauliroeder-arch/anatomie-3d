"""Geometrie der Knochen: mittlere Kantenlänge und Glättung durch Loop-Unterteilung."""

from __future__ import annotations

import numpy as np
from trimesh.remesh import subdivide_loop


def kanten(dreiecke: np.ndarray) -> np.ndarray:
    """Jede Kante einmal, als (a, b) mit a < b."""
    alle = np.concatenate([dreiecke[:, [0, 1]], dreiecke[:, [1, 2]], dreiecke[:, [2, 0]]])
    return np.unique(np.sort(alle, axis=1), axis=0)


def bereinigen(punkte: np.ndarray, dreiecke: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Ohne entartete und doppelte Flächen (die erste bleibt), ohne überzählige Flächen an Kanten mit mehr
    als zwei Flächen (die kleinste fällt weg, bis zwei übrig sind) und ohne lose Punkte."""
    d = dreiecke[(dreiecke[:, 0] != dreiecke[:, 1]) & (dreiecke[:, 1] != dreiecke[:, 2]) & (dreiecke[:, 0] != dreiecke[:, 2])]
    _, erste = np.unique(np.sort(d, axis=1), axis=0, return_index=True)
    d = _hoechstens_zwei_je_kante(punkte, d[np.sort(erste)])
    benutzt = np.unique(d)
    neu = np.full(len(punkte), -1, dtype=np.int64)
    neu[benutzt] = np.arange(len(benutzt))
    return punkte[benutzt], neu[d].astype(np.int32)


def _hoechstens_zwei_je_kante(punkte: np.ndarray, d: np.ndarray) -> np.ndarray:
    groesse = np.linalg.norm(np.cross(punkte[d[:, 1]] - punkte[d[:, 0]], punkte[d[:, 2]] - punkte[d[:, 0]]), axis=1)
    while True:
        alle = np.sort(np.concatenate([d[:, [0, 1]], d[:, [1, 2]], d[:, [2, 0]]]), axis=1)
        _, welche, anzahl = np.unique(alle, axis=0, return_inverse=True, return_counts=True)
        zuviel = np.flatnonzero(anzahl[welche.reshape(-1)] > 2) % len(d)  # Flächen an solchen Kanten
        if len(zuviel) == 0:
            return d
        weg = zuviel[np.argmin(groesse[zuviel])]
        d, groesse = np.delete(d, weg, axis=0), np.delete(groesse, weg)


def mittlere_kante(punkte: np.ndarray, dreiecke: np.ndarray) -> float:
    """Mittlere Kantenlänge in den Einheiten der Punkte (hier Meter)."""
    k = kanten(dreiecke)
    return float(np.linalg.norm(punkte[k[:, 0]] - punkte[k[:, 1]], axis=1).mean())


def stufen_fuer(kante_mm: float) -> int:
    """Wie oft unterteilt wird: feine Netze gar nicht, grobe zweimal. Danach sind die Kanten aller Knochen im
    Mittel höchstens 3,1 mm lang (Hüftbein 6,2 → 3,1); beide Schwellen liegen in Lücken der Kantenlängen."""
    if kante_mm <= 3.1:
        return 0
    if kante_mm <= 6.5:
        return 1
    return 2


def _einheit(v: np.ndarray) -> np.ndarray:
    laenge = np.linalg.norm(v, axis=1, keepdims=True)
    return np.divide(v, laenge, out=np.zeros_like(v), where=laenge > 0)


def punktnormalen(punkte: np.ndarray, dreiecke: np.ndarray) -> np.ndarray:
    """Glatte Normalen je Punkt: Flächennormalen, gewichtet mit dem Winkel des Dreiecks an diesem Punkt."""
    ecken = punkte[dreiecke]
    flaeche = _einheit(np.cross(ecken[:, 1] - ecken[:, 0], ecken[:, 2] - ecken[:, 0]))
    summe = np.zeros((len(punkte), 3))
    for i in range(3):
        u = _einheit(ecken[:, (i + 1) % 3] - ecken[:, i])
        v = _einheit(ecken[:, (i + 2) % 3] - ecken[:, i])
        winkel = np.arccos(np.clip(np.einsum("ij,ij->i", u, v), -1.0, 1.0))
        np.add.at(summe, dreiecke[:, i], flaeche * winkel[:, None])
    return _einheit(summe)


def glaetten(punkte: np.ndarray, dreiecke: np.ndarray, stufen: int) -> tuple[np.ndarray, np.ndarray]:
    if stufen <= 0:
        return punkte, dreiecke
    p, d = subdivide_loop(punkte, dreiecke, iterations=stufen)
    return np.asarray(p, dtype=np.float64), np.asarray(d, dtype=np.int32)
