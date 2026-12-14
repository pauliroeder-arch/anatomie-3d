"""Inhalte der Organebene: content/organe.toml gegen Abschnitt 7 der Zusammenfassung, Strukturen nach Schnittstelle."""

from dataclasses import replace
from pathlib import Path

import pytest

WURZEL = Path(__file__).resolve().parents[1]
ORGANE = WURZEL / "content" / "organe.toml"


@pytest.fixture(scope="module")
def organe():
    from pipeline.organe import lade_organe

    return lade_organe(ORGANE)


@pytest.fixture(scope="module")
def strukturen(organe):
    from pipeline.organe import organ_strukturen

    return {s["id"]: s for s in organ_strukturen(organe)}


def test_zwillinge_und_unpaarige(organe):
    paarig = [o for o in organe if o.paarig and not o.zwilling_von]
    assert {o.id for o in paarig} == {"ren-r", "glandula-suprarenalis-r", "ureter-r", "glandula-vesiculosa-r"}
    for o in paarig:
        assert o.seite == "rechts" and all(n.endswith(".r") for n in o.zanatomy)
    links = {o.id: o for o in organe if o.zwilling_von}
    assert set(links) == {"ren-l", "glandula-suprarenalis-l", "ureter-l", "glandula-vesiculosa-l"}
    assert links["ren-l"].zanatomy == ["Kidney.l"] and links["ren-l"].seite == "links"
    assert links["ureter-l"].kurve and links["ren-l"].zwilling_von == "ren-r"
    for o in organe:
        if not o.paarig:
            assert o.seite == "" and not o.id.endswith(("-r", "-l")) and not o.zwilling_von
    ids = [o.id for o in organe]
    assert len(ids) == len(set(ids)) == 27 + 4


def test_inhalt_der_spec(organe):
    nach_id = {o.id: o for o in organe}
    assert nach_id["cor"].zanatomy == ["Right atrium", "Left atrium", "Right ventricle", "Left ventricle"]
    assert len(nach_id["pulmo-dexter"].zanatomy) == 3 and len(nach_id["pulmo-sinister"].zanatomy) == 2
    assert {o.id for o in organe if o.kurve} == {"oesophagus", "intestinum-tenue", "ureter-r", "ureter-l"}
    assert nach_id["intestinum-tenue"].zanatomy == ["Jejunum"]
    assert [o.id for o in organe if o.durchsichtig] == ["pleura"]
    colon = [o for o in organe if o.id.startswith("colon-")]
    assert [o.id for o in colon] == ["colon-ascendens", "colon-transversum", "colon-descendens", "colon-sigmoideum"]
    assert all({"Colon", "Dickdarm"} <= set(o.suchbegriffe) for o in colon)
    ohne = [o.id for o in organe if not o.zanatomy]
    assert ohne == ["caecum", "rectum"]
    assert all(nach_id[i].hinweis == "Im 3D-Modell nicht enthalten (fehlt in der Modellquelle)." for i in ohne)


def test_alle_angaben_stehen_in_der_zusammenfassung(organe, zf):
    from pipeline.organe import SYSTEME, pruefe_organe

    assert pruefe_organe(organe, zf) == []
    assert {o.system for o in organe} == set(SYSTEME)


def test_keine_angabe_steht_nicht_auf_der_karte(organe):
    for o in organe:
        for zeile in [*o.karte, *o.mehr]:
            assert not zeile["text"].startswith("keine Angabe in den Quellen")


@pytest.mark.parametrize("aendere, meldung", [
    (lambda o: replace(o, karte=[{"titel": "Lage", "text": "im linken Zeh"}]), "Karte"),
    (lambda o: replace(o, latein="Cor magnum"), "lateinischer Name"),
    (lambda o: replace(o, deutsch="Hertz"), "deutscher Name"),
    (lambda o: replace(o, system="Kopf"), "System"),
    (lambda o: replace(o, zanatomy=[], hinweis=""), "Hinweis"),
    (lambda o: replace(o, id="Cor"), "ID"),
    (lambda o: replace(o, id="cor-r"), "ID"),
    (lambda o: replace(o, paarig=True), "paarig"),
])
def test_pruefung_meldet_verstoesse(organe, zf, aendere, meldung):
    from pipeline.organe import pruefe_organe

    cor = next(o for o in organe if o.id == "cor")
    fehler = pruefe_organe([aendere(cor)], zf)
    assert fehler and any(meldung in f for f in fehler)


def test_unbekanntes_feld_und_abschnitt(tmp_path):
    from pipeline.organe import lade_organe

    (tmp_path / "a.toml").write_text('[[organ]]\nid = "x"\nfarbe = "rot"\n', encoding="utf-8")
    with pytest.raises(ValueError, match="unbekanntes Feld"):
        lade_organe(tmp_path / "a.toml")
    (tmp_path / "b.toml").write_text('[[orga]]\nid = "x"\n', encoding="utf-8")
    with pytest.raises(ValueError, match="unbekannter Abschnitt"):
        lade_organe(tmp_path / "b.toml")


def test_strukturen_nach_schnittstelle(strukturen):
    assert len(strukturen) == 31  # 29 mit 3D (25 + 4 linke Zwillinge) und Caecum, Rectum
    cor = strukturen["cor"]
    assert cor["typ"] == "organ" and cor["system"] == "Brustraum" and "seite" not in cor
    assert cor["latein"] == "Cor" and cor["deutsch"] == "Herz"
    assert cor["quellen"] == ["zusammenfassung"] and "durchsichtig" not in cor
    assert cor["karte"][0].startswith("**Lage:** im mittleren Mediastinum")
    assert strukturen["pleura"]["durchsichtig"] is True
    assert strukturen["ren-r"]["seite"] == "rechts" and strukturen["ren-l"]["seite"] == "links"
    assert strukturen["ren-l"]["latein"] == "Ren" and strukturen["ren-l"]["system"] == "Harnorgane"
    assert strukturen["pulmo-dexter"]["mehr"][0].startswith("**Aufbau:**")
    for s in strukturen.values():
        assert s["suchbegriffe"] is not None and isinstance(s["suchbegriffe"], list)


def test_organe_ohne_modell_haben_einen_hinweis(strukturen):
    for i in ("caecum", "rectum"):
        assert "nicht enthalten" in strukturen[i]["hinweis"]
        assert strukturen[i]["karte"]
    assert strukturen["hepar"]["hinweis"] == ""


def test_organ_ohne_modell_und_ohne_hinweis_erscheint_nicht(organe):
    from pipeline.organe import organ_strukturen

    stumm = replace(next(o for o in organe if o.id == "cor"), zanatomy=[], hinweis="")
    assert organ_strukturen([stumm]) == []
