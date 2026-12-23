"""Knorpelmodell: build/knorpel.glb aus den Knochen erzeugt, app/models/knorpel.glb für die App.

Braucht build/ (pipeline/build_knochen.py, build_baender.py, build_knorpel.py); ohne die Dateien: skip.
Je Knoten liegen die Punkte so: je Seite des Paars (Knochen A, dann B) erst die n äußeren, dann die n inneren
(n = `kappen` im Bericht).
"""

import json
import struct
from pathlib import Path

import numpy as np
import pytest

from pipeline.geometrie import signiertes_volumen

WURZEL = Path(__file__).resolve().parents[1]
BUILD = WURZEL / "build"
MODELL = WURZEL / "app" / "models" / "knorpel.glb"  # ausgeliefert, mit `npm run modell-knorpel`
MM = 0.001


def _netze(pfad):
    import trimesh

    if not pfad.exists():
        pytest.skip(f"{pfad} fehlt: erst die Pipeline laufen lassen")
    szene = trimesh.load(pfad, process=False)
    return {k: (np.asarray(g.vertices, dtype=np.float64), np.asarray(g.faces, dtype=np.int64))
            for k, g in szene.geometry.items()}


@pytest.fixture(scope="module")
def knorpel():
    return _netze(BUILD / "knorpel.glb")


@pytest.fixture(scope="module")
def knochen():
    return _netze(BUILD / "knochen.glb")


@pytest.fixture(scope="module")
def baender():
    return _netze(BUILD / "baender.glb")


@pytest.fixture(scope="module")
def bericht():
    pfad = BUILD / "knorpel_bericht.json"
    if not pfad.exists():
        pytest.skip(f"{pfad} fehlt")
    return json.loads(pfad.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def anker():
    pfad = BUILD / "anker.json"
    if not pfad.exists():
        pytest.skip(f"{pfad} fehlt")
    return {k: np.asarray(v["anker"], dtype=np.float64) for k, v in json.loads(pfad.read_text("utf-8")).items()}


@pytest.fixture(scope="module")
def paare(inhalte_roh):
    from pipeline.knorpel import lade_knorpel

    return lade_knorpel(WURZEL / "content" / "knorpel.toml", inhalte_roh.gelenke)


@pytest.fixture(scope="module")
def kappen(knorpel, bericht):
    """Paar-ID → [(Knochen-ID, äußere Punkte, innere Punkte)]."""
    aus = {}
    for kennung, (p, _) in knorpel.items():
        eintrag, start, liste = bericht["paare"][kennung], 0, []
        for k, n in zip(eintrag["knochen"], eintrag["kappen"]):
            liste.append((k, p[start : start + n], p[start + n : start + 2 * n]))
            start += 2 * n
        assert start == len(p), kennung
        aus[kennung] = liste
    return aus


def test_knoten(knorpel):
    strukturen = json.loads((WURZEL / "app" / "data" / "strukturen.json").read_text(encoding="utf-8"))
    ids = {s["id"] for s in strukturen["strukturen"] if s["typ"] == "knorpel"}
    assert len(ids) == 114
    assert set(knorpel) == ids


def test_kein_knorpel_im_nachbarn(paare, kappen, knochen, baender):
    from pipeline.knorpelform import innen

    for p in paare:
        for k, aussen, _ in kappen[p.id]:
            anderer = p.knochen[1] if k == p.knochen[0] else p.knochen[0]
            for name, netz in [(anderer, knochen[anderer]), *((n, baender[n]) for n in p.nachbarn)]:
                drin = innen(aussen, netz)
                assert not drin.any(), f"{p.id}: {drin.sum()} Außenpunkte auf {k} liegen in {name}"


def test_innen_im_eigenen_knochen(kappen, knochen):
    from pipeline.knorpelform import innen

    for kennung, liste in kappen.items():
        for k, _, unten in liste:
            drin = innen(unten, knochen[k])
            # Kleine Kappen (Finger, Handwurzel) haben wenige Punkte: dort darf genau einer am Rand danebenliegen.
            erlaubt = 1 if len(drin) < 60 else 0.005 * len(drin)
            assert (~drin).sum() <= erlaubt, f"{kennung}: nur {drin.mean():.1%} der Innenpunkte liegen in {k}"


def test_dicke_hoechstens_45_prozent(paare, kappen, knochen, baender):
    from pipeline.knorpelform import spalt

    partner, nachbarn = {}, {}
    for p in paare:
        a, b = p.knochen
        partner.setdefault(a, set()).add(b)
        partner.setdefault(b, set()).add(a)
        for k in p.knochen:
            nachbarn.setdefault(k, set()).update(p.nachbarn)
    for p in paare:
        for k, aussen, unten in kappen[p.id]:
            hub = aussen - unten
            laenge = np.linalg.norm(hub, axis=1)
            richtung = hub / laenge[:, None]
            flaeche = unten + richtung * 0.2 * MM
            dicke = laenge - 0.2 * MM
            netze = [knochen[x] for x in sorted(partner[k])] + [baender[n] for n in sorted(nachbarn[k])]
            s = spalt(flaeche, richtung, netze, 0.02)
            assert np.all(dicke <= p.obergrenze_mm * MM + 0.02 * MM), p.id
            zu_dick = dicke > 0.45 * s + 0.02 * MM
            assert not zu_dick.any(), f"{p.id} auf {k}: {zu_dick.sum()} Punkte dicker als 45 % des Spalts"


def _naechster(a, b):
    from pipeline.knorpelform import _naechster

    return _naechster(np.atleast_2d(a), b)


def _alle_punkte(knorpel, seite):
    return np.concatenate([p for k, (p, _) in knorpel.items() if k.endswith(seite)])


@pytest.mark.parametrize("seite", ["-r", "-l"])
@pytest.mark.parametrize("punkt", ["fovea-capitis", "fossa-acetabuli"])
def test_stellen_ohne_knorpel(knorpel, anker, seite, punkt):
    q = anker[punkt + ("-l" if seite == "-l" else "")]
    assert _naechster(q, _alle_punkte(knorpel, seite)).min() > 4 * MM


@pytest.mark.parametrize("seite", ["-r", "-l"])
def test_grosse_flaechen_bedeckt(knorpel, kappen, knochen, anker, seite):
    zu = "-l" if seite == "-l" else ""
    alle = _alle_punkte(knorpel, seite)
    for punkt in ("caput-femoris", "facies-lunata", "facies-patellaris", "facies-articularis-patellae", "trochlea-tali"):
        assert _naechster(anker[punkt + zu], alle).min() <= 3 * MM, punkt

    def bedeckt(knochen_id, auswahl):
        unten = np.concatenate([u for liste in kappen.values() for k, _, u in liste if k == knochen_id])
        return (_naechster(knochen[knochen_id][0][auswahl], unten) <= 0.5 * MM).mean()

    from pipeline.geometrie import punktnormalen

    p, d = knochen["femur" + seite]
    n = punktnormalen(p, d)
    epi = np.concatenate([anker["epicondylus-medialis" + zu], anker["epicondylus-lateralis" + zu]]).mean(0)
    hinten = (p[:, 1] < epi[1]) & (p[:, 2] < epi[2] - 10 * MM) & (n[:, 2] < -0.5)
    assert hinten.sum() > 50
    assert bedeckt("femur" + seite, hinten) >= 0.6

    p, d = knochen["patella" + seite]
    n = punktnormalen(p, d)
    unten_y = p[:, 1].min() + 0.25 * np.ptp(p[:, 1])
    rueckseite = (n[:, 2] < -0.5) & (p[:, 1] > unten_y)
    assert rueckseite.sum() > 20
    assert bedeckt("patella" + seite, rueckseite) >= 0.7


@pytest.mark.parametrize("seite", ["-r", "-l"])
def test_tibiofibular_nur_oben(knorpel, knochen, seite):
    tibia = knochen["tibia" + seite][0]
    mitte = 0.5 * (tibia[:, 1].min() + tibia[:, 1].max())
    assert knorpel["knorpel-tibia-fibula" + seite][0][:, 1].min() > mitte


@pytest.mark.parametrize("seite", ["-r", "-l"])
def test_hueftknorpel_an_der_kopfkugel(kappen, knochen, anker, seite):
    """Schenkelhals und Pfannenrand berühren sich nur am Anschlag (Impingement): dort liegt kein Knorpel."""
    from pipeline.knorpelform import kugel_anpassen

    zu = "-l" if seite == "-l" else ""
    femur = knochen["femur" + seite][0]
    mitte, radius = kugel_anpassen(femur[_naechster(femur, anker["caput-femoris" + zu]) < 30 * MM])
    for k, _, unten in kappen["knorpel-os-coxae-femur" + seite]:
        abstand = np.linalg.norm(unten - mitte, axis=1) - radius
        assert abstand.max() <= 8 * MM, f"{k}: {abstand.max() / MM:.1f} mm außerhalb der Kopfkugel"


def test_flaechen_nach_aussen(knorpel):
    for kennung, (p, d) in knorpel.items():
        assert signiertes_volumen(p, d) > 0, kennung


def test_links_spiegelbild(knorpel):
    for kennung, (p, _) in knorpel.items():
        if not kennung.endswith("-r"):
            continue
        q = knorpel[kennung[:-2] + "-l"][0] * np.array([-1.0, 1.0, 1.0])
        for f in (np.min, np.max, np.mean):
            assert np.abs(f(p, axis=0) - f(q, axis=0)).max() <= 1 * MM, kennung


def _gltf_json(pfad):
    daten = pfad.read_bytes()
    laenge, art = struct.unpack("<II", daten[12:20])
    assert art == 0x4E4F534A  # „JSON“
    return json.loads(daten[20 : 20 + laenge])


def test_ausgeliefertes_modell(knorpel):
    if not MODELL.exists():
        pytest.skip(f"{MODELL} fehlt: npm run modell-knorpel")
    namen = {k["name"] for k in _gltf_json(MODELL)["nodes"] if "name" in k}
    assert namen == set(knorpel)
    assert MODELL.stat().st_size <= 0.7 * 1024 * 1024


def _ausgeliefert(tmp_path):
    """Das gepackte Modell in Metern: trimesh liest meshopt nicht, gltfpack entpackt es."""
    import subprocess

    import trimesh

    offen = tmp_path / "offen.glb"
    subprocess.run([WURZEL / "node_modules" / ".bin" / "gltfpack", "-i", MODELL, "-o", offen, "-kn", "-km", "-noq"], check=True)
    szene, aus = trimesh.load(offen, process=False), {}
    eltern = szene.graph.transforms.parents
    for name in szene.graph.nodes_geometry:
        lage, geometrie = szene.graph[name]
        while not name.startswith("knorpel-"):
            name = eltern[name]
        g = szene.geometry[geometrie]
        aus[name] = (trimesh.transform_points(g.vertices, lage), np.asarray(g.faces))
    return aus


def test_vereinfacht_ohne_zu_versinken(knorpel, tmp_path):
    """Etwa halb so viele Dreiecke; die Fläche bleibt, wo sie war (sonst verschwände der dünne Knorpel im Knochen)."""
    from pipeline.packe_knorpel import KLEIN

    klein = _ausgeliefert(tmp_path)
    assert set(klein) == set(knorpel)
    assert 0.45 <= sum(len(d) for _, d in klein.values()) / sum(len(d) for _, d in knorpel.values()) <= 0.55
    for kennung, (p, d) in knorpel.items():
        q, e = klein[kennung]
        if len(d) <= KLEIN:
            assert len(e) == len(d), f"{kennung}: kleine Kappen bleiben unverändert"
        assert np.abs(np.r_[q.min(0) - p.min(0), q.max(0) - p.max(0)]).max() <= 0.2 * MM, kennung
        # Schon das Runden der Punkte (gut 0,04 mm) ändert bei den dünnsten, nicht vereinfachten Kappen gut 5 %.
        assert abs(signiertes_volumen(q, e) / signiertes_volumen(p, d) - 1) <= 0.08, kennung
