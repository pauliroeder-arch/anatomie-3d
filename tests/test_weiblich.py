"""Weibliches Becken: Inhalte aus content/weiblich.toml, Texte aus Abschnitt 11, Form unverändert aus der Vorlage."""

import copy
import json
import tomllib
from pathlib import Path

import numpy as np
import pytest
import trimesh

from pipeline.build_weiblich import ABSCHNITT, baue, lies_vorlage, pruefe, strukturen
from pipeline.gefaesse import lies_abschnitt

WURZEL = Path(__file__).resolve().parents[1]
VORLAGEN = WURZEL / "daten" / "hra"
KNOCHEN = WURZEL / "build" / "knochen.glb"


@pytest.fixture(scope="module")
def inhalt():
    return tomllib.loads((WURZEL / "content" / "weiblich.toml").read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def texte():
    return lies_abschnitt((WURZEL / "content" / "zusammenfassung.md").read_text(encoding="utf-8"), ABSCHNITT)


@pytest.fixture(scope="module")
def teile(inhalt):
    if not VORLAGEN.exists():
        pytest.skip("daten/hra fehlt")
    return {name: (p, d) for name, p, d in baue(inhalt, VORLAGEN)}


def test_inhalte_sind_vollstaendig_und_belegt(inhalt, texte):
    assert pruefe(inhalt, texte) == []
    erlaubt = ("https://flexikon.doccheck.com/de/", "https://de.wikipedia.org/wiki/")
    assert all(q["url"].startswith(erlaubt) for t in texte.values() for q in t["quellen"])


@pytest.mark.parametrize(("feld", "wert", "meldung"), [
    ("id", "uterus", "ohne „weiblich-“"), ("art", "haut", "Art „haut“ unbekannt"),
    ("datei", "fremd", "ohne Prüfsumme"), ("latein", "Vagina", "keine Zeile „Vagina“"),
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
    for name in ("os-coxae", "ovar", "tuba-uterina"):
        assert teile[f"weiblich-{name}-r"][0][:, 0].mean() < 0 < teile[f"weiblich-{name}-l"][0][:, 0].mean()


def test_uterus_liegt_ueber_der_blase_im_becken(teile):
    mitte = {n: (p.min(0) + p.max(0)) / 2 for n, (p, _) in teile.items()}
    uterus, blase, kreuzbein = (mitte[f"weiblich-{n}"] for n in ("uterus", "vesica-urinaria", "os-sacrum"))
    assert blase[2] > uterus[2] > kreuzbein[2]  # vorn ist +z
    assert uterus[1] > blase[1]


def _symphyse(rechts, links):
    """Mitte, Oberrand und Vorderrand der Symphyse."""
    vorn = lambda p: p[p[:, 2] > p[:, 2].max() - 0.03]  # noqa: E731
    mitte = (vorn(rechts)[:, 0].max() + vorn(links)[:, 0].min()) / 2
    alle = np.vstack([rechts, links])
    nah = vorn(alle[np.abs(alle[:, 0] - mitte) < 0.012])
    return np.array([mitte, nah[:, 1].max(), nah[:, 2].max()])


def test_symphyse_liegt_wo_die_maennliche_liegt(teile):
    if not KNOCHEN.exists():
        pytest.skip("build/knochen.glb fehlt")
    szene = trimesh.load(KNOCHEN)
    punkte = {}
    for knoten in ("os-coxae-r", "os-coxae-l"):
        lage, name = szene.graph[knoten]
        punkte[knoten] = trimesh.transform_points(szene.geometry[name].vertices, lage)
    mann = _symphyse(punkte["os-coxae-r"], punkte["os-coxae-l"])
    frau = _symphyse(teile["weiblich-os-coxae-r"][0], teile["weiblich-os-coxae-l"][0])
    assert np.abs(mann - frau).max() < 0.002
