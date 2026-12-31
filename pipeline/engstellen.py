"""Engstellen der Nerven (P4) aus content/engstellen.toml → app/data/engstellen.json.

    .venv/bin/python -I pipeline/engstellen.py

Je Engstelle und Seite ein Eintrag: Ort (Anker aus den Knochenpunkten von strukturen.json, bei mehreren der Mittelpunkt;
Knochen ohne Punkt gibt die App im 3D als Mitte des Knochens), Kernsätze und Lähmungsbild. Jeder Satz muss wörtlich in
content/zusammenfassung.md stehen; Anker, Nerven und Muskeln müssen in strukturen.json vorkommen. Verstöße stehen
in `fehler`, geraten wird nie.
"""

from __future__ import annotations

import json
import sys
import tomllib
from pathlib import Path
from typing import Any

WURZEL = Path(__file__).resolve().parents[1]
SEITEN = {"r": "rechts", "l": "links"}
RUNDEN = 5


def lade(pfad: Path | None = None) -> list[dict[str, Any]]:
    with open(pfad or WURZEL / "content" / "engstellen.toml", "rb") as datei:
        return tomllib.load(datei)["engstelle"]


def _punkt_id(basis: str, seite: str) -> str:
    return basis if seite == "r" else f"{basis}-l"


def baue(eintraege: list[dict[str, Any]], strukturen: list[dict[str, Any]], text: str) -> tuple[list[dict[str, Any]], list[str]]:
    """Fertige Einträge für app/data/engstellen.json und die Liste der Verstöße."""
    nach_id = {s["id"]: s for s in strukturen}
    fehler: list[str] = []
    ergebnis: list[dict[str, Any]] = []
    for e in eintraege:
        for seite in ("r", "l"):
            nerv = f"{e['nerv']}-{seite}"
            if nerv not in nach_id:
                fehler.append(f"{e['id']}: Nerv {nerv} fehlt in strukturen.json")
                continue
            anker: list[list[float]] = []
            knochen: list[str] = []
            for ref in e["ort"]:
                art, _, name = ref.partition(":")
                if art == "p":
                    punkt = nach_id.get(_punkt_id(name, seite))
                    if not punkt or not punkt.get("anker"):
                        fehler.append(f"{e['id']}: Knochenpunkt {_punkt_id(name, seite)} ohne Anker")
                        continue
                    anker.append(punkt["anker"][0])
                elif art == "k":
                    if f"{name}-{seite}" not in nach_id:
                        fehler.append(f"{e['id']}: Knochen {name}-{seite} fehlt")
                        continue
                    knochen.append(f"{name}-{seite}")
                else:
                    fehler.append(f"{e['id']}: Ort {ref!r} unbekannt")
            if anker and not knochen:  # nur Punkte: der Mittelpunkt steht fest; mit Knochen mittelt die App im 3D
                mitte = [round(sum(a[i] for a in anker) / len(anker), RUNDEN) for i in range(3)]
                anker = [mitte]
            saetze = e.get("satz", [])
            for satz in saetze:
                if satz["text"] not in text:
                    fehler.append(f"{e['id']}: Satz nicht wörtlich in der Zusammenfassung: {satz['text'][:60]}…")
            bild = dict(e["bild"])
            if bild.get("zeichen") and bild["zeichen"] not in text:
                fehler.append(f"{e['id']}: Zeichen nicht wörtlich in der Zusammenfassung: {bild['zeichen'][:60]}…")
            struktur = nach_id[nerv]
            gebiet = [*struktur.get("gebiet", []), *struktur.get("gebiet_schwach", [])]

            def ids(basen: list[str]) -> list[str]:
                aus: list[str] = []
                for basis in basen:
                    if basis == "@gebiet":
                        aus += [i for i in gebiet if i not in aus]
                        continue
                    muskel = f"{basis}-{seite}"
                    if muskel not in nach_id:
                        fehler.append(f"{e['id']}: Muskel {muskel} fehlt in strukturen.json")
                    elif muskel not in aus:
                        aus.append(muskel)
                return aus

            schwach = ids(bild.get("schwach", []))  # was hier steht, fällt nur teilweise aus, auch wenn es zum @gebiet gehört
            ergebnis.append(
                {
                    "id": f"{e['id']}-{seite}",
                    "name": e["name"],
                    "nerv": nerv,
                    "seite": SEITEN[seite],
                    "anker": anker,
                    "knochen": knochen,
                    "genau": bool(e["genau"]),
                    "saetze": [{"text": s["text"], "quelle": s["quelle"]} for s in saetze],
                    "bild": {
                        "art": bild["art"],
                        "titel": bild["titel"],
                        "zeichen": bild.get("zeichen", ""),
                        "quelle": bild.get("quelle", ""),
                        "hinweis": bild.get("hinweis", ""),
                        "ausfall": [i for i in ids(bild.get("ausfall", [])) if i not in schwach],
                        "schwach": schwach,
                    },
                }
            )
    return ergebnis, fehler


def main() -> int:
    strukturen = json.loads((WURZEL / "app" / "data" / "strukturen.json").read_text(encoding="utf-8"))["strukturen"]
    text = (WURZEL / "content" / "zusammenfassung.md").read_text(encoding="utf-8")
    eintraege, fehler = baue(lade(), strukturen, text)
    if fehler:
        print("\n".join(fehler), file=sys.stderr)
        return 1
    ziel = WURZEL / "app" / "data" / "engstellen.json"
    ziel.write_text(json.dumps({"version": 1, "engstellen": eintraege}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(eintraege)} Einträge ({len(eintraege) // 2} Engstellen) → {ziel.relative_to(WURZEL)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
