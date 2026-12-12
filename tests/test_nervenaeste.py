import json
from pathlib import Path

import numpy as np
import pytest

from pipeline.nervenaeste import catmull_rom, durch_knochen, muskelaeste

BERICHT = Path(__file__).resolve().parents[1] / "build" / "nerven_bericht.json"


def _wuerfel(mitte, halb):
    ecken = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], dtype=float) * halb + mitte
    flaechen = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    dreiecke = [t for a, b, c, d in flaechen for t in ((a, b, c), (a, c, d))]
    return ecken, np.array(dreiecke)


def test_catmull_rom_durch_die_punkte():
    p = np.array([[0.0, 0, 0], [1.0, 1, 0], [2.0, 0, 0]])
    k = catmull_rom(p, schritte=5)
    assert np.allclose(k[0], p[0]) and np.allclose(k[-1], p[-1]) and np.allclose(k[5], p[1])


def test_ast_kein_knochen():
    nerv = {"n-x-r": np.array([[0.0, 0, 0], [0.0, 0.01, 0]])}
    muskel = {"m-r": np.array([[0.05, 0.0, 0.0]])}
    versorgung = {"n-x-r": {"direkt": ["m-r"], "oder": []}}
    aeste, _ = muskelaeste(versorgung, nerv, muskel, {})
    assert [a[:2] for a in aeste] == [("n-x-r", "m-r")]
    knochen = {"k": _wuerfel(np.array([0.025, 0.0, 0.0]), 0.005)}
    aeste, verworfen = muskelaeste(versorgung, nerv, muskel, knochen)
    assert aeste == [] and verworfen[0]["grund"] == "Knochen k"
    assert durch_knochen(np.zeros(3), np.array([0.05, 0, 0]), knochen) == "k"


def test_ast_zu_lang():
    versorgung = {"n-x-r": {"direkt": ["m-r"], "oder": []}}
    aeste, verworfen = muskelaeste(versorgung, {"n-x-r": np.zeros((1, 3))}, {"m-r": np.array([[0.09, 0, 0]])}, {})
    assert aeste == [] and verworfen[0]["grund"] == "zu lang"


def test_aeste_im_modell():
    if not BERICHT.exists():
        pytest.skip("build/nerven_bericht.json fehlt")
    k = json.loads(BERICHT.read_text(encoding="utf-8"))["konstruiert"]
    gs = k["n-gluteus-superior-r"]
    erledigt = set(gs["aeste"]) | {v["muskel"] for v in gs["verworfen"]}
    assert {"gluteus-medius-r", "gluteus-minimus-r", "tensor-fasciae-latae-r"} <= erledigt
    assert "n-gluteus-inferior-r" in k and "n-gluteus-inferior-l" in k
