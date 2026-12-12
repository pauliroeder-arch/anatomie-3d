"""Quiz: welche Muskeln an einem Knochenpunkt entspringen (U) oder ansetzen (A), als Muskel-IDs.

Dieselbe Quelle wie die Kartenzeile des Punkts (`muskelbezuege`), damit die App die Antwort gegen genau die Muskeln
prüft, die die Karte nennt. Punkte mit `femur_tabelle` zeigen die Femur-Tabelle wörtlich; für sie gibt es keine
Liste, dort bewertet die Person selbst.
"""

from __future__ import annotations

from pipeline.inhalte import Punkt, muskelbezuege, normal
from pipeline.muskeln import Muskel
from pipeline.zusammenfassung import Zusammenfassung


def punkt_abfrage(punkte: list[Punkt], muskeln: list[Muskel], zf: Zusammenfassung) -> dict[str, dict[str, list[str]]]:
    """Punkt-ID → {"U": [Muskel-ID, …], "A": […]} in der Reihenfolge der Kartenzeile; nur Arten mit Muskeln.

    Die IDs gehören zur Seite des Punkts (ohne Seite: rechts). Ein Bezug ohne passenden Muskel ist ein Fehler.
    """
    nach_zeile = {(normal(m.zeile), m.seite): m.id for m in muskeln if m.zeile}
    ergebnis: dict[str, dict[str, list[str]]] = {}
    for p in punkte:
        if p.femur_tabelle:
            continue
        seite = p.seite or "rechts"
        arten: dict[str, list[str]] = {}
        for b in muskelbezuege(p, zf):
            kennung = nach_zeile.get((normal(b.muskel), seite))
            if kennung is None:
                raise ValueError(f"{p.id}: kein Muskel ({seite}) zur Tabellenzeile „{b.muskel}“")
            arten.setdefault(b.art, []).append(kennung)
        if arten:
            ergebnis[p.id] = {art: arten[art] for art in ("U", "A") if art in arten}
    return ergebnis
