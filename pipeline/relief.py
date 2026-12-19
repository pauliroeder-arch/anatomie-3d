"""Relief der Knochen, je Ecke gebacken: Umgebungsverdeckung (AO) und Krümmung.

Beides wird auf dem vollen Netz berechnet (nach dem Glätten, vor gltfpack) und als Ecken-Farbe COLOR_0 gespeichert:

    R = AO         1 = frei, kleiner = verdeckt (Gruben, Foramina, Winkel zwischen Knochenteilen)
    G = Grat       0 bis 1, Wölbung nach außen (Crista, Linea aspera, Spina, Kanten)
    B = Mulde      0 bis 1, Wölbung nach innen (Fossa, Sulcus, Einziehung)

gltfpack behält die Ecken-Werte der übrig bleibenden Punkte, eine Übertragung auf das vereinfachte Netz ist deshalb
nicht nötig. Alles ist deterministisch: feste Strahlenrichtungen, Drehung je Ecke aus dem Index, keine Zufallszahlen.
"""

from __future__ import annotations

import numpy as np
import trimesh

from pipeline.geometrie import kanten

STRAHLEN = 32  # Richtungen je Ecke
REICHWEITE = 0.06  # m: weiter entfernte Flächen verdecken nicht mehr (Hüftpfanne: Radius ~25 mm)
ABSTAND = 4e-4  # m: Strahlen starten so weit vor der Fläche (kein Treffer auf dem eigenen Dreieck)
KRUEMMUNG_MASS = 0.006  # m: ein Krümmungsradius von 6 mm ergibt 1 (vor dem Abflachen), fein
KRUEMMUNG_GROB = 0.02  # m: dasselbe für die grobe Lage (Radius 20 mm), die große Wölbungen und Mulden erfasst
GLAETTUNG_AO = 2  # Durchgänge, jeder mittelt die Ecke mit dem Schnitt ihrer Nachbarn
GLAETTUNG_KRUEMMUNG = 3  # fein: Radius der Nachbarschaft etwa 5 mm
GLAETTUNG_GROB = 14  # grob: etwa 10 mm
BLOCK = 200_000  # Strahlen je Aufruf an embree


def _nachbarn(punkte: int, dreiecke: np.ndarray):
    a, b = kanten(dreiecke).T
    grad = np.bincount(a, minlength=punkte) + np.bincount(b, minlength=punkte)
    return a, b, np.maximum(grad, 1)


def _glaetten(werte: np.ndarray, a: np.ndarray, b: np.ndarray, grad: np.ndarray, durchgaenge: int) -> np.ndarray:
    """Jede Ecke zur Hälfte auf den Schnitt ihrer Nachbarn (Laplace-Glättung), `werte`: (n,)."""
    w = np.asarray(werte, dtype=np.float64)
    for _ in range(durchgaenge):
        summe = np.bincount(a, weights=w[b], minlength=len(w)) + np.bincount(b, weights=w[a], minlength=len(w))
        w = 0.5 * w + 0.5 * summe / grad
    return w


def _richtungen(normalen: np.ndarray) -> np.ndarray:
    """(n, STRAHLEN, 3): kosinusverteilte Richtungen in der Halbkugel um jede Normale. Die Spirale ist fest, ihre
    Drehung um die Normale kommt aus dem Index der Ecke (goldener Schnitt): kein Muster über benachbarte Ecken."""
    k = np.arange(STRAHLEN)
    r = np.sqrt((k + 0.5) / STRAHLEN)
    phi = k * 2.399963229728653
    n = len(normalen)
    drehung = 2 * np.pi * np.mod(np.arange(n) * 0.6180339887498949, 1.0)
    ang = phi[None, :] + drehung[:, None]
    lokal = np.stack([r * np.cos(ang), r * np.sin(ang), np.broadcast_to(np.sqrt(1 - r**2), ang.shape)], axis=-1)
    hilfe = np.where((np.abs(normalen[:, [0]]) < 0.9), np.array([[1.0, 0, 0]]), np.array([[0, 1.0, 0]]))
    t1 = np.cross(normalen, hilfe)
    laenge = np.linalg.norm(t1, axis=1, keepdims=True)
    t1 = np.divide(t1, laenge, out=np.zeros_like(t1), where=laenge > 0)  # Normale 0 (loser Punkt): Richtung 0, kein Treffer
    t2 = np.cross(normalen, t1)
    return lokal[..., 0:1] * t1[:, None] + lokal[..., 1:2] * t2[:, None] + lokal[..., 2:3] * normalen[:, None]


def umgebungsverdeckung(punkte: np.ndarray, dreiecke: np.ndarray, normalen: np.ndarray, reichweite: float = REICHWEITE) -> np.ndarray:
    """AO je Ecke, 0 (ganz verdeckt) bis 1 (frei). Strahlen bis `reichweite` (Vorgabe REICHWEITE); ein Treffer verdeckt um so mehr, je
    näher er liegt (1 − Abstand / REICHWEITE). Rohwerte rauschen leicht, darum folgt eine kurze Glättung."""
    from trimesh.ray.ray_pyembree import RayMeshIntersector  # embreex

    netz = trimesh.Trimesh(vertices=punkte, faces=dreiecke, process=False)
    sucher = RayMeshIntersector(netz, scale_to_box=False)
    richtungen = _richtungen(normalen)
    start = punkte + ABSTAND * normalen
    verdeckt = np.zeros(len(punkte))
    bis = max(1, BLOCK // STRAHLEN)
    for i in range(0, len(punkte), bis):
        s = slice(i, i + bis)
        n = len(start[s])
        ursprung = np.repeat(start[s], STRAHLEN, axis=0)
        richtung = richtungen[s].reshape(-1, 3)
        ort, welcher, _ = sucher.intersects_location(ursprung, richtung, multiple_hits=False)
        gewicht = np.zeros(n * STRAHLEN)
        if len(welcher):
            abstand = np.linalg.norm(ort - ursprung[welcher], axis=1)
            gewicht[welcher] = np.clip(1.0 - abstand / reichweite, 0.0, 1.0)
        verdeckt[s] = gewicht.reshape(n, STRAHLEN).mean(axis=1)
    verdeckt[np.linalg.norm(normalen, axis=1) == 0] = 0.0
    a, b, grad = _nachbarn(len(punkte), dreiecke)
    return np.clip(1.0 - _glaetten(verdeckt, a, b, grad, GLAETTUNG_AO), 0.0, 1.0)


def kruemmung(punkte: np.ndarray, dreiecke: np.ndarray, normalen: np.ndarray) -> np.ndarray:
    """Mittlere Krümmung je Ecke als Maß ohne Einheit: aus der Normalenabweichung entlang der Kanten
    ((nᵢ − nⱼ)·(pᵢ − pⱼ) / |pᵢ − pⱼ|², für eine Kugel 1/Radius), über die Ringe der Nachbarschaft geglättet, mal
    KRUEMMUNG_MASS. Positiv: nach außen gewölbt (Grat), negativ: Mulde. Danach tanh, damit Ausreißer nicht überstrahlen."""
    a, b, grad = _nachbarn(len(punkte), dreiecke)
    d = punkte[a] - punkte[b]
    k = np.einsum("ij,ij->i", normalen[a] - normalen[b], d) / np.maximum(np.einsum("ij,ij->i", d, d), 1e-18)
    summe = np.bincount(a, weights=k, minlength=len(punkte)) + np.bincount(b, weights=k, minlength=len(punkte))
    roh = summe / grad
    fein = _glaetten(roh, a, b, grad, GLAETTUNG_KRUEMMUNG)
    grob = _glaetten(fein, a, b, grad, GLAETTUNG_GROB - GLAETTUNG_KRUEMMUNG)
    return np.clip(0.7 * np.tanh(fein * KRUEMMUNG_MASS) + 0.5 * np.tanh(grob * KRUEMMUNG_GROB), -1.0, 1.0)


def relief(punkte: np.ndarray, dreiecke: np.ndarray, normalen: np.ndarray) -> np.ndarray:
    """(n, 3) in 0 bis 1: AO, Grat, Mulde (siehe Modulkopf)."""
    k = kruemmung(punkte, dreiecke, normalen)
    return np.stack([umgebungsverdeckung(punkte, dreiecke, normalen), np.clip(k, 0, 1), np.clip(-k, 0, 1)], axis=1)
