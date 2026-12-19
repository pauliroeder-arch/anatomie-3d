"""Nervensystem in der Nervenebene (pipeline/zns.py): Rückenmark, Conus, Cauda equina, Wurzeln, Gehirn in nerven.glb.

Alles mit `blend` läuft nur, wo daten/Startup.blend liegt (leitende Sitzung); sonst wird es übersprungen."""

from pathlib import Path

import numpy as np
import pytest

WURZEL = Path(__file__).resolve().parents[1]
ORGANE = WURZEL / "content" / "organe.toml"


@pytest.fixture(scope="module")
def eintraege():
    from pipeline.organe import lade_organe

    return [o for o in lade_organe(ORGANE) if o.ebene == "nerven"]


@pytest.fixture(scope="module")
def zns(blend, eintraege):
    from pipeline.build_nerven import lade_knochennetze
    from pipeline.zns import baue_zns

    knochen = WURZEL / "build" / "knochen.glb"
    teile, bericht = baue_zns(blend, eintraege, lade_knochennetze(knochen) if knochen.exists() else None)
    return {t[0]: (t[1], t[2]) for t in teile}, bericht


def test_eintraege_der_nervenebene(eintraege):
    ids = [o.id for o in eintraege]
    assert ids == ["cerebrum", "cerebellum", "truncus-encephali", "medulla-spinalis", "conus-medullaris", "cauda-equina",
                   "radices-anteriores-r", "radices-anteriores-l", "radices-posteriores-r", "radices-posteriores-l",
                   "ganglia-spinalia-r", "ganglia-spinalia-l"]
    assert {o.id: o.teil for o in eintraege} == {
        "cerebrum": "ZNS", "cerebellum": "ZNS", "truncus-encephali": "ZNS", "medulla-spinalis": "ZNS",
        "conus-medullaris": "ZNS", "cauda-equina": "PNS", "radices-anteriores-r": "PNS", "radices-anteriores-l": "PNS",
        "radices-posteriores-r": "PNS", "radices-posteriores-l": "PNS", "ganglia-spinalia-r": "PNS", "ganglia-spinalia-l": "PNS",
    }


def test_gehirn_behaelt_seine_ids_und_kommt_nicht_mehr_in_die_organe(blend, eintraege):
    from pipeline.build_organe import baue_organe
    from pipeline.organe import lade_organe

    gebaut, _ = baue_organe(blend, lade_organe(ORGANE))
    ids = {k for k, _, _ in gebaut}
    assert not ids & {"cerebrum", "cerebellum", "truncus-encephali", "medulla-spinalis"}


def test_rueckenmark_reicht_von_der_medulla_bis_zum_conus(zns):
    teile, bericht = zns
    mark, conus = teile["medulla-spinalis"][0], teile["conus-medullaris"][0]
    assert 1.535 < mark[:, 1].max() < 1.545  # Anschluss an die Medulla oblongata (unten bei 1,539 m)
    assert abs(conus[:, 1].min() - 1.0552) < 0.001  # Conusspitze in Höhe L2 (Vertebra L2: 1,050 bis 1,100 m)
    assert abs(mark[:, 1].min() - conus[:, 1].max()) < 0.003  # beide Röhren stoßen aneinander
    assert np.abs(mark[:, 0]).max() < 0.01  # in der Mittelebene
    if (WURZEL / "build" / "knochen.glb").exists():
        assert bericht["medulla-spinalis"]["spielraum_zu_wirbeln_mm"] > 0  # steckt in keinem Wirbel


def test_dicke_mit_zwei_verdickungen_und_kegel():
    from pipeline.zns import CONUSBEGINN, CONUSSPITZE, markradius

    y = np.array([1.50, 1.47, 1.40, 1.30, 1.20, 1.14, CONUSBEGINN, 1.07, CONUSSPITZE])
    r = markradius(y) * 1000
    assert r[1] > r[2] + 1.0 and r[5] > r[4] + 1.0  # Halsmark und Lendenmark dicker als das Brustmark
    assert r[1] > r[0] and r[5] > r[3]
    assert r[-1] < 0.5 and np.all(np.diff(r[6:]) < 0)  # Conus läuft auf eine Spitze aus


def test_cauda_equina_liegt_beidseits_und_der_faden_in_der_mitte(zns):
    p, _ = zns[0]["cauda-equina"]
    assert p[:, 0].min() < -0.03 and p[:, 0].max() > 0.03
    assert abs(p[:, 0].min() + p[:, 0].max()) < 0.005  # symmetrisch gespiegelt
    assert p[:, 1].min() < 0.88 and p[:, 1].max() < 1.15  # Sacrum bis unter den Conus


def test_wurzeln_und_ganglien_beider_seiten(zns):
    teile, _ = zns
    for name in ("radices-anteriores", "radices-posteriores", "ganglia-spinalia"):
        r, l = teile[f"{name}-r"][0], teile[f"{name}-l"][0]
        assert r[:, 0].mean() < 0 < l[:, 0].mean(), name
        assert np.abs((r * [-1, 1, 1]).mean(0) - l.mean(0)).max() < 0.004, name
    wurzel = teile["radices-anteriores-r"][0]
    assert wurzel[:, 1].max() > 1.52 and wurzel[:, 1].min() < 1.07  # C-Segmente bis L2


def test_gehirn_vereinfacht_wie_in_organe_glb(zns):
    _, bericht = zns
    assert 20000 < bericht["cerebrum"]["dreiecke"] < 45000  # Original 68 646 Dreiecke (gltfpack -si 0.15 mit Fehlergrenze)
    assert bericht["cerebellum"]["dreiecke"] < 25000 and bericht["truncus-encephali"]["dreiecke"] < 10000


def test_anschluss_an_plexus_und_nerven(blend, zns):
    """Wurzelenden und Cauda-Enden treffen die Anfänge der Nerven: Plexus brachialis, Interkostalnerven, N. femoralis,
    N. ischiadicus, N. obturatorius (Abstand ≤ 2 mm)."""
    from pipeline.build_nerven import nervengeometrie

    enden = np.vstack([l[[0, -1]] for k in ("Anterior root of spinal nerve.r", "Cauda equina") for l, _ in nervengeometrie(blend, k)])
    for name in ("Roots of brachial plexus.r", "Intercostal nerves.r", "Femoral nerve.r", "Sciatic nerve.r", "Obturator nerve.r"):
        pts = np.vstack([l for l, _ in nervengeometrie(blend, name) if len(l) > 1])
        assert np.linalg.norm(pts[:, None] - enden[None], axis=2).min() < 0.002, name
