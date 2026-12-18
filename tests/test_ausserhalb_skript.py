"""P5: Strukturen außerhalb des Skripts (Schädel, Hals) – Name und Karte brauchen eine Quelle von Flexikon oder Wikipedia."""

import json
from dataclasses import replace

import pytest

from pipeline.build_inhalte import ergaenze_punkte
from pipeline.inhalte import Knochen, Punkt, baue_strukturen, lade_inhalte, pruefe
from pipeline.muskeln import Muskel, lade_muskeln, muskel_strukturen, pruefe_muskeln
from pipeline.zwillinge import mit_zwillingen

QUELLEN = {
    "zusammenfassung": {"titel": "Z", "url": "https://claude.ai/artifact/x"},
    "dc-x": {"titel": "DocCheck Flexikon: X", "url": "https://flexikon.doccheck.com/de/X"},
    "wp-x": {"titel": "Wikipedia: X", "url": "https://de.wikipedia.org/wiki/X"},
    "fremd": {"titel": "Blog", "url": "https://example.com/x"},
}


def _knochen(**felder):
    k = Knochen(id="os-x", latein="Os x", zanatomy="X", region="Kopf", quelle="dc-x", beschreibung="Ein Knochen.")
    return replace(k, **felder)


def _inhalte(knochen, punkte=()):
    from pipeline.inhalte import Inhalte

    return Inhalte(knochen=[knochen], teile=[], punkte=list(punkte), gelenke=[], quellen=QUELLEN)


def test_knochen_mit_quelle_braucht_keine_zusammenfassung(zf):
    assert pruefe(_inhalte(_knochen()), zf) == []


@pytest.mark.parametrize(
    "felder, meldung",
    [
        ({"quelle": "fremd"}, "nicht von flexikon.doccheck.com oder de.wikipedia.org"),
        ({"quelle": "gibt-es-nicht"}, "unbekannte Quelle"),
        ({"beschreibung": ""}, "Beschreibung fehlt"),
        ({"quelle": "", "beschreibung": "Text ohne Quelle."}, "Beschreibung ohne Quelle"),
        ({"im_skript": True}, "quelle nur für Einträge außerhalb des Skripts"),
    ],
)
def test_knochen_quellenregel_meldet(zf, felder, meldung):
    assert any(meldung in f for f in pruefe(_inhalte(_knochen(**felder)), zf)), felder


def test_ohne_quelle_gilt_weiter_die_zusammenfassung(zf):
    fehler = pruefe(_inhalte(_knochen(quelle="", beschreibung="")), zf)
    assert any("steht weder in der Zusammenfassung noch in der Namenstabelle" in f for f in fehler)


def test_karte_des_knochens_zeigt_beschreibung_und_quelle(zf):
    (k,) = baue_strukturen(_inhalte(_knochen()), zf, anker={})["strukturen"]
    assert k["kern"] == ["**Beschreibung:** Ein Knochen."] and k["quellen"] == ["dc-x"] and k["im_skript"] is False


def test_punkt_mit_quelle(zf):
    p = Punkt(id="p-x", latein="Processus x", knochen=["os-x"], form="punkt", anker=[{"merkmal": "X"}], status="geprüft",
              status_links="geprüft", quelle="wp-x", beschreibung="Ein Fortsatz.", tabellenbegriffe=[])
    assert pruefe(_inhalte(_knochen(), [p]), zf) == []
    inhalte = mit_zwillingen(_inhalte(_knochen(), [p]))
    karten = {s["id"]: s for s in baue_strukturen(inhalte, zf, anker={"p-x": [[0, 0, 0]], "p-x-l": [[0, 0, 0]]})["strukturen"]}
    assert karten["p-x"]["kern"] == ["**Beschreibung:** Ein Fortsatz.", "**Knochen:** Os x"]
    assert karten["p-x"]["quellen"] == ["wp-x"] and karten["p-x"]["im_skript"] is False


def _muskel(tmp_path, **felder):
    """Muskel-Datei; `felder` ersetzen Vorgaben, ein Wert None lässt das Feld weg."""
    werte = {"id": "x-r", "latein": "M. x", "region": "Hals", "zanatomy": ["X.r"], "quelle": "dc-x",
             "karte_ursprung": "Aus A.", "karte_ansatz": "An B.", "karte_innervation": "Nerv C.",
             "karte_funktion": "Tut D.", "knochen": ["os-x"], "nerven": ["n-accessorius"], **felder}
    zeilen = ["[[muskel]]"]
    for name, wert in werte.items():
        if wert is not None:
            zeilen.append(f"{name} = {json.dumps(wert, ensure_ascii=False)}")
    pfad = tmp_path / "m.toml"
    pfad.write_text("\n".join(zeilen) + "\n", encoding="utf-8")
    return pfad


def test_muskel_mit_quelle_hat_alle_vier_angaben(tmp_path, zf):
    muskeln = lade_muskeln(_muskel(tmp_path))
    assert pruefe_muskeln(muskeln, zf, QUELLEN) == []
    rechts, links = muskel_strukturen(muskeln, zf, {"n-accessorius-r", "n-accessorius-l"})
    assert rechts["kern"] == ["**U:** Aus A.", "**A:** An B.", "**I:** Nerv C.", "**Funktion:** Tut D."]
    assert (rechts["im_skript"], rechts["quellen"], rechts["region"]) == (False, ["dc-x"], "Hals")
    assert rechts["listen"] == [{"titel": "Nerv", "ids": ["n-accessorius-r"], "offen": True}]
    assert links["listen"][0]["ids"] == ["n-accessorius-l"] and links["knochen"] == ["os-x"]


@pytest.mark.parametrize(
    "felder, meldung",
    [
        ({"quelle": "fremd"}, "nicht von flexikon.doccheck.com oder de.wikipedia.org"),
        ({"quelle": "nirgends"}, "unbekannte Quelle"),
        ({"karte_funktion": None}, "„karte_funktion“ fehlt"),
        ({"karte_ursprung": "  "}, "„karte_ursprung“ fehlt"),
        ({"zeile": "Psoas major"}, "quelle nur ohne Zeile und Bezug"),
        ({"quelle": None}, "ohne Quelle"),
    ],
)
def test_muskel_quellenregel_meldet(tmp_path, zf, felder, meldung):
    fehler = pruefe_muskeln(lade_muskeln(_muskel(tmp_path, **felder)), zf, QUELLEN)
    assert any(meldung in f for f in fehler), fehler


def test_punkt_bekommt_ursprung_und_ansatz_der_muskeln_mit_quelle():
    strukturen = [{"id": "p", "kern": ["**Beschreibung:** t", "**A:** M. alt", "**Knochen:** Os x"]},
                  {"id": "q", "kern": ["**Beschreibung:** t", "**Knochen:** Os x"]}]
    m = Muskel(id="x-r", latein="M. x", seite="rechts", karte_ursprung_punkte=["q"], karte_ansatz_punkte=["p"])
    ml = Muskel(id="x-l", latein="M. x", seite="links", karte_ursprung_punkte=["q-l"], karte_ansatz_punkte=["p-l"])
    abfrage = {"p": {"A": ["alt-r"]}}
    ergaenze_punkte(strukturen, [m, ml], abfrage)
    assert strukturen[0]["kern"] == ["**Beschreibung:** t", "**A:** M. alt, M. x", "**Knochen:** Os x"]
    assert strukturen[1]["kern"] == ["**Beschreibung:** t", "**U:** M. x", "**Knochen:** Os x"]
    assert abfrage == {"p": {"A": ["alt-r", "x-r"]}, "q": {"U": ["x-r"]}}  # mittige Punkte: nur die rechten Muskeln


def test_echte_schaedelpunkte_und_muskeln_sind_verknuepft(zf):
    from pathlib import Path

    wurzel = Path(__file__).resolve().parents[1]
    inhalte = lade_inhalte(wurzel / "content" / "knochen.toml")
    punkte = {p.id for p in inhalte.punkte}
    knochen = {k.id for k in inhalte.knochen}
    for m in lade_muskeln(wurzel / "content" / "muskeln.toml"):
        if m.quelle and not m.zwilling_von:
            assert set(m.karte_ursprung_punkte) | set(m.karte_ansatz_punkte) <= punkte, m.id
            assert set(m.knochen) <= knochen | {k[:-2] + "-r" for k in knochen if k.endswith("-l")}, m.id
