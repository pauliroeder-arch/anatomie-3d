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


@pytest.fixture(scope="module")
def gebaut(blend, muskeln):
    """Punkte jedes Muskels, wie build_muskeln sie schreibt (ID → Punkte in Metern)."""
    from pipeline.build_muskeln import baue_muskeln

    teile, _ = baue_muskeln(blend, muskeln)
    return {kennung: punkte for kennung, punkte, _ in teile}


def test_jeder_linke_muskel_ist_das_spiegelbild_des_rechten(gebaut, muskeln):
    links = [m for m in muskeln if m.seite == "links"]
    assert len(links) == len(muskeln) // 2
    for m in links:
        r, l = gebaut[m.zwilling_von], gebaut[m.id]
        assert r[:, 0].mean() < 0 < l[:, 0].mean(), m.id  # rechte Körperseite liegt bei −x
        spiegel = l * [-1.0, 1.0, 1.0]
        for werte in (np.min, np.max, np.mean):
            assert np.allclose(werte(r, axis=0), werte(spiegel, axis=0), atol=1e-3), (m.id, werte.__name__)


# Benachbarte Muskeln des rechten Beins (lateral = −x, vorne = +z, oben = +y), Prüfprotokoll Stufe 3a.
# Fängt vertauschte Z-Anatomy-Namen in content/muskeln.toml.
LAGEN = [
    ("piriformis-r", "über", "gemellus-superior-r"),
    ("gemellus-superior-r", "über", "gemellus-inferior-r"),
    ("gemellus-inferior-r", "über", "quadratus-femoris-r"),
    ("obturatorius-internus-r", "medial von", "obturatorius-externus-r"),
    ("psoas-major-r", "medial von", "iliacus-r"),
    ("gluteus-minimus-r", "vor", "gluteus-medius-r"),
    ("gluteus-medius-r", "vor", "gluteus-maximus-r"),
    ("pectineus-r", "über", "adductor-longus-r"),
    ("adductor-longus-r", "vor", "adductor-brevis-r"),
    ("adductor-brevis-r", "vor", "adductor-magnus-r"),
    ("vastus-medialis-r", "medial von", "vastus-lateralis-r"),
    ("rectus-femoris-r", "vor", "vastus-intermedius-r"),
    ("semitendinosus-r", "medial von", "biceps-femoris-caput-longum-r"),
    ("biceps-femoris-caput-longum-r", "über", "biceps-femoris-caput-breve-r"),
    ("tibialis-anterior-r", "medial von", "extensor-digitorum-longus-r"),
    ("fibularis-longus-r", "über", "fibularis-brevis-r"),
    ("soleus-r", "vor", "gastrocnemius-r"),
    ("flexor-digitorum-longus-r", "medial von", "flexor-hallucis-longus-r"),
    ("abductor-hallucis-r", "medial von", "abductor-digiti-minimi-r"),
    ("extensor-hallucis-brevis-r", "medial von", "extensor-digitorum-brevis-r"),
    ("interossei-dorsales-r", "über", "interossei-plantares-r"),
    ("flexor-digitorum-brevis-r", "unter", "quadratus-plantae-r"),
]
_ACHSE = {"über": (1, 1), "unter": (1, -1), "medial von": (0, 1), "vor": (2, 1)}


@pytest.mark.parametrize(("a", "lage", "b"), LAGEN, ids=[f"{a} {lage} {b}" for a, lage, b in LAGEN])
def test_nachbarmuskeln_liegen_richtig_zueinander(gebaut, a, lage, b):
    achse, vorzeichen = _ACHSE[lage]
    assert gebaut[a][:, achse].mean() * vorzeichen > gebaut[b][:, achse].mean() * vorzeichen


def test_app_modell_hat_je_muskel_einen_benannten_knoten(muskeln):
    knoten = _gltf_json(MODELL)["nodes"]
    assert {n["name"] for n in knoten if "name" in n} == {m.id for m in muskeln}


def test_app_modell_bleibt_im_budget():
    assert MODELL.stat().st_size <= 3_000_000
    gltf = _gltf_json(MODELL)
    dreiecke = sum(gltf["accessors"][p["indices"]]["count"] // 3 for m in gltf["meshes"] for p in m["primitives"])
    assert dreiecke <= 250_000
