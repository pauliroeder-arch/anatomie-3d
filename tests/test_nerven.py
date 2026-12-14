"""Nerven-Ebene: Inhalte aus content/nerven.toml, geprüft gegen Abschnitt 5 und die Muskeltabellen."""

from dataclasses import replace
from pathlib import Path

import pytest

WURZEL = Path(__file__).resolve().parents[1]
NERVEN = WURZEL / "content" / "nerven.toml"


@pytest.fixture(scope="module")
def nerven():
    from pipeline.nerven import lade_nerven

    return lade_nerven(NERVEN)


@pytest.fixture(scope="module")
def muskeln():
    from pipeline.muskeln import lade_muskeln

    return lade_muskeln(WURZEL / "content" / "muskeln.toml")


@pytest.fixture(scope="module")
def gebiete(nerven, muskeln, zf):
    from pipeline.nerven import versorgung

    return versorgung(nerven, muskeln, zf)


@pytest.fixture(scope="module")
def karten(nerven, muskeln, zf):
    from pipeline.nerven import nerv_strukturen

    return {s["id"]: s for s in nerv_strukturen(nerven, zf, muskeln)}


@pytest.fixture(scope="module")
def muskelkarten(muskeln, zf):
    from pipeline.muskeln import muskel_strukturen

    return {s["id"]: s for s in muskel_strukturen(muskeln, zf)}


def _liste(karte, titel):
    return next((x["ids"] for x in karte["listen"] if x["titel"] == titel), None)


def test_zwillinge(nerven):
    assert len(nerven) == 34
    rechts = [n for n in nerven if not n.zwilling_von]
    links = [n for n in nerven if n.zwilling_von]
    assert len(rechts) == len(links) == 17
    for n in links:
        assert n.id.endswith("-l") and n.seite == "links"
        assert n.zwilling_von.endswith("-r")
        assert not n.eltern or n.eltern.endswith("-l")
        assert not any(name.endswith(".r") for name in n.zanatomy)
    ischiadicus = next(n for n in links if n.id == "n-ischiadicus-l")
    assert ischiadicus.zanatomy == ["Sciatic nerve.l"]
    assert ischiadicus.eltern == "plexus-sacralis-l"


def test_texte_stehen_in_der_zusammenfassung(nerven, zf):
    from pipeline.nerven import pruefe_nerven

    assert pruefe_nerven(nerven, zf) == []


def test_verstoesse(nerven, zf):
    from pipeline.nerven import pruefe_nerven

    def mit(**aenderung):
        return [replace(n, **aenderung) if n.id == "n-femoralis-r" else n for n in nerven]

    assert len(pruefe_nerven(mit(karte=[{"titel": "Verlauf", "text": "zieht durch ein erfundenes Loch"}]), zf)) == 1
    assert len(pruefe_nerven(mit(plexus="Plexus gibt es nicht"), zf)) == 1
    assert len(pruefe_nerven(mit(eltern="n-gibt-es-nicht-r"), zf)) == 1


@pytest.mark.parametrize(
    "text, direkt, oder",
    [
        ("N. femoralis", ["n-femoralis"], []),
        ("N. femoralis + direkte Äste Pl. lumbalis", ["n-femoralis", "plexus-lumbalis"], []),
        ("N. obturatorius + N. femoralis", ["n-obturatorius", "n-femoralis"], []),
        ("tiefer Teil: N. obturatorius; sehniger Teil: N. tibialis", ["n-obturatorius", "n-tibialis"], []),
        ("Pl. sacralis oder Tibialis-Äste", [], ["plexus-sacralis", "n-tibialis"]),
        ("ventrale Äste Pl. sacralis", ["plexus-sacralis"], []),
        ("N. tibialis*", ["n-tibialis"], []),
        ("N. gluteus inferior", ["n-gluteus-inferior"], []),
        ("N. fibularis communis", ["n-fibularis-communis"], []),
        ("N. peroneus profundus", ["n-fibularis-profundus"], []),
        ("Caput mediale: N. plantaris medialis, Caput laterale: N. plantaris lateralis",
         ["n-plantaris-medialis", "n-plantaris-lateralis"], []),
        ("keine Angabe", [], []),
        # Arm und Rumpf
        ("N. musculocutaneus (C5–C6, bzw. C7)", ["n-musculocutaneus"], []),
        ("N. radialis, Ramus profundus (C7–C8)", ["n-radialis"], []),
        ("N. interosseus anterior (aus N. medianus) für Finger II und III; N. ulnaris für Finger IV und V",
         ["n-medianus", "n-ulnaris"], []),
        ("N. thoracodorsalis (C6–C7) oder Nn. subscapulares (C5–C6)", [], ["n-thoracodorsalis", "n-subscapulares"]),
        ("Nn. pectorales medialis (C8–Th1) und lateralis (C5–C7)", ["n-pectorales"], []),
        ("N. dorsalis scapulae; Äste Plexus cervicalis (C3–C5)", ["n-dorsalis-scapulae"], []),
        ("N. accessorius (Ramus externus); Äste Plexus cervicalis C2–C4", ["n-accessorius"], []),
        ("N. phrenicus (Plexus cervicalis, C3–C5)", ["n-phrenicus"], []),
        ("laterale Äste der Rr. posteriores (Rr. dorsales) der Spinalnerven", ["rr-dorsales"], []),
        ("Rr. anteriores der Spinalnerven Th5–Th12 (Nn. intercostales)", ["n-intercostales"], []),
        ("Rr. anteriores der Spinalnerven Th12–L3", ["spinalnerven"], []),
        ("Th8–Th12; untere Anteile: N. iliohypogastricus, N. ilioinguinalis, N. genitofemoralis",
         ["n-iliohypogastricus", "n-ilioinguinalis", "n-genitofemoralis"], []),
        ("N. thoracicus longus (C5–C7)", ["n-thoracicus-longus"], []),
        ("N. suprascapularis (C4–C6); akzessorisch N. axillaris möglich", ["n-suprascapularis", "n-axillaris"], []),
        ("N. subclavius (C5, C6)", ["n-subclavius"], []),
    ],
)
def test_innervation(text, direkt, oder):
    from pipeline.nerven import innervation

    assert innervation(text) == (direkt, oder)


def test_innervation_erkennt_wie_das_quiz(muskeln, zf):
    """Jede I-Zelle der Tabellen nennt mindestens einen Nerv."""
    from pipeline.muskeln import muskelzeilen
    from pipeline.nerven import innervation

    for m in muskeln:
        if m.seite == "rechts" and m.zeile:
            direkt, oder = innervation(muskelzeilen(zf)[m.zeile].zellen["I"])
            assert direkt or oder, m.id


def test_versorgung_zaehlt_wie_die_uebersicht(gebiete):
    erwartet = {
        "n-femoralis": 8, "n-obturatorius": 6, "n-gluteus-superior": 3, "n-gluteus-inferior": 1,
        "n-tibialis": 11, "n-fibularis-communis": 1, "n-fibularis-profundus": 6,
        "n-fibularis-superficialis": 2, "n-plantaris-medialis": 4, "n-plantaris-lateralis": 9,
        "plexus-lumbalis": 1, "plexus-sacralis": 4,
    }
    for nerv, anzahl in erwartet.items():
        for seite in ("r", "l"):
            assert len(gebiete[f"{nerv}-{seite}"]["direkt"]) == anzahl, (nerv, seite)
    for nerv in ("n-tibialis", "plexus-sacralis"):
        assert gebiete[f"{nerv}-r"]["oder"] == ["quadratus-femoris-r"]
        assert gebiete[f"{nerv}-l"]["oder"] == ["quadratus-femoris-l"]
    for nerv in ("n-saphenus", "n-suralis", "n-ischiadicus", "n-cutaneus-femoris-lateralis"):
        assert gebiete[f"{nerv}-r"] == {"direkt": [], "oder": []}
    assert all(i.endswith("-l") for i in gebiete["n-femoralis-l"]["direkt"])


def test_pectineus_zwei_nerven(muskelkarten):
    liste = next(x for x in muskelkarten["pectineus-r"]["listen"] if x["titel"] == "Nerv")
    assert liste == {"titel": "Nerv", "ids": ["n-obturatorius-r", "n-femoralis-r"], "offen": True}
    assert muskelkarten["pectineus-r"]["listen"][0] is liste
    links = next(x for x in muskelkarten["pectineus-l"]["listen"] if x["titel"] == "Nerv")
    assert links["ids"] == ["n-obturatorius-l", "n-femoralis-l"]


def test_oder_steht_getrennt(karten, muskelkarten):
    for nerv in ("n-tibialis-r", "plexus-sacralis-r"):
        assert "quadratus-femoris-r" not in (_liste(karten[nerv], "Versorgt direkt") or [])
        assert _liste(karten[nerv], "Versorgt (oder)") == ["quadratus-femoris-r"]
    liste = next(x for x in muskelkarten["quadratus-femoris-r"]["listen"] if x["titel"] == "Nerv")
    assert liste["ids"] == ["plexus-sacralis-r", "n-tibialis-r"]


def test_beide_nervenkarten_listen_den_pectineus(karten):
    assert "pectineus-r" in _liste(karten["n-femoralis-r"], "Versorgt direkt")
    assert "pectineus-r" in _liste(karten["n-obturatorius-r"], "Versorgt direkt")
    assert _liste(karten["n-femoralis-r"], "Versorgt direkt")[0] == "psoas-major-r"
    assert karten["n-femoralis-r"]["listen"][0]["offen"] is True


def test_ischiadicus_ueber_aeste(karten):
    k = karten["n-ischiadicus-r"]
    assert _liste(k, "Versorgt direkt") is None
    assert "semitendinosus-r" in _liste(k, "Über N. tibialis")
    assert "biceps-femoris-caput-breve-r" in _liste(k, "Über N. fibularis communis")
    assert _liste(k, "Über N. suralis") is None
    assert _liste(karten["n-tibialis-r"], "Über N. suralis") is None
    assert {"gastrocnemius-r", "abductor-hallucis-r"} <= set(k["gebiet_schwach"])
    assert k["gebiet"] == []
    assert _liste(k, "Äste") == ["n-tibialis-r", "n-fibularis-communis-r"]
    assert all(not x["ids"] == [] for x in k["listen"])  # leere Listen fehlen


def test_gluteus_inferior_konstruiert(karten):
    k = karten["n-gluteus-inferior-r"]
    assert k["konstruiert"] is True
    assert "konstruiert" in k["hinweis"]
    assert k["gebiet"] == ["gluteus-maximus-r"]
    assert karten["n-gluteus-superior-r"]["konstruiert"] is False
    assert karten["n-gluteus-superior-r"]["hinweis"] == ""


def test_eintrag_felder(karten):
    k = karten["n-ischiadicus-l"]
    assert k["typ"] == "nerv" and k["ebene"] == "nerven" and k["seite"] == "links"
    assert k["latein"] == "N. ischiadicus" and k["region"] == "Plexus sacralis"
    assert k["im_skript"] is True and k["quellen"] == ["zusammenfassung"]
    assert k["kern"][0] == "**Segmente:** L4–S3"
    assert "ischiadicus" in k["suchbegriffe"] and "Nervus ischiadicus" in k["suchbegriffe"]
    assert k["mehr"][0] == "dickster Nerv des Körpers"
    assert k["deutsch"] == ""
    plexus = karten["plexus-sacralis-r"]
    assert "Nerve to piriformis muscle" not in plexus["suchbegriffe"]


def test_zanatomy_namen_existieren(blend, nerven):
    namen = set(blend.objekte())
    for n in nerven:
        for name in n.zanatomy:
            assert name in namen, (n.id, name)


OBERE_GRUPPEN = (
    "Schultergürtelmuskeln", "Schultergelenkmuskeln", "Oberarmmuskeln", "Unterarmmuskeln (Flexoren)",
    "Unterarmmuskeln (Extensoren)", "Handmuskeln", "Bauchmuskeln", "Rückenmuskeln (autochthon)", "Atemmuskeln",
)


def test_jede_i_zelle_aus_3b_nennt_einen_nerv(zf):
    """Alle Muskelzeilen von Arm und Rumpf: Spalte I ergibt mindestens einen erkannten Nerv."""
    from pipeline.nerven import innervation

    anzahl = 0
    for gruppe in OBERE_GRUPPEN:
        for tabelle in zf.tabellen(gruppe):
            if "Innervation (I)" not in tabelle.kopf:
                continue
            i = tabelle.kopf.index("Innervation (I)")
            for zelle in tabelle.zeilen:
                if not zelle[i]:  # Zwischenzeilen „Thenar“ …
                    continue
                anzahl += 1
                direkt, oder = innervation(zelle[i])
                assert direkt or oder, (zelle[0], zelle[i])
    assert anzahl == 73


def _kopf(nerv_id, plexus):
    from pipeline.nerven import Nerv

    return [Nerv(id=nerv_id + "-r", plexus=plexus, seite="rechts"),
            Nerv(id=nerv_id + "-l", plexus=plexus, seite="links", zwilling_von=nerv_id + "-r")]


def test_plexus_von_arm_und_rumpf():
    from pipeline.nerven import PLEXUS

    assert {"Plexus brachialis", "Plexus cervicalis", "Rumpf"} <= set(PLEXUS)


def test_versorgung_arm_und_rumpf(muskeln, zf):
    """Auch die Muskeln von Abschnitt 3b bekommen ihren Nerv; das unpaarige Zwerchfell hängt an beiden Seiten."""
    from pipeline.nerven import muskel_nerven, versorgung

    nerven = [n for nid, px in (("n-axillaris", "Plexus brachialis"), ("n-phrenicus", "Plexus cervicalis"),
                                ("n-thoracicus-longus", "Plexus brachialis")) for n in _kopf(nid, px)]
    gebiete = versorgung(nerven, muskeln, zf)
    assert gebiete["n-axillaris-r"]["direkt"][:3] == ["deltoideus-clavicularis-r", "deltoideus-acromialis-r",
                                                       "deltoideus-spinalis-r"]
    assert "teres-minor-l" in gebiete["n-axillaris-l"]["direkt"]
    assert gebiete["n-thoracicus-longus-r"]["direkt"] == ["serratus-anterior-r"]
    assert gebiete["n-phrenicus-r"]["direkt"] == gebiete["n-phrenicus-l"]["direkt"] == ["diaphragma"]
    zwerchfell = next(m for m in muskeln if m.id == "diaphragma")
    assert muskel_nerven(zwerchfell, zf) == ["n-phrenicus-r", "n-phrenicus-l"]
