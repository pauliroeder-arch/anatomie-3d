"""Lymphknoten: Zuordnung aus content/lymphknoten.toml, Texte aus Abschnitt 12, Form und Lage aus der Vorlage."""

import json
from dataclasses import replace
from pathlib import Path

import numpy as np
import pytest
from scipy.spatial import cKDTree

from pipeline.gefaesse import lies_abschnitt
from pipeline.lymphknoten import ABSCHNITT, lade_gruppen, lymphknoten_strukturen, pruefe_gruppen

WURZEL = Path(__file__).resolve().parents[1]
NACHBARN = [WURZEL / "build" / f"{n}.glb" for n in ("gefaesse", "muskeln", "knochen", "organe")]


@pytest.fixture(scope="module")
def gruppen():
    return lade_gruppen(WURZEL / "content" / "lymphknoten.toml")


@pytest.fixture(scope="module")
def texte():
    return lies_abschnitt((WURZEL / "content" / "zusammenfassung.md").read_text(encoding="utf-8"), ABSCHNITT)


@pytest.fixture(scope="module")
def gebaut(blend, gruppen):
    from pipeline.build_lymphknoten import baue_lymphknoten

    return baue_lymphknoten(blend, gruppen)


def test_inhalte_sind_vollstaendig_und_belegt(gruppen, texte):
    assert pruefe_gruppen(gruppen, texte) == []
    assert len(gruppen) == 22 and sum(g.paarig for g in gruppen) == 16
    for name, t in texte.items():
        assert t["quellen"] and all(q["url"].startswith("https://flexikon.doccheck.com/de/") for q in t["quellen"]), name
        assert t["deutsch"], f"{name}: deutscher Name fehlt"
        assert t["zeilen"][0].startswith("**Lage:**") and t["zeilen"][1].startswith("**Zufluss:**"), name


@pytest.mark.parametrize(
    ("id_", "aenderung", "meldung"),
    [
        ("nodi-axillares-r", {"region": "Achsel"}, "Region „Achsel“ unbekannt"),
        ("nodi-axillares-r", {"zanatomy": ["Coeliac nodes"]}, "passt nicht zur Seite"),
        ("nodi-coeliaci", {"zanatomy": ["Occipital nodes.r"]}, "passt nicht zur Seite"),
        ("nodi-axillares-r", {"zanatomy": ["Interpectoral nodes.r"]}, "gehört schon zu"),
        ("nodi-axillares-r", {"zanatomy": []}, "kein Netz"),
        ("nodi-axillares-r", {"weiter": ["ductus-thoracicus"]}, "gibt es nicht"),
        ("nodi-coeliaci", {"weiter": ["nodi-axillares-r"]}, "gilt nur für eine Seite"),
        ("nodi-axillares-r", {"latein": "Nodi axillares"}, "keine Zeile „Nodi axillares“"),
        ("nodi-axillares-r", {"id": "nodi-axillares-l"}, "darf nicht links sein"),
    ],
)
def test_pruefung_meldet_fehler(gruppen, texte, id_, aenderung, meldung):
    falsch = [replace(g, **aenderung) if g.id == id_ else g for g in gruppen]
    assert any(meldung in f for f in pruefe_gruppen(falsch, texte))


def test_pruefung_meldet_fehlende_quelle_und_verwaiste_zeile(gruppen, texte):
    name = gruppen[0].latein
    assert any("ohne Quelle" in f for f in pruefe_gruppen(gruppen, {**texte, name: {**texte[name], "quellen": []}}))
    assert any("hat keinen Eintrag" in f for f in pruefe_gruppen(gruppen[1:], texte))


def test_unbekanntes_feld_bricht_ab(tmp_path):
    datei = tmp_path / "l.toml"
    datei.write_text('[[gruppe]]\nid = "nodi-x"\nfarbe = "rot"\n', encoding="utf-8")
    with pytest.raises(ValueError, match="unbekanntes Feld „farbe“"):
        lade_gruppen(datei)


def test_abfluss_steht_auf_beiden_karten_und_im_text(gruppen, texte):
    strukturen = lymphknoten_strukturen(gruppen, texte)
    nach_id = {s["id"]: s for s in strukturen}
    listen = {s["id"]: {e["titel"]: e["ids"] for e in s["listen"]} for s in strukturen}
    assert len(strukturen) == 6 + 2 * 16
    assert listen["nodi-inguinales-l"] == {"Fließt weiter zu": ["nodi-iliaci-externi-l"]}
    assert listen["nodi-iliaci-externi-l"] == {"Fließt weiter zu": ["nodi-iliaci-communes"], "Bekommt Lymphe aus": ["nodi-inguinales-l"]}
    assert set(listen["nodi-iliaci-communes"]["Bekommt Lymphe aus"]) == {f"nodi-iliaci-{t}-{s}" for t in ("externi", "interni") for s in "rl"}
    # Jeder Pfeil ist im Kartentext der abgebenden Gruppe unter „Abfluss“ genannt.
    wort = {"nodi-cervicales-profundi": "tiefe Halslymphknoten", "nodi-axillares": "Achsellymphknoten", "nodi-lumbales": "Lendenlymphknoten",
            "nodi-iliaci-communes": "gemeinsame Beckenlymphknoten", "nodi-iliaci-externi": "äußere Beckenlymphknoten"}
    for s in strukturen:
        assert s["abfragbar"] is False
        abfluss = " ".join(z for z in s["kern"] + s["mehr"] if z.startswith("**Abfluss:**"))
        for ziel in listen[s["id"]].get("Fließt weiter zu", []):
            assert wort[ziel.removesuffix("-r").removesuffix("-l")] in abfluss, f"{s['id']} → {ziel}"
            assert nach_id[ziel]["seite"] in ("", s["seite"])


def test_datendatei_ist_aktuell_und_steht_nicht_im_atlas(gruppen, texte):
    datei = json.loads((WURZEL / "app/data/lymphknoten.json").read_text(encoding="utf-8"))["strukturen"]
    assert datei == lymphknoten_strukturen(gruppen, texte), "neu bauen: .venv/bin/python -I pipeline/build_lymphknoten.py"
    for name in ("strukturen", "gefaesse", "faszien", "weiblich"):
        fremd = {s["id"] for s in json.loads((WURZEL / f"app/data/{name}.json").read_text(encoding="utf-8"))["strukturen"]}
        assert not fremd & {s["id"] for s in datei}, name


def test_jeder_knoten_bleibt_an_seinem_platz_und_wird_6_mm_gross(blend, gruppen, gebaut):
    from pipeline.build_lymphknoten import DURCHMESSER, einzelne
    from pipeline.geometrie import bereinigen
    from pipeline.zanatomy import weltgeometrie

    teile, bericht = gebaut
    assert [t[0] for t in teile] == [g.id for g in gruppen]
    for g, (_, p, d) in zip(gruppen, teile):
        vorlage = np.concatenate([bereinigen(*weltgeometrie(blend, n)[:2])[0] for n in g.zanatomy])
        assert len(vorlage) == len(p), g.id
        anzahl, nummer = einzelne(p, d)
        assert anzahl == bericht[g.id]["knoten"], f"{g.id}: vergrößert berühren sich keine Netze"
        for i in range(anzahl):
            neu, alt = p[nummer == i], vorlage[nummer == i]
            assert np.ptp(neu, axis=0).max() == pytest.approx(DURCHMESSER, abs=1e-6)
            assert np.allclose((neu.min(0) + neu.max(0)) / 2, (alt.min(0) + alt.max(0)) / 2, atol=1e-6), g.id
        if g.paarig:
            assert np.array(bericht[g.id]["mitten"])[:, 0].max() < 0, f"{g.id}: rechts ist x < 0"
    assert sum(b["knoten"] for b in bericht.values()) == 247
    assert 20 <= bericht["nodi-axillares-r"]["knoten"] <= 30, "wie im Kartentext"


def test_linke_seite_muss_das_spiegelbild_sein(blend, gruppen, monkeypatch):
    from pipeline import build_lymphknoten

    echt = build_lymphknoten.weltgeometrie

    def schief(bf, name):
        p, *rest = echt(bf, name)
        return (p + [0.002, 0, 0] if name.endswith(".l") else p, *rest)

    monkeypatch.setattr(build_lymphknoten, "weltgeometrie", schief)
    with pytest.raises(ValueError, match="nicht das Spiegelbild"):
        build_lymphknoten.baue_lymphknoten(blend, gruppen[:1])


@pytest.mark.skipif(not all(p.exists() for p in NACHBARN), reason="build/*.glb fehlt")
def test_lage_passt_zum_kartentext(gebaut):
    """Die Knoten liegen an dem Gefäß, Muskel, Knochen oder Organ, das ihre Karte nennt (Median der Abstände in mm)."""
    from pipeline.build_nerven import lade_knochennetze

    netze = {}
    for pfad in NACHBARN:
        netze |= lade_knochennetze(pfad)
    for id_, nachbarn, grenze in [
        ("nodi-occipitales-r", ["os-occipitale"], 6),
        ("nodi-retroauriculares-r", ["sternocleidomastoideus-r", "os-temporale-r"], 10),
        ("nodi-parotidei-r", ["glandula-parotidea-r"], 10),
        ("nodi-submentales-submandibulares-r", ["mylohyoideus-r"], 10),
        ("nodi-cervicales-superficiales-r", ["platysma-r"], 6),
        ("nodi-cervicales-superficiales-r", ["v-jugularis-externa-r"], 20),
        ("nodi-cervicales-profundi-r", ["v-jugularis-interna-r"], 10),
        ("nodi-supraclaviculares-r", ["clavicula-r"], 15),
        ("nodi-interpectorales-r", ["pectoralis-major-r"], 10),
        ("nodi-interpectorales-r", ["pectoralis-minor-r"], 10),
        ("nodi-parasternales-r", ["corpus-sterni", "manubrium-sterni"], 10),
        ("nodi-intercostales-r", [f"costa-{i}-r" for i in range(1, 13)], 10),
        ("nodi-paratracheales", ["trachea"], 10),
        ("nodi-tracheobronchiales", ["trachea"], 10),
        ("nodi-coeliaci", ["truncus-coeliacus"], 10),
        ("nodi-mesenterici-superiores", ["a-mesenterica-superior", "intestinum-tenue"], 6),
        ("nodi-lumbales", ["aorta", "v-cava-inferior"], 10),
        ("nodi-iliaci-communes", ["a-iliaca-communis-r", "v-iliaca-communis-r", "a-iliaca-communis-l", "v-iliaca-communis-l"], 10),
        ("nodi-iliaci-externi-r", ["a-iliaca-externa-r", "v-iliaca-externa-r"], 10),
        ("nodi-iliaci-interni-r", ["a-iliaca-interna-r", "a-glutea-superior-r", "a-glutea-inferior-r"], 10),
        ("nodi-obturatorii-r", ["a-obturatoria-r"], 10),
        ("nodi-inguinales-r", ["v-femoralis-r", "v-saphena-magna-r"], 10),
        ("nodi-poplitei-r", ["v-poplitea-r", "v-saphena-parva-r"], 10),
    ]:
        punkte = np.concatenate([netze[n].vertices for n in nachbarn])
        abstand = np.median(cKDTree(punkte).query(np.array(gebaut[1][id_]["mitten"]))[0]) * 1000
        assert abstand < grenze, f"{id_}: {abstand:.1f} mm von {nachbarn}"
