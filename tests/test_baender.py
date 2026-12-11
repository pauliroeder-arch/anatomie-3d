"""Inhalte der Bandebene: content/baender.toml gegen die Zusammenfassung, Karten der Bänder."""

from dataclasses import replace
from pathlib import Path

import pytest

WURZEL = Path(__file__).resolve().parents[1]
BAENDER = WURZEL / "content" / "baender.toml"


@pytest.fixture(scope="module")
def baender():
    from pipeline.baender import lade_baender

    return lade_baender(BAENDER)


@pytest.fixture(scope="module")
def muskeln():
    from pipeline.muskeln import lade_muskeln

    return lade_muskeln(WURZEL / "content" / "muskeln.toml")


@pytest.fixture(scope="module")
def karten(baender, zf, muskeln):
    from pipeline.baender import band_strukturen

    return {s["id"]: s for s in band_strukturen(baender, zf, muskeln)}


def _zeilen(karte):
    return karte["kern"] + karte["mehr"]


def test_zwillinge(baender):
    assert len(baender) == 84
    rechts = [b for b in baender if not b.zwilling_von]
    links = [b for b in baender if b.zwilling_von]
    assert len(rechts) == len(links) == 42
    for b in links:
        assert b.id.endswith("-l") and b.seite == "links"
        assert all(n.endswith(".l") for n in b.zanatomy)
    patellae = next(b for b in links if b.id == "lig-patellae-l")
    assert patellae.unterhalb == "Patella.l"
    assert patellae.zwilling_von == "lig-patellae-r"


def test_alle_angaben_stehen_in_der_zusammenfassung(baender, zf):
    from pipeline.baender import GRUPPEN, pruefe_baender
    from pipeline.zusammenfassung import normal

    assert pruefe_baender(baender, zf) == []
    abschnitt = normal("\n".join(zf._abschnitt("1. Ebenen des Modells")))
    for gruppe in GRUPPEN:
        assert f"{gruppe}:" in abschnitt


@pytest.mark.parametrize(
    ("aenderung", "stichwort"),
    [
        ({"latein": "Lig. erfundenum", "beleg": ""}, "lateinischer Name"),
        ({"karte": [{"titel": "Im Skript", "text": "steht nirgends im Skript"}]}, "Karte"),
        ({"gruppe": "Schulter"}, "Gruppe"),
        ({"art": "knochen"}, "Art"),
        ({"unterhalb": "Patella.r", "zanatomy": ["Fibular collateral ligament.r", "Patella.r"]}, "unterhalb"),
        ({"deutsch": "Außenband"}, "deutscher Name"),
        ({"id": "lig-collaterale-fibulare"}, "ID"),
    ],
)
def test_verstoesse_werden_gemeldet(baender, zf, aenderung, stichwort):
    from pipeline.baender import pruefe_baender

    gut = next(b for b in baender if b.id == "lig-collaterale-fibulare-r")
    fehler = pruefe_baender([replace(gut, **aenderung)], zf)
    assert len(fehler) == 1, fehler
    assert stichwort in fehler[0]


def test_doppelte_id_wird_gemeldet(baender, zf):
    from pipeline.baender import pruefe_baender

    gut = next(b for b in baender if b.id == "lig-collaterale-fibulare-r")
    fehler = pruefe_baender([gut, gut], zf)
    assert len(fehler) == 1 and "doppelt" in fehler[0]


def test_karte_lig_sacrotuberale(karten):
    k = karten["lig-sacrotuberale-r"]
    assert "**Ursprung von:** M. gluteus maximus, M. biceps femoris, Caput longum" in k["kern"]
    assert k["listen"] == [{"titel": "Muskeln", "ids": ["gluteus-maximus-r", "biceps-femoris-caput-longum-r"]}]
    assert _zeilen(k)[-1] == "**Gruppe:** ISG"
    assert k["typ"] == "band" and k["ebene"] == "baender" and k["aussehen"] == "band"
    assert k["region"] == "ISG" and k["seite"] == "rechts" and k["im_skript"] is True


def test_karte_pfannenband(karten):
    k = karten["lig-calcaneonaviculare-plantare-r"]
    assert k["deutsch"] == "Pfannenband"
    assert "**Verlauf:** vom Sustentaculum tali zum Os naviculare" in _zeilen(k)
    assert "**Etage der Fußgewölbe-Verspannung:** 3. OG" in _zeilen(k)


def test_karte_lig_patellae_links(karten):
    k = karten["lig-patellae-l"]
    assert "**Ansatz von:** M. rectus femoris, M. vastus medialis, M. vastus lateralis, M. vastus intermedius" in k["kern"]
    assert k["listen"] == [{"titel": "Muskeln", "ids": [
        "rectus-femoris-l", "vastus-medialis-l", "vastus-lateralis-l", "vastus-intermedius-l"]}]
    assert "M. rectus femoris" in k["hinweis"]


def test_karte_aponeurose(karten):
    k = karten["aponeurosis-plantaris-r"]
    assert "**Etage der Fußgewölbe-Verspannung:** EG" in _zeilen(k)
    assert "**Ursprung von:** M. abductor hallucis, M. flexor digitorum brevis, M. abductor digiti minimi" in _zeilen(k)
    assert k["aussehen"] == "band"


def test_aussehen_der_arten(karten):
    assert karten["meniscus-medialis-r"]["aussehen"] == "faserknorpel"
    assert karten["corpus-adiposum-infrapatellare-r"]["aussehen"] == "fett"
    assert karten["recessus-suprapatellaris-l"]["aussehen"] == "schleimbeutel"


def test_zanatomy_namen_existieren(blend, baender):
    namen = set(blend.objekte())
    fehlen = [n for b in baender for n in [*b.zanatomy, *([b.unterhalb] if b.unterhalb else [])] if n not in namen]
    assert fehlen == []
