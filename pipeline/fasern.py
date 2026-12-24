"""Faserrichtung der Muskeln, je Ecke gebacken.

Je zusammenhängendem Teil eines Muskelnetzes:

1. **Enden an den Knochen:** `ENDEN` nennt je Muskel Ursprung und Ansatz (wie in der Zusammenfassung). Die Quell- und
   Senkenpunkte sind die Netzpunkte, die diese Knochen berühren. Ohne Eintrag (lange Rücken- und kleine Hals- und
   Handmuskeln) sind es die beiden Enden der Längsachse.
2. **Strömung:** Aus jeder Stelle des Ursprungs tritt gleich viel aus, jede Stelle des Ansatzes nimmt gleich viel auf
   (Poisson-Gleichung auf dem Netz, Kotangens-Laplace). Fächer bündeln sich damit von selbst zum Ansatz. Feste Randwerte
   (frühere Fassung) zwangen die Fasern an breiten Ursprüngen senkrecht zum Rand und knickten sie dort.
   Vorder- und Rückseite sind durch die Dicke gekoppelt, wie in einem vollen Körper. Sonst flösse der Strom um die dünnen
   Ränder herum, und die Fasern stünden dort senkrecht zur Kante.
3. **Richtung:** Gefälle der Lösung, geglättet, in der Tangentialebene, Länge 1, vom Ursprung zum Ansatz.

Es gibt bewusst keine Faser-Koordinate: Sie braucht auf geschlossenen Netzen immer Nähte und verzerrt sich, wo Fasern
zusammenlaufen (Ringe, Zickzack). Der Shader verwischt stattdessen Rauschen entlang der Richtung (`app/js/viewer.js`).

Deterministisch, nur numpy.
"""

from __future__ import annotations

import fnmatch
import itertools

import numpy as np

KONTAKT = 0.005  # m: so nah gilt ein Netzpunkt als am Knochen befestigt; sonst zählen die nächsten Punkte
PUNKT_RADIUS = 0.022  # m: Umkreis um einen Knochenpunkt
ENDE = 0.08  # Anteil der Achse, der ohne Eintrag als Ende gilt
MIN_PUNKTE = 12
MAX_SCHRITTE = 3000
DICKE = 0.04  # m: bis zu dieser Dicke sind die beiden Seiten eines Muskels gekoppelt
ECHT = 0.02  # Mindestluft in der Dreiecksungleichung, Anteil der mittleren Kante
GLAETTUNG = 0.012  # m: Radius, über den die Richtung geglättet wird

_FINGER = ["phalanx-distalis-manus-[2-5]", "phalanx-media-manus-[2-5]"]
_ZEHEN = ["phalanx-distalis-[2-5]", "phalanx-media-[2-5]"]
_QUADRIZEPS = ["patella", "tuberositas-tibiae"]
_WIRBEL = ["vertebra-*"]
# Muskel (ohne Seite) → (Ursprung, Ansatz). Namen: Knochen-IDs (Berührung) oder Knochenpunkte (Umkreis), beide ohne Seite,
# mit Platzhaltern; `@mitte` Körpermitte, `@oben`/`@unten`/`@vorn`/`@hinten`/`@aussen` äußerste Punkte des Teils, `@sehne` Sehnenanteil.
ENDEN: dict[str, tuple[list[str], list[str]]] = {
    "psoas-major": (_WIRBEL, ["trochanter-minor"]),
    "iliacus": (["fossa-iliaca", "crista-iliaca", "os-coxae"], ["trochanter-minor"]),
    "gluteus-maximus": (["os-coxae", "os-sacrum", "os-coccygis"], ["tuberositas-glutea", "@aussen"]),
    "gluteus-medius": (["os-coxae"], ["trochanter-major-spitze"]),
    "gluteus-minimus": (["os-coxae"], ["trochanter-major-spitze"]),
    "tensor-fasciae-latae": (["os-coxae"], ["@unten"]),
    "piriformis": (["os-sacrum"], ["femur"]),
    "obturatorius-internus": (["foramen-obturatum", "os-coxae"], ["femur"]),
    "gemellus-superior": (["os-coxae"], ["femur"]),
    "gemellus-inferior": (["os-coxae"], ["femur"]),
    "quadratus-femoris": (["os-coxae"], ["femur"]),
    "obturatorius-externus": (["os-coxae"], ["femur"]),
    "pectineus": (["os-coxae"], ["femur"]),
    "adductor-longus": (["os-coxae"], ["femur"]),
    "adductor-brevis": (["os-coxae"], ["femur"]),
    "adductor-magnus": (["os-coxae"], ["femur"]),
    "gracilis": (["os-coxae"], ["tibia"]),
    "sartorius": (["os-coxae"], ["tibia"]),
    "rectus-femoris": (["os-coxae"], _QUADRIZEPS),
    "vastus-medialis": (["femur"], _QUADRIZEPS),
    "vastus-lateralis": (["femur"], _QUADRIZEPS),
    "vastus-intermedius": (["femur"], _QUADRIZEPS),
    "biceps-femoris-caput-longum": (["os-coxae"], ["fibula"]),
    "biceps-femoris-caput-breve": (["femur"], ["fibula"]),
    "semitendinosus": (["os-coxae"], ["tibia"]),
    "semimembranosus": (["os-coxae"], ["tibia"]),
    "popliteus": (["femur"], ["tibia"]),
    "tibialis-anterior": (["tibia"], ["os-cuneiforme-mediale", "os-metatarsi-1"]),
    "extensor-hallucis-longus": (["fibula"], ["phalanx-*-1"]),
    "extensor-digitorum-longus": (["fibula"], _ZEHEN),
    "fibularis-tertius": (["fibula"], ["os-metatarsi-5"]),
    "fibularis-longus": (["fibula"], ["os-metatarsi-1", "os-cuneiforme-mediale"]),
    "fibularis-brevis": (["fibula"], ["os-metatarsi-5"]),
    "gastrocnemius": (["epicondylus-medialis", "epicondylus-lateralis"], ["@unten"]),
    "soleus": (["tibia", "fibula"], ["@unten"]),
    "plantaris": (["femur"], ["calcaneus"]),
    "tibialis-posterior": (["tibia", "fibula"], ["os-naviculare", "os-cuneiforme-*", "os-metatarsi-[2-4]"]),
    "flexor-digitorum-longus": (["tibia"], _ZEHEN),
    "flexor-hallucis-longus": (["fibula"], ["phalanx-distalis-1"]),
    "extensor-digitorum-brevis": (["calcaneus"], ["phalanx-*"]),
    "extensor-hallucis-brevis": (["calcaneus"], ["phalanx-*-1"]),
    "flexor-digitorum-brevis": (["calcaneus"], ["phalanx-media-[2-5]"]),
    "tendo-calcaneus": (["@oben"], ["calcaneus"]),
    "tractus-iliotibialis": (["@oben"], ["@unten"]),
    "trapezius-descendens": (["os-occipitale", "@mitte"], ["clavicula"]),
    "trapezius-transversa": (["@mitte"], ["acromion", "spina-scapulae"]),
    "trapezius-ascendens": (["@mitte"], ["spina-scapulae"]),
    "rhomboideus-major": (["@mitte"], ["scapula"]),
    "rhomboideus-minor": (["@mitte"], ["scapula"]),
    "levator-scapulae": (_WIRBEL, ["scapula"]),
    "serratus-anterior": (["costa-*"], ["margo-medialis-scapulae", "angulus-superior-scapulae", "angulus-inferior-scapulae"]),
    "pectoralis-minor": (["costa-*"], ["processus-coracoideus"]),
    "subclavius": (["costa-1"], ["clavicula"]),
    "deltoideus-clavicularis": (["clavicula"], ["tuberositas-deltoidea"]),
    "deltoideus-acromialis": (["scapula"], ["tuberositas-deltoidea"]),
    "deltoideus-spinalis": (["scapula"], ["tuberositas-deltoidea"]),
    "supraspinatus": (["scapula"], ["tuberculum-majus"]),
    "infraspinatus": (["scapula"], ["tuberculum-majus"]),
    "teres-minor": (["scapula"], ["tuberculum-majus"]),
    "subscapularis": (["scapula"], ["tuberculum-minus"]),
    "teres-major": (["scapula"], ["humerus"]),
    "latissimus-dorsi": (["@mitte", "os-coxae"], ["humerus"]),
    "pectoralis-major": (["clavicula", "@mitte", "costa-*"], ["humerus"]),
    "coracobrachialis": (["scapula"], ["humerus"]),
    "biceps-brachii-caput-longum": (["scapula"], ["radius"]),
    "biceps-brachii-caput-breve": (["scapula"], ["@unten"]),
    "brachialis": (["humerus"], ["ulna"]),
    "triceps-brachii-caput-longum": (["scapula"], ["olecranon"]),
    "triceps-brachii-caput-laterale": (["humerus"], ["olecranon"]),
    "triceps-brachii-caput-mediale": (["humerus"], ["olecranon"]),
    "anconeus": (["humerus"], ["ulna"]),
    "pronator-teres": (["humerus", "ulna"], ["radius"]),
    "flexor-carpi-radialis": (["humerus"], ["os-metacarpi-2"]),
    "flexor-carpi-ulnaris": (["humerus", "ulna"], ["os-pisiforme"]),
    "flexor-digitorum-superficialis": (["humerus", "ulna", "radius"], ["phalanx-media-manus-*"]),
    "flexor-digitorum-profundus": (["ulna"], ["phalanx-distalis-manus-*"]),
    "flexor-pollicis-longus": (["radius"], ["phalanx-distalis-manus-1"]),
    "pronator-quadratus": (["ulna"], ["radius"]),
    "brachioradialis": (["humerus"], ["processus-styloideus-radii"]),
    "extensor-carpi-radialis-longus": (["humerus"], ["os-metacarpi-2"]),
    "extensor-carpi-radialis-brevis": (["humerus"], ["os-metacarpi-3"]),
    "extensor-digitorum": (["humerus"], _FINGER),
    "extensor-carpi-ulnaris": (["humerus"], ["os-metacarpi-5"]),
    "supinator": (["humerus", "ulna"], ["radius"]),
    "abductor-pollicis-longus": (["ulna", "radius"], ["os-metacarpi-1"]),
    "adductor-pollicis": (["os-metacarpi-3", "os-capitatum"], ["phalanx-proximalis-manus-1"]),
    "rectus-abdominis": (["@oben"], ["@unten"]),
    "obliquus-externus-abdominis": (["costa-*"], ["@mitte", "tuberculum-pubicum", "crista-iliaca"]),
    "obliquus-internus-abdominis": (["crista-iliaca", "spina-iliaca-anterior-superior", "@hinten"], ["@mitte", "costa-1[0-2]"]),
    "transversus-abdominis": (["@hinten"], ["@mitte"]),
    "quadratus-lumborum": (["os-coxae"], ["costa-12"]),
    "diaphragma": (["costa-*", "vertebra-*"], ["@sehne"]),
    "sternocleidomastoideus": (["manubrium-sterni", "clavicula"], ["os-temporale"]),
    "platysma": (["@unten"], ["mandibula"]),
    "mylohyoideus": (["mandibula"], ["os-hyoideum", "@mitte"]),
    "masseter": (["os-zygomaticum", "os-temporale"], ["mandibula"]),
    "temporalis": (["os-parietale", "os-temporale", "os-frontale", "os-sphenoidale"], ["mandibula"]),
    "rectus-capitis-posterior-major": (["vertebra-c2"], ["os-occipitale"]),
    "rectus-capitis-posterior-minor": (["vertebra-c1"], ["os-occipitale"]),
    "obliquus-capitis-superior": (["vertebra-c1"], ["os-occipitale"]),
    "obliquus-capitis-inferior": (["vertebra-c2"], ["vertebra-c1"]),
    "rectus-capitis-anterior": (["vertebra-c1"], ["os-occipitale"]),
    "rectus-capitis-lateralis": (["vertebra-c1"], ["os-occipitale"]),
    "spinalis-capitis": (["@unten"], ["os-occipitale"]),
    "levatores-costarum": (_WIRBEL, ["costa-*"]),
    "serratus-posterior-superior": (["@mitte"], ["costa-*"]),
    "serratus-posterior-inferior": (["@mitte"], ["costa-*"]),
    "transversus-thoracis": (["@mitte"], ["@aussen"]),
    "pyramidalis": (["os-coxae"], ["@oben"]),
    "pubococcygeus": (["@vorn"], ["@hinten"]),
    "puboanalis": (["@vorn"], ["@hinten"]),
    "iliococcygeus": (["os-coxae"], ["os-coccygis", "@mitte"]),
    "coccygeus": (["os-coxae"], ["os-coccygis", "os-sacrum"]),
    "sphincter-ani-externus": (["@hinten"], ["@vorn"]),
    "pterygoideus-medialis": (["os-sphenoidale", "maxilla"], ["mandibula"]),
    "pterygoideus-lateralis": (["@vorn"], ["@hinten"]),
    "occipitofrontalis": (["@unten"], ["@oben"]),
    "temporoparietalis": (["@unten"], ["@oben"]),
    "corrugator-supercilii": (["@mitte"], ["@aussen"]),
    "procerus": (["@unten"], ["@oben"]),
    "orbicularis-oculi": (["@mitte"], ["@aussen"]),
    "nasalis": (["@unten"], ["@oben"]),
    "depressor-septi-nasi": (["maxilla"], ["@mitte"]),
    "levator-labii-superioris-alaeque-nasi": (["@oben"], ["@unten"]),
    "levator-labii-superioris": (["@oben"], ["@unten"]),
    "zygomaticus-minor": (["os-zygomaticum"], ["@mitte"]),
    "zygomaticus-major": (["os-zygomaticum"], ["@mitte"]),
    "levator-anguli-oris": (["@oben"], ["@unten"]),
    "risorius": (["@aussen"], ["@mitte"]),
    "buccinator": (["@hinten"], ["@vorn"]),
    "orbicularis-oris": (["@aussen"], ["@mitte"]),
    "depressor-anguli-oris": (["@unten"], ["@oben"]),
    "depressor-labii-inferioris": (["@unten"], ["@oben"]),
    "mentalis": (["@oben"], ["@unten"]),
}
# Zwischenrippenmuskeln: Die Strömung liefe den kürzesten Weg, senkrecht von Rippe zu Rippe. Sie ziehen aber schräg:
# außen nach vorn unten, innen gekreuzt dazu nach hinten unten.
SCHRAEG = {"intercostales-externi": 1.0, "intercostales-interni": -1.0, "intercostales-intimi": -1.0}


def ohne_seite(kennung: str) -> str:
    return kennung[:-2] if kennung.endswith(("-r", "-l")) else kennung


def _einheit(v: np.ndarray) -> np.ndarray:
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return np.divide(v, n, out=np.zeros_like(v), where=n > 1e-15)


def _tangential(v: np.ndarray, normalen: np.ndarray) -> np.ndarray:
    return v - normalen * np.einsum("ij,ij->i", v, normalen)[:, None]


# --- Abstand zu Knochen -------------------------------------------------------------------------------------------------

def verdichten(punkte: np.ndarray, dreiecke: np.ndarray, weite: float = 0.003) -> np.ndarray:
    """Punktwolke der Oberfläche mit höchstens etwa `weite` Abstand (große Dreiecke bekommen Zwischenpunkte)."""
    t = punkte[dreiecke]
    laenge = np.sqrt(np.max([((t[:, i] - t[:, (i + 1) % 3]) ** 2).sum(axis=1) for i in range(3)], axis=0))
    stufe = np.clip(np.ceil(laenge / weite), 1, 14).astype(int)
    aus = [punkte]
    for n in np.unique(stufe[stufe > 1]):
        uv = np.array([(i / n, j / n) for i in range(n + 1) for j in range(n + 1 - i)])
        aus.append(np.einsum("kc,fcx->fkx", np.c_[1 - uv.sum(axis=1), uv], t[stufe == n]).reshape(-1, 3))
    return np.concatenate(aus)


class Nachbarschaft:
    """Abstand zu einer Punktwolke, genau bis `weite`, darüber unendlich (Raster aus Würfeln der Kante `weite`)."""

    def __init__(self, punkte: np.ndarray, weite: float = KONTAKT):
        self.weite = weite
        schluessel = self._schluessel(np.floor(punkte / weite).astype(np.int64))
        folge = np.argsort(schluessel, kind="stable")
        self.schluessel, self.punkte = schluessel[folge], punkte[folge]

    @staticmethod
    def _schluessel(zelle: np.ndarray) -> np.ndarray:
        z = zelle + 2**19
        return (z[:, 0] << 40) + (z[:, 1] << 20) + z[:, 2]

    def abstand(self, q: np.ndarray) -> np.ndarray:
        aus = np.full(len(q), np.inf)
        zelle = np.floor(q / self.weite).astype(np.int64)
        for versatz in itertools.product((-1, 0, 1), repeat=3):
            k = self._schluessel(zelle + versatz)
            a, e = np.searchsorted(self.schluessel, k, "left"), np.searchsorted(self.schluessel, k, "right")
            for i in np.flatnonzero(e > a):
                d = float(np.sqrt(((self.punkte[a[i] : e[i]] - q[i]) ** 2).sum(axis=1).min()))
                if d <= self.weite and d < aus[i]:
                    aus[i] = d
        return aus


class Umgebung:
    """Knochen (ID → Punkte, Dreiecke) und Knochenpunkte (ID → Orte (k, 3)), auf die sich `ENDEN` bezieht."""

    def __init__(self, knochen: dict[str, tuple[np.ndarray, np.ndarray]], punkte: dict[str, np.ndarray]):
        self.knochen, self.punkte = knochen, punkte
        self._nah: dict[str, Nachbarschaft] = {}

    def _namen(self, muster: str, seite: str, vorrat) -> list[str]:
        for m in ([muster + seite] if seite else []) + [muster]:
            treffer = sorted(k for k in vorrat if fnmatch.fnmatchcase(k, m) and (m != muster or not seite or not k.endswith(("-r", "-l"))))
            if treffer:
                return treffer
        return []

    def nah(self, muster: str, seite: str, q: np.ndarray) -> np.ndarray:
        """Maske der Punkte q am genannten Knochen oder Knochenpunkt; ValueError bei unbekanntem Namen."""
        orte = self._namen(muster, seite, self.punkte)
        if orte:
            return np.min([np.linalg.norm(q - ort, axis=1) for o in orte for ort in np.atleast_2d(self.punkte[o])], axis=0) <= PUNKT_RADIUS
        netze = self._namen(muster, seite, self.knochen)
        if not netze:
            raise ValueError(f"Faserende unbekannt: {muster}{seite}")
        maske = np.zeros(len(q), dtype=bool)
        for n in netze:
            if n not in self._nah:
                self._nah[n] = Nachbarschaft(verdichten(*self.knochen[n]))
            maske |= np.isfinite(self._nah[n].abstand(q))
        return maske


# --- Strömung auf dem Netz ----------------------------------------------------------------------------------------------

def _teile(n: int, dreiecke: np.ndarray) -> np.ndarray:
    """Teilnummer je Punkt."""
    nr = np.arange(n)
    a = np.concatenate([dreiecke[:, 0], dreiecke[:, 1], dreiecke[:, 2]])
    b = np.concatenate([dreiecke[:, 1], dreiecke[:, 2], dreiecke[:, 0]])
    while True:
        klein = np.minimum(nr[a], nr[b])
        neu = nr.copy()
        np.minimum.at(neu, a, klein)
        np.minimum.at(neu, b, klein)
        neu = neu[neu]
        if (neu == nr).all():
            return np.unique(nr, return_inverse=True)[1]
        nr = neu


def _kanten(p: np.ndarray, d: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Kanten a < b mit Kotangens-Gewicht. Negative Gewichte (stumpfe Winkel) bleiben: Abgeschnitten verziehen sie die
    Strömung um bis zu 18°. Fast entartete Dreiecke machten das Gleichungssystem unlösbar; darum werden alle Kantenlängen
    um denselben winzigen Betrag verlängert, bis jedes Dreieck ein echtes ist (nach Sharp und Crane 2020), und die Winkel
    aus den Längen gerechnet."""
    laenge = np.stack([np.linalg.norm(p[d[:, (i + 1) % 3]] - p[d[:, (i + 2) % 3]], axis=1) for i in range(3)], axis=1)  # gegenüber i
    luft = laenge.sum(axis=1) - 2 * laenge.max(axis=1)
    laenge = laenge + max(0.0, ECHT * float(laenge.mean()) - float(luft.min()))
    q = laenge**2
    s = laenge.sum(axis=1) / 2
    flaeche4 = 4 * np.sqrt(np.maximum(s * np.prod(s[:, None] - laenge, axis=1), 1e-30))
    schluessel = [np.minimum(d[:, (i + 1) % 3], d[:, (i + 2) % 3]).astype(np.int64) * len(p) + np.maximum(d[:, (i + 1) % 3], d[:, (i + 2) % 3]) for i in range(3)]
    gewicht = [0.5 * (q[:, (i + 1) % 3] + q[:, (i + 2) % 3] - q[:, i]) / flaeche4 for i in range(3)]
    eindeutig, rueck = np.unique(np.concatenate(schluessel), return_inverse=True)
    w = np.bincount(rueck, weights=np.concatenate(gewicht))
    return eindeutig // len(p), eindeutig % len(p), w


def _durch_die_dicke(p: np.ndarray, normalen: np.ndarray, flaeche: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Kanten von jedem Punkt zum Punkt gegenüber (nach innen, Normale entgegengesetzt), höchstens `DICKE` entfernt.
    Leitwert 2 · Fläche / Dicke²: Jede Seite steht für die halbe Dicke, die Leitung quer dazu nimmt mit der Dicke ab."""
    n = len(p)
    ziele = np.arange(0, n, max(1, n // 4000))
    a, b, w = [], [], []
    for start in range(0, n, 1024):
        ids = np.arange(start, min(start + 1024, n))
        weg = p[ziele][None] - p[ids][:, None]
        abstand = np.sqrt((weg**2).sum(axis=2))
        tief = -np.einsum("ikc,ic->ik", weg, normalen[ids])
        gut = (abstand < DICKE) & (tief > 0.7 * abstand) & (normalen[ids] @ normalen[ziele].T < -0.3)
        abstand = np.where(gut, abstand, np.inf)
        j = abstand.argmin(axis=1)
        h = abstand[np.arange(len(ids)), j]
        ok = np.isfinite(h)
        a.append(ids[ok])
        b.append(ziele[j[ok]])
        w.append(2 * flaeche[ids[ok]] / np.maximum(h[ok], 0.001) ** 2)
    return np.concatenate(a), np.concatenate(b), np.concatenate(w)


def _stroemung(n: int, a: np.ndarray, b: np.ndarray, w: np.ndarray, quelle: np.ndarray) -> np.ndarray:
    """Löst L u = quelle (Summe der Quelle 0) mit konjugierten Gradienten."""
    diag = np.bincount(a, w, n) + np.bincount(b, w, n)
    vor = np.maximum(diag, 0.05 * float(np.median(diag)))  # Vorkonditionierer

    def laplace(x: np.ndarray) -> np.ndarray:
        return diag * x - np.bincount(a, w * x[b], n) - np.bincount(b, w * x[a], n)

    u, r = np.zeros(n), quelle - quelle.mean()
    z = r / vor
    p, rz = z.copy(), float(r @ z)
    stopp = 1e-12 * float(r @ r)
    for _ in range(MAX_SCHRITTE):
        if float(r @ r) <= stopp:
            break
        ap = laplace(p)
        alpha = rz / max(float(p @ ap), 1e-300)
        u += alpha * p
        r -= alpha * ap
        z = r / vor
        rz, alt = float(r @ z), rz
        p = z + rz / max(alt, 1e-300) * p
    rest = float(np.linalg.norm(quelle - quelle.mean() - laplace(u)) / max(np.linalg.norm(quelle), 1e-300))
    if not rest < 1e-3:  # lieber abbrechen als verwirbelte Fasern ausliefern
        raise ArithmeticError(f"Faserströmung nicht gelöst: Restfehler {rest:.1e} bei {n} Punkten")
    return u


def _richtung(p: np.ndarray, d: np.ndarray, normalen: np.ndarray, u: np.ndarray, a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Gefälle −∇u je Punkt, nach Fläche gemittelt und geglättet. Geglättet wird die Einheitsrichtung, gewichtet mit der
    Stärke der Strömung bis zum Median: Stillstände (Umkehrpunkte) übernehmen so die Richtung ihrer Umgebung."""
    t = p[d]
    n2 = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    f2 = np.maximum(np.linalg.norm(n2, axis=1, keepdims=True), 1e-18)
    nf = n2 / f2
    g = -sum(u[d[:, i]][:, None] * np.cross(nf, t[:, (i + 2) % 3] - t[:, (i + 1) % 3]) for i in range(3))  # · Fläche
    n = len(p)
    v = np.stack([sum(np.bincount(d[:, i], g[:, c], n) for i in range(3)) for c in range(3)], axis=1)
    flaeche = np.maximum(sum(np.bincount(d[:, i], f2[:, 0], n) for i in range(3)), 1e-18)
    v = _tangential(v / flaeche[:, None], normalen)
    betrag = np.linalg.norm(v, axis=1)
    v = v / np.maximum(betrag, max(float(np.median(betrag)), 1e-30))[:, None]
    grad = np.maximum(np.bincount(a, minlength=n) + np.bincount(b, minlength=n), 1)[:, None]
    kante = float(np.linalg.norm(p[a] - p[b], axis=1).mean())
    for _ in range(int(np.clip(round(4 * (GLAETTUNG / kante) ** 2), 4, 150))):
        mittel = np.stack([np.bincount(a, v[b, c], n) + np.bincount(b, v[a, c], n) for c in range(3)], axis=1) / grad
        v = _tangential(0.5 * v + 0.5 * mittel, normalen)
    return v


def _achse(p: np.ndarray) -> np.ndarray:
    achse = np.linalg.eigh(np.cov((p - p.mean(axis=0)).T))[1][:, 2]
    return achse if achse[np.argmax(np.abs(achse))] > 0 else -achse


def _enden(name: str, seite: str, p: np.ndarray, sehne: np.ndarray, umgebung: Umgebung | None) -> tuple[np.ndarray, np.ndarray]:
    """Masken (Ursprung, Ansatz) eines Teils."""
    achse = _achse(p)
    t = (p - p.mean(axis=0)) @ achse
    if achse[1] > 0:  # ohne Eintrag: von oben nach unten
        t = -t
    rand = ENDE * np.ptp(t)
    standard = t <= t.min() + rand, t >= t.max() - rand
    if name not in ENDEN or umgebung is None:
        return standard
    besonders = {
        "@mitte": np.abs(p[:, 0]) <= max(0.012, np.abs(p[:, 0]).min() + 0.004),
        "@oben": p[:, 1] >= p[:, 1].max() - ENDE * np.ptp(p[:, 1]),
        "@unten": p[:, 1] <= p[:, 1].min() + ENDE * np.ptp(p[:, 1]),
        "@hinten": p[:, 2] <= p[:, 2].min() + ENDE * np.ptp(p[:, 2]),
        "@vorn": p[:, 2] >= p[:, 2].max() - ENDE * np.ptp(p[:, 2]),
        "@aussen": np.abs(p[:, 0]) >= np.abs(p[:, 0]).max() - ENDE * np.ptp(np.abs(p[:, 0])),
        "@sehne": sehne > 0.5,
    }
    masken = [np.any([besonders[m] if m in besonders else umgebung.nah(m, seite, p) for m in seiten], axis=0) for seiten in ENDEN[name]]
    # ein Teil ohne Berührung (z. B. einzelne Sehne): sein vom anderen Ende entferntestes Stück
    for i in (0, 1):
        anderes = masken[1 - i]
        if masken[i].sum() < 3:
            if anderes.sum() < 3:
                return standard
            fern = np.linalg.norm(p - p[anderes].mean(axis=0), axis=1)
            masken[i] = fern >= fern.max() - ENDE * np.ptp(fern)
    beide = masken[0] & masken[1]
    return masken[0] & ~beide, masken[1] & ~beide


def faserrichtung(
    kennung: str, punkte: np.ndarray, dreiecke: np.ndarray, normalen: np.ndarray, sehne: np.ndarray, umgebung: Umgebung | None = None,
) -> np.ndarray:
    """Einheitsvektoren (n, 3) in der Tangentialebene, vom Ursprung zum Ansatz; siehe Modulkopf."""
    punkte, normalen = np.asarray(punkte, dtype=float), _einheit(np.asarray(normalen, dtype=float))
    name, seite = ohne_seite(kennung), kennung[len(ohne_seite(kennung)) :]
    if name in SCHRAEG:  # Brustkorb: Achse nach unten, „vorn“ entlang der Wand
        aussen = punkte * [1, 0, 1] - [0, 0, float(np.median(punkte[:, 2]))]
        vorn = _einheit(np.cross(_einheit(aussen), [0.0, 1.0, 0.0]) * np.sign(punkte[:, [0]]))
        return _einheit(_tangential(np.array([0.0, -1.0, 0.0]) + SCHRAEG[name] * vorn, normalen))
    aus = np.zeros_like(punkte)
    welcher = _teile(len(punkte), dreiecke) if len(dreiecke) else np.arange(len(punkte))
    neu = np.zeros(len(punkte), dtype=np.int64)
    for nr in range(int(welcher.max()) + 1 if len(punkte) else 0):
        ids = np.flatnonzero(welcher == nr)
        p, nor = punkte[ids], normalen[ids]
        if len(ids) < MIN_PUNKTE:
            aus[ids] = _tangential(np.tile(_achse(p) if len(ids) > 2 else [0.0, -1.0, 0.0], (len(ids), 1)), nor)
            continue
        neu[ids] = np.arange(len(ids))
        d = neu[dreiecke[welcher[dreiecke[:, 0]] == nr]]
        flaeche = np.zeros(len(ids))
        f = np.linalg.norm(np.cross(p[d[:, 1]] - p[d[:, 0]], p[d[:, 2]] - p[d[:, 0]]), axis=1)
        for i in range(3):
            flaeche += np.bincount(d[:, i], f, len(ids))
        her, hin = _enden(name, seite, p, sehne[ids], umgebung)
        if not flaeche[her].sum() or not flaeche[hin].sum():
            her, hin = _enden("", seite, p, sehne[ids], None)
        quelle = np.where(her, flaeche, 0.0) / flaeche[her].sum() - np.where(hin, flaeche, 0.0) / flaeche[hin].sum()
        a, b, w = _kanten(p, d)
        qa, qb, qw = _durch_die_dicke(p, nor, flaeche / 6)  # Fläche je Punkt: ein Drittel der Dreiecke (doppelt gezählt)
        u = _stroemung(len(ids), np.r_[a, qa], np.r_[b, qb], np.r_[w, qw], quelle)
        aus[ids] = _richtung(p, d, nor, u, a, b)
    leer = np.linalg.norm(aus, axis=1) < 1e-9
    aus[leer] = _tangential(np.tile(_achse(punkte), (int(leer.sum()), 1)), normalen[leer]) if leer.any() else aus[leer]
    return _einheit(aus)
