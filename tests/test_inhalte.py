import json
import re
from dataclasses import replace
from pathlib import Path

import pytest

from pipeline.inhalte import baue_strukturen, lade_inhalte, muskelbezuege, pruefe
from pipeline.zusammenfassung import normal
from pipeline.zwillinge import mit_zwillingen

R = ["I", "II", "III", "IV", "V"]
REGIONEN_BEIN = {"Becken", "Wirbelsäule", "Femur", "Knie", "Unterschenkel", "Fuß"}

# Die Knochenpunkte und Teile aus Anhang A der Spec. Zusammengefasste Einträge sind aufgelöst
# („Linea glutea anterior/posterior/inferior“ → drei Namen, „SIAS“ → Spina iliaca anterior superior).
ANHANG_A = {
    "Seitenflächen Wirbelkörper Th12–L4", "Procc. costales L1–L5",
    "Os ilium", "Os ischii", "Os pubis",
    "Crista iliaca", "Spina iliaca anterior superior", "Spina iliaca anterior inferior",
    "Spina iliaca posterior superior", "Spina iliaca posterior inferior",
    "Linea glutea anterior", "Linea glutea posterior", "Linea glutea inferior",
    "Fossa iliaca", "Facies auricularis", "Tuberositas iliaca", "Linea arcuata",
    "Tuber ischiadicum", "Spina ischiadica", "Incisura ischiadica major", "Incisura ischiadica minor",
    "Corpus ossis ischii", "Ramus ossis ischii",
    "Tuberculum pubicum", "Pecten ossis pubis", "Ramus superior ossis pubis", "Ramus inferior ossis pubis",
    "Facies symphysialis",
    "Acetabulum", "Facies lunata", "Fossa acetabuli", "Incisura acetabuli", "Limbus acetabuli", "Foramen obturatum",
    "Caput femoris", "Fovea capitis", "Collum femoris", "Trochanter major", "Trochanter major, Spitze",
    "Trochanter major, laterale Fläche", "Fossa trochanterica", "Trochanter minor", "Linea intertrochanterica",
    "Crista intertrochanterica", "Linea pectinea", "Tuberositas glutea", "Linea aspera",
    "Linea aspera, Labium mediale", "Linea aspera, Labium laterale", "Vorderseite Femurschaft",
    "Condylus medialis femoris", "Condylus lateralis femoris", "Epicondylus medialis", "Epicondylus lateralis",
    "Facies patellaris", "Fossa intercondylaris",
    "Facies articularis patellae",
    "Condylus medialis tibiae", "Condylus lateralis tibiae", "Area intercondylaris anterior",
    "Area intercondylaris posterior", "Eminentia intercondylaris", "Tuberositas tibiae", "Facies medialis tibiae",
    "Margo anterior tibiae", "Malleolus medialis", "Facies articularis inferior",
    "Caput fibulae", "Collum fibulae", "Corpus fibulae", "Malleolus lateralis",
    "Trochlea tali", "Tuber calcanei", "Sustentaculum tali", "Tuberositas ossis navicularis",
    "Tuberositas ossis metatarsi V",
} | {f"{teil} ossis metatarsi {r}" for teil in ("Basis", "Corpus", "Caput") for r in R}


def test_inhalte_ohne_fehler(inhalte, zf):
    assert pruefe(inhalte, zf) == []


def test_vollstaendig(inhalte):
    assert len(inhalte.knochen) == len({k.zanatomy for k in inhalte.knochen})
    assert ANHANG_A <= {p.latein for p in inhalte.punkte} | {t.latein for t in inhalte.teile}


def test_deutsch_nur_mit_quelle(inhalte, zf):
    for e in [*inhalte.knochen, *inhalte.teile, *inhalte.punkte]:
        if e.deutsch:
            assert e.deutsch_quelle in inhalte.quellen
            if e.deutsch_quelle == "zusammenfassung":
                assert zf.enthaelt(e.deutsch)


def test_muskelbezuege(inhalte, zf):
    p = {p.id: p for p in inhalte.punkte}
    assert {b.muskel for b in muskelbezuege(p["spina-iliaca-anterior-superior"], zf) if b.art == "U"} == {"Tensor fasciae latae", "Sartorius", "M. obliquus internus abdominis", "M. transversus abdominis"}
    assert {b.muskel for b in muskelbezuege(p["tuber-ischiadicum"], zf) if b.art == "U"} == {
        "Gemellus inferior", "Quadratus femoris", "Adductor magnus",
        "Biceps femoris: Caput longum", "Semitendinosus", "Semimembranosus"}
    # Adductor magnus nennt nur „Labium mediale“; der Pes anserinus setzt laut Skript am Condylus medialis tibiae an.
    assert {b.muskel for b in muskelbezuege(p["linea-aspera"], zf) if b.art == "A"} == {
        "Adductor longus", "Adductor brevis", "Adductor magnus"}
    assert {b.muskel for b in muskelbezuege(p["condylus-medialis-tibiae"], zf) if b.art == "A"} == {
        "Gracilis", "Sartorius", "Semitendinosus", "Semimembranosus"}


def test_muskelbezuege_an_wortgrenzen(inhalte, zf):
    p = {p.id: p for p in inhalte.punkte}
    # „Basis Os metatarsi I“ darf nicht in „Basis Os metatarsi II…“ greifen, Tibia-Kondylen nicht am Femur.
    assert {b.muskel for b in muskelbezuege(p["basis-ossis-metatarsi-1"], zf)} == {"Tibialis anterior", "Fibularis longus"}
    assert muskelbezuege(p["condylus-medialis-femoris"], zf) == []


def test_femur_tabelle_wortgetreu(inhalte, zf):
    s = baue_strukturen(inhalte, zf, {"trochanter-major-spitze": [[0, 0, 0]], "linea-intertrochanterica": [[0, 0, 0]]})
    (e,) = [x for x in s["strukturen"] if x["id"] == "trochanter-major-spitze"]
    assert "A: Gluteus medius, Piriformis; am Vorderrand: Gluteus minimus" in normal(" ".join(e["kern"]))
    # zweite Zelle wörtlich, nur „U:“ und „A:“ fett
    (l,) = [x for x in s["strukturen"] if x["id"] == "linea-intertrochanterica"]
    assert l["kern"][0] == "Gelenkkapsel, Lig. iliofemorale; **U:** Vastus medialis"


def test_ungepruefte_und_ankerlose_fehlen(inhalte, zf):
    s = baue_strukturen(inhalte, zf, anker={})          # keine Anker
    ids = {x["id"] for x in s["strukturen"]}
    assert not any(x["typ"] == "punkt" for x in s["strukturen"])
    assert all(i in ids for x in s["strukturen"] for l in x["listen"] for i in l["ids"])


def test_ungepruefte_fehlen_trotz_anker(inhalte_roh, zf):
    # Mit Anker, aber ungeprüft (rechts wie links): nicht in der App; mit `alle` doch (für die Prüfbilder).
    ungeprueft = mit_zwillingen(replace(
        inhalte_roh,
        punkte=[replace(p, status="ungeprüft", status_links="ungeprüft") for p in inhalte_roh.punkte],
        teile=[replace(t, status="ungeprüft", status_links="ungeprüft") for t in inhalte_roh.teile],
    ))
    anker = {e.id: [[0.0, 0.0, 0.0]] for e in [*ungeprueft.punkte, *ungeprueft.teile]}
    s = baue_strukturen(ungeprueft, zf, anker)
    assert {x["typ"] for x in s["strukturen"]} == {"knochen"}
    s = baue_strukturen(ungeprueft, zf, anker, alle=True)
    assert sum(x["typ"] == "punkt" for x in s["strukturen"]) == len(ungeprueft.punkte)
    assert len(ungeprueft.punkte) == len(inhalte_roh.punkte) + sum(not p.mittig for p in inhalte_roh.punkte)


def test_gelenkzeile(inhalte, zf):
    s = {x["id"]: x for x in baue_strukturen(inhalte, zf, anker={})["strukturen"]}
    # Gelenke durch „;“ getrennt, weil Gelenknamen selbst Kommas enthalten („Unteres Sprunggelenk, hinterer Teil“).
    assert s["femur-r"]["kern"][0] == "**Gelenke:** Hüftgelenk (mit Os coxae); Kniegelenk (mit Tibia, Patella)"
    assert s["os-metatarsi-4-r"]["kern"][0] == "**Gelenke:** Lisfranc-Gelenklinie (mit Os cuboideum); Zehengrundgelenk IV (mit Phalanx proximalis IV)"
    # Lisfranc paarweise: das mittlere Keilbein artikuliert nur mit MT II.
    assert s["os-cuneiforme-intermedium-r"]["kern"][0] == "**Gelenke:** Lisfranc-Gelenklinie (mit Os metatarsi II)"
    # Gleichnamige Partner bekommen die Seite.
    assert "ISG (mit Os coxae rechts, Os coxae links)" in s["os-sacrum"]["kern"][0]
    assert "Symphyse (mit Os coxae links)" in s["os-coxae-r"]["kern"][0]
    # Ohne Skript: nur der Hinweis im Kern, die belegten Gelenke unter „mehr“, gleichnamige Gelenke zusammengefasst.
    assert s["os-coccygis"]["kern"] == ["nicht im Skript"]
    assert s["os-coccygis"]["mehr"] == ["**Gelenke:** Sakrokokzygealgelenk (mit Os sacrum)"]
    assert s["vertebra-l3"]["kern"][0] == "**Gelenke:** Zwischenwirbelverbindung (mit Vertebra lumbalis II, Vertebra lumbalis IV)"


def test_jeder_wirbel_hat_text(inhalte, zf):
    """Kein Wirbel steht nur mit „nicht im Skript“ da; was nur einzelne haben, steht im Kern."""
    s = {x["id"]: x for x in baue_strukturen(inhalte, zf, anker={})["strukturen"]}
    wirbel = [x for x in s.values() if x["id"].startswith("vertebra-")]
    assert len(wirbel) == 24
    assert all(len(x["kern"]) > 1 and "nicht im Skript" not in x["kern"] for x in wirbel)
    assert "**frontal**" in s["vertebra-l5"]["kern"][2]
    assert "Cauda equina" in s["vertebra-l1"]["kern"][2] and "Cauda equina" in s["vertebra-l2"]["kern"][2]
    assert "Proc. accessorius" in s["vertebra-th12"]["kern"][2]


def test_quellen_der_karte(inhalte, zf):
    s = {x["id"]: x for x in baue_strukturen(inhalte, zf, anker={})["strukturen"]}
    # Name aus der Zusammenfassung bzw. aus DocCheck, dazu die Quellen der Gelenkzeile.
    assert s["os-coccygis"]["quellen"][:2] == ["zusammenfassung", "doccheck-coccyx"]
    assert {"doccheck-hueftgelenk", "doccheck-kniegelenk"} <= set(s["femur-r"]["quellen"])


def test_teile_ordnen_die_punkte(inhalte, zf):
    anker = {i: [[0, 0, 0]] for i in ("os-ilium", "crista-iliaca", "acetabulum")}
    s = {x["id"]: x for x in baue_strukturen(inhalte, zf, anker)["strukturen"]}
    assert s["os-coxae-r"]["listen"] == [
        {"titel": "Teile", "ids": ["os-ilium"]}, {"titel": "Knochenpunkte", "ids": ["acetabulum"]}]
    assert s["os-ilium"]["listen"] == [{"titel": "Knochenpunkte", "ids": ["crista-iliaca"]}]
    assert s["os-ilium"]["kern"] == ["**Knochen:** Os coxae"] and s["os-ilium"]["knochen"] == ["os-coxae-r"]
    assert s["os-ilium"]["radius"] == 0.045


def test_unbekanntes_feld(tmp_path):
    pfad = tmp_path / "k.toml"
    pfad.write_text('[[punkt]]\nid = "x"\ntabellenbegrife = []\n', encoding="utf-8")
    with pytest.raises(ValueError, match="tabellenbegrife"):
        lade_inhalte(pfad)


def test_punktkarte(inhalte, zf):
    anker = {"linea-glutea-anterior": [[0, 0, 0]], "facies-medialis-tibiae": [[0, 0, 0]]}
    s = {x["id"]: x for x in baue_strukturen(inhalte, zf, anker)["strukturen"]}
    linie = s["linea-glutea-anterior"]
    assert "**U:** Gluteus medius (Facies glutea zwischen Linea glutea posterior und anterior)" in linie["kern"][0]
    assert linie["kern"][-1] == "**Knochen:** Os coxae" and linie["knochen"] == ["os-coxae-r"]
    assert linie["hinweis"] == "Die Markierung zeigt die Lage, nicht die genaue Ausdehnung."
    assert linie["form"] == "linie" and linie["radius"] == 0.02 and linie["anker"] == [[0, 0, 0]]
    assert "**Tastbar:** ja" in s["facies-medialis-tibiae"]["kern"]
    # Teile ohne Anker sind unsichtbar, ihre Punkte hängen dann direkt am Knochen.
    assert s["os-coxae-r"]["listen"] == [{"titel": "Knochenpunkte", "ids": ["linea-glutea-anterior"]}]


def test_pruefe_meldet_fehler(inhalte, zf):
    k0, p0 = inhalte.knochen[0], inhalte.punkte[0]
    kaputt = replace(
        inhalte,
        knochen=[replace(k0, merke=["Das steht nirgends im Skript."]), *inhalte.knochen[1:]],
        punkte=[replace(p0, knochen=["gibt-es-nicht"], deutsch="Irgendwas", deutsch_quelle="erfunden",
                        latein="Processus erfundenus"), *inhalte.punkte[1:]],
    )
    fehler = "\n".join(pruefe(kaputt, zf))
    assert "Das steht nirgends im Skript." in fehler
    assert "gibt-es-nicht" in fehler
    assert "erfunden" in fehler
    assert "Processus erfundenus" in fehler


def test_punktkarten_kurz(inhalte, zf):
    # Plan Task 9: höchstens 3 Kernzeilen; die Zeile „**Knochen:** …“ wird dort zum Link und zählt nicht mit.
    anker = {e.id: [[0, 0, 0]] for e in [*inhalte.punkte, *inhalte.teile]}
    for x in baue_strukturen(inhalte, zf, anker)["strukturen"]:
        if x["typ"] == "punkt":
            assert x["kern"][-1].startswith("**Knochen:** ") and len(x["kern"]) - 1 <= 3, x["id"]


def test_merke_braucht_zusammenhang(inhalte, zf):
    # Im Skript steht der Satz unter „**Hallux valgus**:“. Ohne diese Überschrift wirkte er wie normale Anatomie.
    bruchstueck = "Os metatarsi I weicht nach medial ab, die Großzehe nach lateral."
    kaputt = replace(inhalte, knochen=[
        replace(k, merke=[bruchstueck]) if k.id == "os-metatarsi-1-r" else k for k in inhalte.knochen])
    assert any("Hallux valgus" in f and "os-metatarsi-1-r" in f for f in pruefe(kaputt, zf))


def test_cli_schreibt_json(tmp_path):
    from pipeline.build_inhalte import main

    WURZEL = Path(__file__).resolve().parents[1]

    anker = tmp_path / "anker.json"
    anker.write_text(json.dumps({"tuber-ischiadicum": {"anker": [[0, 0, 0]], "herkunft": ["zanatomy"], "roh_mm": [1.0]}}))
    aus = tmp_path / "strukturen.json"
    assert main(["--anker", str(anker), "--aus", str(aus), "--bericht", str(tmp_path)]) == 0
    s = json.loads(aus.read_text(encoding="utf-8"))
    assert s["version"] == 1 and len([x for x in s["strukturen"] if x["typ"] == "knochen"]) == len(mit_zwillingen(lade_inhalte(WURZEL / "content" / "knochen.toml")).knochen)
    # nur geprüfte Punkte mit Anker: hier hat nur tuber-ischiadicum einen
    assert [x["id"] for x in s["strukturen"] if x["typ"] == "punkt"] == ["tuber-ischiadicum"]
    assert (tmp_path / "bezuege.txt").exists() and (tmp_path / "namen.txt").exists()


def test_cli_haengt_die_muskeln_an(tmp_path, zf):
    from pipeline.build_inhalte import main

    anker = tmp_path / "anker.json"
    anker.write_text("{}")
    aus = tmp_path / "strukturen.json"
    assert main(["--anker", str(anker), "--aus", str(aus), "--bericht", str(tmp_path)]) == 0
    muskeln = [x for x in json.loads(aus.read_text(encoding="utf-8"))["strukturen"] if x["typ"] == "muskel"]
    from pipeline.muskeln import zusatzzeilen

    # P5: 19 Hals- und Kaumuskeln je Seite; Abschnitt 3c je Seite einmal, nur der M. arytenoideus transversus liegt in der Mitte
    assert len(muskeln) == 253 + 2 * (19 + len(zusatzzeilen(zf))) - 1 and muskeln[0]["id"] == "psoas-major-r"
    assert [m["id"] for m in muskeln if m["id"][-2:] not in ("-r", "-l")] == ["diaphragma", "arytenoideus-transversus"]


def test_cli_schreibt_nichts_bei_fehlerhaften_muskeln(tmp_path):
    from pipeline.build_inhalte import main

    kaputt = tmp_path / "muskeln.toml"
    kaputt.write_text('[[muskel]]\nid = "x-r"\nlatein = "M. x"\nzanatomy = ["X.r"]\nzeile = "Gibtsnicht"\n', encoding="utf-8")
    anker = tmp_path / "anker.json"
    anker.write_text("{}")
    aus = tmp_path / "strukturen.json"
    argv = ["--anker", str(anker), "--aus", str(aus), "--bericht", str(tmp_path), "--muskeln", str(kaputt)]
    assert main(argv) == 1
    assert not aus.exists()


def test_status_gesetzt(inhalte_roh):
    # Kein Punkt ohne Status; das Prüfprotokoll nennt jeden Punkt und die Zahl der sichtbaren,
    # und app/data/strukturen.json enthält genau die geprüften Punkte mit Anker, rechts wie links.
    import re
    from pathlib import Path

    wurzel = Path(__file__).resolve().parents[1]
    protokoll = (wurzel / "docs" / "pruefung" / "stufe-1.md").read_text(encoding="utf-8")
    app = json.loads((wurzel / "app" / "data" / "strukturen.json").read_text(encoding="utf-8"))

    def zahl(zeile):
        treffer = re.search(re.escape(zeile) + r": \*\*(\d+)\*\*", protokoll)
        assert treffer, f"Das Protokoll nennt „{zeile}“ nicht"
        return int(treffer.group(1))

    def in_app(typ, links, ids=None):
        return sorted(
            s["id"] for s in app["strukturen"]
            if s["typ"] == typ and (s.get("seite") == "links") == links and (ids is None or s["id"] in ids)
        )

    def sichtbar(eintraege):
        return sorted(e.id for e in eintraege if e.status == "geprüft" and e.anker)

    # Rechte Seite (Stufe 1): nur das Bein; Arm und Rumpf haben ihr Protokoll in stufe-6a.md (Stufe 6a).
    neu_wirbel = re.compile(r"vertebra-(c\d|th([1-9]|1[01])$)")
    bein = {k.id for k in inhalte_roh.knochen if k.region in REGIONEN_BEIN and not neu_wirbel.match(k.id)}
    inhalte_roh = replace(inhalte_roh, punkte=[p for p in inhalte_roh.punkte if set(p.knochen) <= bein])
    assert all(p.status in ("geprüft", "ungeprüft") for p in inhalte_roh.punkte)
    assert len(sichtbar(inhalte_roh.punkte)) == zahl("Sichtbare Punkte in der App")
    namen = re.findall(r"^\| \d+ \| \*\*(.+?)\*\* \|", protokoll, re.M)
    assert len(namen) == len(inhalte_roh.punkte)
    assert all(any(n.startswith(p.latein) for n in namen) for p in inhalte_roh.punkte)
    assert in_app("punkt", links=False, ids={p.id for p in inhalte_roh.punkte}) == sichtbar(inhalte_roh.punkte)
    # Dasselbe für die Teile (Os ilium, Os ischii, Os pubis).
    assert all(t.status in ("geprüft", "ungeprüft") for t in inhalte_roh.teile)
    assert len(sichtbar(inhalte_roh.teile)) == zahl("Sichtbare Teile in der App")
    assert all(f"**{t.latein}" in protokoll for t in inhalte_roh.teile)
    assert in_app("teil", links=False) == sichtbar(inhalte_roh.teile)

    # Linke Seite (Stufe 1b): die Zwillinge, sichtbar mit status_links = "geprüft" im Original.
    alle = mit_zwillingen(inhalte_roh)
    punkte_links = [p for p in alle.punkte if p.seite == "links"]
    teile_links = [t for t in alle.teile if t.seite == "links"]
    assert len(sichtbar(punkte_links)) == zahl("Sichtbare linke Punkte in der App")
    namen_links = re.findall(r"^\| L\d+ \| \*\*(.+?)\*\* \|", protokoll, re.M)
    assert len(namen_links) == len(punkte_links)
    assert all(any(n.startswith(p.latein) for n in namen_links) for p in punkte_links)
    assert in_app("punkt", links=True, ids={p.id for p in punkte_links}) == sichtbar(punkte_links)
    assert len(sichtbar(teile_links)) == zahl("Sichtbare linke Teile in der App")
    assert in_app("teil", links=True) == sichtbar(teile_links)


def test_namenstabelle_liest_auch_abschnitt_2b(zf):
    from pipeline.inhalte import REGIONEN, _namenstabelle

    latein, deutsch = _namenstabelle(zf)
    # Abschnitt 2 (Bein) und Abschnitt 2b (Arm und Rumpf) zusammen
    assert {"Os coccygis", "Clavicula", "Os scaphoideum"} <= latein
    assert {"Steißbein", "Schlüsselbein", "Kahnbein", "Speichenkopf"} <= deutsch
    assert {"Schultergürtel", "Oberarm", "Unterarm", "Hand", "Brustkorb"} <= REGIONEN


# ------------------------------------------------------------------ Stufe 6a: Arm und Rumpf (Task 3)

def _ids(liste):
    return {e.id for e in liste}


def test_6a_schulterguertel_und_arm(inhalte_roh, inhalte, zf):
    k = {x.id: x for x in inhalte_roh.knochen}
    assert {"clavicula-r", "scapula-r", "humerus-r", "radius-r", "ulna-r"} <= set(k)
    assert [k[i].region for i in ("clavicula-r", "scapula-r", "humerus-r", "radius-r", "ulna-r")] == [
        "Schultergürtel", "Schultergürtel", "Oberarm", "Unterarm", "Unterarm"]
    assert k["humerus-r"].zanatomy == "Humerus.r" and k["humerus-r"].im_skript
    arm = {"acromion", "spina-scapulae", "processus-coracoideus", "cavitas-glenoidalis", "caput-humeri",
           "epicondylus-medialis-humeri", "caput-radii", "olecranon", "processus-styloideus-ulnae"}
    assert arm <= _ids(inhalte_roh.punkte)
    neu = [p for p in inhalte_roh.punkte if set(p.knochen) & {"clavicula-r", "scapula-r", "humerus-r", "radius-r", "ulna-r"}]
    assert len(neu) == 38 and all(p.status == "geprüft" and p.status_links == "geprüft" for p in neu)
    assert {"art-humeri", "art-cubiti", "art-radioulnaris-distalis", "art-acromioclavicularis"} <= _ids(inhalte_roh.gelenke)
    # Review Focus 1: gleichnamige Punkte von Arm und Bein sind verschiedene Einträge mit eindeutigen Namen
    p = {x.id: x for x in inhalte.punkte}
    assert p["epicondylus-medialis-humeri"].latein == "Epicondylus medialis humeri"
    assert p["epicondylus-medialis-humeri"].latein != p["epicondylus-medialis"].latein
    assert p["epicondylus-medialis"].knochen == ["femur-r"] and p["epicondylus-medialis-humeri"].knochen == ["humerus-r"]
    assert "epicondylus-medialis-humeri-l" in p and p["epicondylus-medialis-humeri-l"].knochen == ["humerus-l"]
    namen = [x.latein for x in inhalte.punkte if not x.zwilling_von]
    assert len(namen) == len(set(namen))
    assert pruefe(inhalte, zf) == []


def test_6a_hand(inhalte_roh, inhalte, zf):
    k = {x.id: x for x in inhalte_roh.knochen}
    hand = [x for x in inhalte_roh.knochen if x.region == "Hand"]
    assert len(hand) == 8 + 5 + 14 and all(x.id.endswith("-r") and x.zanatomy.endswith(".r") for x in hand)
    assert k["os-scaphoideum-r"].zanatomy == "Scaphoid bone.r" and k["os-scaphoideum-r"].deutsch == "Kahnbein"
    assert k["os-metacarpi-3-r"].zanatomy == "Third metacarpal bone.r"
    assert k["phalanx-distalis-manus-5-r"].zanatomy == "Distal phalanx of fifth finger of hand.r"
    # Daumen ohne Phalanx media; Finger II–V je drei
    assert "phalanx-media-manus-1-r" not in k and "phalanx-proximalis-manus-1-r" in k and "phalanx-distalis-manus-1-r" in k
    assert all(f"phalanx-media-manus-{n}-r" in k for n in range(2, 6))
    # Hand-Namen kollidieren nicht mit den Fußknochen
    latein = [x.latein for x in inhalte_roh.knochen]
    assert len(latein) == len(set(latein))
    p = {x.id: x for x in inhalte_roh.punkte}
    assert p["tuberculum-ossis-scaphoidei"].knochen == ["os-scaphoideum-r"] and p["hamulus-ossis-hamati"].knochen == ["os-hamatum-r"]
    assert p["hamulus-ossis-hamati"].status == "geprüft"
    g = {x.id: x for x in inhalte_roh.gelenke}
    assert g["art-carpometacarpalis-pollicis"].seiten == [["os-trapezium-r"], ["os-metacarpi-1-r"]]
    assert [i for i in g if i.startswith("fingergrundgelenk-")] == [f"fingergrundgelenk-{n}" for n in range(1, 6)]
    assert [i for i in g if i.startswith("fingermittelgelenk-")] == [f"fingermittelgelenk-{n}" for n in range(2, 6)]
    # Die Ulna ist am proximalen Handgelenk nicht beteiligt (Zusammenfassung).
    assert "ulna-r" not in g["art-radiocarpalis"].seiten[0] + g["art-radiocarpalis"].seiten[1]
    s = {x["id"]: x for x in baue_strukturen(inhalte, zf, anker={})["strukturen"]}
    assert "Daumensattelgelenk (mit Os metacarpi I)" in s["os-trapezium-r"]["kern"][0]
    assert s["os-scaphoideum-l"]["seite"] == "links" and s["os-scaphoideum-l"]["kern"][0] == s["os-scaphoideum-r"]["kern"][0].replace("rechts", "links")


def test_6a_wirbelsaeule_und_brustkorb(inhalte_roh, inhalte, zf):
    k = {x.id: x for x in inhalte_roh.knochen}
    assert [k[f"vertebra-c{n}"].zanatomy for n in (3, 7)] == ["Vertebra C3", "Vertebra C7"]
    assert k["vertebra-c1"].zanatomy == "Atlas (C1)" and k["vertebra-c2"].zanatomy == "Axis (C2)"
    assert all(f"vertebra-th{n}" in k for n in range(1, 13))
    assert all(k[f"vertebra-th{n}"].zanatomy == f"Vertebra T{n}" and k[f"vertebra-th{n}"].region == "Wirbelsäule" for n in range(1, 13))
    assert {i for i in k if i.startswith("vertebra-")} == (
        {f"vertebra-c{n}" for n in range(1, 8)} | {f"vertebra-th{n}" for n in range(1, 13)} | {f"vertebra-l{n}" for n in range(1, 6)})
    # Sternum: drei Knochen (Z-Anatomy führt Manubrium, Körper und Schwertfortsatz getrennt), ohne Seite
    assert [k[i].zanatomy for i in ("manubrium-sterni", "corpus-sterni", "processus-xiphoideus")] == [
        "Manubrium of sternum", "Body of sternum", "Xiphoid process"]
    assert [k[f"costa-{n}-r"].zanatomy for n in (1, 2, 12)] == ["First rib.r", "Second rib.r", "Twelfth rib.r"]
    assert all(k[f"costa-{n}-r"].region == "Brustkorb" and k[f"costa-{n}-r"].deutsch == f"{n}. Rippe" for n in range(1, 13))
    p = {x.id: x for x in inhalte_roh.punkte}
    assert all(p[i].mittig for i in ("dens-axis", "vertebra-prominens", "incisura-jugularis", "angulus-sterni"))
    assert p["angulus-sterni"].knochen == ["manubrium-sterni", "corpus-sterni"]
    assert p["incisura-jugularis"].anker[0]["regel"] == "extrem" and p["vertebra-prominens"].anker[0]["richtung"] == "hinten"
    assert not any(i.endswith("-l") for i in (x.id for x in inhalte_roh.punkte))
    # Mittelpunkte haben keinen linken Zwilling
    assert "dens-axis-l" not in {x.id for x in inhalte.punkte} and "acromion-l" in {x.id for x in inhalte.punkte}
    g = {x.id: x for x in inhalte_roh.gelenke}
    assert g["rippenwirbelgelenk-5"].seiten == [["costa-5-r"], ["vertebra-th4", "vertebra-th5"]]
    assert g["rippenwirbelgelenk-11"].seiten == [["costa-11-r"], ["vertebra-th11"]]  # Rippe 1, 11, 12 nur mit dem eigenen Wirbel
    assert g["sternokostalgelenk-2"].seiten == [["costa-2-r"], ["manubrium-sterni", "corpus-sterni"]]
    assert [i for i in g if i.startswith("sternokostalgelenk-")] == [f"sternokostalgelenk-{n}" for n in range(2, 8)]
    assert g["art-atlantoaxialis"].seiten == [["vertebra-c1"], ["vertebra-c2"]]
    assert {f"zwischenwirbel-c{n}-c{n+1}" for n in range(2, 7)} | {"zwischenwirbel-c7-th1", "zwischenwirbel-th11-th12"} <= set(g)
    s = {x["id"]: x for x in baue_strukturen(inhalte, zf, anker={})["strukturen"]}
    assert "Art. sternoclavicularis" not in s["clavicula-r"]["kern"][0] and "Sternoklavikulargelenk (mit Manubrium sterni)" in s["clavicula-r"]["kern"][0]
    assert "Sternoklavikulargelenk (mit Clavicula rechts, Clavicula links)" in s["manubrium-sterni"]["kern"][0]
    assert "seite" not in s["manubrium-sterni"] and s["costa-3-l"]["seite"] == "links"


def test_6a_zahlen(inhalte_roh, inhalte):
    neu = {"Schultergürtel", "Oberarm", "Unterarm", "Hand", "Brustkorb"}
    wirbel = re.compile(r"vertebra-(c\d|th([1-9]|1[01])$)")
    k = [x for x in inhalte_roh.knochen if x.region in neu or wirbel.match(x.id)]
    assert len(k) == 21 + 44 and len(inhalte.knochen) == 72 + 21 + 2 * 44 + 7 + 2 * 8  # P5: 15 Schädelknochen, 8 davon paarig
    ids = {x.id for x in k}
    p = [x for x in inhalte_roh.punkte if set(x.knochen) & ids]
    assert len(p) == 38 + 2 + 4 and sum(x.mittig for x in p) == 4
    g = [x for x in inhalte_roh.gelenke if {i for s in x.seiten for i in s} & ids]
    assert len(g) == 7 + 16 + 37
    assert all(x.status == "geprüft" and (x.mittig or x.status_links == "geprüft") for x in p)


def test_cli_haengt_die_organe_an(tmp_path):
    from pipeline.build_inhalte import main

    anker = tmp_path / "anker.json"
    anker.write_text("{}")
    aus = tmp_path / "strukturen.json"
    assert main(["--anker", str(anker), "--aus", str(aus), "--bericht", str(tmp_path)]) == 0
    organe = [x for x in json.loads(aus.read_text(encoding="utf-8"))["strukturen"] if x["typ"] == "organ"]
    assert len(organe) == 31 + 15 + 9 and organe[0]["id"] == "cor"  # Rumpf (Abschnitt 7), Kopf/Hals (P5b), Rückenmark und Wurzeln (ZNS)
    assert {x["id"] for x in organe if "nicht enthalten" in x["hinweis"]} == {"caecum", "rectum"}
    assert organe[-1]["id"] == "ganglia-spinalia-l" and organe[-1]["region"] == "Wirbelsäule"
    assert "doccheck-larynx" in json.loads(aus.read_text(encoding="utf-8"))["quellen"]


def test_cli_schreibt_nichts_bei_fehlerhaften_organen(tmp_path):
    from pipeline.build_inhalte import main

    kaputt = tmp_path / "organe.toml"
    kaputt.write_text('[[organ]]\nid = "x"\nlatein = "Cor"\nsystem = "Brustraum"\nzanatomy = ["X"]\n'
                      'karte = [{ titel = "Lage", text = "im linken Zeh" }]\n', encoding="utf-8")
    anker = tmp_path / "anker.json"
    anker.write_text("{}")
    aus = tmp_path / "strukturen.json"
    argv = ["--anker", str(anker), "--aus", str(aus), "--bericht", str(tmp_path), "--organe", str(kaputt)]
    assert main(argv) == 1
    assert not aus.exists()
