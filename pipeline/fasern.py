"""Faserrichtung der Muskeln, je Ecke gebacken.

Die Muskelnetze sind geschlossene Flächen. Je zusammenhängendem Teil gilt:

1. Die beiden Enden (Ursprungs- und Ansatzseite) sind entweder Netzpunkte um Ankerpunkte der Knochen (`ENDEN`, für Muskeln,
   deren Form Ursprung und Ansatz nicht verrät, z. B. Gluteus maximus) oder die äußeren `ENDE` (8 %) der Hauptachse.
2. Ein harmonisches Feld u (Kotangens-Laplace, u = 0 am einen, 1 am anderen Ende) legt den Fluss fest. Seine Linien
   sind die Fasern: Bei fächerförmigen Muskeln (Glutei, M. pectoralis major, Trapezius, Deltoideus, Latissimus) laufen
   sie vom breiten Ursprung gebündelt zum schmalen Ansatz, bei Spindelmuskeln längs, bei schrägen Muskeln schräg.
3. `richtung`: Einheitsvektor je Ecke = Gradient von u, in die Tangentialebene projiziert (vom Ursprung zum Ansatz).
4. `koordinate`: je Ecke zwei Zahlen (Meter): (v, u·L). v ist die zu u konjugierte Stromfunktion: Ihre Niveaulinien sind
   genau die Faserlinien (ihr Gradient ist der um 90° gedrehte Gradient von u), im Maßstab 1 m je m quer zur Faser im Mittel. Sie wird als glattes Feld durch
   kleinste Quadrate über alle Kanten gelöst (ein Poisson-Problem, kein Weiterreichen entlang von Dreieckskanten: das gab
   Treppen). Weil das Netz um die Enden herum „im Kreis“ läuft, wird es vorher längs kürzester Pfade zwischen den Enden
   aufgeschnitten; dort springt v (eine haarfeine Naht, der Shader blendet sie aus). u·L (L: Abstand der Enden) ist die
   Lage entlang der Faser. Der Shader würfelt damit Rauschen und bekommt Streifen, die den Fasern folgen, auch wo sie sich
   fächern. Als TEXCOORD_0 gespeichert.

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
NEUGEWICHTUNGEN = 8  # Runden der robusten Neugewichtung der Stromfunktion
V_GLAETTUNG = 4  # Glättungsdurchgänge der Stromfunktion (ohne die Naht); mehr verflacht schmale Muskeln
NAHT_HART = 0.25  # Abweichung (in Einheiten von u), ab der eine Kante nach der Neugewichtung zur Naht zählt
NAHT_MASS = 0.02  # Abweichung einer Kante (in Einheiten von u), ab der sie nur noch schwach zählt (Naht)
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


def _flaechengraph(n: int, dreiecke: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Kantenindex je Dreiecksecke und Flächennachbarn. Rückgabe: (Kante je Zeile (3f), Flächen-Paare fa, fb). Zeile = Ecke · f +
    Fläche; die Kante der Zeile liegt der Ecke gegenüber. Kantenindex wie in `_kantengewichte` (Schlüssel a · n + b, a < b)."""
    f = len(dreiecke)
    ecken = np.concatenate([dreiecke[:, [1, 2]], dreiecke[:, [2, 0]], dreiecke[:, [0, 1]]])
    s = np.sort(ecken, axis=1)
    _, rueck = np.unique(s[:, 0].astype(np.int64) * n + s[:, 1], return_inverse=True)
    reihenfolge = np.argsort(rueck, kind="stable")
    k = rueck[reihenfolge]
    gleich = k[1:] == k[:-1]
    flaeche = reihenfolge % f
    return rueck, flaeche[:-1][gleich], flaeche[1:][gleich]


def _baum(n: int, a: np.ndarray, b: np.ndarray, laenge: np.ndarray, wunsch: np.ndarray, gut: np.ndarray) -> np.ndarray:
    """Erste Näherung der Stromfunktion: die gewünschten Differenzen entlang der kürzesten Pfade (Dijkstra) von einem Punkt
    aus aufsummieren. Wo sich die Pfade treffen und das Feld nicht aufgeht (Umlauf um ein Ende, Henkel), passen die
    Nicht-Baumkanten nicht: Das ist der Schnitt."""
    import heapq

    nachbar: list[list[tuple[int, float, float]]] = [[] for _ in range(n)]
    for e in np.flatnonzero(gut).tolist():
        nachbar[a[e]].append((int(b[e]), float(wunsch[e]), float(laenge[e])))
        nachbar[b[e]].append((int(a[e]), -float(wunsch[e]), float(laenge[e])))
    v = np.zeros(n)
    abstand = np.full(n, np.inf)
    wurzel = int(np.argmax([len(x) for x in nachbar]))
    abstand[wurzel] = 0.0
    halde = [(0.0, wurzel)]
    while halde:
        d, x = heapq.heappop(halde)
        if d > abstand[x]:
            continue
        for y, dv, l in nachbar[x]:
            if d + l < abstand[y]:
                abstand[y] = d + l
                v[y] = v[x] + dv
                heapq.heappush(halde, (d + l, y))
    return v


def _stromfunktion(
    punkte: np.ndarray, dreiecke: np.ndarray, normalen: np.ndarray, u: np.ndarray, ende: np.ndarray,
    a: np.ndarray, b: np.ndarray, w: np.ndarray, laenge: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    """(v, g): g = geglättetes Gefälle von u je Dreieck (f, 3), in den Enden aus der Umgebung gefüllt.

    Zu u konjugierte Stromfunktion v (Meter) je Punkt: ∇v ∥ n × ∇u (Maßstab siehe unten).

    Kleinste Quadrate über die Kanten außerhalb der Enden (dort ist ∇u = 0) mit leicht geglättetem Gradientenfeld. Weil v um
    ein Ende herum nicht eindeutig ist, startet die Lösung mit einer Baumsumme (`_baum`) und gewichtet danach Kanten, die nicht
    zu ihr passen, immer weiter herunter (robuste Neugewichtung): Dort bleibt eine Naht, überall sonst ist v glatt.
    Punkte ganz innerhalb der Enden bekommen den harmonischen Mittelwert ihrer Umgebung."""
    n, f = len(punkte), len(dreiecke)
    g, _ = _gradient(punkte, dreiecke, u)
    nf = _einheit(np.cross(punkte[dreiecke[:, 1]] - punkte[dreiecke[:, 0]], punkte[dreiecke[:, 2]] - punkte[dreiecke[:, 0]]))
    rueck, fa, fb = _flaechengraph(n, dreiecke)
    gueltig = (~ende[dreiecke].all(axis=1)).astype(float)  # Flächen ganz in einem Ende haben kein Gefälle
    g = g * gueltig[:, None]
    nenner = np.bincount(fa, weights=gueltig[fb], minlength=f) + np.bincount(fb, weights=gueltig[fa], minlength=f)
    nenner_alle = np.bincount(fa, minlength=f) + np.bincount(fb, minlength=f)
    kante = float(np.mean(laenge))
    for _ in range(int(np.clip(round(3.3 * (GLAETTUNG_RADIUS / max(kante, 1e-6)) ** 2), 10, 300))):
        mittel = np.stack(
            [np.bincount(fa, weights=g[fb, c] * gueltig[fb], minlength=f) + np.bincount(fb, weights=g[fa, c] * gueltig[fa], minlength=f) for c in range(3)],
            axis=1,
        ) / np.maximum(nenner, 1e-12)[:, None]
        g = np.where(((nenner > 0) & (gueltig > 0))[:, None], 0.5 * g + 0.5 * mittel, g)
    g -= nf * np.einsum("ij,ij->i", g, nf)[:, None]
    gefuellt = g.copy()
    ganz = gueltig == 0
    for _ in range(400):  # Enden füllen (nur für die Richtung): die übrigen Flächen bleiben fest
        mittel = np.stack([np.bincount(fa, weights=gefuellt[fb, c], minlength=f) + np.bincount(fb, weights=gefuellt[fa, c], minlength=f) for c in range(3)], axis=1)
        gefuellt = np.where((ganz & (nenner_alle > 0))[:, None], mittel / np.maximum(nenner_alle, 1.0)[:, None], gefuellt)
    drehung = np.cross(nf, g)  # ∇v = n × ∇u
    ecken = np.concatenate([dreiecke[:, [1, 2]], dreiecke[:, [2, 0]], dreiecke[:, [0, 1]]])
    lo, hi = np.minimum(ecken[:, 0], ecken[:, 1]), np.maximum(ecken[:, 0], ecken[:, 1])
    zeile = np.tile(np.arange(f), 3)
    dv = np.einsum("ij,ij->i", drehung[zeile], punkte[hi] - punkte[lo]) * gueltig[zeile]
    ne = len(a)
    anzahl = np.bincount(rueck, weights=gueltig[zeile], minlength=ne)
    wunsch = np.bincount(rueck, weights=dv, minlength=ne) / np.maximum(anzahl, 1.0)  # gewünschtes v[b] − v[a] je Kante (a < b)
    gut = (anzahl > 0) & ~(ende[a] & ende[b])
    grund = np.where(gut, w, 0.0)
    x = _baum(n, a, b, laenge, wunsch, gut)
    frei_start = np.bincount(a, weights=grund, minlength=n) + np.bincount(b, weights=grund, minlength=n) > 0
    def loese(gew: np.ndarray, x: np.ndarray) -> np.ndarray:
        diag = np.bincount(a, weights=gew, minlength=n) + np.bincount(b, weights=gew, minlength=n)
        rhs = -np.bincount(a, weights=gew * wunsch, minlength=n) + np.bincount(b, weights=gew * wunsch, minlength=n)
        frei = frei_start.copy()
        frei[int(np.argmax(np.where(frei_start, diag, -1.0)))] = False  # ein Punkt fest (v nur bis auf eine Konstante bestimmt)
        d_inv = np.where(frei & (diag > 0), 1.0 / np.maximum(diag, 1e-30), 0.0)

        def laplace(y: np.ndarray) -> np.ndarray:
            return diag * y - np.bincount(a, weights=gew * y[b], minlength=n) - np.bincount(b, weights=gew * y[a], minlength=n)

        r = np.where(frei, rhs - laplace(x), 0.0)
        z = d_inv * r
        p = z.copy()
        rz = float(r @ z)
        stopp = 1e-14 * max(float(rhs @ rhs), 1e-30)
        for _ in range(4 * MAX_SCHRITTE):
            if float(r @ r) <= stopp:
                break
            ap = np.where(frei, laplace(p), 0.0)
            alpha = rz / max(float(p @ ap), 1e-30)
            x = x + alpha * p
            r -= alpha * ap
            z = d_inv * r
            rz_neu = float(r @ z)
            p = z + (rz_neu / max(rz, 1e-30)) * p
            rz = rz_neu
        return x

    for _ in range(NEUGEWICHTUNGEN):
        x = loese(grund / (1.0 + ((x[b] - x[a] - wunsch) / NAHT_MASS) ** 2), x)
    # Naht scharf: Kanten, die auch nach der Neugewichtung nicht passen, ganz abschalten und noch einmal lösen
    naht = np.abs(x[b] - x[a] - wunsch) > NAHT_HART
    grund = np.where(naht, 0.0, grund)
    x = loese(grund, x)
    if (~frei_start).any() and frei_start.any():  # Punkte ganz innerhalb eines Endes: harmonisch aus der Umgebung füllen
        x = _harmonisch(n, a, b, w, frei_start, x)
    # Treppen vermeiden: v über die Kanten ohne Naht glätten (die Netze sind grob, der Gradient je Dreieck rauscht sonst)
    nahtfrei = grund > 0
    gl_w = np.where(nahtfrei, 1.0, 0.0)
    gl_n = np.maximum(np.bincount(a, weights=gl_w, minlength=n) + np.bincount(b, weights=gl_w, minlength=n), 1.0)
    mit = (np.bincount(a, weights=gl_w, minlength=n) + np.bincount(b, weights=gl_w, minlength=n)) > 0
    for _ in range(V_GLAETTUNG):
        nb = (np.bincount(a, weights=gl_w * x[b], minlength=n) + np.bincount(b, weights=gl_w * x[a], minlength=n)) / gl_n
        x = np.where(mit, 0.5 * x + 0.5 * nb, x)
    # Maßstab: Im Mittel (Median über die Flächen mit Gefälle, ohne Naht) wächst v um einen Meter je Meter quer zur Faser, damit die
    # Streifen des Shaders überall etwa gleich fein sind; wo sich die Fasern bündeln, rücken sie enger zusammen.
    gx, _ = _gradient(punkte, dreiecke, x)
    ohne_naht = (grund[rueck].reshape(3, f) > 0).all(axis=0)
    steigung = np.linalg.norm(gx, axis=1)[(gueltig > 0) & ohne_naht]
    return x / max(float(np.median(steigung)) if len(steigung) else 1.0, 1e-9) * 1.0, gefuellt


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
    ende = a_ende | b_ende
    abstand = float(np.linalg.norm(punkte[a_ende].mean(axis=0) - punkte[b_ende].mean(axis=0)))
    l_ende = max(abstand, 0.5 * spanne, 1e-3)
    v, g = _stromfunktion(punkte, dreiecke, normalen, u, ende, a, b, w, laenge)
    # Richtung je Punkt: Gefälle der Dreiecke (nach Fläche gewichtet), in die Tangentialebene, danach leicht geglättet
    f2 = np.linalg.norm(np.cross(punkte[dreiecke[:, 1]] - punkte[dreiecke[:, 0]], punkte[dreiecke[:, 2]] - punkte[dreiecke[:, 0]]), axis=1)
    summe = np.zeros((n, 3))
    for k in range(3):
        for c in range(3):
            summe[:, c] += np.bincount(dreiecke[:, k], weights=g[:, c] * f2, minlength=n)
    summe -= normalen * np.einsum("ij,ij->i", summe, normalen)[:, None]
    betrag = np.linalg.norm(summe, axis=1)
    richtung = np.where((betrag > 1e-9 * max(betrag.max(), 1e-30))[:, None], _einheit(summe), achse_je)
    richtung = _glatt(richtung, a, b, normalen, achse_je, float(laenge.mean()))
    return richtung, np.stack([v, u * l_ende], axis=1)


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
