"""Baut die Muskeln der App aus Z-Anatomy: build/muskeln.glb und build/muskeln_bericht.json.

    .venv/bin/python -I pipeline/build_muskeln.py --blend daten/Startup.blend --inhalte content/muskeln.toml --aus build/

Ein Knoten je Muskel-ID (content/muskeln.toml); mehrere Z-Anatomy-Objekte eines Eintrags werden ein Netz.
Je Punkt kommt der Sehnenanteil mit (Z-Anatomy-Material „Tendon“, `zanatomy.sehnenanteil`), als Punktfarbe:
Die App zeigt die Sehnen damit silbrig-weiß, den Muskelbauch rot.
Anders als die Knochen ungeglättet: Die Muskelnetze sind fein genug, und das Budget der Seite ist knapp.
Danach `npm run modell-muskeln`: gltfpack quantisiert und vereinfacht nach app/models/muskeln.glb.
Startup.blend wird nur als Daten gelesen; nichts aus der Datei wird ausgeführt.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

WURZEL = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):  # Aufruf als Skript mit python -I: das Paket liegt eine Ebene höher
    sys.path.insert(0, str(WURZEL))

from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.build_knochen import schreibe_glb  # noqa: E402
from pipeline.geometrie import bereinigen  # noqa: E402
from pipeline.muskeln import Muskel, lade_muskeln  # noqa: E402
from pipeline.zanatomy import sehnenanteil, weltgeometrie  # noqa: E402


def baue_muskeln(
    bf: BlendFile, muskeln: list[Muskel]
) -> tuple[list[tuple[str, np.ndarray, np.ndarray, np.ndarray]], dict]:
    """(ID, Punkte, Dreiecke, Sehnenanteil je Punkt) je Muskel, alle Teile eines Eintrags in einem Netz, und ein
    Bericht je Muskel."""
    teile, bericht = [], {}
    for m in muskeln:
        punkte, dreiecke, sehnen, versatz = [], [], [], 0
        for name in m.zanatomy:
            p, d, s = bereinigen(*weltgeometrie(bf, name), sehnenanteil(bf, name))
            punkte.append(p)
            dreiecke.append(d + versatz)
            sehnen.append(s)
            versatz += len(p)
        alle_punkte, alle_dreiecke, sehne = np.concatenate(punkte), np.concatenate(dreiecke), np.concatenate(sehnen)
        teile.append((m.id, alle_punkte, alle_dreiecke, sehne))
        bericht[m.id] = {
            "zanatomy": m.zanatomy,
            "punkte": int(len(alle_punkte)),
            "dreiecke": int(len(alle_dreiecke)),
            "sehnenanteil": round(float(sehne.mean()), 3),
        }
    return teile, bericht


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Muskeln aus Z-Anatomy als Modell.")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "muskeln.toml"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    args = parser.parse_args(argv)

    teile, bericht = baue_muskeln(BlendFile(args.blend), lade_muskeln(args.inhalte))
    aus = Path(args.aus)
    schreibe_glb(teile, aus / "muskeln.glb")
    summe = sum(b["dreiecke"] for b in bericht.values())
    (aus / "muskeln_bericht.json").write_text(
        json.dumps({"summe_dreiecke": summe, "muskeln": bericht}, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    print(f"{aus / 'muskeln.glb'}: {len(teile)} Muskeln und Sehnen, {summe} Dreiecke")
    return 0


if __name__ == "__main__":
    sys.exit(main())
