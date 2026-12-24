import numpy as np
from pathlib import Path
import trimesh
import pytest

from pipeline.build_nerven import ausduennen, nervengeometrie, nervenlinien, roehre
from pipeline.geometrie import signiertes_volumen


def test_roehre_geschlossen_nach_aussen():
    linie = np.array([[0.0, 0, 0], [0, 0.05, 0], [0.02, 0.1, 0.01]])
    p, d = roehre(linie, np.array([0.002, 0.003, 0.001]), ringe=8)
    assert len(p) == 3 * 8 + 2 and len(d) == 2 * 2 * 8 + 2 * 8
    assert signiertes_volumen(p, d) > 0
    kanten = np.sort(np.concatenate([d[:, [0, 1]], d[:, [1, 2]], d[:, [2, 0]]]), axis=1)
    _, zahl = np.unique(kanten, axis=0, return_counts=True)
    assert np.all(zahl == 2)


def test_roehre_radius():
    linie = np.array([[0.0, 0, 0], [0, 0, 0.1]])
    p, _ = roehre(linie, np.array([0.004, 0.004]))
    abstand = np.linalg.norm(p[:-2, :2], axis=1)
    assert np.allclose(abstand, 0.004)


def test_ausduennen_behaelt_verlauf_und_dicke():
    """Weggelassene Punkte liegen höchstens 0,05 mm neben der neuen Linie, auch in der Dicke."""
    s = np.linspace(0, 3, 400)
    linie = np.c_[0.03 * np.cos(s), 0.02 * s, 0.03 * np.sin(s)]
    radien = 0.001 + 0.002 * np.sin(s) ** 2
    bleibt = ausduennen(linie, radien)
    assert bleibt[0] and bleibt[-1] and bleibt.sum() < 60
    voll, k = np.c_[linie, radien], np.flatnonzero(bleibt)
    for a, b in zip(k, k[1:]):
        richtung = voll[b, :3] - voll[a, :3]
        t = np.clip((voll[a:b + 1, :3] - voll[a, :3]) @ richtung / (richtung @ richtung), 0, 1)
        assert np.linalg.norm(voll[a:b + 1] - voll[a] - t[:, None] * (voll[b] - voll[a]), axis=1).max() <= 5.1e-5
    gerade = np.c_[np.zeros(50), np.linspace(0, 1, 50), np.zeros(50)]
    assert ausduennen(gerade, np.full(50, 0.001)).sum() == 2


def test_vagus(blend):
    """Der Stamm liegt an der Speiseröhre und nicht im Wirbelkörper; die Äste am Magen gehören in der Quelle zum rechten."""
    speiseroehre, dicke = nervengeometrie(blend, "Oesophagus")[0]
    for seite, vorzeichen in (("r", -1), ("l", 1)):
        name = f"Vagus nerve (X).{seite}"
        alt, neu = nervengeometrie(blend, name)[2][0], nervenlinien(blend, name)[2][0]
        assert np.allclose(neu[0], alt[0])
        am_hals = neu[(neu[:, 1] > 1.36) & (neu[:, 1] < 1.5)]
        assert (am_hals[:, 0] * vorzeichen > 0).all()
        brust = neu[(neu[:, 1] < 1.348) & (neu[:, 1] > 1.265)]
        achse = np.array([[np.interp(-h, -speiseroehre[:, 1], speiseroehre[:, i]) for i in (0, 2)] for h in brust[:, 1]])
        wand = np.linalg.norm(brust[:, [0, 2]] - achse, axis=1) - np.interp(-brust[:, 1], -speiseroehre[:, 1], dicke)
        assert len(brust) >= 2 and wand.min() > 0 and wand.max() < 0.005, (seite, wand)
        if BAU.with_name("knochen.glb").exists():
            from pipeline.build_nerven import im_knochen, lade_knochennetze

            wirbel = {k: v for k, v in lade_knochennetze(BAU.with_name("knochen.glb")).items() if k.startswith("vertebra-th")}
            assert im_knochen(neu, wirbel) == []


def test_ischiadicus_dicke(blend):
    teile = nervengeometrie(blend, "Sciatic nerve.r")
    radien = np.concatenate([r for _, r in teile])
    assert radien.max() == pytest.approx(0.006, abs=1e-4)
    assert all(np.all(np.isfinite(l)) for l, _ in teile)


GLB = Path(__file__).resolve().parents[1] / "app" / "models" / "nerven.glb"
BAU = Path(__file__).resolve().parents[1] / "build" / "nerven.glb"
BERICHT = Path(__file__).resolve().parents[1] / "build" / "nerven_bericht.json"


def _knoten():
    if not BAU.exists():
        pytest.skip("build/nerven.glb fehlt (pipeline/build_nerven.py)")
    szene = trimesh.load(BAU, force="scene")
    netze = {}
    for knoten in szene.graph.nodes_geometry:
        t, g = szene.graph[knoten]
        n = szene.geometry[g].copy()
        n.apply_transform(t)
        netze[knoten] = np.asarray(n.vertices)
    return netze


def _erwartet():
    from pipeline.nerven import lade_nerven

    return {n.id for n in lade_nerven(Path(__file__).resolve().parents[1] / "content" / "nerven.toml") if n.zanatomy}


def _zns_ids():
    from pipeline.organe import lade_organe

    return {o.id for o in lade_organe(Path(__file__).resolve().parents[1] / "content" / "organe.toml") if o.ebene == "nerven" and (o.zanatomy or o.bau)}


def test_ausgeliefertes_modell():
    from tests.test_baendermodell import _gltf_json

    assert GLB.stat().st_size <= 1.25 * 1024 * 1024  # Bein, Arm und Rumpf (Stufe 6d) und das Nervensystem (Gehirn auf 15 %, Rückenmark, Wurzeln)
    namen = {n["name"] for n in _gltf_json(GLB)["nodes"] if "name" in n and not n["name"].endswith("__konstruiert")}
    assert len(_erwartet()) == 102
    if namen < _erwartet():
        pytest.skip("app/models/nerven.glb ist noch nicht mit den Nerven von Arm und Rumpf gebaut (Stufe 6d)")
    assert namen - _erwartet() == _zns_ids()  # dazu die Knoten des Nervensystems (content/organe.toml, ebene „nerven“)
    assert _erwartet() <= namen


def test_links_ist_spiegelbild():
    k = _knoten()
    for kennung in _erwartet():
        if not kennung.endswith("-r") or kennung == "n-vagus-r":  # Vagus: siehe test_vagus
            continue
        r, l = k[kennung], k[kennung[:-2] + "-l"]
        g = r * [-1, 1, 1]
        for f in (np.min, np.max, np.mean):
            assert np.allclose(f(l, axis=0), f(g, axis=0), atol=0.002), kennung


def test_lage():
    k = _knoten()
    tib, fib = k["n-tibialis-r"], k["n-fibularis-communis-r"]
    assert fib[:, 0].min() < tib[:, 0].mean()  # rechts liegt lateral bei −x
    assert k["n-femoralis-r"][:, 2].mean() > k["n-ischiadicus-r"][:, 2].mean()  # vorne = +z
    assert k["n-plantaris-medialis-r"][:, 1].min() < 0.05


def test_im_knochen_liste():
    import json

    if not BERICHT.exists():
        pytest.skip("build/nerven_bericht.json fehlt")
    bericht = json.loads(BERICHT.read_text(encoding="utf-8"))
    assert isinstance(bericht["im_knochen"], list)
    assert all(f["tiefe_mm"] >= 1 for f in bericht["im_knochen"])


def test_lagekorrektur_ist_seitengleich_ohne_knick_und_laesst_den_rest_wie_in_der_quelle(blend):
    from pipeline.nervenlage import TEILE, korrigiere_nerv

    lage = lambda name: korrigiere_nerv(name, nervengeometrie(blend, name))  # noqa: E731  (ohne plexuslage.py)
    for basis, teile in TEILE.items():
        alt = nervengeometrie(blend, f"{basis}.r")
        neu, links = lage(f"{basis}.r"), lage(f"{basis}.l")
        assert len(neu) == len(alt)
        assert all(np.array_equal(a[0], n[0]) for i, (a, n) in enumerate(zip(alt, neu)) if i not in teile)
        for nummer, tabelle in teile.items():
            linie, quelle = neu[nummer][0], alt[nummer][0]
            oben, unten = tabelle[0][0] / 1000, tabelle[-1][0] / 1000
            if quelle[-1, 1] < unten:  # sonst mündet der Teil in einen anderen, siehe unten
                rest = quelle[quelle[:, 1] < unten]
                assert np.allclose(linie[-len(rest):], rest), f"{basis}: unterhalb der Tabelle wie in der Quelle"
            rest = quelle[quelle[:, 1] > oben]
            assert np.allclose(linie[:len(rest)], rest), f"{basis}: oberhalb der Tabelle wie in der Quelle"
            assert np.allclose(linie * [-1, 1, 1], links[nummer][0], atol=5e-4)
            t = np.diff(linie, axis=0)
            t /= np.linalg.norm(t, axis=1, keepdims=True)
            gebiet = (linie[1:-1, 1] < oben) & (linie[1:-1, 1] > unten)
            assert (t[1:] * t[:-1]).sum(axis=1)[gebiet].min() > np.cos(np.radians(16)), f"{basis}: Knick"


# Ast, sein Kurventeil und welches Ende daran hängt (0 oben, -1 unten), Stamm und dessen Kurventeil
ANSCHLUESSE = [
    ("Anterior cutaneous branches of femoral nerve", 0, 0, "Femoral nerve", 0),
    ("Saphenous nerve", 0, 0, "Femoral nerve", 0),
    ("Medial crural cutaneous branches of saphenous nerve", 0, 0, "Femoral nerve", 0),
    # Plexus brachialis: Teil 1 der Divisiones anteriores ist der Fasciculus lateralis (Truncus medius) bzw. medialis (inferior)
    ("Anterior division of middle trunk of brachial plexus", 1, 0, "Anterior division of superior trunk of brachial plexus", 0),
    ("Anterior division of middle trunk of brachial plexus", 1, 0, "Anterior division of middle trunk of brachial plexus", 0),
    ("Anterior division of inferior trunk of brachial plexus", 1, 0, "Anterior division of inferior trunk of brachial plexus", 0),
    ("Posterior division of superior trunk of brachial plexus", 0, -1, "Posterior cord of brachial plexus", 0),
    ("Posterior division of middle trunk of brachial plexus", 0, -1, "Posterior cord of brachial plexus", 0),
    ("Posterior division of inferior trunk of brachial plexus", 0, -1, "Posterior cord of brachial plexus", 0),
    ("Posterior division of inferior trunk of brachial plexus", 0, 0, "Inferior trunk of brachial plexus", 0),
    ("Ulnar nerve", 1, 0, "Anterior division of inferior trunk of brachial plexus", 1),
    ("Median nerve", 1, 0, "Anterior division of middle trunk of brachial plexus", 1),
    ("Median nerve", 2, 0, "Anterior division of inferior trunk of brachial plexus", 1),
    ("Median nerve", 2, -1, "Median nerve", 1),
    ("Musculocutaneous nerve", 0, 0, "Anterior division of middle trunk of brachial plexus", 1),
    ("Axillary nerve", 0, 0, "Posterior cord of brachial plexus", 0),
    ("Radial nerve", 0, 0, "Posterior cord of brachial plexus", 0),
    ("Lateral pectoral nerve", 0, 0, "Anterior division of middle trunk of brachial plexus", 1),
    ("Muscular branches of axillary nerve", 0, 0, "Axillary nerve", 0),
    ("Tibial nerve", 0, 0, "Sciatic nerve", 0),
    ("Common fibular nerve", 0, 0, "Sciatic nerve", 0),
    ("Sciatic nerve", 1, -1, "Sciatic nerve", 0),
    ("Sciatic nerve", 2, -1, "Sciatic nerve", 0),
]


@pytest.mark.parametrize("ast, teil, ende, stamm, stammteil", ANSCHLUESSE)
@pytest.mark.parametrize("seite", ["r", "l"])
def test_aeste_haengen_nach_der_lagekorrektur_am_stamm(blend, ast, teil, ende, stamm, stammteil, seite):
    from pipeline.build_nerven import nervenlinien

    anfang = nervenlinien(blend, f"{ast}.{seite}")[teil][0][ende]
    abstand = np.linalg.norm(nervenlinien(blend, f"{stamm}.{seite}")[stammteil][0] - anfang, axis=1).min()
    assert abstand < 0.0005, f"{ast}: {abstand * 1000:.1f} mm neben {stamm}"


def test_lagekorrektur_meldet_anderen_verlauf():
    from pipeline.nervenlage import korrigiere_nerv

    linie = np.c_[np.zeros(5), np.linspace(0.8, 0.7, 5), np.zeros(5)], np.full(5, 0.001)
    assert korrigiere_nerv("Radial nerve.r", [linie])[0] is linie
    with pytest.raises(ValueError, match="Femoral nerve.r: Kurventeil 0 liegt anders"):
        korrigiere_nerv("Femoral nerve.r", [linie])
    with pytest.raises(ValueError, match="Ulnar nerve.l: Kurventeil 1 liegt anders"):
        korrigiere_nerv("Ulnar nerve.l", [linie])
    oben = np.c_[np.zeros(9), np.linspace(1.0, 0.7, 9), np.zeros(9)], np.full(9, 0.001)
    frei = np.c_[np.full(5, 0.05), np.linspace(0.93, 0.88, 5), np.zeros(5)], np.full(5, 0.001)
    with pytest.raises(ValueError, match="Kurventeil 2 liegt anders"):  # mündet nicht in den Stamm
        korrigiere_nerv("Sciatic nerve.r", [oben, linie, frei])


# Objekt, Kurventeil und Höhe (mm), unter der die Kurve der Quelle (mit nervenlage.py) unverändert weiterläuft
PLEXUS_REST = [
    ("Median nerve", 1, 1211), ("Musculocutaneous nerve", 0, 1238), ("Axillary nerve", 0, 1361.5), ("Ulnar nerve", 1, 1363.5),
]


def test_plexus_ist_seitengleich_ohne_knick_und_laeuft_auf_der_kurve_der_quelle_weiter(blend):
    from pipeline.build_nerven import nervenlinien
    from pipeline.nervenlage import korrigiere_nerv

    for objekt, nummer, unten in PLEXUS_REST:
        name = f"{objekt}.r"
        quelle = korrigiere_nerv(name, nervengeometrie(blend, name))[nummer][0]
        neu = nervenlinien(blend, name)[nummer][0]
        rest = quelle[np.flatnonzero(quelle[:, 1] * 1000 < unten)[0] + 1:]
        assert np.allclose(neu[-len(rest):], rest), f"{objekt}: unter {unten} wie in der Quelle"
    for objekt, nummern in {
        "Median nerve": (1, 2), "Musculocutaneous nerve": (0,), "Axillary nerve": (0,), "Ulnar nerve": (1,),
        "Anterior division of middle trunk of brachial plexus": (1,),
        "Anterior division of inferior trunk of brachial plexus": (1,),
        "Posterior division of inferior trunk of brachial plexus": (0,),
    }.items():
        rechts, links = nervenlinien(blend, f"{objekt}.r"), nervenlinien(blend, f"{objekt}.l")
        for nummer in nummern:
            linie, radien = rechts[nummer]
            assert len(linie) == len(radien)
            assert np.allclose(linie * [-1, 1, 1], links[nummer][0], atol=5e-4), objekt
            weg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(linie, axis=0), axis=1))]
            gleich = np.c_[tuple(np.interp(np.arange(0, weg[-1], 0.004), weg, linie[:, i]) for i in range(3))]  # alle 4 mm
            t = np.diff(gleich[gleich[:, 1] > 1.2], axis=0)
            t /= np.linalg.norm(t, axis=1, keepdims=True)
            assert (t[1:] * t[:-1]).sum(axis=1).min() > np.cos(np.radians(25)), f"{objekt} {nummer}: Knick"


def test_plexus_meldet_anderen_verlauf():
    from pipeline.plexuslage import fuehre_plexus

    kurz = np.c_[np.zeros(5), np.linspace(1.4, 1.39, 5), np.zeros(5)], np.full(5, 0.001)
    assert fuehre_plexus("Radial nerve.r", lambda n: [kurz])[0] is kurz
    with pytest.raises(ValueError, match="plexuslage.py"):
        fuehre_plexus("Ulnar nerve.r", lambda n: [kurz, kurz])
