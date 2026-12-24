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
    mittig = [b for b in baender if b.mittig]
    assert len(mittig) == 11 and all(not b.zwilling_von and not b.seite for b in mittig)
    rechts = [b for b in baender if not b.zwilling_von and not b.mittig]
    links = [b for b in baender if b.zwilling_von]
    assert len(rechts) == len(links)
    assert len(baender) == 2 * len(rechts) + 11
    for b in links:
        assert b.id.endswith("-l") and b.seite == "links"
        if b.id == "lig-capitis-costae-intraarticulare-l":  # dort heißt links wie rechts, nur ohne Endung
            assert b.zanatomy == ["Intra-articular ligament of head of rib"]
        elif b.id != "lig-laterale-temporomandibularis-l":  # dort sind die Seiten in Z-Anatomy vertauscht
            assert all(n.endswith(".l") for n in b.zanatomy)
    patellae = next(b for b in links if b.id == "lig-patellae-l")
    assert patellae.unterhalb == "Patella.l"
    assert patellae.zwilling_von == "lig-patellae-r"


def test_alle_angaben_stehen_in_der_zusammenfassung(baender, zf):
    from pipeline.baender import GRUPPEN, pruefe_baender
    from pipeline.zusammenfassung import normal

    assert pruefe_baender(baender, zf) == []
    abschnitt = normal("\n".join(zf._abschnitt("1. Ebenen des Modells")))
    for gruppe in GRUPPEN[:6]:  # Abschnitt 1 beschreibt nur die Ebene 2 des Beins; alles andere steht in 2c bis 2f
        assert f"{gruppe}:" in abschnitt


@pytest.mark.parametrize(
    ("aenderung", "stichwort"),
    [
        ({"latein": "Lig. erfundenum", "beleg": ""}, "lateinischer Name"),
        ({"karte": [{"titel": "Im Skript", "text": "steht nirgends im Skript"}]}, "Karte"),
        ({"gruppe": "Nirgendwo"}, "Gruppe"),
        ({"art": "knochen"}, "Art"),
        ({"unterhalb": "Patella.r", "zanatomy": ["Fibular collateral ligament.r", "Patella.r"]}, "unterhalb"),
        ({"deutsch": "Quatschband"}, "deutscher Name"),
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
    assert "**Ursprung von:** M. gluteus maximus, M. biceps femoris, Caput longum" in _zeilen(k)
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
    assert "**Ansatz von:** M. rectus femoris, M. vastus medialis, M. vastus lateralis, M. vastus intermedius" in _zeilen(k)
    assert k["listen"] == [{"titel": "Zur Kapsel", "ids": ["capsula-genus-l"], "offen": True}, {"titel": "Muskeln", "ids": [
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


def test_mittiges_band_hat_keinen_zwilling(zf):
    from pipeline.baender import Band, _zwillinge, pruefe_baender

    b = Band(id="lig-nuchae", latein="Lig. nuchae", gruppe="Wirbelsäule", zanatomy=["Nuchal ligament"], mittig=True)
    assert _zwillinge(b) == [b] and b.seite == ""
    assert pruefe_baender([b], zf) == []
    assert any("ohne Seitenendung" in f for f in pruefe_baender([replace(b, id="lig-nuchae-r")], zf))
    # kein „.r“-Zwang bei mittigen Bändern, bei paarigen schon
    assert any("der Zwilling fehlt" in f for f in pruefe_baender([replace(b, mittig=False, id="lig-nuchae-r")], zf))


def test_neue_gruppen_sind_erlaubt():
    from pipeline.baender import GRUPPEN

    assert {"Schulter", "Ellenbogen", "Hand", "Wirbelsäule", "Brustkorb"} <= set(GRUPPEN)


def test_mittig_muss_ein_wahrheitswert_sein(tmp_path):
    from pipeline.baender import lade_baender

    pfad = tmp_path / "b.toml"
    pfad.write_text('[[band]]\nid = "x"\nmittig = "ja"\n', encoding="utf-8")
    with pytest.raises(ValueError, match="falschen Typ"):
        lade_baender(pfad)


def test_karte_unpaariges_band(karten):
    k = karten["lig-nuchae"]
    assert "seite" not in k and k["region"] == "Wirbelsäule"
    assert "**Ursprung von:** M. trapezius, Pars descendens, M. rhomboideus minor" in _zeilen(k)
    assert {"trapezius-descendens-r", "trapezius-descendens-l"} <= set(k["listen"][0]["ids"])
    assert not any(i.endswith("-l") for i in karten if i.startswith(("lig-nuchae", "disci-")))


def test_bandscheiben_sind_eine_struktur(baender, karten):
    b = next(b for b in baender if b.id == "disci-intervertebrales")
    assert len(b.zanatomy) == 23 and b.art == "faserknorpel" and b.mittig
    assert b.zanatomy[0] == "Intervertebral disc C2-C3" and b.zanatomy[-1] == "Intervertebral disc L5-S1"
    assert "**Zahl:** 23 Stück, von C2/C3 bis L5/S1" in _zeilen(karten["disci-intervertebrales"])


def test_gleichnamige_baender_von_arm_und_bein_sind_unterscheidbar(baender):
    latein = [b.latein for b in baender if not b.zwilling_von]
    assert len(latein) == len(set(latein))
    assert "Lig. collaterale ulnare (Ellenbogen)" in latein and "Lig. collaterale carpi ulnare" in latein


def test_muskeln_nur_am_richtigen_band(karten):
    """Unterarm- und Unterschenkelmembran nicht verwechseln; „zwischen Lig. … und …“ ist nur eine Lage."""
    bein = karten["membrana-interossea-cruris-r"]["listen"][0]["ids"]
    assert bein == ["tibialis-anterior-r", "extensor-hallucis-longus-r", "extensor-digitorum-longus-r",
                    "fibularis-tertius-r", "tibialis-posterior-r", "flexor-hallucis-longus-r"]
    assert "flexor-pollicis-longus-r" in karten["membrana-interossea-antebrachii-r"]["listen"][0]["ids"]
    assert karten["lig-costoclaviculare-r"]["listen"] == []


def test_ausnahmen_stehen_in_den_muskeltabellen(baender, zf):
    from pipeline.muskeln import muskelzeilen

    zellen = [t for z in muskelzeilen(zf).values() for t in (z.zellen["U"], z.zellen["A"])]
    for b in baender:
        for stelle in b.nicht:
            assert any(stelle in t for t in zellen), f"{b.id}: „{stelle}“ kommt in keiner Zelle vor"


# ---------------------------------------------------------------- Bänder und Gelenkkapsel

def _nach_id(baender):
    return {b.id: b for b in baender}


def test_kapsel_angaben_sind_in_ordnung(baender):
    from pipeline.baender import pruefe_kapseln

    assert pruefe_kapseln(baender) == []


@pytest.mark.parametrize(
    ("aenderung", "stichwort"),
    [
        ({"kapsel": "dazwischen"}, "„dazwischen“"),
        ({"kapseln": ["capsula-erfunden-r"]}, "gibt es nicht"),
        ({"kapseln": ["meniscus-medialis-r"]}, "keine Gelenkkapsel"),
        ({"kapseln": ["capsula-genus-r", "capsula-genus-r"]}, "doppelt"),
        ({"kapseln": ["capsula-genus-l"]}, "andere Seite"),
        ({"kapsel": ""}, "ohne „kapsel“"),
        ({"karte": []}, "Zeile „Kapsel“"),
    ],
)
def test_falsche_kapsel_angaben_werden_gemeldet(baender, aenderung, stichwort):
    from pipeline.baender import pruefe_kapseln

    neu = [replace(b, **aenderung) if b.id == "lig-collaterale-tibiale-r" else b for b in baender]
    fehler = pruefe_kapseln(neu)
    assert len(fehler) == 1, fehler
    assert stichwort in fehler[0] and fehler[0].startswith("lig-collaterale-tibiale-r")


def test_band_ohne_kapsel_im_modell_ist_erlaubt(baender):
    """Für Sprunggelenke, Rippen und Co. hat die Vorlage keine Kapsel: Einordnung ja, Verweis nein."""
    b = _nach_id(baender)["lig-deltoideum-r"]
    assert b.kapsel == "verwachsen" and b.kapseln == []


def test_kapseln_links_gespiegelt(baender):
    nach_id = _nach_id(baender)
    assert nach_id["lig-collaterale-tibiale-l"].kapseln == ["capsula-genus-l"]
    for b in baender:
        if b.zwilling_von:
            rechts = nach_id[b.zwilling_von]
            assert b.kapsel == rechts.kapsel
            assert b.kapseln == [k.removesuffix("-r") + "-l" for k in rechts.kapseln]


def test_einordnung_am_knie(baender, karten):
    """Belegt bei DocCheck „Kniegelenk“: Innenband verwachsen, Außenband nicht, Kreuzbänder in der Kapsel."""
    lage = {b.id: b.kapsel for b in baender}
    assert lage["lig-collaterale-tibiale-r"] == "verwachsen"
    assert lage["lig-collaterale-fibulare-r"] == "aussen"
    assert lage["lig-cruciatum-anterius-r"] == lage["lig-cruciatum-posterius-r"] == "innen"
    assert lage["meniscus-medialis-r"] == lage["meniscus-lateralis-r"] == "verwachsen"
    k = karten["lig-collaterale-fibulare-l"]
    assert (k["kapsel"], k["kapseln"]) == ("aussen", ["capsula-genus-l"])
    assert "**Kapsel:** liegt außerhalb; weder mit der Kapsel noch mit dem Außenmeniskus verwachsen" in k["kern"]


def test_ohne_beleg_keine_angabe(karten):
    for kennung in ("lig-collaterale-ulnare-ellenbogen-r", "labrum-glenoidale-r", "lig-coracoclaviculare-r"):
        assert "kapsel" not in karten[kennung] and "kapseln" not in karten[kennung]


def test_strittiges_wird_nicht_gefaerbt(karten):
    """Calcaneofibulare: nur in einer Bänderliste bei DC; Plantaraponeurose: strahlt nur vorne ein. Zeile ja, Farbe nein."""
    for kennung in ("lig-calcaneofibulare-r", "aponeurosis-plantaris-l"):
        k = karten[kennung]
        assert "kapsel" not in k and any(z.startswith("**Kapsel:**") for z in k["kern"] + k["mehr"])


def test_funktion_bleibt_neben_der_kapselzeile(karten):
    """Die mündliche Prüfung fragt nach der Funktion; „Kapsel“ ersetzt sie nicht."""
    for kennung in ("discus-articularis-sternoclavicularis-r", "lig-capitis-fibulae-anterius-r", "lig-capitis-fibulae-posterius-r",
                    "lig-talonaviculare-r", "lig-laterale-temporomandibularis-r", "lig-capitis-costae-intraarticulare-r"):
        assert any(z.startswith("**Funktion:**") for z in karten[kennung]["kern"]), kennung


def test_kapselzeile_steht_offen_auf_der_karte(baender, karten):
    """Wer die Karte öffnet, sieht die Kapsel ohne „mehr“."""
    for b in baender:
        if b.kapsel:
            assert sum(z.startswith("**Kapsel:**") for z in karten[b.id]["kern"]) == 1, b.id


def test_kapselkarte_fuehrt_zu_ihren_baendern(karten):
    listen = {l["titel"]: l["ids"] for l in karten["capsula-coxae-l"]["listen"]}
    assert listen["Verstärkt durch"] == [
        "lig-iliofemorale-l", "lig-pubofemorale-l", "lig-ischiofemorale-l", "zona-orbicularis-l", "lig-transversum-acetabuli-l"]
    assert listen["Innerhalb der Kapsel"] == ["lig-capitis-femoris-l"]
    assert karten["capsulae-interphalangeales-pedis-r"]["listen"] == []  # kein Band mit Beleg


def test_rippenknorpel_liegen_in_der_knochenebene():
    from pathlib import Path

    from pipeline.baender import lade_baender

    alle = lade_baender(Path(__file__).resolve().parents[1] / "content" / "baender.toml")
    knorpel = [b for b in alle if b.ebene == "knochen"]
    assert [b.id for b in knorpel] == [f"cartilago-costalis-{i}-{s}" for i in range(1, 11) for s in "rl"]
    assert {b.art for b in knorpel} == {"rippenknorpel"} == {b.art for b in alle if b.art == "rippenknorpel"}
    for b in knorpel:  # 1 bis 7 erreichen das Sternum selbst, 7 bis 10 bilden den Rippenbogen
        nr = int(b.id.split("-")[2])
        titel = {z["titel"]: z["text"] for z in b.karte}
        assert ("direkt zum Sternum" in titel["Verlauf"]) == (nr <= 7)
        assert ("Rippenbogen" in titel) == (nr >= 7)
