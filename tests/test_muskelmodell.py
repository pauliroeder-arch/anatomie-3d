"""Muskelmodell: build/muskeln.glb aus Z-Anatomy, app/models/muskeln.glb für die App."""

import json
import struct
from pathlib import Path

import numpy as np
import pytest

WURZEL = Path(__file__).resolve().parents[1]
MODELL = WURZEL / "app" / "models" / "muskeln.glb"  # ausgeliefert, mit `npm run modell-muskeln` aus build/muskeln.glb


def _gltf_json(pfad):
    daten = pfad.read_bytes()
    laenge, art = struct.unpack("<II", daten[12:20])
    assert art == 0x4E4F534A  # „JSON“
    return json.loads(daten[20 : 20 + laenge])


@pytest.fixture(scope="module")
def muskeln():
    from pipeline.muskeln import lade_muskeln

    return lade_muskeln(WURZEL / "content" / "muskeln.toml")


def test_teile_eines_eintrags_werden_ein_knoten(blend, muskeln):
    from pipeline.build_muskeln import baue_muskeln
    from pipeline.geometrie import bereinigen
    from pipeline.zanatomy import weltgeometrie

    gastro = [m for m in muskeln if m.id == "gastrocnemius-r"]
    (teil,), bericht = baue_muskeln(blend, gastro)
    kennung, punkte, dreiecke, sehne, flaechig = teil
    einzeln = [bereinigen(*weltgeometrie(blend, name)) for name in gastro[0].zanatomy]
    assert kennung == "gastrocnemius-r"
    assert len(punkte) == sum(len(p) for p, _ in einzeln) == bericht[kennung]["punkte"]
    assert len(dreiecke) == sum(len(d) for _, d in einzeln)
    assert dreiecke.max() == len(punkte) - 1
    assert sehne.shape == flaechig.shape == (len(punkte),)
    assert not flaechig.any()  # nichts verschoben


@pytest.fixture(scope="module")
def teile(blend, muskeln):
    """Teile, wie build_muskeln sie schreibt: ID → (Punkte in Metern, Dreiecke, Sehnenanteil je Punkt,
    Punkte mit Normalen nach Fläche)."""
    from pipeline.build_muskeln import baue_muskeln

    alle, _ = baue_muskeln(blend, muskeln)
    return {kennung: tuple(rest) for kennung, *rest in alle}


@pytest.fixture(scope="module")
def gebaut(teile):
    """Punkte jedes Muskels (ID → Punkte in Metern)."""
    return {kennung: t[0] for kennung, t in teile.items()}


def test_sehnenanteil_je_punkt(blend):
    from pipeline.zanatomy import sehnenanteil, weltgeometrie

    _, d = weltgeometrie(blend, "Calcaneal tendon.r")
    s = sehnenanteil(blend, "Calcaneal tendon.r")
    assert (s[np.unique(d)] == 1).all()  # ein loser Punkt (0) fällt beim Bereinigen weg
    assert (sehnenanteil(blend, "Gluteus maximus muscle.r") == 0).all()  # Z-Anatomy: ohne Sehnenflächen
    p, _ = weltgeometrie(blend, "Rectus femoris muscle.r")
    s = sehnenanteil(blend, "Rectus femoris muscle.r")
    assert s.shape == (len(p),) and ((s >= 0) & (s <= 1)).all()
    # M. rectus femoris: Sehne oben am Becken und unten (bis unter die Patella), dazwischen nur Muskelbauch
    assert s[np.argmin(p[:, 1])] == 1 and s[np.argmax(p[:, 1])] == 1
    y = (p[:, 1] - p[:, 1].min()) / np.ptp(p[:, 1])
    assert (s[(y > 1 / 3) & (y < 2 / 3)] == 0).all()


def test_rectus_femoris_sehne_liegt_ueber_der_patella(blend, teile):
    # Z-Anatomy führt die Sehne durch und hinter die Patella; Zusammenfassung: Patella „eingelagert in
    # Quadricepssehne“. build_muskeln legt sie davor: Jeder Punkt in Patellahöhe, vor dem in Blickrichtung (+z)
    # die Patella liegt oder der in ihr steckt, liegt jetzt mindestens 1 mm vor ihrer Vorderfläche.
    from pipeline.geometrie import bereinigen, punktnormalen, strahltreffer
    from pipeline.zanatomy import weltgeometrie

    for seite in ("r", "l"):
        pp, pd = bereinigen(*weltgeometrie(blend, f"Patella.{seite}"))
        punkte = teile[f"rectus-femoris-{seite}"][0]
        treffer = strahltreffer(punkte, np.array([0.0, 0.0, 1.0]), pp, pd)
        ueber = [i for i, t in enumerate(treffer) if len(t)]
        assert len(ueber) > 100, seite  # die Sehne liegt über der Patella
        assert all(treffer[i].max() <= -0.001 + 1e-9 for i in ueber), seite  # alle davor, mit 1 mm Abstand
        roh, _ = bereinigen(*weltgeometrie(blend, f"Rectus femoris muscle.{seite}"))  # ein Teil: gleiche Punktfolge
        assert np.array_equal(punkte[:, :2], roh[:, :2]), seite  # nur nach vorn verschoben
        fern = np.abs(roh[:, 1] - pp[:, 1].mean()) > 0.08  # 8 cm über oder unter der Patellamitte: unverändert
        assert np.array_equal(punkte[fern], roh[fern]), seite
        # Schattierung: Wo verschoben wurde, liegen flachgedrückte Stufendreiecke; die Normalen dort nach Fläche
        assert np.array_equal(teile[f"rectus-femoris-{seite}"][3], (punkte != roh).any(axis=1)), seite
        # gespannt, ohne Kerbe: Entlang der Mitte läuft die Vorderseite vom vordersten Punkt der Patella bis 3 cm
        # darüber nirgends mehr als 2 mm hinter der geraden Verbindung (Z-Anatomy taucht dort hinter die Basis).
        spitze = pp[np.argmax(pp[:, 2])]
        vorn = (punktnormalen(punkte, teile[f"rectus-femoris-{seite}"][1])[:, 2] > 0.5) & (np.abs(punkte[:, 0] - spitze[0]) < 0.004)
        stufen = np.arange(spitze[1], spitze[1] + 0.03 + 1e-9, 0.004)
        profil = np.array([punkte[vorn & (np.abs(punkte[:, 1] - y) < 0.002), 2].max() for y in stufen])
        gerade = np.interp(stufen, [stufen[0], stufen[-1]], [profil[0], profil[-1]])
        assert (profil >= gerade - 0.002).all(), (seite, np.round((profil - gerade) * 1000, 1))


def test_normalen_nach_flaeche_nur_wo_verschoben(teile, muskeln):
    ueber = {m.id for m in muskeln if m.ueber}
    assert ueber == {"rectus-femoris-r", "rectus-femoris-l"}
    assert not any(teile[m.id][3].any() for m in muskeln if m.id not in ueber)


def test_sehnen_links_wie_rechts(teile, muskeln):
    for m in (m for m in muskeln if m.seite == "links"):
        rechts, links = teile[m.zwilling_von][2], teile[m.id][2]
        assert len(rechts) == len(links) and np.isclose(rechts.mean(), links.mean(), atol=1e-3), m.id


def test_sehnen_im_modell(teile):
    anteil = {kennung: t[2].mean() for kennung, t in teile.items()}
    assert anteil["tendo-calcaneus-r"] == anteil["tractus-iliotibialis-r"] == 1
    assert 0.2 < anteil["rectus-femoris-r"] < 0.6 and 0.2 < anteil["semitendinosus-r"] < 0.8
    assert anteil["gluteus-maximus-r"] == 0
    assert sum(0 < a < 1 for a in anteil.values()) == 211  # Bein 37 je Seite, dazu Arm und Rumpf (Stufe 6b); P5: Hals- und Kaumuskeln mit Sehnenanteil; Abschnitt 3c: Mm. serrati posteriores, M. spinalis capitis, 11 mimische Muskeln je Seite; V6: M. obliquus superior (Trochlea)


def test_jeder_linke_muskel_ist_das_spiegelbild_des_rechten(gebaut, muskeln):
    links = [m for m in muskeln if m.seite == "links"]
    assert len(links) == sum(not m.mittig for m in muskeln) // 2
    for m in links:
        r, l = gebaut[m.zwilling_von], gebaut[m.id]
        assert r[:, 0].mean() < 0 < l[:, 0].mean(), m.id  # rechte Körperseite liegt bei −x
        spiegel = l * [-1.0, 1.0, 1.0]
        for werte in (np.min, np.max, np.mean):
            assert np.allclose(werte(r, axis=0), werte(spiegel, axis=0), atol=1e-3), (m.id, werte.__name__)


# Benachbarte Muskeln des rechten Beins (lateral = −x, vorne = +z, oben = +y), Prüfprotokoll Stufe 3a.
# Fängt vertauschte Z-Anatomy-Namen in content/muskeln.toml.
LAGEN = [
    ("piriformis-r", "über", "gemellus-superior-r"),
    ("gemellus-superior-r", "über", "gemellus-inferior-r"),
    ("gemellus-inferior-r", "über", "quadratus-femoris-r"),
    ("obturatorius-internus-r", "medial von", "obturatorius-externus-r"),
    ("psoas-major-r", "medial von", "iliacus-r"),
    ("gluteus-minimus-r", "vor", "gluteus-medius-r"),
    ("gluteus-medius-r", "vor", "gluteus-maximus-r"),
    ("pectineus-r", "über", "adductor-longus-r"),
    ("adductor-longus-r", "vor", "adductor-brevis-r"),
    ("adductor-brevis-r", "vor", "adductor-magnus-r"),
    ("vastus-medialis-r", "medial von", "vastus-lateralis-r"),
    ("rectus-femoris-r", "vor", "vastus-intermedius-r"),
    ("semitendinosus-r", "medial von", "biceps-femoris-caput-longum-r"),
    ("biceps-femoris-caput-longum-r", "über", "biceps-femoris-caput-breve-r"),
    ("tibialis-anterior-r", "medial von", "extensor-digitorum-longus-r"),
    ("fibularis-longus-r", "über", "fibularis-brevis-r"),
    ("soleus-r", "vor", "gastrocnemius-r"),
    ("flexor-digitorum-longus-r", "medial von", "flexor-hallucis-longus-r"),
    ("abductor-hallucis-r", "medial von", "abductor-digiti-minimi-r"),
    ("extensor-hallucis-brevis-r", "medial von", "extensor-digitorum-brevis-r"),
    ("interossei-dorsales-r", "über", "interossei-plantares-r"),
    ("flexor-digitorum-brevis-r", "unter", "quadratus-plantae-r"),
]
_ACHSE = {"über": (1, 1), "unter": (1, -1), "medial von": (0, 1), "vor": (2, 1)}


@pytest.mark.parametrize(("a", "lage", "b"), LAGEN, ids=[f"{a} {lage} {b}" for a, lage, b in LAGEN])
def test_nachbarmuskeln_liegen_richtig_zueinander(gebaut, a, lage, b):
    achse, vorzeichen = _ACHSE[lage]
    assert gebaut[a][:, achse].mean() * vorzeichen > gebaut[b][:, achse].mean() * vorzeichen


def test_app_modell_hat_je_muskel_einen_benannten_knoten(muskeln, zf):
    from pipeline.muskeln import BEIN_GRUPPEN, muskelzeilen

    knoten = _gltf_json(MODELL)["nodes"]
    namen = {n["name"] for n in knoten if "name" in n}
    # Die Muskeln von Arm und Rumpf (Abschnitt 3b) bekommen ihre Knoten erst mit dem Neubau des Modells
    # (Stufe 6b, Task 4); danach hier wieder auf Gleichheit stellen.
    bein = {m.id for m in muskeln if not m.zeile or m.zeile in muskelzeilen(zf, BEIN_GRUPPEN)}
    assert bein <= namen <= {m.id for m in muskeln}


def test_app_modell_hat_je_netz_punktfarben():
    # Jedes Netz hat COLOR_0 (Rot = Sehnenanteil, G, B, A = Faserrichtung); gltfpack behält es beim Vereinfachen.
    gltf = _gltf_json(MODELL)
    assert all("COLOR_0" in p["attributes"] for m in gltf["meshes"] for p in m["primitives"])


def test_app_modell_bleibt_im_budget():
    assert MODELL.stat().st_size <= 3_000_000
    gltf = _gltf_json(MODELL)
    dreiecke = sum(gltf["accessors"][p["indices"]]["count"] // 3 for m in gltf["meshes"] for p in m["primitives"])
    assert dreiecke <= 475_000  # Stufe 6b: mit Arm und Rumpf, stärker vereinfacht (-si 0.25, seit V6 0.243); Abschnitt 3c: höchstens ein Viertel mehr (vorher 379 760)


def test_trapezius_teile_liegen_an_ihrem_ursprung(gebaut):
    # Z-Anatomy hat „Ascending“ und „Descending part“ vertauscht. Pars descendens: Hinterhaupt und HWS (oben), Pars
    # ascendens: Dornfortsätze Th4–Th12 (unten).
    for seite in ("-r", "-l"):
        ab, quer, auf = (gebaut[f"trapezius-{teil}{seite}"][:, 1] for teil in ("descendens", "transversa", "ascendens"))
        assert ab.max() > 1.5 and ab.min() > quer.min()
        assert auf.min() < 1.2 and auf.max() < quer.max()


def test_fasern_laufen_wie_der_muskel(blend, teile):
    # Rechte Seite: x < 0. Anatomische Zugrichtungen, vom Ursprung zum Ansatz.
    from pipeline.build_muskeln import lade_umgebung, mit_fasern

    namen = ("gluteus-maximus-r", "obliquus-externus-abdominis-r", "deltoideus-acromialis-r", "latissimus-dorsi-r", "trapezius-ascendens-r", "gluteus-maximus-l")
    umgebung = lade_umgebung(blend, WURZEL / "content" / "knochen.toml", WURZEL / "app" / "data" / "strukturen.json")
    fertig = mit_fasern([(k, *teile[k]) for k in namen], umgebung)
    mittel = {k: (f[:, 1:] * 2 - 1).mean(axis=0) for k, _, _, f, _ in fertig}
    assert all(f.shape[1] == 4 and np.allclose(np.linalg.norm(f[:, 1:] * 2 - 1, axis=1), 1, atol=1e-6) for *_, f, _ in fertig)
    g = mittel["gluteus-maximus-r"]
    assert g[0] < -0.3 and g[1] < -0.3  # schräg nach lateral und unten
    assert np.allclose(mittel["gluteus-maximus-l"] * [-1, 1, 1], g, atol=0.05)  # spiegelgleich
    o = mittel["obliquus-externus-abdominis-r"]
    assert o[0] > 0.2 and o[1] < -0.2  # zur Mitte und nach unten
    assert mittel["deltoideus-acromialis-r"][1] < -0.7
    assert mittel["latissimus-dorsi-r"][1] > 0.3 and mittel["latissimus-dorsi-r"][0] < -0.2  # hinauf zum Oberarm
    assert mittel["trapezius-ascendens-r"][1] > 0.4  # steigt auf


def test_app_modell_traegt_die_faserrichtung():
    # Vier Farbkanäle je Punkt: Sehnenanteil und Richtung (pipeline/fasern.py)
    gltf = _gltf_json(MODELL)
    arten = {gltf["accessors"][p["attributes"]["COLOR_0"]]["type"] for m in gltf["meshes"] for p in m["primitives"]}
    assert arten == {"VEC4"}


def test_cricoarytenoidei_sitzen_am_knorpel(blend, muskeln, gebaut):
    """In Z-Anatomy schweben beide hinter dem Kehlkopf. Verschoben liegen sie am Ringknorpel, ihr oberes Ende am Processus muscularis
    des Stellknorpels (Abschnitt 3c), und der Postikus ragt nicht mehr durch den unteren Schlundschnürer."""
    from pipeline.geometrie import bereinigen
    from pipeline.zanatomy import weltgeometrie

    assert {m.id for m in muskeln if m.verschiebung_mm} == {f"cricoarytenoideus-{t}-{s}" for t in ("posterior", "lateralis") for s in "rl"}
    for seite in "rl":
        ring = bereinigen(*weltgeometrie(blend, "Cricoid cartilage"))[0] * 1000
        stell = bereinigen(*weltgeometrie(blend, f"Arytenoid cartilage.{seite}"))[0] * 1000
        fortsatz = stell[(np.abs(stell[:, 0]) > 6.2) & (stell[:, 2] < 6.5) & (stell[:, 1] < 1476)].mean(axis=0)
        for teil in ("posterior", "lateralis"):
            p = gebaut[f"cricoarytenoideus-{teil}-{seite}"] * 1000
            ende = p[p[:, 1] > np.quantile(p[:, 1], 0.93)].mean(axis=0)
            assert np.linalg.norm(ende - fortsatz) < 2, (teil, seite)
            assert min(np.linalg.norm(ring - q, axis=1).min() for q in p[::9]) < 1, (teil, seite)
        hinten = gebaut[f"cricoarytenoideus-posterior-{seite}"] * 1000
        schnuerer = gebaut[f"constrictor-pharyngis-inferior-{seite}"] * 1000
        assert hinten[:, 2].min() > schnuerer[np.abs(schnuerer[:, 1] - hinten[:, 1].mean()) < 5][:, 2].min()


def test_augenmuskeln_liegen_richtig_zueinander(gebaut):
    auge = gebaut["rectus-lateralis-r"][:, 0].min(), gebaut["rectus-medialis-r"][:, 0].max()
    assert auge[0] < gebaut["rectus-superior-r"][:, 0].mean() < auge[1]
    assert gebaut["rectus-superior-r"][:, 1].mean() > gebaut["rectus-inferior-r"][:, 1].mean() + 0.01
    assert gebaut["levator-palpebrae-superioris-r"][:, 1].mean() > gebaut["rectus-superior-r"][:, 1].mean()


def test_angehaengte_muskeln_lassen_die_alten_unveraendert(tmp_path):
    """`build_muskeln.py --dazu` hängt neue Netze an ein vorhandenes GLB an."""
    from pipeline.build_knochen import schreibe_glb
    from pipeline.build_muskeln import haenge_an

    trimesh = pytest.importorskip("trimesh")
    d = np.array([[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]])
    teil = lambda name, v: (name, np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], dtype=float) + v, d, np.full((4, 4), 0.5), np.zeros(4, bool))  # noqa: E731
    pfade = [tmp_path / n for n in ("a.glb", "b.glb", "c.glb")]
    schreibe_glb([teil("a", 0), teil("b", 2)], pfade[0])
    schreibe_glb([teil("c", 5)], pfade[1])
    pfade[2].write_bytes(haenge_an(pfade[0].read_bytes(), pfade[1].read_bytes()))
    alt, neu, alle = (trimesh.load(p) for p in pfade)
    assert set(alle.geometry) == {"a", "b", "c"}
    for quelle, name in ((alt, "a"), (alt, "b"), (neu, "c")):
        assert np.array_equal(alle.geometry[name].vertices, quelle.geometry[name].vertices)
        assert np.array_equal(alle.geometry[name].faces, quelle.geometry[name].faces)
