"""Inhalte der Bandebene: laden, gegen die Zusammenfassung prüfen, Karten bauen.

`content/baender.toml` nennt je Band der rechten Seite Latein, Gruppe, Art und die Z-Anatomy-Objekte, aus denen
sein 3D-Knoten entsteht. Die Karte zeigt die `karte`-Zeilen (wörtlich aus der Zusammenfassung), die Muskeln,
deren Ursprung oder Ansatz das Band nennt, und die Etage der Fußgewölbe-Verspannung.
Die linken Zwillinge entstehen hier aus den Z-Anatomy-Objekten `.l`.
"""

from __future__ import annotations

import re
import tomllib
from dataclasses import dataclass, field, fields, replace
from pathlib import Path
from typing import Any

from pipeline.inhalte import _kommt_vor, deutsch_beleg, latein_beleg
from pipeline.muskeln import Muskel, muskelzeilen
from pipeline.zusammenfassung import Zusammenfassung
from pipeline.zwillinge import LINKS, RECHTS, links_id

# Beschriftungen von Ebene 2 in Abschnitt 1 der Zusammenfassung
GRUPPEN = ("ISG", "Hüfte", "Knie", "Sprunggelenke", "Unterschenkel", "Fuß", "Becken",
           "Schulter", "Ellenbogen", "Hand", "Wirbelsäule", "Brustkorb", "Kopf")
ARTEN = ("band", "faserknorpel", "fett", "schleimbeutel", "kapsel", "sehnenscheide", "rippenknorpel")
EBENEN = ("", "knochen")  # leer: Bandebene
HUELLEN = ("kapsel", "sehnenscheide")  # umschließen Gelenk oder Sehne: beim Start aus, sonst verdecken sie alles darin
KAPSELLAGEN = ("verwachsen", "innen", "aussen")  # Teil der Kapsel oder sie verstärkend; in ihr, aber nicht Teil ihrer Wand; außerhalb
_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*-r$")
_ID_MITTIG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
_ERZEUGT = {"seite", "zwilling_von"}
# Tabelle „Etage | Bänder | …“ in Abschnitt 2 (Etagen der Fußgewölbe-Verspannung)
_ABSCHNITT_ETAGEN = "2. Knochen der unteren Extremität"


@dataclass
class Band:
    id: str = ""
    latein: str = ""
    gruppe: str = ""
    zanatomy: list[str] = field(default_factory=list)
    art: str = "band"
    unterhalb: str = ""
    beleg: str = ""
    deutsch: str = ""
    deutsch_quelle: str = ""
    karte: list[dict[str, str]] = field(default_factory=list)
    bezug: list[str] = field(default_factory=list)
    nicht: list[str] = field(default_factory=list)  # Wortlaute der U-/A-Zellen, die nicht dieses Band als Ursprung/Ansatz meinen
    suchbegriffe: list[str] = field(default_factory=list)
    hinweis: str = ""
    ebene: str = ""  # „knochen“: der Knoten steht in knochen.glb und ist mit den Knochen zu sehen (Rippenknorpel)
    flaeche: bool = False  # dünne offene Fläche: wird von beiden Seiten gezeichnet, statt geschlossen zu werden
    ohne_an: list[str] = field(default_factory=list)  # Knochen (Z-Anatomy): Flächen, die ihnen am nächsten liegen, entfallen
    skript: bool = True  # false: steht nicht im Skript (Abschnitte 2e und 2f aus Nachschlagewerken); die Karte sagt es
    mittig: bool = False  # unpaarig (Wirbelsäule): ID ohne Seitenendung, kein linker Zwilling, keine Seite
    kapsel: str = ""  # Lage zur Gelenkkapsel (KAPSELLAGEN), nur mit Beleg; leer: keine Quelle sagt etwas dazu
    kapseln: list[str] = field(default_factory=list)  # IDs der zugehörigen Kapseln; leer: das Modell hat dort keine
    seite: str = ""  # erzeugt: „rechts“ oder „links“
    zwilling_von: str = ""  # erzeugt: ID des rechten Originals


def _eintrag(roh: Any) -> Band:
    if not isinstance(roh, dict):
        raise ValueError("baender.toml: [[band]] muss eine Tabelle sein")
    felder = {f.name: str(f.type) for f in fields(Band)}
    for name, wert in roh.items():
        if name in _ERZEUGT or name not in felder:
            raise ValueError(f"baender.toml, {roh.get('id', '?')}: unbekanntes Feld „{name}“")
        ist_liste = felder[name].startswith("list")
        erwartet = bool if felder[name] == "bool" else str
        if ist_liste != isinstance(wert, list) or (not ist_liste and not isinstance(wert, erwartet)):
            raise ValueError(f"baender.toml, {roh.get('id', '?')}: „{name}“ hat den falschen Typ ({felder[name]})")
    return Band(**roh)


# Objekte ohne Gegenstück „.l“: Links heißt dort wie rechts, nur ohne Endung (liegt bei +x).
_LINKS_OHNE_ENDUNG = {"Intra-articular ligament of head of rib.r"}


def _links(name: str) -> str:
    """Das Objekt der Gegenseite. Auch .l → .r: Beim Lig. laterale des Kiefergelenks sind die Seiten in Z-Anatomy vertauscht."""
    if name in _LINKS_OHNE_ENDUNG:
        return name[:-2]
    return name[:-2] + {".r": ".l", ".l": ".r"}[name[-2:]] if name[-2:] in (".r", ".l") else name


def _zwillinge(b: Band) -> list[Band]:
    if b.mittig:
        return [b]
    links = replace(b, id=links_id(b.id), zanatomy=[_links(n) for n in b.zanatomy], ohne_an=[_links(n) for n in b.ohne_an],
                    unterhalb=_links(b.unterhalb), kapseln=[links_id(k) if k.endswith("-r") else k for k in b.kapseln], seite=LINKS, zwilling_von=b.id)
    return [replace(b, seite=RECHTS), links]


def lade_baender(pfad: str | Path) -> list[Band]:
    """Alle Bänder, jeder linke Zwilling direkt hinter seinem rechten Original."""
    with open(pfad, "rb") as datei:
        roh = tomllib.load(datei)
    unbekannt = set(roh) - {"band"}
    if unbekannt:
        raise ValueError(f"baender.toml: unbekannter Abschnitt „{sorted(unbekannt)[0]}“")
    return [z for e in roh.get("band", []) for z in _zwillinge(_eintrag(e))]


def pruefe_baender(baender: list[Band], zf: Zusammenfassung) -> list[str]:
    """Jede Angabe, die nicht zur Zusammenfassung passt. Leer heißt: alles in Ordnung."""
    fehler: list[str] = []
    gesehen: set[str] = set()
    for b in baender:
        if b.zwilling_von:
            continue
        if b.id in gesehen:
            fehler.append(f"{b.id}: ID doppelt")
            continue
        gesehen.add(b.id)
        if b.mittig:
            if not _ID_MITTIG.match(b.id) or b.id.endswith(("-r", "-l")):
                fehler.append(f"{b.id}: ID eines mittigen Bandes ohne Seitenendung")
        elif not _ID.match(b.id):
            fehler.append(f"{b.id}: ID muss klein geschrieben sein und auf „-r“ enden")
        for name in ("latein", "gruppe", "zanatomy"):
            if not getattr(b, name):
                fehler.append(f"{b.id}: Pflichtfeld „{name}“ fehlt")
        for name in [*b.zanatomy, *([b.unterhalb] if b.unterhalb else [])]:
            if not b.mittig and not name.endswith((".r", ".l")):
                fehler.append(f"{b.id}: Z-Anatomy-Name „{name}“ endet weder auf „.r“ noch auf „.l“, der Zwilling fehlt")
        if b.latein and not latein_beleg(b, zf):
            fehler.append(f"{b.id}: lateinischer Name „{b.latein}“ steht weder in der Zusammenfassung noch in der "
                          "Namenstabelle, und kein Beleg trägt ihn")
        if b.beleg and not zf.enthaelt(b.beleg):
            fehler.append(f"{b.id}: Beleg steht nicht wörtlich in der Zusammenfassung: {b.beleg}")
        if b.gruppe and b.gruppe not in GRUPPEN:
            fehler.append(f"{b.id}: unbekannte Gruppe „{b.gruppe}“")
        if b.art not in ARTEN:
            fehler.append(f"{b.id}: unbekannte Art „{b.art}“")
        if b.ebene not in EBENEN:
            fehler.append(f"{b.id}: unbekannte ebene „{b.ebene}“")
        for zeile in b.karte:
            if set(zeile) != {"titel", "text"} or not zf.enthaelt(zeile.get("text", "")):
                fehler.append(f"{b.id}: Karte – Text steht nicht wörtlich in der Zusammenfassung: {zeile.get('text', '')}")
        if b.deutsch and not deutsch_beleg(b, zf):
            fehler.append(f"{b.id}: deutscher Name „{b.deutsch}“ ohne Quelle und nicht in der Zusammenfassung")
        if b.unterhalb and len(b.zanatomy) != 1:
            fehler.append(f"{b.id}: „unterhalb“ geht nur mit genau einem Z-Anatomy-Namen")
    return fehler


def pruefe_kapseln(baender: list[Band]) -> list[str]:
    """Lage zur Gelenkkapsel: gültiger Wert, vorhandene Kapsel derselben Seite, Kartenzeile „Kapsel“. Braucht alle Bänder."""
    fehler: list[str] = []
    nach_id = {b.id: b for b in baender}
    for b in baender:
        if not b.kapsel:
            if b.kapseln:
                fehler.append(f"{b.id}: „kapseln“ ohne „kapsel“")
            continue
        if b.kapsel not in KAPSELLAGEN:
            fehler.append(f"{b.id}: unbekannte Lage zur Kapsel „{b.kapsel}“")
        if b.art in HUELLEN:
            fehler.append(f"{b.id}: Eine Hülle liegt nicht selbst an einer Kapsel")
        if len(set(b.kapseln)) != len(b.kapseln):
            fehler.append(f"{b.id}: Kapsel doppelt")
        for kennung in dict.fromkeys(b.kapseln):
            ziel = nach_id.get(kennung)
            if not ziel:
                fehler.append(f"{b.id}: Kapsel „{kennung}“ gibt es nicht")
            elif ziel.art != "kapsel":
                fehler.append(f"{b.id}: „{kennung}“ ist keine Gelenkkapsel")
            elif b.seite and ziel.seite and b.seite != ziel.seite:
                fehler.append(f"{b.id}: Kapsel „{kennung}“ gehört auf die andere Seite")
        if not any(z.get("titel") == "Kapsel" for z in b.karte):
            fehler.append(f"{b.id}: Karte ohne Zeile „Kapsel“")
    return fehler


def _begriffe(b: Band) -> list[str]:
    return [t for t in (b.latein, b.deutsch, *b.bezug) if t]


def _zelle(b: Band, text: str) -> str:
    """U-/A-Zelle ohne die Stellen, die ein anderes Band oder nur eine Lage meinen (`nicht`)."""
    for stelle in b.nicht:
        text = text.replace(stelle, " ")
    return text


def _etage(b: Band, zf: Zusammenfassung) -> str:
    for tabelle in zf.tabellen(_ABSCHNITT_ETAGEN):
        if tabelle.kopf[:2] != ["Etage", "Bänder"]:
            continue
        for zelle in tabelle.zeilen:
            if any(_kommt_vor(t, zelle[1]) for t in _begriffe(b)):
                return zelle[0]
    return ""


# Listen auf der Karte einer Kapsel: Titel, Lage, Gewebe (None: jedes), gleich offen
_KAPSEL_LISTEN = (
    ("Verstärkt durch", "verwachsen", "band", True), ("Außerdem verwachsen", "verwachsen", "faserknorpel", True),
    ("Innerhalb der Kapsel", "innen", None, False), ("Außerhalb der Kapsel", "aussen", None, False),
)


def _kapsel_listen(b: Band, baender: list[Band]) -> list[dict[str, Any]]:
    """Antippbare Verweise: vom Band zu seiner Kapsel, von der Kapsel zu den Bändern, Menisken und Disci mit belegter Lage."""
    if b.kapseln:
        return [{"titel": "Zur Kapsel", "ids": b.kapseln, "offen": True}]
    if b.art != "kapsel":
        return []
    listen = []
    for titel, lage, art, offen in _KAPSEL_LISTEN:
        ids = [x.id for x in baender if x.kapsel == lage and b.id in x.kapseln and art in (None, x.art)]
        if ids:
            listen.append({"titel": titel, "ids": ids, "offen": offen})
    return listen


def band_strukturen(baender: list[Band], zf: Zusammenfassung, muskeln: list[Muskel]) -> list[dict[str, Any]]:
    """Einträge für `strukturen.json`, in der Reihenfolge der Datei."""
    zeilen = muskelzeilen(zf)
    strukturen = []
    for b in baender:
        karte = [f"**{z['titel']}:** {z['text']}" for z in b.karte]
        listen_ids: list[str] = []
        for spalte, titel in (("U", "Ursprung von"), ("A", "Ansatz von")):
            treffer = [m for m in muskeln if (b.mittig or m.seite == b.seite) and m.zeile in zeilen
                       and any(_kommt_vor(t, _zelle(b, zeilen[m.zeile].zellen[spalte])) for t in _begriffe(b))]
            if treffer:
                karte.append(f"**{titel}:** " + ", ".join(dict.fromkeys(m.latein for m in treffer)))
                listen_ids += [m.id for m in treffer if m.id not in listen_ids]
        if etage := _etage(b, zf):
            karte.append(f"**Etage der Fußgewölbe-Verspannung:** {etage}")
        karte.append(f"**Gruppe:** {b.gruppe}")
        strukturen.append({
            "id": b.id, "typ": "band", "ebene": b.ebene or "baender",
            "latein": b.latein, "deutsch": b.deutsch, "region": b.gruppe,
            **({"seite": b.seite} if b.seite else {}),
            "kern": karte[:3], "mehr": karte[3:],
            "listen": _kapsel_listen(b, baender) + ([{"titel": "Muskeln", "ids": listen_ids}] if listen_ids else []),
            "hinweis": b.hinweis,
            "quellen": list(dict.fromkeys(q for q in ("zusammenfassung", b.deutsch_quelle) if q)),
            "suchbegriffe": b.suchbegriffe, "im_skript": b.skript, "aussehen": b.art,
            **({"kapsel": b.kapsel, "kapseln": b.kapseln} if b.kapsel else {}),
        })
    return strukturen
