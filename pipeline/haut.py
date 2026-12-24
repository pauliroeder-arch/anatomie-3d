"""Haut und Tastpunkte (Palpation).

Z-Anatomy hat keine einzelne Hautfläche, aber die Körperregionen („Anterior region of thigh“ …) als dünne Schalen,
zusammen die Körperoberfläche. Nur die rechten Regionen werden genommen und an x = 0 gespiegelt (wie die Knochen),
verschweißt, Löcher (Augen, Mund, Nägel) geschlossen und geglättet, das Gesicht stärker: keine Personenmerkmale.

Tastpunkte: je Eintrag aus content/tasten.toml Punkte auf dem Knochen (rechts, links gespiegelt) und ihre Projektion
auf die Haut. Grundlage sind die Anker aus strukturen.json; Ränder und Flächen bekommen mehrere Punkte, Netze ohne
Anker (Rippenspitzen, Meniskus …) eine Regel auf ihrem Z-Anatomy-Netz. Pulsstellen liegen auf der Mittellinie ihrer
Arterie an der belegten Stelle (PULSE).
"""

from __future__ import annotations

import numpy as np

from pipeline.geometrie import bereinigen, loecher_schliessen, naechster_oberflaechenpunkt, punktnormalen, strahltreffer
from pipeline.zanatomy import weltgeometrie

# Körperregionen der rechten Seite (ohne „.r“). Ohne Nägel, Wimpern, Gelenkkapseln, innere Häute und ohne
# „Urogenital region“ (keine Genitalform): das Loch wird geschlossen und glatt gespannt.
REGIONEN = (
    "Angle of mouth", "Anterior region of ankle", "Anterior region of arm", "Anterior region of elbow",
    "Anterior region of forearm", "Anterior region of knee", "Anterior region of leg", "Anterior region of thigh",
    "Anterior region of wrist", "Auricular region", "Buccal region", "Carotid triangle", "Cubital fossa",
    "Deltoid region", "Deltopectoral triangle", "Distal transverse arch of foot", "Dorsal surfaces of digits of hand",
    "Dorsum of foot", "Dorsum of hand", "Epigastric region", "Femoral triangle", "Frontal region", "Gluteal region",
    "Greater supraclavicular fossa", "Hallucial eminence", "Heel region", "Hip region", "Hypochondriac region",
    "Hypogastric region", "Infra-orbital region", "Infraclavicular fossa", "Inframammary region", "Infrascapular region",
    "Inguinal region", "Interscapular region", "Labial commissure", "Lateral bicipital groove", "Lateral border of foot",
    "Lateral border of forearm", "Lateral malleolus", "Lateral part of longitudinal arch of foot",
    "Lateral region of abdomen", "Lateral region of neck", "Lateral region of thorax", "Lateral retromalleolar region",
    "Lumbar region", "Mammary region", "Mastoid region", "Medial border of foot", "Medial border of forearm",
    "Medial malleolus", "Medial part of longitudinal arch of foot", "Medial retromalleolar region", "Mental region",
    "Mentolabial sulcus", "Metatarsal region", "Muscular triangle", "Nasal region", "Nasolabial sulcus",
    "Occipital region", "Oral region", "Orbital region", "Palm", "Palmar surfaces of digits of hand", "Parietal region",
    "Parotideomasseteric region", "Pectoral region", "Plantar surfaces of digits of foot", "Popliteal fossa",
    "Posterior auricular groove", "Posterior region of arm", "Posterior region of elbow", "Posterior region of forearm",
    "Posterior region of knee", "Posterior region of leg", "Posterior region of neck", "Posterior region of thigh",
    "Posterior region of wrist", "Presternal region", "Proximal transverse arch of foot", "Sacral region",
    "Scapular region", "Sole", "Sternocleidomastoid region", "Submandibular triangle", "Submental triangle",
    "Temporal region", "Umbilical region", "Vertebral region", "Zygomatic region",
)
SCHWEISSEN = 3e-4  # m: so nah liegende Punkte benachbarter Regionen werden einer
SCHRITT = (0.06, 0.68, 0.87, -0.07)  # m: |x| bis, y von, y bis, z ab: der Kasten, der glatt gespannt wird
ABHEBEN = 1.5e-3  # m: die Haut steht ein wenig ab, damit Muskeln und Knochen nicht durchstechen


def haut_netz(bf) -> tuple[np.ndarray, np.ndarray]:
    """Punkte (App-Koordinaten, Meter) und Dreiecke der Haut, spiegelgleich an x = 0."""
    punkte, dreiecke, versatz = [], [], 0
    for name in REGIONEN:
        p, d = weltgeometrie(bf, f"{name}.r")
        punkte.append(p)
        dreiecke.append(d + versatz)
        versatz += len(p)
    p, d = np.concatenate(punkte), np.concatenate(dreiecke)
    p = np.concatenate([p, p * [-1.0, 1.0, 1.0]])
    d = np.concatenate([d, d[:, ::-1] + versatz])
    p, d = verschweissen(p, d, SCHWEISSEN)
    p, d = loecher_schliessen(*bereinigen(p, d))
    p = entschaerfen(glaetten_haut(p, d), d)
    return p + ABHEBEN * punktnormalen(p, d), d.astype(np.int32)


def verschweissen(punkte: np.ndarray, dreiecke: np.ndarray, abstand: float) -> tuple[np.ndarray, np.ndarray]:
    """Punkte im selben Raster der Weite `abstand` zu einem; Dreiecke dabei entartet fallen weg."""
    schluessel = np.round(punkte / abstand).astype(np.int64)
    _, erste, zu = np.unique(schluessel, axis=0, return_index=True, return_inverse=True)
    d = zu.reshape(-1)[dreiecke]
    gut = (d[:, 0] != d[:, 1]) & (d[:, 1] != d[:, 2]) & (d[:, 0] != d[:, 2])
    return punkte[erste], d[gut]


def _mittel_der_nachbarn(punkte: np.ndarray, kanten: np.ndarray, anzahl: np.ndarray) -> np.ndarray:
    summe = np.zeros_like(punkte)
    np.add.at(summe, kanten[:, 0], punkte[kanten[:, 1]])
    return summe / np.maximum(anzahl, 1)[:, None]


def _kanten(dreiecke: np.ndarray, punkte: int) -> tuple[np.ndarray, np.ndarray]:
    k = np.concatenate([dreiecke[:, [0, 1]], dreiecke[:, [1, 2]], dreiecke[:, [2, 0]]])
    k = np.unique(np.concatenate([k, k[:, ::-1]]), axis=0)
    return k, np.bincount(k[:, 0], minlength=punkte).astype(float)


def entschaerfen(punkte: np.ndarray, dreiecke: np.ndarray, runden: int = 1500) -> np.ndarray:
    """Schritt: alles im Kasten wird zur glatten Spannfläche zwischen seinem Rand (keine Genitalform)."""
    k, anzahl = _kanten(dreiecke, len(punkte))
    im = (np.abs(punkte[:, 0]) < SCHRITT[0]) & (punkte[:, 1] > SCHRITT[1]) & (punkte[:, 1] < SCHRITT[2]) & (punkte[:, 2] > SCHRITT[3])
    p = punkte.copy()
    for _ in range(runden):
        p[im] = _mittel_der_nachbarn(p, k, anzahl)[im]
    return p


def glaetten_haut(punkte: np.ndarray, dreiecke: np.ndarray, runden: int = 6, gesicht: int = 30) -> np.ndarray:
    """Taubin (ohne Schrumpfen) über den ganzen Körper; danach das Gesicht (vorne am Kopf) weich zur Puppe."""
    k, anzahl = _kanten(dreiecke, len(punkte))
    p = punkte.copy()
    for _ in range(runden):
        for faktor in (0.5, -0.53):
            p = p + faktor * (_mittel_der_nachbarn(p, k, anzahl) - p)
    # Gewicht 0…1: Kopf (y > 1,49 m) und vorne (z > 0,045 m), mit weichem Übergang
    w = np.clip((p[:, 1] - 1.49) / 0.02, 0, 1) * np.clip((p[:, 2] - 0.045) / 0.025, 0, 1)
    for _ in range(gesicht):
        p = p + 0.6 * w[:, None] * (_mittel_der_nachbarn(p, k, anzahl) - p)
    return p


# ------------------------------------------------------------------ Tastpunkte

# Netze ohne Anker: Z-Anatomy-Objekt und Regel
NETZ_REGELN = {
    "meniscus-medialis-r": ("Medial meniscus.r", "innen"),
    "tibialis-anterior-r": ("Tibialis anterior muscle.r", "sehne_knoechel"),
    "clavicula-r": ("Clavicle.r", "laterales_drittel"),
    "os-pisiforme-r": ("Pisiform bone.r", "mitte"),
    "costa-11-r": ("Eleventh rib.r", "rippenende"),
    "costa-12-r": ("Twelfth rib.r", "rippenende"),
    "patella-r": ("Patella.r", "vorderflaeche"),
    "extensor-digitorum-longus-r": ("Tendon of extensor digitorum longus.r", "sehnen_fussruecken"),
}
# Netze ohne Anker (oder mit mehreren Stellen): in Scheiben senkrecht zur Achse (0 = x, 1 = y, 2 = z) an den Werten (m)
# der Punkt der rechten Seite, der am weitesten in die Richtung reicht: (Z-Anatomy-Objekt, Achse, Werte, Richtung)
SCHNITTE = {
    "margo-anterior-tibiae": ("Tibia.r", 1, (0.18, 0.23, 0.28, 0.33), (0, 0, 1)),
    "mandibula": ("Mandible", 2, (0.009,), (0, 1, 0)),  # Gelenkfortsatz, dicht vor dem äußeren Gehörgang
    "os-zygomaticum-r": ("Zygomatic bone.r", 1, (1.575,), (-0.6, 0, 0.8)),
    "corpus-ossis-hyoidei": ("Hyoid bone", 0, (0.0,), (0, 0, 1)),
    "larynx": ("Thyroid cartilage", 0, (0.0,), (0, 0, 1)),
    "vertebra-c6": ("Vertebra C6", 1, (1.459,), (0, 0, -1)),
    "vertebra-l4": ("Vertebra L4", 1, (1.003,), (0, 0, -1)),
    "tendo-calcaneus-r": ("Calcaneal tendon.r", 1, (0.05, 0.075, 0.1), (0, 0, -1)),
    "tibialis-posterior-r": ("Tibialis posterior muscle.r", 1, (0.056, 0.07), (1, 0, 0)),
    "extensor-hallucis-longus-r": ("Extensor hallucis longus.r", 2, (0.02, 0.045, 0.07), (0, 1, 0)),
    "abductor-hallucis-r": ("Abductor hallucis.r", 2, (-0.03, -0.01), (1, 0, 0)),
    "flexor-carpi-ulnaris-r": ("Humeral head of flexor carpi ulnaris.r", 1, (0.86, 0.875), (0, 0, 1)),
    "trapezius-descendens-r": ("Ascending part of trapezius muscle.r", 0, (-0.05, -0.065, -0.08), (0, 1, 0)),
}
# Ränder und Flächen: Zwischenpunkte (Anteile) auf der Strecke zum zweiten Punkt, auf den Knochen eingerastet
STRECKEN = {
    "crista-iliaca": ("os-coxae-r", "Hip bone.r", ["spina-iliaca-anterior-superior", None, "spina-iliaca-posterior-superior"]),
    "spina-scapulae": ("scapula-r", "Scapula.r", [None, "acromion"]),
}
# Pulsstellen: (Gefäß, Achse, Wert in m): dort schneidet die Mittellinie der Arterie die Ebene. Belege stehen in
# content/tasten.toml, die Lage zu den Nachbarn prüft test-js/pulslage.test.mjs an den ausgelieferten Modellen.
PULSE = {
    # halbe Länge des M. sternocleidomastoideus (1382 bis 1575), neben dem Schildknorpel (1461 bis 1499), unter der Gabel (1486)
    "puls-a-carotis-communis": ("a-carotis-communis-r", 1, 1.480),
    "puls-a-brachialis-oberarm": ("a-brachialis-r", 1, 1.170),  # am Bizepsrand; weiter oben liegt der Arm im Modell am Rumpf an
    "puls-a-brachialis-ellenbeuge": ("a-brachialis-r", 1, 1.115),  # über der Teilung (1090), auf Höhe der Epikondylen
    "puls-a-radialis": ("a-radialis-r", 1, 0.884),  # 2 bis 3 cm über dem Handgelenk (Proc. styloideus radii 856)
    "puls-a-radialis-tabatiere": ("a-radialis-r", 1, 0.850),  # zwischen den Sehnen von Extensor pollicis longus und brevis
    "puls-a-ulnaris": ("a-ulnaris-r", 1, 0.880),  # neben der Sehne des M. flexor carpi ulnaris (Proc. styloideus ulnae 856)
    "puls-a-femoralis": ("a-femoralis-r", 1, 0.853),  # dicht unter dem Leistenband (dort 867)
    "puls-a-poplitea": ("a-poplitea-r", 1, 0.412),  # unter dem Gelenkspalt (424), hinter dem Tibiakopf
    "puls-a-tibialis-posterior": ("a-tibialis-posterior-r", 1, 0.085),  # Höhe des Malleolus medialis
    "puls-a-dorsalis-pedis": ("a-dorsalis-pedis-r", 2, 0.010),  # am Vorderrand des Os naviculare
}
# Richtung nach außen, wenn die nächste Hautstelle anatomisch falsch läge (z. B. tief im Becken)
RICHTUNG = {
    "spina-ischiadica": (0.0, 0.0, -1.0),
    "tuber-ischiadicum": (0.0, -0.3, -1.0),
    "spina-iliaca-posterior-superior": (0.0, 0.0, -1.0),
    "spina-iliaca-anterior-superior": (0.0, 0.0, 1.0),
    "vertebra-prominens": (0.0, 0.0, -1.0),
    "incisura-jugularis": (0.0, 0.0, 1.0),
    "angulus-sterni": (0.0, 0.0, 1.0),
    "processus-mastoideus": (-1.0, 0.0, 0.0),
    "trochanter-major": (-1.0, 0.0, 0.0),
    "sulcus-nervi-ulnaris": (0.7, 0.0, -1.0),
    "vertebra-c6": (0.0, 0.0, -1.0),
    "vertebra-l4": (0.0, 0.0, -1.0),
    "tendo-calcaneus-r": (0.0, 0.0, -1.0),
    "mandibula": (-1.0, 0.0, 0.0),
    "processus-coracoideus": (0.0, 0.0, 1.0),
    "hamulus-ossis-hamati": (0.0, 0.0, 1.0),
    "larynx": (0.0, 0.0, 1.0),
    "patella-r": (0.0, 0.0, 1.0),
    "caput-ossis-metatarsi-3": (0.0, -1.0, 0.0),
    "puls-a-carotis-communis": (0.15, 0.0, 1.0),  # Haut vor dem Vorderrand des M. sternocleidomastoideus, nicht seitlich auf Muskel und Vene
    "puls-a-brachialis-oberarm": (1.0, 0.0, 0.5),  # Innenseite, eine Spur nach vorn: von vorn zu sehen
    "puls-a-femoralis": (0.0, -0.35, 1.0),  # der nächste Hautpunkt läge über der Vene
    "puls-a-poplitea": (0.0, 0.0, -1.0),
}


def schnitt_punkte(punkte: np.ndarray, achse: int, werte, richtung, halb: float = 0.006) -> list[np.ndarray]:
    """Je Wert der Punkt der Scheibe (± `halb`) auf der rechten Seite, der am weitesten in `richtung` reicht."""
    p = np.asarray(punkte)
    aus = []
    for wert in werte:
        nah = p[(np.abs(p[:, achse] - wert) < halb) & (p[:, 0] < 0.002)]
        if not len(nah):
            raise ValueError(f"Schnitt: kein Punkt bei {wert} (Achse {achse})")
        aus.append(nah[np.argmax(nah @ np.asarray(richtung, dtype=np.float64))])
    return aus


def netz_punkte(punkte: np.ndarray, regel: str) -> list[np.ndarray]:
    """Tastpunkte auf einem Netz der rechten Seite (x < 0, innen ist +x, vorne +z)."""
    p = np.asarray(punkte)
    if regel == "mitte":
        return [p.mean(axis=0)]
    if regel == "vorderflaeche":  # Mitte der Vorderfläche
        mitte = (p.min(axis=0) + p.max(axis=0)) / 2
        return [p[np.argmin(np.linalg.norm(p - [mitte[0], mitte[1], p[:, 2].max() + 0.01], axis=1))]]
    if regel == "innen":  # vorne innen am Gelenkspalt
        return [p[np.argmax(p[:, 0] + 0.5 * p[:, 2])]]
    if regel == "rippenende":  # das Ende, das am weitesten von der Wirbelsäule weg ist
        abstand = np.hypot(p[:, 0], p[:, 2] - p[:, 2].min())
        ende = p[abstand >= abstand.max() - 0.006]
        return [ende.mean(axis=0)]
    if regel == "laterales_drittel":  # Oberkante, drei Stellen im äußeren Drittel
        unten, oben = p[:, 0].min(), p[:, 0].max()
        breite = (oben - unten) / 3
        aus = []
        for anteil in (0.2, 0.5, 0.8):
            x = unten + breite * anteil
            nah = p[np.abs(p[:, 0] - x) < 0.006]
            aus.append(nah[np.argmax(nah[:, 1])])
        return aus
    if regel == "sehne_knoechel":  # Sehne vorne über dem Sprunggelenk: zwei Höhen
        aus = []
        for y in (0.095, 0.125):
            nah = p[np.abs(p[:, 1] - y) < 0.006]
            if not len(nah):
                raise ValueError(f"Sehne: kein Punkt bei y = {y}")
            aus.append(nah[np.argmax(nah[:, 2])])
        return aus
    if regel == "sehnen_fussruecken":  # vier Sehnen zu den Zehen II–V: je die Oberseite, an zwei Stellen des Fußrückens
        aus = []
        for z in (0.04, 0.07):
            nah = p[np.abs(p[:, 2] - z) < 0.004]
            nah = nah[np.argsort(nah[:, 0])]
            sehnen = np.split(nah, np.flatnonzero(np.diff(nah[:, 0]) > 0.003) + 1)
            aus.extend(s[np.argmax(s[:, 1])] for s in sehnen)
        return aus
    raise ValueError(f"unbekannte Regel {regel}")


def haut_projektion(anker: np.ndarray, punkte: np.ndarray, dreiecke: np.ndarray, richtung=None) -> np.ndarray:
    """Stelle der Haut über dem Knochenpunkt: entlang `richtung` der erste Schnitt nach außen, sonst der nächste Punkt."""
    if richtung is not None:
        t = strahltreffer(anker, richtung, punkte, dreiecke)[0]
        vorne = t[t > 0]
        if len(vorne):
            r = np.asarray(richtung, dtype=np.float64)
            return anker + r / np.linalg.norm(r) * vorne.min()
    return naechster_oberflaechenpunkt(punkte, dreiecke, anker)[0]


def puls_punkt(linien: list[tuple[np.ndarray, np.ndarray]], achse: int, wert: float) -> np.ndarray:
    """Schnitt der Mittellinie(n) eines Gefäßes mit der Ebene `achse` = `wert`; gibt es mehrere, der im dicksten Teil."""
    funde = []
    for punkte, radien in linien:
        v = punkte[:, achse] - wert
        for i in np.flatnonzero((v[:-1] <= 0) != (v[1:] <= 0)):
            t = v[i] / (v[i] - v[i + 1])
            funde.append((float(radien[i]), punkte[i] + t * (punkte[i + 1] - punkte[i])))
    if not funde:
        raise ValueError(f"Puls: das Gefäß schneidet {wert} (Achse {achse}) nicht")
    return max(funde, key=lambda f: f[0])[1]


def knochen_punkte(bf, kennung: str, anker: dict[str, list], netze: dict) -> list[np.ndarray]:
    """Punkte am Knochen (rechts, App-Koordinaten) eines Eintrags."""
    def netz(name):
        if name not in netze:
            netze[name] = weltgeometrie(bf, name)
        return netze[name]

    if kennung in NETZ_REGELN:
        objekt, regel = NETZ_REGELN[kennung]
        return netz_punkte(netz(objekt)[0], regel)
    if kennung in SCHNITTE:
        objekt, achse, werte, richtung = SCHNITTE[kennung]
        return schnitt_punkte(netz(objekt)[0], achse, werte, richtung)
    eigen = [np.array(a, dtype=np.float64) for a in anker.get(kennung, [])]
    if not eigen:
        raise ValueError(f"{kennung}: kein Anker und keine Regel")
    if kennung in STRECKEN:
        _, objekt, stationen = STRECKEN[kennung]
        ecken = [eigen[0] if s is None else np.array(anker[s][0]) for s in stationen]
        bp, bd = netz(objekt)
        aus = []
        for a, b in zip(ecken, ecken[1:]):
            for t in (0.0, 0.25, 0.5, 0.75):
                q = a + (b - a) * t
                if kennung == "crista-iliaca":  # der Grat: höchster Knochenpunkt in der Nähe (von oben gesehen)
                    nah = bp[np.hypot(bp[:, 0] - q[0], bp[:, 2] - q[2]) < 0.022]
                    q = nah[np.argmax(nah[:, 1])] if len(nah) else q
                aus.append(naechster_oberflaechenpunkt(bp, bd, q)[0])
        aus.append(ecken[-1])
        return aus
    if kennung == "facies-medialis-tibiae":  # Fläche: längs der Tibia
        bp, bd = netz("Tibia.r")
        return [naechster_oberflaechenpunkt(bp, bd, eigen[0] + [0.0, dy, 0.0])[0] for dy in (-0.09, -0.045, 0.0, 0.03)]
    return eigen


def tast_daten(bf, eintraege: list[dict], anker: dict[str, list], haut: tuple[np.ndarray, np.ndarray],
               gefaesse: dict[str, list] | None = None) -> list[dict]:
    """Die App-Liste: Texte aus tasten.toml, `anker` (Knochen, bei Pulsstellen die Mitte der Arterie) und `haut`
    (Projektion) für beide Seiten. `gefaesse`: Mittellinien je Gefäß für die Pulsstellen."""
    netze: dict = {}
    hp, hd = haut
    aus = []
    for e in eintraege:
        kennung = e["id"]
        if kennung in PULSE:
            gefaess, achse, wert = PULSE[kennung]
            knochen = [puls_punkt((gefaesse or {})[gefaess], achse, wert)]
        else:
            knochen = knochen_punkte(bf, kennung, anker, netze)
        stellen = [haut_projektion(a, hp, hd, RICHTUNG.get(kennung)) for a in knochen]
        mitte = all(abs(a[0]) < 0.004 for a in knochen)  # liegt auf der Mittellinie: nur eine Seite
        seiten = [1.0] if mitte else [1.0, -1.0]
        rund = lambda liste: [[round(float(v), 4) for v in (p * [s, 1.0, 1.0])] for s in seiten for p in liste]
        aus.append({
            "id": kennung, "name": e["name"], "region": e["region"], "art": e["art"],
            "schwierigkeit": e["schwierigkeit"], "anleitung": e.get("anleitung", ""),
            "ausgangsstellung": e.get("ausgangsstellung", ""), "orientierung": e.get("orientierung", ""),
            "klinik": e.get("klinik", ""), "quellen": e.get("quellen", []),
            "anker": rund(knochen), "haut": rund(stellen),
            **({"gefaess": e["gefaess"]} if e.get("gefaess") else {}),
        })
    return aus
