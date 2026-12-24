"""Faszien und Septen: Inhalte aus content/faszien.toml, Texte aus Abschnitt 10, Form aus der Vorlage."""

import json
from dataclasses import replace
from pathlib import Path

import numpy as np
import pytest

from pipeline.faszien import ABSCHNITT, faszien_strukturen, lade_faszien, pruefe_faszien
from pipeline.gefaesse import lies_abschnitt

WURZEL = Path(__file__).resolve().parents[1]
KNOCHEN = WURZEL / "build" / "knochen.glb"


@pytest.fixture(scope="module")
def faszien():
    return lade_faszien(WURZEL / "content" / "faszien.toml")


@pytest.fixture(scope="module")
def texte():
    return lies_abschnitt((WURZEL / "content" / "zusammenfassung.md").read_text(encoding="utf-8"), ABSCHNITT)


def test_inhalte_sind_vollstaendig_und_belegt(faszien, texte):
    assert pruefe_faszien(faszien, texte) == []
    assert len(faszien) == 16
    erlaubt = ("https://flexikon.doccheck.com/de/", "https://de.wikipedia.org/wiki/")
    for name, t in texte.items():
        assert t["quellen"], name
        assert all(q["url"].startswith(erlaubt) for q in t["quellen"]), name


def test_jede_faszie_des_auftrags_ist_da(faszien):
    ids = {f.id for f in faszien}
    for teil in ("lata", "cruris", "brachii", "antebrachii", "thoracolumbalis-posterior", "cervicalis-superficialis"):
        assert f"fascia-{teil}-r" in ids
    assert sum(i.startswith("septum-intermusculare-") for i in ids) == 6


@pytest.mark.parametrize(
    ("id_", "aenderung", "meldung"),
    [
        ("fascia-lata-r", {"art": "haut"}, "Art „haut“ unbekannt"),
        ("fascia-lata-r", {"region": "Kopf"}, "Region „Kopf“ unbekannt"),
        ("fascia-lata-r", {"zanatomy": "Fascia lata.l"}, "kein rechtes Netz"),
        ("fascia-lata-r", {"zanatomy": "Crural fascia.r"}, "gehört schon zu"),
        ("fascia-lata-r", {"weiter": ["fascia-pedis-r"]}, "gibt es nicht"),
        ("fascia-lata-r", {"septen": ["fascia-cruris-r"]}, "ist kein Septum"),
        ("fascia-lata-r", {"latein": "Fascia lata minor"}, "keine Zeile „Fascia lata minor“"),
        ("fascia-lata-r", {"id": "fascia-lata"}, "auf „-r“ enden"),
    ],
)
def test_pruefung_meldet_fehler(faszien, texte, id_, aenderung, meldung):
    falsch = [replace(f, **aenderung) if f.id == id_ else f for f in faszien]
    assert any(meldung in f for f in pruefe_faszien(falsch, texte))


def test_pruefung_meldet_fehlende_quelle_und_verwaiste_zeile(faszien, texte):
    ohne = {**texte, "Fascia lata": {**texte["Fascia lata"], "quellen": []}}
    assert any("ohne Quelle" in f for f in pruefe_faszien(faszien, ohne))
    assert any("hat keinen Eintrag" in f for f in pruefe_faszien(faszien[1:], texte))


def test_unbekanntes_feld_bricht_ab(tmp_path):
    datei = tmp_path / "f.toml"
    datei.write_text('[[faszie]]\nid = "x-r"\nfarbe = "rot"\n', encoding="utf-8")
    with pytest.raises(ValueError, match="unbekanntes Feld „farbe“"):
        lade_faszien(datei)


def test_verweise_stehen_auf_beiden_karten_und_bleiben_auf_ihrer_seite(faszien, texte):
    strukturen = faszien_strukturen(faszien, texte)
    listen = {s["id"]: {e["titel"]: e["ids"] for e in s["listen"]} for s in strukturen}
    assert len(listen) == 2 * len(faszien)
    assert listen["fascia-antebrachii-r"] == {"Fortsetzung von": ["fascia-brachii-r"]}
    assert listen["fascia-brachii-l"]["Geht über in"] == ["fascia-antebrachii-l"]
    assert listen["septum-intermusculare-brachii-mediale-l"] == {"Gehört zu": ["fascia-brachii-l"]}
    assert listen["fascia-cruris-tiefes-blatt-r"] == {"Weiteres Blatt": ["fascia-cruris-r"]}
    assert listen["fascia-thoracolumbalis-media-r"] == {
        "Weitere Blätter": ["fascia-thoracolumbalis-posterior-r", "fascia-thoracolumbalis-anterior-r"]}
    for s in strukturen:
        assert all(i[-2:] == s["id"][-2:] for ids in listen[s["id"]].values() for i in ids), s["id"]
        assert s["abfragbar"] is False


def test_datendatei_ist_aktuell_und_steht_nicht_im_atlas(faszien, texte):
    datei = json.loads((WURZEL / "app/data/faszien.json").read_text(encoding="utf-8"))["strukturen"]
    assert datei == faszien_strukturen(faszien, texte), "neu bauen: .venv/bin/python -I pipeline/build_faszien.py"
    atlas = {s["id"] for s in json.loads((WURZEL / "app/data/strukturen.json").read_text(encoding="utf-8"))["strukturen"]}
    assert not atlas & {s["id"] for s in datei}


def test_form_kommt_unveraendert_aus_der_vorlage(blend, faszien):
    from pipeline.build_faszien import baue_faszien
    from pipeline.zanatomy import weltgeometrie

    teile, bericht = baue_faszien(blend, faszien)
    assert [t[0] for t in teile] == [f.id for f in faszien]
    for f, (_, p, d) in zip(faszien, teile):
        punkte, dreiecke = weltgeometrie(blend, f.zanatomy)[:2]
        assert np.array_equal(p, punkte[np.unique(dreiecke)]), f.id  # ohne lose Punkte, sonst Punkt für Punkt
        assert len(dreiecke) - 1 <= len(d) == bericht[f.id]["dreiecke"], f.id  # höchstens eine doppelte Fläche weniger
        assert p[:, 0].mean() < 0, f"{f.id}: rechts ist x < 0"


def test_linke_seite_muss_das_spiegelbild_sein(blend, faszien, monkeypatch):
    from pipeline import build_faszien

    echt = build_faszien.weltgeometrie

    def schief(bf, name):
        p, *rest = echt(bf, name)
        return (p + [0.002, 0, 0] if name.endswith(".l") else p, *rest)

    monkeypatch.setattr(build_faszien, "weltgeometrie", schief)
    with pytest.raises(ValueError, match="nicht das Spiegelbild"):
        build_faszien.baue_faszien(blend, faszien[:1])


@pytest.mark.skipif(not KNOCHEN.exists(), reason="build/knochen.glb fehlt")
def test_lage_passt_zum_namen(blend, faszien):
    """Hüllen und Septen liegen längs an dem Knochen, den ihre Karte nennt."""
    from pipeline.build_faszien import baue_faszien
    from pipeline.build_nerven import lade_knochennetze

    knochen = lade_knochennetze(KNOCHEN)
    teile = {i: p for i, p, _ in baue_faszien(blend, faszien)[0]}

    def hoehe(id_):
        p = knochen[id_].vertices
        return p[:, 1].min(), p[:, 1].max()

    for id_, an in {
        "fascia-lata-r": "femur-r", "septum-intermusculare-femoris-laterale-r": "femur-r", "septum-intermusculare-femoris-mediale-r": "femur-r",
        "fascia-cruris-r": "tibia-r", "fascia-cruris-tiefes-blatt-r": "tibia-r", "septum-intermusculare-cruris-anterius-r": "fibula-r",
        "septum-intermusculare-cruris-posterius-r": "fibula-r", "fascia-brachii-r": "humerus-r", "fascia-antebrachii-r": "ulna-r",
        "septum-intermusculare-brachii-mediale-r": "humerus-r", "septum-intermusculare-brachii-laterale-r": "humerus-r",
    }.items():
        unten, oben = hoehe(an)
        assert unten - 0.03 < teile[id_][:, 1].mean() < oben + 0.03, f"{id_} neben {an}"
    # innen und außen: medial liegt näher an der Körpermitte
    for paar in ("femoris", "brachii"):
        innen, aussen = (teile[f"septum-intermusculare-{paar}-{s}-r"][:, 0].mean() for s in ("mediale", "laterale"))
        assert abs(innen) < abs(aussen), paar
    # Blätter der Fascia thoracolumbalis von hinten nach vorn
    tiefe = [teile[f"fascia-thoracolumbalis-{b}-r"][:, 2].mean() for b in ("posterior", "media", "anterior")]
    assert tiefe == sorted(tiefe)
