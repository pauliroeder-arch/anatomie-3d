"""Linke Zwillinge: aus jedem rechten Eintrag von `content/knochen.toml` entsteht ein linker.

Das Modell ist an der Ebene x = 0 exakt spiegelgleich (Spec 2026-12-08-linkes-bein-design.md). Die Inhalte
stehen deshalb nur einmal in der Datei, die linke Seite entsteht hier. Teile und Punkte des Zwillings bekommen
Spiegel-Anker: `build_knochen.py` spiegelt dafür die Anker des rechten Originals. Ihr Status ist der
`status_links` des Originals, denn links wird eigens geprüft.
"""

from __future__ import annotations

from dataclasses import replace

from pipeline.inhalte import Gelenk, Inhalte, Knochen, Punkt, Teil

RECHTS, LINKS = "rechts", "links"


def links_id(kennung: str) -> str:
    """„femur-r“ → „femur-l“. IDs ohne Endung „-r“ (Wirbel, Kreuzbein) bleiben."""
    return kennung[:-2] + "-l" if kennung.endswith("-r") else kennung


def _knochen(k: Knochen) -> list[Knochen]:
    if not k.id.endswith("-r"):
        return [k]
    if not k.zanatomy.endswith(".r"):
        raise ValueError(f"{k.id}: Z-Anatomy-Name „{k.zanatomy}“ endet nicht auf „.r“, der linke Zwilling fehlt")
    links = replace(k, id=links_id(k.id), zanatomy=k.zanatomy[:-2] + ".l", teile=[t + "-l" for t in k.teile],
                    seite=LINKS, zwilling_von=k.id)
    return [replace(k, seite=RECHTS), links]


def _teil(t: Teil) -> list[Teil]:
    links = replace(t, id=t.id + "-l", knochen=links_id(t.knochen), anker=[{"spiegel": t.id} for _ in t.anker],
                    status=t.status_links, status_links="", seite=LINKS, zwilling_von=t.id)
    return [replace(t, seite=RECHTS), links]


def _punkt(p: Punkt) -> list[Punkt]:
    if p.mittig:
        return [p]
    links = replace(p, id=p.id + "-l", knochen=[links_id(k) for k in p.knochen],
                    teil=p.teil + "-l" if p.teil else "", anker=[{"spiegel": p.id} for _ in p.anker],
                    status=p.status_links, status_links="", seite=LINKS, zwilling_von=p.id)
    return [replace(p, seite=RECHTS), links]


def _gelenk(g: Gelenk) -> list[Gelenk]:
    """Nur Gelenke der rechten Seite. ISG und Symphyse nennen schon beide Seiten und bleiben einfach."""
    ids = [k for seite in g.seiten for k in seite]
    if not any(k.endswith("-r") for k in ids) or any(k.endswith("-l") for k in ids):
        return [g]
    return [g, replace(g, id=g.id + "-l", seiten=[[links_id(k) for k in s] for s in g.seiten], zwilling_von=g.id)]


def mit_zwillingen(inhalte: Inhalte) -> Inhalte:
    """Neue Listen, jeder Zwilling direkt hinter seinem Original. `inhalte` bleibt unverändert."""
    return replace(
        inhalte,
        knochen=[z for k in inhalte.knochen for z in _knochen(k)],
        teile=[z for t in inhalte.teile for z in _teil(t)],
        punkte=[z for p in inhalte.punkte for z in _punkt(p)],
        gelenke=[z for g in inhalte.gelenke for z in _gelenk(g)],
    )
