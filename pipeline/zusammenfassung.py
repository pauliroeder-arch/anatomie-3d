"""Liest die Zusammenfassung (Markdown-Export des Claude-Dokuments).

Alles, was die App anzeigt, wird gegen diesen Text geprüft: wörtlich nach
`normal`, oder als Zeile einer Tabelle unter einer bestimmten Überschrift.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

_LEERRAUM = re.compile(r"\s+")
_ESCAPE = re.compile(r"\\(.)")
_UEBERSCHRIFT = re.compile(r"^(#{1,6})\s+(.*?)\s*$")
_ZELLGRENZE = re.compile(r"(?<!\\)\|")


def normal(text: str) -> str:
    """Ohne `**` und Markdown-Escapes, jeder Leerraum ein einzelnes Leerzeichen."""
    text = text.replace("**", "")
    text = _ESCAPE.sub(r"\1", text)
    return _LEERRAUM.sub(" ", text).strip()


@dataclass
class Tabelle:
    kopf: list[str]
    zeilen: list[list[str]]


def _zellen(zeile: str) -> list[str]:
    inhalt = zeile.strip()
    if inhalt.startswith("|"):
        inhalt = inhalt[1:]
    if inhalt.endswith("|") and not inhalt.endswith("\\|"):
        inhalt = inhalt[:-1]
    return [normal(zelle) for zelle in _ZELLGRENZE.split(inhalt)]


def _ist_trennzeile(zeile: str) -> bool:
    rest = zeile.strip()
    return "-" in rest and not rest.strip("|:- \t")


def _tabelle(block: list[str]) -> Tabelle:
    if len(block) > 1 and _ist_trennzeile(block[1]):
        block = [block[0], *block[2:]]
    zeilen = [_zellen(z) for z in block]
    return Tabelle(kopf=zeilen[0], zeilen=zeilen[1:])


class Zusammenfassung:
    def __init__(self, pfad: str | Path):
        self.text = Path(pfad).read_text(encoding="utf-8")
        self._zeilen = self.text.split("\n")
        self._normal = normal(self.text)

    def enthaelt(self, satz: str) -> bool:
        gesucht = normal(satz)
        return bool(gesucht) and gesucht in self._normal

    def enthaelt_wort(self, satz: str) -> bool:
        """Wie `enthaelt`, aber nur an Wortgrenzen („Os metatarsi I“ zählt nicht in „Os metatarsi II“)."""
        gesucht = normal(satz)
        if not gesucht:
            return False
        return re.search(rf"(?<!\w){re.escape(gesucht)}(?!\w)", self._normal) is not None

    def fundstellen(self, satz: str) -> list[str]:
        """Die Rohzeilen, in denen der Satz (normiert) steht."""
        gesucht = normal(satz)
        return [zeile for zeile in self._zeilen if gesucht and gesucht in normal(zeile)]

    def tabellen(self, ueberschrift: str) -> list[Tabelle]:
        """Alle Tabellen unter der Überschrift, bis zur nächsten gleich hohen oder höheren."""
        tabellen: list[Tabelle] = []
        block: list[str] = []
        for zeile in [*self._abschnitt(ueberschrift), ""]:
            if zeile.lstrip().startswith("|"):
                block.append(zeile)
            elif block:
                tabellen.append(_tabelle(block))
                block = []
        return tabellen

    def tabellen_je_ueberschrift(self, ueberschrift: str) -> list[tuple[str, Tabelle]]:
        """Tabellen unter der Überschrift, jede mit der Überschrift direkt über ihr; leer, wenn es sie nicht gibt."""
        try:
            abschnitt = self._abschnitt(ueberschrift)
        except KeyError:
            return []
        tabellen: list[tuple[str, Tabelle]] = []
        aktuell, block = normal(ueberschrift), []
        for zeile in [*abschnitt, ""]:
            if zeile.lstrip().startswith("|"):
                block.append(zeile)
                continue
            if block:
                tabellen.append((aktuell, _tabelle(block)))
                block = []
            if treffer := _UEBERSCHRIFT.match(zeile):
                aktuell = normal(treffer.group(2))
        return tabellen

    def _abschnitt(self, ueberschrift: str) -> list[str]:
        ziel = normal(ueberschrift)
        ebene: int | None = None
        zeilen: list[str] = []
        for zeile in self._zeilen:
            treffer = _UEBERSCHRIFT.match(zeile)
            if ebene is None:
                if treffer and normal(treffer.group(2)) == ziel:
                    ebene = len(treffer.group(1))
                continue
            if treffer and len(treffer.group(1)) <= ebene:
                break
            zeilen.append(zeile)
        if ebene is None:
            raise KeyError(f"Überschrift fehlt in der Zusammenfassung: {ueberschrift}")
        return zeilen
