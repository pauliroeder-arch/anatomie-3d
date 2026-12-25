"""Schalter „Männlich | Weiblich“: das Verschiebungsfeld app/models/koerperform.bin und seine Wirkung auf das Modell."""

import tomllib
from pathlib import Path

import numpy as np
import pytest
import trimesh
from scipy.spatial import cKDTree

from pipeline import hra
from pipeline.build_koerperform import SPIEGEL, beckenlage, lade_netze, lies, packe, verhaeltnisse, verschiebe

WURZEL = Path(__file__).resolve().parents[1]
BUILD = WURZEL / "build"
BEIN = ("gluteus", "adductor", "vastus", "rectus-femoris", "biceps-femoris", "semi", "sartorius", "gracilis", "tensor", "pectineus",
        "gastrocnemius", "soleus", "tibialis", "peroneus", "fibularis", "plantaris", "popliteus")


@pytest.fixture(scope="module")
def masse():
    return tomllib.loads((WURZEL / "content" / "koerperform.toml").read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def feld():
    return lies((WURZEL / "app" / "models" / "koerperform.bin").read_bytes())


def netze(name):
    if not (BUILD / f"{name}.glb").exists():
        pytest.skip(f"build/{name}.glb fehlt")
    return lade_netze(BUILD / f"{name}.glb")


@pytest.fixture(scope="module")
def knochen():
    return netze("knochen")


@pytest.fixture(scope="module")
def muskeln():
    return netze("muskeln")


def test_verhaeltnisse_bei_gleicher_koerperhoehe(masse):
    v = verhaeltnisse(masse)
    assert v["huefte"] == pytest.approx(1.083, abs=0.002)
    assert v["schulter"] == pytest.approx(0.966, abs=0.002)
    assert v["brustkorb"] ** 2 == pytest.approx(0.90)
    assert v["muskeln_oben"] == pytest.approx(0.754, abs=0.002)
    assert v["muskeln_unten"] == pytest.approx(0.842, abs=0.002)


def test_packen_und_lesen():
    feld = np.random.default_rng(1).uniform(-0.03, 0.04, (4, 5, 6, 3))
    zurueck, raster = lies(packe(feld, 0.01))
    assert raster == 0.01
    assert np.abs(zurueck - feld).max() < 0.0002  # halbe Stufe bei 40 mm


def test_links_ist_das_spiegelbild_und_die_mitte_bleibt(feld):
    p = np.random.default_rng(2).uniform([-0.3, 0, -0.14], [0, 1.7, 0.15], (500, 3))
    assert np.allclose(verschiebe(*feld, p) * SPIEGEL, verschiebe(*feld, p * SPIEGEL))
    mitte = p * [0, 1, 1]
    assert np.abs(verschiebe(*feld, mitte)[:, 0]).max() < 1e-9


def test_becken_hat_die_weibliche_form(feld, knochen, masse):
    if not (WURZEL / "daten" / "hra").exists():
        pytest.skip("daten/hra fehlt")
    inhalt = tomllib.loads((WURZEL / "content" / "weiblich.toml").read_text(encoding="utf-8"))
    massstab, von, nach = beckenlage(masse)
    for name, (v, f) in hra.beckenvorlage(inhalt, WURZEL / "daten" / "hra").items():
        if name.endswith("-l"):
            continue
        ziel = trimesh.sample.sample_surface(trimesh.Trimesh((v - von) * massstab + nach, f, process=False), 40000, seed=1)[0]
        ziel = np.vstack([ziel, ziel * SPIEGEL]) if name.endswith(("sacrum", "coccygis")) else ziel
        d = cKDTree(ziel).query(verschiebe(*feld, knochen[name.removeprefix("weiblich-")][0]))[0]
        assert np.median(d) < 0.0025, name


def test_masse_am_skelett(feld, knochen, masse):
    """Schultern schmaler, Hüftgelenke weiter auseinander, Kopf und Füße unverändert."""
    v = verhaeltnisse(masse)
    kopf = np.array([masse["hueftkopf_mann_r"]])
    assert verschiebe(*feld, kopf)[0, 0] / kopf[0, 0] == pytest.approx(v["huefte"], abs=0.02)
    scapula = knochen["scapula-r"][0]
    assert verschiebe(*feld, scapula)[:, 0].min() / scapula[:, 0].min() == pytest.approx(v["schulter"], abs=0.01)
    for name in ("mandibula", "calcaneus-r", "tibia-r"):
        p = knochen[name][0]
        assert np.linalg.norm(verschiebe(*feld, p) - p, axis=1).max() < 0.004, name


def _volumen(teile, wahl, feld=None):
    return sum(abs(trimesh.Trimesh(verschiebe(*feld, v) if feld else v, f, process=False).volume) for n, (v, f) in teile.items() if wahl(n))


def test_muskelmassen(feld, muskeln, masse):
    v = verhaeltnisse(masse)
    bein = lambda n: n.startswith(BEIN) and n.endswith("-r")  # noqa: E731
    oben = lambda n: n.endswith("-r") and not n.startswith(BEIN) and muskeln[n][0][:, 1].mean() > 1.0  # noqa: E731
    assert _volumen(muskeln, bein, feld) / _volumen(muskeln, bein) == pytest.approx(v["muskeln_unten"], abs=0.03)
    assert _volumen(muskeln, oben, feld) / _volumen(muskeln, oben) == pytest.approx(v["muskeln_oben"], abs=0.05)


@pytest.mark.parametrize("ebene", ["knochen", "muskeln"])
def test_keine_flaeche_klappt_um(feld, ebene, request):
    """Das Feld faltet nichts: Kaum ein Dreieck dreht seine Normale um mehr als 90 Grad."""
    schlecht = alle = 0
    for v, f in request.getfixturevalue(ebene).values():
        a, b = (np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]) for p in (v, verschiebe(*feld, v)))
        schlecht += int(((a * b).sum(1) < 0).sum())
        alle += len(f)
    assert schlecht / alle < 0.0005, f"{schlecht} von {alle}"


def test_feld_faltet_den_raum_nicht(feld):
    """Funktionaldeterminante überall im Körper positiv: Gegenstände können nicht durcheinander hindurch."""
    u, h = feld
    jacobi = np.stack(np.gradient(u, h, axis=(0, 1, 2)), -1) + np.eye(3)
    # im gespeicherten Feld gilt x für die rechte Hälfte (x < 0): Ableitung nach |x| hat das andere Vorzeichen
    jacobi[..., 0] = np.eye(3)[:, 0] - (jacobi[..., 0] - np.eye(3)[:, 0])
    assert np.linalg.det(jacobi).min() > 0.1
