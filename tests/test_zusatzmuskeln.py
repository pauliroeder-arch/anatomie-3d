"""Muskeln außerhalb des Skripts aus Abschnitt 3c der Zusammenfassung: Karte aus der Tabellenzeile, Quelle aus dem Link."""

from pathlib import Path

import pytest

WURZEL = Path(__file__).resolve().parents[1]
TOML = WURZEL / "content" / "muskeln.toml"

# Überschrift in Abschnitt 3c → Region der App und IDs (rechte Seite)
GRUPPEN = {
    "Kurze Nackenmuskeln": ("Hals", [
        "rectus-capitis-posterior-major-r", "rectus-capitis-posterior-minor-r", "obliquus-capitis-superior-r",
        "obliquus-capitis-inferior-r", "rectus-capitis-anterior-r", "rectus-capitis-lateralis-r"]),
    "Rückenmuskeln (tiefe Schicht)": ("Rückenmuskeln (weitere)", [
        "semispinalis-thoracis-r", "semispinalis-cervicis-r", "spinalis-capitis-r", "rotatores-r", "interspinales-r",
        "intertransversarii-r", "levatores-costarum-r", "serratus-posterior-superior-r", "serratus-posterior-inferior-r"]),
    "Brust- und Bauchwand (weitere)": ("Rumpf", ["intercostales-intimi-r", "transversus-thoracis-r", "pyramidalis-r"]),
    "Beckenboden": ("Beckenboden", ["pubococcygeus-r", "puboanalis-r", "iliococcygeus-r", "coccygeus-r", "sphincter-ani-externus-r"]),
    "Halsmuskeln": ("Hals", [
        "sternocleidomastoideus-r", "scalenus-anterior-r", "scalenus-medius-r", "scalenus-posterior-r", "platysma-r",
        "digastricus-r", "stylohyoideus-r", "mylohyoideus-r", "geniohyoideus-r", "sternohyoideus-r", "omohyoideus-r",
        "sternothyroideus-r", "thyrohyoideus-r", "longus-colli-r", "longus-capitis-r", "splenius-capitis-r", "splenius-cervicis-r"]),
    "Kaumuskeln": ("Kopf", ["masseter-r", "temporalis-r", "pterygoideus-medialis-r", "pterygoideus-lateralis-r"]),
    "Mimische Muskeln": ("Mimische Muskeln", [
        "occipitofrontalis-r", "temporoparietalis-r", "corrugator-supercilii-r", "procerus-r", "orbicularis-oculi-r",
        "nasalis-r", "depressor-septi-nasi-r", "levator-labii-superioris-alaeque-nasi-r",
        "levator-labii-superioris-r", "zygomaticus-minor-r", "zygomaticus-major-r", "levator-anguli-oris-r",
        "risorius-r", "buccinator-r", "orbicularis-oris-r", "depressor-anguli-oris-r",
        "depressor-labii-inferioris-r", "mentalis-r"]),
    "Augenmuskeln": ("Augenmuskeln", [
        "rectus-superior-r", "rectus-inferior-r", "rectus-medialis-r", "rectus-lateralis-r", "obliquus-superior-r",
        "obliquus-inferior-r", "levator-palpebrae-superioris-r"]),
    "Zungen- und Rachenmuskeln": ("Zunge und Rachen", [
        "genioglossus-r", "hyoglossus-r", "constrictor-pharyngis-superior-r", "constrictor-pharyngis-medius-r",
        "constrictor-pharyngis-inferior-r", "stylopharyngeus-r", "palatopharyngeus-r"]),
    "Kehlkopfmuskeln": ("Kehlkopfmuskeln", [
        "cricothyroideus-r", "cricoarytenoideus-posterior-r", "cricoarytenoideus-lateralis-r", "thyroarytenoideus-r",
        "arytenoideus-transversus", "aryepiglotticus-r"]),
}


@pytest.fixture(scope="module")
def muskeln():
    from pipeline.muskeln import lade_muskeln

    return lade_muskeln(TOML)


@pytest.fixture(scope="module")
def karten(muskeln, zf):
    from pipeline.muskeln import muskel_strukturen

    return {s["id"]: s for s in muskel_strukturen(muskeln, zf)}


def test_jede_zeile_von_3c_hat_genau_einen_muskel(muskeln, zf):
    from pipeline.muskeln import zusatzzeilen

    zeilen = zusatzzeilen(zf)
    je_gruppe: dict[str, list[str]] = {}
    for m in muskeln:
        if m.zusatz and not m.zwilling_von:
            je_gruppe.setdefault(zeilen[m.zusatz].gruppe, []).append(m.id)
    assert je_gruppe == {gruppe: ids for gruppe, (_, ids) in GRUPPEN.items()}
    assert sorted(m.zusatz for m in muskeln if m.zusatz and not m.zwilling_von) == sorted(zeilen)


def test_karte_zeigt_die_zeile_und_die_quellen_und_nicht_im_skript(karten, zf):
    from pipeline.muskeln import zusatzquellen

    k = karten["rectus-capitis-posterior-minor-r"]
    assert k["kern"] == [
        "**U:** Tuberculum posterius des Atlas",
        "**A:** Linea nuchae inferior des Os occipitale",
        "**I:** mediale Äste der Rr. posteriores der Spinalnerven C1 (N. suboccipitalis)",
        "**Funktion:** einseitig: leichte Neigung und Drehung des Kopfes zur selben Seite. Beidseitig: hilft bei der Dorsalextension des Kopfes",
    ]
    assert (k["region"], k["mehr"], k["im_skript"]) == ("Hals", ["**Gruppe:** Kurze Nackenmuskeln"], False)
    assert k["quellen"] == ["doccheck-musculus-rectus-capitis-posterior-minor", "wikipedia-musculus-rectus-capitis-posterior-minor"]
    quellen = zusatzquellen(zf)
    assert quellen[k["quellen"][0]] == {
        "titel": "DocCheck Flexikon: Musculus rectus capitis posterior minor",
        "url": "https://flexikon.doccheck.com/de/Musculus_rectus_capitis_posterior_minor"}
    assert quellen[k["quellen"][1]]["titel"] == "Wikipedia: Musculus rectus capitis posterior minor"


def test_alle_karten_vollstaendig_beide_seiten(karten, zf):
    from pipeline.muskeln import zusatzquellen

    quellen = zusatzquellen(zf)
    for gruppe, (region, ids) in GRUPPEN.items():
        for i in ids:
            for kennung in (i, i[:-2] + "-l") if i.endswith("-r") else (i,):
                k = karten[kennung]
                assert k["region"] == region and k["im_skript"] is False, kennung
                assert k["mehr"] == [f"**Gruppe:** {gruppe}"], kennung
                assert k["quellen"] and set(k["quellen"]) <= set(quellen), kennung
                assert "[" not in " ".join(k["kern"]) and all(z.split(":** ")[1].strip() for z in k["kern"]), kennung


def test_eigene_kapitel_nicht_mit_dem_skript_gemischt(karten):
    """„Heute“ bildet Kapitel aus der Region: Eine Region von Skriptmuskeln bekommt keine Zusatzmuskeln."""
    skript = {k["region"] for k in karten.values() if k["im_skript"]}
    assert not skript & {region for region, _ in GRUPPEN.values()}


def test_nerv_der_zusatzmuskeln_wird_verlinkt(karten):
    assert karten["semispinalis-thoracis-l"]["listen"] == [{"titel": "Nerv", "ids": ["rr-dorsales-l"], "offen": True}]
    assert karten["serratus-posterior-superior-r"]["listen"] == [{"titel": "Nerv", "ids": ["n-intercostales-r"], "offen": True}]


def test_nerven_der_augen_zungen_rachen_und_kehlkopfmuskeln(karten):
    def nerven(kennung):
        return karten[kennung]["listen"][0]["ids"]

    assert nerven("rectus-superior-r") == nerven("levator-palpebrae-superioris-r") == ["n-oculomotorius-r"]
    assert (nerven("obliquus-superior-l"), nerven("rectus-lateralis-l")) == (["n-trochlearis-l"], ["n-abducens-l"])
    assert nerven("genioglossus-r") == ["n-hypoglossus-r"]
    assert nerven("stylopharyngeus-r") == ["n-glossopharyngeus-r"]
    assert nerven("constrictor-pharyngis-inferior-r") == ["n-glossopharyngeus-r", "n-vagus-r"]  # Plexus pharyngeus
    assert nerven("cricothyroideus-r") == nerven("cricoarytenoideus-posterior-r") == ["n-vagus-r"]
    assert nerven("arytenoideus-transversus") == ["n-vagus-r", "n-vagus-l"]  # unpaar


def test_skriptmuskeln_und_gebiete_der_nerven_bleiben_ohne_zusatz(muskeln, zf):
    """3c zählt nicht zu den Muskeltabellen des Skripts: Versorgungsgebiete (Quizfrage der Nerven) bleiben, wie sie sind."""
    from pipeline.muskeln import muskelzeilen, zusatzzeilen
    from pipeline.nerven import lade_nerven, versorgung

    assert not set(zusatzzeilen(zf)) & set(muskelzeilen(zf))
    nerven = lade_nerven(WURZEL / "content" / "nerven.toml")
    gebiet = versorgung(nerven, muskeln, zf)
    zusatz = {m.id for m in muskeln if m.zusatz}
    mit_zusatz = {n for n, g in gebiet.items() for art in g.values() for i in art if i in zusatz}
    # Nur Nerven, die selbst nicht im Skript stehen (Gesicht, N. pudendus), dürfen Muskeln außerhalb des Skripts versorgen.
    ausserhalb = {n.id for n in nerven if not n.skript}
    assert zusatz and mit_zusatz and mit_zusatz <= ausserhalb, sorted(mit_zusatz - ausserhalb)


@pytest.mark.parametrize(("felder", "meldung"), [
    ('zusatz = "M. gibtsnicht"', "fehlt in Abschnitt 3c"),
    ('zusatz = "M. rectus capitis lateralis"', "passt nicht zur Zeile"),
    ('zusatz = "M. rectus capitis anterior"\nzeile = "Gracilis"', "zusatz nur ohne Zeile"),
])
def test_pruefung_meldet(tmp_path, zf, felder, meldung):
    from pipeline.muskeln import lade_muskeln, pruefe_muskeln

    pfad = tmp_path / "m.toml"
    pfad.write_text('[[muskel]]\nid = "x-r"\nlatein = "M. rectus capitis anterior"\nregion = "Hals"\nzanatomy = ["X.r"]\n' + felder + "\n", encoding="utf-8")
    fehler = pruefe_muskeln(lade_muskeln(pfad), zf)
    assert any(meldung in f for f in fehler), fehler


def test_faserrichtung_der_innersten_zwischenrippenmuskeln_wie_interni():
    """WP: Intimi verlaufen wie die Interni (dorsal unten nach ventral oben), nicht wie die Externi."""
    from pipeline.fasern import SCHRAEG

    assert SCHRAEG["intercostales-intimi"] == SCHRAEG["intercostales-interni"] == -SCHRAEG["intercostales-externi"]
