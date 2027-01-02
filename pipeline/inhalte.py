"""Inhalte der Knochen-Ebene: laden, gegen die Zusammenfassung prüfen, Karten bauen.

`content/knochen.toml` wird von Hand gepflegt. `pruefe` meldet jede Angabe, die weder in der
Zusammenfassung steht noch durch eine eingetragene Quelle gedeckt ist. `baue_strukturen` erzeugt
daraus die Daten der App (`app/data/strukturen.json`).
"""

from __future__ import annotations

import functools
import re
import tomllib
from urllib.parse import urlparse
from dataclasses import dataclass, field, fields
from pathlib import Path
from typing import Any, Callable

from pipeline.zusammenfassung import Zusammenfassung, normal

ABSCHNITT_MUSKELN = "3. Muskulatur: Ursprung und Ansatz"
ABSCHNITT_FEMUR = "Femur: Knochenpunkte und was dort ansetzt"
ABSCHNITT_NAMEN = "Namen und Gelenkpartner (für die 3D-App ergänzt)"
ABSCHNITT_NAMEN_OBEN = "Deutsche Namen obere Extremität und Rumpf"

REGIONEN = {
    "Becken", "Wirbelsäule", "Femur", "Knie", "Unterschenkel", "Fuß",
    "Schultergürtel", "Oberarm", "Unterarm", "Hand", "Brustkorb", "Kopf", "Hals",
}
# Strukturen außerhalb des Skripts (Schädel, Hals): Name und Beschreibung brauchen eine Quelle je Karte, und die
# kommt nur von diesen Seiten. Die Regeln für Strukturen aus dem Skript bleiben unverändert.
QUELLEN_HOSTS = ("flexikon.doccheck.com", "de.wikipedia.org")
RADIUS_MM = {"punkt": 10, "linie": 20, "flaeche": 25}  # Vorgabe je Form
RADIUS_TEIL_MM = 45
STATUS = {"ungeprüft", "geprüft"}
RICHTUNGEN = {"oben", "unten", "vorne", "hinten", "rechts", "links"}
HINWEIS_AUSDEHNUNG = "Die Markierung zeigt die Lage, nicht die genaue Ausdehnung."
NICHT_IM_SKRIPT = "nicht im Skript"

_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
_ORDNUNGSZAHL = re.compile(r"^\d+\.\s+")
_ROEMISCH = re.compile(r"\s+[IVX]+$")
_KLAMMER = re.compile(r"(.*?)\s*\((.*)\)")
_UA = re.compile(r"(?<!\w)([UA]):")
_FETT = re.compile(r"\*\*(.+?)\*\*")
_LISTENMARKE = re.compile(r"^\s*(?:[-*+]|\d+\.)\s+")
_SEITE = {"-r": "rechts", "-l": "links"}


# ------------------------------------------------------------------ Datenmodell


@dataclass
class Knochen:
    id: str = ""
    latein: str = ""
    anzeige: str = ""  # Name in der App, wenn der aus dem Skript an Hand und Fuß dasselbe heißt („… pedis“); `latein` bleibt der Lernschlüssel
    deutsch: str = ""
    deutsch_quelle: str = ""
    zanatomy: str = ""
    region: str = ""
    merke: list[str] = field(default_factory=list)
    teile: list[str] = field(default_factory=list)
    im_skript: bool = False
    quelle: str = ""  # nur außerhalb des Skripts: Quelle von Name und Beschreibung (Schlüssel in [quellen])
    beschreibung: str = ""  # Kurzbeschreibung der Karte, nur mit quelle
    # true: Z-Anatomys linkes Objekt ist kein genaues Spiegelbild des rechten (Os parietale: bis 4 mm Unterschied);
    # der linke Zwilling entsteht dann aus dem gespiegelten rechten Objekt, damit das Modell spiegelgleich bleibt.
    links_gespiegelt: bool = False
    aliase: list[str] = field(default_factory=list)
    seite: str = ""  # erzeugt (pipeline/zwillinge.py): „rechts“ oder „links“
    zwilling_von: str = ""  # erzeugt: ID des rechten Originals


@dataclass
class Teil:
    id: str = ""
    latein: str = ""
    deutsch: str = ""
    deutsch_quelle: str = ""
    knochen: str = ""
    anker: list[dict[str, Any]] = field(default_factory=list)
    radius_mm: float | None = None
    merke: list[str] = field(default_factory=list)
    status: str = ""
    aliase: list[str] = field(default_factory=list)
    beleg: str = ""
    status_links: str = ""  # Status des linken Zwillings
    seite: str = ""
    zwilling_von: str = ""


@dataclass
class Punkt:
    id: str = ""
    latein: str = ""
    deutsch: str = ""
    deutsch_quelle: str = ""
    aliase: list[str] = field(default_factory=list)
    tabellenbegriffe: list[str] | None = None
    knochen: list[str] = field(default_factory=list)
    teil: str = ""
    form: str = ""
    anker: list[dict[str, Any]] = field(default_factory=list)
    radius_mm: float | None = None
    femur_tabelle: str = ""
    tastbar: bool = False
    tastbar_beleg: str = ""
    bezug_text: bool = False
    status: str = ""
    beleg: str = ""
    status_links: str = ""  # Status des linken Zwillings
    mittig: bool = False  # auf der Mittellinie: kein Zwilling
    quelle: str = ""  # nur außerhalb des Skripts: Quelle von Name und Beschreibung (Schlüssel in [quellen])
    beschreibung: str = ""  # Kurzbeschreibung der Karte, mit quelle oder wörtlich aus der Zusammenfassung
    seite: str = ""
    zwilling_von: str = ""


@dataclass
class Gelenk:
    id: str = ""
    latein: str = ""
    deutsch: str = ""
    seiten: list[list[str]] = field(default_factory=list)
    quellen: list[str] = field(default_factory=list)
    zwilling_von: str = ""


@dataclass
class Inhalte:
    knochen: list[Knochen]
    teile: list[Teil]
    punkte: list[Punkt]
    gelenke: list[Gelenk]
    quellen: dict[str, dict[str, str]]


@dataclass(frozen=True)
class Bezug:
    muskel: str
    art: str  # "U" oder "A"
    text: str  # die ganze Tabellenzelle, normiert


# ------------------------------------------------------------------ Laden

_ABSCHNITTE: dict[str, type] = {"knochen": Knochen, "teil": Teil, "punkt": Punkt, "gelenk": Gelenk}
_ERZEUGT = {"seite", "zwilling_von"}  # setzt pipeline/zwillinge.py, nie die Datei


def _typ_passt(typ: str, wert: Any) -> bool:
    if typ.startswith("list"):
        return isinstance(wert, list)
    if typ == "bool":
        return isinstance(wert, bool)
    if typ == "str":
        return isinstance(wert, str)
    if typ.startswith("float"):
        return isinstance(wert, (int, float)) and not isinstance(wert, bool)
    return True


def _eintrag(klasse: type, roh: Any, art: str) -> Any:
    if not isinstance(roh, dict):
        raise ValueError(f"knochen.toml: [[{art}]] muss eine Tabelle sein")
    kennung = roh.get("id", "?")
    werte = dict(roh)
    if klasse is Punkt and isinstance(werte.get("knochen"), str):
        werte["knochen"] = [werte["knochen"]]
    felder = {f.name: str(f.type) for f in fields(klasse)}
    for name, wert in werte.items():
        if name in _ERZEUGT:
            raise ValueError(f"knochen.toml, {art} {kennung}: „{name}“ wird erzeugt und steht nicht in der Datei")
        if name not in felder:
            raise ValueError(f"knochen.toml, {art} {kennung}: unbekanntes Feld „{name}“")
        if not _typ_passt(felder[name], wert):
            raise ValueError(f"knochen.toml, {art} {kennung}: „{name}“ hat den falschen Typ ({felder[name]})")
    return klasse(**werte)


def lade_inhalte(pfad: str | Path) -> Inhalte:
    with open(pfad, "rb") as datei:
        roh = tomllib.load(datei)
    for abschnitt in roh:
        if abschnitt != "quellen" and abschnitt not in _ABSCHNITTE:
            raise ValueError(f"knochen.toml: unbekannter Abschnitt „{abschnitt}“")
    listen: dict[str, list[Any]] = {}
    for art, klasse in _ABSCHNITTE.items():
        eintraege = roh.get(art, [])
        if not isinstance(eintraege, list):
            raise ValueError(f"knochen.toml: „{art}“ muss als [[{art}]] stehen")
        listen[art] = [_eintrag(klasse, e, art) for e in eintraege]
    return Inhalte(
        knochen=listen["knochen"],
        teile=listen["teil"],
        punkte=listen["punkt"],
        gelenke=listen["gelenk"],
        quellen=roh.get("quellen", {}),
    )


# ------------------------------------------------------------------ Zusammenfassung lesen


def grundname(name: str) -> str:
    """Name ohne Ordnungszahl und römische Zählung: „12. Brustwirbel“ → „Brustwirbel“."""
    return _ROEMISCH.sub("", _ORDNUNGSZAHL.sub("", normal(name)))


def _varianten(zelle: str) -> set[str]:
    """„Grundphalanx (Grundglied)“ gilt als ganze Zelle, als „Grundphalanx“ und als „Grundglied“.

    Eine Aufzählung mit Komma („Fingergrundglied, Fingermittelglied“) gilt auch gliedweise.
    """
    treffer = _KLAMMER.fullmatch(zelle)
    ganz = {zelle, *(treffer.groups() if treffer else ())}
    return ganz | {teil for v in ganz for teil in v.split(", ") if teil}


def _grundformen(name: str) -> list[str]:
    """Namen, unter denen die Namenstabelle einen Eintrag führen kann: „Os metacarpi II“ → „Os metacarpi“,
    „Ossa metacarpi“ (Einzahl des Mehrzahl-Eintrags); „Phalanx proximalis manus I“ → „Phalanx proximalis“."""
    grund = grundname(name)
    ohne_seite = re.sub(r"\s+manus$", "", grund)
    mehrzahl = re.sub(r"^Os\s", "Ossa ", ohne_seite)
    return list(dict.fromkeys([grund, ohne_seite, mehrzahl]))


@functools.lru_cache(maxsize=None)
def _namenstabelle(zf: Zusammenfassung) -> tuple[frozenset[str], frozenset[str]]:
    """Lateinische und deutsche Namen der Namenstabellen (Abschnitt 2 und Abschnitt 2b)."""
    tabellen = [
        t for ueberschrift in (ABSCHNITT_NAMEN, ABSCHNITT_NAMEN_OBEN)
        for t in zf.tabellen(ueberschrift) if t.kopf[:2] == ["Latein", "Deutsch"]
    ]
    latein = frozenset(v for t in tabellen for z in t.zeilen for v in _varianten(z[0]))
    deutsch = frozenset(v for t in tabellen for z in t.zeilen for v in _varianten(z[1]))
    return latein, deutsch


@functools.lru_cache(maxsize=None)
def _femurzeilen(zf: Zusammenfassung) -> dict[str, str]:
    """Femur-Tabelle: erste Zelle → zweite Zelle."""
    (tabelle,) = zf.tabellen(ABSCHNITT_FEMUR)
    return {z[0]: z[1] for z in tabelle.zeilen}


@functools.lru_cache(maxsize=None)
def _muskelzeilen(zf: Zusammenfassung) -> tuple[tuple[str, str, str], ...]:
    """(Muskel, U-Zelle, A-Zelle) aus allen Tabellen von Abschnitt 3 und den Gruppen von 3b mit Ursprung und Ansatz."""
    from pipeline.muskeln import OBERE_GRUPPEN  # erst hier: pipeline.muskeln importiert dieses Modul

    zeilen: list[tuple[str, str, str]] = []
    tabellen = [*zf.tabellen(ABSCHNITT_MUSKELN), *(t for gruppe in OBERE_GRUPPEN for t in zf.tabellen(gruppe))]
    for tabelle in tabellen:
        spalte = {kopf.split(" ")[0]: i for i, kopf in enumerate(tabelle.kopf)}
        if "Ursprung" not in spalte or "Ansatz" not in spalte:
            continue
        iu, ia = spalte["Ursprung"], spalte["Ansatz"]
        for zeile in tabelle.zeilen:
            u = zeile[iu] if iu < len(zeile) else ""
            a = zeile[ia] if ia < len(zeile) else ""
            if u or a:  # Zwischenzeilen wie „Fußrücken“ haben leere Zellen
                zeilen.append((zeile[0], u, a))
    return tuple(zeilen)


def _kommt_vor(begriff: str, zelle: str) -> bool:
    gesucht = normal(begriff).casefold()
    return bool(gesucht) and re.search(rf"(?<!\w){re.escape(gesucht)}(?!\w)", zelle.casefold()) is not None


def tabellenbegriffe(punkt: Punkt) -> list[str]:
    return punkt.tabellenbegriffe if punkt.tabellenbegriffe is not None else [punkt.latein, *punkt.aliase]


def muskelbezuege(punkt: Punkt, zf: Zusammenfassung) -> list[Bezug]:
    """Muskeln, in deren U- oder A-Zelle einer der Tabellenbegriffe des Punkts als ganzes Wort steht."""
    begriffe = tabellenbegriffe(punkt)
    bezuege = []
    for muskel, u, a in _muskelzeilen(zf):
        for art, zelle in (("U", u), ("A", a)):
            if any(_kommt_vor(b, zelle) for b in begriffe):
                bezuege.append(Bezug(muskel, art, zelle))
    return bezuege


# ------------------------------------------------------------------ Prüfen


def latein_beleg(eintrag: Knochen | Teil | Punkt, zf: Zusammenfassung) -> str:
    """Wo der lateinische Name belegt ist; leer, wenn nirgends."""
    if zf.enthaelt_wort(eintrag.latein):
        return "Zusammenfassung"
    for grund in _grundformen(eintrag.latein):
        if grund in _namenstabelle(zf)[0]:
            return f"Namenstabelle: {grund}"
    beleg = getattr(eintrag, "beleg", "")
    if beleg and zf.enthaelt(beleg):
        return f"Beleg: {normal(beleg)}"
    return ""


def deutsch_beleg(eintrag: Knochen | Teil | Punkt, zf: Zusammenfassung) -> str:
    """Wo der deutsche Name belegt ist; leer, wenn nirgends (die Quelle prüft `pruefe` getrennt)."""
    if not eintrag.deutsch:
        return ""
    if eintrag.deutsch_quelle == "zusammenfassung":
        return "Zusammenfassung" if zf.enthaelt(eintrag.deutsch) else ""
    name = grundname(eintrag.deutsch)
    return f"Namenstabelle: {name} ({eintrag.deutsch_quelle})" if name in _namenstabelle(zf)[1] else ""


def _pruefe_namen(e: Knochen | Teil | Punkt, zf: Zusammenfassung, quellen: dict, melde: Callable[[str], None]) -> None:
    if e.latein and not latein_beleg(e, zf):
        melde(f"{e.id}: lateinischer Name „{e.latein}“ steht weder in der Zusammenfassung noch in der Namenstabelle")
    beleg = getattr(e, "beleg", "")
    if beleg and not zf.enthaelt(beleg):
        melde(f"{e.id}: Beleg steht nicht wörtlich in der Zusammenfassung: {beleg}")
    if not e.deutsch:
        if e.deutsch_quelle:
            melde(f"{e.id}: deutsch_quelle ohne deutschen Namen")
    elif not e.deutsch_quelle:
        melde(f"{e.id}: deutscher Name „{e.deutsch}“ ohne Quelle")
    elif e.deutsch_quelle not in quellen:
        melde(f"{e.id}: deutscher Name „{e.deutsch}“ mit unbekannter Quelle „{e.deutsch_quelle}“")
    elif not deutsch_beleg(e, zf):
        wo = "in der Zusammenfassung" if e.deutsch_quelle == "zusammenfassung" else "in der Namenstabelle"
        melde(f"{e.id}: deutscher Name „{e.deutsch}“ steht nicht {wo}")


def _verlorene_ueberschrift(zeile: str, e: Knochen | Teil, zf: Zusammenfassung) -> str:
    """Fette Überschrift, die vor einem Zeilenausschnitt wegfällt und nicht den Eintrag selbst meint.

    „Os metatarsi I weicht nach medial ab …“ steht im Skript hinter „**Hallux valgus**:“; ohne sie
    liest sich der Satz wie normale Anatomie. Erlaubt bleibt ein Ausschnitt, der selbst mit einem
    fetten Begriff beginnt, oder dessen Überschrift der Eintrag ist („**Os coxae** (Hüftbein): …“).
    """
    if zeile.lstrip().startswith("**"):
        return ""
    gesucht = normal(zeile)
    for roh in zf.fundstellen(zeile)[:1]:
        text = normal(_LISTENMARKE.sub("", roh))
        vorne = text[: text.find(gesucht)]
        for fett in _FETT.findall(roh):
            kopf = normal(fett)
            if kopf in vorne and not any(name and name in kopf for name in (e.latein, e.deutsch)):
                return kopf
    return ""


def _pruefe_merke(e: Knochen | Teil, zf: Zusammenfassung, melde: Callable[[str], None]) -> None:
    for zeile in e.merke:
        if not zf.enthaelt(zeile):
            melde(f"{e.id}: Merke-Zeile steht nicht wörtlich in der Zusammenfassung: {zeile}")
        elif kopf := _verlorene_ueberschrift(zeile, e, zf):
            melde(f"{e.id}: Merke-Zeile ohne ihre Überschrift „{kopf}“ (mit aufnehmen): {zeile}")


def _pflicht(e: Any, felder: tuple[str, ...], melde: Callable[[str], None]) -> None:
    for name in felder:
        if not getattr(e, name):
            melde(f"{e.id or '?'}: Pflichtfeld „{name}“ fehlt")


def _pruefe_status_und_radius(e: Teil | Punkt, melde: Callable[[str], None]) -> None:
    if e.status and e.status not in STATUS:
        melde(f"{e.id}: unbekannter Status „{e.status}“")
    if e.radius_mm is not None and not 0 < e.radius_mm <= 100:
        melde(f"{e.id}: radius_mm muss zwischen 0 und 100 liegen")


def _pruefe_status_links(e: Teil | Punkt, melde: Callable[[str], None]) -> None:
    """Originale tragen den Status ihres linken Zwillings; Punkte auf der Mittellinie haben keinen."""
    if e.zwilling_von:
        return
    if getattr(e, "mittig", False):
        if e.status_links:
            melde(f"{e.id}: mittig = true hat keinen linken Zwilling, status_links weglassen")
    elif not e.status_links:
        melde(f"{e.id}: Pflichtfeld „status_links“ fehlt")
    elif e.status_links not in STATUS:
        melde(f"{e.id}: unbekannter status_links „{e.status_links}“")


def _pruefe_anker(e: Teil | Punkt, eigene_knochen: list[str], melde: Callable[[str], None]) -> None:
    for a in e.anker:
        if not isinstance(a, dict):
            melde(f"{e.id}: Anker muss eine Tabelle sein: {a!r}")
        elif "spiegel" in a:
            if set(a) != {"spiegel"} or not e.zwilling_von or a["spiegel"] != e.zwilling_von:
                melde(f"{e.id}: Spiegel-Anker gibt es nur am linken Zwilling, auf sein Original: {a}")
        elif "merkmal" in a:
            # gespiegelt = true: Z-Anatomy beschriftet das Merkmal auf der linken Seite eines einzelnen (unpaarigen)
            # Knochens; das Original steht rechts, also wird die Lage an x = 0 gespiegelt.
            if (set(a) - {"gespiegelt"}) != {"merkmal"} or not isinstance(a["merkmal"], str) or not a["merkmal"].strip():
                melde(f"{e.id}: Merkmal-Anker braucht genau einen Merkmalnamen: {a}")
            elif "gespiegelt" in a and a["gespiegelt"] is not True:
                melde(f"{e.id}: gespiegelt darf nur true sein: {a}")
        elif a.get("regel") == "extrem":
            rest = set(a) - {"regel", "knochen", "richtung", "box", "nahe", "nahe_mm"}
            if rest:
                melde(f"{e.id}: unbekannte Angabe im Regel-Anker: {', '.join(sorted(rest))}")
            if a.get("knochen") not in eigene_knochen:
                melde(f"{e.id}: Regel-Anker am Knochen „{a.get('knochen')}“, der nicht zum Eintrag gehört")
            if a.get("richtung") not in RICHTUNGEN:
                melde(f"{e.id}: unbekannte Richtung „{a.get('richtung')}“")
            box = a.get("box", {})
            if not isinstance(box, dict) or set(box) - {"x", "y", "z"}:
                melde(f"{e.id}: box nur mit den Achsen x, y, z")
            else:
                for achse, grenzen in box.items():
                    gut = (
                        isinstance(grenzen, list)
                        and len(grenzen) == 2
                        and all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in grenzen)
                        and 0 <= grenzen[0] < grenzen[1] <= 1
                    )
                    if not gut:
                        melde(f"{e.id}: box {achse} braucht [von, bis] mit 0 ≤ von < bis ≤ 1")
            if ("nahe" in a) != ("nahe_mm" in a):
                melde(f"{e.id}: nahe und nahe_mm nur zusammen")
            elif "nahe" in a:
                if not isinstance(a["nahe"], str) or not a["nahe"].strip():
                    melde(f"{e.id}: nahe braucht einen Merkmalnamen")
                mm = a["nahe_mm"]
                if not isinstance(mm, (int, float)) or isinstance(mm, bool) or mm <= 0:
                    melde(f"{e.id}: nahe_mm muss eine positive Zahl sein")
        else:
            melde(f"{e.id}: unbekannte Ankerart: {a}")


def _pruefe_ausserhalb(e: Knochen | Punkt, quellen: dict, zf: Zusammenfassung, melde: Callable[[str], None]) -> None:
    """Eintrag außerhalb des Skripts: ohne Quelle nur eine Beschreibung, die wörtlich in der Zusammenfassung steht; mit Quelle muss sie zu einer erlaubten Seite
    zeigen und die Beschreibung da sein. Name und Beschreibung stammen dann beide aus dieser Quelle."""
    if not e.quelle:
        if e.beschreibung and (isinstance(e, Knochen) or not zf.enthaelt(e.beschreibung)):
            melde(f"{e.id}: Beschreibung ohne Quelle und nicht in der Zusammenfassung")
        return
    if isinstance(e, Knochen) and e.im_skript:
        melde(f"{e.id}: quelle nur für Einträge außerhalb des Skripts (im_skript = false)")
    if e.quelle not in quellen:
        melde(f"{e.id}: unbekannte Quelle „{e.quelle}“")
    elif urlparse(str(quellen[e.quelle].get("url", ""))).hostname not in QUELLEN_HOSTS:
        melde(f"{e.id}: Quelle „{e.quelle}“ nicht von {' oder '.join(QUELLEN_HOSTS)}")
    if not e.beschreibung.strip():
        melde(f"{e.id}: Beschreibung fehlt (Quelle {e.quelle})")
    if not e.latein:
        melde(f"{e.id}: lateinischer Name fehlt")


def pruefe(inhalte: Inhalte, zf: Zusammenfassung) -> list[str]:
    """Alle Verstöße als Text; eine leere Liste heißt: in Ordnung.

    Erwartet die Inhalte nach `mit_zwillingen` (pipeline/zwillinge.py). Namen und Merke-Zeilen prüft sie nur an
    den Originalen, denn die Zwillinge übernehmen sie unverändert.
    """
    fehler: list[str] = []
    melde = fehler.append
    knochen = {k.id: k for k in inhalte.knochen}
    teile = {t.id: t for t in inhalte.teile}
    quellen = inhalte.quellen

    gesehen: set[str] = set()
    for e in [*inhalte.knochen, *inhalte.teile, *inhalte.punkte, *inhalte.gelenke]:
        if not e.id:
            melde(f"Eintrag ohne id: {e.latein or e.deutsch or '?'}")
            continue
        if e.id in gesehen:
            melde(f"doppelte ID: {e.id}")
        gesehen.add(e.id)
        if not _ID.match(e.id):
            melde(f"{e.id}: ID nur aus Kleinbuchstaben, Ziffern und Bindestrichen")

    for schluessel, q in quellen.items():
        if not isinstance(q, dict) or not q.get("titel") or not str(q.get("url", "")).startswith("https://"):
            melde(f"Quelle {schluessel}: braucht titel und eine https-url")

    zanatomy: set[str] = set()
    for k in inhalte.knochen:
        _pflicht(k, ("latein", "zanatomy", "region"), melde)
        if k.zanatomy in zanatomy:
            melde(f"{k.id}: Z-Anatomy-Objekt doppelt vergeben: {k.zanatomy}")
        zanatomy.add(k.zanatomy)
        if k.region and k.region not in REGIONEN:
            melde(f"{k.id}: unbekannte Region „{k.region}“")
        if k.merke and not k.im_skript:
            melde(f"{k.id}: merke-Zeilen, aber im_skript = false")
        if not k.zwilling_von:
            _pruefe_ausserhalb(k, quellen, zf, melde)
            if not k.quelle:
                _pruefe_namen(k, zf, quellen, melde)
            _pruefe_merke(k, zf, melde)
        for t in k.teile:
            if t not in teile:
                melde(f"{k.id}: unbekannter Teil „{t}“")

    for t in inhalte.teile:
        _pflicht(t, ("latein", "knochen", "anker", "status"), melde)
        if t.knochen and t.knochen not in knochen:
            melde(f"{t.id}: unbekannter Knochen „{t.knochen}“")
        elif t.knochen and t.id not in knochen[t.knochen].teile:
            melde(f"{t.id}: fehlt in „teile“ von {t.knochen}")
        _pruefe_status_und_radius(t, melde)
        _pruefe_status_links(t, melde)
        if not t.zwilling_von:
            _pruefe_namen(t, zf, quellen, melde)
            _pruefe_merke(t, zf, melde)
        _pruefe_anker(t, [t.knochen], melde)

    femur = _femurzeilen(zf)
    for p in inhalte.punkte:
        _pflicht(p, ("latein", "knochen", "form", "anker", "status"), melde)
        for k in p.knochen:
            if k not in knochen:
                melde(f"{p.id}: unbekannter Knochen „{k}“")
        if p.teil and p.teil not in teile:
            melde(f"{p.id}: unbekannter Teil „{p.teil}“")
        elif p.teil and teile[p.teil].knochen not in p.knochen:
            melde(f"{p.id}: Teil „{p.teil}“ gehört zu einem anderen Knochen")
        if p.form and p.form not in RADIUS_MM:
            melde(f"{p.id}: unbekannte Form „{p.form}“")
        _pruefe_status_und_radius(p, melde)
        _pruefe_status_links(p, melde)
        if not p.zwilling_von:
            _pruefe_ausserhalb(p, quellen, zf, melde)
            if not p.quelle:
                _pruefe_namen(p, zf, quellen, melde)
        _pruefe_anker(p, p.knochen, melde)
        if p.femur_tabelle and normal(p.femur_tabelle) not in femur:
            melde(f"{p.id}: femur_tabelle „{p.femur_tabelle}“ ohne passende Zeile der Femur-Tabelle")
        if p.tastbar:
            b = p.tastbar_beleg
            gedeckt = (
                zf.enthaelt(b)
                and "tastbar" in normal(b).casefold()
                and normal(p.latein).casefold() in normal(b).casefold()
            )
            if not gedeckt:
                melde(f"{p.id}: tastbar braucht einen wörtlichen Beleg mit „tastbar“ und dem Namen")
        elif p.tastbar_beleg:
            melde(f"{p.id}: tastbar_beleg ohne tastbar = true")

    for g in inhalte.gelenke:
        if not g.latein and not g.deutsch:
            melde(f"{g.id}: Gelenk ohne Namen")
        if len(g.seiten) != 2 or not all(g.seiten):
            melde(f"{g.id}: seiten braucht genau zwei nicht leere Listen")
        else:
            for k in [*g.seiten[0], *g.seiten[1]]:
                if k not in knochen:
                    melde(f"{g.id}: unbekannter Knochen „{k}“")
            if set(g.seiten[0]) & set(g.seiten[1]):
                melde(f"{g.id}: ein Knochen steht auf beiden Seiten")
        if not g.quellen:
            melde(f"{g.id}: Quelle fehlt")
        for q in g.quellen:
            if q not in quellen:
                melde(f"{g.id}: unbekannte Quelle „{q}“")
        if g.latein and not zf.enthaelt_wort(g.latein):
            melde(f"{g.id}: lateinischer Name „{g.latein}“ steht nicht in der Zusammenfassung")
        if g.deutsch and not zf.enthaelt(grundname(g.deutsch)):
            melde(f"{g.id}: deutscher Name „{g.deutsch}“ steht nicht in der Zusammenfassung")
    return fehler


# ------------------------------------------------------------------ Karten bauen


def _ohne_doppelte(werte: list[str]) -> list[str]:
    return list(dict.fromkeys(w for w in werte if w))


def namen(eintrag) -> dict[str, str]:
    """`latein` für die Anzeige; weicht sie vom Namen im Skript ab, steht dieser als `lernname` dabei (Schlüssel des Lernstands)."""
    return {"latein": eintrag.anzeige, "lernname": eintrag.latein} if eintrag.anzeige else {"latein": eintrag.latein}


def _partnernamen(k: Knochen, ids: list[str], knochen: dict[str, Knochen]) -> list[str]:
    """Lateinische Namen; gleichnamige Knochen (Os coxae rechts/links) bekommen die Seite."""
    namen = [knochen[i].latein for i in ids]
    aus = []
    for i, name in zip(ids, namen):
        mehrdeutig = name == k.latein or namen.count(name) > 1
        seite = _SEITE.get(i[-2:])
        aus.append(f"{name} {seite}" if mehrdeutig and seite else name)
    return aus


def _gelenkzeile(k: Knochen, gelenke: list[Gelenk], knochen: dict[str, Knochen]) -> tuple[str, list[str]]:
    """„**Gelenke:** Hüftgelenk (mit Os coxae); …“ und die Quellen dieser Gelenke."""
    partner_je_name: dict[str, list[str]] = {}
    quellen: list[str] = []
    for g in gelenke:
        for i, seite in enumerate(g.seiten):
            if k.id not in seite:
                continue
            partner = partner_je_name.setdefault(g.deutsch or g.latein, [])
            for p in g.seiten[1 - i]:
                if p not in partner:
                    partner.append(p)
            quellen.extend(g.quellen)
    if not partner_je_name:
        return "", []
    teile = [f"{name} (mit {', '.join(_partnernamen(k, ids, knochen))})" for name, ids in partner_je_name.items()]
    return "**Gelenke:** " + "; ".join(teile), quellen


def _bezugszeilen(p: Punkt, zf: Zusammenfassung) -> list[str]:
    if p.femur_tabelle:  # zweite Zelle der Femur-Tabelle wörtlich, „U:“ und „A:“ fett
        return [_UA.sub(r"**\1:**", _femurzeilen(zf)[normal(p.femur_tabelle)])]
    bezuege = muskelbezuege(p, zf)
    zeilen = []
    for art in ("U", "A"):
        muskeln = [f"{b.muskel} ({b.text})" if p.bezug_text else b.muskel for b in bezuege if b.art == art]
        if muskeln:
            zeilen.append(f"**{art}:** " + ", ".join(muskeln))
    return zeilen


def _seite(e: Knochen | Teil | Punkt) -> dict[str, str]:
    """`{"seite": …}` für Strukturen mit Seite; auf der Mittellinie fehlt der Schlüssel."""
    return {"seite": e.seite} if e.seite else {}



def _ohne_minus_null(anker: list[list[float]]) -> list[list[float]]:
    """-0.0 wird 0.0 (mittige Punkte): JSON kennt -0, die eingebettete Seite schreibt 0."""
    return [[x + 0.0 for x in punkt] for punkt in anker]

def baue_strukturen(
    inhalte: Inhalte, zf: Zusammenfassung, anker: dict[str, list[list[float]]], alle: bool = False
) -> dict[str, Any]:
    """Daten für `strukturen.json`. Teile und Punkte erscheinen nur geprüft (oder mit `alle`) und mit Anker."""
    knochen = {k.id: k for k in inhalte.knochen}

    def sichtbar(e: Teil | Punkt) -> bool:
        return (alle or e.status == "geprüft") and bool(anker.get(e.id))

    teile = [t for t in inhalte.teile if sichtbar(t)]
    punkte = [p for p in inhalte.punkte if sichtbar(p)]
    teil_ids = {t.id for t in teile}
    strukturen: list[dict[str, Any]] = []

    for k in inhalte.knochen:
        gelenkzeile, gelenkquellen = _gelenkzeile(k, inhalte.gelenke, knochen)
        if k.quelle:  # außerhalb des Skripts, Beschreibung aus der eigenen Quelle
            kern = [f"**Beschreibung:** {k.beschreibung}"]
            mehr = [gelenkzeile] if gelenkzeile else []
        elif k.im_skript:
            kern = [*([gelenkzeile] if gelenkzeile else []), *k.merke[:2]]
            mehr = k.merke[2:]
        else:
            kern = [NICHT_IM_SKRIPT]
            mehr = [gelenkzeile] if gelenkzeile else []
        listen = []
        eigene_teile = [t.id for t in teile if t.knochen == k.id]
        if eigene_teile:
            listen.append({"titel": "Teile", "ids": eigene_teile})
        eigene_punkte = [p.id for p in punkte if k.id in p.knochen and p.teil not in teil_ids]
        if eigene_punkte:
            listen.append({"titel": "Knochenpunkte", "ids": eigene_punkte})
        strukturen.append({
            "id": k.id, "typ": "knochen", "ebene": "knochen",
            **namen(k), "deutsch": k.deutsch, "region": k.region, **_seite(k),
            "kern": kern, "mehr": mehr, "listen": listen, "hinweis": "",
            "quellen": _ohne_doppelte([k.quelle] if k.quelle else ["zusammenfassung", k.deutsch_quelle, *gelenkquellen]),
            "suchbegriffe": list(k.aliase), "im_skript": k.im_skript,
        })

    for t in teile:
        k = knochen[t.knochen]
        ids = [p.id for p in punkte if p.teil == t.id]
        strukturen.append({
            "id": t.id, "typ": "teil", "ebene": "knochen",
            "latein": t.latein, "deutsch": t.deutsch, "region": k.region, **_seite(t),
            "knochen": [k.id], "anker": _ohne_minus_null(anker[t.id]),
            "radius": (t.radius_mm if t.radius_mm is not None else RADIUS_TEIL_MM) / 1000,
            "kern": [*t.merke, f"**Knochen:** {k.latein}"], "mehr": [],
            "listen": [{"titel": "Knochenpunkte", "ids": ids}] if ids else [],
            "hinweis": HINWEIS_AUSDEHNUNG,
            "quellen": _ohne_doppelte(["zusammenfassung", t.deutsch_quelle]),
            "suchbegriffe": list(t.aliase), "im_skript": True,
        })

    for p in punkte:
        kern = [*([f"**Beschreibung:** {p.beschreibung}"] if p.beschreibung else []), *_bezugszeilen(p, zf)]
        if p.tastbar:
            kern.append("**Tastbar:** ja")
        kern.append("**Knochen:** " + ", ".join(knochen[i].latein for i in p.knochen))
        strukturen.append({
            "id": p.id, "typ": "punkt", "ebene": "knochen",
            "latein": p.latein, "deutsch": p.deutsch, "region": knochen[p.knochen[0]].region, **_seite(p),
            "knochen": list(p.knochen), "form": p.form, "anker": _ohne_minus_null(anker[p.id]),
            "radius": (p.radius_mm if p.radius_mm is not None else RADIUS_MM[p.form]) / 1000,
            "kern": kern, "mehr": [], "listen": [],
            "hinweis": HINWEIS_AUSDEHNUNG if p.form in ("linie", "flaeche") else "",
            "quellen": [p.quelle] if p.quelle else _ohne_doppelte(["zusammenfassung", p.deutsch_quelle]),
            "suchbegriffe": list(p.aliase), "im_skript": not p.quelle,
        })

    return {
        "version": 1,
        "quellen": {s: {"titel": q["titel"], "url": q["url"]} for s, q in inhalte.quellen.items()},
        "gelenke": [
            {"id": g.id, "latein": g.latein, "deutsch": g.deutsch, "seiten": g.seiten, "quellen": g.quellen}
            for g in inhalte.gelenke
        ],
        "strukturen": strukturen,
    }
