"""Klinik-Zeilen der Karten: nur aus Abschnitt 8 der Zusammenfassung, wörtlich, Namen wie in der App."""

import json
from pathlib import Path

import pytest

from pipeline.klinik import _tabelle, bilder, klinik_zeilen, mit_klinik
from pipeline.muskeln import lade_muskeln
from pipeline.zusammenfassung import Zusammenfassung, normal

WURZEL = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="module")
def muskeln():
    return lade_muskeln(WURZEL / "content" / "muskeln.toml")


@pytest.fixture(scope="module")
def strukturen():
    return json.loads((WURZEL / "app" / "data" / "strukturen.json").read_text(encoding="utf-8"))["strukturen"]


@pytest.fixture(scope="module")
def klinik(zf, muskeln, strukturen):
    return klinik_zeilen(zf, muskeln, strukturen)


def _abschnitt8(zf):
    text = zf.text
    return normal(text[text.index("## 8. Klinik für die Prüfung"):])


def test_alles_zugeordnet_und_wörtlich(klinik):
    assert klinik.fehler == []
    assert klinik.offen == []


def test_zeilen_stehen_nur_in_abschnitt_8(zf, klinik):
    abschnitt = _abschnitt8(zf)
    assert klinik.zeilen
    for ids in klinik.zeilen.values():
        for zeile in ids:
            marke, text = zeile.split(":** ", 1)
            assert marke in ("**Klinik", "**Lähmungsbild")
            assert text in abschnitt, zeile


def test_muskeln_und_nerven_aus_8c(klinik):
    assert klinik.zeilen["psoas-major-r"] == klinik.zeilen["iliacus-r"]  # Oberbegriff Iliopsoas nennt beide Zeilen
    assert klinik.zeilen["gluteus-medius-l"] == klinik.zeilen["gluteus-minimus-l"]  # „A / B“
    assert klinik.zeilen["quadratus-plantae-r"][0].startswith("**Klinik:** Hypertrophie")
    fib = klinik.zeilen["n-fibularis-communis-r"]
    assert fib[0].startswith("**Klinik:** Druck am Fibulaköpfchen") and fib[1] == "**Lähmungsbild:** Fallfuß / Steppergang"
    assert klinik.zeilen["n-gluteus-superior-l"][1:] == ["**Lähmungsbild:** Trendelenburg-Zeichen",
                                                         "**Lähmungsbild:** Duchenne-Hinken"]
    assert "n-obturatorius-r" in klinik.zeilen and not any(z.startswith("**Lähmungsbild") for z in klinik.zeilen["n-obturatorius-r"])


def test_verletzungen_aus_8b(klinik):
    for i in ("lig-cruciatum-anterius-r", "lig-cruciatum-posterius-l", "meniscus-medialis-r", "tendo-calcaneus-l", "collum-femoris"):
        assert klinik.zeilen[i][0].startswith("**Klinik:** "), i
    assert klinik.zeilen["tendo-calcaneus-r"][0].startswith("**Klinik:** Achillessehnenruptur:")
    assert klinik.zeilen["supraspinatus-r"][0].startswith("**Klinik:** Rotatorenmanschettenruptur:")


def test_jedes_lähmungsbild_der_nerventabelle_steht_in_8a(zf):
    namen = set(bilder(zf))
    assert {"Trendelenburg-Zeichen", "Fallfuß / Steppergang", "Fallhand", "Schwurhand"} <= namen
    for z in _tabelle(zf, "Klinik: Nerven"):
        for bild in (b.strip() for b in z["Lähmungsbild"].split(";") if b.strip()):
            assert bild in namen, bild


def test_unbekannter_name_wird_gemeldet_nicht_geraten(tmp_path, zf, muskeln, strukturen):
    pfad = tmp_path / "zf.md"
    pfad.write_text(zf.text.replace("| **N. femoralis** |", "| **N. femoralis dubius** |", 1), encoding="utf-8")
    ergebnis = klinik_zeilen(Zusammenfassung(pfad), muskeln, strukturen)
    assert "N. femoralis dubius" in ergebnis.offen
    assert "n-femoralis-r" not in {i for i, z in ergebnis.zeilen.items() if any("Femoralislähmung" in x for x in z)}


def test_mit_klinik_haengt_an_mehr(klinik):
    s = [{"id": "gracilis-r", "mehr": ["**Gruppe:** x"]}, {"id": "ohne", "mehr": []}]
    assert mit_klinik(s, klinik) == 1
    assert s[0]["mehr"][0] == "**Gruppe:** x" and s[0]["mehr"][1].startswith("**Klinik:** Risse der Adduktorengruppe")
    assert s[1]["mehr"] == []
