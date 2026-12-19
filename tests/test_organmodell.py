"""Organmodell: build/organe.glb aus Z-Anatomy (Netze und Röhren), app/models/organe.glb für die App.

Alles mit `blend` läuft nur, wo daten/Startup.blend liegt (leitende Sitzung); sonst wird es übersprungen."""

import json
from pathlib import Path

import numpy as np
import pytest

WURZEL = Path(__file__).resolve().parents[1]
PACKAGE = WURZEL / "package.json"


@pytest.fixture(scope="module")
def organe():
    from pipeline.organe import lade_organe

    # Die Einträge der Nervenebene (Gehirn, Rückenmark, Wurzeln) baut pipeline/zns.py in nerven.glb (tests/test_zns.py)
    return [o for o in lade_organe(WURZEL / "content" / "organe.toml") if o.ebene != "nerven"]


@pytest.fixture(scope="module")
def teile(blend, organe):
    from pipeline.build_organe import baue_organe

    gebaut, bericht = baue_organe(blend, organe)
    return {kennung: (p, d) for kennung, p, d in gebaut}, bericht


def _randkanten(d):
    alle = np.sort(np.concatenate([d[:, [0, 1]], d[:, [1, 2]], d[:, [2, 0]]]), axis=1)
    _, anzahl = np.unique(alle, axis=0, return_counts=True)
    return int((anzahl == 1).sum())


def test_npm_skript_vereinfacht_und_packt():
    skript = json.loads(PACKAGE.read_text(encoding="utf-8"))["scripts"]["modell-organe"]
    assert skript.startswith("gltfpack -i build/organe.glb -o app/models/organe.glb")
    assert "-si 0.15" in skript and "-cc" in skript


def test_jedes_organ_mit_modell_hat_einen_knoten(teile, organe):
    knoten, bericht = teile
    erwartet = [o.id for o in organe if o.zanatomy]
    assert sorted(knoten) == sorted(erwartet) == sorted(bericht)
    assert len(erwartet) == 29 + 12  # Rumpf und Kopf/Hals (P5b) ohne das Gehirn (liegt in nerven.glb)
    for kennung, (p, d) in knoten.items():
        assert len(p) and len(d) and d.min() >= 0 and d.max() == len(p) - 1, kennung
        assert np.all(np.isfinite(p)), kennung
    assert "caecum" not in knoten and "rectum" not in knoten


def test_kurvenorgane_sind_geschlossene_roehren(teile, organe):
    knoten, bericht = teile
    for o in organe:
        if not o.kurve:
            continue
        p, d = knoten[o.id]
        assert bericht[o.id]["kurve"] and bericht[o.id]["teile"] >= 1
        assert _randkanten(d) == 0, o.id  # Röhre mit Deckeln: jede Kante hat zwei Flächen
        assert (len(p) - 2 * bericht[o.id]["teile"]) % 12 == 0, o.id  # Ringe zu 12 Punkten plus zwei Deckelpunkte je Röhre


def test_netzorgane_sind_keine_roehren(teile, organe):
    knoten, bericht = teile
    for o in organe:
        if not o.kurve and o.zanatomy:  # Caecum, Rectum: ohne 3D
            assert not bericht[o.id]["kurve"]


def test_bericht_zaehlt_dreiecke(teile):
    knoten, bericht = teile
    for kennung, (_, d) in knoten.items():
        assert bericht[kennung]["dreiecke"] == len(d)


def test_jeder_linke_zwilling_ist_das_spiegelbild(teile, organe):
    """Rechts liegt bei −x. Die Organe sitzen anatomisch nicht exakt symmetrisch (linke Niere höher): gleiche Größe
    auf 2 cm (die rechte Nebenniere ist pyramidenförmig, die linke halbmondförmig), Mittelpunkt des Spiegelbilds auf 4 cm."""
    knoten, _ = teile
    paare = [o for o in organe if o.paarig and not o.zwilling_von]
    assert len(paare) == 4 + 4  # Niere, Nebenniere, Harnleiter, Bläschendrüse; Auge, drei Speicheldrüsen
    for o in paare:
        p, q = knoten[o.id][0], knoten[o.id[:-2] + "-l"][0]
        assert p[:, 0].mean() < 0 < q[:, 0].mean(), o.id
        spiegel = q * np.array([-1.0, 1.0, 1.0])
        assert np.abs((p.max(0) - p.min(0)) - (spiegel.max(0) - spiegel.min(0))).max() < 0.02, o.id
        assert np.abs(p.mean(0) - spiegel.mean(0)).max() < 0.04, o.id


def test_unpaarige_organe_liegen_im_rumpf(teile, organe):
    """Pleura und Lungen reichen über die Mitte; Herz und Leber liegen im Rumpf (Höhe über dem Boden)."""
    knoten, _ = teile
    for kennung in ("cor", "hepar", "pleura"):
        p = knoten[kennung][0]
        assert 0.6 < p[:, 1].mean() < 1.7, kennung
