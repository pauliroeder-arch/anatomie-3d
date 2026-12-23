import numpy as np
from pathlib import Path
import trimesh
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


GLB = Path(__file__).resolve().parents[1] / "app" / "models" / "nerven.glb"
BAU = Path(__file__).resolve().parents[1] / "build" / "nerven.glb"
BERICHT = Path(__file__).resolve().parents[1] / "build" / "nerven_bericht.json"


def _knoten():
    if not BAU.exists():
        pytest.skip("build/nerven.glb fehlt (pipeline/build_nerven.py)")
    szene = trimesh.load(BAU, force="scene")
    netze = {}
    for knoten in szene.graph.nodes_geometry:
        t, g = szene.graph[knoten]
        n = szene.geometry[g].copy()
        n.apply_transform(t)
        netze[knoten] = np.asarray(n.vertices)
    return netze


def _erwartet():
    from pipeline.nerven import lade_nerven

    return {n.id for n in lade_nerven(Path(__file__).resolve().parents[1] / "content" / "nerven.toml") if n.zanatomy}


def _zns_ids():
    from pipeline.organe import lade_organe

    return {o.id for o in lade_organe(Path(__file__).resolve().parents[1] / "content" / "organe.toml") if o.ebene == "nerven" and (o.zanatomy or o.bau)}


def test_ausgeliefertes_modell():
    from tests.test_baendermodell import _gltf_json

    assert GLB.stat().st_size <= 1.25 * 1024 * 1024  # Bein, Arm und Rumpf (Stufe 6d) und das Nervensystem (Gehirn auf 15 %, Rückenmark, Wurzeln)
    namen = {n["name"] for n in _gltf_json(GLB)["nodes"] if "name" in n and not n["name"].endswith("__konstruiert")}
    assert len(_erwartet()) == 64
    if namen < _erwartet():
        pytest.skip("app/models/nerven.glb ist noch nicht mit den Nerven von Arm und Rumpf gebaut (Stufe 6d)")
    assert namen - _erwartet() == _zns_ids()  # dazu die Knoten des Nervensystems (content/organe.toml, ebene „nerven“)
    assert _erwartet() <= namen


def test_links_ist_spiegelbild():
    k = _knoten()
    for kennung in _erwartet():
        if not kennung.endswith("-r"):
            continue
        r, l = k[kennung], k[kennung[:-2] + "-l"]
        g = r * [-1, 1, 1]
        for f in (np.min, np.max, np.mean):
            assert np.allclose(f(l, axis=0), f(g, axis=0), atol=0.002), kennung


def test_lage():
    k = _knoten()
    tib, fib = k["n-tibialis-r"], k["n-fibularis-communis-r"]
    assert fib[:, 0].min() < tib[:, 0].mean()  # rechts liegt lateral bei −x
    assert k["n-femoralis-r"][:, 2].mean() > k["n-ischiadicus-r"][:, 2].mean()  # vorne = +z
    assert k["n-plantaris-medialis-r"][:, 1].min() < 0.05


def test_im_knochen_liste():
    import json

    if not BERICHT.exists():
        pytest.skip("build/nerven_bericht.json fehlt")
    bericht = json.loads(BERICHT.read_text(encoding="utf-8"))
    assert isinstance(bericht["im_knochen"], list)
    assert all(f["tiefe_mm"] > 1 for f in bericht["im_knochen"])


def test_lagekorrektur_laesst_aeste_am_stamm_und_ist_seitengleich(blend):
    from pipeline.build_nerven import nervenlinien
    from pipeline.nervenlage import TEILE

    for basis, (nummer, tabelle) in TEILE.items():
        alt = nervengeometrie(blend, f"{basis}.r")
        neu, links = nervenlinien(blend, f"{basis}.r"), nervenlinien(blend, f"{basis}.l")
        assert len(neu) == len(alt)
        assert np.allclose(neu[nummer][0][-1], alt[nummer][0][-1])  # das untere Ende bleibt
        assert np.allclose(neu[nummer][0] * [-1, 1, 1], links[nummer][0], atol=5e-4)
        assert all(np.array_equal(a[0], n[0]) for i, (a, n) in enumerate(zip(alt, neu)) if i != nummer)
        t = np.diff(neu[nummer][0], axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        gebiet = np.abs(neu[nummer][0][1:-1, 1] * 1000 - (tabelle[0][0] + tabelle[-1][0]) / 2) < (tabelle[0][0] - tabelle[-1][0]) / 2
        assert (t[1:] * t[:-1]).sum(axis=1)[gebiet].min() > np.cos(np.radians(16)), f"{basis}: Knick"
    stamm = nervenlinien(blend, "Femoral nerve.r")[0][0]
    for basis in list(TEILE)[1:]:
        anfang = nervenlinien(blend, f"{basis}.r")[0][0][0]
        assert np.linalg.norm(stamm - anfang, axis=1).min() < 0.0005, basis


def test_lagekorrektur_meldet_anderen_verlauf():
    from pipeline.nervenlage import korrigiere_nerv

    linie = np.c_[np.zeros(5), np.linspace(0.8, 0.7, 5), np.zeros(5)], np.full(5, 0.001)
    assert korrigiere_nerv("Sciatic nerve.r", [linie])[0] is linie
    with pytest.raises(ValueError, match="Femoral nerve.r: Kurventeil 0 liegt anders"):
        korrigiere_nerv("Femoral nerve.r", [linie])
