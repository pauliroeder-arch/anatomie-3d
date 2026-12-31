"""Gebräuchliche Bezeichnungen: content/suchbegriffe.toml → app/data/strukturen.json.

Je Eintrag Begriffe und die Strukturen, die sie meinen. Sie stehen im Feld `stichworte`: Die Suche findet damit, und wer beim
Üben „großer Gesäßmuskel“ antwortet, hat recht, solange der Begriff nur diese eine Struktur meint (`baueNamen` in
app/js/pruefen.js). Mit `nur_suche = true` („Kaumuskel“ für den M. masseter) kommen sie ins Feld `sucheauch`, das nur die Suche liest. Mit `jede = true` („Innenband“ am Knie und am Sprunggelenk) kommen sie ins Feld `jede`:
Der Begriff ist für jede der Strukturen ein voller Name. Der linke Zwilling (-r → -l, Punkte:
Endung -l) bekommt die Begriffe mit. Mit `kein_name = true` („Tennisarm“) kommen sie ins Feld `alltag`: Der Begriff führt zur
Struktur, ist aber nicht ihr Name, und die Vorschlagsliste schreibt ihn deshalb dazu. Mit `teil = true` („Epiglottis“ beim Larynx,
„Lig. conoideum“ beim Lig. coracoclaviculare) kommen sie ins Feld `teilnamen`: Die Suche zeigt sie ebenso, auf „Was ist das?“ sind sie
nicht genau genug, und wer Bänder eines Gelenks aufzählt, darf sie nennen.
"""

from __future__ import annotations

import tomllib
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class Begriff:
    ids: list[str] = field(default_factory=list)
    texte: list[str] = field(default_factory=list)
    quelle: str = ""
    kein_name: bool = False
    nur_suche: bool = False
    teil: bool = False
    jede: bool = False


FELDER = ("stichworte", "jede", "sucheauch", "alltag", "teilnamen")
_TYPEN = {"ids": list, "texte": list, "quelle": str, "kein_name": bool, "nur_suche": bool, "teil": bool, "jede": bool}


def lade_suchbegriffe(pfad: str | Path) -> list[Begriff]:
    roh = tomllib.loads(Path(pfad).read_text(encoding="utf-8"))
    if unbekannt := set(roh) - {"begriff"}:
        raise ValueError(f"suchbegriffe.toml: unbekannter Abschnitt „{sorted(unbekannt)[0]}“")
    begriffe = []
    for eintrag in roh.get("begriff", []):
        name = eintrag.get("texte") or eintrag.get("ids") or "?"
        for feld, wert in eintrag.items():
            if feld not in _TYPEN:
                raise ValueError(f"suchbegriffe.toml, {name}: unbekanntes Feld „{feld}“")
            if not isinstance(wert, _TYPEN[feld]):
                raise ValueError(f"suchbegriffe.toml, {name}: „{feld}“ hat den falschen Typ")
        for feld in ("ids", "texte", "quelle"):
            if not eintrag.get(feld):
                raise ValueError(f"suchbegriffe.toml, {name}: „{feld}“ fehlt")
        begriffe.append(Begriff(**eintrag))
    return begriffe


def _mit_zwilling(kennung: str) -> tuple[str, str]:
    return kennung, f"{kennung.removesuffix('-r')}-l"


def ergaenze_suchbegriffe(strukturen: list[dict[str, Any]], begriffe: list[Begriff], ohne_anker: set[str] = frozenset()) -> list[str]:
    """Hängt die Begriffe an; Rückgabe: Verstöße (unbekannte IDs, Begriff steht schon da). Dann ist nichts brauchbar.
    `ohne_anker`: bekannte Knochenpunkte und Teile; fehlen sie in `strukturen`, weil Anker oder Prüfung fehlen, ist das kein Verstoß."""
    nach_id = {s["id"]: s for s in strukturen}
    fehler = []
    for b in begriffe:
        for kennung in b.ids:
            if kennung not in nach_id and kennung in ohne_anker:
                continue
            if kennung not in nach_id:
                fehler.append(f"Suchbegriff „{b.texte[0]}“: Struktur „{kennung}“ gibt es nicht")
                continue
            for ziel in _mit_zwilling(kennung):
                if ziel not in nach_id:
                    continue  # unpaarig
                struktur = nach_id[ziel]
                for text in b.texte:
                    vorhanden = [struktur["latein"], struktur.get("deutsch", ""), *struktur["suchbegriffe"], *(t for f in FELDER for t in struktur.get(f, []))]
                    if text in vorhanden:
                        fehler.append(f"Suchbegriff „{text}“ steht bei „{ziel}“ schon")
                    else:
                        struktur.setdefault("teilnamen" if b.teil else "alltag" if b.kein_name else "sucheauch" if b.nur_suche else "jede" if b.jede else "stichworte", []).append(text)
    return fehler
