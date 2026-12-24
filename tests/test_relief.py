import hashlib
import json
import struct

import numpy as np
import trimesh

from pipeline.build_knochen import schreibe_glb
from pipeline.geometrie import punktnormalen
from pipeline.relief import relief


def _kugel(radius=0.02):
    netz = trimesh.creation.icosphere(subdivisions=3, radius=radius)
    return np.asarray(netz.vertices, dtype=np.float64), np.asarray(netz.faces, dtype=np.int32)


def _relief(p, d):
    return relief(p, d, punktnormalen(p, d))


def test_relief_form_und_wertebereich():
    p, d = _kugel()
    r = _relief(p, d)
    assert r.shape == (len(p), 3)
    assert np.isfinite(r).all()
    assert r.min() >= 0.0 and r.max() <= 1.0


def test_relief_deterministisch():
    p, d = _kugel()
    a, b = _relief(p, d), _relief(p, d)
    assert hashlib.sha256(a.tobytes()).hexdigest() == hashlib.sha256(b.tobytes()).hexdigest()


def test_kugel_frei_und_nach_aussen_gewoelbt():
    # Eine Kugel verdeckt sich nicht selbst; ihre Wölbung zeigt nach außen (Grat), nie nach innen (Mulde)
    r = _relief(*_kugel())
    assert r[:, 0].min() > 0.98
    assert r[:, 1].mean() > 0.3
    assert r[:, 2].max() == 0.0


def test_hohlkugel_innen_verdeckt_und_mulde():
    # Innenseite einer Kugelschale (Normalen nach innen): von allen Seiten verdeckt, nach innen gewölbt
    p, d = _kugel(0.02)
    r = _relief(p, d[:, ::-1])
    assert r[:, 0].mean() < 0.6
    assert r[:, 2].mean() > 0.3
    assert r[:, 1].max() == 0.0


def test_glb_relief_als_punktfarbe(tmp_path):
    p, d = _kugel(0.01)
    r = _relief(p, d)
    schreibe_glb([("a", p, d, r)], tmp_path / "t.glb")
    b = (tmp_path / "t.glb").read_bytes()
    gltf = json.loads(b[20 : 20 + struct.unpack("<I", b[12:16])[0]])
    prim = gltf["meshes"][0]["primitives"][0]["attributes"]
    assert "COLOR_0" in prim
    konto = gltf["accessors"][prim["COLOR_0"]]
    assert konto["componentType"] == 5121 and konto["normalized"] and konto["type"] == "VEC4"
    farben = np.asarray(trimesh.load(tmp_path / "t.glb", process=False).geometry["a"].visual.vertex_colors)
    assert np.allclose(np.sort(farben[:, 0]), np.sort(np.round(r[:, 0] * 255)), atol=1)
    assert (farben[:, 3] == 255).all()
