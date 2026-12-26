import json
import re
import struct
from pathlib import Path

import numpy as np
import pytest
import trimesh

from pipeline.build_knochen import baue_anker, schreibe_glb, spiegle_anker
from pipeline.geometrie import (
    bereinigen,
    einruecken,
    extrem_punkt,
    glaetten,
    fenster_schliessen,
    loecher_schliessen,
    mittlere_kante,
    naechster_oberflaechenpunkt,
    punktnormalen,
    signiertes_volumen,
    strahltreffer,
    stufen_fuer,
    ueber_legen,
    unterhalb,
)
from pipeline.inhalte import Punkt, lade_inhalte
from pipeline.zanatomy import faecher, weltgeometrie
from pipeline.zwillinge import mit_zwillingen

WURZEL = Path(__file__).resolve().parents[1]
MODELL = WURZEL / "app" / "models" / "knochen.glb"  # ausgeliefert, mit `npm run modell` aus build/knochen.glb

# Tetraeder mit nach außen zeigenden Flächen (Volumen +1/6)
TETRA_P = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], dtype=np.float64)
TETRA_D = np.array([[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]], dtype=np.int32)
WUERFEL = np.array([[x, y, z] for x in (0.0, 1.0) for y in (0.0, 1.0) for z in (0.0, 1.0)])  # 8 Ecken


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


def test_bereinigen_nimmt_werte_je_punkt_mit():
    # z. B. den Sehnenanteil: Er bleibt bei seinem Punkt, lose Punkte fallen mit ihm weg
    werte = np.array([7.0, 0.0, 0.25, 0.5, 1.0])
    pb, db, wb = bereinigen(np.vstack([[[9, 9, 9]], TETRA_P]), TETRA_D + 1, werte)
    assert np.array_equal(pb, TETRA_P) and np.array_equal(db, TETRA_D) and np.array_equal(wb, werte[1:])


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
    for k in mit_zwillingen(inhalte_roh).knochen:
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


def _faecher_mit_splitter():
    """Fächer aus sechs Dreiecken um den Ursprung (nach +z) und ein Splitter am Ursprung: fast 180° Winkel dort,
    kaum Fläche, steht senkrecht (nach −y), wie ein flachgedrücktes Stufendreieck nach dem Verschieben."""
    ring = [(np.cos(w), np.sin(w), 0.0) for w in np.arange(6) * np.pi / 3]
    p = np.array([(0.0, 0.0, 0.0), *ring, (0.5, 0.0, 0.01), (-0.5, 0.0, 0.01)])
    d = np.array([(0, 1 + i, 1 + (i + 1) % 6) for i in range(6)] + [(0, 7, 8)])
    return p, d


def test_punktnormalen_nach_flaeche():
    # Nach Winkel gewichtet zieht der Splitter die Normale am Ursprung schräg (dunkler Fleck beim Schattieren);
    # nach Fläche gewichtet zählt er kaum. Nur die genannten Punkte werden nach Fläche gewichtet.
    p, d = _faecher_mit_splitter()
    winkel = punktnormalen(p, d)
    flaeche = punktnormalen(p, d, nach_flaeche=np.arange(len(p)) == 0)
    assert winkel[0, 2] < 0.95
    assert np.allclose(flaeche[0], [0.0, 0.0, 1.0], atol=0.01)
    assert np.array_equal(flaeche[1:], winkel[1:])


def test_glb_normalen_nach_flaeche(tmp_path):
    # Ein fünfter Eintrag je Teil: Punkte, deren Normale nach Fläche statt nach Winkel gewichtet wird
    p, d = _faecher_mit_splitter()
    maske = np.arange(len(p)) == 0
    schreibe_glb([("a", p, d, np.zeros(len(p)), maske)], tmp_path / "t.glb")
    normalen = trimesh.load(tmp_path / "t.glb", process=False).geometry["a"].vertex_normals
    assert np.allclose(normalen, punktnormalen(p, d, nach_flaeche=maske), atol=1e-6)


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


def test_glb_sehnenanteil_als_punktfarbe(tmp_path):
    # Ein vierter Eintrag je Teil (Sehnenanteil 0 bis 1 je Punkt) wird COLOR_0: grau, Rot = Anteil
    anteil = np.array([0.0, 0.25, 0.5, 1.0])
    schreibe_glb([("a", TETRA_P, TETRA_D, anteil), ("b", TETRA_P + 2, TETRA_D)], tmp_path / "t.glb")
    gltf = _gltf_json(tmp_path / "t.glb")
    farbig = {m["name"]: "COLOR_0" in m["primitives"][0]["attributes"] for m in gltf["meshes"]}
    assert farbig == {"a": True, "b": False}
    farben = trimesh.load(tmp_path / "t.glb").geometry["a"].visual.vertex_colors
    assert np.array_equal(farben[:, 0], np.round(anteil * 255)) and (farben[:, 0] == farben[:, 1]).all()


def _wuerfel_netz():
    """Würfel −0,5…0,5 in jeder Achse, Flächen nach außen."""
    w = trimesh.creation.box(extents=[1.0, 1.0, 1.0])
    return np.asarray(w.vertices, dtype=np.float64), np.asarray(w.faces, dtype=np.int32)


def _stange():
    """Geschlossene, fein unterteilte Stange x −0,3…0,3, y −3…3, z −0,2…0,2: läuft mitten durch den Würfel."""
    s = trimesh.creation.box(extents=[0.6, 6.0, 0.4])
    for _ in range(5):
        s = s.subdivide()
    return np.asarray(s.vertices, dtype=np.float64), np.asarray(s.faces, dtype=np.int32)


def test_strahltreffer():
    wp, wd = _wuerfel_netz()
    # Gerade in z durch den Würfel: Treffer bei z = −0,5 und +0,5, als Abstand vom Ursprung in Richtung (beide Seiten)
    t = strahltreffer(np.array([[0.1, 0.2, 0.0], [2.0, 0.0, 0.0]]), np.array([0.0, 0.0, 1.0]), wp, wd)
    assert np.allclose(sorted(t[0]), [-0.5, 0.5]) and len(t[1]) == 0


def test_ueber_legen_spannt_die_stange_ueber_den_wuerfel():
    wp, wd = _wuerfel_netz()
    p, d = _stange()
    neu = ueber_legen(p, d, wp, wd, nach=(0.0, 0.0, 1.0), abstand=0.05, dicke=0.1, weite=1.0)
    assert np.array_equal(neu[:, :2], p[:, :2])  # nur in Blickrichtung verschoben
    ueber = (np.abs(p[:, 0]) < 0.5) & (np.abs(p[:, 1]) < 0.5)  # in Blickrichtung über dem Würfel
    assert (neu[ueber, 2] >= 0.55 - 1e-9).all()  # davor, mit Abstand
    assert (neu[ueber, 2] <= 0.65 + 1e-9).all()  # als dünne Platte (Abstand + Dicke)
    fern = np.abs(p[:, 1]) > 2.5
    assert np.array_equal(neu[fern], p[fern])  # weit weg bleibt alles
    # Übergang als Rampe: zwischen Würfel und fernem Teil liegt die Vorderseite der Stange dazwischen
    vorne = p[:, 2] > 0.19
    rampe = vorne & (np.abs(p[:, 1]) > 0.8) & (np.abs(p[:, 1]) < 1.0)
    assert (neu[rampe, 2] > 0.2).all() and (neu[rampe, 2] < 0.65).all()
    # ohne Knick und Kerbe: Die Mittellinie der Vorderseite fällt von der Platte stetig zum fernen Teil ab
    mitte = vorne & (np.abs(p[:, 0]) < 1e-9) & (p[:, 1] >= 0)
    hoehe = neu[mitte][np.argsort(p[mitte, 1]), 2]
    assert (np.diff(hoehe) <= 1e-9).all()
    assert np.diff(hoehe).min() > -0.1  # keine Stufe: je Schritt (0,19) höchstens 0,1 tiefer, über die ganze Weite verteilt
    # Volumen bleibt positiv (keine Fläche umgeklappt)
    assert signiertes_volumen(neu, d) > 0


def test_budget():
    # Plan: höchstens 350 000 Dreiecke und 8 MB für das ausgelieferte Modell
    assert MODELL.stat().st_size <= 8_000_000
    gltf = _gltf_json(MODELL)
    dreiecke = sum(gltf["accessors"][p["indices"]]["count"] // 3 for m in gltf["meshes"] for p in m["primitives"])
    assert dreiecke <= 860_000  # Stufe 6a: Arm, Hand, Wirbelsäule, Brustkorb (800 000); P5: Schädel und Zungenbein (+ rund 30 000)
    bericht = WURZEL / "build" / "knochen_bericht.json"
    if bericht.exists():  # nach einem Bau (build/ ist nicht eingecheckt): Modell und Bericht passen zusammen.
        # gltfpack vereinfacht leicht (-si 0.94), damit beide Beine ins Budget passen.
        summe = json.loads(bericht.read_text(encoding="utf-8"))["summe_dreiecke"]
        summe += sum(b["dreiecke"] for b in json.loads(bericht.read_text(encoding="utf-8"))["rippenknorpel"].values())
        assert 0.9 * summe <= dreiecke <= summe


def test_modell_knoten(inhalte_roh):
    # Die App findet jeden Knochen über den Knotennamen (= ID); gltfpack behält ihn mit -kn. Das quantisierte Netz
    # hängt als unbenannter Kindknoten (mit der Rückrechnung in Meter) darunter.
    knoten = _gltf_json(MODELL)["nodes"]
    benannt = {n["name"]: n for n in knoten if "name" in n}
    erwartet = {k.id: k for k in mit_zwillingen(inhalte_roh).knochen}
    # Stufe 6a: die neuen Knochen von Arm und Rumpf kommen erst mit dem Bau (Task 4) ins Modell; bis dahin darf das
    # Modell sie nicht haben, danach muss es alle haben.
    neu = {i for i, k in erwartet.items()
           if k.region in ("Schultergürtel", "Oberarm", "Unterarm", "Hand", "Brustkorb")
           or re.match(r"vertebra-(c\d|th([1-9]|1[01])$)", i)}
    # Rippenknorpel (content/baender.toml, ebene = „knochen“) stehen im selben Modell, je Seite zehn
    knorpel = {i for i in benannt if i.startswith("cartilago-costalis-")}
    assert knorpel == {f"cartilago-costalis-{i}-{s}" for i in range(1, 11) for s in "rl"}
    benannt = {i: n for i, n in benannt.items() if i not in knorpel}
    assert set(benannt) <= set(erwartet) and set(erwartet) - neu <= set(benannt)
    assert not (set(benannt) & neu) or set(benannt) == set(erwartet)
    assert all(("mesh" in n) + sum("mesh" in knoten[c] for c in n.get("children", [])) == 1 for n in benannt.values())


def test_extrem_punkt_wuerfel():
    assert extrem_punkt(WUERFEL, "oben")[1] == 1.0
    assert extrem_punkt(WUERFEL, "rechts")[0] == 0.0  # rechte Körperseite liegt bei −x
    p = extrem_punkt(WUERFEL, "vorne", box={"y": [0.0, 0.5]})
    assert p[2] == 1.0 and p[1] == 0.0
    assert np.allclose(extrem_punkt(WUERFEL, "oben", nahe=(np.zeros(3), 0.1)), [0, 0, 0])
    with pytest.raises(ValueError):  # nichts in der Nähe
        extrem_punkt(WUERFEL, "oben", nahe=(np.full(3, 5.0), 0.1))


def test_naechster_oberflaechenpunkt():
    p, d = np.array([[0.0, 0, 0], [1, 0, 0], [0, 1, 0]]), np.array([[0, 1, 2]])
    # über der Fläche, jenseits einer Ecke, neben einer Kante, neben der schrägen Kante
    for q, erwartet in [((0.2, 0.2, 1), (0.2, 0.2, 0)), ((2, -1, 0), (1, 0, 0)), ((0.5, -1, 0), (0.5, 0, 0)), ((1, 1, 0), (0.5, 0.5, 0))]:
        punkt, abstand = naechster_oberflaechenpunkt(p, d, np.array(q, dtype=float))
        assert np.allclose(punkt, erwartet) and abstand == pytest.approx(np.linalg.norm(np.subtract(q, erwartet)))
    # mehrere Dreiecke: das nächste gewinnt
    punkt, abstand = naechster_oberflaechenpunkt(TETRA_P, TETRA_D, np.ones(3))
    assert np.allclose(punkt, [1 / 3, 1 / 3, 1 / 3]) and abstand == pytest.approx(2 / 3**0.5)


def test_anker_zu_weit_weg(blend, inhalte_roh):
    # Ein Merkmal mehr als 15 mm neben dem eigenen Knochen braucht eine Regel: Meldung statt Anker.
    zanatomy = {k.id: k.zanatomy for k in inhalte_roh.knochen}
    punkt = Punkt(id="probe", knochen=["tibia-r"], anker=[{"merkmal": "Greater trochanter"}])
    anker, fehler = baue_anker(blend, [punkt], {"tibia-r": weltgeometrie(blend, zanatomy["tibia-r"])})
    assert anker == {} and len(fehler) == 1 and "probe" in fehler[0] and "Regel" in fehler[0]


def test_anker_json(inhalte_roh):
    # Jeder Teil und Punkt (rechts wie links) hat so viele Anker wie Angaben; nach dem Einrasten liegt jeder
    # höchstens 0,5 mm von einem seiner Knochen (geglättet, aus build/knochen.glb). Gespiegelte Anker lagen
    # schon vor dem Einrasten höchstens 0,1 mm daneben.
    pfad = WURZEL / "build" / "anker.json"
    if not pfad.exists():
        pytest.skip("build/anker.json fehlt: erst pipeline/build_knochen.py laufen lassen")
    anker = json.loads(pfad.read_text(encoding="utf-8"))
    szene = trimesh.load(WURZEL / "build" / "knochen.glb")
    inhalte = mit_zwillingen(inhalte_roh)
    eintraege = {t.id: ([t.knochen], t.anker) for t in inhalte.teile} | {
        p.id: (p.knochen, p.anker) for p in inhalte.punkte
    }
    assert set(anker) == set(eintraege)
    for kennung, eintrag in anker.items():
        knochen, angaben = eintraege[kennung]
        assert len(eintrag["anker"]) == len(eintrag["herkunft"]) == len(eintrag["roh_mm"]) == len(angaben), kennung
        assert set(eintrag["herkunft"]) <= {"zanatomy", "regel", "spiegel"}, kennung
        if "spiegel" in eintrag["herkunft"]:
            assert max(eintrag["roh_mm"]) <= 0.1, kennung
        for q in eintrag["anker"]:
            netze = [szene.geometry[k] for k in knochen]
            abstand = min(naechster_oberflaechenpunkt(n.vertices, n.faces, np.array(q))[1] for n in netze)
            assert abstand <= 0.0005, kennung


def test_spiegle_anker():
    # Der linke Zwilling bekommt das Spiegelbild (x → −x) der rechten Anker, eingerastet auf seinen Knochen.
    rechts = TETRA_P - [2, 0, 0]
    links, links_d = rechts * [-1, 1, 1], TETRA_D[:, ::-1]  # Spiegeln dreht den Umlauf
    q = np.array([-1.75, 0.25, 0.0])  # auf der Grundfläche von b-r
    assert naechster_oberflaechenpunkt(rechts, TETRA_D, q)[1] == pytest.approx(0)
    original = {"p": {"anker": [q.tolist()], "herkunft": ["zanatomy"], "roh_mm": [0.0]}}
    zwilling = Punkt(id="p-l", knochen=["b-l"], anker=[{"spiegel": "p"}], zwilling_von="p")
    anker, fehler = spiegle_anker(original, [zwilling], {"b-l": (links, links_d)})
    assert fehler == [] and anker["p-l"]["herkunft"] == ["spiegel"] and anker["p-l"]["roh_mm"] == [0.0]
    assert np.allclose(anker["p-l"]["anker"][0], [-q[0], q[1], q[2]], atol=1e-9)
    # Ein linker Knochen 1 mm neben dem Spiegelbild: Meldung statt Anker.
    anker, fehler = spiegle_anker(original, [zwilling], {"b-l": (links + [0, 0, 0.001], links_d)})
    assert anker == {} and len(fehler) == 1 and "p-l" in fehler[0] and "1.00 mm" in fehler[0]


def test_linke_knochen_wie_rechte():
    # Links ist das Spiegelbild von rechts: nach einem Bau hat jeder linke Knochen so viele Dreiecke wie sein rechter.
    pfad = WURZEL / "build" / "knochen_bericht.json"
    if not pfad.exists():
        pytest.skip("build/knochen_bericht.json fehlt: erst pipeline/build_knochen.py laufen lassen")
    knochen = json.loads(pfad.read_text(encoding="utf-8"))["knochen"]
    rechte = [k for k in knochen if k.endswith("-r")]
    inhalte = lade_inhalte(WURZEL / "content" / "knochen.toml")
    assert len(rechte) == sum(k.id.endswith("-r") for k in inhalte.knochen)
    assert len(knochen) == len(mit_zwillingen(inhalte).knochen)
    for k in rechte:
        links = knochen[k[:-2] + "-l"]
        assert links["dreiecke"] == knochen[k]["dreiecke"] and links["zanatomy"].endswith(".l"), k


WUERFEL_FLAECHEN = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]  # nach außen


def _rohr(ringe=5, n=12):
    """Offener Zylinder um die y-Achse (Radius 1, y = 0 … ringe − 1), Flächen nach außen."""
    winkel = 2 * np.pi * np.arange(n) / n
    punkte = np.array([[np.cos(w), y, np.sin(w)] for y in range(ringe) for w in winkel])
    dreiecke = []
    for k in range(ringe - 1):
        for j in range(n):
            a, b, c, d = k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j
            dreiecke += [[a, d, c], [a, c, b]]
    return punkte, np.array(dreiecke, dtype=np.int32)


def _randkanten(dreiecke):
    k = np.sort(np.concatenate([dreiecke[:, [0, 1]], dreiecke[:, [1, 2]], dreiecke[:, [2, 0]]]), axis=1)
    _, n = np.unique(k, axis=0, return_counts=True)
    return int((n != 2).sum())


def test_geometrie_helfer():
    d = faecher(WUERFEL_FLAECHEN, WUERFEL)
    assert signiertes_volumen(WUERFEL, d) == pytest.approx(1.0)
    assert signiertes_volumen(WUERFEL, d[:, ::-1]) == pytest.approx(-1.0)
    p, d = _rohr()
    p2, d2 = unterhalb(p, d, 2.5)
    assert p2[:, 1].max() == pytest.approx(2.5)  # glatt durch die Dreiecke geschnitten, nicht um sie herum
    assert d2.max() < len(p2)
    p3, d3 = loecher_schliessen(p2, d2)
    assert _randkanten(d3) == 0
    assert signiertes_volumen(p3, d3) == pytest.approx(7.5)  # Zwölfeck (Fläche 3) mal Höhe 2,5
    w = faecher(WUERFEL_FLAECHEN, WUERFEL)
    assert signiertes_volumen(einruecken(WUERFEL, w, 0.1), w) < 1.0


def test_fenster_wird_in_der_woelbung_der_wand_geschlossen_kleine_oeffnungen_bleiben():
    """Kugel, oben ein großes Fenster, unten eine kleine Öffnung mit gleich vielen Randpunkten: Nur das Fenster geht zu, und zwar
    als Kugelhaube, nicht als flacher Deckel."""
    m = 96
    theta = np.linspace(np.pi - 0.1, 0.5, 40)  # von der kleinen Öffnung zum Fenster
    phi = np.arange(m) * 2 * np.pi / m
    p = np.array([[np.sin(t) * np.cos(f), np.sin(t) * np.sin(f), np.cos(t)] for t in theta for f in phi])
    i, j = np.meshgrid(np.arange(len(theta) - 1), np.arange(m), indexing="ij")
    a, b, a2, b2 = (x.ravel() for x in (i * m + j, i * m + (j + 1) % m, (i + 1) * m + j, (i + 1) * m + (j + 1) % m))
    d = np.vstack([np.column_stack([a, b, b2]), np.column_stack([a, b2, a2])]).astype(np.int32)
    q, e = fenster_schliessen(p, d)
    assert np.array_equal(q[: len(p)], p) and np.array_equal(e[: len(d)], d), "die alte Wand bleibt, wie sie ist"
    flicken = q[len(p):]
    assert np.abs(np.linalg.norm(flicken, axis=1) - 1).max() < 0.02  # ein flacher Deckel läge bei 0,88
    k, anzahl = np.unique(np.sort(np.vstack([e[:, [0, 1]], e[:, [1, 2]], e[:, [2, 0]]]), axis=1), axis=0, return_counts=True)
    offen = np.unique(k[anzahl == 1])
    assert len(offen) == m and (q[offen, 2] < 0).all() and anzahl.max() == 2, "nur noch die kleine Öffnung unten"
    normalen = np.cross(q[e[:, 1]] - q[e[:, 0]], q[e[:, 2]] - q[e[:, 0]])
    assert (np.einsum("ij,ij->i", normalen, q[e].mean(axis=1)) > 0).all(), "alle Flächen zeigen nach außen"
