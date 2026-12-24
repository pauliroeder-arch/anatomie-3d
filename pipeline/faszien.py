"""Faszien und Septen: Zuordnung aus content/faszien.toml, Kartentexte aus Abschnitt 10 der Zusammenfassung.

Wie bei den Gefäßen: Die TOML-Datei nennt nur Namen, Nachbarn und das Netz in Z-Anatomy. Ohne Zeile oder ohne Quelle in
Abschnitt 10 bricht der Bau ab. So kann keine Karte etwas sagen, das die Zusammenfassung nicht belegt.
"""

from __future__ import annotations

import re
import tomllib
from dataclasses import dataclass, field, fields, replace
from pathlib import Path
from typing import Any

from pipeline.gefaesse import KERN_MAX, LINKS, RECHTS

ABSCHNITT = "## 10. Faszien und Septen"
ARTEN = ("huelle", "septum")
REGIONEN = ("Becken und Bein", "Arm", "Rumpf", "Hals")  # wie bei den Gefäßen, siehe GRUPPE in app/js/gefaesse.js
_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*-r$")


@dataclass
class Faszie:
    id: str = ""
    latein: str = ""
    art: str = ""
    region: str = ""
    zanatomy: str = ""
    weiter: list[str] = field(default_factory=list)
    septen: list[str] = field(default_factory=list)
    blaetter: list[str] = field(default_factory=list)
    stichworte: list[str] = field(default_factory=list)


def lade_faszien(pfad: str | Path) -> list[Faszie]:
    """Alle Faszien, nur die rechte Seite."""
    erlaubt = {f.name for f in fields(Faszie)}
    alle = []
    for e in tomllib.loads(Path(pfad).read_text(encoding="utf-8")).get("faszie", []):
        if fremd := set(e) - erlaubt:
            raise ValueError(f"faszien.toml, {e.get('id', '?')}: unbekanntes Feld „{sorted(fremd)[0]}“")
        alle.append(Faszie(**e))
    return alle


def pruefe_faszien(faszien: list[Faszie], texte: dict[str, dict[str, Any]]) -> list[str]:
    """Alles, was nicht stimmt. Leer heißt: in Ordnung."""
    fehler: list[str] = []
    ids = [f.id for f in faszien]
    art = {f.id: f.art for f in faszien}
    netze: dict[str, str] = {}
    for f in faszien:
        if ids.count(f.id) > 1:
            fehler.append(f"{f.id}: ID doppelt")
        if not _ID.match(f.id):
            fehler.append(f"{f.id}: ID muss klein geschrieben sein und auf „-r“ enden")
        if not f.latein:
            fehler.append(f"{f.id}: Pflichtfeld „latein“ fehlt")
        if f.art not in ARTEN:
            fehler.append(f"{f.id}: Art „{f.art}“ unbekannt")
        if f.region not in REGIONEN:
            fehler.append(f"{f.id}: Region „{f.region}“ unbekannt")
        if not f.zanatomy.endswith(".r"):
            fehler.append(f"{f.id}: „{f.zanatomy}“ ist kein rechtes Netz")
        elif f.zanatomy in netze:
            fehler.append(f"{f.id}: „{f.zanatomy}“ gehört schon zu {netze[f.zanatomy]}")
        netze[f.zanatomy] = f.id
        for name in ("weiter", "septen", "blaetter"):
            for ziel in getattr(f, name):
                if ziel not in art or ziel == f.id:
                    fehler.append(f"{f.id}: {name} „{ziel}“ gibt es nicht")
                elif name == "septen" and art[ziel] != "septum":
                    fehler.append(f"{f.id}: „{ziel}“ ist kein Septum")
        eintrag = texte.get(f.latein)
        if not eintrag or not eintrag["zeilen"]:
            fehler.append(f"{f.id}: keine Zeile „{f.latein}“ in Abschnitt 10")
        elif not eintrag["quellen"]:
            fehler.append(f"{f.id}: Zeile in Abschnitt 10 ohne Quelle")
    for name in sorted(set(texte) - {f.latein for f in faszien}):
        fehler.append(f"Abschnitt 10: „{name}“ hat keinen Eintrag in faszien.toml")
    return fehler


def _listen(f: Faszie, faszien: list[Faszie]) -> list[dict[str, Any]]:
    """Verweise der Karte; jede Beziehung steht einmal in der TOML-Datei und auf beiden Karten."""
    verbund = next(([g.id, *g.blaetter] for g in faszien if g.blaetter and f.id in (g.id, *g.blaetter)), [])
    reihe = [
        ("Fortsetzung von", [g.id for g in faszien if f.id in g.weiter]),
        ("Geht über in", f.weiter),
        ("Septen", f.septen),
        ("Gehört zu", [g.id for g in faszien if f.id in g.septen]),
        ("Weitere Blätter" if len(verbund) > 2 else "Weiteres Blatt", [i for i in verbund if i != f.id]),
    ]
    return [{"titel": titel, "ids": ids, "offen": True} for titel, ids in reihe if ids]


def _links(f: Faszie) -> Faszie:
    seite = lambda ids: [i[:-2] + "-l" for i in ids]  # noqa: E731
    return replace(f, id=f.id[:-2] + "-l", weiter=seite(f.weiter), septen=seite(f.septen), blaetter=seite(f.blaetter))


def faszien_strukturen(faszien: list[Faszie], texte: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    """Einträge für app/data/faszien.json, rechts und links. Eigene Datei: Quiz und Statistik lesen strukturen.json und
    kennen die Faszien deshalb nicht."""
    links = [_links(f) for f in faszien]
    aus = []
    for paar in zip(faszien, links):
        for f, seite, alle in zip(paar, (RECHTS, LINKS), (faszien, links)):
            t = texte[f.latein]
            aus.append({
                "id": f.id, "typ": "faszie", "ebene": "faszien", "art": f.art, "latein": f.latein, "deutsch": t["deutsch"],
                "region": f.region, "seite": seite, "kern": t["zeilen"][:KERN_MAX], "mehr": t["zeilen"][KERN_MAX:],
                "listen": _listen(f, alle), "quellen": t["quellen"], "stichworte": f.stichworte, "abfragbar": False,
            })
    return aus
