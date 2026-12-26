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


def stufen_fuer(kante_mm: float, fein: float = 3.1) -> int:
    """Wie oft unterteilt wird: feine Netze gar nicht, grobe zweimal. Danach sind die Kanten aller Knochen im
    Mittel höchstens 3,1 mm lang (Hüftbein 6,2 → 3,1); beide Schwellen liegen in Lücken der Kantenlängen.
    `fein`: bis zu dieser Kantenlänge wird nicht unterteilt."""
    if kante_mm <= fein:
        return 0
    if kante_mm <= 6.5:
        return 1
    return 2


def _einheit(v: np.ndarray) -> np.ndarray:
    laenge = np.linalg.norm(v, axis=1, keepdims=True)
    return np.divide(v, laenge, out=np.zeros_like(v), where=laenge > 0)


def punktnormalen(punkte: np.ndarray, dreiecke: np.ndarray, nach_flaeche: np.ndarray | None = None) -> np.ndarray:
    """Glatte Normalen je Punkt: Flächennormalen, gewichtet mit dem Winkel des Dreiecks an diesem Punkt.

    `nach_flaeche` (ja/nein je Punkt): diese Punkte gewichtet nach der Fläche des Dreiecks. Wo ein Netz verformt
    wurde, liegen flachgedrückte Splitter mit fast 180° an einer Ecke; nach Winkel zögen sie dort die Normale schräg."""
    ecken = punkte[dreiecke]
    kreuz = np.cross(ecken[:, 1] - ecken[:, 0], ecken[:, 2] - ecken[:, 0])  # Länge: doppelte Fläche
    flaeche = _einheit(kreuz)
    summe = np.zeros((len(punkte), 3))
    for i in range(3):
        u = _einheit(ecken[:, (i + 1) % 3] - ecken[:, i])
        v = _einheit(ecken[:, (i + 2) % 3] - ecken[:, i])
        winkel = np.arccos(np.clip(np.einsum("ij,ij->i", u, v), -1.0, 1.0))
        np.add.at(summe, dreiecke[:, i], flaeche * winkel[:, None])
    normalen = _einheit(summe)
    if nach_flaeche is not None and np.any(nach_flaeche):
        summe = np.zeros((len(punkte), 3))
        for i in range(3):
            np.add.at(summe, dreiecke[:, i], kreuz)
        normalen[nach_flaeche] = _einheit(summe)[nach_flaeche]
    return normalen


def signiertes_volumen(punkte: np.ndarray, dreiecke: np.ndarray) -> float:
    """Signiertes Volumen eines geschlossenen Netzes: positiv, wenn die Flächen nach außen zeigen."""
    e = punkte[dreiecke]
    return float(np.einsum("ij,ij->i", e[:, 0], np.cross(e[:, 1], e[:, 2])).sum() / 6.0)


def schneide(punkte: np.ndarray, dreiecke: np.ndarray, wert: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Nur der Teil mit `wert` > 0 (eine Zahl je Punkt), ohne lose Punkte. Der Schnitt läuft glatt durch die
    Dreiecke, nicht um sie herum."""
    neue_punkte, neu, schnitt = list(punkte), [], {}

    def grenze(i: int, j: int) -> int:
        k = (min(i, j), max(i, j))
        if k not in schnitt:
            t = wert[i] / (wert[i] - wert[j])
            neue_punkte.append(punkte[i] + t * (punkte[j] - punkte[i]))
            schnitt[k] = len(neue_punkte) - 1
        return schnitt[k]

    for dreieck in dreiecke.tolist():
        ring = []
        for i, j in zip(dreieck, dreieck[1:] + dreieck[:1]):
            if wert[i] > 0:
                ring.append(i)
            if (wert[i] > 0) != (wert[j] > 0):
                ring.append(grenze(i, j))
        neu += [[ring[0], ring[k], ring[k + 1]] for k in range(1, len(ring) - 1)]
    d = np.array(neu, dtype=np.int64).reshape(-1, 3)
    benutzt, d = np.unique(d, return_inverse=True)
    return np.array(neue_punkte)[benutzt], d.reshape(-1, 3).astype(np.int32)


def unterhalb(punkte: np.ndarray, dreiecke: np.ndarray, y: float) -> tuple[np.ndarray, np.ndarray]:
    """Nur der Teil unter der Höhe `y`, glatt abgeschnitten."""
    return schneide(punkte, dreiecke, y - punkte[:, 1])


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


def fenster_schliessen(punkte: np.ndarray, dreiecke: np.ndarray, ringe: int = 14, umfeld: int = 8) -> tuple[np.ndarray, np.ndarray]:
    """Den größten Randring glatt schließen: Die Fläche setzt die Wölbung der Wand ringsum fort (dünne Platte), kein flacher Deckel.
    Für Schaufenster der Modellquelle (Magen: rund 5 cm in der Vorderwand); kleinere Öffnungen (Mündungen) bleiben offen."""
    gerichtet = np.concatenate([dreiecke[:, [0, 1]], dreiecke[:, [1, 2]], dreiecke[:, [2, 0]]]).tolist()
    vorhanden = {(a, b) for a, b in gerichtet}
    weiter = {b: a for a, b in gerichtet if (b, a) not in vorhanden}  # Randkante a → b: das Loch läuft b → a
    rund: list[list[int]] = []
    while weiter:
        ring = [next(iter(weiter))]
        while (n := weiter.pop(ring[-1], None)) is not None and n != ring[0]:
            ring.append(n)
        rund.append(ring)
    if not rund:
        raise ValueError("fenster_schliessen: Das Netz hat keinen offenen Rand")
    rand = np.array(max(rund, key=lambda r: np.linalg.norm(punkte[r] - punkte[np.roll(r, -1)], axis=1).sum()))  # nach Umfang
    mitte = punkte[rand].mean(axis=0)
    u, v, normale = np.linalg.svd(punkte[rand] - mitte, full_matrices=False)[2]
    # Umfeld: Punkte bis `umfeld` Kanten vom Rand, davon höchstens 500 als Stützstellen
    nah, front = set(rand.tolist()), set(rand.tolist())
    kante = np.concatenate([dreiecke[:, [0, 1]], dreiecke[:, [1, 2]], dreiecke[:, [2, 0]]])
    for _ in range(umfeld):
        treffer = np.isin(kante, list(front)).any(axis=1)
        front = set(np.unique(kante[treffer]).tolist()) - nah
        nah |= front
    aussen = np.array(sorted(nah - set(rand.tolist())))
    stuetz = np.concatenate([rand, aussen[:: max(1, len(aussen) // 500)]])

    def flach(q: np.ndarray) -> np.ndarray:
        return np.column_stack([(q - mitte) @ u, (q - mitte) @ v])

    def kern(a: np.ndarray, b: np.ndarray) -> np.ndarray:
        r2 = ((a[:, None] - b[None]) ** 2).sum(axis=2)
        return 0.5 * r2 * np.log(np.where(r2 > 0, r2, 1))

    massstab = np.abs(flach(punkte[stuetz])).max()
    s = flach(punkte[stuetz]) / massstab
    n = len(s)
    links = np.zeros((n + 3, n + 3))
    links[:n, :n] = kern(s, s)
    links[:n, n:] = np.column_stack([np.ones(n), s])
    links[n:, :n] = links[:n, n:].T
    gewicht = np.linalg.lstsq(links, np.concatenate([(punkte[stuetz] - mitte) @ normale, np.zeros(3)]), rcond=None)[0]
    randflach, zentrum = flach(punkte[rand]), flach(punkte[rand]).mean(axis=0)
    innen = np.vstack([randflach + (zentrum - randflach) * (k / ringe) for k in range(1, ringe)] + [zentrum[None]])
    q = innen / massstab
    hoehe = kern(q, s) @ gewicht[:n] + np.column_stack([np.ones(len(q)), q]) @ gewicht[n:]
    neu = mitte + innen[:, :1] * u + innen[:, 1:] * v + hoehe[:, None] * normale
    m, basis = len(rand), len(punkte)
    zeilen = [rand] + [basis + (k * m) + np.arange(m) for k in range(ringe - 1)]
    flaechen = []
    for a, b in zip(zeilen, zeilen[1:]):
        a2, b2 = np.roll(a, -1), np.roll(b, -1)
        flaechen += [np.column_stack([a, a2, b]), np.column_stack([a2, b2, b])]
    letzte = zeilen[-1]
    flaechen.append(np.column_stack([letzte, np.roll(letzte, -1), np.full(m, basis + len(neu) - 1)]))
    return np.vstack([punkte, neu]), np.vstack([dreiecke, np.concatenate(flaechen).astype(dreiecke.dtype)])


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


def strahltreffer(
    ursprung: np.ndarray, richtung, punkte: np.ndarray, dreiecke: np.ndarray, block: int = 64
) -> list[np.ndarray]:
    """Schnitte der Geraden durch jeden Ursprung (n × 3) in `richtung` mit dem Netz, als Abstände entlang der
    Richtung (negativ: dahinter), je Ursprung ein Array. Möller-Trumbore über alle Dreiecke, blockweise."""
    r = _einheit(np.asarray(richtung, dtype=np.float64)[None])[0]
    a, b, c = punkte[dreiecke[:, 0]], punkte[dreiecke[:, 1]], punkte[dreiecke[:, 2]]
    e1, e2 = b - a, c - a
    h = np.cross(r, e2)
    det = (e1 * h).sum(axis=1)
    gueltig = np.abs(det) > 1e-18
    kehr = np.where(gueltig, 1.0 / np.where(gueltig, det, 1.0), 0.0)
    ursprung = np.atleast_2d(np.asarray(ursprung, dtype=np.float64))
    out: list[np.ndarray] = []
    for i in range(0, len(ursprung), block):
        s = ursprung[i : i + block, None, :] - a[None]  # (m, T, 3)
        u = kehr * np.einsum("mtk,tk->mt", s, h)
        q = np.cross(s, e1[None])
        v = kehr * (q @ r)
        t = kehr * np.einsum("mtk,tk->mt", q, e2)
        treffer = gueltig & (u >= 0) & (v >= 0) & (u + v <= 1)
        out.extend(t[k][treffer[k]] for k in range(len(s)))
    return out


def lage_im_netz(punkte: np.ndarray, dreiecke: np.ndarray, auswahl: np.ndarray, richtung) -> tuple[np.ndarray, np.ndarray]:
    """Wo die ausgewählten Punkte in der Schicht ihres eigenen Netzes entlang `richtung` liegen: 0 an der Rückseite,
    1 an der Vorderseite (äußerste Schnitte der Geraden durch den Punkt); dazu der Abstand bis zur Vorderseite.
    nan, wo die Schicht dort dünner als 0,3 mm ist (Ränder, streifende Geraden)."""
    t = strahltreffer(punkte[auswahl], richtung, punkte, dreiecke)
    hinten = np.array([min(0.0, x.min(initial=0.0)) for x in t])
    vorn = np.array([max(0.0, x.max(initial=0.0)) for x in t])
    dick = vorn - hinten
    return np.where(dick > 3e-4, -hinten / np.where(dick > 0, dick, 1.0), np.nan), vorn


def ueber_legen(
    punkte: np.ndarray,
    dreiecke: np.ndarray,
    hindernis_p: np.ndarray,
    hindernis_d: np.ndarray,
    *,
    nach=(0.0, 0.0, 1.0),
    abstand: float = 0.001,
    dicke: float = 0.002,
    weite: float = 0.03,
    radius: float = 0.1,
) -> np.ndarray:
    """Legt ein Netz (z. B. eine Sehne) in Richtung `nach` über ein Hindernis (z. B. die Patella), statt es hindurch-
    oder dahinterlaufen zu lassen. Verschoben wird nur entlang `nach`, nie zurück. In drei Schritten:

    1. Auflage: Jeder Punkt, vor oder hinter dem in Richtung `nach` das Hindernis liegt oder der darin steckt, kommt
       vor dessen Vorderfläche, `abstand` plus λ·dicke davor; λ ist seine Lage in der Schicht des Netzes (0 hinten,
       1 vorn, `lage_im_netz`). So wird das Netz dort eine dünne Platte.
    2. Übergang: Die Verschiebung der übrigen Punkte bis `weite` (quer zur Richtung) neben der Auflage ist harmonisch,
       wie eine gespannte Haut zwischen der Platte und dem unveränderten Netz: ohne Stufe.
    3. Mulden: Die Vorderfläche in diesem Bereich wird von vorn wie mit einer Kugel vom Halbmesser `radius` abgetastet
       (morphologisches Schließen mit einem Paraboloid). Wo die Kugel nicht hineinpasst, etwa wo das Netz hinter dem
       Rand des Hindernisses abtaucht, wird die Mulde mit einem Bogen dieses Halbmessers überbrückt. Jeder Punkt hebt
       sich mit der Vorderfläche über ihm, nur die Rückseite (Normale klar nach hinten) bloß um λ mal so viel;
       zum Rand des Bereichs läuft es aus. Punkte, deren Normale nach vorn zeigt, kommen genau auf die geschlossene
       Fläche: So verschwinden Stufen des Netzes (fast senkrechte Flächen), statt als Falte stehen zu bleiben.

    Wo die Schicht zu dünn ist, um λ zu messen, gilt λ = (1 + n·nach)/2 aus der Normalen n des Punkts."""
    r = _einheit(np.asarray(nach, dtype=np.float64)[None])[0]
    hoehe = punkte @ r
    quer = punkte - np.outer(hoehe, r)
    hoehe_h = hindernis_p @ r
    quer_h = hindernis_p - np.outer(hoehe_h, r)
    tau = (1.0 + punktnormalen(punkte, dreiecke) @ r) / 2.0

    def lage(netz: np.ndarray, auswahl: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        lam, vorn = lage_im_netz(netz, dreiecke, auswahl, r)
        return np.where(np.isnan(lam), tau[auswahl], lam), vorn

    # 1. Auflage
    boden = np.full(len(punkte), -np.inf)
    innen = np.flatnonzero(((quer >= quer_h.min(axis=0) - 1e-12) & (quer <= quer_h.max(axis=0) + 1e-12)).all(axis=1))
    for i, t in zip(innen, strahltreffer(punkte[innen], r, hindernis_p, hindernis_d), strict=True):
        if len(t):
            boden[i] = hoehe[i] + t.max() + abstand
    getroffen = np.flatnonzero(np.isfinite(boden))
    muss = np.zeros(len(punkte))
    if len(getroffen):
        muss[getroffen] = np.maximum(0.0, boden[getroffen] + lage(punkte, getroffen)[0] * dicke - hoehe[getroffen])
    auflage = muss > 0
    if not auflage.any():
        return punkte.copy()

    # 2. Übergang: frei sind die übrigen Punkte bis `weite` quer neben der Auflage; alle anderen bleiben
    abst = np.empty(len(punkte))
    quer_a = quer[auflage]
    for i in range(0, len(punkte), 256):
        abst[i : i + 256] = np.linalg.norm(quer[i : i + 256, None, :] - quer_a[None, :, :], axis=2).min(axis=1)
    bereich = np.flatnonzero(abst <= weite)
    frei = np.setdiff1d(bereich, np.flatnonzero(auflage))
    a, b = kanten(dreiecke).T
    grad = np.bincount(a, minlength=len(punkte)) + np.bincount(b, minlength=len(punkte))
    schub = muss.copy()
    for _ in range(50_000):  # Jacobi: jeder freie Punkt auf das Mittel seiner Nachbarn
        summe = np.bincount(a, weights=schub[b], minlength=len(punkte)) + np.bincount(b, weights=schub[a], minlength=len(punkte))
        mittel = summe[frei] / np.maximum(grad[frei], 1)
        aenderung = np.abs(mittel - schub[frei]).max(initial=0.0)
        schub[frei] = mittel
        if aenderung < 1e-8:
            break

    # 3. Mulden der Vorderfläche schließen: Dilatation, dann Erosion, beide mit dem Paraboloid |Δquer|² / (2·radius)
    lam, vorn = lage(punkte + np.outer(schub, r), bereich)
    front = hoehe[bereich] + schub[bereich] + vorn  # Vorderfläche über jedem Punkt des Bereichs
    q = quer[bereich]
    dilat = np.empty(len(bereich))
    for i in range(0, len(bereich), 256):
        q2 = ((q[i : i + 256, None, :] - q[None, :, :]) ** 2).sum(axis=2)
        dilat[i : i + 256] = (front[None, :] - q2 / (2.0 * radius)).max(axis=1)
    geschlossen = np.empty(len(bereich))
    for i in range(0, len(bereich), 256):
        q2 = ((q[i : i + 256, None, :] - q[None, :, :]) ** 2).sum(axis=2)
        geschlossen[i : i + 256] = (dilat[None, :] + q2 / (2.0 * radius)).min(axis=1)
    auslauf = np.clip((weite - abst[bereich]) / (0.25 * weite), 0.0, 1.0)
    mit = np.where(tau[bereich] > 0.35, 1.0, lam)  # nur die Rückseite (Normale klar nach hinten) bleibt zurück
    schub[bereich] += mit * auslauf * np.maximum(0.0, geschlossen - front)
    # Stufen des Netzes (fast senkrechte Flächen, z. B. wo es vorher in den Knochen tauchte) blieben sonst als Falte
    # stehen: Punkte, deren Normale nach vorn zeigt, kommen genau auf die geschlossene Vorderfläche
    haut = tau[bereich] > 0.55
    schub[bereich] += haut * auslauf * np.maximum(0.0, geschlossen - (hoehe[bereich] + schub[bereich]))
    return punkte + np.outer(schub, r)
