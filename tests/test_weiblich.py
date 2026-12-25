"""Organe und Brustdrüse des weiblichen Modells: Inhalte aus content/weiblich.toml, Texte aus Abschnitt 11, Lage im verformten Körper."""

import copy
import json
import tomllib
from pathlib import Path

import numpy as np
import pytest

from pipeline.build_koerperform import lade_netze, lies, verschiebe
from pipeline.build_weiblich import ABSCHNITT, KARTE_AB, KARTE_H, Brustwand, baue, brustwandnetze, pruefe, strukturen
from pipeline.gefaesse import lies_abschnitt
from pipeline.hra import lies_vorlage

WURZEL = Path(__file__).resolve().parents[1]
VORLAGEN = WURZEL / "daten" / "hra"


@pytest.fixture(scope="module")
def inhalt():
    return tomllib.loads((WURZEL / "content" / "weiblich.toml").read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def texte():
    return lies_abschnitt((WURZEL / "content" / "zusammenfassung.md").read_text(encoding="utf-8"), ABSCHNITT)


@pytest.fixture(scope="module")
def wand():
    if not (WURZEL / "build" / "muskeln.glb").exists():
        pytest.skip("build/muskeln.glb fehlt")
    return Brustwand(brustwandnetze(WURZEL / "build", WURZEL / "app" / "models" / "koerperform.bin"))


@pytest.fixture(scope="module")
def teile(inhalt, wand):
    if not VORLAGEN.exists():
        pytest.skip("daten/hra fehlt")
    masse = tomllib.loads((WURZEL / "content" / "koerperform.toml").read_text(encoding="utf-8"))
    return {name: (p, d) for name, p, d in baue(inhalt, masse, VORLAGEN, wand)}


def test_inhalte_sind_vollstaendig_und_belegt(inhalt, texte):
    assert pruefe(inhalt, texte) == []
    erlaubt = ("https://flexikon.doccheck.com/de/", "https://de.wikipedia.org/wiki/")
    assert all(q["url"].startswith(erlaubt) for t in texte.values() for q in t["quellen"])


@pytest.mark.parametrize(("feld", "wert", "meldung"), [
    ("id", "uterus", "ohne „weiblich-“"), ("art", "haut", "Art „haut“ unbekannt"),
    ("datei", "fremd", "ohne Prüfsumme"), ("latein", "Labrum", "keine Zeile „Labrum“"),
])
def test_pruefung_meldet_fehler(inhalt, texte, feld, wert, meldung):
    falsch = copy.deepcopy(inhalt)
    falsch["teil"][0][feld] = wert
    assert any(meldung in f for f in pruefe(falsch, texte))


def test_datendatei_ist_aktuell(inhalt, texte):
    datei = json.loads((WURZEL / "app" / "data" / "weiblich.json").read_text(encoding="utf-8"))
    assert datei == {"strukturen": strukturen(inhalt, texte)}


def test_falsche_pruefsumme_bricht_ab(tmp_path):
    (tmp_path / "x.glb").write_bytes(b"anders")
    with pytest.raises(ValueError, match="Prüfsumme"):
        lies_vorlage(tmp_path / "x.glb", "0" * 64)


def test_rechts_und_links_wie_im_koerper(teile):
    """In der App liegt rechts bei negativem x."""
    for name in ("ovar", "tuba-uterina"):
        assert teile[f"weiblich-{name}-r"][0][:, 0].mean() < 0 < teile[f"weiblich-{name}-l"][0][:, 0].mean()


def test_uterus_liegt_ueber_der_blase_im_becken(teile):
    mitte = {n: (p.min(0) + p.max(0)) / 2 for n, (p, _) in teile.items()}
    uterus, blase = (mitte[f"weiblich-{n}"] for n in ("uterus", "vesica-urinaria"))
    assert blase[2] > uterus[2]  # vorn ist +z
    assert uterus[1] > blase[1]


def test_organe_liegen_im_verformten_becken(teile, wand):
    """Uterus, Blase, Vagina und Eierstöcke zwischen den weiblich verformten Hüftbeinen."""
    feld = lies((WURZEL / "app" / "models" / "koerperform.bin").read_bytes())
    becken = verschiebe(*feld, lade_netze(WURZEL / "build" / "knochen.glb")["os-coxae-r"][0])
    for name in ("uterus", "vesica-urinaria", "vagina", "ovar-r", "ovar-l"):
        p = teile[f"weiblich-{name}"][0]
        assert np.abs(p[:, 0]).max() < np.abs(becken[:, 0]).max() * 0.6, name
        assert becken[:, 1].min() - 0.01 < p[:, 1].min() < p[:, 1].max() < becken[:, 1].max(), name


def test_vagina_liegt_zwischen_blase_und_kreuzbein_unter_der_cervix(teile):
    mitte = {n: teile[f"weiblich-{n}"][0].mean(0) for n in ("vagina", "vesica-urinaria", "cervix-uteri")}
    assert mitte["vagina"][2] < mitte["vesica-urinaria"][2]
    assert mitte["vagina"][1] < mitte["cervix-uteri"][1]


def test_brust_liegt_der_brustwand_an(teile, wand):
    """Höhe 3. bis 7. Rippe, Rückseite an der Wand, nichts tief darin."""
    mamma = teile["weiblich-mamma-r"][0] * [-1, 1, 1]
    ij = ((mamma[:, :2] - KARTE_AB) / KARTE_H).round().astype(int)
    vor_der_wand = mamma[:, 2] - wand.karte[tuple(ij.T)]
    assert np.nanmean(vor_der_wand < -0.015) < 0.02  # nur seitlich, wo die Wand schräg abfällt
    assert 0.03 < np.nanpercentile(vor_der_wand, 98) < 0.09
    papille = teile["weiblich-papilla-mammae-r"][0]
    assert papille[:, 2].max() > mamma[:, 2].max() - 0.001
    assert papille[:, 0].max() < 0  # rechts; die App spiegelt sie


def test_beckenknochen_sind_nur_vorlage(teile, inhalt, texte):
    assert not any("os-" in name for name in teile)
    daten = {s["id"]: s for s in strukturen(inhalt, texte)}
    assert daten["weiblich-os-sacrum"]["knochen"] == ["os-sacrum"]
    assert daten["weiblich-mamma-l"]["seite"] == "links"
    assert daten["weiblich-mamma-r"]["gespiegelt"] and "gespiegelt" not in daten["weiblich-mamma-l"]
