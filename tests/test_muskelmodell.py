"""Muskelmodell: build/muskeln.glb aus Z-Anatomy, app/models/muskeln.glb für die App."""

import json
import struct
from pathlib import Path

import numpy as np
import pytest

WURZEL = Path(__file__).resolve().parents[1]
MODELL = WURZEL / "app" / "models" / "muskeln.glb"  # ausgeliefert, mit `npm run modell-muskeln` aus build/muskeln.glb


def _gltf_json(pfad):
    daten = pfad.read_bytes()
    laenge, art = struct.unpack("<II", daten[12:20])
    assert art == 0x4E4F534A  # „JSON“
    return json.loads(daten[20 : 20 + laenge])


@pytest.fixture(scope="module")
def muskeln():
    from pipeline.muskeln import lade_muskeln

    return lade_muskeln(WURZEL / "content" / "muskeln.toml")


def test_teile_eines_eintrags_werden_ein_knoten(blend, muskeln):
    from pipeline.build_muskeln import baue_muskeln
    from pipeline.geometrie import bereinigen
    from pipeline.zanatomy import weltgeometrie

    gastro = [m for m in muskeln if m.id == "gastrocnemius-r"]
    (teil,), bericht = baue_muskeln(blend, gastro)
    kennung, punkte, dreiecke = teil
    einzeln = [bereinigen(*weltgeometrie(blend, name)) for name in gastro[0].zanatomy]
    assert kennung == "gastrocnemius-r"
    assert len(punkte) == sum(len(p) for p, _ in einzeln) == bericht[kennung]["punkte"]
    assert len(dreiecke) == sum(len(d) for _, d in einzeln)
    assert dreiecke.max() == len(punkte) - 1


def test_linke_seite_ist_das_spiegelbild_der_rechten(blend, muskeln):
    from pipeline.build_muskeln import baue_muskeln

    (r, l), _ = baue_muskeln(blend, [m for m in muskeln if m.id in ("soleus-r", "soleus-l")])
    assert r[1][:, 0].mean() < 0 < l[1][:, 0].mean()  # rechte Körperseite liegt bei −x
    spiegel = l[1] * [-1.0, 1.0, 1.0]
    assert np.allclose(r[1].min(axis=0), spiegel.min(axis=0), atol=1e-3)
    assert np.allclose(r[1].max(axis=0), spiegel.max(axis=0), atol=1e-3)


def test_app_modell_hat_je_muskel_einen_benannten_knoten(muskeln):
    knoten = _gltf_json(MODELL)["nodes"]
    assert {n["name"] for n in knoten if "name" in n} == {m.id for m in muskeln}


def test_app_modell_bleibt_im_budget():
    assert MODELL.stat().st_size <= 3_000_000
    gltf = _gltf_json(MODELL)
    dreiecke = sum(gltf["accessors"][p["indices"]]["count"] // 3 for m in gltf["meshes"] for p in m["primitives"])
    assert dreiecke <= 250_000
