"""Faserrichtung und Faserkoordinate der Muskeln (pipeline/fasern.py)."""

import numpy as np
import pytest

from pipeline.fasern import faserfeld
from pipeline.geometrie import punktnormalen


def _gitter(punkte2d: np.ndarray, zeilen: int, spalten: int) -> tuple[np.ndarray, np.ndarray]:
    """Flaches Netz in der xy-Ebene aus einem Gitter (zeilen × spalten) von 2D-Punkten, Normale +z."""
    p = np.c_[punkte2d, np.zeros(len(punkte2d))]
    d = []
    for i in range(zeilen - 1):
        for j in range(spalten - 1):
            a, b, c, e = i * spalten + j, i * spalten + j + 1, (i + 1) * spalten + j, (i + 1) * spalten + j + 1
            d += [[a, b, e], [a, e, c]]
    return p, np.array(d)


def _streifen():
    """Lang gestreckter Streifen: 1 m in x, 0,1 m in y."""
    x, y = np.meshgrid(np.linspace(0, 1.0, 41), np.linspace(0, 0.1, 6), indexing="ij")
    return _gitter(np.c_[x.ravel(), y.ravel()], 41, 6)


def _faecher():
    """Kreisringausschnitt um den Ursprung: Radius 1 bis 2 (breites Ende bei 2), Winkel ±0,3 rad. Die Fasern sind Strahlen."""
    r, w = np.meshgrid(np.linspace(1.0, 2.0, 31), np.linspace(-0.3, 0.3, 31), indexing="ij")
    return _gitter(np.c_[(r * np.cos(w)).ravel(), (r * np.sin(w)).ravel()], 31, 31)


def _normalen(p, d):
    n = punktnormalen(p, d)
    return n


def test_richtungen_normiert_und_tangential():
    p, d = _faecher()
    n = _normalen(p, d)
    r, q = faserfeld(p, d, n)
    assert r.shape == (len(p), 3) and q.shape == (len(p), 2)
    assert np.allclose(np.linalg.norm(r, axis=1), 1.0, atol=1e-9)
    assert np.abs(np.einsum("ij,ij->i", r, n)).max() < 1e-6  # in der Tangentialebene
    assert np.isfinite(q).all()


def test_deterministisch():
    p, d = _faecher()
    n = _normalen(p, d)
    a, b = faserfeld(p, d, n), faserfeld(p, d, n)
    assert np.array_equal(a[0], b[0]) and np.array_equal(a[1], b[1])


def test_streifen_laeuft_laengs():
    p, d = _streifen()
    r, _ = faserfeld(p, d, _normalen(p, d))
    mitte = (p[:, 0] > 0.2) & (p[:, 0] < 0.8)
    assert np.abs(r[mitte, 0]).min() > 0.95  # längs der langen Achse (x)


def test_faecher_laeuft_zum_schmalen_ende():
    """Fächerfall (breiter als lang): Die Achse liegt trotzdem radial; seitlich weichen die Fasern nach außen ab, wie Strahlen."""
    p, d = _faecher()
    r, _ = faserfeld(p, d, _normalen(p, d))
    radius = np.linalg.norm(p[:, :2], axis=1)
    kern = (radius > 1.25) & (radius < 1.75)
    assert np.median(np.abs(r[kern, 0])) > 0.9  # radial (x), nicht quer
    # Fächer: Auf der +y-Seite zeigt die Faser (als Achse) nach +y, auf der −y-Seite nach −y, wo sie sich vom Ursprung entfernt
    rechts, links = kern & (p[:, 1] > 0.25), kern & (p[:, 1] < -0.25)
    vorz = np.sign(r[:, 0])  # Achse auf Richtung +x bringen
    assert np.median(r[rechts, 1] * vorz[rechts]) > 0.02
    assert np.median(r[links, 1] * vorz[links]) < -0.02


def test_koordinate_bleibt_laengs_der_faser_gleich():
    """Streifen: Entlang der Fasern (x) bleibt die Koordinate fast gleich, quer dazu (y) wächst sie."""
    p, d = _streifen()
    _, q = faserfeld(p, d, _normalen(p, d))
    raster = q.reshape(41, 6, 2)  # [x, y]
    laengs = np.abs(np.diff(raster[8:33], axis=0)).mean(axis=(0, 1)).sum()
    quer = np.abs(np.diff(raster[8:33], axis=1)).mean(axis=(0, 1)).sum()
    assert quer > 5 * laengs


def test_getrennte_teile_bekommen_getrennte_koordinaten():
    p, d = _streifen()
    p2, d2 = p + np.array([0.0, 0.0, 0.5]), d + len(p)
    pp, dd = np.concatenate([p, p2]), np.concatenate([d, d2])
    _, q = faserfeld(pp, dd, _normalen(pp, dd))
    assert not np.allclose(q[: len(p)], q[len(p):])


def test_ankerpunkte_legen_die_enden_fest():
    """Mit Ankerpunkten am einen und am anderen Ende läuft die Faser von dort nach dort."""
    p, d = _streifen()
    r, _ = faserfeld(p, d, _normalen(p, d), ursprung=np.array([[0.0, 0.05, 0.0]]), ansatz=np.array([[1.0, 0.05, 0.0]]))
    assert np.median(np.abs(r[:, 0])) > 0.9 and np.abs(r[:, 0]).min() > 0.6
