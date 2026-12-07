import numpy as np

from pipeline.blendfile import dna_feld


def test_dna_feld():
    assert dna_feld("*next", 8, 0) == ("next", 8)
    assert dna_feld("mat[4][4]", 8, 4) == ("mat", 64)
    assert dna_feld("(*func)()", 8, 0) == ("func", 8)
    assert dna_feld("name[66]", 8, 1) == ("name", 66)


def test_femur_mesh(blend):
    ob = blend.objekte()["Femur.r"]
    m = blend.mesh(ob)
    assert ob.typ == 1 and m.punkte.shape == (1899, 3) and len(m.polygone) == 3786
    assert max(max(p) for p in m.polygone) < 1899


def test_femur_weltmatrix(blend):
    assert np.allclose(blend.objekte()["Femur.r"].welt[:3, 3], (-0.092, 0.019, 0.657), atol=1e-3)


def test_hook_trochlea_tali(blend):
    (h,) = blend.hooks(blend.objekte()["Trochlea of talus.j"])
    assert h.ziel == "Talus.r" and h.indizes == [1] and h.kraft == 1.0 and h.falloff == 0.0


def test_eltern_und_schrift(blend):
    obs = blend.objekte()
    assert obs["Trochlea of talus.t"].typ == 4 and obs["Trochlea of talus.t"].eltern == "Talus.r"
    assert blend.mesh(obs["Trochlea of talus.t"]) is None
