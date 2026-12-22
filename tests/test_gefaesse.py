"""Gefäßebene (Prototyp): Inhalte aus content/gefaesse.toml, Texte aus Abschnitt 9, Geometriehelfer des Baus."""

import json
from pathlib import Path

import numpy as np
import pytest

from pipeline.build_gefaesse import ausduennen, deckel_trennen, neben_knochen, ringe
from pipeline.build_nerven import roehre
from pipeline.gefaesse import gefaess_strukturen, lade_gefaesse, lies_abschnitt, pruefe_gefaesse
from pipeline.geometrie import punktnormalen

WURZEL = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="module")
def gefaesse():
    return lade_gefaesse(WURZEL / "content" / "gefaesse.toml")


@pytest.fixture(scope="module")
def texte():
    return lies_abschnitt((WURZEL / "content" / "zusammenfassung.md").read_text(encoding="utf-8"))


def test_inhalte_sind_vollstaendig_und_belegt(gefaesse, texte):
    assert pruefe_gefaesse(gefaesse, texte) == []
    benutzt = {g.zeile or g.latein for g in gefaesse}
    assert set(texte) == benutzt, "jede Zeile in Abschnitt 9 gehört zu einem Gefäß"
    for t in texte.values():
        assert all(q["url"].startswith("https://") for q in t["quellen"])


def test_links_ist_der_zwilling_von_rechts_mit_eigenem_ursprung_am_aortenbogen(gefaesse):
    je = {g.id: g for g in gefaesse}
    assert je["a-femoralis-l"].zanatomy == ["Femoral artery.l"]
    assert je["a-femoralis-l"].eltern == "a-iliaca-externa-l"
    assert je["a-subclavia-r"].eltern == "truncus-brachiocephalicus"
    assert je["a-subclavia-l"].eltern == "aorta"
    assert je["a-carotis-communis-l"].eltern == "aorta"
    assert je["aorta"].seite == ""


def test_abschnitt_lesen():
    text = "## 9. Gefäße\n\n- **A. x** (Xarterie): **Verlauf:** hier. **Puls:** da. [DC: X](https://a.de/X), [Y](https://b.de/Y_(z))\n\n## 10. Rest\n- **A. y**: **Verlauf:** nein. [Q](https://c.de)\n"
    aus = lies_abschnitt(text)
    assert list(aus) == ["A. x"]
    assert aus["A. x"]["deutsch"] == "Xarterie"
    assert aus["A. x"]["zeilen"] == ["**Verlauf:** hier.", "**Puls:** da."]
    assert [q["url"] for q in aus["A. x"]["quellen"]] == ["https://a.de/X", "https://b.de/Y_(z)"]
    with pytest.raises(ValueError, match="ohne Titel"):
        lies_abschnitt("## 9. Gefäße\n- **A. x**: loser Satz. [Q](https://c.de)\n")


def test_pruefung_meldet_fehlende_quelle_falsche_eltern_und_doppelte_kurven(gefaesse, texte):
    from dataclasses import replace

    ohne = {**texte, "Aorta": {**texte["Aorta"], "quellen": []}}
    assert any("ohne Quelle" in f for f in pruefe_gefaesse(gefaesse, ohne))
    falsch = [replace(g, eltern="v-femoralis-r") if g.id == "a-poplitea-r" else g for g in gefaesse]
    assert any("andere Art" in f for f in pruefe_gefaesse(falsch, texte))
    doppelt = [replace(g, zanatomy=["Femoral artery.r"]) if g.id == "a-poplitea-r" else g for g in gefaesse]
    assert any("gehört schon zu" in f for f in pruefe_gefaesse(doppelt, texte))


def test_datendatei_ist_auf_dem_stand_der_inhalte(gefaesse, texte):
    datei = json.loads((WURZEL / "app" / "data" / "gefaesse.json").read_text(encoding="utf-8"))
    assert datei["strukturen"] == gefaess_strukturen(gefaesse, texte)


def test_ausduennen_laesst_gerade_strecken_weg_und_behaelt_knick_und_dicke():
    gerade = np.c_[np.linspace(0, 1, 50), np.zeros((50, 2))]
    assert len(ausduennen(gerade, np.full(50, 0.002))[0]) == 2
    knick = gerade.copy()
    knick[25:, 1] = np.linspace(0, 0.5, 25)
    linie, _ = ausduennen(knick, np.full(50, 0.002))
    assert 3 <= len(linie) <= 4
    dicke = np.full(50, 0.002)
    dicke[25] = 0.01
    assert 0.01 in ausduennen(gerade, dicke)[1]


def test_deckel_haben_eigene_punkte_und_die_form_bleibt():
    linie = np.array([[0, 0, 0], [0, 0.01, 0], [0, 0.02, 0]], dtype=float)
    p, d = roehre(linie, np.full(3, 0.002), ringe=ringe(0.002))
    p2, d2 = deckel_trennen(p, d)
    assert np.allclose(p[d], p2[d2])
    n = punktnormalen(p2, d2)
    mantel = np.unique(d2[~(d2 >= len(p) - 2).any(axis=1)])
    mantel = mantel[mantel < len(p) - 2]
    assert np.abs(n[mantel, 1]).max() < 1e-6, "die Wand schaut am Ende gerade zur Seite"


def test_gefaess_weicht_dem_knochen_aus_und_die_enden_bleiben():
    import trimesh

    kugel = trimesh.creation.icosphere(subdivisions=3, radius=0.01)
    ecken, flaechen = np.asarray(kugel.vertices), np.asarray(kugel.faces)
    knochen = {"kugel": (ecken, punktnormalen(ecken, flaechen), flaechen)}
    x = np.linspace(-0.05, 0.05, 60)
    linie = np.c_[x, np.full(60, 0.008), np.zeros(60)]
    neu = neben_knochen(linie, np.full(60, 0.001), knochen)
    assert np.linalg.norm(neu, axis=1).min() > 0.0099
    assert np.allclose(neu[[0, -1]], linie[[0, -1]])
    weit = linie + [0, 0.05, 0]
    assert neben_knochen(weit, np.full(60, 0.001), knochen) is weit
