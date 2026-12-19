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
    assert sum(0 < a < 1 for a in anteil.values()) == 181  # Bein 37 je Seite, dazu Arm und Rumpf (Stufe 6b); P5: Hals- und Kaumuskeln mit Sehnenanteil


def test_jeder_linke_muskel_ist_das_spiegelbild_des_rechten(gebaut, muskeln):
    links = [m for m in muskeln if m.seite == "links"]
    assert len(links) == len(muskeln) // 2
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


def test_app_modell_traegt_den_sehnenanteil(muskeln):
    # Jedes Netz mit Muskelbauch hat COLOR_0 (Rot = Sehnenanteil); gltfpack behält es beim Vereinfachen.
    # Bei reinen Sehnen (überall weiß, wirkt wie keine Farbe) lässt gltfpack es weg: Die färbt die App über
    # „sehne“ in strukturen.json (Einträge mit `bezug`).
    gltf = _gltf_json(MODELL)
    knoten = gltf["nodes"]
    netz_von = {}
    for n in knoten:
        if "name" in n:
            kinder = [knoten[c] for c in n.get("children", [])]
            (mit_netz,) = [k for k in [n, *kinder] if "mesh" in k]
            netz_von[n["name"]] = gltf["meshes"][mit_netz["mesh"]]
    farbig = {kennung: all("COLOR_0" in p["attributes"] for p in netz["primitives"]) for kennung, netz in netz_von.items()}
    assert {kennung for kennung, ja in farbig.items() if not ja} == {m.id for m in muskeln if m.bezug}


def test_app_modell_traegt_die_faserkoordinate(muskeln):
    # Jeder Muskel mit Bauch hat TEXCOORD_0 (Faserkoordinate, pipeline/fasern.py); gltfpack behält sie mit `-kv -vtf`.
    # Reine Sehnen haben weder sie noch Relief in COLOR_0.
    gltf = _gltf_json(MODELL)
    knoten = gltf["nodes"]
    mit = {}
    for n in knoten:
        if "name" in n:
            kinder = [knoten[c] for c in n.get("children", [])]
            (mit_netz,) = [k for k in [n, *kinder] if "mesh" in k]
            mit[n["name"]] = all("TEXCOORD_0" in p["attributes"] for p in gltf["meshes"][mit_netz["mesh"]]["primitives"])
    assert {kennung for kennung, ja in mit.items() if not ja} == {m.id for m in muskeln if m.bezug}


def test_app_modell_bleibt_im_budget():
    assert MODELL.stat().st_size <= 2_540_000  # Faserlinien und Relief: höchstens +40 % gegenüber 1,81 MB vorher
    gltf = _gltf_json(MODELL)
    dreiecke = sum(gltf["accessors"][p["indices"]]["count"] // 3 for m in gltf["meshes"] for p in m["primitives"])
    assert dreiecke <= 400_000  # Stufe 6b: mit Arm und Rumpf, stärker vereinfacht (-si 0.25)
