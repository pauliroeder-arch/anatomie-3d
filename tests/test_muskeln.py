"""Muskel-Ebene: Inhalte aus content/muskeln.toml, geprüft gegen Abschnitt 3 der Zusammenfassung."""

from pathlib import Path

import pytest

WURZEL = Path(__file__).resolve().parents[1]
TOML = WURZEL / "content" / "muskeln.toml"


@pytest.fixture(scope="module")
def muskeln():
    from pipeline.muskeln import lade_muskeln

    return lade_muskeln(TOML)


@pytest.fixture(scope="module")
def karten(muskeln, zf):
    from pipeline.muskeln import muskel_strukturen

    return {s["id"]: s for s in muskel_strukturen(muskeln, zf)}


def _toml(tmp_path, text):
    pfad = tmp_path / "muskeln.toml"
    pfad.write_text(text, encoding="utf-8")
    return pfad


def test_jede_muskelzeile_der_zusammenfassung_hat_genau_einen_muskel(muskeln, zf):
    from pipeline.muskeln import muskelzeilen

    zeilen = [m.zeile for m in muskeln if m.zeile and not m.zwilling_von]
    assert sorted(zeilen) == sorted(muskelzeilen(zf))
    assert len(zeilen) == len(set(zeilen)) == 125


def test_keine_muskeltabelle_uebersehen(zf):
    """Jede Tabelle mit Ursprung und Ansatz in Abschnitt 3 steht unter einer der Gruppen."""
    from pipeline.inhalte import _muskelzeilen
    from pipeline.muskeln import muskelzeilen

    alle = {name for name, _, _ in _muskelzeilen(zf)}  # die Femur-Tabelle hat keine Spalte „Ursprung“
    assert alle == set(muskelzeilen(zf))


def test_linker_zwilling_direkt_hinter_dem_rechten(muskeln, zf):
    from pipeline.muskeln import zusatzzeilen

    rechts, links = muskeln[0], muskeln[1]
    assert (rechts.id, rechts.seite) == ("psoas-major-r", "rechts")
    assert (links.id, links.seite, links.zwilling_von) == ("psoas-major-l", "links", "psoas-major-r")
    assert links.zanatomy == ["Psoas major.l"]
    assert len(muskeln) == 2 * (126 + 19 + len(zusatzzeilen(zf)) - 1) + 2  # unpaar: Diaphragma und (aus 3c) M. arytenoideus transversus; P5: 19 Hals- und Kaumuskeln
    rectus = {m.id: m for m in muskeln if m.id.startswith("rectus-femoris")}
    assert rectus["rectus-femoris-r"].ueber == ["Patella.r"] and rectus["rectus-femoris-l"].ueber == ["Patella.l"]


def test_latein_passt_zur_zeile(muskeln):
    from pipeline.muskeln import latein_passt

    falsch = [m.id for m in muskeln if m.zeile and not latein_passt(m.latein, m.zeile)]
    assert falsch == []
    assert not latein_passt("M. gluteus medius", "Gluteus minimus")


def test_karte_mit_zeile_zeigt_u_a_i_fett(karten):
    k = karten["gluteus-maximus-r"]
    assert k["kern"] == [
        "**U:** Crista iliaca, Facies glutea hinter Linea glutea posterior, Rückseite Os sacrum und Os coccygis, Fascia thoracolumbalis, Lig. sacrotuberale",
        "**A:** kranial: Tractus iliotibialis; kaudal: Tuberositas glutea",
        "**I:** N. gluteus inferior (L5–S2)",
        "**Funktion:** Hüfte: Extension (für den aufrechten Gang unerlässlich), Außenrotation; kraniale Fasern unterstützen Abduktion, kaudale Fasern Adduktion (DC, WP). Verhindert bei fixiertem Bein das Abkippen des Beckens nach vorn (DC, WP)",
    ]
    assert k["mehr"] == ["**Gruppe:** Hüft- und Gesäßmuskeln"]
    assert (k["typ"], k["ebene"], k["seite"], k["im_skript"]) == ("muskel", "muskeln", "rechts", True)
    assert k["latein"] == "M. gluteus maximus"
    assert k["quellen"] == ["zusammenfassung"]
    assert karten["gluteus-maximus-l"]["seite"] == "links"


def test_karte_mit_funktion_und_loge(karten):
    k = karten["abductor-hallucis-r"]
    assert k["kern"][-1].startswith("**Funktion:** Abduktion der Großzehe")
    assert k["mehr"] == ["**Gruppe:** Kurze Fußmuskeln, Großzehenloge"]


def test_jeder_beinmuskel_hat_funktion(muskeln, karten, zf):
    """52 Beinmuskelzeilen (Abschnitt 3) haben eine Funktion, wörtlich in der Zusammenfassung und als Kernzeile."""
    from pipeline.muskeln import BEIN_GRUPPEN, muskelzeilen

    zeilen = muskelzeilen(zf, BEIN_GRUPPEN)
    assert len(zeilen) == 52
    assert [n for n, z in zeilen.items() if not z.zellen.get("F")] == []
    assert all(zf.enthaelt(z.zellen["F"]) for z in zeilen.values())
    mit = {i for i, k in karten.items() if k["kern"] and k["kern"][-1].startswith("**Funktion:**")}
    bein = {m.id for m in muskeln if m.zeile in zeilen}
    assert bein <= mit and len(bein) == 104  # 52 je Seite
    assert all(k["kern"][-1] == "**Funktion:** " + zeilen[m.zeile].zellen["F"]
               for m in muskeln if m.zeile in zeilen for k in [karten[m.id]])


def test_zeile_mit_kopf_wird_suchbegriff(karten):
    assert karten["psoas-major-r"]["suchbegriffe"] == ["Iliopsoas"]
    assert karten["vastus-medialis-r"]["suchbegriffe"] == ["Quadriceps"]
    assert karten["gracilis-r"]["suchbegriffe"] == []


def test_bezugskarte_nennt_die_muskeln_und_verlinkt_sie(karten):
    k = karten["tractus-iliotibialis-l"]
    assert k["kern"] == ["**Ansatz von:** M. gluteus maximus, M. tensor fasciae latae"]
    assert k["mehr"] == [
        "**M. gluteus maximus, A:** kranial: Tractus iliotibialis; kaudal: Tuberositas glutea",
        "**M. tensor fasciae latae, A:** über Tractus iliotibialis an Condylus lateralis tibiae",
    ]
    assert k["listen"] == [{"titel": "Muskeln", "ids": ["gluteus-maximus-l", "tensor-fasciae-latae-l"]}]
    assert k["im_skript"] is True
    assert k["aussehen"] == "sehne", "Sehnen und Faszien erscheinen silbrig-weiß"
    assert "sehne" not in k, "das alte Feld „sehne“ gibt es nicht mehr"
    assert "aussehen" not in karten["gluteus-maximus-r"]
    achilles = karten["tendo-calcaneus-r"]
    assert achilles["deutsch"] == "Achillessehne"
    assert achilles["aussehen"] == "sehne"
    assert achilles["listen"] == [{"titel": "Muskeln", "ids": ["gastrocnemius-r", "soleus-r"]}]


def test_ohne_zeile_und_bezug_nicht_im_skript(tmp_path, zf):
    from pipeline.muskeln import lade_muskeln, muskel_strukturen

    pfad = _toml(tmp_path, '[[muskel]]\nid = "articularis-genus-r"\nlatein = "M. articularis genus"\n'
                 'zanatomy = ["Articularis genus muscle.r"]\nregion = "Knie"\n')
    (k, _) = muskel_strukturen(lade_muskeln(pfad), zf)
    assert (k["kern"], k["mehr"], k["im_skript"]) == (["nicht im Skript"], [], False)


def test_pruefung_ist_fuer_die_echte_datei_leer(muskeln, zf):
    from pipeline.muskeln import pruefe_muskeln

    from pipeline.inhalte import lade_inhalte

    quellen = lade_inhalte(WURZEL / "content" / "knochen.toml").quellen
    assert pruefe_muskeln(muskeln, zf, quellen) == []


@pytest.mark.parametrize(
    ("eintraege", "meldung"),
    [
        ('[[muskel]]\nid = "x-r"\nlatein = "M. gracilis"\nzanatomy = ["Gracilis muscle.r"]\nzeile = "Gracilis"\n'
         '[[muskel]]\nid = "x-r"\nlatein = "M. gracilis"\nzanatomy = ["Gracilis muscle.r"]\n', "doppelt"),
        ('[[muskel]]\nid = "x-r"\nlatein = "M. gracilis"\nzanatomy = ["Gracilis muscle.r"]\nzeile = "Gracilus"\n',
         "Zeile „Gracilus“ fehlt"),
        ('[[muskel]]\nid = "x-r"\nlatein = "M. sartorius"\nzanatomy = ["Gracilis muscle.r"]\nzeile = "Gracilis"\n',
         "passt nicht zur Zeile"),
        ('[[muskel]]\nid = "x-r"\nlatein = "Tractus"\nzanatomy = ["Iliotibial tract.r"]\nbezug = "Tractus iliotibialisx"\n'
         'region = "Femur"\n', "kein Ansatz nennt"),
        ('[[muskel]]\nid = "x-r"\nlatein = "M. gracilis"\nzanatomy = ["Gracilis muscle"]\nzeile = "Gracilis"\n',
         "endet nicht auf „.r“"),
        ('[[muskel]]\nid = "x-r"\nlatein = "M. x"\nzanatomy = ["X.r"]\n', "region"),
        ('[[muskel]]\nid = "x-r"\nlatein = "M. x"\nzanatomy = ["X.r"]\nregion = "Fuß"\ndeutsch = "Schlankmuskel"\n',
         "deutscher Name"),
        ('[[muskel]]\nid = "x-r"\nlatein = "M. gracilis"\nzanatomy = ["Gracilis muscle.r"]\nzeile = "Gracilis"\n'
         'ueber = ["Patella"]\n', "„Patella“ endet nicht auf „.r“"),
        ('[[muskel]]\nid = "x-r"\nlatein = "M. gracilis"\nzanatomy = ["Gracilis muscle.r"]\nzeile = "Gracilis"\n'
         'verschiebung_mm = [0, -4]\nhinweis = "Gerückt."\n', "drei Zahlen"),
        ('[[muskel]]\nid = "x-r"\nlatein = "M. gracilis"\nzanatomy = ["Gracilis muscle.r"]\nzeile = "Gracilis"\n'
         'verschiebung_mm = [0, -40, 6]\nhinweis = "Gerückt."\n', "bis 10 mm"),
        ('[[muskel]]\nid = "x-r"\nlatein = "M. gracilis"\nzanatomy = ["Gracilis muscle.r"]\nzeile = "Gracilis"\n'
         'verschiebung_mm = [0, -4, 6]\n', "braucht einen Hinweis"),
    ],
)
def test_pruefung_meldet(tmp_path, zf, eintraege, meldung):
    from pipeline.muskeln import lade_muskeln, pruefe_muskeln

    fehler = pruefe_muskeln(lade_muskeln(_toml(tmp_path, eintraege)), zf)
    assert any(meldung in f for f in fehler), fehler


def test_lagekorrektur_ist_links_gespiegelt(tmp_path):
    from pipeline.muskeln import lade_muskeln

    rechts, links = lade_muskeln(_toml(tmp_path, '[[muskel]]\nid = "x-r"\nlatein = "M. x"\nzanatomy = ["X.r"]\nverschiebung_mm = [1, -4, 6]\n'))
    assert rechts.verschiebung_mm == [1, -4, 6] and links.verschiebung_mm == [-1, -4, 6]


def test_unbekanntes_feld_bricht_das_laden_ab(tmp_path):
    from pipeline.muskeln import lade_muskeln

    with pytest.raises(ValueError, match="unbekanntes Feld „ursprung“"):
        lade_muskeln(_toml(tmp_path, '[[muskel]]\nid = "x-r"\nursprung = "SIAS"\n'))


def test_jedes_z_anatomy_objekt_gibt_es_auf_beiden_seiten(muskeln, blend):
    objekte = blend.objekte()
    fehlen = [name for m in muskeln for name in m.zanatomy if name not in objekte or blend.mesh(objekte[name]) is None]
    assert fehlen == []


def test_hinweis_aus_muskeln_toml_steht_auf_beiden_seiten(tmp_path, zf):
    from pipeline.muskeln import lade_muskeln, muskel_strukturen

    pfad = _toml(tmp_path, '[[muskel]]\nid = "articularis-genus-r"\nlatein = "M. articularis genus"\n'
                 'zanatomy = ["Articularis genus muscle.r"]\nregion = "Knie"\nhinweis = "Nur ein Teil dargestellt."\n')
    rechts, links = muskel_strukturen(lade_muskeln(pfad), zf)
    assert rechts["hinweis"] == links["hinweis"] == "Nur ein Teil dargestellt."


def test_lumbricales_karte_sagt_dass_nur_einer_dargestellt_ist(karten):
    # Z-Anatomy hat für die Lumbricales des Fußes ein einziges zusammenhängendes Netz: einen Muskel, nicht vier.
    for seite in ("r", "l"):
        assert karten[f"lumbricales-{seite}"]["hinweis"] == "Im Modell ist nur einer der vier Mm. lumbricales dargestellt."


def test_stern_der_zusammenfassung_wird_auf_der_karte_erklaert(karten):
    assert karten["plantaris-r"]["kern"][1] == "**A:** Tuber calcanei*"
    for muskel in ("plantaris-r", "plantaris-l", "popliteus-r", "fibularis-tertius-l"):
        assert karten[muskel]["hinweis"] == "* = steht nicht im Skript-Text, als Standardbegriff ergänzt.", muskel
    assert karten["soleus-r"]["hinweis"] == ""
    assert karten["gluteus-maximus-r"]["hinweis"] == ""


@pytest.mark.parametrize(("latein", "zeile", "passt"), [
    ("Mm. interossei dorsales manus", "Mm. interossei dorsales I–IV", True),
    ("Mm. interossei dorsales", "Interossei dorsales I–IV", True),
    ("M. abductor digiti minimi manus", "M. abductor digiti minimi manus", True),
    ("Mm. lumbricales manus", "Lumbricales I–IV", True),
    ("Mm. interossei palmares manus", "Interossei plantares I–III", False),
])
def test_latein_passt_mit_seitenzusatz(latein, zeile, passt):
    from pipeline.muskeln import latein_passt

    assert latein_passt(latein, zeile) is passt


def test_nerv_liste_nur_fuer_vorhandene_nerven(muskeln, zf):
    from pipeline.muskeln import muskel_strukturen

    alle = {s["id"]: s for s in muskel_strukturen(muskeln, zf)}
    ohne = {s["id"]: s for s in muskel_strukturen(muskeln, zf, nerven_ids=set())}
    assert any(l["titel"] == "Nerv" for l in alle["pectineus-r"]["listen"])
    assert not any(l["titel"] == "Nerv" for l in ohne["pectineus-r"]["listen"])
    nur = {s["id"]: s for s in muskel_strukturen(muskeln, zf, nerven_ids={"n-femoralis-r"})}
    assert [l["ids"] for l in nur["pectineus-r"]["listen"] if l["titel"] == "Nerv"] == [["n-femoralis-r"]]


def test_deutscher_name_der_zusammenfassung_wird_geprueft(tmp_path, zf):
    from pipeline.muskeln import lade_muskeln, pruefe_muskeln

    kopf = '[[muskel]]\nid = "x-r"\nlatein = "M. x"\nzanatomy = ["X.r"]\nregion = "Fuß"\ndeutsch_quelle = "zusammenfassung"\n'
    assert pruefe_muskeln(lade_muskeln(_toml(tmp_path, kopf + 'deutsch = "Achillessehne"\n')), zf) == []
    fehler = pruefe_muskeln(lade_muskeln(_toml(tmp_path, kopf + 'deutsch = "Schlankmuskelchen"\n')), zf)
    assert any("steht nicht in der Zusammenfassung" in f for f in fehler), fehler


def test_gleichnamige_hand_und_fussmuskeln_sind_unterscheidbar(muskeln, karten):
    """Latein (ohne „M.“/„Mm.“ und Groß-/Kleinschreibung) ist je Seite eindeutig: Suche und Quiz verwechseln nichts."""
    from pipeline.muskeln import _kern

    namen = [_kern(m.latein) for m in muskeln if m.seite == "rechts"]
    assert len(namen) == len(set(namen)), sorted(n for n in set(namen) if namen.count(n) > 1)
    paare = {
        "abductor-digiti-minimi": ("M. abductor digiti minimi", "M. abductor digiti minimi manus"),
        "flexor-digiti-minimi-brevis": ("M. flexor digiti minimi brevis", "M. flexor digiti minimi brevis manus"),
        "opponens-digiti-minimi": ("M. opponens digiti minimi", "M. opponens digiti minimi manus"),
        "lumbricales": ("Mm. lumbricales", "Mm. lumbricales manus"),
        "interossei-dorsales": ("Mm. interossei dorsales", "Mm. interossei dorsales manus"),
    }
    for fuss_id, (fuss, hand) in paare.items():
        hand_id = fuss_id.replace("interossei-dorsales", "interossei-dorsales-manus") if "interossei" in fuss_id else fuss_id + "-manus"
        assert karten[f"{fuss_id}-r"]["latein"] == fuss
        assert karten[f"{hand_id}-r"]["latein"] == hand
        assert "Hand" in karten[f"{hand_id}-r"]["mehr"][-1] or "Handmuskeln" in karten[f"{hand_id}-r"]["mehr"][-1]
    assert karten["interossei-palmares-r"]["latein"] == "Mm. interossei palmares"


def test_neun_gruppen_von_3b_und_ihre_muskeln(muskeln, zf):
    from pipeline.muskeln import BEIN_GRUPPEN, GRUPPEN, OBERE_GRUPPEN, muskelzeilen

    assert OBERE_GRUPPEN == (
        "Schultergürtelmuskeln", "Schultergelenkmuskeln", "Oberarmmuskeln", "Unterarmmuskeln (Flexoren)",
        "Unterarmmuskeln (Extensoren)", "Handmuskeln", "Bauchmuskeln", "Rückenmuskeln (autochthon)", "Atemmuskeln",
    )
    assert GRUPPEN == BEIN_GRUPPEN + OBERE_GRUPPEN
    assert len(muskelzeilen(zf, BEIN_GRUPPEN)) == 52 and len(muskelzeilen(zf, OBERE_GRUPPEN)) == 73
    obere = [m for m in muskeln if m.zeile in muskelzeilen(zf, OBERE_GRUPPEN) and not m.zwilling_von]
    assert len(obere) == 73 and [m.id for m in obere if m.mittig] == ["diaphragma"]
    assert all(n.endswith(".r") for m in muskeln if m.seite == "rechts" for n in m.zanatomy)


def test_bein_eintraege_bleiben_unveraendert(muskeln):
    bein = [m.id for m in muskeln if m.seite == "rechts"][:54]
    assert bein[0] == "psoas-major-r" and bein[51] == "opponens-digiti-minimi-r"
    assert bein[52:] == ["tendo-calcaneus-r", "tractus-iliotibialis-r"]


def test_karte_biceps_und_deutsche_namen(karten):
    k = karten["biceps-brachii-caput-longum-r"]
    assert k["latein"] == "M. biceps brachii, Caput longum" and k["deutsch"] == ""
    assert k["kern"][0].startswith("**U:** Tuberculum supraglenoidale")
    assert k["kern"][2] == "**I:** N. musculocutaneus (C5–C6, bzw. C7)"
    assert karten["biceps-brachii-caput-breve-l"]["suchbegriffe"] == ["Biceps brachii"]
    assert karten["supraspinatus-r"]["deutsch"] == "Obergrätenmuskel"
    assert karten["supraspinatus-r"]["quellen"] == ["zusammenfassung"]
    assert karten["diaphragma"]["deutsch"] == "Zwerchfell" and not karten["diaphragma"].get("seite")


def test_nerv_liste_der_arm_und_rumpfmuskeln(muskeln, zf):
    """Seit 6d gibt es die Nerv-Einträge von Arm und Rumpf: Die Muskelkarten verlinken sie; ein Nerv ohne Eintrag
    (hier: „nur“ die Bein-Nerven) lässt die Liste leer."""
    from pipeline.muskeln import muskel_strukturen
    from pipeline.nerven import lade_nerven

    nerven = {n.id for n in lade_nerven(WURZEL / "content" / "nerven.toml")}
    karten = {s["id"]: s for s in muskel_strukturen(muskeln, zf, nerven)}
    assert [l["ids"] for l in karten["deltoideus-acromialis-r"]["listen"] if l["titel"] == "Nerv"] == [["n-axillaris-r"]]
    assert [l["ids"] for l in karten["pectineus-r"]["listen"] if l["titel"] == "Nerv"] == [["n-obturatorius-r", "n-femoralis-r"]]
    nur_bein = {n for n in nerven if not any(w in n for w in ("axillaris", "radialis", "scapul", "diaphr"))}
    karten = {s["id"]: s for s in muskel_strukturen(muskeln, zf, nur_bein)}
    assert not [l for l in karten["deltoideus-acromialis-r"]["listen"] if l["titel"] == "Nerv"]
    voll = {s["id"]: s for s in muskel_strukturen(muskeln, zf)}
    (liste,) = [l for l in voll["deltoideus-acromialis-l"]["listen"] if l["titel"] == "Nerv"]
    assert liste["ids"] == ["n-axillaris-l"]
