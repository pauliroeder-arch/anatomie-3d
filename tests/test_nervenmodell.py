import numpy as np
import pytest

from pipeline.build_nerven import nervengeometrie, roehre
from pipeline.geometrie import signiertes_volumen


def test_roehre_geschlossen_nach_aussen():
    linie = np.array([[0.0, 0, 0], [0, 0.05, 0], [0.02, 0.1, 0.01]])
    p, d = roehre(linie, np.array([0.002, 0.003, 0.001]), ringe=8)
    assert len(p) == 3 * 8 + 2 and len(d) == 2 * 2 * 8 + 2 * 8
    assert signiertes_volumen(p, d) > 0
    kanten = np.sort(np.concatenate([d[:, [0, 1]], d[:, [1, 2]], d[:, [2, 0]]]), axis=1)
    _, zahl = np.unique(kanten, axis=0, return_counts=True)
    assert np.all(zahl == 2)


def test_roehre_radius():
    linie = np.array([[0.0, 0, 0], [0, 0, 0.1]])
    p, _ = roehre(linie, np.array([0.004, 0.004]))
    abstand = np.linalg.norm(p[:-2, :2], axis=1)
    assert np.allclose(abstand, 0.004)


def test_ischiadicus_dicke(blend):
    teile = nervengeometrie(blend, "Sciatic nerve.r")
    radien = np.concatenate([r for _, r in teile])
    assert radien.max() == pytest.approx(0.006, abs=1e-4)
    assert all(np.all(np.isfinite(l)) for l, _ in teile)
