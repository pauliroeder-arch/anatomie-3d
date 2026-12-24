"""Inhalte des Gelenkknorpels: content/knorpel.toml, Paare aus den Gelenken, Karten (Spec 2026-12-11-gelenkknorpel)."""

from dataclasses import replace
from pathlib import Path

import pytest

WURZEL = Path(__file__).resolve().parents[1]
KNORPEL = WURZEL / "content" / "knorpel.toml"


@pytest.fixture(scope="module")
def paare(inhalte_roh):
    from pipeline.knorpel import lade_knorpel

    return lade_knorpel(KNORPEL, inhalte_roh.gelenke)


@pytest.fixture(scope="module")
def nach_id(paare):
    return {p.id: p for p in paare}


@pytest.fixture(scope="module")
def ids(inhalte_roh):
    from pipeline.baender import lade_baender
    from pipeline.zwillinge import mit_zwillingen

    inhalte = mit_zwillingen(inhalte_roh)
    return (
        {k.id for k in inhalte.knochen},
        {p.id for p in inhalte.punkte},
        {b.id for b in lade_baender(WURZEL / "content" / "baender.toml")},
    )


@pytest.fixture(scope="module")
def karten(paare, inhalte_roh, zf):
    from pipeline.knorpel import knorpel_strukturen
    from pipeline.zwillinge import mit_zwillingen

    return {s["id"]: s for s in knorpel_strukturen(paare, mit_zwillingen(inhalte_roh), zf)}


def test_paare_aus_den_gelenken(paare, nach_id):
    rechts = [p for p in paare if not p.zwilling_von]
    assert len(rechts) == 57  # 29 am Bein, 28 an Arm und Hand (Stufe 6c; 7 Handwurzelpaare ohne Kontakt)
    assert rechts[0].id == "knorpel-os-coxae-femur-r"
    assert rechts[0].knochen == ("os-coxae-r", "femur-r")
    assert nach_id["knorpel-talus-calcaneus-r"].gelenke == ["usg-hinten", "usg-vorne"]
    assert nach_id["knorpel-talus-os-naviculare-r"].gelenke == ["usg-vorne", "chopart-talonavicularis"]
    assert nach_id["knorpel-tibia-fibula-r"].gelenke == ["art-tibiofibularis"]
    alle_knochen = {k for p in paare for k in p.knochen}
    assert not any(k.startswith(("os-sacrum", "os-coccygis", "vertebra")) for k in alle_knochen)


def test_linke_zwillinge(paare, nach_id):
    assert len(paare) == 114
    links = nach_id["knorpel-femur-tibia-l"]
    assert links.knochen == ("femur-l", "tibia-l")
    assert links.nachbarn == ["meniscus-medialis-l", "meniscus-lateralis-l"]
    assert links.bewegung["achse"] == ["epicondylus-medialis-l", "epicondylus-lateralis-l"]
    assert links.bewegung["winkel"] == [0, 120, 10]
    assert links.zwilling_von == "knorpel-femur-tibia-r" and links.seite == "links"
    assert nach_id["knorpel-os-coxae-femur-l"].frei == ["fovea-capitis-l", "fossa-acetabuli-l"]
    # Formregel der Patella-Rückfläche: Knochen gespiegelt, Richtung bleibt (gebaut wird links am Spiegelbild)
    assert nach_id["knorpel-femur-patella-l"].formregel == {
        "knochen": "patella-l", "richtung": [0.0, 0.0, -1.0], "ueber_spitze": 0.25}
    assert nach_id["knorpel-tibia-fibula-l"].nahe == "caput-fibulae-l"
    assert nach_id["knorpel-femur-tibia-r"].bewegung["achse"] == ["epicondylus-medialis", "epicondylus-lateralis"]


def test_vorgaben(nach_id):
    fuss = nach_id["knorpel-calcaneus-os-cuboideum-r"]
    assert (fuss.fangweite_mm, fuss.obergrenze_mm, fuss.bewegung) == (3.0, 2.0, {})
    assert nach_id["knorpel-femur-patella-r"].obergrenze_mm == 3.0
    assert nach_id["knorpel-os-coxae-femur-r"].fangweite_mm == 4.5
    assert nach_id["knorpel-os-coxae-femur-r"].frei == ["fovea-capitis", "fossa-acetabuli"]
    assert nach_id["knorpel-femur-patella-r"].formregel == {
        "knochen": "patella-r", "richtung": [0.0, 0.0, -1.0], "ueber_spitze": 0.25}
    assert fuss.formregel == {}


def test_pruefung_der_echten_datei(paare, zf, ids):
    from pipeline.knorpel import pruefe_knorpel

    assert pruefe_knorpel(paare, zf, *ids) == []


@pytest.mark.parametrize(
    ("aenderung", "stichwort"),
    [
        ({"karte": [{"titel": "Gelenkfläche", "text": "steht nirgends im Skript"}]}, "Karte"),
        ({"knochen": ("os-coxae-r", "femur-x")}, "femur-x"),
        ({"frei": ["fovea-erfunden"]}, "fovea-erfunden"),
        ({"nachbarn": ["labrum-erfunden-r"]}, "labrum-erfunden-r"),
        ({"bewegung": {"art": "drehen"}}, "drehen"),
        ({"formregel": {"knochen": "tibia-r", "richtung": [0, 0, -1], "ueber_spitze": 0.25}}, "tibia-r"),
        ({"formregel": {"knochen": "femur-r", "richtung": [0, -1], "ueber_spitze": 0.25}}, "richtung"),
        ({"formregel": {"knochen": "femur-r", "richtung": [0, 0, -1], "ueber_spitze": 1.5}}, "ueber_spitze"),
    ],
)
def test_pruefung_meldet(nach_id, zf, ids, aenderung, stichwort):
    from pipeline.knorpel import pruefe_knorpel

    gut = nach_id["knorpel-os-coxae-femur-r"]
    fehler = pruefe_knorpel([replace(gut, **aenderung)], zf, *ids)
    assert len(fehler) == 1, fehler
    assert fehler[0].startswith("knorpel-os-coxae-femur-r") and stichwort in fehler[0]


def test_paar_ohne_gelenk_bricht_ab(tmp_path, inhalte_roh):
    from pipeline.knorpel import lade_knorpel

    datei = tmp_path / "knorpel.toml"
    datei.write_text(KNORPEL.read_text(encoding="utf-8") + '\n[[paar]]\nknochen = ["femur-r", "talus-r"]\n',
                     encoding="utf-8")
    with pytest.raises(ValueError, match="femur-r.*talus-r"):
        lade_knorpel(datei, inhalte_roh.gelenke)


def test_karte_hueftknorpel(karten):
    k = karten["knorpel-os-coxae-femur-r"]
    assert k["latein"] == "Cartilago articularis (Os coxae – Femur)"
    assert k["deutsch"] == "Gelenkknorpel"
    assert k["kern"] == [
        "**Gewebe:** hyaliner Gelenkknorpel",
        "**Gelenk:** Art. coxae (Hüftgelenk)",
        "**Gelenkfläche:** Caput femoris bis auf Fovea capitis",
    ]
    assert k["mehr"] == ["**Gelenkfläche:** Facies lunata (knorpelig)"]
    assert k["listen"] == [{"titel": "Knochen", "ids": ["os-coxae-r", "femur-r"]}]
    assert k["hinweis"].startswith("Vereinfacht dargestellt")
    assert (k["typ"], k["ebene"], k["aussehen"], k["seite"], k["region"]) == (
        "knorpel", "baender", "knorpel", "rechts", "Hüftgelenk")
    assert k["gelenke"] == ["hueftgelenk"]
    assert "doccheck-gelenkknorpel" in k["quellen"] and "doccheck-hueftgelenk" in k["quellen"]
    assert k["im_skript"] is True
    assert k["suchbegriffe"] == ["Knorpel", "Gelenkknorpel", "Cartilago articularis"]


def test_karte_links(karten):
    k = karten["knorpel-os-coxae-femur-l"]
    assert k["listen"] == [{"titel": "Knochen", "ids": ["os-coxae-l", "femur-l"]}]
    assert k["gelenke"] == ["hueftgelenk-l"] and k["seite"] == "links"


def test_karte_mehrere_gelenke(karten):
    k = karten["knorpel-talus-os-naviculare-r"]
    assert k["kern"][1] == (
        "**Gelenk:** Art. talocalcaneonavicularis (Unteres Sprunggelenk, vorderer Teil); "
        "Art. talonavicularis (Chopart-Gelenklinie)"
    )


def test_karte_ohne_latein(karten):
    k = karten["knorpel-os-metatarsi-1-phalanx-proximalis-1-r"]
    assert k["kern"][1] == "**Gelenk:** Großzehengrundgelenk"
    assert k["latein"] == "Cartilago articularis (Os metatarsi I – Phalanx proximalis I)"


def test_knorpel_von_arm_und_hand(nach_id):
    schulter = nach_id["knorpel-scapula-humerus-r"]
    assert schulter.gelenke == ["art-humeri"] and schulter.nachbarn == ["labrum-glenoidale-r"]
    assert schulter.bewegung == {"art": "kugel"}
    assert nach_id["knorpel-scapula-humerus-l"].nachbarn == ["labrum-glenoidale-l"]
    assert nach_id["knorpel-humerus-ulna-r"].gelenke == ["art-cubiti", "art-humeroulnaris"]
    assert nach_id["knorpel-radius-ulna-r"].gelenke == ["art-radioulnaris-proximalis", "art-radioulnaris-distalis"]
    # das Manubrium ist unpaarig: links ändert sich nur die Clavicula
    sc = nach_id["knorpel-manubrium-sterni-clavicula-l"]
    assert sc.knochen == ("manubrium-sterni", "clavicula-l")
    assert sc.nachbarn == ["discus-articularis-sternoclavicularis-l"]
    assert nach_id["knorpel-clavicula-scapula-r"].nachbarn == ["discus-acromioclavicularis-r"]
    assert len([p for p in nach_id.values() if not p.zwilling_von and ("manus" in p.id or "metacarpi" in p.id)]) == 14


def test_wirbelsaeule_und_rippen_bleiben_ohne_knorpel(paare):
    assert not any(k.startswith(("vertebra", "costa", "atlas")) for p in paare for k in p.knochen)


def test_ohne_paare_fallen_weg():
    from pipeline.inhalte import lade_inhalte
    from pipeline.knorpel import lade_knorpel
    paare = lade_knorpel("content/knorpel.toml", lade_inhalte("content/knochen.toml").gelenke)
    knochen = {p.knochen for p in paare}
    assert ("radius-r", "os-triquetrum-r") not in knochen
    assert ("os-triquetrum-r", "os-trapezium-r") not in knochen
    assert ("radius-r", "os-scaphoideum-r") in knochen
