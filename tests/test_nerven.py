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
    assert len(nerven) == 112
    rechts = [n for n in nerven if not n.zwilling_von]
    links = [n for n in nerven if n.zwilling_von]
    assert len(rechts) == len(links) == 56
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
        "plexus-lumbalis": 1, "plexus-sacralis": 5,
    }
    for nerv, anzahl in erwartet.items():
        for seite in ("r", "l"):
            assert len(gebiete[f"{nerv}-{seite}"]["direkt"]) == anzahl, (nerv, seite)
    for nerv in ("n-tibialis", "plexus-sacralis"):
        assert gebiete[f"{nerv}-r"]["oder"] == gebiete[f"{nerv}-l"]["oder"] == []
    for nerv in ("n-saphenus", "n-suralis", "n-ischiadicus", "n-cutaneus-femoris-lateralis"):
        assert gebiete[f"{nerv}-r"] == {"direkt": [], "oder": []}
    assert all(i.endswith("-l") for i in gebiete["n-femoralis-l"]["direkt"])


def test_pectineus_zwei_nerven(muskelkarten):
    liste = next(x for x in muskelkarten["pectineus-r"]["listen"] if x["titel"] == "Nerv")
    assert liste == {"titel": "Nerv", "ids": ["n-obturatorius-r", "n-femoralis-r"], "offen": True}
    assert muskelkarten["pectineus-r"]["listen"][0] is liste
    links = next(x for x in muskelkarten["pectineus-l"]["listen"] if x["titel"] == "Nerv")
    assert links["ids"] == ["n-obturatorius-l", "n-femoralis-l"]


def test_quadratus_femoris_aus_dem_plexus_sacralis(karten, muskelkarten):
    # DC und WP: N. musculi quadrati femoris aus dem Plexus sacralis; „Tibialis-Äste“ steht in keiner Quelle.
    assert "quadratus-femoris-r" in _liste(karten["plexus-sacralis-r"], "Versorgt direkt")
    assert "quadratus-femoris-r" not in _liste(karten["n-tibialis-r"], "Versorgt direkt")
    assert _liste(karten["plexus-sacralis-r"], "Versorgt (oder)") is None
    liste = next(x for x in muskelkarten["quadratus-femoris-r"]["listen"] if x["titel"] == "Nerv")
    assert liste["ids"] == ["plexus-sacralis-r"]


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


ARM_RUMPF = {  # Nerv-ID (rechts) → (Plexus, Röhre?)
    "plexus-brachialis": ("Plexus brachialis", True), "n-dorsalis-scapulae": ("Plexus brachialis", True),
    "n-thoracicus-longus": ("Plexus brachialis", True), "n-suprascapularis": ("Plexus brachialis", True),
    "n-subclavius": ("Plexus brachialis", True), "n-pectorales": ("Plexus brachialis", True),
    "n-subscapulares": ("Plexus brachialis", True), "n-thoracodorsalis": ("Plexus brachialis", True),
    "n-axillaris": ("Plexus brachialis", True), "n-musculocutaneus": ("Plexus brachialis", True),
    "n-radialis": ("Plexus brachialis", True), "n-medianus": ("Plexus brachialis", True),
    "n-ulnaris": ("Plexus brachialis", True), "n-phrenicus": ("Plexus cervicalis", False),
    "n-accessorius": ("Rumpf", True), "n-intercostales": ("Rumpf", True), "n-iliohypogastricus": ("Rumpf", True),
    "n-ilioinguinalis": ("Rumpf", False), "n-genitofemoralis": ("Rumpf", True), "rr-dorsales": ("Rumpf", False),
}
OHNE_ROEHRE_HINWEIS = "Im 3D-Modell nicht enthalten (fehlt in der Modellquelle); die Karte zeigt Verlauf und Versorgung."


def test_arm_und_rumpf_nerven(nerven):
    nach_id = {n.id: n for n in nerven}
    for nerv_id, (plexus, roehre) in ARM_RUMPF.items():
        for seite in ("r", "l"):
            n = nach_id[f"{nerv_id}-{seite}"]
            assert n.plexus == plexus and bool(n.zanatomy) == roehre, n.id
            assert n.hinweis == ("" if roehre else OHNE_ROEHRE_HINWEIS), n.id
            assert n.karte, n.id
    assert sum(1 for n in nerven if not n.zwilling_von and n.zanatomy) == 15 + 17 + 9 + 10  # 19 außerhalb des Skripts (V3)
    assert nach_id["n-axillaris-l"].eltern == "plexus-brachialis-l"
    assert nach_id["n-phrenicus-l"].eltern == ""
    assert "Axillary nerve.l" in nach_id["n-axillaris-l"].zanatomy


def test_versorgung_arm_und_rumpf_zaehlt(gebiete):
    erwartet = {
        "n-dorsalis-scapulae": 3, "n-thoracicus-longus": 1, "n-suprascapularis": 2, "n-subclavius": 1,
        "n-pectorales": 2, "n-subscapulares": 1, "n-thoracodorsalis": 1, "n-axillaris": 6,
        "n-musculocutaneus": 4, "n-radialis": 16, "n-medianus": 11, "n-ulnaris": 10, "n-phrenicus": 1,
        "n-accessorius": 3, "n-intercostales": 5, "n-iliohypogastricus": 2, "n-ilioinguinalis": 2,
        "n-genitofemoralis": 1, "rr-dorsales": 9,
    }
    for nerv, anzahl in erwartet.items():
        for seite in ("r", "l"):
            assert len(gebiete[f"{nerv}-{seite}"]["direkt"]) == anzahl, (nerv, seite)
    assert gebiete["plexus-brachialis-r"] == {"direkt": [], "oder": []}
    assert gebiete["n-subscapulares-r"]["oder"] == ["teres-major-r"]
    assert gebiete["n-thoracodorsalis-l"]["oder"] == ["teres-major-l"]


@pytest.mark.parametrize("muskel, nerv", [
    ("deltoideus-acromialis", "n-axillaris"), ("serratus-anterior", "n-thoracicus-longus"),
    ("supinator", "n-radialis"), ("supraspinatus", "n-suprascapularis"), ("subclavius", "n-subclavius"),
    ("rhomboideus-major", "n-dorsalis-scapulae"), ("latissimus-dorsi", "n-thoracodorsalis"),
    ("coracobrachialis", "n-musculocutaneus"), ("pronator-teres", "n-medianus"), ("adductor-pollicis", "n-ulnaris"),
    ("trapezius-descendens", "n-accessorius"), ("rectus-abdominis", "n-intercostales"),
    ("multifidi", "rr-dorsales"), ("pectoralis-major", "n-pectorales"),
])
def test_muskel_im_gebiet_seines_nervs(gebiete, muskel, nerv):
    for seite in ("r", "l"):
        assert f"{muskel}-{seite}" in gebiete[f"{nerv}-{seite}"]["direkt"]


def test_zwerchfell_an_beiden_phrenicus(gebiete, karten, muskelkarten):
    for seite in ("r", "l"):
        assert gebiete[f"n-phrenicus-{seite}"]["direkt"] == ["diaphragma"]
    (liste,) = [x for x in muskelkarten["diaphragma"]["listen"] if x["titel"] == "Nerv"]
    assert liste["ids"] == ["n-phrenicus-r", "n-phrenicus-l"]
    assert _liste(karten["n-phrenicus-r"], "Versorgt direkt") == ["diaphragma"]


def test_jeder_genannte_nerv_hat_das_gebiet_in_3b(muskeln, zf, gebiete):
    """Jeder Muskel aus 3b erscheint im Gebiet jedes Nervs, den Spalte I nennt (direkt oder „oder“)."""
    from pipeline.muskeln import OBERE_GRUPPEN, muskelzeilen
    from pipeline.nerven import innervation

    zeilen = muskelzeilen(zf, OBERE_GRUPPEN)
    geprueft = 0
    for m in muskeln:
        if m.zeile not in zeilen:
            continue
        direkt, oder = innervation(zeilen[m.zeile].zellen["I"])
        for nerv_id in direkt + oder:
            if nerv_id == "spinalnerven":  # kein eigener Eintrag
                continue
            seiten = ("-r", "-l") if not m.seite else ("-l",) if m.seite == "links" else ("-r",)
            for seite in seiten:
                gebiet = gebiete[nerv_id + seite]
                assert m.id in gebiet["direkt"] + gebiet["oder"], (m.id, nerv_id + seite)
                geprueft += 1
    assert geprueft > 100


def test_karten_ohne_roehre(karten):
    for nerv in ("n-phrenicus", "n-ilioinguinalis", "rr-dorsales"):
        assert karten[f"{nerv}-r"]["hinweis"] == OHNE_ROEHRE_HINWEIS
    k = karten["n-radialis-r"]
    assert k["hinweis"] == "" and k["region"] == "Plexus brachialis"
    assert any(z.startswith("**Ausfall:** **obere Radialislähmung**") for z in k["kern"])
    assert "Nervus radialis" in k["suchbegriffe"]


def test_muskeln_ausserhalb_des_skripts_stimmen_auch(karten):
    """Nerven aus dem Skript führen Muskeln außerhalb des Skripts nur unter „stimmt auch“ (`gebiet_schwach`)."""
    for nerv, muskel, zahl in (("n-accessorius", "sternocleidomastoideus", 1), ("rr-dorsales", "splenius-capitis", 13),
                               ("n-intercostales", "transversus-thoracis", 4), ("plexus-sacralis", "coccygeus", 3)):
        for seite in ("r", "l"):
            k = karten[f"{nerv}-{seite}"]
            dazu = next(liste["ids"] for liste in k["listen"] if liste["titel"] == "Versorgt auch (nicht im Skript)")
            assert len(dazu) == zahl and f"{muskel}-{seite}" in dazu, (nerv, seite, dazu)
            assert set(dazu) <= set(k["gebiet_schwach"]) and not set(dazu) & set(k["gebiet"])


def test_nerven_ausserhalb_des_skripts(gebiete, nerven):
    """V3: Nur diese Nerven zählen auch Muskeln, die nicht im Skript stehen; die anderen Gebiete bleiben unverändert."""
    from pipeline.nerven import innervation

    neu = {n.id for n in nerven if not n.skript}
    assert len(neu) == 38
    anzahl = {"n-facialis": 21, "n-mandibularis": 6, "n-pudendus": 3, "n-trigeminus": 0,
              "n-oculomotorius": 5, "n-trochlearis": 1, "n-abducens": 1, "n-glossopharyngeus": 5, "n-hypoglossus": 2, "n-vagus": 10}
    for nerv, zahl in anzahl.items():
        for seite in ("r", "l"):
            assert len(gebiete[f"{nerv}-{seite}"]["direkt"]) == zahl, (nerv, seite)
            assert all(i.endswith(f"-{seite}") or i in ("sphincter-ani-externus", "arytenoideus-transversus") for i in gebiete[f"{nerv}-{seite}"]["direkt"])
    assert innervation("Nervi temporales profundi aus dem Nervus mandibularis (V3)") == (["n-mandibularis"], [])
    assert innervation("N. facialis: R. marginalis mandibularis") == (["n-facialis"], [])
    # Äste ohne eigenen Eintrag führen zum Stamm, das Geflecht am Rachen zu beiden Nerven
    assert innervation("N. laryngeus recurrens (X): N. laryngeus inferior") == (["n-vagus"], [])
    assert innervation("Plexus pharyngeus (IX und X)") == (["n-glossopharyngeus", "n-vagus"], [])
