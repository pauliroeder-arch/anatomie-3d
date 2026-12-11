import numpy as np
import pytest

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


def test_modifier_eines_bandes(blend):
    ms = blend.modifier(blend.objekte()["Anterior talofibular ligament.r"])
    assert [m.typ for m in ms] == ["subsurf", "solidify"]
    sub, sol = ms
    assert sub.werte["stufen"] == 2 and sub.werte["art"] == 0 and sub.werte["rand"] == 0
    assert sub.werte["falten"] == 1  # „Use Creases“ ist an
    assert sol.werte["dicke"] == pytest.approx(0.0005, abs=1e-7) and sol.werte["versatz"] == 1.0
    assert sol.werte["rand_fuellen"] == 1 and sol.werte["modus"] == 0


def test_modifier_reihenfolge_schleimbeutel(blend):
    ms = blend.modifier(blend.objekte()["Suprapatellar bursa.r"])
    assert [m.typ for m in ms] == ["solidify", "subsurf"]
    assert ms[0].werte["dicke"] == pytest.approx(0.002, abs=1e-7) and ms[0].werte["versatz"] == 0
    assert ms[1].werte["stufen"] == 1


def test_modifier_nur_fuer_das_rendern_zaehlt(blend):
    assert [m.typ for m in blend.modifier(blend.objekte()["Plantar aponeurosis.r"])] == ["solidify"]


def test_zona_orbicularis_ist_ein_ring_mit_haut(blend):
    ob = blend.objekte()["Zona orbicularis.r"]
    assert [m.typ for m in blend.modifier(ob)] == ["skin", "subsurf"]
    k = blend.kanten(ob)
    assert k.shape == (36, 2)
    assert (np.bincount(k.ravel(), minlength=36) == 2).all()
    r = blend.hautradien(ob)
    assert r.shape == (36, 2) and np.allclose(r, 0.00053, atol=1e-5)


def test_flaechenmaterial_eines_muskels(blend):
    # Z-Anatomy färbt die Sehnen über ein eigenes Material je Fläche: „Tendon“ neben dem Muskelmaterial
    ob = blend.objekte()["Rectus femoris muscle.r"]
    material = blend.flaechenmaterial(ob)
    assert len(material) == len(blend.mesh(ob).polygone)
    assert material.count("Tendon") == 3354 and material.count("Biarticular") == 4922


def test_flaechenmaterial_einer_sehne(blend):
    material = blend.flaechenmaterial(blend.objekte()["Calcaneal tendon.r"])
    assert set(material) == {"Tendon"}


def test_knochen_haben_keine_modifier(blend):
    ob = blend.objekte()["Tibia.r"]
    assert blend.modifier(ob) == [] and blend.hautradien(ob) is None


def test_falten_der_kanten(blend):
    obs = blend.objekte()
    atfl = obs["Anterior talofibular ligament.r"]
    f = blend.falten(atfl)
    assert f.shape == (len(blend.kanten(atfl)),) and np.allclose(f, 1.0)
    men = blend.falten(obs["Medial meniscus.r"])
    assert (men > 0).sum() == 35 and np.allclose(men[men > 0], 1.0)
    rest = blend.falten(obs["Sacrotuberous ligament.r"])
    assert sorted(set(np.round(rest[rest > 0], 2))) == [0.36, 0.37]
    assert not blend.falten(obs["Tibia.r"]).any()
