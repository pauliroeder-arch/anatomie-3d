"""Form des hyalinen Gelenkknorpels aus dem Gelenkspalt (Spec 2026-12-11-gelenkknorpel, Ansatz 3).

Kontaktzone: Punkte eines Knochens, deren Normale den Partner innerhalb der Fangweite trifft. Für die großen
Flächen (Hüfte, Knie, OSG) wird der Partner zusätzlich durch die Bewegung geführt, und die Zonen aller Stellungen
werden vereinigt. Aus der Zone entsteht eine glatt berandete Fläche und daraus eine geschlossene Schale:
außen um die Knorpeldicke angehoben, innen knapp im Knochen.

Alle Längen in Metern. Ein Netz ist (Punkte n × 3, Dreiecke m × 3).
"""

from __future__ import annotations

from typing import Callable

import numpy as np

from pipeline.geometrie import kanten, mittlere_kante, punktnormalen

Netz = tuple[np.ndarray, np.ndarray]

_RAND_BOX = 0.01  # Dreiecke der Nachbarn: Box der Punkte + 1 cm
_EPS = 1e-9


def _einheit(v: np.ndarray) -> np.ndarray:
    v = np.asarray(v, dtype=np.float64)
    laenge = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.where(laenge > 0, laenge, 1.0)


def _naechster(a: np.ndarray, b: np.ndarray, block: int = 2048) -> np.ndarray:
    """Je Punkt von `a` der Abstand zum nächsten Punkt von `b`."""
    if len(b) == 0:
        return np.full(len(a), np.inf)
    bb = (b * b).sum(1)
    aus = np.empty(len(a))
    for i in range(0, len(a), block):
        t = a[i : i + block]
        d2 = (t * t).sum(1)[:, None] + bb[None] - 2.0 * t @ b.T
        aus[i : i + block] = np.sqrt(np.maximum(d2.min(1), 0.0))
    return aus


def _in_box(punkte: np.ndarray, unten: np.ndarray, oben: np.ndarray) -> np.ndarray:
    return np.all((punkte >= unten) & (punkte <= oben), axis=-1)


def _strahlen(ursprung: np.ndarray, richtung: np.ndarray, punkte: np.ndarray, dreiecke: np.ndarray,
              weite: float, block: int = 64) -> np.ndarray:
    """Je Strahl (eigene Richtung) der erste Treffer vor dem Ursprung bis `weite`; 0, wenn der Ursprung im Netz
    liegt (der nächste Schnitt dahinter ist ein Eintritt); sonst `inf`. Möller-Trumbore, blockweise; die Strahlen
    räumlich sortiert, je Block nur die Dreiecke nahe seiner Box."""
    aus = np.full(len(ursprung), np.inf)
    if len(dreiecke) == 0 or len(ursprung) == 0:
        return aus
    zelle = np.floor((ursprung - ursprung.min(0)) / 0.008).astype(np.int64)
    ordnung = np.lexsort((zelle[:, 2], zelle[:, 0], zelle[:, 1]))
    ecken = punkte[dreiecke]  # (T, 3, 3)
    laengste = float(np.linalg.norm(ecken - np.roll(ecken, 1, axis=1), axis=-1).max())
    for i in range(0, len(ursprung), block):
        teil = ordnung[i : i + block]
        o_b = ursprung[teil]
        nah = _in_box(ecken, o_b.min(0) - weite - laengste, o_b.max(0) + weite + laengste).any(1)
        if not nah.any():
            continue
        a, b, c = ecken[nah, 0], ecken[nah, 1], ecken[nah, 2]
        e1, e2 = b - a, c - a
        flaeche_n = np.cross(e1, e2)
        o, r = o_b[:, None, :], richtung[teil][:, None, :]
        h = np.cross(r, e2[None])
        det = (e1[None] * h).sum(-1)
        gueltig = np.abs(det) > 1e-20
        kehr = np.where(gueltig, 1.0 / np.where(gueltig, det, 1.0), 0.0)
        s = o - a[None]
        u = kehr * (s * h).sum(-1)
        q = np.cross(s, e1[None])
        v = kehr * (r * q).sum(-1)
        t = kehr * (e2[None] * q).sum(-1)
        treffer = gueltig & (u >= -_EPS) & (v >= -_EPS) & (u + v <= 1 + _EPS) & (np.abs(t) <= weite)
        vor = np.where(treffer & (t > 0), t, np.inf).min(1)
        hinten = np.where(treffer & (t <= 0), t, -np.inf)
        k = hinten.argmax(1)
        zeile = np.arange(len(k))
        eintritt = np.isfinite(hinten[zeile, k]) & ((flaeche_n[k] * richtung[teil]).sum(-1) < 0)
        aus[teil] = np.where(eintritt, 0.0, vor)
    return aus


def spalt(punkte: np.ndarray, normalen: np.ndarray, nachbarn: list[Netz], weite: float) -> np.ndarray:
    """Je Punkt der Abstand entlang der Normalen bis zum ersten Nachbarnetz; `inf` ohne Treffer bis `weite`,
    0 für Punkte, die schon im Nachbarn liegen."""
    aus = np.full(len(punkte), np.inf)
    if len(punkte) == 0:
        return aus
    for np_, nd in nachbarn:
        laengste = float(np.linalg.norm(np_[nd] - np_[np.roll(nd, 1, axis=1)], axis=-1).max()) if len(nd) else 0.0
        reichweite = weite + laengste
        # erst Punkte nahe der Box des Nachbarn, dann seine Dreiecke nahe dieser Punkte
        nahe = np.flatnonzero(_in_box(punkte, np_.min(0) - reichweite, np_.max(0) + reichweite))
        if len(nahe) == 0:
            continue
        rand = max(_RAND_BOX, reichweite)
        d = nd[_in_box(np_[nd], punkte[nahe].min(0) - rand, punkte[nahe].max(0) + rand).any(1)]
        if len(d) == 0:
            continue
        kandidat = nahe[_naechster(punkte[nahe], np_[np.unique(d)]) <= reichweite]
        if len(kandidat) == 0:
            continue
        q = punkte[kandidat]
        d = d[_in_box(np_[d], q.min(0) - rand, q.max(0) + rand).any(1)]
        aus[kandidat] = np.minimum(aus[kandidat], _strahlen(q, _einheit(normalen[kandidat]), np_, d, weite))
    return aus


def innen(punkte: np.ndarray, netz: Netz, richtung=(0.3713, 0.5571, 0.7428)) -> np.ndarray:
    """Liegt der Punkt im geschlossenen Netz? Strahlparität in einer schrägen Richtung; Vorauswahl der Dreiecke
    über ein Gitter in der Ebene quer zum Strahl."""
    p, d = netz
    punkte = np.asarray(punkte, dtype=np.float64)
    aus = np.zeros(len(punkte), dtype=bool)
    kandidat = np.flatnonzero(_in_box(punkte, p.min(0), p.max(0)))
    if len(kandidat) == 0 or len(d) == 0:
        return aus
    r = _einheit(np.asarray(richtung))
    u = _einheit(np.cross(r, [1.0, 0, 0] if abs(r[0]) < 0.9 else [0, 1.0, 0]))
    v = np.cross(r, u)
    quer = np.c_[p @ u, p @ v]
    ecken = quer[d]  # (T, 3, 2)
    unten, oben = ecken.min(1), ecken.max(1)
    zelle = max(float(np.median((oben - unten).max(1))) * 2, 1e-6)
    ursprung = quer.min(0)
    z_unten = np.floor((unten - ursprung) / zelle).astype(np.int64)
    z_oben = np.floor((oben - ursprung) / zelle).astype(np.int64)
    breite = int(z_oben[:, 0].max()) + 2
    # jedes Dreieck in jede Zelle, die seine Box berührt
    nu, nv = z_oben[:, 0] - z_unten[:, 0] + 1, z_oben[:, 1] - z_unten[:, 1] + 1
    zahl = nu * nv
    dreieck = np.repeat(np.arange(len(d)), zahl)
    rang = np.arange(len(dreieck)) - np.repeat(np.cumsum(zahl) - zahl, zahl)
    zu = z_unten[dreieck, 0] + rang % nu[dreieck]
    zv = z_unten[dreieck, 1] + rang // nu[dreieck]
    schluessel = zv * breite + zu
    ordnung = np.argsort(schluessel, kind="stable")
    schluessel, dreieck = schluessel[ordnung], dreieck[ordnung]

    q = punkte[kandidat]
    zq = np.floor((np.c_[q @ u, q @ v] - ursprung) / zelle).astype(np.int64)
    gesucht = zq[:, 1] * breite + zq[:, 0]
    von, bis = np.searchsorted(schluessel, gesucht, "left"), np.searchsorted(schluessel, gesucht, "right")
    anzahl = bis - von
    welcher = np.repeat(np.arange(len(q)), anzahl)
    tri = dreieck[np.repeat(von, anzahl) + np.arange(anzahl.sum()) - np.repeat(np.cumsum(anzahl) - anzahl, anzahl)]
    a, b, c = p[d[tri, 0]], p[d[tri, 1]], p[d[tri, 2]]
    e1, e2 = b - a, c - a
    h = np.cross(r, e2)
    det = (e1 * h).sum(1)
    gueltig = np.abs(det) > 1e-20
    kehr = np.where(gueltig, 1.0 / np.where(gueltig, det, 1.0), 0.0)
    s = q[welcher] - a
    uu = kehr * (s * h).sum(1)
    qq = np.cross(s, e1)
    vv = kehr * (qq @ r)
    t = kehr * (e2 * qq).sum(1)
    treffer = gueltig & (uu >= 0) & (vv >= 0) & (uu + vv <= 1) & (t > 0)
    aus[kandidat] = np.bincount(welcher[treffer], minlength=len(q)) % 2 == 1
    return aus


def kontaktzone(punkte: np.ndarray, normalen: np.ndarray, partner: Netz, fangweite: float) -> np.ndarray:
    return spalt(punkte, normalen, [partner], fangweite) <= fangweite


def formflaeche(punkte: np.ndarray, normalen: np.ndarray, richtung: list[float] | np.ndarray,
                ueber_spitze: float) -> np.ndarray:
    """Formregel für eine Fläche, die keine Bewegung erreicht (Patella-Rückfläche): Normale zeigt in `richtung`
    (mehr als 60° nah), und der Punkt liegt über dem unteren Anteil `ueber_spitze` der Höhe (y)."""
    y = punkte[:, 1]
    return (normalen @ _einheit(np.asarray(richtung, dtype=np.float64)) > 0.5) & (y > y.min() + ueber_spitze * np.ptp(y))


def ausserhalb(punkte: np.ndarray, dreiecke: np.ndarray, netze: list[Netz]) -> tuple[np.ndarray, np.ndarray]:
    """Die Fläche ohne die Punkte, die schon in einem der Netze stecken (samt ihren Dreiecken). Z-Anatomy-Knochen
    überlappen an vielen Gelenken, Labrum und Menisken liegen teils im Knochen: dort hat Knorpel keinen Platz."""
    # weit suchen: „im Nachbarn“ erkennt spalt nur, wenn der Strahl rückwärts dessen Oberfläche erreicht
    frei = spalt(punkte, punktnormalen(punkte, dreiecke), netze, 0.02) > 0
    d = dreiecke[frei[dreiecke].all(1)]
    alt = np.unique(d)
    neu = np.full(len(punkte), -1)
    neu[alt] = np.arange(len(alt))
    return punkte[alt], neu[d]


def nachruecken(bewegt: np.ndarray, fest: np.ndarray, richtung: np.ndarray, ziel: float) -> np.ndarray:
    """Verschiebung von `bewegt` entlang `richtung`, nach der der kleinste Punktabstand zu `fest` gleich `ziel`
    ist (Bisektion auf 0,01 mm, Suche ± 3 cm). Positive Schritte führen in `richtung`."""
    r = _einheit(richtung)
    such = 0.03
    fest = fest[_in_box(fest, bewegt.min(0) - such - ziel, bewegt.max(0) + such + ziel)]
    bewegt = bewegt[_in_box(bewegt, fest.min(0) - such - ziel, fest.max(0) + such + ziel)] if len(fest) else bewegt

    def abstand(s: float) -> float:
        return float(_naechster(bewegt + s * r, fest).min()) if len(fest) and len(bewegt) else np.inf

    fern, nah = -such, such
    if abstand(fern) < ziel:
        return fern * r
    if abstand(nah) > ziel:
        return nah * r
    while nah - fern > 1e-5:
        mitte = 0.5 * (fern + nah)
        if abstand(mitte) > ziel:
            fern = mitte
        else:
            nah = mitte
    return 0.5 * (fern + nah) * r


def drehung(achse_punkt: np.ndarray, achse_richtung: np.ndarray, winkel_grad: float) -> np.ndarray:
    """4 × 4-Matrix: Drehung um die Achse durch `achse_punkt` (rechte Hand)."""
    k = _einheit(achse_richtung)
    w = np.radians(winkel_grad)
    kx = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    rot = np.eye(3) + np.sin(w) * kx + (1 - np.cos(w)) * kx @ kx
    m = np.eye(4)
    m[:3, :3] = rot
    m[:3, 3] = achse_punkt - rot @ achse_punkt
    return m


def anwenden(matrix: np.ndarray, punkte: np.ndarray) -> np.ndarray:
    return punkte @ matrix[:3, :3].T + matrix[:3, 3]


def kugel_anpassen(punkte: np.ndarray) -> tuple[np.ndarray, float]:
    """Mitte und Radius der Kugel, die am besten passt (kleinste Quadrate)."""
    schwer = punkte.mean(0)
    p = punkte - schwer
    a = np.c_[2 * p, np.ones(len(p))]
    loesung = np.linalg.lstsq(a, (p * p).sum(1), rcond=None)[0]
    mitte = loesung[:3]
    return mitte + schwer, float(np.sqrt(loesung[3] + mitte @ mitte))


def durchspielen(a: Netz, b: Netz, bewegungen: list[np.ndarray], fangweite: float, ruhespalt: float,
                 nachruecken_richtung: Callable[[np.ndarray], np.ndarray] | None) -> tuple[np.ndarray, np.ndarray]:
    """Kontaktzonen von `a` und `b` über die Ruhelage und alle Stellungen von `b` (Matrizen), vereinigt.
    Mit `nachruecken_richtung` rückt `b` je Stellung so nach, dass der kleinste Punktabstand `ruhespalt` bleibt.
    Die Zone von `b` gilt für seine Punkte in Ruhelage (gleiche Reihenfolge)."""
    pa, da = a
    pb, db = b
    na, nb = punktnormalen(pa, da), punktnormalen(pb, db)
    zone_a = kontaktzone(pa, na, b, fangweite)
    zone_b = kontaktzone(pb, nb, a, fangweite)
    for m in bewegungen:
        bewegt = anwenden(m, pb)
        if nachruecken_richtung is not None:
            bewegt = bewegt + nachruecken(bewegt, pa, nachruecken_richtung(bewegt), ruhespalt)
        zone_a |= kontaktzone(pa, na, (bewegt, db), fangweite)
        zone_b |= kontaktzone(bewegt, nb @ m[:3, :3].T, a, fangweite)
    return zone_a, zone_b


def zuordnen(zonen: list[tuple[np.ndarray, np.ndarray]]) -> list[np.ndarray]:
    """Je Punkt höchstens eine Zone: die mit dem kleinsten Spalt (bei Gleichstand die erste)."""
    if not zonen:
        return []
    drin = np.stack([np.asarray(m, dtype=bool) for m, _ in zonen])
    # Spalt `inf` in der Zone (nur in Bewegung berührt) zählt noch vor „nicht in der Zone“
    spalte = np.stack([np.where(m, np.minimum(s, np.finfo(np.float64).max), np.inf) for m, s in zonen])
    wahl = spalte.argmin(0)
    return [drin[i] & (wahl == i) for i in range(len(zonen))]


def _vierteilen(p: np.ndarray, d: np.ndarray, f: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    e = kanten(d)
    n = len(p)
    schluessel = e[:, 0] * n + e[:, 1]

    def mitte(i: np.ndarray, j: np.ndarray) -> np.ndarray:
        return n + np.searchsorted(schluessel, np.minimum(i, j) * n + np.maximum(i, j))

    a, b, c = d[:, 0], d[:, 1], d[:, 2]
    ab, bc, ca = mitte(a, b), mitte(b, c), mitte(c, a)
    neu_d = np.concatenate([np.c_[a, ab, ca], np.c_[b, bc, ab], np.c_[c, ca, bc], np.c_[ab, bc, ca]])
    return (np.concatenate([p, 0.5 * (p[e[:, 0]] + p[e[:, 1]])]), neu_d,
            np.concatenate([f, 0.5 * (f[e[:, 0]] + f[e[:, 1]])]))


def _randkanten(d: np.ndarray) -> np.ndarray:
    """Kanten, die nur ein Dreieck hat, in dessen Umlaufrichtung."""
    gerichtet = np.concatenate([d[:, [0, 1]], d[:, [1, 2]], d[:, [2, 0]]])
    sortiert = np.sort(gerichtet, axis=1)
    _, inv, anzahl = np.unique(sortiert, axis=0, return_inverse=True, return_counts=True)
    return gerichtet[anzahl[inv.ravel()] == 1]


def _randabstand(p: np.ndarray, d: np.ndarray) -> np.ndarray:
    """Abstand im Kantengraph zum nächsten Randpunkt; `inf` bei einem Netz ohne Rand."""
    abstand = np.full(len(p), np.inf)
    abstand[_randkanten(d).ravel()] = 0.0
    e = kanten(d)
    w = np.linalg.norm(p[e[:, 0]] - p[e[:, 1]], axis=1)
    while True:
        neu = abstand.copy()
        np.minimum.at(neu, e[:, 0], abstand[e[:, 1]] + w)
        np.minimum.at(neu, e[:, 1], abstand[e[:, 0]] + w)
        if np.array_equal(neu, abstand):
            return abstand
        abstand = neu


def komponenten(d: np.ndarray, maske: np.ndarray) -> np.ndarray:
    """Nummer der Zusammenhangskomponente je Punkt der Maske (über Kanten innerhalb der Maske); −1 außerhalb."""
    e = kanten(d)
    e = e[maske[e[:, 0]] & maske[e[:, 1]]]
    marke = np.where(maske, np.arange(len(maske)), -1)
    while True:
        neu = marke.copy()
        np.minimum.at(neu, e[:, 0], marke[e[:, 1]])
        np.minimum.at(neu, e[:, 1], marke[e[:, 0]])
        if np.array_equal(neu, marke):
            return marke
        marke = neu


def _schneiden(p: np.ndarray, d: np.ndarray, f: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Teil des Netzes mit f > 0,5; Dreiecke über der Linie an ihren Kanten geteilt (gemeinsame Schnittpunkte)."""
    f = np.where(np.abs(f - 0.5) < 1e-9, 0.5 + 1e-9, f)
    innen = f > 0.5
    zahl = innen[d].sum(1)
    e = kanten(d[(zahl == 1) | (zahl == 2)])
    e = e[innen[e[:, 0]] != innen[e[:, 1]]]
    n = len(p)
    schluessel = e[:, 0] * n + e[:, 1]
    t = (0.5 - f[e[:, 0]]) / (f[e[:, 1]] - f[e[:, 0]])
    neu_p = np.concatenate([p, p[e[:, 0]] + t[:, None] * (p[e[:, 1]] - p[e[:, 0]])])

    def schnitt(i: np.ndarray, j: np.ndarray) -> np.ndarray:
        return n + np.searchsorted(schluessel, np.minimum(i, j) * n + np.maximum(i, j))

    teile = [d[zahl == 3]]
    for gesucht in (1, 2):
        t_d = d[zahl == gesucht]
        if len(t_d) == 0:
            continue
        # so drehen, dass der einzelne Punkt (innen bei 1, außen bei 2) vorn steht; der Umlauf bleibt
        einzeln = innen[t_d] if gesucht == 1 else ~innen[t_d]
        k = einzeln.argmax(1)
        zeile = np.arange(len(t_d))[:, None]
        t_d = t_d[zeile, (k[:, None] + np.arange(3)) % 3]
        a, b, c = t_d[:, 0], t_d[:, 1], t_d[:, 2]
        ab, ca = schnitt(a, b), schnitt(c, a)
        if gesucht == 1:
            teile.append(np.c_[a, ab, ca])
        else:  # a außen, b und c innen
            teile += [np.c_[ab, b, c], np.c_[ab, c, ca]]
    neu_d = np.concatenate(teile)
    benutzt = np.unique(neu_d)
    neu_index = np.full(len(neu_p), -1)
    neu_index[benutzt] = np.arange(len(benutzt))
    return neu_p[benutzt], neu_index[neu_d]


def glatte_flaeche(punkte: np.ndarray, dreiecke: np.ndarray, maske: np.ndarray, kante: float = 0.0012,
                   schritte: int = 6) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Fläche der Maske mit glattem Rand: Teilnetz (Maske + 2 Ringe) viergeteilt bis zur mittleren Kante
    `kante`, Zugehörigkeit geglättet und an 0,5 geschnitten. Rückgabe: Punkte, Dreiecke, Randabstand je Punkt."""
    auswahl = np.asarray(maske, dtype=bool).copy()
    if not auswahl.any():
        return np.zeros((0, 3)), np.zeros((0, 3), dtype=np.int64), np.zeros(0)
    for _ in range(2):
        auswahl[dreiecke[auswahl[dreiecke].any(1)].ravel()] = True
    d = dreiecke[auswahl[dreiecke].all(1)]
    ids = np.unique(d)
    index = np.full(len(punkte), -1)
    index[ids] = np.arange(len(ids))
    p, d, f = punkte[ids], index[d], maske[ids].astype(np.float64)
    while mittlere_kante(p, d) > kante:
        p, d, f = _vierteilen(p, d, f)
    e = kanten(d)
    grad = np.bincount(e.ravel(), minlength=len(p)).astype(np.float64)
    for _ in range(schritte):
        summe = f.copy()
        np.add.at(summe, e[:, 0], f[e[:, 1]])
        np.add.at(summe, e[:, 1], f[e[:, 0]])
        f = summe / (1.0 + grad)
    # Je Insel an der Hälfte ihres Gipfels schneiden: große Zonen bei 0,5, kleine (Zehengelenke) verschwinden nicht
    insel = komponenten(d, f > 0.02)
    gipfel = np.zeros(len(f))
    np.maximum.at(gipfel, insel[insel >= 0], f[insel >= 0])
    f = np.where(insel >= 0, f / np.maximum(np.minimum(1.0, gipfel[np.maximum(insel, 0)]), 1e-9), 0.0)
    p, d = _schneiden(p, d, f)
    return p, d, _randabstand(p, d)


def _smoothstep(x: np.ndarray) -> np.ndarray:
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


def schale(punkte: np.ndarray, dreiecke: np.ndarray, dicke: np.ndarray, auslauf: float = 0.002,
           innen: float = 0.0002) -> tuple[np.ndarray, np.ndarray]:
    """Geschlossene Schale über einer Fläche: außen um `dicke` (zum Rand hin glatt auf 0) angehoben, innen um
    `innen` abgesenkt, am Rand mit einem Streifen verbunden. Punkte: erst die n äußeren, dann die n inneren."""
    n = len(punkte)
    normalen = punktnormalen(punkte, dreiecke)
    hoehe = np.asarray(dicke, dtype=np.float64) * _smoothstep(_randabstand(punkte, dreiecke) / auslauf)
    aussen = punkte + normalen * hoehe[:, None]
    unten = punkte - normalen * innen
    rand = _randkanten(dreiecke)
    a, b = rand[:, 0], rand[:, 1]
    streifen = np.concatenate([np.c_[b, a, a + n], np.c_[b, a + n, b + n]])
    return np.concatenate([aussen, unten]), np.concatenate([dreiecke, dreiecke[:, ::-1] + n, streifen])


def dicke(spalt: np.ndarray, obergrenze: float) -> np.ndarray:
    """Knorpeldicke: höchstens 45 % des Spalts, höchstens `obergrenze`."""
    return np.minimum(obergrenze, 0.45 * np.asarray(spalt, dtype=np.float64))
