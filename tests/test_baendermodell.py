"""Bandmodell: build/baender.glb aus Z-Anatomy (Modifier nachgebaut), app/models/baender.glb für die App."""

import json
import struct
from pathlib import Path

import numpy as np
import pytest

WURZEL = Path(__file__).resolve().parents[1]
MODELL = WURZEL / "app" / "models" / "baender.glb"  # ausgeliefert, mit `npm run modell-baender` aus build/baender.glb


def _gltf_json(pfad):
    daten = pfad.read_bytes()
    laenge, art = struct.unpack("<II", daten[12:20])
    assert art == 0x4E4F534A  # „JSON“
    return json.loads(daten[20 : 20 + laenge])


@pytest.fixture(scope="module")
def baender():
    from pipeline.baender import lade_baender

    return [b for b in lade_baender(WURZEL / "content" / "baender.toml") if not b.ebene]  # Rippenknorpel: knochen.glb


@pytest.fixture(scope="module")
def muskeln():
    from pipeline.muskeln import lade_muskeln

    return lade_muskeln(WURZEL / "content" / "muskeln.toml")


@pytest.fixture(scope="module")
def teile(blend, baender, muskeln):
    from pipeline.build_baender import baue_baender

    gebaut, _ = baue_baender(blend, baender, muskeln)
    return {kennung: (p, d) for kennung, p, d in gebaut}


def _randkanten(d):
    alle = np.sort(np.concatenate([d[:, [0, 1]], d[:, [1, 2]], d[:, [2, 0]]]), axis=1)
    _, anzahl = np.unique(alle, axis=0, return_counts=True)
    return int((anzahl == 1).sum())


def test_teile_eines_eintrags_werden_ein_knoten(blend, baender, muskeln):
    from dataclasses import replace

    from pipeline.build_baender import baue_baender

    delta = next(b for b in baender if b.id == "lig-deltoideum-r")
    (teil,), bericht = baue_baender(blend, [delta], muskeln)
    einzeln = [baue_baender(blend, [replace(delta, zanatomy=[n])], muskeln)[0][0] for n in delta.zanatomy]
    kennung, punkte, dreiecke = teil
    assert kennung == "lig-deltoideum-r"
    assert len(punkte) == sum(len(p) for _, p, _ in einzeln) == bericht[kennung]["punkte"]
    assert len(dreiecke) == sum(len(d) for _, _, d in einzeln) == bericht[kennung]["dreiecke"]
    assert dreiecke.max() == len(punkte) - 1


def _abweichung(p, q):
    """Größte Abweichung von Min, Max und Mittel je Achse zwischen p und dem gespiegelten q."""
    q = q * np.array([-1.0, 1.0, 1.0])
    return max(np.abs(a - b).max() for a, b in ((p.min(0), q.min(0)), (p.max(0), q.max(0)), (p.mean(0), q.mean(0))))


def test_jeder_linke_bandknoten_ist_das_spiegelbild(blend, baender, teile):
    """Auf 1 mm gespiegelt. Wo schon die Z-Anatomy-Objekte .r und .l weiter auseinanderliegen (Lig. sacrotuberale,
    Lig. sacrospinale, Hoffa-Fettkörper: 1,6 bis 4,7 mm), darf der Bau höchstens 0,5 mm dazutun."""
    from pipeline.baender import _links
    from pipeline.modifier import modellgeometrie

    for b in baender:
        if b.zwilling_von or b.mittig:
            continue
        p, q = teile[b.id][0], teile[b.id[:-2] + "-l"][0]
        assert p[:, 0].mean() < 0, b.id  # rechts liegt bei −x
        roh = _abweichung(np.concatenate([modellgeometrie(blend, n)[0] for n in b.zanatomy]),
                          np.concatenate([modellgeometrie(blend, _links(n))[0] for n in b.zanatomy]))
        assert _abweichung(p, q) < max(0.001, roh + 0.0005), b.id


def test_flaechen_nach_aussen(teile, baender):
    """Offene Hüllen (Kapseln, Sehnenscheiden) bleiben offen, ohne Deckel; alles andere ist geschlossen."""
    from pipeline.geometrie import signiertes_volumen

    huellen = {b.id for b in baender if b.flaeche or b.art in ("kapsel", "sehnenscheide")}
    for kennung, (p, d) in teile.items():
        if kennung in huellen and _randkanten(d):
            continue
        assert _randkanten(d) == 0, kennung
        assert signiertes_volumen(p, d) > 0, kennung


def test_lig_patellae(blend, teile):
    from pipeline.geometrie import bereinigen
    from pipeline.zanatomy import weltgeometrie

    p, d = teile["lig-patellae-r"]
    spitze = bereinigen(*weltgeometrie(blend, "Patella.r"))[0][:, 1].min()
    rectus = bereinigen(*weltgeometrie(blend, "Rectus femoris muscle.r"))[0][:, 1].min()
    assert 0.006 <= p[:, 1].max() - spitze <= 0.009  # setzt vorne am unteren Pol an, reicht nicht über die Patella
    assert abs(p[:, 1].min() - rectus) <= 0.002
    assert _randkanten(d) == 0


def test_lig_patellae_setzt_glatt_am_unteren_pol_an(teile, blend):
    """Früher endete es ausgefranst unter der Patella: Nur ganze Dreiecke waren stehen geblieben."""
    from pipeline.geometrie import bereinigen, strahltreffer
    from pipeline.zanatomy import weltgeometrie

    for seite in "rl":
        p, d = teile[f"lig-patellae-{seite}"]
        oben = p[p[:, 1] > p[:, 1].max() - 0.001]
        assert np.ptp(oben[:, 0]) > 0.02, seite  # die Oberkante ist überall gleich hoch, über 2 cm breit
        knochen = bereinigen(*weltgeometrie(blend, f"Patella.{seite}"))[0]
        pol = knochen[knochen[:, 1] < knochen[:, 1].min() + 0.006]
        bedeckt = np.mean([(t > 0).any() for t in strahltreffer(pol, [0.0, 0.0, 1.0], p, d)])
        assert bedeckt > 0.95, (seite, bedeckt)  # vor dem unteren Pol liegt das Band


def test_lig_patellae_liegt_im_verschobenen_rectus_femoris(teile, blend, muskeln):
    """Der M. rectus femoris ist über die Patella gelegt; das Lig. patellae kommt aus diesem verschobenen Netz."""
    from pipeline.build_muskeln import baue_muskeln
    from pipeline.geometrie import strahltreffer

    rf = [m for m in muskeln if m.id == "rectus-femoris-r"]
    (_, rp, rd, _, _), = baue_muskeln(blend, rf)[0]
    p, _ = teile["lig-patellae-r"]
    probe = p[:: max(1, len(p) // 200)]
    treffer = strahltreffer(probe, [0.0, 0.0, 1.0], rp, rd)
    innen = np.mean([(t > 0).sum() % 2 == 1 for t in treffer])  # Gerade: nur die Treffer davor zählen
    assert innen > 0.95


def test_lage(teile):
    def mitte(kennung):
        return teile[kennung][0].mean(0)

    assert mitte("lig-collaterale-fibulare-r")[0] < mitte("lig-collaterale-tibiale-r")[0]
    assert mitte("meniscus-medialis-r")[0] > mitte("meniscus-lateralis-r")[0]
    assert mitte("lig-talofibulare-anterius-r")[2] > mitte("lig-talofibulare-posterius-r")[2]
    assert teile["recessus-suprapatellaris-r"][0][:, 1].min() > teile["lig-patellae-r"][0][:, 1].max()
    rechts = [k for k in teile if k.endswith("-r")]
    tief = sorted(rechts, key=lambda k: teile[k][0][:, 1].min())
    # Das quere Band verspannt die Plantaraponeurose vorne und liegt mit ihr zuunterst (0,2 mm Unterschied).
    assert set(tief[:2]) == {"aponeurosis-plantaris-r", "lig-metatarsale-transversum-superficiale-r"}


def test_ausgeliefertes_modell(baender):
    if not MODELL.exists():
        pytest.skip("app/models/baender.glb fehlt (npm run modell-baender)")
    namen = {k["name"] for k in _gltf_json(MODELL)["nodes"] if "name" in k}
    erwartet = {b.id for b in baender}
    if namen < erwartet:
        pytest.skip(f"app/models/baender.glb kennt {len(erwartet - namen)} Bänder der Toml noch nicht (npm run modell-baender)")
    assert namen == erwartet
    assert MODELL.stat().st_size <= 1.75 * 1024 * 1024
