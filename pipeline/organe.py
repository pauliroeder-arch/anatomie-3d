"""Inhalte der Organebene (Stufe 7): laden, gegen Abschnitt 7 der Zusammenfassung prüfen, Karten bauen.

`content/organe.toml` nennt je Organ Latein, Deutsch, Organsystem und die Z-Anatomy-Objekte, aus denen sein
3D-Knoten entsteht (Herz: vier Kammern, Lungen: ihre Lappen). Organe ohne `zanatomy` (Caecum, Rectum) haben nur
die Karte und einen Hinweis. Unpaarige Organe haben keine Seite; paarige (`paarig = true`, ID auf „-r“) bekommen
hier den linken Zwilling aus den Z-Anatomy-Objekten `.l`.

Einträge mit `ebene = "nerven"` (Gehirn, Rückenmark, Wurzeln, Cauda equina; ZNS-Auftrag) gehören zur Nervenebene: Ihr Knoten
steht in nerven.glb (`pipeline/zns.py`), `teil` nennt ZNS oder PNS, `bau` einen Sonderbau (Rückenmark, Conus, Cauda).
Eine Kartenzeile mit `zf = "ja"` steht wörtlich in der Zusammenfassung (die übrigen Zeilen in der Quelle).

Organe außerhalb des Skripts (Kopf und Hals, P5b) tragen `quelle` (Schlüssel in `[quellen]` der Datei): Name und
Karte stammen dann wörtlich aus einer Seite von DocCheck Flexikon oder der deutschen Wikipedia statt aus der
Zusammenfassung; die Karte zeigt „nicht im Skript“. `region` („Kopf“ oder „Hals“) ordnet sie dem Regionsfilter zu.
`beidseits`: ein unpaariges Organ (Großhirn) besteht aus rechten und linken Z-Anatomy-Objekten, jedes `.r` bekommt ein `.l`.
"""

from __future__ import annotations

import re
import tomllib
from dataclasses import dataclass, field, fields, replace
from pathlib import Path
from typing import Any

from urllib.parse import urlparse

from pipeline.inhalte import QUELLEN_HOSTS
from pipeline.zusammenfassung import Zusammenfassung
from pipeline.zwillinge import LINKS, RECHTS, links_id

SYSTEME_RUMPF = ("Brustraum", "Oberbauch", "Darm", "Harnorgane", "Becken")
# Kopf und Hals: je Organgruppe ein eigener Farbton in der App (Schlüssel `organ-<system>`)
SYSTEME_KOPF_HALS = ("Gehirn", "Auge", "Zunge", "Speicheldrüsen", "Kehlkopf", "Rachen", "Schilddrüse")
# Nervensystem (ZNS, Wurzeln): Einträge mit `ebene = "nerven"` liegen im Modell der Nervenebene, nicht in dem der Organe
SYSTEME_NERVEN = ("Gehirn", "Rückenmark", "Spinalnerven")
SYSTEME = SYSTEME_RUMPF + SYSTEME_KOPF_HALS + tuple(s for s in SYSTEME_NERVEN if s not in SYSTEME_KOPF_HALS)
REGIONEN_KOPF_HALS = ("Kopf", "Hals")
REGIONEN_NERVEN = ("Kopf", "Wirbelsäule")
BAUTEN = ("", "rueckenmark", "conus", "cauda")  # Sonderbau aus der Achse `Medulla-path` bzw. den Kurven der Cauda equina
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
    beidseits: bool = False  # unpaarig, aber aus .r- und .l-Objekten (Großhirn): jedes „.r“ bekommt sein „.l“
    quelle: str = ""  # nur außerhalb des Skripts: Quelle von Name und Karte (Schlüssel in [quellen])
    region: str = ""  # nur Kopf und Hals: „Kopf“ oder „Hals“; sonst gilt das System als Region
    auch_region: str = ""  # Rumpforgan mit Halsteil (Luftröhre, Speiseröhre): zählt im Regionsfilter zusätzlich zu „Hals“
    zanatomy: list[str] = field(default_factory=list)
    # Lagekorrektur gegenüber der Modellquelle in mm, App-Achsen [x, y nach oben, z nach vorn]; Beleg beim Eintrag, Hinweis Pflicht
    verschiebung_mm: list[float] = field(default_factory=list)
    fenster_zu: bool = False  # Schaufenster der Modellquelle glatt schließen (Magen: rund 5 cm in der Vorderwand)
    kurve: bool = False  # Z-Anatomy-Objekte sind Kurven → Röhren
    ebene: str = ""  # „nerven“: der Knoten steht im Modell der Nervenebene (Gehirn, Rückenmark, Wurzeln), sonst Organe
    teil: str = ""  # nur Nervenebene: „ZNS“ oder „PNS“ (steht auf der Karte)
    bau: str = ""  # Sonderbau: „rueckenmark“, „conus“ (aus der Achse Medulla-path), „cauda“ (Cauda equina, gespiegelt)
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
    organ = Organ(**roh)
    if organ.bau not in BAUTEN:
        raise ValueError(f"organe.toml, {organ.id}: unbekannter Bau „{organ.bau}“")
    if organ.beidseits:
        organ.zanatomy = [x for n in organ.zanatomy for x in ([n, _links(n)] if n.endswith(".r") else [n])]
    return organ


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
    unbekannt = set(roh) - {"organ", "quellen"}
    if unbekannt:
        raise ValueError(f"organe.toml: unbekannter Abschnitt „{sorted(unbekannt)[0]}“")
    return [z for e in roh.get("organ", []) for z in _zwillinge(_eintrag(e))]


def lade_organ_quellen(pfad: str | Path) -> dict[str, dict[str, str]]:
    """Abschnitt `[quellen]` der Datei: Schlüssel → {titel, url}."""
    with open(pfad, "rb") as datei:
        return {k: dict(v) for k, v in tomllib.load(datei).get("quellen", {}).items()}


def _quellen(o: Organ) -> list[str]:
    return [k.strip() for k in o.quelle.split(",") if k.strip()]


def _pruefe_ausserhalb(o: Organ, quellen: dict[str, dict[str, str]], zf: Zusammenfassung | None = None) -> list[str]:
    fehler = []
    for schluessel in _quellen(o):  # `quelle` darf mehrere Schlüssel nennen, durch Komma getrennt
        if schluessel not in quellen:
            fehler.append(f"{o.id}: unbekannte Quelle „{schluessel}“")
        elif urlparse(str(quellen[schluessel].get("url", ""))).hostname not in QUELLEN_HOSTS:
            fehler.append(f"{o.id}: Quelle „{schluessel}“ nicht von {' oder '.join(QUELLEN_HOSTS)}")
    erlaubt = REGIONEN_NERVEN if o.ebene == "nerven" else REGIONEN_KOPF_HALS
    if o.region not in erlaubt:
        fehler.append(f"{o.id}: Organ außerhalb des Skripts braucht region {' oder '.join(f'„{r}“' for r in erlaubt)}")
    if o.ebene not in ("", "nerven"):
        fehler.append(f"{o.id}: unbekannte ebene „{o.ebene}“")
    if o.ebene == "nerven" and o.teil not in ("ZNS", "PNS"):
        fehler.append(f"{o.id}: Nervenebene braucht teil „ZNS“ oder „PNS“")
    if o.ebene != "nerven" and (o.teil or o.bau):
        fehler.append(f"{o.id}: teil und bau gibt es nur in der Nervenebene")
    if not o.latein or not o.deutsch:
        fehler.append(f"{o.id}: lateinischer und deutscher Name stehen in der Quelle und müssen da sein")
    if not o.zanatomy and not o.bau:
        fehler.append(f"{o.id}: Organ außerhalb des Skripts ohne Z-Anatomy-Objekt")
    if not o.karte:
        fehler.append(f"{o.id}: Karte ist leer")
    for zeile in [*o.karte, *o.mehr]:
        if not {"titel", "text"} <= set(zeile) or set(zeile) - {"titel", "text", "zf"} or not zeile["text"].strip():
            fehler.append(f"{o.id}: Kartenzeile braucht titel und text (und höchstens zf)")
        elif zeile.get("zf") == "ja" and zf is not None and not zf.enthaelt(zeile["text"]):
            fehler.append(f"{o.id}: Karte – Text steht nicht wörtlich in der Zusammenfassung: {zeile['text']}")
    return fehler


def pruefe_organe(organe: list[Organ], zf: Zusammenfassung, quellen: dict[str, dict[str, str]] | None = None) -> list[str]:
    """Jede Angabe, die nicht zur Zusammenfassung passt (bei Organen mit `quelle`: nicht zur Quelle). Leer heißt: in Ordnung."""
    quellen = quellen or {}
    fehler: list[str] = []
    gesehen: set[str] = set()
    for o in organe:
        if o.zwilling_von:
            continue
        if o.id in gesehen:
            fehler.append(f"{o.id}: ID doppelt")
            continue
        gesehen.add(o.id)
        if o.verschiebung_mm:
            if len(o.verschiebung_mm) != 3 or not all(isinstance(v, (int, float)) and abs(v) <= 50 for v in o.verschiebung_mm):
                fehler.append(f"{o.id}: verschiebung_mm braucht drei Zahlen (x, y, z) bis 50 mm")
            if not o.zanatomy or not o.hinweis:
                fehler.append(f"{o.id}: verschiebung_mm braucht ein Z-Anatomy-Objekt und einen Hinweis auf der Karte")
        if o.auch_region and (o.quelle or o.auch_region not in REGIONEN_KOPF_HALS):
            fehler.append(f"{o.id}: auch_region nur bei Rumpforganen und nur {' oder '.join(f'„{x}“' for x in REGIONEN_KOPF_HALS)}")
        if o.quelle:  # außerhalb des Skripts: Namen und Karte stehen in der Quelle, nicht in der Zusammenfassung
            if not _ID.match(o.id):
                fehler.append(f"{o.id}: ID muss klein geschrieben sein (Buchstaben, Ziffern, Bindestriche)")
            elif o.paarig != o.id.endswith("-r") or o.id.endswith("-l"):
                fehler.append(f"{o.id}: paarig-Feld und ID (-r) passen nicht zusammen")
            erlaubt = SYSTEME_NERVEN if o.ebene == "nerven" else SYSTEME_KOPF_HALS
            if o.system not in erlaubt:
                fehler.append(f"{o.id}: unbekanntes System „{o.system}“ (erlaubt: {', '.join(erlaubt)})")
            fehler += _pruefe_ausserhalb(o, quellen, zf)
            continue
        if o.region:
            fehler.append(f"{o.id}: region nur zusammen mit quelle (Organ außerhalb des Skripts)")
        if not _ID.match(o.id):
            fehler.append(f"{o.id}: ID muss klein geschrieben sein (Buchstaben, Ziffern, Bindestriche)")
        elif o.paarig != o.id.endswith("-r") or o.id.endswith("-l"):
            fehler.append(f"{o.id}: ID eines paarigen Organs endet auf „-r“, die eines unpaarigen auf keine Seite "
                          "(paarig-Feld und ID passen nicht zusammen)")
        for name in ("latein", "system"):
            if not getattr(o, name):
                fehler.append(f"{o.id}: Pflichtfeld „{name}“ fehlt")
        if o.system and o.system not in SYSTEME_RUMPF:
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
        if not (o.zanatomy or o.bau or NICHT_ENTHALTEN in o.hinweis):
            continue
        karte = [_zeile(z) for z in o.karte]
        aus_zf = any(z.get("zf") == "ja" for z in [*o.karte, *o.mehr])
        strukturen.append({
            "id": o.id, "typ": "organ", "ebene": o.ebene or "organe",
            **({"teil": o.teil} if o.teil else {}),
            "latein": o.latein, "deutsch": o.deutsch, "region": o.region or o.system, "system": o.system,
            **({"auch_region": o.auch_region} if o.auch_region else {}),
            **({"seite": o.seite} if o.seite else {}),
            "karte": karte, "kern": karte, "mehr": [_zeile(z) for z in o.mehr],
            "listen": [], "hinweis": o.hinweis,
            "quellen": [*(_quellen(o) or ["zusammenfassung"]), *(["zusammenfassung"] if aus_zf and o.quelle else [])],
            "suchbegriffe": list(o.suchbegriffe), "im_skript": False,
            **({"durchsichtig": True} if o.durchsichtig else {}),
        })
    return strukturen
