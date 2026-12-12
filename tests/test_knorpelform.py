"""Form des Gelenkknorpels an synthetischen Netzen (Spec 2026-12-11-gelenkknorpel, Ansatz 3)."""

from collections import Counter

import numpy as np
import pytest
import trimesh

from pipeline.geometrie import kanten, punktnormalen, signiertes_volumen

MM = 0.001


def kugel(r, mitte=(0.0, 0.0, 0.0), stufen=3):
    k = trimesh.creation.icosphere(subdivisions=stufen, radius=r)
    return np.asarray(k.vertices, dtype=np.float64) + np.asarray(mitte), np.asarray(k.faces, dtype=np.int64)


def kleinster_abstand(a, b):
    return float(np.sqrt(((a[:, None, :] - b[None, :, :]) ** 2).sum(-1)).min())


def test_spalt_und_kontaktzone():
    from pipeline.knorpelform import kontaktzone, spalt

    pa, da = kugel(10 * MM)
    pb, db = kugel(10 * MM, (23 * MM, 0, 0))
    na = punktnormalen(pa, da)
    s = spalt(pa, na, [(pb, db)], 10 * MM)
    vorne = int(np.argmax(pa[:, 0]))
    assert s[vorne] == pytest.approx(3 * MM, abs=0.1 * MM)
    assert np.all(np.isinf(s[pa[:, 0] < 0]))

    zone = kontaktzone(pa, na, (pb, db), 4 * MM)
    assert zone.any()
    assert np.all(pa[zone, 0] > 0)


def test_spalt_null_im_nachbarn():
    from pipeline.knorpelform import spalt

    pa, da = kugel(10 * MM)
    pb, db = kugel(10 * MM, (19 * MM, 0, 0))  # 1 mm überlappend
    s = spalt(pa, punktnormalen(pa, da), [(pb, db)], 5 * MM)
    assert s[int(np.argmax(pa[:, 0]))] == 0.0


def test_nachruecken():
    from pipeline.knorpelform import nachruecken

    pa, _ = kugel(10 * MM)
    pb, _ = kugel(10 * MM, (30 * MM, 0, 0))
    assert kleinster_abstand(pa, pb) == pytest.approx(10 * MM, abs=0.01 * MM)
    v = nachruecken(pb, pa, np.array([-1.0, 0, 0]), 2 * MM)
    assert v.shape == (3,)
    assert kleinster_abstand(pa, pb + v) == pytest.approx(2 * MM, abs=0.02 * MM)


def test_drehung():
    from pipeline.knorpelform import anwenden, drehung

    m = drehung(np.array([1.0, 0, 0]), np.array([0, 0, 1.0]), 90)
    assert m.shape == (4, 4)
    assert anwenden(m, np.array([[2.0, 0, 0]]))[0] == pytest.approx([1, 1, 0], abs=1e-12)


def test_kugel_anpassen():
    from pipeline.knorpelform import kugel_anpassen

    rng = np.random.default_rng(7)
    p, _ = kugel(0.024, (1, 2, 3))
    p = p + rng.normal(0, 0.05 * MM, p.shape)
    mitte, radius = kugel_anpassen(p)
    assert mitte == pytest.approx([1, 2, 3], abs=0.1 * MM)
    assert radius == pytest.approx(0.024, abs=0.1 * MM)


def test_durchspielen_vergroessert():
    from pipeline.knorpelform import drehung, durchspielen, kontaktzone

    a = kugel(24 * MM)
    platte = trimesh.creation.box(extents=[2 * MM, 12 * MM, 12 * MM])
    platte.apply_translation([27 * MM, 0, 0])
    b = (np.asarray(platte.vertices, dtype=np.float64), np.asarray(platte.faces, dtype=np.int64))
    ruhe = kontaktzone(a[0], punktnormalen(*a), b, 4 * MM)
    bewegungen = [drehung(np.zeros(3), np.array([0, 0, 1.0]), w) for w in range(-60, 61, 10)]
    zone_a, zone_b = durchspielen(a, b, bewegungen, 4 * MM, 2 * MM, None)
    assert ruhe.any()
    assert zone_a.sum() >= 2 * ruhe.sum()
    assert np.all(zone_a[ruhe])
    assert zone_b.shape == (len(b[0]),)


def test_zuordnen():
    from pipeline.knorpelform import zuordnen

    eins = (np.array([True, True, True, False]), np.array([1.0, 2.0, 3.0, np.inf]))
    zwei = (np.array([False, True, True, True]), np.array([np.inf, 1.0, 5.0, 1.0]))
    a, b = zuordnen([eins, zwei])
    assert a.tolist() == [True, False, True, False]
    assert b.tolist() == [False, True, False, True]
    # nur in Bewegung berührt (Spalt in Ruhe inf): bleibt in seiner Zone
    a, b = zuordnen([(np.array([False]), np.array([np.inf])), (np.array([True]), np.array([np.inf]))])
    assert (a.tolist(), b.tolist()) == ([False], [True])


@pytest.fixture(scope="module")
def kappe():
    from pipeline.knorpelform import glatte_flaeche

    r = 24 * MM
    p, d = kugel(r)
    return r, glatte_flaeche(p, d, p[:, 2] > 0.3 * r)


def _randkanten(d):
    zaehler = Counter(tuple(sorted(e)) for t in d for e in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])))
    return [e for e, n in zaehler.items() if n == 1]


def test_glatte_flaeche(kappe):
    r, (p, d, randabstand) = kappe
    rand = _randkanten(d)
    grad = Counter(i for e in rand for i in e)
    assert rand and set(grad.values()) == {2}
    # eine geschlossene Schleife: von einem Randpunkt aus alle Randpunkte erreichbar
    nachbarn = {i: [] for i in grad}
    for x, y in rand:
        nachbarn[x].append(y)
        nachbarn[y].append(x)
    gesehen, offen = set(), [rand[0][0]]
    while offen:
        i = offen.pop()
        if i not in gesehen:
            gesehen.add(i)
            offen += nachbarn[i]
    assert gesehen == set(grad)
    randpunkte = np.array(sorted(grad))
    assert np.all(np.abs(p[randpunkte, 2] - 0.3 * r) < 0.05 * r)
    assert np.all(randabstand[randpunkte] == 0)
    assert randabstand.max() > 10 * MM
    e = kanten(d)
    assert np.linalg.norm(p[e[:, 0]] - p[e[:, 1]], axis=1).max() <= 1.5 * 1.2 * MM


def test_schale(kappe):
    from pipeline.knorpelform import schale

    _, (p, d, randabstand) = kappe
    n = len(p)
    sp, sd = schale(p, d, np.full(n, 1 * MM))
    assert len(sp) == 2 * n
    zaehler = Counter(tuple(sorted(e)) for t in sd for e in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])))
    assert set(zaehler.values()) == {2}
    assert signiertes_volumen(sp, sd) > 0
    aussen, innen = sp[:n] - p, p - sp[n:]
    mitte = int(np.argmax(randabstand))
    assert np.linalg.norm(aussen[mitte]) == pytest.approx(1 * MM, abs=0.05 * MM)
    rand = randabstand == 0
    assert np.all(np.linalg.norm(aussen[rand], axis=1) < 0.05 * MM)
    assert np.linalg.norm(innen, axis=1) == pytest.approx(np.full(n, 0.2 * MM), abs=0.05 * MM)


def test_dicke():
    from pipeline.knorpelform import dicke

    werte = dicke(np.array([1 * MM, 10 * MM, np.inf]), 2 * MM)
    assert werte == pytest.approx([0.45 * MM, 2 * MM, 2 * MM])


def test_innen():
    from pipeline.knorpelform import innen

    p, d = kugel(10 * MM, (0.1, 0.5, 0.0))
    rng = np.random.default_rng(3)
    q = (0.1, 0.5, 0.0) + rng.uniform(-15 * MM, 15 * MM, (4000, 3))
    r = np.linalg.norm(q - (0.1, 0.5, 0.0), axis=1)
    deutlich = np.abs(r - 9.9 * MM) > 0.3 * MM  # Kugelnetz liegt zwischen 9,85 und 10 mm
    erwartet = r < 9.9 * MM
    assert np.array_equal(innen(q, (p, d))[deutlich], erwartet[deutlich])
    assert innen(np.zeros((0, 3)), (p, d)).shape == (0,)


def test_kleine_flaeche_bleibt():
    """Eine Zone aus wenigen Punkten (Zehengelenk) darf das Glätten nicht wegwischen."""
    from pipeline.knorpelform import glatte_flaeche

    p, d = kugel(10 * MM, stufen=2)
    oben = np.argsort(-p[:, 2])[:3]
    maske = np.zeros(len(p), dtype=bool)
    maske[oben] = True
    fp, fd, _ = glatte_flaeche(p, d, maske, kante=1.6 * MM)
    assert len(fd) > 0
    assert fp[:, 2].min() > 0.5 * 10 * MM  # bleibt oben bei den drei Punkten


def test_formflaeche():
    """Patella-Rückfläche: Punkte, deren Normale in `richtung` zeigt, oberhalb des unteren Anteils (Spitze)."""
    from pipeline.knorpelform import formflaeche

    p, d = kugel(10 * MM, (0.0, 0.4, 0.0))
    n = punktnormalen(p, d)
    m = formflaeche(p, n, [0.0, 0.0, -1.0], 0.25)
    assert m.any()
    assert np.all(n[m] @ [0.0, 0.0, -1.0] > 0.5)
    assert np.all(p[m, 1] > 0.4 - 10 * MM + 0.25 * 20 * MM - 1e-9)
    # vollständig: jeder Punkt, der beide Bedingungen erfüllt, ist dabei
    erwartet = (n @ [0.0, 0.0, -1.0] > 0.5) & (p[:, 1] > p[:, 1].min() + 0.25 * np.ptp(p[:, 1]))
    assert np.array_equal(m, erwartet)


def test_ausserhalb():
    """Z-Anatomy-Knochen überlappen an vielen Gelenken: Punkte einer Knorpelfläche, die im Nachbarn stecken, fallen
    mit ihren Dreiecken weg; der Rest der Fläche bleibt, wie er ist."""
    from pipeline.knorpelform import ausserhalb, innen

    pa, da = kugel(10 * MM)
    pb, db = kugel(10 * MM, (19 * MM, 0, 0))  # 1 mm überlappend
    kappe = pa[:, 0] > 5 * MM
    alt = np.full(len(pa), -1)
    alt[kappe] = np.arange(kappe.sum())
    cp, cd = pa[kappe], alt[da[kappe[da].all(1)]]
    rp, rd = ausserhalb(cp, cd, [(pb, db)])
    drin = innen(cp, (pb, db))
    assert drin.any() and not drin.all()
    assert not innen(rp, (pb, db)).any()
    assert len(rp) <= (~drin).sum()
    assert rd.max() < len(rp) and len(rd) > 0
    # Punkte außerhalb bleiben unverändert erhalten (Teilmenge der alten Punkte)
    assert all(np.isclose(cp, q).all(1).any() for q in rp)
    ohne = ausserhalb(cp, cd, [(kugel(10 * MM, (60 * MM, 0, 0)))])
    assert len(ohne[0]) == len(cp) and len(ohne[1]) == len(cd)
