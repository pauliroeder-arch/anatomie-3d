"""Inhalte der Organebene (Stufe 7): laden, gegen Abschnitt 7 der Zusammenfassung prüfen, Karten bauen.

`content/organe.toml` nennt je Organ Latein, Deutsch, Organsystem und die Z-Anatomy-Objekte, aus denen sein
3D-Knoten entsteht (Herz: vier Kammern, Lungen: ihre Lappen). Organe ohne `zanatomy` (Caecum, Rectum) haben nur
die Karte und einen Hinweis. Unpaarige Organe haben keine Seite; paarige (`paarig = true`, ID auf „-r“) bekommen
hier den linken Zwilling aus den Z-Anatomy-Objekten `.l`.
"""

from __future__ import annotations

import re
import tomllib
from dataclasses import dataclass, field, fields, replace
from pathlib import Path
from typing import Any

from pipeline.zusammenfassung import Zusammenfassung
from pipeline.zwillinge import LINKS, RECHTS, links_id

SYSTEME = ("Brustraum", "Oberbauch", "Darm", "Harnorgane", "Becken")
NICHT_ENTHALTEN = "nicht enthalten"
_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
_ERZEUGT = {"seite", "zwilling_von"}


@dataclass
class Organ:
    id: str = ""
    latein: str = ""
    deutsch: str = ""
    system: str = ""
    paarig: bool = False  # ID auf „-r“, Z-Anatomy-Namen auf „.r“, linker Zwilling entsteht
    zanatomy: list[str] = field(default_factory=list)
    kurve: bool = False  # Z-Anatomy-Objekte sind Kurven → Röhren
    durchsichtig: bool = False  # nur die Pleura
    karte: list[dict[str, str]] = field(default_factory=list)
    mehr: list[dict[str, str]] = field(default_factory=list)
    hinweis: str = ""
    suchbegriffe: list[str] = field(default_factory=list)
    seite: str = ""  # erzeugt: „rechts“ oder „links“ (nur paarig)
    zwilling_von: str = ""  # erzeugt: ID des rechten Originals


def _eintrag(roh: Any) -> Organ:
    if not isinstance(roh, dict):
        raise ValueError("organe.toml: [[organ]] muss eine Tabelle sein")
    felder = {f.name: str(f.type) for f in fields(Organ)}
    for name, wert in roh.items():
        if name in _ERZEUGT or name not in felder:
            raise ValueError(f"organe.toml, {roh.get('id', '?')}: unbekanntes Feld „{name}“")
        ist_liste = felder[name].startswith("list")
        erwartet = bool if felder[name] == "bool" else str
        if ist_liste != isinstance(wert, list) or (not ist_liste and not isinstance(wert, erwartet)):
            raise ValueError(f"organe.toml, {roh.get('id', '?')}: „{name}“ hat den falschen Typ ({felder[name]})")
    return Organ(**roh)


def _links(name: str) -> str:
    return name[:-2] + ".l" if name.endswith(".r") else name


def _zwillinge(o: Organ) -> list[Organ]:
    if not o.paarig:
        return [o]
    links = replace(o, id=links_id(o.id), zanatomy=[_links(n) for n in o.zanatomy], seite=LINKS, zwilling_von=o.id)
    return [replace(o, seite=RECHTS), links]


def lade_organe(pfad: str | Path) -> list[Organ]:
    """Alle Organe, jeder linke Zwilling direkt hinter seinem rechten Original."""
    with open(pfad, "rb") as datei:
        roh = tomllib.load(datei)
    unbekannt = set(roh) - {"organ"}
    if unbekannt:
        raise ValueError(f"organe.toml: unbekannter Abschnitt „{sorted(unbekannt)[0]}“")
    return [z for e in roh.get("organ", []) for z in _zwillinge(_eintrag(e))]


def pruefe_organe(organe: list[Organ], zf: Zusammenfassung) -> list[str]:
    """Jede Angabe, die nicht zur Zusammenfassung passt. Leer heißt: alles in Ordnung."""
    fehler: list[str] = []
    gesehen: set[str] = set()
    for o in organe:
        if o.zwilling_von:
            continue
        if o.id in gesehen:
            fehler.append(f"{o.id}: ID doppelt")
            continue
        gesehen.add(o.id)
        if not _ID.match(o.id):
            fehler.append(f"{o.id}: ID muss klein geschrieben sein (Buchstaben, Ziffern, Bindestriche)")
        elif o.paarig != o.id.endswith("-r") or o.id.endswith("-l"):
            fehler.append(f"{o.id}: ID eines paarigen Organs endet auf „-r“, die eines unpaarigen auf keine Seite "
                          "(paarig-Feld und ID passen nicht zusammen)")
        for name in ("latein", "system"):
            if not getattr(o, name):
                fehler.append(f"{o.id}: Pflichtfeld „{name}“ fehlt")
        if o.system and o.system not in SYSTEME:
            fehler.append(f"{o.id}: unbekanntes System „{o.system}“")
        if o.paarig:
            for name in o.zanatomy:
                if not name.endswith(".r"):
                    fehler.append(f"{o.id}: Z-Anatomy-Name „{name}“ endet nicht auf „.r“, der linke Zwilling fehlt")
        if o.latein and not zf.enthaelt_wort(o.latein):
            fehler.append(f"{o.id}: lateinischer Name „{o.latein}“ steht nicht in der Zusammenfassung")
        if o.deutsch and not zf.enthaelt(o.deutsch):
            fehler.append(f"{o.id}: deutscher Name „{o.deutsch}“ steht nicht in der Zusammenfassung")
        if not o.zanatomy and NICHT_ENTHALTEN not in o.hinweis:
            fehler.append(f"{o.id}: ohne Z-Anatomy-Objekt fehlt der Hinweis „Im 3D-Modell {NICHT_ENTHALTEN} …“")
        if not o.zanatomy and (o.kurve or o.durchsichtig):
            fehler.append(f"{o.id}: kurve/durchsichtig geht nur mit Z-Anatomy-Objekten")
        if not o.karte:
            fehler.append(f"{o.id}: Karte ist leer")
        for zeile in [*o.karte, *o.mehr]:
            if set(zeile) != {"titel", "text"} or not zf.enthaelt(zeile.get("text", "")):
                fehler.append(f"{o.id}: Karte – Text steht nicht wörtlich in der Zusammenfassung: {zeile.get('text', '')}")
    return fehler


def _zeile(z: dict[str, str]) -> str:
    return f"**{z['titel']}:** {z['text']}" if z["titel"] else z["text"]


def organ_strukturen(organe: list[Organ]) -> list[dict[str, Any]]:
    """Einträge für `strukturen.json`, in der Reihenfolge der Datei. Ein Organ erscheint, wenn es ein 3D-Objekt hat
    oder einen Hinweis „nicht enthalten“ (Caecum, Rectum)."""
    strukturen = []
    for o in organe:
        if not (o.zanatomy or NICHT_ENTHALTEN in o.hinweis):
            continue
        karte = [_zeile(z) for z in o.karte]
        strukturen.append({
            "id": o.id, "typ": "organ", "ebene": "organe",
            "latein": o.latein, "deutsch": o.deutsch, "region": o.system, "system": o.system,
            **({"seite": o.seite} if o.seite else {}),
            "karte": karte, "kern": karte, "mehr": [_zeile(z) for z in o.mehr],
            "listen": [], "hinweis": o.hinweis,
            "quellen": ["zusammenfassung"],
            "suchbegriffe": list(o.suchbegriffe), "im_skript": False,
            **({"durchsichtig": True} if o.durchsichtig else {}),
        })
    return strukturen
