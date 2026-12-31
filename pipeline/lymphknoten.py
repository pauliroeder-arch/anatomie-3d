"""Lymphknotengruppen: Zuordnung aus content/lymphknoten.toml, Kartentexte aus Abschnitt 12 der Zusammenfassung.

Wie bei Gefäßen und Faszien: Die TOML-Datei nennt nur Namen, Netze und wohin die Lymphe weiterfließt. Ohne Zeile oder ohne
Quelle in Abschnitt 12 bricht der Bau ab. So kann keine Karte etwas sagen, das die Zusammenfassung nicht belegt.
"""

from __future__ import annotations

import re
import tomllib
from dataclasses import dataclass, field, fields, replace
from pathlib import Path
from typing import Any

from pipeline.gefaesse import KERN_MAX, LINKS, RECHTS

ABSCHNITT = "## 12. Lymphknoten"
REGIONEN = ("Becken und Bein", "Arm", "Rumpf", "Hals")  # wie bei den Gefäßen, siehe GRUPPE in app/js/gefaesse.js
_ID = re.compile(r"^nodi-[a-z]+(?:-[a-z]+)*$")


@dataclass
class Gruppe:
    id: str = ""
    latein: str = ""
    region: str = ""
    zanatomy: list[str] = field(default_factory=list)
    weiter: list[str] = field(default_factory=list)
    stichworte: list[str] = field(default_factory=list)

    @property
    def paarig(self) -> bool:
        return self.id.endswith("-r")


def lade_gruppen(pfad: str | Path) -> list[Gruppe]:
    """Alle Gruppen; von paarigen nur die rechte Seite."""
    erlaubt = {f.name for f in fields(Gruppe)}
    alle = []
    for e in tomllib.loads(Path(pfad).read_text(encoding="utf-8")).get("gruppe", []):
        if fremd := set(e) - erlaubt:
            raise ValueError(f"lymphknoten.toml, {e.get('id', '?')}: unbekanntes Feld „{sorted(fremd)[0]}“")
        alle.append(Gruppe(**e))
    return alle


def pruefe_gruppen(gruppen: list[Gruppe], texte: dict[str, dict[str, Any]]) -> list[str]:
    """Alles, was nicht stimmt. Leer heißt: in Ordnung."""
    fehler: list[str] = []
    ids = [g.id for g in gruppen]
    netze: dict[str, str] = {}
    for g in gruppen:
        if ids.count(g.id) > 1:
            fehler.append(f"{g.id}: ID doppelt")
        if not _ID.match(g.id) or g.id.endswith("-l"):
            fehler.append(f"{g.id}: ID muss mit „nodi-“ beginnen und darf nicht links sein")
        if not g.latein:
            fehler.append(f"{g.id}: Pflichtfeld „latein“ fehlt")
        if g.region not in REGIONEN:
            fehler.append(f"{g.id}: Region „{g.region}“ unbekannt")
        if not g.zanatomy:
            fehler.append(f"{g.id}: kein Netz")
        for name in g.zanatomy:
            if name.endswith(".r") != g.paarig:
                fehler.append(f"{g.id}: „{name}“ passt nicht zur Seite der ID")
            if name in netze:
                fehler.append(f"{g.id}: „{name}“ gehört schon zu {netze[name]}")
            netze[name] = g.id
        for ziel in g.weiter:
            if ziel not in ids or ziel == g.id:
                fehler.append(f"{g.id}: weiter „{ziel}“ gibt es nicht")
            elif ziel.endswith("-r") and not g.paarig:
                fehler.append(f"{g.id}: weiter „{ziel}“ gilt nur für eine Seite")
        eintrag = texte.get(g.latein)
        if not eintrag or not eintrag["zeilen"]:
            fehler.append(f"{g.id}: keine Zeile „{g.latein}“ in Abschnitt 12")
        elif not eintrag["quellen"]:
            fehler.append(f"{g.id}: Zeile in Abschnitt 12 ohne Quelle")
    for name in sorted(set(texte) - {g.latein for g in gruppen}):
        fehler.append(f"Abschnitt 12: „{name}“ hat keinen Eintrag in lymphknoten.toml")
    return fehler


def _links(name: str) -> str:
    return name[:-2] + "-l" if name.endswith("-r") else name


def lymphknoten_strukturen(gruppen: list[Gruppe], texte: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    """Einträge für app/data/lymphknoten.json, bei paarigen Gruppen rechts und links. Eigene Datei: Quiz und Statistik lesen
    strukturen.json und kennen die Lymphknoten deshalb nicht."""
    alle: list[tuple[Gruppe, str]] = []
    for g in gruppen:
        alle.append((g, RECHTS if g.paarig else ""))
        if g.paarig:
            alle.append((replace(g, id=_links(g.id), weiter=[_links(z) for z in g.weiter]), LINKS))
    aus = []
    for g, seite in alle:
        t = texte[g.latein]
        reihe = [("Fließt weiter zu", g.weiter), ("Bekommt Lymphe aus", [k.id for k, _ in alle if g.id in k.weiter])]
        aus.append({
            "id": g.id, "typ": "lymphknoten", "ebene": "lymphknoten", "latein": g.latein, "deutsch": t["deutsch"],
            "region": g.region, "seite": seite, "kern": t["zeilen"][:KERN_MAX], "mehr": t["zeilen"][KERN_MAX:],
            "listen": [{"titel": titel, "ids": ids, "offen": True} for titel, ids in reihe if ids],
            "quellen": t["quellen"], "stichworte": g.stichworte, "abfragbar": False,
        })
    return aus
