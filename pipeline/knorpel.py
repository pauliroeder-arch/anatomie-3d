"""Inhalte des hyalinen Gelenkknorpels: Paare aus den Gelenken bilden, prüfen, Karten bauen.

Z-Anatomy hat keinen Gelenkknorpel; die Form entsteht in `pipeline/knorpelform.py` aus dem Gelenkspalt.
Hier entsteht je Gelenkflächenpaar (zwei Knochen, die sich in einem Gelenk berühren) ein Eintrag: Ein Paar
kann zu mehreren Gelenken gehören (Talus – Calcaneus: USG hinten und vorne), ein 3D-Netz hat aber nur eine ID.
`content/knorpel.toml` ändert die Vorgaben einzelner Paare (Fangweite, Bewegung, freie Stellen, Kartenzeilen).
"""

from __future__ import annotations

import fnmatch
import tomllib
from dataclasses import dataclass, field, fields, replace
from pathlib import Path
from typing import Any

from pipeline.inhalte import Gelenk, Inhalte, latein_beleg
from pipeline.zusammenfassung import Zusammenfassung
from pipeline.zwillinge import LINKS, RECHTS, links_id

ARTEN = ("kugel", "beugen", "gleiten")
GEWEBE = "hyaliner Gelenkknorpel"  # Vorgabe; einzelne Gelenke setzen `gewebe`
_KOPF = {"latein", "quelle", "ohne", "ohne_paare", "hinweis", "vorgabe", "paar"}
_VORGABEN = ("fangweite_mm", "obergrenze_mm")
_AUS_DER_DATEI = {"knochen", "fangweite_mm", "obergrenze_mm", "bewegung", "frei", "nahe", "nachbarn", "karte", "formregel", "gewebe"}


@dataclass
class Knorpelpaar:
    id: str
    knochen: tuple[str, str]
    gelenke: list[str]
    fangweite_mm: float
    obergrenze_mm: float
    bewegung: dict[str, Any] = field(default_factory=dict)
    frei: list[str] = field(default_factory=list)  # Punkt-IDs: dort bleibt die Fläche frei (Fovea capitis)
    nahe: str = ""  # Punkt-ID: nur die Kontaktzone bei diesem Punkt (oberes Tibiofibulargelenk)
    nachbarn: list[str] = field(default_factory=list)  # Band-IDs, die im Spalt liegen (Menisken, Labrum)
    karte: list[dict[str, str]] = field(default_factory=list)
    # Fläche, die keine Bewegung erreicht (Patella-Rückfläche): auf `knochen` alle Punkte, deren Normale in
    # `richtung` zeigt, oberhalb des unteren Anteils `ueber_spitze` (Spitze ohne Knorpel)
    formregel: dict[str, Any] = field(default_factory=dict)
    gewebe: str = GEWEBE
    seite: str = ""  # erzeugt: „rechts“ oder „links“
    zwilling_von: str = ""  # erzeugt: ID des rechten Originals
    latein: str = ""  # aus dem Kopf der Datei, für alle Paare gleich
    quelle: str = ""
    hinweis: str = ""


def _ohne_r(kennung: str) -> str:
    return kennung[:-2] if kennung.endswith("-r") else kennung


def _paar_id(a: str, b: str) -> str:
    return f"knorpel-{_ohne_r(a)}-{_ohne_r(b)}-r"


def _links(p: Knorpelpaar) -> Knorpelpaar:
    bewegung = dict(p.bewegung)
    if "achse" in bewegung:
        bewegung["achse"] = [a + "-l" for a in bewegung["achse"]]
    return replace(
        p, id=links_id(p.id), knochen=(links_id(p.knochen[0]), links_id(p.knochen[1])),
        gelenke=[g + "-l" for g in p.gelenke], bewegung=bewegung, frei=[f + "-l" for f in p.frei],
        nahe=p.nahe + "-l" if p.nahe else "", nachbarn=[links_id(n) for n in p.nachbarn],
        formregel={**p.formregel, "knochen": links_id(p.formregel["knochen"])} if p.formregel else {},
        seite=LINKS, zwilling_von=p.id,
    )


def _aenderung(roh: Any) -> tuple[tuple[str, str], dict[str, Any]]:
    if not isinstance(roh, dict):
        raise ValueError("knorpel.toml: [[paar]] muss eine Tabelle sein")
    unbekannt = set(roh) - _AUS_DER_DATEI
    if unbekannt:
        raise ValueError(f"knorpel.toml, {roh.get('knochen', '?')}: unbekanntes Feld „{sorted(unbekannt)[0]}“")
    knochen = roh.get("knochen")
    if not (isinstance(knochen, list) and len(knochen) == 2 and all(isinstance(k, str) for k in knochen)):
        raise ValueError(f"knorpel.toml: [[paar]] braucht „knochen“ mit genau zwei IDs, nicht {knochen!r}")
    return (knochen[0], knochen[1]), {k: v for k, v in roh.items() if k != "knochen"}


def lade_knorpel(pfad: str | Path, gelenke: list[Gelenk]) -> list[Knorpelpaar]:
    """Alle Paare der rechten Seite in der Reihenfolge der Gelenke, jeder linke Zwilling direkt dahinter."""
    with open(pfad, "rb") as datei:
        roh = tomllib.load(datei)
    unbekannt = set(roh) - _KOPF
    if unbekannt:
        raise ValueError(f"knorpel.toml: unbekannter Eintrag „{sorted(unbekannt)[0]}“")
    vorgabe = roh.get("vorgabe", {})
    if set(vorgabe) != set(_VORGABEN):
        raise ValueError(f"knorpel.toml: [vorgabe] braucht genau {', '.join(_VORGABEN)}")
    ohne = roh.get("ohne", [])
    # Knochenpaare eines Gelenks, die sich anatomisch nicht berühren (z. B. Os triquetrum – Os trapezium)
    ohne_paare = {tuple(p) for p in roh.get("ohne_paare", [])}

    paare: dict[tuple[str, str], Knorpelpaar] = {}
    for g in gelenke:
        if g.zwilling_von or any(fnmatch.fnmatchcase(g.id, muster) for muster in ohne):
            continue
        if len(g.seiten) != 2:
            raise ValueError(f"knorpel.toml: Gelenk {g.id} hat nicht genau zwei Seiten")
        for a in g.seiten[0]:
            for b in g.seiten[1]:
                if (a, b) in ohne_paare:
                    continue
                if (a, b) in paare:
                    paare[(a, b)].gelenke.append(g.id)
                    continue
                paare[(a, b)] = Knorpelpaar(
                    id=_paar_id(a, b), knochen=(a, b), gelenke=[g.id], **{k: float(vorgabe[k]) for k in _VORGABEN},
                    seite=RECHTS, latein=roh.get("latein", ""), quelle=roh.get("quelle", ""),
                    hinweis=roh.get("hinweis", ""),
                )

    for eintrag in roh.get("paar", []):
        knochen, werte = _aenderung(eintrag)
        if knochen not in paare:
            raise ValueError(f"knorpel.toml: kein Gelenk verbindet {knochen[0]} und {knochen[1]} "
                             "(oder das Gelenk steht unter „ohne“)")
        for k in _VORGABEN:
            if k in werte:
                werte[k] = float(werte[k])
        paare[knochen] = replace(paare[knochen], **werte)

    return [z for p in paare.values() for z in (p, _links(p))]


def pruefe_knorpel(paare: list[Knorpelpaar], zf: Zusammenfassung, knochen_ids: set[str], punkt_ids: set[str],
                   band_ids: set[str]) -> list[str]:
    """Jede Angabe, die nicht zur Zusammenfassung oder zu den übrigen Inhalten passt. Leer heißt: in Ordnung."""
    fehler: list[str] = []
    for p in paare:
        melde = fehler.append
        if not p.latein or not latein_beleg(p, zf):
            melde(f"{p.id}: lateinischer Name „{p.latein}“ steht weder in der Zusammenfassung noch in der Namenstabelle")
        if not zf.enthaelt(p.gewebe):
            melde(f"{p.id}: „{p.gewebe}“ steht nicht in der Zusammenfassung")
        for zeile in p.karte:
            if set(zeile) != {"titel", "text"} or not zf.enthaelt(zeile.get("text", "")):
                melde(f"{p.id}: Karte – Text steht nicht wörtlich in der Zusammenfassung: {zeile.get('text', '')}")
        for k in p.knochen:
            if k not in knochen_ids:
                melde(f"{p.id}: unbekannter Knochen „{k}“")
        punkte = [*p.frei, *([p.nahe] if p.nahe else []), *p.bewegung.get("achse", [])]
        for punkt in punkte:
            if punkt not in punkt_ids:
                melde(f"{p.id}: unbekannter Knochenpunkt „{punkt}“")
        for band in p.nachbarn:
            if band not in band_ids:
                melde(f"{p.id}: unbekanntes Band „{band}“")
        if p.bewegung:
            art = p.bewegung.get("art", "")
            noetig = {"kugel": (), "beugen": ("achse", "winkel"), "gleiten": ("weg_mm", "schritt_mm", "nach")}
            if art not in ARTEN:
                melde(f"{p.id}: unbekannte Bewegung „{art}“ (erlaubt: {', '.join(ARTEN)})")
            elif fehlt := [k for k in noetig[art] if k not in p.bewegung]:
                melde(f"{p.id}: Bewegung „{art}“ braucht {', '.join(fehlt)}")
            elif art == "beugen" and (len(p.bewegung["achse"]) != 2 or len(p.bewegung["winkel"]) != 3):
                melde(f"{p.id}: „beugen“ braucht zwei Achsenpunkte und winkel = [von, bis, schritt]")
        if p.formregel:
            regel = p.formregel
            if regel.get("knochen") not in p.knochen:
                melde(f"{p.id}: Formregel für „{regel.get('knochen')}“, der nicht zum Paar gehört")
            elif len(regel.get("richtung", [])) != 3:
                melde(f"{p.id}: Formregel braucht richtung = [x, y, z]")
            elif not 0 <= regel.get("ueber_spitze", -1) < 1:
                melde(f"{p.id}: Formregel braucht 0 ≤ ueber_spitze < 1")
    return fehler


def _gelenkname(g: Gelenk) -> str:
    return f"{g.latein} ({g.deutsch})" if g.latein else g.deutsch


def knorpel_strukturen(paare: list[Knorpelpaar], inhalte: Inhalte, zf: Zusammenfassung) -> list[dict[str, Any]]:
    """Einträge für `strukturen.json`, in der Reihenfolge der Paare. `inhalte` mit linken Zwillingen."""
    knochen = {k.id: k for k in inhalte.knochen}
    gelenke = {g.id: g for g in inhalte.gelenke}
    strukturen = []
    for p in paare:
        a, b = (knochen[k] for k in p.knochen)
        eigene = [gelenke[g] for g in p.gelenke]
        zeilen = [
            f"**Gewebe:** {p.gewebe}",
            "**Gelenk:** " + "; ".join(_gelenkname(g) for g in eigene),
            *(f"**{z['titel']}:** {z['text']}" for z in p.karte),
        ]
        quellen = ["zusammenfassung", *(q for g in eigene for q in g.quellen), p.quelle]
        strukturen.append({
            "id": p.id, "typ": "knorpel", "ebene": "baender",
            "latein": f"{p.latein} ({a.latein} – {b.latein})", "deutsch": "Gelenkknorpel",
            "region": eigene[0].deutsch, "seite": p.seite, "gelenke": list(p.gelenke),
            "kern": zeilen[:3], "mehr": zeilen[3:],
            "listen": [{"titel": "Knochen", "ids": list(p.knochen)}],
            "hinweis": p.hinweis,
            "quellen": list(dict.fromkeys(q for q in quellen if q)),
            "suchbegriffe": ["Knorpel", "Gelenkknorpel", "Cartilago articularis"],
            "im_skript": True, "aussehen": "knorpel",
        })
    return strukturen
