"""Konstruierte Nerventeile, die Z-Anatomy nicht hat (Spec 2026-12-12-nerven-design.md, „Was konstruiert wird“).

- N. gluteus inferior: vom N. ischiadicus am Unterrand des M. piriformis (Foramen infrapiriforme) zur Unterseite
  des M. gluteus maximus und dort ein Stück nach lateral-kaudal.
- Muskeläste: je Paar Nerv–Muskel aus Spalte I eine kurze Strecke vom nächsten Punkt des Nervs zum nächsten Punkt
  des Muskels, nur bis 8 cm und nur, wenn die Strecke durch keinen Knochen läuft.
Alles in App-Koordinaten (m, rechts bei −x, oben +y, vorne +z).
"""

from __future__ import annotations

import numpy as np

from pipeline.knorpelform import innen

LAENGE_MAX = 0.08
RADIUS_AST = 0.001  # wie die Mindestdicke der Quellnerven, sonst wäre gerade das Konstruierte kaum zu sehen
RADIUS_GLUTEUS_INFERIOR = 0.001  # Spec: wie der N. gluteus superior (dort 0,7 mm, mit Mindestdicke 1 mm)
AUSNAHMEN = ("piriformis", "quadratus-femoris", "psoas-major", "adductor-magnus")  # Spec: Quelle, keine Röhre, Teile
# Einträge ohne Röhre (Plexus-Karten, Nerven, die in Z-Anatomy fehlen): keine konstruierten Muskeläste
# Kopfnerven und N. pudendus: ihre Muskeläste sind verzweigt und gewunden, gerade Strecken wären falsch
OHNE_ROEHRE = ("plexus-lumbalis", "n-phrenicus", "n-ilioinguinalis", "rr-dorsales", "n-facialis", "n-mandibularis", "n-pudendus")


def _naechste_paare(a: np.ndarray, b: np.ndarray, block: int = 1024) -> tuple[int, int, float]:
    """Index in `a`, Index in `b` und Abstand des nächsten Punktpaars."""
    bb = (b * b).sum(1)
    bester = (0, 0, np.inf)
    for i in range(0, len(a), block):
        t = a[i : i + block]
        d2 = (t * t).sum(1)[:, None] + bb[None] - 2.0 * t @ b.T
        k = int(np.argmin(d2))
        zeile, spalte = divmod(k, d2.shape[1])
        abstand = float(np.sqrt(max(d2[zeile, spalte], 0.0)))
        if abstand < bester[2]:
            bester = (i + zeile, spalte, abstand)
    return bester


def catmull_rom(punkte: np.ndarray, schritte: int = 10) -> np.ndarray:
    """Glatte Kurve durch alle Punkte (Endpunkte verdoppelt)."""
    p = np.vstack([punkte[:1], punkte, punkte[-1:]])
    t = np.linspace(0, 1, schritte, endpoint=False)[:, None]
    aus = []
    for i in range(1, len(p) - 2):
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        aus.append(0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t**2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t**3))
    aus.append(punkte[-1:])
    return np.vstack(aus)


def infrapiriform(ischiadicus: np.ndarray, piriformis: np.ndarray) -> np.ndarray:
    """Punkt der Ischiadicus-Mittellinie am Unterrand des M. piriformis (Punkte unter seinem Schwerpunkt)."""
    unterrand = piriformis[piriformis[:, 1] < piriformis[:, 1].mean()]
    i, _, _ = _naechste_paare(ischiadicus, unterrand)
    return ischiadicus[i]


def gluteus_inferior(ischiadicus: np.ndarray, piriformis: np.ndarray, gluteus_maximus: np.ndarray) -> np.ndarray:
    """Mittellinie des konstruierten N. gluteus inferior: S → E1 → E2 (Catmull-Rom)."""
    s = infrapiriform(ischiadicus, piriformis)
    _, j, _ = _naechste_paare(s[None], gluteus_maximus)
    e1 = gluteus_maximus[j]
    lateral = -1.0 if s[0] < 0 else 1.0  # rechts liegt bei −x
    ziel = e1 + np.array([0.04 * lateral, -0.04, 0.0])
    # Unterseite: unter den Punkten nahe am Ziel der, der S am nächsten liegt (nicht die Hautseite)
    nah = gluteus_maximus[np.linalg.norm(gluteus_maximus - ziel, axis=1) < 0.02]
    e2 = nah[np.argmin(np.linalg.norm(nah - s, axis=1))] if len(nah) else ziel
    return catmull_rom(np.array([s, e1, e2]), schritte=8)


def durch_knochen(p: np.ndarray, q: np.ndarray, knochen: dict, schritt: float = 0.001) -> str | None:
    """Name des ersten Knochens, in dem ein Zwischenpunkt der Strecke P→Q liegt (etwa alle `schritt` m), sonst None."""
    proben = max(12, int(np.linalg.norm(q - p) / schritt))
    zwischen = p + np.linspace(0.05, 0.95, proben)[:, None] * (q - p)
    for kennung, (punkte, dreiecke) in knochen.items():
        unten, oben = punkte.min(0), punkte.max(0)
        if not np.any(np.all((zwischen > unten) & (zwischen < oben), axis=1)):
            continue
        if innen(zwischen, (punkte, dreiecke)).any():
            return kennung
    return None


def muskelaeste(
    versorgung: dict[str, dict[str, list[str]]],
    nervenlinien: dict[str, np.ndarray],
    muskeln: dict[str, np.ndarray],
    knochen: dict,
    startpunkte: dict[str, np.ndarray] | None = None,
    laenge_max: float = LAENGE_MAX,
) -> tuple[list[tuple[str, str, np.ndarray]], list[dict]]:
    """Äste (Nerv-ID, Muskel-ID, Strecke 2 × 3) und verworfene Paare mit Grund.

    `startpunkte`: Nerv-ID → fester Startpunkt (Plexus sacralis: N. ischiadicus am Foramen infrapiriforme)."""
    aeste, verworfen = [], []
    for nerv, gebiet in versorgung.items():
        if nerv.rsplit("-", 1)[0] in OHNE_ROEHRE:
            continue
        for muskel in gebiet["direkt"] + gebiet["oder"]:
            if muskel.rsplit("-", 1)[0] in AUSNAHMEN:
                continue
            if muskel not in muskeln:
                verworfen.append({"nerv": nerv, "muskel": muskel, "grund": "kein Muskelnetz"})
                continue
            if startpunkte and nerv in startpunkte:
                p = startpunkte[nerv]
                _, j, abstand = _naechste_paare(p[None], muskeln[muskel])
            elif nerv in nervenlinien:
                i, j, abstand = _naechste_paare(nervenlinien[nerv], muskeln[muskel])
                p = nervenlinien[nerv][i]
            else:
                verworfen.append({"nerv": nerv, "muskel": muskel, "grund": "kein Nerv"})
                continue
            q = muskeln[muskel][j]
            if abstand > laenge_max:
                verworfen.append({"nerv": nerv, "muskel": muskel, "grund": "zu lang", "cm": round(abstand * 100, 1)})
                continue
            if abstand < 1e-4:  # Nerv liegt schon am Muskel
                verworfen.append({"nerv": nerv, "muskel": muskel, "grund": "liegt schon an"})
                continue
            hindernis = durch_knochen(p, q, knochen)
            if hindernis:
                verworfen.append({"nerv": nerv, "muskel": muskel, "grund": f"Knochen {hindernis}"})
                continue
            aeste.append((nerv, muskel, np.array([p, q])))
    return aeste, verworfen
