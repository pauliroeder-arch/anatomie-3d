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
    organe = [o for o in organe if not o.quelle]  # Rumpf; Kopf und Hals: test_kopf_und_hals_*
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
    assert {o.id for o in organe if o.kurve and o.ebene != "nerven"} == {"oesophagus", "intestinum-tenue", "ureter-r", "ureter-l"}
    assert nach_id["intestinum-tenue"].zanatomy == ["Jejunum"]
    assert [o.id for o in organe if o.durchsichtig] == ["pleura"]
    colon = [o for o in organe if o.id.startswith("colon-")]
    assert [o.id for o in colon] == ["colon-ascendens", "colon-transversum", "colon-descendens", "colon-sigmoideum"]
    assert all({"Colon", "Dickdarm"} <= set(o.suchbegriffe) for o in colon)
    ohne = [o.id for o in organe if not o.zanatomy and not o.bau]
    assert ohne == ["caecum", "rectum"]
    assert all(nach_id[i].hinweis == "Im 3D-Modell nicht enthalten (fehlt in der Modellquelle)." for i in ohne)


def test_alle_angaben_stehen_in_der_zusammenfassung(organe, zf):
    from pipeline.organe import SYSTEME, SYSTEME_RUMPF, lade_organ_quellen, pruefe_organe

    assert pruefe_organe(organe, zf, lade_organ_quellen(ORGANE)) == []
    assert {o.system for o in organe} == set(SYSTEME)
    assert {o.system for o in organe if not o.quelle} == set(SYSTEME_RUMPF)  # Rumpf: Abschnitt 7 der Zusammenfassung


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
    # 29 Rumpforgane mit 3D (25 + 4 linke Zwillinge), Caecum, Rectum, 15 Organe von Kopf und Hals (P5b) und
    # 9 Einträge des Nervensystems (Rückenmark, Conus, Cauda equina, Wurzeln, Spinalganglien; ebene „nerven“)
    assert len(strukturen) == 31 + 15 + 9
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


KOPF_HALS = ["larynx", "glandula-thyroidea", "pharynx", "cerebrum", "cerebellum", "truncus-encephali", "bulbus-oculi-r",
             "bulbus-oculi-l", "lingua", "glandula-parotidea-r", "glandula-parotidea-l", "glandula-submandibularis-r",
             "glandula-submandibularis-l", "glandula-sublingualis-r", "glandula-sublingualis-l"]


def test_kopf_und_hals_organe_stehen_ausserhalb_des_skripts(strukturen):
    """P5b: Quelle je Karte (nur DocCheck Flexikon oder de.wikipedia.org), Region Kopf oder Hals, nicht im Skript."""
    from pipeline.organe import lade_organ_quellen

    quellen = lade_organ_quellen(ORGANE)
    assert [i for i, s in strukturen.items() if s["region"] in ("Kopf", "Hals")] == KOPF_HALS
    for i in KOPF_HALS:
        s = strukturen[i]
        assert s["im_skript"] is False and s["quellen"] and all(q in quellen for q in s["quellen"]), i
        assert s["region"] == ("Hals" if i in ("larynx", "glandula-thyroidea", "pharynx") else "Kopf"), i
        assert s["karte"] and s["karte"][0].startswith("**Lage:**"), i
    assert strukturen["bulbus-oculi-l"]["seite"] == "links" and strukturen["bulbus-oculi-l"]["quellen"] == ["doccheck-bulbus-oculi"]
    assert strukturen["cerebrum"]["system"] == "Gehirn" and "seite" not in strukturen["cerebrum"]
    assert strukturen["cerebrum"]["hinweis"].startswith("Im 3D-Modell stark vereinfacht")


def test_kopf_und_hals_beidseits_und_zwillinge(organe):
    nach_id = {o.id: o for o in organe}
    cerebrum = nach_id["cerebrum"].zanatomy
    assert len(cerebrum) == 68 and sum(n.endswith(".l") for n in cerebrum) == 34 and not nach_id["cerebrum"].paarig
    assert all(n[:-2] + ".r" in cerebrum for n in cerebrum if n.endswith(".l"))
    kleinhirn = nach_id["cerebellum"].zanatomy
    assert "Culmen" in kleinhirn and "Culmen.l" not in kleinhirn  # Vermis ist unpaarig
    assert nach_id["glandula-parotidea-l"].zanatomy == ["Parotid gland.l"] and nach_id["glandula-parotidea-l"].zwilling_von == "glandula-parotidea-r"


def test_regeln_fuer_organe_ausserhalb_des_skripts(organe, zf):
    from pipeline.organe import lade_organ_quellen, pruefe_organe

    quellen = lade_organ_quellen(ORGANE)
    larynx = next(o for o in organe if o.id == "larynx")
    assert pruefe_organe([larynx], zf, quellen) == []
    for fehlerhaft, stichwort in (
        (replace(larynx, quelle="gibt-es-nicht"), "unbekannte Quelle"),
        (replace(larynx, region=""), "region"),
        (replace(larynx, system="Brustraum"), "System"),
        (replace(larynx, karte=[]), "Karte ist leer"),
    ):
        assert any(stichwort in f for f in pruefe_organe([fehlerhaft], zf, quellen)), stichwort
    fremd = {**quellen, "doccheck-larynx": {"titel": "x", "url": "https://example.org/larynx"}}
    assert any("nicht von" in f for f in pruefe_organe([larynx], zf, fremd))
    ohne_quelle = replace(larynx, quelle="")  # dann gilt die Zusammenfassung, und Larynx steht da nicht
    assert any("region nur zusammen mit quelle" in f for f in pruefe_organe([ohne_quelle], zf, quellen))


def test_halsteil_von_luft_und_speiseroehre(organe, strukturen, zf):
    """Regionsfilter „Kopf & Hals“: Rumpforgane mit Pars cervicalis zählen zusätzlich zum Hals (DocCheck: Trachea, Ösophagus)."""
    from pipeline.organe import pruefe_organe

    assert {i: s["auch_region"] for i, s in strukturen.items() if "auch_region" in s} == {"trachea": "Hals", "oesophagus": "Hals"}
    assert strukturen["trachea"]["region"] == strukturen["oesophagus"]["region"] == "Brustraum"
    falsch = replace(next(o for o in organe if o.id == "trachea"), auch_region="Bein")
    assert any("auch_region" in f for f in pruefe_organe([falsch], zf))


def test_lagekorrektur_der_schilddruese(organe, strukturen):
    """Nur die Schilddrüse ist verschoben, und die Karte sagt es."""
    from pipeline.organe import pruefe_organe

    assert {o.id: o.verschiebung_mm for o in organe if o.verschiebung_mm} == {"glandula-thyroidea": [0, -19, -3]}
    assert "nach unten gerückt" in strukturen["glandula-thyroidea"]["hinweis"]
    druese = next(o for o in organe if o.id == "glandula-thyroidea")
    for falsch in (replace(druese, verschiebung_mm=[0, -19]), replace(druese, verschiebung_mm=[0, -190, 0]), replace(druese, hinweis="")):
        assert any("verschiebung_mm" in f for f in pruefe_organe([falsch], None, {"doccheck-schilddruese": {"url": "https://flexikon.doccheck.com/x"}}))
