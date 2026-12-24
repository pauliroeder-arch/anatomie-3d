"""Faserrichtung der Muskeln (pipeline/fasern.py)."""

import json
from pathlib import Path

import numpy as np
import pytest

from pipeline import fasern
from pipeline.fasern import ENDEN, SCHRAEG, Umgebung, faserrichtung
from pipeline.geometrie import punktnormalen

WURZEL = Path(__file__).resolve().parents[1]


def _platte(breite_oben, breite_unten, laenge=0.2, dicke=0.006, nx=25, ny=41):
    """Flacher geschlossener Muskel in der x-y-Ebene, oben (y = laenge) `breite_oben` breit, unten `breite_unten`."""
    punkte, dreiecke = [], []
    for z in (dicke / 2, -dicke / 2):
        for j in range(ny):
            b = breite_unten + (breite_oben - breite_unten) * j / (ny - 1)
            punkte += [(b * (i / (nx - 1) - 0.5), laenge * j / (ny - 1), z) for i in range(nx)]
    n = nx * ny
    for j in range(ny - 1):
        for i in range(nx - 1):
            a, b, c, d = j * nx + i, j * nx + i + 1, (j + 1) * nx + i, (j + 1) * nx + i + 1
            dreiecke += [(a, b, d), (a, d, c), (n + a, n + d, n + b), (n + a, n + c, n + d)]
    rand = [i for i in range(nx)] + [j * nx + nx - 1 for j in range(1, ny)] + [(ny - 1) * nx + i for i in range(nx - 2, -1, -1)] + [j * nx for j in range(ny - 2, 0, -1)]
    for a, b in zip(rand, rand[1:] + rand[:1]):
        dreiecke += [(a, n + a, b), (b, n + a, n + b)]
    p, d = np.array(punkte, dtype=float), np.array(dreiecke, dtype=np.int64)
    return p, d, punktnormalen(p, d)


def _knochen(x0, x1, y, z=0.0):
    p = np.array([(x0, y - 0.002, z - 0.01), (x1, y - 0.002, z - 0.01), (x1, y + 0.002, z + 0.01), (x0, y + 0.002, z + 0.01)])
    return p, np.array([(0, 1, 2), (0, 2, 3)])


def test_streifen_laeuft_laengs_und_liegt_in_der_flaeche():
    p, d, n = _platte(0.04, 0.04)
    r = faserrichtung("unbekannt-r", p, d, n, np.zeros(len(p)))
    assert np.allclose(np.linalg.norm(r, axis=1), 1, atol=1e-6)
    assert np.abs(np.einsum("ij,ij->i", r, n)).max() < 1e-6
    mitte = np.abs(p[:, 1] - 0.1) < 0.06
    assert r[mitte, 1].max() < -0.97  # von oben nach unten


def test_faecher_buendelt_sich_zum_ansatz(monkeypatch):
    monkeypatch.setitem(ENDEN, "faecher", (["oben"], ["unten"]))
    p, d, n = _platte(0.2, 0.01)
    u = Umgebung({"oben-r": _knochen(-0.1, 0.1, 0.2), "unten-r": _knochen(-0.01, 0.01, 0.0)}, {})
    r = faserrichtung("faecher-r", p, d, n, np.zeros(len(p)), u)
    innen = (np.abs(n[:, 2]) > 0.9) & (p[:, 1] > 0.04) & (p[:, 1] < 0.12)  # näher am geraden Ursprung starten die Fasern senkrecht zu ihm
    soll = -np.c_[p[:, 0], p[:, 1] + 0.0105]  # die Seiten der Platte laufen bei y ≈ −0,01 zusammen
    soll /= np.linalg.norm(soll, axis=1, keepdims=True)
    assert (r[innen, :2] * soll[innen]).sum(axis=1).min() > np.cos(np.radians(12))


def test_einseitiger_ursprung_stellt_die_fasern_am_rand_nicht_quer(monkeypatch):
    # Der Ursprung berührt nur die Rückseite. Ohne Kopplung durch die Dicke flösse der Strom um die Seitenkante nach vorn.
    monkeypatch.setitem(ENDEN, "platte", (["hinten"], ["unten"]))
    p, d, n = _platte(0.08, 0.08)
    knochen = {"hinten-r": (np.array([(-0.04, 0.1, -0.005), (0.04, 0.1, -0.005), (0.04, 0.2, -0.005), (-0.04, 0.2, -0.005)]), np.array([(0, 1, 2), (0, 2, 3)])),
               "unten-r": _knochen(-0.04, 0.04, 0.0)}
    monkeypatch.setattr(fasern, "KONTAKT", 0.003)
    r = faserrichtung("platte-r", p, d, n, np.zeros(len(p)), Umgebung(knochen, {}))
    vorn = (n[:, 2] > 0.5) & (p[:, 1] > 0.02) & (p[:, 1] < 0.17)
    assert r[vorn, 1].max() < -0.9


def test_unbekanntes_ende_ist_ein_fehler():
    with pytest.raises(ValueError, match="unbekannt"):
        Umgebung({}, {}).nah("os-tippfehler", "-r", np.zeros((3, 3)))


def test_enden_nennen_nur_vorhandene_muskeln_und_knochen():
    s = json.loads((WURZEL / "app" / "data" / "strukturen.json").read_text(encoding="utf-8"))["strukturen"]
    ids = {x["id"] for x in s}
    muskeln = {fasern.ohne_seite(x["id"]) for x in s if x["typ"] == "muskel"}
    assert set(ENDEN) | set(SCHRAEG) <= muskeln
    leer = {x["id"]: (np.zeros((1, 3)), np.zeros((0, 3), dtype=int)) for x in s if x["typ"] == "knochen"}
    u = Umgebung(leer, {x["id"]: np.zeros((1, 3)) for x in s if x["typ"] == "punkt"})
    for name, seiten in ENDEN.items():
        seite = "-r" if name + "-r" in ids else ""
        for muster in (m for liste in seiten for m in liste if not m.startswith("@")):
            for sx in {seite, seite.replace("-r", "-l")}:
                assert u._namen(muster, sx, u.punkte) or u._namen(muster, sx, u.knochen), (name, muster, sx)


def test_entartete_dreiecke_verwirbeln_die_fasern_nicht():
    # Echte Muskelnetze enthalten 2 bis 5 % fast entartete Dreiecke: hier Punkte fast auf die Nachbarkante gerückt.
    p, d, _ = _platte(0.04, 0.04)
    for k in range(200, 900, 40):
        p[k] = p[k + 1] + 1e-7 * (p[k] - p[k + 1])
    r = faserrichtung("unbekannt-r", p, d, punktnormalen(p, d), np.zeros(len(p)))
    mitte = np.abs(p[:, 1] - 0.1) < 0.06
    assert np.median(r[mitte, 1]) < -0.97 and r[mitte, 1].max() < -0.85
