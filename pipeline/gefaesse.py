"""Gefäßebene (Prototyp): Inhalte aus content/gefaesse.toml, Kartentexte aus Abschnitt 9 der Zusammenfassung.

Die TOML-Datei nennt nur Namen, Lage im Baum und die Z-Anatomy-Kurven. Was auf der Karte steht, wird aus der Zeile
`- **<Name>** (Deutsch): **Titel:** Text … [Quelle](Adresse)` in Abschnitt 9 gelesen; ohne Zeile oder ohne Quelle bricht der Bau
ab. So kann keine Karte etwas sagen, das die Zusammenfassung nicht belegt.
"""

from __future__ import annotations

import re
import tomllib
from dataclasses import dataclass, field, fields, replace
from pathlib import Path
from typing import Any

ABSCHNITT = "## 9. Gefäße"
ARTEN = ("arterie", "vene")
UEBERGAENGE = ("", "fortsetzung", "teilung")
RECHTS, LINKS = "rechts", "links"
KERN_MAX = 3  # wie in app/js/karte.js: mehr Zeilen stehen hinter „mehr“
_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
_ZEILE = re.compile(r"^- \*\*(?P<name>[^*]+)\*\*(?: \((?P<deutsch>[^)]+)\))?: (?P<rest>.+)$")
_QUELLE = re.compile(r"\[(?P<titel>[^\]]+)\]\((?P<url>https://[^\s]+)\)(?=[,.\s]|$)")
_TITEL = re.compile(r"\*\*([^*]+):\*\* ")


@dataclass
class Gefaess:
    id: str = ""
    latein: str = ""
    art: str = ""
    region: str = ""
    eltern: str = ""  # Arterie: woraus sie entspringt; Vene: wohin sie mündet
    eltern_links: str = ""  # nur, wenn links ein anderes Gefäß das Elterngefäß ist (Aortenbogen)
    zanatomy: list[str] = field(default_factory=list)
    zanatomy_links: list[str] = field(default_factory=list)  # nur, wenn links anders heißt als `.r` → `.l`
    uebergang: str = ""  # „fortsetzung“ oder „teilung“ (Endast); leer: Seitenast oder Zufluss
    verbindung: list[str] = field(default_factory=list)  # hängt außerdem mit diesen Gefäßen zusammen
    ohne_teile: list[int] = field(default_factory=list)  # Kurventeile, die nicht zu diesem Gefäß gehören
    durch_knochen: bool = False  # zieht wirklich durch Löcher im Knochen: Verlauf aus der Quelle nicht anfassen
    auf_schaedel: bool = False  # liegt außen auf dem Schädel: aus dem Knochen nur nach außen schieben
    zeile: str = ""  # Name in Abschnitt 9, wenn er vom lateinischen Namen abweicht
    seite: str = ""  # erzeugt


def _links(name: str) -> str:
    if name.endswith(".r"):
        return name[:-2] + ".l"
    if name.startswith("Right "):
        return "Left " + name[6:]
    raise ValueError(f"gefaesse.toml: „{name}“ hat kein linkes Gegenstück, bitte zanatomy_links angeben")


def _id_links(kennung: str) -> str:
    return kennung[:-2] + "-l" if kennung.endswith("-r") else kennung


def lade_gefaesse(pfad: str | Path) -> list[Gefaess]:
    """Alle Gefäße; endet die ID auf „-r“, folgt direkt danach der linke Zwilling."""
    with open(pfad, "rb") as datei:
        roh = tomllib.load(datei)
    erlaubt = {f.name for f in fields(Gefaess)} - {"seite"}
    alle: list[Gefaess] = []
    for e in roh.get("gefaess", []):
        if fremd := set(e) - erlaubt:
            raise ValueError(f"gefaesse.toml, {e.get('id', '?')}: unbekanntes Feld „{sorted(fremd)[0]}“")
        g = Gefaess(**e)
        if not g.id.endswith("-r"):
            alle.append(g)
            continue
        alle.append(replace(g, seite=RECHTS, eltern_links="", zanatomy_links=[]))
        alle.append(replace(
            g, id=g.id[:-2] + "-l", seite=LINKS, zanatomy_links=[], eltern_links="",
            eltern=g.eltern_links or _id_links(g.eltern), verbindung=[_id_links(v) for v in g.verbindung],
            uebergang="" if g.eltern_links else g.uebergang,  # links sind es Seitenäste des Aortenbogens
            zanatomy=g.zanatomy_links or [_links(n) for n in g.zanatomy],
        ))
    return alle


def lies_abschnitt(text: str, abschnitt: str = ABSCHNITT) -> dict[str, dict[str, Any]]:
    """Name → {"deutsch", "zeilen": [„**Titel:** Text“], "quellen": [{titel, url}]} aus einem Abschnitt (Vorgabe: 9)."""
    if abschnitt not in text:
        raise ValueError(f"Zusammenfassung: Abschnitt „{abschnitt}“ fehlt")
    nummer = abschnitt.removeprefix("## ").split(".")[0]
    block = re.split(r"\n## ", text.split(abschnitt, 1)[1], maxsplit=1)[0]
    eintraege: dict[str, dict[str, Any]] = {}
    for zeile in block.splitlines():
        if not (treffer := _ZEILE.match(zeile.strip())):
            continue
        rest = treffer["rest"]
        quellen = [{"titel": q["titel"], "url": q["url"]} for q in _QUELLE.finditer(rest)]
        rest = re.sub(r"[\s,]+$", "", _QUELLE.sub("", rest))
        teile = _TITEL.split(rest)  # ["", Titel, Text, Titel, Text, …]
        if treffer["name"] in eintraege:
            raise ValueError(f"Abschnitt {nummer}: „{treffer['name']}“ steht doppelt")
        if teile[0].strip():
            raise ValueError(f"Abschnitt {nummer}, {treffer['name']}: Text ohne Titel: {teile[0]}")
        eintraege[treffer["name"]] = {
            "deutsch": treffer["deutsch"] or "", "quellen": quellen,
            "zeilen": [f"**{t}:** {x.strip()}" for t, x in zip(teile[1::2], teile[2::2])],
        }
    return eintraege


def pruefe_gefaesse(gefaesse: list[Gefaess], texte: dict[str, dict[str, Any]]) -> list[str]:
    """Alles, was nicht stimmt. Leer heißt: in Ordnung."""
    fehler: list[str] = []
    ids = [g.id for g in gefaesse]
    benutzt: dict[str, str] = {}
    art = {g.id: g.art for g in gefaesse}
    for g in gefaesse:
        if ids.count(g.id) > 1:
            fehler.append(f"{g.id}: ID doppelt")
        if not _ID.match(g.id):
            fehler.append(f"{g.id}: ID muss klein geschrieben sein")
        for name in ("latein", "region", "zanatomy"):
            if not getattr(g, name):
                fehler.append(f"{g.id}: Pflichtfeld „{name}“ fehlt")
        if g.art not in ARTEN:
            fehler.append(f"{g.id}: Art „{g.art}“ unbekannt")
        if g.eltern and g.eltern not in art:
            fehler.append(f"{g.id}: Elterngefäß „{g.eltern}“ gibt es nicht")
        elif g.eltern and art[g.eltern] != g.art:
            fehler.append(f"{g.id}: Elterngefäß „{g.eltern}“ hat eine andere Art")
        if g.uebergang not in UEBERGAENGE:
            fehler.append(f"{g.id}: Übergang „{g.uebergang}“ unbekannt")
        for v in g.verbindung:
            if art.get(v) != g.art:
                fehler.append(f"{g.id}: Verbindung „{v}“ gibt es nicht oder sie hat eine andere Art")
        for name in g.zanatomy:
            if name in benutzt:
                fehler.append(f"{g.id}: „{name}“ gehört schon zu {benutzt[name]}")
            benutzt[name] = g.id
        eintrag = texte.get(g.zeile or g.latein)
        if not eintrag or not eintrag["zeilen"]:
            fehler.append(f"{g.id}: keine Zeile „{g.zeile or g.latein}“ in Abschnitt 9")
        elif not eintrag["quellen"]:
            fehler.append(f"{g.id}: Zeile in Abschnitt 9 ohne Quelle")
    return fehler


def _listen(g: Gefaess, gefaesse: list[Gefaess]) -> list[dict[str, Any]]:
    """Verweise der Karte. Eine Arterie, die nur den Namen wechselt oder sich in ihre Endäste teilt, „gibt“ nichts „ab“."""
    kinder = [k for k in gefaesse if k.eltern == g.id and g.id not in k.verbindung]
    verbunden = [k.id for k in gefaesse if k.id in g.verbindung or g.id in k.verbindung]
    eltern = [g.eltern] if g.eltern and g.eltern not in g.verbindung else []
    if g.art == "arterie":
        reihe = [("Kommt aus", eltern)]
        reihe += [(titel, [k.id for k in kinder if k.uebergang == u])
                  for titel, u in (("Gibt ab", ""), ("Geht über in", "fortsetzung"), ("Teilt sich in", "teilung"))]
    else:
        reihe = [("Geht über in" if g.uebergang == "fortsetzung" else "Mündet in", eltern), ("Nimmt auf", [k.id for k in kinder])]
    return [{"titel": titel, "ids": ids, "offen": True} for titel, ids in [*reihe, ("Verbindung mit", verbunden)] if ids]


def gefaess_strukturen(gefaesse: list[Gefaess], texte: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    """Einträge für app/data/gefaesse.json, im Format der übrigen Strukturen. Eigene Datei: Quiz, Suche und
    Statistik lesen strukturen.json und kennen die Gefäße deshalb nicht."""
    aus = []
    for g in gefaesse:
        t = texte[g.zeile or g.latein]
        aus.append({
            "id": g.id, "typ": g.art, "ebene": "gefaesse", "art": g.art, "latein": g.latein, "deutsch": t["deutsch"],
            "region": g.region, "seite": g.seite, "kern": t["zeilen"][:KERN_MAX], "mehr": t["zeilen"][KERN_MAX:],
            "listen": _listen(g, gefaesse), "quellen": t["quellen"], "abfragbar": False,
        })
    return aus
