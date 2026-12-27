"""Inhalte der Nervenebene: laden, gegen die Zusammenfassung prüfen, Versorgung und Karten bauen.

`content/nerven.toml` nennt je Nerv (Bein, Arm, Rumpf) der rechten Seite Latein, Plexus, Elternnerv, die Z-Anatomy-Objekte, aus denen
seine Röhre entsteht, und die Kartenzeilen (wörtlich aus Abschnitt 5 und 5b der Zusammenfassung). Die versorgten Muskeln
stehen nicht in der Datei: Sie kommen aus Spalte I der Muskeltabellen (Abschnitt 3 und 3b). Die linken Zwillinge entstehen
hier aus den Z-Anatomy-Objekten `.l`.
"""

from __future__ import annotations

import re
import tomllib
import unicodedata
from dataclasses import dataclass, field, fields, replace
from pathlib import Path
from typing import Any

from pipeline.muskeln import Muskel, muskelzeilen, zusatzzeilen
from pipeline.zusammenfassung import Zusammenfassung
from pipeline.zwillinge import LINKS, RECHTS, links_id

WURZEL = Path(__file__).resolve().parents[1]
PLEXUS = ("Plexus lumbalis", "Plexus sacralis", "Plexus brachialis", "Plexus cervicalis", "Rumpf", "Hirnnerven")
# Schlüssel wie `NERVEN` in app/js/pruefen.js; Werte: Nerv-ID ohne Seite
NERV_DES_SCHLUESSELS = {
    "femoralis": "n-femoralis", "obturatorius": "n-obturatorius",
    "gluteus superior": "n-gluteus-superior", "gluteus inferior": "n-gluteus-inferior",
    "tibialis": "n-tibialis", "fibularis communis": "n-fibularis-communis",
    "fibularis profundus": "n-fibularis-profundus", "fibularis superficialis": "n-fibularis-superficialis",
    "plantaris medialis": "n-plantaris-medialis", "plantaris lateralis": "n-plantaris-lateralis",
    "plexus lumbalis": "plexus-lumbalis", "plexus sacralis": "plexus-sacralis",
    # Arm und Rumpf (Abschnitt 3b, Nerven in Abschnitt 5b)
    "axillaris": "n-axillaris", "musculocutaneus": "n-musculocutaneus", "radialis": "n-radialis",
    "medianus": "n-medianus", "ulnaris": "n-ulnaris", "suprascapularis": "n-suprascapularis",
    "subscapulares": "n-subscapulares", "thoracodorsalis": "n-thoracodorsalis",
    "thoracicus longus": "n-thoracicus-longus", "dorsalis scapulae": "n-dorsalis-scapulae",
    "pectorales": "n-pectorales", "subclavius": "n-subclavius", "accessorius": "n-accessorius",
    "phrenicus": "n-phrenicus", "intercostales": "n-intercostales", "iliohypogastricus": "n-iliohypogastricus",
    "ilioinguinalis": "n-ilioinguinalis", "genitofemoralis": "n-genitofemoralis", "rr dorsales": "rr-dorsales",
    # Nicht im Skript (Abschnitt 5b, Hirnnerven und N. pudendus)
    "facialis": "n-facialis", "mandibularis": "n-mandibularis", "pudendus": "n-pudendus",
    "oculomotorius": "n-oculomotorius", "trochlearis": "n-trochlearis", "abducens": "n-abducens",
    "glossopharyngeus": "n-glossopharyngeus", "vagus": "n-vagus", "hypoglossus": "n-hypoglossus",
    # Äste des N. vagus ohne eigenen Eintrag; das Geflecht am Rachen kommt aus IX und X
    "laryngeus superior": "n-vagus", "laryngeus recurrens": "n-vagus",
    "plexus pharyngeus": ("n-glossopharyngeus", "n-vagus"),
}
# Nur wenn die Zelle sonst keinen Nerv nennt („Rr. anteriores der Spinalnerven Th12–L3“); wie `NERVEN_NOTFALL`
# in app/js/pruefen.js
NERV_NOTFALL = {"spinalnerven": "spinalnerven"}
# Spec „Kartentext“: Hinweis bei konstruiertem Verlauf
KONSTRUIERT_HINWEIS = ("Verlauf konstruiert nach der Beschreibung (Foramen infrapiriforme → Unterseite des "
                       "M. gluteus maximus); in der Modellquelle nicht enthalten.")
_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*-r$")
_ERZEUGT = {"seite", "zwilling_von"}
# „temporalis“ ist nur zwei Buchstaben von „femoralis“ entfernt, meint aber nie diesen Nerv
_NERV_WOERTER = {"n", "nn", "nerv", "nervus", "nervi", "temporalis", "temporales"}
# wie `GLEICHBEDEUTEND` in app/js/pruefen.js
_GLEICHBEDEUTEND = {
    "peroneus": "fibularis", "peronaeus": "fibularis", "posteriores": "dorsales", "pl": "plexus",
    "v3": "mandibularis", "massetericus": "mandibularis", "mylohyoideus": "mandibularis",
    "pterygoideus": "mandibularis", "vii": "facialis",
}


@dataclass
class Nerv:
    id: str = ""
    latein: str = ""
    plexus: str = ""
    eltern: str = ""
    zanatomy: list[str] = field(default_factory=list)
    karte: list[dict[str, str]] = field(default_factory=list)
    mehr: list[dict[str, str]] = field(default_factory=list)
    konstruiert: bool = False
    hinweis: str = ""
    deutsch: str = ""  # „Hirnnerv IX“
    skript: bool = True  # false: nicht im Skript
    fein: bool = False  # true: dünnere Mindestdicke in build_nerven.py
    suchbegriffe: list[str] = field(default_factory=list)
    seite: str = ""  # erzeugt: „rechts“ oder „links“
    zwilling_von: str = ""  # erzeugt: ID des rechten Originals


def _eintrag(roh: Any) -> Nerv:
    if not isinstance(roh, dict):
        raise ValueError("nerven.toml: [[nerv]] muss eine Tabelle sein")
    felder = {f.name: str(f.type) for f in fields(Nerv)}
    for name, wert in roh.items():
        if name in _ERZEUGT or name not in felder:
            raise ValueError(f"nerven.toml, {roh.get('id', '?')}: unbekanntes Feld „{name}“")
        typ = felder[name]
        richtig = isinstance(wert, list) if typ.startswith("list") else isinstance(wert, bool) if typ == "bool" else isinstance(wert, str)
        if not richtig:
            raise ValueError(f"nerven.toml, {roh.get('id', '?')}: „{name}“ hat den falschen Typ ({typ})")
    return Nerv(**roh)


def _links(name: str) -> str:
    """Name des linken Gegenstücks: `.r` → `.l`; ein rechter Name ohne Endung (in Z-Anatomy nur der
    Common plantar digital branches of medial plantar nerve) bekommt `.l` angehängt."""
    return name[:-2] + ".l" if name.endswith(".r") else name + ".l"


def _zwillinge(n: Nerv) -> list[Nerv]:
    links = replace(n, id=links_id(n.id), eltern=links_id(n.eltern), zanatomy=[_links(z) for z in n.zanatomy],
                    seite=LINKS, zwilling_von=n.id)
    return [replace(n, seite=RECHTS), links]


def lade_nerven(pfad: str | Path) -> list[Nerv]:
    """Alle Nerven, jeder linke Zwilling direkt hinter seinem rechten Original."""
    with open(pfad, "rb") as datei:
        roh = tomllib.load(datei)
    unbekannt = set(roh) - {"nerv"}
    if unbekannt:
        raise ValueError(f"nerven.toml: unbekannter Abschnitt „{sorted(unbekannt)[0]}“")
    return [z for e in roh.get("nerv", []) for z in _zwillinge(_eintrag(e))]


def pruefe_nerven(nerven: list[Nerv], zf: Zusammenfassung) -> list[str]:
    """Jede Angabe, die nicht zur Zusammenfassung passt. Leer heißt: alles in Ordnung."""
    fehler: list[str] = []
    ids = {n.id for n in nerven if not n.zwilling_von}
    gesehen: set[str] = set()
    for n in nerven:
        if n.zwilling_von:
            continue
        if n.id in gesehen:
            fehler.append(f"{n.id}: ID doppelt")
            continue
        gesehen.add(n.id)
        if not _ID.match(n.id):
            fehler.append(f"{n.id}: ID muss klein geschrieben sein und auf „-r“ enden")
        for name in ("latein", "plexus"):
            if not getattr(n, name):
                fehler.append(f"{n.id}: Pflichtfeld „{name}“ fehlt")
        if n.plexus and n.plexus not in PLEXUS:
            fehler.append(f"{n.id}: unbekannter Plexus „{n.plexus}“")
        if n.eltern and n.eltern not in ids:
            fehler.append(f"{n.id}: unbekannter Elternnerv „{n.eltern}“")
        if n.latein and not zf.enthaelt_wort(n.latein):
            fehler.append(f"{n.id}: lateinischer Name „{n.latein}“ steht nicht in der Zusammenfassung")
        if n.deutsch and not zf.enthaelt(f"{n.latein} ({n.deutsch})"):
            fehler.append(f"{n.id}: „{n.latein} ({n.deutsch})“ steht nicht in der Zusammenfassung")
        if not n.karte and not n.konstruiert:
            fehler.append(f"{n.id}: keine Kartenzeilen")
        for zeile in [*n.karte, *n.mehr]:
            if set(zeile) != {"titel", "text"} or not zf.enthaelt(zeile.get("text", "")):
                fehler.append(f"{n.id}: Karte – Text steht nicht wörtlich in der Zusammenfassung: {zeile.get('text', '')}")
    return fehler


def _woerter(text: str) -> list[str]:
    """Wie `normalisiere` in app/js/text.js, dazu „Pl.“ = Plexus, „Peroneus“ = Fibularis, ohne „N.“/„Nervus“."""
    text = text.lower()
    for alt, neu in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        text = text.replace(alt, neu)
    text = "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.category(c).startswith("M"))
    woerter = re.sub(r"[^a-z0-9]+", " ", text).split()
    woerter = [_GLEICHBEDEUTEND.get(w, w) for w in woerter]
    # Der „R. marginalis mandibularis“ gehört zum N. facialis, nicht zum N. mandibularis
    return [w for i, w in enumerate(woerter) if w not in _NERV_WOERTER and not (w.startswith("mandibular") and i and woerter[i - 1] == "marginalis")]


def innervation(text: str) -> tuple[list[str], list[str]]:
    """Nerv-IDs (ohne Seite) einer I-Zelle in der Reihenfolge des Textes: (direkt, „oder“).
    Erkennt wie `genannteNerven` in app/js/pruefen.js; ein Text mit „oder“ nennt alle Nerven unter „oder“."""
    woerter = _woerter(text)
    def suche(schluessel_ids: dict[str, str | tuple[str, ...]]) -> list[str]:
        gefunden: list[tuple[int, str]] = []
        for schluessel, ziel in schluessel_ids.items():
            teile = schluessel.split(" ")
            for i in range(len(woerter) - len(teile) + 1):
                if woerter[i:i + len(teile)] == teile:
                    gefunden += [(i, nerv_id) for nerv_id in ((ziel,) if isinstance(ziel, str) else ziel)]
                    break
        return list(dict.fromkeys(nerv_id for _, nerv_id in sorted(gefunden)))

    ids = suche(NERV_DES_SCHLUESSELS) or suche(NERV_NOTFALL)
    return ([], ids) if "oder" in woerter else (ids, [])


def _suffixe(muskel: Muskel) -> tuple[str, ...]:
    """Seitenendungen der Nerven, die zum Muskel gehören: ein unpaariger Muskel (Zwerchfell) hat beide Seiten."""
    if not muskel.seite:
        return ("-r", "-l")
    return ("-l",) if muskel.seite == LINKS else ("-r",)


def versorgung(nerven: list[Nerv], muskeln: list[Muskel], zf: Zusammenfassung | None = None) -> dict[str, dict[str, list[str]]]:
    """Je Nerv-ID (beide Seiten) `{"direkt": [...], "oder": [...]}` mit den Muskel-IDs derselben Seite,
    in der Reihenfolge der Muskeln. Ohne `zf` liest die Funktion content/zusammenfassung.md."""
    zf = zf or Zusammenfassung(WURZEL / "content" / "zusammenfassung.md")
    zeilen, weitere = muskelzeilen(zf), zusatzzeilen(zf)
    ausserhalb = {n.id for n in nerven if not n.skript}
    ergebnis: dict[str, dict[str, list[str]]] = {n.id: {"direkt": [], "oder": []} for n in nerven}
    for m in muskeln:
        if m.zeile not in zeilen:  # nicht im Skript: zählt nur bei Nerven, die selbst nicht im Skript stehen
            ids = sum(innervation(weitere[m.zusatz].zellen.get("I", "")), []) if m.zusatz in weitere else []
            for ziel in (nerv_id + suffix for nerv_id in ids for suffix in _suffixe(m)):
                if ziel in ausserhalb and m.id not in ergebnis[ziel]["direkt"]:
                    ergebnis[ziel]["direkt"].append(m.id)
            continue
        direkt, oder = innervation(zeilen[m.zeile].zellen["I"])
        for art, ids in (("direkt", direkt), ("oder", oder)):
            for nerv_id in ids:
                for suffix in _suffixe(m):
                    ziel = ergebnis.get(nerv_id + suffix)
                    if ziel is not None and m.id not in ziel[art]:
                        ziel[art].append(m.id)
    return ergebnis


def versorgung_dazu(nerven: list[Nerv], muskeln: list[Muskel], zf: Zusammenfassung) -> dict[str, list[str]]:
    """Je Nerv aus dem Skript die Muskeln außerhalb des Skripts, deren Karte ihn nennt (Sternocleidomastoideus beim
    N. accessorius). Sie zählen nicht zum Gebiet, das man können muss, sind aber auch keine falsche Antwort."""
    zeilen, weitere = muskelzeilen(zf), zusatzzeilen(zf)
    ergebnis: dict[str, list[str]] = {n.id: [] for n in nerven if n.skript}
    for m in muskeln:
        if m.zeile in zeilen or m.zusatz not in weitere:
            continue
        for ziel in (nerv_id + suffix for nerv_id in sum(innervation(weitere[m.zusatz].zellen.get("I", "")), []) for suffix in _suffixe(m)):
            if ziel in ergebnis and m.id not in ergebnis[ziel]:
                ergebnis[ziel].append(m.id)
    return ergebnis


def muskel_nerven(muskel: Muskel, zf: Zusammenfassung) -> list[str]:
    """Nerv-IDs derselben Seite aus der I-Zelle des Muskels: direkt, dann „oder“ (Liste „Nerv“ der Muskelkarte)."""
    zeile = muskelzeilen(zf).get(muskel.zeile)
    if zeile is None:
        return []
    return zellennerven(muskel, zeile.zellen.get("I", ""))


def zellennerven(muskel: Muskel, zelle: str) -> list[str]:
    """Nerv-IDs derselben Seite aus einer I-Zelle: direkt, dann „oder“."""
    direkt, oder = innervation(zelle)
    return [nerv_id + suffix for nerv_id in [*direkt, *oder] for suffix in _suffixe(muskel)]


def _ohne_doppelte(ids: list[str]) -> list[str]:
    return list(dict.fromkeys(ids))


def _zeile(z: dict[str, str]) -> str:
    return f"**{z['titel']}:** {z['text']}" if z["titel"] else z["text"]


def _suchbegriffe(n: Nerv) -> list[str]:
    erzeugt = [rest, f"Nervus {rest}"] if (rest := n.latein.removeprefix("N. ")) != n.latein else []
    return _ohne_doppelte([*erzeugt, *n.suchbegriffe])


def nerv_strukturen(nerven: list[Nerv], zf: Zusammenfassung, muskeln: list[Muskel]) -> list[dict[str, Any]]:
    """Einträge für `strukturen.json`, in der Reihenfolge der Datei."""
    gebiete = versorgung(nerven, muskeln, zf)
    dazu = versorgung_dazu(nerven, muskeln, zf)
    nach_id = {n.id: n for n in nerven}
    kinder: dict[str, list[Nerv]] = {n.id: [] for n in nerven}
    for n in nerven:
        if n.eltern in kinder:
            kinder[n.eltern].append(n)

    def baum(n: Nerv) -> list[str]:
        """Direktes Gebiet des Nervs und aller Nachkommen."""
        ids = list(gebiete[n.id]["direkt"])
        for kind in kinder[n.id]:
            ids += baum(kind)
        return _ohne_doppelte(ids)

    def baum_oder(n: Nerv) -> list[str]:
        ids = list(gebiete[n.id]["oder"])
        for kind in kinder[n.id]:
            ids += baum_oder(kind)
        return _ohne_doppelte(ids)

    strukturen = []
    for n in nerven:
        direkt, oder = gebiete[n.id]["direkt"], gebiete[n.id]["oder"]
        nachkommen = [m for kind in kinder[n.id] for m in baum(kind)]
        weitere = dazu.get(n.id, [])
        schwach = [m for m in _ohne_doppelte([*nachkommen, *oder, *(m for kind in kinder[n.id] for m in baum_oder(kind)), *weitere])
                   if m not in direkt]
        listen: list[dict[str, Any]] = []
        if direkt:
            listen.append({"titel": "Versorgt direkt", "ids": direkt, "offen": True})
        for kind in kinder[n.id]:
            if ids := baum(nach_id[kind.id]):
                listen.append({"titel": f"Über {kind.latein}", "ids": ids})
        if oder:
            listen.append({"titel": "Versorgt (oder)", "ids": oder})
        if weitere:
            listen.append({"titel": "Versorgt auch (nicht im Skript)", "ids": weitere})
        if kinder[n.id]:
            listen.append({"titel": "Äste", "ids": [k.id for k in kinder[n.id]]})
        strukturen.append({
            "id": n.id, "typ": "nerv", "ebene": "nerven",
            "latein": n.latein, "deutsch": n.deutsch, "region": n.plexus,
            "seite": n.seite,
            "kern": [_zeile(z) for z in n.karte], "mehr": [_zeile(z) for z in n.mehr],
            "listen": listen,
            "hinweis": n.hinweis or (KONSTRUIERT_HINWEIS if n.konstruiert else ""),
            "quellen": ["zusammenfassung"],
            "suchbegriffe": _suchbegriffe(n), "im_skript": n.skript,
            "gebiet": list(direkt), "gebiet_schwach": schwach,
            "konstruiert": n.konstruiert,
        })
    return strukturen
