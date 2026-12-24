from types import SimpleNamespace

import numpy as np
import pytest

from pipeline.blendfile import Mesh, Modifier
from pipeline.geometrie import signiertes_volumen
from pipeline.modifier import catmull_clark, haut, modellgeometrie, verdicken
from pipeline.zanatomy import APP_AUS_BLENDER, faecher, weltgeometrie

QUADRAT_P = np.array([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], dtype=np.float64)  # Normale +z
QUADRAT_F = [[0, 1, 2, 3]]
# Einheitswürfel, Index = 4x + 2y + z, Flächen nach außen
WUERFEL_P = np.array([[x, y, z] for x in (0.0, 1.0) for y in (0.0, 1.0) for z in (0.0, 1.0)])
WUERFEL_F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]


def _hat(punkte, ziel):
    return any(np.allclose(p, ziel) for p in punkte)


def _gerichtete_kanten(polygone):
    return [(p[i], p[(i + 1) % len(p)]) for p in polygone for i in range(len(p))]


def _geschlossen_und_stimmig(polygone):
    """Jede gerichtete Kante genau einmal und ihr Gegenstück genau einmal: geschlossen, Umlauf stimmig."""
    gerichtet = _gerichtete_kanten(polygone)
    menge = set(gerichtet)
    return len(menge) == len(gerichtet) and all((b, a) in menge for a, b in gerichtet)


def _volumen(punkte, polygone):
    return signiertes_volumen(punkte, faecher(polygone, punkte))


def test_cc_quadrat():
    p, f = catmull_clark(QUADRAT_P, QUADRAT_F, 1)
    assert len(p) == 9 and len(f) == 4 and all(len(q) == 4 for q in f)
    assert _hat(p, [1 / 8, 1 / 8, 0])
    for kantenmitte in ([0.5, 0, 0], [1, 0.5, 0], [0.5, 1, 0], [0, 0.5, 0]):
        assert _hat(p, kantenmitte)
    assert _hat(p, [0.5, 0.5, 0])
    for q in f:  # Umlauf bleibt: Normale +z
        assert np.cross(p[q[1]] - p[q[0]], p[q[2]] - p[q[0]])[2] > 0


def test_cc_wuerfel():
    p, f = catmull_clark(WUERFEL_P, WUERFEL_F, 1)
    assert len(p) == 26 and len(f) == 24
    assert _hat(p, [2 / 9, 2 / 9, 2 / 9])
    assert _geschlossen_und_stimmig(f) and _volumen(p, f) > 0
    p2, f2 = catmull_clark(WUERFEL_P, WUERFEL_F, 2)
    assert len(p2) == 98 and len(f2) == 96


def test_cc_kante_mit_drei_flaechen():
    a, b = [0, 0, 0], [0, 0, 1]
    punkte = np.array([a, b, [1, 0, 0], [1, 0, 1], [0, 1, 0], [0, 1, 1], [-1, -1, 0], [-1, -1, 1]], dtype=np.float64)
    p, f = catmull_clark(punkte, [[0, 2, 3, 1], [0, 4, 5, 1], [0, 6, 7, 1]], 1)
    assert len(f) == 12 and _hat(p, [0, 0, 0.5])


def test_cc_falten():
    """Edge Crease als OpenSubdiv-Schärfe: ab 1 scharf (Kantenmitte), darunter anteilig; zwei scharfe Kanten
    machen eine Ecke zur Falte ((a + 6P + b) / 8), beim Übergang zu glatt wird gemischt."""
    kante = (0, 1)  # (0,0,0)–(0,0,1)
    p, _ = catmull_clark(WUERFEL_P, WUERFEL_F, 1, {kante: 1.0})
    assert _hat(p, [0, 0, 0.5]) and _hat(p, [2 / 9, 2 / 9, 2 / 9])  # eine scharfe Kante: Punkt bleibt glatt
    p, _ = catmull_clark(WUERFEL_P, WUERFEL_F, 1, {kante: 0.5})
    assert _hat(p, [0.0625, 0.0625, 0.5])  # halb Kantenmitte, halb glatt (0.125, 0.125, 0.5)
    p, _ = catmull_clark(WUERFEL_P, WUERFEL_F, 1, {kante: 2.0, (0, 2): 2.0})
    assert _hat(p, [0, 1 / 8, 1 / 8])  # Falte: ((0,0,1) + (0,1,0)) / 8
    p, _ = catmull_clark(WUERFEL_P, WUERFEL_F, 1, {kante: 0.5, (0, 2): 0.5})
    assert _hat(p, [1 / 9, 25 / 144, 25 / 144])  # Falte → glatt, Gewicht 0.5


def test_cc_falten_werden_weitergegeben():
    """Schärfe 2: in Stufe 1 scharf, die Kindkanten haben dann Schärfe 1 und sind in Stufe 2 noch scharf.
    Nach Stufe 1 liegt die Ecke (0,0,0) glatt bei (2/9, 2/9, 2/9), die Kantenmitte bei (0, 0, 0.5)."""
    kindmitte, falte = [1 / 9, 1 / 9, 13 / 36], [1 / 18, 1 / 18, 0.5]
    p, _ = catmull_clark(WUERFEL_P, WUERFEL_F, 2, {(0, 1): 2.0})
    assert _hat(p, kindmitte) and _hat(p, falte)  # Falte: ((2/9,2/9,2/9) + 6·(0,0,0.5) + (2/9,2/9,7/9)) / 8
    p, _ = catmull_clark(WUERFEL_P, WUERFEL_F, 2, {(0, 1): 1.0})
    assert not _hat(p, kindmitte) and not _hat(p, falte)


@pytest.mark.parametrize("versatz, z_neu, z_alt", [(1, 0.1, 0.0), (0, 0.05, -0.05), (-1, 0.0, -0.1)])
def test_verdicken(versatz, z_neu, z_alt):
    p, f = verdicken(QUADRAT_P, QUADRAT_F, 0.1, versatz)
    assert len(p) == 8 and len(f) == 6
    assert np.allclose(p[:4, 2], z_neu) and np.allclose(p[4:, 2], z_alt)  # erst die Schale auf ofs_neu
    assert f[0] == [0, 1, 2, 3]  # sie behält den Umlauf, die zweite Schale ist umgekehrt
    assert _geschlossen_und_stimmig(f) and _volumen(p, f) == pytest.approx(0.1)


def test_verdicken_ohne_rand():
    p, f = verdicken(QUADRAT_P, QUADRAT_F, 0.1, 1, rand=False)
    assert len(p) == 8 and len(f) == 2


def test_haut_ring_und_kette():
    ring = np.array([[1, 1, 0], [-1, 1, 0], [-1, -1, 0], [1, -1, 0]], dtype=np.float64)  # Seite 2, z = 0
    p, f = haut(ring, np.array([[0, 1], [1, 2], [2, 3], [3, 0]]), np.full((4, 2), 0.1))
    assert len(p) == 16 and len(f) == 16 and all(len(q) == 4 for q in f)
    assert _geschlossen_und_stimmig(f) and _volumen(p, f) > 0
    assert p[:, 2].min() == pytest.approx(-0.1) and p[:, 2].max() == pytest.approx(0.1)
    kette = np.array([[0, 0, 0], [1, 0, 0], [2, 0.5, 0]], dtype=np.float64)
    p, f = haut(kette, np.array([[0, 1], [1, 2]]), np.full((3, 2), 0.1))
    assert len(p) == 12 and len(f) == 10 and _geschlossen_und_stimmig(f) and _volumen(p, f) > 0
    stern = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], dtype=np.float64)
    with pytest.raises(ValueError, match="verzweigt"):
        haut(stern, np.array([[0, 1], [0, 2], [0, 3]]), np.full((4, 2), 0.1))


class _Stub:
    """Ein Objekt „X.r“ mit festem Netz und Modifier-Stapel, Weltmatrix 1."""

    def __init__(self, stapel, punkte=QUADRAT_P, polygone=QUADRAT_F, falten=None):
        self._stapel, self._netz = stapel, Mesh(punkte, polygone)
        self._falten = falten or {}

    def objekte(self):
        return {"X.r": SimpleNamespace(name="X.r", welt=np.eye(4))}

    def modifier(self, objekt):
        return self._stapel

    def mesh(self, objekt):
        return self._netz

    def kanten(self, objekt):
        return np.array(sorted(self._falten) or np.zeros((0, 2), dtype=np.int64), dtype=np.int64).reshape(-1, 2)

    def falten(self, objekt):
        return np.array([self._falten[k] for k in sorted(self._falten)], dtype=np.float64)

    def hautradien(self, objekt):
        return None


def test_unbekannter_modifier():
    with pytest.raises(ValueError, match="X.r"):
        modellgeometrie(_Stub([Modifier("typ6", "Decimate", {})]), "X.r")


def test_falten_ueberstehen_das_verdicken():
    """Solidify vor Subsurf (Retinacula, Schleimbeutel): die Falten der Kanten gelten auf beiden Schalen."""
    rand = {(0, 1): 1.0, (1, 2): 1.0, (2, 3): 1.0, (0, 3): 1.0}
    stapel = [
        Modifier("solidify", "Solidify", {"dicke": 0.1, "versatz": 0.0, "rand_fuellen": 1, "modus": 0}),
        Modifier("subsurf", "Subdivision", {"stufen": 1, "art": 0, "rand": 0, "falten": 1}),
    ]
    p, d = modellgeometrie(_Stub(stapel, falten=rand), "X.r")
    assert _hat(p, np.array([0.5, 0.0, 0.05]) @ APP_AUS_BLENDER.T)  # Kantenmitte der oberen Schale bleibt
    p, _ = modellgeometrie(_Stub([stapel[0], Modifier("subsurf", "S", {**stapel[1].werte, "falten": 0})], falten=rand), "X.r")
    assert not _hat(p, np.array([0.5, 0.0, 0.05]) @ APP_AUS_BLENDER.T)  # „Use Creases“ aus


def _randkanten(dreiecke):
    k = np.sort(np.concatenate([dreiecke[:, [0, 1]], dreiecke[:, [1, 2]], dreiecke[:, [2, 0]]]), axis=1)
    _, n = np.unique(k, axis=0, return_counts=True)
    return int((n != 2).sum())


def test_modellgeometrie_atfl(blend):
    for seite in ("r", "l"):
        p, d = modellgeometrie(blend, f"Anterior talofibular ligament.{seite}")
        assert len(p) == 50 and len(d) == 96
        assert _randkanten(d) == 0 and signiertes_volumen(p, d) > 0


def test_modellgeometrie_zona_orbicularis(blend):
    p, d = modellgeometrie(blend, "Zona orbicularis.r")
    assert _randkanten(d) == 0 and signiertes_volumen(p, d) > 0
    ring, _ = weltgeometrie(blend, "Zona orbicularis.r")
    kanten = blend.kanten(blend.objekte()["Zona orbicularis.r"])
    a, b = ring[kanten[:, 0]], ring[kanten[:, 1]]
    ab = b - a
    t = np.clip(np.einsum("pkj,kj->pk", p[:, None, :] - a[None], ab) / np.einsum("kj,kj->k", ab, ab), 0, 1)
    abstand = np.linalg.norm(p[:, None, :] - (a[None] + t[..., None] * ab[None]), axis=2).min(axis=1)
    assert abstand.max() <= 0.001


def test_modellgeometrie_meniskus_nutzt_falten(blend):
    ob = blend.objekte()["Medial meniscus.r"]
    netz = blend.mesh(ob)
    ohne, _ = catmull_clark(netz.punkte, netz.polygone, 2)
    mit, _ = modellgeometrie(blend, "Medial meniscus.r")
    welt = ob.welt
    ohne = (ohne @ welt[:3, :3].T + welt[:3, 3]) @ APP_AUS_BLENDER.T
    assert mit.shape == ohne.shape and np.abs(mit - ohne).max() > 0.0005


def test_ohne_modifier_wie_weltgeometrie(blend):
    p, d = modellgeometrie(blend, "Tibia.r")
    p0, d0 = weltgeometrie(blend, "Tibia.r")
    assert np.array_equal(p, p0) and np.array_equal(d, d0)


def test_spiegeln_verschmilzt_die_mittelebene():
    """Mirror an lokal X: ein Viereck mit Kante auf der Ebene wird zu einem Sechseck-Band, Punkte auf der Ebene
    bleiben einfach (Verschmelzen mit dem Spiegelbild), die gespiegelte Hälfte hat umgekehrten Umlaufsinn."""
    from pipeline.modifier import spiegeln

    punkte = np.array([[0.0, 0, 0], [1, 0, 0], [1, 1, 0], [0.0004, 1, 0]])
    p, q, ursprung = spiegeln(punkte, [[0, 1, 2, 3]], 0, 0.001)
    assert len(p) == 6  # die zwei Punkte auf der Ebene (x ≤ Toleranz) sind nicht doppelt
    assert p[3, 0] == 0.0  # eingerastet auf die Ebene
    assert len(q) == 2 and q[1] == [3, 5, 4, 0]
    assert sorted(ursprung.tolist()) == [0, 1, 1, 2, 2, 3]
    assert p[4, 0] == -1.0 and p[5, 0] == -1.0
