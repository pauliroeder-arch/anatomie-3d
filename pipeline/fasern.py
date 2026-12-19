"""Faserrichtung der Muskeln, je Ecke gebacken.

Die Muskelnetze sind geschlossene Flächen. Je zusammenhängendem Teil gilt:

1. Die beiden Enden (Ursprungs- und Ansatzseite) sind entweder Netzpunkte um Ankerpunkte der Knochen (`ENDEN`, für Muskeln,
   deren Form Ursprung und Ansatz nicht verrät, z. B. Gluteus maximus) oder die äußeren `ENDE` (8 %) der Hauptachse.
2. Ein harmonisches Feld u (Kotangens-Laplace, u = 0 am einen, 1 am anderen Ende) legt den Fluss fest. Seine Linien
   sind die Fasern: Bei fächerförmigen Muskeln (Glutei, M. pectoralis major, Trapezius, Deltoideus, Latissimus) laufen
   sie vom breiten Ursprung gebündelt zum schmalen Ansatz, bei Spindelmuskeln längs, bei schrägen Muskeln schräg.
3. `richtung`: Einheitsvektor je Ecke = Gradient von u, in die Tangentialebene projiziert (vom Ursprung zum Ansatz).
4. `koordinate`: je Ecke zwei Zahlen (Meter): die Lage des Startpunkts ihrer Faser am Ursprungsende (u = 0). Sie wird so
   berechnet, dass sie entlang der Fasern konstant bleibt (flussabwärts weitergereicht, siehe `_weiterreichen`) und quer
   dazu wächst. Der Shader würfelt damit Rauschen und bekommt Streifen, die den
   Fasern folgen, auch wo sie sich fächern. Als TEXCOORD_0 gespeichert.

Alles ist deterministisch (keine Zufallszahlen) und läuft nur mit numpy.
"""

from __future__ import annotations

import numpy as np

ENDE = 0.08  # Anteil der Hauptachse, der je Ende als Rand (u = 0 bzw. 1) gilt
MAX_SCHRITTE = 1500  # Höchstzahl der CG-Schritte je Teil
# Muskeln, deren Netzform Ursprung und Ansatz schlecht verrät: Punkt-IDs der Knochenpunkte (rechts; links mit „-l“), an denen
# er entspringt (Ursprung) und ansetzt (Ansatz). "@mitte": die Netzpunkte nächst der Körpermitte (x = 0), z. B. Rückseite
# des Kreuzbeins. Gluteus maximus: die Fasern laufen schräg von Kreuzbein/Darmbein nach lateral-unten zur Tuberositas
# glutea und zum Tractus iliotibialis (Trochanter major), nicht entlang der Netz-Längsachse.
ENDEN = {
    "gluteus-maximus": (["linea-glutea-posterior", "@mitte"], ["tuberositas-glutea", "trochanter-major"]),
}
STEIL = 0.5  # nur Nachbarn mit mindestens diesem Anteil des größten Gefälles reichen die Koordinate weiter
MAX_TRANSPORT = 1500  # Höchstzahl der Weiterreichungen je Teil
FLACH = 0.3  # Wachstum der Koordinate quer (m je m), darunter wird Lagekoordinate beigemischt
MISCHUNG = 0.7  # größter Anteil der Lagekoordinate
GLAETTUNG_Q = 30  # leichte Glättungen der Koordinate danach
GLAETTUNG_RADIUS = 0.03  # m: Radius, über den das Richtungsfeld geglättet wird (Durchgänge je nach Kantenlänge)
ANKER_RADIUS = 0.03  # m: Enden um Ankerpunkte reichen so weit
ASYMMETRIE = 1.5  # Gewicht der Verjüngung (breites gegen schmales Ende) bei der Wahl der Achse
SEHNE_GEWICHT = 1.5
PLATTE = 0.5  # die zweite Hauptachse kommt nur in Frage, wenn sie mindestens so viel der ersten misst (Platte, nicht Strang)  # Gewicht des Sehnenanteils an einem Ende bei der Wahl der Achse
MIN_PUNKTE = 12  # kleinere Teile bekommen einfach die Hauptachse


def _einheit(v: np.ndarray) -> np.ndarray:
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return np.divide(v, n, out=np.zeros_like(v), where=n > 1e-15)


def _komponenten(n: int, dreiecke: np.ndarray) -> np.ndarray:
    """Teilnummer je Punkt (Vereinigen-Suchen); Punkte ohne Dreieck bilden je ein eigenes Teil."""
    eltern = list(range(n))

    def wurzel(i: int) -> int:
        while eltern[i] != i:
            eltern[i] = eltern[eltern[i]]
            i = eltern[i]
        return i

    for a, b in np.unique(np.sort(np.r_[dreiecke[:, [0, 1]], dreiecke[:, [1, 2]]], axis=1), axis=0).tolist():
        ra, rb = wurzel(a), wurzel(b)
        if ra != rb:
            eltern[max(ra, rb)] = min(ra, rb)
    wurzeln = np.array([wurzel(i) for i in range(n)])
    return np.unique(wurzeln, return_inverse=True)[1]


def _breite(punkte: np.ndarray) -> float:
    """Ausdehnung einer Punktwolke (Wurzel der Spur der Kovarianz)."""
    return float(np.sqrt(np.trace(np.cov((punkte - punkte.mean(axis=0)).T)))) if len(punkte) > 2 else 0.0


def _kantengewichte(punkte: np.ndarray, dreiecke: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Einmalige Kanten (a < b), Kotangens-Gewicht und Länge je Kante."""
    p = punkte[dreiecke]  # (f, 3, 3)
    schluessel, gewicht = [], []
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3  # Winkel bei i liegt der Kante (j, k) gegenüber
        u, v = p[:, j] - p[:, i], p[:, k] - p[:, i]
        kot = np.einsum("ij,ij->i", u, v) / np.maximum(np.linalg.norm(np.cross(u, v), axis=1), 1e-18)
        a, b = np.minimum(dreiecke[:, j], dreiecke[:, k]), np.maximum(dreiecke[:, j], dreiecke[:, k])
        schluessel.append(a.astype(np.int64) * len(punkte) + b)
        gewicht.append(0.5 * kot)
    eindeutig, rueck = np.unique(np.concatenate(schluessel), return_inverse=True)
    w = np.bincount(rueck, weights=np.concatenate(gewicht), minlength=len(eindeutig))
    a, b = eindeutig // len(punkte), eindeutig % len(punkte)
    laenge = np.linalg.norm(punkte[a] - punkte[b], axis=1)
    w = np.maximum(w, 1e-3 * max(float(np.mean(w[w > 0])) if (w > 0).any() else 1.0, 1e-12))  # nie negativ
    return a, b, w, laenge


def _harmonisch(
    n: int, a: np.ndarray, b: np.ndarray, w: np.ndarray, fest: np.ndarray, wert: np.ndarray, start: np.ndarray | None = None,
) -> np.ndarray:
    """Löst L u = 0 mit u = wert an den festen Punkten (CG, Jacobi-Vorkonditionierer); `start`: Anfangswert (n,) für die freien."""
    diag = np.bincount(a, weights=w, minlength=n) + np.bincount(b, weights=w, minlength=n)
    frei = ~fest

    def laplace(x: np.ndarray) -> np.ndarray:
        return diag * x - np.bincount(a, weights=w * x[b], minlength=n) - np.bincount(b, weights=w * x[a], minlength=n)

    x0 = np.where(fest, wert, 0.0 if start is None else start)
    r = np.where(frei, -laplace(x0), 0.0)
    d_inv = np.where(frei & (diag > 0), 1.0 / np.maximum(diag, 1e-30), 0.0)
    z = d_inv * r
    p = z.copy()
    rz = float(r @ z)
    stopp = 1e-10 * max(float(r @ r), 1e-30)
    y = np.zeros(n)
    for _ in range(MAX_SCHRITTE):
        if float(r @ r) <= stopp:
            break
        ap = np.where(frei, laplace(p), 0.0)
        alpha = rz / max(float(p @ ap), 1e-30)
        y += alpha * p
        r -= alpha * ap
        z = d_inv * r
        rz_neu = float(r @ z)
        p = z + (rz_neu / max(rz, 1e-30)) * p
        rz = rz_neu
    return x0 + y


def _gradient(punkte: np.ndarray, dreiecke: np.ndarray, u: np.ndarray) -> np.ndarray:
    """Gradient von u je Dreieck (f, 3), in der Dreiecksebene."""
    p = punkte[dreiecke]
    n = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    flaeche2 = np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-18)  # = 2 · Fläche
    n = n / flaeche2
    g = (
        u[dreiecke[:, [0]]] * np.cross(n, p[:, 2] - p[:, 1])
        + u[dreiecke[:, [1]]] * np.cross(n, p[:, 0] - p[:, 2])
        + u[dreiecke[:, [2]]] * np.cross(n, p[:, 1] - p[:, 0])
    ) / flaeche2
    return g, flaeche2[:, 0]


def _ende_an(punkte: np.ndarray, anker: np.ndarray) -> np.ndarray:
    """Maske der Punkte um die Anker: je Anker der nächste Netzpunkt und alles bis `ANKER_RADIUS` darum."""
    maske = np.zeros(len(punkte), dtype=bool)
    for a in anker:
        d = np.linalg.norm(punkte - a, axis=1)
        maske |= d <= max(ANKER_RADIUS, float(d.min()) + 0.01)
    return maske


def _weiterreichen(
    n: int, a: np.ndarray, b: np.ndarray, laenge: np.ndarray, u: np.ndarray, start: np.ndarray, koordinate: np.ndarray,
) -> np.ndarray:
    """Koordinate (n, 2) entlang des Flusses von u weiterreichen: Am Ursprungsende (`start`) gilt die Lage selbst; jede
    andere Ecke mittelt die Werte ihrer Nachbarn mit niedrigerem u, gewichtet nach Gefälle, und nur von den steilsten
    (mindestens `STEIL` des größten Gefälles): So bleibt der Wert entlang der Faser erhalten und fließt nicht quer. Ecken
    ohne Nachbarn flussaufwärts (lokale Minima) nehmen den Schnitt aller Nachbarn. Danach `GLAETTUNG_Q` leichte Glättungen."""
    tief = np.where(u[a] < u[b], a, b)
    hoch = np.where(u[a] < u[b], b, a)
    gefaelle = np.abs(u[a] - u[b]) / np.maximum(laenge, 1e-12)
    groesstes = np.zeros(n)
    np.maximum.at(groesstes, hoch, gefaelle)
    steil = gefaelle >= STEIL * groesstes[hoch]
    gew = np.where(steil, gefaelle, 0.0)
    nenner = np.bincount(hoch, weights=gew, minlength=n)
    grad = np.maximum(np.bincount(a, minlength=n) + np.bincount(b, minlength=n), 1)
    hat = (nenner > 0) & ~start
    q = koordinate.copy()
    for _ in range(MAX_TRANSPORT):
        neu = q.copy()
        for c in range(2):
            oben = np.bincount(hoch, weights=gew * q[tief, c], minlength=n)
            neu[hat, c] = oben[hat] / nenner[hat]
            frei = ~hat & ~start
            schnitt = (np.bincount(a, weights=q[b, c], minlength=n) + np.bincount(b, weights=q[a, c], minlength=n)) / grad
            neu[frei, c] = schnitt[frei]
        abweichung = float(np.abs(neu - q).max())
        q = neu
        if abweichung < 1e-6:
            break
    for _ in range(GLAETTUNG_Q):
        for c in range(2):
            schnitt = (np.bincount(a, weights=q[b, c], minlength=n) + np.bincount(b, weights=q[a, c], minlength=n)) / grad
            q[~start, c] = 0.5 * q[~start, c] + 0.5 * schnitt[~start]
    # Wo die weitergereichte Koordinate quer kaum wächst (Gefälle < FLACH), reichen Streifen nicht: dort Lagekoordinate beimischen
    dq = np.linalg.norm(q[a] - q[b], axis=1) / np.maximum(laenge, 1e-12)
    wachstum = (np.bincount(a, weights=dq, minlength=n) + np.bincount(b, weights=dq, minlength=n)) / grad
    anteil = np.clip((FLACH - wachstum) / FLACH, 0.0, 1.0) * MISCHUNG
    for _ in range(4):  # Mischanteil glätten, sonst Sprünge
        anteil = 0.5 * anteil + 0.5 * (np.bincount(a, weights=anteil[b], minlength=n) + np.bincount(b, weights=anteil[a], minlength=n)) / grad
    return (1.0 - anteil)[:, None] * q + anteil[:, None] * koordinate


def _glatt(richtung: np.ndarray, a: np.ndarray, b: np.ndarray, normalen: np.ndarray, rueckfall: np.ndarray, kante: float) -> np.ndarray:
    """Richtungsfeld glätten: Der Gradient auf einem rauen Netz rauscht von Ecke zu Ecke, ein Shader brauchte aber eine
    ruhige Richtung. Jeder Durchgang mittelt eine Ecke zur Hälfte mit ihren Nachbarn und legt sie in die Tangentialebene."""
    n = len(richtung)
    grad = np.maximum(np.bincount(a, minlength=n) + np.bincount(b, minlength=n), 1)
    r = richtung.copy()
    durchgaenge = int(np.clip(round(3.3 * (GLAETTUNG_RADIUS / max(kante, 1e-6)) ** 2), 0, 200))  # 5 mm Kanten: 119
    for _ in range(durchgaenge):
        nachbarn = np.stack([np.bincount(a, weights=r[b, c], minlength=n) + np.bincount(b, weights=r[a, c], minlength=n) for c in range(3)], axis=1)
        r = 0.5 * r + 0.5 * nachbarn / grad[:, None]
        r -= normalen * np.einsum("ij,ij->i", r, normalen)[:, None]
        r = _einheit(r)
    return np.where(np.linalg.norm(r, axis=1, keepdims=True) > 0, r, rueckfall)


def _waehle_achse(punkte: np.ndarray, mitte: np.ndarray, vektoren: np.ndarray, sehne: np.ndarray | None) -> tuple[np.ndarray, np.ndarray, float]:
    """Achse für die Enden: Eine fächerförmige Platte ist oft breiter als lang, ihre Hauptachse läge quer. Darum zählt je
    Hauptachse die Spanne, mal Verjüngung (breite gegen schmale Endkappe) und Sehnenanteil (Sehne am einen Ende, nicht am
    anderen). Rückgabe: Achse, Lage entlang der Achse, Spanne."""
    beste, laengste = None, 0.0
    for k in (2, 1):  # die beiden größten Hauptachsen; die kleinste ist die Dicke
        achse = vektoren[:, k] * (1.0 if vektoren[np.argmax(np.abs(vektoren[:, k])), k] > 0 else -1.0)
        t = (punkte - mitte) @ achse
        spanne = float(t.max() - t.min())
        laengste = max(laengste, spanne)
        if spanne <= 1e-9 or spanne < PLATTE * laengste:
            continue
        a, b = t <= t.min() + ENDE * spanne, t >= t.max() - ENDE * spanne
        if a.sum() < 3 or b.sum() < 3:
            continue
        quer = vektoren[:, 1 if k == 2 else 2]  # Breite einer Endkappe: Ausdehnung quer zur Achse in der Plattenebene
        wa, wb = float(np.ptp(punkte[a] @ quer)), float(np.ptp(punkte[b] @ quer))
        verjuengung = max(wa, wb) / max(min(wa, wb), 1e-9) - 1.0
        sehnig = abs(float(sehne[a].mean()) - float(sehne[b].mean())) if sehne is not None else 0.0
        wert = spanne * (1.0 + ASYMMETRIE * min(verjuengung, 2.0)) * (1.0 + SEHNE_GEWICHT * sehnig)
        if beste is None or wert > beste[0]:
            beste = (wert, achse, t, spanne)
    if beste is None:
        achse = vektoren[:, 2]
        t = (punkte - mitte) @ achse
        return achse, t, float(t.max() - t.min())
    return beste[1], beste[2], beste[3]


def _teil(
    punkte: np.ndarray, dreiecke: np.ndarray, normalen: np.ndarray,
    ursprung: np.ndarray | None = None, ansatz: np.ndarray | None = None, sehne: np.ndarray | None = None,
) -> tuple[np.ndarray, np.ndarray]:
    """Richtung (n, 3) und Koordinate (n, 2) für ein zusammenhängendes Netz (Punkte 0..n−1).
    `ursprung`/`ansatz`: Ankerpunkte (k, 3), an denen die Enden liegen; ohne Angabe die Enden der gewählten Achse
    (`_waehle_achse`; `sehne`: Sehnenanteil je Punkt, 0 bis 1)."""
    n = len(punkte)
    mitte = punkte.mean(axis=0)
    _, vektoren = np.linalg.eigh(np.cov((punkte - mitte).T) if n > 1 else np.eye(3))
    achse = vektoren[:, 2]
    if achse[np.argmax(np.abs(achse))] < 0:  # Vorzeichen eindeutig (Wiederholbarkeit)
        achse = -achse
    t = (punkte - mitte) @ achse
    spanne = float(t.max() - t.min())
    achse_je = _einheit(achse - normalen * (normalen @ achse)[:, None])  # Rückfall: Hauptachse in der Tangentialebene
    if n >= MIN_PUNKTE and len(dreiecke) and spanne > 1e-9 and (ursprung is None or ansatz is None or not len(ursprung) or not len(ansatz)):
        achse, t, spanne = _waehle_achse(punkte, mitte, vektoren, sehne)
        achse_je = _einheit(achse - normalen * (normalen @ achse)[:, None])
    # Lagekoordinate quer zur Achse: Startwert der Faserkoordinate und Rückfall
    rest = vektoren[:, np.argsort(-np.abs(vektoren.T @ achse))[2:0:-1]]  # die Hauptachsen am wenigsten parallel zur Achse
    e1 = rest[:, 0] - achse * (rest[:, 0] @ achse)
    e1 = e1 / max(float(np.linalg.norm(e1)), 1e-12)
    koordinate = (punkte - mitte) @ np.stack([e1, np.cross(achse, e1)], axis=1)
    if n < MIN_PUNKTE or len(dreiecke) == 0 or spanne <= 1e-9:
        return achse_je, koordinate
    a_ende, b_ende = t <= t.min() + ENDE * spanne, t >= t.max() - ENDE * spanne
    if ursprung is not None and len(ursprung) and ansatz is not None and len(ansatz):
        a_ende, b_ende = _ende_an(punkte, ursprung), _ende_an(punkte, ansatz)
        if (a_ende & b_ende).any():
            a_ende, b_ende = a_ende & ~b_ende, b_ende & ~a_ende
    elif _breite(punkte[b_ende]) > _breite(punkte[a_ende]):  # u = 0 am breiten Ende: Richtung vom Ursprung zum Ansatz
        a_ende, b_ende = b_ende, a_ende
    if not a_ende.any() or not b_ende.any():
        return achse_je, koordinate
    a, b, w, laenge = _kantengewichte(punkte, dreiecke)
    u = _harmonisch(n, a, b, w, a_ende | b_ende, np.where(b_ende, 1.0, 0.0))
    # Gradient je Dreieck, flächengewichtet je Punkt, in die Tangentialebene
    g, f2 = _gradient(punkte, dreiecke, u)
    summe = np.zeros((n, 3))
    for k in range(3):
        for c in range(3):
            summe[:, c] += np.bincount(dreiecke[:, k], weights=g[:, c] * f2, minlength=n)
    summe -= normalen * np.einsum("ij,ij->i", summe, normalen)[:, None]
    betrag = np.linalg.norm(summe, axis=1)
    richtung = np.where((betrag > 1e-9 * max(betrag.max(), 1e-30))[:, None], _einheit(summe), achse_je)
    richtung = _glatt(richtung, a, b, normalen, achse_je, float(laenge.mean()))
    q = _weiterreichen(n, a, b, laenge, u, a_ende, koordinate)
    return richtung, q


def faserfeld(
    punkte: np.ndarray, dreiecke: np.ndarray, normalen: np.ndarray,
    ursprung: np.ndarray | None = None, ansatz: np.ndarray | None = None, sehne: np.ndarray | None = None,
) -> tuple[np.ndarray, np.ndarray]:
    """(richtung (n, 3) Einheitsvektoren in der Tangentialebene, koordinate (n, 2) in Metern); siehe Modulkopf.
    Teile eines Netzes bekommen getrennte Koordinaten (um 0,37 m je Teil versetzt, das Muster wiederholt sich nicht)."""
    punkte = np.asarray(punkte, dtype=np.float64)
    normalen = np.asarray(normalen, dtype=np.float64)
    n = len(punkte)
    richtung, koordinate = np.zeros((n, 3)), np.zeros((n, 2))
    if n == 0:
        return richtung, koordinate
    welcher = _komponenten(n, dreiecke) if len(dreiecke) else np.arange(n)
    for nr in range(int(welcher.max()) + 1):
        ids = np.flatnonzero(welcher == nr)
        neu = np.full(n, -1)
        neu[ids] = np.arange(len(ids))
        d = neu[dreiecke]
        d = d[(d >= 0).all(axis=1)]
        r, q = _teil(punkte[ids], d, normalen[ids], ursprung, ansatz, None if sehne is None else sehne[ids])
        richtung[ids], koordinate[ids] = r, q + 0.37 * nr
    return richtung, koordinate
