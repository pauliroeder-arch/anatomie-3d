"""Gefäßebene (Prototyp): Inhalte aus content/gefaesse.toml, Texte aus Abschnitt 9, Geometriehelfer des Baus."""

import json
from pathlib import Path

import numpy as np
import pytest
import trimesh

from pipeline.build_gefaesse import ausduennen, deckel_trennen, neben_knochen, ringe
from pipeline.build_nerven import roehre
from pipeline.gefaesse import gefaess_strukturen, lade_gefaesse, lies_abschnitt, pruefe_gefaesse
from pipeline.gefaesslage import ILIACA_ANFANG, TERES_UNTERRAND, VEREINIGUNG, glatt, korrigiere, reiche_bis, verschiebe, verschiebe_quer, ziehe_ende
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


def test_karte_unterscheidet_ast_fortsetzung_teilung_und_verbindung(gefaesse, texte):
    listen = {s["id"]: {l["titel"]: l["ids"] for l in s["listen"]} for s in gefaess_strukturen(gefaesse, texte)}
    assert listen["a-iliaca-externa-r"] == {
        "Kommt aus": ["a-iliaca-communis-r"], "Gibt ab": ["a-epigastrica-inferior-r"], "Geht über in": ["a-femoralis-r"]}
    assert listen["a-femoralis-l"]["Gibt ab"] == ["a-profunda-femoris-l"]
    assert listen["a-femoralis-l"]["Geht über in"] == ["a-poplitea-l"]
    assert "Gibt ab" not in listen["a-carotis-communis-r"] and len(listen["a-carotis-communis-r"]["Teilt sich in"]) == 2
    assert listen["truncus-brachiocephalicus"]["Teilt sich in"] == ["a-carotis-communis-r", "a-subclavia-r"]
    assert listen["aorta"]["Gibt ab"] == [
        "truncus-brachiocephalicus", "a-carotis-communis-l", "a-subclavia-l", "a-coronaria-dextra", "a-coronaria-sinistra",
        "aa-intercostales-posteriores-r", "aa-intercostales-posteriores-l", "truncus-coeliacus", "a-mesenterica-superior",
        "a-renalis-r", "a-renalis-l", "a-mesenterica-inferior"]
    assert listen["truncus-coeliacus"]["Teilt sich in"] == ["a-gastrica-sinistra", "a-hepatica-communis", "a-splenica"]
    assert listen["v-portae"] == {"Nimmt auf": ["v-splenica", "v-mesenterica-superior"]}, "mündet in die Leber, nicht in eine Vene"
    assert listen["a-circumflexa-scapulae-l"]["Verbindung mit"] == ["a-suprascapularis-l"]
    assert listen["v-poplitea-r"]["Geht über in"] == ["v-femoralis-r"]
    assert listen["v-mediana-cubiti-l"] == {"Verbindung mit": ["v-cephalica-l", "v-basilica-l"]}
    assert "v-mediana-cubiti-l" not in listen["v-basilica-l"].get("Nimmt auf", [])
    assert listen["a-dorsalis-pedis-r"]["Verbindung mit"] == ["a-plantaris-lateralis-r"]


def test_pruefung_meldet_falschen_uebergang_und_fremde_verbindung(gefaesse, texte):
    from dataclasses import replace

    falsch = [replace(g, uebergang="ast", verbindung=["v-femoralis-r"]) if g.id == "a-poplitea-r" else g for g in gefaesse]
    fehler = pruefe_gefaesse(falsch, texte)
    assert any("Übergang „ast“" in f for f in fehler) and any("Verbindung „v-femoralis-r“" in f for f in fehler)


def test_glatte_kurve_geht_durch_alle_stuetzpunkte_ohne_knick():
    stuetzen = np.array([[0, 0, 0], [10, 0, 0], [15, 8, 0], [15, 20, 3]], dtype=float)
    kurve = glatt(stuetzen, 0.5)
    for s in stuetzen:
        assert np.linalg.norm(kurve - s, axis=1).min() < 1e-9
    schritt = np.diff(kurve, axis=0)
    schritt /= np.linalg.norm(schritt, axis=1, keepdims=True)
    assert (schritt[1:] * schritt[:-1]).sum(axis=1).min() > np.cos(np.radians(15))


def test_verschiebung_nach_hoehe_ist_seitengleich_und_ausserhalb_null():
    y = np.linspace(1.40, 1.60, 81)
    rechts = np.c_[np.full(81, -0.03), y, np.zeros(81)], np.full(81, 0.004)
    links = rechts[0] * [-1, 1, 1], rechts[1]
    tabelle = [(1450, 0, 0), (1500, 10, -5), (1550, 0, 0)]
    r, l = verschiebe(rechts, tabelle, "r")[0], verschiebe(links, tabelle, "l")[0]
    assert np.allclose(r * [-1, 1, 1], l)
    assert r[40] == pytest.approx([-0.04, 1.5, -0.005])
    aussen = (y < 1.45) | (y > 1.55)
    assert np.allclose(r[aussen], rechts[0][aussen])


def test_namensgrenze_am_teres_major_laesst_den_verlauf_gleich():
    oben = np.c_[np.linspace(-0.08, -0.135, 5), np.linspace(1.41, 1.365, 5), np.zeros(5)], np.full(5, 0.0025)
    unten = np.c_[np.linspace(-0.135, -0.225, 56), np.linspace(1.365, 1.09, 56), np.zeros(56)], np.linspace(0.0025, 0.002, 56)
    aus = korrigiere({"a-axillaris-r": [oben], "a-brachialis-r": [unten]})
    achsel, arm = aus["a-axillaris-r"][0][0], aus["a-brachialis-r"][0][0]
    assert achsel[-1, 1] == pytest.approx(TERES_UNTERRAND / 1000, abs=0.003)
    assert np.allclose(achsel[-1], arm[0])
    assert np.allclose(np.vstack([achsel, arm[1:]]), np.vstack([oben[0], unten[0][1:]]))


def test_untere_hohlvene_beginnt_an_der_vereinigung_ohne_luecke_dickensprung_und_knick():
    def strecke(punkte, r0, r1, n=60):
        punkte = np.array(punkte, dtype=float) / 1000
        s = np.linspace(0, len(punkte) - 1, n)
        return np.c_[tuple(np.interp(s, range(len(punkte)), punkte[:, i]) for i in range(3))], np.linspace(r0, r1, n) / 1000

    # Stützpunkte aus Z-Anatomy
    treff, oben = (-8.6, 1031.2, 25.1), (-9.5, 1172.1, 14.5)
    externa = [(-43.5, 883.4, 40.3), (-40.7, 922.3, 10.3), (-31.3, 951, 4.7), (-27.3, 960.2, 5.8), (-23.4, 968.5, 7.6), (-18, 980.7, 12.1)]
    alt = {
        "v-iliaca-externa-r": [strecke(externa, 5, 6.5)],
        "v-iliaca-externa-l": [strecke([(-x, y, z) for x, y, z in externa], 5, 6.5)],
        "v-iliaca-communis-r": [strecke([externa[-1], (-12.4, 1006.3, 19.9), treff], 6.5, 8.5)],
        "v-iliaca-communis-l": [strecke([treff, (2.3, 1008.8, 24.5), (18, 980.7, 12.1)], 8.5, 6.5)],
        "v-cava-inferior": [strecke([oben, (-14.6, 1262.7, 21.8)], 9, 12), strecke([treff, oben], 8.5, 9)],
    }
    neu = korrigiere(alt)
    brust, (cava, rc) = neu["v-cava-inferior"]
    assert cava[0, 1] == pytest.approx(VEREINIGUNG / 1000)
    assert np.allclose(cava[-1], brust[0][0])
    for s in "rl":
        (aussen, ra), (innen, ri) = neu[f"v-iliaca-externa-{s}"][0], neu[f"v-iliaca-communis-{s}"][0]
        assert innen[0, 1] == pytest.approx(ILIACA_ANFANG / 1000)
        assert np.allclose(aussen[-1], innen[0]) and np.allclose(innen[-1], cava[0])
        assert ra[-1] == pytest.approx(ri[0]) and ri[-1] == pytest.approx(rc[0])
        assert max(np.abs(np.diff(r)).max() for r in (ra, ri, rc)) < 0.0003
        weg = np.vstack([aussen, innen[1:]])
        lauf = np.r_[0, np.cumsum(np.linalg.norm(np.diff(weg, axis=0), axis=1))]
        fein = np.arange(lauf[-1] - 0.085, lauf[-1], 0.01)
        zug = np.diff(np.c_[tuple(np.interp(fein, lauf, weg[:, i]) for i in range(3))], axis=0)
        zug /= np.linalg.norm(zug, axis=1, keepdims=True)
        assert np.degrees(np.arccos((zug[1:] * zug[:-1]).sum(axis=1))).max() < 25, "kein Knick auf 1 cm"
    rechts = np.vstack([neu["v-iliaca-communis-r"][0][0][:-1], cava[1:]])
    quelle = np.vstack([alt[k][0][0] for k in ("v-iliaca-externa-r", "v-iliaca-communis-r")] + [alt["v-cava-inferior"][1][0]])
    assert max(np.linalg.norm(quelle - q, axis=1).min() for q in rechts[1:]) < 1e-9, "rechts bleibt der Verlauf der Quelle"
    assert alt["v-cava-inferior"][1][0][0, 1] == pytest.approx(1.0312), "Eingabe unverändert"


def test_ende_wird_verlaengert_oder_hingezogen_und_der_rest_bleibt():
    ziel = [(np.array([[0.0, 1.0, 0.0], [0.1, 1.0, 0.0]]), np.full(2, 0.003))]
    p = np.c_[np.full(41, 0.05), np.linspace(0.9, 0.99, 41), np.zeros(41)]
    lang, dick = reiche_bis((p, np.full(41, 0.001)), ziel)
    assert np.allclose(lang[-1], [0.05, 1.0, 0]) and np.allclose(lang[:-1], p) and len(dick) == 42
    gebogen, _ = ziehe_ende((p, np.full(41, 0.001)), ziel, 0.02)
    assert np.allclose(gebogen[-1], [0.05, 1.0, 0]) and np.allclose(gebogen[p[:, 1] < 0.969], p[p[:, 1] < 0.969])
    assert np.allclose(ziehe_ende((p[::-1], np.full(41, 0.001)), ziel, 0.02)[0][::-1], gebogen), "gleich, egal an welchem Ende"


def test_quer_verschieben_wirkt_nur_im_bereich():
    p = np.c_[np.linspace(-0.02, 0.08, 101), np.full(101, 1.15), np.zeros(101)]
    neu = verschiebe_quer((p, np.ones(101)), [(0, 0), (20, -5), (50, 0)])[0]
    assert neu[40] == pytest.approx([0.02, 1.145, 0])
    aussen = (p[:, 0] < 0) | (p[:, 0] > 0.05)
    assert np.allclose(neu[aussen], p[aussen])


def test_am_schaedel_geht_es_nur_nach_aussen():
    """Dünne Schale: Näher liegt die Innenfläche, trotzdem muss die Arterie nach aussen."""
    kugel = trimesh.creation.icosphere(subdivisions=4, radius=0.08)
    innenhaut = trimesh.creation.icosphere(subdivisions=4, radius=0.074)
    ecken = np.vstack([kugel.vertices, innenhaut.vertices])
    normalen = np.vstack([kugel.vertex_normals, -innenhaut.vertex_normals])
    flaechen = np.vstack([kugel.faces, innenhaut.faces[:, ::-1] + len(kugel.vertices)])
    winkel = np.linspace(-0.5, 0.5, 40)
    r = 0.0755 + 0.008 * (np.abs(winkel) / 0.5) ** 2  # die Enden liegen draußen, die Mitte steckt 1,5 mm über der Innenfläche
    linie = np.c_[r * np.sin(winkel), np.zeros(40), r * np.cos(winkel)]
    netz = {"schale": (ecken, normalen, flaechen)}
    aussen = neben_knochen(linie, np.full(40, 0.001), netz, mitte=(0, 0, 0))
    ohne = neben_knochen(linie, np.full(40, 0.001), netz)
    assert np.linalg.norm(aussen, axis=1).min() > 0.0795
    assert np.linalg.norm(ohne, axis=1).min() < 0.075, "ohne die Angabe rutscht sie nach innen"


def test_korrektur_meldet_andere_kurventeile():
    linie = np.zeros((3, 3)), np.ones(3)
    with pytest.raises(ValueError, match="a-profunda-brachii-r: 1 Kurventeile statt 3"):
        korrigiere({"a-profunda-brachii-r": [linie]})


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
