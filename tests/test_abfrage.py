"""Quiz: erwartete Muskeln je Knochenpunkt (`abfrage` in strukturen.json) und die Quelle für „peroneus“."""

import json
from pathlib import Path

import pytest

WURZEL = Path(__file__).resolve().parents[1]
STRUKTUREN = WURZEL / "app" / "data" / "strukturen.json"


@pytest.fixture(scope="module")
def muskeln():
    from pipeline.muskeln import lade_muskeln

    return lade_muskeln(WURZEL / "content" / "muskeln.toml")


@pytest.fixture
def ergebnis(inhalte, muskeln, zf):
    from pipeline.abfrage import punkt_abfrage

    return punkt_abfrage(inhalte.punkte, muskeln, zf)


@pytest.fixture(scope="module")
def daten():
    return json.loads(STRUKTUREN.read_text(encoding="utf-8"))


def test_tuberositas_tibiae_quadriceps(ergebnis):
    assert ergebnis["tuberositas-tibiae"] == {
        "A": ["rectus-femoris-r", "vastus-medialis-r", "vastus-lateralis-r", "vastus-intermedius-r"]
    }


def test_spina_iliaca_anterior_inferior(ergebnis):
    assert ergebnis["spina-iliaca-anterior-inferior"] == {"U": ["rectus-femoris-r"]}


def test_linker_zwilling_hat_linke_muskeln(ergebnis):
    assert ergebnis["tuberositas-tibiae-l"]["A"][0] == "rectus-femoris-l"


def test_femur_tabelle_ohne_abfrage(ergebnis):
    assert "trochanter-minor" not in ergebnis


def test_unbekannter_muskel_bricht_ab(inhalte, muskeln, zf):
    from pipeline.abfrage import punkt_abfrage

    rechts_ohne_rectus = [m for m in muskeln if m.id != "rectus-femoris-r"]
    with pytest.raises(ValueError, match="kein Muskel.*Rectus femoris"):
        punkt_abfrage(inhalte.punkte, rechts_ohne_rectus, zf)


def test_jede_kartenzeile_hat_ihre_abfrage(daten, inhalte):
    femur_tabelle = {p.id for p in inhalte.punkte if p.femur_tabelle}
    muskel_seite = {s["id"]: s.get("seite") for s in daten["strukturen"] if s["typ"] == "muskel"}
    geprueft = 0
    for s in daten["strukturen"]:
        if s["typ"] != "punkt" or s["id"] in femur_tabelle:
            continue
        arten = {art for art in ("U", "A") if any(z.startswith(f"**{art}:**") for z in s["kern"])}
        assert set(s.get("abfrage", {})) == arten, s["id"]
        for ids in s.get("abfrage", {}).values():
            assert ids, s["id"]
            for kennung in ids:
                assert muskel_seite.get(kennung) == (s.get("seite") or "rechts"), (s["id"], kennung)
        geprueft += bool(arten)
    assert geprueft >= 50


def test_femur_tabelle_punkte_ohne_abfrage_in_den_daten(daten, inhalte):
    femur_tabelle = {p.id for p in inhalte.punkte if p.femur_tabelle}
    assert femur_tabelle
    assert not [s["id"] for s in daten["strukturen"] if s["id"] in femur_tabelle and "abfrage" in s]


def test_quelle_peroneus(daten):
    quelle = daten["quellen"]["wikipedia-nervus-fibularis-communis"]
    assert quelle["url"] == "https://de.wikipedia.org/wiki/Nervus_fibularis_communis"
    assert quelle["titel"] == "Wikipedia: Nervus fibularis communis"


def test_tuberculum_majus_zeigt_die_drei_ansatzmuskeln(ergebnis):
    assert ergebnis["tuberculum-majus"] == {"A": ["supraspinatus-r", "infraspinatus-r", "teres-minor-r"]}
    assert ergebnis["tuberculum-majus-l"]["A"] == ["supraspinatus-l", "infraspinatus-l", "teres-minor-l"]


def test_acromion_ursprung_und_ansatz_aus_3b(ergebnis):
    assert ergebnis["acromion"] == {"U": ["deltoideus-acromialis-r"], "A": ["trapezius-transversa-r"]}
