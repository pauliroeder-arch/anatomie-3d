import pytest

from pipeline.zusammenfassung import normal


def test_normal():
    assert normal("**CCD-Winkel** (Hals zu Schaft):  ca. **125°**") == "CCD-Winkel (Hals zu Schaft): ca. 125°"
    assert normal("Fossa intercondylaris\\*") == "Fossa intercondylaris*"


def test_femur_tabelle(zf):
    (t,) = zf.tabellen("Femur: Knochenpunkte und was dort ansetzt")
    assert t.kopf == ["Knochenpunkt", "Muskel / Band"]
    assert ["Trochanter minor", "A: Iliopsoas"] in t.zeilen


def test_neue_tabellen(zf):
    namen, gelenke = zf.tabellen("Namen und Gelenkpartner (für die 3D-App ergänzt)")
    assert namen.kopf == ["Latein", "Deutsch", "Quelle"] and gelenke.kopf[0] == "Gelenk"


def test_enthaelt(zf):
    assert zf.enthaelt("Gleitet bei Beugung 5–7 cm nach distal.")
    assert not zf.enthaelt("Gleitet bei Beugung 10 cm nach distal.")


def test_enthaelt_wort(zf):
    assert zf.enthaelt_wort("Trochlea tali")
    # steht nur als Anfang von „Ossa metatarsi II–IV“: als Teilstring da, als Wort nicht
    assert zf.enthaelt("Ossa metatarsi I") and not zf.enthaelt_wort("Ossa metatarsi I")
    assert zf.enthaelt_wort("Fossa intercondylaris")  # im Text: „Fossa intercondylaris\*“
    assert not zf.enthaelt_wort("")


def test_fundstellen(zf):
    (zeile,) = zf.fundstellen("Gleitet bei Beugung 5–7 cm nach distal.")
    assert normal(zeile).startswith("- Facies articularis patellae.")
    assert zf.fundstellen("Gleitet bei Beugung 10 cm nach distal.") == []


def test_leerer_satz_steht_nicht_drin(zf):
    assert not zf.enthaelt("")
    assert not zf.enthaelt(" **  ** ")


def test_unbekannte_ueberschrift(zf):
    with pytest.raises(KeyError, match="Gibt es nicht"):
        zf.tabellen("Gibt es nicht")
