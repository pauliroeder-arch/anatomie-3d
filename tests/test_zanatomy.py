import numpy as np
import pytest
import trimesh

from pipeline.zanatomy import APP_AUS_BLENDER, faecher, weltgeometrie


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
