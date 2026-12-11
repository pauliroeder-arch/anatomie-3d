"""Geometrie der Netze: Kanten, Glättung durch Loop-Unterteilung, Normalen, Volumen, Schnitte und Löcher."""

from __future__ import annotations

import numpy as np
from trimesh.remesh import subdivide_loop


def kanten(dreiecke: np.ndarray) -> np.ndarray:
    """Jede Kante einmal, als (a, b) mit a < b."""
    alle = np.concatenate([dreiecke[:, [0, 1]], dreiecke[:, [1, 2]], dreiecke[:, [2, 0]]])
    return np.unique(np.sort(alle, axis=1), axis=0)


def bereinigen(punkte: np.ndarray, dreiecke: np.ndarray, *je_punkt: np.ndarray) -> tuple[np.ndarray, ...]:
    """Ohne entartete und doppelte Flächen (die erste bleibt), ohne überzählige Flächen an Kanten mit mehr
    als zwei Flächen (die kleinste fällt weg, bis zwei übrig sind) und ohne lose Punkte.

    `je_punkt`: weitere Werte je Punkt (z. B. der Sehnenanteil); sie kommen hinter Punkten und Dreiecken
    zurück, mit denselben Punkten ausgewählt."""
    d = dreiecke[(dreiecke[:, 0] != dreiecke[:, 1]) & (dreiecke[:, 1] != dreiecke[:, 2]) & (dreiecke[:, 0] != dreiecke[:, 2])]
    _, erste = np.unique(np.sort(d, axis=1), axis=0, return_index=True)
    d = _hoechstens_zwei_je_kante(punkte, d[np.sort(erste)])
    benutzt = np.unique(d)
    neu = np.full(len(punkte), -1, dtype=np.int64)
    neu[benutzt] = np.arange(len(benutzt))
    return (punkte[benutzt], neu[d].astype(np.int32), *(np.asarray(w)[benutzt] for w in je_punkt))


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


def signiertes_volumen(punkte: np.ndarray, dreiecke: np.ndarray) -> float:
    """Signiertes Volumen eines geschlossenen Netzes: positiv, wenn die Flächen nach außen zeigen."""
    e = punkte[dreiecke]
    return float(np.einsum("ij,ij->i", e[:, 0], np.cross(e[:, 1], e[:, 2])).sum() / 6.0)


def unterhalb(punkte: np.ndarray, dreiecke: np.ndarray, y: float) -> tuple[np.ndarray, np.ndarray]:
    """Nur die Dreiecke, deren Ecken alle unter `y` liegen, ohne lose Punkte."""
    d = dreiecke[(punkte[dreiecke][:, :, 1] < y).all(axis=1)]
    benutzt = np.unique(d)
    neu = np.full(len(punkte), -1, dtype=np.int64)
    neu[benutzt] = np.arange(len(benutzt))
    return punkte[benutzt], neu[d].astype(np.int32).reshape(-1, 3)


def loecher_schliessen(punkte: np.ndarray, dreiecke: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Jeden Randring als Fächer um seinen Schwerpunkt schließen, im Umlaufsinn der Nachbarflächen."""
    gerichtet = np.concatenate([dreiecke[:, [0, 1]], dreiecke[:, [1, 2]], dreiecke[:, [2, 0]]]).tolist()
    vorhanden = {(a, b) for a, b in gerichtet}
    weiter: dict[int, list[int]] = {}
    for a, b in gerichtet:
        if (b, a) not in vorhanden:  # Randkante a → b: das Loch läuft b → a
            weiter.setdefault(b, []).append(a)
    neue_punkte: list[np.ndarray] = []
    neue_dreiecke: list[list[int]] = []
    while weiter:
        start = next(iter(weiter))
        ring, v = [start], start
        while v in weiter:
            naechster = weiter[v].pop()
            if not weiter[v]:
                del weiter[v]
            if naechster == start:
                break
            ring.append(naechster)
            v = naechster
        if len(ring) < 3:
            continue
        mitte = len(punkte) + len(neue_punkte)
        neue_punkte.append(punkte[ring].mean(axis=0))
        neue_dreiecke += [[ring[i], ring[(i + 1) % len(ring)], mitte] for i in range(len(ring))]
    if not neue_punkte:
        return punkte, dreiecke
    return (
        np.vstack([punkte, np.array(neue_punkte)]),
        np.vstack([dreiecke, np.array(neue_dreiecke, dtype=dreiecke.dtype)]),
    )


def einruecken(punkte: np.ndarray, dreiecke: np.ndarray, abstand: float) -> np.ndarray:
    """Punkte um `abstand` gegen ihre Normale verschoben (nach innen, wenn die Flächen nach außen zeigen)."""
    return punkte - abstand * punktnormalen(punkte, dreiecke)


def glaetten(punkte: np.ndarray, dreiecke: np.ndarray, stufen: int) -> tuple[np.ndarray, np.ndarray]:
    if stufen <= 0:
        return punkte, dreiecke
    p, d = subdivide_loop(punkte, dreiecke, iterations=stufen)
    return np.asarray(p, dtype=np.float64), np.asarray(d, dtype=np.int32)


def _naechste_auf_strecke(a: np.ndarray, b: np.ndarray, q: np.ndarray) -> np.ndarray:
    ab = b - a
    laenge2 = np.einsum("ij,ij->i", ab, ab)
    t = np.divide(np.einsum("ij,ij->i", q - a, ab), laenge2, out=np.zeros(len(a)), where=laenge2 > 0)
    return a + np.clip(t, 0.0, 1.0)[:, None] * ab


def naechster_oberflaechenpunkt(punkte: np.ndarray, dreiecke: np.ndarray, q: np.ndarray) -> tuple[np.ndarray, float]:
    """Der Punkt der Dreiecksfläche, der q am nächsten liegt, und sein Abstand (Einheit der Punkte)."""
    q = np.asarray(q, dtype=np.float64)
    a, b, c = (np.asarray(punkte, dtype=np.float64)[dreiecke[:, i]] for i in range(3))
    n = np.cross(b - a, c - a)
    nn = np.einsum("ij,ij->i", n, n)
    t = np.divide(np.einsum("ij,ij->i", q - a, n), nn, out=np.zeros(len(a)), where=nn > 0)
    lot = q - t[:, None] * n  # Fußpunkt in der Ebene des Dreiecks
    innen = nn > 0
    for u, v in ((a, b), (b, c), (c, a)):
        innen &= np.einsum("ij,ij->i", np.cross(v - u, lot - u), n) >= 0
    raender = np.stack([_naechste_auf_strecke(u, v, q) for u, v in ((a, b), (b, c), (c, a))])
    rand = raender[np.argmin(np.linalg.norm(raender - q, axis=2), axis=0), np.arange(len(a))]
    naechste = np.where(innen[:, None], lot, rand)
    abstand = np.linalg.norm(naechste - q, axis=1)
    i = int(np.argmin(abstand))
    return naechste[i], float(abstand[i])


# App-Achsen: y oben, Vorderseite +z, rechte Körperseite −x
RICHTUNG_ACHSE = {"oben": (1, 1.0), "unten": (1, -1.0), "vorne": (2, 1.0), "hinten": (2, -1.0), "rechts": (0, -1.0), "links": (0, 1.0)}


def extrem_punkt(punkte: np.ndarray, richtung: str, box: dict | None = None, nahe: tuple | None = None) -> np.ndarray:
    """Der Punkt, der am weitesten in `richtung` liegt – nur unter den Punkten in `box` (Bruchteile der
    Bounding-Box je Achse, z. B. {"y": [0.4, 0.6]}) und im Abstand `nahe` = (Mitte, Radius in m)."""
    punkte = np.asarray(punkte, dtype=np.float64)
    achse, vorzeichen = RICHTUNG_ACHSE[richtung]
    auswahl = np.ones(len(punkte), dtype=bool)
    if box:
        unten, oben = punkte.min(axis=0), punkte.max(axis=0)
        for name, (von, bis) in box.items():
            i = "xyz".index(name)
            anteil = (punkte[:, i] - unten[i]) / (oben[i] - unten[i])
            auswahl &= (anteil >= von) & (anteil <= bis)
    if nahe is not None:
        mitte, radius = nahe
        auswahl &= np.linalg.norm(punkte - np.asarray(mitte), axis=1) <= radius
    if not auswahl.any():
        raise ValueError(f"kein Punkt in box {box} und nahe {nahe}")
    kandidaten = punkte[auswahl]
    return kandidaten[np.argmax(vorzeichen * kandidaten[:, achse])]
