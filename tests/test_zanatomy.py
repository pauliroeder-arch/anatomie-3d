from types import SimpleNamespace

import numpy as np
import pytest
import trimesh

from pipeline.blendfile import Hook
from pipeline.geometrie import extrem_punkt, naechster_oberflaechenpunkt
from pipeline.inhalte import RADIUS_MM
from pipeline.zanatomy import APP_AUS_BLENDER, faecher, linienenden, merkmal_anker, weltgeometrie


def T(x, y, z):
    m = np.eye(4)
    m[:3, 3] = [x, y, z]
    return m


class _Blend:
    """Nur, was merkmal_anker braucht: eine Linie „Spitze.j“ mit einem Hook auf „Ziel“."""

    def __init__(self, hook):
        self.hook = hook

    def objekte(self):
        return {"Spitze.j": SimpleNamespace(welt=np.eye(4)), "Ziel": SimpleNamespace(welt=T(0, 0, 1))}

    def mesh(self, objekt):
        return SimpleNamespace(punkte=np.zeros((2, 3)))

    def hooks(self, objekt):
        return [self.hook]


def test_linienenden_mit_hook():
    # Linie steht bei x=2. Hook-Ziel stand beim Haken bei x=4 und steht jetzt bei x=5.
    enden = linienenden(T(2, 0, 0), np.array([[0.0, 0, 0], [0.0, 0, 0]]), [(T(5, 0, 0), np.linalg.inv(T(4, 0, 0)), [1])])
    assert np.allclose(enden, [[2, 0, 0], [1, 0, 0]])  # Punkt 0 folgt der Linie, Punkt 1 dem Ziel


def test_anker_auf_knochen(blend):
    p, d = weltgeometrie(blend, "Femur.r")
    q = merkmal_anker(blend, "Greater trochanter")
    assert naechster_oberflaechenpunkt(p, d, q)[1] < 0.010


def test_anker_mit_hook(blend):
    p, d = weltgeometrie(blend, "Calcaneus.r")
    q = merkmal_anker(blend, "Sustentaculum tali")
    assert naechster_oberflaechenpunkt(p, d, q)[1] < 0.010


def test_merkmal_fehlt(blend):
    assert merkmal_anker(blend, "Kein solches Merkmal") is None


def test_merkmal_hook_nur_mit_voller_kraft():
    # Ziel steht bei z=1 (Blender) → in der App bei y=1; Teilkraft oder Abfall würden anders rechnen: Abbruch.
    assert np.allclose(merkmal_anker(_Blend(Hook("Ziel", np.eye(4), [1], 1.0, 0.0)), "Spitze"), [0, 1, 0])
    for kraft, abfall in [(0.5, 0.0), (1.0, 0.2)]:
        with pytest.raises(ValueError):
            merkmal_anker(_Blend(Hook("Ziel", np.eye(4), [1], kraft, abfall)), "Spitze")


def test_regel_gegen_zanatomy_mt3(blend):
    p, d = weltgeometrie(blend, "Third metatarsal bone.r")
    regel = extrem_punkt(p, "oben", box={"z": [0.9, 1.0]})
    assert np.linalg.norm(regel - merkmal_anker(blend, "Head of metatarsal bone")) <= 0.010


@pytest.mark.parametrize("n", [1, 2, 3, 4, 5])
def test_mittelfuss_regeln(blend, inhalte_roh, n):
    # Der Mittelfuß fällt nach vorne ab: „oben“ in einer z-Box landet am hinteren Rand der Box.
    # Das Köpfchen muss also im vorderen Kopf liegen (nicht am Hals), der Körper in der Schaftmitte,
    # und die Körperfläche darf weder die Basis noch das Köpfchen erreichen.
    knochen = {k.id: k for k in inhalte_roh.knochen}
    punkte = {p.id: p for p in inhalte_roh.punkte}
    lage = {}
    for teil in ("basis", "corpus", "caput"):
        punkt = punkte[f"{teil}-ossis-metatarsi-{n}"]
        (a,) = punkt.anker
        p, _ = weltgeometrie(blend, knochen[a["knochen"]].zanatomy)
        q = extrem_punkt(p, a["richtung"], box=a.get("box"))
        anteil = (q[2] - p[:, 2].min()) / (p[:, 2].max() - p[:, 2].min())
        radius = (punkt.radius_mm if punkt.radius_mm is not None else RADIUS_MM[punkt.form]) / 1000
        lage[teil] = (q, anteil, radius)
    assert lage["caput"][1] >= 0.85
    assert 0.45 <= lage["corpus"][1] <= 0.60
    for nachbar in ("basis", "caput"):
        abstand = np.linalg.norm(lage["corpus"][0] - lage[nachbar][0])
        assert abstand > max(lage["corpus"][2], lage[nachbar][2]), nachbar


def test_achsen():
    assert np.allclose(APP_AUS_BLENDER @ [0, 0, 1], [0, 1, 0])  # oben bleibt oben
    assert np.allclose(APP_AUS_BLENDER @ [0, -1, 0], [0, 0, 1])  # vorne (Blender −y) → +z


def test_faecher_zeltecke():
    # Zwei Vierecke liegen wie ein flaches Zelt um Ecke 4 (so in Hüftbein, Kreuzbein, L4, Mittelphalanx III).
    # Der Fächer um die erste Ecke legte die Diagonale 0–2 in beide: ein doppeltes Dreieck und eine Kante
    # mit drei Flächen. Die kürzeren Diagonalen laufen zur Zeltspitze und ergeben die vier Zeltflächen.
    punkte = np.array([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0.5, 0.5, 0.1]])
    d = faecher([[0, 1, 2, 4], [2, 3, 0, 4]], punkte)
    assert d.tolist() == [[1, 2, 4], [1, 4, 0], [3, 0, 4], [3, 4, 2]]  # Umlaufsinn der Polygone bleibt
    # eine Diagonale, die schon Kante ist, wird gemieden, auch wenn sie die kürzere wäre
    d = faecher([[0, 1, 2, 3], [2, 1, 0]], np.array([[0, 0, 0], [1, 0, 0], [2, 0, 0.5], [1, 3, 0]]))
    assert d.tolist() == [[1, 2, 3], [1, 3, 0], [2, 1, 0]]


def test_femur_weltgeometrie(blend):
    p, d = weltgeometrie(blend, "Femur.r")
    assert p.shape == (1899, 3) and d.max() < 1899 and d.dtype == np.int32
    assert d.shape == (3779 + 6 * 2 + 1 * 3, 3)  # Dreiecke, dazu 6 Vierecke und 1 Fünfeck als Fächer
    assert 0.40 < np.ptp(p[:, 1]) < 0.50 and p[:, 0].mean() < 0


def test_gespiegelte_seite_zeigt_nach_aussen(blend):
    # Hip bone.l ist gespiegelt (Determinante −1); ohne umgekehrte Reihenfolge zeigten die Flächen nach innen.
    rechts = trimesh.Trimesh(*weltgeometrie(blend, "Hip bone.r"), process=False)
    links = trimesh.Trimesh(*weltgeometrie(blend, "Hip bone.l"), process=False)
    assert rechts.volume > 0
    assert links.volume == pytest.approx(rechts.volume, rel=1e-6)
