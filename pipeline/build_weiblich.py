"""Weibliches Becken aus dem Human Reference Atlas: build/weiblich.glb und app/data/weiblich.json.

    .venv/bin/python -I pipeline/build_weiblich.py

Ein Knoten je Teil (content/weiblich.toml), Knotenname = ID. Die Form bleibt genau wie in der Vorlage; sie wird nur
verschoben, damit die Symphyse dort liegt, wo sie beim männlichen Becken liegt. Danach `npm run modell-weiblich`.
Die Vorlagen (daten/hra/*.glb) werden nur als Daten gelesen und gegen ihre Prüfsummen geprüft. Ohne Zeile oder Quelle in
Abschnitt 11 der Zusammenfassung bricht der Bau ab. Entwurf: docs/superpowers/specs/2026-12-25-weibliches-becken-design.md
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import tomllib
from pathlib import Path
from typing import Any

import numpy as np
import trimesh

WURZEL = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):
    sys.path.insert(0, str(WURZEL))

from pipeline.build_knochen import schreibe_glb  # noqa: E402
from pipeline.gefaesse import KERN_MAX, lies_abschnitt  # noqa: E402
from pipeline.geometrie import bereinigen  # noqa: E402

ABSCHNITT = "## 11. Weibliches Becken"
ARTEN = ("knochen", "uterus", "cervix", "ovar", "tube", "blase")
REGION = "Becken und Bein"  # wie bei den Gefäßen, siehe GRUPPE in app/js/gefaesse.js


def pruefe(inhalt: dict[str, Any], texte: dict[str, dict[str, Any]]) -> list[str]:
    """Alles, was nicht stimmt. Leer heißt: in Ordnung."""
    fehler: list[str] = []
    teile = inhalt["teil"]
    ids = [t["id"] for t in teile]
    for t in teile:
        if ids.count(t["id"]) > 1 or not t["id"].startswith("weiblich-"):
            fehler.append(f"{t['id']}: ID doppelt oder ohne „weiblich-“")
        if t["art"] not in ARTEN:
            fehler.append(f"{t['id']}: Art „{t['art']}“ unbekannt")
        if t["datei"] not in inhalt["pruefsummen"]:
            fehler.append(f"{t['id']}: „{t['datei']}“ ohne Prüfsumme")
        eintrag = texte.get(t["latein"])
        if not eintrag or not eintrag["zeilen"]:
            fehler.append(f"{t['id']}: keine Zeile „{t['latein']}“ in Abschnitt 11")
        elif not eintrag["quellen"]:
            fehler.append(f"{t['id']}: Zeile in Abschnitt 11 ohne Quelle")
    for name in sorted(set(texte) - {t["latein"] for t in teile}):
        fehler.append(f"Abschnitt 11: „{name}“ hat keinen Eintrag in weiblich.toml")
    return fehler


def lies_vorlage(pfad: Path, pruefsumme: str) -> dict[str, tuple[np.ndarray, np.ndarray]]:
    """Knotenname → (Punkte in Metern, Dreiecke), gleiche Punkte verschmolzen."""
    if hashlib.sha256(pfad.read_bytes()).hexdigest() != pruefsumme:
        raise ValueError(f"{pfad.name}: Prüfsumme stimmt nicht")
    szene = trimesh.load(pfad)
    aus = {}
    for knoten in szene.graph.nodes_geometry:
        lage, name = szene.graph[knoten]
        netz = szene.geometry[name]
        punkte = trimesh.transform_points(netz.vertices, lage)
        eindeutig, zu = np.unique(punkte.round(7), axis=0, return_inverse=True)
        aus[knoten] = (eindeutig, zu.reshape(-1)[netz.faces])
    return aus


def baue(inhalt: dict[str, Any], ordner: Path) -> list[tuple[str, np.ndarray, np.ndarray]]:
    vorlagen = {name: lies_vorlage(ordner / f"{name}.glb", summe) for name, summe in inhalt["pruefsummen"].items()}
    teile = []
    for t in inhalt["teil"]:
        punkte, dreiecke, versatz = [], [], 0
        for netz in t["netze"]:
            p, d = vorlagen[t["datei"]][netz]
            punkte.append(p)
            dreiecke.append(d + versatz)
            versatz += len(p)
        p, d = bereinigen(np.vstack(punkte), np.vstack(dreiecke))[:2]
        teile.append((t["id"], p + np.array(inhalt["verschiebung"]), d))
    return teile


def strukturen(inhalt: dict[str, Any], texte: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    """Einträge für app/data/weiblich.json. Eigene Datei: Quiz und Statistik lesen strukturen.json und kennen sie nicht."""
    aus = []
    for t in inhalt["teil"]:
        text = texte[t["latein"]]
        aus.append({
            "id": t["id"], "typ": "weiblich", "ebene": "weiblich", "art": t["art"], "latein": t["latein"],
            "deutsch": text["deutsch"], "region": REGION, **({"seite": t["seite"]} if "seite" in t else {}),
            "kern": text["zeilen"][:KERN_MAX], "mehr": text["zeilen"][KERN_MAX:], "listen": [], "quellen": text["quellen"],
            "stichworte": t.get("stichworte", []), "abfragbar": False,
        })
    return aus


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Weibliches Becken aus dem Human Reference Atlas.")
    parser.add_argument("--vorlagen", default=str(WURZEL / "daten" / "hra"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "weiblich.toml"))
    parser.add_argument("--zusammenfassung", default=str(WURZEL / "content" / "zusammenfassung.md"))
    parser.add_argument("--daten", default=str(WURZEL / "app" / "data" / "weiblich.json"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    args = parser.parse_args(argv)

    inhalt = tomllib.loads(Path(args.inhalte).read_text(encoding="utf-8"))
    texte = lies_abschnitt(Path(args.zusammenfassung).read_text(encoding="utf-8"), ABSCHNITT)
    if fehler := pruefe(inhalt, texte):
        print("\n".join(fehler), file=sys.stderr)
        print(f"Abbruch: {len(fehler)} Verstöße, nichts geschrieben.", file=sys.stderr)
        return 1
    teile = baue(inhalt, Path(args.vorlagen))
    ziel = Path(args.aus) / "weiblich.glb"
    schreibe_glb(teile, ziel)
    Path(args.daten).write_text(
        json.dumps({"strukturen": strukturen(inhalt, texte)}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{ziel}: {len(teile)} Teile, {sum(len(d) for _, _, d in teile)} Dreiecke")
    return 0


if __name__ == "__main__":
    sys.exit(main())
