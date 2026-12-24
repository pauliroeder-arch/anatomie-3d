"""Haut und Tastpunkte (P11): Netz geschlossen, spiegelgleich, ohne Genitalform; Ergebnis deterministisch."""

import json
import tomllib
from pathlib import Path

import numpy as np
import pytest

WURZEL = Path(__file__).resolve().parents[1]
BLEND = WURZEL / "daten" / "Startup.blend"


def test_verschweissen_entfernt_entartete():
    from pipeline.haut import verschweissen

    punkte = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0], [1e-5, 0, 0]], dtype=float)
    p, d = verschweissen(punkte, np.array([[0, 1, 2], [0, 3, 2]]), 3e-4)
    assert len(p) == 3 and len(d) == 1


def test_netz_regeln():
    from pipeline.haut import netz_punkte

    punkte = np.array([[-0.1, 0.0, 0.0], [-0.02, 0.0, 0.05], [-0.2, 0.0, -0.05]])
    assert netz_punkte(punkte, "innen")[0].tolist() == [-0.02, 0.0, 0.05]
    with pytest.raises(ValueError):
        netz_punkte(punkte, "quatsch")


def test_schnitt_punkte_nur_rechte_seite():
    from pipeline.haut import schnitt_punkte

    punkte = np.array([[-0.1, 0.1, 0.0], [-0.1, 0.1, 0.05], [0.1, 0.1, 0.09], [-0.1, 0.3, 0.2]])
    assert schnitt_punkte(punkte, 1, (0.1,), (0, 0, 1))[0].tolist() == [-0.1, 0.1, 0.05]
    with pytest.raises(ValueError):
        schnitt_punkte(punkte, 1, (0.2,), (0, 0, 1))


def test_puls_punkt_auf_der_mittellinie():
    from pipeline.haut import puls_punkt

    duenn = (np.array([[0.0, 0.0, 0.0], [0.0, 1.0, 0.0]]), np.array([0.001, 0.001]))
    dick = (np.array([[1.0, 0.0, 0.0], [2.0, 1.0, 0.0]]), np.array([0.003, 0.003]))
    assert puls_punkt([duenn, dick], 1, 0.25).tolist() == [1.25, 0.25, 0.0]
    with pytest.raises(ValueError):
        puls_punkt([duenn, dick], 1, 2.0)


def test_pulsstellen_inhalt_und_lage_gehoeren_zusammen():
    from pipeline.haut import PULSE

    inhalt = tomllib.loads((WURZEL / "content" / "tasten.toml").read_text(encoding="utf-8"))["tasten"]
    assert {t["id"]: t["gefaess"] for t in inhalt if t["art"] == "Puls"} == {k: g for k, (g, _, _) in PULSE.items()}


def test_ausgelieferte_punkte_passen_zum_inhalt():
    daten = json.loads((WURZEL / "app" / "data" / "tasten.json").read_text(encoding="utf-8"))["tasten"]
    inhalt = tomllib.loads((WURZEL / "content" / "tasten.toml").read_text(encoding="utf-8"))["tasten"]
    assert [t["id"] for t in daten] == [t["id"] for t in inhalt]
    for eintrag, quelle in zip(daten, inhalt):
        assert eintrag["anleitung"] == quelle["anleitung"] and eintrag["orientierung"] == quelle["orientierung"]
        assert len(eintrag["haut"]) == len(eintrag["anker"]) >= 1
        assert eintrag["haut"][0][0] <= 0.004, "der erste Punkt liegt rechts oder in der Mitte"


@pytest.mark.skipif(not BLEND.exists(), reason="daten/Startup.blend fehlt (scripts/daten_holen.sh)")
def test_haut_geschlossen_spiegelgleich_deterministisch():
    from pipeline.blendfile import BlendFile
    from pipeline.haut import haut_netz

    bf = BlendFile(str(BLEND))
    punkte, dreiecke = haut_netz(bf)
    zweite, _ = haut_netz(bf)
    assert np.array_equal(punkte, zweite)
    kanten = np.sort(np.concatenate([dreiecke[:, [0, 1]], dreiecke[:, [1, 2]], dreiecke[:, [2, 0]]]), axis=1)
    _, anzahl = np.unique(kanten, axis=0, return_counts=True)
    assert (anzahl >= 2).all(), "keine Löcher (Mehrfachkanten gibt es nur, wo sich Finger berühren)"
    assert 1.6 < punkte[:, 1].max() - punkte[:, 1].min() < 2.0
    assert np.allclose(punkte[:, 0].max(), -punkte[:, 0].min(), atol=2e-3)
    schritt = punkte[(np.abs(punkte[:, 0]) < 0.02) & (punkte[:, 1] > 0.73) & (punkte[:, 1] < 0.84)]
    assert schritt[:, 2].max() < 0.085, "im Schritt steht nichts vor"
