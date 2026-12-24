"""Ursprungs- und Ansatzflächen am Knochen (content/ansatzflaechen.toml, pipeline/build_ansaetze.py)."""

import json
import re
from pathlib import Path

import numpy as np
import pytest

from pipeline.build_ansaetze import KANTE, Ansatz, Oberflaeche, _naechste_punkte, lade_ansaetze, teile_kanten
from pipeline.muskeln import lade_muskeln

WURZEL = Path(__file__).resolve().parents[1]
LISTE = lade_ansaetze(WURZEL / "content" / "ansatzflaechen.toml")
BLEND = WURZEL / "daten" / "Startup.blend"
KNOCHEN = WURZEL / "build" / "knochen.glb"


def _liste(name: str) -> dict:
    """Eine der beiden Listen aus app/js/ansatzknochen.js."""
    text = (WURZEL / "app" / "js" / "ansatzknochen.js").read_text(encoding="utf-8")
    block = re.search(rf"export const {name} = (\{{.*?\n\}});", text, re.S)[1]
    return json.loads(re.sub(r",\s*\}$", "}", block))


def _knochen() -> dict:
    return _liste("ANSATZKNOCHEN")


def test_jeder_eintrag_gehoert_zu_einem_muskel():
    ids = {m.id for m in lade_muskeln(WURZEL / "content" / "muskeln.toml")}
    assert {a.id for a in LISTE} <= ids
    assert len(LISTE) == 144
    assert sum(bool(a.ursprung and a.ansatz) for a in LISTE) >= 70


def test_die_liste_der_app_passt_zur_zuordnung():
    knochen = _knochen()
    assert set(knochen) == {a.id.removesuffix("-r") for a in LISTE}
    bekannt = {s["id"] for s in json.loads((WURZEL / "app/data/strukturen.json").read_text(encoding="utf-8"))["strukturen"]}
    for a in LISTE:
        eintrag = knochen[a.id.removesuffix("-r")]
        assert set(eintrag) == {k for k, liste in (("u", a.ursprung), ("a", a.ansatz)) if liste}, a.id
        for liste in eintrag.values():
            assert liste and set(liste) <= bekannt, a.id


def test_fragen_der_uebung_stehen_in_der_app():
    assert _liste("ANSATZFRAGEN") == {a.id.removesuffix("-r"): a.fragen for a in LISTE if a.fragen}


@pytest.mark.parametrize(
    ("muskel", "u", "a"),
    [  # Stichprobe quer durch den Körper; die ersten fünf sind in der Vorlage umgekehrt beschriftet
        ("trapezius-descendens", {"os-occipitale"}, {"clavicula-r"}),
        ("pectoralis-minor", {"costa-3-r", "costa-4-r", "costa-5-r"}, {"scapula-r"}),
        ("scalenus-anterior", {"vertebra-c4", "vertebra-c5", "vertebra-c6"}, {"costa-1-r"}),
        ("obliquus-capitis-inferior", {"vertebra-c2"}, {"vertebra-c1"}),
        ("adductor-pollicis", {"os-capitatum-r"}, {"phalanx-proximalis-manus-1-r"}),
        ("deltoideus-spinalis", {"scapula-r"}, {"humerus-r"}),
        ("iliacus", {"os-coxae-r"}, {"femur-r"}),
        ("semitendinosus", {"os-coxae-r"}, {"tibia-r"}),
        ("biceps-femoris-caput-longum", {"os-coxae-r"}, {"fibula-r"}),
        ("masseter", {"os-zygomaticum-r", "os-temporale-r"}, {"mandibula"}),
    ],
)
def test_richtige_knochen(muskel, u, a):
    assert {k: set(v) for k, v in _knochen()[muskel].items()} == {"u": u, "a": a}


def test_serratus_ohne_linke_rippe():
    assert all(not k.endswith("-l") for k in _knochen()["serratus-anterior"]["u"])


def test_eintraege_werden_geprueft(tmp_path):
    datei = tmp_path / "a.toml"
    for text in ('[[muskel]]\nid = "x-l"\nursprung = ["A.or"]\n', '[[muskel]]\nid = "x-r"\n', '[[muskel]]\nid = "x-r"\nursprung = ["A.or"]\nansatz = ["A.or"]\n', '[[muskel]]\nid = "x-r"\nursprung = ["A.or"]\nfragen = "ua"\n'):
        datei.write_text(text, encoding="utf-8")
        with pytest.raises(ValueError):
            lade_ansaetze(datei)


def test_kanten_teilen_behaelt_flaeche_und_schliesst_dicht():
    p = np.array([[0, 0, 0], [0.02, 0, 0], [0.02, 0.01, 0], [0, 0.01, 0]], dtype=float)
    q, d = teile_kanten(p, np.array([[0, 1, 2], [0, 2, 3]]), 0.003)
    e = q[d]
    assert np.linalg.norm(e - np.roll(e, 1, axis=1), axis=2).max() <= 0.003 + 1e-9
    n = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0])
    assert (n[:, 2] > 0).all()  # Wicklung bleibt
    assert n[:, 2].sum() / 2 == pytest.approx(0.0002)
    kanten = np.sort(d[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), axis=1)
    einmal, anzahl = np.unique(kanten, axis=0, return_counts=True)
    rand = q[einmal[anzahl == 1]].mean(axis=1)
    assert anzahl.max() == 2
    assert (np.isclose(rand[:, 0], 0) | np.isclose(rand[:, 0], 0.02) | np.isclose(rand[:, 1], 0) | np.isclose(rand[:, 1], 0.01)).all()


def test_naechster_punkt_im_dreieck_und_am_rand():
    e = np.array([[[0, 0, 0], [1, 0, 0], [0, 1, 0]]] * 3, dtype=float)
    q = np.array([[0.2, 0.2, 1], [-1, 0.5, 0], [1, 1, 0]], dtype=float)
    assert _naechste_punkte(e, q) == pytest.approx(np.array([[0.2, 0.2, 0], [0, 0.5, 0], [0.5, 0.5, 0]]))


@pytest.mark.skipif(not (BLEND.exists() and KNOCHEN.exists()), reason="daten/ oder build/ fehlt")
def test_flaechen_liegen_auf_dem_knochen():
    from pipeline.blendfile import BlendFile
    from pipeline.build_ansaetze import baue_ansaetze
    from pipeline.build_nerven import lade_knochennetze

    netze = {n: m for n, m in lade_knochennetze(KNOCHEN).items() if n in ("os-coxae-r", "femur-r", "sesam")}
    auswahl = [Ansatz("iliacus-r", ["Iliacus muscle.or"], ["Iliopsoas muscle.er"])]
    teile, bericht = baue_ansaetze(BlendFile(BLEND), auswahl, netze)
    assert [t[0] for t in teile] == ["iliacus__u", "iliacus__a"]
    oben = Oberflaeche(netze)
    for _, p, _, _, _, normalen in teile:
        abstand = oben.finde(p)[2]
        assert np.median(abstand) == pytest.approx(0.0004, abs=0.0001)
        assert abstand.max() < 0.0015
        assert np.linalg.norm(normalen, axis=1) == pytest.approx(1)
        assert (p[:, 0] < 0).all()
    assert KANTE <= 0.004
    assert set(bericht["iliacus__u"][0]["knochen"]) == {"os-coxae-r"}
