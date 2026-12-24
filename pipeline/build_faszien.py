"""Faszien und Septen aus Z-Anatomy: build/faszien.glb, app/data/faszien.json, build/faszien_bericht.json.

    .venv/bin/python -I pipeline/build_faszien.py

Ein Knoten je Faszie (content/faszien.toml), Knotenname = ID, nur rechts: Die Vorlage ist an x = 0 spiegelgleich (der Bau
prüft es), die linke Seite spiegelt die App. Die Netze bleiben offene Flächen ohne Dicke und genau in der Form der
Vorlage: Die Glättung der Knochen (Loop) zieht an Rändern, die sich in einem Punkt treffen, Zacken heraus. Danach
`npm run modell-faszien`: gltfpack packt nach app/models/faszien.glb.
Startup.blend wird nur als Daten gelesen. Entwurf: docs/superpowers/specs/2026-12-24-faszien-design.md
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

WURZEL = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):
    sys.path.insert(0, str(WURZEL))

from pipeline.blendfile import BlendFile  # noqa: E402
from pipeline.build_knochen import schreibe_glb  # noqa: E402
from pipeline.faszien import ABSCHNITT, Faszie, faszien_strukturen, lade_faszien, pruefe_faszien  # noqa: E402
from pipeline.gefaesse import lies_abschnitt  # noqa: E402
from pipeline.geometrie import bereinigen  # noqa: E402
from pipeline.zanatomy import weltgeometrie  # noqa: E402

SPIEGEL = 0.0001  # m: so weit darf die linke Seite der Vorlage von der gespiegelten rechten abweichen


def baue_faszien(bf: BlendFile, faszien: list[Faszie]) -> tuple[list, dict]:
    """(ID, Punkte, Dreiecke) je Faszie, rechts, und ein Bericht je ID."""
    teile, bericht = [], {}
    for f in faszien:
        p, d = bereinigen(*weltgeometrie(bf, f.zanatomy))[:2]
        links = bereinigen(*weltgeometrie(bf, f.zanatomy[:-2] + ".l"))[0]
        if len(links) != len(p) or np.abs(links * [-1, 1, 1] - p).max() > SPIEGEL:
            raise ValueError(f"{f.id}: links ist in der Vorlage nicht das Spiegelbild von rechts")
        teile.append((f.id, p, d))
        bericht[f.id] = {"zanatomy": f.zanatomy, "punkte": int(len(p)), "dreiecke": int(len(d))}
    return teile, bericht


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Faszien und Septen aus Z-Anatomy.")
    parser.add_argument("--blend", default=str(WURZEL / "daten" / "Startup.blend"))
    parser.add_argument("--inhalte", default=str(WURZEL / "content" / "faszien.toml"))
    parser.add_argument("--zusammenfassung", default=str(WURZEL / "content" / "zusammenfassung.md"))
    parser.add_argument("--daten", default=str(WURZEL / "app" / "data" / "faszien.json"))
    parser.add_argument("--aus", default=str(WURZEL / "build"))
    args = parser.parse_args(argv)

    faszien = lade_faszien(args.inhalte)
    texte = lies_abschnitt(Path(args.zusammenfassung).read_text(encoding="utf-8"), ABSCHNITT)
    if fehler := pruefe_faszien(faszien, texte):
        print("\n".join(fehler), file=sys.stderr)
        print(f"Abbruch: {len(fehler)} Verstöße, nichts geschrieben.", file=sys.stderr)
        return 1
    teile, bericht = baue_faszien(BlendFile(args.blend), faszien)
    aus = Path(args.aus)
    schreibe_glb(teile, aus / "faszien.glb")
    (aus / "faszien_bericht.json").write_text(json.dumps(bericht, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    Path(args.daten).write_text(
        json.dumps({"strukturen": faszien_strukturen(faszien, texte)}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{aus / 'faszien.glb'}: {len(teile)} Faszien, {sum(b['dreiecke'] for b in bericht.values())} Dreiecke")
    return 0


if __name__ == "__main__":
    sys.exit(main())
