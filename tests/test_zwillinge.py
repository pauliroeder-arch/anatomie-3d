"""Linke Zwillinge: aus jedem rechten Eintrag entsteht ein linker (Spec 2026-12-08-linkes-bein-design.md)."""

from dataclasses import replace

import pytest

from pipeline.inhalte import Punkt, baue_strukturen, lade_inhalte, pruefe
from pipeline.zwillinge import links_id, mit_zwillingen

WIRBEL_TH12_L4 = ["vertebra-th12", "vertebra-l1", "vertebra-l2", "vertebra-l3", "vertebra-l4"]


def _nach_id(eintraege):
    return {e.id: e for e in eintraege}


def _folgen_dem_original(eintraege):
    for i, e in enumerate(eintraege):
        if e.zwilling_von:
            assert i > 0 and eintraege[i - 1].id == e.zwilling_von, e.id


def test_links_id():
    assert links_id("femur-r") == "femur-l"
    assert links_id("os-metatarsi-1-r") == "os-metatarsi-1-l"
    assert links_id("vertebra-l3") == "vertebra-l3"
    assert links_id("os-sacrum") == "os-sacrum"


def test_knochen_zwillinge(inhalte_roh):
    z = mit_zwillingen(inhalte_roh)
    erwartet = sum(2 if k.id.endswith("-r") else 1 for k in inhalte_roh.knochen)
    assert len(z.knochen) == erwartet and len({k.zanatomy for k in z.knochen}) == erwartet
    k = _nach_id(z.knochen)
    links, rechts = k["femur-l"], k["femur-r"]
    assert links.zanatomy == "Femur.l" and links.seite == "links" and links.zwilling_von == "femur-r"
    assert rechts.seite == "rechts" and rechts.zwilling_von == ""
    # Alle Inhalte gleich: Latein, Deutsch, Region, Merke, Suchbegriffe …
    assert replace(links, id="femur-r", zanatomy="Femur.r", seite="rechts", zwilling_von="") == rechts
    assert k["vertebra-l3"].seite == "" and "vertebra-l3-l" not in k
    for liste in (z.knochen, z.teile, z.punkte, z.gelenke):
        _folgen_dem_original(liste)
    # Die Eingabe bleibt unverändert.
    assert not any(x.seite for x in inhalte_roh.knochen)


def test_knochen_ohne_rechten_zanatomy_namen(inhalte_roh):
    kaputt = replace(inhalte_roh, knochen=[
        replace(k, zanatomy="Femur") if k.id == "femur-r" else k for k in inhalte_roh.knochen])
    with pytest.raises(ValueError, match="femur-r"):
        mit_zwillingen(kaputt)


def test_teil_und_punkt_zwillinge(inhalte_roh):
    z = mit_zwillingen(inhalte_roh)
    k, t, p = _nach_id(z.knochen), _nach_id(z.teile), _nach_id(z.punkte)
    assert len(z.teile) == 2 * len(inhalte_roh.teile)
    assert len(z.punkte) == len(inhalte_roh.punkte) + sum(not x.mittig for x in inhalte_roh.punkte)
    assert k["os-coxae-l"].teile == ["os-ilium-l", "os-ischii-l", "os-pubis-l"]
    assert k["os-coxae-r"].teile == ["os-ilium", "os-ischii", "os-pubis"]
    ilium = t["os-ilium-l"]
    assert ilium.knochen == "os-coxae-l" and ilium.anker == [{"spiegel": "os-ilium"}]
    assert ilium.seite == "links" and t["os-ilium"].seite == "rechts"
    crista, original = p["crista-iliaca-l"], p["crista-iliaca"]
    assert crista.knochen == ["os-coxae-l"] and crista.teil == "os-ilium-l"
    assert crista.anker == [{"spiegel": "crista-iliaca"}] * len(original.anker)
    assert (crista.latein, crista.deutsch, crista.form, crista.tastbar) == (
        original.latein, original.deutsch, original.form, original.tastbar)
    assert p["seitenflaechen-wirbelkoerper-th12-l4-l"].knochen == WIRBEL_TH12_L4
    originale = {**t, **p}
    for e in [*z.teile, *z.punkte]:
        if e.zwilling_von:
            assert e.status == originale[e.zwilling_von].status_links and e.status_links == "", e.id


def test_gelenk_zwillinge(inhalte_roh):
    z = mit_zwillingen(inhalte_roh)
    g = _nach_id(z.gelenke)
    rechts_gelenke = [x for x in inhalte_roh.gelenke
                      if any(k.endswith("-r") for s in x.seiten for k in s) and not any(k.endswith("-l") for s in x.seiten for k in s)]
    assert sum(bool(x.zwilling_von) for x in z.gelenke) == len(rechts_gelenke) >= 27
    links, rechts = g["hueftgelenk-l"], g["hueftgelenk"]
    assert links.seiten == [["os-coxae-l"], ["femur-l"]] and links.zwilling_von == "hueftgelenk"
    assert (links.latein, links.deutsch, links.quellen) == (rechts.latein, rechts.deutsch, rechts.quellen)
    for einfach in ("isg", "symphyse", "art-sacrococcygea", "zwischenwirbel-l3-l4"):
        assert einfach in g and f"{einfach}-l" not in g


def test_mittig_ohne_zwilling(inhalte_roh):
    promontorium = Punkt(id="promontorium", latein="Promontorium", knochen=["os-sacrum"], form="punkt",
                         anker=[{"merkmal": "Promontory"}], status="geprüft", mittig=True)
    z = mit_zwillingen(replace(inhalte_roh, punkte=[*inhalte_roh.punkte, promontorium]))
    p = _nach_id(z.punkte)
    assert "promontorium-l" not in p and p["promontorium"].seite == ""
    assert len(z.punkte) == len(inhalte_roh.punkte) + sum(not x.mittig for x in inhalte_roh.punkte) + 1


@pytest.mark.parametrize("art, feld", [
    ("punkt", "seite"), ("teil", "zwilling_von"), ("knochen", "seite"), ("gelenk", "zwilling_von")])
def test_erzeugte_felder_verboten(tmp_path, art, feld):
    pfad = tmp_path / "k.toml"
    pfad.write_text(f'[[{art}]]\nid = "x"\n{feld} = "links"\n', encoding="utf-8")
    with pytest.raises(ValueError, match=f"{feld}.*wird erzeugt"):
        lade_inhalte(pfad)


def test_pruefe_status_links(inhalte, zf):
    p0, zwilling = inhalte.punkte[0], inhalte.punkte[1]
    assert not p0.zwilling_von and not p0.mittig and zwilling.zwilling_von == p0.id

    def meldungen(*punkte):
        return pruefe(replace(inhalte, punkte=[*punkte, *inhalte.punkte[len(punkte):]]), zf)

    assert any(p0.id in f and "status_links" in f for f in meldungen(replace(p0, status_links="")))
    assert any(p0.id in f and "status_links" in f for f in meldungen(replace(p0, status_links="vielleicht")))
    assert any(p0.id in f and "mittig" in f for f in meldungen(replace(p0, mittig=True)))
    # Spiegel-Anker nur am Zwilling, und nur auf sein eigenes Original.
    assert any(p0.id in f and "Spiegel-Anker" in f for f in meldungen(replace(p0, anker=[{"spiegel": p0.id}])))
    falsch = replace(zwilling, anker=[{"spiegel": "gibt-es-nicht"}])
    assert any(zwilling.id in f and "Spiegel-Anker" in f for f in meldungen(p0, falsch))
    t0 = inhalte.teile[0]
    ohne = replace(inhalte, teile=[replace(t0, status_links=""), *inhalte.teile[1:]])
    assert any(t0.id in f and "status_links" in f for f in pruefe(ohne, zf))


def test_linker_punkt_erst_nach_pruefung(inhalte_roh, zf):
    def baue(status_links):
        roh = replace(inhalte_roh, punkte=[
            replace(p, status="geprüft", status_links=status_links) if p.id == "trochanter-major" else p
            for p in inhalte_roh.punkte])
        anker = {"trochanter-major": [[-0.1, 0, 0]], "trochanter-major-l": [[0.1, 0, 0]]}
        return {x["id"]: x for x in baue_strukturen(mit_zwillingen(roh), zf, anker)["strukturen"]}

    s = baue("ungeprüft")
    assert "trochanter-major" in s and "trochanter-major-l" not in s
    s = baue("geprüft")
    links = s["trochanter-major-l"]
    assert links["seite"] == "links" and links["knochen"] == ["femur-l"] and links["anker"] == [[0.1, 0, 0]]
    assert s["trochanter-major"]["seite"] == "rechts"


def test_seite_in_strukturen(inhalte, zf):
    anker = {i: [[0, 0, 0]] for i in ("os-ilium-l", "os-ischii-l", "os-pubis-l", "crista-iliaca", "crista-iliaca-l")}
    s = {x["id"]: x for x in baue_strukturen(inhalte, zf, anker)["strukturen"]}
    assert s["femur-r"]["seite"] == "rechts" and s["femur-l"]["seite"] == "links"
    assert "seite" not in s["vertebra-l3"]
    assert s["os-coxae-l"]["listen"][0] == {"titel": "Teile", "ids": ["os-ilium-l", "os-ischii-l", "os-pubis-l"]}
    assert s["os-ilium-l"]["seite"] == "links" and s["os-ilium-l"]["knochen"] == ["os-coxae-l"]
    assert s["os-ilium-l"]["listen"] == [{"titel": "Knochenpunkte", "ids": ["crista-iliaca-l"]}]
    assert s["crista-iliaca"]["seite"] == "rechts" and s["crista-iliaca-l"]["seite"] == "links"


def test_gelenkzeile_links(inhalte, zf):
    s = {x["id"]: x for x in baue_strukturen(inhalte, zf, anker={})["strukturen"]}
    assert s["femur-l"]["kern"][0] == "**Gelenke:** Hüftgelenk (mit Os coxae); Kniegelenk (mit Tibia, Patella)"
    assert "Symphyse (mit Os coxae rechts)" in s["os-coxae-l"]["kern"][0]
    assert "Symphyse (mit Os coxae links)" in s["os-coxae-r"]["kern"][0]
