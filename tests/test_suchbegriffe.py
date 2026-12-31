"""Suchbegriffe: content/suchbegriffe.toml an die Strukturen hängen."""

from pathlib import Path

import pytest

from pipeline.suchbegriffe import Begriff, ergaenze_suchbegriffe, lade_suchbegriffe

WURZEL = Path(__file__).resolve().parents[1]


def struktur(kennung, latein="X"):
    return {"id": kennung, "latein": latein, "deutsch": "", "suchbegriffe": []}


def test_rechts_und_links_bekommen_den_begriff():
    strukturen = [struktur(k) for k in ("patella-r", "patella-l", "crista", "crista-l", "atlas")]
    assert ergaenze_suchbegriffe(strukturen, [Begriff(["patella-r", "crista", "atlas"], ["Kamm"], "DC X")]) == []
    assert [s["stichworte"] for s in strukturen] == [["Kamm"]] * 5
    assert all(s["suchbegriffe"] == [] for s in strukturen)  # Kurznamen aus den Inhaltsdateien


def test_alltagsbegriffe_stehen_getrennt_von_den_namen():
    strukturen = [struktur("patella-r"), struktur("patella-l")]
    assert ergaenze_suchbegriffe(strukturen, [Begriff(["patella-r"], ["Sturz"], "DC X", kein_name=True)]) == []
    assert all(s["alltag"] == ["Sturz"] and "stichworte" not in s and s["suchbegriffe"] == [] for s in strukturen)
    assert "schon" in ergaenze_suchbegriffe(strukturen, [Begriff(["patella-r"], ["Sturz"], "DC X")])[0]


def test_ungenaue_begriffe_stehen_getrennt_und_zaehlen_als_vorhanden():
    strukturen = [struktur("masseter-r"), struktur("masseter-l")]
    assert ergaenze_suchbegriffe(strukturen, [Begriff(["masseter-r"], ["Kaumuskel"], "DC X", nur_suche=True)]) == []
    assert all(s["sucheauch"] == ["Kaumuskel"] and "stichworte" not in s for s in strukturen)
    assert "schon" in ergaenze_suchbegriffe(strukturen, [Begriff(["masseter-r"], ["Kaumuskel"], "DC X")])[0]


def test_teile_stehen_getrennt_von_den_namen():
    strukturen = [struktur("larynx")]
    assert ergaenze_suchbegriffe(strukturen, [Begriff(["larynx"], ["Epiglottis"], "DC X", teil=True)]) == []
    assert strukturen[0]["teilnamen"] == ["Epiglottis"] and "stichworte" not in strukturen[0]
    assert "schon" in ergaenze_suchbegriffe(strukturen, [Begriff(["larynx"], ["Epiglottis"], "DC X")])[0]


def test_voller_name_mehrerer_strukturen_steht_getrennt():
    strukturen = [struktur("knie-r"), struktur("fuss-r")]
    assert ergaenze_suchbegriffe(strukturen, [Begriff(["knie-r", "fuss-r"], ["Innenband"], "DC X", jede=True)]) == []
    assert all(s["jede"] == ["Innenband"] and "stichworte" not in s for s in strukturen)
    assert "schon" in ergaenze_suchbegriffe(strukturen, [Begriff(["knie-r"], ["Innenband"], "DC X")])[0]


def test_unbekannte_und_doppelte_werden_gemeldet():
    fehler = ergaenze_suchbegriffe([struktur("a", latein="Acromion")], [Begriff(["b"], ["B"], "DC X"), Begriff(["a"], ["Acromion"], "DC X")])
    assert len(fehler) == 2 and "gibt es nicht" in fehler[0] and "steht bei „a“ schon" in fehler[1]


def test_bekannter_punkt_ohne_anker_ist_kein_verstoss():
    assert ergaenze_suchbegriffe([], [Begriff(["acromion"], ["B"], "DC X")], {"acromion"}) == []


@pytest.mark.parametrize("text", ['[[begriff]]\nids = ["a"]\ntexte = ["A"]\n', '[[begriff]]\nids = "a"\ntexte = ["A"]\nquelle = "DC A"\n',
                                  '[[begriff]]\nids = ["a"]\ntexte = ["A"]\nquelle = "DC A"\nx = 1\n',
                                  '[[begriff]]\nids = ["a"]\ntexte = ["A"]\nquelle = "DC A"\nkein_name = "ja"\n'])
def test_unvollstaendige_eintraege_brechen_ab(tmp_path, text):
    datei = tmp_path / "s.toml"
    datei.write_text(text, encoding="utf-8")
    with pytest.raises(ValueError):
        lade_suchbegriffe(datei)


def test_jeder_begriff_nennt_eine_zugelassene_quelle():
    begriffe = lade_suchbegriffe(WURZEL / "content" / "suchbegriffe.toml")
    assert len(begriffe) > 80
    for b in begriffe:
        assert all(teil.startswith(("DC ", "WP ", "ZF")) for teil in b.quelle.split(", ")), b.quelle
