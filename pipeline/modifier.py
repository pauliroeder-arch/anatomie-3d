"""Baut die Z-Anatomy-Modifier der Bänder nach: Skin, Subdivision Surface (Catmull-Clark) und Solidify.

Regeln wie in Blender bei den Einstellungen der Datei: Subdivision mit Randglättung „All“ und mit Edge
Creases (OpenSubdiv: Schärfe = 10 · Crease², sie sinkt je Stufe um 1, unter 1 wird anteilig gemischt),
Solidify einfach mit gefülltem Rand, Skin mit quadratischen Querschnitten. Gerechnet wird in den lokalen
Koordinaten des Objekts, danach folgen wie bei `weltgeometrie` die Weltmatrix und die App-Koordinaten.
"""

from __future__ import annotations

import numpy as np

from pipeline.geometrie import punktnormalen, signiertes_volumen
from pipeline.zanatomy import APP_AUS_BLENDER, faecher, weltgeometrie

UNENDLICH = float("inf")


def _schluessel(a: int, b: int) -> tuple[int, int]:
    return (a, b) if a < b else (b, a)


def _regel(anzahl_scharf: int) -> str:
    """OpenSubdiv: bis eine scharfe Kante glatt (Dart), genau zwei Falte, mehr Ecke."""
    if anzahl_scharf < 2:
        return "glatt"
    return "falte" if anzahl_scharf == 2 else "ecke"


def catmull_clark(
    punkte: np.ndarray, polygone: list[list[int]], stufen: int, schaerfe: dict[tuple[int, int], float] | None = None
) -> tuple[np.ndarray, list[list[int]]]:
    """`stufen`-mal Catmull-Clark; jedes n-Eck wird zu n Vierecken, der Umlaufsinn bleibt.

    `schaerfe`: OpenSubdiv-Schärfe je Kante (a, b) mit a < b. Kanten mit einer anderen Zahl von Flächen
    als zwei (Rand, mehr als zwei Flächen) sind unendlich scharf.
    """
    p = np.asarray(punkte, dtype=np.float64)
    f = [[int(v) for v in q] for q in polygone]
    s = dict(schaerfe or {})
    for _ in range(stufen):
        p, f, s = _cc_schritt(p, f, s)
    return p, f


def _cc_schritt(
    p: np.ndarray, f: list[list[int]], schaerfe: dict[tuple[int, int], float]
) -> tuple[np.ndarray, list[list[int]], dict[tuple[int, int], float]]:
    kanten: dict[tuple[int, int], int] = {}
    kante_flaechen: list[list[int]] = []
    for fi, q in enumerate(f):
        for i in range(len(q)):
            k = _schluessel(q[i], q[(i + 1) % len(q)])
            if k not in kanten:
                kanten[k] = len(kanten)
                kante_flaechen.append([])
            kante_flaechen[kanten[k]].append(fi)
    n, m = len(p), len(kanten)
    a = np.array([k[0] for k in kanten], dtype=np.int64)
    b = np.array([k[1] for k in kanten], dtype=np.int64)
    s = np.array([UNENDLICH if len(kante_flaechen[i]) != 2 else schaerfe.get(k, 0.0) for k, i in kanten.items()])
    kind_s = np.where(s > 1, s - 1, 0.0)

    flaechenpunkte = np.array([p[q].mean(axis=0) for q in f]).reshape(-1, 3)
    mitte = (p[a] + p[b]) / 2
    kantenpunkte = mitte.copy()
    for i, fl in enumerate(kante_flaechen):
        if len(fl) == 2 and s[i] < 1:  # glatt, bei 0 < s < 1 anteilig zur Kantenmitte
            glatt = (p[a[i]] + p[b[i]] + flaechenpunkte[fl[0]] + flaechenpunkte[fl[1]]) / 4
            kantenpunkte[i] = s[i] * mitte[i] + (1 - s[i]) * glatt

    an_punkt: list[list[int]] = [[] for _ in range(n)]
    for i in range(m):
        an_punkt[a[i]].append(i)
        an_punkt[b[i]].append(i)
    flaechen_an: list[list[int]] = [[] for _ in range(n)]
    for fi, q in enumerate(f):
        for v in q:
            flaechen_an[v].append(fi)

    def punktregel(v: int, regel: str, scharf: list[int]) -> np.ndarray:
        if regel == "ecke":
            return p[v]
        if regel == "falte":
            x, y = (b[i] if a[i] == v else a[i] for i in scharf)
            return (p[x] + 6 * p[v] + p[y]) / 8
        ke = an_punkt[v]
        flaeche = flaechenpunkte[flaechen_an[v]].mean(axis=0)
        kmitte = mitte[ke].mean(axis=0)
        return (flaeche + 2 * kmitte + (len(ke) - 3) * p[v]) / len(ke)

    neue_punkte = p.copy()
    for v in range(n):
        if not an_punkt[v] or not flaechen_an[v]:
            continue
        scharf = [i for i in an_punkt[v] if s[i] > 0]
        kind_scharf = [i for i in an_punkt[v] if kind_s[i] > 0]
        eltern, kind = _regel(len(scharf)), _regel(len(kind_scharf))
        neue_punkte[v] = punktregel(v, eltern, scharf)
        if eltern != kind:  # Übergang: mit dem Mittel der Schärfe der abklingenden Kanten mischen
            abklingend = [s[i] for i in scharf if kind_s[i] == 0]
            w = min(1.0, sum(abklingend) / len(abklingend)) if abklingend else 0.0
            neue_punkte[v] = w * neue_punkte[v] + (1 - w) * punktregel(v, kind, kind_scharf)

    neue_flaechen = []
    for fi, q in enumerate(f):
        for i in range(len(q)):
            e = kanten[_schluessel(q[i], q[(i + 1) % len(q)])]
            e_vor = kanten[_schluessel(q[i - 1], q[i])]
            neue_flaechen.append([q[i], n + e, n + m + fi, n + e_vor])
    neue_schaerfe: dict[tuple[int, int], float] = {}
    for i in range(m):
        if 0 < kind_s[i] < UNENDLICH:
            neue_schaerfe[_schluessel(int(a[i]), n + i)] = float(kind_s[i])
            neue_schaerfe[_schluessel(n + i, int(b[i]))] = float(kind_s[i])
    return np.vstack([neue_punkte, kantenpunkte, flaechenpunkte]), neue_flaechen, neue_schaerfe


def verdicken(
    punkte: np.ndarray, polygone: list[list[int]], dicke: float, versatz: float, rand: bool = True
) -> tuple[np.ndarray, list[list[int]]]:
    """Solidify (einfach): zwei Schalen entlang der winkelgewichteten Punktnormalen.

    Wie Blender: ofs_alt = −(1 − versatz)/2 · dicke, ofs_neu = dicke + ofs_alt. Die Punkte 0 … n−1 liegen
    auf ofs_neu und behalten den Umlauf, die Punkte n … 2n−1 auf ofs_alt mit umgekehrtem Umlauf; so zeigen
    beide Schalen nach außen. Mit `rand` ein Viereck je Kante mit genau einer Fläche.
    """
    p = np.asarray(punkte, dtype=np.float64)
    n = len(p)
    normalen = punktnormalen(p, faecher(polygone, p)) if polygone else np.zeros_like(p)
    ofs_alt = -(1 - versatz) / 2 * dicke
    ofs_neu = dicke + ofs_alt
    flaechen = [list(q) for q in polygone] + [[v + n for v in reversed(q)] for q in polygone]
    if rand:
        zahl: dict[tuple[int, int], int] = {}
        richtung: dict[tuple[int, int], tuple[int, int]] = {}
        for q in polygone:
            for i in range(len(q)):
                x, y = q[i], q[(i + 1) % len(q)]
                k = _schluessel(x, y)
                zahl[k] = zahl.get(k, 0) + 1
                richtung[k] = (x, y)
        for k, z in zahl.items():
            if z == 1:
                x, y = richtung[k]
                flaechen.append([y, x, x + n, y + n])
    return np.vstack([p + ofs_neu * normalen, p + ofs_alt * normalen]), flaechen


def _ketten(kanten: np.ndarray) -> list[tuple[list[int], bool]]:
    nachbarn: dict[int, list[int]] = {}
    for x, y in kanten.tolist():
        nachbarn.setdefault(x, []).append(y)
        nachbarn.setdefault(y, []).append(x)
    if any(len(nb) > 2 for nb in nachbarn.values()):
        raise ValueError("Skin: die Kette ist verzweigt")
    ketten, gesehen = [], set()
    enden = sorted(v for v, nb in nachbarn.items() if len(nb) == 1)
    for start in enden + sorted(nachbarn):
        if start in gesehen:
            continue
        kette, vor, v = [start], None, start
        gesehen.add(start)
        while True:
            weiter = [w for w in nachbarn[v] if w != vor and w not in gesehen]
            if not weiter:
                break
            vor, v = v, weiter[0]
            kette.append(v)
            gesehen.add(v)
        ketten.append((kette, start not in enden))
    return ketten


def haut(punkte: np.ndarray, kanten: np.ndarray, radien: np.ndarray) -> tuple[np.ndarray, list[list[int]]]:
    """Skin: je Punkt ein Quadrat quer zur Kette (halbe Seitenlängen = Radien), zweite Achse aus der
    Newell-Normalen der Kette. Geschlossene Ringe ergeben einen geschlossenen Schlauch, offene Ketten
    bekommen Deckel; eine Verzweigung ist ein Fehler."""
    p = np.asarray(punkte, dtype=np.float64)
    r = np.asarray(radien, dtype=np.float64)
    vorzeichen = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
    alle: list[np.ndarray] = []
    flaechen: list[list[int]] = []
    for kette, zu in _ketten(np.asarray(kanten, dtype=np.int64).reshape(-1, 2)):
        q = p[kette]
        anzahl = len(kette)
        mitte = q - q.mean(axis=0)
        normale = np.sum(np.cross(mitte, np.roll(mitte, -1, axis=0)), axis=0)
        if np.linalg.norm(normale) < 1e-12:  # gerade Kette: eine Achse möglichst quer zu ihr
            richtung = q[-1] - q[0]
            normale = np.eye(3)[np.argmin(np.abs(richtung))]
        normale = normale / np.linalg.norm(normale)
        basis = len(alle)
        for i in range(anzahl):
            if zu:
                t = q[(i + 1) % anzahl] - q[i - 1]
            else:
                t = q[min(i + 1, anzahl - 1)] - q[max(i - 1, 0)]
            t = t / np.linalg.norm(t)
            u = normale - (normale @ t) * t
            u = u / np.linalg.norm(u)
            quer = np.cross(t, u)
            r0, r1 = r[kette[i]]
            alle += [q[i] + sb * r0 * quer + su * r1 * u for sb, su in vorzeichen]
        def ecke(i: int, k: int) -> int:
            return basis + 4 * (i % anzahl) + k % 4

        for i in range(anzahl if zu else anzahl - 1):
            flaechen += [[ecke(i, k), ecke(i + 1, k), ecke(i + 1, k + 1), ecke(i, k + 1)] for k in range(4)]
        if not zu:
            flaechen.append([ecke(0, 0), ecke(0, 1), ecke(0, 2), ecke(0, 3)])
            flaechen.append([ecke(anzahl - 1, 3), ecke(anzahl - 1, 2), ecke(anzahl - 1, 1), ecke(anzahl - 1, 0)])
    return np.array(alle).reshape(-1, 3), flaechen


def _geschlossen(dreiecke: np.ndarray) -> bool:
    k = np.sort(np.concatenate([dreiecke[:, [0, 1]], dreiecke[:, [1, 2]], dreiecke[:, [2, 0]]]), axis=1)
    _, zahl = np.unique(k, axis=0, return_counts=True)
    return bool((zahl == 2).all())


def spiegeln(
    punkte: np.ndarray, polygone: list[list[int]], achse: int, toleranz: float, verschmelzen: bool = True
) -> tuple[np.ndarray, list[list[int]], np.ndarray]:
    """Mirror-Modifier an einer lokalen Achse (0 = X): die gespiegelte Hälfte kommt dazu, jeder Punkt nahe der
    Ebene (Abstand ≤ Toleranz) wird mit seinem Spiegelbild verschmolzen und auf die Ebene gelegt (Clipping).
    Liefert Punkte, Polygone und je neuem Punkt den Index seines Ursprungs (für Kantenschärfen)."""
    p = np.asarray(punkte, dtype=np.float64).copy()
    n = len(p)
    auf = np.abs(p[:, achse]) <= toleranz if verschmelzen else np.zeros(n, dtype=bool)
    p[auf, achse] = 0.0
    neu = np.arange(n, dtype=np.int64) + n
    gespiegelt = p.copy()
    gespiegelt[:, achse] = -gespiegelt[:, achse]
    neu[auf] = np.nonzero(auf)[0]
    behalten = np.nonzero(~auf)[0]
    neu[behalten] = n + np.arange(len(behalten))  # fortlaufend nummeriert, ohne Lücken
    alle = np.concatenate([p, gespiegelt[behalten]])
    ursprung = np.concatenate([np.arange(n), behalten])
    umgekehrt = [[int(neu[i]) for i in reversed(q)] for q in polygone]
    return alle, [list(q) for q in polygone] + umgekehrt, ursprung


def _schaerfe(bf, objekt) -> dict[tuple[int, int], float]:
    """Edge Creases als OpenSubdiv-Schärfe (Blender: crease_to_sharpness = 10 · Crease²)."""
    return {
        _schluessel(x, y): 10.0 * c * c
        for (x, y), c in zip(bf.kanten(objekt).tolist(), bf.falten(objekt).tolist())
        if c > 0
    }


def modellgeometrie(bf, objektname: str) -> tuple[np.ndarray, np.ndarray]:
    """Wie `weltgeometrie` (App-Koordinaten in Metern, Dreiecke), aber mit dem Modifier-Stapel des Objekts.
    Ist das Ergebnis geschlossen, zeigen die Flächen nach außen, auch gespiegelt."""
    objekt = bf.objekte()[objektname]
    stapel = bf.modifier(objekt)
    if not stapel:
        return weltgeometrie(bf, objektname)
    netz = bf.mesh(objekt)
    if netz is None:
        raise ValueError(f"{objektname}: kein Netz")
    punkte, polygone = netz.punkte, [list(q) for q in netz.polygone]
    schaerfe = _schaerfe(bf, objekt)
    for mod in stapel:
        if mod.typ == "skin":
            radien = bf.hautradien(objekt)
            if radien is None:
                raise ValueError(f"{objektname}: Skin ohne Radien")
            punkte, polygone = haut(punkte, bf.kanten(objekt), radien)
            schaerfe = {}
        elif mod.typ == "subsurf" and mod.werte["art"] == 0 and mod.werte["rand"] == 0:
            falten = schaerfe if mod.werte.get("falten") else None
            punkte, polygone = catmull_clark(punkte, polygone, int(mod.werte["stufen"]), falten)
            schaerfe = {}
        elif mod.typ == "mirror" and mod.werte["achsen"] == 1 and not mod.werte["spiegelobjekt"]:
            n = len(punkte)
            punkte, polygone, ursprung = spiegeln(
                punkte, polygone, 0, mod.werte["toleranz"], not mod.werte["ohne_verschmelzen"]
            )
            neu_von = {int(u): i for i, u in enumerate(ursprung) if i >= n}  # Index im Spiegelbild je Ursprung
            auf = {i for i in range(n) if i not in neu_von}
            schaerfe = {**schaerfe, **{
                _schluessel(neu_von.get(x, x), neu_von.get(y, y)): w
                for (x, y), w in schaerfe.items() if x not in auf or y not in auf
            }}
        elif mod.typ == "solidify" and mod.werte["modus"] == 0:
            n = len(punkte)
            punkte, polygone = verdicken(
                punkte, polygone, mod.werte["dicke"], mod.werte["versatz"], bool(mod.werte["rand_fuellen"])
            )
            schaerfe = {**schaerfe, **{(x + n, y + n): w for (x, y), w in schaerfe.items()}}  # beide Schalen
        else:
            raise ValueError(f"{objektname}: Modifier {mod.typ} ({mod.name}, {mod.werte}) wird nicht nachgebaut")
    welt = objekt.welt
    app = (punkte @ welt[:3, :3].T + welt[:3, 3]) @ APP_AUS_BLENDER.T
    dreiecke = faecher(polygone, app)
    if np.linalg.det(welt[:3, :3]) < 0:  # gespiegelt (linke Seite): Umlaufsinn umkehren
        dreiecke = np.ascontiguousarray(dreiecke[:, ::-1])
    if len(dreiecke) and _geschlossen(dreiecke) and signiertes_volumen(app, dreiecke) < 0:
        dreiecke = np.ascontiguousarray(dreiecke[:, ::-1])
    return app, dreiecke
