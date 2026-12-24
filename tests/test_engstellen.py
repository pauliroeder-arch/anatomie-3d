"""Engstellen (P4): Daten vollständig, Anker vorhanden, Sätze wörtlich aus der Zusammenfassung."""

import json
from pathlib import Path

import pytest

WURZEL = Path(__file__).resolve().parents[1]
PFLICHT = {
    "collum-fibulae",
    "sulcus-nervi-ulnaris",
    "sulcus-nervi-radialis",
    "supinatorkanal",
    "karpaltunnel",
    "loge-de-guyon",
    "foramen-infrapiriforme",
    "lacuna-musculorum",
    "tarsaltunnel",
    "skalenusluecke",
    "laterale-achsel-luecke",
    "incisura-scapulae",
}


@pytest.fixture(scope="module")
def eingabe():
    from pipeline.engstellen import lade

    return lade()


@pytest.fixture(scope="module")
def strukturen():
    return json.loads((WURZEL / "app" / "data" / "strukturen.json").read_text(encoding="utf-8"))["strukturen"]


@pytest.fixture(scope="module")
def text():
    return (WURZEL / "content" / "zusammenfassung.md").read_text(encoding="utf-8")


@pytest.fixture(scope="module")
def gebaut(eingabe, strukturen, text):
    from pipeline.engstellen import baue

    return baue(eingabe, strukturen, text)


def test_alle_pflicht_engstellen_vorhanden(eingabe):
    assert {e["id"] for e in eingabe} >= PFLICHT


def test_keine_verstoesse(gebaut):
    assert gebaut[1] == []


def test_je_engstelle_zwei_seiten(gebaut, eingabe):
    assert len(gebaut[0]) == 2 * len(eingabe)


def test_jede_engstelle_hat_ort_und_saetze(gebaut):
    for e in gebaut[0]:
        assert e["anker"] or e["knochen"], e["id"]
        assert e["saetze"] and all(s["text"] and s["quelle"] for s in e["saetze"]), e["id"]
        assert e["bild"]["titel"] and e["bild"]["ausfall"], e["id"]


def test_saetze_wörtlich(gebaut, text):
    for e in gebaut[0]:
        for satz in e["saetze"]:
            assert satz["text"] in text, (e["id"], satz["text"])
        if e["bild"]["zeichen"]:
            assert e["bild"]["zeichen"] in text, e["id"]


def test_nerv_und_muskeln_existieren_mit_gleicher_seite(gebaut, strukturen):
    ids = {s["id"]: s for s in strukturen}
    for e in gebaut[0]:
        kuerzel = "r" if e["seite"] == "rechts" else "l"
        assert ids[e["nerv"]]["typ"] == "nerv"
        for m in e["bild"]["ausfall"] + e["bild"]["schwach"]:
            assert ids[m]["typ"] == "muskel" and m.endswith(f"-{kuerzel}"), (e["id"], m)


def test_links_ist_gespiegelt(gebaut):
    nach_id = {e["id"]: e for e in gebaut[0]}
    for e in gebaut[0]:
        if not e["id"].endswith("-r") or not e["anker"] or e["knochen"]:
            continue
        links = nach_id[e["id"][:-2] + "-l"]
        assert links["anker"][0][0] == pytest.approx(-e["anker"][0][0], abs=1e-4)
        assert links["anker"][0][1] == pytest.approx(e["anker"][0][1], abs=1e-4)


def test_erfundenes_wird_gemeldet(eingabe, strukturen, text):
    from pipeline.engstellen import baue

    kaputt = [{**eingabe[0], "satz": [{"text": "Der Nerv ist hier besonders gemein.", "quelle": "x"}], "ort": ["p:gibt-es-nicht"]}]
    _, fehler = baue(kaputt, strukturen, text)
    assert any("wörtlich" in f for f in fehler) and any("gibt-es-nicht" in f for f in fehler)


def test_engstellen_json_ist_aktuell(gebaut):
    gespeichert = json.loads((WURZEL / "app" / "data" / "engstellen.json").read_text(encoding="utf-8"))
    assert gespeichert["engstellen"] == gebaut[0]
