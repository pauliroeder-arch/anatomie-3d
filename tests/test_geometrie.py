import json
import struct
from pathlib import Path

import numpy as np
import pytest
import trimesh

from pipeline.build_knochen import schreibe_glb
from pipeline.geometrie import bereinigen, glaetten, mittlere_kante, punktnormalen, stufen_fuer
from pipeline.zanatomy import weltgeometrie

WURZEL = Path(__file__).resolve().parents[1]
MODELL = WURZEL / "app" / "models" / "knochen.glb"  # ausgeliefert, mit `npm run modell` aus build/knochen.glb

# Tetraeder mit nach außen zeigenden Flächen (Volumen +1/6)
TETRA_P = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], dtype=np.float64)
TETRA_D = np.array([[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]], dtype=np.int32)


def _gltf_json(pfad):
    daten = pfad.read_bytes()
    laenge, art = struct.unpack("<II", daten[12:20])
    assert art == 0x4E4F534A  # „JSON“
    return json.loads(daten[20 : 20 + laenge])


def test_stufen():
    # Plan: 2,0/4,0 mm, Ausweichwerte 2,5/5,0 – beides riss das Budget (437 000 bzw. 408 000 Dreiecke).
    # 3,1/6,5 liegen in Lücken der Kantenlängen (3,08|3,18 und 6,20|7,44); danach hat jeder Knochen Kanten ≤ 3,1 mm.
    assert [stufen_fuer(x) for x in (1.5, 3.08, 3.1, 3.18, 6.2, 6.5, 7.44)] == [0, 0, 0, 1, 1, 1, 2]


def test_mittlere_kante():
    # drei Kanten der Länge 1, drei der Länge √2, jede Kante einmal gezählt
    assert mittlere_kante(TETRA_P, TETRA_D) == pytest.approx((3 + 3 * 2**0.5) / 6)


def test_glaetten_tetraeder():
    p, d = glaetten(TETRA_P, TETRA_D, 1)
    assert p.shape == (10, 3) and d.shape == (16, 3)
    assert trimesh.Trimesh(p, d, process=False).volume > 0  # Reihenfolge bleibt außen
    p0, d0 = glaetten(TETRA_P, TETRA_D, 0)
    assert np.array_equal(p0, TETRA_P) and np.array_equal(d0, TETRA_D)


def test_bereinigen():
    # doppelte Fläche (auch mit umgekehrtem Umlauf), entartete Fläche und loser Punkt fallen weg
    p = np.vstack([TETRA_P, [[5, 5, 5]]])
    d = np.vstack([TETRA_D, [[0, 1, 2], [1, 1, 3]]]).astype(np.int32)
    pb, db = bereinigen(p, d)
    assert np.array_equal(pb, TETRA_P) and np.array_equal(db, TETRA_D)
    # lose Punkte mitten im Netz: Nummern rücken nach
    pb, db = bereinigen(np.vstack([[[9, 9, 9]], TETRA_P]), TETRA_D + 1)
    assert np.array_equal(pb, TETRA_P) and np.array_equal(db, TETRA_D)


def test_bereinigen_flosse():
    # Kreuzbein: an drei Kanten mit schon zwei Flächen hängt ein hauchdünnes drittes Dreieck (≤ 0,06 mm²).
    # Die Loop-Unterteilung braucht höchstens zwei Flächen je Kante: dort fällt die kleinste weg, egal wo sie steht.
    p = np.vstack([TETRA_P, [[0.5, 1e-4, 0]]])
    d = np.vstack([[[0, 4, 1]], TETRA_D]).astype(np.int32)
    pb, db = bereinigen(p, d)
    assert np.array_equal(pb, TETRA_P) and np.array_equal(db, TETRA_D)


def test_alle_knochen_glaettbar(blend, inhalte_roh):
    # Nach Zerlegung und Bereinigung hat jede Kante höchstens zwei Flächen (sonst bricht die Loop-Unterteilung ab)
    # und kein Punkt ist lose (Z-Anatomy hat lose Punkte in Kreuzbein, Steißbein, L3 und Fibula).
    for k in inhalte_roh.knochen:
        p, d = bereinigen(*weltgeometrie(blend, k.zanatomy))
        alle = np.sort(np.concatenate([d[:, [0, 1]], d[:, [1, 2]], d[:, [2, 0]]]), axis=1)
        _, anzahl = np.unique(alle, axis=0, return_counts=True)
        assert anzahl.max() <= 2, k.id
        assert len(np.unique(d)) == len(p), k.id


def test_punktnormalen():
    # glatte Normalen: Flächennormalen, gewichtet mit dem Winkel an der Ecke – dieselben Werte wie trimesh
    p, d = glaetten(TETRA_P, TETRA_D, 1)
    assert np.allclose(punktnormalen(p, d), trimesh.Trimesh(p, d, process=False).vertex_normals)
    assert np.allclose(punktnormalen(TETRA_P, TETRA_D)[0], -np.ones(3) / 3**0.5)  # Ecke im Ursprung zeigt nach außen


def test_glb_leise(tmp_path, caplog):
    # Ohne scipy fiel trimesh für die Normalen auf eine langsame Schleife zurück und meldete je Knochen
    # einen Traceback (Bau: 58 s); schreibe_glb gibt die Normalen selbst mit.
    schreibe_glb([("a", TETRA_P, TETRA_D)], tmp_path / "t.glb")
    assert [r.getMessage() for r in caplog.records] == []


def test_glb_knoten(tmp_path):
    schreibe_glb([("a", TETRA_P, TETRA_D), ("b", TETRA_P + 2, TETRA_D)], tmp_path / "t.glb")
    assert {"a", "b"} <= set(trimesh.load(tmp_path / "t.glb").graph.nodes)
    gltf = _gltf_json(tmp_path / "t.glb")
    assert {n["name"] for n in gltf["nodes"] if "mesh" in n} == {"a", "b"}
    assert all("NORMAL" in prim["attributes"] for m in gltf["meshes"] for prim in m["primitives"])


def test_budget():
    # Plan: höchstens 350 000 Dreiecke und 8 MB für das ausgelieferte Modell
    assert MODELL.stat().st_size <= 8_000_000
    gltf = _gltf_json(MODELL)
    dreiecke = sum(gltf["accessors"][p["indices"]]["count"] // 3 for m in gltf["meshes"] for p in m["primitives"])
    assert dreiecke <= 350_000
    bericht = WURZEL / "build" / "knochen_bericht.json"
    if bericht.exists():  # nach einem Bau (build/ ist nicht eingecheckt): Modell und Bericht passen zusammen
        assert json.loads(bericht.read_text(encoding="utf-8"))["summe_dreiecke"] == dreiecke


def test_modell_knoten(inhalte_roh):
    # Die App findet jeden Knochen über den Knotennamen (= ID); gltfpack behält ihn mit -kn. Das quantisierte Netz
    # hängt als unbenannter Kindknoten (mit der Rückrechnung in Meter) darunter.
    knoten = _gltf_json(MODELL)["nodes"]
    benannt = {n["name"]: n for n in knoten if "name" in n}
    assert set(benannt) == {k.id for k in inhalte_roh.knochen}
    assert all(("mesh" in n) + sum("mesh" in knoten[c] for c in n.get("children", [])) == 1 for n in benannt.values())
